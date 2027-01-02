/**
 * Tracking System v4.0 (TS-23) · Capa 3: Telemetría desechable + Router HTTP (Vía A)
 * Archivos del proyecto Apps Script: Code.gs + BackupRaw.gs + Planificacion.gs
 *
 * Propiedades del Script:
 *   - API_TOKEN              (obligatorio): clave secreta personal.
 *   - BACKUP_RAW_FOLDER_ID   (Capa 1): carpeta raíz Backup_Raw en Google Drive.
 *   - PLANIFICACION_SHEET_ID (Capa 2): libro maestro "Planificación Personal"
 *                            (fallback automático: PENDIENTES_SHEET_ID).
 *
 * El libro activo queda reservado para telemetría desechable:
 * Fichas_Diarias (43 cols) y Eventos_Atomicos (8 cols).
 */

const SHEET_DAILY = 'Fichas_Diarias';
const SHEET_EVENTS = 'Eventos_Atomicos';

const FICHAS_DIARIAS_HEADERS = [
  'fecha_iso', 'schema_version', 'jornada_tipo', 'hora_despertar', 'hora_acostarse', 'sueno_m',
  'foco_m', 'gestion_m', 'cuidado_m', 'ocio_m', 'descanso_m', 'deriva_m', 'distraccion_m', 'prorroga_previa_m', 'exceso_post_m', 'sin_dato_libre_m',
  'comp_solo_m', 'comp_familia_m', 'comp_amigos_m', 'comp_conocidos_m',
  'coact_trabajo_movil_m', 'coact_comunicacion_m', 'coact_audio_fondo_m', 'coact_video_m', 'coact_feed_scroll_m',
  'habitos_hechos_n', 'habitos_omitidos_n', 'reglas_cumplidas_n', 'reglas_falladas_n', 'tareas_avanzadas_n', 'tareas_hechas_n',
  'descanso_m10_10', 'lab_balance_m10_10', 'lab_energia_m10_10', 'recepcion_hogar_m10_10', 'cierre_dia_m10_10', 'cierre_ahora_m10_10', 'acostarse_energia_m10_10', 'emociones_tags', 'registros_emocionales_n',
  'nota_breve', 'raw_file_id', 'updated_at_iso'
];

const EVENT_HEADERS = ['id_evento', 'fecha_iso', 'timestamp_iso', 'origen', 'entidad_id', 'variable', 'valor', 'meta'];

const cellOut_ = (v) => (v === null || v === undefined ? '' : v);
const cellDateStr_ = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').trim());

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function validateToken_(token) {
  const expected = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!expected) return { ok: false, error: 'API_TOKEN no configurado en Propiedades del Script' };
  return token && token === expected ? { ok: true } : { ok: false, error: 'Token inválido' };
}

function ensureHeaders_(sheet, expected) {
  const lastCol = sheet.getLastColumn();
  if (lastCol === 0) { sheet.appendRow(expected); sheet.setFrozenRows(1); return expected.slice(); }
  const existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map((h) => String(h || '').trim());
  const missing = expected.filter((h) => existing.indexOf(h) === -1);
  if (missing.length > 0) { sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]); return existing.concat(missing); }
  return existing;
}

function getOrCreateSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) { sheet = ss.insertSheet(name); sheet.appendRow(headers); sheet.setFrozenRows(1); return { sheet, headers: headers.slice() }; }
  return { sheet, headers: ensureHeaders_(sheet, headers) };
}

function rowToObj_(headers, row) {
  const o = {};
  headers.forEach((h, i) => { o[h] = row[i] instanceof Date ? row[i].toISOString() : (row[i] === undefined || row[i] === null ? '' : row[i]); });
  return o;
}

function readDayRaw_(fechaIso) {
  const rawHit = readRawDay_(fechaIso);
  if (rawHit && rawHit.found && rawHit.raw_state) return { found: true, raw_state: rawHit.raw_state, file_id: rawHit.file_id || '' };
  const res = getOrCreateSheet_(SpreadsheetApp.getActiveSpreadsheet(), SHEET_DAILY, FICHAS_DIARIAS_HEADERS);
  const vals = res.sheet.getDataRange().getValues();
  const keyCol = res.headers.indexOf('fecha_iso') >= 0 ? res.headers.indexOf('fecha_iso') : res.headers.indexOf('dia_logico');
  const jsonCol = res.headers.indexOf('raw_state_json');
  if (jsonCol < 0) return { found: false, raw_state: null, file_id: '' };
  for (let i = 1; i < vals.length; i++) {
    if (cellDateStr_(vals[i][keyCol]) === String(fechaIso)) {
      const rawStr = vals[i][jsonCol];
      return { found: Boolean(rawStr), raw_state: rawStr ? JSON.parse(rawStr) : null, file_id: '' };
    }
  }
  return { found: false, raw_state: null, file_id: '' };
}

function overwriteSheetTable_(ss, name, headers, rows) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  sheet.clearContents();
  const matrix = [headers].concat(rows.map((r) => headers.map((_, i) => cellOut_(r[i]))));
  sheet.getRange(1, 1, matrix.length, headers.length).setValues(matrix);
  sheet.setFrozenRows(1);
  return rows.length;
}

function rebuildTelemetry_(payload) {
  const fHeaders = Array.isArray(payload.fichas_headers) && payload.fichas_headers.length ? payload.fichas_headers : null;
  const eHeaders = Array.isArray(payload.eventos_headers) && payload.eventos_headers.length ? payload.eventos_headers : null;
  if (!fHeaders || !eHeaders) throw new Error('Faltan cabeceras fichas_headers o eventos_headers');
  const fRows = Array.isArray(payload.fichas_rows) ? payload.fichas_rows : [];
  const eRows = Array.isArray(payload.eventos_rows) ? payload.eventos_rows : [];

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const fichasRebuilt = overwriteSheetTable_(ss, SHEET_DAILY, fHeaders, fRows);
  const eventosRebuilt = overwriteSheetTable_(ss, SHEET_EVENTS, eHeaders, eRows);
  const snapshot = payload.schema_snapshot || {
    fichas_diarias_headers: fHeaders,
    eventos_atomicos_headers: eHeaders,
    rebuilt_at_iso: new Date().toISOString()
  };
  const schemaRes = writeRawConfig_('schema_actual.json', snapshot);
  return { ok: true, fichas_rebuilt: fichasRebuilt, eventos_rebuilt: eventosRebuilt, schema_saved: Boolean(schemaRes.saved) };
}

function doGet(e) {
  const p = (e && e.parameter) || {}, auth = validateToken_(p.token);
  if (!auth.ok) return jsonResponse_(auth);
  const action = p.action || 'ping', fecha = p.fecha_iso || p.dia_logico;
  try {
    if (action === 'ping') return jsonResponse_({ ok: true, status: 'Tracking System conector v4.0 (3 capas) activo' });
    if (action === 'getDay') {
      if (!fecha) return jsonResponse_({ ok: false, error: 'Falta fecha_iso' });
      const r = readDayRaw_(fecha);
      return jsonResponse_({ ok: true, found: r.found, raw_state: r.raw_state, file_id: r.file_id || '' });
    }
    if (action === 'getPendientes') return jsonResponse_({ ok: true, pendientes: readPendientes_(), hechas_por_padre: readHechasPorPadre_(), hechas_recientes: readHechasRecientes_() });
    if (action === 'getAllRawDays') return jsonResponse_(Object.assign({ ok: true }, readAllRawDays_()));
    if (action === 'getBootstrap') {
      const r = fecha ? readDayRaw_(fecha) : { found: false, raw_state: null, file_id: '' };
      return jsonResponse_({
        ok: true, found: r.found, raw_state: r.raw_state, file_id: r.file_id || '',
        habits_cfg: readHabitsCfg_(), templates_cfg: readTemplatesCfg_(),
        calendar_cfg: readRawConfig_('calendario_laboral.json', null),
        commitments_cfg: readRawConfig_('compromisos_recurrentes.json', null),
        coactivities_cfg: readRawConfig_('coactividades_permitidas.json', null),
        pendientes: readPendientes_(), hechas_por_padre: readHechasPorPadre_(), hechas_recientes: readHechasRecientes_()
      });
    }
    return jsonResponse_({ ok: false, error: 'Acción GET no soportada' });
  } catch (err) { return jsonResponse_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  let payload;
  try { payload = JSON.parse(e.postData.contents); } catch (err) { return jsonResponse_({ ok: false, error: 'JSON inválido' }); }
  const auth = validateToken_(payload.token);
  if (!auth.ok) return jsonResponse_(auth);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    if (payload.action === 'saveHabitsCfg') return jsonResponse_({ ok: true, habits_saved: writeHabitsCfg_(payload.habits_cfg) });
    if (payload.action === 'saveTemplatesCfg') return jsonResponse_({ ok: true, templates_saved: writeTemplatesCfg_(payload.templates_cfg) });
    if (payload.action === 'saveCalendarCfg') return jsonResponse_({ ok: true, saved: Boolean(writeRawConfig_('calendario_laboral.json', payload.calendar_cfg || {}).saved) });
    if (payload.action === 'saveCommitmentsCfg') return jsonResponse_({ ok: true, saved: Boolean(writeRawConfig_('compromisos_recurrentes.json', payload.commitments_cfg || []).saved) });
    if (payload.action === 'saveCoactivitiesCfg') return jsonResponse_({ ok: true, saved: Boolean(writeRawConfig_('coactividades_permitidas.json', payload.coactivities_cfg || {}).saved) });
    if (payload.action === 'mutatePendientes') return jsonResponse_(Object.assign({ ok: true }, applyTaskMutations_(payload.mutations)));
    if (payload.action === 'rebuildTelemetry') return jsonResponse_(rebuildTelemetry_(payload));
    if (payload.action === 'upsertDay') {
      const ss = SpreadsheetApp.getActiveSpreadsheet(), fecha = String(payload.fecha_iso || payload.dia_logico);
      const rawObj = payload.raw_state || {};
      const rawRes = writeRawDay_(fecha, rawObj);

      const rowObj = payload.daily_row || {};
      const dRes = getOrCreateSheet_(ss, SHEET_DAILY, FICHAS_DIARIAS_HEADERS), dVals = dRes.sheet.getDataRange().getValues();
      const keyCol = dRes.headers.indexOf('fecha_iso');
      const rowArr = dRes.headers.map((h) => (h === 'raw_file_id' ? cellOut_(rawRes.file_id || rowObj[h]) : cellOut_(rowObj[h])));
      const foundIdx = dVals.findIndex((r, i) => i > 0 && cellDateStr_(r[keyCol]) === fecha);
      if (foundIdx > 0) dRes.sheet.getRange(foundIdx + 1, 1, 1, rowArr.length).setValues([rowArr]); else dRes.sheet.appendRow(rowArr);

      const evRes = getOrCreateSheet_(ss, SHEET_EVENTS, EVENT_HEADERS), evVals = evRes.sheet.getDataRange().getValues();
      const evFechaCol = EVENT_HEADERS.indexOf('fecha_iso');
      const kept = [EVENT_HEADERS];
      for (let i = 1; i < evVals.length; i++) if (cellDateStr_(evVals[i][evFechaCol]) !== fecha) kept.push(evVals[i].slice(0, EVENT_HEADERS.length));
      const inc = Array.isArray(payload.atomic_events) ? payload.atomic_events : [];
      inc.forEach((ev) => kept.push(EVENT_HEADERS.map((h) => cellOut_(ev[h]))));
      evRes.sheet.clearContents(); evRes.sheet.getRange(1, 1, kept.length, EVENT_HEADERS.length).setValues(kept);

      return jsonResponse_({ ok: true, fecha_iso: fecha, raw_saved: Boolean(rawRes.saved), raw_file_id: rawRes.file_id || '', events_saved: inc.length, tasks_minutes_updated: 0 });
    }
    return jsonResponse_({ ok: false, error: 'Acción POST no soportada' });
  } catch (err) { return jsonResponse_({ ok: false, error: String(err.message || err) }); } finally { lock.releaseLock(); }
}
