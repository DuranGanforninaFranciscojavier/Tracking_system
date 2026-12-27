/**
 * js/ui/block-card.js — Tarjeta colapsable de BloqueTiempo con Guardar/Actualizar explícito
 */
import { createTimeBlock, splitTimeBlockAtMidpoint } from '../schema.js';
import { EJE_1_META, EJE_2_META } from '../catalogs/axes-tags.js';
import { formatDurationHM, minsToHHMM } from '../utils/time.js';
import { buildBlockLayers, buildBlockSynthDrawer } from './block-card-layers.js';
import { el, setChildren } from './dom.js';
import { createDualTimeRange } from './dual-range.js';

function cloneBlock(b) {
  return createTimeBlock({
    ...b,
    vinculos: (b.vinculos || []).map((v) => ({ ...v })),
    objeto_tags: [...(b.objeto_tags || [])],
    micro_cierres_ids: [...(b.micro_cierres_ids || [])],
    coactividad_dispersion: (b.coactividad_dispersion || []).map((c) => ({ ...c }))
  });
}

/**
 * Construye una tarjeta interactiva colapsable con borrador local y botón dinámico Guardar/Actualizar.
 * @param {object} block
 * @param {object} ctx
 * @returns {{ element: HTMLElement, setCollapsed: (next: boolean) => void, isDirty: () => boolean }}
 */
export function createBlockCard(block, ctx) {
  const {
    day,
    tasksCache = [],
    habitsCfg = [],
    openSynthSet,
    collapsedSet = new Set(),
    isNew = false,
    onSaveBlock = () => {},
    onSplitBlock = () => {},
    onDeleteBlock = () => {},
    onToggleCollapse = () => {}
  } = ctx;

  const draftBlock = cloneBlock(block);
  const existingSynth = (day.registros_emocionales || []).find(
    (r) => r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === block.id
  ) || null;
  let draftSynth = existingSynth ? { ...existingSynth, metricas: { ...(existingSynth.metricas || {}) } } : null;
  let dirty = false;
  let collapsed = collapsedSet.has(block.id);
  let showSynth = openSynthSet.has(block.id);

  const meta1Init = EJE_1_META[draftBlock.eje_1_intencion] || EJE_1_META.gestion;
  const card = el('article', {
    className: `block-card${collapsed ? ' is-collapsed' : ''}`,
    style: `--mode-color: var(${meta1Init.tokenVar});`,
    dataset: { blockId: draftBlock.id }
  });

  const toggleBtn = el('button', { type: 'button', className: 'block-toggle-btn', title: 'Colapsar / desplegar' });
  const eje1Pill = el('span', { className: 'pill' });
  const timeSummaryPill = el('span', { className: 'contract-meta mono' });
  const eje2Pill = el('span', { className: 'contract-meta' });
  const dirtyDot = el('span', { className: 'pill pill-warn', textContent: '●', title: 'Cambios sin guardar', hidden: true });
  const splitBtn = el('button', { type: 'button', className: 'btn-xs btn-ghost', title: 'Dividir bloque a la mitad', textContent: '✂️' });
  const synthBtn = el('button', { type: 'button', className: `btn-xs${existingSynth ? ' is-active' : ' btn-ghost'}`, textContent: '📊 Síntesis' });
  const saveBtn = el('button', { type: 'button', className: 'btn btn-primary block-save-btn', textContent: isNew ? '💾 Guardar' : '💾 Actualizar' });
  const saveBar = el('div', { className: 'block-save-bar', hidden: true }, [
    el('span', { className: 'subtext', textContent: 'Cambios pendientes en este bloque' }),
    saveBtn
  ]);
  const bodyEl = el('div', { className: 'block-body', hidden: collapsed });
  const synthHost = el('div');

  const dualRange = createDualTimeRange({
    inicioM: draftBlock.inicio_m,
    finM: draftBlock.fin_m,
    minM: ctx.axisMinM ?? 300,
    maxM: ctx.axisMaxM ?? 1740,
    colorVar: meta1Init.tokenVar,
    onChange: (startM, endM) => {
      draftBlock.inicio_m = startM;
      draftBlock.fin_m = endM;
      const dur = Math.max(5, endM - startM);
      layersCtrl.updateDuration(dur);
      paintHeaderMeta();
      markDirty();
    }
  });

  function paintHeaderMeta() {
    const m1 = EJE_1_META[draftBlock.eje_1_intencion] || EJE_1_META.gestion;
    const m2 = EJE_2_META[draftBlock.eje_2_compania] || EJE_2_META.solo;
    const dur = Math.max(5, draftBlock.fin_m - draftBlock.inicio_m);
    card.style.setProperty('--mode-color', `var(${m1.tokenVar})`);
    eje1Pill.style.cssText = `border-color: var(${m1.tokenVar}); color: var(${m1.tokenVar});`;
    eje1Pill.textContent = m1.label;
    eje2Pill.textContent = `${m2.icon} ${m2.label}`;
    timeSummaryPill.textContent = `${minsToHHMM(draftBlock.inicio_m)}–${minsToHHMM(draftBlock.fin_m)} · ${formatDurationHM(dur)}`;
    splitBtn.disabled = dur < 10;
    dualRange.setColorVar(m1.tokenVar);
  }

  function markDirty() {
    dirty = true;
    saveBar.hidden = false;
    dirtyDot.hidden = !collapsed;
  }

  function setCollapsed(nextCollapsed) {
    collapsed = Boolean(nextCollapsed);
    if (collapsed) collapsedSet.add(block.id);
    else collapsedSet.delete(block.id);
    card.classList.toggle('is-collapsed', collapsed);
    bodyEl.hidden = collapsed;
    toggleBtn.textContent = collapsed ? '▸' : '▾';
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    dirtyDot.hidden = !(dirty && collapsed);
    onToggleCollapse();
  }

  const paintSynth = () => {
    setChildren(synthHost, showSynth ? [
      buildBlockSynthDrawer(draftBlock.id, draftSynth, (next) => {
        draftSynth = next;
        synthBtn.className = 'btn-xs is-active';
        markDirty();
      })
    ] : []);
  };

  toggleBtn.addEventListener('click', () => setCollapsed(!collapsed));
  synthBtn.addEventListener('click', () => {
    showSynth = !showSynth;
    if (showSynth) openSynthSet.add(block.id);
    else openSynthSet.delete(block.id);
    if (showSynth && collapsed) setCollapsed(false);
    paintSynth();
  });
  splitBtn.addEventListener('click', () => onSplitBlock(block.id, splitTimeBlockAtMidpoint(draftBlock)));
  saveBtn.addEventListener('click', () => {
    dirty = false;
    saveBar.hidden = true;
    dirtyDot.hidden = true;
    onSaveBlock(cloneBlock(draftBlock), draftSynth);
  });

  const layersCtrl = buildBlockLayers(draftBlock, {
    tasksCache,
    habitsCfg,
    onLayerChange: markDirty,
    onVisualMetaChange: paintHeaderMeta
  });

  const header = el('div', { className: 'card-header' }, [
    el('div', { className: 'row-actions' }, [
      toggleBtn,
      eje1Pill,
      timeSummaryPill,
      eje2Pill,
      dirtyDot,
      draftBlock.origen === 'exceso_tope' ? el('span', { className: 'pill pill-danger', textContent: 'Exceso tope' }) : null
    ]),
    el('div', { className: 'row-actions' }, [
      synthBtn,
      splitBtn,
      el('button', {
        type: 'button',
        className: 'btn-xs btn-danger',
        title: 'Eliminar bloque',
        textContent: '🗑️',
        onClick: () => onDeleteBlock(block.id)
      })
    ])
  ]);

  setChildren(bodyEl, [dualRange.element, ...layersCtrl.nodes, synthHost, saveBar]);
  setChildren(card, [header, bodyEl]);
  paintHeaderMeta();
  paintSynth();
  toggleBtn.textContent = collapsed ? '▸' : '▾';
  toggleBtn.setAttribute('aria-expanded', String(!collapsed));

  return { element: card, setCollapsed, isDirty: () => dirty };
}

/** Compatibilidad directa para callers que solo requieren el elemento DOM. */
export function createBlockCardElement(block, ctx) {
  return createBlockCard(block, ctx).element;
}
