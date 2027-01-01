/**
 * tests/verify-ts17.mjs — Suite de pruebas para TS-17 (Vistas 2+4, Explorador, Regla Inbox, Mapa y Archivo)
 */
import assert from 'node:assert/strict';
import {
  ALL_TASK_VIEWS,
  DEFAULT_EXPLORER_WAGONS,
  PRIMARY_TASK_VIEWS,
  SECONDARY_TASK_VIEWS,
  computeAhoraView,
  computeArchivoView,
  computeExplorerStep,
  computeMapaView,
  computeSalidasView,
  computeSofaView,
  getEstimadoBucketId,
  groupByImportanceBands,
  reorderExplorerWagons
} from '../js/catalogs/task-views.js';
import { buildSchedulePlan } from '../js/utils/scheduler.js';
import { buildTaskTree } from '../js/utils/tasks.js';
import {
  exportFullBackup, getActiveTaskView, getExplorerWagons,
  importFullBackup, saveExplorerWagons, setActiveTaskView
} from '../js/store.js';

export function runTs17Tests() {
  // 1. Catálogo 2+4 y descripciones ⓘ obligatorias
  assert.deepEqual(PRIMARY_TASK_VIEWS.map((v) => v.id), ['ahora', 'explorar']);
  assert.deepEqual(SECONDARY_TASK_VIEWS.map((v) => v.id), ['sofa', 'salidas', 'mapa', 'archivo']);
  assert.equal(ALL_TASK_VIEWS.length, 6);
  assert.ok(ALL_TASK_VIEWS.every((v) => typeof v.descripcion === 'string' && v.descripcion.length >= 15));
  assert.ok(!ALL_TASK_VIEWS.some((v) => v.id === 'remate' || v.id === 'inbox'));

  // 2. Cortes exactos de estimado_m (<20, 20–50, 51–90, >90) y bandas de importancia
  assert.equal(getEstimadoBucketId(19), 'rapidas');
  assert.equal(getEstimadoBucketId(20), 'medio');
  assert.equal(getEstimadoBucketId(50), 'medio');
  assert.equal(getEstimadoBucketId(51), 'largo');
  assert.equal(getEstimadoBucketId(90), 'largo');
  assert.equal(getEstimadoBucketId(91), 'grandes');
  assert.equal(getEstimadoBucketId(null), null);

  const tasks = [
    // Proyecto con subtarea (debe aparecer en Mapa)
    { id: 'P-1', titulo: 'Proyecto Padre', estado: 'activa', importancia: 5, padre_id: 'ninguno', modo_vinculado: 'foco', area: 'Trabajo', icono: '📐' },
    { id: 'P-2', titulo: 'Subtarea PC', estado: 'activa', importancia: '', padre_id: 'P-1', entorno: 'pc', estimado_m: 60, fecha_limite: '2026-12-29' },
    // Tareas sueltas (NO deben aparecer como raíz en Mapa)
    { id: 'P-3', titulo: 'Llamar banco', estado: 'activa', importancia: 4, padre_id: 'ninguno', modo_vinculado: 'gestion', entorno: 'hablar', area: 'Finanzas', estimado_m: 15 },
    { id: 'P-4', titulo: 'Inbox completa sofá', estado: 'inbox', importancia: 3, padre_id: 'ninguno', modo_vinculado: 'gestion', entorno: 'movil', area: 'Sistemas', estimado_m: 35 },
    { id: 'P-5', titulo: 'Inbox móvil sin tiempo', estado: 'inbox', importancia: 3, padre_id: 'ninguno', modo_vinculado: 'gestion', entorno: 'movil', estimado_m: '' },
    { id: 'P-6', titulo: 'Inbox sin entorno', estado: 'inbox', importancia: 4, padre_id: 'ninguno', modo_vinculado: 'foco', entorno: '', estimado_m: 40 },
    { id: 'P-7', titulo: 'Recado coche sin tiempo', estado: 'inbox', importancia: 3, padre_id: 'ninguno', modo_vinculado: 'gestion', entorno: 'coche', estimado_m: '' },
    { id: 'P-8', titulo: 'Recado calle listo', estado: 'activa', importancia: 4, padre_id: 'ninguno', modo_vinculado: 'gestion', entorno: 'calle', estimado_m: 25 },
    { id: 'P-9', titulo: 'Esperando taller', estado: 'esperando', importancia: 3, padre_id: 'ninguno', bloqueo: 'Respuesta mecánico', estimado_m: 30 },
    { id: 'P-10', titulo: 'Nevera idea', estado: 'pausa', importancia: 1, padre_id: 'ninguno' },
    { id: 'P-11', titulo: 'Pausa alta', estado: 'pausa', importancia: 3, padre_id: 'ninguno' }
  ];

  const tree = buildTaskTree(tasks, { 'P-1': 1 });
  const schedule = buildSchedulePlan(tree, { refDateIso: '2026-12-29' });

  // 3. Regla Universal Inbox en Ahora: sin tiempo o sin entorno -> missing; inbox completa -> mezclada en ready
  const ahora = computeAhoraView(tree, schedule.by_id);
  const missIds = ahora.missing.map((m) => m.node.id);
  assert.ok(missIds.includes('P-5') && missIds.includes('P-6') && missIds.includes('P-7'));
  assert.ok(ahora.missing.find((m) => m.node.id === 'P-6').missingFields.includes('entorno'));
  assert.ok(ahora.ready.some((n) => n.id === 'P-4' && n.estado === 'inbox'));
  assert.ok(ahora.ready.some((n) => n.id === 'P-2'));

  // 4. Frontera contexto en Sofá (movil; P-3 migrada desde hablar -> movil + friccion_com=1) y 4 tramos de duración
  const sofa = computeSofaView(tree, schedule.by_id, 'orden_plan');
  assert.deepEqual(sofa.missing.map((m) => m.node.id), ['P-5']);
  assert.deepEqual(sofa.groups.map((g) => g.id), ['rapidas', 'medio']);
  assert.equal(sofa.groups[0].items[0].id, 'P-3');
  assert.equal(sofa.groups[0].items[0].friccion_comunicacion, 1);
  assert.equal(sofa.groups[1].items[0].id, 'P-4');
  const sofaNoFric = computeSofaView(tree, schedule.by_id, 'orden_plan', { hideFriccionCom: true });
  assert.deepEqual(sofaNoFric.groups.map((g) => g.id), ['medio']);

  // 5. Frontera contexto en Salidas (coche/calle sin hablar)
  const salidas = computeSalidasView(tree, schedule.by_id);
  assert.deepEqual(salidas.missing.map((m) => m.node.id), ['P-7']);
  assert.deepEqual(salidas.groups.map((g) => g.id), ['calle']);

  // 6. Mapa: solo padres con hijos (P-1), excluye tareas atómicas sueltas
  const mapa = computeMapaView(tree);
  assert.deepEqual(mapa.roots.map((r) => r.id), ['P-1']);
  assert.equal(mapa.roots[0].progreso_pct, 50);

  // 7. Archivo: Esperando + Pausa (diferenciando Nevera es_archivo)
  const archivo = computeArchivoView(tree);
  assert.deepEqual(archivo.esperando.map((n) => n.id), ['P-9']);
  assert.equal(archivo.pausa.length, 2);
  assert.ok(archivo.pausa.some((n) => n.id === 'P-10' && n.es_archivo === true));
  assert.ok(archivo.pausa.some((n) => n.id === 'P-11' && n.es_archivo === false));

  // 8. Explorador: reordenación de vagones + persistencia + drill-down + bandas importancia
  const reordered = reorderExplorerWagons(DEFAULT_EXPLORER_WAGONS, 2, 0);
  assert.equal(reordered[0], 'estimado_m');
  saveExplorerWagons(reordered);
  assert.equal(getExplorerWagons()[0], 'estimado_m');
  setActiveTaskView('explorar');
  assert.equal(getActiveTaskView(), 'explorar');

  const bk = exportFullBackup();
  assert.equal(bk.explorer_wagons[0], 'estimado_m');
  saveExplorerWagons(DEFAULT_EXPLORER_WAGONS);
  importFullBackup(bk);
  assert.equal(getExplorerWagons()[0], 'estimado_m');
  saveExplorerWagons(DEFAULT_EXPLORER_WAGONS);
  setActiveTaskView('ahora');

  const step1 = computeExplorerStep(tree, { wagons: DEFAULT_EXPLORER_WAGONS, breadcrumbs: [], order: 'importancia' });
  assert.equal(step1.activeWagon, 'entorno');
  assert.ok(step1.missing.some((m) => m.node.id === 'P-6')); // sin entorno
  assert.ok(step1.groups.some((g) => g.id === 'movil'));

  const step2 = computeExplorerStep(tree, {
    wagons: DEFAULT_EXPLORER_WAGONS,
    breadcrumbs: [{ wagon: 'entorno', value: 'movil', label: '📱 Móvil' }],
    order: 'orden_plan',
    scheduleMap: schedule.by_id
  });
  assert.equal(step2.activeWagon, 'modo');
  assert.deepEqual(step2.missing.map((m) => m.node.id), ['P-5']); // orden_plan exige estimado_m
  assert.deepEqual(step2.ready.map((n) => n.id), ['P-3', 'P-4']);

  const bands = groupByImportanceBands(ahora.ready);
  assert.deepEqual(bands.map((b) => b.label), ['5', '3–4', '1–2']);
  assert.equal(bands[0].fixed, true);
  assert.equal(bands[1].defaultOpen, true);
  assert.equal(bands[2].defaultOpen, false);
}
