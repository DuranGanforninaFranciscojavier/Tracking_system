/**
 * js/sync.js — Cliente único bidireccional hacia apps-script/Code.gs
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Responsabilidades (TS-03):
 * - Guardar y leer URL /exec y token exclusivamente desde localStorage.
 * - Upsert determinista por fecha_iso en la pestaña Fichas_Diarias.
 * - Lectura bidireccional de cualquier fecha pasada para edición/corrección.
 * - Vaciado de la cola offline con reintento controlado al recuperar red.
 */

/**
 * Lee la configuración local de sincronización (sin exponer secretos en código).
 * @returns {{ endpointUrl: string|null, token: string|null }}
 */
export function getSyncConfig() {
  throw new Error('TS-03 pendiente: getSyncConfig');
}

/**
 * Guarda la URL /exec y el token en el almacenamiento local del dispositivo.
 * @param {{ endpointUrl: string, token: string }} config
 */
export function setSyncConfig(config) {
  void config;
  throw new Error('TS-03 pendiente: setSyncConfig');
}

/**
 * Envía una ficha diaria v3.0 a Code.gs (upsert por fecha_iso).
 * @param {object} record
 * @returns {Promise<{ ok: boolean }>}
 */
export function pushDayRecord(record) {
  void record;
  throw new Error('TS-03 pendiente: pushDayRecord');
}

/**
 * Recupera desde Code.gs la ficha almacenada para una fecha_iso concreta.
 * @param {string} fechaIso
 * @returns {Promise<object|null>}
 */
export function pullDayRecord(fechaIso) {
  void fechaIso;
  throw new Error('TS-03 pendiente: pullDayRecord');
}

/**
 * Reintenta todos los envíos pendientes en la cola offline.
 * @returns {Promise<{ flushed: number, remaining: number }>}
 */
export function flushSyncQueue() {
  throw new Error('TS-03 pendiente: flushSyncQueue');
}
