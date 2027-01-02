/**
 * tests/verify-apps-script.mjs — Suite de pruebas mock para la arquitectura 3 capas de apps-script/*.gs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function makeIterator(arr) {
  let i = 0;
  return { hasNext: () => i < arr.length, next: () => arr[i++] };
}

function makeFolder(name) {
  const folders = new Map();
  const files = new Map();
  return {
    getName: () => name,
    getFolders: () => makeIterator([...folders.values()]),
    getFoldersByName: (n) => makeIterator(folders.has(n) ? [folders.get(n)] : []),
    createFolder: (n) => { const f = makeFolder(n); folders.set(n, f); return f; },
    getFiles: () => makeIterator([...files.values()]),
    getFilesByName: (n) => makeIterator(files.has(n) ? [files.get(n)] : []),
    createFile: (n, content) => {
      let data = String(content);
      const file = {
        getId: () => `fid_${n}`,
        getName: () => n,
        setContent: (next) => { data = String(next); },
        getBlob: () => ({ getDataAsString: () => data })
      };
      files.set(n, file);
      return file;
    },
    _folders: folders,
    _files: files
  };
}

function makeSheet(name) {
  let data = [];
  let frozen = 0;
  const ensureSize = (r, c) => {
    while (data.length < r) data.push([]);
    for (let i = 0; i < data.length; i++) while (data[i].length < c) data[i].push('');
  };
  return {
    getName: () => name,
    getLastColumn: () => (data[0] ? data[0].length : 0),
    getLastRow: () => data.length,
    setFrozenRows: (n) => { frozen = n; },
    getFrozenRows: () => frozen,
    appendRow: (row) => { data.push(row.slice()); },
    clearContents: () => { data = []; },
    deleteRow: (row1) => { data.splice(row1 - 1, 1); },
    getDataRange: () => ({
      getValues: () => (data.length ? data.map((r) => r.slice()) : [['']])
    }),
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValues: () => {
        ensureSize(r + nr - 1, c + nc - 1);
        return Array.from({ length: nr }, (_, i) => data[r - 1 + i].slice(c - 1, c - 1 + nc));
      },
      setValues: (matrix) => {
        ensureSize(r + matrix.length - 1, c + (matrix[0]?.length || 1) - 1);
        matrix.forEach((row, i) => row.forEach((v, j) => { data[r - 1 + i][c - 1 + j] = v; }));
      },
      setValue: (v) => { ensureSize(r, c); data[r - 1][c - 1] = v; }
    }),
    _data: () => data
  };
}

function makeSpreadsheet() {
  const sheets = new Map();
  return {
    getSheetByName: (n) => sheets.get(n) || null,
    insertSheet: (n) => { const s = makeSheet(n); sheets.set(n, s); return s; },
    _sheets: sheets
  };
}

/**
 * Carga Code.gs + BackupRaw.gs + Planificacion.gs en un sandbox compartido y valida las 3 capas.
 * @param {readonly string[]} expectedFichasHeaders
 * @param {readonly string[]} expectedEventHeaders
 */
export function runAppsScriptTests(expectedFichasHeaders, expectedEventHeaders) {
  const props = new Map([
    ['API_TOKEN', 'secret-123'],
    ['BACKUP_RAW_FOLDER_ID', 'folder-raw'],
    ['PLANIFICACION_SHEET_ID', 'sheet-plan']
  ]);
  const telemetrySs = makeSpreadsheet();
  const planSs = makeSpreadsheet();
  const rawRoot = makeFolder('Backup_Raw');

  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null) }) },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => telemetrySs,
      openById: (id) => (id === 'sheet-plan' || id === 'sheet-legacy' ? planSs : makeSpreadsheet())
    },
    DriveApp: { getFolderById: (id) => (id === 'folder-raw' ? rawRoot : makeFolder(id)) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (txt) => ({ setMimeType: () => ({ getContent: () => txt }) })
    },
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt
  };
  vm.createContext(ctx);

  for (const file of ['apps-script/BackupRaw.gs', 'apps-script/Planificacion.gs', 'apps-script/Code.gs']) {
    const src = fs.readFileSync(path.resolve(file), 'utf8');
    new vm.Script(src, { filename: file }).runInContext(ctx);
  }

  // Paridad exacta de cabeceras (v3.2 — 20 cols en Pendientes/Hechas, sin Proyectos)
  const gsFichas = Array.from(vm.runInContext('FICHAS_DIARIAS_HEADERS', ctx));
  const gsEvents = Array.from(vm.runInContext('EVENT_HEADERS', ctx));
  const gsTplHdr = Array.from(vm.runInContext('TEMPLATES_CFG_HEADERS', ctx));
  const gsHabHdr = Array.from(vm.runInContext('HABITS_CFG_HEADERS', ctx));
  const gsPendHdr = Array.from(vm.runInContext('PENDIENTES_HEADERS', ctx));

  assert.equal(gsFichas.length, 43);
  assert.ok(!gsFichas.includes('coact_dispersion_m') && gsFichas.includes('raw_file_id'));
  assert.deepEqual(gsFichas, [...expectedFichasHeaders]);
  assert.deepEqual(gsEvents, [...expectedEventHeaders]);
  assert.equal(gsEvents[1], 'fecha_iso');
  assert.deepEqual(gsTplHdr, ['id', 'icono', 'nombre', 'rol', 'estado_vida', 'emociones_prioritarias', 'updated_at_iso']);
  assert.equal(gsHabHdr.length, 23);
  assert.equal(gsPendHdr.length, 27);
  assert.equal(gsPendHdr[0], 'id');
  assert.equal(gsPendHdr[3], 'importancia');
  assert.equal(gsPendHdr[4], 'padre_id');
  assert.equal(gsPendHdr[8], 'modo_vinculado');
  assert.equal(gsPendHdr[11], 'estimado_m');
  assert.equal(gsPendHdr[19], 'cerrado_en');
  assert.equal(gsPendHdr[20], 'compromiso_terceros');
  assert.equal(gsPendHdr[21], 'friccion_comunicacion');
  assert.equal(gsPendHdr[22], 'estimado_inicial_m');
  assert.equal(gsPendHdr[23], 'restante_vivo_m');
  assert.equal(gsPendHdr[24], 'revisar_restante');
  assert.equal(gsPendHdr[25], 'dependencias_ids');
  assert.equal(gsPendHdr[26], 'pasos_json');
  assert.equal(vm.runInContext('typeof PROYECTOS_HEADERS', ctx), 'undefined');
  assert.equal(vm.runInContext('typeof SHEET_PROYECTOS', ctx), 'undefined');
  for (const forbidden of ['valencia_m10_10', 'energia_m10_10', 'energia_0_10', 'cansancio_0_10', 'lab_desgaste_0_10', 'descanso_0_10', 'coact_dispersion_m']) {
    assert.ok(!gsFichas.includes(forbidden), `Cabecera obsoleta presente: ${forbidden}`);
  }

  const callGet = (params) => JSON.parse(ctx.doGet({ parameter: { token: 'secret-123', ...params } }).getContent());
  const callPost = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ token: 'secret-123', ...body }) } }).getContent());

  // 1. upsertDay -> escribe Capa 1 (Backup_Raw) y Capa 3 (Telemetría con raw_file_id)
  const sampleRaw = { schema_version: '4.0', fecha_iso: '2026-12-27', bloques_tiempo: [], habitos_dia: {}, registros_habito: {}, registros_emocionales: [] };
  const upRes = callPost({
    action: 'upsertDay',
    fecha_iso: '2026-12-27',
    daily_row: { fecha_iso: '2026-12-27', schema_version: '4.0', habitos_hechos_n: 0 },
    atomic_events: [{ id_evento: 'ev1', fecha_iso: '2026-12-27', timestamp_iso: '2026-12-27T10:00:00Z', origen: 'bloque', entidad_id: 'b1', variable: 'x', valor: 1, meta: '' }],
    raw_state: sampleRaw
  });
  assert.equal(upRes.ok, true);
  assert.equal(upRes.raw_saved, true);
  assert.equal(upRes.raw_file_id, 'fid_2026-12-27.json');
  assert.ok(rawRoot._folders.get('2026')._folders.get('12')._files.has('2026-12-27.json'));
  const rawFidCol = gsFichas.indexOf('raw_file_id');
  assert.equal(telemetrySs.getSheetByName('Fichas_Diarias')._data()[1][rawFidCol], 'fid_2026-12-27.json');
  assert.equal(planSs.getSheetByName('Config_Habitos'), null);
  assert.equal(planSs.getSheetByName('Config_Plantillas'), null);

  // 1b. saveHabitsCfg (23), saveTemplatesCfg (7), saveCalendarCfg, saveCommitmentsCfg, saveCoactivitiesCfg
  const habRes = callPost({ action: 'saveHabitsCfg', habits_cfg: [{ id: 'ducha', icono: '🚿', nombre: 'Ducha', rol: 'accion', modo: 'cuidado' }] });
  const tplRes = callPost({ action: 'saveTemplatesCfg', templates_cfg: [{ id: 'episodio_vivo', icono: '⚡', nombre: 'Episodio', rol: 'episodio', estado_vida: 'activo', emociones_prioritarias: ['Atasco', 'Agobio'] }] });
  assert.equal(habRes.ok, true); assert.equal(tplRes.ok, true);
  assert.equal(callPost({ action: 'saveCalendarCfg', calendar_cfg: { patron_semanal: {}, excepciones: { '2027-01-01': { laborable: false } } } }).ok, true);
  assert.equal(callPost({ action: 'saveCommitmentsCfg', commitments_cfg: [{ id: 'c1', nombre: 'Gym' }] }).ok, true);
  assert.equal(callPost({ action: 'saveCoactivitiesCfg', coactivities_cfg: { por_modo: { foco: ['audio_fondo'] } } }).ok, true);
  const cfgFiles = rawRoot._folders.get('config')._files;
  for (const fn of ['habitos.json', 'plantillas.json', 'calendario_laboral.json', 'compromisos_recurrentes.json', 'coactividades_permitidas.json']) {
    assert.ok(cfgFiles.has(fn), `Falta config ${fn}`);
  }
  assert.equal(planSs.getSheetByName('Config_Habitos')._data()[0].length, 23);
  assert.equal(planSs.getSheetByName('Config_Plantillas')._data()[0].length, 7);
  assert.equal(planSs.getSheetByName('Config_Plantillas')._data()[1][5], 'Atasco,Agobio');

  // 1c. mutatePendientes 27 cols A:AA
  const mutRes = callPost({
    action: 'mutatePendientes',
    mutations: [
      { op: 'create', local_id: 'loc_root', payload: { titulo: 'Vaciado inicial', estado: 'hoy', icono: '🧭', area: 'Sistemas', estimado_m: 60 } },
      { op: 'create', local_id: 'loc_child1', payload: { titulo: 'Cribado Keep', estado: 'semana', proyecto: 'loc_root', modo_sugerido: 'foco', entorno: 'movil', peso: 'medio' } },
      { op: 'create', local_id: 'loc_child2', payload: { titulo: 'Limpiar notas', estado: 'activa', padre_id: 'loc_root', prioridad: '' } },
      { op: 'create', local_id: 'loc_child3', payload: { titulo: 'Hija hereda', estado: 'activa', padre_id: 'loc_root', importancia: '' } },
      { op: 'update', id: 'loc_child2', payload: { entorno: 'pc', modo_sugerido: 'gestion', importancia: 'P4', estimado_m: 25 } },
      { op: 'complete', id: 'loc_child1' }
    ]
  });
  assert.equal(mutRes.ok, true); assert.equal(mutRes.applied, 6); assert.equal(mutRes.id_map.loc_root, 'P-001');
  const rootTask = mutRes.pendientes.find((t) => t.id === 'P-001');
  const child2 = mutRes.pendientes.find((t) => t.id === 'P-003');
  const child3 = mutRes.pendientes.find((t) => t.id === 'P-004');
  assert.equal(rootTask.estado, 'activa'); assert.equal(rootTask.importancia, 3); assert.equal(rootTask.estimado_m, 60);
  assert.equal(child2.padre_id, 'P-001'); assert.equal(child2.importancia, 4); assert.equal(child2.estimado_m, 25);
  assert.equal(child3.importancia, ''); assert.equal(child2.modo_vinculado, 'gestion'); assert.equal(child2.entorno, 'pc');
  const hechasData = planSs.getSheetByName('Hechas')._data();
  assert.equal(hechasData[0].length, 27); assert.equal(hechasData[1][0], 'P-002');
  assert.equal(hechasData[1][2], 'hecha'); assert.equal(hechasData[1][11], 35);
  assert.equal(hechasData[1][23], 0); assert.equal(hechasData[1][24], 0);
  planSs.getSheetByName('Hechas').appendRow(['P-099', 'Descartada', 'descartada', 2, 'P-001', '', '', '', '', '', '', '', '', '', 0, 0, '', '', '', '', 0, 0, '', 0, 0, '', '']);
  assert.deepEqual(mutRes.hechas_por_padre, { 'P-001': 1 });
  assert.ok(planSs.getSheetByName('Log_Pendientes')._data().length >= 5);

  const pendGet = callGet({ action: 'getPendientes' });
  assert.equal(pendGet.ok, true); assert.deepEqual(pendGet.hechas_por_padre, { 'P-001': 1 });
  assert.ok(Array.isArray(pendGet.hechas_recientes));

  // 2. Fallback PENDIENTES_SHEET_ID + getBootstrap devuelve configs modulares y raw_state desde Backup_Raw
  props.delete('PLANIFICACION_SHEET_ID'); props.set('PENDIENTES_SHEET_ID', 'sheet-legacy');
  const boot = callGet({ action: 'getBootstrap', fecha_iso: '2026-12-27' });
  assert.equal(boot.ok, true); assert.equal(boot.found, true);
  assert.equal(boot.raw_state.schema_version, '4.0');
  assert.deepEqual(boot.templates_cfg[0].emociones_prioritarias, ['Atasco', 'Agobio']);
  assert.equal(boot.calendar_cfg.excepciones['2027-01-01'].laborable, false);
  assert.equal(boot.commitments_cfg[0].id, 'c1');
  assert.deepEqual(boot.coactivities_cfg.por_modo.foco, ['audio_fondo']);
  assert.ok(Array.isArray(boot.hechas_recientes));
  props.set('PLANIFICACION_SHEET_ID', 'sheet-plan');

  // 3. getAllRawDays + rebuildTelemetry
  const novFolder = rawRoot.getFoldersByName('2026').next().createFolder('11');
  novFolder.createFile('2026-11-30.json', JSON.stringify({ fecha_iso: '2026-11-30', bloques_tiempo: [] }));
  const allRaw = callGet({ action: 'getAllRawDays' });
  assert.equal(allRaw.ok, true); assert.deepEqual(allRaw.raw_days.map((d) => d.fecha_iso), ['2026-11-30', '2026-12-27']);

  const planTplBefore = JSON.stringify(planSs.getSheetByName('Config_Plantillas')._data());
  const reb = callPost({
    action: 'rebuildTelemetry', fichas_headers: gsFichas,
    fichas_rows: [gsFichas.map((h) => (h === 'fecha_iso' ? '2026-12-27' : null))],
    eventos_headers: gsEvents, eventos_rows: [gsEvents.map((h) => (h === 'id_evento' ? 'ev_new' : null))],
    schema_snapshot: { schema_version: '4.0', days_count: 1 }
  });
  assert.equal(reb.ok, true); assert.equal(reb.fichas_rebuilt, 1); assert.equal(reb.eventos_rebuilt, 1);
  assert.equal(telemetrySs.getSheetByName('Eventos_Atomicos')._data()[1][0], 'ev_new');
  assert.ok(rawRoot._folders.get('config')._files.has('schema_actual.json'));
  assert.equal(JSON.stringify(planSs.getSheetByName('Config_Plantillas')._data()), planTplBefore);
}
