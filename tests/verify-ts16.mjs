/**
 * tests/verify-ts16.mjs — Suite de pruebas unitarias para TS-16 (Esquema de Tareas v3.3)
 */
import assert from 'node:assert/strict';
import {
  buildTaskTree, formatEstimadoM, normalizeTaskNode, parseEstimadoM, parseImportancia
} from '../js/utils/tasks.js';
import { applyPresetToTasks, DEFAULT_TASK_PRESETS, groupByPriorityBands } from '../js/catalogs/task-presets.js';

export function runTs16Tests() {
  // 1. parseImportancia: numérico puro 1..5, defensivo P1..P5, null para vacío o fuera de rango
  assert.equal(parseImportancia(5), 5);
  assert.equal(parseImportancia('1'), 1);
  assert.equal(parseImportancia('P4'), 4);
  assert.equal(parseImportancia('p2'), 2);
  assert.equal(parseImportancia(''), null);
  assert.equal(parseImportancia(null), null);
  assert.equal(parseImportancia(0), null);
  assert.equal(parseImportancia(6), null);

  // 2. parseEstimadoM + legacy micro/medio/profundo + formatEstimadoM
  assert.equal(parseEstimadoM('micro'), 15);
  assert.equal(parseEstimadoM('medio'), 35);
  assert.equal(parseEstimadoM('profundo'), 90);
  assert.equal(parseEstimadoM(45), 45);
  assert.equal(parseEstimadoM('120'), 120);
  assert.equal(parseEstimadoM(''), null);
  assert.equal(parseEstimadoM(0), null);
  assert.equal(parseEstimadoM(-10), null);

  assert.equal(formatEstimadoM(15), '15m');
  assert.equal(formatEstimadoM(60), '1h');
  assert.equal(formatEstimadoM(90), '1h 30m');
  assert.equal(formatEstimadoM(null), '');
  assert.equal(formatEstimadoM(0), '');

  // 3. normalizeTaskNode: importancia, estimado_m, fecha_propuesta, fecha_limite y fallbacks legacy
  const normCanon = normalizeTaskNode({
    id: 'P-100',
    titulo: 'Preparar demo',
    estado: 'inbox',
    importancia: 4,
    estimado_m: 45,
    fecha_propuesta: '2026-12-30T10:00:00Z',
    fecha_limite: '2027-01-05'
  });
  assert.equal(normCanon.importancia, 4);
  assert.equal(normCanon.estimado_m, 45);
  assert.equal(normCanon.fecha_propuesta, '2026-12-30');
  assert.equal(normCanon.fecha_limite, '2027-01-05');

  const normLegacy = normalizeTaskNode({
    id: 'P-101',
    titulo: 'Legada',
    estado: 'inbox',
    prioridad: 'P5',
    peso: 'profundo'
  });
  assert.equal(normLegacy.importancia, 5);
  assert.equal(normLegacy.estimado_m, 90);

  const normInboxNull = normalizeTaskNode({
    id: 'P-102',
    titulo: 'Idea sin estimar',
    estado: 'inbox',
    importancia: '',
    estimado_m: ''
  });
  assert.equal(normInboxNull.importancia, null);
  assert.equal(normInboxNull.estimado_m, null);

  // 4. Agregación bottom-up de estimado_m en padres, T_rest, herencia de importancia y es_archivo
  const tree = buildTaskTree([
    { id: 'P-001', titulo: 'Proyecto padre', estado: 'activa', importancia: 5, padre_id: 'ninguno', estimado_m: 999 },
    { id: 'P-002', titulo: 'Hija A', estado: 'activa', importancia: '', padre_id: 'P-001', estimado_m: 30, minutos_acumulados: 10 },
    { id: 'P-003', titulo: 'Hija B', estado: 'activa', importancia: '', padre_id: 'P-001', estimado_m: 45, minutos_acumulados: 60 },
    { id: 'P-004', titulo: 'Contenedor sin hijos est', estado: 'activa', importancia: '', padre_id: 'ninguno', estimado_m: 50 },
    { id: 'P-005', titulo: 'Hija sin est', estado: 'activa', importancia: '', padre_id: 'P-004', estimado_m: '' },
    { id: 'P-006', titulo: 'Raíz default', estado: 'inbox', importancia: '', padre_id: 'ninguno' },
    { id: 'P-007', titulo: 'Archivada', estado: 'pausa', importancia: 1, padre_id: 'ninguno' }
  ]);

  const parent = tree.byId.get('P-001');
  assert.equal(parent.estimado_m_efectivo, 75);
  assert.equal(parent.estimado_agregado, true);
  assert.equal(parent.tiempo_restante_m, 75);

  const childA = tree.byId.get('P-002');
  assert.equal(childA.importancia_efectiva, 5);
  assert.equal(childA.importancia_heredada, true);
  assert.equal(childA.estimado_agregado, false);
  assert.equal(childA.tiempo_restante_m, 20);

  const childB = tree.byId.get('P-003');
  assert.equal(childB.tiempo_restante_m, 0); // clamp >= 0

  const fallbackParent = tree.byId.get('P-004');
  assert.equal(fallbackParent.importancia_efectiva, 3); // raíz sin imp -> 3
  assert.equal(fallbackParent.estimado_m_efectivo, 50);
  assert.equal(fallbackParent.estimado_agregado, false);

  assert.equal(tree.byId.get('P-006').importancia_efectiva, 3);
  assert.equal(tree.byId.get('P-006').importancia_heredada, false);
  assert.equal(tree.byId.get('P-007').es_archivo, true);

  // 5. Bandas de importancia puramente numéricas (nunca P1-P5) y orden por estimado_m_efectivo
  const bands = groupByPriorityBands([parent, childA, fallbackParent]);
  assert.deepEqual(bands.map((b) => b.label), ['5', '3–4', '1–2']);
  assert.ok(bands.every((b) => !/P[1-5]/i.test(b.label)));

  const rafagas = DEFAULT_TASK_PRESETS.find((p) => p.id === 'rafagas');
  if (rafagas) {
    const res = applyPresetToTasks(tree, rafagas);
    assert.ok(Array.isArray(res));
  }
}
