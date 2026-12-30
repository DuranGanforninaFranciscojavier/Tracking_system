/**
 * js/utils/oracle-layer3.js — Capa 3 Oráculo R2 v2.0: Score_Bloque Fractal y Encaje Diario (TS-19)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { normalizeOracleConfig } from './calibration.js';
import { computeUrgencyBonus } from './oracle-layer1.js';

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Calcula métricas agregadas fractales de un Bloque de Acción (Formulas!B31:B35).
 * En bloques de 1 sola tarea coincide exactamente con Capa 1 (Score_Bloque === Score_C1).
 */
export function computeBlockMetricsLayer3(block, rawCfg = null, tClock = 0, useCompression = false) {
  const cfg = normalizeOracleConfig(rawCfg);
  const items = Array.isArray(block?.entries) ? block.entries : [block.anchor].filter(Boolean);
  const durBloque = items.reduce((s, e) => s + Number(e.dur_eff || 0), 0);
  const safeDur = Math.max(1, durBloque);
  const nivelMedio = items.reduce((s, e) => s + (Number(e.importancia_efectiva_r2 || 3) * Number(e.dur_eff || 0)), 0) / safeDur;

  let minLim = Infinity;
  let minPref = Infinity;
  for (const e of items) {
    const eLim = useCompression ? e.t_lim_comp : e.t_lim_norm;
    if (Number.isFinite(eLim) && eLim < minLim) minLim = eLim;
    if (Number.isFinite(e.t_pref_norm) && e.t_pref_norm < minPref) minPref = e.t_pref_norm;
  }

  const hasLim = Number.isFinite(minLim);
  const hasPref = Number.isFinite(minPref);
  const rLim = hasLim ? (minLim - tClock) / safeDur : Infinity;
  const rPref = hasPref ? (minPref - tClock) / safeDur : Infinity;
  const bonoLim = hasLim ? computeUrgencyBonus(rLim, cfg.u_max, cfg.r_mid) : 0;
  const bonoPref = hasPref ? computeUrgencyBonus(rPref, cfg.u_pref_max, cfg.r_mid) : 0;
  const bonoUrg = Math.max(bonoLim, bonoPref);
  const rBloque = hasLim ? rLim : (hasPref ? rPref : 999);
  const factorDur = (safeDur / cfg.dur_ref_m) ** cfg.gamma;
  const scoreBloque = (nivelMedio + bonoUrg) / factorDur;

  return {
    duracion_bloque_m: durBloque,
    duracion_bloque_2: round2(durBloque),
    nivel_medio: nivelMedio,
    nivel_medio_2: round2(nivelMedio),
    tiene_limite: hasLim,
    tiene_preferible: hasPref,
    t_lim_min: minLim,
    t_pref_min: minPref,
    r_bloque: rBloque,
    r_bloque_2: round2(rBloque),
    bono_urg_bloque: bonoUrg,
    bono_urg_bloque_2: round2(bonoUrg),
    score_bloque: scoreBloque,
    score_bloque_2: round2(scoreBloque),
    comprimido: Boolean(hasLim && rLim < 1)
  };
}

/**
 * Calcula métricas de Capa 3 para una pareja (Ancla + tareas arrastradas) alineada con Formulas!B31:B35.
 */
export function computeBlockMetricsFromExplicitDeadline(anchor, draggedItems = [], freeUntilDeadlineM = null, hasHardDeadline = true, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const draggedDur = draggedItems.reduce((s, d) => s + Number(d.dur_eff ?? d.duracion_efectiva_m ?? 0), 0);
  const durBloque = Number(anchor.dur_eff ?? anchor.duracion_efectiva_m ?? 0) + draggedDur;
  const nivelMedio = (
    Number(anchor.importancia_efectiva_r2 || 3) * Number(anchor.dur_eff ?? anchor.duracion_efectiva_m ?? 0) +
    draggedItems.reduce((s, d) => s + Number(d.importancia_efectiva_r2 || 2) * Number(d.dur_eff ?? d.duracion_efectiva_m ?? 0), 0)
  ) / Math.max(1, durBloque);
  const hasDate = freeUntilDeadlineM !== null && Number.isFinite(Number(freeUntilDeadlineM));
  const rBloque = hasDate ? Number(freeUntilDeadlineM) / Math.max(1, durBloque) : 999;
  const bono = hasDate ? computeUrgencyBonus(rBloque, hasHardDeadline ? cfg.u_max : cfg.u_pref_max, cfg.r_mid) : 0;
  const score = (nivelMedio + bono) / ((Math.max(1, durBloque) / cfg.dur_ref_m) ** cfg.gamma);
  return {
    duracion_bloque_m: round2(durBloque),
    nivel_medio: round2(nivelMedio),
    r_bloque: round2(rBloque),
    bono_urg_bloque: round2(bono),
    score_bloque: round2(score)
  };
}

/**
 * Ordena los Bloques de Acción por Score_Bloque respetando Anclas Duras y dependencias entre bloques,
 * y los encaja indivisibles día a día sobre el reloj unificado (activando compresión solo si R < 1).
 */
export function orderAndPackBlocksLayer3(blocks, layer1Result, clock, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const activeBlocks = blocks.filter((b) => !b.bloqueada_externa);
  const waitingBlocks = blocks.filter((b) => b.bloqueada_externa);

  const taskToBlock = new Map();
  for (const b of activeBlocks) {
    for (const e of b.entries) taskToBlock.set(e.id, b.id);
  }
  const blockDeps = new Map();
  for (const b of activeBlocks) {
    const deps = new Set();
    for (const e of b.entries) {
      for (const did of e.dependencias_ids) {
        const owner = taskToBlock.get(did);
        if (owner && owner !== b.id) deps.add(owner);
      }
    }
    blockDeps.set(b.id, [...deps]);
  }

  const useComp = Boolean(layer1Result.compresion_activa);
  const rem = new Set(activeBlocks.map((b) => b.id));
  const blockMap = new Map(activeBlocks.map((b) => [b.id, b]));
  const orderedBlocks = [];
  let simClock = 0;

  while (rem.size > 0) {
    const avail = [...rem].map((id) => blockMap.get(id))
      .filter((b) => (blockDeps.get(b.id) || []).every((d) => !rem.has(d)));
    const pool = avail.length ? avail : [...rem].map((id) => blockMap.get(id));

    const scored = pool.map((b) => ({
      block: b,
      m: computeBlockMetricsLayer3(b, cfg, simClock, useComp)
    }));
    scored.sort((a, b) => {
      const aHard = a.block.tipo_ancla === 'dura';
      const bHard = b.block.tipo_ancla === 'dura';
      if (aHard !== bHard) return aHard ? -1 : 1;
      if (Math.abs(b.m.score_bloque - a.m.score_bloque) > 1e-6) return b.m.score_bloque - a.m.score_bloque;
      return a.m.t_lim_min - b.m.t_lim_min;
    });

    const picked = scored[0];
    picked.block.metrics = picked.m;
    orderedBlocks.push(picked.block);
    simClock += picked.m.duracion_bloque_m;
    rem.delete(picked.block.id);
  }

  for (const wb of waitingBlocks) {
    wb.metrics = computeBlockMetricsLayer3(wb, cfg, simClock, false);
  }

  // Encaje diario indivisible (sin partir bloques entre jornadas)
  const planDias = [];
  let dayIdx = 0;
  let globalClock = 0;
  let queueIdx = 0;

  while (queueIdx < orderedBlocks.length && dayIdx < clock.days.length) {
    const day = clock.days[dayIdx];
    const remainingHasUrgent = orderedBlocks.slice(queueIdx).some((b) => b.metrics.tiene_limite && (b.metrics.t_lim_min - globalClock) / Math.max(1, b.metrics.duracion_bloque_m) < 1);
    const compressedDay = remainingHasUrgent;
    const capDay = compressedDay ? day.disponible_comprimido_m : day.disponible_normal_m;
    let usedM = 0;
    const dayBlocks = [];

    while (queueIdx < orderedBlocks.length) {
      const blk = orderedBlocks[queueIdx];
      const dur = blk.metrics.duracion_bloque_m;
      if (usedM + dur <= capDay + 1e-6) {
        blk.day_idx = day.day_idx;
        blk.fecha_fin_est = day.fecha_iso;
        blk.t_inicio_m = globalClock;
        blk.t_fin_m = globalClock + dur;
        blk.excede_jornada = false;
        dayBlocks.push(blk);
        usedM += dur;
        globalClock += dur;
        queueIdx += 1;
      } else if (usedM === 0 && dayIdx > 0 && capDay >= Math.max(day.disponible_normal_m, 1)) {
        // Bloque gigante (> capacidad completa de jornada): alojarlo en día vacío sin bucle
        const isMaxDay = day.disponible_comprimido_m >= Math.max(...clock.days.slice(dayIdx).map((d) => d.disponible_comprimido_m));
        if (!isMaxDay) break;
        blk.day_idx = day.day_idx;
        blk.fecha_fin_est = day.fecha_iso;
        blk.t_inicio_m = globalClock;
        blk.t_fin_m = globalClock + dur;
        blk.excede_jornada = true;
        dayBlocks.push(blk);
        usedM += dur;
        globalClock += dur;
        queueIdx += 1;
      } else {
        break;
      }
    }

    planDias.push({
      day_idx: day.day_idx,
      fecha_iso: day.fecha_iso,
      jornada_tipo: day.jornada_tipo,
      disponible_normal_m: day.disponible_normal_m,
      disponible_comprimido_m: day.disponible_comprimido_m,
      cap_aplicada_m: capDay,
      usado_m: round2(usedM),
      comprimido: compressedDay && usedM > day.disponible_normal_m,
      bloques: dayBlocks
    });
    dayIdx += 1;
  }

  return {
    bloques_activos: orderedBlocks,
    bloques_esperando: waitingBlocks,
    bloques_accion: [...orderedBlocks, ...waitingBlocks],
    plan_dias: planDias
  };
}
