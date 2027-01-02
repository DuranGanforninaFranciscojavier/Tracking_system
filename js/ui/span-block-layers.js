/**
 * js/ui/span-block-layers.js — Capas adaptativas en Timeline para hitos-tramo (ducha, comer, cenar) (TS-15)
 */
import { COACTIVIDAD_TIPOS, EJE_2_COMPANIA, createEmotionalRecord } from '../schema.js';
import { COACTIVIDAD_META, EJE_2_META } from '../catalogs/axes-tags.js';
import { getAllowedCoactivities } from '../catalogs/config-files.js';
import { getSpanMilestoneDef } from '../catalogs/habits.js';
import { getAllowedCoactivitiesCfg } from '../store.js';
import { hasScreenCoactivity } from '../utils/span-milestones.js';
import { createCompactMultiSelect } from './compact-picker.js';
import { el, setChildren } from './dom.js';
import { createFloatSlider } from './float-slider.js';
import { createNonlinearPctSlider } from './nonlinear-slider.js';

function makeSubsec(label, bodyNodes, initialOpen = false, onToggle = () => {}) {
  let open = Boolean(initialOpen);
  const summaryEl = el('span', { className: 'subsec-summary' });
  const caretEl = el('span', { className: 'subsec-caret' });
  const bodyEl = el('div', { className: 'subsec-body', hidden: !open }, bodyNodes);
  const btn = el('button', {
    type: 'button', className: 'subsec-toggle', 'aria-expanded': String(open),
    onClick: () => setOpen(!open)
  }, [el('span', { textContent: label }), el('span', { className: 'subsec-right' }, [summaryEl, caretEl])]);
  const paintHead = () => { caretEl.textContent = open ? '▾' : '▸'; btn.setAttribute('aria-expanded', String(open)); bodyEl.hidden = !open; };
  const setOpen = (next) => { open = Boolean(next); paintHead(); onToggle(open); };
  paintHead();
  return { element: el('div', { className: 'subsec-box' }, [btn, bodyEl]), setSummary: (txt) => { summaryEl.textContent = txt || '—'; }, isOpen: () => open, setOpen };
}

/**
 * Construye las capas adaptativas para bloques de hito-tramo (sin Tarea, Hechas de paso ni tags genéricos).
 * @param {object} draftBlock
 * @param {object} opts
 */
export function buildSpanBlockLayers(draftBlock, opts) {
  const {
    day = null, habitsCfg = [], initialSynth = null, initialSynthOpen = false,
    onLayerChange, onVisualMetaChange, onSynthChange = () => {}, onSynthToggle = () => {}
  } = opts;
  const spanId = draftBlock.objeto_ref_id;
  const spanDef = getSpanMilestoneDef(spanId, habitsCfg);
  const nlControls = [];
  let habitPatch = null;

  if (!spanDef.admite_coactividad) draftBlock.coactividad_dispersion = [];

  const selectRow = el('div', { className: 'form-grid-2' }, [
    el('div', { className: 'field' }, [
      el('span', { className: 'micro-label', textContent: 'Hábito base' }),
      el('div', { className: 'pill', textContent: `${spanDef.icon} ${spanDef.label} · Cuidado` })
    ])
  ]);
  if (spanDef.editable_compania) {
    const e2Sel = el('select', { 'aria-label': 'Compañía' }, EJE_2_COMPANIA.map((e2) => el('option', { value: e2, textContent: `${EJE_2_META[e2].icon} ${EJE_2_META[e2].label}` })));
    e2Sel.value = draftBlock.eje_2_compania || 'solo';
    e2Sel.addEventListener('change', () => { draftBlock.eje_2_compania = e2Sel.value; onVisualMetaChange(); onLayerChange(); });
    selectRow.append(el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Compañía' }), e2Sel]));
  }

  const objText = el('input', {
    type: 'text', placeholder: 'Nota…', 'aria-label': 'Nota', value: draftBlock.objeto_texto || '',
    onInput: () => { draftBlock.objeto_texto = objText.value.trim() || null; updateDetailSummary(); onLayerChange(); }
  });

  const detailNodes = [];
  let updateMealPill = () => {};
  let duchaState = null;

  if (spanId === 'ducha') {
    const prevReg = day?.registros_habito?.ducha || { habito_id: 'ducha', estado: 'cumplido', metadatos: {} };
    duchaState = {
      estado: prevReg.estado || 'cumplido',
      momento: prevReg.metadatos?.momento || null,
      fria_pct: prevReg.metadatos?.fria_pct ?? null
    };
    const commitDuchaDraft = () => {
      habitPatch = {
        ducha: {
          ...prevReg, habito_id: 'ducha', estado: duchaState.estado,
          metadatos: { ...(prevReg.metadatos || {}), momento: duchaState.momento, fria_pct: duchaState.fria_pct },
          bloque_id: draftBlock.id, updated_at_iso: new Date().toISOString()
        }
      };
      updateDetailSummary(); onLayerChange();
    };
    const momRow = el('div', { className: 'chip-row' });
    const renderMomChips = () => setChildren(momRow, [
      ['', 'Auto'], ['antes_comer', 'Antes comer'], ['tarde_noche', 'Tarde/noche'], ['sin_ducha', 'Sin ducha']
    ].map(([m, lbl]) => {
      const sel = m === '' ? !duchaState.momento : duchaState.momento === m;
      return el('button', {
        type: 'button', className: `chip${sel ? ' is-selected' : ''}`, textContent: lbl,
        onClick: () => {
          duchaState.momento = m || null;
          duchaState.estado = m === 'sin_ducha' ? 'fallado' : 'cumplido';
          renderMomChips(); commitDuchaDraft();
        }
      });
    }));
    renderMomChips();
    detailNodes.push(
      el('span', { className: 'micro-label', textContent: 'Momento' }), momRow,
      createFloatSlider({
        label: '❄️ Fría', min: 0, max: 100, step: 1, unit: '%', accentVar: '--eje-foco',
        value: duchaState.fria_pct, leftLabel: '0%', rightLabel: '100%',
        onChange: (v) => { duchaState.fria_pct = v; commitDuchaDraft(); }
      }).element
    );
  } else {
    const habId = spanDef.restriction_habit_id;
    const prevReg = day?.registros_habito?.[habId] || { habito_id: habId, estado: null, metadatos: {} };
    let manualEstado = prevReg.estado || null;
    const statusPill = el('span', { className: 'pill' });
    const btnsHost = el('div', { className: 'row-actions' });
    const renderNoPhone = () => {
      const forcedScreen = hasScreenCoactivity(draftBlock);
      const eff = forcedScreen ? 'fallado' : (manualEstado || 'cumplido');
      statusPill.className = `pill${eff === 'cumplido' ? ' pill-ok' : (eff === 'fallado' ? ' pill-danger' : '')}`;
      statusPill.textContent = forcedScreen ? '✗ Pantalla' : (eff === 'cumplido' ? '✓ Sin móvil' : (eff === 'fallado' ? '✗ Con móvil' : 'N/A'));
      setChildren(btnsHost, [['', 'Auto'], ['cumplido', '✓ Sí'], ['fallado', '✗ No'], ['na', 'N/A']].map(([st, lbl]) => el('button', {
        type: 'button', className: `btn-xs${(manualEstado || '') === st ? ' is-active' : ''}`, textContent: lbl,
        onClick: () => {
          manualEstado = st || null;
          habitPatch = { [habId]: { habito_id: habId, estado: manualEstado, metadatos: {}, bloque_id: draftBlock.id, updated_at_iso: new Date().toISOString() } };
          renderNoPhone(); updateDetailSummary(); onLayerChange();
        }
      })));
    };
    updateMealPill = renderNoPhone;
    renderNoPhone();
    detailNodes.push(el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [el('div', { className: 'row-actions' }, [el('span', { className: 'micro-label', textContent: '📵 Sin móvil' }), statusPill]), btnsHost]));
  }
  detailNodes.push(el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Nota' }), objText]));
  const detailSub = makeSubsec('Detalle', detailNodes, true);

  function updateDetailSummary() {
    if (spanId === 'ducha') {
      const parts = [];
      if (duchaState.fria_pct !== null) parts.push(`❄️ ${Math.round(duchaState.fria_pct)}%`);
      parts.push(duchaState.momento || 'auto');
      detailSub.setSummary(parts.join(' · '));
    } else {
      detailSub.setSummary(hasScreenCoactivity(draftBlock) ? '✗ Pantalla' : '📵');
    }
  }

  let parallelSub = null;
  if (spanDef.admite_coactividad) {
    const allowedCoacts = getAllowedCoactivities({ habito_id: spanDef.id, modo: 'cuidado' }, getAllowedCoactivitiesCfg()).filter((ct) => COACTIVIDAD_TIPOS.includes(ct) && COACTIVIDAD_META[ct]);
    const coactSlidersHost = el('div', { className: 'field' });
    const coactPicker = createCompactMultiSelect({
      label: '', selectedIds: (draftBlock.coactividad_dispersion || []).map((c) => c.tipo),
      options: allowedCoacts.map((ct) => ({ id: ct, label: `${COACTIVIDAD_META[ct].icon} ${COACTIVIDAD_META[ct].label}` })),
      onToggle: (ct) => {
        const active = draftBlock.coactividad_dispersion || [];
        draftBlock.coactividad_dispersion = active.some((x) => x.tipo === ct) ? active.filter((x) => x.tipo !== ct) : [...active, { tipo: ct, pct_0_100: 25 }];
        renderCoact(); updateMealPill(); updateDetailSummary(); onLayerChange();
      }
    });
    parallelSub = makeSubsec('Paralelo', [coactPicker.element, coactSlidersHost], false);
    const updateParallelSummary = () => parallelSub.setSummary((draftBlock.coactividad_dispersion || []).filter((c) => COACTIVIDAD_META[c.tipo]).map((c) => `${COACTIVIDAD_META[c.tipo].icon} ${Math.round(c.pct_0_100)}%`).join(' · ') || '—');
    const renderCoact = () => {
      nlControls.length = 0;
      const curDur = Math.max(5, draftBlock.fin_m - draftBlock.inicio_m);
      const active = (draftBlock.coactividad_dispersion || []).filter((c) => COACTIVIDAD_META[c.tipo]);
      coactPicker.refresh(active.map((c) => c.tipo));
      setChildren(coactSlidersHost, active.map((c) => {
        const cm = COACTIVIDAD_META[c.tipo];
        const ctrl = createNonlinearPctSlider({
          label: cm.label, icon: cm.icon, pctValue: c.pct_0_100, durationM: curDur,
          onChange: (pct) => { c.pct_0_100 = pct; updateParallelSummary(); updateMealPill(); onLayerChange(); },
          onRemove: () => { draftBlock.coactividad_dispersion = draftBlock.coactividad_dispersion.filter((x) => x.tipo !== c.tipo); renderCoact(); updateMealPill(); updateDetailSummary(); onLayerChange(); }
        });
        nlControls.push(ctrl);
        return ctrl.element;
      }));
      updateParallelSummary();
    };
    renderCoact();
  }

  let synth = initialSynth
    ? createEmotionalRecord({ ...initialSynth, metricas: { ...(initialSynth.metricas || {}) } })
    : createEmotionalRecord({ plantilla_id: 'sintesis_bloque', bloque_tiempo_id: draftBlock.id, franja: 'bloque', metricas: {} });
  const updateSynthSummary = () => {
    const parts = [];
    const bal = synth.metricas?.balance_m10_10, pre = synth.metricas?.presencia_0_10;
    if (bal !== null && bal !== undefined) parts.push(`⚖️ ${Number(bal) > 0 ? '+' : ''}${Number(bal).toFixed(1)}`);
    if (pre !== null && pre !== undefined) parts.push(`🎯 ${Number(pre).toFixed(1)}`);
    if (!parts.length && synth.texto) parts.push(synth.texto);
    synthSub.setSummary(parts.join(' · ') || '—');
  };
  const patchSynth = (patch) => { synth = createEmotionalRecord({ ...synth, ...patch, metricas: patch.metricas ? { ...synth.metricas, ...patch.metricas } : synth.metricas }); updateSynthSummary(); onSynthChange(synth); };
  const synthNote = el('input', { type: 'text', placeholder: 'Nota…', 'aria-label': 'Nota síntesis', value: synth.texto || '', onInput: () => patchSynth({ texto: synthNote.value.trim() || null }) });
  const synthSub = makeSubsec('⚖️ Síntesis', [
    createFloatSlider({ label: '⚖️ Balance', min: -10, max: 10, bipolar: true, value: synth.metricas?.balance_m10_10 ?? null, leftLabel: '-10', midLabel: '0', rightLabel: '+10', onChange: (v) => patchSynth({ metricas: { balance_m10_10: v } }) }).element,
    createFloatSlider({ label: '🎯 Presencia', min: 0, max: 10, value: synth.metricas?.presencia_0_10 ?? null, leftLabel: '0', rightLabel: '10', onChange: (v) => patchSynth({ metricas: { presencia_0_10: v } }) }).element,
    synthNote
  ], initialSynthOpen, onSynthToggle);

  updateDetailSummary(); updateSynthSummary();

  return {
    selectRow, detailSec: detailSub.element, parallelSec: parallelSub ? parallelSub.element : null, synthSec: synthSub.element,
    updateDuration: (dur) => nlControls.forEach((ctrl) => ctrl.updateDuration(dur)),
    toggleSynth: () => synthSub.setOpen(!synthSub.isOpen()),
    isSynthOpen: () => synthSub.isOpen(),
    getHabitPatch: () => habitPatch
  };
}
