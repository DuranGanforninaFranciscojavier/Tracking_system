/**
 * js/rebuild.js — Migración y proyección pura desde Backup_Raw para reconstruir BD (Capa 3)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { SCHEMA_VERSION } from './schema.js';
import { migrateRecordToV3 } from './migrate.js';
import {
  EVENT_HEADERS,
  FICHAS_DIARIAS_HEADERS,
  buildAtomicEvents,
  projectDayToSheetRow
} from './projections.js';
import { getHabitsCfg, getWorkCalendarCfg } from './store.js';
import { fetchAllRawDays, isSyncConfigured, postRebuildTelemetry } from './sync.js';
import { shiftIsoDate } from './utils/time.js';

/**
 * Migra secuencialmente días raw, deduplica por fecha_iso (prevalece updated_at_iso más reciente),
 * proyecta con prevDayRecord para cálculo de sueño y construye el payload para rebuildTelemetry.
 * @param {object[]} rawDays
 * @param {{ habitsCfg?: object[], workCalendar?: object }} [options]
 */
export function buildTelemetryRebuildPayload(rawDays, options = {}) {
  const habitsCfg = Array.isArray(options.habitsCfg) ? options.habitsCfg : [];
  const workCalendar = options.workCalendar || null;
  const byDate = new Map();

  for (const raw of (Array.isArray(rawDays) ? rawDays : [])) {
    if (!raw || typeof raw !== 'object') continue;
    const migrated = migrateRecordToV3(raw);
    const key = migrated.fecha_iso;
    const prev = byDate.get(key);
    if (!prev || String(migrated.updated_at_iso || '') >= String(prev.updated_at_iso || '')) {
      byDate.set(key, migrated);
    }
  }

  const migratedDays = [...byDate.values()].sort((a, b) => a.fecha_iso.localeCompare(b.fecha_iso));
  const fichasRows = [];
  const eventosRows = [];

  for (const day of migratedDays) {
    const prevDayRecord = byDate.get(shiftIsoDate(day.fecha_iso, -1)) || null;
    const row = projectDayToSheetRow(day, { habitsCfg, prevDayRecord, workCalendar });
    fichasRows.push(FICHAS_DIARIAS_HEADERS.map((h) => (row[h] === undefined ? null : row[h])));
    for (const ev of buildAtomicEvents(day)) {
      eventosRows.push(EVENT_HEADERS.map((h) => (ev[h] === undefined ? null : ev[h])));
    }
  }

  const schemaSnapshot = {
    schema_version: SCHEMA_VERSION,
    rebuilt_at_iso: new Date().toISOString(),
    fichas_diarias_headers: [...FICHAS_DIARIAS_HEADERS],
    eventos_atomicos_headers: [...EVENT_HEADERS],
    days_count: migratedDays.length,
    events_count: eventosRows.length
  };

  return {
    migratedDays,
    payload: {
      fichas_headers: [...FICHAS_DIARIAS_HEADERS],
      fichas_rows: fichasRows,
      eventos_headers: [...EVENT_HEADERS],
      eventos_rows: eventosRows,
      schema_snapshot: schemaSnapshot
    }
  };
}

/**
 * Orquesta la reconstrucción completa de Fichas_Diarias y Eventos_Atomicos desde Backup_Raw.
 * @param {{ onProgress?: (msg: string) => void }} [opts]
 */
export async function rebuildTelemetryFromRaw({ onProgress } = {}) {
  if (!isSyncConfigured()) {
    throw new Error('Configura Drive (URL /exec y token) primero');
  }
  onProgress?.('Descargando Backup_Raw…');
  const { raw_days: rawDays, errors } = await fetchAllRawDays();

  onProgress?.(`Migrando ${rawDays.length} fichas a v${SCHEMA_VERSION}…`);
  const { migratedDays, payload } = buildTelemetryRebuildPayload(rawDays, {
    habitsCfg: getHabitsCfg(),
    workCalendar: getWorkCalendarCfg()
  });

  onProgress?.(`Proyectando ${migratedDays.length} fichas y ${payload.eventos_rows.length} eventos…`);
  const res = await postRebuildTelemetry(payload);

  return {
    ok: true,
    days: migratedDays.length,
    events: payload.eventos_rows.length,
    schema_saved: Boolean(res?.schema_saved),
    warnings: errors
  };
}
