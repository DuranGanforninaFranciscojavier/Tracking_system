/**
 * js/utils/oracle-layer4.js — Capa 4: Orquestador de la Lista de Acciones (v4.0, 0 DOM)
 * Genera accion_plan[] al vuelo en memoria (nunca persistida).
 *
 * Incluye: calendario asimétrico, semanal_n, compromisos fijos/blandos con zona de
 * incertidumbre, choques híbridos (deslizar -> partir -> saltar+rellenar) y Ocio/Descanso.
 */
import { evaluateLeisureProvision } from './leisure-provider.js';
import {
  ceil15, extractCommitmentPlanItems, extractHabitPlanItems,
  floor15, prepareTaskBlocksWithOverrides, resolveAsymmetricDayContext, round15
} from './oracle-layer4-inputs.js';

const mkAction = (o) => ({
  uid: String(o.uid), tipo: o.tipo, ref_id: String(o.ref_id || o.uid),
  inicio_m: Math.round(o.inicio_m), fin_m: Math.round(o.fin_m), duracion_m: Math.round(o.duracion_m),
  rigidez: o.rigidez || 'flotante',
  en_zona_incertidumbre: Boolean(o.en_zona_incertidumbre),
  particion: o.particion || null,
  ajustado_manual: Boolean(o.ajustado_manual),
  ...(o.extra || {})
});

const overlapsZone = (s, e, zones) => zones.some((z) => s < z.fin_m && e > z.inicio_m);
const mergeIntervals = (list) => {
  const s = list.filter((x) => x.fin_m > x.inicio_m).sort((a, b) => a.inicio_m - b.inicio_m);
  const out = [];
  for (const iv of s) {
    if (!out.length || iv.inicio_m > out[out.length - 1].fin_m) out.push({ inicio_m: iv.inicio_m, fin_m: iv.fin_m });
    else out[out.length - 1].fin_m = Math.max(out[out.length - 1].fin_m, iv.fin_m);
  }
  return out;
};

/**
 * Construye la secuencia accion_plan[] del día lógico activo en múltiplos de 15 m.
 * @param {object} [opts]
 */
export function buildActionListLayer4(opts = {}) {
  const fechaIso = String(opts.fecha_iso || '2027-01-01');
  const dayRecord = opts.day_record || {};
  const overrides = opts.plan_hoy_overrides || {};
  const calCtx = resolveAsymmetricDayContext(fechaIso, opts.work_calendar || null);
  const minRatioR = Number.isFinite(Number(opts.min_ratio_r)) ? Number(opts.min_ratio_r) : Infinity;
  const emergencia = Boolean(opts.emergencia) || minRatioR < 1;

  const startCursorM = ceil15(opts.now_m ?? opts.inicio_plan_m ?? 960);
  const habitData = extractHabitPlanItems(opts.habits_cfg || [], dayRecord.habitos_dia || {}, {
    is_today_lab: calCtx.is_today_lab, is_tomorrow_lab: calCtx.is_tomorrow_lab,
    emergencia, now_m: startCursorM, fecha_iso: fechaIso,
    pinned_hours: overrides.pinned_hours || {}, weekly_completions: opts.weekly_completions || {}
  });
  const commData = extractCommitmentPlanItems(opts.commitments_cfg || [], dayRecord, fechaIso);
  const taskBlocks = prepareTaskBlocksWithOverrides(opts.task_blocks || [], overrides, opts.planning_config || null);

  const wakeMarco = habitData.marcos.find((m) => m.id === 'despertar');
  const bedMarco = habitData.marcos.find((m) => m.id === 'acostarse');
  const dayEndM = Math.max(startCursorM + 15, round15(opts.fin_dia_m ?? bedMarco?.inicio_m ?? (calCtx.is_tomorrow_lab ? 1440 : 1500)));

  const fixedItems = [];
  const uncertaintyZones = [];
  for (const m of habitData.marcos) {
    fixedItems.push(mkAction({ uid: `marco_${m.id}`, tipo: 'marco', ref_id: m.id, inicio_m: m.inicio_m, fin_m: m.inicio_m, duracion_m: 0, rigidez: 'fijo', ajustado_manual: m.ajustado_manual, extra: { nombre: m.nombre, ref_jornada: m.ref_jornada } }));
  }
  if (calCtx.work_window) {
    fixedItems.push(mkAction({ uid: `work_${fechaIso}`, tipo: 'compromiso', ref_id: 'jornada_laboral', inicio_m: calCtx.work_window.inicio_m, fin_m: calCtx.work_window.fin_m, duracion_m: calCtx.work_window.fin_m - calCtx.work_window.inicio_m, rigidez: 'fijo', extra: { nombre: 'Trabajo', modo: 'foco', consume_ocio: false } }));
  }
  for (const c of commData.fijos) {
    fixedItems.push(mkAction({ uid: `comp_${c.id}`, tipo: 'compromiso', ref_id: c.id, inicio_m: c.inicio_m, fin_m: c.fin_m, duracion_m: c.duracion_m, rigidez: 'fijo', extra: { nombre: c.nombre, modo: c.modo, consume_ocio: c.consume_ocio } }));
  }
  for (const b of commData.blandos) {
    if (b.uncertainty_zone) uncertaintyZones.push(b.uncertainty_zone);
    fixedItems.push(mkAction({ uid: `comp_${b.id}`, tipo: 'compromiso', ref_id: b.id, inicio_m: b.inicio_m, fin_m: b.fin_m, duracion_m: b.duracion_m, rigidez: 'blando', extra: { nombre: b.nombre, modo: b.modo, consume_ocio: b.consume_ocio, rango_inicio_m: b.rango_inicio_m, rango_fin_m: b.rango_fin_m } }));
  }

  const fixedHabits = habitData.acciones.filter((h) => h.rigidez === 'fijo');
  const elasticHabits = habitData.acciones.filter((h) => h.rigidez === 'elastico').sort((a, b) => a.win_min_m - b.win_min_m);
  const floatingHabits = habitData.acciones.filter((h) => h.rigidez === 'flotante');

  for (const h of fixedHabits) {
    const s = Math.max(startCursorM, round15(h.hora_centro_m));
    fixedItems.push(mkAction({ uid: `hab_${h.id}`, tipo: 'habito', ref_id: h.id, inicio_m: s, fin_m: s + h.duracion_m, duracion_m: h.duracion_m, rigidez: 'fijo', ajustado_manual: h.ajustado_manual, extra: { nombre: h.nombre, modo: h.modo, fuera_de_ventana: h.fuera_de_ventana } }));
  }

  const pinnedBlocks = taskBlocks.filter((b) => b.pinned_m !== null);
  const blockQueue = taskBlocks.filter((b) => b.pinned_m === null).map((b) => ({ ...b }));
  for (const b of pinnedBlocks) {
    const s = Math.max(startCursorM, round15(b.pinned_m));
    fixedItems.push(mkAction({ uid: `blk_${b.id}`, tipo: 'bloque_tareas', ref_id: b.id, inicio_m: s, fin_m: s + b.duracion_m, duracion_m: b.duracion_m, rigidez: 'fijo', particion: b.particion, ajustado_manual: true, extra: { nombre: b.nombre, modo: b.modo, tareas_ids: b.tareas.map((t) => t.id || t.tarea_id) } }));
  }

  const hardWindows = mergeIntervals(fixedItems.filter((x) => x.duracion_m > 0));
  const freeSpans = [];
  let ptr = Math.max(startCursorM, wakeMarco ? Math.min(startCursorM, wakeMarco.inicio_m) : startCursorM);
  if (ptr < startCursorM) ptr = startCursorM;
  for (const hw of hardWindows) {
    if (hw.fin_m <= ptr) continue;
    if (hw.inicio_m > ptr) freeSpans.push({ inicio_m: ptr, fin_m: Math.min(hw.inicio_m, dayEndM) });
    ptr = Math.max(ptr, hw.fin_m);
    if (ptr >= dayEndM) break;
  }
  if (ptr < dayEndM) freeSpans.push({ inicio_m: ptr, fin_m: dayEndM });

  const ocioCons = Number(opts.ocio_consumido_m || 0);
  const descCons = Number(opts.descanso_consumido_m || 0);
  const compOcioM = [...commData.fijos, ...commData.blandos].filter((c) => c.consume_ocio).reduce((s, c) => s + c.duracion_m, 0);
  const effortTotalM = taskBlocks.reduce((s, b) => s + b.duracion_m, 0);
  const freeTotalM = freeSpans.reduce((s, sp) => s + Math.max(0, sp.fin_m - sp.inicio_m), 0);
  const leisure = evaluateLeisureProvision({
    is_laborable: calCtx.is_today_lab, min_ratio_r: minRatioR, emergencia,
    ocio_consumido_m: ocioCons, descanso_consumido_m: descCons, compromisos_ocio_m: compOcioM,
    esfuerzo_previsto_m: effortTotalM, tiempo_libre_restante_m: freeTotalM, override_hoy: opts.leisure_override_hoy || null
  }, opts.leisure_config || {});

  const placed = [...fixedItems];
  const pendingElastic = [...elasticHabits];
  const pendingFloating = [...floatingHabits];
  let continuousEffortM = 0;

  const placeHabit = (h, s) => {
    placed.push(mkAction({
      uid: `hab_${h.id}`, tipo: 'habito', ref_id: h.id, inicio_m: s, fin_m: s + h.duracion_m, duracion_m: h.duracion_m,
      rigidez: h.rigidez, en_zona_incertidumbre: overlapsZone(s, s + h.duracion_m, uncertaintyZones),
      ajustado_manual: h.ajustado_manual, extra: { nombre: h.nombre, modo: h.modo, fuera_de_ventana: h.fuera_de_ventana, reparto_dias_offset: h.reparto_dias_offset }
    }));
    continuousEffortM = 0;
  };

  const placeTaskBlock = (b, s, dur, part = null) => {
    placed.push(mkAction({
      uid: part ? `blk_${b.id}_p${part.indice}` : `blk_${b.id}`, tipo: 'bloque_tareas', ref_id: b.base_id || b.id,
      inicio_m: s, fin_m: s + dur, duracion_m: dur, rigidez: b.es_ancla_dura ? 'fijo' : 'flotante',
      en_zona_incertidumbre: overlapsZone(s, s + dur, uncertaintyZones), particion: part || b.particion,
      ajustado_manual: b.ajustado_manual, extra: { nombre: b.nombre, modo: b.modo, es_ancla_dura: b.es_ancla_dura, tareas_ids: b.tareas.map((t) => t.id || t.tarea_id) }
    }));
    continuousEffortM += dur;
  };

  for (const span of freeSpans) {
    let cur = span.inicio_m;
    while (cur < span.fin_m) {
      const avail = span.fin_m - cur;
      const inUnc = overlapsZone(cur, cur + 15, uncertaintyZones);

      // Hábito elástico cuyo tope máximo ya venció o vence enseguida
      const dueIdx = pendingElastic.findIndex((h) => h.win_max_m <= cur);
      if (dueIdx >= 0 && pendingElastic[dueIdx].duracion_m <= avail) {
        const h = pendingElastic.splice(dueIdx, 1)[0];
        placeHabit(h, cur); cur += h.duracion_m; continue;
      }

      // Pausa de descanso tras esfuerzo sostenido (>= cada_m)
      if (continuousEffortM >= leisure.regla_pausas_descanso.cada_m && avail >= leisure.regla_pausas_descanso.pausa_m) {
        const pDur = leisure.regla_pausas_descanso.pausa_m;
        placed.push(mkAction({ uid: `desc_${cur}`, tipo: 'descanso', ref_id: 'pausa_descanso', inicio_m: cur, fin_m: cur + pDur, duracion_m: pDur, rigidez: 'flotante', en_zona_incertidumbre: inUnc, extra: { nombre: 'Pausa', modo: 'descanso' } }));
        cur += pDur; continuousEffortM = 0; continue;
      }

      if (!blockQueue.length) {
        const fIdx = pendingFloating.findIndex((h) => h.duracion_m <= avail);
        if (fIdx >= 0) { const h = pendingFloating.splice(fIdx, 1)[0]; placeHabit(h, cur); cur += h.duracion_m; continue; }
        const eIdx = pendingElastic.findIndex((h) => h.duracion_m <= avail);
        if (eIdx >= 0) {
          const h = pendingElastic.splice(eIdx, 1)[0];
          const s = Math.max(cur, Math.min(span.fin_m - h.duracion_m, h.win_min_m));
          placeHabit(h, s); cur = s + h.duracion_m; continue;
        }
        break;
      }

      // En zona de incertidumbre priorizar bloques cortos (bajo coste de corte)
      let pickIdx = 0;
      if (inUnc) {
        const shortIdx = blockQueue.findIndex((b) => b.duracion_m <= Math.min(30, avail));
        if (shortIdx >= 0) pickIdx = shortIdx;
      }
      const nextBlk = blockQueue[pickIdx];
      const nextElastic = pendingElastic[0] || null;

      // Comprobar choque híbrido con próximo hábito elástico dentro del tramo libre
      if (nextElastic && nextElastic.win_min_m < cur + nextBlk.duracion_m && nextElastic.duracion_m <= avail) {
        if (cur + nextBlk.duracion_m <= nextElastic.win_max_m) {
          // Caso 1: Deslizar el hábito dentro de su ventana para dejar pasar el bloque entero
          blockQueue.splice(pickIdx, 1);
          placeTaskBlock(nextBlk, cur, nextBlk.duracion_m);
          cur += nextBlk.duracion_m;
          continue;
        }
        const gapBefore = floor15(Math.max(0, nextElastic.win_max_m - cur));
        if ((nextBlk.es_ancla_dura || nextBlk.duracion_m > 60) && gapBefore >= 30 && gapBefore < nextBlk.duracion_m) {
          // Caso 2: Partir en frontera (Ancla Dura o >60m con >=30m útiles antes de la frontera)
          blockQueue.splice(pickIdx, 1);
          const rem = nextBlk.duracion_m - gapBefore;
          const total = nextBlk.duracion_total_m || nextBlk.duracion_m;
          placeTaskBlock(nextBlk, cur, gapBefore, { indice: 1, total: 2, duracion_total_m: total });
          cur += gapBefore;
          const h = pendingElastic.shift();
          placeHabit(h, cur); cur += h.duracion_m;
          blockQueue.unshift({ ...nextBlk, id: `${nextBlk.id}_p2`, base_id: nextBlk.id, duracion_m: rem, particion: { indice: 2, total: 2, duracion_total_m: total } });
          continue;
        }
        // Caso 3: Saltar entero y rellenar hueco previo si cabe bloque pequeño, hábito flotante o descanso
        const habitStart = Math.max(cur, Math.min(nextElastic.win_max_m, span.fin_m - nextElastic.duracion_m));
        const preGap = floor15(Math.max(0, habitStart - cur));
        if (preGap >= 15) {
          const fitIdx = blockQueue.findIndex((b, i) => i !== pickIdx && b.duracion_m <= preGap);
          if (fitIdx >= 0) {
            const filler = blockQueue.splice(fitIdx, 1)[0];
            placeTaskBlock(filler, cur, filler.duracion_m); cur += filler.duracion_m; continue;
          }
          const floatIdx = pendingFloating.findIndex((h) => h.duracion_m <= preGap);
          if (floatIdx >= 0) {
            const fh = pendingFloating.splice(floatIdx, 1)[0];
            placeHabit(fh, cur); cur += fh.duracion_m; continue;
          }
          placed.push(mkAction({ uid: `desc_fill_${cur}`, tipo: 'descanso', ref_id: 'relleno_descanso', inicio_m: cur, fin_m: cur + preGap, duracion_m: preGap, rigidez: 'flotante', en_zona_incertidumbre: inUnc, extra: { nombre: 'Descanso', modo: 'descanso' } }));
          cur += preGap; continuousEffortM = 0; continue;
        }
        const h = pendingElastic.shift();
        placeHabit(h, cur); cur += h.duracion_m; continue;
      }

      if (nextBlk.duracion_m <= avail) {
        blockQueue.splice(pickIdx, 1);
        placeTaskBlock(nextBlk, cur, nextBlk.duracion_m);
        cur += nextBlk.duracion_m;
      } else {
        const fitIdx = blockQueue.findIndex((b) => b.duracion_m <= avail);
        if (fitIdx >= 0) {
          const fBlk = blockQueue.splice(fitIdx, 1)[0];
          placeTaskBlock(fBlk, cur, fBlk.duracion_m); cur += fBlk.duracion_m;
        } else break;
      }
    }
  }

  // Asignar bloque de Ocio restante en el último hueco disponible (si presupuesto > 0)
  if (leisure.presupuesto_ocio_restante_m >= 15) {
    const used = mergeIntervals(placed.filter((x) => x.duracion_m > 0));
    let tailPtr = startCursorM;
    for (const u of used) tailPtr = Math.max(tailPtr, u.fin_m);
    const ocioStart = Math.max(tailPtr, Math.min(dayEndM - leisure.presupuesto_ocio_restante_m, leisure.ventana_ocio.hora_centro_m));
    const ocioEnd = Math.min(dayEndM, ocioStart + leisure.presupuesto_ocio_restante_m);
    if (ocioEnd - ocioStart >= 15) {
      placed.push(mkAction({ uid: `ocio_${fechaIso}`, tipo: 'ocio', ref_id: 'bolsa_ocio', inicio_m: ocioStart, fin_m: ocioEnd, duracion_m: ocioEnd - ocioStart, rigidez: 'flotante', extra: { nombre: 'Ocio', modo: 'ocio' } }));
    }
  }

  placed.sort((a, b) => a.inicio_m - b.inicio_m || a.duracion_m - b.duracion_m);
  return { accion_plan: placed, leisure, calendar_ctx: calCtx, uncertainty_zones: uncertaintyZones, weekly_habits: habitData.weekly_summary };
}
