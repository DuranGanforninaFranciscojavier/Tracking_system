/**
 * js/store.js — Estado reactivo ligero, persistencia offline-first y cola
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { FONT_FAMILIES, SCHEMA_VERSION, createActiveSession, createEmptyDayRecord, normalizeFontSize } from './schema.js';
import { DEFAULT_HABITS_CATALOG, normalizeHabitDefinition } from './catalogs/habits.js';
import { DEFAULT_TEMPLATES_CATALOG, normalizeTemplateConfig } from './catalogs/templates.js';
import { TASK_VIEW_IDS, normalizeExplorerWagons } from './catalogs/task-views.js';
import { migrateRecordToV3 } from './migrate.js';
import { clampRetroactiveStartM, computeLogicalDayIso, nowLogicalMins } from './utils/time.js';
import { closeActiveSessionIntoDay } from './utils/span-milestones.js';
import {
  STORE_KEYS, applyFullBackup, buildFullBackup, readAllLocalDayRecords, readJson,
  readPlanningConfig, readTasksExtMap, readWorkSchedule, remapTaskIdsInStorage,
  writeJson, writePlanningConfig, writeTasksExtMap, writeWorkSchedule
} from './store-io.js';

let activeDateIso = computeLogicalDayIso();
const listeners = new Set();

function notify() {
  const snap = getState();
  listeners.forEach((fn) => {
    try { fn(snap); } catch { /* aislar errores de suscriptores */ }
  });
}

export function getActiveDateIso() { return activeDateIso; }

export function setActiveDateIso(fechaIso) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(fechaIso || ''))) {
    activeDateIso = String(fechaIso);
    notify();
  }
}

export function subscribe(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Lee ficha local de fecha_iso (hidrata desde p016_day_ si existe). */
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

export function ensureDayRecord(fechaIso = activeDateIso) {
  return getDayRecord(fechaIso) || createEmptyDayRecord(fechaIso);
}

export function getSyncQueue() {
  const q = readJson(STORE_KEYS.SYNC_QUEUE, []);
  return Array.isArray(q) ? q : [];
}

export function enqueueDaySync(fechaIso) {
  const q = new Set(getSyncQueue());
  q.add(String(fechaIso));
  writeJson(STORE_KEYS.SYNC_QUEUE, [...q]);
}

export function dequeueDaySync(fechaIso) {
  writeJson(STORE_KEYS.SYNC_QUEUE, getSyncQueue().filter((d) => d !== String(fechaIso)));
  notify();
}

export function saveDayRecord(record, options = {}) {
  const enqueue = options.enqueue !== false;
  const fechaIso = String(record?.fecha_iso || activeDateIso);
  const normalized = migrateRecordToV3({
    ...record,
    schema_version: SCHEMA_VERSION,
    fecha_iso: fechaIso,
    updated_at_iso: new Date().toISOString()
  }, fechaIso);
  writeJson(STORE_KEYS.DAY_PREFIX + fechaIso, normalized);
  if (enqueue) enqueueDaySync(fechaIso);
  notify();
  return normalized;
}

export function saveDayPatch(fechaIso, patch) {
  const cur = ensureDayRecord(fechaIso);
  const p = patch && typeof patch === 'object' ? patch : {};
  const merged = {
    ...cur,
    ...p,
    sueno: p.sueno ? { ...cur.sueno, ...p.sueno } : cur.sueno,
    checkins: p.checkins ? { ...cur.checkins, ...p.checkins } : cur.checkins,
    coactividades_override_m: p.coactividades_override_m
      ? { ...cur.coactividades_override_m, ...p.coactividades_override_m }
      : cur.coactividades_override_m,
    registros_habito: p.registros_habito ? { ...cur.registros_habito, ...p.registros_habito } : cur.registros_habito
  };
  return saveDayRecord(merged, { enqueue: true });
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
  enqueueDaySync(fechaIso);
  notify();
  return empty;
}

export function getHabitsCfg() {
  const saved = readJson(STORE_KEYS.HABITS_CFG, null) || readJson(STORE_KEYS.LEGACY_HABITS_CFG, null);
  const src = Array.isArray(saved) && saved.length > 0 ? [...saved] : [...DEFAULT_HABITS_CATALOG];
  if (!src.some((h) => h && h.id === 'cenar_sin_movil')) {
    const def = DEFAULT_HABITS_CATALOG.find((h) => h.id === 'cenar_sin_movil');
    if (def) src.push(def);
  }
  return src.map(normalizeHabitDefinition).filter(Boolean);
}

export function saveHabitsCfg(habitsArr) {
  const clean = (Array.isArray(habitsArr) ? habitsArr : []).map(normalizeHabitDefinition).filter(Boolean);
  writeJson(STORE_KEYS.HABITS_CFG, clean);
  notify();
  return clean;
}

export function getTemplatesCfg() {
  const saved = readJson(STORE_KEYS.TEMPLATES_CFG, null);
  const src = Array.isArray(saved) && saved.length > 0 ? saved : [];
  return DEFAULT_TEMPLATES_CATALOG.map((base) => {
    const match = src.find((t) => t && t.id === base.id);
    return normalizeTemplateConfig(match ? { ...base, ...match } : base);
  });
}

export function saveTemplatesCfg(templatesArr) {
  const clean = (Array.isArray(templatesArr) ? templatesArr : []).map(normalizeTemplateConfig).filter(Boolean);
  writeJson(STORE_KEYS.TEMPLATES_CFG, clean);
  notify();
  return clean;
}

export function getHechasPorPadre() {
  const obj = readJson(STORE_KEYS.HECHAS_POR_PADRE, {});
  return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
}

export function setHechasPorPadre(map) {
  const clean = map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  writeJson(STORE_KEYS.HECHAS_POR_PADRE, clean);
  notify();
}

export function getActiveTaskView() {
  const saved = readJson(STORE_KEYS.ACTIVE_TASK_VIEW, 'ahora');
  return TASK_VIEW_IDS.includes(saved) ? saved : 'ahora';
}

export function setActiveTaskView(viewId) {
  const clean = TASK_VIEW_IDS.includes(viewId) ? viewId : 'ahora';
  writeJson(STORE_KEYS.ACTIVE_TASK_VIEW, clean);
  notify();
  return clean;
}

export function getExplorerWagons() {
  return normalizeExplorerWagons(readJson(STORE_KEYS.EXPLORER_WAGONS, null));
}

export function saveExplorerWagons(wagonsArr) {
  const clean = normalizeExplorerWagons(wagonsArr);
  writeJson(STORE_KEYS.EXPLORER_WAGONS, clean);
  notify();
  return clean;
}

export function getCustomCatalog() {
  const saved = readJson(STORE_KEYS.CUSTOM_CATALOG, null);
  const emptyEmotions = { pos_alta: [], pos_baja: [], neg_alta: [], neg_baja: [] };
  if (!saved || typeof saved !== 'object') return { labTags: {}, templateTags: {}, emotions: emptyEmotions };
  return { labTags: saved.labTags || {}, templateTags: saved.templateTags || {}, emotions: saved.emotions || emptyEmotions };
}

export function saveCustomCatalog(catalogObj) {
  writeJson(STORE_KEYS.CUSTOM_CATALOG, catalogObj || {});
  notify();
}

export function getAppearance() {
  const saved = readJson(STORE_KEYS.APPEARANCE, null);
  return {
    fontSize: normalizeFontSize(saved?.fontSize),
    fontFamily: FONT_FAMILIES[saved?.fontFamily] ? saved.fontFamily : 'system'
  };
}

export function saveAppearance(appearanceObj) {
  const cur = getAppearance();
  const next = {
    fontSize: appearanceObj?.fontSize !== undefined ? normalizeFontSize(appearanceObj.fontSize) : cur.fontSize,
    fontFamily: FONT_FAMILIES[appearanceObj?.fontFamily] ? appearanceObj.fontFamily : cur.fontFamily
  };
  writeJson(STORE_KEYS.APPEARANCE, next);
  notify();
  return next;
}

export function getTasksCache() { const l = readJson(STORE_KEYS.TASKS_CACHE, []); return Array.isArray(l) ? l : []; }
export function setTasksCache(tasksArr) { writeJson(STORE_KEYS.TASKS_CACHE, Array.isArray(tasksArr) ? tasksArr : []); notify(); }
export function getTasksQueue() { const l = readJson(STORE_KEYS.TASKS_QUEUE, []); return Array.isArray(l) ? l : []; }
export function enqueueTaskMutation(mutation) { const q = getTasksQueue(); q.push(mutation); writeJson(STORE_KEYS.TASKS_QUEUE, q); notify(); }
export function clearTasksQueue() { writeJson(STORE_KEYS.TASKS_QUEUE, []); notify(); }
export function remapTaskIdsAcrossDays(idMap) { const u = remapTaskIdsInStorage(idMap); if (u > 0) notify(); return u; }

export const getWorkSchedule = () => readWorkSchedule();
export const saveWorkSchedule = (s) => { const n = writeWorkSchedule(s); notify(); return n; };
export const getPlanningConfig = () => readPlanningConfig();
export const savePlanningConfig = (c) => { const n = writePlanningConfig(c); notify(); return n; };
export const listLocalDayRecords = () => readAllLocalDayRecords();
export const getTasksExtMap = () => readTasksExtMap();
export const getTaskExt = (id) => (id ? (readTasksExtMap()[String(id)] || null) : null);
export function saveTaskExt(id, patch) {
  const key = String(id || '').trim();
  if (!key) return null;
  const map = { ...readTasksExtMap() };
  const prev = map[key] && typeof map[key] === 'object' ? map[key] : {};
  const next = { ...prev, ...(patch || {}) };
  map[key] = next;
  writeTasksExtMap(map);
  notify();
  return next;
}

export function exportFullBackup() {
  return buildFullBackup({
    habits_cfg: getHabitsCfg(),
    templates_cfg: getTemplatesCfg(),
    explorer_wagons: getExplorerWagons(),
    custom_catalog: getCustomCatalog(),
    appearance: getAppearance(),
    horario_laboral: getWorkSchedule(),
    planning_config: getPlanningConfig(),
    tasks_ext: getTasksExtMap()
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
    tasksCount: getTasksCache().length,
    habitsCfg: getHabitsCfg(),
    templatesCfg: getTemplatesCfg(),
    appearance: getAppearance()
  };
}
