/**
 * js/utils/live-block-deviations.js — Corte Opción B en vivo, relojes y ajuste micro (TS-24 v4.0)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { DEFAULT_HEALTHY_DRIFT_PCT, evaluateHealthyDrift } from './block-container.js';
import { DEFAULT_MICROBREAK_CONFIG, classifyMicroBreakMinutes, computeMicroBreakBudget } from './block-policies.js';
import { deriveLiveTaskEntryState, getLiveTaskMinutes, normTags } from './live-block-state.js';

export function getLiveDeviationSplit(activeDev, nowMs = Date.now()) {
  if (!activeDev || (activeDev.tipo !== 'imprevisto' && activeDev.tipo !== 'descanso')) {
    return { active: false, tipo: null, elapsed_m: 0, imprevisto_m: 0, descanso_m: 0, deriva_m: 0, techo_limpio_m: 0, en_exceso: false };
  }
  const elapsedM = Math.max(0, Math.floor((nowMs - activeDev.start_ms) / 60000));
  if (activeDev.tipo === 'imprevisto') {
    return { active: true, tipo: 'imprevisto', elapsed_m: elapsedM, imprevisto_m: elapsedM, descanso_m: 0, deriva_m: 0, techo_limpio_m: 0, en_exceso: false };
  }
  const techo = Math.min(Math.max(0, activeDev.propuesto_m || 0), Math.max(0, activeDev.disponible_m || 0));
  const descansoM = Math.min(elapsedM, techo);
  const derivaM = Math.max(0, elapsedM - descansoM);
  return { active: true, tipo: 'descanso', elapsed_m: elapsedM, imprevisto_m: 0, descanso_m: descansoM, deriva_m: derivaM, techo_limpio_m: techo, en_exceso: derivaM > 0 };
}

export function getBreakBudgetForSession(session, nowM, nowMs = Date.now(), microBreakCfg = DEFAULT_MICROBREAK_CONFIG) {
  const segs = Array.isArray(session?.segmentos) ? session.segmentos : [];
  const sealedDesc = segs.filter((s) => s.modo === 'descanso').reduce((a, s) => a + (s.duracion_m || 0), 0);
  const propDur = Math.max(0, (session?.fin_propuesto_m ?? session?.start_m ?? 0) - (session?.start_m ?? 0));
  const realDur = Math.max(0, Math.round(Number(nowM || 0)) - (session?.start_m ?? 0));
  const refDur = Math.max(propDur, realDur);
  const elapsedSince = session?.last_break_end_m !== null && session?.last_break_end_m !== undefined
    ? Math.max(0, Math.round(Number(nowM || 0)) - session.last_break_end_m) : null;
  const budget = computeMicroBreakBudget({ duracion_bloque_m: refDur, descanso_consumido_m: sealedDesc, elapsed_since_last_break_m: elapsedSince }, microBreakCfg);
  return { ...budget, ref_dur_m: refDur, sealed_descanso_m: sealedDesc, live_split: getLiveDeviationSplit(session?.active_deviation, nowMs) };
}

export function computeLiveBlockTiming(session, nowM, nowMs = Date.now(), umbralPct = DEFAULT_HEALTHY_DRIFT_PCT) {
  const startM = Number(session?.start_m || 0);
  const elapsedM = Math.max(0, Math.round(Number(nowM || startM)) - startM);
  const propDurM = Math.max(5, Number(session?.fin_propuesto_m || startM + 45) - startM);
  const segs = Array.isArray(session?.segmentos) ? session.segmentos : [];
  const liveDev = getLiveDeviationSplit(session?.active_deviation, nowMs);
  const imprevistoM = Math.max(0, Math.round(Number(session?.imprevisto_externo_m || 0))) + liveDev.imprevisto_m;
  const descansoM = segs.filter((s) => s.modo === 'descanso').reduce((a, s) => a + s.duracion_m, 0) + liveDev.descanso_m;
  const derivaM = segs.filter((s) => s.modo === 'deriva').reduce((a, s) => a + s.duracion_m, 0) + liveDev.deriva_m;
  const tasksM = (Array.isArray(session?.tareas_bloque) ? session.tareas_bloque : []).reduce((a, t) => a + getLiveTaskMinutes(t, nowMs), 0);
  const libreBloqueM = Math.max(0, elapsedM - imprevistoM - descansoM - derivaM - tasksM);
  return {
    elapsed_m: elapsedM,
    propuesto_dur_m: propDurM,
    imprevisto_m: imprevistoM,
    descanso_m: descansoM,
    deriva_m: derivaM,
    tasks_m: tasksM,
    libre_bloque_m: libreBloqueM,
    live_dev: liveDev,
    deriva_sana_viva: evaluateHealthyDrift(derivaM, propDurM, umbralPct)
  };
}

export function stopLiveDeviation(session, nowM, nowMs = Date.now(), { forceMinM = 0 } = {}) {
  const dev = session?.active_deviation;
  if (!dev) return session;
  const elapsedM = Math.max(Math.max(0, Math.round(Number(forceMinM) || 0)), Math.floor((nowMs - dev.start_ms) / 60000));
  if (dev.tipo === 'imprevisto') {
    session.imprevisto_externo_m = Math.max(0, Math.round(Number(session.imprevisto_externo_m || 0))) + elapsedM;
  } else if (dev.tipo === 'descanso' && elapsedM > 0) {
    const split = classifyMicroBreakMinutes({ disponible_m: dev.disponible_m, propuesto_m: dev.propuesto_m, real_m: elapsedM, tags: dev.tags });
    session.segmentos = [...(session.segmentos || []), ...split.segmentos];
    session.last_break_end_m = Math.round(Number(nowM || dev.start_m + elapsedM));
  }
  session.active_deviation = null;
  return session;
}

export function stopAllLiveTimers(session, nowM, nowMs = Date.now()) {
  if (!session) return session;
  if (Array.isArray(session.tareas_bloque)) {
    session.tareas_bloque = session.tareas_bloque.map((t) => {
      if (!Number.isFinite(t.timer_start_ms)) return t;
      const next = { ...t, tiempo_m: getLiveTaskMinutes(t, nowMs), timer_start_ms: null, origen_tiempo: 'medido' };
      next.estado = deriveLiveTaskEntryState(next);
      return next;
    });
  }
  session.active_task_id = null;
  if (session.active_deviation) stopLiveDeviation(session, nowM, nowMs);
  return session;
}

export function startLiveDeviation(session, tipo, { nowM, nowMs = Date.now(), propuestoM = 5, tags = [], microBreakCfg = DEFAULT_MICROBREAK_CONFIG } = {}) {
  if (tipo !== 'imprevisto' && tipo !== 'descanso') return session;
  stopAllLiveTimers(session, nowM, nowMs);
  const budget = tipo === 'descanso' ? getBreakBudgetForSession(session, nowM, nowMs, microBreakCfg) : { disponible_m: 0 };
  session.active_deviation = {
    tipo,
    start_ms: nowMs,
    start_m: Math.round(Number(nowM || session.start_m)),
    propuesto_m: tipo === 'descanso' ? Math.max(0, Math.round(Number(propuestoM || 5))) : 0,
    disponible_m: tipo === 'descanso' ? budget.disponible_m : 0,
    tags: normTags(tags)
  };
  return session;
}

export function toggleLiveTaskTimer(session, tareaId, nowM, nowMs = Date.now()) {
  if (!session || !Array.isArray(session.tareas_bloque)) return session;
  const target = session.tareas_bloque.find((t) => t.tarea_id === tareaId);
  if (!target || target.estado === 'hecha') return session;
  const wasRunning = Number.isFinite(target.timer_start_ms);
  stopAllLiveTimers(session, nowM, nowMs);
  if (!wasRunning) {
    session.tareas_bloque = session.tareas_bloque.map((t) => t.tarea_id === tareaId
      ? { ...t, timer_start_ms: nowMs, origen_tiempo: 'medido', estado: 'avanzada' } : t);
    session.active_task_id = tareaId;
  }
  return session;
}

export function checkTaskMacroOverflow(session, deltaM, nowM, nowMs = Date.now()) {
  const timing = computeLiveBlockTiming(session, nowM, nowMs);
  if (deltaM <= 0) return { overflows: false, deficit_m: 0, libre_bloque_m: timing.libre_bloque_m };
  const deficit = Math.max(0, Math.round(deltaM) - timing.libre_bloque_m);
  return { overflows: deficit > 0, deficit_m: deficit, libre_bloque_m: timing.libre_bloque_m };
}

export function adjustDeviationPostHocMicro(session, tipo, deltaM, { propuestoM = 5, tags = [], nowM = 960, microBreakCfg = DEFAULT_MICROBREAK_CONFIG } = {}) {
  const d = Math.round(Number(deltaM || 0));
  if (!session || d === 0) return session;
  if (tipo === 'imprevisto') {
    session.imprevisto_externo_m = Math.max(0, Math.round(Number(session.imprevisto_externo_m || 0)) + d);
    return session;
  }
  if (d > 0) {
    const budget = getBreakBudgetForSession(session, nowM, Date.now(), microBreakCfg);
    const split = classifyMicroBreakMinutes({ disponible_m: budget.disponible_m, propuesto_m: Math.max(0, Math.round(propuestoM)), real_m: d, tags });
    session.segmentos = [...(session.segmentos || []), ...split.segmentos];
    return session;
  }
  let rem = Math.abs(d);
  const nextSegs = [...(session.segmentos || [])];
  for (let i = nextSegs.length - 1; i >= 0 && rem > 0; i--) {
    const seg = nextSegs[i];
    if (seg.origen !== 'micro_descanso_exceso' && seg.origen !== 'micro_descanso') continue;
    const take = Math.min(rem, seg.duracion_m);
    if (seg.duracion_m - take <= 0) nextSegs.splice(i, 1);
    else nextSegs[i] = { ...seg, duracion_m: seg.duracion_m - take };
    rem -= take;
  }
  session.segmentos = nextSegs;
  return session;
}

export function computeBlockBreakBreakdown(session, nowMs = Date.now()) {
  const segs = Array.isArray(session?.segmentos) ? session.segmentos : [];
  const tagsMap = {};
  let descansoM = 0;
  let derivaM = 0;
  for (const s of segs) {
    if (s.modo === 'descanso') descansoM += s.duracion_m;
    if (s.modo === 'deriva') derivaM += s.duracion_m;
    if (s.modo === 'descanso' || s.modo === 'deriva') {
      for (const tg of (s.tags || [])) tagsMap[tg] = (tagsMap[tg] || 0) + s.duracion_m;
    }
  }
  const live = getLiveDeviationSplit(session?.active_deviation, nowMs);
  if (live.active && live.tipo === 'descanso') {
    descansoM += live.descanso_m;
    derivaM += live.deriva_m;
    for (const tg of (session.active_deviation?.tags || [])) tagsMap[tg] = (tagsMap[tg] || 0) + live.elapsed_m;
  }
  return {
    descanso_m: descansoM,
    deriva_m: derivaM,
    imprevisto_m: Math.max(0, Math.round(Number(session?.imprevisto_externo_m || 0))) + live.imprevisto_m,
    tags_breakdown: Object.entries(tagsMap).map(([tag, min]) => ({ tag, min })).sort((a, b) => b.min - a.min)
  };
}
