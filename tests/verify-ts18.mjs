/**
 * tests/verify-ts18.mjs — Suite de pruebas para TS-18 (Scheduling ATC+2opt, Akrasia α y Calibración Predictiva)
 */
import assert from 'node:assert/strict';
import {
  DEFAULT_PLANNING_CONFIG,
  computeAkrasiaProfile,
  computeCalibrationSummary,
  computeTaskCalibration,
  normalizePlanningConfig
} from '../js/utils/calibration.js';
import { buildSchedulePlan } from '../js/utils/scheduler.js';
import { buildTaskTree } from '../js/utils/tasks.js';
import { PRESET_ORDERS, applyPresetToTasks, normalizeTaskPreset } from '../js/catalogs/task-presets.js';
import { exportFullBackup, getPlanningConfig, importFullBackup, savePlanningConfig } from '../js/store.js';

function mkDay(fechaIso, jornadaTipo, blocks) {
  return { fecha_iso: fechaIso, jornada_tipo: jornadaTipo, bloques_tiempo: blocks };
}

export function runTs18Tests() {
  // 1. normalizePlanningConfig y persistencia en store + backup round-trip
  const defCfg = normalizePlanningConfig(null);
  assert.equal(defCfg.capacidad_diaria.laborable.foco, DEFAULT_PLANNING_CONFIG.capacidad_diaria.laborable.foco);
  const saved = savePlanningConfig({
    capacidad_diaria: { laborable: { foco: 120, gestion: 60, cuidado: 40 }, no_laborable: { foco: 180, gestion: 90, cuidado: 60 } },
    akrasia_window_d: 10,
    akrasia_min_sample: 3
  });
  assert.equal(getPlanningConfig().capacidad_diaria.laborable.foco, 120);
  const bk = exportFullBackup();
  assert.equal(bk.planning_config.capacidad_diaria.laborable.foco, 120);
  savePlanningConfig(DEFAULT_PLANNING_CONFIG);
  assert.equal(getPlanningConfig().capacidad_diaria.laborable.foco, 90);
  importFullBackup(bk);
  assert.equal(getPlanningConfig().capacidad_diaria.laborable.foco, 120);
  savePlanningConfig(DEFAULT_PLANNING_CONFIG);

  // 2. Factor de akrasia (α) separando laborable vs no_laborable + fallback a C_plan
  const histDays = [
    mkDay('2026-12-21', 'laborable', [{ inicio_m: 600, fin_m: 650, eje_1_intencion: 'foco' }, { inicio_m: 700, fin_m: 730, eje_1_intencion: 'gestion' }]),
    mkDay('2026-12-22', 'laborable', [{ inicio_m: 600, fin_m: 650, eje_1_intencion: 'foco' }, { inicio_m: 700, fin_m: 730, eje_1_intencion: 'gestion' }]),
    mkDay('2026-12-23', 'laborable', [{ inicio_m: 600, fin_m: 650, eje_1_intencion: 'foco' }, { inicio_m: 700, fin_m: 730, eje_1_intencion: 'gestion' }]),
    mkDay('2026-12-24', 'laborable', [{ inicio_m: 600, fin_m: 650, eje_1_intencion: 'foco' }, { inicio_m: 700, fin_m: 730, eje_1_intencion: 'gestion' }]),
    mkDay('2026-12-26', 'finde', [{ inicio_m: 600, fin_m: 700, eje_1_intencion: 'foco' }]) // solo 1 día no laborable -> fallback
  ];
  const akCfg = {
    capacidad_diaria: { laborable: { foco: 100, gestion: 60, cuidado: 40 }, no_laborable: { foco: 150, gestion: 60, cuidado: 60 } },
    akrasia_window_d: 14,
    akrasia_min_sample: 4
  };
  const ak = computeAkrasiaProfile(histDays, akCfg, '2026-12-28');
  assert.equal(ak.laborable.using_fallback, false);
  assert.equal(ak.laborable.foco.alpha, 0.5);
  assert.equal(ak.laborable.foco.c_real_m, 50);
  assert.equal(ak.laborable.gestion.alpha, 0.5);
  assert.equal(ak.laborable.gestion.c_real_m, 30);
  assert.equal(ak.no_laborable.using_fallback, true);
  assert.equal(ak.no_laborable.foco.alpha, 1);
  assert.equal(ak.no_laborable.foco.c_real_m, 150);

  // 3. Calibración Predictiva (precisión simétrica y sesgo, 0 monedas, independiente de α)
  const cal1 = computeTaskCalibration(60, 90);
  assert.equal(cal1.precision_pct, 66.67);
  assert.equal(cal1.sesgo, 0.5);
  const cal2 = computeTaskCalibration(60, 30);
  assert.equal(cal2.precision_pct, 50);
  assert.equal(cal2.sesgo, -0.5);
  assert.equal(computeTaskCalibration(null, 30), null);

  const calSummary = computeCalibrationSummary([
    { id: 'P-1', modo_efectivo: 'foco', importancia_efectiva: 5, estimado_m_efectivo: 60, minutos_acumulados: 90 },
    { id: 'P-2', modo_efectivo: 'gestion', importancia_efectiva: 3, estimado_m_efectivo: 30, minutos_acumulados: 30 }
  ]);
  assert.equal(calSummary.count, 2);
  assert.equal(calSummary.coins_awarded, 0);
  assert.equal(calSummary.precision_avg_pct, 83.34);
  assert.equal(calSummary.sesgo_avg, 0.25);
  assert.equal(calSummary.by_mode.gestion.precision_avg_pct, 100);

  // 4. Motor por reloj acumulado t: colas independientes por modo, ATC+2opt, esperando, holgura H_j(t) y sprint
  const tree = buildTaskTree([
    // Cola FOCO (c_real_lab = 60m/día, ref = lunes 2026-12-28)
    { id: 'P-F1', titulo: 'Foco sin fecha', estado: 'activa', importancia: 4, modo_vinculado: 'foco', estimado_m: 60 },
    { id: 'P-F2', titulo: 'Foco urgente duro', estado: 'activa', importancia: 3, modo_vinculado: 'foco', estimado_m: 60, fecha_limite: '2026-12-28' },
    { id: 'P-F3', titulo: 'Foco fecha blanda', estado: 'activa', importancia: 3, modo_vinculado: 'foco', estimado_m: 60, fecha_propuesta: '2026-12-29' },
    { id: 'P-F4', titulo: 'Foco esperando', estado: 'esperando', importancia: 5, modo_vinculado: 'foco', estimado_m: 30, fecha_limite: '2026-12-28' },
    // Cola GESTIÓN saturada (no debe desplazar jamás el reloj t de FOCO)
    { id: 'P-G1', titulo: 'Recado enorme 1', estado: 'activa', importancia: 5, modo_vinculado: 'gestion', estimado_m: 120, fecha_limite: '2026-12-28' },
    { id: 'P-G2', titulo: 'Recado enorme 2', estado: 'activa', importancia: 4, modo_vinculado: 'gestion', estimado_m: 120 }
  ]);

  const plan = buildSchedulePlan(tree, {
    refDateIso: '2026-12-28',
    dayRecords: [],
    planningConfig: {
      capacidad_diaria: { laborable: { foco: 60, gestion: 30, cuidado: 30 }, no_laborable: { foco: 60, gestion: 30, cuidado: 30 } },
      sprint_days: 2
    }
  });

  // Cola FOCO independiente de GESTIÓN: P-F2 (deadline hoy) va primero en t=0..60 (holgura 0, sin riesgo)
  const fQueue = plan.by_mode.foco;
  assert.equal(fQueue[0].id, 'P-F2');
  assert.equal(fQueue[0].t_inicio_m, 0);
  assert.equal(fQueue[0].t_fin_m, 60);
  assert.equal(fQueue[0].fecha_fin_est, '2026-12-28');
  assert.equal(fQueue[0].holgura_m, 0);
  assert.equal(fQueue[0].en_riesgo, false);
  assert.equal(fQueue[0].en_sprint, true);

  // Dependencia esperando: P-F4 va al final de la cola FOCO aunque tenga importancia 5 y deadline hoy
  assert.equal(fQueue[fQueue.length - 1].id, 'P-F4');
  assert.equal(fQueue[fQueue.length - 1].bloqueada, true);
  assert.equal(fQueue[fQueue.length - 1].en_sprint, false);

  // Sprint pool de 2 días en foco = 120m -> entran 2 tareas de 60m, la 3ª activa queda fuera (overflow)
  assert.equal(plan.sprint_summary.foco.pool_m, 120);
  assert.equal(plan.sprint_summary.foco.count_in_sprint, 2);
  assert.equal(plan.sprint_summary.foco.count_overflow, 1);

  // Cola GESTIÓN: P-G1 necesita 120m con c_real=30m/día y deadline hoy (d=30m) -> H_j(0) = 30 - 120 - 0 = -90m -> en_riesgo
  const g1 = plan.by_id.get('P-G1');
  assert.equal(g1.holgura_m, -90);
  assert.equal(g1.en_riesgo, true);
  assert.equal(g1.fecha_fin_est, '2026-12-31'); // 4 días * 30m = 120m (28, 29, 30, 31)

  // 5. Enchufe en presets: 'orden_plan' disponible y funcional
  assert.ok(PRESET_ORDERS.includes('orden_plan'));
  const planPreset = normalizeTaskPreset({
    id: 'test_plan', nombre: 'Plan', layout: 'lista', agrupar_por: 'ninguno',
    filtros: { estados: ['activa'], modo_vinculado: 'foco', solo_hojas: true },
    orden: 'orden_plan'
  });
  const ordered = applyPresetToTasks(tree, planPreset, { scheduleMap: plan.by_id });
  assert.equal(ordered[0].id, 'P-F2');
  assert.ok(Array.isArray(plan.equivalent_deck.foco.media_34));
}
