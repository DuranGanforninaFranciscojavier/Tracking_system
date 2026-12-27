/**
 * Tracking System v3.1 · Capa 2: Libro Maestro "Planificación Personal"
 * Propiedades del Script:
 *   - PLANIFICACION_SHEET_ID: ID del libro maestro (fallback: PENDIENTES_SHEET_ID).
 *
 * Pestañas:
 *   - Pendientes (16 cols, A:I calientes intactas)
 *   - Hechas / Log_Pendientes
 *   - Proyectos (5 cols)
 *   - Config_Habitos (14 cols)
 *   - Config_Plantillas (6 cols: incluye icono)
 */

const SHEET_HABITS_CFG = 'Config_Habitos';
const SHEET_TEMPLATES_CFG = 'Config_Plantillas';
const SHEET_PENDIENTES = 'Pendientes';
const SHEET_HECHAS = 'Hechas';
const SHEET_PENDIENTES_LOG = 'Log_Pendientes';
const SHEET_PROYECTOS = 'Proyectos';

const HABITS_CFG_HEADERS = ['id', 'icono', 'nombre', 'tipo', 'grupo', 'estado_vida', 'cadencia', 'semanal_n', 'franja', 'categoria_default', 'micro_victoria', 'vinculable', 'meta_schema_json', 'updated_at_iso'];
const TEMPLATES_CFG_HEADERS = ['id', 'icono', 'nombre', 'rol', 'estado_vida', 'updated_at_iso'];
const PENDIENTES_HEADERS = ['id', 'titulo', 'estado', 'prioridad', 'proyecto', 'siguiente_paso_5m', 'fecha_propuesta', 'fecha_limite', 'modo_sugerido', 'apto_movil', 'veces_postergada', 'minutos_acumulados', 'contexto', 'creado_en', 'actualizado_en', 'cerrado_en'];
const PENDIENTES_LOG_HEADERS = ['timestamp', 'id', 'campo', 'valor_anterior', 'valor_nuevo', 'origen'];
const PROYECTOS_HEADERS = ['id', 'emoji', 'nombre', 'estado', 'nota'];

function getPlanificacionSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const planId = props.getProperty('PLANIFICACION_SHEET_ID');
  if (planId && planId.trim()) return SpreadsheetApp.openById(planId.trim());
  const legacyId = props.getProperty('PENDIENTES_SHEET_ID');
  if (legacyId && legacyId.trim()) return SpreadsheetApp.openById(legacyId.trim());
  return SpreadsheetApp.getActiveSpreadsheet();
}

function readPendientes_() {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), SHEET_PENDIENTES, PENDIENTES_HEADERS);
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

function readProyectos_() {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), SHEET_PROYECTOS, PROYECTOS_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const o = rowToObj_(res.headers, values[i]);
    if (String(o.id || '').trim() || String(o.nombre || '').trim()) {
      out.push({
        id: String(o.id || '').trim(),
        emoji: String(o.emoji || '').trim(),
        nombre: String(o.nombre || '').trim(),
        estado: String(o.estado || '').trim(),
        nota: String(o.nota || '').trim()
      });
    }
  }
  return out;
}

function readPlanConfig_(name, headers, mapper) {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), name, headers);
  const vals = res.sheet.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const o = rowToObj_(res.headers, vals[i]);
    if (o.id) out.push(mapper(o));
  }
  return out;
}

function writePlanConfig_(name, headers, arr, rowBuilder) {
  if (!Array.isArray(arr)) return 0;
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), name, headers);
  const nowIso = new Date().toISOString();
  const rows = [headers];
  arr.forEach((item) => { if (item && item.id) rows.push(rowBuilder(item, nowIso)); });
  res.sheet.clearContents();
  res.sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  res.sheet.setFrozenRows(1);
  return rows.length - 1;
}

function readHabitsCfg_() {
  return readPlanConfig_(SHEET_HABITS_CFG, HABITS_CFG_HEADERS, (o) => {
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
  const count = writePlanConfig_(SHEET_HABITS_CFG, HABITS_CFG_HEADERS, arr, (h, ts) => [
    String(h.id), String(h.icono || '🌱'), String(h.nombre || h.id), String(h.tipo || 'accion'),
    String(h.grupo || 'cuidado'), String(h.estado_vida || 'activo'), String(h.cadencia || 'diario'),
    Number(h.semanal_n || 0), String(h.franja || 'todo_el_dia'), String(h.categoria_default || ''),
    h.micro_victoria ? 1 : 0, h.vinculable === false ? 0 : 1, JSON.stringify(h.meta_schema || {}), ts
  ]);
  if (Array.isArray(arr)) writeRawConfig_('habitos.json', arr);
  return count;
}

function readTemplatesCfg_() {
  return readPlanConfig_(SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS, (o) => ({
    id: String(o.id),
    icono: String(o.icono || ''),
    nombre: String(o.nombre || o.id),
    rol: String(o.rol || 'libre'),
    estado_vida: String(o.estado_vida || 'activo')
  }));
}

function writeTemplatesCfg_(arr) {
  const count = writePlanConfig_(SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS, arr, (t, ts) => [
    String(t.id), String(t.icono || '✍️'), String(t.nombre || t.id),
    String(t.rol || 'libre'), String(t.estado_vida || 'activo'), ts
  ]);
  if (Array.isArray(arr)) writeRawConfig_('plantillas.json', arr);
  return count;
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
  const pendSs = getPlanificacionSpreadsheet_();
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
  const pendSs = getPlanificacionSpreadsheet_();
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
