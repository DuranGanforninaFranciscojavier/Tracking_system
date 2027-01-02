/**
 * Tracking System v4.0 (TS-23) · Capa 2: "Planificación Personal" (27 cols A:AA, sin Proyectos)
 * Pendientes/Hechas 1:1 (A:AA), Log_Pendientes (6), Config_Habitos (23), Config_Plantillas (7).
 */
const SHEET_HABITS_CFG = 'Config_Habitos';
const SHEET_TEMPLATES_CFG = 'Config_Plantillas';
const SHEET_PENDIENTES = 'Pendientes';
const SHEET_HECHAS = 'Hechas';
const SHEET_PENDIENTES_LOG = 'Log_Pendientes';

const HABITS_CFG_HEADERS = ['id', 'icono', 'nombre', 'rol', 'modo', 'estado_vida', 'valor_habito', 'nivel_maestria', 'cadencia', 'semanal_n', 'ref_jornada', 'repetible_dia', 'hora_lab', 'margen_lab_m', 'hora_nolab', 'margen_nolab_m', 'dur_min_m', 'dur_std_m', 'dur_max_m', 'vinculo_habito_id', 'plantilla_emocional_id', 'meta_schema_json', 'updated_at_iso'];
const TEMPLATES_CFG_HEADERS = ['id', 'icono', 'nombre', 'rol', 'estado_vida', 'emociones_prioritarias', 'updated_at_iso'];
const PENDIENTES_HEADERS = [
  'id', 'titulo', 'estado', 'importancia', 'padre_id', 'siguiente_paso_5m',
  'fecha_propuesta', 'fecha_limite', 'modo_vinculado', 'entorno', 'area', 'estimado_m',
  'bloqueo', 'icono', 'veces_postergada', 'minutos_acumulados', 'contexto', 'creado_en', 'actualizado_en', 'cerrado_en',
  'compromiso_terceros', 'friccion_comunicacion', 'estimado_inicial_m', 'restante_vivo_m',
  'revisar_restante', 'dependencias_ids', 'pasos_json'
];
const PENDIENTES_LOG_HEADERS = ['timestamp', 'id', 'campo', 'valor_anterior', 'valor_nuevo', 'origen'];
const TASK_VALID_ESTADOS = ['inbox', 'activa', 'esperando', 'pausa'];
const TASK_VALID_MODOS = ['gestion', 'foco', 'cuidado'];
const TASK_VALID_ENTORNOS = ['movil', 'pc', 'casa', 'calle', 'coche'];
const LEGACY_PESO_MIN = { micro: 15, medio: 35, profundo: 90 };
const CONSOLIDATED_PROP = 'CONSOLIDATED_BLOCKS_JSON';
const MUTABLE_FIELDS = ['titulo', 'estado', 'importancia', 'padre_id', 'siguiente_paso_5m', 'fecha_propuesta', 'fecha_limite', 'modo_vinculado', 'entorno', 'area', 'estimado_m', 'bloqueo', 'icono', 'contexto', 'compromiso_terceros', 'friccion_comunicacion', 'estimado_inicial_m', 'restante_vivo_m', 'revisar_restante', 'dependencias_ids', 'pasos_json'];

function getPlanificacionSpreadsheet_() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty('PLANIFICACION_SHEET_ID') || p.getProperty('PENDIENTES_SHEET_ID');
  return id && id.trim() ? SpreadsheetApp.openById(id.trim()) : SpreadsheetApp.getActiveSpreadsheet();
}
function shiftIsoDays_(isoStr, delta) {
  const b = isoStr && /^\d{4}-\d{2}-\d{2}$/.test(String(isoStr)) ? String(isoStr) : new Date().toISOString().slice(0, 10), p = b.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + delta)).toISOString().slice(0, 10);
}
function normFlag_(v) { const s = String(v == null ? '' : v).trim().toLowerCase(); return (v === true || v === 1 || s === '1' || s === 'true' || s === 'si' || s === 'sí') ? 1 : 0; }
function normMins_(v, z) { if (v === '' || v == null) return ''; const n = Math.round(Number(v)); return isFinite(n) && (z ? n >= 0 : n >= 1) ? n : ''; }
function normPadre_(raw, idMap) { const s = String(raw || '').trim(); if (!s || s === 'ninguno') return 'ninguno'; const m = idMap && idMap[s] ? String(idMap[s]).trim() : s; return /^P-\d+$/i.test(m) ? m.toUpperCase() : 'ninguno'; }
function normEstado_(raw) { const s = String(raw || '').trim().toLowerCase(); return (s === 'hoy' || s === 'semana') ? 'activa' : (TASK_VALID_ESTADOS.indexOf(s) >= 0 ? s : 'inbox'); }
function normModo_(raw) { const s = String(raw || '').trim().toLowerCase(); return TASK_VALID_MODOS.indexOf(s) >= 0 ? s : ''; }
function normEntFric_(rawEnt, rawFric) { const e = String(rawEnt || '').trim().toLowerCase(); return e === 'hablar' ? { entorno: 'movil', friccion: 1 } : { entorno: TASK_VALID_ENTORNOS.indexOf(e) >= 0 ? e : '', friccion: normFlag_(rawFric) }; }
function normPrio_(raw, padreId, allowEmpty) {
  const c = (raw === '' || raw == null) ? '' : String(raw).trim().replace(/^p/i, '');
  if (!c) return allowEmpty && padreId !== 'ninguno' ? '' : 3;
  const n = Math.round(Number(c)); return (!isFinite(n) || n < 1 || n > 5) ? (allowEmpty && padreId !== 'ninguno' ? '' : 3) : n;
}
function normEst_(raw) { if (raw === '' || raw == null) return ''; const s = String(raw).trim().toLowerCase(); if (LEGACY_PESO_MIN[s]) return LEGACY_PESO_MIN[s]; const n = Math.round(Number(s)); return isFinite(n) && n >= 1 ? n : ''; }
function normDeps_(raw, selfId, idMap) {
  const list = Array.isArray(raw) ? raw : String(raw || '').split(/[,;|\s]+/), seen = {}, out = [];
  list.forEach((tok) => {
    let id = String(tok || '').trim(); if (!id) return; if (idMap && idMap[id]) id = String(idMap[id]).trim(); if (/^p-\d+$/i.test(id)) id = id.toUpperCase();
    if (!/^(P-\d+|local_[a-z0-9_]+)$/i.test(id) || id === selfId || seen[id]) return; seen[id] = true; out.push(id);
  });
  return out.join(',');
}
function parsePasosArr_(raw) { if (Array.isArray(raw)) return raw; try { const p = raw ? JSON.parse(String(raw)) : []; return Array.isArray(p) ? p : []; } catch (e) { return []; } }
function normPasosJson_(raw) {
  const a = parsePasosArr_(raw).map((p) => ({
    titulo: String((p && (p.titulo || p.texto)) || 'Paso').trim(),
    estimado_m: Math.max(1, Math.round(Number((p && (p.estimado_m !== undefined ? p.estimado_m : p.minutos_m)) || 15))),
    duracion_m: Math.max(0, Math.round(Number((p && p.duracion_m) || 0))), hecha: Boolean(p && (p.hecha || p.hecho))
  })).filter((p) => p.titulo);
  return a.length ? JSON.stringify(a) : '';
}
function sumPendPasos_(pj) { return parsePasosArr_(pj).reduce((s, p) => s + (p && !p.hecha ? Math.max(1, Math.round(Number(p.estimado_m || 0))) : 0), 0); }
function maybeFreeze_(obj) {
  if (normMins_(obj.estimado_inicial_m, false) !== '') return obj.estimado_inicial_m;
  const est = normEst_(obj.estimado_m);
  if (obj.estado === 'activa' || est !== '' || obj.pasos_json) {
    const sum = parsePasosArr_(obj.pasos_json).reduce((s, p) => s + Math.max(0, Number(p.estimado_m || 0)), 0);
    return sum > 0 ? sum : (est !== '' ? est : '');
  }
  return '';
}
function normRow_(o, isClosed) {
  const out = {}; PENDIENTES_HEADERS.forEach((h) => { out[h] = o[h] !== undefined && o[h] !== null ? o[h] : ''; });
  const padreId = normPadre_(o.padre_id !== undefined && o.padre_id !== '' ? o.padre_id : o.proyecto, null);
  const impRaw = o.importancia !== undefined && o.importancia !== '' ? o.importancia : o.prioridad;
  const impStr = (impRaw === '' || impRaw == null) ? '' : String(impRaw).trim().replace(/^p/i, '');
  const ef = normEntFric_(o.entorno, o.friccion_comunicacion);
  out.estado = isClosed ? String(o.estado || 'hecha').trim().toLowerCase() : normEstado_(o.estado);
  out.importancia = !impStr || !isFinite(Number(impStr)) ? '' : Math.max(1, Math.min(5, Math.round(Number(impStr))));
  out.padre_id = padreId; out.modo_vinculado = normModo_(o.modo_vinculado !== undefined && o.modo_vinculado !== '' ? o.modo_vinculado : o.modo_sugerido);
  out.entorno = ef.entorno; out.friccion_comunicacion = ef.friccion; out.compromiso_terceros = normFlag_(o.compromiso_terceros);
  out.estimado_m = normEst_(o.estimado_m !== undefined && o.estimado_m !== '' ? o.estimado_m : o.peso);
  out.estimado_inicial_m = normMins_(o.estimado_inicial_m, false); out.pasos_json = normPasosJson_(o.pasos_json);
  out.restante_vivo_m = isClosed ? 0 : normMins_(o.restante_vivo_m, true); out.revisar_restante = isClosed ? 0 : normFlag_(o.revisar_restante);
  out.dependencias_ids = normDeps_(o.dependencias_ids, out.id, null);
  ['fecha_propuesta', 'fecha_limite', 'cerrado_en'].forEach((k) => { if (String(out[k]).length > 10) out[k] = cellDateStr_(out[k]); });
  out.veces_postergada = Number(out.veces_postergada || 0); out.minutos_acumulados = Number(out.minutos_acumulados || 0);
  return out;
}
function migrateHablar_(res) {
  const ec = res.headers.indexOf('entorno'), fc = res.headers.indexOf('friccion_comunicacion'); if (ec < 0 || fc < 0) return;
  const vals = res.sheet.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][ec] || '').trim().toLowerCase() === 'hablar') {
    res.sheet.getRange(i + 1, ec + 1).setValue('movil'); res.sheet.getRange(i + 1, fc + 1).setValue(1);
  }
}
function readPendientes_() {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), SHEET_PENDIENTES, PENDIENTES_HEADERS);
  const vals = res.sheet.getDataRange().getValues(), ic = res.headers.indexOf('id'), out = [];
  for (let i = 1; i < vals.length; i++) if (String(vals[i][ic] || '').trim()) out.push(normRow_(rowToObj_(res.headers, vals[i]), false));
  return out;
}
function readHechasPorPadre_() {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), SHEET_HECHAS, PENDIENTES_HEADERS);
  const vals = res.sheet.getDataRange().getValues(), ec = res.headers.indexOf('estado'), pc = res.headers.indexOf('padre_id'), cnt = {};
  if (pc < 0) return cnt;
  for (let i = 1; i < vals.length; i++) {
    const est = ec >= 0 ? String(vals[i][ec] || '').trim().toLowerCase() : '', p = String(vals[i][pc] || '').trim();
    if (est === 'hecha' && p && p !== 'ninguno') cnt[p] = (cnt[p] || 0) + 1;
  }
  return cnt;
}
function readHechasRecientes_(cutoffIso) {
  const cut = cutoffIso || shiftIsoDays_(new Date().toISOString().slice(0, 10), -7);
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), SHEET_HECHAS, PENDIENTES_HEADERS);
  const vals = res.sheet.getDataRange().getValues(), ic = res.headers.indexOf('id'), out = [];
  for (let i = 1; i < vals.length; i++) if (String(vals[i][ic] || '').trim()) {
    const o = normRow_(rowToObj_(res.headers, vals[i]), true);
    if (o.estado === 'hecha' && o.cerrado_en && o.cerrado_en >= cut) out.push(o);
  }
  return out;
}
function readPlanConfig_(name, headers, mapper) {
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), name, headers), vals = res.sheet.getDataRange().getValues(), out = [];
  for (let i = 1; i < vals.length; i++) { const o = rowToObj_(res.headers, vals[i]); if (o.id) out.push(mapper(o)); }
  return out;
}
function writePlanConfig_(name, headers, arr, fn) {
  if (!Array.isArray(arr)) return 0;
  const res = getOrCreateSheet_(getPlanificacionSpreadsheet_(), name, headers), ts = new Date().toISOString(), rows = [headers];
  arr.forEach((it) => { if (it && it.id) rows.push(fn(it, ts)); });
  res.sheet.clearContents(); res.sheet.getRange(1, 1, rows.length, headers.length).setValues(rows); res.sheet.setFrozenRows(1);
  return rows.length - 1;
}
function readHabitsCfg_() {
  return readPlanConfig_(SHEET_HABITS_CFG, HABITS_CFG_HEADERS, (o) => {
    let sc = {}; try { sc = o.meta_schema_json ? JSON.parse(o.meta_schema_json) : {}; } catch (e) { sc = {}; }
    return { id: String(o.id), icono: String(o.icono || '🌱'), nombre: String(o.nombre || o.id), rol: String(o.rol || (o.tipo === 'restriccion' ? 'regla' : 'accion')), modo: String(o.modo !== undefined ? o.modo : (o.categoria_default || '')), estado_vida: String(o.estado_vida || 'activo'), valor_habito: Number(o.valor_habito || 0), nivel_maestria: Number(o.nivel_maestria || 0), cadencia: String(o.cadencia || 'diario'), semanal_n: Number(o.semanal_n || 0), ref_jornada: String(o.ref_jornada || 'hoy'), repetible_dia: normFlag_(o.repetible_dia), hora_lab: String(o.hora_lab || ''), margen_lab_m: Number(o.margen_lab_m || 0), hora_nolab: String(o.hora_nolab || ''), margen_nolab_m: Number(o.margen_nolab_m || 0), dur_min_m: Number(o.dur_min_m || 0), dur_std_m: Number(o.dur_std_m || 0), dur_max_m: Number(o.dur_max_m || 0), vinculo_habito_id: String(o.vinculo_habito_id || ''), plantilla_emocional_id: String(o.plantilla_emocional_id || ''), meta_schema: sc, updated_at_iso: String(o.updated_at_iso || '') };
  });
}
function writeHabitsCfg_(arr) {
  const c = writePlanConfig_(SHEET_HABITS_CFG, HABITS_CFG_HEADERS, arr, (h, ts) => [String(h.id), String(h.icono || '🌱'), String(h.nombre || h.id), String(h.rol || 'accion'), String(h.modo || ''), String(h.estado_vida || 'activo'), Number(h.valor_habito || 0), Number(h.nivel_maestria || 0), String(h.cadencia || 'diario'), Number(h.semanal_n || 0), String(h.ref_jornada || 'hoy'), h.repetible_dia ? 1 : 0, String(h.hora_lab || ''), Number(h.margen_lab_m || 0), String(h.hora_nolab || ''), Number(h.margen_nolab_m || 0), Number(h.dur_min_m || 0), Number(h.dur_std_m || 0), Number(h.dur_max_m || 0), String(h.vinculo_habito_id || ''), String(h.plantilla_emocional_id || ''), h.meta_schema && Object.keys(h.meta_schema).length ? JSON.stringify(h.meta_schema) : '', ts]);
  if (Array.isArray(arr)) writeRawConfig_('habitos.json', arr); return c;
}
function readTemplatesCfg_() { return readPlanConfig_(SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS, (o) => ({ id: String(o.id), icono: String(o.icono || ''), nombre: String(o.nombre || o.id), rol: String(o.rol || 'libre'), estado_vida: String(o.estado_vida || 'activo'), emociones_prioritarias: String(o.emociones_prioritarias || '').split(',').map((s) => s.trim()).filter(Boolean), updated_at_iso: String(o.updated_at_iso || '') })); }
function writeTemplatesCfg_(arr) {
  const c = writePlanConfig_(SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS, arr, (t, ts) => [String(t.id), String(t.icono || '✍️'), String(t.nombre || t.id), String(t.rol || 'libre'), String(t.estado_vida || 'activo'), Array.isArray(t.emociones_prioritarias) ? t.emociones_prioritarias.join(',') : String(t.emociones_prioritarias || ''), ts]);
  if (Array.isArray(arr)) writeRawConfig_('plantillas.json', arr); return c;
}
function nextTaskId_(ids) { let mx = 0; ids.forEach((id) => { const m = /^P-(\d+)$/i.exec(String(id || '').trim()); if (m) mx = Math.max(mx, parseInt(m[1], 10)); }); return 'P-' + String(mx + 1).padStart(3, '0'); }
function recalculateTaskMinutes_() { return 0; }
function loadConsolidated_() { const p = PropertiesService.getScriptProperties(); if (!p || typeof p.getProperty !== 'function') return []; try { const a = JSON.parse(p.getProperty(CONSOLIDATED_PROP) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function saveConsolidated_(ids) { const p = PropertiesService.getScriptProperties(); if (p && typeof p.setProperty === 'function') p.setProperty(CONSOLIDATED_PROP, JSON.stringify(ids.slice(-300))); }
function buildTaskObj_(id, p, idMap, today, nowIso) {
  const pad = normPadre_(p.padre_id !== undefined && p.padre_id !== '' ? p.padre_id : p.proyecto, idMap);
  const ef = normEntFric_(p.entorno, p.friccion_comunicacion), pj = normPasosJson_(p.pasos_json || p.pasos);
  const obj = {
    id, titulo: String(p.titulo || '').trim(), estado: normEstado_(p.estado), importancia: normPrio_(p.importancia !== undefined ? p.importancia : p.prioridad, pad, true),
    padre_id: pad, siguiente_paso_5m: String(p.siguiente_paso_5m || '').trim(), fecha_propuesta: String(p.fecha_propuesta || ''), fecha_limite: String(p.fecha_limite || ''),
    modo_vinculado: normModo_(p.modo_vinculado !== undefined && p.modo_vinculado !== '' ? p.modo_vinculado : p.modo_sugerido), entorno: ef.entorno, area: String(p.area || '').trim(),
    estimado_m: normEst_(p.estimado_m !== undefined ? p.estimado_m : p.peso), bloqueo: String(p.bloqueo || '').trim(), icono: String(p.icono || '').trim(), veces_postergada: 0,
    minutos_acumulados: 0, contexto: String(p.contexto || '').trim(), creado_en: today, actualizado_en: nowIso, cerrado_en: '',
    compromiso_terceros: normFlag_(p.compromiso_terceros), friccion_comunicacion: ef.friccion, estimado_inicial_m: normMins_(p.estimado_inicial_m, false),
    restante_vivo_m: normMins_(p.restante_vivo_m, true), revisar_restante: normFlag_(p.revisar_restante), dependencias_ids: normDeps_(p.dependencias_ids, id, idMap), pasos_json: pj
  };
  obj.estimado_inicial_m = maybeFreeze_(obj); if (obj.restante_vivo_m === '' && obj.pasos_json) obj.restante_vivo_m = sumPendPasos_(obj.pasos_json);
  return obj;
}
function completeRowById_(pRes, hRes, tid, closedOn, nowIso, origen, logs) {
  const hdr = pRes.headers, ic = hdr.indexOf('id'), vals = pRes.sheet.getDataRange().getValues();
  const rn = vals.findIndex((r, i) => i > 0 && String(r[ic] || '').trim() === tid);
  if (rn < 1) return hRes.sheet.getDataRange().getValues().some((r, i) => i > 0 && String(r[hRes.headers.indexOf('id')] || '').trim() === tid);
  const o = normRow_(rowToObj_(hdr, vals[rn]), false), oldEst = o.estado;
  o.estado = 'hecha'; o.cerrado_en = closedOn; o.actualizado_en = nowIso; o.restante_vivo_m = 0; o.revisar_restante = 0; // pasos_json íntegro
  hRes.sheet.appendRow(hRes.headers.map((h) => cellOut_(o[h]))); pRes.sheet.deleteRow(rn + 1);
  logs.push([nowIso, tid, 'estado', oldEst, 'hecha', origen]);
  const rem = pRes.sheet.getDataRange().getValues(), open = {};
  rem.slice(1).forEach((r) => { const id = String(r[ic] || '').trim(); if (id) open[id] = true; });
  for (let i = 1; i < rem.length; i++) {
    const d = normRow_(rowToObj_(hdr, rem[i]), false);
    if (d.estado !== 'esperando' || d.bloqueo || !d.dependencias_ids) continue;
    const deps = d.dependencias_ids.split(',').filter(Boolean);
    if (deps.indexOf(tid) < 0 || deps.some((x) => open[x])) continue;
    pRes.sheet.getRange(i + 1, hdr.indexOf('estado') + 1).setValue('activa');
    const fr = maybeFreeze_(Object.assign({}, d, { estado: 'activa' }));
    if (fr !== '' && d.estimado_inicial_m === '') pRes.sheet.getRange(i + 1, hdr.indexOf('estimado_inicial_m') + 1).setValue(fr);
    pRes.sheet.getRange(i + 1, hdr.indexOf('actualizado_en') + 1).setValue(nowIso);
    logs.push([nowIso, d.id, 'estado', 'esperando', 'activa', 'auto_desbloqueo']);
  }
  return true;
}
function applyUpdateMut_(pRes, rowNum, tid, p, idMap, nowIso, origen, logs) {
  const hdr = pRes.headers, cIdx = (n) => hdr.indexOf(n), cur = normRow_(rowToObj_(hdr, pRes.sheet.getDataRange().getValues()[rowNum]), false);
  const nextPad = p.padre_id !== undefined ? normPadre_(p.padre_id, idMap) : (p.proyecto !== undefined ? normPadre_(p.proyecto, idMap) : cur.padre_id);
  const patch = Object.assign({}, p, { padre_id: nextPad });
  if (p.importancia !== undefined || p.prioridad !== undefined) patch.importancia = normPrio_(p.importancia !== undefined ? p.importancia : p.prioridad, nextPad, true);
  if (p.modo_vinculado !== undefined || p.modo_sugerido !== undefined) patch.modo_vinculado = normModo_(p.modo_vinculado !== undefined ? p.modo_vinculado : p.modo_sugerido);
  if (p.estado !== undefined) patch.estado = normEstado_(p.estado);
  if (p.estimado_m !== undefined || p.peso !== undefined) patch.estimado_m = normEst_(p.estimado_m !== undefined ? p.estimado_m : p.peso);
  if (p.entorno !== undefined || p.friccion_comunicacion !== undefined) { const ef = normEntFric_(p.entorno !== undefined ? p.entorno : cur.entorno, p.friccion_comunicacion !== undefined ? p.friccion_comunicacion : cur.friccion_comunicacion); patch.entorno = ef.entorno; patch.friccion_comunicacion = ef.friccion; }
  if (p.compromiso_terceros !== undefined) patch.compromiso_terceros = normFlag_(p.compromiso_terceros);
  if (p.restante_vivo_m !== undefined) patch.restante_vivo_m = normMins_(p.restante_vivo_m, true);
  if (p.revisar_restante !== undefined) patch.revisar_restante = normFlag_(p.revisar_restante);
  if (p.dependencias_ids !== undefined) patch.dependencias_ids = normDeps_(p.dependencias_ids, tid, idMap);
  if (p.pasos_json !== undefined || p.pasos !== undefined) patch.pasos_json = normPasosJson_(p.pasos_json !== undefined ? p.pasos_json : p.pasos);
  if (cur.estimado_inicial_m === '' && p.estimado_inicial_m === undefined) { const fr = maybeFreeze_(Object.assign({}, cur, patch)); if (fr !== '') patch.estimado_inicial_m = fr; }
  else if (cur.estimado_inicial_m !== '') delete patch.estimado_inicial_m;
  else patch.estimado_inicial_m = normMins_(p.estimado_inicial_m, false);
  MUTABLE_FIELDS.forEach((f) => {
    if (patch[f] === undefined) return;
    const oldS = String(cur[f] == null ? '' : cur[f]), newS = String(patch[f] == null ? '' : patch[f]);
    if (oldS !== newS) { pRes.sheet.getRange(rowNum + 1, cIdx(f) + 1).setValue(cellOut_(patch[f])); logs.push([nowIso, tid, f, oldS, newS, origen]); }
  });
  pRes.sheet.getRange(rowNum + 1, cIdx('actualizado_en') + 1).setValue(nowIso);
}
function applyConsolidateMut_(pRes, hRes, mut, idMap, doneIds, today, nowIso, origen, logs) {
  const bid = String(mut.bloque_id || '').trim(); if (!bid || doneIds.indexOf(bid) >= 0) return;
  const hdr = pRes.headers, cIdx = (n) => hdr.indexOf(n);
  (Array.isArray(mut.entries) ? mut.entries : []).forEach((e) => {
    const tid = String(idMap[e && e.tarea_id] || (e && e.tarea_id) || '').trim(), d = Math.max(0, Math.round(Number(e && e.tiempo_m) || 0));
    const vals = pRes.sheet.getDataRange().getValues(), ri = vals.findIndex((r, i) => i > 0 && String(r[cIdx('id')] || '').trim() === tid);
    if (ri >= 1) {
      const cur = normRow_(rowToObj_(hdr, vals[ri]), false), fr = maybeFreeze_(cur);
      pRes.sheet.getRange(ri + 1, cIdx('minutos_acumulados') + 1).setValue(cur.minutos_acumulados + d);
      if (fr !== '' && cur.estimado_inicial_m === '') pRes.sheet.getRange(ri + 1, cIdx('estimado_inicial_m') + 1).setValue(fr);
      if (e.estado !== 'hecha') {
        const base = cur.restante_vivo_m !== '' ? Number(cur.restante_vivo_m) : (cur.estimado_m !== '' ? Number(cur.estimado_m) - cur.minutos_acumulados : 0), theo = base - d;
        pRes.sheet.getRange(ri + 1, cIdx('restante_vivo_m') + 1).setValue(e.restante_vivo_m !== undefined ? (normMins_(e.restante_vivo_m, false) || 15) : (theo <= 0 ? 15 : theo));
        pRes.sheet.getRange(ri + 1, cIdx('revisar_restante') + 1).setValue(e.revisar_restante !== undefined ? normFlag_(e.revisar_restante) : (theo <= 0 ? 1 : cur.revisar_restante));
      }
      pRes.sheet.getRange(ri + 1, cIdx('actualizado_en') + 1).setValue(nowIso);
    }
    if (e && e.estado === 'hecha' && tid) completeRowById_(pRes, hRes, tid, today, nowIso, origen, logs);
  });
  doneIds.push(bid);
}
function applyTaskMutations_(mutations) {
  const ss = getPlanificacionSpreadsheet_(), pRes = getOrCreateSheet_(ss, SHEET_PENDIENTES, PENDIENTES_HEADERS), hRes = getOrCreateSheet_(ss, SHEET_HECHAS, PENDIENTES_HEADERS), lRes = getOrCreateSheet_(ss, SHEET_PENDIENTES_LOG, PENDIENTES_LOG_HEADERS);
  migrateHablar_(pRes); migrateHablar_(hRes);
  if (!Array.isArray(mutations) || !mutations.length) return { id_map: {}, applied: 0, pendientes: readPendientes_(), hechas_por_padre: readHechasPorPadre_(), hechas_recientes: readHechasRecientes_() };
  const hdr = pRes.headers, cIdx = (n) => hdr.indexOf(n);
  let vals = pRes.sheet.getDataRange().getValues(), hVals = hRes.sheet.getDataRange().getValues();
  const ids = vals.slice(1).map((r) => String(r[cIdx('id')] || '').trim()).concat(hVals.slice(1).map((r) => String(r[hRes.headers.indexOf('id')] || '').trim())).filter(Boolean);
  const idMap = {}, logs = [], nowIso = new Date().toISOString(), today = nowIso.slice(0, 10), cut7 = shiftIsoDays_(today, -7), doneIds = loadConsolidated_();
  let applied = 0;
  mutations.forEach((mut) => {
    if (!mut || !mut.op) return;
    const origen = String(mut.origen || 'tracking_v3'), tid = String(idMap[mut.id] || mut.id || '').trim();
    if (mut.op === 'create') {
      const nid = nextTaskId_(ids); ids.push(nid); if (mut.local_id) idMap[String(mut.local_id)] = nid;
      const o = buildTaskObj_(nid, mut.payload || {}, idMap, today, nowIso);
      pRes.sheet.appendRow(hdr.map((h) => cellOut_(o[h]))); logs.push([nowIso, nid, 'estado', '', o.estado, origen]); applied++;
    } else if (mut.op === 'complete') {
      if (tid && completeRowById_(pRes, hRes, tid, String(mut.cerrado_en || today).slice(0, 10), nowIso, origen, logs)) applied++;
    } else if (mut.op === 'reopen') {
      hVals = hRes.sheet.getDataRange().getValues(); const hic = hRes.headers.indexOf('id'), hr = hVals.findIndex((r, i) => i > 0 && String(r[hic] || '').trim() === tid);
      if (hr >= 1) {
        const o = normRow_(rowToObj_(hRes.headers, hVals[hr]), true);
        if (!o.cerrado_en || o.cerrado_en >= cut7) {
          o.estado = 'activa'; o.cerrado_en = ''; o.actualizado_en = nowIso; o.restante_vivo_m = normMins_(mut.payload && mut.payload.restante_vivo_m, false) || 15; o.revisar_restante = 1;
          pRes.sheet.appendRow(hdr.map((h) => cellOut_(o[h]))); hRes.sheet.deleteRow(hr + 1); logs.push([nowIso, tid, 'estado', 'hecha', 'activa', origen]); applied++;
        }
      } else if (vals.some((r, i) => i > 0 && String(r[cIdx('id')] || '').trim() === tid)) applied++;
    } else if (mut.op === 'consolidate_block') {
      applyConsolidateMut_(pRes, hRes, mut, idMap, doneIds, today, nowIso, origen, logs); applied++;
    } else {
      vals = pRes.sheet.getDataRange().getValues(); const rn = vals.findIndex((r, i) => i > 0 && String(r[cIdx('id')] || '').trim() === tid);
      if (rn >= 1 && mut.op === 'postpone') {
        const nd = String((mut.payload && mut.payload.fecha_propuesta) || ''), od = cellDateStr_(vals[rn][cIdx('fecha_propuesta')]);
        const cnt = nd && (!od || nd > od) ? Number(vals[rn][cIdx('veces_postergada')] || 0) + 1 : Number(vals[rn][cIdx('veces_postergada')] || 0);
        if (nd) pRes.sheet.getRange(rn + 1, cIdx('fecha_propuesta') + 1).setValue(nd);
        pRes.sheet.getRange(rn + 1, cIdx('veces_postergada') + 1).setValue(cnt); pRes.sheet.getRange(rn + 1, cIdx('actualizado_en') + 1).setValue(nowIso);
        logs.push([nowIso, tid, 'fecha_propuesta', od, nd, origen]); applied++;
      } else if (rn >= 1 && mut.op === 'update') { applyUpdateMut_(pRes, rn, tid, mut.payload || {}, idMap, nowIso, origen, logs); applied++; }
    }
    vals = pRes.sheet.getDataRange().getValues();
  });
  saveConsolidated_(doneIds);
  if (logs.length) lRes.sheet.getRange(lRes.sheet.getLastRow() + 1, 1, logs.length, PENDIENTES_LOG_HEADERS.length).setValues(logs);
  return { id_map: idMap, applied, pendientes: readPendientes_(), hechas_por_padre: readHechasPorPadre_(), hechas_recientes: readHechasRecientes_(cut7) };
}
