/**
 * js/utils/oracle-clock.js — Base de Tiempo, Pureza de Foco y Reloj Unificado Oráculo R2 v2.0 (TS-19)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { DEFAULT_WORK_SCHEDULE, normalizeWorkSchedule } from './day-slots.js';
import { normalizeOracleConfig } from './calibration.js';
import { hhmmToLogicalMins, isWeekendIso, shiftIsoDate } from './time.js';

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Calcula tiempo neto y Pureza de Foco de un bloque (Formulas!B2:B3).
 * @param {number} relojM
 * @param {number} [distraccionM]
 */
export function computeBlockFocusPurity(relojM, distraccionM = 0) {
  const reloj = Math.max(0, Number(relojM) || 0);
  const dist = Math.min(reloj, Math.max(0, Number(distraccionM) || 0));
  const neto = Math.max(0, reloj - dist);
  const pureza01 = reloj > 0 ? neto / reloj : 0;
  return {
    reloj_m: round2(reloj),
    distraccion_m: round2(dist),
    neto_m: round2(neto),
    pureza_0_1: round2(pureza01),
    pureza_pct: round2(pureza01 * 100)
  };
}

/**
 * Calcula estado de tiempo vivo de una tarea (Formulas!B4:B8).
 * Mantiene float exacto en duracion_efectiva_m sin redondeo prematuro.
 * @param {object} node
 * @param {object|null} [extMeta]
 * @param {object} [rawCfg]
 * @param {number} [extraNetM]
 */
export function computeTaskTimeState(node, extMeta = null, rawCfg = null, extraNetM = 0) {
  const cfg = normalizeOracleConfig(rawCfg);
  const ext = extMeta && typeof extMeta === 'object' ? extMeta : {};
  const rawSteps = Array.isArray(node?.pasos) && node.pasos.length
    ? node.pasos
    : (Array.isArray(ext.pasos) ? ext.pasos : []);
  const pasos = rawSteps
    .map((p) => ({ m: Number(p?.estimado_m ?? p?.minutos_m ?? 0) || 0, done: Boolean(p?.hecha ?? p?.hecho) }))
    .filter((p) => p.m > 0);
  const usaPasos = Boolean(pasos.length > 0 || ext.usa_pasos);
  const sumPasosTotal = pasos.reduce((s, p) => s + p.m, 0);
  const sumPasosPend = pasos.filter((p) => !p.done).reduce((s, p) => s + p.m, 0);

  const estDirecto = Number(node?.estimado_inicial_m ?? ext.estimado_inicial_m ?? node?.estimado_m_efectivo ?? node?.estimado_m ?? 0) || 0;
  const estInicial = usaPasos
    ? Math.max(0, Number(node?.estimado_inicial_m ?? ext.suma_pasos_inicial_m ?? sumPasosTotal ?? estDirecto) || 0)
    : Math.max(0, estDirecto);

  const netoAcum = Math.max(0, Number(node?.minutos_acumulados || 0) + Math.max(0, Number(extraNetM || 0)));
  const nodeRest = node?.restante_vivo_m !== undefined && node?.restante_vivo_m !== null && node?.restante_vivo_m !== ''
    ? Number(node.restante_vivo_m)
    : null;
  const manualRest = Number(ext.restante_manual_m || 0) || 0;
  const restanteVivo = nodeRest !== null && Number.isFinite(nodeRest)
    ? Math.max(0, nodeRest)
    : (usaPasos
      ? Math.max(0, Number(ext.suma_pasos_pendientes_m ?? sumPasosPend))
      : (manualRest > 0 ? manualRest : Math.max(0, estInicial - netoAcum)));

  const errEff = Math.max(0, Math.abs(netoAcum - estInicial) - cfg.calibracion_banda_muerta_m);
  const precisionOrg = estInicial > 0 && netoAcum > 0
    ? round2(100 * (1 - errEff / Math.max(netoAcum, estInicial)))
    : null;

  const baseForOracle = restanteVivo > 0 ? restanteVivo : (estInicial > 0 ? 5 : cfg.default_est_m);
  const durEff = baseForOracle * cfg.hofstadter;

  return {
    usa_pasos: usaPasos,
    estimado_inicial_m: estInicial,
    neto_acumulado_m: netoAcum,
    restante_vivo_m: restanteVivo,
    precision_org_pct: precisionOrg,
    duracion_efectiva_m: durEff,
    sin_estimacion: estInicial <= 0 && restanteVivo <= 0
  };
}

/** @param {boolean} isLab @param {object} [rawCfg] */
export function computeBiologicalMinutes(isLab, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const baseLab = cfg.bio_comida1_m + cfg.bio_comida2_m + cfg.bio_ducha_m;
  return isLab ? baseLab : baseLab + cfg.bio_desayuno_nolab_m;
}

/** @param {{ inicio?: string, fin?: string }|null} [workSchedule] */
export function computeWorkMinutes(workSchedule = DEFAULT_WORK_SCHEDULE) {
  const sched = normalizeWorkSchedule(workSchedule);
  const s = hhmmToLogicalMins(sched.inicio) ?? 480;
  const e = hhmmToLogicalMins(sched.fin) ?? 975;
  return Math.max(0, e - s);
}

/**
 * Estima mantenimiento biológico aún pendiente hoy según los checkins ya fichados.
 * @param {object|null} todayRecord
 * @param {boolean} isLab
 * @param {number|null} nowM
 * @param {object} [rawCfg]
 */
export function computePendingBioToday(todayRecord, isLab, nowM, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const ch = todayRecord?.checkins || {};
  let pending = 0;
  if (!ch.comer && (nowM === null || nowM < 960)) pending += cfg.bio_comida1_m;
  if (!ch.cenar) pending += cfg.bio_comida2_m;
  if (!ch.ducha) pending += cfg.bio_ducha_m;
  if (!isLab && !ch.despertar && (nowM === null || nowM < 720)) pending += cfg.bio_desayuno_nolab_m;
  return pending;
}

/**
 * Calcula capacidad diaria normal y comprimida (Formulas!B9:B18).
 * @param {object} params
 * @param {object} [rawCfg]
 */
export function computeDayCapacityMetrics(params = {}, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const isLab = Boolean(params.isLab);
  const bioM = computeBiologicalMinutes(isLab, cfg);
  const workM = isLab ? Math.max(0, Number(params.workM ?? computeWorkMinutes(params.workSchedule))) : 0;
  const fijosM = Math.max(0, Number(params.fijosM || 0));
  const colchonM = isLab ? cfg.colchon_ocio_lab_m : cfg.colchon_ocio_nolab_m;
  const sueloM = cfg.suelo_ocio_compresion_m;

  if (params.isToday && params.fisicoRestanteM !== undefined && params.fisicoRestanteM !== null) {
    const fisicoRestM = Math.max(0, Number(params.fisicoRestanteM));
    const bioPendM = Math.max(0, Number(params.bioPendienteM ?? bioM));
    const workRestM = Math.max(0, Number(params.workRestanteM || 0));
    const fijosRestM = Math.max(0, Number(params.fijosRestanteM ?? fijosM));
    const libreBrutoHoy = Math.max(0, fisicoRestM - workRestM - fijosRestM - bioPendM);
    return {
      is_lab: isLab,
      is_today: true,
      bio_m: bioM,
      bio_pendiente_m: bioPendM,
      work_m: workRestM,
      fijos_m: fijosRestM,
      libre_bruto_m: libreBrutoHoy,
      disponible_normal_m: Math.max(0, libreBrutoHoy - colchonM),
      disponible_comprimido_m: Math.max(0, libreBrutoHoy - sueloM),
      colchon_m: colchonM,
      suelo_m: sueloM
    };
  }

  const despiertoM = Math.max(0, Number(params.despiertoM ?? (isLab ? cfg.despierto_lab_m : cfg.despierto_nolab_m)));
  const libreBrutoM = Math.max(0, despiertoM - workM - fijosM - bioM);
  return {
    is_lab: isLab,
    is_today: Boolean(params.isToday),
    bio_m: bioM,
    work_m: workM,
    fijos_m: fijosM,
    libre_bruto_m: libreBrutoM,
    disponible_normal_m: Math.max(0, libreBrutoM - colchonM),
    disponible_comprimido_m: Math.max(0, libreBrutoM - sueloM),
    colchon_m: colchonM,
    suelo_m: sueloM
  };
}

function parseIsoDayNumber(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return null;
  const [y, m, d] = String(iso).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/**
 * Construye el reloj unificado de horizonte dinámico (cola única con dos niveles normal/comprimido).
 * @param {object} opts
 */
export function buildOracleHorizonClock(opts = {}) {
  const cfg = normalizeOracleConfig(opts.config);
  const refDateIso = opts.refDateIso || new Date().toISOString().slice(0, 10);
  const refNum = parseIsoDayNumber(refDateIso);
  const workSchedule = normalizeWorkSchedule(opts.workSchedule);
  const workFullM = computeWorkMinutes(workSchedule);
  const wStart = hhmmToLogicalMins(workSchedule.inicio) ?? 480;
  const wEnd = hhmmToLogicalMins(workSchedule.fin) ?? 975;
  const byDateRec = new Map((Array.isArray(opts.dayRecords) ? opts.dayRecords : []).map((d) => [d.fecha_iso, d]));
  const overrides = opts.dayTypeOverrides || {};
  const fijosByDate = opts.fixedCommitmentsByDate || {};

  let horizonD = Math.max(14, Number(opts.minHorizonDays || 14));
  for (const dt of (Array.isArray(opts.targetDates) ? opts.targetDates : [])) {
    const tNum = parseIsoDayNumber(dt);
    if (tNum !== null && refNum !== null) {
      horizonD = Math.max(horizonD, (tNum - refNum) + 7);
    }
  }
  horizonD = Math.min(cfg.max_horizon_d, horizonD);

  const days = [];
  let cumNorm = 0;
  let cumComp = 0;
  for (let idx = 0; idx < horizonD; idx++) {
    const iso = shiftIsoDate(refDateIso, idx);
    const rec = byDateRec.get(iso) || (idx === 0 ? opts.todayRecord : null);
    const forced = overrides[iso];
    const jt = forced || rec?.jornada_tipo || (isWeekendIso(iso) ? 'finde' : 'laborable');
    const isLab = jt === 'laborable';
    const fijosM = Math.max(0, Number(fijosByDate[iso] || 0));

    let metrics;
    if (idx === 0 && opts.useTodayRemaining && opts.nowM !== null && opts.nowM !== undefined) {
      const nowM = Math.round(Number(opts.nowM));
      const bedM = rec?.sueno?.hora_acostarse_m
        ?? hhmmToLogicalMins(rec?.checkins?.acostarse)
        ?? (isLab ? cfg.acostarse_default_lab_m : cfg.acostarse_default_nolab_m);
      const fisicoRestM = Math.max(0, bedM - nowM);
      const workRestM = isLab ? Math.max(0, wEnd - Math.max(nowM, wStart)) : 0;
      const bioPendM = opts.pendingBioM !== undefined
        ? opts.pendingBioM
        : computePendingBioToday(rec, isLab, nowM, cfg);
      metrics = computeDayCapacityMetrics({
        isLab, isToday: true, fisicoRestanteM: fisicoRestM, workRestanteM: workRestM,
        fijosRestanteM: fijosM, bioPendienteM: bioPendM
      }, cfg);
    } else {
      metrics = computeDayCapacityMetrics({
        isLab, isToday: idx === 0, workM: workFullM, fijosM
      }, cfg);
    }

    cumNorm += metrics.disponible_normal_m;
    cumComp += metrics.disponible_comprimido_m;
    days.push({
      day_idx: idx,
      fecha_iso: iso,
      jornada_tipo: jt,
      ...metrics,
      cum_normal_m: cumNorm,
      cum_comprimido_m: cumComp
    });
  }

  const avgNorm = Math.max(30, cumNorm / Math.max(1, days.length));
  const avgComp = Math.max(30, cumComp / Math.max(1, days.length));

  const getFreeMinutesUntil = (targetIso, compressed = false) => {
    const tNum = parseIsoDayNumber(targetIso);
    if (tNum === null || refNum === null) return Infinity;
    const diff = tNum - refNum;
    const avg = compressed ? avgComp : avgNorm;
    if (diff < 0) return Math.round(diff * avg);
    if (diff < days.length) return compressed ? days[diff].cum_comprimido_m : days[diff].cum_normal_m;
    const tail = compressed ? days[days.length - 1].cum_comprimido_m : days[days.length - 1].cum_normal_m;
    return Math.round(tail + (diff - (days.length - 1)) * avg);
  };

  const getDayByMinutes = (tEndM, compressed = false) => {
    const target = Math.max(1, Math.ceil(Number(tEndM) || 0));
    for (const d of days) {
      const cap = compressed ? d.cum_comprimido_m : d.cum_normal_m;
      if (target <= cap) return { day_idx: d.day_idx, fecha_fin_est: d.fecha_iso };
    }
    const last = days[days.length - 1];
    const extra = Math.ceil((target - (compressed ? last.cum_comprimido_m : last.cum_normal_m)) / (compressed ? avgComp : avgNorm));
    return { day_idx: last.day_idx + extra, fecha_fin_est: shiftIsoDate(last.fecha_iso, extra) };
  };

  const sprintPoolM = (sprintDays = cfg.sprint_days) => {
    const idx = Math.min(days.length - 1, Math.max(0, Math.round(sprintDays) - 1));
    return days[idx]?.cum_normal_m || avgNorm;
  };

  return { ref_date_iso: refDateIso, days, avg_normal_m: avgNorm, avg_comprimido_m: avgComp, getFreeMinutesUntil, getDayByMinutes, sprintPoolM };
}
