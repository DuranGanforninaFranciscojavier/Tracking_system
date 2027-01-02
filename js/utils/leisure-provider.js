/**
 * js/utils/leisure-provider.js — Proveedor desacoplado de Ocio y Descanso (v4.0 / L5-ready)
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Evaluación continua sobre foto del día (no enumerado de casos).
 * Sustituible en L5 por el proveedor conectado al mercado/economía sin tocar Capa 4.
 */

export const DEFAULT_LEISURE_CONFIG = Object.freeze({
  presupuesto_lab_m: 90,
  presupuesto_nolab_m: 240,
  suelo_emergencia_m: 30,
  pausa_cada_m: 90,
  pausa_duracion_m: 15,
  sobremesa_m: 15,
  ventana_lab: Object.freeze({ hora_centro_m: 1320, margen_m: 60 }),   // 22:00 ± 60m
  ventana_nolab: Object.freeze({ hora_centro_m: 1200, margen_m: 120 }) // 20:00 ± 120m
});

const round15 = (v) => Math.max(0, Math.round((Number(v) || 0) / 15) * 15);
const posInt = (v, fb) => (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : fb);

/**
 * Evalúa el presupuesto de ocio, suelo de emergencia y pausas de descanso para hoy.
 * @param {object} [daySnapshot]
 * @param {object} [rawCfg]
 */
export function evaluateLeisureProvision(daySnapshot = {}, rawCfg = {}) {
  const cfg = {
    presupuesto_lab_m: posInt(rawCfg.presupuesto_lab_m, DEFAULT_LEISURE_CONFIG.presupuesto_lab_m),
    presupuesto_nolab_m: posInt(rawCfg.presupuesto_nolab_m, DEFAULT_LEISURE_CONFIG.presupuesto_nolab_m),
    suelo_emergencia_m: posInt(rawCfg.suelo_emergencia_m, DEFAULT_LEISURE_CONFIG.suelo_emergencia_m),
    pausa_cada_m: Math.max(15, posInt(rawCfg.pausa_cada_m, DEFAULT_LEISURE_CONFIG.pausa_cada_m)),
    pausa_duracion_m: Math.max(15, posInt(rawCfg.pausa_duracion_m, DEFAULT_LEISURE_CONFIG.pausa_duracion_m)),
    sobremesa_m: posInt(rawCfg.sobremesa_m, DEFAULT_LEISURE_CONFIG.sobremesa_m),
    ventana_lab: rawCfg.ventana_lab || DEFAULT_LEISURE_CONFIG.ventana_lab,
    ventana_nolab: rawCfg.ventana_nolab || DEFAULT_LEISURE_CONFIG.ventana_nolab
  };

  const isLab = daySnapshot.is_laborable !== undefined
    ? Boolean(daySnapshot.is_laborable)
    : (daySnapshot.jornada_tipo ? daySnapshot.jornada_tipo === 'laborable' : true);
  const minR = Number.isFinite(Number(daySnapshot.min_ratio_r)) ? Number(daySnapshot.min_ratio_r) : Infinity;
  const emergencia = Boolean(daySnapshot.emergencia) || minR < 1;

  const ov = daySnapshot.override_hoy && typeof daySnapshot.override_hoy === 'object' ? daySnapshot.override_hoy : null;
  const baseDef = isLab ? cfg.presupuesto_lab_m : cfg.presupuesto_nolab_m;
  const presupuestoBaseM = ov && ov.presupuesto_ocio_m !== undefined && ov.presupuesto_ocio_m !== null
    ? round15(ov.presupuesto_ocio_m)
    : baseDef;

  const ocioConsumidoM = posInt(daySnapshot.ocio_consumido_m, 0);
  const descansoConsumidoM = posInt(daySnapshot.descanso_consumido_m, 0);
  const compromisosOcioM = posInt(daySnapshot.compromisos_ocio_m, 0);
  const esfuerzoPrevistoM = posInt(daySnapshot.esfuerzo_previsto_m, 0);
  const libreRestanteM = daySnapshot.tiempo_libre_restante_m !== undefined && daySnapshot.tiempo_libre_restante_m !== null
    ? posInt(daySnapshot.tiempo_libre_restante_m, 0)
    : null;

  const baseWin = isLab ? cfg.ventana_lab : cfg.ventana_nolab;
  const ventanaOcio = {
    hora_centro_m: ov?.ventana_ocio?.hora_centro_m !== undefined ? Math.round(Number(ov.ventana_ocio.hora_centro_m)) : baseWin.hora_centro_m,
    margen_m: ov?.ventana_ocio?.margen_m !== undefined ? posInt(ov.ventana_ocio.margen_m, baseWin.margen_m) : baseWin.margen_m
  };
  const reglaPausas = {
    cada_m: cfg.pausa_cada_m,
    pausa_m: cfg.pausa_duracion_m,
    sobremesa_m: cfg.sobremesa_m
  };

  if (emergencia) {
    const sueloRestante = Math.max(0, cfg.suelo_emergencia_m - descansoConsumidoM);
    const cappedFloor = libreRestanteM !== null ? Math.min(sueloRestante, libreRestanteM) : sueloRestante;
    return {
      emergencia: true,
      presupuesto_base_m: presupuestoBaseM,
      presupuesto_ocio_restante_m: 0,
      suelo_descanso_restante_m: cappedFloor,
      pausas_reservadas_m: cappedFloor,
      regla_pausas_descanso: reglaPausas,
      ventana_ocio: ventanaOcio
    };
  }

  const pausasNecesariasN = Math.floor(esfuerzoPrevistoM / cfg.pausa_cada_m);
  const pausasReservadasM = pausasNecesariasN * cfg.pausa_duracion_m;
  let ocioRestanteM = Math.max(0, presupuestoBaseM - ocioConsumidoM - compromisosOcioM - pausasReservadasM);
  if (libreRestanteM !== null) ocioRestanteM = Math.min(ocioRestanteM, libreRestanteM);

  return {
    emergencia: false,
    presupuesto_base_m: presupuestoBaseM,
    presupuesto_ocio_restante_m: round15(ocioRestanteM),
    suelo_descanso_restante_m: Math.max(0, cfg.suelo_emergencia_m - descansoConsumidoM),
    pausas_reservadas_m: round15(pausasReservadasM),
    regla_pausas_descanso: reglaPausas,
    ventana_ocio: ventanaOcio
  };
}
