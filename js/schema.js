/**
 * js/schema.js — Esquema v3.0 (L1 + L2 + Sección 7.0), factorías y validadores
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { roundFloat2 } from './utils/curves.js';
import { LOGICAL_DAY_CUTOFF_M, LOGICAL_DAY_END_M, computeLogicalDayIso, isWeekendIso, nowLogicalMins } from './utils/time.js';
import { MAX_EMOTIONS_PER_RECORD, MAX_FACTORS_PER_RECORD, getTemplateById } from './catalogs/templates.js';

export const SCHEMA_VERSION = '3.1';
export const VIEW_IDS = Object.freeze(['live', 'timeline', 'emocional', 'ficha', 'ajustes']);
export const CHECKIN_IDS = Object.freeze(['despertar', 'llegada', 'comer', 'ducha', 'cenar', 'acostarse']);
export const JORNADA_TIPOS = Object.freeze(['laborable', 'finde', 'festivo', 'atipico']);
export const EJE_1_INTENCION = Object.freeze(['foco', 'gestion', 'cuidado', 'ocio', 'descanso', 'deriva']);
export const NO_PRIMARY_TASK_MODES = Object.freeze(['descanso', 'ocio']);
export const EJE_2_COMPANIA = Object.freeze(['solo', 'familia', 'amigos', 'conocidos']);
export const COACTIVIDAD_TIPOS = Object.freeze([
  'trabajo_movil', 'comunicacion', 'audio_fondo', 'video', 'feed_scroll', 'dispersion'
]);
export const HABIT_RECORD_STATES = Object.freeze(['cumplido', 'fallado', 'na']);
export const VALID_FONT_SIZES = Object.freeze(['16.5', '17', '17.5', '18', '18.5', '19', '19.5']);
export function normalizeFontSize(raw) {
  const str = String(raw ?? '').trim();
  if (VALID_FONT_SIZES.includes(str)) return str;
  const n = Number(str);
  if (!str || !Number.isFinite(n)) return '17.5';
  const rounded = Math.round(Math.max(16.5, Math.min(19.5, n)) * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
export const FONT_FAMILIES = Object.freeze({
  system: '"Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  hyperlegible: '"Atkinson Hyperlegible", Verdana, Geneva, sans-serif',
  rounded: '"Nunito", "Segoe UI", Roboto, sans-serif',
  serif: '"Literata", Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const hasValue = (v) => v !== null && v !== undefined && v !== '';

/** @param {string} [prefix] */
export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function normalizeStringList(rawList, maxItems = Infinity) {
  if (!Array.isArray(rawList)) return [];
  const clean = [...new Set(rawList.map((s) => String(s || '').trim()).filter(Boolean))];
  return clean.slice(0, maxItems);
}

function normalizeCoactivities(rawList) {
  if (!Array.isArray(rawList)) return [];
  const byType = new Map();
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const tipo = String(item.tipo || '').trim();
    if (!COACTIVIDAD_TIPOS.includes(tipo)) continue;
    const pct = roundFloat2(item.pct_0_100);
    if (pct === null) continue;
    byType.set(tipo, { tipo, pct_0_100: Math.max(0, Math.min(100, pct)) });
  }
  return [...byType.values()];
}

function normalizeLinks(partial) {
  const links = [];
  const seen = new Set();
  const push = (tipo, refId) => {
    const cleanTipo = tipo === 'tarea' || tipo === 'habito' ? tipo : null;
    const cleanRef = String(refId || '').trim();
    if (!cleanTipo || !cleanRef) return;
    const key = `${cleanTipo}:${cleanRef}`;
    if (!seen.has(key)) { seen.add(key); links.push({ tipo: cleanTipo, ref_id: cleanRef }); }
  };
  if (partial.objeto_ref_id) push(partial.objeto_ref_tipo || 'tarea', partial.objeto_ref_id);
  if (Array.isArray(partial.vinculos)) partial.vinculos.forEach((v) => v && push(v.tipo, v.ref_id));
  const primary = links[0] || null;
  return { objeto_ref_tipo: primary ? primary.tipo : null, objeto_ref_id: primary ? primary.ref_id : null, vinculos: links };
}

/** Limpia vínculos de tarea principal cuando eje_1 es descanso u ocio (TS-14). */
export function clearPrimaryTaskIfRelaxMode(obj) {
  if (!obj || !NO_PRIMARY_TASK_MODES.includes(obj.eje_1_intencion)) return obj;
  const vinculos = Array.isArray(obj.vinculos) ? obj.vinculos.filter((v) => v && v.tipo !== 'tarea') : [];
  const isTask = obj.objeto_ref_tipo === 'tarea' || (!obj.objeto_ref_tipo && Boolean(obj.objeto_ref_id));
  obj.vinculos = vinculos;
  if (isTask) { obj.objeto_ref_tipo = vinculos[0]?.tipo || null; obj.objeto_ref_id = vinculos[0]?.ref_id || null; }
  else if (!obj.objeto_ref_id) obj.objeto_ref_id = null;
  return obj;
}

/**
 * Normaliza o crea un BloqueTiempo de 4 capas ortogonales (L2 / Sección 7.0).
 * @param {object} [partial]
 * @returns {object}
 */
export function createTimeBlock(partial = {}) {
  const p = partial && typeof partial === 'object' ? partial : {};
  const rawStart = Number(p.inicio_m ?? 960);
  const inicioM = Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(LOGICAL_DAY_END_M - 5, Number.isFinite(rawStart) ? Math.round(rawStart) : 960));
  const rawEnd = Number(p.fin_m ?? inicioM + 30);
  const finM = Math.max(inicioM + 5, Math.min(LOGICAL_DAY_END_M, Number.isFinite(rawEnd) ? Math.round(rawEnd) : inicioM + 30));
  const eje1 = EJE_1_INTENCION.includes(p.eje_1_intencion) ? p.eje_1_intencion : 'gestion';
  const eje2 = EJE_2_COMPANIA.includes(p.eje_2_compania) ? p.eje_2_compania : 'solo';
  const topeM = hasValue(p.tope_m) && Number.isFinite(Number(p.tope_m)) ? Math.round(Number(p.tope_m)) : null;
  const linkInfo = normalizeLinks(p);
  const objetoTexto = typeof p.objeto_texto === 'string' && p.objeto_texto.trim() ? p.objeto_texto.trim() : null;
  const distraccionM = Math.max(0, Math.min(finM - inicioM, Math.round(Number(p.distraccion_m || 0) || 0)));

  return {
    id: String(p.id || generateId('blk')),
    inicio_m: inicioM,
    fin_m: finM,
    eje_1_intencion: eje1,
    eje_2_compania: eje2,
    objeto_ref_tipo: linkInfo.objeto_ref_tipo,
    objeto_ref_id: linkInfo.objeto_ref_id,
    vinculos: linkInfo.vinculos,
    objeto_tags: normalizeStringList(p.objeto_tags),
    objeto_texto: objetoTexto,
    micro_cierres_ids: normalizeStringList(p.micro_cierres_ids),
    coactividad_dispersion: normalizeCoactivities(p.coactividad_dispersion),
    distraccion_m: distraccionM,
    tope_m: topeM,
    origen: String(p.origen || 'manual')
  };
}

/**
 * Divide un bloque >= 10 m en dos bloques contiguos conservando las 4 capas.
 * @param {object} block
 * @returns {object[]}
 */
export function splitTimeBlockAtMidpoint(block) {
  const b = createTimeBlock(block);
  const dur = b.fin_m - b.inicio_m;
  if (dur < 10) return [b];
  const rawMid = b.inicio_m + Math.floor(dur / 2 / 5) * 5;
  const mid = Math.max(b.inicio_m + 5, Math.min(b.fin_m - 5, rawMid));
  const dist1 = Math.min(mid - b.inicio_m, Math.floor((b.distraccion_m || 0) / 2));
  const dist2 = Math.min(b.fin_m - mid, Math.max(0, (b.distraccion_m || 0) - dist1));
  return [
    createTimeBlock({ ...b, id: b.id, fin_m: mid, tope_m: null, distraccion_m: dist1 }),
    createTimeBlock({ ...b, id: generateId('blk'), inicio_m: mid, fin_m: b.fin_m, tope_m: null, distraccion_m: dist2, origen: 'split' })
  ];
}

/** @param {object} [partial] */
export function createActiveSession(partial = {}) {
  const p = partial && typeof partial === 'object' ? partial : {};
  const eje1 = EJE_1_INTENCION.includes(p.eje_1_intencion) ? p.eje_1_intencion : 'foco';
  const eje2 = EJE_2_COMPANIA.includes(p.eje_2_compania) ? p.eje_2_compania : 'solo';
  const startM = Number.isFinite(Number(p.start_m)) ? Math.round(Number(p.start_m)) : nowLogicalMins();
  const topeM = hasValue(p.tope_m) && Number.isFinite(Number(p.tope_m)) ? Math.round(Number(p.tope_m)) : null;
  const linkInfo = normalizeLinks(p);
  return clearPrimaryTaskIfRelaxMode({
    eje_1_intencion: eje1,
    eje_2_compania: eje2,
    start_m: Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(LOGICAL_DAY_END_M - 5, startM)),
    start_iso: String(p.start_iso || new Date().toISOString()),
    tope_m: topeM,
    objeto_ref_tipo: linkInfo.objeto_ref_tipo,
    objeto_ref_id: linkInfo.objeto_ref_id,
    vinculos: linkInfo.vinculos,
    objeto_tags: normalizeStringList(p.objeto_tags),
    objeto_texto: typeof p.objeto_texto === 'string' && p.objeto_texto.trim() ? p.objeto_texto.trim() : null,
    micro_cierres_ids: normalizeStringList(p.micro_cierres_ids),
    coactividad_dispersion: normalizeCoactivities(p.coactividad_dispersion),
    distraccion_m: Math.max(0, Math.round(Number(p.distraccion_m || 0) || 0))
  });
}

/**
 * Cierra una sesión en vivo. Si hay tope_m vencido (Poka-Yoke en descanso/ocio),
 * divide automáticamente en tramo limpio hasta tope_m y exceso en deriva.
 * @param {object} session
 * @param {number} [endLogicalM]
 * @returns {object[]}
 */
export function finalizeActiveSession(session, endLogicalM = nowLogicalMins()) {
  const s = createActiveSession(session);
  const endM = Math.max(s.start_m + 5, Math.min(LOGICAL_DAY_END_M, Math.round(Number(endLogicalM))));
  if (s.tope_m !== null && (s.eje_1_intencion === 'descanso' || s.eje_1_intencion === 'ocio') && endM > s.tope_m) {
    const blocks = [];
    if (s.tope_m > s.start_m) {
      blocks.push(createTimeBlock({
        ...s, inicio_m: s.start_m, fin_m: Math.max(s.start_m + 5, Math.min(s.tope_m, endM)), origen: 'sesion_vivo'
      }));
    }
    const driftStart = Math.max(s.start_m, s.tope_m);
    if (endM > driftStart) {
      blocks.push(createTimeBlock({
        eje_1_intencion: 'deriva',
        eje_2_compania: s.eje_2_compania,
        inicio_m: driftStart,
        fin_m: Math.max(driftStart + 5, endM),
        objeto_tags: [...new Set([...s.objeto_tags, 'exceso-tope'])],
        coactividad_dispersion: s.coactividad_dispersion,
        origen: 'exceso_tope'
      }));
    }
    return blocks;
  }
  return [createTimeBlock({ ...s, inicio_m: s.start_m, fin_m: endM, origen: 'sesion_vivo' })];
}

/** @param {object} [partial] */
export function createEmotionalRecord(partial = {}) {
  const p = partial && typeof partial === 'object' ? partial : {};
  const tpl = getTemplateById(p.plantilla_id || 'nota_libre');
  const metricas = {};
  if (p.metricas && typeof p.metricas === 'object') {
    for (const [k, v] of Object.entries(p.metricas)) metricas[k] = roundFloat2(v);
  }
  return {
    id: String(p.id || generateId('emo')),
    plantilla_id: tpl.id,
    rol: String(p.rol || tpl.rol),
    bloque_tiempo_id: p.bloque_tiempo_id ? String(p.bloque_tiempo_id) : null,
    franja: String(p.franja || 'tarde'),
    timestamp_iso: String(p.timestamp_iso || new Date().toISOString()),
    metricas,
    emociones: normalizeStringList(p.emociones, MAX_EMOTIONS_PER_RECORD),
    factores: normalizeStringList(p.factores, MAX_FACTORS_PER_RECORD),
    positivo: typeof p.positivo === 'string' && p.positivo.trim() ? p.positivo.trim() : null,
    texto: typeof p.texto === 'string' && p.texto.trim() ? p.texto.trim() : null
  };
}

/** @param {string} [fechaIso] */
export function createEmptyDayRecord(fechaIso = computeLogicalDayIso()) {
  const safeDate = ISO_DATE_RE.test(String(fechaIso)) ? String(fechaIso) : computeLogicalDayIso();
  return {
    schema_version: SCHEMA_VERSION,
    fecha_iso: safeDate,
    jornada_tipo: isWeekendIso(safeDate) ? 'finde' : 'laborable',
    updated_at_iso: new Date().toISOString(),
    sueno: {
      hora_acostarse_m: null,
      hora_despertar: null,
      sueno_manual_m: null,
      descanso_m10_10: null,
      acostarse_energia_m10_10: null,
      nota_breve: null
    },
    checkins: { despertar: null, llegada: null, comer: null, ducha: null, cenar: null, acostarse: null, active_session: null },
    bloques_tiempo: [],
    coactividades_override_m: {},
    registros_habito: {},
    registros_emocionales: [],
    nota_breve: null
  };
}

/** @param {object} record @returns {{ ok: boolean, errors: string[] }} */
export function validateDayRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') return { ok: false, errors: ['Ficha inválida o nula.'] };
  if (record.schema_version !== SCHEMA_VERSION) errors.push(`schema_version esperada "${SCHEMA_VERSION}".`);
  if (!ISO_DATE_RE.test(String(record.fecha_iso || ''))) errors.push('fecha_iso debe tener formato YYYY-MM-DD.');
  if (!JORNADA_TIPOS.includes(record.jornada_tipo)) errors.push('jornada_tipo fuera de catálogo cerrado.');

  const checkFloatRange = (val, min, max, label) => {
    if (val === null || val === undefined) return;
    if (typeof val !== 'number' || !Number.isFinite(val)) errors.push(`${label} debe ser number o null.`);
    else if (val < min || val > max) errors.push(`${label} fuera de [${min}, ${max}].`);
    else if (roundFloat2(val) !== val) errors.push(`${label} excede 2 decimales.`);
  };

  checkFloatRange(record.sueno?.descanso_m10_10, -10, 10, 'sueno.descanso_m10_10');
  checkFloatRange(record.sueno?.acostarse_energia_m10_10, -10, 10, 'sueno.acostarse_energia_m10_10');

  if (!Array.isArray(record.bloques_tiempo)) {
    errors.push('bloques_tiempo debe ser un array.');
  } else {
    record.bloques_tiempo.forEach((b, idx) => {
      if (!EJE_1_INTENCION.includes(b.eje_1_intencion)) errors.push(`Bloque ${idx}: eje_1_intencion inválido.`);
      if (!EJE_2_COMPANIA.includes(b.eje_2_compania)) errors.push(`Bloque ${idx}: eje_2_compania inválido.`);
      if (b.inicio_m < LOGICAL_DAY_CUTOFF_M || b.fin_m > LOGICAL_DAY_END_M || b.fin_m <= b.inicio_m) {
        errors.push(`Bloque ${idx}: rango [${b.inicio_m}, ${b.fin_m}] inválido.`);
      }
      (b.coactividad_dispersion || []).forEach((c) => {
        if (!COACTIVIDAD_TIPOS.includes(c.tipo)) errors.push(`Bloque ${idx}: coactividad "${c.tipo}" inválida.`);
        checkFloatRange(c.pct_0_100, 0, 100, `Bloque ${idx}.${c.tipo}.pct_0_100`);
      });
    });
  }
  return { ok: errors.length === 0, errors };
}
