/**
 * js/utils/scheduler.js — Orquestador puro del Oráculo R2 v2.0 en 3 Capas (TS-19)
 * PROHIBIDO tocar el DOM desde este módulo.
 * Sustituye al motor R1 (akrasia α, colas estancas y ATC+2opt).
 * Expone contrato doble: (a) Plan en Bloques de Acción y (b) indice_simple por tarea,
 * manteniendo campos de compatibilidad en by_id hasta TS-20.
 */
import { normalizeOracleConfig } from './calibration.js';
import { buildOracleHorizonClock } from './oracle-clock.js';
import { evaluateLayer1 } from './oracle-layer1.js';
import { buildActionBlocksLayer2 } from './oracle-layer2.js';
import { orderAndPackBlocksLayer3 } from './oracle-layer3.js';

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Ejecuta el motor Oráculo R2 v2.0 completo en 3 capas sobre un árbol de tareas (buildTaskTree).
 * @param {{ nodes: object[], byId?: Map<string, object> }} tree
 * @param {object} [opts]
 */
export function buildSchedulePlan(tree, opts = {}) {
  const refDateIso = opts.refDateIso || new Date().toISOString().slice(0, 10);
  const cfg = normalizeOracleConfig(opts.planningConfig || opts.config);
  const allNodes = Array.isArray(tree?.nodes) ? tree.nodes : [];
  const targetDates = [];
  for (const n of allNodes) {
    if (n?.fecha_limite) targetDates.push(n.fecha_limite);
    if (n?.fecha_propuesta) targetDates.push(n.fecha_propuesta);
  }

  const clock = buildOracleHorizonClock({
    refDateIso,
    config: cfg,
    workSchedule: opts.workSchedule,
    dayRecords: opts.dayRecords || [],
    todayRecord: opts.todayRecord || null,
    dayTypeOverrides: opts.dayTypeOverrides,
    fixedCommitmentsByDate: opts.fixedCommitmentsByDate,
    targetDates,
    useTodayRemaining: Boolean(opts.useTodayRemaining),
    nowM: opts.nowM ?? null,
    pendingBioM: opts.pendingBioM
  });

  const layer1 = evaluateLayer1(tree, clock, {
    config: cfg,
    dayRecords: opts.dayRecords || [],
    tasksExtMap: opts.tasksExtMap || {},
    droughtOverride: opts.droughtOverride
  });

  const rawBlocks = buildActionBlocksLayer2(layer1, clock, cfg);
  const layer3 = orderAndPackBlocksLayer3(rawBlocks, layer1, clock, cfg);
  const sprintPoolM = clock.sprintPoolM(cfg.sprint_days);
  const byId = new Map();
  let ordenGlobal = 1;
  let anyRisk = false;

  for (const blk of layer3.bloques_accion) {
    let tCursor = Number(blk.t_inicio_m || 0);
    const draggedMap = new Map((blk.dragged || []).map((d) => [d.entry.id, d]));

    for (const e of blk.entries) {
      const tStart = tCursor;
      const tEnd = tCursor + e.dur_eff;
      const dragMeta = draggedMap.get(e.id) || null;
      const dRef = Number.isFinite(e.t_lim_norm)
        ? (e.comprimida ? e.t_lim_comp : e.t_lim_norm)
        : (Number.isFinite(e.t_pref_norm) ? e.t_pref_norm : null);
      const holguraM = dRef !== null ? Math.round(dRef - e.dur_eff - tStart) : null;
      const holguraD = holguraM !== null ? Math.round((holguraM / clock.avg_normal_m) * 10) / 10 : null;
      const enRiesgo = Number.isFinite(e.t_lim_norm) && ((e.comprimida ? e.t_lim_comp : e.t_lim_norm) - e.dur_eff - tStart) < -1e-6;
      const enRiesgoBlando = !Number.isFinite(e.t_lim_norm) && Number.isFinite(e.t_pref_norm) && (e.t_pref_norm - e.dur_eff - tStart) < -1e-6;
      if (enRiesgo) anyRisk = true;
      const finInfo = !blk.bloqueada_externa
        ? { fecha_fin_est: blk.fecha_fin_est || clock.getDayByMinutes(tEnd, e.comprimida).fecha_fin_est, day_idx: blk.day_idx ?? 0 }
        : { fecha_fin_est: null, day_idx: null };

      byId.set(e.id, {
        id: e.id,
        modo: e.modo,
        orden_plan: ordenGlobal++,
        p_m: round2(e.dur_eff),
        t_inicio_m: round2(tStart),
        t_fin_m: round2(tEnd),
        fecha_fin_est: finInfo.fecha_fin_est,
        dias_hasta_fin: finInfo.day_idx,
        holgura_m: holguraM,
        holgura_d: holguraD,
        en_riesgo: enRiesgo,
        en_riesgo_blando: enRiesgoBlando,
        en_sprint: !blk.bloqueada_externa && tEnd <= sprintPoolM + 1e-6,
        bloqueada: Boolean(blk.bloqueada_externa),
        // Métricas R2 v2.0 (contrato TS-19 -> TS-20)
        restante_vivo_m: round2(e.restante_vivo_m),
        duracion_efectiva_m: round2(e.dur_eff),
        importancia_efectiva_r2: round2(e.importancia_efectiva_r2),
        delta_sequia: round2(e.delta_sequia),
        delta_remate: round2(e.delta_remate),
        r_efectivo: e.r_efectivo_2,
        bono_urg: round2(e.bono_urg),
        indice_simple: e.indice_simple_2,
        score_c1: e.score_c1_2,
        score_bloque: blk.metrics?.score_bloque_2 ?? e.score_c1_2,
        bloque_id: blk.id,
        es_ancla: blk.anchor.id === e.id,
        tipo_ancla: blk.tipo_ancla,
        arrastrada: Boolean(dragMeta),
        atraccion: dragMeta ? dragMeta.atraccion_2 : 0,
        comprimida: Boolean(e.comprimida || blk.metrics?.comprimido),
        hereda_plazo_de: e.hereda_plazo_de || null
      });
      tCursor = tEnd;
    }
  }

  return {
    version: '2.0',
    ref_date_iso: refDateIso,
    config: cfg,
    clock,
    sequia: layer1.sequia,
    indice_simple_by_id: layer1.indice_simple_by_id,
    capa1: layer1.entries,
    bloques_accion: layer3.bloques_accion,
    plan_dias: layer3.plan_dias,
    compresion_activa: layer1.compresion_activa || layer3.plan_dias.some((d) => d.comprimido),
    riesgo_plazo: anyRisk,
    sprint_pool_m: Math.round(sprintPoolM),
    by_id: byId
  };
}
