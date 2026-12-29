/**
 * js/utils/day-slots.js — Horario laboral configurable y franjas dinámicas (TS-15)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { hhmmToLogicalMins, minsToHHMM, nowLogicalMins, pad2, shiftIsoDate } from './time.js';

export const DEFAULT_WORK_SCHEDULE = Object.freeze({ inicio: '08:00', fin: '16:15' });

export const FRANJA_META = Object.freeze({
  manana: Object.freeze({ id: 'manana', icon: '🌅', label: 'Mañana' }),
  trabajo: Object.freeze({ id: 'trabajo', icon: '💼', label: 'Trabajo' }),
  mediodia: Object.freeze({ id: 'mediodia', icon: '🍽️', label: 'Mediodía' }),
  tarde: Object.freeze({ id: 'tarde', icon: '🌤️', label: 'Tarde' }),
  noche: Object.freeze({ id: 'noche', icon: '🌙', label: 'Noche' })
});

/**
 * Normaliza horario laboral { inicio, fin } validando formato HH:MM y fin > inicio.
 * @param {{ inicio?: string, fin?: string }|null|undefined} raw
 * @returns {{ inicio: string, fin: string }}
 */
export function normalizeWorkSchedule(raw) {
  const defStart = hhmmToLogicalMins(DEFAULT_WORK_SCHEDULE.inicio);
  const defEnd = hhmmToLogicalMins(DEFAULT_WORK_SCHEDULE.fin);
  const s = raw && typeof raw === 'object' ? hhmmToLogicalMins(raw.inicio) : null;
  const e = raw && typeof raw === 'object' ? hhmmToLogicalMins(raw.fin) : null;
  const startM = s !== null ? s : defStart;
  const endM = e !== null ? e : defEnd;
  if (endM <= startM) {
    return { inicio: minsToHHMM(defStart), fin: minsToHHMM(defEnd) };
  }
  return { inicio: minsToHHMM(startM), fin: minsToHHMM(endM) };
}

function toLogicalMins(horaMin) {
  if (horaMin instanceof Date) return nowLogicalMins(horaMin);
  if (typeof horaMin === 'string' && horaMin.includes(':')) {
    const parsed = hhmmToLogicalMins(horaMin);
    return parsed !== null ? parsed : nowLogicalMins();
  }
  if (typeof horaMin === 'number' && Number.isFinite(horaMin)) {
    const rounded = Math.round(horaMin);
    if (rounded < 0) return nowLogicalMins();
    return rounded < 300 ? rounded + 1440 : rounded;
  }
  return nowLogicalMins();
}

/**
 * Resuelve la franja horaria desde hora, tipo de jornada y horario laboral.
 * En finde/festivo/atipico jamás existe 'trabajo'.
 * @param {number|string|Date|null|undefined} horaMin
 * @param {string} [jornadaTipo]
 * @param {{ inicio?: string, fin?: string }} [horarioLaboral]
 * @returns {'manana'|'trabajo'|'mediodia'|'tarde'|'noche'}
 */
export function resolveFranja(horaMin, jornadaTipo = 'laborable', horarioLaboral = DEFAULT_WORK_SCHEDULE) {
  const m = toLogicalMins(horaMin);
  const sched = normalizeWorkSchedule(horarioLaboral);
  if (jornadaTipo === 'laborable') {
    const wStart = hhmmToLogicalMins(sched.inicio);
    const wEnd = hhmmToLogicalMins(sched.fin);
    if (wStart !== null && wEnd !== null && m >= wStart && m <= wEnd) return 'trabajo';
  }
  if (m >= 300 && m < 780) return 'manana';   // 05:00–12:59
  if (m >= 780 && m < 960) return 'mediodia'; // 13:00–15:59
  if (m >= 960 && m < 1260) return 'tarde';   // 16:00–20:59
  return 'noche';                             // 21:00–04:59
}

/** @param {string} franja */
export function formatFranjaLabel(franja) {
  const meta = FRANJA_META[franja];
  return meta ? `${meta.icon} ${meta.label}` : String(franja || '—');
}

/**
 * Extrae HH:MM local desde un timestamp ISO.
 * @param {string|null|undefined} isoStr
 * @param {Date} [fallbackDate]
 * @returns {string}
 */
export function extractHHMMFromIso(isoStr, fallbackDate = new Date()) {
  if (isoStr) {
    const d = new Date(isoStr);
    if (!Number.isNaN(d.getTime())) return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  return `${pad2(fallbackDate.getHours())}:${pad2(fallbackDate.getMinutes())}`;
}

/**
 * Construye timestamp ISO local para fechaIso + HH:MM (+1 día si 00:00–04:59).
 * @param {string} fechaIso
 * @param {string} hhmm
 * @returns {string}
 */
export function buildTimestampIsoForHHMM(fechaIso, hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return new Date().toISOString();
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return new Date().toISOString();
  const targetIso = h < 5 ? shiftIsoDate(fechaIso, 1) : fechaIso;
  const parts = String(targetIso || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return new Date().toISOString();
  return new Date(parts[0], parts[1] - 1, parts[2], h, min, 0, 0).toISOString();
}
