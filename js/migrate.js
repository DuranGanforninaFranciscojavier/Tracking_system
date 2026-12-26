/**
 * js/migrate.js — Migración transparente v1 / v2.x (Pulso) -> v3.0 (4 capas)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import {
  EJE_1_INTENCION,
  EJE_2_COMPANIA,
  SCHEMA_VERSION,
  createActiveSession,
  createEmotionalRecord,
  createEmptyDayRecord,
  createTimeBlock,
  generateId
} from './schema.js';
import { normalizeHabitDefinition } from './catalogs/habits.js';
import { appendAccumulativeNote, roundFloat2 } from './utils/curves.js';
import { computeLogicalDayIso, hhmmToLogicalMins } from './utils/time.js';

export const LEGACY_COACT_MAP = Object.freeze({
  trabajo_movil: 'trabajo_movil',
  comunicacion: 'comunicacion',
  audio: 'audio_fondo',
  audio_fondo: 'audio_fondo',
  video: 'video',
  feed: 'feed_scroll',
  feed_scroll: 'feed_scroll',
  noticias: 'dispersion',
  dispersion: 'dispersion'
});

const LEGACY_METRIC_KEY_MAP = Object.freeze({
  balance: 'balance_m10_10',
  desgaste: 'desgaste_0_10',
  clima: 'clima_m10_10',
  percepcion_dia: 'percepcion_dia_m10_10',
  sensacion_acostarse: 'sensacion_acostarse_m10_10',
  valencia: 'valencia_m10_10',
  intensidad: 'intensidad_0_10',
  presencia: 'presencia_0_10'
});

function mapLegacyCategory(rawCat, pureza) {
  if (pureza === 'deriva_total') return { eje1: 'deriva', eje2: 'solo' };
  const c = String(rawCat || '').trim();
  if (c === 'social') return { eje1: 'ocio', eje2: 'amigos' };
  if (c === 'escritorio') return { eje1: 'foco', eje2: 'solo' };
  if (c === 'recados') return { eje1: 'gestion', eje2: 'solo' };
  if (c === 'sofa') return { eje1: 'descanso', eje2: 'solo' };
  if (EJE_1_INTENCION.includes(c)) return { eje1: c, eje2: 'solo' };
  return { eje1: 'gestion', eje2: 'solo' };
}

/**
 * Migra un bloque v1/v2.x o normaliza un bloque v3.0. Devuelve array (1 o 2 bloques si excedió tope).
 * @param {object} rawBlock
 * @returns {object[]}
 */
export function migrateLegacyBlockToV3(rawBlock) {
  if (!rawBlock || typeof rawBlock !== 'object') return [];
  if (rawBlock.eje_1_intencion && EJE_1_INTENCION.includes(rawBlock.eje_1_intencion)) {
    return [createTimeBlock(rawBlock)];
  }

  const pureza = rawBlock.calidad?.pureza || 'limpio';
  const mapped = mapLegacyCategory(rawBlock.categoria || rawBlock.mode, pureza);
  const startM = Number(rawBlock.inicio_m ?? rawBlock.inicio_min ?? 960);
  const endM = Number(rawBlock.fin_m ?? rawBlock.fin_min ?? startM + 30);
  const topeRaw = rawBlock.limite?.tope_min ?? rawBlock.tope_m ?? null;
  const topeM = topeRaw !== null && topeRaw !== undefined && Number.isFinite(Number(topeRaw))
    ? Math.round(Number(topeRaw))
    : null;

  const coacts = [];
  if (Array.isArray(rawBlock.coactividades)) {
    const seen = new Set();
    for (const c of rawBlock.coactividades) {
      const tipo = LEGACY_COACT_MAP[String(c || '').trim()];
      if (tipo && !seen.has(tipo)) {
        seen.add(tipo);
        coacts.push({ tipo, pct_0_100: 100 });
      }
    }
  }
  if (pureza === 'con_deriva' && !coacts.some((c) => c.tipo === 'dispersion')) {
    coacts.push({ tipo: 'dispersion', pct_0_100: 25 });
  }

  const basePayload = {
    id: rawBlock.id || generateId('blk'),
    eje_1_intencion: mapped.eje1,
    eje_2_compania: EJE_2_COMPANIA.includes(rawBlock.eje_2_compania) ? rawBlock.eje_2_compania : mapped.eje2,
    vinculos: Array.isArray(rawBlock.vinculos) ? rawBlock.vinculos : [],
    objeto_tags: rawBlock.calidad?.intencion ? [String(rawBlock.calidad.intencion)] : [],
    objeto_texto: rawBlock.objeto_texto || null,
    coactividad_dispersion: coacts,
    origen: rawBlock.origen || 'migrado_v2'
  };

  if ((rawBlock.categoria === 'descanso' || rawBlock.categoria === 'sofa') && topeM !== null && endM > topeM) {
    const out = [];
    if (topeM > startM) {
      out.push(createTimeBlock({ ...basePayload, inicio_m: startM, fin_m: Math.max(startM + 5, topeM), tope_m: topeM }));
    }
    const driftStart = Math.max(startM, topeM);
    if (endM > driftStart) {
      out.push(createTimeBlock({
        ...basePayload,
        id: generateId('blk'),
        eje_1_intencion: 'deriva',
        inicio_m: driftStart,
        fin_m: Math.max(driftStart + 5, endM),
        objeto_tags: [...new Set([...basePayload.objeto_tags, 'exceso-tope'])],
        origen: 'migrado_exceso_tope'
      }));
    }
    return out;
  }

  return [createTimeBlock({ ...basePayload, inicio_m: startM, fin_m: endM, tope_m: topeM })];
}

function migrateLegacyEmotional(rawReg) {
  const metricas = {};
  if (rawReg?.metricas && typeof rawReg.metricas === 'object') {
    for (const [k, v] of Object.entries(rawReg.metricas)) {
      const targetKey = LEGACY_METRIC_KEY_MAP[k] || k;
      metricas[targetKey] = roundFloat2(v);
    }
  }
  return createEmotionalRecord({
    id: rawReg?.id,
    plantilla_id: rawReg?.plantilla_id || 'nota_libre',
    rol: rawReg?.rol,
    bloque_tiempo_id: rawReg?.bloque_tiempo_id || null,
    franja: rawReg?.franja || rawReg?.bloque || 'tarde',
    timestamp_iso: rawReg?.timestamp_iso,
    metricas,
    emociones: rawReg?.emociones || [],
    factores: rawReg?.factores || [],
    positivo: rawReg?.positivo || null,
    texto: rawReg?.texto || null
  });
}

function migrateHabitRecords(rawHabits) {
  const out = {};
  if (!rawHabits || typeof rawHabits !== 'object') return out;
  for (const [hid, reg] of Object.entries(rawHabits)) {
    if (!reg || typeof reg !== 'object') continue;
    const rawMeta = reg.metadatos && typeof reg.metadatos === 'object' ? reg.metadatos : {};
    const meta = { ...rawMeta };
    if (meta.minutos !== undefined && meta.minutos_m === undefined) { meta.minutos_m = roundFloat2(meta.minutos); delete meta.minutos; }
    if (meta.fria_pct !== undefined) meta.fria_pct = roundFloat2(meta.fria_pct);
    if (meta.porcentaje !== undefined && meta.porcentaje_pct === undefined) {
      meta.porcentaje_pct = roundFloat2(meta.porcentaje); delete meta.porcentaje;
    }
    if (meta.intensidad !== undefined && meta.intensidad_0_10 === undefined) {
      meta.intensidad_0_10 = roundFloat2(meta.intensidad); delete meta.intensidad;
    }
    out[hid] = {
      habito_id: hid,
      estado: reg.estado || null,
      metadatos: meta,
      bloque_id: reg.bloque_id || null,
      updated_at_iso: reg.updated_at_iso || reg.updated_at || new Date().toISOString()
    };
  }
  return out;
}

/**
 * Migra una ficha diaria v1/v2.x o normaliza una v3.0 preservando todos los huecos null.
 * @param {object} raw
 * @param {string} [fallbackFechaIso]
 * @returns {object}
 */
export function migrateRecordToV3(raw, fallbackFechaIso = computeLogicalDayIso()) {
  const fechaIso = String(raw?.fecha_iso || raw?.dia_logico || fallbackFechaIso);
  const base = createEmptyDayRecord(fechaIso);
  if (!raw || typeof raw !== 'object') return base;

  const isV3 = raw.schema_version === SCHEMA_VERSION;
  if (raw.jornada_tipo) base.jornada_tipo = raw.jornada_tipo;
  else if (raw.dia_atipico) base.jornada_tipo = 'atipico';
  else if (raw.tipo_dia === 'finde_festivo') base.jornada_tipo = 'finde';
  base.updated_at_iso = String(raw.updated_at_iso || raw.updated_at || base.updated_at_iso);

  const wake = raw.sueno?.hora_despertar || raw.checkins?.despertar || null;
  const bedM = raw.sueno?.hora_acostarse_m ?? raw.sobremesa_tarde?.hora_acostarse_min ?? null;
  base.sueno = {
    hora_acostarse_m: bedM !== null && bedM !== undefined && Number.isFinite(Number(bedM)) ? Math.round(Number(bedM)) : null,
    hora_despertar: wake && hhmmToLogicalMins(wake) !== null ? String(wake) : null,
    sueno_manual_m: roundFloat2(raw.sueno?.sueno_manual_m),
    descanso_0_10: roundFloat2(raw.sueno?.descanso_0_10),
    nota_breve: raw.sueno?.nota_breve || null
  };

  base.checkins = {
    despertar: base.sueno.hora_despertar,
    llegada: raw.checkins?.llegada || null,
    comer: raw.checkins?.comer || null,
    ducha: raw.checkins?.ducha || null,
    active_session: null
  };
  const rawActive = raw.checkins?.active_session || raw.checkins?.active_mode;
  if (rawActive && typeof rawActive === 'object') {
    const mapped = isV3 ? { eje1: rawActive.eje_1_intencion, eje2: rawActive.eje_2_compania } : mapLegacyCategory(rawActive.categoria || rawActive.mode, rawActive.pureza);
    base.checkins.active_session = createActiveSession({
      ...rawActive,
      eje_1_intencion: mapped.eje1,
      eje_2_compania: mapped.eje2,
      start_m: rawActive.start_m ?? rawActive.start_min,
      tope_m: rawActive.tope_m ?? rawActive.tope_min
    });
  }

  const rawBlocks = Array.isArray(raw.bloques_tiempo) && raw.bloques_tiempo.length
    ? raw.bloques_tiempo
    : (Array.isArray(raw.sobremesa_tarde?.tramos) ? raw.sobremesa_tarde.tramos : []);
  base.bloques_tiempo = rawBlocks.flatMap((b) => migrateLegacyBlockToV3(b));

  const ovSrc = raw.coactividades_override_m || raw.coactividades_globales || {};
  for (const [k, v] of Object.entries(ovSrc)) {
    const target = LEGACY_COACT_MAP[k] || k;
    if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) {
      base.coactividades_override_m[target] = Math.max(0, Math.round(Number(v)));
    }
  }

  base.registros_habito = migrateHabitRecords(raw.registros_habito);
  base.clima_emocional = {
    valencia_m10_10: roundFloat2(raw.clima_emocional?.valencia_m10_10),
    energia_0_10: roundFloat2(raw.clima_emocional?.energia_0_10),
    cansancio_0_10: roundFloat2(raw.clima_emocional?.cansancio_0_10),
    emociones_tags: Array.isArray(raw.clima_emocional?.emociones_tags) ? [...new Set(raw.clima_emocional.emociones_tags)] : [],
    contexto_breve: raw.clima_emocional?.contexto_breve || null
  };

  const emoList = Array.isArray(raw.registros_emocionales) ? raw.registros_emocionales.map(migrateLegacyEmotional) : [];
  if (!isV3 && raw.laboral && (raw.laboral.balance !== null || raw.laboral.desgaste !== null || (raw.laboral.factores || []).length || raw.laboral.positivo)) {
    if (!emoList.some((r) => r.plantilla_id === 'cierre_laboral')) {
      emoList.push(migrateLegacyEmotional({
        plantilla_id: 'cierre_laboral', franja: 'trabajo',
        metricas: { balance: raw.laboral.balance, desgaste: raw.laboral.desgaste },
        factores: raw.laboral.factores || [], positivo: raw.laboral.positivo || null
      }));
    }
  }
  if (!isV3 && Array.isArray(raw.expresiones)) {
    raw.expresiones.forEach((ex) => {
      if (ex && !emoList.some((r) => r.id === ex.id)) emoList.push(migrateLegacyEmotional(ex));
    });
  }
  base.registros_emocionales = emoList;
  base.nota_breve = appendAccumulativeNote(null, raw.nota_breve || null);
  return base;
}

/** @param {object} rawBackup */
export function migrateFullBackupToV3(rawBackup) {
  if (!rawBackup || typeof rawBackup !== 'object') return { days: {}, habits_cfg: [], templates_cfg: [] };
  const days = {};
  const srcDays = rawBackup.days && typeof rawBackup.days === 'object' ? rawBackup.days : {};
  for (const [fechaIso, rec] of Object.entries(srcDays)) {
    days[fechaIso] = migrateRecordToV3(rec, fechaIso);
  }
  const habitsCfg = Array.isArray(rawBackup.habits_cfg)
    ? rawBackup.habits_cfg.map(normalizeHabitDefinition).filter(Boolean)
    : [];
  const templatesCfg = Array.isArray(rawBackup.templates_cfg) ? rawBackup.templates_cfg : [];
  return {
    days,
    habits_cfg: habitsCfg,
    templates_cfg: templatesCfg,
    custom_catalog: rawBackup.custom_catalog || null,
    appearance: rawBackup.appearance || null
  };
}
