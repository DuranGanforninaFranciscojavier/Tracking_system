/**
 * js/store.js — Estado reactivo ligero, persistencia offline-first y cola (TS-22)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { FONT_FAMILIES, SCHEMA_VERSION, createActiveSession, createEmptyDayRecord, normalizeFontSize } from './schema.js';
import { DEFAULT_HABITS_CATALOG, normalizeHabitDefinition } from './catalogs/habits.js';
import { DEFAULT_TEMPLATES_CATALOG, normalizeTemplateConfig } from './catalogs/templates.js';
import { TASK_VIEW_IDS, normalizeExplorerWagons } from './catalogs/task-views.js';
import { migrateRecordToV3 } from './migrate.js';
import { clampRetroactiveStartM, computeLogicalDayIso, nowLogicalMins } from './utils/time.js';
import { closeActiveSessionIntoDay } from './utils/span-milestones.js';
import { normalizeTaskNode } from './utils/tasks.js';
import {
  STORE_KEYS, applyFullBackup, buildFullBackup, readAllLocalDayRecords,
  readAllowedCoactivitiesCfg, readJson, readPlanningConfig,
  readRecurringCommitmentsCfg, readWorkCalendarCfg, readWorkSchedule,
  remapTaskIdsInStorage, removeKey, writeAllowedCoactivitiesCfg, writeJson,
  writePlanningConfig, writeRecurringCommitmentsCfg, writeWorkCalendarCfg,
  writeWorkSchedule
} from './store-io.js';

let activeDateIso = computeLogicalDayIso();
const listeners = new Set();
let taskSyncTrigger = null;

function notify() {
  const snap = getState();
  listeners.forEach((fn) => { try { fn(snap); } catch { /* aislar errores */ } });
}

export function setTaskSyncTrigger(fn) { taskSyncTrigger = typeof fn === 'function' ? fn : null; }
export function triggerImmediateTaskSync() { return taskSyncTrigger ? taskSyncTrigger() : null; }
export function getActiveDateIso() { return activeDateIso; }
export function setActiveDateIso(fechaIso) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(fechaIso || ''))) { activeDateIso = String(fechaIso); notify(); }
}
export function subscribe(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDayRecord(fechaIso) {
  const key = STORE_KEYS.DAY_PREFIX + fechaIso;
  const raw = readJson(key, null);
  if (raw) return migrateRecordToV3(raw, fechaIso);
  const legacyRaw = readJson(STORE_KEYS.LEGACY_DAY_PREFIX + fechaIso, null);
  if (legacyRaw) {
    const migrated = migrateRecordToV3(legacyRaw, fechaIso);
    writeJson(key, migrated);
    return migrated;
  }
  return null;
}

export function ensureDayRecord(fechaIso = activeDateIso) { return getDayRecord(fechaIso) || createEmptyDayRecord(fechaIso); }
export function getSyncQueue() { const q = readJson(STORE_KEYS.SYNC_QUEUE, []); return Array.isArray(q) ? q : []; }
export function enqueueDaySync(fechaIso) { const q = new Set(getSyncQueue()); q.add(String(fechaIso)); writeJson(STORE_KEYS.SYNC_QUEUE, [...q]); }
export function dequeueDaySync(fechaIso) { writeJson(STORE_KEYS.SYNC_QUEUE, getSyncQueue().filter((d) => d !== String(fechaIso))); notify(); }

export function saveDayRecord(record, options = {}) {
  const enqueue = options.enqueue !== false;
  const fechaIso = String(record?.fecha_iso || activeDateIso);
  const normalized = migrateRecordToV3({
    ...record, schema_version: SCHEMA_VERSION, fecha_iso: fechaIso, updated_at_iso: new Date().toISOString()
  }, fechaIso);
  writeJson(STORE_KEYS.DAY_PREFIX + fechaIso, normalized);
  if (enqueue) enqueueDaySync(fechaIso);
  notify();
  return normalized;
}

export function saveDayPatch(fechaIso, patch) {
  const cur = ensureDayRecord(fechaIso);
  const p = patch && typeof patch === 'object' ? patch : {};
  return saveDayRecord({
    ...cur, ...p,
    sueno: p.sueno ? { ...cur.sueno, ...p.sueno } : cur.sueno,
    checkins: p.checkins ? { ...cur.checkins, ...p.checkins } : cur.checkins,
    coactividades_override_m: p.coactividades_override_m ? { ...cur.coactividades_override_m, ...p.coactividades_override_m } : cur.coactividades_override_m,
    registros_habito: p.registros_habito ? { ...cur.registros_habito, ...p.registros_habito } : cur.registros_habito,
    habitos_dia: p.habitos_dia ? { ...(cur.habitos_dia || {}), ...p.habitos_dia } : (cur.habitos_dia || {}),
    compromisos_dia: p.compromisos_dia ? { ...(cur.compromisos_dia || {}), ...p.compromisos_dia } : (cur.compromisos_dia || { cancelados_ids: [], movidos: {}, puntuales: [] })
  }, { enqueue: true });
}

export function startActiveSession(fechaIso = activeDateIso, partial = {}, nowM = nowLogicalMins()) {
  const startM = clampRetroactiveStartM(partial?.start_m, nowM);
  const cur = ensureDayRecord(fechaIso);
  closeActiveSessionIntoDay(cur, startM);
  const session = createActiveSession({ ...partial, start_m: startM });
  cur.checkins.active_session = session;
  saveDayRecord(cur, { enqueue: true });
  return session;
}

export function resetDayRecord(fechaIso) {
  const empty = createEmptyDayRecord(fechaIso);
  writeJson(STORE_KEYS.DAY_PREFIX + fechaIso, empty);
  enqueueDaySync(fechaIso); notify(); return empty;
}

export function getHabitsCfg() {
  const saved = readJson(STORE_KEYS.HABITS_CFG, null) || readJson(STORE_KEYS.LEGACY_HABITS_CFG, null);
  const src = Array.isArray(saved) && saved.length > 0 ? [...saved] : [...DEFAULT_HABITS_CATALOG];
  const requiredIds = new Set(['despertar', 'llegada', 'desayuno', 'comer', 'ducha', 'cenar', 'acostarse', 'cenar_sin_movil']);
  DEFAULT_HABITS_CATALOG.forEach((def) => {
    if (requiredIds.has(def.id) && !src.some((h) => h && h.id === def.id)) src.push(def);
  });
  return src.map(normalizeHabitDefinition).filter(Boolean);
}
export function saveHabitsCfg(arr) { const c = (Array.isArray(arr) ? arr : []).map(normalizeHabitDefinition).filter(Boolean); writeJson(STORE_KEYS.HABITS_CFG, c); notify(); return c; }

export function getTemplatesCfg() {
  const saved = readJson(STORE_KEYS.TEMPLATES_CFG, null);
  const src = Array.isArray(saved) && saved.length > 0 ? saved : [];
  return DEFAULT_TEMPLATES_CATALOG.map((base) => normalizeTemplateConfig(src.find((t) => t && t.id === base.id) ? { ...base, ...src.find((t) => t && t.id === base.id) } : base));
}
export function saveTemplatesCfg(arr) { const c = (Array.isArray(arr) ? arr : []).map(normalizeTemplateConfig).filter(Boolean); writeJson(STORE_KEYS.TEMPLATES_CFG, c); notify(); return c; }

export function getHechasPorPadre() { const o = readJson(STORE_KEYS.HECHAS_POR_PADRE, {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
export function setHechasPorPadre(map) { writeJson(STORE_KEYS.HECHAS_POR_PADRE, map && typeof map === 'object' && !Array.isArray(map) ? map : {}); notify(); }
export function getActiveTaskView() { const s = readJson(STORE_KEYS.ACTIVE_TASK_VIEW, 'ahora'); return TASK_VIEW_IDS.includes(s) ? s : 'ahora'; }
export function setActiveTaskView(v) { const c = TASK_VIEW_IDS.includes(v) ? v : 'ahora'; writeJson(STORE_KEYS.ACTIVE_TASK_VIEW, c); notify(); return c; }
export function getExplorerWagons() { return normalizeExplorerWagons(readJson(STORE_KEYS.EXPLORER_WAGONS, null)); }
export function saveExplorerWagons(w) { const c = normalizeExplorerWagons(w); writeJson(STORE_KEYS.EXPLORER_WAGONS, c); notify(); return c; }

export function getCustomCatalog() {
  const s = readJson(STORE_KEYS.CUSTOM_CATALOG, null);
  const e = { pos_alta: [], pos_baja: [], neg_alta: [], neg_baja: [] };
  if (!s || typeof s !== 'object') return { labTags: {}, templateTags: {}, emotions: e };
  return { labTags: s.labTags || {}, templateTags: s.templateTags || {}, emotions: s.emotions || e };
}
export function saveCustomCatalog(obj) { writeJson(STORE_KEYS.CUSTOM_CATALOG, obj || {}); notify(); }

export function getAppearance() {
  const s = readJson(STORE_KEYS.APPEARANCE, null);
  return { fontSize: normalizeFontSize(s?.fontSize), fontFamily: FONT_FAMILIES[s?.fontFamily] ? s.fontFamily : 'system' };
}
export function saveAppearance(obj) {
  const cur = getAppearance();
  const next = { fontSize: obj?.fontSize !== undefined ? normalizeFontSize(obj.fontSize) : cur.fontSize, fontFamily: FONT_FAMILIES[obj?.fontFamily] ? obj.fontFamily : cur.fontFamily };
  writeJson(STORE_KEYS.APPEARANCE, next); notify(); return next;
}

export function getTasksCache() {
  const l = readJson(STORE_KEYS.TASKS_CACHE, []);
  return Array.isArray(l) ? l.map(normalizeTaskNode).filter(Boolean) : [];
}
export function setTasksCache(tasksArr) {
  writeJson(STORE_KEYS.TASKS_CACHE, (Array.isArray(tasksArr) ? tasksArr : []).map(normalizeTaskNode).filter(Boolean));
  notify();
}
export function getTasksQueue() { const l = readJson(STORE_KEYS.TASKS_QUEUE, []); return Array.isArray(l) ? l : []; }
export function setTasksQueue(q) { writeJson(STORE_KEYS.TASKS_QUEUE, Array.isArray(q) ? q : []); notify(); }
export function enqueueTaskMutation(mut) {
  const q = getTasksQueue();
  q.push({ ...mut, mut_uid: mut?.mut_uid || `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}` });
  writeJson(STORE_KEYS.TASKS_QUEUE, q); notify();
}
export function clearTasksQueue() { writeJson(STORE_KEYS.TASKS_QUEUE, []); notify(); }

export function getPendingCloseIds() { const l = readJson(STORE_KEYS.PENDING_CLOSE_IDS, []); return Array.isArray(l) ? l : []; }
export function setPendingCloseIds(ids) { writeJson(STORE_KEYS.PENDING_CLOSE_IDS, [...new Set((Array.isArray(ids) ? ids : []).filter(Boolean))]); }
export function getRecentHechasCache() {
  const l = readJson(STORE_KEYS.HECHAS_RECENT_CACHE, []);
  return Array.isArray(l) ? l.map(normalizeTaskNode).filter(Boolean) : [];
}
export function setRecentHechasCache(arr) {
  writeJson(STORE_KEYS.HECHAS_RECENT_CACHE, (Array.isArray(arr) ? arr : []).map(normalizeTaskNode).filter(Boolean));
  notify();
}
export function getConsolidatedBlockIds() { const l = readJson(STORE_KEYS.CONSOLIDATED_BLOCKS, []); return Array.isArray(l) ? l : []; }
export function setConsolidatedBlockIds(ids) { writeJson(STORE_KEYS.CONSOLIDATED_BLOCKS, [...new Set((Array.isArray(ids) ? ids : []).filter(Boolean))].slice(-300)); }
export function readLegacyTasksExtRaw() { const o = readJson(STORE_KEYS.LEGACY_TASKS_EXT, null); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; }
export function deleteLegacyTasksExtRaw() { removeKey(STORE_KEYS.LEGACY_TASKS_EXT); }

export function remapTaskIdsAcrossDays(idMap) { const u = remapTaskIdsInStorage(idMap); if (u > 0) notify(); return u; }
export const getWorkSchedule = () => readWorkSchedule();
export const saveWorkSchedule = (s) => { const n = writeWorkSchedule(s); notify(); return n; };
export const getPlanningConfig = () => readPlanningConfig();
export const savePlanningConfig = (c) => { const n = writePlanningConfig(c); notify(); return n; };
export const getWorkCalendarCfg = () => readWorkCalendarCfg();
export const saveWorkCalendarCfg = (c) => { const n = writeWorkCalendarCfg(c); notify(); return n; };
export const getRecurringCommitmentsCfg = () => readRecurringCommitmentsCfg();
export const saveRecurringCommitmentsCfg = (a) => { const n = writeRecurringCommitmentsCfg(a); notify(); return n; };
export const getAllowedCoactivitiesCfg = () => readAllowedCoactivitiesCfg();
export const saveAllowedCoactivitiesCfg = (c) => { const n = writeAllowedCoactivitiesCfg(c); notify(); return n; };
export const listLocalDayRecords = () => readAllLocalDayRecords();

export function exportFullBackup() {
  return buildFullBackup({
    habits_cfg: getHabitsCfg(), templates_cfg: getTemplatesCfg(), explorer_wagons: getExplorerWagons(),
    custom_catalog: getCustomCatalog(), appearance: getAppearance(), horario_laboral: getWorkSchedule(),
    planning_config: getPlanningConfig(), calendario_laboral: getWorkCalendarCfg(),
    compromisos_recurrentes: getRecurringCommitmentsCfg(), coactividades_permitidas: getAllowedCoactivitiesCfg(),
    hechas_recientes: getRecentHechasCache()
  });
}

export function importFullBackup(backupData) {
  const res = applyFullBackup(backupData, enqueueDaySync, saveAppearance);
  notify();
  return res;
}

export function getState() {
  return {
    activeDateIso,
    currentDay: getDayRecord(activeDateIso) || createEmptyDayRecord(activeDateIso),
    syncQueue: getSyncQueue(),
    tasksQueue: getTasksQueue(),
    pendingCloseCount: getPendingCloseIds().length,
    tasksCount: getTasksCache().length,
    habitsCfg: getHabitsCfg(),
    templatesCfg: getTemplatesCfg(),
    appearance: getAppearance()
  };
}
