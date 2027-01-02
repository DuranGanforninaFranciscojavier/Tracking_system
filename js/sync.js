/**
 * js/sync.js — Cliente único bidireccional hacia apps-script/Code.gs (TS-22 race-safe)
 * PROHIBIDO tocar el DOM desde este módulo.
 * URL /exec y token viven únicamente en localStorage del dispositivo.
 */
import {
  dequeueDaySync,
  enqueueDaySync,
  getAllowedCoactivitiesCfg,
  getDayRecord,
  getHabitsCfg,
  getRecurringCommitmentsCfg,
  getSyncQueue,
  getTasksQueue,
  getTemplatesCfg,
  getWorkCalendarCfg,
  remapTaskIdsAcrossDays,
  saveAllowedCoactivitiesCfg,
  saveDayRecord,
  saveHabitsCfg,
  saveRecurringCommitmentsCfg,
  saveTemplatesCfg,
  saveWorkCalendarCfg,
  setHechasPorPadre,
  setRecentHechasCache,
  setTaskSyncTrigger,
  setTasksCache,
  setTasksQueue
} from './store.js';
import { ackPendingCloseIds, filterIncomingPendientes } from './task-gate.js';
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

export function getSyncConfig() {
  try {
    const raw = storage().getItem(CFG_KEY) || storage().getItem(LEGACY_CFG_KEY);
    if (!raw) return { endpointUrl: null, token: null };
    const parsed = JSON.parse(raw);
    return {
      endpointUrl: String(parsed.endpointUrl || parsed.url || '').trim() || null,
      token: String(parsed.token || '').trim() || null
    };
  } catch {
    return { endpointUrl: null, token: null };
  }
}

export function setSyncConfig(config) {
  const endpointUrl = String(config?.endpointUrl ?? config?.url ?? '').trim();
  const token = String(config?.token ?? '').trim();
  storage().setItem(CFG_KEY, JSON.stringify({ endpointUrl, token }));
  return getSyncConfig();
}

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

export async function pingSync() {
  try {
    const data = await getJson('ping');
    return { ok: true, status: data.status || 'Conectado' };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function pushDayRecord(recordOrFechaIso) {
  const record = typeof recordOrFechaIso === 'string' ? getDayRecord(recordOrFechaIso) : recordOrFechaIso;
  if (!record?.fecha_iso) return { ok: false, error: 'Ficha sin fecha_iso' };
  if (!isSyncConfigured()) { enqueueDaySync(record.fecha_iso); return { ok: false, error: 'Sin configurar' }; }
  const prevDayRecord = getDayRecord(shiftIsoDate(record.fecha_iso, -1));
  const habitsCfg = getHabitsCfg();
  try {
    await postJson({
      action: 'upsertDay',
      fecha_iso: record.fecha_iso,
      daily_row: projectDayToSheetRow(record, { habitsCfg, prevDayRecord, workCalendar: getWorkCalendarCfg() }),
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

export async function pullDayRecord(fechaIso) {
  const data = await getJson('getDay', { fecha_iso: fechaIso, dia_logico: fechaIso });
  if (!data.found || !data.raw_state) return null;
  return saveDayRecord(migrateRecordToV3(data.raw_state, fechaIso), { enqueue: false });
}

export async function pullPendientes() {
  const data = await getJson('getPendientes');
  const rawList = Array.isArray(data.pendientes) ? data.pendientes : [];
  const filtered = filterIncomingPendientes(rawList);
  setTasksCache(filtered);
  if (data.hechas_por_padre && typeof data.hechas_por_padre === 'object') setHechasPorPadre(data.hechas_por_padre);
  if (Array.isArray(data.hechas_recientes)) setRecentHechasCache(data.hechas_recientes);
  return filtered;
}

export async function pullBootstrap(fechaIso) {
  const data = await getJson('getBootstrap', { fecha_iso: fechaIso, dia_logico: fechaIso });
  let dayRecord = null;
  if (data.found && data.raw_state) {
    dayRecord = saveDayRecord(migrateRecordToV3(data.raw_state, fechaIso), { enqueue: false });
  }
  if (Array.isArray(data.habits_cfg) && data.habits_cfg.length) saveHabitsCfg(data.habits_cfg);
  if (Array.isArray(data.templates_cfg) && data.templates_cfg.length) saveTemplatesCfg(data.templates_cfg);
  if (data.calendar_cfg && typeof data.calendar_cfg === 'object') saveWorkCalendarCfg(data.calendar_cfg);
  if (Array.isArray(data.commitments_cfg)) saveRecurringCommitmentsCfg(data.commitments_cfg);
  if (data.coactivities_cfg && typeof data.coactivities_cfg === 'object') saveAllowedCoactivitiesCfg(data.coactivities_cfg);
  const filtered = Array.isArray(data.pendientes) ? filterIncomingPendientes(data.pendientes) : [];
  if (Array.isArray(data.pendientes)) setTasksCache(filtered);
  if (data.hechas_por_padre && typeof data.hechas_por_padre === 'object') setHechasPorPadre(data.hechas_por_padre);
  if (Array.isArray(data.hechas_recientes)) setRecentHechasCache(data.hechas_recientes);
  return { dayRecord, pendientes: filtered, hechas_por_padre: data.hechas_por_padre || {} };
}

export async function fetchAllRawDays() {
  const data = await getJson('getAllRawDays');
  return { raw_days: Array.isArray(data.raw_days) ? data.raw_days : [], errors: Array.isArray(data.errors) ? data.errors : [] };
}

export async function postRebuildTelemetry(payload) { return postJson({ action: 'rebuildTelemetry', ...payload }); }

export async function pushHabitsConfig() {
  if (!isSyncConfigured()) return { ok: false };
  try { await postJson({ action: 'saveHabitsCfg', habits_cfg: getHabitsCfg() }); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
}

export async function pushTemplatesConfig() {
  if (!isSyncConfigured()) return { ok: false };
  try { await postJson({ action: 'saveTemplatesCfg', templates_cfg: getTemplatesCfg() }); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
}

export async function pushCalendarConfig() {
  if (!isSyncConfigured()) return { ok: false };
  try { await postJson({ action: 'saveCalendarCfg', calendar_cfg: getWorkCalendarCfg() }); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
}

export async function pushCommitmentsConfig() {
  if (!isSyncConfigured()) return { ok: false };
  try { await postJson({ action: 'saveCommitmentsCfg', commitments_cfg: getRecurringCommitmentsCfg() }); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
}

export async function pushCoactivitiesConfig() {
  if (!isSyncConfigured()) return { ok: false };
  try { await postJson({ action: 'saveCoactivitiesCfg', coactivities_cfg: getAllowedCoactivitiesCfg() }); return { ok: true }; }
  catch (err) { return { ok: false, error: err.message }; }
}

export async function flushTasksMutations() {
  const sentBatch = [...getTasksQueue()];
  if (!sentBatch.length) return { ok: true, applied: 0 };
  if (!isSyncConfigured()) return { ok: false, applied: 0 };
  try {
    const data = await postJson({ action: 'mutatePendientes', mutations: sentBatch });
    const sentUids = new Set(sentBatch.map((m) => m?.mut_uid).filter(Boolean));
    const remainingQueue = sentUids.size
      ? getTasksQueue().filter((m) => !sentUids.has(m?.mut_uid))
      : getTasksQueue().slice(sentBatch.length);
    setTasksQueue(remainingQueue);

    const idMap = data.id_map || {};
    if (Object.keys(idMap).length) remapTaskIdsAcrossDays(idMap);

    const ackedCloses = [];
    sentBatch.forEach((m) => {
      if (m?.op === 'complete' && m.id) ackedCloses.push(idMap[m.id] || m.id);
      if (m?.op === 'consolidate_block' && Array.isArray(m.entries)) {
        m.entries.forEach((e) => { if (e?.estado === 'hecha' && e.tarea_id) ackedCloses.push(idMap[e.tarea_id] || e.tarea_id); });
      }
    });
    ackPendingCloseIds(ackedCloses);

    if (Array.isArray(data.pendientes)) setTasksCache(filterIncomingPendientes(data.pendientes));
    if (data.hechas_por_padre && typeof data.hechas_por_padre === 'object') setHechasPorPadre(data.hechas_por_padre);
    if (Array.isArray(data.hechas_recientes)) setRecentHechasCache(data.hechas_recientes);
    return { ok: true, applied: Number(data.applied || 0), id_map: idMap };
  } catch (err) {
    return { ok: false, applied: 0, error: err.message };
  }
}

export async function flushSyncQueue() {
  if (!isSyncConfigured()) return { flushed: 0, remaining: getSyncQueue().length };
  await flushTasksMutations();
  const pendingDates = [...getSyncQueue()];
  let flushed = 0;
  for (const fechaIso of pendingDates) {
    if ((await pushDayRecord(fechaIso)).ok) flushed++;
  }
  return { flushed, remaining: getSyncQueue().length };
}

export function scheduleAutoSync(delayMs = 3500) {
  if (autoSyncTimer) clearTimeout(autoSyncTimer);
  const online = globalThis.navigator ? globalThis.navigator.onLine !== false : true;
  if (!isSyncConfigured() || !online) return;
  autoSyncTimer = setTimeout(() => { flushSyncQueue(); }, delayMs);
}

setTaskSyncTrigger(() => {
  const online = globalThis.navigator ? globalThis.navigator.onLine !== false : true;
  if (isSyncConfigured() && online) return flushTasksMutations();
  return null;
});
