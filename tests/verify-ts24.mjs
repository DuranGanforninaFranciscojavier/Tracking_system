/**
 * tests/verify-ts24.mjs — Suite TS-24: Bloque Vivo, TaskItem, Opción B, Botón Térmico L3 y Cierre Híbrido
 * Ejecutar standalone: node tests/verify-ts24.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { createActiveSession, createEmptyDayRecord, createTimeBlock, validateDayRecord } from '../js/schema.js';
import { getAllowedCoactivities } from '../js/catalogs/config-files.js';
import { DEFAULT_HABITS_CATALOG } from '../js/catalogs/habits.js';
import { getTemplateById } from '../js/catalogs/templates.js';
import { evaluateBlockPolicy } from '../js/utils/block-policies.js';
import { computeThermalHoldIntensity, recordEpisodePulse } from '../js/utils/episodes.js';
import {
  adjustBlockClockMacro, adjustStepMicroMinutes, applyTaskElapsedMacroDelta,
  computeCompletedDiffM, deriveEmbeddedRuleAutoState, deriveLiveTaskEntryState,
  getLiveTaskMinutes, shiftBlockStartAndTrimPrevious
} from '../js/utils/live-block-state.js';
import {
  adjustDeviationPostHocMicro, checkTaskMacroOverflow, computeBlockBreakBreakdown,
  computeLiveBlockTiming, getLiveDeviationSplit, startLiveDeviation,
  stopLiveDeviation, toggleLiveTaskTimer
} from '../js/utils/live-block-deviations.js';
import { buildClosedBlockBundle, computeHybridCloseAllocation } from '../js/utils/live-block-close.js';
import { getConsolidatedBlockIds, getRecentHechasCache, getTasksCache, setTasksCache } from '../js/store.js';
import { closeTask, consolidateBlockTasks } from '../js/task-gate.js';

export function runTs24Tests() {
  // 1. Estado derivado en Bloque Vivo (0m = sugerida, >0m = avanzada, hecha) y minutos enteros sin segundos
  assert.equal(deriveLiveTaskEntryState({ tiempo_m: 0, estado: 'sugerida', timer_start_ms: null }), 'sugerida');
  assert.equal(deriveLiveTaskEntryState({ tiempo_m: 5, estado: 'sugerida', timer_start_ms: null }), 'avanzada');
  assert.equal(deriveLiveTaskEntryState({ tiempo_m: 0, estado: 'sugerida', timer_start_ms: 1000 }), 'avanzada');
  assert.equal(getLiveTaskMinutes({ tiempo_m: 7, timer_start_ms: 100000 }, 100000 + 119000), 8); // entero truncado

  // 2. Diferencia frente a estimación SOLO cuando la tarea/paso está terminada
  assert.equal(computeCompletedDiffM(30, 20, false), null);
  assert.equal(computeCompletedDiffM(30, 20, true), 10);
  assert.equal(computeCompletedDiffM(15, 25, true), -10);

  // 3. Macro ±15m/±1h exacto (7m + 15m = 22m) + overflow + adelanto inicio recortando bloque previo sin alterar acumulados
  const t0 = 1_700_000_000_000;
  const session = createActiveSession({
    id: 'blk_ts24_1',
    eje_1_intencion: 'foco',
    start_m: 960,
    default_dur_m: 60,
    tareas_bloque: [
      { tarea_id: 'P-101', estado: 'avanzada', tiempo_m: 7, origen_tiempo: 'medido' },
      { tarea_id: 'P-102', estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'medido' }
    ]
  });
  assert.equal(session.id, 'blk_ts24_1');
  assert.equal(session.fin_propuesto_m, 1020);
  applyTaskElapsedMacroDelta(session, 'P-101', 15, t0);
  assert.equal(session.tareas_bloque[0].tiempo_m, 22);
  assert.equal(session.tareas_bloque[0].origen_tiempo, 'manual');

  const ov = checkTaskMacroOverflow(session, 15, 990, t0); // transcurrido 30m - 22m = 8m libre -> déficit 7m
  assert.equal(ov.overflows, true);
  assert.equal(ov.deficit_m, 7);

  const day = createEmptyDayRecord('2026-12-30');
  day.bloques_tiempo = [createTimeBlock({ id: 'blk_prev', inicio_m: 900, fin_m: 960, eje_1_intencion: 'gestion' })];
  day.checkins.active_session = session;
  shiftBlockStartAndTrimPrevious(day, ov.deficit_m);
  assert.equal(day.checkins.active_session.start_m, 953);
  assert.equal(day.bloques_tiempo[0].fin_m, 953);
  assert.equal(validateDayRecord(day).ok, true);

  // Ajuste de reloj Fin propuesto registra extensión y prórroga
  adjustBlockClockMacro(day, 'end', 15, 1000);
  assert.equal(day.checkins.active_session.fin_propuesto_m, 1035);
  assert.equal(day.checkins.active_session.prorrogado, true);
  assert.equal(day.checkins.active_session.extensiones.length, 1);

  // 4. Micro-pasos escala micro (±5m / ±20m)
  const steps = [{ titulo: 'Paso A', estimado_m: 15, duracion_m: 0, hecha: false }];
  const s1 = adjustStepMicroMinutes(steps, 0, 'duracion_m', 5);
  assert.equal(s1[0].duracion_m, 5);
  const s2 = adjustStepMicroMinutes(s1, 0, 'estimado_m', 20);
  assert.equal(s2[0].estimado_m, 35);
  assert.equal(adjustStepMicroMinutes(s2, 0, 'estimado_m', -50)[0].estimado_m, 1);

  // 5. Corte estricto Opción B en vivo y al sellar (cero doble conteo: 7 disp, 5 prop, 10 real -> 5 desc + 5 deriva)
  const liveDevSplit = getLiveDeviationSplit({ tipo: 'descanso', start_ms: t0, start_m: 990, propuesto_m: 5, disponible_m: 7, tags: ['scroll'] }, t0 + 10 * 60000);
  assert.equal(liveDevSplit.descanso_m, 5);
  assert.equal(liveDevSplit.deriva_m, 5);
  assert.equal(liveDevSplit.en_exceso, true);

  const sBreak = createActiveSession({ id: 'blk_optb', eje_1_intencion: 'foco', start_m: 960, default_dur_m: 60 });
  startLiveDeviation(sBreak, 'descanso', { nowM: 980, nowMs: t0, propuestoM: 5, tags: ['scroll', 'café'] });
  sBreak.active_deviation.disponible_m = 7; // escenario canónico L1/TS-23
  stopLiveDeviation(sBreak, 990, t0 + 10 * 60000);
  assert.equal(sBreak.segmentos.length, 2);
  assert.equal(sBreak.segmentos[0].modo, 'descanso');
  assert.equal(sBreak.segmentos[0].duracion_m, 5);
  assert.deepEqual(sBreak.segmentos[0].tags, ['scroll', 'café']);
  assert.equal(sBreak.segmentos[1].modo, 'deriva');
  assert.equal(sBreak.segmentos[1].duracion_m, 5);
  const bk = computeBlockBreakBreakdown(sBreak, t0 + 10 * 60000);
  assert.equal(bk.descanso_m, 5);
  assert.equal(bk.deriva_m, 5);
  assert.ok(bk.tags_breakdown.some((x) => x.tag === 'scroll'));

  // Deriva sana sobre duración propuesta en vivo (5/60 = 8.33% <= 10% -> verde)
  const liveTiming = computeLiveBlockTiming(sBreak, 990, t0 + 10 * 60000, 10);
  assert.equal(liveTiming.deriva_sana_viva.dentro_umbral, true);

  // Ajuste protegido a posteriori > en escala micro (±5m / ±20m)
  adjustDeviationPostHocMicro(sBreak, 'imprevisto', 5);
  assert.equal(sBreak.imprevisto_externo_m, 5);
  adjustDeviationPostHocMicro(sBreak, 'descanso', -5);
  assert.equal(computeBlockBreakBreakdown(sBreak).deriva_m, 0);

  // Alternancia exclusiva entre reloj de tarea y desvío
  const sExc = createActiveSession({
    id: 'blk_exc', eje_1_intencion: 'foco', start_m: 960, default_dur_m: 60,
    tareas_bloque: [{ tarea_id: 'P-201', estado: 'sugerida', tiempo_m: 0 }]
  });
  toggleLiveTaskTimer(sExc, 'P-201', 960, t0);
  assert.equal(sExc.active_task_id, 'P-201');
  startLiveDeviation(sExc, 'imprevisto', { nowM: 965, nowMs: t0 + 5 * 60000 });
  assert.equal(sExc.active_task_id, null);
  assert.equal(sExc.tareas_bloque[0].tiempo_m, 5);

  // 6. Botón Térmico L3: toque corto=1, mantener=curva acelerada, episodio_vivo agrupado, 0 uso de pressure/psi
  assert.equal(computeThermalHoldIntensity(100), 1);
  assert.equal(computeThermalHoldIntensity(2500), 10);
  const epTpl = getTemplateById('episodio_vivo');
  assert.deepEqual([...epTpl.emociones_prioritarias], ['Atasco', 'Agobio', 'Frustración', 'Fatiga']);
  const ep1 = recordEpisodePulse([], { ts: t0, intensidad: 1, bloque_id: 'blk_1', tarea_id: 'P-101' });
  const ep2 = recordEpisodePulse(ep1.records, { ts: t0 + 60000, intensidad: 8.5, bloque_id: 'blk_1', tarea_id: 'P-101', emociones: ['Atasco'] });
  assert.equal(ep2.grouped, true);
  assert.equal(ep2.records.length, 1);
  assert.equal(ep2.episode.metricas.intensidad_pico, 8.5);
  assert.equal(ep2.episode.metricas.pulsos_n, 2);

  // 7. Matriz de coactividades permitidas y prevalencia de etiqueta sobre modo
  const coFoco = getAllowedCoactivities({ modo: 'foco' });
  assert.equal(coFoco.includes('dispersion'), false);
  assert.equal(coFoco.includes('feed_scroll'), false);
  assert.equal(getAllowedCoactivities({ modo: 'cuidado', habito_id: 'comer' }).includes('feed_scroll'), true);
  const polIg = evaluateBlockPolicy({ modo: 'foco', tags: ['instagram'], now_m: 1000, fin_propuesto_m: 990, prorrogado: false });
  assert.equal(polIg.persistir_metricas_prorroga, true);
  assert.equal(polIg.estado_visual, 'vencido_ambar');

  // 8. Reparto híbrido modal ■ Cerrar bloque, Es trabajo libre, suelo +15m y consolidación + limpieza efímeros
  const prevTasks = getTasksCache();
  setTasksCache([
    { id: 'P-301', titulo: 'Redacción informe técnico', estado: 'activa', estimado_m: 30, restante_vivo_m: 10, minutos_acumulados: 20, modo_vinculado: 'foco' },
    { id: 'P-302', titulo: 'Correo proveedor', estado: 'activa', estimado_m: 30, restante_vivo_m: 30, minutos_acumulados: 0, modo_vinculado: 'foco' },
    { id: 'P-303', titulo: 'Idea suelta', estado: 'activa', estimado_m: 15, restante_vivo_m: 15, minutos_acumulados: 0, modo_vinculado: 'foco' }
  ]);
  const tasksMap = new Map(getTasksCache().map((t) => [t.id, t]));
  const sClose = createActiveSession({
    id: 'blk_close_ts24', eje_1_intencion: 'foco', start_m: 960, fin_propuesto_m: 1020,
    objeto_tags: ['instagram'],
    tareas_bloque: [
      { tarea_id: 'P-301', estado: 'avanzada', tiempo_m: 20, origen_tiempo: 'medido' },
      { tarea_id: 'P-302', estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'calculado' },
      { tarea_id: 'P-303', estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'medido' }
    ]
  });
  const allocDrift = computeHybridCloseAllocation(sClose, tasksMap, { finRealM: 1020, esTrabajoLibre: false, manualOverrides: { 'P-302': 15 } });
  assert.equal(allocDrift.entries[0].floor_applied, true); // 10 - 20 <= 0 -> aviso suelo +15m
  assert.equal(allocDrift.entries[1].origen_tiempo, 'manual');
  assert.equal(allocDrift.sobrante_deriva_m, 25); // 60 - 20 - 15 = 25m a deriva
  assert.equal(allocDrift.deriva_sana_real.dentro_umbral, false);
  const allocFree = computeHybridCloseAllocation(sClose, tasksMap, { finRealM: 1020, esTrabajoLibre: true, manualOverrides: { 'P-302': 15 } });
  assert.equal(allocFree.sobrante_deriva_m, 0);
  assert.equal(allocFree.deriva_sana_real.dentro_umbral, true);
  // Prevalencia humana: manual = 0 explícito en la única tarea no se sobrescribe con auto-calc
  const sOnlyOne = createActiveSession({ id: 'blk_m0', eje_1_intencion: 'foco', start_m: 960, fin_propuesto_m: 975, tareas_bloque: [{ tarea_id: 'P-301', estado: 'sugerida', tiempo_m: 0 }] });
  const allocM0 = computeHybridCloseAllocation(sOnlyOne, tasksMap, { finRealM: 975, manualOverrides: { 'P-301': 0 } });
  assert.equal(allocM0.entries[0].tiempo_m, 0);
  assert.equal(allocM0.entries[0].origen_tiempo, 'manual');
  assert.equal(allocM0.sobrante_m, 15);

  const bundle = buildClosedBlockBundle(createEmptyDayRecord('2026-12-30'), sClose, {
    finRealM: 1020, esTrabajoLibre: false, allocationEntries: allocDrift.entries, habitsCfg: DEFAULT_HABITS_CATALOG
  });
  assert.equal('fin_propuesto_m' in bundle.closedBlock, false);
  assert.equal(bundle.closedBlock.tareas_bloque.some((t) => t.tarea_id === 'P-303'), false); // sugerida descartada
  assert.equal(bundle.closedBlock.exceso_post_m, 0); // tag instagram persistió métricas prórroga
  assert.equal(bundle.day.checkins.active_session, null);
  consolidateBlockTasks(bundle.closedBlock.id, bundle.taskEntriesForConsolidation, { cerrado_en: '2026-12-30', immediateSync: false });
  assert.equal(getConsolidatedBlockIds().includes('blk_close_ts24'), true);
  assert.equal(getTasksCache().find((t) => t.id === 'P-301').restante_vivo_m, 15);
  assert.equal(getTasksCache().find((t) => t.id === 'P-301').revisar_restante, 1);

  // Regla incrustada auto desde coactividad
  assert.equal(deriveEmbeddedRuleAutoState({ coactividad_dispersion: [{ tipo: 'feed_scroll', pct_0_100: 15 }] }), 'fallado');
  assert.equal(deriveEmbeddedRuleAutoState({ coactividad_dispersion: [{ tipo: 'audio_fondo', pct_0_100: 50 }] }), 'cumplido');

  // Cierre en vivo de tarea + consolidación idempotente en recent_hechas
  const tLiveClose = getTasksCache().find((t) => t.id === 'P-303');
  closeTask(tLiveClose, { immediateSync: false, cerrado_en: '2026-12-30' });
  consolidateBlockTasks('blk_live_done', [{ tarea_id: 'P-303', estado: 'hecha', tiempo_m: 12 }], { cerrado_en: '2026-12-30', immediateSync: false });
  assert.equal(getRecentHechasCache().find((h) => h.id === 'P-303').minutos_acumulados, 12);
  setTasksCache(prevTasks);

  // 9. Auditoría estática TS-24: cero <table>, cero PointerEvent.pressure/.pressure, contrato mode:'future'
  const ts24UiFiles = [
    'js/ui/thermal-pulse.js', 'js/ui/task-item.js', 'js/ui/block-deviations.js',
    'js/ui/block-close-modal.js', 'js/ui/live-block-context.js', 'js/ui/live-block-card.js'
  ];
  for (const rel of ts24UiFiles) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(/<table\b/i.test(src), false, `Tabla HTML prohibida en ${rel}`);
    assert.equal(/\bpressure\b/i.test(src), false, `Uso prohibido de pressure/psi en ${rel}`);
  }
  assert.ok(fs.readFileSync(path.resolve('js/ui/task-item.js'), 'utf8').includes("mode === 'future'"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runTs24Tests();
  console.log('OK — Tests TS-24 (Bloque Vivo, TaskItem, Opción B, Botón Térmico L3 y Cierre Híbrido) superados.');
}
