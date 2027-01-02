/**
 * js/utils/live-block-state.js — Normalización y relojes de Bloque Vivo (TS-24 v4.0)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { normalizeBlockSegments } from './block-container.js';

export const PAUSE_ACTIVITY_TAGS = Object.freeze(['scroll', 'café', 'estirar', 'agua', 'baño', 'mensaje']);
export const MACRO_DELTAS_M = Object.freeze([-60, -15, 15, 60]);
export const MICRO_DELTAS_M = Object.freeze([-20, -5, 5, 20]);
export const MIN_LOGICAL_M = 300;
export const MAX_LOGICAL_M = 1740;
const VALID_TASK_STATES = ['sugerida', 'avanzada', 'hecha'];
const VALID_ORIGINS = ['medido', 'calculado', 'manual'];

export const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v))));
export const normTags = (raw) => Array.isArray(raw) ? [...new Set(raw.map((s) => String(s || '').trim()).filter(Boolean))] : [];

export function deriveLiveTaskEntryState(entry) {
  if (!entry) return 'sugerida';
  if (entry.estado === 'hecha') return 'hecha';
  return (Math.max(0, Number(entry.tiempo_m || 0)) > 0 || Number.isFinite(entry.timer_start_ms)) ? 'avanzada' : 'sugerida';
}

export function getLiveTaskMinutes(entry, nowMs = Date.now()) {
  if (!entry) return 0;
  const sealed = Math.max(0, Math.round(Number(entry.tiempo_m || 0) || 0));
  const running = Number.isFinite(entry.timer_start_ms) ? Math.max(0, Math.floor((nowMs - entry.timer_start_ms) / 60000)) : 0;
  return sealed + running;
}

export function computeCompletedDiffM(realM, estRefM, isCompleted) {
  if (!isCompleted) return null;
  const est = Number(estRefM);
  if (!Number.isFinite(est) || est <= 0) return null;
  return Math.round(Number(realM || 0) - est);
}

export function normalizeLiveTaskEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const tareaId = String(raw.tarea_id || raw.id || '').trim();
  if (!tareaId) return null;
  const tiempoM = Math.max(0, Math.round(Number(raw.tiempo_m || 0) || 0));
  const timerStart = raw.timer_start_ms !== null && raw.timer_start_ms !== undefined && Number.isFinite(Number(raw.timer_start_ms))
    ? Number(raw.timer_start_ms) : null;
  const entry = {
    tarea_id: tareaId,
    estado: VALID_TASK_STATES.includes(raw.estado) ? raw.estado : 'sugerida',
    tiempo_m: tiempoM,
    origen_tiempo: VALID_ORIGINS.includes(raw.origen_tiempo) ? raw.origen_tiempo : 'medido',
    timer_start_ms: timerStart
  };
  if (raw.closed_in_live) entry.closed_in_live = true;
  if (Number.isFinite(Number(raw.base_acum_m))) entry.base_acum_m = Math.max(0, Math.round(Number(raw.base_acum_m)));
  entry.estado = deriveLiveTaskEntryState(entry);
  return entry;
}

export function normalizeLiveSessionExtras(p = {}, base = {}, genId = () => `blk_${Date.now().toString(36)}`) {
  const startM = Number.isFinite(Number(base.start_m)) ? Math.round(Number(base.start_m)) : 960;
  const defDur = Math.max(15, Math.round(Number(p.default_dur_m || 45)));
  const rawFin = p.fin_propuesto_m ?? p.tope_m ?? (startM + defDur);
  const finPropM = clampInt(Number.isFinite(Number(rawFin)) ? rawFin : startM + defDur, Math.min(MAX_LOGICAL_M, startM + 5), MAX_LOGICAL_M);
  const finInitRaw = p.fin_propuesto_inicial_m ?? finPropM;
  const finInitM = clampInt(Number.isFinite(Number(finInitRaw)) ? finInitRaw : finPropM, Math.min(MAX_LOGICAL_M, startM + 5), MAX_LOGICAL_M);
  const exts = Array.isArray(p.extensiones)
    ? p.extensiones.filter((e) => e && Number.isFinite(Number(e.at_m)) && Number(e.delta_m) > 0)
      .map((e) => ({ at_m: Math.round(Number(e.at_m)), delta_m: Math.round(Number(e.delta_m)) }))
    : [];
  const relaxMode = base.eje_1_intencion === 'ocio' || base.eje_1_intencion === 'descanso';
  let tareasBloque = [];
  if (!relaxMode) {
    if (Array.isArray(p.tareas_bloque) && p.tareas_bloque.length) {
      const seen = new Set();
      for (const item of p.tareas_bloque) {
        const n = normalizeLiveTaskEntry(item);
        if (n && !seen.has(n.tarea_id)) { seen.add(n.tarea_id); tareasBloque.push(n); }
      }
    } else if (base.objeto_ref_tipo === 'tarea' && base.objeto_ref_id) {
      tareasBloque = [normalizeLiveTaskEntry({ tarea_id: base.objeto_ref_id, estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'medido' })];
    }
  }
  let activeDev = null;
  if (p.active_deviation && typeof p.active_deviation === 'object') {
    const d = p.active_deviation;
    if ((d.tipo === 'imprevisto' || d.tipo === 'descanso') && Number.isFinite(Number(d.start_ms))) {
      activeDev = {
        tipo: d.tipo,
        start_ms: Number(d.start_ms),
        start_m: Number.isFinite(Number(d.start_m)) ? Math.round(Number(d.start_m)) : startM,
        propuesto_m: Math.max(0, Math.round(Number(d.propuesto_m || 0) || 0)),
        disponible_m: Math.max(0, Math.round(Number(d.disponible_m || 0) || 0)),
        tags: normTags(d.tags)
      };
    }
  }
  const reglas = {};
  if (p.reglas_estado && typeof p.reglas_estado === 'object') {
    for (const [k, v] of Object.entries(p.reglas_estado)) {
      if (['auto', 'cumplido', 'fallado', 'na'].includes(v)) reglas[k] = v;
    }
  }
  return {
    ...base,
    id: String(p.id || genId('blk')),
    habito_id: p.habito_id ? String(p.habito_id) : (base.objeto_ref_tipo === 'habito' ? base.objeto_ref_id : null),
    compromiso_id: p.compromiso_id ? String(p.compromiso_id) : null,
    fin_propuesto_m: finPropM,
    fin_propuesto_inicial_m: finInitM,
    prorrogado: Boolean(p.prorrogado),
    extensiones: exts,
    tareas_bloque: tareasBloque,
    active_task_id: !relaxMode && p.active_task_id ? String(p.active_task_id) : null,
    segmentos: normalizeBlockSegments(p.segmentos),
    active_deviation: activeDev,
    last_break_end_m: p.last_break_end_m !== null && p.last_break_end_m !== undefined && Number.isFinite(Number(p.last_break_end_m))
      ? Math.round(Number(p.last_break_end_m)) : null,
    habito_datos: p.habito_datos && typeof p.habito_datos === 'object' ? { ...p.habito_datos } : {},
    reglas_estado: reglas,
    sintesis_draft: p.sintesis_draft && typeof p.sintesis_draft === 'object' ? { ...p.sintesis_draft } : null
  };
}

export function deriveEmbeddedRuleAutoState(session) {
  const coacts = Array.isArray(session?.coactividades || session?.coactividad_dispersion)
    ? (session.coactividades || session.coactividad_dispersion) : [];
  const screenHit = coacts.some((c) => ['feed_scroll', 'video', 'trabajo_movil', 'comunicacion'].includes(c.tipo) && Number(c.pct_0_100) > 0);
  return screenHit ? 'fallado' : 'cumplido';
}

export function applyTaskElapsedMacroDelta(session, tareaId, deltaM, nowMs = Date.now()) {
  session.tareas_bloque = (session.tareas_bloque || []).map((t) => {
    if (t.tarea_id !== tareaId) return t;
    const isRunning = Number.isFinite(t.timer_start_ms);
    const nextM = Math.max(0, getLiveTaskMinutes(t, nowMs) + Math.round(Number(deltaM || 0)));
    const next = { ...t, tiempo_m: nextM, timer_start_ms: isRunning ? nowMs : null, origen_tiempo: 'manual' };
    next.estado = deriveLiveTaskEntryState(next);
    return next;
  });
  return session;
}

export function shiftBlockStartAndTrimPrevious(dayRecord, deficitM) {
  const act = dayRecord?.checkins?.active_session;
  const shift = Math.max(0, Math.round(Number(deficitM || 0)));
  if (!act || shift <= 0) return dayRecord;
  let newStartM = Math.max(MIN_LOGICAL_M, act.start_m - shift);
  if (Array.isArray(dayRecord.bloques_tiempo)) {
    dayRecord.bloques_tiempo = dayRecord.bloques_tiempo.map((b) => {
      if (!b || b.inicio_m >= act.start_m || b.fin_m <= newStartM) return b;
      const trimmedFin = Math.max(b.inicio_m + 5, newStartM);
      if (trimmedFin > newStartM) newStartM = Math.min(act.start_m, trimmedFin);
      return { ...b, fin_m: trimmedFin, segmentos: normalizeBlockSegments(b.segmentos, trimmedFin - b.inicio_m) };
    });
  }
  act.start_m = clampInt(newStartM, MIN_LOGICAL_M, Math.min(act.fin_propuesto_m - 5, MAX_LOGICAL_M - 5));
  return dayRecord;
}

export function adjustBlockClockMacro(dayRecord, target, deltaM, nowM) {
  const act = dayRecord?.checkins?.active_session;
  if (!act || !deltaM) return dayRecord;
  const d = Math.round(Number(deltaM));
  if (target === 'start') {
    if (d < 0) return shiftBlockStartAndTrimPrevious(dayRecord, Math.abs(d));
    const upper = Math.min(Math.round(Number(nowM || act.fin_propuesto_m)), act.fin_propuesto_m - 5);
    act.start_m = clampInt(act.start_m + d, MIN_LOGICAL_M, Math.max(MIN_LOGICAL_M, upper));
    return dayRecord;
  }
  const nextEnd = clampInt(act.fin_propuesto_m + d, Math.min(MAX_LOGICAL_M, act.start_m + 5), MAX_LOGICAL_M);
  const actualDelta = nextEnd - act.fin_propuesto_m;
  if (actualDelta > 0) {
    act.extensiones = [...(act.extensiones || []), { at_m: Math.round(Number(nowM || act.fin_propuesto_m)), delta_m: actualDelta }];
    act.prorrogado = true;
  }
  act.fin_propuesto_m = nextEnd;
  return dayRecord;
}

export function adjustStepMicroMinutes(steps, stepIdx, field, deltaM) {
  if (!Array.isArray(steps) || stepIdx < 0 || stepIdx >= steps.length) return [];
  const f = field === 'duracion_m' ? 'duracion_m' : 'estimado_m';
  const minVal = f === 'duracion_m' ? 0 : 1;
  return steps.map((s, idx) => idx !== stepIdx
    ? { ...s }
    : { ...s, [f]: clampInt(Number(s[f] || 0) + Number(deltaM || 0), minVal, 480) });
}
