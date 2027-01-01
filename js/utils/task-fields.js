/**
 * js/utils/task-fields.js — Contrato 27 cols A:AA, pasos_json, dependencias y migración de hablar (TS-22)
 * PROHIBIDO tocar el DOM desde este módulo.
 */

export const TASK_ID_RE = /^(P-\d+|local_[a-z0-9_]+)$/i;

export const TASK_HEADERS_27 = Object.freeze([
  'id', 'titulo', 'estado', 'importancia', 'padre_id', 'siguiente_paso_5m',
  'fecha_propuesta', 'fecha_limite', 'modo_vinculado', 'entorno', 'area', 'estimado_m',
  'bloqueo', 'icono', 'veces_postergada', 'minutos_acumulados', 'contexto',
  'creado_en', 'actualizado_en', 'cerrado_en',
  'compromiso_terceros', 'friccion_comunicacion', 'estimado_inicial_m',
  'restante_vivo_m', 'revisar_restante', 'dependencias_ids', 'pasos_json'
]);

/** Parsea flag booleano 0/1 desde Sheets o JSON. */
export function parseFlag01(val) {
  if (val === true || val === 1) return 1;
  const s = String(val ?? '').trim().toLowerCase();
  return s === '1' || s === 'true' || s === 'si' || s === 'sí' ? 1 : 0;
}

/** Parsea entero no negativo o null (almacenamiento al minuto exacto). */
export function parseExactMinutes(val, { allowZero = false } = {}) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return null;
  return allowZero ? (n >= 0 ? n : null) : (n >= 1 ? n : null);
}

/**
 * Normaliza lista de dependencias internas (P-XXX uppercased, local_* intacto, sin auto-referencia).
 * @param {unknown} raw
 * @param {string} [selfId]
 * @returns {string[]}
 */
export function parseDependenciasIds(raw, selfId = '') {
  const list = Array.isArray(raw)
    ? raw
    : String(raw || '').split(/[,;|\s]+/);
  const out = [];
  const seen = new Set();
  for (const tok of list) {
    const clean = String(tok || '').trim();
    if (!clean || !TASK_ID_RE.test(clean)) continue;
    const normId = /^p-\d+$/i.test(clean) ? clean.toUpperCase() : clean;
    if (normId === selfId || seen.has(normId)) continue;
    seen.add(normId);
    out.push(normId);
  }
  return out;
}

/** @param {unknown} raw */
export function serializeDependenciasIds(raw) {
  return parseDependenciasIds(raw).join(',');
}

/**
 * Parsea pasos_json al contrato canónico { titulo, estimado_m, duracion_m, hecha }.
 * Acepta entradas previas { texto, minutos_m, hecho } de ts_v3_tasks_ext.
 * @param {unknown} raw
 * @returns {Array<{ titulo: string, estimado_m: number, duracion_m: number, hecha: boolean }>}
 */
export function parsePasosJson(raw) {
  let arr = [];
  if (Array.isArray(raw)) arr = raw;
  else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      arr = Array.isArray(parsed) ? parsed : [];
    } catch {
      arr = [];
    }
  }
  const out = [];
  for (const p of arr) {
    if (!p || typeof p !== 'object') continue;
    const titulo = String(p.titulo ?? p.texto ?? '').trim();
    const est = Math.max(1, Math.round(Number(p.estimado_m ?? p.minutos_m ?? 15) || 15));
    const dur = Math.max(0, Math.round(Number(p.duracion_m ?? 0) || 0));
    const hecha = Boolean(p.hecha ?? p.hecho);
    if (!titulo && est <= 0) continue;
    out.push({ titulo: titulo || 'Paso', estimado_m: est, duracion_m: dur, hecha });
  }
  return out;
}

/** @param {unknown} raw */
export function serializePasosJson(raw) {
  const steps = parsePasosJson(raw);
  return steps.length ? JSON.stringify(steps) : '';
}

/** Calcula suma de minutos estimados de todos los pasos o solo los pendientes. */
export function sumPasosMinutes(steps, { onlyPending = false } = {}) {
  return parsePasosJson(steps)
    .filter((s) => !onlyPending || !s.hecha)
    .reduce((acc, s) => acc + s.estimado_m, 0);
}
