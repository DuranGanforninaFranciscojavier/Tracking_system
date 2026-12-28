/**
 * js/sync.js — Cliente único bidireccional hacia apps-script/Code.gs v3.0
 * PROHIBIDO tocar el DOM desde este módulo.
 * URL /exec y token viven únicamente en localStorage del dispositivo.
 */
import {
  clearTasksQueue,
  dequeueDaySync,
  enqueueDaySync,
  getDayRecord,
  getHabitsCfg,
  getSyncQueue,
  getTasksQueue,
  getTemplatesCfg,
  remapTaskIdsAcrossDays,
  saveDayRecord,
  saveHabitsCfg,
  saveTemplatesCfg,
  setHechasPorPadre,
  setTasksCache
} from './store.js';
import { migrateRecordToV3 } from './migrate.js';
import { buildAtomicEvents, projectDayToSheetRow } from './projections.js';
import { shiftIsoDate } from './utils/time.js';

const CFG_KEY = 'ts_v3_sync_cfg';
const LEGACY_CFG_KEY = 'p016_sync_cfg';
const memoryCfg = new Map();
let autoSyncTimer = null;

function storage() {
  const ls = globalThis.localStorage;
  if (ls && typeof ls.getItem === 'function') return ls;
  return {
    getItem: (k) => (memoryCfg.has(k) ? memoryCfg.get(k) : null),
    setItem: (k, v) => memoryCfg.set(k, String(v))
  };
}

/** @returns {{ endpointUrl: string|null, token: string|null }} */
export function getSyncConfig() {
  try {
    const raw = storage().getItem(CFG_KEY) || storage().getItem(LEGACY_CFG_KEY);
    if (!raw) return { endpointUrl: null, token: null };
    const parsed = JSON.parse(raw);
    const endpointUrl = String(parsed.endpointUrl || parsed.url || '').trim() || null;
    const token = String(parsed.token || '').trim() || null;
    return { endpointUrl, token };
  } catch {
    return { endpointUrl: null, token: null };
  }
}

/** @param {{ endpointUrl?: string, url?: string, token?: string }} config */
export function setSyncConfig(config) {
  const endpointUrl = String(config?.endpointUrl ?? config?.url ?? '').trim();
  const token = String(config?.token ?? '').trim();
  storage().setItem(CFG_KEY, JSON.stringify({ endpointUrl, token }));
  return getSyncConfig();
}

/** @returns {boolean} */
export function isSyncConfigured() {
  const cfg = getSyncConfig();
  return Boolean(cfg.endpointUrl && cfg.token);
}

async function getJson(action, params = {}) {
  const cfg = getSyncConfig();
  if (!cfg.endpointUrl || !cfg.token) throw new Error('Sincronización no configurada');
  const fetchFn = globalThis.fetch;
  if (typeof fetchFn !== 'function') throw new Error('fetch no disponible');
  const url = new URL(cfg.endpointUrl);
  url.searchParams.set('action', action);
  url.searchParams.set('token', cfg.token);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  });
  const res = await fetchFn(url.toString(), { method: 'GET' });
  const data = await res.json();
  if (!data?.ok) throw new Error(data?.error || 'Respuesta inválida de Code.gs');
  return data;
}

async function postJson(body) {
  const cfg = getSyncConfig();
  if (!cfg.endpointUrl || !cfg.token) throw new Error('Sincronización no configurada');
  const fetchFn = globalThis.fetch;
  if (typeof fetchFn !== 'function') throw new Error('fetch no disponible');
  const res = await fetchFn(cfg.endpointUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ token: cfg.token, ...body })
  });
  const data = await res.json();
  if (!data?.ok) throw new Error(data?.error || 'Error en petición POST a Code.gs');
  return data;
}

/** @returns {Promise<{ ok: boolean, status?: string, error?: string }>} */
export async function pingSync() {
  try {
    const data = await getJson('ping');
    return { ok: true, status: data.status || 'Conectado' };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Envía una ficha diaria v3.0 a Code.gs (upsert por fecha_iso).
 * Acepta objeto ficha o cadena fecha_iso.
 * @param {object|string} recordOrFechaIso
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function pushDayRecord(recordOrFechaIso) {
  const record = typeof recordOrFechaIso === 'string'
    ? getDayRecord(recordOrFechaIso)
    : recordOrFechaIso;
  if (!record?.fecha_iso) return { ok: false, error: 'Ficha sin fecha_iso' };
  if (!isSyncConfigured()) {
    enqueueDaySync(record.fecha_iso);
    return { ok: false, error: 'Sin configurar' };
  }
  const prevDayRecord = getDayRecord(shiftIsoDate(record.fecha_iso, -1));
  const habitsCfg = getHabitsCfg();
  try {
    await postJson({
      action: 'upsertDay',
      fecha_iso: record.fecha_iso,
      daily_row: projectDayToSheetRow(record, { habitsCfg, prevDayRecord }),
      atomic_events: buildAtomicEvents(record),
      raw_state: record
    });
    dequeueDaySync(record.fecha_iso);
    return { ok: true };
  } catch (err) {
    enqueueDaySync(record.fecha_iso);
    return { ok: false, error: err.message };
  }
}

/**
 * Recupera desde Code.gs la ficha almacenada para fecha_iso y la migra a v3.0.
 * @param {string} fechaIso
 * @returns {Promise<object|null>}
 */
export async function pullDayRecord(fechaIso) {
  const data = await getJson('getDay', { fecha_iso: fechaIso, dia_logico: fechaIso });
  if (!data.found || !data.raw_state) return null;
  const migrated = migrateRecordToV3(data.raw_state, fechaIso);
  return saveDayRecord(migrated, { enqueue: false });
}

/** @returns {Promise<object[]>} */
export async function pullPendientes() {
  const data = await getJson('getPendientes');
  const list = Array.isArray(data.pendientes) ? data.pendientes : [];
  setTasksCache(list);
  if (data.hechas_por_padre && typeof data.hechas_por_padre === 'object') setHechasPorPadre(data.hechas_por_padre);
  return list;
}

/**
 * Descarga en una sola llamada día, hábitos, plantillas y Pendientes Compartidos.
 * @param {string} fechaIso
 */
export async function pullBootstrap(fechaIso) {
  const data = await getJson('getBootstrap', { fecha_iso: fechaIso, dia_logico: fechaIso });
  let dayRecord = null;
  if (data.found && data.raw_state) {
    dayRecord = saveDayRecord(migrateRecordToV3(data.raw_state, fechaIso), { enqueue: false });
  }
  if (Array.isArray(data.habits_cfg) && data.habits_cfg.length) saveHabitsCfg(data.habits_cfg);
  if (Array.isArray(data.templates_cfg) && data.templates_cfg.length) saveTemplatesCfg(data.templates_cfg);
  if (Array.isArray(data.pendientes)) setTasksCache(data.pendientes);
  if (data.hechas_por_padre && typeof data.hechas_por_padre === 'object') setHechasPorPadre(data.hechas_por_padre);
  return {
    dayRecord,
    pendientes: Array.isArray(data.pendientes) ? data.pendientes : [],
    hechas_por_padre: data.hechas_por_padre || {}
  };
}

/** @returns {Promise<{ raw_days: object[], errors: string[] }>} */
export async function fetchAllRawDays() {
  const data = await getJson('getAllRawDays');
  return {
    raw_days: Array.isArray(data.raw_days) ? data.raw_days : [],
    errors: Array.isArray(data.errors) ? data.errors : []
  };
}

/** @param {object} payload */
export async function postRebuildTelemetry(payload) {
  return postJson({ action: 'rebuildTelemetry', ...payload });
}

export async function pushHabitsConfig() {
  if (!isSyncConfigured()) return { ok: false };
  try {
    await postJson({ action: 'saveHabitsCfg', habits_cfg: getHabitsCfg() });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function pushTemplatesConfig() {
  if (!isSyncConfigured()) return { ok: false };
  try {
    await postJson({ action: 'saveTemplatesCfg', templates_cfg: getTemplatesCfg() });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function flushTasksMutations() {
  const queue = getTasksQueue();
  if (!queue.length) return { ok: true, applied: 0 };
  if (!isSyncConfigured()) return { ok: false, applied: 0 };
  try {
    const data = await postJson({ action: 'mutatePendientes', mutations: queue });
    clearTasksQueue();
    if (data.id_map) remapTaskIdsAcrossDays(data.id_map);
    if (Array.isArray(data.pendientes)) setTasksCache(data.pendientes);
    if (data.hechas_por_padre && typeof data.hechas_por_padre === 'object') setHechasPorPadre(data.hechas_por_padre);
    return { ok: true, applied: Number(data.applied || 0), id_map: data.id_map || {} };
  } catch (err) {
    return { ok: false, applied: 0, error: err.message };
  }
}

/** @returns {Promise<{ flushed: number, remaining: number }>} */
export async function flushSyncQueue() {
  if (!isSyncConfigured()) return { flushed: 0, remaining: getSyncQueue().length };
  await flushTasksMutations();
  const pendingDates = [...getSyncQueue()];
  let flushed = 0;
  for (const fechaIso of pendingDates) {
    const res = await pushDayRecord(fechaIso);
    if (res.ok) flushed++;
  }
  return { flushed, remaining: getSyncQueue().length };
}

/** @param {number} [delayMs] */
export function scheduleAutoSync(delayMs = 3500) {
  if (autoSyncTimer) clearTimeout(autoSyncTimer);
  const online = globalThis.navigator ? globalThis.navigator.onLine !== false : true;
  if (!isSyncConfigured() || !online) return;
  autoSyncTimer = setTimeout(() => { flushSyncQueue(); }, delayMs);
}
