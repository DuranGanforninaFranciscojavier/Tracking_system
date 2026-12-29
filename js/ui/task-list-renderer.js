/**
 * js/ui/task-list-renderer.js — Renderizador de listas por bandas, grupos, Remate y Árbol (TS-13)
 */
import { applyPresetToTasks, groupByPriorityBands } from '../catalogs/task-presets.js';
import { TASK_ENTORNO_META, formatShortTaskLabel } from '../utils/tasks.js';
import { el, setChildren } from './dom.js';
import { createTaskRow } from './task-row.js';

function renderBands(nodes, ctx) {
  const bands = groupByPriorityBands(nodes);
  const openState = ctx.bandOpenState || {};
  const els = bands.filter((b) => b.items.length > 0).map((b) => {
    const itemsEl = el('div', { className: 'prio-band-items' }, b.items.map((n) => createTaskRow(n, ctx)));
    if (b.fixed) {
      return el('div', { className: 'prio-band' }, [
        el('div', { className: 'prio-band-fixed-head' }, [
          el('span', { textContent: b.label }),
          el('span', { className: 'pill mono', textContent: String(b.items.length) })
        ]),
        itemsEl
      ]);
    }
    const isOpen = openState[b.id] !== undefined ? openState[b.id] : b.defaultOpen;
    return el('details', {
      className: 'prio-band',
      open: isOpen,
      onToggle: (e) => { if (ctx.bandOpenState) ctx.bandOpenState[b.id] = e.currentTarget.open; }
    }, [
      el('summary', {}, [
        el('span', { textContent: b.label }),
        el('span', { className: 'prio-band-right' }, [
          el('span', { className: 'pill mono', textContent: String(b.items.length) })
        ])
      ]),
      itemsEl
    ]);
  });
  return els.length ? el('div', { className: 'task-band-list' }, els) : el('div', { className: 'empty-hint', textContent: 'Sin tareas' });
}

function renderRemate(nodes, ctx) {
  if (!nodes.length) return el('div', { className: 'empty-hint', textContent: 'Sin tareas' });
  return el('div', { className: 'task-band-list' }, nodes.map((n) => {
    const nextLeaf = n.siguiente_hijo;
    const label = `${n.icono ? `${n.icono} ` : ''}${formatShortTaskLabel(n.titulo, 3)}`;
    return el('div', { className: 'remate-card' }, [
      el('div', { className: 'remate-top' }, [
        el('span', { className: 'remate-title', textContent: label, title: n.titulo }),
        el('span', { className: 'remate-pct', textContent: `${n.progreso_pct}% · ${n.hechas_hijos_n}/${n.total_hijos_n}` })
      ]),
      el('div', { className: 'remate-bar' }, [
        el('div', { className: 'remate-bar-fill', style: `width:${Math.min(100, Math.max(0, n.progreso_pct))}%;` })
      ]),
      nextLeaf ? createTaskRow(nextLeaf, { ...ctx, showSinDespiece: false }) : el('div', { className: 'subtext', textContent: 'Sin subtareas abiertas' })
    ]);
  }));
}

function renderGrouped(nodes, groupBy, ctx) {
  if (!nodes.length) return el('div', { className: 'empty-hint', textContent: 'Sin tareas' });
  const groups = new Map();
  nodes.forEach((n) => {
    const key = groupBy === 'area' ? (n.area_efectiva || 'General') : (n.entorno || 'general');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n);
  });
  return el('div', { className: 'task-band-list' }, [...groups.entries()].map(([key, items]) => {
    const label = groupBy === 'entorno' && TASK_ENTORNO_META[key]
      ? `${TASK_ENTORNO_META[key].icon} ${TASK_ENTORNO_META[key].label}`
      : key.replace('_', ' / ');
    return el('details', { className: 'prio-band', open: true }, [
      el('summary', {}, [
        el('span', { textContent: label }),
        el('span', { className: 'prio-band-right' }, [el('span', { className: 'pill mono', textContent: String(items.length) })])
      ]),
      el('div', { className: 'prio-band-items' }, items.map((n) => createTaskRow(n, ctx)))
    ]);
  }));
}

function renderTree(tree, filteredIds, ctx) {
  const openMap = ctx.treeOpenIds || new Set();
  const buildBranch = (node) => {
    if (!filteredIds.has(node.id)) return null;
    const kids = (node.hijos_abiertos_ids || [])
      .map((id) => tree.byId.get(id))
      .filter((k) => k && filteredIds.has(k.id));
    const hasKids = kids.length > 0;
    const isOpen = openMap.has(node.id);
    const row = createTaskRow(node, {
      ...ctx,
      showSinDespiece: true,
      childCountBadge: hasKids ? kids.length : null
    });
    const head = hasKids
      ? el('div', { className: 'tree-head-row' }, [
        row,
        el('button', {
          type: 'button',
          className: 'tree-caret-btn',
          'aria-label': 'Desplegar subtareas',
          'aria-expanded': String(isOpen),
          textContent: isOpen ? '▾' : '▸',
          onClick: () => {
            if (openMap.has(node.id)) openMap.delete(node.id);
            else openMap.add(node.id);
            ctx.onRerender?.();
          }
        })
      ])
      : row;
    const kidsEl = hasKids && isOpen
      ? el('div', { className: 'tree-children' }, kids.map(buildBranch).filter(Boolean))
      : null;
    return el('div', { className: 'tree-node' }, [head, kidsEl]);
  };
  const roots = tree.roots.map(buildBranch).filter(Boolean);
  return roots.length ? el('div', { className: 'task-band-list' }, roots) : el('div', { className: 'empty-hint', textContent: 'Sin tareas' });
}

/**
 * Renderiza el conjunto de tareas filtrado según el preset activo dentro de host.
 * @param {HTMLElement} host
 * @param {{ nodes: object[], byId: Map<string, object>, roots: object[] }} tree
 * @param {object} preset
 * @param {object} ctx
 * @returns {number} Cantidad de tareas mostradas
 */
export function renderPresetTaskList(host, tree, preset, ctx = {}) {
  const nodes = applyPresetToTasks(tree, preset, { liveMode: ctx.liveMode, scheduleMap: ctx.scheduleMap || null });
  let content;
  if (preset.layout === 'arbol') {
    const filteredIds = new Set(nodes.map((n) => n.id));
    content = renderTree(tree, filteredIds, ctx);
  } else if (preset.agrupar_por === 'remate') {
    content = renderRemate(nodes, ctx);
  } else if (preset.layout === 'agrupada' && (preset.agrupar_por === 'entorno' || preset.agrupar_por === 'area')) {
    content = renderGrouped(nodes, preset.agrupar_por, ctx);
  } else if (preset.agrupar_por === 'prioridad_bandas') {
    content = renderBands(nodes, ctx);
  } else {
    content = nodes.length
      ? el('div', { className: 'prio-band-items', style: 'padding:0;' }, nodes.map((n) => createTaskRow(n, ctx)))
      : el('div', { className: 'empty-hint', textContent: 'Sin tareas' });
  }
  setChildren(host, [content]);
  return nodes.length;
}
