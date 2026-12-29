/**
 * js/utils/time.js — Día lógico (corte 05:00), rangos horarios, sueño e hito inteligente
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Convenciones:
 * - Sufijo _m para minutos. hora_min/hora_max solo para extremos de rango.
 * - Eje lógico completo 24h: 05:00 (300) a 05:00+1 (1740).
 */

export const LOGICAL_DAY_CUTOFF_M = 300;
export const LOGICAL_DAY_END_M = 1740;
export const AFTERNOON_WINDOW_MIN_M = 960;  // 16:00
export const AFTERNOON_WINDOW_MAX_M = 1290; // 21:30

export const SUENO_ZOOM_LAB = Object.freeze({
  hora_min: 1290, // 21:30
  hora_max: 1500, // 01:00
  label: 'Zoom laborable (21:30–01:00)'
});

export const SUENO_ZOOM_FINDE = Object.freeze({
  hora_min: 1320, // 22:00
  hora_max: 1650, // 04:30
  label: 'Zoom finde (22:00–04:30)'
});

/** @param {number} n */
export function pad2(n) {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

/**
 * Calcula la clave fecha_iso (YYYY-MM-DD) del día lógico con corte a las 05:00 locales.
 * @param {Date} [date]
 * @returns {string}
 */
export function computeLogicalDayIso(date = new Date()) {
  const d = new Date(date.getTime());
  if (d.getHours() < 5) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Desplaza una fecha YYYY-MM-DD usando UTC mediodía para evitar saltos por horario de verano.
 * @param {string} fechaIso
 * @param {number} deltaDays
 * @returns {string}
 */
export function shiftIsoDate(fechaIso, deltaDays) {
  const parts = String(fechaIso || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((v) => Number.isNaN(v))) {
    return computeLogicalDayIso(new Date());
  }
  const utc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
  utc.setUTCDate(utc.getUTCDate() + Math.round(deltaDays));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

/**
 * Devuelve true si fechaIso corresponde a sábado o domingo.
 * @param {string} fechaIso
 * @returns {boolean}
 */
export function isWeekendIso(fechaIso) {
  const parts = String(fechaIso || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((v) => Number.isNaN(v))) return false;
  const day = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0)).getUTCDay();
  return day === 0 || day === 6;
}

/**
 * Infiere la franja del día a partir de la hora local.
 * @param {Date} [date]
 * @returns {'manana'|'trabajo'|'sobremesa'|'tarde'|'noche'}
 */
export function inferDaySegment(date = new Date()) {
  const totalM = date.getHours() * 60 + date.getMinutes();
  if (totalM >= 300 && totalM < 480) return 'manana';       // 05:00–07:59
  if (totalM >= 480 && totalM < 960) return 'trabajo';      // 08:00–15:59
  if (totalM >= 960 && totalM < 1035) return 'sobremesa';   // 16:00–17:14
  if (totalM >= 1035 && totalM < 1260) return 'tarde';      // 17:15–20:59
  return 'noche';                                           // 21:00–04:59
}

/**
 * Convierte minutos lógicos (300..1740) a cadena HH:MM envolviendo >= 1440 a 00:00..05:00.
 * @param {number|null|undefined} logicalM
 * @returns {string}
 */
export function minsToHHMM(logicalM) {
  if (logicalM === null || logicalM === undefined || Number.isNaN(Number(logicalM))) return '—';
  const wrapped = ((Math.round(Number(logicalM)) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(wrapped / 60))}:${pad2(wrapped % 60)}`;
}

/**
 * Convierte HH:MM a minutos lógicos en [300..1739]; devuelve null si formato inválido.
 * @param {string|null|undefined} hhmm
 * @returns {number|null}
 */
export function hhmmToLogicalMins(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  const total = h * 60 + min;
  return total < LOGICAL_DAY_CUTOFF_M ? total + 1440 : total;
}

/**
 * Devuelve los minutos lógicos actuales dentro de [300..1739].
 * @param {Date} [date]
 * @returns {number}
 */
export function nowLogicalMins(date = new Date()) {
  const total = date.getHours() * 60 + date.getMinutes();
  return total < LOGICAL_DAY_CUTOFF_M ? total + 1440 : total;
}

/**
 * Acota una hora de inicio retroactiva (HH:MM o minutos lógicos) dentro de [05:00..nowM].
 * @param {number|string|null|undefined} rawStartM
 * @param {number} [nowM]
 * @returns {number}
 */
export function clampRetroactiveStartM(rawStartM, nowM = nowLogicalMins()) {
  const maxM = Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(LOGICAL_DAY_END_M - 5, Math.round(Number(nowM))));
  if (rawStartM === null || rawStartM === undefined || rawStartM === '') return maxM;
  const parsed = typeof rawStartM === 'string' && rawStartM.includes(':')
    ? hhmmToLogicalMins(rawStartM)
    : Number(rawStartM);
  if (parsed === null || !Number.isFinite(parsed)) return maxM;
  return Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(maxM, Math.round(parsed)));
}

/**
 * Formatea una duración en minutos como 'Xh YYm' o '—' si es null.
 * @param {number|null|undefined} minutosM
 * @returns {string}
 */
export function formatDurationHM(minutosM) {
  if (minutosM === null || minutosM === undefined || Number.isNaN(Number(minutosM))) return '—';
  const total = Math.max(0, Math.round(Number(minutosM)));
  return `${Math.floor(total / 60)}h ${pad2(total % 60)}m`;
}

/**
 * Calcula sueño automático cruzando medianoche: despertar(hoy) - acostarse(ayer).
 * Solo acepta duraciones fisiológicas plausibles en [60..960] min.
 * @param {string|null|undefined} wakeHHMM
 * @param {number|null|undefined} prevBedLogicalM
 * @returns {{ sueno_m: number, prevBedHHMM: string, wakeHHMM: string } | null}
 */
export function computeAutoSleepMinutes(wakeHHMM, prevBedLogicalM) {
  if (prevBedLogicalM === null || prevBedLogicalM === undefined || Number.isNaN(Number(prevBedLogicalM))) {
    return null;
  }
  const wakeLogicalM = hhmmToLogicalMins(wakeHHMM);
  if (wakeLogicalM === null) return null;
  const diff = (wakeLogicalM + 1440) - Number(prevBedLogicalM);
  if (diff < 60 || diff > 960) return null;
  return {
    sueno_m: Math.round(diff),
    prevBedHHMM: minsToHHMM(prevBedLogicalM),
    wakeHHMM: minsToHHMM(wakeLogicalM)
  };
}

/**
 * Calcula minutos sin cubrir dentro de [horaMin, horaMax] uniendo intervalos posiblemente solapados.
 * @param {Array<[number, number]>} intervals
 * @param {number} [horaMin]
 * @param {number} [horaMax]
 * @returns {number}
 */
export function computeUncoveredWindowMinutes(
  intervals,
  horaMin = AFTERNOON_WINDOW_MIN_M,
  horaMax = AFTERNOON_WINDOW_MAX_M
) {
  const safeMin = Number(horaMin);
  const safeMax = Number(horaMax);
  if (safeMax <= safeMin) return 0;
  const clipped = (Array.isArray(intervals) ? intervals : [])
    .map(([s, e]) => [Math.max(safeMin, Number(s)), Math.min(safeMax, Number(e))])
    .filter(([s, e]) => !Number.isNaN(s) && !Number.isNaN(e) && e > s)
    .sort((a, b) => a[0] - b[0]);

  let covered = 0;
  let curEnd = safeMin;
  for (const [s, e] of clipped) {
    if (s > curEnd) curEnd = s;
    if (e > curEnd) {
      covered += e - curEnd;
      curEnd = e;
    }
  }
  return Math.max(0, Math.round((safeMax - safeMin) - covered));
}

/**
 * Determina el siguiente hito inteligente rescatando el criterio contextual de legacy-v2
 * adaptado a los 6 hitos fijos (despertar, llegada, comer, ducha, cenar, acostarse).
 * @param {object} day
 * @param {Date} [date]
 * @returns {'despertar'|'llegada'|'comer'|'ducha'|'cenar'|'acostarse'}
 */
export function inferSmartMilestone(day, date = new Date()) {
  const ck = day?.checkins || {};
  const isLab = (day?.jornada_tipo || 'laborable') === 'laborable';
  const wakeDone = Boolean(ck.despertar || day?.sueno?.hora_despertar);
  const bedDone = Boolean(ck.acostarse || (day?.sueno?.hora_acostarse_m !== null && day?.sueno?.hora_acostarse_m !== undefined));
  const seg = inferDaySegment(date);
  const nowM = nowLogicalMins(date);

  if (!wakeDone && (seg === 'manana' || (!isLab && seg === 'trabajo' && !ck.comer) || nowM < 900)) {
    return 'despertar';
  }
  if (isLab && !ck.llegada && nowM >= 930 && nowM < 1170) return 'llegada';
  if (!ck.comer && nowM >= 780 && nowM < 1140) return 'comer';
  if (!ck.ducha && nowM >= 900 && nowM < 1320) return 'ducha';
  if (!ck.cenar && nowM >= 1200 && nowM < 1440) return 'cenar';
  if (!bedDone && (seg === 'noche' || nowM >= 1290)) return 'acostarse';

  const order = ['despertar', ...(isLab ? ['llegada'] : []), 'comer', 'ducha', 'cenar', 'acostarse'];
  const doneMap = {
    despertar: wakeDone,
    llegada: Boolean(ck.llegada),
    comer: Boolean(ck.comer),
    ducha: Boolean(ck.ducha),
    cenar: Boolean(ck.cenar),
    acostarse: bedDone
  };
  return order.find((id) => !doneMap[id]) || (seg === 'noche' ? 'acostarse' : 'despertar');
}

/**
 * Calcula los extremos visuales del eje Timeline arrancando en hora_despertar
 * y terminando en hora_acostarse (expandiendo si algún bloque supera esos límites).
 * @param {object} day
 * @returns {{ hora_min: number, hora_max: number, isDynamicStart: boolean, isDynamicEnd: boolean, isDynamic: boolean }}
 */
export function getTimelineAxisBounds(day) {
  const wakeStr = day?.sueno?.hora_despertar || day?.checkins?.despertar || null;
  const wakeM = hhmmToLogicalMins(wakeStr);
  const bedRaw = day?.sueno?.hora_acostarse_m ?? hhmmToLogicalMins(day?.checkins?.acostarse);
  const bedM = bedRaw !== null && bedRaw !== undefined && Number.isFinite(Number(bedRaw))
    ? Math.round(Number(bedRaw))
    : null;

  const blocks = Array.isArray(day?.bloques_tiempo) ? day.bloques_tiempo : [];
  const baseStart = wakeM !== null
    ? Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(LOGICAL_DAY_END_M - 60, Math.floor(wakeM / 5) * 5))
    : LOGICAL_DAY_CUTOFF_M;
  const earliestBlock = blocks.length
    ? Math.min(...blocks.map((b) => Number(b.inicio_m ?? baseStart)))
    : baseStart;
  const startM = Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(baseStart, Math.floor(earliestBlock / 5) * 5));

  const baseEnd = bedM !== null
    ? Math.max(startM + 60, Math.min(LOGICAL_DAY_END_M, Math.ceil(bedM / 5) * 5))
    : LOGICAL_DAY_END_M;
  const latestBlock = blocks.length
    ? Math.max(...blocks.map((b) => Number(b.fin_m ?? baseEnd)))
    : baseEnd;
  const minAllowedEnd = Math.min(LOGICAL_DAY_END_M, startM + 60);
  const endM = Math.max(minAllowedEnd, Math.min(LOGICAL_DAY_END_M, Math.max(baseEnd, Math.ceil(latestBlock / 5) * 5)));

  return {
    hora_min: startM,
    hora_max: endM,
    isDynamicStart: wakeM !== null,
    isDynamicEnd: bedM !== null,
    isDynamic: wakeM !== null || bedM !== null
  };
}
