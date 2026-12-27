/**
 * js/utils/tasks.js — Etiquetas cortas y legibles para tareas (máx. 3 palabras, sin IDs técnicos)
 * PROHIBIDO tocar el DOM desde este módulo.
 */

const TECH_ID_RE = /^(P-\d+|local_[a-z0-9_]+)$/i;

/**
 * Devuelve una etiqueta descriptiva corta (máx. maxWords palabras) sin IDs técnicos.
 * @param {string|null|undefined} rawTitle
 * @param {number} [maxWords]
 * @returns {string}
 */
export function formatShortTaskLabel(rawTitle, maxWords = 3) {
  const clean = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!clean || TECH_ID_RE.test(clean)) return 'Tarea';
  const words = clean.split(' ').slice(0, Math.max(1, maxWords));
  const label = words.join(' ').replace(/[,;:\-–—]+$/, '').trim();
  return label || 'Tarea';
}

/**
 * Resuelve un taskId interno (P-XXX o local_*) a su etiqueta corta legible (<= 3 palabras).
 * Nunca expone un ID técnico en la interfaz.
 * @param {string|null|undefined} taskId
 * @param {Array<{ id?: string, titulo?: string }>} [tasksCache]
 * @returns {string}
 */
export function resolveTaskShortLabel(taskId, tasksCache = []) {
  const idStr = String(taskId || '').trim();
  if (!idStr) return 'Tarea';
  const found = Array.isArray(tasksCache) ? tasksCache.find((t) => t && t.id === idStr) : null;
  if (found && found.titulo) return formatShortTaskLabel(found.titulo, 3);
  if (TECH_ID_RE.test(idStr)) return 'Tarea';
  return formatShortTaskLabel(idStr, 3);
}
