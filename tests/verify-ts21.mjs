/**
 * tests/verify-ts21.mjs — Suite TS-21 (Cohesión dura por entorno, elevación 1 paso, freno suave y Salto de Ancla ⚓)
 */
import assert from 'node:assert/strict';
import {
  canElevateEnvironment,
  computeAttraction,
  orderBlockEntriesDeterministically
} from '../js/utils/oracle-layer2.js';
import { buildAhoraBlocksModel, buildSchedulePlan } from '../js/utils/scheduler.js';
import { computeAhoraView } from '../js/catalogs/task-views.js';
import { buildTaskTree } from '../js/utils/tasks.js';

export function runTs21Tests() {
  // (a) Cohesión dura por entorno: entornos incompatibles nunca se mezclan solo por compartir modo
  assert.equal(computeAttraction({ entorno: 'hablar', modo: 'gestion' }, { entorno: 'pc', modo: 'gestion', indice_simple: 5, dur_eff: 30 }).atraccion, 0);
  assert.equal(computeAttraction({ entorno: 'calle', modo: 'gestion' }, { entorno: 'movil', modo: 'gestion', indice_simple: 5, dur_eff: 20 }).atraccion, 0);
  assert.equal(computeAttraction({ entorno: 'casa', modo: 'cuidado' }, { entorno: 'hablar', modo: 'cuidado', indice_simple: 5, dur_eff: 20 }).atraccion, 0);

  const isoTree = buildTaskTree([
    { id: 'P-601', titulo: 'Llamar seguro', estado: 'activa', importancia: 4, modo_vinculado: 'gestion', entorno: 'hablar', estimado_m: 15, fecha_limite: '2026-12-31' },
    { id: 'P-602', titulo: 'Recoger paquete', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'calle', estimado_m: 20 },
    { id: 'P-603', titulo: 'Revisar factura PC', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'pc', estimado_m: 30 },
    { id: 'P-604', titulo: 'Ordenar mesa casa', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'casa', estimado_m: 20 }
  ]);
  const isoPlan = buildSchedulePlan(isoTree, { refDateIso: '2026-12-31', dayRecords: [] });
  assert.equal(isoPlan.bloques_accion.length, 4, 'hablar, calle, pc y casa deben formar 4 bloques separados aunque compartan modo gestion');

  // (b) Freno suave en Atracción + Nivel_total: Imp 4 de 35m con fecha adelanta a Imp 2 de 15m sin fecha
  const atrImp4Date = computeAttraction(
    { entorno: 'pc', modo: 'gestion' },
    { entorno: 'pc', modo: 'gestion', indice_simple: 6.5, dur_eff: 35 * 1.23 }
  );
  const atrImp2NoDate = computeAttraction(
    { entorno: 'pc', modo: 'gestion' },
    { entorno: 'pc', modo: 'gestion', indice_simple: 2.0, dur_eff: 15 * 1.23 }
  );
  assert.ok(atrImp4Date.atraccion > atrImp2NoDate.atraccion, `Imp 4 35m con fecha (${atrImp4Date.atraccion_2}) debe superar a Imp 2 15m sin fecha (${atrImp2NoDate.atraccion_2})`);

  const atrDict = computeAttraction(
    { entorno: 'pc', modo: 'foco' },
    { entorno: 'pc', modo: 'foco', indice_simple: 6.03139, dur_eff: 55.35 }
  );
  assert.equal(atrDict.empuje_nivel_2, 7.55);
  assert.equal(atrDict.atraccion_2, 17.10);

  // (c) Elevación de contenedor en 1 paso (movil->pc, calle->coche) con mismo modo + Salto de Ancla; bloqueo en otro modo
  assert.equal(canElevateEnvironment('movil', 'pc', 'gestion', 'gestion'), true);
  assert.equal(canElevateEnvironment('movil', 'pc', 'gestion', 'foco'), false);
  assert.equal(canElevateEnvironment('calle', 'coche', 'gestion', 'gestion'), true);
  assert.equal(canElevateEnvironment('calle', 'coche', 'gestion', 'cuidado'), false);

  const elevTree = buildTaskTree([
    { id: 'P-611', titulo: 'Enviar resguardo móvil', estado: 'activa', importancia: 4, modo_vinculado: 'gestion', entorno: 'movil', estimado_m: 20, fecha_limite: '2026-12-31' },
    { id: 'P-612', titulo: 'Subir factura PC', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'pc', estimado_m: 35 },
    { id: 'P-613', titulo: 'Llamar cliente', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'hablar', estimado_m: 15 }
  ]);
  const elevPlan = buildSchedulePlan(elevTree, { refDateIso: '2026-12-31', dayRecords: [] });
  const elevBlk = elevPlan.bloques_accion.find((b) => b.ancla_id === 'P-611');
  assert.ok(elevBlk, 'Debe existir el bloque generado por el Ancla móvil P-611');
  assert.equal(elevBlk.entorno_dominante, 'pc', 'El entorno efectivo debe elevarse a pc');
  assert.equal(elevBlk.elevado_de, 'movil');
  assert.equal(elevBlk.salto_ancla, true, 'La tarea contenedora PC debe saltar delante del Ancla móvil');
  assert.deepEqual(elevBlk.entries.map((e) => e.id), ['P-612', 'P-611']);
  assert.equal(elevPlan.by_id.get('P-611').es_ancla, true, 'P-611 conserva es_ancla: true tras salto de ancla');
  assert.equal(elevPlan.by_id.get('P-612').es_ancla, false);
  assert.equal(elevPlan.by_id.get('P-612').motivo_arrastre, 'eleva a PC');
  assert.ok(elevPlan.by_id.get('P-612').orden_plan < elevPlan.by_id.get('P-611').orden_plan);

  // Bloqueo de elevación en modo distinto: pc·foco NO entra en bloque movil·gestion
  const noElevTree = buildTaskTree([
    { id: 'P-621', titulo: 'Confirmar SMS móvil', estado: 'activa', importancia: 4, modo_vinculado: 'gestion', entorno: 'movil', estimado_m: 15, fecha_limite: '2026-12-31' },
    { id: 'P-622', titulo: 'Programar módulo PC', estado: 'activa', importancia: 3, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 45 }
  ]);
  const noElevPlan = buildSchedulePlan(noElevTree, { refDateIso: '2026-12-31', dayRecords: [] });
  assert.equal(noElevPlan.bloques_accion.length, 2, 'pc·foco no debe elevar ni mezclarse con movil·gestion');
  assert.equal(noElevPlan.bloques_accion.find((b) => b.ancla_id === 'P-621').entorno_dominante, 'movil');

  // (d) Ordenación interna contigua: PC antes de móvil y modos agrupados sin saltos
  const mixOrdered = orderBlockEntriesDeterministically([
    { id: 'A_PC_F', entorno: 'pc', modo: 'foco', score_c1: 5.0, indice_simple: 5.0, dependencias_ids: [] },
    { id: 'B_MOV_G', entorno: 'movil', modo: 'gestion', score_c1: 4.5, indice_simple: 4.5, dependencias_ids: [] },
    { id: 'C_PC_G', entorno: 'pc', modo: 'gestion', score_c1: 3.8, indice_simple: 3.8, dependencias_ids: [] },
    { id: 'D_MOV_F', entorno: 'movil', modo: 'foco', score_c1: 4.9, indice_simple: 4.9, dependencias_ids: [] },
    { id: 'E_PC_F2', entorno: 'pc', modo: 'foco', score_c1: 4.2, indice_simple: 4.2, dependencias_ids: [] }
  ], 'A_PC_F', 'pc');
  assert.deepEqual(
    mixOrdered.map((e) => e.id),
    ['A_PC_F', 'E_PC_F2', 'C_PC_G', 'B_MOV_G', 'D_MOV_F'],
    'Debe ejecutar PC agrupado por modo (foco->foco->gestion) y continuar en móvil desde el último modo (gestion->foco)'
  );

  // (e) buildAhoraBlocksModel preserva orden de ejecución `items`, salto_ancla y es_ancla: true
  const ahora = computeAhoraView(elevTree, elevPlan.by_id);
  const model = buildAhoraBlocksModel(elevPlan, ahora.ready);
  const mBlk = model.days.flatMap((d) => d.blocks).find((b) => b.ancla_id === 'P-611');
  assert.ok(mBlk);
  assert.equal(mBlk.salto_ancla, true);
  assert.equal(mBlk.elevado_de, 'movil');
  assert.equal(mBlk.entorno_dominante, 'pc');
  assert.deepEqual(mBlk.items.map((it) => it.node.id), ['P-612', 'P-611']);
  assert.equal(mBlk.items[0].es_ancla, false);
  assert.equal(mBlk.items[0].reason, 'eleva a PC');
  assert.equal(mBlk.items[1].es_ancla, true);
}
