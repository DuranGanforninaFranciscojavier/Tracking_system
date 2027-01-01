/**
 * js/catalogs/task-views.js — Catálogo 2+4 de Vistas de Tareas, Regla Universal Inbox y Explorador (TS-17)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { TASK_ENTORNO_META, TASK_MODO_META } from '../utils/tasks.js';

export const PRIMARY_TASK_VIEWS = Object.freeze([
  Object.freeze({ id: 'ahora', tier: 'primary', icono: '⚡', nombre: 'Ahora', descripcion: 'Plan en Bloques de Acción del Oráculo por jornada; vacía Inbox arriba para un plan completo.' }),
  Object.freeze({ id: 'explorar', tier: 'primary', icono: '🧭', nombre: 'Explorar', descripcion: 'Explora por capas arrastrando los vagones cuando eliges ignorar al Oráculo.' })
]);

export const SECONDARY_TASK_VIEWS = Object.freeze([
  Object.freeze({ id: 'sofa', tier: 'secondary', icono: '🛋️', nombre: 'Sofá', descripcion: 'Qué avanzar desde el sofá o móvil, con opción de ocultar fricción comunicativa.' }),
  Object.freeze({ id: 'salidas', tier: 'secondary', icono: '🚗', nombre: 'Salidas', descripcion: 'Qué aprovechar al salir de casa o coger el coche.' }),
  Object.freeze({ id: 'mapa', tier: 'secondary', icono: '🗺️', nombre: 'Mapa', descripcion: 'Estructura de proyectos y microproyectos con subtareas.' }),
  Object.freeze({ id: 'archivo', tier: 'secondary', icono: '🗄️', nombre: 'Archivo', descripcion: 'Tareas bloqueadas en espera, archivo operativo en pausa y hechas recientes (7 días).' })
]);

export const ALL_TASK_VIEWS = Object.freeze([...PRIMARY_TASK_VIEWS, ...SECONDARY_TASK_VIEWS]);
export const TASK_VIEW_IDS = Object.freeze(ALL_TASK_VIEWS.map((v) => v.id));

export const DEFAULT_EXPLORER_WAGONS = Object.freeze(['entorno', 'modo', 'estimado_m', 'importancia', 'area']);
export const EXPLORER_WAGON_META = Object.freeze({
  entorno: Object.freeze({ id: 'entorno', icono: '📍', label: 'Entorno' }),
  modo: Object.freeze({ id: 'modo', icono: '🎯', label: 'Modo' }),
  estimado_m: Object.freeze({ id: 'estimado_m', icono: '⏱️', label: 'Estimación' }),
  importancia: Object.freeze({ id: 'importancia', icono: '🔢', label: 'Importancia' }),
  area: Object.freeze({ id: 'area', icono: '🏷️', label: 'Área' })
});

export const EXPLORER_ORDERS = Object.freeze([
  Object.freeze({ id: 'indice_simple', label: 'Índice' }),
  Object.freeze({ id: 'importancia', label: 'Importancia' }),
  Object.freeze({ id: 'estimado_asc', label: 'Estimación' })
]);

export const ESTIMADO_BUCKETS = Object.freeze([
  Object.freeze({ id: 'rapidas', label: '⚡ Rápidas (< 20m)', test: (m) => m < 20 }),
  Object.freeze({ id: 'medio', label: '🧱 Bloque medio (20–50m)', test: (m) => m >= 20 && m <= 50 }),
  Object.freeze({ id: 'largo', label: '🏗️ Bloque largo (51–90m)', test: (m) => m >= 51 && m <= 90 }),
  Object.freeze({ id: 'grandes', label: '🏔️ Grandes / Despiezar (> 90m)', test: (m) => m > 90 })
]);

export const SOFA_ENTORNOS = Object.freeze(['movil']);
export const SALIDAS_ENTORNOS = Object.freeze(['coche', 'calle']);

const MISSING_FIELD_LABELS = Object.freeze({ estimado_m: 'tiempo', entorno: 'entorno', modo: 'modo', importancia: 'importancia', area: 'área' });

export function getTaskViewById(viewId) {
  return ALL_TASK_VIEWS.find((v) => v.id === viewId) || PRIMARY_TASK_VIEWS[0];
}

export function normalizeExplorerWagons(raw) {
  const valid = new Set(DEFAULT_EXPLORER_WAGONS);
  const out = [];
  for (const w of (Array.isArray(raw) ? raw : [])) {
    if (valid.has(w) && !out.includes(w)) out.push(w);
  }
  for (const def of DEFAULT_EXPLORER_WAGONS) {
    if (!out.includes(def)) out.push(def);
  }
  return out;
}

export function reorderExplorerWagons(wagons, fromIdx, toIdx) {
  const arr = normalizeExplorerWagons(wagons);
  if (fromIdx < 0 || fromIdx >= arr.length || toIdx < 0 || toIdx >= arr.length || fromIdx === toIdx) return arr;
  const [moved] = arr.splice(fromIdx, 1);
  arr.splice(toIdx, 0, moved);
  return arr;
}

export function getEstimadoBucketId(estM) {
  if (estM === null || estM === undefined || !Number.isFinite(Number(estM)) || Number(estM) <= 0) return null;
  const m = Number(estM);
  const found = ESTIMADO_BUCKETS.find((b) => b.test(m));
  return found ? found.id : null;
}

/** Comparador determinista compartido: orden_plan (Oráculo R2), indice_simple, importancia o estimado_asc. */
export function compareTaskNodes(a, b, order = 'orden_plan', scheduleMap = null) {
  if (order === 'indice_simple' && scheduleMap?.get) {
    const ia = scheduleMap.get(a.id)?.indice_simple ?? a.importancia_efectiva ?? 0;
    const ib = scheduleMap.get(b.id)?.indice_simple ?? b.importancia_efectiva ?? 0;
    if (Math.abs(ib - ia) > 1e-6) return ib - ia;
  }
  if (order === 'orden_plan' && scheduleMap && typeof scheduleMap.get === 'function') {
    const sa = scheduleMap.get(a.id);
    const sb = scheduleMap.get(b.id);
    if (sa && sb) {
      if (sa.en_riesgo !== sb.en_riesgo) return sa.en_riesgo ? -1 : 1;
      if (sa.bloqueada !== sb.bloqueada) return sa.bloqueada ? 1 : -1;
      if (sa.orden_plan !== sb.orden_plan) return sa.orden_plan - sb.orden_plan;
      if (sa.t_fin_m !== sb.t_fin_m) return sa.t_fin_m - sb.t_fin_m;
    } else if (sa || sb) {
      return sa ? -1 : 1;
    }
  }
  if (order === 'estimado_asc') {
    const ea = a.estimado_m_efectivo ?? 9999;
    const eb = b.estimado_m_efectivo ?? 9999;
    if (ea !== eb) return ea - eb;
  }
  if (order === 'orden_plan') {
    const fa = a.fecha_limite || '9999-99-99';
    const fb = b.fecha_limite || '9999-99-99';
    if (fa !== fb) return fa.localeCompare(fb);
  }
  if (b.importancia_efectiva !== a.importancia_efectiva) return b.importancia_efectiva - a.importancia_efectiva;
  return a.titulo_corto.localeCompare(b.titulo_corto);
}

/** Devuelve la lista de campos imprescindibles que le faltan a un nodo para la vista actual. */
export function getMissingFieldsForNode(node, requiredFields = []) {
  const missing = [];
  for (const field of requiredFields) {
    if (field === 'estimado_m') {
      if (!(Number(node.estimado_m_efectivo) > 0)) missing.push(field);
    } else if (field === 'entorno') {
      if (!node.entorno) missing.push(field);
    } else if (field === 'modo') {
      if (!node.modo_vinculado && node.padre_id === 'ninguno') missing.push(field);
    } else if (field === 'importancia') {
      if (node.importancia === null && !node.importancia_heredada) missing.push(field);
    } else if (field === 'area') {
      if (!node.area_efectiva) missing.push(field);
    }
  }
  return missing;
}

export function formatMissingFieldsHint(fields = []) {
  return fields.map((f) => MISSING_FIELD_LABELS[f] || f).join(', ');
}

/**
 * Regla Universal Inbox: separa en { missing: [{ node, missingFields }], ready: node[] }.
 * Si un nodo inbox tiene todos los campos exigidos, pasa a ready (mezclado con 📥).
 */
export function partitionByUniversalInboxRule(nodes, requiredFields = [], order = 'orden_plan', scheduleMap = null) {
  const missing = [];
  const ready = [];
  for (const node of (Array.isArray(nodes) ? nodes : [])) {
    const miss = getMissingFieldsForNode(node, requiredFields);
    if (miss.length > 0) missing.push({ node, missingFields: miss });
    else ready.push(node);
  }
  missing.sort((a, b) => (a.node.estado === 'inbox' ? 0 : 1) - (b.node.estado === 'inbox' ? 0 : 1) || compareTaskNodes(a.node, b.node, 'importancia'));
  ready.sort((a, b) => compareTaskNodes(a, b, order, scheduleMap));
  return { missing, ready };
}

/** Bandas escalares de importancia (5 fija, 3–4 abierta, 1–2 plegada; nunca P1–P5). */
export function groupByImportanceBands(nodes = []) {
  return [
    { id: '5', label: '5', fixed: true, defaultOpen: true, items: nodes.filter((n) => n.importancia_efectiva >= 5) },
    { id: '3-4', label: '3–4', fixed: false, defaultOpen: true, items: nodes.filter((n) => n.importancia_efectiva >= 3 && n.importancia_efectiva <= 4) },
    { id: '1-2', label: '1–2', fixed: false, defaultOpen: false, items: nodes.filter((n) => n.importancia_efectiva <= 2) }
  ];
}

/** Agrupa nodos con estimado_m > 0 en los 4 tramos de duración (<20, 20–50, 51–90, >90). */
export function groupByEstimadoBuckets(nodes = []) {
  return ESTIMADO_BUCKETS.map((b) => ({
    id: b.id,
    label: b.label,
    fixed: false,
    defaultOpen: true,
    items: nodes.filter((n) => getEstimadoBucketId(n.estimado_m_efectivo) === b.id)
  }));
}

function getActionableLeaves(tree) {
  return (tree?.nodes || []).filter((n) => n.es_hoja && !n.es_archivo && (n.estado === 'activa' || n.estado === 'inbox'));
}

/** Primaria 1 — Ahora (El Oráculo · decisión cero). */
export function computeAhoraView(tree, scheduleMap = null) {
  const leaves = getActionableLeaves(tree);
  return partitionByUniversalInboxRule(leaves, ['estimado_m', 'entorno'], 'orden_plan', scheduleMap);
}

/** Secundaria 1 — Sofá (entorno === movil, con toggle opcional para ocultar friccion_comunicacion). */
export function computeSofaView(tree, scheduleMap = null, order = 'indice_simple', { hideFriccionCom = false } = {}) {
  const allSofa = getActionableLeaves(tree).filter((n) => SOFA_ENTORNOS.includes(n.entorno));
  const friccionCount = allSofa.filter((n) => Number(n.friccion_comunicacion) === 1).length;
  const leaves = hideFriccionCom ? allSofa.filter((n) => Number(n.friccion_comunicacion) !== 1) : allSofa;
  const effOrder = ['indice_simple', 'importancia', 'estimado_asc', 'orden_plan'].includes(order) ? order : 'indice_simple';
  const { missing, ready } = partitionByUniversalInboxRule(leaves, ['estimado_m'], effOrder, scheduleMap);
  return { missing, groups: groupByEstimadoBuckets(ready).filter((g) => g.items.length > 0), total: leaves.length, friccion_count: friccionCount };
}

/** Secundaria 2 — Salidas (entorno ∈ coche/calle, sin hablar). */
export function computeSalidasView(tree, scheduleMap = null, order = 'indice_simple') {
  const leaves = getActionableLeaves(tree).filter((n) => SALIDAS_ENTORNOS.includes(n.entorno));
  const effOrder = ['indice_simple', 'importancia', 'estimado_asc', 'orden_plan'].includes(order) ? order : 'indice_simple';
  const { missing, ready } = partitionByUniversalInboxRule(leaves, ['estimado_m'], effOrder, scheduleMap);
  const groups = SALIDAS_ENTORNOS.map((env) => ({
    id: env,
    label: `${TASK_ENTORNO_META[env].icon} ${TASK_ENTORNO_META[env].label}`,
    defaultOpen: true,
    items: ready.filter((n) => n.entorno === env)
  })).filter((g) => g.items.length > 0);
  return { missing, groups, total: leaves.length };
}

/** Secundaria 3 — Mapa (solo nodos raíz con hijos; excluye tareas atómicas sueltas). */
export function computeMapaView(tree) {
  const roots = (tree?.roots || []).filter((r) => r.es_contenedor && !r.es_archivo && r.estado !== 'pausa');
  return { roots };
}

function cutoff7dIso(refDateIso) {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(String(refDateIso || '')) ? String(refDateIso) : new Date().toISOString().slice(0, 10);
  const [y, m, d] = base.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 7)).toISOString().slice(0, 10);
}

/** Secundaria 4 — Archivo (Esperando + Nevera/Pausa + Hechas recientes <= 7 días). */
export function computeArchivoView(tree, hechasRecientes = [], refDateIso = null) {
  const nodes = tree?.nodes || [];
  const esperando = nodes.filter((n) => n.estado === 'esperando')
    .sort((a, b) => compareTaskNodes(a, b, 'importancia'));
  const pausa = nodes.filter((n) => n.estado === 'pausa')
    .sort((a, b) => (a.es_archivo === b.es_archivo ? 0 : (a.es_archivo ? 1 : -1)) || compareTaskNodes(a, b, 'importancia'));
  const cut = cutoff7dIso(refDateIso);
  const hechas = (Array.isArray(hechasRecientes) ? hechasRecientes : [])
    .filter((h) => h && h.estado === 'hecha' && (!h.cerrado_en || h.cerrado_en >= cut))
    .map((h) => ({
      ...h,
      estimado_m_efectivo: h.estimado_m_efectivo ?? h.estimado_m ?? null,
      importancia_efectiva: h.importancia_efectiva ?? h.importancia ?? 3,
      modo_efectivo: h.modo_efectivo ?? h.modo_vinculado ?? 'gestion',
      area_efectiva: h.area_efectiva ?? h.area ?? ''
    }))
    .sort((a, b) => String(b.cerrado_en || '').localeCompare(String(a.cerrado_en || '')));
  return { esperando, pausa, hechas_recientes: hechas, total: esperando.length + pausa.length + hechas.length };
}

function matchesBreadcrumb(node, crumb) {
  if (crumb.wagon === 'entorno') return node.entorno === crumb.value;
  if (crumb.wagon === 'modo') return node.modo_efectivo === crumb.value;
  if (crumb.wagon === 'estimado_m') return getEstimadoBucketId(node.estimado_m_efectivo) === crumb.value;
  if (crumb.wagon === 'importancia') {
    if (crumb.value === '5') return node.importancia_efectiva >= 5;
    if (crumb.value === '3-4') return node.importancia_efectiva >= 3 && node.importancia_efectiva <= 4;
    return node.importancia_efectiva <= 2;
  }
  if (crumb.wagon === 'area') return node.area_efectiva === crumb.value;
  return true;
}

/** Primaria 2 — Explorar (drill-down por cadena de vagones + Regla Universal Inbox). */
export function computeExplorerStep(tree, { wagons = DEFAULT_EXPLORER_WAGONS, breadcrumbs = [], order = 'indice_simple', scheduleMap = null } = {}) {
  const chain = normalizeExplorerWagons(wagons);
  const crumbs = Array.isArray(breadcrumbs) ? breadcrumbs : [];
  const usedWagons = new Set(crumbs.map((c) => c.wagon));
  const remainingWagons = chain.filter((w) => !usedWagons.has(w));
  const activeWagon = remainingWagons[0] || null;

  const filtered = getActionableLeaves(tree).filter((n) => crumbs.every((c) => matchesBreadcrumb(n, c)));
  const reqFields = [];
  if (activeWagon) reqFields.push(activeWagon);
  if ((order === 'indice_simple' || order === 'orden_plan' || order === 'estimado_asc') && !reqFields.includes('estimado_m')) reqFields.push('estimado_m');

  const { missing, ready } = partitionByUniversalInboxRule(filtered, reqFields, order, scheduleMap);

  let groups = [];
  if (activeWagon === 'importancia') {
    groups = groupByImportanceBands(ready).filter((g) => g.items.length > 0);
  } else if (activeWagon === 'estimado_m') {
    groups = groupByEstimadoBuckets(ready).filter((g) => g.items.length > 0);
  } else if (activeWagon) {
    const map = new Map();
    for (const n of ready) {
      const val = activeWagon === 'entorno' ? n.entorno : (activeWagon === 'modo' ? n.modo_efectivo : n.area_efectiva);
      if (!map.has(val)) map.set(val, []);
      map.get(val).push(n);
    }
    groups = [...map.entries()].map(([val, items]) => {
      const label = activeWagon === 'entorno' && TASK_ENTORNO_META[val]
        ? `${TASK_ENTORNO_META[val].icon} ${TASK_ENTORNO_META[val].label}`
        : (activeWagon === 'modo' && TASK_MODO_META[val]
          ? `${TASK_MODO_META[val].icon} ${TASK_MODO_META[val].label}`
          : String(val || 'General').replace('_', ' / '));
      return { id: val, label, fixed: false, defaultOpen: true, items };
    });
  }

  return {
    wagons: chain,
    breadcrumbs: crumbs,
    activeWagon,
    canDrillDown: remainingWagons.length > 1,
    missing,
    ready,
    groups,
    total: filtered.length
  };
}
