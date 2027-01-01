/**
 * tests/verify-ts18.mjs — Pruebas preservadas de TS-18 compatibles con Oráculo R2 v2.0 (Calibración 0 monedas + backup config)
 */
import assert from 'node:assert/strict';
import {
  DEFAULT_ORACLE_CONFIG,
  computeCalibrationSummary,
  computeTaskCalibration,
  normalizeOracleConfig
} from '../js/utils/calibration.js';
import { EXPLORER_ORDERS } from '../js/catalogs/task-views.js';
import { exportFullBackup, getPlanningConfig, importFullBackup, savePlanningConfig } from '../js/store.js';

export function runTs18Tests() {
  // 1. normalizeOracleConfig y persistencia en store + backup round-trip
  const defCfg = normalizeOracleConfig(null);
  assert.equal(defCfg.hofstadter, DEFAULT_ORACLE_CONFIG.hofstadter);
  assert.equal(defCfg.colchon_ocio_lab_m, 90);
  savePlanningConfig({ ...DEFAULT_ORACLE_CONFIG, hofstadter: 1.35, colchon_ocio_lab_m: 75 });
  assert.equal(getPlanningConfig().hofstadter, 1.35);
  const bk = exportFullBackup();
  assert.equal(bk.planning_config.hofstadter, 1.35);
  assert.equal(bk.planning_config.colchon_ocio_lab_m, 75);
  savePlanningConfig(DEFAULT_ORACLE_CONFIG);
  assert.equal(getPlanningConfig().hofstadter, 1.23);
  importFullBackup(bk);
  assert.equal(getPlanningConfig().hofstadter, 1.35);
  savePlanningConfig(DEFAULT_ORACLE_CONFIG);

  // 2. Calibración Predictiva v2 (banda muerta ±15m, ponderada por duración, 0 monedas)
  const cal1 = computeTaskCalibration(60, 90);
  assert.equal(cal1.precision_pct, 83.33);
  assert.equal(cal1.sesgo, 0.5);
  const cal2 = computeTaskCalibration(60, 30);
  assert.equal(cal2.precision_pct, 75);
  assert.equal(cal2.sesgo, -0.5);
  assert.equal(computeTaskCalibration(null, 30), null);

  const calSummary = computeCalibrationSummary([
    { id: 'P-1', modo_efectivo: 'foco', importancia_efectiva: 5, estimado_inicial_m: 60, estimado_m_efectivo: 10, minutos_acumulados: 90 },
    { id: 'P-2', modo_efectivo: 'gestion', importancia_efectiva: 3, estimado_m_efectivo: 30, minutos_acumulados: 30 }
  ]);
  assert.equal(calSummary.count, 2);
  assert.equal(calSummary.coins_awarded, 0);
  assert.equal(calSummary.precision_global_pct, 87.5);
  assert.equal(calSummary.precision_avg_pct, 87.5);
  assert.equal(calSummary.sesgo_avg, 0.25);
  assert.equal(calSummary.by_mode.gestion.precision_avg_pct, 100);

  // 3. Criterio 'Índice' (indice_simple) primero en vistas alternativas TS-20
  assert.equal(EXPLORER_ORDERS[0]?.id, 'indice_simple');
  assert.equal(EXPLORER_ORDERS[0]?.label, 'Índice');
}
