/**
 * js/utils/oracle-layer2.js — Capa 2 Oráculo R2 v2.0: Anclas, Absorción Asimétrica y Efecto Arrastre (TS-19)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { normalizeOracleConfig } from './calibration.js';

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Regla de absorción asimétrica unidireccional de entornos:
 * - Igual entorno (no vacío): compatible
 * - coche absorbe calle (no al revés)
 * - pc absorbe movil (no al revés)
 * - casa independiente
 */
export function canAbsorbEnvironment(anchorEnv, candEnv) {
  const a = String(anchorEnv || '').trim().toLowerCase();
  const c = String(candEnv || '').trim().toLowerCase();
  if (!a || !c) return false;
  if (a === c) return true;
  if (a === 'coche' && c === 'calle') return true;
  if (a === 'pc' && c === 'movil') return true;
  return false;
}

/**
 * Peso de entorno compartido: siempre usa el peso de la TAREA CANDIDATA (fricción ahorrada).
 */
export function computeSharedEnvWeight(anchorEnv, candEnv, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  if (!canAbsorbEnvironment(anchorEnv, candEnv)) return 0;
  return Number(cfg.peso_entorno[String(candEnv).toLowerCase()] || 0);
}

/** Peso de modo compartido (0 si no comparten modo). */
export function computeSharedModeWeight(anchorMode, candMode, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const a = String(anchorMode || '').trim().toLowerCase();
  const c = String(candMode || '').trim().toLowerCase();
  if (!a || !c || a !== c) return 0;
  return Number(cfg.peso_modo[c] || 0);
}

/**
 * Fórmula exacta de Atracción (Formulas!B29:B30):
 * Exige compatibilidad de entorno o mismo modo (w_entorno + w_modo > 0).
 */
export function computeAttraction(anchor, cand, rawCfg = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const wEnv = computeSharedEnvWeight(anchor?.entorno, cand?.entorno, cfg);
  const wModo = computeSharedModeWeight(anchor?.modo, cand?.modo, cfg);
  if (wEnv + wModo <= 0) {
    return { compatible: false, atraccion: 0, atraccion_2: 0, w_entorno: 0, w_modo: 0, empuje_imp: 0 };
  }
  const impBase = Math.min(5, Math.max(1, Number(cand?.imp_base_1_5 ?? cand?.importancia ?? 3)));
  const empujeImp = cfg.empuje_imp_escala * (impBase - 1);
  const durEff = Math.max(1, Number(cand?.dur_eff ?? cand?.duracion_efectiva_m ?? cfg.default_est_m));
  const atr = (wEnv + wModo + empujeImp) / durEff;
  return {
    compatible: true,
    atraccion: atr,
    atraccion_2: round2(atr),
    w_entorno: wEnv,
    w_modo: wModo,
    empuje_imp: empujeImp
  };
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
 * Construye Bloques de Acción indivisibles (Capa 2):
 * 1) Anclas Duras (R < 5 con fecha límite) primero.
 * 2) Anclas de Valor (#1 libre restante de Capa 1 y sucesivas).
 * 3) Parada Opción A: arrastra candidatas compatibles hasta llenar la jornada objetivo,
 *    respetando plazos intactos, indivisibilidad y proporción frente a #2 libre más importante.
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
        if (!ce || ce.es_ancla_dura) continue; // No enterrar otras Anclas Duras
        if (!ce.dependencias_ids.every((d) => !rem.has(d))) continue;
        const att = computeAttraction(anchor, ce, cfg);
        if (!att.compatible) continue;
        cands.push({ entry: ce, ...att });
      }
      cands.sort((a, b) => b.atraccion - a.atraccion || b.entry.indice_simple - a.entry.indice_simple);

      const nextHigherFree = ordered.find((e) => rem.has(e.id) && e.importancia_efectiva_r2 > anchor.importancia_efectiva_r2 + 1e-6);

      for (const cand of cands) {
        if (durBloque + cand.entry.dur_eff > capTargetM + 1e-6) continue;
        // En Anclas de Valor, no dejar que las arrastradas rompan proporción frente a una #2 libre más importante
        if (tipoAncla === 'valor' && nextHigherFree && (draggedDurM + cand.entry.dur_eff) > nextHigherFree.dur_eff + 1e-6) {
          continue;
        }
        if (breaksAnyDeadline(rem, byId, cand.entry.id, clockUsed + cand.entry.dur_eff)) continue;

        rem.delete(cand.entry.id);
        durBloque += cand.entry.dur_eff;
        draggedDurM += cand.entry.dur_eff;
        clockUsed += cand.entry.dur_eff;
        dragged.push({
          entry: cand.entry,
          atraccion: cand.atraccion,
          atraccion_2: cand.atraccion_2,
          w_entorno: cand.w_entorno,
          w_modo: cand.w_modo,
          empuje_imp: cand.empuje_imp
        });
        keepDragging = true;
        break;
      }
    }

    blocks.push({
      id: `blk_r2_${blocks.length + 1}`,
      tipo_ancla: tipoAncla,
      anchor,
      dragged,
      entries: [anchor, ...dragged.map((d) => d.entry)],
      duracion_bloque_m: durBloque,
      entorno_dominante: anchor.entorno || '',
      modo_dominante: anchor.modo || 'gestion',
      bloqueada_externa: false
    });
  }

  // Bloqueadas externas puras quedan al final como bloques unitarios no planificables en cola activa
  for (const we of ordered.filter((e) => e.bloqueada_externa)) {
    blocks.push({
      id: `blk_wait_${we.id}`,
      tipo_ancla: 'esperando',
      anchor: we,
      dragged: [],
      entries: [we],
      duracion_bloque_m: we.dur_eff,
      entorno_dominante: we.entorno || '',
      modo_dominante: we.modo || 'gestion',
      bloqueada_externa: true
    });
  }

  return blocks;
}
