/**
 * js/utils/oracle-layer2.js — Capa 2 Oráculo R2 v2.2: Cohesión Entorno, Fricción Comunicativa (W=7) y Arrastre (TS-22)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { normalizeOracleConfig } from './calibration.js';

const round2 = (v) => Math.round(v * 100) / 100;
const CONTAINER_OF = Object.freeze({ movil: 'pc', calle: 'coche' });
const CHILD_OF = Object.freeze({ pc: 'movil', coche: 'calle' });
const norm = (v) => String(v || '').trim().toLowerCase();

/** Absorción asimétrica: igual entorno, coche→calle, pc→movil (casa independiente; sin hablar). */
export function canAbsorbEnvironment(anchorEnv, candEnv) {
  const a = norm(anchorEnv), c = norm(candEnv);
  if (!a || !c) return false;
  return a === c || (a === 'coche' && c === 'calle') || (a === 'pc' && c === 'movil');
}

/** Elevación en 1 paso (movil→pc o calle→coche) solo si comparten el mismo modo activo. */
export function canElevateEnvironment(activeEnv, candEnv, activeMode, candMode) {
  const a = norm(activeEnv), c = norm(candEnv), am = norm(activeMode), cm = norm(candMode);
  if (!a || !c || !am || !cm || am !== cm) return false;
  return CONTAINER_OF[a] === c;
}

export function computeSharedEnvWeight(anchorEnv, candEnv, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  return canAbsorbEnvironment(anchorEnv, candEnv) ? Number(cfg.peso_entorno[norm(candEnv)] || 0) : 0;
}

export function computeSharedModeWeight(anchorMode, candMode, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const a = norm(anchorMode), c = norm(candMode);
  return (a && c && a === c) ? Number(cfg.peso_modo[c] || 0) : 0;
}

/** Peso de fricción comunicativa compartida (W_friccion_com = 7) dentro de entorno compatible. */
export function computeSharedFriccionWeight(activeFriccion, candFriccion, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  return Boolean(Number(activeFriccion)) && Boolean(Number(candFriccion)) ? Number(cfg.peso_friccion_com ?? 7) : 0;
}

/**
 * Atracción = (W_entorno + W_modo + W_friccion_com + Empuje_nivel) / (Dur_eff / Dur_ref)^gamma.
 * Si W_entorno === 0 (entornos incompatibles), Atracción = 0 siempre (friccion_com nunca puentea entornos).
 */
export function computeAttraction(activeCtx, cand, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const aEnv = norm(activeCtx?.entorno), cEnv = norm(cand?.entorno);
  const aMode = norm(activeCtx?.modo), cMode = norm(cand?.modo);
  const aFric = Number(activeCtx?.friccion_comunicacion || 0) ? 1 : 0;
  const cFric = Number(cand?.friccion_comunicacion ?? cand?.node?.friccion_comunicacion ?? 0) ? 1 : 0;

  let wEnv = 0, envRel = 'none', nextEnv = aEnv;
  if (aEnv && cEnv) {
    if (aEnv === cEnv) { wEnv = Number(cfg.peso_entorno[cEnv] || 0); envRel = 'same'; }
    else if (canAbsorbEnvironment(aEnv, cEnv)) { wEnv = Number(cfg.peso_entorno[cEnv] || 0); envRel = 'absorb'; }
    else if (canElevateEnvironment(aEnv, cEnv, aMode, cMode)) { wEnv = Number(cfg.peso_entorno[cEnv] || 0); envRel = 'elevate'; nextEnv = cEnv; }
  }
  if (wEnv <= 0) {
    return {
      compatible: false, atraccion: 0, atraccion_2: 0, w_entorno: 0, w_modo: 0, w_friccion_com: 0,
      empuje_nivel: 0, empuje_nivel_2: 0, empuje_imp: 0, env_rel: 'none',
      from_env: aEnv, to_env: cEnv, next_env: aEnv
    };
  }
  const wModo = computeSharedModeWeight(aMode, cMode, cfg);
  const wFric = computeSharedFriccionWeight(aFric, cFric, cfg);
  const rawNivel = cand?.indice_simple !== undefined && cand?.indice_simple !== null
    ? Number(cand.indice_simple)
    : Number(cand?.importancia_efectiva_r2 ?? cand?.imp_base_1_5 ?? cand?.importancia ?? 3);
  const nivelTotal = Number.isFinite(rawNivel) ? Math.max(1, rawNivel) : 3;
  const empujeNivel = cfg.empuje_imp_escala * Math.max(0, nivelTotal - 1);
  const durEff = Math.max(1, Number(cand?.dur_eff ?? cand?.duracion_efectiva_m ?? cfg.default_est_m));
  const atr = (wEnv + wModo + wFric + empujeNivel) / ((durEff / cfg.dur_ref_m) ** cfg.gamma);
  return {
    compatible: true, atraccion: atr, atraccion_2: round2(atr),
    w_entorno: wEnv, w_modo: wModo, w_friccion_com: wFric,
    empuje_nivel: empujeNivel, empuje_nivel_2: round2(empujeNivel), empuje_imp: empujeNivel,
    env_rel: envRel, from_env: aEnv, to_env: cEnv, next_env: nextEnv
  };
}

/** Ordenación interna determinista: contenedor→contenido, modo/fricción contiguos y dependencias intra-bloque. */
export function orderBlockEntriesDeterministically(allEntries, anchorId, activeEnv) {
  const list = Array.isArray(allEntries) ? allEntries : [];
  if (list.length <= 1) return [...list];
  const env = norm(activeEnv), childEnv = CHILD_OF[env] || '';
  const hasMixed = Boolean(childEnv && list.some((e) => norm(e.entorno) === env) && list.some((e) => norm(e.entorno) === childEnv));
  const remIds = new Set(list.map((e) => e.id)), ordered = [];
  let lastMode = null, lastFric = null;
  const cmpScore = (a, b) => (b.score_c1 - a.score_c1) || (b.indice_simple - a.indice_simple) || a.id.localeCompare(b.id);

  while (remIds.size > 0) {
    const avail = list.filter((e) => remIds.has(e.id) && (e.dependencias_ids || []).every((d) => !remIds.has(d)));
    const pool = avail.length ? avail : list.filter((e) => remIds.has(e.id));
    const containerPool = hasMixed ? pool.filter((e) => norm(e.entorno) === env) : [];
    const tier = containerPool.length ? containerPool : pool;
    let picked;
    if (ordered.length === 0) {
      picked = tier.find((e) => e.id === anchorId) || [...tier].sort(cmpScore)[0];
    } else {
      const sameMode = lastMode ? tier.filter((e) => norm(e.modo) === lastMode) : [];
      const modeGroup = sameMode.length ? sameMode : tier;
      const sameFric = lastFric ? modeGroup.filter((e) => Boolean(Number(e.friccion_comunicacion))) : [];
      const group = sameFric.length ? sameFric : modeGroup;
      picked = [...group].sort((a, b) => {
        if (Math.abs(b.score_c1 - a.score_c1) > 1e-6) return b.score_c1 - a.score_c1;
        if (a.id === anchorId) return -1;
        if (b.id === anchorId) return 1;
        return cmpScore(a, b);
      })[0];
    }
    ordered.push(picked); remIds.delete(picked.id);
    lastMode = norm(picked.modo); lastFric = Boolean(Number(picked.friccion_comunicacion));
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

/** Construye Bloques de Acción indivisibles (Capa 2 v2.2) con arrastre continuo de modo y fricción comunicativa. */
export function buildActionBlocksLayer2(layer1Result, clock, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const ordered = layer1Result.entries || [];
  const byId = layer1Result.by_id || new Map(ordered.map((e) => [e.id, e]));
  const rem = new Set(ordered.filter((e) => !e.bloqueada_externa).map((e) => e.id));
  const blocks = [];
  const capForBlock = (isComp) => {
    const first = clock.days.find((d) => (isComp ? d.disponible_comprimido_m : d.disponible_normal_m) > 0) || clock.days[0];
    return isComp ? (first?.disponible_comprimido_m || 300) : (first?.disponible_normal_m || 300);
  };
  const hardAnchors = ordered.filter((e) => rem.has(e.id) && e.es_ancla_dura)
    .sort((a, b) => a.r_limite - b.r_limite || b.indice_simple - a.indice_simple);
  let clockUsed = 0;
  const pickNextAnchor = () => {
    const hard = hardAnchors.find((e) => rem.has(e.id) && e.dependencias_ids.every((d) => !rem.has(d)));
    if (hard) return hard;
    return ordered.find((e) => rem.has(e.id) && e.dependencias_ids.every((d) => !rem.has(d))) || ordered.find((e) => rem.has(e.id)) || null;
  };

  while (rem.size > 0) {
    const anchor = pickNextAnchor();
    if (!anchor) break;
    rem.delete(anchor.id);
    const tipoAncla = anchor.es_ancla_dura ? 'dura' : 'valor';
    const capTargetM = Math.max(anchor.dur_eff, capForBlock(Boolean(layer1Result.compresion_activa)));
    let activeEnv = norm(anchor.entorno), activeMode = norm(anchor.modo) || 'gestion';
    let activeFric = Number(anchor.friccion_comunicacion || 0) ? 1 : 0;
    let elevatedFrom = null, durBloque = anchor.dur_eff, draggedDurM = 0;
    const dragged = [];
    clockUsed += anchor.dur_eff;

    let keepDragging = true;
    while (keepDragging && rem.size > 0) {
      keepDragging = false;
      const cands = [];
      for (const cid of rem) {
        const ce = byId.get(cid);
        if (!ce || ce.es_ancla_dura || !ce.dependencias_ids.every((d) => !rem.has(d))) continue;
        const att = computeAttraction({ entorno: activeEnv, modo: activeMode, friccion_comunicacion: activeFric }, ce, cfg);
        if (att.compatible) cands.push({ entry: ce, ...att });
      }
      cands.sort((a, b) => b.atraccion - a.atraccion || b.entry.indice_simple - a.entry.indice_simple);
      const nextHigherFree = ordered.find((e) => rem.has(e.id) && e.importancia_efectiva_r2 > anchor.importancia_efectiva_r2 + 1e-6);
      for (const cand of cands) {
        if (durBloque + cand.entry.dur_eff > capTargetM + 1e-6) continue;
        if (tipoAncla === 'valor' && nextHigherFree && (draggedDurM + cand.entry.dur_eff) > nextHigherFree.dur_eff + 1e-6) continue;
        if (breaksAnyDeadline(rem, byId, cand.entry.id, clockUsed + cand.entry.dur_eff)) continue;
        rem.delete(cand.entry.id);
        durBloque += cand.entry.dur_eff; draggedDurM += cand.entry.dur_eff; clockUsed += cand.entry.dur_eff;
        if (cand.env_rel === 'elevate' && !elevatedFrom) elevatedFrom = activeEnv;
        activeEnv = cand.next_env || activeEnv;
        activeMode = norm(cand.entry.modo) || activeMode;
        activeFric = Number(cand.entry.friccion_comunicacion || 0) ? 1 : 0;
        dragged.push({
          entry: cand.entry, atraccion: cand.atraccion, atraccion_2: cand.atraccion_2,
          w_entorno: cand.w_entorno, w_modo: cand.w_modo, w_friccion_com: cand.w_friccion_com,
          empuje_nivel: cand.empuje_nivel, env_rel: cand.env_rel, from_env: cand.from_env,
          to_env: cand.to_env, elevated_to: cand.env_rel === 'elevate' ? cand.next_env : null
        });
        keepDragging = true;
        break;
      }
    }
    const orderedEntries = orderBlockEntriesDeterministically([anchor, ...dragged.map((d) => d.entry)], anchor.id, activeEnv);
    blocks.push({
      id: `blk_r2_${blocks.length + 1}`, tipo_ancla: tipoAncla, ancla_id: anchor.id, anchor,
      salto_ancla: orderedEntries[0]?.id !== anchor.id, elevado_de: elevatedFrom, dragged,
      entries: orderedEntries, duracion_bloque_m: durBloque, entorno_dominante: activeEnv || anchor.entorno || '',
      modo_dominante: orderedEntries[0]?.modo || anchor.modo || 'gestion', bloqueada_externa: false
    });
  }
  for (const we of ordered.filter((e) => e.bloqueada_externa)) {
    blocks.push({
      id: `blk_wait_${we.id}`, tipo_ancla: 'esperando', ancla_id: we.id, anchor: we,
      salto_ancla: false, elevado_de: null, dragged: [], entries: [we],
      duracion_bloque_m: we.dur_eff, entorno_dominante: we.entorno || '', modo_dominante: we.modo || 'gestion', bloqueada_externa: true
    });
  }
  return blocks;
}
