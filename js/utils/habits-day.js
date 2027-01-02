/**
 * js/utils/habits-day.js — Estado diario habitos_dia (TS-23 v4.0)
 * Soporta repetible_dia (0: bloque_id, 1: sesiones[]), omitido uniforme (incluida ducha),
 * limpieza automática de overrides diarios al cerrar y derivación en vivo de «fuera de ventana».
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { hhmmToLogicalMins } from './time.js';

export const HABIT_ACCION_ESTADOS = Object.freeze(['pendiente', 'en_curso', 'hecho', 'omitido']);
export const HABIT_REGLA_ESTADOS = Object.freeze(['pendiente', 'cumplido', 'fallado', 'na']);
export const HABIT_MARCO_ESTADOS = Object.freeze(['pendiente', 'hecho']);

function round15(m) { return Math.round(Number(m) / 15) * 15; }

/** Crea/normaliza una entrada de habitos_dia para un hábito según su rol y repetible_dia. */
export function normalizeHabitDayEntry(habitDef, raw = {}) {
  const rol = habitDef?.rol || 'accion';
  const r = raw && typeof raw === 'object' ? raw : {};
  const override = r.override && typeof r.override === 'object'
    ? {
      ...(r.override.hora_m !== undefined && r.override.hora_m !== null ? { hora_m: round15(r.override.hora_m) } : {}),
      ...(r.override.margen_m !== undefined && r.override.margen_m !== null ? { margen_m: Math.max(0, round15(r.override.margen_m)) } : {}),
      ...(r.override.ritmo && ['min', 'std', 'max'].includes(r.override.ritmo) ? { ritmo: r.override.ritmo } : {})
    }
    : null;
  const hasOverride = Boolean(override && Object.keys(override).length);

  if (rol === 'marco') {
    const est = HABIT_MARCO_ESTADOS.includes(r.estado) ? r.estado : 'pendiente';
    return { estado: est, hora_real: r.hora_real || null };
  }
  if (rol === 'regla') {
    const est = HABIT_REGLA_ESTADOS.includes(r.estado) ? r.estado : 'pendiente';
    return { estado: est };
  }
  const est = HABIT_ACCION_ESTADOS.includes(r.estado) ? r.estado : 'pendiente';
  const isTerminal = est === 'hecho' || est === 'omitido';
  if (Number(habitDef?.repetible_dia) === 1) {
    const sesiones = Array.isArray(r.sesiones)
      ? r.sesiones.filter((s) => s && typeof s === 'object').map((s) => ({ bloque_id: s.bloque_id || null, datos: s.datos || {} }))
      : (r.bloque_id ? [{ bloque_id: r.bloque_id, datos: r.datos || {} }] : []);
    return { estado: est, sesiones, ...(!isTerminal && hasOverride ? { override } : {}) };
  }
  return { estado: est, bloque_id: r.bloque_id || null, datos: r.datos && typeof r.datos === 'object' ? { ...r.datos } : {}, ...(!isTerminal && hasOverride ? { override } : {}) };
}

/**
 * Actualiza el estado de un hábito en `habitos_dia` (sin mutar Config_Habitos).
 * Elimina automáticamente `override` cuando pasa a `hecho`, `omitido` o estado final de regla.
 */
export function setHabitDayState(habitosDia, habitDef, nextState, extra = {}) {
  const next = { ...(habitosDia && typeof habitosDia === 'object' ? habitosDia : {}) };
  const id = habitDef?.id;
  if (!id) return next;
  const cur = normalizeHabitDayEntry(habitDef, next[id]);
  const rol = habitDef.rol || 'accion';

  if (rol === 'marco') {
    const est = HABIT_MARCO_ESTADOS.includes(nextState) ? nextState : cur.estado;
    next[id] = { estado: est, hora_real: extra.hora_real !== undefined ? extra.hora_real : cur.hora_real };
    return next;
  }
  if (rol === 'regla') {
    const est = HABIT_REGLA_ESTADOS.includes(nextState) ? nextState : cur.estado;
    next[id] = { estado: est };
    return next;
  }
  const est = HABIT_ACCION_ESTADOS.includes(nextState) ? nextState : cur.estado;
  const isTerminal = est === 'hecho' || est === 'omitido';
  const updated = { ...cur, estado: est };
  if (Number(habitDef.repetible_dia) === 1) {
    if (extra.sesion && typeof extra.sesion === 'object') {
      updated.sesiones = [...(cur.sesiones || []), { bloque_id: extra.sesion.bloque_id || null, datos: extra.sesion.datos || {} }];
    }
  } else {
    if (extra.bloque_id !== undefined) updated.bloque_id = extra.bloque_id;
    if (extra.datos && typeof extra.datos === 'object') updated.datos = { ...(cur.datos || {}), ...extra.datos };
  }
  if (isTerminal) delete updated.override;
  else if (extra.override) updated.override = { ...(cur.override || {}), ...extra.override };
  next[id] = normalizeHabitDayEntry(habitDef, updated);
  return next;
}

/** Aplica override diario local ({ hora_m, margen_m, ritmo }) sin tocar Config_Habitos. */
export function setHabitDayOverride(habitosDia, habitDef, overridePatch) {
  const cur = normalizeHabitDayEntry(habitDef, habitosDia?.[habitDef.id]);
  if (cur.estado === 'hecho' || cur.estado === 'omitido') return { ...(habitosDia || {}) };
  return setHabitDayState(habitosDia, habitDef, cur.estado, { override: overridePatch });
}

/** Al registrar Acostarse, cualquier hábito flotante pendiente pasa automáticamente a `omitido`. */
export function applyBedtimeToFloatingHabits(habitosDia, habitsCfg = [], isLab = true) {
  let next = { ...(habitosDia && typeof habitosDia === 'object' ? habitosDia : {}) };
  for (const h of (Array.isArray(habitsCfg) ? habitsCfg : [])) {
    if (!h || h.estado_vida !== 'activo' || h.rol !== 'accion') continue;
    const rawHora = isLab ? h.hora_lab : h.hora_nolab;
    const cur = normalizeHabitDayEntry(h, next[h.id]);
    const isFloating = !rawHora && (cur.override?.hora_m === undefined);
    if (isFloating && cur.estado === 'pendiente') {
      next = setHabitDayState(next, h, 'omitido');
    }
  }
  return next;
}

/**
 * Deriva en memoria la ventana temporal y el estado `fuera_de_ventana` (NUNCA persistido).
 */
export function deriveHabitWindowStatus(habitDef, dayEntry, { isLab = true, nowM = null, compress = false, hardMinM = 300, hardMaxM = 1740 } = {}) {
  const entry = normalizeHabitDayEntry(habitDef, dayEntry);
  const ov = entry.override || {};
  const baseHoraStr = isLab ? habitDef?.hora_lab : habitDef?.hora_nolab;
  const baseCentroM = baseHoraStr ? hhmmToLogicalMins(baseHoraStr) : null;
  const baseMargenM = Number((isLab ? habitDef?.margen_lab_m : habitDef?.margen_nolab_m) || 0);
  const centroM = ov.hora_m !== undefined ? ov.hora_m : baseCentroM;
  const margenM = ov.margen_m !== undefined ? ov.margen_m : baseMargenM;
  const ritmo = ov.ritmo || (compress ? 'min' : 'std');
  const durM = habitDef?.rol === 'accion'
    ? (ritmo === 'min' ? habitDef.dur_min_m : (ritmo === 'max' ? habitDef.dur_max_m : habitDef.dur_std_m))
    : 0;

  if (centroM === null || centroM === undefined) {
    return { tipo_ventana: 'flotante', centro_m: null, margen_m: 0, min_m: hardMinM, max_m: hardMaxM, duracion_m: durM, ritmo, fuera_de_ventana: false };
  }
  const minM = Math.max(hardMinM, centroM - margenM);
  const maxM = Math.min(hardMaxM, centroM + margenM);
  const fuera = entry.estado === 'pendiente' && nowM !== null && nowM > maxM;
  return {
    tipo_ventana: margenM === 0 ? 'fijo' : 'elastico',
    centro_m: centroM,
    margen_m: margenM,
    min_m: minM,
    max_m: maxM,
    duracion_m: durM,
    ritmo,
    fuera_de_ventana: fuera
  };
}
