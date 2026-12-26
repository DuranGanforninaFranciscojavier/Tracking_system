/**
 * js/store.js — Estado reactivo ligero, localStorage y cola offline
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Responsabilidades (TS-02):
 * - Mantener el estado en memoria indexado por fecha_iso (YYYY-MM-DD).
 * - Persistir al instante en localStorage sin sustituir null por 0.
 * - Encolar cambios pendientes para reintento automático en sync.js.
 * - Notificar suscriptores ante mutaciones de estado o cola.
 */

/**
 * Devuelve una instantánea del estado actual de la aplicación.
 * @returns {object}
 */
export function getState() {
  throw new Error('TS-02 pendiente: getState');
}

/**
 * Recupera la ficha diaria para fecha_iso o null si no existe en local.
 * @param {string} fechaIso
 * @returns {object|null}
 */
export function getDayRecord(fechaIso) {
  void fechaIso;
  throw new Error('TS-02 pendiente: getDayRecord');
}

/**
 * Aplica un parche parcial sobre una ficha y lo encola para sincronización.
 * @param {string} fechaIso
 * @param {object} patch
 * @returns {object}
 */
export function saveDayPatch(fechaIso, patch) {
  void fechaIso;
  void patch;
  throw new Error('TS-02 pendiente: saveDayPatch');
}

/**
 * Devuelve los elementos pendientes de la cola offline.
 * @returns {object[]}
 */
export function getSyncQueue() {
  throw new Error('TS-02 pendiente: getSyncQueue');
}

/**
 * Registra un observador de cambios en el store y devuelve su función de baja.
 * @param {(state: object) => void} listener
 * @returns {() => void}
 */
export function subscribe(listener) {
  void listener;
  throw new Error('TS-02 pendiente: subscribe');
}
