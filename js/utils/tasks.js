/**
 * js/utils/tasks.js — Taxonomía, árbol autorreferenciado (<=3 niveles), herencia y etiquetas cortas
 * PROHIBIDO tocar el DOM desde este módulo.
 */

const TECH_ID_RE = /^(P-\d+|local_[a-z0-9_]+)$/i;

export const MAX_TASK_DEPTH = 3;
export const TASK_ESTADOS = Object.freeze(['inbox', 'activa', 'esperando', 'pausa']);
export const TASK_MODOS = Object.freeze(['gestion', 'foco', 'cuidado']);
export const TASK_ENTORNOS = Object.freeze(['movil', 'pc', 'hablar', 'casa', 'calle', 'coche']);
export const TASK_AREAS = Object.freeze(['Trabajo', 'Hogar_Familia', 'Vehiculo', 'Personal_Salud', 'Finanzas', 'Sistemas']);
export const TASK_PESOS = Object.freeze(['micro', 'medio', 'profundo']);
export const TASK_PESO_DOTS = Object.freeze({ micro: '●', medio: '●●', profundo: '●●●' });
export const TASK_PESO_ORDER = Object.freeze({ micro: 1, medio: 2, profundo: 3 });

export const TASK_ENTORNO_META = Object.freeze({
  movil: Object.freeze({ icon: '📱', label: 'Móvil' }),
  pc: Object.freeze({ icon: '💻', label: 'PC' }),
  hablar: Object.freeze({ icon: '🗣️', label: 'Hablar' }),
  casa: Object.freeze({ icon: '🏠', label: 'Casa' }),
  calle: Object.freeze({ icon: '🚶', label: 'Calle' }),
  coche: Object.freeze({ icon: '🚗', label: 'Coche' })
});

export const TASK_MODO_META = Object.freeze({
  gestion: Object.freeze({ icon: '🔧', label: 'Gestión' }),
  foco: Object.freeze({ icon: '🎯', label: 'Foco' }),
  cuidado: Object.freeze({ icon: '💪', label: 'Cuidado' })
});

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
  return words.join(' ').replace(/[,;:\-–—]+$/, '').trim() || 'Tarea';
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

export const LEGACY_PESO_TO_MIN = Object.freeze({ micro: 15, medio: 35, profundo: 90 });

/**
 * Parsea importancia numérica pura 1–5 (acepta defensivamente prefijo P1–P5).
 * @param {unknown} val
 * @returns {number|null}
 */
export function parseImportancia(val) {
  if (val === '' || val === null || val === undefined) return null;
  const cleaned = String(val).trim().replace(/^p/i, '');
  if (!cleaned) return null;
  const n = Math.round(Number(cleaned));
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : null;
}

/**
 * Parsea estimado_m (entero >= 1 min). Convierte valores legacy micro/medio/profundo.
 * @param {unknown} val
 * @returns {number|null}
 */
export function parseEstimadoM(val) {
  if (val === '' || val === null || val === undefined) return null;
  const s = String(val).trim().toLowerCase();
  if (LEGACY_PESO_TO_MIN[s]) return LEGACY_PESO_TO_MIN[s];
  const n = Math.round(Number(s));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/**
 * Formatea minutos estimados de forma compacta ('15m', '1h', '1h 30m' o '').
 * @param {number|null|undefined} mins
 * @returns {string}
 */
export function formatEstimadoM(mins) {
  if (mins === null || mins === undefined || !Number.isFinite(Number(mins))) return '';
  const total = Math.round(Number(mins));
  if (total <= 0) return '';
  if (total < 60) return `${total}m`;
  const h = Math.floor(total / 60);
  const rem = total % 60;
  return rem === 0 ? `${h}h` : `${h}h ${String(rem).padStart(2, '0')}m`;
}

/**
 * Normaliza una tarea cruda (20 cols v3.3 o legado v3.2/v3.1) preservando importancia null si hereda.
 * @param {object} raw
 * @returns {object|null}
 */
export function normalizeTaskNode(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const id = String(raw.id).trim();
  if (!id) return null;
  const rawEst = String(raw.estado || 'inbox').trim().toLowerCase();
  const estado = rawEst === 'hoy' || rawEst === 'semana' ? 'activa' : (TASK_ESTADOS.includes(rawEst) ? rawEst : 'inbox');
  const rawPad = String(raw.padre_id !== undefined && raw.padre_id !== '' ? raw.padre_id : (raw.proyecto || '')).trim();
  const padreId = rawPad && rawPad !== 'ninguno' && TECH_ID_RE.test(rawPad) ? rawPad : 'ninguno';
  const rawModo = String(raw.modo_vinculado !== undefined && raw.modo_vinculado !== '' ? raw.modo_vinculado : (raw.modo_sugerido || '')).trim().toLowerCase();
  const modo = TASK_MODOS.includes(rawModo) ? rawModo : '';
  const rawEnt = String(raw.entorno || '').trim().toLowerCase();
  const rawArea = String(raw.area || '').trim();
  const impRaw = raw.importancia !== undefined && raw.importancia !== '' ? raw.importancia : raw.prioridad;
  const estRaw = raw.estimado_m !== undefined && raw.estimado_m !== '' ? raw.estimado_m : raw.peso;
  const fProp = String(raw.fecha_propuesta || '').trim().slice(0, 10);
  const fLim = String(raw.fecha_limite || '').trim().slice(0, 10);

  return {
    id,
    titulo: String(raw.titulo || '').trim(),
    titulo_corto: formatShortTaskLabel(raw.titulo, 3),
    estado,
    importancia: parseImportancia(impRaw),
    padre_id: padreId,
    siguiente_paso_5m: String(raw.siguiente_paso_5m || '').trim(),
    fecha_propuesta: fProp,
    fecha_limite: fLim,
    modo_vinculado: modo,
    entorno: TASK_ENTORNOS.includes(rawEnt) ? rawEnt : '',
    area: TASK_AREAS.includes(rawArea) ? rawArea : '',
    estimado_m: parseEstimadoM(estRaw),
    bloqueo: String(raw.bloqueo || '').trim(),
    icono: String(raw.icono || '').trim(),
    veces_postergada: Number(raw.veces_postergada || 0) || 0,
    minutos_acumulados: Number(raw.minutos_acumulados || 0) || 0,
    contexto: String(raw.contexto || '').trim(),
    creado_en: String(raw.creado_en || '').trim(),
    actualizado_en: String(raw.actualizado_en || '').trim(),
    cerrado_en: String(raw.cerrado_en || '').trim()
  };
}

/**
 * Construye el árbol de tareas con detección de ciclos, tope 3 niveles, herencia, suma estimado_m y progreso anti-H6.
 * @param {object[]} tasksCache
 * @param {Record<string, number>} [hechasPorPadre]
 */
export function buildTaskTree(tasksCache = [], hechasPorPadre = {}) {
  const byId = new Map();
  for (const raw of (Array.isArray(tasksCache) ? tasksCache : [])) {
    const n = normalizeTaskNode(raw);
    if (n && !byId.has(n.id)) byId.set(n.id, { ...n, hijos_abiertos_ids: [] });
  }

  const hasCycle = (nodeId, candidateParentId) => {
    const seen = new Set([nodeId]);
    let cur = candidateParentId;
    while (cur && cur !== 'ninguno' && byId.has(cur)) {
      if (seen.has(cur)) return true;
      seen.add(cur);
      cur = byId.get(cur).padre_id;
    }
    return false;
  };

  for (const node of byId.values()) {
    if (node.padre_id !== 'ninguno' && byId.has(node.padre_id) && !hasCycle(node.id, node.padre_id)) {
      byId.get(node.padre_id).hijos_abiertos_ids.push(node.id);
    } else if (node.padre_id !== 'ninguno' && hasCycle(node.id, node.padre_id)) {
      node.padre_id = 'ninguno';
    }
  }

  const resolved = new Set();
  const resolveNode = (node) => {
    if (resolved.has(node.id)) return node;
    const parent = node.padre_id !== 'ninguno' && byId.has(node.padre_id) && node.padre_id !== node.id
      ? resolveNode(byId.get(node.padre_id))
      : null;
    node.nivel = parent ? Math.min(MAX_TASK_DEPTH, parent.nivel + 1) : 1;
    node.profundidad_real = parent ? parent.profundidad_real + 1 : 1;
    node.puede_tener_hijos = node.profundidad_real < MAX_TASK_DEPTH;
    node.importancia_efectiva = node.importancia !== null ? node.importancia : (parent ? parent.importancia_efectiva : 3);
    node.importancia_heredada = node.importancia === null && Boolean(parent);
    node.area_efectiva = node.area || (parent ? parent.area_efectiva : '');
    node.modo_efectivo = node.modo_vinculado || (parent ? parent.modo_efectivo : 'gestion');
    node.padre_icono = parent ? (parent.icono || parent.padre_icono || '') : '';
    node.ruta = parent ? [...parent.ruta, parent.titulo_corto] : [];
    node.hijos_abiertos_n = node.hijos_abiertos_ids.length;
    node.es_contenedor = node.hijos_abiertos_n > 0;
    node.es_hoja = node.hijos_abiertos_n === 0;
    node.es_archivo = node.estado === 'pausa' && node.importancia_efectiva === 1;
    node.sin_despiece = node.profundidad_real === 1 && Boolean(node.icono) && node.hijos_abiertos_n === 0;
    node.hechas_hijos_n = Math.max(0, Number(hechasPorPadre?.[node.id] || 0));
    node.total_hijos_n = node.hechas_hijos_n + node.hijos_abiertos_n;
    node.progreso_pct = node.total_hijos_n > 0 ? Math.round((node.hechas_hijos_n / node.total_hijos_n) * 100) : 0;
    resolved.add(node.id);
    return node;
  };
  for (const node of byId.values()) resolveNode(node);

  // Agregación bottom-up de estimado_m desde hijos abiertos + cálculo T_rest
  const estResolved = new Set();
  const resolveEstimado = (node) => {
    if (estResolved.has(node.id)) return node.estimado_m_efectivo;
    if (node.hijos_abiertos_ids.length > 0) {
      let sum = 0, anyEst = false;
      for (const cid of node.hijos_abiertos_ids) {
        const child = byId.get(cid);
        if (!child) continue;
        const cEst = resolveEstimado(child);
        if (cEst !== null) { sum += cEst; anyEst = true; }
      }
      node.estimado_m_efectivo = anyEst ? sum : node.estimado_m;
      node.estimado_agregado = anyEst;
    } else {
      node.estimado_m_efectivo = node.estimado_m;
      node.estimado_agregado = false;
    }
    node.tiempo_restante_m = node.estimado_m_efectivo !== null
      ? Math.max(0, node.estimado_m_efectivo - node.minutos_acumulados)
      : null;
    estResolved.add(node.id);
    return node.estimado_m_efectivo;
  };
  for (const node of byId.values()) resolveEstimado(node);

  const findNextLeaf = (node) => {
    const kids = node.hijos_abiertos_ids.map((id) => byId.get(id)).filter(Boolean)
      .sort((a, b) => (a.estado === 'activa' ? 0 : 1) - (b.estado === 'activa' ? 0 : 1) || b.importancia_efectiva - a.importancia_efectiva);
    for (const k of kids) {
      if (k.es_hoja) return k;
      const deeper = findNextLeaf(k);
      if (deeper) return deeper;
    }
    return null;
  };
  for (const node of byId.values()) node.siguiente_hijo = node.es_contenedor ? findNextLeaf(node) : null;

  const nodes = [...byId.values()];
  const roots = nodes.filter((n) => n.padre_id === 'ninguno' || !byId.has(n.padre_id));
  return { nodes, byId, roots };
}

/**
 * Filtra IDs de posibles padres válidos (sin auto-referencia, descendientes ni nivel >= 3).
 * @param {object[]} allNodes
 * @param {string|null} editingId
 */
export function getValidParentOptions(allNodes = [], editingId = null) {
  const byId = new Map(allNodes.map((n) => [n.id, n]));
  const excluded = new Set();
  if (editingId && byId.has(editingId)) {
    const walk = (id) => {
      if (excluded.has(id)) return;
      excluded.add(id);
      (byId.get(id)?.hijos_abiertos_ids || []).forEach(walk);
    };
    walk(editingId);
  }
  return allNodes.filter((n) => !excluded.has(n.id) && (n.profundidad_real || 1) < MAX_TASK_DEPTH && !n.es_archivo);
}

/**
 * Filtra tareas abiertas para los selectores de Consola Live y Timeline según modo activo del bloque.
 * @param {object[]} tasksCache
 * @param {string|null} blockMode
 * @param {{ includeAll?: boolean, hechasPorPadre?: Record<string, number> }} [opts]
 */
export function filterTasksForBlockMode(tasksCache, blockMode, { includeAll = false, hechasPorPadre = {} } = {}) {
  const { nodes } = buildTaskTree(tasksCache, hechasPorPadre);
  const modeClean = String(blockMode || '').trim().toLowerCase();
  const applyMode = !includeAll && TASK_MODOS.includes(modeClean);
  return nodes
    .filter((n) => !n.es_archivo && n.estado !== 'pausa')
    .filter((n) => !applyMode || n.modo_efectivo === modeClean)
    .sort((a, b) => (a.es_hoja === b.es_hoja ? 0 : (a.es_hoja ? -1 : 1)) || b.importancia_efectiva - a.importancia_efectiva);
}
