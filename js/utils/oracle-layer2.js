/**
 * js/utils/oracle-layer2.js — Capa 2 Oráculo R2 v2.1: Cohesión por Entorno, Arrastre Continuo y Salto de Ancla (TS-21)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { normalizeOracleConfig } from './calibration.js';

const round2 = (v) => Math.round(v * 100) / 100;
const CONTAINER_OF = Object.freeze({ movil: 'pc', calle: 'coche' });
const CHILD_OF = Object.freeze({ pc: 'movil', coche: 'calle' });

const norm = (v) => String(v || '').trim().toLowerCase();

/**
 * Regla de absorción asimétrica unidireccional de entornos:
 * - Igual entorno (no vacío): compatible
 * - coche absorbe calle (no al revés)
 * - pc absorbe movil (no al revés)
 * - casa y hablar independientes
 */
export function canAbsorbEnvironment(anchorEnv, candEnv) {
  const a = norm(anchorEnv);
  const c = norm(candEnv);
  if (!a || !c) return false;
  if (a === c) return true;
  if (a === 'coche' && c === 'calle') return true;
  if (a === 'pc' && c === 'movil') return true;
  return false;
}

/**
 * Elevación de contenedor en 1 paso (sin recursividad):
 * Solo permite subir movil -> pc o calle -> coche si comparten el mismo modo activo.
 */
export function canElevateEnvironment(activeEnv, candEnv, activeMode, candMode) {
  const a = norm(activeEnv);
  const c = norm(candEnv);
  const am = norm(activeMode);
  const cm = norm(candMode);
  if (!a || !c || !am || !cm || am !== cm) return false;
  return CONTAINER_OF[a] === c;
}

/**
 * Peso de entorno compartido en absorción pura: siempre usa el peso de la TAREA CANDIDATA.
 */
export function computeSharedEnvWeight(anchorEnv, candEnv, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  if (!canAbsorbEnvironment(anchorEnv, candEnv)) return 0;
  return Number(cfg.peso_entorno[norm(candEnv)] || 0);
}

/** Peso de modo compartido (0 si no comparten modo). */
export function computeSharedModeWeight(anchorMode, candMode, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const a = norm(anchorMode);
  const c = norm(candMode);
  if (!a || !c || a !== c) return 0;
  return Number(cfg.peso_modo[c] || 0);
}

/**
 * Fórmula de Atracción continua alineada con Alt A (Formulas!29:30):
 * - Exige entorno compatible (igual, absorbido o elevación 1 paso con mismo modo). Si w_entorno === 0 -> Atracción = 0.
 * - Empuje_nivel = empuje_imp_escala * (Nivel_total - 1).
 * - Atracción = (W_entorno + W_modo + Empuje_nivel) / (Dur_eff / Dur_ref)^gamma.
 */
export function computeAttraction(activeCtx, cand, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const aEnv = norm(activeCtx?.entorno);
  const cEnv = norm(cand?.entorno);
  const aMode = norm(activeCtx?.modo);
  const cMode = norm(cand?.modo);

  let wEnv = 0;
  let envRel = 'none';
  let nextEnv = aEnv;

  if (aEnv && cEnv) {
    if (aEnv === cEnv) {
      wEnv = Number(cfg.peso_entorno[cEnv] || 0);
      envRel = 'same';
      nextEnv = aEnv;
    } else if (canAbsorbEnvironment(aEnv, cEnv)) {
      wEnv = Number(cfg.peso_entorno[cEnv] || 0);
      envRel = 'absorb';
      nextEnv = aEnv; // Memoria de contenedor
    } else if (canElevateEnvironment(aEnv, cEnv, aMode, cMode)) {
      wEnv = Number(cfg.peso_entorno[cEnv] || 0);
      envRel = 'elevate';
      nextEnv = cEnv; // Elevación en 1 paso
    }
  }

  if (wEnv <= 0) {
    return {
      compatible: false, atraccion: 0, atraccion_2: 0, w_entorno: 0, w_modo: 0,
      empuje_nivel: 0, empuje_nivel_2: 0, empuje_imp: 0, env_rel: 'none',
      from_env: aEnv, to_env: cEnv, next_env: aEnv
    };
  }

  const wModo = computeSharedModeWeight(aMode, cMode, cfg);
  const rawNivel = cand?.indice_simple !== undefined && cand?.indice_simple !== null
    ? Number(cand.indice_simple)
    : Number(cand?.importancia_efectiva_r2 ?? cand?.imp_base_1_5 ?? cand?.importancia ?? 3);
  const nivelTotal = Number.isFinite(rawNivel) ? Math.max(1, rawNivel) : 3;
  const empujeNivel = cfg.empuje_imp_escala * Math.max(0, nivelTotal - 1);
  const durEff = Math.max(1, Number(cand?.dur_eff ?? cand?.duracion_efectiva_m ?? cfg.default_est_m));
  const factorDur = (durEff / cfg.dur_ref_m) ** cfg.gamma;
  const atr = (wEnv + wModo + empujeNivel) / factorDur;

  return {
    compatible: true,
    atraccion: atr,
    atraccion_2: round2(atr),
    w_entorno: wEnv,
    w_modo: wModo,
    empuje_nivel: empujeNivel,
    empuje_nivel_2: round2(empujeNivel),
    empuje_imp: empujeNivel,
    env_rel: envRel,
    from_env: aEnv,
    to_env: cEnv,
    next_env: nextEnv
  };
}

/**
 * Ordenación interna determinista de un Bloque de Acción (Opción 1, 0 recursividad):
 * - Contenedor (pc/coche) antes de contenido (movil/calle), permitiendo Salto de Ancla si hubo elevación.
 * - Encadenamiento por modo contiguo partiendo del modo anterior, desempatando por Score_C1 desc.
 * - Respeta dependencias internas dentro del mismo bloque.
 */
export function orderBlockEntriesDeterministically(allEntries, anchorId, activeEnv) {
  const list = Array.isArray(allEntries) ? allEntries : [];
  if (list.length <= 1) return [...list];

  const env = norm(activeEnv);
  const childEnv = CHILD_OF[env] || '';
  const hasMixed = Boolean(childEnv && list.some((e) => norm(e.entorno) === env) && list.some((e) => norm(e.entorno) === childEnv));
  const remIds = new Set(list.map((e) => e.id));
  const ordered = [];
  let lastMode = null;

  const cmpScore = (a, b) => (b.score_c1 - a.score_c1) || (b.indice_simple - a.indice_simple) || a.id.localeCompare(b.id);

  while (remIds.size > 0) {
    const avail = list.filter((e) => remIds.has(e.id) && (e.dependencias_ids || []).every((d) => !remIds.has(d)));
    const pool = avail.length ? avail : list.filter((e) => remIds.has(e.id));
    const containerPool = hasMixed ? pool.filter((e) => norm(e.entorno) === env) : [];
    const tier = containerPool.length ? containerPool : pool;

    let picked;
    if (ordered.length === 0) {
      const anchorInTier = tier.find((e) => e.id === anchorId);
      picked = anchorInTier || [...tier].sort(cmpScore)[0];
    } else {
      const sameMode = lastMode ? tier.filter((e) => norm(e.modo) === lastMode) : [];
      const group = sameMode.length ? sameMode : tier;
      picked = [...group].sort((a, b) => {
        if (Math.abs(b.score_c1 - a.score_c1) > 1e-6) return b.score_c1 - a.score_c1;
        if (a.id === anchorId) return -1;
        if (b.id === anchorId) return 1;
        return cmpScore(a, b);
      })[0];
    }

    ordered.push(picked);
    remIds.delete(picked.id);
    lastMode = norm(picked.modo);
  }

  return ordered;
}

function breaksAnyDeadline(remIds, byId, excludeId, clockAfterDrag) {
  for (const oid of remIds) {
    if (oid === excludeId) continue;
    const oe = byId.get(oid);
    if (!oe || oe.bloqueada_externa) continue;
    const lim = oe.comprimida ? oe.t_lim_comp : oe.t_lim_norm;
    if (Number.isFinite(lim) && clockAfterDrag + oe.dur_eff > lim + 1e-6) return true;
    if (Number.isFinite(oe.t_pref_norm) && clockAfterDrag + oe.dur_eff > oe.t_pref_norm + 1e-6) return true;
  }
  return false;
}

/**
 * Construye Bloques de Acción indivisibles (Capa 2 v2.1):
 * Anclas Duras primero, luego Anclas de Valor; arrastre continuo intra-entorno con elevación 1 paso y ordenación contigua.
 */
export function buildActionBlocksLayer2(layer1Result, clock, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const ordered = layer1Result.entries || [];
  const byId = layer1Result.by_id || new Map(ordered.map((e) => [e.id, e]));
  const rem = new Set(ordered.filter((e) => !e.bloqueada_externa).map((e) => e.id));
  const blocks = [];

  const capForBlock = (isCompressed) => {
    const firstValid = clock.days.find((d) => (isCompressed ? d.disponible_comprimido_m : d.disponible_normal_m) > 0) || clock.days[0];
    return isCompressed ? (firstValid?.disponible_comprimido_m || 300) : (firstValid?.disponible_normal_m || 300);
  };

  const hardAnchors = ordered
    .filter((e) => rem.has(e.id) && e.es_ancla_dura)
    .sort((a, b) => a.r_limite - b.r_limite || b.indice_simple - a.indice_simple);

  let clockUsed = 0;
  const pickNextAnchor = () => {
    const hard = hardAnchors.find((e) => rem.has(e.id) && e.dependencias_ids.every((d) => !rem.has(d)));
    if (hard) return hard;
    const avail = ordered.filter((e) => rem.has(e.id) && e.dependencias_ids.every((d) => !rem.has(d)));
    return avail[0] || ordered.find((e) => rem.has(e.id)) || null;
  };

  while (rem.size > 0) {
    const anchor = pickNextAnchor();
    if (!anchor) break;
    rem.delete(anchor.id);
    const tipoAncla = anchor.es_ancla_dura ? 'dura' : 'valor';
    const capTargetM = Math.max(anchor.dur_eff, capForBlock(Boolean(layer1Result.compresion_activa)));
    let activeEnv = norm(anchor.entorno);
    let activeMode = norm(anchor.modo) || 'gestion';
    let elevatedFrom = null;
    let durBloque = anchor.dur_eff;
    let draggedDurM = 0;
    const dragged = [];
    clockUsed += anchor.dur_eff;

    let keepDragging = true;
    while (keepDragging && rem.size > 0) {
      keepDragging = false;
      const cands = [];
      for (const cid of rem) {
        const ce = byId.get(cid);
        if (!ce || ce.es_ancla_dura) continue;
        if (!ce.dependencias_ids.every((d) => !rem.has(d))) continue;
        const att = computeAttraction({ entorno: activeEnv, modo: activeMode }, ce, cfg);
        if (!att.compatible) continue;
        cands.push({ entry: ce, ...att });
      }
      cands.sort((a, b) => b.atraccion - a.atraccion || b.entry.indice_simple - a.entry.indice_simple);

      const nextHigherFree = ordered.find((e) => rem.has(e.id) && e.importancia_efectiva_r2 > anchor.importancia_efectiva_r2 + 1e-6);
      for (const cand of cands) {
        if (durBloque + cand.entry.dur_eff > capTargetM + 1e-6) continue;
        if (tipoAncla === 'valor' && nextHigherFree && (draggedDurM + cand.entry.dur_eff) > nextHigherFree.dur_eff + 1e-6) continue;
        if (breaksAnyDeadline(rem, byId, cand.entry.id, clockUsed + cand.entry.dur_eff)) continue;

        rem.delete(cand.entry.id);
        durBloque += cand.entry.dur_eff;
        draggedDurM += cand.entry.dur_eff;
        clockUsed += cand.entry.dur_eff;
        if (cand.env_rel === 'elevate' && !elevatedFrom) elevatedFrom = activeEnv;
        activeEnv = cand.next_env || activeEnv;
        activeMode = norm(cand.entry.modo) || activeMode;
        dragged.push({
          entry: cand.entry, atraccion: cand.atraccion, atraccion_2: cand.atraccion_2,
          w_entorno: cand.w_entorno, w_modo: cand.w_modo, empuje_nivel: cand.empuje_nivel,
          env_rel: cand.env_rel, from_env: cand.from_env, to_env: cand.to_env,
          elevated_to: cand.env_rel === 'elevate' ? cand.next_env : null
        });
        keepDragging = true;
        break;
      }
    }

    const orderedEntries = orderBlockEntriesDeterministically([anchor, ...dragged.map((d) => d.entry)], anchor.id, activeEnv);
    blocks.push({
      id: `blk_r2_${blocks.length + 1}`,
      tipo_ancla: tipoAncla,
      ancla_id: anchor.id,
      anchor,
      salto_ancla: orderedEntries[0]?.id !== anchor.id,
      elevado_de: elevatedFrom,
      dragged,
      entries: orderedEntries,
      duracion_bloque_m: durBloque,
      entorno_dominante: activeEnv || anchor.entorno || '',
      modo_dominante: orderedEntries[0]?.modo || anchor.modo || 'gestion',
      bloqueada_externa: false
    });
  }

  for (const we of ordered.filter((e) => e.bloqueada_externa)) {
    blocks.push({
      id: `blk_wait_${we.id}`, tipo_ancla: 'esperando', ancla_id: we.id, anchor: we,
      salto_ancla: false, elevado_de: null, dragged: [], entries: [we],
      duracion_bloque_m: we.dur_eff, entorno_dominante: we.entorno || '',
      modo_dominante: we.modo || 'gestion', bloqueada_externa: true
    });
  }

  return blocks;
}
