/**
 * tests/verify-core.mjs — Suite automática sin dependencias (v3.1 / TS-12)
 * Ejecutar con: node tests/verify-core.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  computeAutoSleepMinutes, computeLogicalDayIso, computeUncoveredWindowMinutes,
  getTimelineAxisBounds, hhmmToLogicalMins, inferSmartMilestone, isWeekendIso,
  minsToHHMM, shiftIsoDate
} from '../js/utils/time.js';
import {
  buildTaskTree, filterTasksForBlockMode, formatShortTaskLabel,
  getValidParentOptions, resolveTaskShortLabel
} from '../js/utils/tasks.js';
import {
  applyPresetToTasks, DEFAULT_TASK_PRESETS, groupByPriorityBands
} from '../js/catalogs/task-presets.js';
import {
  appendAccumulativeNote, pctToSliderPos, projectCoactivityMinutes,
  roundFloat2, sliderPosToPct
} from '../js/utils/curves.js';
import { getSuggestedObjectTags } from '../js/catalogs/axes-tags.js';
import { DEFAULT_HABITS_CATALOG, normalizeHabitDefinition } from '../js/catalogs/habits.js';
import { normalizeTemplateConfig } from '../js/catalogs/templates.js';
import {
  CHECKIN_IDS, SCHEMA_VERSION, VALID_FONT_SIZES, VIEW_IDS,
  createActiveSession, createEmptyDayRecord, createTimeBlock,
  finalizeActiveSession, normalizeFontSize, splitTimeBlockAtMidpoint, validateDayRecord
} from '../js/schema.js';
import {
  EVENT_HEADERS, FICHAS_DIARIAS_HEADERS, buildAtomicEvents,
  buildDailyCsv, computeDayMetrics, projectDayToSheetRow
} from '../js/projections.js';
import { migrateRecordToV3 } from '../js/migrate.js';
import { buildTelemetryRebuildPayload, rebuildTelemetryFromRaw } from '../js/rebuild.js';
import {
  enqueueTaskMutation, exportFullBackup, getDayRecord, getSyncQueue, getTaskPresets,
  getTemplatesCfg, importFullBackup, remapTaskIdsAcrossDays, saveDayPatch, saveDayRecord, saveTaskPresets
} from '../js/store.js';
import { runAppsScriptTests } from './verify-apps-script.mjs';
import { runTs14Tests } from './verify-ts14.mjs';
import { runTs15Tests } from './verify-ts15.mjs';
import { runTs16Tests } from './verify-ts16.mjs';
import { runTs18Tests } from './verify-ts18.mjs';

// 1. time.js — corte 05:00, sueño cruzando medianoche, hito inteligente y eje Timeline dinámico
assert.equal(computeLogicalDayIso(new Date(2026, 11, 27, 2, 30)), '2026-12-26');
assert.equal(computeLogicalDayIso(new Date(2026, 11, 27, 5, 0)), '2026-12-27');
assert.equal(shiftIsoDate('2026-12-31', 1), '2027-01-01');
assert.equal(isWeekendIso('2026-12-26'), true);
assert.equal(hhmmToLogicalMins('01:30'), 1530);
assert.equal(minsToHHMM(1530), '01:30');
assert.equal(computeAutoSleepMinutes('07:30', hhmmToLogicalMins('23:30'))?.sueno_m, 480);
assert.equal(computeAutoSleepMinutes('07:30', null), null);
assert.equal(computeUncoveredWindowMinutes([[960, 1080], [1020, 1140]]), 150);

const emptyDayForAxis = createEmptyDayRecord('2026-12-26');
assert.deepEqual(getTimelineAxisBounds(emptyDayForAxis), { hora_min: 300, hora_max: 1740, isDynamicStart: false, isDynamicEnd: false, isDynamic: false });
const wakeDay = createEmptyDayRecord('2026-12-26');
wakeDay.sueno.hora_despertar = '07:33';
assert.deepEqual(getTimelineAxisBounds(wakeDay), { hora_min: 450, hora_max: 1740, isDynamicStart: true, isDynamicEnd: false, isDynamic: true });
wakeDay.sueno.hora_acostarse_m = 1410;
assert.deepEqual(getTimelineAxisBounds(wakeDay), { hora_min: 450, hora_max: 1410, isDynamicStart: true, isDynamicEnd: true, isDynamic: true });
wakeDay.bloques_tiempo = [createTimeBlock({ inicio_m: 1400, fin_m: 1470 })];
assert.equal(getTimelineAxisBounds(wakeDay).hora_max, 1470);
wakeDay.bloques_tiempo = [];
assert.equal(inferSmartMilestone(emptyDayForAxis, new Date(2026, 11, 26, 8, 0)), 'despertar');
wakeDay.checkins.despertar = '07:33';
for (const jt of ['finde', 'festivo', 'atipico']) {
  wakeDay.jornada_tipo = jt;
  assert.notEqual(inferSmartMilestone(wakeDay, new Date(2026, 11, 26, 16, 10)), 'llegada');
}
wakeDay.jornada_tipo = 'laborable';
assert.equal(inferSmartMilestone(wakeDay, new Date(2026, 11, 26, 16, 10)), 'llegada');
wakeDay.checkins.llegada = '16:15'; wakeDay.checkins.comer = '14:30'; wakeDay.checkins.ducha = '16:30';
assert.equal(inferSmartMilestone(wakeDay, new Date(2026, 11, 26, 21, 15)), 'cenar');
wakeDay.checkins.cenar = '21:15';
assert.equal(inferSmartMilestone(wakeDay, new Date(2026, 11, 26, 23, 0)), 'acostarse');

// 2. curves.js — biyección, zoom 5–25%, redondeo y nota acumulativa
assert.ok(pctToSliderPos(25) - pctToSliderPos(5) > 0.4);
for (const p of [0, 5, 12.5, 25, 60, 90, 100]) {
  assert.ok(Math.abs(sliderPosToPct(pctToSliderPos(p)) - p) <= 0.15);
}
assert.equal(roundFloat2(null), null); assert.equal(roundFloat2(0), 0);
assert.equal(roundFloat2(-0), 0); assert.equal(roundFloat2(7.256), 7.26);
assert.equal(projectCoactivityMinutes(60, 15), 9); assert.equal(projectCoactivityMinutes(60, null), null);
assert.equal(appendAccumulativeNote('A', 'B'), 'A | B'); assert.equal(appendAccumulativeNote('A | B', 'B'), 'A | B');

// 3. Catálogos, Config_Plantillas 6 cols (icono), tareas cortas y constantes v3.1
assert.equal(SCHEMA_VERSION, '3.1'); assert.equal(VIEW_IDS[0], 'live'); assert.equal(CHECKIN_IDS.length, 6);
assert.deepEqual([...VALID_FONT_SIZES], ['16.5', '17', '17.5', '18', '18.5', '19', '19.5']);
assert.equal(normalizeFontSize('16'), '16.5'); assert.equal(normalizeFontSize('20.5'), '19.5');
assert.equal(normalizeFontSize('18'), '18'); assert.equal(normalizeFontSize(null), '17.5');
assert.equal(formatShortTaskLabel('Arreglar el coche del taller, urgente'), 'Arreglar el coche');
assert.equal(formatShortTaskLabel('P-014'), 'Tarea');
assert.equal(resolveTaskShortLabel('P-014', [{ id: 'P-014', titulo: 'Comprar pan integral hoy' }]), 'Comprar pan integral');
assert.equal(resolveTaskShortLabel('local_abc', []), 'Tarea');
assert.equal(normalizeTemplateConfig({ id: 'nota_libre', nombre: 'Nota libre' })?.icono, '✍️');
assert.ok(getTemplatesCfg().every((t) => Boolean(t.icono)));
assert.ok(DEFAULT_HABITS_CATALOG.some((h) => h.id === 'cenar_sin_movil'));
const ocioAmigos = getSuggestedObjectTags('ocio', 'amigos');
assert.ok(ocioAmigos.includes('cochera') && ocioAmigos.includes('cine'));

// 4. Día vacío (42 cols / 41 CSV) y cero clima_emocional residual
assert.equal(FICHAS_DIARIAS_HEADERS.length, 42);
assert.equal(EVENT_HEADERS.length, 8);
assert.ok(FICHAS_DIARIAS_HEADERS.includes('descanso_m10_10') && !FICHAS_DIARIAS_HEADERS.includes('descanso_0_10'));
assert.ok(!FICHAS_DIARIAS_HEADERS.includes('valencia_m10_10') && !FICHAS_DIARIAS_HEADERS.includes('energia_m10_10'));
const empty = createEmptyDayRecord('2026-12-26');
assert.equal('clima_emocional' in empty, false);
assert.equal(validateDayRecord(empty).ok, true);
assert.equal(validateDayRecord({ ...empty, sueno: { ...empty.sueno, descanso_m10_10: -6.5 } }).ok, true);
assert.equal(validateDayRecord({ ...empty, sueno: { ...empty.sueno, descanso_m10_10: 12 } }).ok, false);
const emptyRow = projectDayToSheetRow(empty, { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(Object.keys(emptyRow).length, 42);
assert.equal('clima_emocional' in JSON.parse(emptyRow.raw_state_json), false);
assert.equal(emptyRow.sueno_m, null); assert.equal(emptyRow.foco_m, null);
assert.equal(emptyRow.micro_victorias_n, null); assert.equal(emptyRow.sin_dato_tarde_m, null);
const emptyCsvLines = buildDailyCsv(empty, { habitsCfg: DEFAULT_HABITS_CATALOG }).split('\n');
assert.equal(emptyCsvLines[0].split(',').length, 41);

// 5. Regresión TS-12 Bug 1: micro_victorias_n blindado (solo hábitos verificables marcados como micro_victoria)
const focoNoHabit = createEmptyDayRecord('2026-12-27');
focoNoHabit.bloques_tiempo = [createTimeBlock({ inicio_m: 540, fin_m: 630, eje_1_intencion: 'foco', eje_2_compania: 'amigos' })];
focoNoHabit.registros_emocionales = [
  { id: 's1', plantilla_id: 'sintesis_bloque', franja: 'bloque', metricas: { balance_m10_10: 9, presencia_0_10: 10 }, emociones: ['calma'] },
  { id: 'n1', plantilla_id: 'nota_libre', franja: 'tarde', metricas: { valencia_m10_10: 8, energia_m10_10: 7 }, emociones: [] }
];
const mFocoNoHab = computeDayMetrics(focoNoHabit, { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(mFocoNoHab.habitos_cumplidos_n, 0);
assert.equal(mFocoNoHab.micro_victorias_n, 0, 'Foco o registros emocionales jamás deben sumar micro_victorias_n');
assert.equal('clima_emocional' in JSON.parse(projectDayToSheetRow(focoNoHabit).raw_state_json), false);

const emoOnly = createEmptyDayRecord('2026-12-28');
emoOnly.registros_emocionales = [{ id: 'e_only', plantilla_id: 'cierre_nocturno', franja: 'noche', metricas: { percepcion_dia_m10_10: 10 }, emociones: ['alegria'] }];
assert.equal(computeDayMetrics(emoOnly, { habitsCfg: DEFAULT_HABITS_CATALOG }).micro_victorias_n, null);

const nonMvHabitDay = createEmptyDayRecord('2026-12-29');
nonMvHabitDay.registros_habito.fregar_platos = { habito_id: 'fregar_platos', estado: 'cumplido', metadatos: {} };
const habWithFregar = DEFAULT_HABITS_CATALOG.map((h) => (h.id === 'fregar_platos' ? { ...h, estado_vida: 'activo' } : h));
const mNonMv = computeDayMetrics(nonMvHabitDay, { habitsCfg: habWithFregar });
assert.equal(mNonMv.habitos_cumplidos_n, 1); assert.equal(mNonMv.micro_victorias_n, 0);

// 6. Ejemplos canónicos L2 + tope vencido + blindaje emocional
const day = createEmptyDayRecord('2026-12-26');
const b1 = createTimeBlock({ inicio_m: 1320, fin_m: 1440, eje_1_intencion: 'ocio', eje_2_compania: 'amigos', objeto_tags: ['cochera', 'cine'] });
const b2 = createTimeBlock({ inicio_m: 1020, fin_m: 1120, eje_1_intencion: 'gestion', eje_2_compania: 'amigos', objeto_tags: ['coche'], coactividad_dispersion: [{ tipo: 'audio_fondo', pct_0_100: 80 }] });
const b3 = createTimeBlock({ inicio_m: 960, fin_m: 1020, eje_1_intencion: 'descanso', eje_2_compania: 'solo', coactividad_dispersion: [{ tipo: 'trabajo_movil', pct_0_100: 20 }] });
const b4 = createTimeBlock({ inicio_m: 1120, fin_m: 1180, eje_1_intencion: 'foco', eje_2_compania: 'solo', objeto_ref_tipo: 'tarea', objeto_ref_id: 'CutPlanner', coactividad_dispersion: [{ tipo: 'feed_scroll', pct_0_100: 15 }] });
const overdue = finalizeActiveSession(createActiveSession({ eje_1_intencion: 'descanso', start_m: 1180, tope_m: 1210 }), 1240);
assert.equal(overdue.length, 2); assert.equal(overdue[1].eje_1_intencion, 'deriva');
day.bloques_tiempo = [b1, b2, b3, b4, ...overdue];
day.registros_habito.cenar_sin_movil = { habito_id: 'cenar_sin_movil', estado: 'cumplido', metadatos: {} };
assert.equal(splitTimeBlockAtMidpoint(b1).length, 2);
const mBase = computeDayMetrics(day, { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(mBase.eje_1.foco, 60); assert.equal(mBase.eje_2.amigos, 220);
assert.equal(mBase.coact_stats.feed_scroll.efectivo_m, 9); assert.equal(mBase.micro_victorias_n, 1);

const dayPos = { ...day, registros_emocionales: [{ id: 'ep', plantilla_id: 'cierre_nocturno', franja: 'noche', metricas: { percepcion_dia_m10_10: 9.5 }, emociones: ['calma'] }] };
const dayNeg = { ...day, registros_emocionales: [{ id: 'en', plantilla_id: 'cierre_nocturno', franja: 'noche', metricas: { percepcion_dia_m10_10: -9.5 }, emociones: ['agotamiento'] }] };
assert.equal(computeDayMetrics(dayPos, { habitsCfg: DEFAULT_HABITS_CATALOG }).micro_victorias_n, 1);
assert.equal(computeDayMetrics(dayNeg, { habitsCfg: DEFAULT_HABITS_CATALOG }).micro_victorias_n, 1);
assert.ok(buildAtomicEvents(dayPos).length >= 6);

// 7. Migración v2.3/v3.0 -> v3.1 (preservando null y clima legado en raw_state_json)
const mig = migrateRecordToV3({
  schema_version: 2.3, dia_logico: '2026-12-24', tipo_dia: 'laborable',
  checkins: { despertar: '07:00' }, sobremesa_tarde: { hora_acostarse_min: 1410 },
  laboral: { balance: 4.5, desgaste: 6.25, factores: ['ritmo-fluido'] },
  bloques_tiempo: [{ id: 'old1', inicio_min: 1020, fin_min: 1080, categoria: 'social', coactividades: ['audio'], vinculos: [{ tipo: 'tarea', ref_id: 'local_1' }] }]
});
assert.equal(mig.schema_version, '3.1'); assert.equal(mig.bloques_tiempo[0].eje_2_compania, 'amigos');
assert.equal(mig.registros_emocionales.find((r) => r.plantilla_id === 'cierre_laboral')?.metricas?.lab_energia_m10_10, -6.25);

const mig30Pop = migrateRecordToV3({
  schema_version: '3.0', fecha_iso: '2026-12-25', sueno: { descanso_0_10: 7.5 },
  clima_emocional: { valencia_m10_10: 3, energia_0_10: 8, cansancio_0_10: 2.5, emociones_tags: ['alegria'] }
});
assert.equal(mig30Pop.sueno.descanso_m10_10, 5);
assert.equal(JSON.parse(projectDayToSheetRow(mig30Pop).raw_state_json).clima_emocional.valencia_m10_10, 3);
const mig30Null = migrateRecordToV3({
  schema_version: '3.0', fecha_iso: '2026-12-23', sueno: { descanso_0_10: null },
  clima_emocional: { valencia_m10_10: null, contexto_breve: '   ', emociones_tags: [] }
});
assert.equal('clima_emocional' in mig30Null, false);

// 8. Reconstrucción desde Backup_Raw (deduplicación + sueño entre días)
const rb = buildTelemetryRebuildPayload([
  { schema_version: '3.0', fecha_iso: '2026-12-25', checkins: { acostarse: '23:30' }, updated_at_iso: '2026-12-25T23:35:00Z' },
  { schema_version: '3.1', fecha_iso: '2026-12-26', checkins: { despertar: '07:30' }, bloques_tiempo: [b4], updated_at_iso: '2026-12-26T20:00:00Z' },
  { schema_version: '3.1', fecha_iso: '2026-12-26', checkins: { despertar: '07:30' }, updated_at_iso: '2026-12-26T08:00:00Z' }
], { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(rb.migratedDays.length, 2);
const suenoCol = FICHAS_DIARIAS_HEADERS.indexOf('sueno_m');
assert.equal(rb.payload.fichas_rows[1][suenoCol], 480);
assert.equal(rb.payload.fichas_headers.length, 42);
assert.equal(rb.payload.eventos_headers.length, 8);
assert.equal(rb.payload.schema_snapshot.schema_version, '3.1');

saveDayRecord(mig); saveDayPatch('2026-12-24', { nota_breve: 'ok' });
assert.ok(getSyncQueue().includes('2026-12-24'));
enqueueTaskMutation({ op: 'create', local_id: 'local_1', payload: { titulo: 'Prueba' } });
assert.equal(remapTaskIdsAcrossDays({ local_1: 'P-042' }), 1);
assert.equal(getDayRecord('2026-12-24').bloques_tiempo[0].objeto_ref_id, 'P-042');
saveTaskPresets([...DEFAULT_TASK_PRESETS, { id: 'custom_1', icono: '🧪', nombre: 'Custom', layout: 'lista', agrupar_por: 'ninguno', filtros: { estados: ['activa'] }, orden: 'prioridad', en_live: true }]);
assert.equal(importFullBackup(exportFullBackup()).imported_days >= 1, true);
assert.ok(getTaskPresets().some((p) => p.id === 'custom_1'));

// 8b. TS-13: recoger_habitacion -> gestion, árbol/herencia/ciclos/anti-H6, presets y filtro por modo
const recHabit = DEFAULT_HABITS_CATALOG.find((h) => h.id === 'recoger_habitacion');
assert.equal(recHabit?.grupo, 'gestion'); assert.equal(recHabit?.categoria_default, 'gestion');
const recMigrated = normalizeHabitDefinition({ id: 'recoger_habitacion', nombre: 'Recoger', grupo: 'cuidado', categoria_default: 'cuidado' });
assert.equal(recMigrated.grupo, 'gestion'); assert.equal(recMigrated.categoria_default, 'gestion');

const sampleTasks = [
  { id: 'P-001', titulo: 'Vaciado inicial', estado: 'activa', prioridad: 5, padre_id: 'ninguno', modo_vinculado: 'gestion', area: 'Sistemas', icono: '🧭' },
  { id: 'P-006', titulo: 'Cribado Google Keep', estado: 'activa', prioridad: '', padre_id: 'P-001', entorno: 'movil', peso: 'micro' },
  { id: 'P-007', titulo: 'Etiquetar notas', estado: 'activa', prioridad: '', padre_id: 'P-006', entorno: 'pc', peso: 'medio' },
  { id: 'P-004', titulo: 'CutPlanner', estado: 'activa', prioridad: 5, padre_id: 'ninguno', modo_vinculado: 'foco', area: 'Trabajo', icono: '📐' },
  { id: 'P-003', titulo: 'Correo Rayca', estado: 'activa', prioridad: 4, padre_id: 'ninguno', fecha_limite: '2027-01-04', modo_vinculado: 'gestion', entorno: 'pc', peso: 'medio' },
  { id: 'P-002', titulo: 'Pedir filtro coche', estado: 'activa', prioridad: 3, padre_id: 'ninguno', modo_vinculado: 'gestion', entorno: 'calle', peso: 'micro' },
  { id: 'P-011', titulo: 'Idea congelada', estado: 'pausa', prioridad: 1, padre_id: 'ninguno' },
  { id: 'P-020', titulo: 'Ciclo A', estado: 'activa', prioridad: 2, padre_id: 'P-021' },
  { id: 'P-021', titulo: 'Ciclo B', estado: 'activa', prioridad: 2, padre_id: 'P-020' }
];
const tree = buildTaskTree(sampleTasks, { 'P-001': 2 });
assert.equal(tree.byId.get('P-006').importancia_efectiva, 5); assert.equal(tree.byId.get('P-006').importancia_heredada, true);
assert.equal(tree.byId.get('P-006').area_efectiva, 'Sistemas'); assert.equal(tree.byId.get('P-006').modo_efectivo, 'gestion');
assert.equal(tree.byId.get('P-007').profundidad_real, 3); assert.equal(tree.byId.get('P-007').puede_tener_hijos, false);
assert.equal(tree.byId.get('P-001').es_contenedor, true); assert.equal(tree.byId.get('P-001').progreso_pct, 67);
assert.equal(tree.byId.get('P-004').sin_despiece, true); assert.equal(tree.byId.get('P-011').es_archivo, true);
assert.ok(tree.byId.get('P-020') && tree.byId.get('P-021'));
assert.ok(!getValidParentOptions(tree.nodes, 'P-001').some((n) => ['P-001', 'P-006', 'P-007', 'P-011'].includes(n.id)));

const presetById = (id) => DEFAULT_TASK_PRESETS.find((p) => p.id === id);
const ahoraFoco = applyPresetToTasks(tree, presetById('ahora'), { liveMode: 'foco' });
assert.deepEqual(ahoraFoco.map((n) => n.id), ['P-004']);
assert.deepEqual(applyPresetToTasks(tree, presetById('vencimientos')).map((n) => n.id), ['P-003']);
assert.ok(applyPresetToTasks(tree, presetById('remate')).some((n) => n.id === 'P-001'));
assert.ok(applyPresetToTasks(tree, presetById('salidas')).some((n) => n.id === 'P-002'));
assert.equal(applyPresetToTasks(tree, presetById('rafagas')).length, 0); // P-006 es contenedor en sampleTasks
assert.ok(!applyPresetToTasks(tree, presetById('mapa')).some((n) => n.id === 'P-011'));
const bands = groupByPriorityBands(applyPresetToTasks(tree, presetById('ahora'), { liveMode: null }));
assert.equal(bands[0].fixed, true); assert.equal(bands[1].defaultOpen, true); assert.equal(bands[2].defaultOpen, false);
assert.deepEqual(filterTasksForBlockMode(sampleTasks, 'foco').map((n) => n.id), ['P-004']);
assert.ok(filterTasksForBlockMode(sampleTasks, 'foco', { includeAll: true }).length >= 6);

// 9. Pruebas Apps Script 3 capas (Code.gs + BackupRaw.gs + Planificacion.gs), TS-14, TS-15, TS-16 y TS-18
runAppsScriptTests(FICHAS_DIARIAS_HEADERS, EVENT_HEADERS);
runTs14Tests(); runTs15Tests(); runTs16Tests(); runTs18Tests();

// 10. Fronteras arquitectónicas: 0 DOM en núcleo y <= 300 L en todo .js/.css/.gs/.mjs
const nonDomFiles = [
  'js/utils/time.js', 'js/utils/day-slots.js', 'js/utils/span-milestones.js', 'js/utils/curves.js', 'js/utils/tasks.js',
  'js/utils/calibration.js', 'js/utils/scheduler.js',
  'js/catalogs/axes-tags.js', 'js/catalogs/habits.js', 'js/catalogs/templates.js', 'js/catalogs/task-presets.js',
  'js/schema.js', 'js/projections.js', 'js/migrate.js', 'js/store-io.js', 'js/store.js', 'js/sync.js', 'js/rebuild.js'
];
for (const f of nonDomFiles) {
  assert.equal(/\bdocument\./.test(fs.readFileSync(path.resolve(f), 'utf8')), false, `DOM prohibido en ${f}`);
}
const checkLimit = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.git') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) checkLimit(full);
    else if (/\.(js|css|gs|mjs)$/.test(ent.name)) {
      const lines = fs.readFileSync(full, 'utf8').trimEnd().split('\n').length;
      assert.ok(lines <= 300, `${full} supera 300 líneas (${lines})`);
    }
  }
};
checkLimit(process.cwd());

// 11. sync.js + rebuildTelemetryFromRaw roundtrip simulado
const { setSyncConfig, pushDayRecord, pullDayRecord } = await import('../js/sync.js');
let lastPostBody = null;
globalThis.fetch = async (url, init = {}) => {
  if (init.method === 'POST') {
    lastPostBody = JSON.parse(init.body);
    return { json: async () => ({ ok: true, schema_saved: true }) };
  }
  if (String(url).includes('action=getDay')) return { json: async () => ({ ok: true, found: true, raw_state: lastPostBody.raw_state }) };
  if (String(url).includes('action=getAllRawDays')) return { json: async () => ({ ok: true, raw_days: [dayPos], errors: [] }) };
  return { json: async () => ({ ok: true, status: 'ok' }) };
};
setSyncConfig({ endpointUrl: 'https://example.invalid/exec', token: 'test-token' });
assert.equal((await pushDayRecord(dayPos)).ok, true);
assert.equal((await pullDayRecord('2026-12-26')).fecha_iso, '2026-12-26');
const rbRes = await rebuildTelemetryFromRaw();
assert.equal(rbRes.ok, true); assert.equal(rbRes.days, 1); assert.equal(lastPostBody.action, 'rebuildTelemetry');

console.log('OK — Tests v3.4 (TS-13..TS-16 + TS-18), scheduler ATC+2opt, akrasia α, calibración, 3 capas y <= 300 L superados.');
