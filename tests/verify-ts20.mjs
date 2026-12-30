/**
 * tests/verify-ts20.mjs — Suite TS-20 (Bloques de Acción en Ahora, Índice Simple en vistas alternativas y micro-pasos)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXPLORER_ORDERS,
  computeAhoraView,
  computeExplorerStep,
  computeSalidasView,
  computeSofaView
} from '../js/catalogs/task-views.js';
import { computeTaskTimeState } from '../js/utils/oracle-clock.js';
import { buildAhoraBlocksModel, buildSchedulePlan } from '../js/utils/scheduler.js';
import { buildTaskTree } from '../js/utils/tasks.js';
import { getTaskExt, saveTaskExt } from '../js/store.js';

export function runTs20Tests() {
  // 1. EXPLORER_ORDERS conecta indice_simple primero junto a Importancia y Estimación
  assert.deepEqual(EXPLORER_ORDERS.map((o) => o.id), ['indice_simple', 'importancia', 'estimado_asc']);
  assert.deepEqual(EXPLORER_ORDERS.map((o) => o.label), ['Índice', 'Importancia', 'Estimación']);

  // 2. buildAhoraBlocksModel: Ancla dura vs valor, arrastre con motivo, cero duplicados Inbox y unplaced
  const tasks = [
    { id: 'P-401', titulo: 'Ancla dura PC', estado: 'activa', importancia: 4, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 60, fecha_limite: '2026-12-30' },
    { id: 'P-402', titulo: 'Arrastre compatible', estado: 'activa', importancia: 3, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 30 },
    { id: 'P-403', titulo: 'Calle valor', estado: 'activa', importancia: 2, modo_vinculado: 'gestion', entorno: 'calle', estimado_m: 25 },
    { id: 'P-404', titulo: 'Inbox sin tiempo', estado: 'inbox', importancia: 5, modo_vinculado: 'foco', entorno: 'pc', estimado_m: '' },
    { id: 'P-405', titulo: 'Móvil sin fecha', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'movil', estimado_m: 20 },
    { id: 'P-406', titulo: 'Móvil urgente', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'movil', estimado_m: 20, fecha_limite: '2026-12-30' },
    { id: 'P-407', titulo: 'Coche sin fecha', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'coche', estimado_m: 20 },
    { id: 'P-408', titulo: 'Coche urgente', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'coche', estimado_m: 20, fecha_limite: '2026-12-30' }
  ];
  const tree = buildTaskTree(tasks);
  const schedule = buildSchedulePlan(tree, { refDateIso: '2026-12-30', dayRecords: [] });
  const ahora = computeAhoraView(tree, schedule.by_id);

  const model = buildAhoraBlocksModel(schedule, ahora.ready);
  assert.ok(model.days.length >= 1);
  assert.ok(model.total_blocks >= 1);
  const allPlacedIds = model.days.flatMap((d) => d.blocks.flatMap((b) => [b.anchor.id, ...b.dragged.map((x) => x.node.id)]));
  assert.ok(!allPlacedIds.includes('P-404'), 'No debe duplicar tareas que están en el aviso naranja Inbox');
  assert.equal(allPlacedIds.length + model.unplaced.length, ahora.ready.length);

  const hardBlock = model.days.flatMap((d) => d.blocks).find((b) => b.anchor.id === 'P-401');
  assert.ok(hardBlock);
  assert.equal(hardBlock.tipo_ancla, 'dura');
  const dragged402 = hardBlock.dragged.find((x) => x.node.id === 'P-402');
  assert.ok(dragged402, 'P-402 (pc/foco) debe ser arrastrada por el ancla dura P-401');
  assert.equal(dragged402.reason, 'entorno + modo');

  // unplaced recoge tareas ready no presentes en plan_dias
  const unplacedModel = buildAhoraBlocksModel({ plan_dias: [], compresion_activa: true, riesgo_plazo: true, by_id: new Map() }, ahora.ready);
  assert.equal(unplacedModel.unplaced.length, ahora.ready.length);
  assert.equal(unplacedModel.compresion_activa, true);
  assert.equal(unplacedModel.riesgo_plazo, true);

  // 3. Vistas alternativas ordenan por indice_simple por defecto (urgente antes que igual imp sin plazo)
  const sofa = computeSofaView(tree, schedule.by_id);
  assert.equal(sofa.groups[0].id, 'medio');
  assert.equal(sofa.groups[0].items[0].id, 'P-406');
  assert.equal(sofa.groups[0].items[1].id, 'P-405');

  const salidas = computeSalidasView(tree, schedule.by_id);
  const cocheGrp = salidas.groups.find((g) => g.id === 'coche');
  assert.equal(cocheGrp.items[0].id, 'P-408');
  assert.equal(cocheGrp.items[1].id, 'P-407');

  const salidasByEst = computeSalidasView(tree, schedule.by_id, 'estimado_asc');
  assert.ok(salidasByEst.groups.length >= 1);

  const expStep = computeExplorerStep(tree, {
    wagons: ['entorno', 'modo', 'estimado_m', 'importancia', 'area'],
    breadcrumbs: [],
    scheduleMap: schedule.by_id
  });
  assert.ok(expStep.missing.some((m) => m.node.id === 'P-404'), 'indice_simple exige estimado_m en Regla Universal Inbox');
  const pcGrp = expStep.groups.find((g) => g.id === 'pc');
  assert.equal(pcGrp.items[0].id, 'P-401');

  // 4. Micro-pasos en ts_v3_tasks_ext actualizan restante_vivo_m y duracion_efectiva_m sin alterar estimado_inicial_m
  saveTaskExt('P-401', {
    usa_pasos: true,
    estimado_inicial_m: 60,
    suma_pasos_inicial_m: 60,
    pasos: [
      { texto: 'Preparar esquema', minutos_m: 20, hecho: true },
      { texto: 'Implementar núcleo', minutos_m: 40, hecho: false }
    ],
    suma_pasos_pendientes_m: 40
  });
  const ext = getTaskExt('P-401');
  const ts = computeTaskTimeState({ id: 'P-401', estimado_m: 60, minutos_acumulados: 20 }, ext);
  assert.equal(ts.estimado_inicial_m, 60);
  assert.equal(ts.restante_vivo_m, 40);
  assert.ok(Math.abs(ts.duracion_efectiva_m - 49.2) < 0.01);
  saveTaskExt('P-401', { usa_pasos: false, pasos: [], suma_pasos_inicial_m: 0, suma_pasos_pendientes_m: 0 });

  // 5. Guardia anti-tablas HTML y anti-códigos internos visibles en UI de Bloques y Filas
  const blockListSrc = fs.readFileSync(path.resolve('js/ui/action-block-list.js'), 'utf8');
  const taskRowSrc = fs.readFileSync(path.resolve('js/ui/task-row.js'), 'utf8');
  assert.equal(/<table\b|el\('table'/i.test(blockListSrc), false, 'action-block-list.js no debe usar tablas HTML');
  assert.equal(/<table\b|el\('table'/i.test(taskRowSrc), false, 'task-row.js no debe usar tablas HTML');
  assert.equal(/blk\.id/.test(blockListSrc), false, 'action-block-list.js no debe exponer IDs blk_r2_*');
  assert.equal(/textContent:\s*(?:node\.id|sched\.hereda_plazo_de)/.test(taskRowSrc), false, 'task-row.js no debe renderizar IDs internos');
}
