/**
 * P-016 · Conector Google Apps Script (Vía A)
 * Desacoplado: solo API JSON sobre Google Sheets (sin HTML).
 *
 * CONFIGURACIÓN INICIAL:
 * 1. Crea un Google Sheet nuevo (ej. "P-016 - Base Registro Personal") dentro de tu carpeta en Drive.
 * 2. Abre Extensiones -> Apps Script y pega este archivo completo.
 * 3. En Configuración del proyecto -> Propiedades del script, añade:
 *      Clave: API_TOKEN
 *      Valor: <un token largo aleatorio tuyo>
 * 4. Despliega -> Nueva implementación -> Aplicación web:
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier persona
 * 5. Copia la URL /exec y pégala junto a tu API_TOKEN en los ajustes de la PWA (solo se guarda en tu navegador).
 */

const SHEET_DAILY = 'Fichas_Diarias';
const SHEET_EVENTS = 'Eventos_Atomicos';

const DAILY_HEADERS = [
  'dia_logico', 'tipo_dia', 'dia_atipico',
  'lab_balance', 'lab_desgaste', 'lab_factores', 'lab_positivo',
  'recepcion_hogar', 'ducha',
  'sofa_min', 'escritorio_min', 'social_min', 'recados_min',
  'trabajo_movil_intensidad', 'hora_acostarse',
  'micro_victorias', 'expresiones_n', 'updated_at', 'raw_state_json'
];

const EVENT_HEADERS = [
  'id_evento', 'timestamp_real', 'dia_logico', 'bloque',
  'origen', 'variable', 'valor', 'notas'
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

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const auth = validateToken_(params.token);
  if (!auth.ok) return jsonResponse_(auth);

  const action = params.action || 'ping';
  if (action === 'ping') {
    return jsonResponse_({ ok: true, status: 'P-016 conector activo' });
  }

  if (action === 'getDay') {
    const dia = params.dia_logico;
    if (!dia) return jsonResponse_({ ok: false, error: 'Falta dia_logico' });

    const sheet = getOrCreateSheet_(SHEET_DAILY, DAILY_HEADERS);
    const values = sheet.getDataRange().getValues();
    const jsonCol = DAILY_HEADERS.indexOf('raw_state_json');

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === String(dia)) {
        const rawStr = values[i][jsonCol];
        return jsonResponse_({
          ok: true,
          found: true,
          raw_state: rawStr ? JSON.parse(rawStr) : null
        });
      }
    }
    return jsonResponse_({ ok: true, found: false, raw_state: null });
  }

  return jsonResponse_({ ok: false, error: 'Acción GET no soportada' });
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

  if (payload.action !== 'upsertDay') {
    return jsonResponse_({ ok: false, error: 'Acción POST no soportada' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const dia = String(payload.dia_logico);
    const rowObj = payload.daily_row || {};
    const rawJson = JSON.stringify(payload.raw_state || {});

    // 1. Upsert idempotente en Fichas_Diarias por dia_logico
    const dailySheet = getOrCreateSheet_(SHEET_DAILY, DAILY_HEADERS);
    const dailyValues = dailySheet.getDataRange().getValues();
    const rowArr = DAILY_HEADERS.map((h) => (h === 'raw_state_json' ? rawJson : (rowObj[h] ?? '')));

    let foundRow = -1;
    for (let i = 1; i < dailyValues.length; i++) {
      if (String(dailyValues[i][0]) === dia) {
        foundRow = i + 1;
        break;
      }
    }

    if (foundRow > 0) {
      dailySheet.getRange(foundRow, 1, 1, rowArr.length).setValues([rowArr]);
    } else {
      dailySheet.appendRow(rowArr);
    }

    // 2. Reemplazo limpio de eventos del dia_logico en Eventos_Atomicos
    const evSheet = getOrCreateSheet_(SHEET_EVENTS, EVENT_HEADERS);
    const evValues = evSheet.getDataRange().getValues();
    const kept = [EVENT_HEADERS];
    for (let i = 1; i < evValues.length; i++) {
      if (String(evValues[i][2]) !== dia) {
        kept.push(evValues[i]);
      }
    }

    const incoming = Array.isArray(payload.atomic_events) ? payload.atomic_events : [];
    incoming.forEach((ev) => {
      kept.push(EVENT_HEADERS.map((h) => (ev[h] ?? '')));
    });

    evSheet.clearContents();
    evSheet.getRange(1, 1, kept.length, EVENT_HEADERS.length).setValues(kept);

    return jsonResponse_({ ok: true, dia_logico: dia, events_saved: incoming.length });
  } finally {
    lock.releaseLock();
  }
}
