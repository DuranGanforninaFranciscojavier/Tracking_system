/**
 * tests/verify-ts15.mjs — Tests unitarios TS-15 (hitos-tramo, cero solapamiento, 42 cols y franjas dinámicas)
 */
import assert from 'node:assert/strict';
import {
  DEFAULT_HABITS_CATALOG,
  getSpanMilestoneDef,
  isSpanMilestoneBlock,
  normalizeHabitDefinition
} from '../js/catalogs/habits.js';
import { FICHAS_DIARIAS_HEADERS, computeDayMetrics, projectDayToSheetRow } from '../js/projections.js';
import { createEmptyDayRecord } from '../js/schema.js';
import {
  exportFullBackup,
  getDayRecord,
  getWorkSchedule,
  importFullBackup,
  saveDayRecord,
  saveWorkSchedule,
  startActiveSession
} from '../js/store.js';
import {
  DEFAULT_WORK_SCHEDULE,
  buildTimestampIsoForHHMM,
  normalizeWorkSchedule,
  resolveFranja
} from '../js/utils/day-slots.js';
import {
  deriveDuchaMomentoFromBlock,
  deriveMealNoPhoneState,
  finishSpanMilestoneOnDay,
  getSpanMilestoneStatus,
  startSpanMilestoneOnDay,
  upsertManualSpanMilestoneBlock
} from '../js/utils/span-milestones.js';

export function runTs15Tests() {
  // 1. resolveFranja en los 4 tipos de jornada + horario laboral configurable + backup
  assert.deepEqual(normalizeWorkSchedule(null), DEFAULT_WORK_SCHEDULE);
  assert.deepEqual(normalizeWorkSchedule({ inicio: '17:00', fin: '08:00' }), DEFAULT_WORK_SCHEDULE);
  assert.deepEqual(normalizeWorkSchedule({ inicio: '07:30', fin: '15:00' }), { inicio: '07:30', fin: '15:00' });

  // Laborable (08:00–16:15 por defecto)
  assert.equal(resolveFranja('05:00', 'laborable', DEFAULT_WORK_SCHEDULE), 'manana');
  assert.equal(resolveFranja('07:59', 'laborable', DEFAULT_WORK_SCHEDULE), 'manana');
  assert.equal(resolveFranja('08:00', 'laborable', DEFAULT_WORK_SCHEDULE), 'trabajo');
  assert.equal(resolveFranja('14:30', 'laborable', DEFAULT_WORK_SCHEDULE), 'trabajo');
  assert.equal(resolveFranja('16:15', 'laborable', DEFAULT_WORK_SCHEDULE), 'trabajo');
  assert.equal(resolveFranja('16:16', 'laborable', DEFAULT_WORK_SCHEDULE), 'tarde');
  assert.equal(resolveFranja('20:59', 'laborable', DEFAULT_WORK_SCHEDULE), 'tarde');
  assert.equal(resolveFranja('21:00', 'laborable', DEFAULT_WORK_SCHEDULE), 'noche');
  assert.equal(resolveFranja('01:30', 'laborable', DEFAULT_WORK_SCHEDULE), 'noche');
  assert.equal(resolveFranja('04:59', 'laborable', DEFAULT_WORK_SCHEDULE), 'noche');

  // Horario laboral personalizado (08:00–15:00)
  assert.equal(resolveFranja('15:01', 'laborable', { inicio: '08:00', fin: '15:00' }), 'mediodia');
  assert.equal(resolveFranja('15:59', 'laborable', { inicio: '08:00', fin: '15:00' }), 'mediodia');
  assert.equal(resolveFranja('16:00', 'laborable', { inicio: '08:00', fin: '15:00' }), 'tarde');

  // En finde, festivo y atipico jamás existe 'trabajo'
  for (const jt of ['finde', 'festivo', 'atipico']) {
    assert.equal(resolveFranja('05:00', jt, DEFAULT_WORK_SCHEDULE), 'manana');
    assert.equal(resolveFranja('10:00', jt, DEFAULT_WORK_SCHEDULE), 'manana');
    assert.equal(resolveFranja('12:59', jt, DEFAULT_WORK_SCHEDULE), 'manana');
    assert.equal(resolveFranja('13:00', jt, DEFAULT_WORK_SCHEDULE), 'mediodia');
    assert.equal(resolveFranja('15:59', jt, DEFAULT_WORK_SCHEDULE), 'mediodia');
    assert.equal(resolveFranja('16:00', jt, DEFAULT_WORK_SCHEDULE), 'tarde');
    assert.equal(resolveFranja('20:59', jt, DEFAULT_WORK_SCHEDULE), 'tarde');
    assert.equal(resolveFranja('21:00', jt, DEFAULT_WORK_SCHEDULE), 'noche');
    assert.equal(resolveFranja('01:30', jt, DEFAULT_WORK_SCHEDULE), 'noche');
    assert.notEqual(resolveFranja('10:00', jt, DEFAULT_WORK_SCHEDULE), 'trabajo');
  }

  // Backup round-trip de horario_laboral
  saveWorkSchedule({ inicio: '07:45', fin: '15:30' });
  const bkp = exportFullBackup();
  assert.deepEqual(bkp.horario_laboral, { inicio: '07:45', fin: '15:30' });
  saveWorkSchedule(DEFAULT_WORK_SCHEDULE);
  importFullBackup(bkp);
  assert.deepEqual(getWorkSchedule(), { inicio: '07:45', fin: '15:30' });
  saveWorkSchedule(DEFAULT_WORK_SCHEDULE);

  // timestamp_iso cruza medianoche correctamente para 00:00–04:59
  const nightIso = buildTimestampIsoForHHMM('2026-12-29', '01:20');
  assert.equal(new Date(nightIso).getDate(), 30);

  // 2. Flags de hábitos base (hitos-tramo)
  const duchaDef = getSpanMilestoneDef('ducha');
  const comerDef = getSpanMilestoneDef('comer');
  const cenarDef = getSpanMilestoneDef('cenar');
  assert.equal(duchaDef.es_hito_tramo, true);
  assert.equal(duchaDef.admite_coactividad, false);
  assert.equal(comerDef.es_hito_tramo, true);
  assert.equal(comerDef.admite_coactividad, true);
  assert.equal(cenarDef.es_hito_tramo, true);
  assert.equal(cenarDef.admite_coactividad, true);
  const normDucha = normalizeHabitDefinition({ id: 'ducha', nombre: 'Ducha', categoria_default: '' });
  assert.equal(normDucha.es_hito_tramo, true);
  assert.equal(normDucha.admite_coactividad, false);
  assert.equal(normDucha.categoria_default, 'cuidado');

  // 3. Inicio/fin de hito-tramo y cero solapamiento bidireccional con Consola Live
  const d = createEmptyDayRecord('2026-12-21');
  saveDayRecord(d);
  startActiveSession('2026-12-21', { eje_1_intencion: 'foco', start_m: 810 }, 840); // 13:30
  const fresh = getDayRecord('2026-12-21');
  const startedComer = startSpanMilestoneOnDay(fresh, 'comer', null, 870); // 14:30
  assert.equal(startedComer.closedBlocks.length, 1);
  assert.equal(startedComer.closedBlocks[0].eje_1_intencion, 'foco');
  assert.equal(startedComer.closedBlocks[0].inicio_m, 810);
  assert.equal(startedComer.closedBlocks[0].fin_m, 870, 'Foco debe cerrarse exactamente al iniciar Comer');
  assert.equal(getSpanMilestoneStatus(fresh, 'comer').state, 'en_curso');
  assert.equal(isSpanMilestoneBlock(fresh.checkins.active_session), true);
  saveDayRecord(fresh);

  // Dirección inversa: iniciar tramo en Consola Live cierra hito-tramo en curso sin solapamiento
  startActiveSession('2026-12-21', { eje_1_intencion: 'descanso', start_m: 900 }, 905); // 15:00
  const afterDesc = getDayRecord('2026-12-21');
  const comerBlk = afterDesc.bloques_tiempo.find((b) => b.objeto_ref_tipo === 'habito' && b.objeto_ref_id === 'comer');
  assert.ok(comerBlk, 'Comer debe quedar cerrado en bloques_tiempo');
  assert.equal(comerBlk.eje_1_intencion, 'cuidado');
  assert.equal(comerBlk.inicio_m, 870);
  assert.equal(comerBlk.fin_m, 900);
  assert.equal(afterDesc.checkins.active_session.eje_1_intencion, 'descanso');

  // 4. Proyección 43 cols v4.0 (derivadores de comidas/ducha + contadores agnósticos)
  assert.equal(FICHAS_DIARIAS_HEADERS.length, 43);
  const pDay = createEmptyDayRecord('2026-12-22');
  upsertManualSpanMilestoneBlock(pDay, 'ducha', 820, 835);   // 13:40–13:55 (antes de comer)
  upsertManualSpanMilestoneBlock(pDay, 'comer', 870, 900);   // 14:30–15:00
  upsertManualSpanMilestoneBlock(pDay, 'cenar', 1290, 1320); // 21:30–22:00
  const comerB = pDay.bloques_tiempo.find((b) => b.objeto_ref_id === 'comer');
  const cenarB = pDay.bloques_tiempo.find((b) => b.objeto_ref_id === 'cenar');
  comerB.coactividad_dispersion = [{ tipo: 'video', pct_0_100: 50 }];       // pantalla -> fallado
  cenarB.coactividad_dispersion = [{ tipo: 'audio_fondo', pct_0_100: 60 }]; // audio -> cumplido
  assert.equal(deriveDuchaMomentoFromBlock(pDay), 'antes_comer');
  assert.equal(deriveMealNoPhoneState(pDay, 'comer'), 'fallado');
  assert.equal(deriveMealNoPhoneState(pDay, 'cenar'), 'cumplido');

  const row = projectDayToSheetRow(pDay, { habitsCfg: DEFAULT_HABITS_CATALOG });
  assert.equal(row.habitos_hechos_n, 3, 'Ducha + comer + cenar = 3 hábitos-acción hechos');
  assert.equal(row.reglas_cumplidas_n, 1, 'cenar_sin_movil = 1 regla cumplida');
  assert.equal(row.reglas_falladas_n, 1, 'comer_sin_movil = 1 regla fallada');
  const metrics = computeDayMetrics(pDay, { habitsCfg: DEFAULT_HABITS_CATALOG });
  assert.equal(metrics.habitos_hechos_n, 3);
  assert.equal(metrics.reglas_cumplidas_n, 1);

  // Override manual en ducha_momento prevalece sobre derivación automática
  pDay.registros_habito.ducha.metadatos.momento = 'tarde_noche';
  assert.equal(deriveDuchaMomentoFromBlock(pDay), 'tarde_noche');

  // Flujo start -> finish ducha limpia coactividad no admitida
  const dRun = createEmptyDayRecord('2026-12-23');
  startSpanMilestoneOnDay(dRun, 'ducha', 1080, 1080);
  dRun.checkins.active_session.coactividad_dispersion = [{ tipo: 'video', pct_0_100: 100 }];
  const finDucha = finishSpanMilestoneOnDay(dRun, 'ducha', 1095);
  assert.deepEqual(finDucha.block.coactividad_dispersion, []);
  assert.equal(deriveDuchaMomentoFromBlock(dRun), 'tarde_noche');
}
