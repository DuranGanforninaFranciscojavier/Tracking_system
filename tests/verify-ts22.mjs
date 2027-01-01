/**
 * tests/verify-ts22.mjs — Suite TS-22:
 * 27 cols A:AA, migración hablar, pasos_json en Hechas, tombstones pending_close_ids,
 * idempotencia complete + bloque_id, desbloqueo en cadena, W_friccion_com=7 y Calibración Predictiva v2.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  TASK_ENTORNOS, TASK_HEADERS_27, buildTaskTree, normalizeTaskNode, parsePasosJson
} from '../js/utils/tasks.js';
import { computeCalibrationSummary, computeTaskCalibration } from '../js/utils/calibration.js';
import { computeAttraction } from '../js/utils/oracle-layer2.js';
import { buildSchedulePlan } from '../js/utils/scheduler.js';
import { computeArchivoView, computeSalidasView, computeSofaView } from '../js/catalogs/task-views.js';
import {
  getPendingCloseIds, getRecentHechasCache, getTasksCache, setPendingCloseIds,
  setRecentHechasCache, setTasksCache, setTasksQueue
} from '../js/store.js';
import {
  ackPendingCloseIds, closeTask, consolidateBlockTasks, filterIncomingPendientes,
  migrateLegacyTasksExtOnce, reopenTask
} from '../js/task-gate.js';
import { getStorage, STORE_KEYS } from '../js/store-io.js';

function makeSheet(name) {
  let data = [], frozen = 0;
  const ensure = (r, c) => {
    while (data.length < r) data.push([]);
    for (let i = 0; i < data.length; i++) while (data[i].length < c) data[i].push('');
  };
  return {
    getName: () => name, getLastColumn: () => (data[0] ? data[0].length : 0), getLastRow: () => data.length,
    setFrozenRows: (n) => { frozen = n; }, getFrozenRows: () => frozen, appendRow: (row) => data.push(row.slice()),
    clearContents: () => { data = []; }, deleteRow: (r) => data.splice(r - 1, 1),
    getDataRange: () => ({ getValues: () => (data.length ? data.map((r) => r.slice()) : [['']]) }),
    getRange: (r, c, nr = 1, nc = 1) => ({
      getValues: () => { ensure(r + nr - 1, c + nc - 1); return Array.from({ length: nr }, (_, i) => data[r - 1 + i].slice(c - 1, c - 1 + nc)); },
      setValues: (m) => { ensure(r + m.length - 1, c + (m[0]?.length || 1) - 1); m.forEach((row, i) => row.forEach((v, j) => { data[r - 1 + i][c - 1 + j] = v; })); },
      setValue: (v) => { ensure(r, c); data[r - 1][c - 1] = v; }
    }),
    _data: () => data
  };
}

export function runTs22Tests() {
  // 1. Contrato 27 cols A:AA y limpieza de entorno (sin hablar)
  assert.equal(TASK_HEADERS_27.length, 27);
  assert.deepEqual([...TASK_ENTORNOS], ['movil', 'pc', 'casa', 'calle', 'coche']);
  const migHablar = normalizeTaskNode({ id: 'P-011', titulo: 'Llamar banco', estado: 'activa', entorno: 'hablar', estimado_m: 15 });
  assert.equal(migHablar.entorno, 'movil');
  assert.equal(migHablar.friccion_comunicacion, 1);

  // 2. Migración única de ts_v3_tasks_ext y eliminación de la clave
  setTasksCache([{ id: 'P-901', titulo: 'Tarea migrada', estado: 'activa', entorno: 'pc', estimado_m: 60 }]);
  setTasksQueue([]);
  getStorage().setItem(STORE_KEYS.LEGACY_TASKS_EXT, JSON.stringify({
    'P-901': { estimado_inicial_m: 60, restante_manual_m: 22, dependencias_ids: ['P-900'], pasos: [{ texto: 'Paso A', minutos_m: 22, hecho: false }] }
  }));
  const migRes = migrateLegacyTasksExtOnce();
  assert.equal(migRes.migrated, 1);
  assert.equal(getStorage().getItem(STORE_KEYS.LEGACY_TASKS_EXT), null);
  const migratedTask = getTasksCache().find((t) => t.id === 'P-901');
  assert.equal(migratedTask.estimado_inicial_m, 60);
  assert.equal(migratedTask.restante_vivo_m, 22);
  assert.deepEqual(migratedTask.dependencias_ids, ['P-900']);
  assert.equal(migratedTask.pasos[0].titulo, 'Paso A');
  assert.equal(migratedTask.pasos[0].estimado_m, 22);

  // 3. Cierre con pasos_json íntegro, tombstones pending_close_ids anti-resurrección, desbloqueo y reapertura 7d
  setPendingCloseIds([]);
  setRecentHechasCache([]);
  setTasksQueue([]);
  setTasksCache([
    { id: 'P-101', titulo: 'Tarea A', estado: 'activa', entorno: 'pc', estimado_m: 30, estimado_inicial_m: 30, restante_vivo_m: 30, minutos_acumulados: 10, pasos_json: JSON.stringify([{ titulo: 'Uno', estimado_m: 30, duracion_m: 10, hecha: false }]) },
    { id: 'P-102', titulo: 'Depende de A', estado: 'esperando', entorno: 'pc', estimado_m: 20, dependencias_ids: 'P-101', bloqueo: '' },
    { id: 'P-103', titulo: 'Depende A + externo', estado: 'esperando', entorno: 'pc', estimado_m: 20, dependencias_ids: 'P-101', bloqueo: 'Esperar SMS' }
  ]);
  // Consolidar 22m exactos -> 30 - 22 = 8m (almacenado al minuto exacto, sin forzar 15m)
  consolidateBlockTasks('blk_exact_1', [{ tarea_id: 'P-101', estado: 'avanzada', tiempo_m: 22 }], { immediateSync: false });
  assert.equal(getTasksCache().find((t) => t.id === 'P-101').restante_vivo_m, 8);
  assert.equal(getTasksCache().find((t) => t.id === 'P-101').minutos_acumulados, 32);
  // Repetir mismo bloque_id -> idempotente (no suma dos veces)
  const dupRes = consolidateBlockTasks('blk_exact_1', [{ tarea_id: 'P-101', estado: 'avanzada', tiempo_m: 22 }], { immediateSync: false });
  assert.equal(dupRes.duplicate, true);
  assert.equal(getTasksCache().find((t) => t.id === 'P-101').minutos_acumulados, 32);
  // Avanzar otros 10m -> teórico -2m -> suelo automático +15m y revisar_restante=1 (NO cierra automáticamente)
  consolidateBlockTasks('blk_floor_1', [{ tarea_id: 'P-101', estado: 'avanzada', tiempo_m: 10 }], { immediateSync: false });
  const aAfterFloor = getTasksCache().find((t) => t.id === 'P-101');
  assert.ok(aAfterFloor, 'Acumular minutos jamás cierra automáticamente');
  assert.equal(aAfterFloor.restante_vivo_m, 15);
  assert.equal(aAfterFloor.revisar_restante, 1);

  // Cerrar P-101 -> tombstone + pasos_json intacto + desbloquea P-102 (no P-103 por col M)
  const closedRes = closeTask('P-101', { cerrado_en: '2027-01-01', immediateSync: false });
  assert.equal(closedRes.ok, true);
  assert.ok(getPendingCloseIds().includes('P-101'));
  assert.deepEqual(closedRes.unblockedIds, ['P-102']);
  assert.equal(getTasksCache().find((t) => t.id === 'P-102').estado, 'activa');
  assert.equal(getTasksCache().find((t) => t.id === 'P-103').estado, 'esperando');
  const hSnap = getRecentHechasCache().find((h) => h.id === 'P-101');
  assert.equal(hSnap.restante_vivo_m, 0);
  assert.equal(hSnap.revisar_restante, 0);
  assert.equal(parsePasosJson(hSnap.pasos_json).length, 1, 'pasos_json se conserva íntegro en Hechas');

  // Recarga concurrente que todavía devuelve P-101 -> tombstone impide resurrección
  const filtered = filterIncomingPendientes([{ id: 'P-101', titulo: 'Zombie', estado: 'activa' }, { id: 'P-102', titulo: 'Viva', estado: 'activa' }]);
  assert.deepEqual(filtered.map((t) => t.id), ['P-102']);
  ackPendingCloseIds(['P-101']);
  assert.equal(getPendingCloseIds().includes('P-101'), false);

  // Reapertura acotada a 7 días
  const oldClosed = normalizeTaskNode({ id: 'P-099', titulo: 'Vieja', estado: 'hecha', cerrado_en: '2026-12-20' });
  setRecentHechasCache([hSnap, oldClosed]);
  assert.equal(reopenTask('P-099', { refDateIso: '2027-01-01', immediateSync: false }).ok, false);
  const reop = reopenTask('P-101', { refDateIso: '2027-01-01', immediateSync: false });
  assert.equal(reop.ok, true);
  assert.equal(getTasksCache().find((t) => t.id === 'P-101').estado, 'activa');
  assert.equal(parsePasosJson(getTasksCache().find((t) => t.id === 'P-101').pasos_json).length, 1);
  const arch = computeArchivoView(buildTaskTree(getTasksCache()), [hSnap, oldClosed], '2027-01-01');
  assert.deepEqual(arch.hechas_recientes.map((h) => h.id), ['P-101']);

  // 4. Planificacion.gs sandbox: paridad 27 cols, hablar migration, idempotencia, bloque_id y cadena
  const props = new Map([['PLANIFICACION_SHEET_ID', 'plan']]);
  const planSs = { s: new Map(), getSheetByName(n) { return this.s.get(n) || null; }, insertSheet(n) { const sh = makeSheet(n); this.s.set(n, sh); return sh; } };
  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) || null, setProperty: (k, v) => props.set(k, v) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => planSs, openById: () => planSs },
    cellOut_: (v) => (v == null ? '' : v),
    cellDateStr_: (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').trim()),
    getOrCreateSheet_: (ss, n, h) => {
      let sh = ss.getSheetByName(n);
      if (!sh) { sh = ss.insertSheet(n); sh.appendRow(h); }
      return { sheet: sh, headers: sh.getDataRange().getValues()[0].slice() };
    },
    rowToObj_: (h, r) => Object.fromEntries(h.map((k, i) => [k, r[i] == null ? '' : r[i]])),
    writeRawConfig_: () => ({ saved: true }),
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt
  };
  vm.createContext(ctx);
  new vm.Script(fs.readFileSync(path.resolve('apps-script/Planificacion.gs'), 'utf8')).runInContext(ctx);
  assert.deepEqual(Array.from(vm.runInContext('PENDIENTES_HEADERS', ctx)), [...TASK_HEADERS_27]);
  const pendSh = planSs.insertSheet('Pendientes');
  pendSh.appendRow([...TASK_HEADERS_27]);
  pendSh.appendRow(['P-021', 'Llamar taller', 'activa', 4, 'ninguno', '', '', '', 'gestion', 'hablar', 'Vehiculo', 15, '', '', 0, 0, '', '2027-01-01', '', '', 0, 0, 15, 15, 0, '', '[{"titulo":"Marcar","estimado_m":15,"duracion_m":0,"hecha":false}]']);
  pendSh.appendRow(['P-022', 'Ir taller', 'esperando', 3, 'ninguno', '', '', '', 'gestion', 'coche', 'Vehiculo', 30, '', '', 0, 0, '', '2027-01-01', '', '', 0, 0, 30, 30, 0, 'P-021', '']);
  const r1 = ctx.applyTaskMutations_([
    { op: 'consolidate_block', bloque_id: 'b_srv_1', entries: [{ tarea_id: 'P-021', estado: 'avanzada', tiempo_m: 15 }] },
    { op: 'consolidate_block', bloque_id: 'b_srv_1', entries: [{ tarea_id: 'P-021', estado: 'avanzada', tiempo_m: 15 }] },
    { op: 'complete', id: 'P-021', cerrado_en: '2027-01-01' },
    { op: 'complete', id: 'P-021', cerrado_en: '2027-01-01' }
  ]);
  assert.equal(planSs.getSheetByName('Hechas')._data().length, 2, 'Idempotencia: no debe duplicar filas en Hechas');
  const hRow = planSs.getSheetByName('Hechas')._data()[1];
  assert.equal(hRow[9], 'movil', 'hablar migrado a movil');
  assert.equal(hRow[15], 15, 'bloque_id impide doble suma en minutos_acumulados');
  assert.equal(hRow[21], 1, 'hablar migrado activa friccion_comunicacion=1');
  assert.equal(hRow[23], 0, 'restante_vivo_m=0 en Hechas');
  assert.ok(String(hRow[26]).includes('Marcar'), 'pasos_json íntegro en Hechas');
  assert.equal(r1.pendientes.find((t) => t.id === 'P-022').estado, 'activa', 'Desbloqueo en cadena en servidor');

  // 5. Capa 2: W_friccion_com = 7 sin puentear entornos incompatibles y compromiso_terceros = 0 impacto
  const sameEnvFric = computeAttraction({ entorno: 'movil', modo: 'gestion', friccion_comunicacion: 1 }, { entorno: 'movil', modo: 'gestion', friccion_comunicacion: 1, indice_simple: 3, dur_eff: 30 });
  const sameEnvNoFric = computeAttraction({ entorno: 'movil', modo: 'gestion', friccion_comunicacion: 1 }, { entorno: 'movil', modo: 'gestion', friccion_comunicacion: 0, indice_simple: 3, dur_eff: 30 });
  assert.equal(sameEnvFric.w_friccion_com, 7);
  assert.ok(sameEnvFric.atraccion - sameEnvNoFric.atraccion === 7);
  assert.equal(computeAttraction({ entorno: 'calle', modo: 'gestion', friccion_comunicacion: 1 }, { entorno: 'pc', modo: 'gestion', friccion_comunicacion: 1, indice_simple: 5, dur_eff: 20 }).atraccion, 0);
  const compTree = buildTaskTree([
    { id: 'P-T1', titulo: 'Propia', estado: 'activa', importancia: 3, entorno: 'pc', modo_vinculado: 'gestion', estimado_m: 30, compromiso_terceros: 0 },
    { id: 'P-T2', titulo: 'Terceros', estado: 'activa', importancia: 3, entorno: 'pc', modo_vinculado: 'gestion', estimado_m: 30, compromiso_terceros: 1 }
  ]);
  const compPlan = buildSchedulePlan(compTree, { refDateIso: '2027-01-01', dayRecords: [] });
  assert.equal(compPlan.by_id.get('P-T1').score_c1, compPlan.by_id.get('P-T2').score_c1);

  // Vistas Sofá (movil + toggle 📞) y Salidas (coche/calle)
  const vTree = buildTaskTree([
    { id: 'P-S1', titulo: 'Móvil limpia', estado: 'activa', entorno: 'movil', estimado_m: 15, friccion_comunicacion: 0 },
    { id: 'P-S2', titulo: 'Móvil llamada', estado: 'activa', entorno: 'movil', estimado_m: 15, friccion_comunicacion: 1 },
    { id: 'P-S3', titulo: 'Calle recado', estado: 'activa', entorno: 'calle', estimado_m: 15 }
  ]);
  assert.equal(computeSofaView(vTree, compPlan.by_id, 'indice_simple', { hideFriccionCom: false }).total, 2);
  assert.equal(computeSofaView(vTree, compPlan.by_id, 'indice_simple', { hideFriccionCom: true }).total, 1);
  assert.deepEqual(computeSalidasView(vTree, compPlan.by_id).groups.map((g) => g.id), ['calle']);

  // 6. Calibración Predictiva v2 (banda muerta ±15m, ponderada por duración, 0 monedas)
  assert.equal(computeTaskCalibration(15, 30).precision_pct, 100);
  assert.equal(computeTaskCalibration(30, 45).precision_pct, 100);
  assert.equal(computeTaskCalibration(60, 90).precision_pct, 83.33);
  assert.equal(computeTaskCalibration(70, 30).precision_pct, 64.29);
  const sum = computeCalibrationSummary([
    { id: 'C1', modo_efectivo: 'foco', estimado_inicial_m: 15, minutos_acumulados: 30 },
    { id: 'C2', modo_efectivo: 'foco', estimado_inicial_m: 60, minutos_acumulados: 90 }
  ]);
  assert.equal(sum.precision_global_pct, 87.5); // 1 - (0+15)/(30+90)
  assert.equal(sum.coins_awarded, 0);

  // 7. Editor limpio sin siguiente_paso_5m ni tablas HTML
  const edSrc = fs.readFileSync(path.resolve('js/ui/task-editor.js'), 'utf8');
  assert.equal(/siguiente_paso_5m/.test(edSrc.replace(/\/\*[\s\S]*?\*\//g, '')), false);
  assert.equal(/<table\b|el\('table'/i.test(edSrc), false);
  setTasksCache([]); setTasksQueue([]); setRecentHechasCache([]); setPendingCloseIds([]);
}
