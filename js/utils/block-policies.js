/**
 * js/utils/block-policies.js — Políticas de bloque y Micro-descansos Opción B (v4.0)
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Invariantes:
 * - Etiqueta concreta (por_tag) siempre prevalece sobre modo (por_modo).
 * - Micro-descansos Opción B: cero doble conteo y corte estricto en min(propuesto, disponible).
 */

export const DEFAULT_BLOCK_POLICIES = Object.freeze({
  por_modo: Object.freeze({
    foco: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: false }),
    gestion: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: false }),
    cuidado: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: false }),
    ocio: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    descanso: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    deriva: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true })
  }),
  por_tag: Object.freeze({
    instagram: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    youtube: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    scroll: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    feed_scroll: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    redes: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    videojuegos: Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true }),
    'serie-ligera': Object.freeze({ permite_prorroga: true, persistir_metricas_prorroga: true })
  })
});

export const DEFAULT_MICROBREAK_CONFIG = Object.freeze({
  ratio_presupuesto_pct: 15,
  min_bloque_m: 15,
  pausa_min_m: 5,
  pausa_max_m: 20,
  cooldown_m: 20
});

const normTag = (s) => String(s || '').trim().toLowerCase();

/**
 * Evalúa la política de prórroga y estado visual para { modo, tags, now_m, fin_propuesto_m, prorrogado }.
 * La política por etiqueta concreta siempre prevalece sobre la de modo.
 * @param {object} [ctx]
 * @param {object} [policyCfg]
 */
export function evaluateBlockPolicy(ctx = {}, policyCfg = DEFAULT_BLOCK_POLICIES) {
  const modo = normTag(ctx.modo || ctx.eje_1_intencion || 'gestion');
  const tags = (Array.isArray(ctx.tags || ctx.objeto_tags) ? (ctx.tags || ctx.objeto_tags) : []).map(normTag).filter(Boolean);
  const byMode = policyCfg?.por_modo || DEFAULT_BLOCK_POLICIES.por_modo;
  const byTag = policyCfg?.por_tag || DEFAULT_BLOCK_POLICIES.por_tag;

  let rule = byMode[modo] || { permite_prorroga: true, persistir_metricas_prorroga: false };
  let fuente = `modo:${modo}`;
  let matchedTagRule = null;

  for (const tag of tags) {
    const tRule = byTag[tag];
    if (!tRule) continue;
    if (!matchedTagRule) {
      matchedTagRule = tRule;
      fuente = `tag:${tag}`;
    } else {
      matchedTagRule = {
        permite_prorroga: matchedTagRule.permite_prorroga && tRule.permite_prorroga !== false,
        persistir_metricas_prorroga: Boolean(matchedTagRule.persistir_metricas_prorroga || tRule.persistir_metricas_prorroga)
      };
      if (tRule.persistir_metricas_prorroga || tRule.permite_prorroga === false) fuente = `tag:${tag}`;
    }
  }
  if (matchedTagRule) rule = matchedTagRule;

  const nowM = Number.isFinite(Number(ctx.now_m)) ? Number(ctx.now_m) : null;
  const finPropM = Number.isFinite(Number(ctx.fin_propuesto_m)) ? Number(ctx.fin_propuesto_m) : null;
  let estadoVisual = 'en_tiempo';
  if (nowM !== null && finPropM !== null && nowM > finPropM) {
    estadoVisual = ctx.prorrogado ? 'prorrogado_amarillo' : 'vencido_ambar';
  } else if (ctx.prorrogado) {
    estadoVisual = 'prorrogado_amarillo';
  }

  return {
    permite_prorroga: rule.permite_prorroga !== false,
    estado_visual: estadoVisual,
    persistir_metricas_prorroga: Boolean(rule.persistir_metricas_prorroga),
    fuente_politica: fuente
  };
}

/**
 * Calcula prorroga_previa_m (antes de vencer) y exceso_post_m (tras vencer).
 * Devuelve ambos en null si policyResult.persistir_metricas_prorroga !== true.
 * @param {{ fin_propuesto_inicial_m: number, extensiones?: Array<{ at_m: number, delta_m: number }>, fin_real_m: number }} params
 * @param {object} policyResult
 */
export function computeProrrogaMetrics(params = {}, policyResult = null) {
  if (!policyResult?.persistir_metricas_prorroga) {
    return { prorroga_previa_m: null, exceso_post_m: null };
  }
  const initLimit = Math.round(Number(params.fin_propuesto_inicial_m ?? 0));
  const finReal = Math.round(Number(params.fin_real_m ?? initLimit));
  const exts = (Array.isArray(params.extensiones) ? params.extensiones : [])
    .filter((e) => e && Number.isFinite(Number(e.at_m)) && Number(e.delta_m) > 0)
    .sort((a, b) => Number(a.at_m) - Number(b.at_m));

  let limit = initLimit;
  let prorrogaPrevia = 0;
  for (const ext of exts) {
    const atM = Number(ext.at_m);
    const deltaM = Math.round(Number(ext.delta_m));
    if (atM <= limit) {
      prorrogaPrevia += deltaM;
      limit += deltaM;
    }
  }
  const excesoPost = Math.max(0, finReal - limit);
  return { prorroga_previa_m: prorrogaPrevia, exceso_post_m: excesoPost };
}

/**
 * Calcula presupuesto disponible de micro-descanso y disponibilidad según cooldown.
 * @param {object} [ctx]
 * @param {object} [cfg]
 */
export function computeMicroBreakBudget(ctx = {}, cfg = DEFAULT_MICROBREAK_CONFIG) {
  const c = { ...DEFAULT_MICROBREAK_CONFIG, ...(cfg || {}) };
  const dur = Math.max(0, Math.round(Number(ctx.duracion_bloque_m || 0)));
  const consumido = Math.max(0, Math.round(Number(ctx.descanso_consumido_m || 0)));
  const elapsed = ctx.elapsed_since_last_break_m !== undefined && ctx.elapsed_since_last_break_m !== null
    ? Math.max(0, Math.round(Number(ctx.elapsed_since_last_break_m)))
    : c.cooldown_m;

  const baseBudget = ctx.override_disponible_m !== undefined && ctx.override_disponible_m !== null
    ? Math.max(0, Math.round(Number(ctx.override_disponible_m)))
    : (dur >= c.min_bloque_m ? Math.round((dur * c.ratio_presupuesto_pct) / 100) : 0);

  const disponibleM = Math.max(0, baseBudget - consumido);
  const enCooldown = elapsed < c.cooldown_m;
  return {
    presupuesto_total_m: baseBudget,
    consumido_m: consumido,
    disponible_m: disponibleM,
    en_cooldown: enCooldown,
    cooldown_restante_m: enCooldown ? c.cooldown_m - elapsed : 0,
    sugerido_max_m: Math.min(disponibleM, c.pausa_max_m)
  };
}

/**
 * Corte estricto Opción B de un micro-descanso intra-bloque (cero doble conteo).
 * Techo limpio = min(propuesto, disponible). Todo exceso va exclusivamente a deriva.
 * Ejemplo canónico: disponible=7, propuesto=5, real=10 -> 5m descanso + 5m deriva.
 * @param {{ disponible_m: number, propuesto_m: number, real_m: number, tags?: string[] }} input
 */
export function classifyMicroBreakMinutes(input = {}) {
  const disponibleM = Math.max(0, Math.round(Number(input.disponible_m || 0)));
  const propuestoM = Math.max(0, Math.round(Number(input.propuesto_m || 0)));
  const realM = Math.max(0, Math.round(Number(input.real_m || 0)));
  const tags = Array.isArray(input.tags) ? [...new Set(input.tags.map(String).filter(Boolean))] : [];

  const techoLimpioM = Math.min(propuestoM, disponibleM);
  const descansoM = Math.min(realM, techoLimpioM);
  const derivaM = Math.max(0, realM - descansoM);

  const segmentos = [];
  if (descansoM > 0) {
    segmentos.push({ modo: 'descanso', duracion_m: descansoM, planificado: true, origen: 'micro_descanso', tags });
  }
  if (derivaM > 0) {
    segmentos.push({ modo: 'deriva', duracion_m: derivaM, planificado: false, origen: 'micro_descanso_exceso', tags });
  }
  return {
    techo_limpio_m: techoLimpioM,
    descanso_m: descansoM,
    deriva_m: derivaM,
    disponible_restante_m: Math.max(0, disponibleM - descansoM),
    segmentos
  };
}
