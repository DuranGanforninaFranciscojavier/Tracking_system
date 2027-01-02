/**
 * tests/verify-ts23.mjs — Suite exhaustiva TS-23 (v4.0: 23/7/43/8 cols + motores puros 0 DOM)
 */
import assert from 'node:assert/strict';

import { DEFAULT_HABITS_CATALOG, HABITS_CFG_HEADERS, normalizeHabitDefinition } from '../js/catalogs/habits.js';
import {
  applyBedtimeToFloatingHabits, deriveHabitWindowStatus, setHabitDayOverride, setHabitDayState
} from '../js/utils/habits-day.js';
import { DEFAULT_TEMPLATES_CATALOG, TEMPLATES_CFG_HEADERS, normalizeTemplateConfig } from '../js/catalogs/templates.js';
import { computeEpisodeMetrics, computeThermalHoldIntensity, recordEpisodePulse } from '../js/utils/episodes.js';
import {
  COACTIVIDADES_V4, DEFAULT_ALLOWED_COACTIVITIES, DEFAULT_WORK_CALENDAR,
  filterValidCoactivities, getAllowedCoactivities, resolveCommitmentsForDate, resolveWorkCalendarForDate
} from '../js/catalogs/config-files.js';
import { COACTIVIDAD_META } from '../js/catalogs/axes-tags.js';
import { COACTIVIDAD_TIPOS, SCHEMA_VERSION, createEmptyDayRecord, createTimeBlock, validateDayRecord } from '../js/schema.js';
import { closeBlockContainer, evaluateHealthyDrift } from '../js/utils/block-container.js';
import { migrateRecordToV3 } from '../js/migrate.js';
import { EVENT_HEADERS, FICHAS_DIARIAS_HEADERS, buildAtomicEvents, computeDayMetrics, projectDayToSheetRow } from '../js/projections.js';
import { buildTelemetryRebuildPayload } from '../js/rebuild.js';
import { evaluateLeisureProvision } from '../js/utils/leisure-provider.js';
import { classifyMicroBreakMinutes, computeMicroBreakBudget, computeProrrogaMetrics, evaluateBlockPolicy } from '../js/utils/block-policies.js';
import { buildActionListLayer4 } from '../js/utils/oracle-layer4.js';

export function runTs23Tests() {
  assert.equal(SCHEMA_VERSION, '4.0');

  // 1. Config_Habitos (23 cols) + absorción de hitos + habitos_dia overrides/limpieza
  assert.equal(HABITS_CFG_HEADERS.length, 23);
  for (const id of ['despertar', 'llegada', 'desayuno', 'comer', 'ducha', 'cenar', 'acostarse']) {
    assert.ok(DEFAULT_HABITS_CATALOG.some((h) => h.id === id), `Falta hábito nativo ${id}`);
  }
  const med = normalizeHabitDefinition({ id: 'meditacion', nombre: 'Meditar', rol: 'accion', modo: 'cuidado', repetible_dia: 1, estado_vida: 'activo', dur_std_m: 15 });
  const comer = DEFAULT_HABITS_CATALOG.find((h) => h.id === 'comer');
  const ducha = DEFAULT_HABITS_CATALOG.find((h) => h.id === 'ducha');
  let hd = {};
  hd = setHabitDayOverride(hd, comer, { hora_m: 840, margen_m: 30, ritmo: 'min' });
  assert.equal(hd.comer.override.ritmo, 'min');
  const winOut = deriveHabitWindowStatus(comer, hd.comer, { isLab: true, nowM: 900 });
  assert.equal(winOut.fuera_de_ventana, true);
  assert.equal('fuera_de_ventana' in hd.comer, false, 'fuera_de_ventana nunca se persiste');
  hd = setHabitDayState(hd, comer, 'hecho', { bloque_id: 'b_comer' });
  assert.equal('override' in hd.comer, false, 'override se borra al pasar a hecho');
  hd = setHabitDayOverride(hd, comer, { hora_m: 900 });
  hd = setHabitDayState(hd, comer, 'omitido');
  assert.equal('override' in hd.comer, false, 'override se borra al pasar a omitido');
  hd = setHabitDayState(hd, med, 'hecho', { sesion: { bloque_id: 'm1', datos: { minutos_m: 10 } } });
  hd = setHabitDayState(hd, med, 'hecho', { sesion: { bloque_id: 'm2', datos: { minutos_m: 15 } } });
  assert.equal(hd.meditacion.sesiones.length, 2, 'repetible_dia=1 acumula sesiones');
  hd = applyBedtimeToFloatingHabits(hd, [ducha, comer], true);
  assert.equal(hd.ducha.estado, 'omitido', 'flotante pendiente pasa a omitido al acostarse');

  // 2. Config_Plantillas (7 cols) + registro_despertar + episodio_vivo (0 impacto en métricas)
  assert.equal(TEMPLATES_CFG_HEADERS.length, 7);
  assert.equal(TEMPLATES_CFG_HEADERS[5], 'emociones_prioritarias');
  const epTpl = DEFAULT_TEMPLATES_CATALOG.find((t) => t.id === 'episodio_vivo');
  assert.ok(epTpl && DEFAULT_TEMPLATES_CATALOG.some((t) => t.id === 'registro_despertar'));
  assert.deepEqual([...epTpl.emociones_prioritarias], ['Atasco', 'Agobio', 'Frustración', 'Fatiga']);
  const normEp = normalizeTemplateConfig({ id: 'episodio_vivo', emociones_prioritarias: 'Atasco, Ansiedad' });
  assert.deepEqual(normEp.emociones_prioritarias, ['Atasco', 'Ansiedad']);
  const iLow = computeThermalHoldIntensity(300);
  const iHigh = computeThermalHoldIntensity(2200);
  assert.ok(iHigh > iLow && iLow >= 0 && iHigh <= 10);
  let recs = [];
  const ep1 = recordEpisodePulse(recs, { ts: '2027-01-01T16:00:00Z', intensidad: 4.5, bloque_id: 'b1', tarea_id: 'P-001', emociones: ['Atasco'] });
  assert.equal(ep1.grouped, false);
  const ep2 = recordEpisodePulse(ep1.records, { ts: '2027-01-01T16:10:00Z', intensidad: 8.2, bloque_id: 'b1', tarea_id: 'P-001', emociones: ['Agobio'] });
  assert.equal(ep2.grouped, true);
  assert.equal(ep2.records.length, 1, 'pulsos <=15m en mismo bloque/tarea se agrupan');
  const ep3 = recordEpisodePulse(ep2.records, { ts: '2027-01-01T16:30:00Z', intensidad: 3.1, bloque_id: 'b1', tarea_id: 'P-001' });
  assert.equal(ep3.grouped, false);
  assert.equal(ep3.records.length, 2, 'pulso >15m abre nuevo episodio');
  recs = ep3.records;
  const epM = computeEpisodeMetrics(recs[0].pulsos);
  assert.equal(epM.intensidad_pico, 8.2);
  assert.equal(epM.persistencia_m, 10);
  assert.equal(epM.pulsos_n, 2);

  // 3. config-files: calendario_laboral, compromisos_recurrentes, coactividades_permitidas
  assert.ok(!COACTIVIDAD_TIPOS.includes('dispersion') && !('dispersion' in COACTIVIDAD_META));
  assert.ok(!COACTIVIDADES_V4.includes('dispersion'));
  const calCfg = { ...DEFAULT_WORK_CALENDAR, excepciones: { '2027-01-04': { laborable: false, motivo: 'Vacaciones' } } };
  assert.equal(resolveWorkCalendarForDate(calCfg, '2027-01-05').laborable, true);
  assert.equal(resolveWorkCalendarForDate(calCfg, '2027-01-04').laborable, false);
  const commCfg = [{ id: 'c1', nombre: 'Gym', dias_semana: ['lun', 'mie'], inicio_m: 1080, fin_m: 1140, modo: 'cuidado', compania: 'solo', consume_ocio: false, activo: true }];
  assert.equal(resolveCommitmentsForDate(commCfg, { compromisos_dia: { cancelados_ids: [], movidos: {}, puntuales: [] } }, '2027-01-04').length, 1);
  assert.equal(resolveCommitmentsForDate(commCfg, { compromisos_dia: { cancelados_ids: ['c1'], movidos: {}, puntuales: [] } }, '2027-01-04').length, 0);
  assert.equal(resolveCommitmentsForDate(commCfg, { compromisos_dia: { cancelados_ids: [], movidos: { c1: { inicio_m: 1140, fin_m: 1200 } }, puntuales: [{ id: 'p1', nombre: 'Café', inicio_m: 1020, fin_m: 1050 }] } }, '2027-01-04').find((c) => c.id === 'c1').inicio_m, 1140);
  assert.ok(!getAllowedCoactivities({ modo: 'foco' }, DEFAULT_ALLOWED_COACTIVITIES).includes('feed_scroll'));
  assert.ok(!getAllowedCoactivities({ modo: 'gestion' }, DEFAULT_ALLOWED_COACTIVITIES).includes('feed_scroll'));
  assert.ok(getAllowedCoactivities({ habito_id: 'comer', modo: 'cuidado' }, DEFAULT_ALLOWED_COACTIVITIES).includes('feed_scroll'));
  assert.ok(getAllowedCoactivities({ habito_id: 'cenar', modo: 'cuidado' }, DEFAULT_ALLOWED_COACTIVITIES).includes('feed_scroll'));
  assert.ok(!getAllowedCoactivities({ modo: 'foco', entorno: 'pc' }, DEFAULT_ALLOWED_COACTIVITIES).includes('trabajo_movil'));
  assert.deepEqual(filterValidCoactivities([{ tipo: 'feed_scroll', pct_0_100: 20 }, { tipo: 'audio_fondo', pct_0_100: 50 }], { modo: 'foco' }), [{ tipo: 'audio_fondo', pct_0_100: 50 }]);

  // 4. Bloque Contenedor, deriva sana, migración dispersion -> deriva, 43/8 cols & rebuild
  const polFocus = evaluateBlockPolicy({ modo: 'foco', tags: ['cutplanner'] });
  assert.equal(polFocus.persistir_metricas_prorroga, false);
  const closed = closeBlockContainer({
    id: 'blk_live', inicio_m: 960, modo: 'foco', compania: 'solo',
    fin_propuesto_m: 1020, estado_visual: 'en_tiempo',
    tareas_bloque: [
      { tarea_id: 'P-001', estado: 'avanzada', tiempo_m: 45, origen_tiempo: 'medido', sub_tramos: [{ a: 1 }] },
      { tarea_id: 'P-002', estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'calculado' }
    ]
  }, { fin_m: 1020, policyResult: polFocus, prorroga_previa_m: 15, exceso_post_m: 5 });
  assert.equal('fin_propuesto_m' in closed, false);
  assert.equal('estado_visual' in closed, false);
  assert.equal(closed.tareas_bloque.length, 1, 'sugerida se descarta al cerrar');
  assert.equal(closed.tareas_bloque[0].sub_tramos, undefined);
  assert.equal(closed.prorroga_previa_m, null);
  assert.equal(closed.segmentos[0].modo, 'deriva');
  assert.equal(closed.segmentos[0].duracion_m, 15, 'sobrante sin asignar va a deriva');
  assert.equal(evaluateHealthyDrift(10, 100, 10).dentro_umbral, true);
  assert.equal(evaluateHealthyDrift(15, 100, 10).dentro_umbral, false);

  const freeBlk = closeBlockContainer({
    id: 'blk_free', inicio_m: 960, modo: 'foco',
    tareas_bloque: [{ tarea_id: 'P-001', estado: 'avanzada', tiempo_m: 40, origen_tiempo: 'medido' }]
  }, { fin_m: 1020, es_trabajo_libre: true });
  assert.equal(freeBlk.segmentos.length, 0, 'es_trabajo_libre no convierte sobrante a deriva');

  const migDisp = migrateRecordToV3({
    schema_version: '3.1', fecha_iso: '2027-01-02',
    bloques_tiempo: [{ id: 'old_d', inicio_m: 960, fin_m: 1020, eje_1_intencion: 'foco', eje_2_compania: 'solo', coactividad_dispersion: [{ tipo: 'dispersion', pct_0_100: 25 }] }]
  });
  assert.equal(migDisp.bloques_tiempo[0].coactividad_dispersion.length, 0);
  assert.equal(migDisp.bloques_tiempo[0].segmentos[0].modo, 'deriva');
  assert.equal(migDisp.bloques_tiempo[0].segmentos[0].duracion_m, 15);
  assert.equal(validateDayRecord(migDisp).ok, true);

  assert.equal(FICHAS_DIARIAS_HEADERS.length, 43);
  assert.ok(!FICHAS_DIARIAS_HEADERS.includes('coact_dispersion_m') && FICHAS_DIARIAS_HEADERS.includes('raw_file_id'));
  assert.equal(EVENT_HEADERS.length, 8);
  assert.equal(EVENT_HEADERS[1], 'fecha_iso');
  assert.equal(EVENT_HEADERS[4], 'entidad_id');
  const d43 = createEmptyDayRecord('2027-01-05'); // martes laborable
  d43.sueno.hora_despertar = '07:00'; d43.sueno.hora_acostarse_m = 1380; // 23:00
  d43.bloques_tiempo = [createTimeBlock({ ...closed, inicio_m: 1020, fin_m: 1080 }), createTimeBlock({ id: 'b2', inicio_m: 1140, fin_m: 1200, modo: 'ocio', prorroga_previa_m: 10, exceso_post_m: 5 })];
  d43.habitos_dia = hd;
  d43.registros_emocionales = recs;
  const m43 = computeDayMetrics(d43, { habitsCfg: [comer, ducha, med], workCalendar: calCfg });
  assert.equal(m43.eje_1.foco, 45, 'segmentos[] sin doble conteo: 60 - 15 deriva = 45');
  assert.equal(m43.eje_1.deriva, 15);
  assert.equal(m43.total_registered_m, 120);
  assert.equal(m43.sin_dato_libre_m, 345, '07:00-23:00 (960m) - lab 08:00-16:15 (495m) - 120m = 345m');
  assert.equal(m43.total_prorroga_previa_m, 10);
  assert.equal(m43.total_exceso_post_m, 5);
  assert.equal(m43.habitos_hechos_n, 2); // meditacion (2 sesiones)
  assert.equal(m43.habitos_omitidos_n, 2); // comer + ducha
  const r43 = projectDayToSheetRow(d43, { habitsCfg: [comer, ducha, med], workCalendar: calCfg, rawFileId: 'fid_abc' });
  assert.equal(r43.raw_file_id, 'fid_abc');
  assert.equal(buildAtomicEvents(d43).length > 0, true);
  assert.equal(buildTelemetryRebuildPayload([d43], { habitsCfg: [comer, ducha, med], workCalendar: calCfg }).payload.fichas_headers.length, 43);

  // 5. Leisure Provider
  const lNorm = evaluateLeisureProvision({ is_laborable: true, min_ratio_r: 2.5, esfuerzo_previsto_m: 90, compromisos_ocio_m: 30 });
  assert.equal(lNorm.presupuesto_ocio_restante_m, 45);
  assert.equal(lNorm.pausas_reservadas_m, 15);
  const lEmerg = evaluateLeisureProvision({ is_laborable: false, min_ratio_r: 0.7, ocio_consumido_m: 0, descanso_consumido_m: 10 });
  assert.equal(lEmerg.presupuesto_ocio_restante_m, 0);
  assert.equal(lEmerg.suelo_descanso_restante_m, 20);

  // 6. Block Policies (tag prevalece sobre modo) + Micro-descansos Opción B
  const polTag = evaluateBlockPolicy({ modo: 'foco', tags: ['instagram'], now_m: 1050, fin_propuesto_m: 1020, prorrogado: false });
  assert.equal(polTag.persistir_metricas_prorroga, true);
  assert.equal(polTag.estado_visual, 'vencido_ambar');
  assert.ok(polTag.fuente_politica.startsWith('tag:'));
  const prMet = computeProrrogaMetrics({ fin_propuesto_inicial_m: 1020, extensiones: [{ at_m: 1010, delta_m: 15 }, { at_m: 1050, delta_m: 10 }], fin_real_m: 1045 }, polTag);
  assert.deepEqual(prMet, { prorroga_previa_m: 15, exceso_post_m: 10 });
  assert.deepEqual(computeProrrogaMetrics({ fin_propuesto_inicial_m: 1020, fin_real_m: 1045 }, polFocus), { prorroga_previa_m: null, exceso_post_m: null });

  const mb = classifyMicroBreakMinutes({ disponible_m: 7, propuesto_m: 5, real_m: 10, tags: ['cafe'] });
  assert.equal(mb.descanso_m, 5, 'Opción B: techo estricto min(5, 7) = 5m descanso');
  assert.equal(mb.deriva_m, 5, 'Opción B: exceso 10 - 5 = 5m deriva (cero doble conteo)');
  assert.equal(mb.descanso_m + mb.deriva_m, 10);
  assert.equal(computeMicroBreakBudget({ duracion_bloque_m: 60, descanso_consumido_m: 4, elapsed_since_last_break_m: 10 }).en_cooldown, true);

  // 7. Oráculo Capa 4: asimétrico, semanal_n, choques híbridos, planes blandos y 5 overrides
  const l4Base = buildActionListLayer4({
    fecha_iso: '2027-01-08', // viernes laborable; mañana sábado no laborable
    now_m: 975, // 16:15
    work_calendar: calCfg,
    habits_cfg: [
      ...DEFAULT_HABITS_CATALOG.filter((h) => ['despertar', 'acostarse', 'ducha'].includes(h.id)),
      normalizeHabitDefinition({ id: 'deporte', nombre: 'Deporte', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', cadencia: 'semanal_n', semanal_n: 2, dur_std_m: 45 }),
      normalizeHabitDefinition({ id: 'cenar_el', nombre: 'Cenar', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', hora_lab: '20:30', margen_lab_m: 30, dur_std_m: 30 })
    ],
    commitments_cfg: [{ id: 'soft1', nombre: 'Plan amigo', dias_semana: ['vie'], rigidez: 'blando', rango_inicio_m: 1020, rango_fin_m: 1140, duracion_m: 30, consume_ocio: false, activo: true }],
    task_blocks: [
      { id: 'b_long', nombre: 'Proyecto largo', modo: 'foco', duracion_eff_m: 90, es_ancla_dura: false, tareas: [{ id: 'P-101', titulo: 'T1', estimado_m: 90 }] },
      { id: 'b_short', nombre: 'Micro', modo: 'gestion', duracion_eff_m: 30, tareas: [{ id: 'P-102', titulo: 'T2', estimado_m: 30 }] }
    ]
  });
  assert.equal(l4Base.calendar_ctx.is_today_lab, true);
  assert.equal(l4Base.calendar_ctx.is_tomorrow_lab, false, 'asimétrico: sábado mañana es no laborable');
  assert.ok(l4Base.accion_plan.every((a) => a.duracion_m % 15 === 0));
  assert.ok(l4Base.weekly_habits.some((w) => w.id === 'deporte' && w.reparto_dias_offset.length === 2));
  const softAct = l4Base.accion_plan.find((a) => a.ref_id === 'soft1');
  assert.equal(softAct.inicio_m, 1110, 'plan blando anclado al extremo más lejano (19:00-30m=18:30)');
  const shortAct = l4Base.accion_plan.find((a) => a.ref_id === 'b_short');
  assert.equal(shortAct.en_zona_incertidumbre, true, 'prioriza tarea corta en zona de incertidumbre');

  // Choque híbrido Caso 1 (deslizar) vs Caso 2 (partir >60m con >=30m útiles) vs Caso 3 (saltar y rellenar)
  const slideHab = normalizeHabitDefinition({ id: 'h_el', nombre: 'Cena elástica', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', hora_lab: '17:00', margen_lab_m: 60, dur_std_m: 30 });
  const c1 = buildActionListLayer4({ fecha_iso: '2027-01-05', now_m: 990, habits_cfg: [slideHab], task_blocks: [{ id: 'b1', nombre: 'B1', modo: 'foco', duracion_eff_m: 60, tareas: [{ id: 'P-201', estimado_m: 60 }] }] });
  assert.ok(c1.accion_plan.find((a) => a.ref_id === 'h_el').inicio_m >= 1050, 'Caso 1: hábito se desliza para no partir bloque');

  const c2 = buildActionListLayer4({ fecha_iso: '2027-01-05', now_m: 990, habits_cfg: [slideHab], task_blocks: [{ id: 'b_big', nombre: 'Big', modo: 'foco', duracion_eff_m: 120, es_ancla_dura: true, tareas: [{ id: 'P-202', estimado_m: 120 }] }] });
  const parts = c2.accion_plan.filter((a) => a.ref_id === 'b_big');
  assert.equal(parts.length, 2, 'Caso 2: parte bloque >60m / Ancla Dura cuando caben >=30m antes del tope');
  assert.equal(parts[0].particion.indice, 1); assert.equal(parts[1].particion.indice, 2);

  const c3 = buildActionListLayer4({
    fecha_iso: '2027-01-05', now_m: 1050, // 17:30; win_max = 18:00 (30m)
    habits_cfg: [normalizeHabitDefinition({ id: 'h_fix', nombre: 'Cena', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', hora_lab: '17:30', margen_lab_m: 30, dur_std_m: 30 })],
    task_blocks: [
      { id: 'b_mid', nombre: 'Mid', modo: 'foco', duracion_eff_m: 60, es_ancla_dura: false, tareas: [{ id: 'P-203', estimado_m: 60 }] },
      { id: 'b_tiny', nombre: 'Tiny', modo: 'gestion', duracion_eff_m: 15, tareas: [{ id: 'P-204', estimado_m: 15 }] }
    ]
  });
  assert.equal(c3.accion_plan.find((a) => a.ref_id === 'b_tiny').inicio_m, 1050, 'Caso 3: rellena hueco con tarea pequeña');
  assert.ok(c3.accion_plan.find((a) => a.ref_id === 'b_mid').inicio_m >= 1110, 'Caso 3: salta bloque entero tras hábito');

  // Overrides efímeros: omitido libera minutos, reordenación, ancla manual, acortar, empujar a mañana
  const tRef = { id: 'P-301', titulo: 'Llamar', entorno: 'movil', modo_vinculado: 'gestion', estimado_m: 30, restante_vivo_m: 30, veces_postergada: 0 };
  const cOv = buildActionListLayer4({
    fecha_iso: '2027-01-05', now_m: 990,
    day_record: { habitos_dia: { h_skip: { estado: 'omitido' } } },
    habits_cfg: [normalizeHabitDefinition({ id: 'h_skip', nombre: 'Skip', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', dur_std_m: 30 })],
    task_blocks: [
      { id: 'ba', nombre: 'A', modo: 'foco', duracion_eff_m: 60, tareas: [{ id: 'P-300', estimado_m: 60 }, tRef] },
      { id: 'bb', nombre: 'B', modo: 'gestion', duracion_eff_m: 30, tareas: [{ id: 'P-302', estimado_m: 30 }] },
      { id: 'bc', nombre: 'C', modo: 'gestion', duracion_eff_m: 30, tareas: [{ id: 'P-303', estimado_m: 30 }] }
    ],
    plan_hoy_overrides: {
      block_order: ['bb', 'ba'],
      intra_block_task_order: { ba: ['P-301', 'P-300'] },
      pinned_hours: { 'P-301': 1140 },
      duration_overrides_m: { ba: 30 },
      pushed_tomorrow_ids: ['bc']
    }
  });
  assert.ok(!cOv.accion_plan.some((a) => a.ref_id === 'h_skip'), 'omitido libera hueco');
  assert.ok(!cOv.accion_plan.some((a) => a.ref_id === 'bc'), 'empujado a mañana omitido hoy');
  assert.equal(tRef.veces_postergada, 0, 'empujar a mañana no suma veces_postergada');
  assert.ok(cOv.accion_plan.some((a) => a.ref_id === 'manual_P-301' && a.inicio_m === 1140 && a.ajustado_manual), 'tarea fijada se vuelve Ancla manual');
  assert.equal(tRef.restante_vivo_m, 30, 'acortar no modifica restante_vivo_m');
  assert.ok(cOv.accion_plan.filter((a) => a.ref_id === 'ba').length === 2, 'acortar parte sobrante');
}
