/**
 * js/utils/scheduler.js — Motor de Planificación por reloj acumulado t, ATC + 2-opt y sprint (TS-18)
 * PROHIBIDO tocar el DOM desde este módulo.
 * Colas independientes por modo_vinculado (foco, gestion, cuidado) sin añadir columnas al Sheet.
 */
import { TASK_MODOS } from './tasks.js';
import { isWeekendIso, shiftIsoDate } from './time.js';
import { computeAkrasiaProfile, normalizePlanningConfig } from './calibration.js';

const IMPORTANCE_WEIGHT = Object.freeze({ 5: 16, 4: 8, 3: 4, 2: 2, 1: 1 });
const HARD_TARDINESS_MULT = 100;
const SOFT_TARDINESS_MULT = 25;
const MAX_HORIZON_DAYS = 180;

function parseIsoDayNumber(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function getDayRealCapacity(fechaIso, mode, akrasia, dayTypeOverrides) {
  const forced = dayTypeOverrides?.[fechaIso];
  const isLab = forced ? forced === 'laborable' : !isWeekendIso(fechaIso);
  const bucket = isLab ? akrasia.laborable : akrasia.no_laborable;
  return Math.max(5, Number(bucket?.[mode]?.c_real_m || 30));
}

/**
 * Construye calendario de capacidad acumulada por día para un modo_vinculado dado.
 * Permite mapear fechas (YYYY-MM-DD) ↔ minutos de reloj acumulado t.
 */
function buildModeCalendar(refDateIso, mode, akrasia, dayTypeOverrides = {}) {
  const refNum = parseIsoDayNumber(refDateIso);
  const cumEnd = []; // cumEnd[k] = capacidad acumulada al final del día offset k (k=0 es refDateIso)
  const dates = [];
  let acc = 0;
  for (let k = 0; k < MAX_HORIZON_DAYS; k++) {
    const iso = shiftIsoDate(refDateIso, k);
    acc += getDayRealCapacity(iso, mode, akrasia, dayTypeOverrides);
    dates.push(iso);
    cumEnd.push(acc);
  }
  const avgDaily = Math.max(5, acc / MAX_HORIZON_DAYS);

  const dateToDueMinutes = (targetIso) => {
    const tNum = parseIsoDayNumber(targetIso);
    if (tNum === null || refNum === null) return null;
    const diff = tNum - refNum;
    if (diff < 0) return Math.round(diff * avgDaily); // vencida antes de hoy -> d_j < 0
    if (diff < cumEnd.length) return cumEnd[diff];
    return Math.round(cumEnd[cumEnd.length - 1] + (diff - (cumEnd.length - 1)) * avgDaily);
  };

  const minutesToFinishDate = (tEndM) => {
    const target = Math.max(1, Math.ceil(tEndM));
    for (let k = 0; k < cumEnd.length; k++) {
      if (target <= cumEnd[k]) return { fecha_fin_est: dates[k], dias_hasta_fin: k };
    }
    const extraDays = Math.ceil((target - cumEnd[cumEnd.length - 1]) / avgDaily);
    const totalOffset = (cumEnd.length - 1) + extraDays;
    return { fecha_fin_est: shiftIsoDate(refDateIso, totalOffset), dias_hasta_fin: totalOffset };
  };

  const sprintPoolM = (days) => {
    const idx = Math.min(cumEnd.length - 1, Math.max(0, Math.round(days) - 1));
    return cumEnd[idx] || avgDaily;
  };

  return { dateToDueMinutes, minutesToFinishDate, sprintPoolM, avgDaily };
}

function makeJob(node, calendar, defaultEstM) {
  const imp = Math.min(5, Math.max(1, Number(node.importancia_efectiva || 3)));
  const rem = node.tiempo_restante_m !== null && node.tiempo_restante_m !== undefined
    ? node.tiempo_restante_m
    : node.estimado_m_efectivo;
  const p = Math.max(5, Math.round(Number(rem > 0 ? rem : defaultEstM)));
  const dHard = calendar.dateToDueMinutes(node.fecha_limite);
  const dSoft = calendar.dateToDueMinutes(node.fecha_propuesta);
  return {
    id: node.id,
    node,
    imp,
    w: IMPORTANCE_WEIGHT[imp] || 4,
    p,
    dHard,
    dSoft,
    blocked: node.estado === 'esperando'
  };
}

/**
 * Función objetivo jerárquica para evaluar una secuencia de trabajos en una cola:
 * 1) Minimizar tardiness ponderada en vencimientos duros (fecha_limite)
 * 2) Minimizar tardiness ponderada en fechas preferibles/blandas (fecha_propuesta)
 * 3) Minimizar weighted completion time (WSPT: sum w_j * C_j)
 */
function evaluateSequenceCost(seq, startT = 0) {
  let t = startT;
  let cost = 0;
  for (const job of seq) {
    t += job.p;
    if (job.dHard !== null && t > job.dHard) cost += HARD_TARDINESS_MULT * job.w * (t - job.dHard);
    if (job.dSoft !== null && t > job.dSoft) cost += SOFT_TARDINESS_MULT * job.w * (t - job.dSoft);
    cost += job.w * t;
  }
  return cost;
}

/**
 * Construcción voraz por regla ATC (Apparent Tardiness Cost) sensible al reloj acumulado t.
 */
function constructAtcSequence(jobs, startT, atcK) {
  const remaining = [...jobs];
  const ordered = [];
  let t = startT;

  while (remaining.length > 0) {
    const pBar = Math.max(5, remaining.reduce((s, j) => s + j.p, 0) / remaining.length);
    let bestIdx = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const j = remaining[i];
      let urgency = 0.25;
      if (j.dHard !== null) {
        const slack = Math.max(0, j.dHard - j.p - t);
        urgency = 1.6 * Math.exp(-slack / (atcK * pBar));
        if (j.dHard - j.p - t < 0) urgency *= 1.35; // ya en riesgo real
      } else if (j.dSoft !== null) {
        const slack = Math.max(0, j.dSoft - j.p - t);
        urgency = Math.max(0.25, 0.9 * Math.exp(-slack / (atcK * pBar)));
      }
      const score = (j.w / j.p) * urgency;
      if (score > bestScore + 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && j.imp > remaining[bestIdx].imp)) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const picked = remaining.splice(bestIdx, 1)[0];
    ordered.push(picked);
    t += picked.p;
  }
  return ordered;
}

/**
 * Pasada local 2-opt (intercambios en cola) que reduce la función objetivo jerárquica.
 */
function refineSequence2Opt(seq, startT = 0) {
  if (seq.length < 2) return seq;
  const arr = [...seq];
  let bestCost = evaluateSequenceCost(arr, startT);
  const limit = Math.min(arr.length, 60);
  let improved = true;
  let passes = 0;

  while (improved && passes < 6) {
    improved = false;
    passes += 1;
    for (let i = 0; i < limit - 1; i++) {
      for (let j = i + 1; j < limit; j++) {
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
        const nextCost = evaluateSequenceCost(arr, startT);
        if (nextCost + 1e-6 < bestCost) {
          bestCost = nextCost;
          improved = true;
        } else {
          arr[j] = arr[i];
          arr[i] = tmp;
        }
      }
    }
  }
  return arr;
}

/**
 * Planifica una cola independiente de un modo_vinculado respetando la barrera activa -> esperando.
 */
export function scheduleModeQueue(nodes, mode, calendar, cfg) {
  const jobs = (Array.isArray(nodes) ? nodes : []).map((n) => makeJob(n, calendar, cfg.default_est_m));
  const activeJobs = jobs.filter((j) => !j.blocked);
  const waitingJobs = jobs.filter((j) => j.blocked);

  const activeOrdered = refineSequence2Opt(constructAtcSequence(activeJobs, 0, cfg.atc_k), 0);
  const activeTotalM = activeOrdered.reduce((s, j) => s + j.p, 0);
  const waitingOrdered = refineSequence2Opt(constructAtcSequence(waitingJobs, activeTotalM, cfg.atc_k), activeTotalM);

  const finalSeq = [...activeOrdered, ...waitingOrdered];
  const poolM = calendar.sprintPoolM(cfg.sprint_days);
  const items = [];
  let t = 0;
  let usedInSprint = 0;
  let countInSprint = 0;

  finalSeq.forEach((job, idx) => {
    const tStart = t;
    const tEnd = t + job.p;
    const dRef = job.dHard !== null ? job.dHard : job.dSoft;
    const holguraM = dRef !== null ? Math.round(dRef - job.p - tStart) : null;
    const holguraD = holguraM !== null ? Math.round((holguraM / calendar.avgDaily) * 10) / 10 : null;
    const fin = calendar.minutesToFinishDate(tEnd);
    const enSprint = !job.blocked && tEnd <= poolM;
    if (enSprint) { usedInSprint = tEnd; countInSprint += 1; }
    items.push({
      id: job.id,
      modo: mode,
      orden_plan: idx + 1,
      p_m: job.p,
      t_inicio_m: tStart,
      t_fin_m: tEnd,
      fecha_fin_est: fin.fecha_fin_est,
      dias_hasta_fin: fin.dias_hasta_fin,
      d_hard_m: job.dHard,
      d_soft_m: job.dSoft,
      holgura_m: holguraM,
      holgura_d: holguraD,
      en_riesgo: job.dHard !== null && (job.dHard - job.p - tStart) < 0,
      en_riesgo_blando: job.dHard === null && job.dSoft !== null && (job.dSoft - job.p - tStart) < 0,
      en_sprint: enSprint,
      bloqueada: job.blocked
    });
    t = tEnd;
  });

  return {
    items,
    sprint: {
      sprint_days: cfg.sprint_days,
      pool_m: Math.round(poolM),
      used_m: Math.round(usedInSprint),
      total_queue_m: Math.round(t),
      count_in_sprint: countInSprint,
      count_overflow: activeOrdered.length - countInSprint,
      count_waiting: waitingOrdered.length
    }
  };
}

/**
 * Ejecuta el motor de planificación TS-18 completo sobre un árbol de tareas (buildTaskTree).
 * Colas independientes por modo_vinculado, akrasia por tipo de jornada y puente a L4 (sprint + mazo).
 * @param {{ nodes: object[], byId?: Map<string, object> }} tree
 * @param {{ refDateIso: string, dayRecords?: object[], planningConfig?: object, dayTypeOverrides?: Record<string, string> }} opts
 */
export function buildSchedulePlan(tree, opts = {}) {
  const refDateIso = opts.refDateIso || new Date().toISOString().slice(0, 10);
  const cfg = normalizePlanningConfig(opts.planningConfig);
  const akrasia = computeAkrasiaProfile(opts.dayRecords || [], cfg, refDateIso);
  const allNodes = Array.isArray(tree?.nodes) ? tree.nodes : [];

  const leafEligible = allNodes.filter((n) => n && n.es_hoja && !n.es_archivo && (
    n.estado === 'activa' || n.estado === 'esperando' || (n.estado === 'inbox' && Number(n.estimado_m_efectivo) > 0)
  ));
  const byMode = {};
  const sprintSummary = {};
  const byId = new Map();
  const equivalentDeck = {};

  for (const mode of TASK_MODOS) {
    const modeNodes = leafEligible.filter((n) => (n.modo_efectivo || 'gestion') === mode);
    const calendar = buildModeCalendar(refDateIso, mode, akrasia, opts.dayTypeOverrides);
    const res = scheduleModeQueue(modeNodes, mode, calendar, cfg);
    byMode[mode] = res.items;
    sprintSummary[mode] = {
      ...res.sprint,
      c_real_lab_m: akrasia.laborable[mode].c_real_m,
      c_real_nolab_m: akrasia.no_laborable[mode].c_real_m,
      alpha_lab: akrasia.laborable[mode].alpha,
      alpha_nolab: akrasia.no_laborable[mode].alpha
    };
    res.items.forEach((it) => byId.set(it.id, it));

    // Puente L4: Mazo de tareas equivalentes (activas en sprint agrupadas por banda de importancia)
    equivalentDeck[mode] = {
      alta_5: res.items.filter((it) => it.en_sprint && (tree.byId?.get(it.id)?.importancia_efectiva || 3) >= 5).map((it) => it.id),
      media_34: res.items.filter((it) => it.en_sprint && [3, 4].includes(tree.byId?.get(it.id)?.importancia_efectiva || 3)).map((it) => it.id),
      baja_12: res.items.filter((it) => it.en_sprint && (tree.byId?.get(it.id)?.importancia_efectiva || 3) <= 2).map((it) => it.id)
    };
  }

  return {
    ref_date_iso: refDateIso,
    config: cfg,
    akrasia,
    by_mode: byMode,
    by_id: byId,
    sprint_summary: sprintSummary,
    equivalent_deck: equivalentDeck
  };
}
