/**
 * js/ui/task-explorer.js — Vista Explorar: vagones arrastrables (Pointer Events), drill-down y breadcrumbs (TS-17)
 */
import {
  EXPLORER_ORDERS,
  EXPLORER_WAGON_META,
  computeExplorerStep,
  reorderExplorerWagons
} from '../catalogs/task-views.js';
import { el, setChildren } from './dom.js';
import { createTaskRow } from './task-row.js';
import { renderMissingInboxBanner } from './task-list-renderer.js';

function attachWagonPointerDrag(railEl, wagons, onReorder) {
  let dragFrom = -1;
  let dragOver = -1;
  let dragging = false;
  let startX = 0;

  const chips = () => Array.from(railEl.querySelectorAll('.wagon-chip'));

  railEl.addEventListener('pointerdown', (e) => {
    const chip = e.target.closest('.wagon-chip');
    if (!chip) return;
    dragFrom = Number(chip.dataset.idx);
    dragOver = dragFrom;
    startX = e.clientX;
    dragging = false;
    try { chip.setPointerCapture(e.pointerId); } catch { /* noop */ }
  });

  railEl.addEventListener('pointermove', (e) => {
    if (dragFrom < 0) return;
    if (!dragging && Math.abs(e.clientX - startX) < 8) return;
    dragging = true;
    const all = chips();
    all.forEach((c, idx) => c.classList.toggle('is-dragging', idx === dragFrom));
    let targetIdx = dragFrom;
    for (let i = 0; i < all.length; i++) {
      const r = all[i].getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right) { targetIdx = i; break; }
      if (i === 0 && e.clientX < r.left) { targetIdx = 0; break; }
      if (i === all.length - 1 && e.clientX > r.right) { targetIdx = all.length - 1; break; }
    }
    dragOver = targetIdx;
    all.forEach((c, idx) => c.classList.toggle('is-drop-target', idx === dragOver && idx !== dragFrom));
  });

  const finish = () => {
    if (dragFrom < 0) return;
    const from = dragFrom;
    const to = dragOver;
    const didDrag = dragging;
    dragFrom = -1;
    dragOver = -1;
    dragging = false;
    chips().forEach((c) => c.classList.remove('is-dragging', 'is-drop-target'));
    if (didDrag && to >= 0 && to !== from) {
      onReorder(reorderExplorerWagons(wagons, from, to));
    }
  };

  railEl.addEventListener('pointerup', finish);
  railEl.addEventListener('pointercancel', finish);
}

function buildGroupBlock(group, step, ctx, onZoom) {
  const itemsEl = el('div', { className: 'prio-band-items' }, group.items.map((n) => createTaskRow(n, ctx)));
  const zoomBtn = step.canDrillDown
    ? el('button', {
      type: 'button',
      className: 'btn-xs explorer-zoom-btn',
      textContent: '🔍',
      title: `Profundizar en ${group.label}`,
      'aria-label': `Profundizar en ${group.label}`,
      onClick: (e) => { e.preventDefault(); e.stopPropagation(); onZoom(group); }
    })
    : null;

  if (group.fixed) {
    return el('div', { className: 'prio-band' }, [
      el('div', { className: 'prio-band-fixed-head' }, [
        el('span', { textContent: group.label }),
        el('span', { className: 'prio-band-right' }, [
          zoomBtn,
          el('span', { className: 'pill mono', textContent: String(group.items.length) })
        ])
      ]),
      itemsEl
    ]);
  }

  const stateKey = `${step.activeWagon}:${group.id}`;
  const isOpen = ctx.bandOpenState?.[stateKey] !== undefined ? ctx.bandOpenState[stateKey] : group.defaultOpen;
  return el('details', {
    className: 'prio-band',
    open: isOpen,
    onToggle: (e) => { if (ctx.bandOpenState) ctx.bandOpenState[stateKey] = e.currentTarget.open; }
  }, [
    el('summary', {}, [
      el('span', { textContent: group.label }),
      el('span', { className: 'prio-band-right' }, [
        zoomBtn,
        el('span', { className: 'pill mono', textContent: String(group.items.length) })
      ])
    ]),
    itemsEl
  ]);
}

/**
 * Renderiza la vista Explorar (vagones reordenables + alternador de orden + drill-down con breadcrumbs).
 * @param {HTMLElement} host
 * @param {object} tree
 * @param {object} state — { wagons, breadcrumbs, order }
 * @param {object} ctx
 * @returns {number}
 */
export function renderExplorerView(host, tree, state, ctx) {
  const step = computeExplorerStep(tree, {
    wagons: state.wagons,
    breadcrumbs: state.breadcrumbs,
    order: state.order,
    scheduleMap: ctx.scheduleMap
  });

  const usedSet = new Set(step.breadcrumbs.map((c) => c.wagon));
  const rail = el('div', { className: 'wagon-rail', 'aria-label': 'Vagones de agrupación arrastrables' },
    step.wagons.map((wId, idx) => {
      const meta = EXPLORER_WAGON_META[wId];
      const isAct = wId === step.activeWagon;
      const isUsed = usedSet.has(wId);
      return el('button', {
        type: 'button',
        className: `wagon-chip${isAct ? ' is-active' : ''}${isUsed ? ' is-used' : ''}`,
        dataset: { wagon: wId, idx: String(idx) },
        title: 'Arrastra para reordenar; toca para mover al frente',
        onClick: () => {
          if (idx === 0) return;
          ctx.onWagonsChange?.(reorderExplorerWagons(step.wagons, idx, 0));
        }
      }, [
        el('span', { className: 'wagon-grip', textContent: '⋮⋮', 'aria-hidden': 'true' }),
        el('span', { textContent: `${meta.icono} ${meta.label}` })
      ]);
    })
  );
  attachWagonPointerDrag(rail, step.wagons, (next) => ctx.onWagonsChange?.(next));

  const orderBar = el('div', { className: 'explorer-order-bar' }, [
    el('span', { className: 'micro-label', textContent: 'Orden' }),
    ...EXPLORER_ORDERS.map((o) => el('button', {
      type: 'button',
      className: `btn-xs${state.order === o.id ? ' is-active' : ' btn-ghost'}`,
      textContent: o.label,
      onClick: () => ctx.onOrderChange?.(o.id)
    }))
  ]);

  const crumbBar = step.breadcrumbs.length
    ? el('div', { className: 'breadcrumb-bar' }, [
      el('div', { className: 'breadcrumb-trail' }, step.breadcrumbs.map((c, i) => el('span', {
        className: 'pill',
        textContent: `${i > 0 ? '› ' : ''}${c.label}`
      }))),
      el('div', { className: 'row-actions' }, [
        el('button', { type: 'button', className: 'btn-xs', textContent: '← Volver', onClick: () => ctx.onPopCrumb?.() }),
        el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '↺ Reiniciar', onClick: () => ctx.onResetCrumbs?.() })
      ])
    ])
    : null;

  const missingEl = renderMissingInboxBanner(
    step.missing,
    ctx,
    step.activeWagon ? `Falta ${EXPLORER_WAGON_META[step.activeWagon].label.toLowerCase()} o tiempo para clasificar` : 'Faltan datos para ordenar'
  );

  const rowCtx = { ...ctx, showSimpleIndex: state.order === 'indice_simple' };
  let bodyEl;
  if (step.activeWagon) {
    bodyEl = step.groups.length
      ? el('div', { className: 'task-band-list' }, step.groups.map((g) => buildGroupBlock(g, step, rowCtx, (grp) => {
        ctx.onPushCrumb?.({ wagon: step.activeWagon, value: grp.id, label: grp.label });
      })))
      : (step.missing.length ? null : el('div', { className: 'empty-hint', textContent: 'Sin tareas' }));
  } else {
    bodyEl = step.ready.length
      ? el('div', { className: 'prio-band-items', style: 'padding:0;' }, step.ready.map((n) => createTaskRow(n, rowCtx)))
      : (step.missing.length ? null : el('div', { className: 'empty-hint', textContent: 'Sin tareas' }));
  }

  setChildren(host, [el('div', { className: 'explorer-wrap' }, [rail, orderBar, crumbBar, missingEl, bodyEl])]);
  return step.total;
}
