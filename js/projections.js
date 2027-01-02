/**
 * js/projections.js — Métricas derivadas y proyección determinista v4.0 (43/8 cols)
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * INVARIANTES (L1/TS-23):
 * - Día sin bloques => columnas _m de Capa 1/2/sin_dato_libre_m en null (nunca 0 falso).
 * - Clima emocional jamás altera tiempos, hábitos, reglas ni contadores de tareas.
 * - FICHAS_DIARIAS_HEADERS (43) y EVENT_HEADERS (8) coinciden 1:1 con apps-script/Code.gs.
 */
import { COACTIVIDAD_TIPOS, EJE_1_INTENCION, EJE_2_COMPANIA, SCHEMA_VERSION } from './schema.js';
import { getActiveHabitsForDay } from './catalogs/habits.js';
import { resolveWorkCalendarForDate } from './catalogs/config-files.js';
import { projectCoactivityMinutes, roundFloat2 } from './utils/curves.js';
import { deriveDuchaMomentoFromBlock, deriveMealNoPhoneState } from './utils/span-milestones.js';
import { computeAutoSleepMinutes, computeUncoveredWindowMinutes, hhmmToLogicalMins, minsToHHMM } from './utils/time.js';

export const FICHAS_DIARIAS_HEADERS = Object.freeze([
  'fecha_iso', 'schema_version', 'jornada_tipo', 'hora_despertar', 'hora_acostarse', 'sueno_m',
  'foco_m', 'gestion_m', 'cuidado_m', 'ocio_m', 'descanso_m', 'deriva_m', 'distraccion_m', 'prorroga_previa_m', 'exceso_post_m', 'sin_dato_libre_m',
  'comp_solo_m', 'comp_familia_m', 'comp_amigos_m', 'comp_conocidos_m',
  'coact_trabajo_movil_m', 'coact_comunicacion_m', 'coact_audio_fondo_m', 'coact_video_m', 'coact_feed_scroll_m',
  'habitos_hechos_n', 'habitos_omitidos_n', 'reglas_cumplidas_n', 'reglas_falladas_n', 'tareas_avanzadas_n', 'tareas_hechas_n',
  'descanso_m10_10', 'lab_balance_m10_10', 'lab_energia_m10_10', 'recepcion_hogar_m10_10', 'cierre_dia_m10_10', 'cierre_ahora_m10_10', 'acostarse_energia_m10_10', 'emociones_tags', 'registros_emocionales_n',
  'nota_breve', 'raw_file_id', 'updated_at_iso'
]);

export const EVENT_HEADERS = Object.freeze([
  'id_evento', 'fecha_iso', 'timestamp_iso', 'origen', 'entidad_id', 'variable', 'valor', 'meta'
]);

const numOrNull = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const findProposed = (record, pid) => (Array.isArray(record.registros_emocionales) ? record.registros_emocionales : []).find((r) => r && r.plantilla_id === pid) || null;

function computeHabitCounters(record, habitsCfg) {
  const hd = record?.habitos_dia || {};
  const rh = record?.registros_habito || {};
  const active = Array.isArray(habitsCfg) ? getActiveHabitsForDay(habitsCfg, record?.jornada_tipo || 'laborable') : [];
  const blockHabitIds = new Set((record?.bloques_tiempo || []).map((b) => b.habito_id || (b.objeto_ref_tipo === 'habito' ? b.objeto_ref_id : null)).filter(Boolean));
  const duchaMom = deriveDuchaMomentoFromBlock(record);
  const comerState = deriveMealNoPhoneState(record, 'comer');
  const cenarState = deriveMealNoPhoneState(record, 'cenar');
  let hHechos = 0, hOmit = 0, rCump = 0, rFall = 0, touched = Boolean(duchaMom || comerState || cenarState);
  const seen = new Set();

  const evalItem = (id, rol, repetible) => {
    if (!id || seen.has(id) || rol === 'marco') return;
    seen.add(id);
    const dEnt = hd[id];
    const rEnt = rh[id];
    if (dEnt?.estado || rEnt?.estado) touched = true;
    if (rol === 'regla') {
      const st = dEnt?.estado || (id === 'comer_sin_movil' ? comerState : (id === 'cenar_sin_movil' ? cenarState : rEnt?.estado));
      if (st === 'cumplido') rCump++;
      else if (st === 'fallado') rFall++;
      return;
    }
    if (dEnt?.estado === 'omitido') { hOmit++; return; }
    if (dEnt?.estado === 'hecho') {
      hHechos += repetible && Array.isArray(dEnt.sesiones) && dEnt.sesiones.length ? dEnt.sesiones.length : 1;
      return;
    }
    if (rEnt?.estado === 'fallado') { hOmit++; return; }
    if (rEnt?.estado === 'cumplido' || (id === 'ducha' && duchaMom && duchaMom !== 'sin_ducha') || blockHabitIds.has(id)) {
      if (id === 'ducha' && duchaMom === 'sin_ducha') hOmit++;
      else hHechos++;
    }
  };

  active.forEach((h) => evalItem(h.id, h.rol, Boolean(h.repetible_dia)));
  const byId = new Map((Array.isArray(habitsCfg) ? habitsCfg : []).map((h) => [h.id, h]));
  for (const id of [...Object.keys(hd), ...Object.keys(rh)]) {
    const def = byId.get(id);
    evalItem(id, def?.rol || (id.includes('sin_movil') ? 'regla' : 'accion'), Boolean(def?.repetible_dia));
  }
  return { habitos_hechos_n: hHechos, habitos_omitidos_n: hOmit, reglas_cumplidas_n: rCump, reglas_falladas_n: rFall, has_activity: touched };
}

/** Calcula métricas agregadas v4.0 sin mutar el registro ni mezclar datos emocionales. */
export function computeDayMetrics(record, options = {}) {
  const blocks = Array.isArray(record?.bloques_tiempo) ? record.bloques_tiempo : [];
  const hasBlocks = blocks.length > 0;
  const eje1 = Object.fromEntries(EJE_1_INTENCION.map((k) => [k, hasBlocks ? 0 : null]));
  const eje2 = Object.fromEntries(EJE_2_COMPANIA.map((k) => [k, hasBlocks ? 0 : null]));
  const coactAuto = Object.fromEntries(COACTIVIDAD_TIPOS.map((k) => [k, hasBlocks ? 0 : null]));
  const coactDrift = Object.fromEntries(COACTIVIDAD_TIPOS.map((k) => [k, hasBlocks ? 0 : null]));
  const taskMins = {}, intervals = [], advSet = new Set(), doneSet = new Set();
  let totalRegM = 0, totalNetM = 0, totalDistM = 0, totalProrPrevM = 0, totalExcesoPostM = 0;

  for (const b of blocks) {
    const dur = Math.max(0, Math.round(Number(b.fin_m) - Number(b.inicio_m)));
    if (dur <= 0) continue;
    const dist = Math.min(dur, Math.max(0, Math.round(Number(b.distraccion_m || 0) || 0)));
    const imp = Math.min(dur - dist, Math.max(0, Math.round(Number(b.imprevisto_externo_m || 0) || 0)));
    const netDur = Math.max(0, dur - dist - imp);
    totalRegM += dur; totalNetM += netDur; totalDistM += dist;
    if (numOrNull(b.prorroga_previa_m) !== null) totalProrPrevM += Math.max(0, Math.round(Number(b.prorroga_previa_m)));
    if (numOrNull(b.exceso_post_m) !== null) totalExcesoPostM += Math.max(0, Math.round(Number(b.exceso_post_m)));
    intervals.push([Number(b.inicio_m), Number(b.fin_m)]);

    // Distribución sin doble conteo: segmentos[] primero, resto al modo principal
    let segUsed = 0;
    for (const seg of (Array.isArray(b.segmentos) ? b.segmentos : [])) {
      if (!seg || !EJE_1_INTENCION.includes(seg.modo)) continue;
      const sd = Math.min(Math.max(0, dur - segUsed), Math.max(0, Math.round(Number(seg.duracion_m || 0))));
      if (sd > 0) { eje1[seg.modo] += sd; segUsed += sd; }
    }
    const mainModo = b.modo || b.eje_1_intencion;
    if (EJE_1_INTENCION.includes(mainModo) && dur > segUsed) eje1[mainModo] += (dur - segUsed);
    const comp = b.compania || b.eje_2_compania;
    if (EJE_2_COMPANIA.includes(comp)) eje2[comp] += dur;

    const seenInBlk = new Set();
    if (Array.isArray(b.tareas_bloque) && b.tareas_bloque.length) {
      for (const tb of b.tareas_bloque) {
        if (!tb?.tarea_id || tb.estado === 'sugerida') continue;
        if (tb.estado === 'hecha') doneSet.add(String(tb.tarea_id));
        else advSet.add(String(tb.tarea_id));
        taskMins[tb.tarea_id] = (taskMins[tb.tarea_id] || 0) + Math.max(0, Math.round(Number(tb.tiempo_m || 0)));
      }
    } else {
      if (b.objeto_ref_tipo === 'tarea' && b.objeto_ref_id) seenInBlk.add(String(b.objeto_ref_id));
      (b.vinculos || []).forEach((v) => { if (v?.tipo === 'tarea' && v.ref_id) seenInBlk.add(String(v.ref_id)); });
      seenInBlk.forEach((tid) => { advSet.add(tid); taskMins[tid] = (taskMins[tid] || 0) + netDur; });
    }
    (b.micro_cierres_ids || []).forEach((id) => { if (id) doneSet.add(String(id)); });

    for (const entry of (b.coactividades || b.coactividad_dispersion || [])) {
      if (!entry || !COACTIVIDAD_TIPOS.includes(entry.tipo)) continue;
      const effM = projectCoactivityMinutes(dur, entry.pct_0_100);
      if (effM === null) continue;
      coactAuto[entry.tipo] += effM;
      if (mainModo === 'deriva') coactDrift[entry.tipo] += effM;
    }
  }
  doneSet.forEach((id) => advSet.delete(id));

  const coactStats = {};
  const overrides = record?.coactividades_override_m || {};
  for (const tipo of COACTIVIDAD_TIPOS) {
    const ovRaw = numOrNull(overrides[tipo]);
    const ov = ovRaw !== null ? Math.max(0, Math.round(ovRaw)) : null;
    coactStats[tipo] = { auto_m: coactAuto[tipo], deriva_m: coactDrift[tipo], override_m: ov, efectivo_m: ov !== null ? ov : coactAuto[tipo] };
  }

  const wakeHHMM = record?.sueno?.hora_despertar || record?.checkins?.despertar || null;
  const prevBedM = options.prevDayRecord?.sueno?.hora_acostarse_m ?? hhmmToLogicalMins(options.prevDayRecord?.checkins?.acostarse);
  const autoSleep = computeAutoSleepMinutes(wakeHHMM, prevBedM);
  const manualSleepM = numOrNull(record?.sueno?.sueno_manual_m);
  const suenoM = manualSleepM !== null ? Math.round(manualSleepM) : (autoSleep ? autoSleep.sueno_m : null);

  let sinDatoLibreM = null;
  if (hasBlocks) {
    const minS = Math.min(...intervals.map((iv) => iv[0]));
    const maxE = Math.max(...intervals.map((iv) => iv[1]));
    const wakeM = hhmmToLogicalMins(wakeHHMM) ?? minS;
    const bedM = record?.sueno?.hora_acostarse_m ?? hhmmToLogicalMins(record?.checkins?.acostarse) ?? maxE;
    const covered = [...intervals];
    if (record?.jornada_tipo === 'laborable') {
      const cal = options.workCalendar ? resolveWorkCalendarForDate(options.workCalendar, record.fecha_iso) : null;
      const ws = cal?.laborable ? cal.inicio_m : (hhmmToLogicalMins(options.workSchedule?.inicio) ?? 480);
      const we = cal?.laborable ? cal.fin_m : (hhmmToLogicalMins(options.workSchedule?.fin) ?? 975);
      if (we > ws) covered.push([ws, we]);
    }
    sinDatoLibreM = bedM > wakeM ? computeUncoveredWindowMinutes(covered, wakeM, bedM) : 0;
  }

  const hab = computeHabitCounters(record, options.habitsCfg);
  const emitHab = hasBlocks || hab.has_activity;
  const emitTasks = hasBlocks || advSet.size > 0 || doneSet.size > 0;

  return {
    has_blocks: hasBlocks,
    total_registered_m: hasBlocks ? totalRegM : null,
    total_net_m: hasBlocks ? totalNetM : null,
    total_distraction_m: hasBlocks ? totalDistM : null,
    total_prorroga_previa_m: hasBlocks ? totalProrPrevM : null,
    total_exceso_post_m: hasBlocks ? totalExcesoPostM : null,
    pureza_foco_pct: hasBlocks && totalRegM > 0 ? roundFloat2((100 * totalNetM) / totalRegM) : null,
    eje_1: eje1, eje_2: eje2, coact_stats: coactStats,
    sin_dato_libre_m: sinDatoLibreM, task_mins: taskMins,
    sueno_m: suenoM, auto_sleep: autoSleep,
    habitos_hechos_n: emitHab ? hab.habitos_hechos_n : null,
    habitos_omitidos_n: emitHab ? hab.habitos_omitidos_n : null,
    reglas_cumplidas_n: emitHab ? hab.reglas_cumplidas_n : null,
    reglas_falladas_n: emitHab ? hab.reglas_falladas_n : null,
    tareas_avanzadas_n: emitTasks ? advSet.size : null,
    tareas_hechas_n: emitTasks ? doneSet.size : null
  };
}

/** Proyecta ficha diaria v4.0 a las 43 columnas exactas de Fichas_Diarias. */
export function projectDayToSheetRow(record, options = {}) {
  const m = computeDayMetrics(record, options);
  const labRec = findProposed(record, 'cierre_laboral');
  const hogarRec = findProposed(record, 'recepcion_hogar');
  const noctRec = findProposed(record, 'cierre_nocturno');
  const allEmoTags = new Set();
  (record?.registros_emocionales || []).forEach((r) => (r?.emociones || []).forEach((e) => allEmoTags.add(e)));
  const wakeHHMM = record?.sueno?.hora_despertar || record?.checkins?.despertar || null;
  const bedHHMM = record?.sueno?.hora_acostarse_m != null ? minsToHHMM(record.sueno.hora_acostarse_m) : (record?.checkins?.acostarse || null);

  return {
    fecha_iso: record.fecha_iso, schema_version: record.schema_version || SCHEMA_VERSION,
    jornada_tipo: record.jornada_tipo || null, hora_despertar: wakeHHMM, hora_acostarse: bedHHMM, sueno_m: m.sueno_m,
    foco_m: m.eje_1.foco, gestion_m: m.eje_1.gestion, cuidado_m: m.eje_1.cuidado,
    ocio_m: m.eje_1.ocio, descanso_m: m.eje_1.descanso, deriva_m: m.eje_1.deriva,
    distraccion_m: m.total_distraction_m, prorroga_previa_m: m.total_prorroga_previa_m,
    exceso_post_m: m.total_exceso_post_m, sin_dato_libre_m: m.sin_dato_libre_m,
    comp_solo_m: m.eje_2.solo, comp_familia_m: m.eje_2.familia, comp_amigos_m: m.eje_2.amigos, comp_conocidos_m: m.eje_2.conocidos,
    coact_trabajo_movil_m: m.coact_stats.trabajo_movil.efectivo_m, coact_comunicacion_m: m.coact_stats.comunicacion.efectivo_m,
    coact_audio_fondo_m: m.coact_stats.audio_fondo.efectivo_m, coact_video_m: m.coact_stats.video.efectivo_m,
    coact_feed_scroll_m: m.coact_stats.feed_scroll.efectivo_m,
    habitos_hechos_n: m.habitos_hechos_n, habitos_omitidos_n: m.habitos_omitidos_n,
    reglas_cumplidas_n: m.reglas_cumplidas_n, reglas_falladas_n: m.reglas_falladas_n,
    tareas_avanzadas_n: m.tareas_avanzadas_n, tareas_hechas_n: m.tareas_hechas_n,
    descanso_m10_10: roundFloat2(record?.sueno?.descanso_m10_10),
    lab_balance_m10_10: roundFloat2(labRec?.metricas?.balance_m10_10 ?? labRec?.metricas?.balance),
    lab_energia_m10_10: roundFloat2(labRec?.metricas?.lab_energia_m10_10 ?? labRec?.metricas?.energia_m10_10),
    recepcion_hogar_m10_10: roundFloat2(hogarRec?.metricas?.clima_m10_10 ?? hogarRec?.metricas?.clima),
    cierre_dia_m10_10: roundFloat2(noctRec?.metricas?.percepcion_dia_m10_10 ?? noctRec?.metricas?.percepcion_dia),
    cierre_ahora_m10_10: roundFloat2(noctRec?.metricas?.sensacion_acostarse_m10_10 ?? noctRec?.metricas?.sensacion_acostarse),
    acostarse_energia_m10_10: roundFloat2(record?.sueno?.acostarse_energia_m10_10),
    emociones_tags: allEmoTags.size ? [...allEmoTags].join('|') : null,
    registros_emocionales_n: (record?.registros_emocionales || []).length,
    nota_breve: record?.nota_breve || null,
    raw_file_id: options.rawFileId ?? record?.raw_file_id ?? null,
    updated_at_iso: record.updated_at_iso || new Date().toISOString()
  };
}

function csvEscape(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildDailyCsv(record, options = {}) {
  const row = projectDayToSheetRow(record, options);
  return `${FICHAS_DIARIAS_HEADERS.join(',')}\n${FICHAS_DIARIAS_HEADERS.map((h) => csvEscape(row[h])).join(',')}`;
}

/** Construye eventos atómicos v4.0 (8 cols: id_evento..meta). */
export function buildAtomicEvents(record) {
  const events = [], ts = record.updated_at_iso || new Date().toISOString();
  const push = (id, origen, entidadId, variable, valor, meta = '') => {
    if (valor === null || valor === undefined || valor === '') return;
    events.push({ id_evento: id, fecha_iso: record.fecha_iso, timestamp_iso: ts, origen, entidad_id: String(entidadId || ''), variable, valor, meta });
  };
  (record.bloques_tiempo || []).forEach((b) => {
    const dur = Math.max(0, b.fin_m - b.inicio_m);
    const modo = b.modo || b.eje_1_intencion, comp = b.compania || b.eje_2_compania;
    const tags = (b.tags || b.objeto_tags || []).join('|');
    push(`${b.id}_modo`, 'bloque', b.id, `bloque_${modo}_m`, dur, `comp=${comp};tags=${tags}`);
    (b.segmentos || []).forEach((s, i) => push(`${b.id}_seg_${i}`, 'bloque', b.id, `seg_${s.modo}_m`, s.duracion_m, `origen=${s.origen}`));
    (b.coactividades || b.coactividad_dispersion || []).forEach((c) => {
      push(`${b.id}_${c.tipo}`, 'coactividad', b.id, `coact_${c.tipo}_m`, projectCoactivityMinutes(dur, c.pct_0_100), `pct=${c.pct_0_100}`);
    });
    (b.tareas_bloque || []).forEach((tb) => {
      if (tb?.tarea_id && tb.estado !== 'sugerida') push(`${b.id}_t_${tb.tarea_id}`, 'tarea', tb.tarea_id, `tarea_${tb.estado}_m`, tb.tiempo_m || 0, `bloque=${b.id};origen=${tb.origen_tiempo}`);
    });
  });
  Object.entries(record.habitos_dia || {}).forEach(([hid, d]) => {
    if (d?.estado) push(`hd_${record.fecha_iso}_${hid}`, d.sesiones !== undefined || hid !== 'sin_movil' ? 'habito' : 'regla', hid, `habito_estado`, d.estado, JSON.stringify(d.datos || {}));
  });
  Object.entries(record.registros_habito || {}).forEach(([hid, reg]) => {
    if (reg?.estado && !record.habitos_dia?.[hid]) push(`hab_${record.fecha_iso}_${hid}`, 'regla', hid, `habito_${hid}`, reg.estado, JSON.stringify(reg.metadatos || {}));
  });
  (record.registros_emocionales || []).forEach((r) => {
    Object.entries(r.metricas || {}).forEach(([k, v]) => push(`${r.id}_${k}`, 'emocional', r.bloque_tiempo_id || r.id, k, v, (r.emociones || []).join('|')));
  });
  return events;
}
