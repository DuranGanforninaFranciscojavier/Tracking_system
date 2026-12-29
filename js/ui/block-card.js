/**
 * js/ui/block-card.js — Tarjeta compacta de BloqueTiempo (2 niveles, iconos limpios)
 */
import { createTimeBlock, splitTimeBlockAtMidpoint } from '../schema.js';
import { EJE_1_META } from '../catalogs/axes-tags.js';
import { getSpanMilestoneDef, isSpanMilestoneBlock } from '../catalogs/habits.js';
import { formatDurationHM, minsToHHMM } from '../utils/time.js';
import { buildBlockLayers } from './block-card-layers.js';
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

function hasSynthData(s) {
  if (!s) return false;
  const hasMetrics = Object.values(s.metricas || {}).some((v) => v !== null && v !== undefined);
  const hasText = Boolean(String(s.texto || '').trim());
  const hasLists = (s.emociones || []).length > 0 || (s.factores || []).length > 0;
  return hasMetrics || hasText || hasLists;
}

/**
 * Construye una tarjeta colapsable compacta con borrador local y Guardar/Actualizar.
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

  const meta1Init = EJE_1_META[draftBlock.eje_1_intencion] || EJE_1_META.gestion;
  const card = el('article', {
    className: `block-card${collapsed ? ' is-collapsed' : ''}`,
    style: `--mode-color: var(${meta1Init.tokenVar});`,
    dataset: { blockId: draftBlock.id }
  });

  const toggleBtn = el('button', { type: 'button', className: 'block-toggle-btn', title: 'Colapsar / desplegar', 'aria-label': 'Colapsar o desplegar bloque' });
  const eje1Pill = el('span', { className: 'pill' });
  const timeSummaryPill = el('span', { className: 'contract-meta mono' });
  const dirtyDot = el('span', { className: 'pill pill-warn', textContent: '●', title: 'Sin guardar', hidden: true });
  const splitBtn = el('button', {
    type: 'button',
    className: 'btn-xs btn-ghost',
    title: 'Dividir bloque',
    'aria-label': 'Dividir bloque',
    textContent: '✂️'
  });
  const saveBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary block-save-btn',
    textContent: isNew ? '💾 Guardar' : '💾 Actualizar'
  });
  const saveBar = el('div', { className: 'block-save-bar', hidden: true }, [
    el('span', { className: 'subtext', textContent: 'Sin guardar' }),
    saveBtn
  ]);
  const bodyEl = el('div', { className: 'block-body', hidden: collapsed });

  const dualRange = createDualTimeRange({
    inicioM: draftBlock.inicio_m,
    finM: draftBlock.fin_m,
    minM: ctx.axisMinM ?? 300,
    maxM: ctx.axisMaxM ?? 1740,
    colorVar: meta1Init.tokenVar,
    headerExtra: splitBtn,
    onChange: (startM, endM) => {
      draftBlock.inicio_m = startM;
      draftBlock.fin_m = endM;
      layersCtrl.updateDuration(Math.max(5, endM - startM));
      paintHeaderMeta();
      markDirty();
    }
  });

  function paintHeaderMeta() {
    const m1 = EJE_1_META[draftBlock.eje_1_intencion] || EJE_1_META.gestion;
    const spanDef = isSpanMilestoneBlock(draftBlock, habitsCfg) ? getSpanMilestoneDef(draftBlock.objeto_ref_id, habitsCfg) : null;
    const dur = Math.max(5, draftBlock.fin_m - draftBlock.inicio_m);
    card.style.setProperty('--mode-color', `var(${m1.tokenVar})`);
    eje1Pill.style.cssText = `border-color: var(${m1.tokenVar}); color: var(${m1.tokenVar});`;
    eje1Pill.textContent = spanDef ? `${spanDef.icon} ${spanDef.label}` : m1.label;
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

  const layersCtrl = buildBlockLayers(draftBlock, {
    day,
    tasksCache,
    habitsCfg,
    initialSynth: draftSynth,
    initialSynthOpen: openSynthSet.has(block.id),
    onLayerChange: markDirty,
    onVisualMetaChange: paintHeaderMeta,
    onSynthChange: (next) => { draftSynth = next; markDirty(); },
    onSynthToggle: (isOpen) => {
      if (isOpen) openSynthSet.add(block.id);
      else openSynthSet.delete(block.id);
    }
  });

  toggleBtn.addEventListener('click', () => setCollapsed(!collapsed));
  splitBtn.addEventListener('click', () => onSplitBlock(block.id, splitTimeBlockAtMidpoint(draftBlock)));
  saveBtn.addEventListener('click', () => {
    dirty = false;
    saveBar.hidden = true;
    dirtyDot.hidden = true;
    onSaveBlock(cloneBlock(draftBlock), hasSynthData(draftSynth) ? draftSynth : null, layersCtrl.getHabitPatch?.() || null);
  });

  const deleteBtn = el('button', {
    type: 'button',
    className: 'btn-xs btn-danger',
    title: 'Eliminar bloque',
    'aria-label': 'Eliminar bloque',
    textContent: '🗑️ Eliminar bloque',
    onClick: () => {
      const m1 = EJE_1_META[draftBlock.eje_1_intencion] || EJE_1_META.gestion;
      const rangeTxt = `${minsToHHMM(draftBlock.inicio_m)}–${minsToHHMM(draftBlock.fin_m)}`;
      if (typeof globalThis.confirm === 'function' && !globalThis.confirm(`¿Eliminar bloque ${m1.shortLabel} (${rangeTxt})?`)) return;
      onDeleteBlock(block.id);
    }
  });
  const dangerFooter = el('div', { className: 'block-danger-footer' }, [deleteBtn]);

  const header = el('div', { className: 'card-header' }, [
    el('div', { className: 'row-actions' }, [
      eje1Pill,
      timeSummaryPill,
      dirtyDot,
      draftBlock.origen === 'exceso_tope' ? el('span', { className: 'pill pill-danger', textContent: 'Exceso' }) : null
    ]),
    el('div', { className: 'row-actions' }, [toggleBtn])
  ]);

  setChildren(bodyEl, [
    dualRange.element,
    layersCtrl.selectRow,
    layersCtrl.detailSec,
    layersCtrl.parallelSec,
    layersCtrl.synthSec,
    saveBar,
    dangerFooter
  ].filter(Boolean));
  setChildren(card, [header, bodyEl]);
  paintHeaderMeta();
  toggleBtn.textContent = collapsed ? '▸' : '▾';
  toggleBtn.setAttribute('aria-expanded', String(!collapsed));

  return { element: card, setCollapsed, isDirty: () => dirty };
}

/** Compatibilidad directa para callers que solo requieren el elemento DOM. */
export function createBlockCardElement(block, ctx) {
  return createBlockCard(block, ctx).element;
}
