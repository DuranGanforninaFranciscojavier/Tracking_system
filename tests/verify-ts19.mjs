/**
 * tests/verify-ts19.mjs — Suite pura Oráculo R2 v2.0 (3 capas, paridad con Diccionario R2, sin Akrasia α)
 */
import assert from 'node:assert/strict';
import {
  DEFAULT_ORACLE_CONFIG, exportOracleConfigJson, normalizeOracleConfig, parseOracleConfigJson
} from '../js/utils/calibration.js';
import {
  computeBiologicalMinutes, computeBlockFocusPurity, computeDayCapacityMetrics,
  computeTaskTimeState
} from '../js/utils/oracle-clock.js';
import { computeUrgencyBonus, evaluateLayer1 } from '../js/utils/oracle-layer1.js';
import {
  canAbsorbEnvironment, computeAttraction, computeSharedEnvWeight
} from '../js/utils/oracle-layer2.js';
import { computeBlockMetricsFromExplicitDeadline, computeBlockMetricsLayer3 } from '../js/utils/oracle-layer3.js';
import { buildSchedulePlan } from '../js/utils/scheduler.js';
import { buildTaskTree } from '../js/utils/tasks.js';
import { createActiveSession, createEmptyDayRecord, createTimeBlock, finalizeActiveSession, splitTimeBlockAtMidpoint } from '../js/schema.js';
import { computeDayMetrics } from '../js/projections.js';
import { getTasksCache, remapTaskIdsAcrossDays, setTasksCache } from '../js/store.js';

const approx = (actual, expected, eps = 0.011, msg = '') => {
  assert.ok(Math.abs(actual - expected) <= eps, `${msg} esperado ${expected}, obtenido ${actual}`);
};

export function runTs19Tests() {
  // 1. Paridad exacta con Diccionario R2 (Formulas!B2:B35)
  const pur = computeBlockFocusPurity(40, 10);
  assert.equal(pur.neto_m, 30);
  assert.equal(pur.pureza_pct, 75);

  const tState = computeTaskTimeState(
    { id: 'T1', estimado_m: 70, minutos_acumulados: 0 },
    { usa_pasos: true, suma_pasos_inicial_m: 70, suma_pasos_pendientes_m: 45 },
    DEFAULT_ORACLE_CONFIG,
    30
  );
  assert.equal(tState.estimado_inicial_m, 70);
  assert.equal(tState.precision_org_pct, 64.29);
  assert.equal(tState.restante_vivo_m, 45);
  approx(tState.duracion_efectiva_m, 55.35, 0.001, 'duracion_efectiva_m');

  assert.equal(computeBiologicalMinutes(true), 100);
  assert.equal(computeBiologicalMinutes(false), 130);

  const capLab = computeDayCapacityMetrics({ isLab: true, workM: 495, fijosM: 0 });
  assert.equal(capLab.libre_bruto_m, 395);
  assert.equal(capLab.disponible_normal_m, 305);
  assert.equal(capLab.disponible_comprimido_m, 365);

  const capNoLab = computeDayCapacityMetrics({ isLab: false, workM: 0, fijosM: 0 });
  assert.equal(capNoLab.libre_bruto_m, 770);
  assert.equal(capNoLab.disponible_normal_m, 530);
  assert.equal(capNoLab.disponible_comprimido_m, 740);

  const capResto = computeDayCapacityMetrics({
    isLab: true, isToday: true, fisicoRestanteM: 435, workRestanteM: 0, fijosRestanteM: 0, bioPendienteM: 65
  });
  assert.equal(capResto.disponible_normal_m, 280);
  assert.equal(capResto.disponible_comprimido_m, 340);

  // Capa 1 numérico canónico: imp=3, seqDias=4, umbral=2, vel=0.5, prog=0.5, dur=55.35, free=250
  const fakeClock250 = {
    ref_date_iso: '2026-12-30',
    days: [{ day_idx: 0, fecha_iso: '2026-12-30', disponible_normal_m: 250, disponible_comprimido_m: 310, cum_normal_m: 250, cum_comprimido_m: 310 }],
    avg_normal_m: 250, avg_comprimido_m: 310,
    getFreeMinutesUntil: () => 250,
    getDayByMinutes: () => ({ day_idx: 0, fecha_fin_est: '2026-12-30' }),
    sprintPoolM: () => 250
  };
  const l1Tree = buildTaskTree([
    { id: 'P-100', titulo: 'Proyecto Padre', estado: 'activa', importancia: 3, padre_id: 'ninguno', modo_vinculado: 'foco' },
    { id: 'P-101', titulo: 'Hija A', estado: 'activa', importancia: 3, padre_id: 'P-100', modo_vinculado: 'foco', entorno: 'pc', estimado_m: 70, fecha_limite: '2026-12-30' }
  ], { 'P-100': 1 });
  const l1Res = evaluateLayer1(l1Tree, fakeClock250, {
    config: DEFAULT_ORACLE_CONFIG,
    tasksExtMap: { 'P-101': { usa_pasos: true, suma_pasos_inicial_m: 70, suma_pasos_pendientes_m: 45 } },
    droughtOverride: { foco: 4 }
  });
  const e101 = l1Res.by_id.get('P-101');
  assert.equal(e101.dias_sequia_activos, 2);
  assert.equal(e101.importancia_efectiva_r2, 4.5);
  approx(e101.factor_duracion, 1.20, 0.01, 'factor_duracion');
  approx(e101.r_efectivo, 4.52, 0.01, 'R');
  approx(e101.bono_urg, 1.53, 0.01, 'bono_urg');
  approx(e101.indice_simple, 6.03, 0.01, 'indice_simple');
  approx(e101.score_c1, 5.02, 0.01, 'score_c1');
  assert.equal(e101.es_ancla_dura, true);

  // Capa 2 numérico canónico (actualizado por TS-21 a Formulas!29:30: Alt A con Nivel_total y freno suave)
  const atr = computeAttraction({ entorno: 'pc', modo: 'foco' }, e101);
  assert.equal(atr.empuje_nivel_2, 7.55);
  assert.equal(atr.atraccion_2, 17.10);

  // Capa 3 numérico canónico
  const bm = computeBlockMetricsFromExplicitDeadline(
    { dur_eff: 55.35, importancia_efectiva_r2: 4.50 },
    [{ dur_eff: 75, importancia_efectiva_r2: 2 }],
    250, true
  );
  assert.equal(bm.duracion_bloque_m, 130.35);
  assert.equal(bm.nivel_medio, 3.06);
  assert.equal(bm.r_bloque, 1.92);
  assert.equal(bm.bono_urg_bloque, 3.55);
  assert.equal(bm.score_bloque, 4.25);

  // 2. Curva S (Cruce_R_Importancia): R = 10, 5, 3, 1.5, 1, 0 y vencidas R < 0 fijadas en techo
  const pts = [10, 5, 3, 1.5, 1, 0, -2].map((r) => Math.round(computeUrgencyBonus(r, 5, 3) * 100) / 100);
  assert.ok(pts[0] < pts[1] && pts[1] < pts[2] && pts[2] < pts[3] && pts[3] < pts[4] && pts[4] < pts[5]);
  assert.equal(pts[2], 2.5);
  assert.equal(pts[5], 5);
  assert.equal(pts[6], 5, 'R < 0 debe mantenerse en el techo U_max');

  // 3. Herencia inversa de plazos (cadena P-201 -> P-202 -> P-203 y seguridad anti-ciclo)
  const chainTree = buildTaskTree([
    { id: 'P-201', titulo: 'Paso A', estado: 'activa', importancia: 2, modo_vinculado: 'gestion', entorno: 'pc', estimado_m: 30 },
    { id: 'P-202', titulo: 'Paso B', estado: 'activa', importancia: 2, modo_vinculado: 'gestion', entorno: 'pc', estimado_m: 30, bloqueo: 'P-201' },
    { id: 'P-203', titulo: 'Meta C', estado: 'activa', importancia: 3, modo_vinculado: 'gestion', entorno: 'pc', estimado_m: 30, fecha_limite: '2026-12-30', bloqueo: 'P-202' }
  ]);
  const chainPlan = buildSchedulePlan(chainTree, { refDateIso: '2026-12-30', dayRecords: [] });
  assert.equal(chainPlan.by_id.get('P-201').hereda_plazo_de, 'P-202');
  assert.ok(chainPlan.by_id.get('P-201').orden_plan < chainPlan.by_id.get('P-202').orden_plan);
  assert.ok(chainPlan.by_id.get('P-202').orden_plan < chainPlan.by_id.get('P-203').orden_plan);

  const cycleTree = buildTaskTree([
    { id: 'P-210', titulo: 'Ciclo X', estado: 'activa', importancia: 3, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 30, bloqueo: 'P-211' },
    { id: 'P-211', titulo: 'Ciclo Y', estado: 'activa', importancia: 3, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 30, bloqueo: 'P-210' }
  ]);
  const cyclePlan = buildSchedulePlan(cycleTree, { refDateIso: '2026-12-30', dayRecords: [] });
  assert.equal(cyclePlan.by_id.size, 2);

  // 4. Absorción asimétrica de entornos y compuerta estricta de compatibilidad
  assert.equal(computeSharedEnvWeight('coche', 'calle'), 8);
  assert.equal(computeSharedEnvWeight('calle', 'coche'), 0);
  assert.equal(computeSharedEnvWeight('pc', 'movil'), 1);
  assert.equal(computeSharedEnvWeight('movil', 'pc'), 0);
  assert.equal(canAbsorbEnvironment('casa', 'pc'), false);
  assert.equal(computeAttraction({ entorno: 'casa', modo: 'cuidado' }, { entorno: 'coche', modo: 'gestion', imp_base_1_5: 5, dur_eff: 10 }).atraccion, 0);

  // 5. Invarianza fractal de Capa 3 (bloque de 1 tarea: Score_Bloque === Score_C1)
  const singleM = computeBlockMetricsLayer3({ anchor: e101, entries: [e101] }, DEFAULT_ORACLE_CONFIG, 0, false);
  approx(singleM.score_bloque, e101.score_c1, 0.0001, 'Invarianza fractal 1 tarea');

  // 6. Plan completo: compresión selectiva R < 1, bloques indivisibles y regla de parada Opción A
  const compTree = buildTaskTree([
    { id: 'P-URG', titulo: 'Urgente hoy', estado: 'activa', importancia: 5, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 260, fecha_limite: '2026-12-30' },
    { id: 'P-OPT', titulo: 'Secundaria', estado: 'activa', importancia: 2, modo_vinculado: 'gestion', entorno: 'casa', estimado_m: 60 }
  ]);
  const compPlan = buildSchedulePlan(compTree, { refDateIso: '2026-12-30', dayRecords: [] });
  assert.equal(compPlan.compresion_activa, true);
  assert.equal(compPlan.by_id.get('P-URG').comprimida, true);
  assert.equal(compPlan.bloques_accion.length >= 2, true);
  assert.equal(compPlan.by_id.get('P-URG').indice_simple, compPlan.indice_simple_by_id.get('P-URG'));

  const stopTree = buildTaskTree([
    { id: 'P-301', titulo: 'Ancla PC hoy', estado: 'activa', importancia: 4, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 60, fecha_limite: '2026-12-30' },
    { id: 'P-302', titulo: 'PC compatible corta', estado: 'activa', importancia: 2, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 30 },
    { id: 'P-303', titulo: 'Coche muy grande', estado: 'activa', importancia: 2, modo_vinculado: 'foco', entorno: 'pc', estimado_m: 400 }
  ]);
  const stopPlan = buildSchedulePlan(stopTree, { refDateIso: '2026-12-30', dayRecords: [] });
  const blk0 = stopPlan.bloques_accion[0];
  assert.equal(blk0.anchor.id, 'P-301');
  assert.ok(blk0.entries.some((e) => e.id === 'P-302'));
  assert.ok(!blk0.entries.some((e) => e.id === 'P-303'), 'Opción A debe detener el arrastre cuando excede la jornada objetivo');

  // 7. distraccion_m en schema/projections, remapeo tasks_ext y JSON W1 round-trip
  const bOrig = createTimeBlock({ inicio_m: 600, fin_m: 660, eje_1_intencion: 'foco', objeto_ref_tipo: 'tarea', objeto_ref_id: 'P-1', distraccion_m: 15 });
  assert.equal(bOrig.distraccion_m, 15);
  const split = splitTimeBlockAtMidpoint(bOrig);
  assert.equal(split[0].distraccion_m + split[1].distraccion_m, 15);
  const sAct = createActiveSession({ start_m: 600, distraccion_m: 10 });
  assert.equal(finalizeActiveSession(sAct, 650)[0].distraccion_m, 10);

  const dRec = createEmptyDayRecord('2026-12-30');
  dRec.bloques_tiempo = [bOrig];
  const mDay = computeDayMetrics(dRec);
  assert.equal(mDay.task_mins['P-1'], 45);
  assert.equal(mDay.total_net_m, 45);
  assert.equal(mDay.total_distraction_m, 15);
  assert.equal(mDay.pureza_foco_pct, 75);

  setTasksCache([{ id: 'local_t19', titulo: 'T19', estado: 'activa', estimado_inicial_m: 50, dependencias_ids: ['local_dep19'] }]);
  remapTaskIdsAcrossDays({ local_t19: 'P-919', local_dep19: 'P-920' });
  const r19 = getTasksCache().find((t) => t.id === 'P-919');
  assert.equal(r19?.estimado_inicial_m, 50);
  assert.deepEqual(r19?.dependencias_ids, ['P-920']);
  setTasksCache([]);

  const w1Json = exportOracleConfigJson({ ...DEFAULT_ORACLE_CONFIG, hofstadter: 1.4, colchon_ocio_lab_m: 60 });
  const parsed = parseOracleConfigJson(w1Json);
  assert.equal(parsed.hofstadter, 1.4);
  assert.equal(parsed.colchon_ocio_lab_m, 60);
  const aliasCfg = normalizeOracleConfig({ oraculo_r2_params: { ocioElastico: 55, seqVel: 0.8, empMax: 8 } });
  assert.equal(aliasCfg.colchon_ocio_lab_m, 55);
  assert.equal(aliasCfg.sequia_vel, 0.8);
  assert.equal(aliasCfg.empuje_imp_escala, 2);
}
