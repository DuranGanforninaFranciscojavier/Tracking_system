/**
 * js/utils/calibration.js — Capacidad diaria, factor de akrasia (α) y Calibración Predictiva (TS-18)
 * PROHIBIDO tocar el DOM desde este módulo.
 * Invariante: Calibración Predictiva (Pilar Organización) = 0 monedas, separada de adherencia α.
 */
import { TASK_MODOS } from './tasks.js';
import { shiftIsoDate } from './time.js';

export const DEFAULT_PLANNING_CONFIG = Object.freeze({
  capacidad_diaria: Object.freeze({
    laborable: Object.freeze({ foco: 90, gestion: 45, cuidado: 45 }),
    no_laborable: Object.freeze({ foco: 150, gestion: 60, cuidado: 60 })
  }),
  akrasia_window_d: 14,
  akrasia_min_sample: 4,
  atc_k: 2.0,
  default_est_m: 30,
  sprint_days: 7
});

const ALPHA_MIN = 0.25;
const ALPHA_MAX = 1.5;

const round2 = (v) => Math.round(v * 100) / 100;

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function normalizeModeMap(raw, fallback) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    foco: clampInt(src.foco, 5, 720, fallback.foco),
    gestion: clampInt(src.gestion, 5, 720, fallback.gestion),
    cuidado: clampInt(src.cuidado, 5, 720, fallback.cuidado)
  };
}

/**
 * Normaliza la configuración de planificación y capacidad diaria (C_plan por modo y tipo de jornada).
 * @param {object|null|undefined} raw
 */
export function normalizePlanningConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cap = src.capacidad_diaria && typeof src.capacidad_diaria === 'object' ? src.capacidad_diaria : {};
  const atcRaw = Number(src.atc_k);
  return {
    capacidad_diaria: {
      laborable: normalizeModeMap(cap.laborable, DEFAULT_PLANNING_CONFIG.capacidad_diaria.laborable),
      no_laborable: normalizeModeMap(cap.no_laborable, DEFAULT_PLANNING_CONFIG.capacidad_diaria.no_laborable)
    },
    akrasia_window_d: clampInt(src.akrasia_window_d, 5, 60, DEFAULT_PLANNING_CONFIG.akrasia_window_d),
    akrasia_min_sample: clampInt(src.akrasia_min_sample, 1, 30, DEFAULT_PLANNING_CONFIG.akrasia_min_sample),
    atc_k: Number.isFinite(atcRaw) && atcRaw >= 0.5 && atcRaw <= 10 ? round2(atcRaw) : DEFAULT_PLANNING_CONFIG.atc_k,
    default_est_m: clampInt(src.default_est_m, 5, 240, DEFAULT_PLANNING_CONFIG.default_est_m),
    sprint_days: clampInt(src.sprint_days, 1, 21, DEFAULT_PLANNING_CONFIG.sprint_days)
  };
}

/**
 * Suma minutos efectivos por modo_vinculado (foco/gestion/cuidado) de los bloques de un día.
 * @param {object} dayRecord
 * @returns {{ foco: number, gestion: number, cuidado: number, has_blocks: boolean }}
 */
export function extractDayModeMinutes(dayRecord) {
  const out = { foco: 0, gestion: 0, cuidado: 0, has_blocks: false };
  const blocks = Array.isArray(dayRecord?.bloques_tiempo) ? dayRecord.bloques_tiempo : [];
  for (const b of blocks) {
    const dur = Math.max(0, Number(b?.fin_m ?? b?.fin_min ?? 0) - Number(b?.inicio_m ?? b?.inicio_min ?? 0));
    if (dur <= 0) continue;
    out.has_blocks = true;
    const mode = String(b?.eje_1_intencion || '').trim().toLowerCase();
    if (mode === 'foco' || mode === 'gestion' || mode === 'cuidado') out[mode] += dur;
  }
  return out;
}

/**
 * Calcula el perfil de akrasia (α) y capacidad real C_real = C_plan * α separando días laborables y no laborables.
 * Si no hay muestra suficiente (< akrasia_min_sample), aplica fallback limpio a C_plan (α = 1.0).
 * @param {object[]} dayRecords — Fichas diarias locales o reconstruidas
 * @param {object|null} [planningConfig]
 * @param {string} [refDateIso]
 */
export function computeAkrasiaProfile(dayRecords = [], planningConfig = null, refDateIso = null) {
  const cfg = normalizePlanningConfig(planningConfig);
  const windowStart = refDateIso ? shiftIsoDate(refDateIso, -(cfg.akrasia_window_d - 1)) : null;

  const buckets = {
    laborable: { days: [], totals: { foco: 0, gestion: 0, cuidado: 0 } },
    no_laborable: { days: [], totals: { foco: 0, gestion: 0, cuidado: 0 } }
  };

  const sorted = (Array.isArray(dayRecords) ? dayRecords : [])
    .filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(String(d.fecha_iso || '')))
    .filter((d) => !refDateIso || (d.fecha_iso <= refDateIso && d.fecha_iso >= windowStart))
    .sort((a, b) => a.fecha_iso.localeCompare(b.fecha_iso));

  for (const d of sorted) {
    const mins = extractDayModeMinutes(d);
    if (!mins.has_blocks) continue;
    const key = d.jornada_tipo === 'laborable' ? 'laborable' : 'no_laborable';
    buckets[key].days.push(d.fecha_iso);
    for (const m of TASK_MODOS) buckets[key].totals[m] += mins[m];
  }

  const buildBucketStats = (key) => {
    const sampleN = buckets[key].days.length;
    const enough = sampleN >= cfg.akrasia_min_sample;
    const res = { sample_n: sampleN, using_fallback: !enough };
    for (const m of TASK_MODOS) {
      const cPlan = cfg.capacidad_diaria[key][m];
      const avgReal = sampleN > 0 ? round2(buckets[key].totals[m] / sampleN) : null;
      const alphaRaw = enough && cPlan > 0 ? round2(avgReal / cPlan) : 1;
      const alpha = enough ? Math.min(ALPHA_MAX, Math.max(ALPHA_MIN, alphaRaw)) : 1;
      const cReal = enough ? Math.max(5, Math.round(cPlan * alpha)) : cPlan;
      res[m] = {
        c_plan_m: cPlan,
        avg_real_m: avgReal,
        alpha_raw: alphaRaw,
        alpha: round2(alpha),
        c_real_m: cReal,
        using_fallback: !enough
      };
    }
    return res;
  };

  return {
    window_d: cfg.akrasia_window_d,
    min_sample: cfg.akrasia_min_sample,
    laborable: buildBucketStats('laborable'),
    no_laborable: buildBucketStats('no_laborable')
  };
}

/**
 * Calcula precisión simétrica y sesgo de una estimación individual.
 * Precisión = 100 * min(real, est) / max(real, est) · Sesgo = (real - est) / est.
 * @param {number|null|undefined} estimadoM
 * @param {number|null|undefined} realM
 */
export function computeTaskCalibration(estimadoM, realM) {
  const est = Number(estimadoM);
  const real = Number(realM);
  if (!Number.isFinite(est) || !Number.isFinite(real) || est <= 0 || real <= 0) return null;
  const precisionPct = round2((100 * Math.min(real, est)) / Math.max(real, est));
  const sesgo = round2((real - est) / est);
  return { estimado_m: Math.round(est), real_m: Math.round(real), precision_pct: precisionPct, sesgo };
}

/**
 * Resume la submétrica de Calibración Predictiva (Pilar Organización, 0 monedas) y genera dataset limpio para ML.
 * Separada de la adherencia diaria (α).
 * @param {object[]} tasks — Tareas con estimado_m y minutos_acumulados (ej. cerradas o con ejecución real)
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
    const est = t.estimado_m_efectivo ?? t.estimado_m;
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
