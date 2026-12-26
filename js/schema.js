/**
 * js/schema.js — Contrato de datos L1/L2 (Tracking System v3.0)
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Convenciones obligatorias:
 * - Sufijos de unidad: _m (minutos), _d (días), _pct (0..100), _c (monedas L5).
 * - min/max reservados exclusivamente para extremos de rango (hora_min, hora_max).
 * - Sliders continuos float con máximo 2 decimales.
 * - Huecos estrictos: dato no registrado = null (nunca 0 falso).
 *
 * Implementación completa prevista en TS-02.
 */

export const SCHEMA_VERSION = '3.0';

export const VIEW_IDS = Object.freeze([
  'buenos-dias',
  'timeline',
  'emocional',
  'ficha',
  'ajustes'
]);

export const JORNADA_TIPOS = Object.freeze([
  'laborable',
  'finde',
  'festivo',
  'atipico'
]);

export const EJE_1_INTENCION = Object.freeze([
  'foco',
  'gestion',
  'cuidado',
  'ocio',
  'descanso',
  'deriva'
]);

export const EJE_2_COMPANIA = Object.freeze([
  'solo',
  'familia',
  'amigos',
  'conocidos'
]);

export const COACTIVIDAD_TIPOS = Object.freeze([
  'trabajo_movil',
  'comunicacion',
  'audio_fondo',
  'video',
  'feed_scroll',
  'dispersion'
]);

/**
 * Crea una ficha diaria vacía v3.0 respetando null en campos no registrados.
 * @param {string} fechaIso - Clave primaria YYYY-MM-DD.
 * @returns {object}
 */
export function createEmptyDayRecord(fechaIso) {
  throw new Error(`TS-02 pendiente: createEmptyDayRecord(${fechaIso})`);
}

/**
 * Valida tipos, rangos, sufijos y regla estricta de huecos de una ficha.
 * @param {object} record
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateDayRecord(record) {
  void record;
  throw new Error('TS-02 pendiente: validateDayRecord');
}
