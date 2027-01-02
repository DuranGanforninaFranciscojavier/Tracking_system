/**
 * js/ui/block-card-layers.js — Selectores en 1 fila y subsecciones colapsables de BloqueTiempo
 */
import { COACTIVIDAD_TIPOS, EJE_1_INTENCION, EJE_2_COMPANIA, NO_PRIMARY_TASK_MODES, clearPrimaryTaskIfRelaxMode, createEmotionalRecord } from '../schema.js';
import { COACTIVIDAD_META, EJE_1_META, EJE_2_META, getSuggestedObjectTags } from '../catalogs/axes-tags.js';
import { getAllowedCoactivities } from '../catalogs/config-files.js';
import { isHabitLinkable, isSpanMilestoneBlock } from '../catalogs/habits.js';
import { filterTasksForBlockMode, formatShortTaskLabel, resolveTaskShortLabel } from '../utils/tasks.js';
import { computeBlockFocusPurity } from '../utils/oracle-clock.js';
import { getAllowedCoactivitiesCfg, getHechasPorPadre } from '../store.js';
import { createCompactMultiSelect } from './compact-picker.js';
import { el, setChildren } from './dom.js';
import { createFloatSlider } from './float-slider.js';
import { createNonlinearPctSlider } from './nonlinear-slider.js';
import { buildSpanBlockLayers } from './span-block-layers.js';

function syncPrimaryLink(block, value) {
  if (!value) { block.objeto_ref_tipo = null; block.objeto_ref_id = null; block.vinculos = []; return; }
  const [tipo, ...rest] = String(value).split(':');
  const refId = rest.join(':');
  if ((tipo === 'tarea' || tipo === 'habito') && refId) {
    block.objeto_ref_tipo = tipo;
    block.objeto_ref_id = refId;
    block.vinculos = [{ tipo, ref_id: refId }];
  }
}

function makeSubsec(label, bodyNodes, initialOpen = false, onToggle = () => {}) {
  let open = Boolean(initialOpen);
  const titleEl = el('span', { textContent: label });
  const summaryEl = el('span', { className: 'subsec-summary' });
  const caretEl = el('span', { className: 'subsec-caret' });
  const bodyEl = el('div', { className: 'subsec-body', hidden: !open }, bodyNodes);
  const btn = el('button', {
    type: 'button',
    className: 'subsec-toggle',
    'aria-expanded': String(open),
    onClick: () => setOpen(!open)
  }, [titleEl, el('span', { className: 'subsec-right' }, [summaryEl, caretEl])]);
  const paintHead = () => { caretEl.textContent = open ? '▾' : '▸'; btn.setAttribute('aria-expanded', String(open)); bodyEl.hidden = !open; };
  const setOpen = (next) => { open = Boolean(next); paintHead(); onToggle(open); };
  paintHead();
  return { element: el('div', { className: 'subsec-box' }, [btn, bodyEl]), setSummary: (txt) => { summaryEl.textContent = txt || '—'; }, isOpen: () => open, setOpen };
}

/**
 * Construye fila compacta Actividad+Compañía y 3 subsecciones colapsables (Detalle, Paralelo, Síntesis).
 * @param {object} draftBlock
 * @param {object} opts
 */
export function buildBlockLayers(draftBlock, opts) {
  if (isSpanMilestoneBlock(draftBlock, opts.habitsCfg)) {
    return buildSpanBlockLayers(draftBlock, opts);
  }
  const {
    tasksCache = [], habitsCfg = [], initialSynth = null, initialSynthOpen = false,
    onLayerChange, onVisualMetaChange, onSynthChange = () => {}, onSynthToggle = () => {}
  } = opts;
  const nlControls = [];
  const coactSlidersHost = el('div', { className: 'field' });
  const hechasPorPadre = getHechasPorPadre();
  let showAllTasks = false;
  const getFilteredTasks = () => filterTasksForBlockMode(tasksCache, draftBlock.eje_1_intencion, { includeAll: showAllTasks, hechasPorPadre }).slice(0, 25);

  const e1Sel = el('select', { 'aria-label': 'Actividad' }, EJE_1_INTENCION.map((e1) => el('option', { value: e1, textContent: EJE_1_META[e1].label })));
  e1Sel.value = draftBlock.eje_1_intencion;
  e1Sel.addEventListener('change', () => {
    draftBlock.eje_1_intencion = e1Sel.value;
    syncPrimaryTaskVisibility();
    refreshTags();
    refreshTaskSelectors();
    updateDetailSummary();
    onVisualMetaChange();
    onLayerChange();
  });

  const e2Sel = el('select', { 'aria-label': 'Compañía' }, EJE_2_COMPANIA.map((e2) => el('option', { value: e2, textContent: `${EJE_2_META[e2].icon} ${EJE_2_META[e2].label}` })));
  e2Sel.value = draftBlock.eje_2_compania || 'solo';
  e2Sel.addEventListener('change', () => { draftBlock.eje_2_compania = e2Sel.value; refreshTags(); onVisualMetaChange(); onLayerChange(); });

  const selectRow = el('div', { className: 'form-grid-2' }, [
    el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Actividad' }), e1Sel]),
    el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Compañía' }), e2Sel])
  ]);

  const tagOptions = () => [...new Set([...getSuggestedObjectTags(draftBlock.eje_1_intencion, draftBlock.eje_2_compania), ...(draftBlock.objeto_tags || [])])].map((t) => ({ id: t, label: t }));
  const tagsPicker = createCompactMultiSelect({
    label: 'Etiquetas', selectedIds: draftBlock.objeto_tags || [], options: tagOptions(),
    onToggle: (tag) => {
      const cur = draftBlock.objeto_tags || [];
      draftBlock.objeto_tags = cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag];
      refreshTags(); updateDetailSummary(); onLayerChange();
    }
  });
  const refreshTags = () => tagsPicker.refresh(draftBlock.objeto_tags || [], tagOptions());

  const linkSelect = el('select', { 'aria-label': 'Tarea' });
  const populateLinkSelect = () => {
    const filtered = getFilteredTasks();
    const curLinkVal = draftBlock.objeto_ref_tipo && draftBlock.objeto_ref_id ? `${draftBlock.objeto_ref_tipo}:${draftBlock.objeto_ref_id}` : '';
    const optsEls = [
      el('option', { value: '', textContent: 'Ninguna' }),
      ...filtered.map((t) => el('option', { value: `tarea:${t.id}`, textContent: `📌 ${formatShortTaskLabel(t.titulo)}`, title: t.titulo })),
      ...habitsCfg.filter((h) => h.estado_vida === 'activo' && isHabitLinkable(h)).map((h) => el('option', { value: `habito:${h.id}`, textContent: `${h.icono} ${h.nombre}` }))
    ];
    setChildren(linkSelect, optsEls);
    if (curLinkVal && !Array.from(linkSelect.options).some((o) => o.value === curLinkVal)) {
      const fallbackLbl = draftBlock.objeto_ref_tipo === 'tarea'
        ? `📌 ${resolveTaskShortLabel(draftBlock.objeto_ref_id, tasksCache)}`
        : (habitsCfg.find((h) => h.id === draftBlock.objeto_ref_id)?.nombre || 'Vínculo');
      linkSelect.append(el('option', { value: curLinkVal, textContent: fallbackLbl }));
    }
    linkSelect.value = curLinkVal;
  };
  linkSelect.addEventListener('change', () => { syncPrimaryLink(draftBlock, linkSelect.value); updateDetailSummary(); onLayerChange(); });

  const mcOptions = () => {
    const base = getFilteredTasks().map((t) => ({ id: t.id, label: formatShortTaskLabel(t.titulo), title: t.titulo }));
    const seen = new Set(base.map((o) => o.id));
    (draftBlock.micro_cierres_ids || []).forEach((id) => { if (!seen.has(id)) base.push({ id, label: resolveTaskShortLabel(id, tasksCache) }); });
    return base;
  };
  const mcPicker = createCompactMultiSelect({
    label: 'Hechas de paso', selectedIds: draftBlock.micro_cierres_ids || [], options: mcOptions(), emptyText: 'Sin tareas',
    onToggle: (id) => {
      const cur = draftBlock.micro_cierres_ids || [];
      draftBlock.micro_cierres_ids = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      mcPicker.refresh(draftBlock.micro_cierres_ids, mcOptions()); updateDetailSummary(); onLayerChange();
    }
  });

  const allToggleBtn = el('button', {
    type: 'button',
    className: 'btn-xs btn-ghost',
    textContent: 'Todas',
    'aria-pressed': 'false',
    onClick: () => {
      showAllTasks = !showAllTasks;
      allToggleBtn.classList.toggle('is-active', showAllTasks);
      allToggleBtn.setAttribute('aria-pressed', String(showAllTasks));
      refreshTaskSelectors();
    }
  });
  const refreshTaskSelectors = () => { populateLinkSelect(); mcPicker.refresh(draftBlock.micro_cierres_ids || [], mcOptions()); };
  populateLinkSelect();

  const objText = el('input', {
    type: 'text', placeholder: 'Nota…', 'aria-label': 'Nota', value: draftBlock.objeto_texto || '',
    onInput: () => { draftBlock.objeto_texto = objText.value.trim() || null; updateDetailSummary(); onLayerChange(); }
  });

  const taskField = el('div', { className: 'field' }, [
    el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
      el('span', { className: 'micro-label', textContent: 'Tarea' }),
      allToggleBtn
    ]),
    linkSelect
  ]);

  const syncPrimaryTaskVisibility = () => {
    const hide = NO_PRIMARY_TASK_MODES.includes(draftBlock.eje_1_intencion);
    taskField.hidden = hide;
    if (hide) {
      clearPrimaryTaskIfRelaxMode(draftBlock);
      linkSelect.value = '';
    }
  };
  syncPrimaryTaskVisibility();

  const detailSub = makeSubsec('Detalle', [
    tagsPicker.element,
    taskField,
    mcPicker.element,
    el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Nota' }), objText])
  ], false);

  function updateDetailSummary() {
    const parts = [];
    if (draftBlock.objeto_ref_tipo === 'tarea' && draftBlock.objeto_ref_id) parts.push(resolveTaskShortLabel(draftBlock.objeto_ref_id, tasksCache));
    else if (draftBlock.objeto_ref_tipo === 'habito' && draftBlock.objeto_ref_id) {
      const h = habitsCfg.find((x) => x.id === draftBlock.objeto_ref_id);
      if (h) parts.push(`${h.icono} ${h.nombre}`);
    }
    if ((draftBlock.objeto_tags || []).length) parts.push(draftBlock.objeto_tags.slice(0, 2).join(', '));
    const mcN = (draftBlock.micro_cierres_ids || []).length;
    if (mcN) parts.push(`+${mcN} hecha${mcN > 1 ? 's' : ''}`);
    if (!parts.length && draftBlock.objeto_texto) parts.push(draftBlock.objeto_texto);
    detailSub.setSummary(parts.join(' · ') || '—');
  }

  const allowedCoacts = getAllowedCoactivities({ modo: draftBlock.eje_1_intencion, habito_id: draftBlock.habito_id }, getAllowedCoactivitiesCfg()).filter((ct) => COACTIVIDAD_TIPOS.includes(ct) && COACTIVIDAD_META[ct]);
  const coactPicker = createCompactMultiSelect({
    label: '', selectedIds: (draftBlock.coactividad_dispersion || []).map((c) => c.tipo),
    options: allowedCoacts.map((ct) => ({ id: ct, label: `${COACTIVIDAD_META[ct].icon} ${COACTIVIDAD_META[ct].label}` })),
    onToggle: (ct) => {
      const active = draftBlock.coactividad_dispersion || [];
      draftBlock.coactividad_dispersion = active.some((x) => x.tipo === ct) ? active.filter((x) => x.tipo !== ct) : [...active, { tipo: ct, pct_0_100: 25 }];
      renderCoact(); onLayerChange();
    }
  });

  const purityBadge = el('span', { className: 'subtext mono' });
  const distIn = el('input', {
    type: 'number', min: '0', max: '1440', step: '1', 'aria-label': 'Distracción (min)',
    value: String(Math.max(0, Math.round(Number(draftBlock.distraccion_m || 0)))),
    style: 'width:4.5rem;',
    onChange: () => {
      const dur = Math.max(5, draftBlock.fin_m - draftBlock.inicio_m);
      const dVal = Math.min(dur, Math.max(0, Math.round(Number(distIn.value) || 0)));
      draftBlock.distraccion_m = dVal;
      distIn.value = String(dVal);
      updateParallelSummary(); onLayerChange();
    }
  });
  const distRow = el('label', { className: 'row-actions', style: 'justify-content:space-between;' }, [
    el('span', { className: 'micro-label', textContent: 'Distracción (min)' }),
    el('span', { className: 'row-actions' }, [purityBadge, distIn])
  ]);
  const parallelSub = makeSubsec('Paralelo', [coactPicker.element, coactSlidersHost, distRow], false);
  const updatePurityBadge = (dur = Math.max(5, draftBlock.fin_m - draftBlock.inicio_m)) => {
    const pur = computeBlockFocusPurity(dur, draftBlock.distraccion_m || 0);
    purityBadge.textContent = `Pureza ${Math.round(pur.pureza_pct)}%`;
  };
  const updateParallelSummary = () => {
    const parts = (draftBlock.coactividad_dispersion || []).filter((c) => COACTIVIDAD_META[c.tipo]).map((c) => `${COACTIVIDAD_META[c.tipo].icon} ${Math.round(c.pct_0_100)}%`);
    if (Number(draftBlock.distraccion_m || 0) > 0) parts.push(`-${Math.round(draftBlock.distraccion_m)}m`);
    updatePurityBadge();
    parallelSub.setSummary(parts.join(' · ') || '—');
  };
  const renderCoact = () => {
    nlControls.length = 0;
    const curDur = Math.max(5, draftBlock.fin_m - draftBlock.inicio_m);
    const active = (draftBlock.coactividad_dispersion || []).filter((c) => COACTIVIDAD_META[c.tipo]);
    coactPicker.refresh(active.map((c) => c.tipo));
    setChildren(coactSlidersHost, active.map((c) => {
      const cm = COACTIVIDAD_META[c.tipo];
      const ctrl = createNonlinearPctSlider({
        label: cm.label, icon: cm.icon, pctValue: c.pct_0_100, durationM: curDur,
        onChange: (pct) => { c.pct_0_100 = pct; updateParallelSummary(); onLayerChange(); },
        onRemove: () => { draftBlock.coactividad_dispersion = draftBlock.coactividad_dispersion.filter((x) => x.tipo !== c.tipo); renderCoact(); onLayerChange(); }
      });
      nlControls.push(ctrl);
      return ctrl.element;
    }));
    updateParallelSummary();
  };

  let synth = initialSynth
    ? createEmotionalRecord({ ...initialSynth, metricas: { ...(initialSynth.metricas || {}) } })
    : createEmotionalRecord({ plantilla_id: 'sintesis_bloque', bloque_tiempo_id: draftBlock.id, franja: 'bloque', metricas: {} });
  const updateSynthSummary = () => {
    const parts = [];
    const bal = synth.metricas?.balance_m10_10;
    const pre = synth.metricas?.presencia_0_10;
    if (bal !== null && bal !== undefined) parts.push(`⚖️ ${Number(bal) > 0 ? '+' : ''}${Number(bal).toFixed(1)}`);
    if (pre !== null && pre !== undefined) parts.push(`🎯 ${Number(pre).toFixed(1)}`);
    if (!parts.length && synth.texto) parts.push(synth.texto);
    synthSub.setSummary(parts.join(' · ') || '—');
  };
  const patchSynth = (patch) => {
    synth = createEmotionalRecord({ ...synth, ...patch, metricas: patch.metricas ? { ...synth.metricas, ...patch.metricas } : synth.metricas });
    updateSynthSummary(); onSynthChange(synth);
  };
  const synthNote = el('input', {
    type: 'text', placeholder: 'Nota…', 'aria-label': 'Nota síntesis', value: synth.texto || '',
    onInput: () => patchSynth({ texto: synthNote.value.trim() || null })
  });
  const synthSub = makeSubsec('⚖️ Síntesis', [
    createFloatSlider({ label: '⚖️ Balance', min: -10, max: 10, bipolar: true, value: synth.metricas?.balance_m10_10 ?? null, leftLabel: '-10', midLabel: '0', rightLabel: '+10', onChange: (v) => patchSynth({ metricas: { balance_m10_10: v } }) }).element,
    createFloatSlider({ label: '🎯 Presencia', min: 0, max: 10, value: synth.metricas?.presencia_0_10 ?? null, leftLabel: '0', rightLabel: '10', onChange: (v) => patchSynth({ metricas: { presencia_0_10: v } }) }).element,
    synthNote
  ], initialSynthOpen, onSynthToggle);

  updateDetailSummary(); renderCoact(); updateSynthSummary();

  return {
    selectRow, detailSec: detailSub.element, parallelSec: parallelSub.element, synthSec: synthSub.element,
    updateDuration: (dur) => { nlControls.forEach((ctrl) => ctrl.updateDuration(dur)); updatePurityBadge(dur); },
    toggleSynth: () => synthSub.setOpen(!synthSub.isOpen()),
    isSynthOpen: () => synthSub.isOpen()
  };
}
