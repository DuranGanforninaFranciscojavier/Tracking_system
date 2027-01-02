/**
 * js/utils/live-block-close.js — Reparto híbrido y cierre puro de Bloque Vivo (TS-24 v4.0)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { DEFAULT_HEALTHY_DRIFT_PCT, closeBlockContainer, evaluateHealthyDrift } from './block-container.js';
import { computeProrrogaMetrics, evaluateBlockPolicy } from './block-policies.js';
import { setHabitDayState } from './habits-day.js';
import { deriveEmbeddedRuleAutoState } from './live-block-state.js';
import { stopAllLiveTimers } from './live-block-deviations.js';

/**
 * Calcula el reparto híbrido editable para el modal ■ Cerrar bloque.
 * @param {object} session
 * @param {Map<string, object>|object} tasksMap
 * @param {object} [opts]
 */
export function computeHybridCloseAllocation(session, tasksMap, opts = {}) {
  const startM = Number(session?.start_m || 0);
  const finRealM = Math.max(startM + 1, Math.round(Number(opts.finRealM ?? startM + 5)));
  const durRealM = finRealM - startM;
  const esTrabajoLibre = Boolean(opts.esTrabajoLibre);
  const manualOverrides = opts.manualOverrides || {};
  const estadoOverrides = opts.estadoOverrides || {};
  const umbralPct = Number(opts.umbralPct ?? DEFAULT_HEALTHY_DRIFT_PCT);

  const getTask = (id) => (tasksMap instanceof Map ? tasksMap.get(id) : tasksMap?.[id]) || null;
  const segs = Array.isArray(session?.segmentos) ? session.segmentos : [];
  const segSumM = segs.reduce((a, s) => a + Math.max(0, Math.round(Number(s.duracion_m || 0))), 0);
  const segDerivaM = segs.filter((s) => s.modo === 'deriva').reduce((a, s) => a + Math.max(0, Math.round(Number(s.duracion_m || 0))), 0);
  const imprevistoM = Math.min(durRealM, Math.max(0, Math.round(Number(session?.imprevisto_externo_m || 0))));
  const distraccionM = Math.min(Math.max(0, durRealM - imprevistoM), Math.max(0, Math.round(Number(session?.distraccion_m || 0))));
  const netoDisponibleM = Math.max(0, durRealM - imprevistoM - distraccionM - segSumM);

  const rawList = Array.isArray(session?.tareas_bloque) ? session.tareas_bloque : [];
  const draft = rawList.map((e) => {
    const task = getTask(e.tarea_id);
    const estOverride = estadoOverrides[e.tarea_id];
    const hasManual = Object.prototype.hasOwnProperty.call(manualOverrides, e.tarea_id);
    const manualVal = hasManual ? Math.max(0, Math.round(Number(manualOverrides[e.tarea_id] || 0))) : null;
    const baseTiempo = Math.max(0, Math.round(Number(e.tiempo_m || 0)));
    const estado = estOverride === 'hecha' ? 'hecha' : (e.estado === 'hecha' && estOverride !== 'avanzada' ? 'hecha' : (e.estado || 'sugerida'));
    return {
      raw: e,
      task,
      tarea_id: e.tarea_id,
      estado,
      hasManual,
      manualVal,
      baseTiempo,
      origen: e.origen_tiempo || 'medido'
    };
  });

  // Fijar manuales y medidos previos; identificar candidatas a reparto calculado.
  let fixedSum = 0;
  const calcCandidates = [];
  for (const d of draft) {
    if (d.hasManual) {
      d.tiempo_m = d.manualVal;
      d.origen_tiempo = 'manual';
      fixedSum += d.tiempo_m;
    } else if (d.baseTiempo > 0) {
      d.tiempo_m = d.baseTiempo;
      d.origen_tiempo = d.origen === 'manual' ? 'manual' : 'medido';
      fixedSum += d.tiempo_m;
    } else if (d.estado === 'hecha' || d.origen === 'calculado') {
      calcCandidates.push(d);
    } else {
      d.tiempo_m = 0;
      d.origen_tiempo = 'medido';
    }
  }
  // Si ninguna tarea tuvo tiempo medido/manual ni candidatas, la tarea ancla absorbe neto como calculado.
  if (fixedSum === 0 && calcCandidates.length === 0 && draft.length > 0 && !draft.some((d) => d.hasManual)) {
    calcCandidates.push(draft[0]);
  }
  const poolM = Math.max(0, netoDisponibleM - fixedSum);
  if (calcCandidates.length > 0 && poolM > 0) {
    const weights = calcCandidates.map((c) => {
      const w = Number(c.task?.restante_vivo_m ?? c.task?.estimado_m ?? 15);
      return Number.isFinite(w) && w > 0 ? w : 15;
    });
    const totalW = weights.reduce((a, b) => a + b, 0) || calcCandidates.length;
    let assigned = 0;
    calcCandidates.forEach((c, idx) => {
      const share = idx === calcCandidates.length - 1
        ? Math.max(0, poolM - assigned)
        : Math.floor((poolM * weights[idx]) / totalW);
      c.tiempo_m = share;
      c.origen_tiempo = 'calculado';
      assigned += share;
    });
  } else {
    calcCandidates.forEach((c) => { c.tiempo_m = 0; c.origen_tiempo = 'calculado'; });
  }

  const entries = draft.map((d) => {
    const estado = d.estado === 'hecha' ? 'hecha' : (d.tiempo_m > 0 ? 'avanzada' : 'sugerida');
    const t = d.task;
    const baseRest = t?.restante_vivo_m !== null && t?.restante_vivo_m !== undefined
      ? Number(t.restante_vivo_m)
      : (t?.estimado_m !== null && t?.estimado_m !== undefined ? Math.max(0, Number(t.estimado_m) - Number(t.minutos_acumulados || 0)) : 0);
    const closedInLive = Boolean(d.raw?.closed_in_live);
    const floorApplied = estado === 'avanzada' && d.tiempo_m > 0 && (baseRest - d.tiempo_m) <= 0;
    const restantePrevisto = estado === 'avanzada' && d.tiempo_m > 0 ? (floorApplied ? 15 : Math.max(1, Math.round(baseRest - d.tiempo_m))) : (estado === 'hecha' ? 0 : baseRest);
    return {
      tarea_id: d.tarea_id,
      estado,
      tiempo_m: d.tiempo_m,
      origen_tiempo: d.origen_tiempo,
      floor_applied: floorApplied,
      restante_previsto_m: restantePrevisto,
      closed_in_live: closedInLive,
      base_acum_m: d.raw?.base_acum_m ?? null
    };
  });

  const activeEntries = entries.filter((e) => e.estado !== 'sugerida');
  const assignedSumM = activeEntries.reduce((a, e) => a + e.tiempo_m, 0);
  const sobranteM = Math.max(0, netoDisponibleM - assignedSumM);
  const sobranteDerivaM = !esTrabajoLibre && activeEntries.length > 0 ? sobranteM : 0;
  const derivaTotalRealM = segDerivaM + sobranteDerivaM;
  return {
    duracion_real_m: durRealM,
    neto_disponible_m: netoDisponibleM,
    imprevisto_m: imprevistoM,
    descanso_m: segs.filter((s) => s.modo === 'descanso').reduce((a, s) => a + s.duracion_m, 0),
    seg_deriva_m: segDerivaM,
    assigned_tasks_m: assignedSumM,
    sobrante_m: sobranteM,
    sobrante_deriva_m: sobranteDerivaM,
    deriva_total_real_m: derivaTotalRealM,
    deriva_sana_real: evaluateHealthyDrift(derivaTotalRealM, durRealM, umbralPct),
    entries
  };
}

/**
 * Construye el bloque cerrado limpio, actualiza habitos_dia/reglas y prepara consolidación.
 */
export function buildClosedBlockBundle(dayRecord, sessionInput, opts = {}) {
  const session = JSON.parse(JSON.stringify(sessionInput || {}));
  const finRealM = Math.max(session.start_m + 1, Math.round(Number(opts.finRealM ?? session.start_m + 5)));
  const nowMs = Number(opts.nowMs ?? Date.now());
  stopAllLiveTimers(session, finRealM, nowMs);

  const policyCfg = opts.policyCfg || undefined;
  const policyRes = evaluateBlockPolicy({
    modo: session.modo || session.eje_1_intencion,
    tags: session.objeto_tags || session.tags,
    now_m: finRealM,
    fin_propuesto_m: session.fin_propuesto_m,
    prorrogado: session.prorrogado
  }, policyCfg);
  const prorroga = computeProrrogaMetrics({
    fin_propuesto_inicial_m: session.fin_propuesto_inicial_m ?? session.fin_propuesto_m,
    extensiones: session.extensiones || [],
    fin_real_m: finRealM
  }, policyRes);

  const allocationEntries = Array.isArray(opts.allocationEntries) ? opts.allocationEntries : [];
  session.tareas_bloque = allocationEntries.map((e) => ({
    tarea_id: e.tarea_id,
    estado: e.estado,
    tiempo_m: e.tiempo_m,
    origen_tiempo: e.origen_tiempo
  }));

  const closedBlock = closeBlockContainer(session, {
    fin_m: finRealM,
    es_trabajo_libre: Boolean(opts.esTrabajoLibre),
    policyResult: policyRes,
    prorroga_previa_m: prorroga.prorroga_previa_m,
    exceso_post_m: prorroga.exceso_post_m,
    umbral_deriva_sana_pct: opts.umbralPct ?? DEFAULT_HEALTHY_DRIFT_PCT
  });

  if (opts.sintesisRecord) {
    closedBlock.sintesis_bloque_id = opts.sintesisRecord.id;
  }

  const nextDay = { ...dayRecord };
  nextDay.bloques_tiempo = [...(Array.isArray(dayRecord.bloques_tiempo) ? dayRecord.bloques_tiempo : []), closedBlock];
  nextDay.checkins = { ...(dayRecord.checkins || {}), active_session: null };
  nextDay.registros_habito = { ...(dayRecord.registros_habito || {}) };
  nextDay.habitos_dia = { ...(dayRecord.habitos_dia || {}) };

  const habitsCfg = Array.isArray(opts.habitsCfg) ? opts.habitsCfg : [];
  if (closedBlock.habito_id) {
    const hDef = habitsCfg.find((h) => h && h.id === closedBlock.habito_id);
    if (hDef) {
      const hDatos = session.habito_datos && typeof session.habito_datos === 'object' ? { ...session.habito_datos } : {};
      nextDay.habitos_dia = setHabitDayState(nextDay.habitos_dia, hDef, 'hecho', Number(hDef.repetible_dia) === 1
        ? { sesion: { bloque_id: closedBlock.id, datos: hDatos } }
        : { bloque_id: closedBlock.id, datos: hDatos });
      nextDay.registros_habito[hDef.id] = {
        ...(nextDay.registros_habito[hDef.id] || {}),
        habito_id: hDef.id,
        estado: 'cumplido',
        metadatos: hDatos,
        bloque_id: closedBlock.id,
        updated_at_iso: new Date().toISOString()
      };
      const hh = Math.floor(closedBlock.inicio_m / 60) % 24;
      const mm = closedBlock.inicio_m % 60;
      if (['comer', 'ducha', 'cenar'].includes(hDef.id)) {
        nextDay.checkins[hDef.id] = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      }
      const linkedRules = habitsCfg.filter((r) => r && r.rol === 'regla' && r.vinculo_habito_id === hDef.id);
      for (const rule of linkedRules) {
        const chosen = session.reglas_estado?.[rule.id] || 'auto';
        const resolved = chosen === 'auto' ? deriveEmbeddedRuleAutoState(session) : chosen;
        nextDay.habitos_dia = setHabitDayState(nextDay.habitos_dia, rule, resolved);
        nextDay.registros_habito[rule.id] = {
          ...(nextDay.registros_habito[rule.id] || {}),
          habito_id: rule.id,
          estado: resolved,
          metadatos: { origen: chosen === 'auto' ? 'auto_coactividad' : 'manual_bloque' },
          bloque_id: closedBlock.id,
          updated_at_iso: new Date().toISOString()
        };
      }
    }
  }

  if (opts.sintesisRecord) {
    const prevEms = Array.isArray(dayRecord.registros_emocionales) ? [...dayRecord.registros_emocionales] : [];
    const sIdx = prevEms.findIndex((r) => r && r.id === opts.sintesisRecord.id);
    if (sIdx >= 0) prevEms[sIdx] = opts.sintesisRecord;
    else prevEms.push(opts.sintesisRecord);
    nextDay.registros_emocionales = prevEms;
  }

  return { day: nextDay, closedBlock, policyResult: policyRes, taskEntriesForConsolidation: closedBlock.tareas_bloque };
}
