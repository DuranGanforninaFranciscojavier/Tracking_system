/**
 * js/store-io.js — Capa de almacenamiento, claves, remapeo y respaldo JSON
 * PROHIBIDO tocar el DOM desde este módulo.
 * Usa globalThis.localStorage con fallback en memoria para tests en Node.
 */
import { SCHEMA_VERSION } from './schema.js';
import { migrateFullBackupToV3 } from './migrate.js';
import { normalizeWorkSchedule } from './utils/day-slots.js';
import { normalizePlanningConfig } from './utils/calibration.js';
import { parseDependenciasIds, normalizeTaskNode } from './utils/tasks.js';
import { normalizeAllowedCoactivities, normalizeRecurringCommitments, normalizeWorkCalendar } from './catalogs/config-files.js';

export const STORE_KEYS = Object.freeze({
  DAY_PREFIX: 'ts_v3_day_',
  LEGACY_DAY_PREFIX: 'p016_day_',
  SYNC_QUEUE: 'ts_v3_sync_queue',
  TASKS_CACHE: 'ts_v3_tasks_cache',
  TASKS_QUEUE: 'ts_v3_tasks_queue',
  PENDING_CLOSE_IDS: 'ts_v3_pending_close_ids',
  HECHAS_RECENT_CACHE: 'ts_v3_hechas_recent',
  CONSOLIDATED_BLOCKS: 'ts_v3_consolidated_blocks',
  LEGACY_TASKS_EXT: 'ts_v3_tasks_ext',
  HECHAS_POR_PADRE: 'ts_v3_hechas_por_padre',
  ACTIVE_TASK_VIEW: 'ts_v3_active_task_view',
  EXPLORER_WAGONS: 'ts_v3_explorer_wagons',
  HABITS_CFG: 'ts_v3_habits_cfg',
  LEGACY_HABITS_CFG: 'p016_habits_cfg_v2',
  TEMPLATES_CFG: 'ts_v3_templates_cfg',
  CUSTOM_CATALOG: 'ts_v3_custom_catalog',
  APPEARANCE: 'ts_v3_appearance',
  WORK_SCHEDULE: 'ts_v3_work_schedule',
  PLANNING_CONFIG: 'ts_v3_planning_config',
  CALENDAR_CFG: 'ts_v4_calendar_cfg',
  COMMITMENTS_CFG: 'ts_v4_commitments_cfg',
  COACTIVITIES_CFG: 'ts_v4_coactivities_cfg'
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

export function removeKey(key) {
  getStorage().removeItem(key);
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
 * Remapea IDs locales (local_*) a IDs definitivos P-XXX en fichas, tareas, tombstones y cola.
 * @param {Record<string, string>} idMap
 * @returns {number}
 */
export function remapTaskIdsInStorage(idMap) {
  if (!idMap || !Object.keys(idMap).length) return 0;
  let updated = 0;
  const mapId = (id) => (id && idMap[id] ? idMap[id] : id);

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
      if (Array.isArray(b.tareas_bloque)) b.tareas_bloque.forEach((tb) => { if (tb?.tarea_id) tb.tarea_id = remap(tb.tarea_id); });
    });
    const act = raw.checkins?.active_session;
    if (act) {
      if (act.objeto_ref_tipo === 'tarea' && act.objeto_ref_id) act.objeto_ref_id = remap(act.objeto_ref_id);
      (act.vinculos || []).forEach((v) => { if (v?.tipo === 'tarea') v.ref_id = remap(v.ref_id); });
      if (Array.isArray(act.tareas_bloque)) act.tareas_bloque.forEach((tb) => { if (tb?.tarea_id) tb.tarea_id = remap(tb.tarea_id); });
      if (act.active_task_id) act.active_task_id = remap(act.active_task_id);
    }
    (raw.registros_emocionales || []).forEach((er) => { if (er?.tarea_id) er.tarea_id = remap(er.tarea_id); });
    if (changed) { writeJson(key, raw); updated++; }
  }

  const remapTaskArr = (arr) => arr.map((t) => {
    if (!t || typeof t !== 'object') return t;
    const nid = mapId(t.id);
    const npad = t.padre_id && t.padre_id !== 'ninguno' ? mapId(t.padre_id) : t.padre_id;
    const deps = parseDependenciasIds(t.dependencias_ids, nid).map(mapId);
    const changed = nid !== t.id || npad !== t.padre_id || deps.some((d, i) => d !== parseDependenciasIds(t.dependencias_ids, t.id)[i]);
    if (changed) updated++;
    return changed ? normalizeTaskNode({ ...t, id: nid, padre_id: npad, dependencias_ids: deps }) : t;
  });

  const tasks = readJson(STORE_KEYS.TASKS_CACHE, []);
  if (Array.isArray(tasks) && tasks.length) writeJson(STORE_KEYS.TASKS_CACHE, remapTaskArr(tasks));

  const recent = readJson(STORE_KEYS.HECHAS_RECENT_CACHE, []);
  if (Array.isArray(recent) && recent.length) writeJson(STORE_KEYS.HECHAS_RECENT_CACHE, remapTaskArr(recent));

  const pendingClose = readJson(STORE_KEYS.PENDING_CLOSE_IDS, []);
  if (Array.isArray(pendingClose) && pendingClose.length) {
    writeJson(STORE_KEYS.PENDING_CLOSE_IDS, [...new Set(pendingClose.map(mapId))]);
  }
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
export function readWorkCalendarCfg() { return normalizeWorkCalendar(readJson(STORE_KEYS.CALENDAR_CFG, null)); }
export function writeWorkCalendarCfg(cfg) { const c = normalizeWorkCalendar(cfg); writeJson(STORE_KEYS.CALENDAR_CFG, c); return c; }
export function readRecurringCommitmentsCfg() { return normalizeRecurringCommitments(readJson(STORE_KEYS.COMMITMENTS_CFG, null)); }
export function writeRecurringCommitmentsCfg(arr) { const c = normalizeRecurringCommitments(arr); writeJson(STORE_KEYS.COMMITMENTS_CFG, c); return c; }
export function readAllowedCoactivitiesCfg() { return normalizeAllowedCoactivities(readJson(STORE_KEYS.COACTIVITIES_CFG, null)); }
export function writeAllowedCoactivitiesCfg(cfg) { const c = normalizeAllowedCoactivities(cfg); writeJson(STORE_KEYS.COACTIVITIES_CFG, c); return c; }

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
  if (backupData?.calendario_laboral) writeWorkCalendarCfg(backupData.calendario_laboral);
  if (Array.isArray(backupData?.compromisos_recurrentes)) writeRecurringCommitmentsCfg(backupData.compromisos_recurrentes);
  if (backupData?.coactividades_permitidas) writeAllowedCoactivitiesCfg(backupData.coactividades_permitidas);
  if (Array.isArray(backupData?.hechas_recientes)) writeJson(STORE_KEYS.HECHAS_RECENT_CACHE, backupData.hechas_recientes);
  return { imported_days: dates.length, legacy_tasks_ext: backupData?.tasks_ext || null };
}
