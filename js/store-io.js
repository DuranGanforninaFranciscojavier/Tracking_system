/**
 * js/store-io.js — Capa de almacenamiento, claves, remapeo y respaldo JSON
 * PROHIBIDO tocar el DOM desde este módulo.
 * Usa globalThis.localStorage con fallback en memoria para tests en Node.
 */
import { SCHEMA_VERSION } from './schema.js';
import { migrateFullBackupToV3 } from './migrate.js';
import { normalizeWorkSchedule } from './utils/day-slots.js';
import { normalizePlanningConfig } from './utils/calibration.js';

export const STORE_KEYS = Object.freeze({
  DAY_PREFIX: 'ts_v3_day_',
  LEGACY_DAY_PREFIX: 'p016_day_',
  SYNC_QUEUE: 'ts_v3_sync_queue',
  TASKS_CACHE: 'ts_v3_tasks_cache',
  TASKS_QUEUE: 'ts_v3_tasks_queue',
  TASKS_EXT: 'ts_v3_tasks_ext',
  HECHAS_POR_PADRE: 'ts_v3_hechas_por_padre',
  ACTIVE_TASK_VIEW: 'ts_v3_active_task_view',
  EXPLORER_WAGONS: 'ts_v3_explorer_wagons',
  HABITS_CFG: 'ts_v3_habits_cfg',
  LEGACY_HABITS_CFG: 'p016_habits_cfg_v2',
  TEMPLATES_CFG: 'ts_v3_templates_cfg',
  CUSTOM_CATALOG: 'ts_v3_custom_catalog',
  APPEARANCE: 'ts_v3_appearance',
  WORK_SCHEDULE: 'ts_v3_work_schedule',
  PLANNING_CONFIG: 'ts_v3_planning_config'
});

const memoryFallback = new Map();

export function getStorage() {
  const ls = globalThis.localStorage;
  if (ls && typeof ls.getItem === 'function') return ls;
  return {
    getItem: (k) => (memoryFallback.has(k) ? memoryFallback.get(k) : null),
    setItem: (k, v) => memoryFallback.set(k, String(v)),
    removeItem: (k) => memoryFallback.delete(k),
    key: (i) => [...memoryFallback.keys()][i] ?? null,
    get length() { return memoryFallback.size; }
  };
}

export function readJson(key, fallback) {
  try {
    const raw = getStorage().getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  getStorage().setItem(key, JSON.stringify(value));
}

export function listDayKeys() {
  const ls = getStorage();
  const keys = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && k.startsWith(STORE_KEYS.DAY_PREFIX)) keys.push(k);
  }
  return keys;
}

/**
 * Remapea IDs locales (local_*) a IDs definitivos P-XXX en todas las fichas guardadas.
 * @param {Record<string, string>} idMap
 * @returns {number}
 */
export function remapTaskIdsInStorage(idMap) {
  if (!idMap || !Object.keys(idMap).length) return 0;
  let updated = 0;
  for (const key of listDayKeys()) {
    const raw = readJson(key, null);
    if (!raw) continue;
    let changed = false;
    const remap = (id) => {
      if (id && idMap[id]) { changed = true; return idMap[id]; }
      return id;
    };
    (raw.bloques_tiempo || []).forEach((b) => {
      if (b.objeto_ref_tipo === 'tarea' && b.objeto_ref_id) b.objeto_ref_id = remap(b.objeto_ref_id);
      (b.vinculos || []).forEach((v) => { if (v?.tipo === 'tarea') v.ref_id = remap(v.ref_id); });
      if (Array.isArray(b.micro_cierres_ids)) b.micro_cierres_ids = b.micro_cierres_ids.map(remap);
    });
    const act = raw.checkins?.active_session;
    if (act) {
      if (act.objeto_ref_tipo === 'tarea' && act.objeto_ref_id) act.objeto_ref_id = remap(act.objeto_ref_id);
      (act.vinculos || []).forEach((v) => { if (v?.tipo === 'tarea') v.ref_id = remap(v.ref_id); });
    }
    if (changed) { writeJson(key, raw); updated++; }
  }
  const extMap = readTasksExtMap();
  let extChanged = false;
  const nextExt = {};
  for (const [tid, meta] of Object.entries(extMap)) {
    const newTid = idMap[tid] || tid;
    if (newTid !== tid) extChanged = true;
    const deps = Array.isArray(meta?.dependencias_ids)
      ? meta.dependencias_ids.map((d) => { if (idMap[d]) { extChanged = true; return idMap[d]; } return d; })
      : [];
    nextExt[newTid] = { ...meta, dependencias_ids: [...new Set(deps)] };
  }
  if (extChanged) writeTasksExtMap(nextExt);
  return updated;
}

export function buildFullBackup(meta) {
  const days = {};
  for (const k of listDayKeys()) {
    const fechaIso = k.slice(STORE_KEYS.DAY_PREFIX.length);
    const rec = readJson(k, null);
    if (rec) days[fechaIso] = rec;
  }
  return {
    schema_version: SCHEMA_VERSION,
    exported_at_iso: new Date().toISOString(),
    days,
    ...meta
  };
}

export function readWorkSchedule() { return normalizeWorkSchedule(readJson(STORE_KEYS.WORK_SCHEDULE, null)); }
export function writeWorkSchedule(sched) { const c = normalizeWorkSchedule(sched); writeJson(STORE_KEYS.WORK_SCHEDULE, c); return c; }
export function readPlanningConfig() { return normalizePlanningConfig(readJson(STORE_KEYS.PLANNING_CONFIG, null)); }
export function writePlanningConfig(cfg) { const c = normalizePlanningConfig(cfg); writeJson(STORE_KEYS.PLANNING_CONFIG, c); return c; }
export function readTasksExtMap() {
  const obj = readJson(STORE_KEYS.TASKS_EXT, {});
  return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
}
export function writeTasksExtMap(map) {
  const clean = map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  writeJson(STORE_KEYS.TASKS_EXT, clean);
  return clean;
}

export function readAllLocalDayRecords() {
  const out = [];
  for (const k of listDayKeys()) {
    const rec = readJson(k, null);
    if (rec && rec.fecha_iso) out.push(rec);
  }
  return out;
}

export function applyFullBackup(backupData, enqueueFn, saveAppearanceFn) {
  const migrated = migrateFullBackupToV3(backupData);
  const dates = Object.keys(migrated.days);
  dates.forEach((d) => {
    writeJson(STORE_KEYS.DAY_PREFIX + d, migrated.days[d]);
    enqueueFn(d);
  });
  if (migrated.habits_cfg.length) writeJson(STORE_KEYS.HABITS_CFG, migrated.habits_cfg);
  if (migrated.templates_cfg.length) writeJson(STORE_KEYS.TEMPLATES_CFG, migrated.templates_cfg);
  if (Array.isArray(backupData?.explorer_wagons) && backupData.explorer_wagons.length) writeJson(STORE_KEYS.EXPLORER_WAGONS, backupData.explorer_wagons);
  if (migrated.custom_catalog) writeJson(STORE_KEYS.CUSTOM_CATALOG, migrated.custom_catalog);
  if (migrated.appearance) saveAppearanceFn(migrated.appearance);
  if (backupData?.horario_laboral) writeWorkSchedule(backupData.horario_laboral);
  if (backupData?.planning_config) writePlanningConfig(backupData.planning_config);
  if (backupData?.tasks_ext && typeof backupData.tasks_ext === 'object') writeTasksExtMap(backupData.tasks_ext);
  return { imported_days: dates.length };
}
