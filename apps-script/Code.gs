/**
 * Pulso (P-016) · Conector Google Apps Script v2.3 (Vía A)
 * API JSON desacoplada para Google Sheets (sin HTML, sin secretos en GitHub).
 *
 * CONFIGURACIÓN EN GOOGLE APPS SCRIPT:
 * 1. Abre el Google Sheet destino de Pulso ("Pulso - Base Registro Personal") en tu carpeta privada de Drive.
 * 2. Abre Extensiones -> Apps Script y pega este archivo completo.
 * 3. En Configuración del proyecto -> Propiedades del script, añade:
 *      - API_TOKEN            (obligatorio): un token largo aleatorio tuyo.
 *      - PENDIENTES_SHEET_ID  (opcional): ID del Google Sheet "Pendientes Compartidos" en Drive.
 *        Si no se define, las pestañas Pendientes, Hechas y Log_Pendientes se crean en este mismo Sheet.
 * 4. Implementar -> Nueva implementación -> Aplicación web:
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier persona
 * 5. Copia la URL /exec y pégala junto a tu API_TOKEN en Pulso (⚙ -> Drive).
 *    Ambos se guardan únicamente en el localStorage de tu navegador.
 */

const SHEET_DAILY = 'Fichas_Diarias';
const SHEET_EVENTS = 'Eventos_Atomicos';
const SHEET_HABITS_CFG = 'Config_Habitos';
const SHEET_TEMPLATES_CFG = 'Config_Plantillas';
const SHEET_PENDIENTES = 'Pendientes';
const SHEET_HECHAS = 'Hechas';
const SHEET_PENDIENTES_LOG = 'Log_Pendientes';

const DAILY_HEADERS = [
  'dia_logico', 'tipo_dia', 'dia_atipico',
  'lab_balance', 'lab_desgaste', 'lab_factores', 'lab_positivo',
  'recepcion_hogar', 'ducha',
  'sofa_min', 'escritorio_min', 'social_min', 'recados_min',
  'trabajo_movil_intensidad', 'hora_acostarse',
  'micro_victorias', 'expresiones_n', 'updated_at', 'raw_state_json',
  // Columnas v2 (se añaden al final sin desplazar datos previos)
  'foco_min', 'gestion_min', 'descanso_limpio_min', 'cuidado_min', 'deriva_min',
  'sin_dato_tarde_min', 'ducha_fria_pct', 'comer_sin_movil',
  'habitos_cumplidos_n', 'coactividades_resumen', 'tareas_vinculadas',
  // Columnas v2.3 (no destructivas)
  'hora_despertar', 'sueno_calculado_min',
  'cierre_nocturno_dia', 'cierre_nocturno_ahora',
  'registros_emocionales_n', 'coact_min_resumen', 'coact_deriva_min_resumen'
];

const EVENT_HEADERS = [
  'id_evento', 'timestamp_real', 'dia_logico', 'bloque',
  'origen', 'variable', 'valor', 'notas'
];

const HABITS_CFG_HEADERS = [
  'id', 'nombre', 'tipo', 'estado_vida', 'cadencia', 'semanal_n',
  'franja', 'categoria_default', 'micro_victoria', 'meta_schema_json', 'updated_at'
];

const TEMPLATES_CFG_HEADERS = [
  'id', 'nombre', 'rol', 'estado_vida', 'updated_at'
];

// Columnas calientes A:I (lectura corta económica) + J:P extendidas
const PENDIENTES_HEADERS = [
  'id', 'titulo', 'estado', 'prioridad', 'proyecto', 'siguiente_paso_5m',
  'fecha_propuesta', 'fecha_limite', 'modo_sugerido',
  'apto_movil', 'veces_postergada', 'minutos_acumulados',
  'contexto', 'creado_en', 'actualizado_en', 'cerrado_en'
];

const PENDIENTES_LOG_HEADERS = [
  'timestamp', 'id', 'campo', 'valor_anterior', 'valor_nuevo', 'origen'
];

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function validateToken_(token) {
  const expected = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!expected) return { ok: false, error: 'API_TOKEN no configurado en Propiedades del Script' };
  if (!token || token !== expected) return { ok: false, error: 'Token inválido' };
  return { ok: true };
}

function getPendientesSpreadsheet_() {
  const extId = PropertiesService.getScriptProperties().getProperty('PENDIENTES_SHEET_ID');
  if (extId && extId.trim()) {
    try {
      return SpreadsheetApp.openById(extId.trim());
    } catch (err) {
      throw new Error('No se pudo abrir PENDIENTES_SHEET_ID: ' + err.message);
    }
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function ensureHeaders_(sheet, expectedHeaders) {
  const lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.appendRow(expectedHeaders);
    sheet.setFrozenRows(1);
    return expectedHeaders.slice();
  }
  const existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map((h) => String(h || '').trim());
  const missing = expectedHeaders.filter((h) => existing.indexOf(h) === -1);
  if (missing.length > 0) {
    sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
    return existing.concat(missing);
  }
  return existing;
}

function getOrCreateSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    return { sheet: sheet, headers: headers.slice() };
  }
  const actualHeaders = ensureHeaders_(sheet, headers);
  return { sheet: sheet, headers: actualHeaders };
}

function rowToObject_(headers, row) {
  const obj = {};
  for (let i = 0; i < headers.length; i++) {
    const val = row[i];
    if (val instanceof Date) {
      obj[headers[i]] = val.toISOString();
    } else {
      obj[headers[i]] = val === undefined || val === null ? '' : val;
    }
  }
  return obj;
}

function readPendientes_() {
  const ss = getPendientesSpreadsheet_();
  const res = getOrCreateSheet_(ss, SHEET_PENDIENTES, PENDIENTES_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const idCol = res.headers.indexOf('id');
  const items = [];
  for (let i = 1; i < values.length; i++) {
    const id = String(values[i][idCol] || '').trim();
    if (!id) continue;
    const obj = rowToObject_(res.headers, values[i]);
    if (obj.fecha_propuesta && String(obj.fecha_propuesta).length > 10) {
      obj.fecha_propuesta = String(obj.fecha_propuesta).slice(0, 10);
    }
    if (obj.fecha_limite && String(obj.fecha_limite).length > 10) {
      obj.fecha_limite = String(obj.fecha_limite).slice(0, 10);
    }
    obj.veces_postergada = Number(obj.veces_postergada || 0);
    obj.minutos_acumulados = Number(obj.minutos_acumulados || 0);
    items.push(obj);
  }
  return items;
}

function readHabitsCfg_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = getOrCreateSheet_(ss, SHEET_HABITS_CFG, HABITS_CFG_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const items = [];
  for (let i = 1; i < values.length; i++) {
    const obj = rowToObject_(res.headers, values[i]);
    if (!obj.id) continue;
    let schema = {};
    try { schema = obj.meta_schema_json ? JSON.parse(obj.meta_schema_json) : {}; } catch (e) { schema = {}; }
    items.push({
      id: String(obj.id),
      nombre: String(obj.nombre || obj.id),
      tipo: String(obj.tipo || 'accion'),
      estado_vida: String(obj.estado_vida || 'activo'),
      cadencia: String(obj.cadencia || 'diario'),
      semanal_n: Number(obj.semanal_n || 0),
      franja: String(obj.franja || 'todo_el_dia'),
      categoria_default: String(obj.categoria_default || ''),
      micro_victoria: obj.micro_victoria === true || String(obj.micro_victoria).toLowerCase() === 'true' || String(obj.micro_victoria) === '1',
      meta_schema: schema
    });
  }
  return items;
}

function writeHabitsCfg_(habitsArr) {
  if (!Array.isArray(habitsArr)) return 0;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = getOrCreateSheet_(ss, SHEET_HABITS_CFG, HABITS_CFG_HEADERS);
  const nowIso = new Date().toISOString();
  const rows = [HABITS_CFG_HEADERS];
  for (let i = 0; i < habitsArr.length; i++) {
    const h = habitsArr[i];
    if (!h || !h.id) continue;
    rows.push([
      String(h.id),
      String(h.nombre || h.id),
      String(h.tipo || 'accion'),
      String(h.estado_vida || 'activo'),
      String(h.cadencia || 'diario'),
      Number(h.semanal_n || 0),
      String(h.franja || 'todo_el_dia'),
      String(h.categoria_default || ''),
      h.micro_victoria ? 1 : 0,
      JSON.stringify(h.meta_schema || {}),
      nowIso
    ]);
  }
  res.sheet.clearContents();
  res.sheet.getRange(1, 1, rows.length, HABITS_CFG_HEADERS.length).setValues(rows);
  return rows.length - 1;
}

function readTemplatesCfg_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = getOrCreateSheet_(ss, SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const items = [];
  for (let i = 1; i < values.length; i++) {
    const obj = rowToObject_(res.headers, values[i]);
    if (!obj.id) continue;
    items.push({
      id: String(obj.id),
      nombre: String(obj.nombre || obj.id),
      rol: String(obj.rol || 'libre'),
      estado_vida: String(obj.estado_vida || 'activo')
    });
  }
  return items;
}

function writeTemplatesCfg_(templatesArr) {
  if (!Array.isArray(templatesArr)) return 0;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = getOrCreateSheet_(ss, SHEET_TEMPLATES_CFG, TEMPLATES_CFG_HEADERS);
  const nowIso = new Date().toISOString();
  const rows = [TEMPLATES_CFG_HEADERS];
  for (let i = 0; i < templatesArr.length; i++) {
    const t = templatesArr[i];
    if (!t || !t.id) continue;
    rows.push([
      String(t.id),
      String(t.nombre || t.id),
      String(t.rol || 'libre'),
      String(t.estado_vida || 'activo'),
      nowIso
    ]);
  }
  res.sheet.clearContents();
  res.sheet.getRange(1, 1, rows.length, TEMPLATES_CFG_HEADERS.length).setValues(rows);
  return rows.length - 1;
}

function readDayRaw_(dia) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = getOrCreateSheet_(ss, SHEET_DAILY, DAILY_HEADERS);
  const values = res.sheet.getDataRange().getValues();
  const jsonCol = res.headers.indexOf('raw_state_json');
  const diaCol = res.headers.indexOf('dia_logico');
  for (let i = 1; i < values.length; i++) {
    const cellVal = values[i][diaCol];
    const cellStr = cellVal instanceof Date ? cellVal.toISOString().slice(0, 10) : String(cellVal);
    if (cellStr === String(dia)) {
      const rawStr = jsonCol >= 0 ? values[i][jsonCol] : '';
      return { found: true, raw_state: rawStr ? JSON.parse(rawStr) : null };
    }
  }
  return { found: false, raw_state: null };
}

function nextTaskId_(existingIds) {
  let maxN = 0;
  existingIds.forEach((id) => {
    const m = /^P-(\d+)$/i.exec(String(id || '').trim());
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxN) maxN = n;
    }
  });
  return 'P-' + String(maxN + 1).padStart(3, '0');
}

function recalculateTaskMinutes_() {
  const dailySs = SpreadsheetApp.getActiveSpreadsheet();
  const dailyRes = getOrCreateSheet_(dailySs, SHEET_DAILY, DAILY_HEADERS);
  const dailyValues = dailyRes.sheet.getDataRange().getValues();
  const jsonCol = dailyRes.headers.indexOf('raw_state_json');
  if (jsonCol < 0) return 0;

  const totals = {};
  for (let i = 1; i < dailyValues.length; i++) {
    const rawStr = dailyValues[i][jsonCol];
    if (!rawStr) continue;
    let parsed;
    try { parsed = JSON.parse(rawStr); } catch (e) { continue; }
    const bloques = Array.isArray(parsed.bloques_tiempo) ? parsed.bloques_tiempo : [];
    for (let b = 0; b < bloques.length; b++) {
      const bl = bloques[b];
      const dur = Math.max(0, Number(bl.fin_min || 0) - Number(bl.inicio_min || 0));
      const vinculos = Array.isArray(bl.vinculos) ? bl.vinculos : [];
      for (let v = 0; v < vinculos.length; v++) {
        const lk = vinculos[v];
        if (lk && lk.tipo === 'tarea' && lk.ref_id) {
          const key = String(lk.ref_id).trim();
          totals[key] = (totals[key] || 0) + dur;
        }
      }
    }
  }

  const pendSs = getPendientesSpreadsheet_();
  let updatedCount = 0;
  [SHEET_PENDIENTES, SHEET_HECHAS].forEach((tabName) => {
    const res = getOrCreateSheet_(pendSs, tabName, PENDIENTES_HEADERS);
    const values = res.sheet.getDataRange().getValues();
    const idCol = res.headers.indexOf('id');
    const minCol = res.headers.indexOf('minutos_acumulados');
    if (idCol < 0 || minCol < 0 || values.length <= 1) return;
    for (let r = 1; r < values.length; r++) {
      const id = String(values[r][idCol] || '').trim();
      if (!id) continue;
      const newMin = totals[id] || 0;
      const curMin = Number(values[r][minCol] || 0);
      if (newMin !== curMin) {
        res.sheet.getRange(r + 1, minCol + 1).setValue(newMin);
        updatedCount++;
      }
    }
  });
  return updatedCount;
}

function applyTaskMutations_(mutations) {
  if (!Array.isArray(mutations) || !mutations.length) {
    return { id_map: {}, applied: 0, pendientes: readPendientes_() };
  }
  const pendSs = getPendientesSpreadsheet_();
  const pendRes = getOrCreateSheet_(pendSs, SHEET_PENDIENTES, PENDIENTES_HEADERS);
  const hechasRes = getOrCreateSheet_(pendSs, SHEET_HECHAS, PENDIENTES_HEADERS);
  const logRes = getOrCreateSheet_(pendSs, SHEET_PENDIENTES_LOG, PENDIENTES_LOG_HEADERS);
  const headers = pendRes.headers;
  const colIdx = (name) => headers.indexOf(name);

  let values = pendRes.sheet.getDataRange().getValues();
  const hechasVals = hechasRes.sheet.getDataRange().getValues();
  const existingIds = [];
  for (let i = 1; i < values.length; i++) {
    const id = String(values[i][colIdx('id')] || '').trim();
    if (id) existingIds.push(id);
  }
  const hechasIdCol = hechasRes.headers.indexOf('id');
  for (let i = 1; i < hechasVals.length; i++) {
    const id = String(hechasVals[i][hechasIdCol] || '').trim();
    if (id) existingIds.push(id);
  }

  const idMap = {};
  const logRows = [];
  const nowIso = new Date().toISOString();
  const todayStr = nowIso.slice(0, 10);
  let applied = 0;

  for (let m = 0; m < mutations.length; m++) {
    const mut = mutations[m];
    if (!mut || !mut.op) continue;
    const origen = String(mut.origen || 'pulso');

    if (mut.op === 'create') {
      const p = mut.payload || {};
      const newId = nextTaskId_(existingIds);
      existingIds.push(newId);
      if (mut.local_id) idMap[String(mut.local_id)] = newId;

      const estado = String(p.estado || 'inbox');
      const fechaProp = String(p.fecha_propuesta || (estado === 'hoy' ? todayStr : ''));
      const obj = {
        id: newId,
        titulo: String(p.titulo || '').trim(),
        estado: estado,
        prioridad: String(p.prioridad || 'normal'),
        proyecto: String(p.proyecto || '').trim(),
        siguiente_paso_5m: String(p.siguiente_paso_5m || '').trim(),
        fecha_propuesta: fechaProp,
        fecha_limite: String(p.fecha_limite || ''),
        modo_sugerido: String(p.modo_sugerido || ''),
        apto_movil: String(p.apto_movil || ''),
        veces_postergada: 0,
        minutos_acumulados: 0,
        contexto: String(p.contexto || ''),
        creado_en: todayStr,
        actualizado_en: nowIso,
        cerrado_en: ''
      };
      const rowArr = headers.map((h) => (obj[h] !== undefined ? obj[h] : ''));
      pendRes.sheet.appendRow(rowArr);
      logRows.push([nowIso, newId, 'estado', '', obj.estado, origen]);
      applied++;
      values = pendRes.sheet.getDataRange().getValues();
      continue;
    }

    const targetId = String(idMap[mut.id] || mut.id || '').trim();
    if (!targetId) continue;

    let rowNum = -1;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][colIdx('id')] || '').trim() === targetId) {
        rowNum = i;
        break;
      }
    }
    if (rowNum < 0) continue;

    if (mut.op === 'complete') {
      const oldEstado = String(values[rowNum][colIdx('estado')] || '');
      const rowObj = rowToObject_(headers, values[rowNum]);
      rowObj.estado = 'hecha';
      rowObj.cerrado_en = todayStr;
      rowObj.actualizado_en = nowIso;
      const destArr = hechasRes.headers.map((h) => (rowObj[h] !== undefined ? rowObj[h] : ''));
      hechasRes.sheet.appendRow(destArr);
      pendRes.sheet.deleteRow(rowNum + 1);
      logRows.push([nowIso, targetId, 'estado', oldEstado, 'hecha', origen]);
      applied++;
      values = pendRes.sheet.getDataRange().getValues();
    } else if (mut.op === 'postpone') {
      const newDate = String((mut.payload && mut.payload.fecha_propuesta) || '');
      const oldDate = values[rowNum][colIdx('fecha_propuesta')];
      const oldDateStr = oldDate instanceof Date ? oldDate.toISOString().slice(0, 10) : String(oldDate || '');
      const oldEstado = String(values[rowNum][colIdx('estado')] || '');
      const oldCount = Number(values[rowNum][colIdx('veces_postergada')] || 0);
      const shouldInc = Boolean(newDate && (!oldDateStr || newDate > oldDateStr));
      const newCount = shouldInc ? oldCount + 1 : oldCount;

      if (newDate) pendRes.sheet.getRange(rowNum + 1, colIdx('fecha_propuesta') + 1).setValue(newDate);
      pendRes.sheet.getRange(rowNum + 1, colIdx('veces_postergada') + 1).setValue(newCount);
      pendRes.sheet.getRange(rowNum + 1, colIdx('actualizado_en') + 1).setValue(nowIso);

      // Evita doble fuente entre estado=hoy y fecha_propuesta futura
      if (oldEstado === 'hoy' && newDate && newDate > todayStr) {
        pendRes.sheet.getRange(rowNum + 1, colIdx('estado') + 1).setValue('semana');
        values[rowNum][colIdx('estado')] = 'semana';
        logRows.push([nowIso, targetId, 'estado', 'hoy', 'semana', origen]);
      }

      values[rowNum][colIdx('fecha_propuesta')] = newDate;
      values[rowNum][colIdx('veces_postergada')] = newCount;
      logRows.push([nowIso, targetId, 'fecha_propuesta', oldDateStr, newDate, origen]);
      applied++;
    }
  }

  if (logRows.length > 0) {
    const startRow = logRes.sheet.getLastRow() + 1;
    logRes.sheet.getRange(startRow, 1, logRows.length, PENDIENTES_LOG_HEADERS.length).setValues(logRows);
  }

  return { id_map: idMap, applied: applied, pendientes: readPendientes_() };
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const auth = validateToken_(params.token);
  if (!auth.ok) return jsonResponse_(auth);

  const action = params.action || 'ping';
  try {
    if (action === 'ping') {
      return jsonResponse_({ ok: true, status: 'Pulso conector v2.3 activo' });
    }

    if (action === 'getDay') {
      const dia = params.dia_logico;
      if (!dia) return jsonResponse_({ ok: false, error: 'Falta dia_logico' });
      const res = readDayRaw_(dia);
      return jsonResponse_({ ok: true, found: res.found, raw_state: res.raw_state });
    }

    if (action === 'getPendientes') {
      return jsonResponse_({ ok: true, pendientes: readPendientes_() });
    }

    if (action === 'getBootstrap') {
      const dia = params.dia_logico;
      const dayRes = dia ? readDayRaw_(dia) : { found: false, raw_state: null };
      return jsonResponse_({
        ok: true,
        found: dayRes.found,
        raw_state: dayRes.raw_state,
        habits_cfg: readHabitsCfg_(),
        templates_cfg: readTemplatesCfg_(),
        pendientes: readPendientes_()
      });
    }

    return jsonResponse_({ ok: false, error: 'Acción GET no soportada' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  let payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'JSON inválido en body' });
  }

  const auth = validateToken_(payload.token);
  if (!auth.ok) return jsonResponse_(auth);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    if (payload.action === 'saveHabitsCfg') {
      const count = writeHabitsCfg_(payload.habits_cfg);
      return jsonResponse_({ ok: true, habits_saved: count });
    }

    if (payload.action === 'saveTemplatesCfg') {
      const count = writeTemplatesCfg_(payload.templates_cfg);
      return jsonResponse_({ ok: true, templates_saved: count });
    }

    if (payload.action === 'mutatePendientes') {
      const res = applyTaskMutations_(payload.mutations);
      return jsonResponse_({
        ok: true,
        applied: res.applied,
        id_map: res.id_map,
        pendientes: res.pendientes
      });
    }

    if (payload.action === 'upsertDay') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const dia = String(payload.dia_logico);
      const rowObj = payload.daily_row || {};
      const rawJson = JSON.stringify(payload.raw_state || {});

      const dailyRes = getOrCreateSheet_(ss, SHEET_DAILY, DAILY_HEADERS);
      const dailyHeaders = dailyRes.headers;
      const dailySheet = dailyRes.sheet;
      const dailyValues = dailySheet.getDataRange().getValues();
      const diaCol = dailyHeaders.indexOf('dia_logico');
      const rowArr = dailyHeaders.map((h) => (h === 'raw_state_json' ? rawJson : (rowObj[h] !== undefined && rowObj[h] !== null ? rowObj[h] : '')));

      let foundRow = -1;
      for (let i = 1; i < dailyValues.length; i++) {
        const cellVal = dailyValues[i][diaCol];
        const cellStr = cellVal instanceof Date ? cellVal.toISOString().slice(0, 10) : String(cellVal);
        if (cellStr === dia) {
          foundRow = i + 1;
          break;
        }
      }

      if (foundRow > 0) {
        dailySheet.getRange(foundRow, 1, 1, rowArr.length).setValues([rowArr]);
      } else {
        dailySheet.appendRow(rowArr);
      }

      const evRes = getOrCreateSheet_(ss, SHEET_EVENTS, EVENT_HEADERS);
      const evSheet = evRes.sheet;
      const evValues = evSheet.getDataRange().getValues();
      const kept = [EVENT_HEADERS];
      for (let i = 1; i < evValues.length; i++) {
        const cellVal = evValues[i][2];
        const cellStr = cellVal instanceof Date ? cellVal.toISOString().slice(0, 10) : String(cellVal);
        if (cellStr !== dia) {
          kept.push(evValues[i].slice(0, EVENT_HEADERS.length));
        }
      }

      const incoming = Array.isArray(payload.atomic_events) ? payload.atomic_events : [];
      incoming.forEach((ev) => {
        kept.push(EVENT_HEADERS.map((h) => (ev[h] !== undefined && ev[h] !== null ? ev[h] : '')));
      });

      evSheet.clearContents();
      evSheet.getRange(1, 1, kept.length, EVENT_HEADERS.length).setValues(kept);

      let habitsSaved = 0;
      if (Array.isArray(payload.habits_cfg)) {
        habitsSaved = writeHabitsCfg_(payload.habits_cfg);
      }

      let templatesSaved = 0;
      if (Array.isArray(payload.templates_cfg)) {
        templatesSaved = writeTemplatesCfg_(payload.templates_cfg);
      }

      let tasksUpdated = 0;
      try {
        tasksUpdated = recalculateTaskMinutes_();
      } catch (err) {
        // No bloquear el guardado diario si el Sheet externo no está accesible
      }

      return jsonResponse_({
        ok: true,
        dia_logico: dia,
        events_saved: incoming.length,
        habits_saved: habitsSaved,
        templates_saved: templatesSaved,
        tasks_minutes_updated: tasksUpdated
      });
    }

    return jsonResponse_({ ok: false, error: 'Acción POST no soportada' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}
