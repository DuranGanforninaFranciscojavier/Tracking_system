/**
 * tests/verify-core.mjs — Suite automática sin dependencias (Entrega 1: L1/L2/7.0)
 * Ejecutar con: node tests/verify-core.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import {
  computeAutoSleepMinutes,
  computeLogicalDayIso,
  computeUncoveredWindowMinutes,
  getTimelineAxisBounds,
  hhmmToLogicalMins,
  inferSmartMilestone,
  isWeekendIso,
  minsToHHMM,
  shiftIsoDate
} from '../js/utils/time.js';
import { formatShortTaskLabel, resolveTaskShortLabel } from '../js/utils/tasks.js';
import {
  appendAccumulativeNote,
  pctToSliderPos,
  projectCoactivityMinutes,
  roundFloat2,
  sliderPosToPct
} from '../js/utils/curves.js';
import { getSuggestedObjectTags } from '../js/catalogs/axes-tags.js';
import { DEFAULT_HABITS_CATALOG } from '../js/catalogs/habits.js';
import {
  CHECKIN_IDS, SCHEMA_VERSION, VALID_FONT_SIZES, VIEW_IDS,
  createActiveSession, createEmptyDayRecord, createTimeBlock,
  finalizeActiveSession, normalizeFontSize, splitTimeBlockAtMidpoint, validateDayRecord
} from '../js/schema.js';
import {
  FICHAS_DIARIAS_HEADERS,
  buildAtomicEvents,
  buildDailyCsv,
  computeDayMetrics,
  projectDayToSheetRow
} from '../js/projections.js';
import { migrateRecordToV3 } from '../js/migrate.js';
import {
  enqueueTaskMutation,
  exportFullBackup,
  getDayRecord,
  getSyncQueue,
  importFullBackup,
  remapTaskIdsAcrossDays,
  saveDayPatch,
  saveDayRecord
} from '../js/store.js';

// 1. time.js — corte 05:00, sueño cruzando medianoche, hito inteligente y eje Timeline dinámico
assert.equal(computeLogicalDayIso(new Date(2026, 11, 27, 2, 30)), '2026-12-26');
assert.equal(computeLogicalDayIso(new Date(2026, 11, 27, 5, 0)), '2026-12-27');
assert.equal(shiftIsoDate('2026-12-31', 1), '2027-01-01');
assert.equal(isWeekendIso('2026-12-26'), true);
assert.equal(hhmmToLogicalMins('01:30'), 1530);
assert.equal(minsToHHMM(1530), '01:30');
const sleep = computeAutoSleepMinutes('07:30', hhmmToLogicalMins('23:30'));
assert.equal(sleep?.sueno_m, 480);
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

// 2. curves.js — biyección, zoom 5–25%, huecos y nota acumulativa
assert.ok(pctToSliderPos(25) - pctToSliderPos(5) > 0.4, 'El tramo 5–25% debe ocupar >40% del recorrido');
for (const p of [0, 5, 12.5, 25, 60, 90, 100]) {
  const rt = sliderPosToPct(pctToSliderPos(p));
  assert.ok(Math.abs(rt - p) <= 0.15, `Roundtrip inválido para ${p}: ${rt}`);
}
assert.equal(roundFloat2(null), null);
assert.equal(roundFloat2(0), 0);
assert.equal(roundFloat2(-0), 0);
assert.equal(roundFloat2(7.256), 7.26);
assert.equal(projectCoactivityMinutes(60, 15), 9);
assert.equal(projectCoactivityMinutes(60, null), null);
assert.equal(appendAccumulativeNote('A', 'B'), 'A | B');
assert.equal(appendAccumulativeNote('A | B', 'B'), 'A | B');

// 3. Catálogos de chips, tareas cortas y constantes v3.1
assert.equal(SCHEMA_VERSION, '3.1'); assert.equal(VIEW_IDS[0], 'live'); assert.equal(CHECKIN_IDS.length, 6);
assert.deepEqual([...VALID_FONT_SIZES], ['16.5', '17', '17.5', '18', '18.5', '19', '19.5']);
assert.equal(normalizeFontSize('16'), '16.5'); assert.equal(normalizeFontSize('20.5'), '19.5');
assert.equal(normalizeFontSize('18'), '18'); assert.equal(normalizeFontSize(null), '17.5');
assert.equal(formatShortTaskLabel('Arreglar el coche del taller, urgente'), 'Arreglar el coche');
assert.equal(formatShortTaskLabel('P-014'), 'Tarea');
assert.equal(resolveTaskShortLabel('P-014', [{ id: 'P-014', titulo: 'Comprar pan integral hoy' }]), 'Comprar pan integral');
assert.equal(resolveTaskShortLabel('local_abc', []), 'Tarea');
assert.ok(DEFAULT_HABITS_CATALOG.some((h) => h.id === 'cenar_sin_movil'));
const ocioAmigos = getSuggestedObjectTags('ocio', 'amigos');
assert.ok(ocioAmigos.includes('cochera') && ocioAmigos.includes('cine'));

// 4. Día vacío — regla estricta de huecos (cero falsos ceros) y 42 columnas / 41 CSV
assert.equal(FICHAS_DIARIAS_HEADERS.length, 42);
assert.ok(FICHAS_DIARIAS_HEADERS.includes('descanso_m10_10') && !FICHAS_DIARIAS_HEADERS.includes('descanso_0_10'));
assert.ok(!FICHAS_DIARIAS_HEADERS.includes('valencia_m10_10') && !FICHAS_DIARIAS_HEADERS.includes('energia_m10_10'));
const empty = createEmptyDayRecord('2026-12-26');
assert.equal('clima_emocional' in empty, false);
assert.equal(validateDayRecord(empty).ok, true);
assert.equal(validateDayRecord({ ...empty, sueno: { ...empty.sueno, descanso_m10_10: -6.5 } }).ok, true);
assert.equal(validateDayRecord({ ...empty, sueno: { ...empty.sueno, descanso_m10_10: 12 } }).ok, false);
const emptyRow = projectDayToSheetRow(empty, { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(Object.keys(emptyRow).length, 42);
assert.equal(emptyRow.sueno_m, null); assert.equal(emptyRow.descanso_m10_10, null);
assert.equal(emptyRow.foco_m, null); assert.equal(emptyRow.comp_amigos_m, null);
assert.equal(emptyRow.acostarse_energia_m10_10, null); assert.equal(emptyRow.lab_energia_m10_10, null);
assert.equal(emptyRow.cenar_sin_movil, null); assert.equal(emptyRow.sin_dato_tarde_m, null);
const emptyCsvLines = buildDailyCsv(empty, { habitsCfg: DEFAULT_HABITS_CATALOG }).split('\n');
assert.equal(emptyCsvLines[0].split(',').length, 41);
assert.ok(emptyCsvLines[0].includes('descanso_m10_10') && !emptyCsvLines[0].includes('valencia_m10_10'));

// 5. Ejemplos canónicos L2 + sesión con tope vencido (Poka-Yoke) + invariante emocional
const day = createEmptyDayRecord('2026-12-26');
const b1 = createTimeBlock({ inicio_m: 1320, fin_m: 1440, eje_1_intencion: 'ocio', eje_2_compania: 'amigos', objeto_tags: ['cochera', 'cine'] });
const b2 = createTimeBlock({ inicio_m: 1020, fin_m: 1120, eje_1_intencion: 'gestion', eje_2_compania: 'amigos', objeto_tags: ['coche'], coactividad_dispersion: [{ tipo: 'audio_fondo', pct_0_100: 80 }] });
const b3 = createTimeBlock({ inicio_m: 960, fin_m: 1020, eje_1_intencion: 'descanso', eje_2_compania: 'solo', coactividad_dispersion: [{ tipo: 'trabajo_movil', pct_0_100: 20 }] });
const b4 = createTimeBlock({ inicio_m: 1120, fin_m: 1180, eje_1_intencion: 'foco', eje_2_compania: 'solo', objeto_ref_tipo: 'tarea', objeto_ref_id: 'CutPlanner', micro_cierres_ids: ['P-001'], coactividad_dispersion: [{ tipo: 'feed_scroll', pct_0_100: 15 }] });
const overdue = finalizeActiveSession(createActiveSession({ eje_1_intencion: 'descanso', start_m: 1180, tope_m: 1210 }), 1240);
assert.equal(overdue.length, 2); assert.equal(overdue[0].eje_1_intencion, 'descanso'); assert.equal(overdue[1].eje_1_intencion, 'deriva');
day.bloques_tiempo = [b1, b2, b3, b4, ...overdue];
day.registros_habito.cenar_sin_movil = { habito_id: 'cenar_sin_movil', estado: 'cumplido', metadatos: {} };
assert.equal(splitTimeBlockAtMidpoint(b1).length, 2);

const metricsBase = computeDayMetrics(day, { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(metricsBase.eje_1.foco, 60); assert.equal(metricsBase.eje_1.gestion, 100);
assert.equal(metricsBase.eje_1.ocio, 120); assert.equal(metricsBase.eje_1.descanso, 90);
assert.equal(metricsBase.eje_1.deriva, 30); assert.equal(metricsBase.eje_2.amigos, 220);
assert.equal(metricsBase.coact_stats.feed_scroll.efectivo_m, 9);
assert.equal(metricsBase.coact_stats.audio_fondo.efectivo_m, 80);
assert.equal(metricsBase.coact_stats.trabajo_movil.efectivo_m, 12);
assert.equal(metricsBase.task_mins.CutPlanner, 60);

// Blindaje emocional: valores extremos en registros_emocionales y acostarse_energia no cambian métricas conductuales
const dayPos = {
  ...day,
  sueno: { ...day.sueno, acostarse_energia_m10_10: 8.5 },
  registros_emocionales: [
    { id: 'e_p1', plantilla_id: 'cierre_nocturno', franja: 'noche', metricas: { percepcion_dia_m10_10: 9.5, sensacion_acostarse_m10_10: 9 }, emociones: ['calma'] },
    { id: 'e_p2', plantilla_id: 'nota_libre', franja: 'tarde', metricas: { valencia_m10_10: 9.5, energia_m10_10: 9.25 }, emociones: [] }
  ]
};
const dayNeg = {
  ...day,
  sueno: { ...day.sueno, acostarse_energia_m10_10: -8.5 },
  registros_emocionales: [
    { id: 'e_n1', plantilla_id: 'cierre_nocturno', franja: 'noche', metricas: { percepcion_dia_m10_10: -9.5, sensacion_acostarse_m10_10: -9 }, emociones: ['agotamiento'] },
    { id: 'e_n2', plantilla_id: 'nota_libre', franja: 'tarde', metricas: { valencia_m10_10: -9.5, energia_m10_10: -9.25 }, emociones: [] }
  ]
};
const mPos = computeDayMetrics(dayPos, { habitsCfg: DEFAULT_HABITS_CATALOG });
const mNeg = computeDayMetrics(dayNeg, { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(mPos.micro_victorias_n, mNeg.micro_victorias_n);
assert.equal(mPos.habitos_cumplidos_n, mNeg.habitos_cumplidos_n);
assert.equal(mPos.eje_1.foco, mNeg.eje_1.foco);
const rowPos = projectDayToSheetRow(dayPos, { habitsCfg: DEFAULT_HABITS_CATALOG });
assert.equal(rowPos.cenar_sin_movil, 'cumplido'); assert.equal(rowPos.acostarse_energia_m10_10, 8.5);
assert.equal(rowPos.cierre_dia_m10_10, 9.5); assert.equal(rowPos.emociones_tags, 'calma');
assert.ok(buildAtomicEvents(dayPos).length >= 6);
assert.ok(buildDailyCsv(dayPos).includes('cenar_sin_movil'));

// 6. Migración v2.3 -> v3.1 y v3.0 -> v3.1 (preservando null y clima heredado solo en raw_state_json)
const legacyV2 = {
  schema_version: 2.3, dia_logico: '2026-12-24', tipo_dia: 'laborable',
  checkins: { despertar: '07:00', llegada: '16:15' }, sobremesa_tarde: { hora_acostarse_min: 1410 },
  laboral: { balance: 4.5, desgaste: 6.25, factores: ['ritmo-fluido'], positivo: 'Cerré pieza' },
  bloques_tiempo: [
    { id: 'old1', inicio_min: 1020, fin_min: 1080, categoria: 'social', coactividades: ['audio'], vinculos: [{ tipo: 'tarea', ref_id: 'local_1' }] },
    { id: 'old2', inicio_min: 1080, fin_min: 1140, categoria: 'descanso', limite: { tope_min: 1110 }, calidad: { pureza: 'con_deriva' } }
  ],
  registros_habito: { ducha: { estado: 'cumplido', metadatos: { momento: 'antes_comer', fria_pct: 40 } } }
};
const mig = migrateRecordToV3(legacyV2);
assert.equal(mig.schema_version, '3.1'); assert.equal(mig.checkins.acostarse, '23:30');
assert.equal(mig.bloques_tiempo[0].eje_1_intencion, 'ocio'); assert.equal(mig.bloques_tiempo[0].eje_2_compania, 'amigos');
assert.equal(mig.bloques_tiempo[0].coactividad_dispersion[0].tipo, 'audio_fondo');
assert.equal(mig.bloques_tiempo.length, 3); assert.equal(mig.bloques_tiempo[2].eje_1_intencion, 'deriva');
assert.equal(mig.registros_emocionales.find((r) => r.plantilla_id === 'cierre_laboral')?.metricas?.lab_energia_m10_10, -6.25);

const v30Pop = {
  schema_version: '3.0', fecha_iso: '2026-12-25', sueno: { descanso_0_10: 7.5 },
  clima_emocional: { valencia_m10_10: 3, energia_0_10: 8, cansancio_0_10: 2.5, emociones_tags: ['alegria'] },
  registros_emocionales: [{ id: 'e1', plantilla_id: 'cierre_laboral', metricas: { balance_m10_10: 2, desgaste_0_10: 4.5 } }]
};
const mig30Pop = migrateRecordToV3(v30Pop);
assert.equal(validateDayRecord(mig30Pop).ok, true);
assert.equal(mig30Pop.sueno.descanso_m10_10, 5);
assert.equal(mig30Pop.registros_emocionales[0].metricas.lab_energia_m10_10, -4.5);
const mig30Row = projectDayToSheetRow(mig30Pop);
assert.equal(Object.keys(mig30Row).length, 42);
assert.equal(JSON.parse(mig30Row.raw_state_json).clima_emocional.valencia_m10_10, 3);
assert.equal(mig30Row.emociones_tags, null);

const v30Null = {
  schema_version: '3.0', fecha_iso: '2026-12-23', sueno: { descanso_0_10: null },
  clima_emocional: { valencia_m10_10: null, energia_0_10: null, cansancio_0_10: null, emociones_tags: [] },
  registros_emocionales: [{ id: 'e2', plantilla_id: 'cierre_laboral', metricas: { balance_m10_10: null, desgaste_0_10: null } }]
};
const mig30Null = migrateRecordToV3(v30Null);
assert.equal(mig30Null.sueno.descanso_m10_10, null);
assert.equal('clima_emocional' in mig30Null, false);
assert.equal(mig30Null.sueno.acostarse_energia_m10_10, null);
assert.equal(mig30Null.registros_emocionales[0].metricas.lab_energia_m10_10, undefined);

saveDayRecord(mig); saveDayPatch('2026-12-24', { nota_breve: 'ok' });
assert.ok(getSyncQueue().includes('2026-12-24'));
enqueueTaskMutation({ op: 'create', local_id: 'local_1', payload: { titulo: 'Prueba' } });
assert.equal(remapTaskIdsAcrossDays({ local_1: 'P-042' }), 1);
assert.equal(getDayRecord('2026-12-24').bloques_tiempo[0].objeto_ref_id, 'P-042');
assert.equal(importFullBackup(exportFullBackup()).imported_days >= 1, true);

// 7. Code.gs — sintaxis y paridad exacta de FICHAS_DIARIAS_HEADERS (42 cols)
const codeGs = fs.readFileSync(path.resolve('apps-script/Code.gs'), 'utf8');
new vm.Script(codeGs, { filename: 'apps-script/Code.gs' });
const hdrMatch = codeGs.match(/const FICHAS_DIARIAS_HEADERS = (\[[\s\S]*?\]);/);
assert.ok(hdrMatch, 'No se encontró FICHAS_DIARIAS_HEADERS en Code.gs');
const gsHeaders = Array.from(vm.runInNewContext(hdrMatch[1]));
assert.equal(gsHeaders.length, 42);
assert.deepEqual(gsHeaders, [...FICHAS_DIARIAS_HEADERS]);

// 8. Fronteras arquitectónicas: 0 DOM en núcleo y tope <= 300 L en todo .js/.css/.gs
const nonDomFiles = [
  'js/utils/time.js', 'js/utils/curves.js', 'js/utils/tasks.js', 'js/catalogs/axes-tags.js',
  'js/catalogs/habits.js', 'js/catalogs/templates.js', 'js/schema.js',
  'js/projections.js', 'js/migrate.js', 'js/store-io.js', 'js/store.js', 'js/sync.js'
];
for (const f of nonDomFiles) {
  const src = fs.readFileSync(path.resolve(f), 'utf8');
  assert.equal(/\bdocument\./.test(src), false, `Acceso prohibido a DOM en ${f}`);
}
const checkLimit = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.git') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) checkLimit(full);
    else if (/\.(js|css|gs)$/.test(ent.name)) {
      const lines = fs.readFileSync(full, 'utf8').trimEnd().split('\n').length;
      assert.ok(lines <= 300, `${full} supera 300 líneas (${lines})`);
    }
  }
};
checkLimit(process.cwd());

// 9. sync.js — roundtrip simulado sin red real (pushDayRecord + pullDayRecord)
const { setSyncConfig, pushDayRecord, pullDayRecord } = await import('../js/sync.js');
let lastPostBody = null;
globalThis.fetch = async (url, init = {}) => {
  if (init.method === 'POST') {
    lastPostBody = JSON.parse(init.body);
    return { json: async () => ({ ok: true }) };
  }
  if (String(url).includes('action=getDay')) {
    return { json: async () => ({ ok: true, found: true, raw_state: lastPostBody.raw_state }) };
  }
  return { json: async () => ({ ok: true, status: 'ok' }) };
};
setSyncConfig({ endpointUrl: 'https://example.invalid/exec', token: 'test-token' });
const pushRes = await pushDayRecord(dayPos);
assert.equal(pushRes.ok, true);
assert.equal(lastPostBody.action, 'upsertDay');
const pulled = await pullDayRecord('2026-12-26');
assert.equal(pulled.fecha_iso, '2026-12-26');
assert.equal(pulled.bloques_tiempo.length, dayPos.bloques_tiempo.length);

console.log(`OK — Todos los tests v3.1 (L1/L2/7.0), migración v2.3/v3.0->v3.1, sync roundtrip, paridad Code.gs (${gsHeaders.length} columnas) y límites <= 300 L superados.`);
