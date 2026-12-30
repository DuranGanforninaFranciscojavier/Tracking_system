/**
 * js/ui/task-list-renderer.js — Renderizador de vistas Ahora, Sofá, Salidas, Mapa, Archivo y aviso Inbox (TS-17)
 */
import {
  computeAhoraView,
  computeArchivoView,
  computeMapaView,
  computeSalidasView,
  computeSofaView
} from '../catalogs/task-views.js';
import { el, setChildren } from './dom.js';
import { createTaskRow } from './task-row.js';

/**
 * Agrupación superior naranja de la Regla Universal Inbox cuando faltan campos clave.
 * @param {Array<{ node: object, missingFields: string[] }>} missingEntries
 * @param {object} ctx
 * @param {string} [subtitle]
 */
export function renderMissingInboxBanner(missingEntries, ctx, subtitle = 'Completa los datos para incluirlas en el plan') {
  if (!Array.isArray(missingEntries) || missingEntries.length === 0) return null;
  return el('details', { className: 'task-inbox-alert', open: true }, [
    el('summary', {}, [
      el('span', { textContent: '⚠️ Sin clasificar / Faltan datos' }),
      el('span', { className: 'prio-band-right' }, [
        el('span', { className: 'pill pill-warn mono', textContent: String(missingEntries.length) })
      ])
    ]),
    el('div', { className: 'task-inbox-alert-body' }, [
      el('div', { className: 'subtext', textContent: subtitle }),
      el('div', { className: 'prio-band-items', style: 'padding:0;' },
        missingEntries.map(({ node, missingFields }) => createTaskRow(node, { ...ctx, missingFields }))
      )
    ])
  ]);
}

function renderGroupAccordions(groups, ctx, prefix) {
  if (!groups.length) return null;
  return el('div', { className: 'task-band-list' }, groups.map((g) => {
    const key = `${prefix}:${g.id}`;
    const isOpen = ctx.bandOpenState?.[key] !== undefined ? ctx.bandOpenState[key] : (g.defaultOpen !== false);
    return el('details', {
      className: 'prio-band',
      open: isOpen,
      onToggle: (e) => { if (ctx.bandOpenState) ctx.bandOpenState[key] = e.currentTarget.open; }
    }, [
      el('summary', {}, [
        el('span', { textContent: g.label }),
        el('span', { className: 'prio-band-right' }, [el('span', { className: 'pill mono', textContent: String(g.items.length) })])
      ]),
      el('div', { className: 'prio-band-items' }, g.items.map((n) => createTaskRow(n, ctx)))
    ]);
  }));
}

function renderMapaTree(tree, roots, ctx) {
  const openMap = ctx.treeOpenIds || new Set();
  const buildBranch = (node) => {
    const kids = (node.hijos_abiertos_ids || []).map((id) => tree.byId.get(id)).filter(Boolean);
    const hasKids = kids.length > 0;
    const isOpen = openMap.has(node.id);
    const progressText = hasKids && node.total_hijos_n > 0
      ? `${node.hechas_hijos_n}/${node.total_hijos_n} · ${node.progreso_pct}%`
      : null;
    const row = createTaskRow(node, {
      ...ctx,
      badgeText: progressText,
      childCountBadge: hasKids && !progressText ? kids.length : null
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
      ? el('div', { className: 'tree-children' }, kids.map(buildBranch))
      : null;
    return el('div', { className: 'tree-node' }, [head, kidsEl]);
  };
  return roots.length
    ? el('div', { className: 'task-band-list' }, roots.map(buildBranch))
    : el('div', { className: 'empty-hint', textContent: 'Sin proyectos con subtareas abiertas' });
}

function renderArchivoBlocks(data, ctx) {
  if (!data.total) return el('div', { className: 'empty-hint', textContent: 'Sin tareas en espera ni en archivo' });
  const blocks = [];
  if (data.esperando.length) {
    blocks.push(el('details', { className: 'prio-band', open: true }, [
      el('summary', {}, [
        el('span', { textContent: '⏳ Esperando (bloqueadas)' }),
        el('span', { className: 'prio-band-right' }, [el('span', { className: 'pill mono', textContent: String(data.esperando.length) })])
      ]),
      el('div', { className: 'prio-band-items' }, data.esperando.map((n) => createTaskRow(n, { ...ctx, showBloqueo: true })))
    ]));
  }
  if (data.pausa.length) {
    blocks.push(el('details', { className: 'prio-band', open: true }, [
      el('summary', {}, [
        el('span', { textContent: '🗄️ Nevera / Archivo (pausa)' }),
        el('span', { className: 'prio-band-right' }, [el('span', { className: 'pill mono', textContent: String(data.pausa.length) })])
      ]),
      el('div', { className: 'prio-band-items' }, data.pausa.map((n) => createTaskRow(n, {
        ...ctx,
        badgeText: n.es_archivo ? 'Nevera' : 'Pausa'
      })))
    ]));
  }
  return el('div', { className: 'task-band-list' }, blocks);
}

/**
 * Renderiza el contenido de las vistas Ahora, Sofá, Salidas, Mapa o Archivo dentro de host.
 * @param {HTMLElement} host
 * @param {string} viewId
 * @param {object} tree
 * @param {object} ctx
 * @returns {number}
 */
export function renderTaskViewContent(host, viewId, tree, ctx = {}) {
  if (viewId === 'ahora') {
    const { missing, ready } = computeAhoraView(tree, ctx.scheduleMap);
    const total = missing.length + ready.length;
    const banner = renderMissingInboxBanner(missing, ctx, 'Plan incompleto: añade tiempo y entorno para que el Oráculo las planifique.');
    const list = ready.length
      ? el('div', { className: 'prio-band-items', style: 'padding:0;' }, ready.map((n) => createTaskRow(n, ctx)))
      : (missing.length ? null : el('div', { className: 'empty-hint', textContent: 'Sin tareas activas' }));
    setChildren(host, [el('div', { className: 'task-band-list' }, [banner, list])]);
    return total;
  }

  if (viewId === 'sofa') {
    const sofaOrder = ctx.sofaOrder === 'estimado_asc' ? 'estimado_asc' : 'orden_plan';
    const data = computeSofaView(tree, ctx.scheduleMap, sofaOrder);
    const orderToggle = el('div', { className: 'explorer-order-bar' }, [
      el('span', { className: 'micro-label', textContent: 'Orden' }),
      el('button', {
        type: 'button',
        className: `btn-xs${sofaOrder === 'orden_plan' ? ' is-active' : ' btn-ghost'}`,
        textContent: 'Plan (Oráculo)',
        onClick: () => ctx.onSofaOrderChange?.('orden_plan')
      }),
      el('button', {
        type: 'button',
        className: `btn-xs${sofaOrder === 'estimado_asc' ? ' is-active' : ' btn-ghost'}`,
        textContent: 'Estimación',
        onClick: () => ctx.onSofaOrderChange?.('estimado_asc')
      })
    ]);
    const banner = renderMissingInboxBanner(data.missing, ctx, 'Tareas de móvil o hablar sin tiempo estimado.');
    const groupsEl = renderGroupAccordions(data.groups, ctx, 'sofa');
    const empty = !data.total ? el('div', { className: 'empty-hint', textContent: 'Sin tareas de sofá (móvil/hablar)' }) : null;
    setChildren(host, [el('div', { className: 'task-band-list' }, [orderToggle, banner, groupsEl, empty])]);
    return data.total;
  }

  if (viewId === 'salidas') {
    const data = computeSalidasView(tree, ctx.scheduleMap);
    const banner = renderMissingInboxBanner(data.missing, ctx, 'Tareas de salida sin tiempo estimado.');
    const groupsEl = renderGroupAccordions(data.groups, ctx, 'salidas');
    const empty = !data.total ? el('div', { className: 'empty-hint', textContent: 'Sin tareas de salidas (coche/calle/hablar)' }) : null;
    setChildren(host, [el('div', { className: 'task-band-list' }, [banner, groupsEl, empty])]);
    return data.total;
  }

  if (viewId === 'mapa') {
    const { roots } = computeMapaView(tree);
    setChildren(host, [renderMapaTree(tree, roots, ctx)]);
    return roots.length;
  }

  const arch = computeArchivoView(tree);
  setChildren(host, [renderArchivoBlocks(arch, ctx)]);
  return arch.total;
}
