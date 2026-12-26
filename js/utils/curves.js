/**
 * js/utils/curves.js — Curva no lineal de coactividad, proyección y precisión L1
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Tramos biyectivos [pos01] <-> [pct_0_100]:
 * - [0.00, 0.12] <-> [0, 5]    (entrada fina 0–5%)
 * - [0.12, 0.57] <-> [5, 25]   (45% del recorrido dedicado al tramo crítico 5–25%)
 * - [0.57, 0.88] <-> [25, 90]  (zona media 25–90%)
 * - [0.88, 1.00] <-> [90, 100] (100% visualmente separado)
 */

const CURVE_KNOTS = Object.freeze([
  Object.freeze({ pos: 0.0, pct: 0.0 }),
  Object.freeze({ pos: 0.12, pct: 5.0 }),
  Object.freeze({ pos: 0.57, pct: 25.0 }),
  Object.freeze({ pos: 0.88, pct: 90.0 }),
  Object.freeze({ pos: 1.0, pct: 100.0 })
]);

/**
 * Redondea un número a máximo 2 decimales evitando -0; preserva null sin convertir a 0.
 * @param {number|string|null|undefined} value
 * @returns {number|null}
 */
export function roundFloat2(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const rounded = Number(num.toFixed(2));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Convierte la posición normalizada [0..1] del slider en pct_0_100 [0..100].
 * @param {number} pos01
 * @returns {number}
 */
export function sliderPosToPct(pos01) {
  const x = Math.max(0, Math.min(1, Number(pos01)));
  if (!Number.isFinite(x) || x <= 0.005) return 0;
  if (x >= 0.995) return 100;
  for (let i = 1; i < CURVE_KNOTS.length; i++) {
    const a = CURVE_KNOTS[i - 1];
    const b = CURVE_KNOTS[i];
    if (x <= b.pos) {
      const t = (x - a.pos) / (b.pos - a.pos);
      return roundFloat2(a.pct + t * (b.pct - a.pct)) ?? 0;
    }
  }
  return 100;
}

/**
 * Operación inversa exacta: pct_0_100 [0..100] -> posición normalizada [0..1].
 * @param {number} pct0100
 * @returns {number}
 */
export function pctToSliderPos(pct0100) {
  const p = Math.max(0, Math.min(100, Number(pct0100)));
  if (!Number.isFinite(p) || p <= 0) return 0;
  if (p >= 100) return 1;
  for (let i = 1; i < CURVE_KNOTS.length; i++) {
    const a = CURVE_KNOTS[i - 1];
    const b = CURVE_KNOTS[i];
    if (p <= b.pct) {
      const t = (p - a.pct) / (b.pct - a.pct);
      return Number((a.pos + t * (b.pos - a.pos)).toFixed(4));
    }
  }
  return 1;
}

/**
 * Calcula minutos efectivos de coactividad: round(duracion_bloque_m * pct_0_100 / 100).
 * Respeta la regla estricta de huecos (null si falta alguno de los operandos).
 * @param {number|null|undefined} duracionBloqueM
 * @param {number|null|undefined} pct0100
 * @returns {number|null}
 */
export function projectCoactivityMinutes(duracionBloqueM, pct0100) {
  if (duracionBloqueM === null || duracionBloqueM === undefined) return null;
  if (pct0100 === null || pct0100 === undefined) return null;
  const dur = Number(duracionBloqueM);
  const pct = Number(pct0100);
  if (!Number.isFinite(dur) || !Number.isFinite(pct)) return null;
  return Math.max(0, Math.round((dur * pct) / 100));
}

/**
 * Concatena notas breves con ' | ' sin sobrescribir ni duplicar segmentos exactos.
 * @param {string|null|undefined} existingNote
 * @param {string|null|undefined} addition
 * @returns {string|null}
 */
export function appendAccumulativeNote(existingNote, addition) {
  const cur = String(existingNote ?? '').trim();
  const add = String(addition ?? '').trim();
  if (!add) return cur || null;
  if (!cur) return add;
  const segments = cur.split('|').map((s) => s.trim()).filter(Boolean);
  if (segments.includes(add)) return cur;
  return `${cur} | ${add}`;
}
