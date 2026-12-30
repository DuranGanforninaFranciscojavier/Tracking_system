/**
 * js/utils/calibration.js — Configuración Oráculo R2 v2.0 y Calibración Predictiva (TS-19)
 * PROHIBIDO tocar el DOM desde este módulo.
 * Invariante: Calibración Predictiva (Pilar Organización) = 0 monedas.
 * R1 (factor de akrasia α y C_plan por modo) queda suspendido por diseño en R2 v2.0.
 */
import { TASK_MODOS } from './tasks.js';

export const DEFAULT_ORACLE_CONFIG = Object.freeze({
  version: '2.0',
  hofstadter: 1.23,
  default_est_m: 30,
  despierto_lab_m: 990,
  despierto_nolab_m: 900,
  acostarse_default_lab_m: 1440,
  acostarse_default_nolab_m: 1470,
  bio_comida1_m: 35,
  bio_comida2_m: 35,
  bio_ducha_m: 30,
  bio_desayuno_nolab_m: 30,
  colchon_ocio_lab_m: 90,
  colchon_ocio_nolab_m: 240,
  suelo_ocio_compresion_m: 30,
  sequia_umbral: Object.freeze({ foco: 2, gestion: 2, cuidado: 2, area: 2 }),
  sequia_vel: 0.5,
  remate_coef: 1.0,
  dur_ref_m: 30,
  gamma: 0.30,
  u_max: 5.0,
  u_pref_max: 2.0,
  r_mid: 3.0,
  ancla_dura_r: 5.0,
  peso_entorno: Object.freeze({ coche: 10, calle: 8, hablar: 7, pc: 7, casa: 3, movil: 1 }),
  peso_modo: Object.freeze({ foco: 6, gestion: 3, cuidado: 3 }),
  empuje_imp_escala: 1.5,
  sprint_days: 7,
  max_horizon_d: 90
});

export const DEFAULT_PLANNING_CONFIG = DEFAULT_ORACLE_CONFIG;

const round2 = (v) => Math.round(v * 100) / 100;

function clampNum(val, min, max, fallback, isInt = false) {
  const n = Number(val);
  if (val === '' || val === null || val === undefined || !Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return isInt ? Math.round(clamped) : round2(clamped);
}

function normalizeMap(raw, fallback, min, max, isInt = false) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const [k, def] of Object.entries(fallback)) {
    out[k] = clampNum(src[k], min, max, def, isInt);
  }
  return out;
}

/**
 * Normaliza la configuración calibrable del Oráculo R2 v2.0.
 * Acepta envoltorio W1 ({ oraculo_r2_params }) y alias de laboratorio externo.
 * @param {object|null|undefined} raw
 */
export function normalizeOracleConfig(raw) {
  const unwrapped = raw && typeof raw === 'object' && raw.oraculo_r2_params && typeof raw.oraculo_r2_params === 'object'
    ? raw.oraculo_r2_params
    : (raw && typeof raw === 'object' ? raw : {});
  const d = DEFAULT_ORACLE_CONFIG;

  const colchonLab = unwrapped.colchon_ocio_lab_m ?? unwrapped.ocioElastico;
  const seqVel = unwrapped.sequia_vel ?? unwrapped.seqVel;
  const seqUmbral = unwrapped.sequia_umbral ?? unwrapped.seqUmbral;
  const pesoEnt = unwrapped.peso_entorno ?? unwrapped.pesoEntorno;
  const pesoMod = unwrapped.peso_modo ?? unwrapped.pesoModo;
  const empujeEscala = unwrapped.empuje_imp_escala !== undefined
    ? unwrapped.empuje_imp_escala
    : (unwrapped.empMax !== undefined ? Number(unwrapped.empMax) / 4 : d.empuje_imp_escala);

  return {
    version: '2.0',
    hofstadter: clampNum(unwrapped.hofstadter, 1.0, 2.5, d.hofstadter),
    default_est_m: clampNum(unwrapped.default_est_m, 5, 240, d.default_est_m, true),
    despierto_lab_m: clampNum(unwrapped.despierto_lab_m, 240, 1320, d.despierto_lab_m, true),
    despierto_nolab_m: clampNum(unwrapped.despierto_nolab_m, 240, 1320, d.despierto_nolab_m, true),
    acostarse_default_lab_m: clampNum(unwrapped.acostarse_default_lab_m, 1200, 1740, d.acostarse_default_lab_m, true),
    acostarse_default_nolab_m: clampNum(unwrapped.acostarse_default_nolab_m, 1200, 1740, d.acostarse_default_nolab_m, true),
    bio_comida1_m: clampNum(unwrapped.bio_comida1_m, 0, 120, d.bio_comida1_m, true),
    bio_comida2_m: clampNum(unwrapped.bio_comida2_m, 0, 120, d.bio_comida2_m, true),
    bio_ducha_m: clampNum(unwrapped.bio_ducha_m, 0, 120, d.bio_ducha_m, true),
    bio_desayuno_nolab_m: clampNum(unwrapped.bio_desayuno_nolab_m, 0, 120, d.bio_desayuno_nolab_m, true),
    colchon_ocio_lab_m: clampNum(colchonLab, 0, 600, d.colchon_ocio_lab_m, true),
    colchon_ocio_nolab_m: clampNum(unwrapped.colchon_ocio_nolab_m, 0, 720, d.colchon_ocio_nolab_m, true),
    suelo_ocio_compresion_m: clampNum(unwrapped.suelo_ocio_compresion_m, 0, 240, d.suelo_ocio_compresion_m, true),
    sequia_umbral: normalizeMap(seqUmbral, d.sequia_umbral, 0, 30, true),
    sequia_vel: clampNum(seqVel, 0, 5, d.sequia_vel),
    remate_coef: clampNum(unwrapped.remate_coef, 0, 5, d.remate_coef),
    dur_ref_m: clampNum(unwrapped.dur_ref_m, 5, 180, d.dur_ref_m, true),
    gamma: clampNum(unwrapped.gamma, 0, 1.5, d.gamma),
    u_max: clampNum(unwrapped.u_max, 0, 20, d.u_max),
    u_pref_max: clampNum(unwrapped.u_pref_max, 0, 10, d.u_pref_max),
    r_mid: clampNum(unwrapped.r_mid, 0.25, 20, d.r_mid),
    ancla_dura_r: clampNum(unwrapped.ancla_dura_r, 0.5, 30, d.ancla_dura_r),
    peso_entorno: normalizeMap(pesoEnt, d.peso_entorno, 0, 50),
    peso_modo: normalizeMap(pesoMod, d.peso_modo, 0, 50),
    empuje_imp_escala: clampNum(empujeEscala, 0, 10),
    sprint_days: clampNum(unwrapped.sprint_days, 1, 21, d.sprint_days, true),
    max_horizon_d: clampNum(unwrapped.max_horizon_d, 14, 180, d.max_horizon_d, true)
  };
}

export const normalizePlanningConfig = normalizeOracleConfig;

/**
 * Serializa la configuración R2 en formato JSON compatible con el laboratorio externo W1.
 * @param {object} cfg
 */
export function exportOracleConfigJson(cfg) {
  return JSON.stringify({
    oraculo_r2_version: '2.0',
    oraculo_r2_params: normalizeOracleConfig(cfg)
  }, null, 2);
}

/**
 * Parsea y valida un JSON de configuración R2 (propio o exportado por W1).
 * @param {string} jsonStr
 */
export function parseOracleConfigJson(jsonStr) {
  const parsed = JSON.parse(String(jsonStr || ''));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON de configuración R2 inválido');
  }
  return normalizeOracleConfig(parsed);
}

/**
 * Calcula precisión simétrica y sesgo de una estimación inicial frente a tiempo neto real.
 * Precisión = 100 * min(real, est) / max(real, est) · Sesgo = (real - est) / est.
 * @param {number|null|undefined} estimadoInicialM
 * @param {number|null|undefined} realNetoM
 */
export function computeTaskCalibration(estimadoInicialM, realNetoM) {
  const est = Number(estimadoInicialM);
  const real = Number(realNetoM);
  if (!Number.isFinite(est) || !Number.isFinite(real) || est <= 0 || real <= 0) return null;
  const precisionPct = round2((100 * Math.min(real, est)) / Math.max(real, est));
  const sesgo = round2((real - est) / est);
  return { estimado_m: Math.round(est), real_m: Math.round(real), precision_pct: precisionPct, sesgo };
}

/**
 * Resume la submétrica de Calibración Predictiva (Pilar Organización, 0 monedas) y genera dataset limpio para ML.
 * Usa la estimación inicial congelada cuando existe (fallback a estimado_m_efectivo / estimado_m).
 * @param {object[]} tasks
 */
export function computeCalibrationSummary(tasks = []) {
  const samples = [];
  const byModeAcc = {
    foco: { count: 0, prec: 0, sesgo: 0 },
    gestion: { count: 0, prec: 0, sesgo: 0 },
    cuidado: { count: 0, prec: 0, sesgo: 0 }
  };

  for (const t of (Array.isArray(tasks) ? tasks : [])) {
    if (!t || typeof t !== 'object') continue;
    const est = t.estimado_inicial_m ?? t.estimado_m_efectivo ?? t.estimado_m;
    const real = t.minutos_acumulados;
    const cal = computeTaskCalibration(est, real);
    if (!cal) continue;
    const modo = TASK_MODOS.includes(t.modo_efectivo || t.modo_vinculado) ? (t.modo_efectivo || t.modo_vinculado) : 'gestion';
    samples.push({
      id: t.id || '',
      modo,
      importancia: t.importancia_efectiva ?? t.importancia ?? 3,
      entorno: t.entorno || '',
      area: t.area_efectiva || t.area || '',
      ...cal
    });
    byModeAcc[modo].count += 1;
    byModeAcc[modo].prec += cal.precision_pct;
    byModeAcc[modo].sesgo += cal.sesgo;
  }

  const count = samples.length;
  const precAvg = count ? round2(samples.reduce((acc, s) => acc + s.precision_pct, 0) / count) : null;
  const sesgoAvg = count ? round2(samples.reduce((acc, s) => acc + s.sesgo, 0) / count) : null;

  const byMode = {};
  for (const m of TASK_MODOS) {
    const b = byModeAcc[m];
    byMode[m] = {
      count: b.count,
      precision_avg_pct: b.count ? round2(b.prec / b.count) : null,
      sesgo_avg: b.count ? round2(b.sesgo / b.count) : null
    };
  }

  return { count, precision_avg_pct: precAvg, sesgo_avg: sesgoAvg, coins_awarded: 0, by_mode: byMode, samples };
}
