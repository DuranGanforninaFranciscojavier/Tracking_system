/**
 * js/utils/curves.js — Curvas no lineales y proyección de coactividad
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Responsabilidades (TS-02):
 * - Transformar la posición lineal del slider [0..1] a pct_0_100 [0..100]
 *   con alta resolución visual en el tramo crítico 5–25% y 100% separado.
 * - Calcular minutos efectivos de coactividad: round(duracion_bloque_m * pct_0_100 / 100).
 * - Redondear sliders float continuos a máximo 2 decimales respetando null.
 */

/**
 * Convierte la posición normalizada [0..1] del control en porcentaje [0..100].
 * @param {number} pos01
 * @returns {number}
 */
export function sliderPosToPct(pos01) {
  void pos01;
  throw new Error('TS-02 pendiente: sliderPosToPct');
}

/**
 * Operación inversa: porcentaje [0..100] a posición normalizada [0..1].
 * @param {number} pct0100
 * @returns {number}
 */
export function pctToSliderPos(pct0100) {
  void pct0100;
  throw new Error('TS-02 pendiente: pctToSliderPos');
}

/**
 * Calcula minutos efectivos de coactividad sobre la duración del bloque.
 * @param {number|null} duracionBloqueM
 * @param {number|null} pct0100
 * @returns {number|null}
 */
export function projectCoactivityMinutes(duracionBloqueM, pct0100) {
  void duracionBloqueM;
  void pct0100;
  throw new Error('TS-02 pendiente: projectCoactivityMinutes');
}

/**
 * Redondea un número a máximo 2 decimales; preserva null sin convertir a 0.
 * @param {number|null} value
 * @returns {number|null}
 */
export function roundFloat2(value) {
  void value;
  throw new Error('TS-02 pendiente: roundFloat2');
}
