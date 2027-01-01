/**
 * js/utils/oracle-layer1.js — Capa 1 Oráculo R2 v2.0: Sequía, Remate, Herencia Inversa, Curva S e Índice Simple (TS-19)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { normalizeOracleConfig } from './calibration.js';
import { computeTaskTimeState } from './oracle-clock.js';
import { TASK_MODOS } from './tasks.js';
import { shiftIsoDate } from './time.js';

const ID_TOKEN_RE = /\b(P-\d+|local_[a-z0-9_]+)\b/gi;
const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Calcula días consecutivos sin bloques netos (> 0 m) por modo y área (anti-abandono por sequía).
 * Si no hay ningún día con bloques en el histórico, devuelve 0 para no inventar sequía ficticia.
 */
export function computeDroughtState(dayRecords = [], tasksById = null, refDateIso = null, rawCfg = null, droughtOverride = null) {
  const cfg = normalizeOracleConfig(rawCfg);
  const byMode = { foco: 0, gestion: 0, cuidado: 0 };
  const byArea = {};
  const lastModeDate = {};
  const lastAreaDate = {};
  let anyHistory = false;

  for (const d of (Array.isArray(dayRecords) ? dayRecords : [])) {
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.fecha_iso || ''))) continue;
    if (refDateIso && d.fecha_iso > refDateIso) continue;
    for (const b of (Array.isArray(d.bloques_tiempo) ? d.bloques_tiempo : [])) {
      const dur = Math.max(0, Number(b?.fin_m ?? b?.fin_min ?? 0) - Number(b?.inicio_m ?? b?.inicio_min ?? 0));
      const dist = Math.min(dur, Math.max(0, Number(b?.distraccion_m || 0)));
      if (dur - dist <= 0) continue;
      anyHistory = true;
      const mode = String(b?.eje_1_intencion || '').toLowerCase();
      if (TASK_MODOS.includes(mode) && (!lastModeDate[mode] || d.fecha_iso > lastModeDate[mode])) {
        lastModeDate[mode] = d.fecha_iso;
      }
      const refTask = b?.objeto_ref_tipo === 'tarea' && b?.objeto_ref_id ? tasksById?.get?.(b.objeto_ref_id) : null;
      const area = refTask?.area_efectiva || refTask?.area || '';
      if (area && (!lastAreaDate[area] || d.fecha_iso > lastAreaDate[area])) {
        lastAreaDate[area] = d.fecha_iso;
      }
    }
  }

  const diffDays = (aIso, bIso) => {
    const [y1, m1, d1] = aIso.split('-').map(Number);
    const [y2, m2, d2] = bIso.split('-').map(Number);
    return Math.max(0, Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000));
  };

  if (anyHistory && refDateIso) {
    const oldestStart = shiftIsoDate(refDateIso, -30);
    for (const m of TASK_MODOS) {
      byMode[m] = lastModeDate[m] ? diffDays(lastModeDate[m], refDateIso) : diffDays(oldestStart, refDateIso);
    }
    for (const [area, dt] of Object.entries(lastAreaDate)) {
      byArea[area] = diffDays(dt, refDateIso);
    }
  }

  if (droughtOverride && typeof droughtOverride === 'object') {
    for (const m of TASK_MODOS) {
      if (droughtOverride.byMode?.[m] !== undefined) byMode[m] = Math.max(0, Number(droughtOverride.byMode[m]) || 0);
      if (droughtOverride[m] !== undefined) byMode[m] = Math.max(0, Number(droughtOverride[m]) || 0);
    }
    if (droughtOverride.byArea && typeof droughtOverride.byArea === 'object') {
      Object.assign(byArea, droughtOverride.byArea);
    }
  }

  return { by_mode: byMode, by_area: byArea, umbral: cfg.sequia_umbral, has_history: anyHistory };
}

/**
 * Extrae dependencias bloqueantes abiertas de una tarea (A bloquea B -> dependencies contiene A).
 */
export function extractDependencyIds(node, extMeta = null, validIdsSet = new Set()) {
  const deps = new Set();
  const add = (raw) => {
    const id = String(raw || '').trim();
    if (id && id !== node.id && (!validIdsSet.size || validIdsSet.has(id))) deps.add(id);
  };
  if (Array.isArray(extMeta?.dependencias_ids)) extMeta.dependencias_ids.forEach(add);
  if (Array.isArray(node?.dependencias_ids)) node.dependencias_ids.forEach(add);
  if (node?.bloqueada_por) add(node.bloqueada_por);
  if (typeof node?.bloqueo === 'string' && node.bloqueo.trim()) {
    const matches = node.bloqueo.match(ID_TOKEN_RE) || [];
    matches.forEach((m) => add(m.startsWith('p-') || m.startsWith('P-') ? m.toUpperCase() : m));
  }
  return [...deps];
}

/**
 * Curva aditiva en S acotada (Formulas!B25).
 * Para R <= 0 fija R_safe = 0 para mantener el techo U_max / U_pref_max sin caer.
 */
export function computeUrgencyBonus(rVal, uCeiling, rMid) {
  if (!Number.isFinite(rVal) || uCeiling <= 0) return 0;
  const rSafe = Math.max(0, rVal);
  return uCeiling / (1 + (rSafe / rMid) ** 2);
}

/**
 * Propaga fechas límite y preferibles hacia atrás sobre el grafo de dependencias (anti-ciclos).
 * Si A bloquea B y B tiene fecha_limite, A hereda min(t_lim(A), t_lim(B) - dur_eff(B)).
 */
export function propagateReverseDeadlines(entries, clock) {
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const e of entries) {
    e.t_lim_norm = e.node.fecha_limite ? clock.getFreeMinutesUntil(e.node.fecha_limite, false) : Infinity;
    e.t_lim_comp = e.node.fecha_limite ? clock.getFreeMinutesUntil(e.node.fecha_limite, true) : Infinity;
    e.t_pref_norm = e.node.fecha_propuesta ? clock.getFreeMinutesUntil(e.node.fecha_propuesta, false) : Infinity;
    e.hereda_plazo_de = null;
  }

  const maxPasses = Math.max(1, entries.length);
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const child of entries) {
      for (const depId of child.dependencias_ids) {
        const parent = byId.get(depId);
        if (!parent || parent.id === child.id) continue;
        if (Number.isFinite(child.t_lim_norm)) {
          const reqNorm = child.t_lim_norm - child.dur_eff;
          if (reqNorm < parent.t_lim_norm - 1e-6) {
            parent.t_lim_norm = reqNorm;
            parent.hereda_plazo_de = child.id;
            changed = true;
          }
          const reqComp = child.t_lim_comp - child.dur_eff;
          if (reqComp < parent.t_lim_comp - 1e-6) {
            parent.t_lim_comp = reqComp;
            changed = true;
          }
        }
        if (Number.isFinite(child.t_pref_norm)) {
          const reqPref = child.t_pref_norm - child.dur_eff;
          if (reqPref < parent.t_pref_norm - 1e-6) {
            parent.t_pref_norm = reqPref;
            if (!parent.hereda_plazo_de) parent.hereda_plazo_de = child.id;
            changed = true;
          }
        }
      }
    }
    if (!changed) break;
  }
  return entries;
}

/**
 * Ordena Capa 1 respetando dependencias y tope de ráfaga:
 * una ráfaga de tareas más cortas con menor indice_simple no supera dur_eff de la líder H ni rompe plazos.
 */
function orderWithDepsAndBurstCap(entries) {
  const readySet = new Set(entries.filter((e) => !e.bloqueada_externa).map((e) => e.id));
  const waitingExt = entries.filter((e) => e.bloqueada_externa)
    .sort((a, b) => b.score_c1 - a.score_c1 || b.indice_simple - a.indice_simple);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const ordered = [];
  let burstUsedM = 0;
  let burstTargetId = null;

  while (readySet.size > 0) {
    const avail = [...readySet].map((id) => byId.get(id)).filter((e) => e.dependencias_ids.every((d) => !readySet.has(d)));
    const pool = avail.length ? avail : [...readySet].map((id) => byId.get(id)); // anti-ciclo defensivo
    const byScore = [...pool].sort((a, b) => b.score_c1 - a.score_c1 || b.indice_simple - a.indice_simple);
    const byImp = [...pool].sort((a, b) => b.indice_simple - a.indice_simple || b.score_c1 - a.score_c1);
    const topByScore = byScore[0];
    const topByImp = byImp[0];

    let picked = topByScore;
    if (topByScore.id !== topByImp.id && topByScore.indice_simple < topByImp.indice_simple) {
      if (burstTargetId !== topByImp.id) { burstTargetId = topByImp.id; burstUsedM = 0; }
      if (burstUsedM + topByScore.dur_eff > topByImp.dur_eff + 1e-6) {
        picked = topByImp;
        burstUsedM = 0;
        burstTargetId = null;
      } else {
        burstUsedM += topByScore.dur_eff;
      }
    } else {
      burstUsedM = 0;
      burstTargetId = null;
    }

    ordered.push(picked);
    readySet.delete(picked.id);
  }

  return [...ordered, ...waitingExt];
}

/**
 * Ejecuta Capa 1 completa del Oráculo R2 v2.0 (Formulas!B19:B28).
 */
export function evaluateLayer1(tree, clock, opts = {}) {
  const cfg = normalizeOracleConfig(opts.config);
  const extMap = opts.tasksExtMap || {};
  const allNodes = Array.isArray(tree?.nodes) ? tree.nodes : [];
  const eligible = allNodes.filter((n) => n && n.es_hoja && !n.es_archivo && (
    n.estado === 'activa' || n.estado === 'esperando' || (n.estado === 'inbox' && Number(n.estimado_m_efectivo) > 0)
  ));
  const validIds = new Set(eligible.map((n) => n.id));
  const sequia = computeDroughtState(opts.dayRecords || [], tree?.byId || null, clock.ref_date_iso, cfg, opts.droughtOverride);

  const entries = eligible.map((node) => {
    const ext = extMap[node.id] || null;
    const tState = computeTaskTimeState(node, ext, cfg, 0);
    const deps = extractDependencyIds(node, ext, validIds);
    const modo = TASK_MODOS.includes(node.modo_efectivo) ? node.modo_efectivo : 'gestion';
    const area = node.area_efectiva || '';
    const parent = node.padre_id !== 'ninguno' ? tree?.byId?.get?.(node.padre_id) : null;
    const progPadre = parent && parent.total_hijos_n > 0
      ? Math.max(0, Math.min(1, Number(parent.hechas_hijos_n || 0) / Number(parent.total_hijos_n)))
      : 0;
    const impBase = Math.min(5, Math.max(1, Number(node.importancia_efectiva || 3)));
    const excessModo = Math.max(0, (sequia.by_mode[modo] || 0) - (cfg.sequia_umbral[modo] ?? 2));
    const excessArea = area ? Math.max(0, (sequia.by_area[area] || 0) - (cfg.sequia_umbral.area ?? 2)) : 0;
    const diasSeqActivos = Math.max(excessModo, excessArea);
    const deltaSeq = cfg.sequia_vel * diasSeqActivos;
    const deltaRemate = cfg.remate_coef * progPadre;
    const impEffR2 = impBase + deltaSeq + deltaRemate;

    return {
      id: node.id,
      node,
      modo,
      entorno: node.entorno || '',
      area,
      friccion_comunicacion: Number(node.friccion_comunicacion || 0) === 1 ? 1 : 0,
      compromiso_terceros: Number(node.compromiso_terceros || 0) === 1 ? 1 : 0,
      imp_base_1_5: impBase,
      dependencias_ids: deps,
      bloqueada_externa: node.estado === 'esperando' && deps.length === 0,
      ...tState,
      dur_eff: tState.duracion_efectiva_m,
      dias_sequia_activos: diasSeqActivos,
      delta_sequia: deltaSeq,
      progreso_padre_0_1: progPadre,
      delta_remate: deltaRemate,
      importancia_efectiva_r2: impEffR2
    };
  });

  propagateReverseDeadlines(entries, clock);

  let anyCompression = false;
  for (const e of entries) {
    const hasLim = Number.isFinite(e.t_lim_norm);
    const hasPref = Number.isFinite(e.t_pref_norm);
    let rLim = hasLim ? e.t_lim_norm / e.dur_eff : Infinity;
    let comprimida = false;
    if (hasLim && rLim < 1) {
      comprimida = true;
      anyCompression = true;
      rLim = e.t_lim_comp / e.dur_eff;
    }
    const rPref = hasPref ? e.t_pref_norm / e.dur_eff : Infinity;
    const bonoLim = hasLim ? computeUrgencyBonus(rLim, cfg.u_max, cfg.r_mid) : 0;
    const bonoPref = hasPref ? computeUrgencyBonus(rPref, cfg.u_pref_max, cfg.r_mid) : 0;
    const bonoUrg = Math.max(bonoLim, bonoPref);
    const rEff = hasLim ? rLim : (hasPref ? rPref : 999);
    const factorDur = (e.dur_eff / cfg.dur_ref_m) ** cfg.gamma;
    const indiceSimple = e.importancia_efectiva_r2 + bonoUrg;
    const scoreC1 = indiceSimple / factorDur;

    e.tiene_limite = hasLim;
    e.tiene_preferible = hasPref;
    e.comprimida = comprimida;
    e.r_limite = hasLim ? rLim : 999;
    e.r_preferible = hasPref ? rPref : 999;
    e.r_efectivo = rEff;
    e.bono_urg_lim = bonoLim;
    e.bono_urg_pref = bonoPref;
    e.bono_urg = bonoUrg;
    e.es_ancla_dura = hasLim && rLim < cfg.ancla_dura_r;
    e.indice_simple = indiceSimple;
    e.factor_duracion = factorDur;
    e.score_c1 = scoreC1;
    e.r_efectivo_2 = round2(rEff);
    e.indice_simple_2 = round2(indiceSimple);
    e.score_c1_2 = round2(scoreC1);
  }

  const ordered = orderWithDepsAndBurstCap(entries);
  const byId = new Map(ordered.map((e) => [e.id, e]));
  const indiceSimpleById = new Map(ordered.map((e) => [e.id, round2(e.indice_simple)]));

  return { entries: ordered, by_id: byId, indice_simple_by_id: indiceSimpleById, sequia, compresion_activa: anyCompression };
}
