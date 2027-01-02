/**
 * js/utils/oracle-layer4-inputs.js — Entradas, calendario asimétrico, semanal_n y overrides para Capa 4
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { resolveCommitmentsForDate, resolveWorkCalendarForDate } from '../catalogs/config-files.js';
import { getActiveHabitsForDay } from '../catalogs/habits.js';
import { deriveHabitWindowStatus } from './habits-day.js';
import { computeAttraction } from './oracle-layer2.js';
import { hhmmToLogicalMins, shiftIsoDate } from './time.js';

export const floor15 = (m) => Math.floor((Number(m) || 0) / 15) * 15;
export const ceil15 = (m) => Math.ceil((Number(m) || 0) / 15) * 15;
export const round15 = (m) => Math.max(0, Math.round((Number(m) || 0) / 15) * 15);

/** Días restantes de la semana incluyendo hoy (lun=7 .. dom=1). */
export function remainingDaysOfWeek(fechaIso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fechaIso || ''));
  if (!m) return 1;
  const dow = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay(); // 0=Sun..6=Sat
  const isoDow = dow === 0 ? 7 : dow;
  return 8 - isoDow;
}

/** Resuelve calendario laboral asimétrico: HOY gobierna día/trabajo; MAÑANA gobierna acostarse. */
export function resolveAsymmetricDayContext(fechaIso, workCalendarCfg) {
  const todayCal = resolveWorkCalendarForDate(workCalendarCfg, fechaIso);
  const tomorrowIso = shiftIsoDate(fechaIso, 1);
  const tomorrowCal = resolveWorkCalendarForDate(workCalendarCfg, tomorrowIso);
  const workWindow = todayCal.laborable && todayCal.fin_m > todayCal.inicio_m
    ? { inicio_m: floor15(todayCal.inicio_m), fin_m: ceil15(todayCal.fin_m) }
    : null;
  return {
    fecha_iso: fechaIso,
    tomorrow_iso: tomorrowIso,
    is_today_lab: Boolean(todayCal.laborable),
    is_tomorrow_lab: Boolean(tomorrowCal.laborable),
    today_cal: todayCal,
    tomorrow_cal: tomorrowCal,
    work_window: workWindow
  };
}

/** Calcula reparto uniforme de sesiones pendientes semanal_n entre los días restantes. */
export function computeWeeklyHabitOffsets(pendingN, daysLeft) {
  const p = Math.max(0, Math.round(Number(pendingN) || 0));
  const d = Math.max(1, Math.round(Number(daysLeft) || 1));
  if (p <= 0) return [];
  const count = Math.min(p, d);
  const offsets = [];
  for (let k = 0; k < count; k++) offsets.push(Math.floor((k * d) / count));
  return offsets;
}

/**
 * Extrae marcos y hábitos-acción elegibles para hoy (excluye omitidos/hechos no repetibles).
 * @param {object[]} habitsCfg
 * @param {object} habitosDia
 * @param {object} ctx
 */
export function extractHabitPlanItems(habitsCfg, habitosDia = {}, ctx = {}) {
  const isTodayLab = Boolean(ctx.is_today_lab);
  const isTomorrowLab = Boolean(ctx.is_tomorrow_lab);
  const emergencia = Boolean(ctx.emergencia);
  const nowM = Number.isFinite(Number(ctx.now_m)) ? Number(ctx.now_m) : 540;
  const pinnedHours = ctx.pinned_hours || {};
  const weeklyDone = ctx.weekly_completions || {};
  const daysLeft = remainingDaysOfWeek(ctx.fecha_iso);

  const active = getActiveHabitsForDay(habitsCfg, isTodayLab ? 'laborable' : 'finde', { isTomorrowLab });
  const marcos = [];
  const acciones = [];
  const weeklySummary = [];

  for (const h of active) {
    if (h.rol === 'regla') continue;
    const dEnt = habitosDia?.[h.id] || {};
    const refLab = h.ref_jornada === 'manana' ? isTomorrowLab : isTodayLab;
    const baseHoraStr = refLab ? h.hora_lab : h.hora_nolab;
    const baseMargen = refLab ? (Number(h.margen_lab_m) || 0) : (Number(h.margen_nolab_m) || 0);
    const baseHoraM = baseHoraStr ? hhmmToLogicalMins(baseHoraStr) : null;

    if (h.rol === 'marco') {
      const mTime = pinnedHours[h.id] !== undefined ? round15(pinnedHours[h.id])
        : (dEnt.hora_real ? hhmmToLogicalMins(dEnt.hora_real) : (baseHoraM ?? (h.id === 'acostarse' ? 1440 : 480)));
      marcos.push({ id: h.id, nombre: h.nombre, ref_jornada: h.ref_jornada, inicio_m: round15(mTime), fin_m: round15(mTime), duracion_m: 0, hecho: dEnt.estado === 'hecho', ajustado_manual: pinnedHours[h.id] !== undefined });
      continue;
    }

    if (dEnt.estado === 'omitido') continue;
    if (dEnt.estado === 'hecho' && !h.repetible_dia) continue;

    let repartoOffsets = null;
    if (h.cadencia === 'semanal_n') {
      const doneN = Math.max(0, Math.round(Number(weeklyDone[h.id] || 0)));
      const pendingN = Math.max(0, Math.round(Number(h.semanal_n || 1)) - doneN);
      if (pendingN <= 0) continue;
      repartoOffsets = computeWeeklyHabitOffsets(pendingN, daysLeft);
      weeklySummary.push({ id: h.id, semanal_n: h.semanal_n, hechos: doneN, pendientes: pendingN, dias_restantes: daysLeft, reparto_dias_offset: repartoOffsets });
    }

    const ov = dEnt.override && typeof dEnt.override === 'object' ? dEnt.override : null;
    const ritmo = ov?.ritmo || (emergencia ? 'min' : 'std');
    const rawDur = ritmo === 'min' ? (h.dur_min_m || h.dur_std_m) : (ritmo === 'max' ? (h.dur_max_m || h.dur_std_m) : h.dur_std_m);
    const durM = Math.max(15, round15(rawDur || 15));

    const isPinned = pinnedHours[h.id] !== undefined;
    const horaCentro = isPinned ? round15(pinnedHours[h.id])
      : (ov?.hora_m !== undefined && ov?.hora_m !== null ? round15(ov.hora_m) : (baseHoraM !== null ? round15(baseHoraM) : null));
    const margenM = isPinned ? 0 : (ov?.margen_m !== undefined && ov?.margen_m !== null ? round15(ov.margen_m) : round15(baseMargen));
    const rigidez = horaCentro === null ? 'flotante' : (margenM === 0 ? 'fijo' : 'elastico');
    const winStatus = deriveHabitWindowStatus(h, dEnt, { isLab: isTodayLab, nowM, compress: emergencia });

    acciones.push({
      id: h.id, nombre: h.nombre, modo: h.modo || 'cuidado', duracion_m: durM, rigidez,
      hora_centro_m: horaCentro, margen_m: margenM,
      win_min_m: horaCentro !== null ? Math.max(300, horaCentro - margenM) : null,
      win_max_m: horaCentro !== null ? Math.min(1740, horaCentro + margenM) : null,
      fuera_de_ventana: Boolean(winStatus?.fuera_de_ventana),
      ajustado_manual: Boolean(isPinned || ov),
      reparto_dias_offset: repartoOffsets
    });
  }
  return { marcos, acciones, weekly_summary: weeklySummary };
}

/** Resuelve compromisos fijos y blandos (rigidez: 'blando' con zona de incertidumbre). */
export function extractCommitmentPlanItems(commitmentsCfg, dayRecord, fechaIso) {
  const list = resolveCommitmentsForDate(commitmentsCfg, dayRecord, fechaIso);
  const fijos = [];
  const blandos = [];
  for (const c of list) {
    const isSoft = c.rigidez === 'blando' || (Number.isFinite(Number(c.rango_inicio_m)) && Number.isFinite(Number(c.rango_fin_m)));
    if (isSoft) {
      const rIni = floor15(c.rango_inicio_m ?? c.inicio_m);
      const rFin = ceil15(c.rango_fin_m ?? c.fin_m);
      const dur = Math.max(15, round15(c.duracion_m ?? (c.fin_m - c.inicio_m) ?? 30));
      const anchorStart = Math.max(rIni, rFin - dur);
      blandos.push({
        id: c.id, nombre: c.nombre, modo: c.modo || 'ocio', consume_ocio: Boolean(c.consume_ocio),
        rigidez: 'blando', rango_inicio_m: rIni, rango_fin_m: rFin, duracion_m: dur,
        inicio_m: anchorStart, fin_m: anchorStart + dur,
        uncertainty_zone: anchorStart > rIni ? { inicio_m: rIni, fin_m: anchorStart, ref_id: c.id } : null
      });
    } else {
      const ini = floor15(c.inicio_m), fin = Math.max(ini + 15, ceil15(c.fin_m));
      fijos.push({
        id: c.id, nombre: c.nombre, modo: c.modo || 'ocio', consume_ocio: Boolean(c.consume_ocio),
        rigidez: 'fijo', inicio_m: ini, fin_m: fin, duracion_m: fin - ini
      });
    }
  }
  return { fijos, blandos };
}

/**
 * Aplica plan_hoy_overrides sobre bloques de tareas (orden fluido, orden interno,
 * Ancla manual por tarea suelta, acortar/alargar con partición sin tocar restante_vivo_m
 * y empujar a mañana con 0 impacto en veces_postergada).
 */
export function prepareTaskBlocksWithOverrides(rawBlocks = [], overrides = {}, rawCfg = null) {
  const pushed = new Set(Array.isArray(overrides.pushed_tomorrow_ids) ? overrides.pushed_tomorrow_ids.map(String) : []);
  const pinnedHours = overrides.pinned_hours && typeof overrides.pinned_hours === 'object' ? overrides.pinned_hours : {};
  const intraOrder = overrides.intra_block_task_order && typeof overrides.intra_block_task_order === 'object' ? overrides.intra_block_task_order : {};
  const durOverrides = overrides.duration_overrides_m && typeof overrides.duration_overrides_m === 'object' ? overrides.duration_overrides_m : {};
  const blockOrder = Array.isArray(overrides.block_order) ? overrides.block_order.map(String) : [];

  const blocks = rawBlocks
    .filter((b) => b && !pushed.has(String(b.id || b.bloque_id || b.ancla_id || '')))
    .map((b) => {
      const id = String(b.id || b.bloque_id || b.ancla_id || 'blk');
      const tasksRaw = Array.isArray(b.tareas) ? b.tareas : (Array.isArray(b.entries) ? b.entries : []);
      let tareas = tasksRaw.filter((t) => t && !pushed.has(String(t.id || t.tarea_id || ''))).map((t) => ({ ...t }));
      if (!tareas.length && tasksRaw.length) return null;
      if (Array.isArray(intraOrder[id]) && intraOrder[id].length) {
        const idxMap = new Map(intraOrder[id].map((tid, i) => [String(tid), i]));
        tareas.sort((a, b2) => (idxMap.get(String(a.id || a.tarea_id)) ?? 999) - (idxMap.get(String(b2.id || b2.tarea_id)) ?? 999));
      }
      const origDur = Math.max(15, round15(b.duracion_eff_m ?? b.duracion_m ?? tareas.reduce((s, t) => s + Number(t.duracion_eff_m ?? t.estimado_m ?? 15), 0)));
      return {
        id, nombre: b.nombre || b.titulo || b.entorno_efectivo || 'Bloque de tareas',
        modo: b.modo_dominante || b.modo || 'gestion',
        entorno: b.entorno_efectivo || b.entorno || 'pc',
        es_ancla_dura: Boolean(b.tipo_ancla === 'dura' || b.es_ancla_dura),
        duracion_m: origDur, duracion_total_m: origDur, tareas,
        pinned_m: pinnedHours[id] !== undefined ? round15(pinnedHours[id]) : null,
        ajustado_manual: Boolean(intraOrder[id] || pinnedHours[id] !== undefined),
        particion: null
      };
    }).filter(Boolean);

  // Detectar si pinned_hours fija una TAREA suelta -> promover a Ancla manual construyendo bloque compatible
  const manualPinned = [];
  for (const [refId, hourVal] of Object.entries(pinnedHours)) {
    if (blocks.some((b) => b.id === refId)) continue;
    let foundTask = null;
    for (const b of blocks) {
      const idx = b.tareas.findIndex((t) => String(t.id || t.tarea_id) === refId);
      if (idx >= 0) { [foundTask] = b.tareas.splice(idx, 1); break; }
    }
    if (!foundTask) continue;
    const compat = [];
    for (const b of blocks) {
      for (let i = b.tareas.length - 1; i >= 0; i--) {
        const cand = b.tareas[i];
        if (computeAttraction({ entorno_activo: foundTask.entorno_efectivo || foundTask.entorno, modo_activo: foundTask.modo_efectivo || foundTask.modo_vinculado, friccion_activa: foundTask.friccion_comunicacion }, cand, rawCfg) > 0) {
          compat.push(b.tareas.splice(i, 1)[0]);
        }
      }
    }
    const allTasks = [foundTask, ...compat];
    const dur = Math.max(15, round15(allTasks.reduce((s, t) => s + Number(t.duracion_eff_m ?? t.estimado_m ?? 15), 0)));
    manualPinned.push({
      id: `manual_${refId}`, ref_task_id: refId, nombre: foundTask.titulo || refId,
      modo: foundTask.modo_efectivo || foundTask.modo_vinculado || 'gestion',
      entorno: foundTask.entorno_efectivo || foundTask.entorno || 'pc',
      es_ancla_dura: true, duracion_m: dur, duracion_total_m: dur, tareas: allTasks,
      pinned_m: round15(hourVal), ajustado_manual: true, particion: null
    });
  }

  let activeBlocks = blocks.filter((b) => b.tareas.length > 0).concat(manualPinned);
  if (blockOrder.length) {
    const pos = new Map(blockOrder.map((id, i) => [id, i]));
    activeBlocks.sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999));
  }

  const expanded = [];
  for (const b of activeBlocks) {
    const ovDur = durOverrides[b.id];
    if (ovDur !== undefined && ovDur !== null && Number.isFinite(Number(ovDur))) {
      const target = Math.max(15, round15(ovDur));
      if (target < b.duracion_m) {
        const rem = b.duracion_m - target;
        expanded.push({ ...b, duracion_m: target, ajustado_manual: true, particion: { indice: 1, total: 2, duracion_total_m: b.duracion_total_m } });
        expanded.push({ ...b, id: `${b.id}_p2`, base_id: b.id, pinned_m: null, duracion_m: rem, ajustado_manual: true, particion: { indice: 2, total: 2, duracion_total_m: b.duracion_total_m } });
        continue;
      }
      expanded.push({ ...b, duracion_m: target, duracion_total_m: target, ajustado_manual: true });
      continue;
    }
    expanded.push(b);
  }
  return expanded;
}
