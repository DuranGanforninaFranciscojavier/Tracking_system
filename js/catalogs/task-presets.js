/**
 * js/catalogs/task-presets.js — Presets de vistas configurables para Tareas (v3.2)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { TASK_MODOS } from '../utils/tasks.js';

export const PRESET_LAYOUTS = Object.freeze(['lista', 'arbol', 'agrupada']);
export const PRESET_GROUPINGS = Object.freeze(['ninguno', 'prioridad_bandas', 'entorno', 'area', 'remate']);
export const PRESET_ORDERS = Object.freeze(['prioridad', 'orden_plan', 'fecha_limite', 'progreso_desc', 'peso_asc']);

const freezePreset = (p) => Object.freeze({
  ...p,
  filtros: Object.freeze({
    estados: Object.freeze([...(p.filtros?.estados || ['activa'])]),
    modo_vinculado: p.filtros?.modo_vinculado || 'todos',
    entornos: Object.freeze([...(p.filtros?.entornos || [])]),
    pesos: Object.freeze([...(p.filtros?.pesos || [])]),
    areas: Object.freeze([...(p.filtros?.areas || [])]),
    solo_hojas: Boolean(p.filtros?.solo_hojas),
    con_fecha_limite: Boolean(p.filtros?.con_fecha_limite),
    mostrar_archivo: Boolean(p.filtros?.mostrar_archivo),
    solo_archivo: Boolean(p.filtros?.solo_archivo)
  })
});

export const DEFAULT_TASK_PRESETS = Object.freeze([
  freezePreset({
    id: 'ahora', icono: '⚡', nombre: 'Ahora',
    layout: 'lista', agrupar_por: 'prioridad_bandas',
    filtros: { estados: ['activa'], modo_vinculado: 'auto', solo_hojas: true, mostrar_archivo: false },
    orden: 'prioridad', en_live: true
  }),
  freezePreset({
    id: 'vencimientos', icono: '⏰', nombre: 'Vencimientos',
    layout: 'lista', agrupar_por: 'ninguno',
    filtros: { estados: ['activa', 'esperando'], modo_vinculado: 'todos', con_fecha_limite: true, mostrar_archivo: false },
    orden: 'fecha_limite', en_live: true
  }),
  freezePreset({
    id: 'remate', icono: '🏁', nombre: 'Remate',
    layout: 'agrupada', agrupar_por: 'remate',
    filtros: { estados: ['activa', 'esperando'], modo_vinculado: 'todos', solo_hojas: false, mostrar_archivo: false },
    orden: 'progreso_desc', en_live: true
  }),
  freezePreset({
    id: 'rafagas', icono: '💨', nombre: 'Ráfagas',
    layout: 'lista', agrupar_por: 'prioridad_bandas',
    filtros: { estados: ['activa'], modo_vinculado: 'todos', entornos: ['movil'], pesos: ['micro'], solo_hojas: true, mostrar_archivo: false },
    orden: 'prioridad', en_live: true
  }),
  freezePreset({
    id: 'salidas', icono: '🚗', nombre: 'Salidas',
    layout: 'agrupada', agrupar_por: 'entorno',
    filtros: { estados: ['activa'], modo_vinculado: 'todos', entornos: ['coche', 'calle', 'hablar'], solo_hojas: true, mostrar_archivo: false },
    orden: 'prioridad', en_live: true
  }),
  freezePreset({
    id: 'mapa', icono: '🗺️', nombre: 'Mapa',
    layout: 'arbol', agrupar_por: 'ninguno',
    filtros: { estados: ['activa', 'esperando'], modo_vinculado: 'todos', solo_hojas: false, mostrar_archivo: false },
    orden: 'prioridad', en_live: false
  })
]);

export const INBOX_VIEW_PRESET = freezePreset({
  id: '__inbox__', icono: '📥', nombre: 'Inbox',
  layout: 'lista', agrupar_por: 'ninguno',
  filtros: { estados: ['inbox'], modo_vinculado: 'todos', solo_hojas: false, mostrar_archivo: false },
  orden: 'prioridad', en_live: false
});

export const ARCHIVO_VIEW_PRESET = freezePreset({
  id: '__archivo__', icono: '🗄️', nombre: 'Archivo',
  layout: 'lista', agrupar_por: 'ninguno',
  filtros: { estados: ['pausa'], modo_vinculado: 'todos', solo_hojas: false, mostrar_archivo: true, solo_archivo: true },
  orden: 'prioridad', en_live: false
});

/**
 * Normaliza un preset guardado garantizando campos y enumerados cerrados.
 * @param {object} raw
 */
export function normalizeTaskPreset(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim() || `pre_${Date.now().toString(36)}`;
  const f = raw.filtros && typeof raw.filtros === 'object' ? raw.filtros : {};
  const estados = Array.isArray(f.estados) ? f.estados.map(String).filter(Boolean) : ['activa'];
  return {
    id,
    icono: String(raw.icono || '📌').trim() || '📌',
    nombre: String(raw.nombre || 'Vista').trim().slice(0, 24) || 'Vista',
    layout: PRESET_LAYOUTS.includes(raw.layout) ? raw.layout : 'lista',
    agrupar_por: PRESET_GROUPINGS.includes(raw.agrupar_por) ? raw.agrupar_por : 'ninguno',
    filtros: {
      estados: estados.length ? estados : ['activa'],
      modo_vinculado: ['auto', 'todos', ...TASK_MODOS].includes(f.modo_vinculado) ? f.modo_vinculado : 'todos',
      entornos: Array.isArray(f.entornos) ? f.entornos.map(String).filter(Boolean) : [],
      pesos: Array.isArray(f.pesos) ? f.pesos.map(String).filter(Boolean) : [],
      areas: Array.isArray(f.areas) ? f.areas.map(String).filter(Boolean) : [],
      solo_hojas: Boolean(f.solo_hojas),
      con_fecha_limite: Boolean(f.con_fecha_limite),
      mostrar_archivo: Boolean(f.mostrar_archivo),
      solo_archivo: Boolean(f.solo_archivo)
    },
    orden: PRESET_ORDERS.includes(raw.orden) ? raw.orden : 'prioridad',
    en_live: Boolean(raw.en_live)
  };
}

function compareNodes(a, b, orden, scheduleMap = null) {
  if (orden === 'orden_plan' && scheduleMap && typeof scheduleMap.get === 'function') {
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
  if (orden === 'fecha_limite' || orden === 'orden_plan') {
    const fa = a.fecha_limite || '9999-99-99';
    const fb = b.fecha_limite || '9999-99-99';
    if (fa !== fb) return fa.localeCompare(fb);
  } else if (orden === 'progreso_desc') {
    if (b.progreso_pct !== a.progreso_pct) return b.progreso_pct - a.progreso_pct;
  } else if (orden === 'peso_asc' || orden === 'estimado_asc') {
    const pa = a.estimado_m_efectivo ?? 9999;
    const pb = b.estimado_m_efectivo ?? 9999;
    if (pa !== pb) return pa - pb;
  }
  if (b.importancia_efectiva !== a.importancia_efectiva) return b.importancia_efectiva - a.importancia_efectiva;
  return a.titulo_corto.localeCompare(b.titulo_corto);
}

function matchesLegacyPesoBucket(estM, weights) {
  if (estM === null || estM === undefined) return false;
  return weights.some((w) => (w === 'micro' ? estM <= 20 : (w === 'medio' ? estM > 20 && estM <= 50 : estM > 50)));
}

/**
 * Aplica los filtros y ordenación de un preset sobre un árbol generado con buildTaskTree.
 * @param {{ nodes: object[], byId: Map<string, object>, roots: object[] }} tree
 * @param {object} preset
 * @param {{ liveMode?: string|null, scheduleMap?: Map<string, object>|null }} [opts]
 */
export function applyPresetToTasks(tree, preset, opts = {}) {
  const f = preset?.filtros || {};
  const nodes = Array.isArray(tree?.nodes) ? tree.nodes : [];
  const rawLiveMode = String(opts.liveMode || '').trim().toLowerCase();
  const autoMode = TASK_MODOS.includes(rawLiveMode) ? rawLiveMode : null;
  const effMode = f.modo_vinculado === 'auto' ? autoMode : (TASK_MODOS.includes(f.modo_vinculado) ? f.modo_vinculado : null);

  let filtered = nodes.filter((n) => {
    if (f.solo_archivo) return n.es_archivo;
    if (!f.mostrar_archivo && n.es_archivo) return false;
    if (Array.isArray(f.estados) && f.estados.length && !f.estados.includes(n.estado)) return false;
    if (preset.agrupar_por === 'remate') return n.es_contenedor && n.hijos_abiertos_n > 0;
    if (f.solo_hojas && !n.es_hoja) return false;
    if (f.con_fecha_limite && !n.fecha_limite) return false;
    if (effMode && n.modo_efectivo !== effMode) return false;
    if (Array.isArray(f.entornos) && f.entornos.length && !f.entornos.includes(n.entorno)) return false;
    if (Array.isArray(f.pesos) && f.pesos.length && !matchesLegacyPesoBucket(n.estimado_m_efectivo, f.pesos)) return false;
    if (Array.isArray(f.areas) && f.areas.length && !f.areas.includes(n.area_efectiva)) return false;
    return true;
  });

  filtered.sort((a, b) => compareNodes(a, b, preset?.orden || 'prioridad', opts.scheduleMap || null));
  return filtered;
}

/**
 * Agrupa una lista plana en las 3 bandas numéricas de importancia (5 fija, 3–4 abierta, 1–2 plegada).
 * @param {object[]} nodes
 */
export function groupByPriorityBands(nodes = []) {
  return [
    { id: 'p5', label: '5', fixed: true, defaultOpen: true, items: nodes.filter((n) => n.importancia_efectiva >= 5) },
    { id: 'p34', label: '3–4', fixed: false, defaultOpen: true, items: nodes.filter((n) => n.importancia_efectiva >= 3 && n.importancia_efectiva <= 4) },
    { id: 'p12', label: '1–2', fixed: false, defaultOpen: false, items: nodes.filter((n) => n.importancia_efectiva <= 2) }
  ];
}
