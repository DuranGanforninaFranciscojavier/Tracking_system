/**
 * Tracking System v3.1 · Conector Google Apps Script (Vía A)
 * Propiedades del Script:
 *   - API_TOKEN           (obligatorio): clave secreta personal.
 *   - PENDIENTES_SHEET_ID (opcional): ID de "Pendientes Compartidos" (rango A:I intacto).
 */

const SHEET_DAILY = 'Fichas_Diarias';
const SHEET_EVENTS = 'Eventos_Atomicos';
const SHEET_HABITS_CFG = 'Config_Habitos';
const SHEET_TEMPLATES_CFG = 'Config_Plantillas';
const SHEET_PENDIENTES = 'Pendientes';
const SHEET_HECHAS = 'Hechas';
const SHEET_PENDIENTES_LOG = 'Log_Pendientes';

const FICHAS_DIARIAS_HEADERS = [
  'fecha_iso', 'schema_version', 'jornada_tipo', 'sueno_m', 'descanso_m10_10',
  'hora_acostarse', 'hora_despertar',
  'foco_m', 'gestion_m', 'cuidado_m', 'ocio_m', 'descanso_m', 'deriva_m', 'sin_dato_tarde_m',
  'comp_solo_m', 'comp_familia_m', 'comp_amigos_m', 'comp_conocidos_m',
  'coact_trabajo_movil_m', 'coact_comunicacion_m', 'coact_audio_fondo_m',
  'coact_video_m', 'coact_feed_scroll_m', 'coact_dispersion_m',
  'ducha_momento', 'ducha_fria_pct', 'comer_sin_movil', 'cenar_sin_movil',
  'habitos_cumplidos_n', 'micro_victorias_n', 'tareas_vinculadas',
  'valencia_m10_10', 'energia_m10_10', 'acostarse_energia_m10_10',
  'lab_balance_m10_10', 'lab_energia_m10_10', 'recepcion_hogar_m10_10',
  'cierre_dia_m10_10', 'cierre_ahora_m10_10',
  'emociones_tags', 'registros_emocionales_n',
  'nota_breve', 'raw_state_json', 'updated_at_iso'
];

const EVENT_HEADERS = ['id_evento', 'timestamp_iso', 'fecha_iso', 'franja', 'origen', 'variable', 'valor', 'notas'];
const HABITS_CFG_HEADERS = ['id', 'icono', 'nombre', 'tipo', 'grupo', 'estado_vida', 'cadencia', 'semanal_n', 'franja', 'categoria_default', 'micro_victoria', 'vinculable', 'meta_schema_json', 'updated_at_iso'];
const TEMPLATES_CFG_HEADERS = ['id', 'nombre', 'rol', 'estado_vida', 'updated_at_iso'];
const PENDIENTES_HEADERS = ['id', 'titulo', 'estado', 'prioridad', 'proyecto', 'siguiente_paso_5m', 'fecha_propuesta', 'fecha_limite', 'modo_sugerido', 'apto_movil', 'veces_postergada', 'minutos_acumulados', 'contexto', 'creado_en', 'actualizado_en', 'cerrado_en'];
const PENDIENTES_LOG_HEADERS = ['timestamp', 'id', 'campo', 'valor_anterior', 'valor_nuevo', 'origen'];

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
function getPendientesSpreadsheet_() {
  const extId = PropertiesService.getScriptProperties().getProperty('PENDIENTES_SHEET_ID');
  return extId && extId.trim() ? SpreadsheetApp.openById(extId.trim()) : SpreadsheetApp.getActiveSpreadsheet();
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
function readPendientes_() {
  const res = getOrCreateSheet_(getPendientesSpreadsheet_(), SHEET_PENDIENTES, PENDIENTES_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const idCol = res.headers.indexOf('id');
  const items = [];
  for (let i = 1; i < values.length; i++) {
    if (!String(values[i][idCol] || '').trim()) continue;
    const obj = rowToObj_(res.headers, values[i]);
    if (String(obj.fecha_propuesta).length > 10) obj.fecha_propuesta = String(obj.fecha_propuesta).slice(0, 10);
    if (String(obj.fecha_limite).length > 10) obj.fecha_limite = String(obj.fecha_limite).slice(0, 10);
    obj.veces_postergada = Number(obj.veces_postergada || 0);
    obj.minutos_acumulados = Number(obj.minutos_acumulados || 0);
    items.push(obj);
  }
  return items;
}
function readConfig_(name, headers, mapper) {
  const res = getOrCreateSheet_(SpreadsheetApp.getActiveSpreadsheet(), name, headers);
  const vals = res.sheet.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const o = rowToObj_(res.headers, vals[i]);
    if (o.id) out.push(mapper(o));
  }
  return out;
}
function writeConfig_(name, headers, arr, rowBuilder) {
  if (!Array.isArray(arr)) return 0;
  const res = getOrCreateSheet_(SpreadsheetApp.getActiveSpreadsheet(), name, headers);
  const nowIso = new Date().toISOString();
  const rows = [headers];
  arr.forEach((item) => { if (item && item.id) rows.push(rowBuilder(item, nowIso)); });
  res.sheet.clearContents();
  res.sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  return rows.length - 1;
}
function readHabitsCfg_() {
  return readConfig_(SHEET_HABITS_CFG, HABITS_CFG_HEADERS, (o) => {
    let schema = {};
    try { schema = o.meta_schema_json ? JSON.parse(o.meta_schema_json) : {}; } catch (e) { schema = {}; }
    return {
      id: String(o.id), icono: String(o.icono || '🌱'), nombre: String(o.nombre || o.id),
      tipo: String(o.tipo || 'accion'), grupo: String(o.grupo || 'cuidado'),
      estado_vida: String(o.estado_vida || 'activo'), cadencia: String(o.cadencia || 'diario'),
      semanal_n: Number(o.semanal_n || 0), franja: String(o.franja || 'todo_el_dia'),
      categoria_default: String(o.categoria_default || ''),
      micro_victoria: o.micro_victoria === true || String(o.micro_victoria) === '1' || String(o.micro_victoria).toLowerCase() === 'true',
      vinculable: !(o.vinculable === false || String(o.vinculable) === '0' || String(o.vinculable).toLowerCase() === 'false'),
      meta_schema: schema
    };
  });
}
function writeHabitsCfg_(arr) {
  return writeConfig_(SHEET_HABITS_CFG, HABITS_CFG_HEADERS, arr, (h, ts) => [
    String(h.id), String(h.icono || '🌱'), String(h.nombre || h.id), String(h.tipo || 'accion'),
    String(h.grupo || 'cuidado'), String(h.estado_vida || 'activo'), String(h.cadencia || 'diario'),
    Number(h.semanal_n || 0), String(h.franja || 'todo_el_dia'), String(h.categoria_default || ''),
    h.micro_victoria ? 1 : 0, h.vinculable === false ? 0 : 1, JSON.stringify(h.meta_schema || {}), ts
  ]);
}
function readTemplatesCfg_() {
  return readConfig_(SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS, (o) => ({
    id: String(o.id), nombre: String(o.nombre || o.id), rol: String(o.rol || 'libre'), estado_vida: String(o.estado_vida || 'activo')
  }));
}
function writeTemplatesCfg_(arr) {
  return writeConfig_(SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS, arr, (t, ts) => [
    String(t.id), String(t.nombre || t.id), String(t.rol || 'libre'), String(t.estado_vida || 'activo'), ts
  ]);
}
function readDayRaw_(fechaIso) {
  const res = getOrCreateSheet_(SpreadsheetApp.getActiveSpreadsheet(), SHEET_DAILY, FICHAS_DIARIAS_HEADERS);
  const vals = res.sheet.getDataRange().getValues();
  const keyCol = res.headers.indexOf('fecha_iso') >= 0 ? res.headers.indexOf('fecha_iso') : res.headers.indexOf('dia_logico');
  const jsonCol = res.headers.indexOf('raw_state_json');
  for (let i = 1; i < vals.length; i++) {
    if (cellDateStr_(vals[i][keyCol]) === String(fechaIso)) {
      const rawStr = jsonCol >= 0 ? vals[i][jsonCol] : '';
      return { found: true, raw_state: rawStr ? JSON.parse(rawStr) : null };
    }
  }
  return { found: false, raw_state: null };
}
function nextTaskId_(existingIds) {
  let maxN = 0;
  existingIds.forEach((id) => { const m = /^P-(\d+)$/i.exec(String(id || '').trim()); if (m) maxN = Math.max(maxN, parseInt(m[1], 10)); });
  return 'P-' + String(maxN + 1).padStart(3, '0');
}
function recalculateTaskMinutes_() {
  const dailyRes = getOrCreateSheet_(SpreadsheetApp.getActiveSpreadsheet(), SHEET_DAILY, FICHAS_DIARIAS_HEADERS);
  const dailyVals = dailyRes.sheet.getDataRange().getValues();
  const jsonCol = dailyRes.headers.indexOf('raw_state_json');
  if (jsonCol < 0) return 0;
  const totals = {};
  for (let i = 1; i < dailyVals.length; i++) {
    let parsed;
    try { parsed = dailyVals[i][jsonCol] ? JSON.parse(dailyVals[i][jsonCol]) : null; } catch (e) { continue; }
    (parsed && Array.isArray(parsed.bloques_tiempo) ? parsed.bloques_tiempo : []).forEach((bl) => {
      const dur = Math.max(0, Number(bl.fin_m !== undefined ? bl.fin_m : bl.fin_min || 0) - Number(bl.inicio_m !== undefined ? bl.inicio_m : bl.inicio_min || 0));
      const seen = {};
      if (bl.objeto_ref_tipo === 'tarea' && bl.objeto_ref_id) seen[String(bl.objeto_ref_id).trim()] = true;
      (Array.isArray(bl.vinculos) ? bl.vinculos : []).forEach((lk) => { if (lk && lk.tipo === 'tarea' && lk.ref_id) seen[String(lk.ref_id).trim()] = true; });
      Object.keys(seen).forEach((tid) => { totals[tid] = (totals[tid] || 0) + dur; });
    });
  }
  const pendSs = getPendientesSpreadsheet_();
  let updated = 0;
  [SHEET_PENDIENTES, SHEET_HECHAS].forEach((tab) => {
    const res = getOrCreateSheet_(pendSs, tab, PENDIENTES_HEADERS);
    const vals = res.sheet.getDataRange().getValues();
    const idCol = res.headers.indexOf('id'), minCol = res.headers.indexOf('minutos_acumulados');
    for (let r = 1; r < vals.length; r++) {
      const id = String(vals[r][idCol] || '').trim();
      const newMin = totals[id] || 0;
      if (id && newMin !== Number(vals[r][minCol] || 0)) { res.sheet.getRange(r + 1, minCol + 1).setValue(newMin); updated++; }
    }
  });
  return updated;
}
function applyTaskMutations_(mutations) {
  if (!Array.isArray(mutations) || !mutations.length) return { id_map: {}, applied: 0, pendientes: readPendientes_() };
  const pendSs = getPendientesSpreadsheet_();
  const pendRes = getOrCreateSheet_(pendSs, SHEET_PENDIENTES, PENDIENTES_HEADERS);
  const hechasRes = getOrCreateSheet_(pendSs, SHEET_HECHAS, PENDIENTES_HEADERS);
  const logRes = getOrCreateSheet_(pendSs, SHEET_PENDIENTES_LOG, PENDIENTES_LOG_HEADERS);
  const headers = pendRes.headers, cIdx = (n) => headers.indexOf(n);
  let vals = pendRes.sheet.getDataRange().getValues();
  const hVals = hechasRes.sheet.getDataRange().getValues();
  const ids = vals.slice(1).map((r) => String(r[cIdx('id')] || '').trim()).concat(hVals.slice(1).map((r) => String(r[hechasRes.headers.indexOf('id')] || '').trim())).filter(Boolean);
  const idMap = {}, logRows = [], nowIso = new Date().toISOString(), todayStr = nowIso.slice(0, 10);
  let applied = 0;

  mutations.forEach((mut) => {
    if (!mut || !mut.op) return;
    const origen = String(mut.origen || 'tracking_v3');
    if (mut.op === 'create') {
      const p = mut.payload || {}, newId = nextTaskId_(ids), est = String(p.estado || 'inbox');
      ids.push(newId); if (mut.local_id) idMap[String(mut.local_id)] = newId;
      const obj = { id: newId, titulo: String(p.titulo || '').trim(), estado: est, prioridad: String(p.prioridad || 'normal'), proyecto: String(p.proyecto || '').trim(), siguiente_paso_5m: String(p.siguiente_paso_5m || '').trim(), fecha_propuesta: String(p.fecha_propuesta || (est === 'hoy' ? todayStr : '')), fecha_limite: String(p.fecha_limite || ''), modo_sugerido: String(p.modo_sugerido || ''), apto_movil: String(p.apto_movil || ''), veces_postergada: 0, minutos_acumulados: 0, contexto: String(p.contexto || ''), creado_en: todayStr, actualizado_en: nowIso, cerrado_en: '' };
      pendRes.sheet.appendRow(headers.map((h) => cellOut_(obj[h]))); logRows.push([nowIso, newId, 'estado', '', est, origen]); applied++; vals = pendRes.sheet.getDataRange().getValues(); return;
    }
    const targetId = String(idMap[mut.id] || mut.id || '').trim();
    const rowNum = vals.findIndex((r, i) => i > 0 && String(r[cIdx('id')] || '').trim() === targetId);
    if (rowNum < 1) return;
    if (mut.op === 'complete') {
      const rowObj = rowToObj_(headers, vals[rowNum]), oldEst = String(rowObj.estado || '');
      rowObj.estado = 'hecha'; rowObj.cerrado_en = todayStr; rowObj.actualizado_en = nowIso;
      hechasRes.sheet.appendRow(hechasRes.headers.map((h) => cellOut_(rowObj[h]))); pendRes.sheet.deleteRow(rowNum + 1);
      logRows.push([nowIso, targetId, 'estado', oldEst, 'hecha', origen]); applied++; vals = pendRes.sheet.getDataRange().getValues();
    } else if (mut.op === 'postpone') {
      const newDate = String((mut.payload && mut.payload.fecha_propuesta) || '');
      const oldDate = cellDateStr_(vals[rowNum][cIdx('fecha_propuesta')]), oldEst = String(vals[rowNum][cIdx('estado')] || '');
      const newCnt = newDate && (!oldDate || newDate > oldDate) ? Number(vals[rowNum][cIdx('veces_postergada')] || 0) + 1 : Number(vals[rowNum][cIdx('veces_postergada')] || 0);
      if (newDate) pendRes.sheet.getRange(rowNum + 1, cIdx('fecha_propuesta') + 1).setValue(newDate);
      pendRes.sheet.getRange(rowNum + 1, cIdx('veces_postergada') + 1).setValue(newCnt);
      pendRes.sheet.getRange(rowNum + 1, cIdx('actualizado_en') + 1).setValue(nowIso);
      if (oldEst === 'hoy' && newDate && newDate > todayStr) { pendRes.sheet.getRange(rowNum + 1, cIdx('estado') + 1).setValue('semana'); logRows.push([nowIso, targetId, 'estado', 'hoy', 'semana', origen]); }
      logRows.push([nowIso, targetId, 'fecha_propuesta', oldDate, newDate, origen]); applied++; vals = pendRes.sheet.getDataRange().getValues();
    }
  });
  if (logRows.length) logRes.sheet.getRange(logRes.sheet.getLastRow() + 1, 1, logRows.length, PENDIENTES_LOG_HEADERS.length).setValues(logRows);
  return { id_map: idMap, applied, pendientes: readPendientes_() };
}
function doGet(e) {
  const p = (e && e.parameter) || {}, auth = validateToken_(p.token);
  if (!auth.ok) return jsonResponse_(auth);
  const action = p.action || 'ping', fecha = p.fecha_iso || p.dia_logico;
  try {
    if (action === 'ping') return jsonResponse_({ ok: true, status: 'Tracking System conector v3.1 activo' });
    if (action === 'getDay') { if (!fecha) return jsonResponse_({ ok: false, error: 'Falta fecha_iso' }); const r = readDayRaw_(fecha); return jsonResponse_({ ok: true, found: r.found, raw_state: r.raw_state }); }
    if (action === 'getPendientes') return jsonResponse_({ ok: true, pendientes: readPendientes_() });
    if (action === 'getBootstrap') {
      const r = fecha ? readDayRaw_(fecha) : { found: false, raw_state: null };
      return jsonResponse_({ ok: true, found: r.found, raw_state: r.raw_state, habits_cfg: readHabitsCfg_(), templates_cfg: readTemplatesCfg_(), pendientes: readPendientes_() });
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
    if (payload.action === 'mutatePendientes') return jsonResponse_(Object.assign({ ok: true }, applyTaskMutations_(payload.mutations)));
    if (payload.action === 'upsertDay') {
      const ss = SpreadsheetApp.getActiveSpreadsheet(), fecha = String(payload.fecha_iso || payload.dia_logico);
      const rowObj = payload.daily_row || {}, rawJson = JSON.stringify(payload.raw_state || {});
      const dRes = getOrCreateSheet_(ss, SHEET_DAILY, FICHAS_DIARIAS_HEADERS), dVals = dRes.sheet.getDataRange().getValues();
      const keyCol = dRes.headers.indexOf('fecha_iso');
      const rowArr = dRes.headers.map((h) => (h === 'raw_state_json' ? rawJson : cellOut_(rowObj[h])));
      const foundIdx = dVals.findIndex((r, i) => i > 0 && cellDateStr_(r[keyCol]) === fecha);
      if (foundIdx > 0) dRes.sheet.getRange(foundIdx + 1, 1, 1, rowArr.length).setValues([rowArr]); else dRes.sheet.appendRow(rowArr);

      const evRes = getOrCreateSheet_(ss, SHEET_EVENTS, EVENT_HEADERS), evVals = evRes.sheet.getDataRange().getValues();
      const kept = [EVENT_HEADERS];
      for (let i = 1; i < evVals.length; i++) if (cellDateStr_(evVals[i][2]) !== fecha) kept.push(evVals[i].slice(0, EVENT_HEADERS.length));
      const inc = Array.isArray(payload.atomic_events) ? payload.atomic_events : [];
      inc.forEach((ev) => kept.push(EVENT_HEADERS.map((h) => cellOut_(ev[h]))));
      evRes.sheet.clearContents(); evRes.sheet.getRange(1, 1, kept.length, EVENT_HEADERS.length).setValues(kept);

      const habitsSaved = Array.isArray(payload.habits_cfg) ? writeHabitsCfg_(payload.habits_cfg) : 0;
      const templatesSaved = Array.isArray(payload.templates_cfg) ? writeTemplatesCfg_(payload.templates_cfg) : 0;
      let tasksUpdated = 0; try { tasksUpdated = recalculateTaskMinutes_(); } catch (e2) { /* externo opcional */ }
      return jsonResponse_({ ok: true, fecha_iso: fecha, events_saved: inc.length, habits_saved: habitsSaved, templates_saved: templatesSaved, tasks_minutes_updated: tasksUpdated });
    }
    return jsonResponse_({ ok: false, error: 'Acción POST no soportada' });
  } catch (err) { return jsonResponse_({ ok: false, error: String(err.message || err) }); } finally { lock.releaseLock(); }
}
