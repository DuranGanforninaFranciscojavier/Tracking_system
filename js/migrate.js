/**
 * js/migrate.js — Migración transparente v1 / v2.x / v3.x -> v4.0 (Bloque Contenedor)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import {
  COACTIVIDAD_TIPOS, EJE_1_INTENCION, EJE_2_COMPANIA, SCHEMA_VERSION,
  createActiveSession, createEmotionalRecord, createEmptyDayRecord, createTimeBlock, generateId
} from './schema.js';
import { normalizeHabitDefinition } from './catalogs/habits.js';
import { convertLegacyDispersionToSegment } from './utils/block-container.js';
import { appendAccumulativeNote, roundFloat2 } from './utils/curves.js';
import { computeLogicalDayIso, hhmmToLogicalMins, minsToHHMM } from './utils/time.js';

export const LEGACY_COACT_MAP = Object.freeze({
  trabajo_movil: 'trabajo_movil', comunicacion: 'comunicacion',
  audio: 'audio_fondo', audio_fondo: 'audio_fondo', video: 'video',
  feed: 'feed_scroll', feed_scroll: 'feed_scroll', noticias: 'dispersion', dispersion: 'dispersion'
});

const LEGACY_METRIC_KEY_MAP = Object.freeze({
  balance: 'balance_m10_10', clima: 'clima_m10_10', percepcion_dia: 'percepcion_dia_m10_10',
  sensacion_acostarse: 'sensacion_acostarse_m10_10', valencia: 'valencia_m10_10',
  intensidad: 'intensidad_0_10', presencia: 'presencia_0_10'
});

function migrateUnifiedEnergy(src) {
  if (!src || typeof src !== 'object') return null;
  const direct = roundFloat2(src.energia_m10_10);
  if (direct !== null) return Math.max(-10, Math.min(10, direct));
  const en = roundFloat2(src.energia_0_10), can = roundFloat2(src.cansancio_0_10);
  if (en !== null && can !== null) return roundFloat2(Math.max(-10, Math.min(10, en - can)));
  if (en !== null) return roundFloat2(Math.max(-10, Math.min(10, (en - 5) * 2)));
  return can !== null ? roundFloat2(Math.max(-10, Math.min(10, -can))) : null;
}

function migrateDescanso(suenoRaw) {
  if (!suenoRaw || typeof suenoRaw !== 'object') return null;
  const direct = roundFloat2(suenoRaw.descanso_m10_10);
  if (direct !== null) return Math.max(-10, Math.min(10, direct));
  const legacy = roundFloat2(suenoRaw.descanso_0_10);
  return legacy !== null ? roundFloat2(Math.max(-10, Math.min(10, (legacy - 5) * 2))) : null;
}

function hasLegacyClima(c) {
  if (!c || typeof c !== 'object') return false;
  return (c.valencia_m10_10 != null) || (c.energia_m10_10 != null) || (c.energia_0_10 != null)
    || (c.cansancio_0_10 != null) || Boolean(String(c.contexto_breve || '').trim())
    || (Array.isArray(c.emociones_tags) && c.emociones_tags.length > 0);
}

function mapLegacyCategory(rawCat, pureza) {
  if (pureza === 'deriva_total') return { eje1: 'deriva', eje2: 'solo' };
  const c = String(rawCat || '').trim();
  if (c === 'social') return { eje1: 'ocio', eje2: 'amigos' };
  if (c === 'escritorio') return { eje1: 'foco', eje2: 'solo' };
  if (c === 'recados') return { eje1: 'gestion', eje2: 'solo' };
  if (c === 'sofa') return { eje1: 'descanso', eje2: 'solo' };
  return { eje1: EJE_1_INTENCION.includes(c) ? c : 'gestion', eje2: 'solo' };
}

/** Migra bloque v1/v2/v3 a Bloque Contenedor v4.0 convirtiendo dispersión en segmento deriva. */
export function migrateLegacyBlockToV3(rawBlock) {
  if (!rawBlock || typeof rawBlock !== 'object') return [];
  const rawModo = rawBlock.modo || rawBlock.eje_1_intencion;
  if (rawModo && EJE_1_INTENCION.includes(rawModo)) return [createTimeBlock(rawBlock)];

  const pureza = rawBlock.calidad?.pureza || 'limpio';
  const mapped = mapLegacyCategory(rawBlock.categoria || rawBlock.mode, pureza);
  const startM = Number(rawBlock.inicio_m ?? rawBlock.inicio_min ?? 960);
  const endM = Number(rawBlock.fin_m ?? rawBlock.fin_min ?? startM + 30);
  const dur = Math.max(5, endM - startM);
  const topeRaw = rawBlock.limite?.tope_min ?? rawBlock.tope_m ?? null;
  const topeM = topeRaw !== null && topeRaw !== undefined && Number.isFinite(Number(topeRaw)) ? Math.round(Number(topeRaw)) : null;

  const rawCoacts = [];
  if (Array.isArray(rawBlock.coactividades)) {
    const seen = new Set();
    for (const c of rawBlock.coactividades) {
      if (c && typeof c === 'object') { rawCoacts.push(c); continue; }
      const tipo = LEGACY_COACT_MAP[String(c || '').trim()];
      if (tipo && !seen.has(tipo)) { seen.add(tipo); rawCoacts.push({ tipo, pct_0_100: 100 }); }
    }
  }
  if (pureza === 'con_deriva' && !rawCoacts.some((c) => c.tipo === 'dispersion')) rawCoacts.push({ tipo: 'dispersion', pct_0_100: 25 });
  const { cleanCoacts, dispersionSegment } = convertLegacyDispersionToSegment(rawCoacts, dur);

  const basePayload = {
    id: rawBlock.id || generateId('blk'),
    eje_1_intencion: mapped.eje1,
    eje_2_compania: EJE_2_COMPANIA.includes(rawBlock.eje_2_compania) ? rawBlock.eje_2_compania : mapped.eje2,
    vinculos: Array.isArray(rawBlock.vinculos) ? rawBlock.vinculos : [],
    objeto_tags: rawBlock.calidad?.intencion ? [String(rawBlock.calidad.intencion)] : [],
    objeto_texto: rawBlock.objeto_texto || null,
    coactividad_dispersion: cleanCoacts,
    segmentos: dispersionSegment && mapped.eje1 !== 'deriva' ? [dispersionSegment] : [],
    origen: rawBlock.origen || 'migrado_v2'
  };

  if ((rawBlock.categoria === 'descanso' || rawBlock.categoria === 'sofa') && topeM !== null && endM > topeM) {
    const out = [];
    if (topeM > startM) out.push(createTimeBlock({ ...basePayload, inicio_m: startM, fin_m: Math.max(startM + 5, topeM), tope_m: topeM }));
    const driftStart = Math.max(startM, topeM);
    if (endM > driftStart) {
      out.push(createTimeBlock({
        ...basePayload, id: generateId('blk'), eje_1_intencion: 'deriva', segmentos: [],
        inicio_m: driftStart, fin_m: Math.max(driftStart + 5, endM),
        objeto_tags: [...new Set([...basePayload.objeto_tags, 'exceso-tope'])], origen: 'migrado_exceso_tope'
      }));
    }
    return out;
  }
  return [createTimeBlock({ ...basePayload, inicio_m: startM, fin_m: endM, tope_m: topeM })];
}

function migrateLegacyEmotional(rawReg) {
  const metricas = {};
  const rawM = rawReg?.metricas && typeof rawReg.metricas === 'object' ? rawReg.metricas : {};
  for (const [k, v] of Object.entries(rawM)) {
    if (['energia_0_10', 'cansancio_0_10', 'desgaste', 'desgaste_0_10'].includes(k)) continue;
    metricas[LEGACY_METRIC_KEY_MAP[k] || k] = roundFloat2(v);
  }
  if (metricas.lab_energia_m10_10 === undefined) {
    const desg = roundFloat2(rawM.desgaste_0_10 ?? rawM.desgaste);
    if (desg !== null) metricas.lab_energia_m10_10 = roundFloat2(Math.max(-10, Math.min(10, -desg)));
  }
  if (metricas.energia_m10_10 === undefined && (rawM.energia_0_10 !== undefined || rawM.cansancio_0_10 !== undefined)) {
    const uni = migrateUnifiedEnergy(rawM);
    if (uni !== null) metricas.energia_m10_10 = uni;
  }
  return createEmotionalRecord({
    id: rawReg?.id, plantilla_id: rawReg?.plantilla_id || 'nota_libre', rol: rawReg?.rol,
    bloque_tiempo_id: rawReg?.bloque_tiempo_id || null, franja: rawReg?.franja || rawReg?.bloque || 'tarde',
    timestamp_iso: rawReg?.timestamp_iso, metricas, emociones: rawReg?.emociones || [],
    factores: rawReg?.factores || [], positivo: rawReg?.positivo || null, texto: rawReg?.texto || null,
    pulsos: rawReg?.pulsos, tarea_id: rawReg?.tarea_id || null
  });
}

function migrateHabitRecords(rawHabits) {
  const out = {};
  if (!rawHabits || typeof rawHabits !== 'object') return out;
  for (const [hid, reg] of Object.entries(rawHabits)) {
    if (!reg || typeof reg !== 'object') continue;
    const meta = { ...(reg.metadatos && typeof reg.metadatos === 'object' ? reg.metadatos : {}) };
    if (meta.minutos !== undefined && meta.minutos_m === undefined) { meta.minutos_m = roundFloat2(meta.minutos); delete meta.minutos; }
    if (meta.fria_pct !== undefined) meta.fria_pct = roundFloat2(meta.fria_pct);
    if (meta.porcentaje !== undefined && meta.porcentaje_pct === undefined) { meta.porcentaje_pct = roundFloat2(meta.porcentaje); delete meta.porcentaje; }
    if (meta.intensidad !== undefined && meta.intensidad_0_10 === undefined) { meta.intensidad_0_10 = roundFloat2(meta.intensidad); delete meta.intensidad; }
    out[hid] = { habito_id: hid, estado: reg.estado || null, metadatos: meta, bloque_id: reg.bloque_id || null, updated_at_iso: reg.updated_at_iso || reg.updated_at || new Date().toISOString() };
  }
  return out;
}

/** Migra ficha v1/v2/v3.x o normaliza v4.0 preservando huecos null y habitos_dia. */
export function migrateRecordToV3(raw, fallbackFechaIso = computeLogicalDayIso()) {
  const fechaIso = String(raw?.fecha_iso || raw?.dia_logico || fallbackFechaIso);
  const base = createEmptyDayRecord(fechaIso);
  if (!raw || typeof raw !== 'object') return base;

  const isV3Family = [SCHEMA_VERSION, '3.1', '3.0'].includes(raw.schema_version);
  if (raw.jornada_tipo) base.jornada_tipo = raw.jornada_tipo;
  else if (raw.dia_atipico) base.jornada_tipo = 'atipico';
  else if (raw.tipo_dia === 'finde_festivo') base.jornada_tipo = 'finde';
  base.updated_at_iso = String(raw.updated_at_iso || raw.updated_at || base.updated_at_iso);
  base.raw_file_id = raw.raw_file_id ? String(raw.raw_file_id) : null;

  const wake = raw.sueno?.hora_despertar || raw.checkins?.despertar || null;
  const bedRaw = raw.sueno?.hora_acostarse_m ?? raw.sobremesa_tarde?.hora_acostarse_min ?? hhmmToLogicalMins(raw.checkins?.acostarse);
  const bedM = bedRaw !== null && bedRaw !== undefined && Number.isFinite(Number(bedRaw)) ? Math.round(Number(bedRaw)) : null;
  base.sueno = {
    hora_acostarse_m: bedM,
    hora_despertar: wake && hhmmToLogicalMins(wake) !== null ? String(wake) : null,
    sueno_manual_m: roundFloat2(raw.sueno?.sueno_manual_m),
    descanso_m10_10: migrateDescanso(raw.sueno),
    acostarse_energia_m10_10: roundFloat2(raw.sueno?.acostarse_energia_m10_10),
    nota_breve: raw.sueno?.nota_breve || null
  };

  base.checkins = {
    despertar: base.sueno.hora_despertar, llegada: raw.checkins?.llegada || null,
    comer: raw.checkins?.comer || null, ducha: raw.checkins?.ducha || null,
    cenar: raw.checkins?.cenar || null, acostarse: bedM !== null ? minsToHHMM(bedM) : null, active_session: null
  };
  const rawActive = raw.checkins?.active_session || raw.checkins?.active_mode;
  if (rawActive && typeof rawActive === 'object') {
    const mapped = isV3Family ? { eje1: rawActive.eje_1_intencion || rawActive.modo, eje2: rawActive.eje_2_compania || rawActive.compania } : mapLegacyCategory(rawActive.categoria || rawActive.mode, rawActive.pureza);
    base.checkins.active_session = createActiveSession({ ...rawActive, eje_1_intencion: mapped.eje1, eje_2_compania: mapped.eje2, start_m: rawActive.start_m ?? rawActive.start_min, tope_m: rawActive.tope_m ?? rawActive.tope_min });
  }

  const rawBlocks = Array.isArray(raw.bloques_tiempo) && raw.bloques_tiempo.length
    ? raw.bloques_tiempo
    : (Array.isArray(raw.sobremesa_tarde?.tramos) ? raw.sobremesa_tarde.tramos : []);
  base.bloques_tiempo = rawBlocks.flatMap((b) => migrateLegacyBlockToV3(b));

  const ovSrc = raw.coactividades_override_m || raw.coactividades_globales || {};
  for (const [k, v] of Object.entries(ovSrc)) {
    const target = LEGACY_COACT_MAP[k] || k;
    if (!COACTIVIDAD_TIPOS.includes(target)) continue;
    if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) base.coactividades_override_m[target] = Math.max(0, Math.round(Number(v)));
  }

  base.registros_habito = migrateHabitRecords(raw.registros_habito);
  base.habitos_dia = raw.habitos_dia && typeof raw.habitos_dia === 'object' && !Array.isArray(raw.habitos_dia) ? { ...raw.habitos_dia } : {};
  const cd = raw.compromisos_dia && typeof raw.compromisos_dia === 'object' ? raw.compromisos_dia : {};
  base.compromisos_dia = {
    cancelados_ids: Array.isArray(cd.cancelados_ids) ? [...new Set(cd.cancelados_ids.map(String))] : [],
    movidos: cd.movidos && typeof cd.movidos === 'object' ? { ...cd.movidos } : {},
    puntuales: Array.isArray(cd.puntuales) ? cd.puntuales.slice() : []
  };
  if (hasLegacyClima(raw.clima_emocional)) base.clima_emocional = { ...raw.clima_emocional };

  const emoList = Array.isArray(raw.registros_emocionales) ? raw.registros_emocionales.map(migrateLegacyEmotional) : [];
  if (!isV3Family && raw.laboral && (raw.laboral.balance !== null || raw.laboral.desgaste !== null || (raw.laboral.factores || []).length || raw.laboral.positivo)) {
    if (!emoList.some((r) => r.plantilla_id === 'cierre_laboral')) {
      emoList.push(migrateLegacyEmotional({ plantilla_id: 'cierre_laboral', franja: 'trabajo', metricas: { balance: raw.laboral.balance, desgaste: raw.laboral.desgaste }, factores: raw.laboral.factores || [], positivo: raw.laboral.positivo || null }));
    }
  }
  if (!isV3Family && Array.isArray(raw.expresiones)) raw.expresiones.forEach((ex) => { if (ex && !emoList.some((r) => r.id === ex.id)) emoList.push(migrateLegacyEmotional(ex)); });
  base.registros_emocionales = emoList;
  base.nota_breve = appendAccumulativeNote(null, raw.nota_breve || null);
  return base;
}

export function migrateFullBackupToV3(rawBackup) {
  if (!rawBackup || typeof rawBackup !== 'object') return { days: {}, habits_cfg: [], templates_cfg: [] };
  const days = {};
  const srcDays = rawBackup.days && typeof rawBackup.days === 'object' ? rawBackup.days : {};
  for (const [fechaIso, rec] of Object.entries(srcDays)) days[fechaIso] = migrateRecordToV3(rec, fechaIso);
  return {
    days,
    habits_cfg: Array.isArray(rawBackup.habits_cfg) ? rawBackup.habits_cfg.map(normalizeHabitDefinition).filter(Boolean) : [],
    templates_cfg: Array.isArray(rawBackup.templates_cfg) ? rawBackup.templates_cfg : [],
    task_presets: Array.isArray(rawBackup.task_presets) ? rawBackup.task_presets : [],
    custom_catalog: rawBackup.custom_catalog || null,
    appearance: rawBackup.appearance || null
  };
}
