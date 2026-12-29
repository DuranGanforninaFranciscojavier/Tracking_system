/**
 * Tracking System v3.2 · Capa 2: "Planificación Personal" (Árbol 20 cols A:T, sin Proyectos)
 * Propiedad: PLANIFICACION_SHEET_ID (fallback: PENDIENTES_SHEET_ID).
 * Pestañas: Pendientes/Hechas (20 cols), Log_Pendientes (6), Config_Habitos (14), Config_Plantillas (6).
 */

const SHEET_HABITS_CFG = 'Config_Habitos';
const SHEET_TEMPLATES_CFG = 'Config_Plantillas';
const SHEET_PENDIENTES = 'Pendientes';
const SHEET_HECHAS = 'Hechas';
const SHEET_PENDIENTES_LOG = 'Log_Pendientes';

const HABITS_CFG_HEADERS = ['id', 'icono', 'nombre', 'tipo', 'grupo', 'estado_vida', 'cadencia', 'semanal_n', 'franja', 'categoria_default', 'micro_victoria', 'vinculable', 'meta_schema_json', 'updated_at_iso'];
const TEMPLATES_CFG_HEADERS = ['id', 'icono', 'nombre', 'rol', 'estado_vida', 'updated_at_iso'];
const PENDIENTES_HEADERS = [
  'id', 'titulo', 'estado', 'importancia', 'padre_id', 'siguiente_paso_5m',
  'fecha_propuesta', 'fecha_limite', 'modo_vinculado', 'entorno', 'area', 'estimado_m',
  'bloqueo', 'icono', 'veces_postergada', 'minutos_acumulados', 'contexto', 'creado_en', 'actualizado_en', 'cerrado_en'
];
const PENDIENTES_LOG_HEADERS = ['timestamp', 'id', 'campo', 'valor_anterior', 'valor_nuevo', 'origen'];
const TASK_VALID_ESTADOS = ['inbox', 'activa', 'esperando', 'pausa'];
const TASK_VALID_MODOS = ['gestion', 'foco', 'cuidado'];
const LEGACY_PESO_MIN = { micro: 15, medio: 35, profundo: 90 };

function getPlanificacionSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const planId = props.getProperty('PLANIFICACION_SHEET_ID');
  if (planId && planId.trim()) return SpreadsheetApp.openById(planId.trim());
  const legacyId = props.getProperty('PENDIENTES_SHEET_ID');
  if (legacyId && legacyId.trim()) return SpreadsheetApp.openById(legacyId.trim());
  return SpreadsheetApp.getActiveSpreadsheet();
}

function normalizeTaskPadre_(raw, idMap) {
  const s = String(raw || '').trim();
  if (!s || s === 'ninguno') return 'ninguno';
  const mapped = idMap && idMap[s] ? String(idMap[s]).trim() : s;
  return /^P-\d+$/i.test(mapped) ? mapped.toUpperCase() : 'ninguno';
}

function normalizeTaskEstado_(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return (s === 'hoy' || s === 'semana') ? 'activa' : (TASK_VALID_ESTADOS.indexOf(s) >= 0 ? s : 'inbox');
}

function normalizeTaskModo_(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return TASK_VALID_MODOS.indexOf(s) >= 0 ? s : '';
}

function normalizeTaskPrio_(raw, padreId, allowEmptyChild) {
  const cleaned = (raw === '' || raw === null || raw === undefined) ? '' : String(raw).trim().replace(/^p/i, '');
  if (!cleaned) return allowEmptyChild && padreId !== 'ninguno' ? '' : 3;
  const n = Math.round(Number(cleaned));
  return (!isFinite(n) || n < 1 || n > 5) ? (allowEmptyChild && padreId !== 'ninguno' ? '' : 3) : n;
}

function normalizeTaskEstimado_(raw) {
  if (raw === '' || raw === null || raw === undefined) return '';
  const s = String(raw).trim().toLowerCase();
  if (LEGACY_PESO_MIN[s]) return LEGACY_PESO_MIN[s];
  const n = Math.round(Number(s));
  return isFinite(n) && n >= 1 ? n : '';
}

function readPendientes_() {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), SHEET_PENDIENTES, PENDIENTES_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const idCol = res.headers.indexOf('id');
  const items = [];
  for (let i = 1; i < values.length; i++) {
    if (!String(values[i][idCol] || '').trim()) continue;
    const o = rowToObj_(res.headers, values[i]);
    const padreId = normalizeTaskPadre_(o.padre_id !== undefined && o.padre_id !== '' ? o.padre_id : o.proyecto, null);
    const modo = normalizeTaskModo_(o.modo_vinculado !== undefined && o.modo_vinculado !== '' ? o.modo_vinculado : o.modo_sugerido);
    const impRaw = o.importancia !== undefined && o.importancia !== '' ? o.importancia : o.prioridad;
    const impStr = (impRaw === '' || impRaw === null || impRaw === undefined) ? '' : String(impRaw).trim().replace(/^p/i, '');
    const estRaw = o.estimado_m !== undefined && o.estimado_m !== '' ? o.estimado_m : o.peso;
    const out = {};
    PENDIENTES_HEADERS.forEach((h) => { out[h] = o[h] !== undefined && o[h] !== null ? o[h] : ''; });
    out.estado = normalizeTaskEstado_(o.estado);
    out.importancia = !impStr || !isFinite(Number(impStr)) ? '' : Math.max(1, Math.min(5, Math.round(Number(impStr))));
    out.estimado_m = normalizeTaskEstimado_(estRaw);
    out.padre_id = padreId;
    out.modo_vinculado = modo;
    if (String(out.fecha_propuesta).length > 10) out.fecha_propuesta = String(out.fecha_propuesta).slice(0, 10);
    if (String(out.fecha_limite).length > 10) out.fecha_limite = String(out.fecha_limite).slice(0, 10);
    out.veces_postergada = Number(out.veces_postergada || 0);
    out.minutos_acumulados = Number(out.minutos_acumulados || 0);
    items.push(out);
  }
  return items;
}

function readHechasPorPadre_() {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), SHEET_HECHAS, PENDIENTES_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const estCol = res.headers.indexOf('estado');
  const padCol = res.headers.indexOf('padre_id');
  const counts = {};
  if (padCol < 0) return counts;
  for (let i = 1; i < values.length; i++) {
    const est = estCol >= 0 ? String(values[i][estCol] || '').trim().toLowerCase() : '';
    const padre = String(values[i][padCol] || '').trim();
    if (est === 'hecha' && padre && padre !== 'ninguno') {
      counts[padre] = (counts[padre] || 0) + 1;
    }
  }
  return counts;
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
    id: String(o.id), icono: String(o.icono || ''), nombre: String(o.nombre || o.id),
    rol: String(o.rol || 'libre'), estado_vida: String(o.estado_vida || 'activo')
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

function buildTaskObj_(newId, p, idMap, todayStr, nowIso) {
  const padreId = normalizeTaskPadre_(p.padre_id !== undefined && p.padre_id !== '' ? p.padre_id : p.proyecto, idMap);
  const impRaw = p.importancia !== undefined ? p.importancia : p.prioridad;
  const estRaw = p.estimado_m !== undefined ? p.estimado_m : p.peso;
  return {
    id: newId, titulo: String(p.titulo || '').trim(), estado: normalizeTaskEstado_(p.estado),
    importancia: normalizeTaskPrio_(impRaw, padreId, true), padre_id: padreId,
    siguiente_paso_5m: String(p.siguiente_paso_5m || '').trim(),
    fecha_propuesta: String(p.fecha_propuesta || ''), fecha_limite: String(p.fecha_limite || ''),
    modo_vinculado: normalizeTaskModo_(p.modo_vinculado !== undefined && p.modo_vinculado !== '' ? p.modo_vinculado : p.modo_sugerido),
    entorno: String(p.entorno || '').trim(), area: String(p.area || '').trim(),
    estimado_m: normalizeTaskEstimado_(estRaw), bloqueo: String(p.bloqueo || '').trim(), icono: String(p.icono || '').trim(),
    veces_postergada: 0, minutos_acumulados: 0, contexto: String(p.contexto || '').trim(),
    creado_en: todayStr, actualizado_en: nowIso, cerrado_en: ''
  };
}

function applyTaskMutations_(mutations) {
  if (!Array.isArray(mutations) || !mutations.length) return { id_map: {}, applied: 0, pendientes: readPendientes_(), hechas_por_padre: readHechasPorPadre_() };
  const pendSs = getPlanificacionSpreadsheet_();
  const pendRes = getOrCreateSheet_(pendSs, SHEET_PENDIENTES, PENDIENTES_HEADERS);
  const hechasRes = getOrCreateSheet_(pendSs, SHEET_HECHAS, PENDIENTES_HEADERS);
  const logRes = getOrCreateSheet_(pendSs, SHEET_PENDIENTES_LOG, PENDIENTES_LOG_HEADERS);
  const headers = pendRes.headers, cIdx = (n) => headers.indexOf(n);
  let vals = pendRes.sheet.getDataRange().getValues();
  const hVals = hechasRes.sheet.getDataRange().getValues();
  const ids = vals.slice(1).map((r) => String(r[cIdx('id')] || '').trim()).concat(hVals.slice(1).map((r) => String(r[hechasRes.headers.indexOf('id')] || '').trim())).filter(Boolean);
  const idMap = {}, logRows = [], nowIso = new Date().toISOString(), todayStr = nowIso.slice(0, 10);
  const mutable = ['titulo', 'estado', 'importancia', 'padre_id', 'siguiente_paso_5m', 'fecha_propuesta', 'fecha_limite', 'modo_vinculado', 'entorno', 'area', 'estimado_m', 'bloqueo', 'icono', 'contexto'];
  let applied = 0;

  mutations.forEach((mut) => {
    if (!mut || !mut.op) return;
    const origen = String(mut.origen || 'tracking_v3');
    if (mut.op === 'create') {
      const newId = nextTaskId_(ids); ids.push(newId);
      if (mut.local_id) idMap[String(mut.local_id)] = newId;
      const obj = buildTaskObj_(newId, mut.payload || {}, idMap, todayStr, nowIso);
      pendRes.sheet.appendRow(headers.map((h) => cellOut_(obj[h])));
      logRows.push([nowIso, newId, 'estado', '', obj.estado, origen]);
      applied++; vals = pendRes.sheet.getDataRange().getValues(); return;
    }
    const targetId = String(idMap[mut.id] || mut.id || '').trim();
    const rowNum = vals.findIndex((r, i) => i > 0 && String(r[cIdx('id')] || '').trim() === targetId);
    if (rowNum < 1) return;
    if (mut.op === 'complete') {
      const rowObj = rowToObj_(headers, vals[rowNum]), oldEst = String(rowObj.estado || '');
      rowObj.estado = 'hecha'; rowObj.cerrado_en = todayStr; rowObj.actualizado_en = nowIso;
      hechasRes.sheet.appendRow(PENDIENTES_HEADERS.map((h) => cellOut_(rowObj[h])));
      pendRes.sheet.deleteRow(rowNum + 1);
      logRows.push([nowIso, targetId, 'estado', oldEst, 'hecha', origen]);
      applied++; vals = pendRes.sheet.getDataRange().getValues();
    } else if (mut.op === 'postpone') {
      const newDate = String((mut.payload && mut.payload.fecha_propuesta) || ''), oldDate = cellDateStr_(vals[rowNum][cIdx('fecha_propuesta')]);
      const newCnt = newDate && (!oldDate || newDate > oldDate) ? Number(vals[rowNum][cIdx('veces_postergada')] || 0) + 1 : Number(vals[rowNum][cIdx('veces_postergada')] || 0);
      if (newDate) pendRes.sheet.getRange(rowNum + 1, cIdx('fecha_propuesta') + 1).setValue(newDate);
      pendRes.sheet.getRange(rowNum + 1, cIdx('veces_postergada') + 1).setValue(newCnt);
      pendRes.sheet.getRange(rowNum + 1, cIdx('actualizado_en') + 1).setValue(nowIso);
      logRows.push([nowIso, targetId, 'fecha_propuesta', oldDate, newDate, origen]);
      applied++; vals = pendRes.sheet.getDataRange().getValues();
    } else if (mut.op === 'update') {
      const p = mut.payload || {}, nextRow = rowToObj_(headers, vals[rowNum]);
      const nextPadre = p.padre_id !== undefined ? normalizeTaskPadre_(p.padre_id, idMap) : (p.proyecto !== undefined ? normalizeTaskPadre_(p.proyecto, idMap) : normalizeTaskPadre_(nextRow.padre_id, idMap));
      const pImp = p.importancia !== undefined ? p.importancia : p.prioridad;
      const pEst = p.estimado_m !== undefined ? p.estimado_m : p.peso;
      mutable.forEach((field) => {
        const val = field === 'padre_id' ? nextPadre
          : (field === 'modo_vinculado' ? (p.modo_vinculado !== undefined ? normalizeTaskModo_(p.modo_vinculado) : (p.modo_sugerido !== undefined ? normalizeTaskModo_(p.modo_sugerido) : undefined))
            : (field === 'estado' && p.estado !== undefined ? normalizeTaskEstado_(p.estado)
              : (field === 'importancia' && pImp !== undefined ? normalizeTaskPrio_(pImp, nextPadre, true)
                : (field === 'estimado_m' && pEst !== undefined ? normalizeTaskEstimado_(pEst) : p[field]))));
        if (val === undefined) return;
        const oldVal = String(nextRow[field] === undefined || nextRow[field] === null ? '' : nextRow[field]);
        const newStr = String(val === null ? '' : val);
        if (oldVal !== newStr) { pendRes.sheet.getRange(rowNum + 1, cIdx(field) + 1).setValue(cellOut_(val)); logRows.push([nowIso, targetId, field, oldVal, newStr, origen]); }
      });
      pendRes.sheet.getRange(rowNum + 1, cIdx('actualizado_en') + 1).setValue(nowIso);
      applied++; vals = pendRes.sheet.getDataRange().getValues();
    }
  });
  if (logRows.length) logRes.sheet.getRange(logRes.sheet.getLastRow() + 1, 1, logRows.length, PENDIENTES_LOG_HEADERS.length).setValues(logRows);
  return { id_map: idMap, applied, pendientes: readPendientes_(), hechas_por_padre: readHechasPorPadre_() };
}
