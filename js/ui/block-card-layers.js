/**
 * js/ui/block-card-layers.js — Capas 1–4 y cajón de síntesis para draftBlock
 */
import {
  COACTIVIDAD_TIPOS,
  EJE_1_INTENCION,
  EJE_2_COMPANIA,
  createEmotionalRecord
} from '../schema.js';
import { COACTIVIDAD_META, EJE_1_META, EJE_2_META, getSuggestedObjectTags } from '../catalogs/axes-tags.js';
import { isHabitLinkable } from '../catalogs/habits.js';
import { el, setChildren } from './dom.js';
import { createFloatSlider } from './float-slider.js';
import { createNonlinearPctSlider } from './nonlinear-slider.js';

function syncPrimaryLink(block, value) {
  if (!value) {
    block.objeto_ref_tipo = null;
    block.objeto_ref_id = null;
    block.vinculos = [];
    return;
  }
  const [tipo, ...rest] = String(value).split(':');
  const refId = rest.join(':');
  if ((tipo === 'tarea' || tipo === 'habito') && refId) {
    block.objeto_ref_tipo = tipo;
    block.objeto_ref_id = refId;
    block.vinculos = [{ tipo, ref_id: refId }];
  }
}

/**
 * Construye las 4 capas editables operando en sitio sobre draftBlock sin perder foco.
 * @param {object} draftBlock
 * @param {{ tasksCache?: object[], habitsCfg?: object[], onLayerChange: () => void, onVisualMetaChange: () => void }} opts
 * @returns {{ nodes: HTMLElement[], updateDuration: (dur: number) => void }}
 */
export function buildBlockLayers(draftBlock, { tasksCache = [], habitsCfg = [], onLayerChange, onVisualMetaChange }) {
  const nlControls = [];
  const e1Row = el('div', { className: 'chip-row' });
  const e2Row = el('div', { className: 'chip-row' });
  const tagsRow = el('div', { className: 'chip-row' });
  const mcRow = el('div', { className: 'row-actions' });
  const coactChipsRow = el('div', { className: 'chip-row' });
  const coactSlidersHost = el('div', { className: 'field' });

  const renderTags = () => {
    const suggested = getSuggestedObjectTags(draftBlock.eje_1_intencion, draftBlock.eje_2_compania);
    const allTags = [...new Set([...suggested, ...(draftBlock.objeto_tags || [])])];
    setChildren(tagsRow, allTags.map((tag) => {
      const on = (draftBlock.objeto_tags || []).includes(tag);
      return el('button', {
        type: 'button',
        className: `chip${on ? ' is-selected' : ''}`,
        textContent: tag,
        onClick: () => {
          draftBlock.objeto_tags = on
            ? draftBlock.objeto_tags.filter((x) => x !== tag)
            : [...(draftBlock.objeto_tags || []), tag];
          renderTags();
          onLayerChange();
        }
      });
    }));
  };

  const renderE1 = () => setChildren(e1Row, EJE_1_INTENCION.map((e1) => el('button', {
    type: 'button',
    className: `chip${draftBlock.eje_1_intencion === e1 ? ' is-selected' : ''}`,
    textContent: EJE_1_META[e1].label,
    onClick: () => {
      draftBlock.eje_1_intencion = e1;
      renderE1();
      renderTags();
      onVisualMetaChange();
      onLayerChange();
    }
  })));

  const renderE2 = () => setChildren(e2Row, EJE_2_COMPANIA.map((e2) => el('button', {
    type: 'button',
    className: `chip${draftBlock.eje_2_compania === e2 ? ' is-selected' : ''}`,
    textContent: `${EJE_2_META[e2].icon} ${EJE_2_META[e2].label}`,
    onClick: () => {
      draftBlock.eje_2_compania = e2;
      renderE2();
      renderTags();
      onVisualMetaChange();
      onLayerChange();
    }
  })));

  const linkSelect = el('select', { 'aria-label': 'Vincular tarea o hábito' }, [
    el('option', { value: '', textContent: 'Sin vínculo principal (opcional)' }),
    ...tasksCache.filter((t) => ['hoy', 'semana', 'inbox'].includes(t.estado)).slice(0, 20).map((t) =>
      el('option', { value: `tarea:${t.id}`, textContent: `📌 ${t.id} · ${t.titulo}` })
    ),
    ...habitsCfg.filter((h) => h.estado_vida === 'activo' && isHabitLinkable(h)).map((h) =>
      el('option', { value: `habito:${h.id}`, textContent: `${h.icono} ${h.nombre}` })
    )
  ]);
  const curLinkVal = draftBlock.objeto_ref_tipo && draftBlock.objeto_ref_id ? `${draftBlock.objeto_ref_tipo}:${draftBlock.objeto_ref_id}` : '';
  if (curLinkVal && !Array.from(linkSelect.options).some((o) => o.value === curLinkVal)) {
    linkSelect.append(el('option', { value: curLinkVal, textContent: `🔗 ${draftBlock.objeto_ref_id}` }));
  }
  linkSelect.value = curLinkVal;
  linkSelect.addEventListener('change', () => { syncPrimaryLink(draftBlock, linkSelect.value); onLayerChange(); });

  const objText = el('input', {
    type: 'text',
    placeholder: 'Detalle breve opcional…',
    value: draftBlock.objeto_texto || '',
    onInput: () => { draftBlock.objeto_texto = objText.value.trim() || null; onLayerChange(); }
  });

  const mcInput = el('input', { type: 'text', placeholder: 'P-XXX', style: 'width:5.2rem;' });
  const renderMc = () => setChildren(mcRow, [
    el('span', { className: 'subtext', textContent: 'Micro-cierres:' }),
    ...(draftBlock.micro_cierres_ids || []).map((id) => el('button', {
      type: 'button',
      className: 'chip is-selected',
      textContent: `${id} ×`,
      onClick: () => {
        draftBlock.micro_cierres_ids = draftBlock.micro_cierres_ids.filter((x) => x !== id);
        renderMc();
        onLayerChange();
      }
    })),
    mcInput,
    el('button', {
      type: 'button',
      className: 'btn-xs',
      textContent: '➕',
      onClick: () => {
        const clean = mcInput.value.trim().toUpperCase();
        if (!clean) return;
        draftBlock.micro_cierres_ids = [...new Set([...(draftBlock.micro_cierres_ids || []), clean])];
        mcInput.value = '';
        renderMc();
        onLayerChange();
      }
    })
  ]);

  const renderCoact = () => {
    nlControls.length = 0;
    const curDur = Math.max(5, draftBlock.fin_m - draftBlock.inicio_m);
    const active = draftBlock.coactividad_dispersion || [];
    setChildren(coactChipsRow, COACTIVIDAD_TIPOS.map((ct) => {
      const exists = active.some((x) => x.tipo === ct);
      return el('button', {
        type: 'button',
        className: `chip${exists ? ' is-selected' : ''}`,
        textContent: `${COACTIVIDAD_META[ct].icon} ${COACTIVIDAD_META[ct].label}`,
        onClick: () => {
          draftBlock.coactividad_dispersion = exists
            ? active.filter((x) => x.tipo !== ct)
            : [...active, { tipo: ct, pct_0_100: 25 }];
          renderCoact();
          onLayerChange();
        }
      });
    }));
    const sliderEls = active.map((c) => {
      const cm = COACTIVIDAD_META[c.tipo];
      const ctrl = createNonlinearPctSlider({
        label: cm.label, icon: cm.icon, pctValue: c.pct_0_100, durationM: curDur,
        onChange: (pct) => { c.pct_0_100 = pct; onLayerChange(); },
        onRemove: () => {
          draftBlock.coactividad_dispersion = draftBlock.coactividad_dispersion.filter((x) => x.tipo !== c.tipo);
          renderCoact();
          onLayerChange();
        }
      });
      nlControls.push(ctrl);
      return ctrl.element;
    });
    setChildren(coactSlidersHost, sliderEls);
  };

  renderE1(); renderE2(); renderTags(); renderMc(); renderCoact();

  const nodes = [
    el('div', { className: 'layer-section' }, [el('span', { className: 'micro-label', textContent: 'Capa 1 · Intención (excluyente)' }), e1Row]),
    el('div', { className: 'layer-section' }, [el('span', { className: 'micro-label', textContent: 'Capa 2 · Compañía (ortogonal)' }), e2Row]),
    el('div', { className: 'layer-section' }, [el('span', { className: 'micro-label', textContent: 'Capa 3 · Objeto y micro-cierres (opcional)' }), linkSelect, tagsRow, objText, mcRow]),
    el('div', { className: 'layer-section' }, [el('span', { className: 'micro-label', textContent: 'Capa 4 · Coactividad / dispersión (curva 5–25%)' }), coactChipsRow, coactSlidersHost])
  ];

  return {
    nodes,
    updateDuration: (dur) => nlControls.forEach((ctrl) => ctrl.updateDuration(dur))
  };
}

/**
 * Construye el cajón de síntesis descriptiva (blindada) mutando el borrador local.
 * @param {object} blockId
 * @param {object|null} initialSynth
 * @param {(nextSynth: object) => void} onSynthChange
 * @returns {HTMLElement}
 */
export function buildBlockSynthDrawer(blockId, initialSynth, onSynthChange) {
  let synth = initialSynth
    ? createEmotionalRecord({ ...initialSynth, metricas: { ...(initialSynth.metricas || {}) } })
    : createEmotionalRecord({ plantilla_id: 'sintesis_bloque', bloque_tiempo_id: blockId, franja: 'bloque', metricas: {} });

  const update = (patch) => {
    synth = createEmotionalRecord({
      ...synth,
      ...patch,
      metricas: patch.metricas ? { ...synth.metricas, ...patch.metricas } : synth.metricas
    });
    onSynthChange(synth);
  };
  const synthNote = el('input', {
    type: 'text',
    placeholder: 'Síntesis rápida del tramo (opcional)…',
    value: synth.texto || '',
    onInput: () => update({ texto: synthNote.value.trim() || null })
  });
  return el('div', { className: 'block-synthesis-drawer' }, [
    el('span', { className: 'micro-label', textContent: '📊 Síntesis de bloque (descriptivo, blindado)' }),
    createFloatSlider({
      label: 'Balance del bloque', min: -10, max: 10, bipolar: true,
      value: synth.metricas?.balance_m10_10 ?? null, leftLabel: '-10', midLabel: '0', rightLabel: '+10',
      onChange: (v) => update({ metricas: { balance_m10_10: v } })
    }).element,
    createFloatSlider({
      label: 'Presencia / aprovechamiento', min: 0, max: 10,
      value: synth.metricas?.presencia_0_10 ?? null, leftLabel: '0', rightLabel: '10',
      onChange: (v) => update({ metricas: { presencia_0_10: v } })
    }).element,
    synthNote
  ]);
}
