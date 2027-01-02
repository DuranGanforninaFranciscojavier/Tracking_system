/**
 * js/utils/block-container.js — Bloque Contenedor v4.0 (segmentos[], deriva sana y cierre)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { projectCoactivityMinutes, roundFloat2 } from './curves.js';

export const VALID_MODOS = Object.freeze(['foco', 'gestion', 'cuidado', 'ocio', 'descanso', 'deriva']);
export const VALID_TASK_BLOCK_ESTADOS = Object.freeze(['sugerida', 'avanzada', 'hecha']);
export const VALID_TIME_ORIGINS = Object.freeze(['medido', 'calculado', 'manual']);
export const DEFAULT_HEALTHY_DRIFT_PCT = 10;

const normalizeTags = (raw) => {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((s) => String(s || '').trim()).filter(Boolean))];
};

/**
 * Normaliza segmentos internos del Bloque Contenedor respetando tope acumulado maxDurM.
 * @param {object[]} rawSegs
 * @param {number} [maxDurM]
 * @returns {object[]}
 */
export function normalizeBlockSegments(rawSegs, maxDurM = Infinity) {
  if (!Array.isArray(rawSegs)) return [];
  const cap = Number.isFinite(Number(maxDurM)) ? Math.max(0, Math.round(Number(maxDurM))) : Infinity;
  let used = 0;
  const out = [];
  for (const s of rawSegs) {
    if (!s || typeof s !== 'object') continue;
    const modo = VALID_MODOS.includes(s.modo) ? s.modo : 'deriva';
    const rawDur = Math.round(Number(s.duracion_m || 0));
    if (!Number.isFinite(rawDur) || rawDur < 1) continue;
    const left = cap === Infinity ? rawDur : Math.max(0, cap - used);
    if (left < 1) break;
    const duracionM = Math.min(rawDur, left);
    used += duracionM;
    out.push({
      modo,
      duracion_m: duracionM,
      planificado: Boolean(s.planificado),
      origen: String(s.origen || 'manual').trim() || 'manual',
      tags: normalizeTags(s.tags)
    });
  }
  return out;
}

/**
 * Normaliza tareas_bloque[]. Al cerrar descarta 'sugerida' y sub-tramos parciales.
 * @param {object[]} rawTasks
 * @param {{ closed?: boolean }} [opts]
 * @returns {object[]}
 */
export function normalizeBlockTasks(rawTasks, { closed = false } = {}) {
  if (!Array.isArray(rawTasks)) return [];
  const out = [];
  for (const t of rawTasks) {
    if (!t || typeof t !== 'object') continue;
    const tareaId = String(t.tarea_id || t.id || '').trim();
    if (!tareaId) continue;
    const estado = VALID_TASK_BLOCK_ESTADOS.includes(t.estado) ? t.estado : 'sugerida';
    if (closed && estado === 'sugerida') continue;
    const tiempoM = Math.max(0, Math.round(Number(t.tiempo_m || 0) || 0));
    const origenTiempo = VALID_TIME_ORIGINS.includes(t.origen_tiempo) ? t.origen_tiempo : 'calculado';
    const clean = { tarea_id: tareaId, estado, tiempo_m: tiempoM, origen_tiempo: origenTiempo };
    if (!closed && Array.isArray(t.sub_tramos) && t.sub_tramos.length) clean.sub_tramos = t.sub_tramos.slice();
    if (!closed && Array.isArray(t.tramos_parciales) && t.tramos_parciales.length) clean.tramos_parciales = t.tramos_parciales.slice();
    out.push(clean);
  }
  return out;
}

/**
 * Extrae dispersion/noticias heredada de coactividades y la convierte a segmento deriva.
 * @param {object[]} coactList
 * @param {number} durM
 * @returns {{ cleanCoacts: object[], dispersionSegment: object|null }}
 */
export function convertLegacyDispersionToSegment(coactList, durM) {
  const cleanCoacts = [];
  let maxDispPct = 0;
  for (const item of (Array.isArray(coactList) ? coactList : [])) {
    if (!item || typeof item !== 'object') continue;
    const tipo = String(item.tipo || '').trim();
    if (tipo === 'dispersion' || tipo === 'noticias') {
      const pct = roundFloat2(item.pct_0_100);
      if (pct !== null && pct > maxDispPct) maxDispPct = Math.min(100, Math.max(0, pct));
    } else {
      cleanCoacts.push(item);
    }
  }
  const safeDur = Math.max(0, Math.round(Number(durM) || 0));
  const dispM = maxDispPct > 0 && safeDur > 0 ? Math.min(safeDur, projectCoactivityMinutes(safeDur, maxDispPct) || 0) : 0;
  const dispersionSegment = dispM > 0
    ? { modo: 'deriva', duracion_m: dispM, planificado: false, origen: 'migrado_dispersion', tags: ['dispersion'] }
    : null;
  return { cleanCoacts, dispersionSegment };
}

/**
 * Evalúa si la deriva del bloque queda dentro del umbral sano (default 10%).
 * @param {number} derivaM
 * @param {number} refDurM
 * @param {number} [umbralPct]
 */
export function evaluateHealthyDrift(derivaM, refDurM, umbralPct = DEFAULT_HEALTHY_DRIFT_PCT) {
  const d = Math.max(0, Math.round(Number(derivaM) || 0));
  const ref = Math.max(0, Math.round(Number(refDurM) || 0));
  const lim = Math.max(0, Number(umbralPct ?? DEFAULT_HEALTHY_DRIFT_PCT));
  if (ref <= 0) {
    return { deriva_m: d, ref_dur_m: 0, umbral_pct: lim, deriva_pct: 0, dentro_umbral: d === 0, exceso_m: d };
  }
  const pct = roundFloat2((100 * d) / ref) ?? 0;
  const allowedM = (ref * lim) / 100;
  const excesoM = Math.max(0, Math.round(d - allowedM));
  return {
    deriva_m: d,
    ref_dur_m: ref,
    umbral_pct: lim,
    deriva_pct: pct,
    dentro_umbral: pct <= lim,
    exceso_m: excesoM
  };
}

/**
 * Cierra un bloque vivo en un Bloque Contenedor limpio: elimina efímeros,
 * atribuye sobrante sin asignar a deriva (salvo es_trabajo_libre) y persiste prórrogas
 * únicamente si policyResult.persistir_metricas_prorroga === true.
 * @param {object} liveBlock
 * @param {object} [opts]
 * @returns {object}
 */
export function closeBlockContainer(liveBlock = {}, opts = {}) {
  const inicioM = Math.round(Number(liveBlock.inicio_m ?? liveBlock.start_m ?? 960));
  const finM = Math.max(inicioM + 1, Math.round(Number(opts.fin_m ?? liveBlock.fin_m ?? inicioM + 5)));
  const dur = finM - inicioM;
  const modo = VALID_MODOS.includes(liveBlock.modo || liveBlock.eje_1_intencion)
    ? (liveBlock.modo || liveBlock.eje_1_intencion)
    : 'gestion';
  const compania = liveBlock.compania || liveBlock.eje_2_compania || 'solo';
  const tags = normalizeTags(liveBlock.tags || liveBlock.objeto_tags);
  const imprevisto = Math.min(dur, Math.max(0, Math.round(Number(liveBlock.imprevisto_externo_m || 0) || 0)));
  const distraccion = Math.min(dur - imprevisto, Math.max(0, Math.round(Number(liveBlock.distraccion_m || 0) || 0)));

  const tareasBloque = normalizeBlockTasks(liveBlock.tareas_bloque, { closed: true });
  const baseSegs = normalizeBlockSegments(liveBlock.segmentos, dur);
  const segSum = baseSegs.reduce((acc, s) => acc + s.duracion_m, 0);
  const measuredTasksM = tareasBloque.reduce((acc, t) => acc + (t.tiempo_m || 0), 0);

  if (tareasBloque.length > 0 && !opts.es_trabajo_libre) {
    const sobrante = Math.max(0, dur - imprevisto - distraccion - segSum - measuredTasksM);
    if (sobrante > 0) {
      baseSegs.push({
        modo: 'deriva',
        duracion_m: sobrante,
        planificado: false,
        origen: 'rozamiento_sin_asignar',
        tags: []
      });
    }
  }

  const segmentos = normalizeBlockSegments(baseSegs, dur);
  const rawCoacts = liveBlock.coactividades || liveBlock.coactividad_dispersion || [];
  const { cleanCoacts, dispersionSegment } = convertLegacyDispersionToSegment(rawCoacts, dur);
  if (dispersionSegment && modo !== 'deriva') {
    const usedNow = segmentos.reduce((acc, s) => acc + s.duracion_m, 0);
    if (usedNow + dispersionSegment.duracion_m <= dur) segmentos.push(dispersionSegment);
  }

  const persistProrroga = Boolean(opts.policyResult?.persistir_metricas_prorroga);
  const closed = {
    id: liveBlock.id,
    inicio_m: inicioM,
    fin_m: finM,
    modo,
    compania,
    tags,
    coactividades: cleanCoacts,
    habito_id: liveBlock.habito_id || (liveBlock.objeto_ref_tipo === 'habito' ? liveBlock.objeto_ref_id : null) || null,
    compromiso_id: liveBlock.compromiso_id || null,
    tareas_bloque: tareasBloque,
    segmentos,
    distraccion_m: distraccion,
    imprevisto_externo_m: imprevisto,
    prorroga_previa_m: persistProrroga ? Math.max(0, Math.round(Number(opts.prorroga_previa_m ?? liveBlock.prorroga_previa_m ?? 0) || 0)) : null,
    exceso_post_m: persistProrroga ? Math.max(0, Math.round(Number(opts.exceso_post_m ?? liveBlock.exceso_post_m ?? 0) || 0)) : null,
    nota: liveBlock.nota ?? liveBlock.objeto_texto ?? null,
    sintesis_bloque_id: liveBlock.sintesis_bloque_id || null,
    eje_1_intencion: modo,
    eje_2_compania: compania,
    objeto_tags: tags,
    coactividad_dispersion: cleanCoacts,
    objeto_texto: liveBlock.nota ?? liveBlock.objeto_texto ?? null,
    objeto_ref_tipo: liveBlock.objeto_ref_tipo || (liveBlock.habito_id ? 'habito' : null),
    objeto_ref_id: liveBlock.objeto_ref_id || liveBlock.habito_id || null,
    vinculos: Array.isArray(liveBlock.vinculos) ? liveBlock.vinculos : [],
    micro_cierres_ids: Array.isArray(liveBlock.micro_cierres_ids) ? liveBlock.micro_cierres_ids : [],
    origen: String(liveBlock.origen || 'sesion_vivo')
  };

  const totalDerivaM = (modo === 'deriva' ? Math.max(0, dur - segmentos.reduce((a, s) => a + s.duracion_m, 0)) : 0)
    + segmentos.filter((s) => s.modo === 'deriva').reduce((a, s) => a + s.duracion_m, 0);
  closed.deriva_sana = evaluateHealthyDrift(totalDerivaM, dur, opts.umbral_deriva_sana_pct ?? DEFAULT_HEALTHY_DRIFT_PCT);
  return closed;
}
