/**
 * js/utils/episodes.js — Episodios emocionales en vivo (L3 / TS-23)
 * Curva térmica fija acelerada (sin pressure/psi) y agrupación de pulsos en ventana deslizante.
 * INVARIANTE BLINDADO (L1): cero impacto en tiempos objetivos, Pureza de Foco ni economía L5.
 * PROHIBIDO tocar el DOM desde este módulo.
 */

export const DEFAULT_EPISODE_WINDOW_M = 15;
export const DEFAULT_THERMAL_MIN_MS = 250;
export const DEFAULT_THERMAL_MAX_MS = 2500;
export const DEFAULT_THERMAL_EXPONENT = 1.65;

/**
 * Mapea duración de pulsación (ms) a intensidad 1–10 en curva acelerada determinista.
 * Toque corto (< 250ms) => intensidad base 1.
 */
export function computeThermalHoldIntensity(holdMs, { minMs = DEFAULT_THERMAL_MIN_MS, maxMs = DEFAULT_THERMAL_MAX_MS, exponent = DEFAULT_THERMAL_EXPONENT } = {}) {
  const ms = Number(holdMs) || 0;
  if (ms < minMs) return 1;
  const t = Math.min(1, Math.max(0, (ms - minMs) / Math.max(1, maxMs - minMs)));
  const curved = t ** exponent;
  return Math.max(1, Math.min(10, Math.round((1 + curved * 9) * 100) / 100));
}

/**
 * Deriva métricas de un episodio emocional a partir de sus pulsos brutos (sin media simple).
 * @param {Array<{ ts: string|number, intensidad: number, bloque_id?: string|null, tarea_id?: string|null }>} pulsos
 */
export function computeEpisodeMetrics(pulsos = []) {
  const list = Array.isArray(pulsos) ? pulsos.filter((p) => p && Number.isFinite(Number(p.intensidad))) : [];
  if (!list.length) return { intensidad_pico: 0, duracion_m: 0, persistencia_m: 0, pulsos_n: 0 };
  const times = list.map((p) => (typeof p.ts === 'number' ? p.ts : Date.parse(String(p.ts || '')))).filter((n) => Number.isFinite(n));
  const minTs = times.length ? Math.min(...times) : 0;
  const maxTs = times.length ? Math.max(...times) : 0;
  const durM = times.length >= 2 ? Math.round(((maxTs - minTs) / 60000) * 100) / 100 : 0;
  const pico = Math.max(...list.map((p) => Math.max(1, Math.min(10, Number(p.intensidad)))));
  return {
    intensidad_pico: Math.round(pico * 100) / 100,
    duracion_m: durM,
    persistencia_m: durM,
    pulsos_n: list.length
  };
}

/**
 * Registra un pulso `{ ts, intensidad, bloque_id, tarea_id }` agrupándolo en un episodio existente
 * si cae dentro de la ventana deslizante (`windowM`, default 15 m) del mismo `(bloque_id, tarea_id)`.
 */
export function recordEpisodePulse(existingRecords = [], pulse = {}, { windowM = DEFAULT_EPISODE_WINDOW_M, idGen = null } = {}) {
  const list = Array.isArray(existingRecords) ? existingRecords.map((r) => ({ ...r })) : [];
  const rawTs = pulse.ts !== undefined ? pulse.ts : new Date().toISOString();
  const tsMs = typeof rawTs === 'number' ? rawTs : Date.parse(String(rawTs));
  const tsIso = Number.isFinite(tsMs) ? new Date(tsMs).toISOString() : new Date().toISOString();
  const cleanPulse = {
    ts: tsIso,
    intensidad: Math.max(1, Math.min(10, Math.round((Number(pulse.intensidad) || 1) * 100) / 100)),
    bloque_id: pulse.bloque_id || null,
    tarea_id: pulse.tarea_id || null
  };
  const winMs = Math.max(1, Number(windowM) || DEFAULT_EPISODE_WINDOW_M) * 60000;

  let matchIdx = -1;
  for (let i = list.length - 1; i >= 0; i--) {
    const rec = list[i];
    if (!rec || rec.plantilla_id !== 'episodio_vivo') continue;
    if ((rec.bloque_tiempo_id || null) !== cleanPulse.bloque_id) continue;
    if ((rec.tarea_id || null) !== cleanPulse.tarea_id) continue;
    const prevPulsos = Array.isArray(rec.pulsos) ? rec.pulsos : [];
    const lastTsMs = prevPulsos.length
      ? Date.parse(String(prevPulsos[prevPulsos.length - 1].ts || ''))
      : Date.parse(String(rec.timestamp_iso || ''));
    if (Number.isFinite(tsMs) && Number.isFinite(lastTsMs) && Math.abs(tsMs - lastTsMs) <= winMs) {
      matchIdx = i;
      break;
    }
  }

  if (matchIdx >= 0) {
    const prev = list[matchIdx];
    const pulsos = [...(Array.isArray(prev.pulsos) ? prev.pulsos : []), cleanPulse];
    const metrics = computeEpisodeMetrics(pulsos);
    const emociones = Array.isArray(pulse.emociones) && pulse.emociones.length
      ? [...new Set([...(prev.emociones || []), ...pulse.emociones])]
      : (prev.emociones || []);
    const merged = {
      ...prev,
      timestamp_iso: tsIso,
      pulsos,
      metricas: metrics,
      emociones,
      texto: pulse.texto ? String(pulse.texto).trim() : (prev.texto || null)
    };
    list[matchIdx] = merged;
    return { records: list, episode: merged, grouped: true };
  }

  const pulsos = [cleanPulse];
  const metrics = computeEpisodeMetrics(pulsos);
  const epId = idGen ? idGen() : `ep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const episode = {
    id: epId,
    plantilla_id: 'episodio_vivo',
    rol: 'episodio_vivo',
    bloque_tiempo_id: cleanPulse.bloque_id,
    tarea_id: cleanPulse.tarea_id,
    franja: pulse.franja || 'bloque',
    timestamp_iso: tsIso,
    pulsos,
    metricas: metrics,
    emociones: Array.isArray(pulse.emociones) ? [...new Set(pulse.emociones)] : [],
    factores: [],
    positivo: null,
    texto: pulse.texto ? String(pulse.texto).trim() : null
  };
  list.push(episode);
  return { records: list, episode, grouped: false };
}
