/**
 * js/projections.js — Métricas derivadas y proyección determinista a Sheets/CSV
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * INVARIANTES (L1/L2):
 * - Día sin bloques => columnas _m de Capa 1/2/sin_dato en null (nunca 0 falso).
 * - Clima emocional jamás altera métricas de tiempo, hábitos ni micro_victorias_n.
 * - FICHAS_DIARIAS_HEADERS debe coincidir 1:1 con apps-script/Code.gs.
 */
import { COACTIVIDAD_TIPOS, EJE_1_INTENCION, EJE_2_COMPANIA, SCHEMA_VERSION } from './schema.js';
import { getActiveHabitsForDay } from './catalogs/habits.js';
import { projectCoactivityMinutes, roundFloat2 } from './utils/curves.js';
import { deriveDuchaMomentoFromBlock, deriveMealNoPhoneState } from './utils/span-milestones.js';
import {
  AFTERNOON_WINDOW_MAX_M,
  AFTERNOON_WINDOW_MIN_M,
  computeAutoSleepMinutes,
  computeUncoveredWindowMinutes,
  hhmmToLogicalMins,
  minsToHHMM
} from './utils/time.js';

export const FICHAS_DIARIAS_HEADERS = Object.freeze([
  'fecha_iso', 'schema_version', 'jornada_tipo', 'sueno_m', 'descanso_m10_10',
  'hora_acostarse', 'hora_despertar',
  'foco_m', 'gestion_m', 'cuidado_m', 'ocio_m', 'descanso_m', 'deriva_m', 'sin_dato_tarde_m',
  'comp_solo_m', 'comp_familia_m', 'comp_amigos_m', 'comp_conocidos_m',
  'coact_trabajo_movil_m', 'coact_comunicacion_m', 'coact_audio_fondo_m',
  'coact_video_m', 'coact_feed_scroll_m', 'coact_dispersion_m',
  'ducha_momento', 'ducha_fria_pct', 'comer_sin_movil', 'cenar_sin_movil',
  'habitos_cumplidos_n', 'micro_victorias_n', 'tareas_vinculadas',
  'acostarse_energia_m10_10',
  'lab_balance_m10_10', 'lab_energia_m10_10', 'recepcion_hogar_m10_10',
  'cierre_dia_m10_10', 'cierre_ahora_m10_10',
  'emociones_tags', 'registros_emocionales_n',
  'nota_breve', 'raw_state_json', 'updated_at_iso'
]);

export const EVENT_HEADERS = Object.freeze([
  'id_evento', 'timestamp_iso', 'fecha_iso', 'franja', 'origen', 'variable', 'valor', 'notas'
]);

const numOrNull = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

function findProposed(record, plantillaId) {
  const list = Array.isArray(record.registros_emocionales) ? record.registros_emocionales : [];
  return list.find((r) => r && r.plantilla_id === plantillaId) || null;
}

/**
 * Calcula métricas agregadas del día sin mutar el registro de entrada.
 * @param {object} record
 * @param {{ habitsCfg?: object[], prevDayRecord?: object|null }} [options]
 * @returns {object}
 */
export function computeDayMetrics(record, options = {}) {
  const blocks = Array.isArray(record?.bloques_tiempo) ? record.bloques_tiempo : [];
  const hasBlocks = blocks.length > 0;

  const eje1 = Object.fromEntries(EJE_1_INTENCION.map((k) => [k, hasBlocks ? 0 : null]));
  const eje2 = Object.fromEntries(EJE_2_COMPANIA.map((k) => [k, hasBlocks ? 0 : null]));
  const coactAuto = Object.fromEntries(COACTIVIDAD_TIPOS.map((k) => [k, hasBlocks ? 0 : null]));
  const coactDrift = Object.fromEntries(COACTIVIDAD_TIPOS.map((k) => [k, hasBlocks ? 0 : null]));
  const taskMins = {};
  const intervals = [];
  let totalRegisteredM = 0;
  let totalNetM = 0;
  let totalDistractionM = 0;

  for (const b of blocks) {
    const dur = Math.max(0, Math.round(Number(b.fin_m) - Number(b.inicio_m)));
    if (dur <= 0) continue;
    const dist = Math.min(dur, Math.max(0, Math.round(Number(b.distraccion_m || 0))));
    const netDur = Math.max(0, dur - dist);
    totalRegisteredM += dur;
    totalNetM += netDur;
    totalDistractionM += dist;
    intervals.push([Number(b.inicio_m), Number(b.fin_m)]);
    if (EJE_1_INTENCION.includes(b.eje_1_intencion)) eje1[b.eje_1_intencion] += dur;
    if (EJE_2_COMPANIA.includes(b.eje_2_compania)) eje2[b.eje_2_compania] += dur;

    const seenTasks = new Set();
    if (b.objeto_ref_tipo === 'tarea' && b.objeto_ref_id) seenTasks.add(String(b.objeto_ref_id));
    (b.vinculos || []).forEach((v) => { if (v?.tipo === 'tarea' && v.ref_id) seenTasks.add(String(v.ref_id)); });
    seenTasks.forEach((tid) => { taskMins[tid] = (taskMins[tid] || 0) + netDur; });

    for (const entry of (b.coactividad_dispersion || [])) {
      if (!entry || !COACTIVIDAD_TIPOS.includes(entry.tipo)) continue;
      const effM = projectCoactivityMinutes(dur, entry.pct_0_100);
      if (effM === null) continue;
      coactAuto[entry.tipo] += effM;
      if (b.eje_1_intencion === 'deriva') coactDrift[entry.tipo] += effM;
    }
  }

  const coactStats = {};
  const overrides = record?.coactividades_override_m || {};
  for (const tipo of COACTIVIDAD_TIPOS) {
    const ovRaw = numOrNull(overrides[tipo]);
    const ov = ovRaw !== null ? Math.max(0, Math.round(ovRaw)) : null;
    coactStats[tipo] = {
      auto_m: coactAuto[tipo],
      deriva_m: coactDrift[tipo],
      override_m: ov,
      efectivo_m: ov !== null ? ov : coactAuto[tipo]
    };
  }

  const sinDatoTardeM = hasBlocks
    ? computeUncoveredWindowMinutes(intervals, AFTERNOON_WINDOW_MIN_M, AFTERNOON_WINDOW_MAX_M)
    : null;

  const wakeHHMM = record?.sueno?.hora_despertar || record?.checkins?.despertar || null;
  const prevBedM = options.prevDayRecord?.sueno?.hora_acostarse_m
    ?? hhmmToLogicalMins(options.prevDayRecord?.checkins?.acostarse);
  const autoSleep = computeAutoSleepMinutes(wakeHHMM, prevBedM);
  const manualSleepM = numOrNull(record?.sueno?.sueno_manual_m);
  const suenoM = manualSleepM !== null ? Math.round(manualSleepM) : (autoSleep ? autoSleep.sueno_m : null);

  // Hábitos y micro-victorias (puramente conductuales; blindados ante datos emocionales).
  const activeHabits = Array.isArray(options.habitsCfg)
    ? getActiveHabitsForDay(options.habitsCfg, record?.jornada_tipo || 'laborable')
    : [];
  const habRegs = record?.registros_habito || {};
  let habitosCumplidosN = 0;
  let microVictoriasN = 0;

  const duchaMomento = deriveDuchaMomentoFromBlock(record);
  const comerState = deriveMealNoPhoneState(record, 'comer');
  const cenarState = deriveMealNoPhoneState(record, 'cenar');
  if (activeHabits.length > 0) {
    for (const h of activeHabits) {
      const reg = habRegs[h.id];
      if (h.id === 'ducha') {
        if (duchaMomento === 'antes_comer') { habitosCumplidosN++; if (h.micro_victoria) microVictoriasN++; }
        else if (duchaMomento === 'tarde_noche' || (reg?.estado === 'cumplido' && duchaMomento !== 'sin_ducha')) habitosCumplidosN++;
      } else {
        const effState = h.id === 'comer_sin_movil' ? comerState : (h.id === 'cenar_sin_movil' ? cenarState : reg?.estado);
        if (effState === 'cumplido') { habitosCumplidosN++; if (h.micro_victoria) microVictoriasN++; }
      }
    }
  } else {
    for (const reg of Object.values(habRegs)) {
      if (reg?.estado === 'cumplido') habitosCumplidosN++;
    }
  }
  const hasHabitActivity = Boolean(duchaMomento || comerState || cenarState)
    || Object.values(habRegs).some((r) => r && r.estado !== null && r.estado !== undefined);

  return {
    has_blocks: hasBlocks,
    total_registered_m: hasBlocks ? totalRegisteredM : null,
    total_net_m: hasBlocks ? totalNetM : null,
    total_distraction_m: hasBlocks ? totalDistractionM : null,
    pureza_foco_pct: hasBlocks && totalRegisteredM > 0 ? roundFloat2((100 * totalNetM) / totalRegisteredM) : null,
    eje_1: eje1,
    eje_2: eje2,
    coact_stats: coactStats,
    sin_dato_tarde_m: sinDatoTardeM,
    task_mins: taskMins,
    sueno_m: suenoM,
    auto_sleep: autoSleep,
    habitos_cumplidos_n: activeHabits.length > 0 || hasHabitActivity ? habitosCumplidosN : null,
    habitos_total_n: activeHabits.length,
    micro_victorias_n: hasHabitActivity ? microVictoriasN : (hasBlocks ? 0 : null)
  };
}

/**
 * Proyecta una ficha diaria v3.0 a la fila exacta de Fichas_Diarias (null = celda vacía).
 * @param {object} record
 * @param {{ habitsCfg?: object[], prevDayRecord?: object|null, includeRawJson?: boolean }} [options]
 * @returns {object}
 */
export function projectDayToSheetRow(record, options = {}) {
  const m = computeDayMetrics(record, options);
  const duchaReg = record?.registros_habito?.ducha || null;
  const labRec = findProposed(record, 'cierre_laboral');
  const hogarRec = findProposed(record, 'recepcion_hogar');
  const noctRec = findProposed(record, 'cierre_nocturno');
  const allEmoTags = new Set();
  (record?.registros_emocionales || []).forEach((r) => (r?.emociones || []).forEach((e) => allEmoTags.add(e)));

  const tareasStr = Object.entries(m.task_mins).map(([id, min]) => `${id}:${min}m`).join('|');
  const wakeHHMM = record?.sueno?.hora_despertar || record?.checkins?.despertar || null;
  const bedHHMM = record?.sueno?.hora_acostarse_m !== null && record?.sueno?.hora_acostarse_m !== undefined
    ? minsToHHMM(record.sueno.hora_acostarse_m)
    : (record?.checkins?.acostarse || null);
  const duchasPct = roundFloat2(duchaReg?.metadatos?.fria_pct ?? duchaReg?.metadatos?.porcentaje_pct);

  return {
    fecha_iso: record.fecha_iso,
    schema_version: record.schema_version || SCHEMA_VERSION,
    jornada_tipo: record.jornada_tipo || null,
    sueno_m: m.sueno_m,
    descanso_m10_10: roundFloat2(record?.sueno?.descanso_m10_10),
    hora_acostarse: bedHHMM,
    hora_despertar: wakeHHMM,
    foco_m: m.eje_1.foco,
    gestion_m: m.eje_1.gestion,
    cuidado_m: m.eje_1.cuidado,
    ocio_m: m.eje_1.ocio,
    descanso_m: m.eje_1.descanso,
    deriva_m: m.eje_1.deriva,
    sin_dato_tarde_m: m.sin_dato_tarde_m,
    comp_solo_m: m.eje_2.solo,
    comp_familia_m: m.eje_2.familia,
    comp_amigos_m: m.eje_2.amigos,
    comp_conocidos_m: m.eje_2.conocidos,
    coact_trabajo_movil_m: m.coact_stats.trabajo_movil.efectivo_m,
    coact_comunicacion_m: m.coact_stats.comunicacion.efectivo_m,
    coact_audio_fondo_m: m.coact_stats.audio_fondo.efectivo_m,
    coact_video_m: m.coact_stats.video.efectivo_m,
    coact_feed_scroll_m: m.coact_stats.feed_scroll.efectivo_m,
    coact_dispersion_m: m.coact_stats.dispersion.efectivo_m,
    ducha_momento: deriveDuchaMomentoFromBlock(record),
    ducha_fria_pct: duchasPct,
    comer_sin_movil: deriveMealNoPhoneState(record, 'comer'),
    cenar_sin_movil: deriveMealNoPhoneState(record, 'cenar'),
    habitos_cumplidos_n: m.habitos_cumplidos_n,
    micro_victorias_n: m.micro_victorias_n,
    tareas_vinculadas: tareasStr || null,
    acostarse_energia_m10_10: roundFloat2(record?.sueno?.acostarse_energia_m10_10),
    lab_balance_m10_10: roundFloat2(labRec?.metricas?.balance_m10_10 ?? labRec?.metricas?.balance),
    lab_energia_m10_10: roundFloat2(labRec?.metricas?.lab_energia_m10_10 ?? labRec?.metricas?.energia_m10_10),
    recepcion_hogar_m10_10: roundFloat2(hogarRec?.metricas?.clima_m10_10 ?? hogarRec?.metricas?.clima),
    cierre_dia_m10_10: roundFloat2(noctRec?.metricas?.percepcion_dia_m10_10 ?? noctRec?.metricas?.percepcion_dia),
    cierre_ahora_m10_10: roundFloat2(noctRec?.metricas?.sensacion_acostarse_m10_10 ?? noctRec?.metricas?.sensacion_acostarse),
    emociones_tags: allEmoTags.size ? [...allEmoTags].join('|') : null,
    registros_emocionales_n: (record?.registros_emocionales || []).length,
    nota_breve: record?.nota_breve || null,
    raw_state_json: options.includeRawJson === false ? null : JSON.stringify(record),
    updated_at_iso: record.updated_at_iso || new Date().toISOString()
  };
}

function csvEscape(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** @param {object} record @param {object} [options] */
export function buildDailyCsv(record, options = {}) {
  const row = projectDayToSheetRow(record, { ...options, includeRawJson: false });
  const headers = FICHAS_DIARIAS_HEADERS.filter((h) => h !== 'raw_state_json');
  return `${headers.join(',')}\n${headers.map((h) => csvEscape(row[h])).join(',')}`;
}

/**
 * Construye eventos atómicos largos compatibles con la pestaña Eventos_Atomicos.
 * @param {object} record
 * @returns {object[]}
 */
export function buildAtomicEvents(record) {
  const events = [];
  const ts = record.updated_at_iso || new Date().toISOString();
  const push = (id, franja, origen, variable, valor, notas = '') => {
    if (valor === null || valor === undefined || valor === '') return;
    events.push({ id_evento: id, timestamp_iso: ts, fecha_iso: record.fecha_iso, franja, origen, variable, valor, notas });
  };

  (record.bloques_tiempo || []).forEach((b) => {
    const dur = Math.max(0, b.fin_m - b.inicio_m);
    const meta = `eje2=${b.eje_2_compania};tags=${(b.objeto_tags || []).join('|')}`;
    push(`${b.id}_eje1`, 'bloque', b.origen, `bloque_${b.eje_1_intencion}_m`, dur, meta);
    (b.coactividad_dispersion || []).forEach((c) => {
      const cm = projectCoactivityMinutes(dur, c.pct_0_100);
      push(`${b.id}_${c.tipo}`, 'bloque', 'coactividad', `coact_${c.tipo}_m`, cm, `pct=${c.pct_0_100}`);
    });
  });

  Object.entries(record.registros_habito || {}).forEach(([hid, reg]) => {
    if (reg?.estado) push(`hab_${record.fecha_iso}_${hid}`, 'dia', 'habito', `habito_${hid}`, reg.estado, JSON.stringify(reg.metadatos || {}));
  });

  (record.registros_emocionales || []).forEach((r) => {
    Object.entries(r.metricas || {}).forEach(([k, v]) => {
      push(`${r.id}_${k}`, r.franja, r.plantilla_id, k, v, (r.emociones || []).join('|'));
    });
  });
  return events;
}
