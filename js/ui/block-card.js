/**
 * js/ui/block-card.js — Tarjeta editable de BloqueTiempo (4 capas + síntesis)
 */
import {
  COACTIVIDAD_TIPOS,
  EJE_1_INTENCION,
  EJE_2_COMPANIA,
  createEmotionalRecord,
  splitTimeBlockAtMidpoint
} from '../schema.js';
import { COACTIVIDAD_META, EJE_1_META, EJE_2_META, getSuggestedObjectTags } from '../catalogs/axes-tags.js';
import { isHabitLinkable } from '../catalogs/habits.js';
import { el } from './dom.js';
import { createDualTimeRange } from './dual-range.js';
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
 * Construye una tarjeta interactiva de bloque con edición continua sin perder foco.
 * @param {object} block
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function createBlockCardElement(block, ctx) {
  const {
    day,
    tasksCache = [],
    habitsCfg = [],
    openSynthSet,
    onMutateContinuous,
    onMutateStructural
  } = ctx;

  const meta1 = EJE_1_META[block.eje_1_intencion] || EJE_1_META.gestion;
  const meta2 = EJE_2_META[block.eje_2_compania] || EJE_2_META.solo;
  const nlControls = [];
  const card = el('article', {
    className: 'block-card',
    style: `--mode-color: var(${meta1.tokenVar});`,
    dataset: { blockId: block.id }
  });

  const existingSynth = (day.registros_emocionales || []).find(
    (r) => r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === block.id
  );
  const showSynth = openSynthSet.has(block.id);

  // Rango horario doble punto + inputs manuales HH:MM
  const dualRange = createDualTimeRange({
    inicioM: block.inicio_m,
    finM: block.fin_m,
    minM: ctx.axisMinM ?? 300,
    maxM: ctx.axisMaxM ?? 1740,
    colorVar: meta1.tokenVar,
    onChange: (startM, endM) => {
      block.inicio_m = startM;
      block.fin_m = endM;
      const dur = Math.max(5, endM - startM);
      nlControls.forEach((ctrl) => ctrl.updateDuration(dur));
      onMutateContinuous();
    }
  });

  // Cabecera
  const header = el('div', { className: 'card-header' }, [
    el('div', { className: 'row-actions' }, [
      el('span', { className: 'pill', style: `border-color: var(${meta1.tokenVar}); color: var(${meta1.tokenVar});`, textContent: meta1.label }),
      el('span', { className: 'contract-meta', textContent: `${meta2.icon} ${meta2.label}` }),
      block.origen === 'exceso_tope' ? el('span', { className: 'pill pill-danger', textContent: 'Exceso tope' }) : null
    ]),
    el('div', { className: 'row-actions' }, [
      el('button', {
        type: 'button',
        className: `btn-xs${existingSynth ? ' is-active' : ' btn-ghost'}`,
        textContent: '📊 Síntesis',
        onClick: () => {
          if (openSynthSet.has(block.id)) openSynthSet.delete(block.id);
          else openSynthSet.add(block.id);
          onMutateStructural();
        }
      }),
      el('button', {
        type: 'button',
        className: 'btn-xs btn-ghost',
        title: 'Dividir bloque a la mitad',
        textContent: '✂️ Dividir',
        disabled: (block.fin_m - block.inicio_m) < 10,
        onClick: () => {
          const idx = day.bloques_tiempo.findIndex((b) => b.id === block.id);
          if (idx < 0) return;
          const parts = splitTimeBlockAtMidpoint(block);
          day.bloques_tiempo.splice(idx, 1, ...parts);
          onMutateStructural();
        }
      }),
      el('button', {
        type: 'button',
        className: 'btn-xs btn-danger',
        title: 'Eliminar bloque',
        textContent: '🗑️',
        onClick: () => {
          day.bloques_tiempo = day.bloques_tiempo.filter((b) => b.id !== block.id);
          day.registros_emocionales = (day.registros_emocionales || []).filter(
            (r) => !(r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === block.id)
          );
          Object.values(day.registros_habito || {}).forEach((r) => {
            if (r && r.bloque_id === block.id) r.bloque_id = null;
          });
          openSynthSet.delete(block.id);
          onMutateStructural();
        }
      })
    ])
  ]);

  // Capa 1 — Intención excluyente
  const capa1 = el('div', { className: 'layer-section' }, [
    el('span', { className: 'micro-label', textContent: 'Capa 1 · Intención (excluyente)' }),
    el('div', { className: 'chip-row' }, EJE_1_INTENCION.map((e1) =>
      el('button', {
        type: 'button',
        className: `chip${block.eje_1_intencion === e1 ? ' is-selected' : ''}`,
        textContent: EJE_1_META[e1].label,
        onClick: () => { block.eje_1_intencion = e1; onMutateStructural(); }
      })
    ))
  ]);

  // Capa 2 — Compañía ortogonal
  const capa2 = el('div', { className: 'layer-section' }, [
    el('span', { className: 'micro-label', textContent: 'Capa 2 · Compañía (ortogonal)' }),
    el('div', { className: 'chip-row' }, EJE_2_COMPANIA.map((e2) =>
      el('button', {
        type: 'button',
        className: `chip${block.eje_2_compania === e2 ? ' is-selected' : ''}`,
        textContent: `${EJE_2_META[e2].icon} ${EJE_2_META[e2].label}`,
        onClick: () => { block.eje_2_compania = e2; onMutateStructural(); }
      })
    ))
  ]);

  // Capa 3 — Objeto, chips contextuales y micro-cierres
  const linkSelect = el('select', { 'aria-label': 'Vincular tarea o hábito' }, [
    el('option', { value: '', textContent: 'Sin vínculo principal (opcional)' }),
    ...tasksCache.filter((t) => ['hoy', 'semana', 'inbox'].includes(t.estado)).slice(0, 20).map((t) =>
      el('option', { value: `tarea:${t.id}`, textContent: `📌 ${t.id} · ${t.titulo}` })
    ),
    ...habitsCfg.filter((h) => h.estado_vida === 'activo' && isHabitLinkable(h)).map((h) =>
      el('option', { value: `habito:${h.id}`, textContent: `${h.icono} ${h.nombre}` })
    )
  ]);
  const curLinkVal = block.objeto_ref_tipo && block.objeto_ref_id ? `${block.objeto_ref_tipo}:${block.objeto_ref_id}` : '';
  if (curLinkVal && !Array.from(linkSelect.options).some((o) => o.value === curLinkVal)) {
    linkSelect.append(el('option', { value: curLinkVal, textContent: `🔗 ${block.objeto_ref_id}` }));
  }
  linkSelect.value = curLinkVal;
  linkSelect.addEventListener('change', () => { syncPrimaryLink(block, linkSelect.value); onMutateContinuous(); });

  const suggested = getSuggestedObjectTags(block.eje_1_intencion, block.eje_2_compania);
  const allTags = [...new Set([...suggested, ...(block.objeto_tags || [])])];
  const objText = el('input', {
    type: 'text',
    placeholder: 'Detalle breve opcional…',
    value: block.objeto_texto || '',
    onInput: () => { block.objeto_texto = objText.value.trim() || null; onMutateContinuous(); }
  });

  const mcInput = el('input', { type: 'text', placeholder: 'P-XXX', style: 'width:5.2rem;' });
  const addMc = () => {
    const clean = mcInput.value.trim().toUpperCase();
    if (!clean) return;
    block.micro_cierres_ids = [...new Set([...(block.micro_cierres_ids || []), clean])];
    onMutateStructural();
  };

  const capa3 = el('div', { className: 'layer-section' }, [
    el('span', { className: 'micro-label', textContent: 'Capa 3 · Objeto y micro-cierres (opcional)' }),
    linkSelect,
    el('div', { className: 'chip-row' }, allTags.map((tag) => {
      const on = (block.objeto_tags || []).includes(tag);
      return el('button', {
        type: 'button',
        className: `chip${on ? ' is-selected' : ''}`,
        textContent: tag,
        onClick: () => {
          block.objeto_tags = on ? block.objeto_tags.filter((x) => x !== tag) : [...(block.objeto_tags || []), tag];
          onMutateStructural();
        }
      });
    })),
    objText,
    el('div', { className: 'row-actions' }, [
      el('span', { className: 'subtext', textContent: 'Micro-cierres:' }),
      ...(block.micro_cierres_ids || []).map((id) => el('button', {
        type: 'button',
        className: 'chip is-selected',
        textContent: `${id} ×`,
        onClick: () => { block.micro_cierres_ids = block.micro_cierres_ids.filter((x) => x !== id); onMutateStructural(); }
      })),
      mcInput,
      el('button', { type: 'button', className: 'btn-xs', textContent: '➕', onClick: addMc })
    ])
  ]);

  // Capa 4 — Coactividades no lineales
  const curDur = Math.max(5, block.fin_m - block.inicio_m);
  const activeCoacts = block.coactividad_dispersion || [];
  const coactNodes = activeCoacts.map((c) => {
    const cm = COACTIVIDAD_META[c.tipo];
    const ctrl = createNonlinearPctSlider({
      label: cm.label,
      icon: cm.icon,
      pctValue: c.pct_0_100,
      durationM: curDur,
      onChange: (pct) => { c.pct_0_100 = pct; onMutateContinuous(); },
      onRemove: () => { block.coactividad_dispersion = block.coactividad_dispersion.filter((x) => x.tipo !== c.tipo); onMutateStructural(); }
    });
    nlControls.push(ctrl);
    return ctrl.element;
  });

  const capa4 = el('div', { className: 'layer-section' }, [
    el('span', { className: 'micro-label', textContent: 'Capa 4 · Coactividad / dispersión (curva 5–25%)' }),
    el('div', { className: 'chip-row' }, COACTIVIDAD_TIPOS.map((ct) => {
      const exists = activeCoacts.some((x) => x.tipo === ct);
      return el('button', {
        type: 'button',
        className: `chip${exists ? ' is-selected' : ''}`,
        textContent: `${COACTIVIDAD_META[ct].icon} ${COACTIVIDAD_META[ct].label}`,
        onClick: () => {
          block.coactividad_dispersion = exists
            ? activeCoacts.filter((x) => x.tipo !== ct)
            : [...activeCoacts, { tipo: ct, pct_0_100: 25 }];
          onMutateStructural();
        }
      });
    })),
    ...coactNodes
  ]);

  // Cajón plegable de Síntesis de bloque (blindado)
  let synthDrawer = null;
  if (showSynth) {
    const upsertSynth = (patch) => {
      const list = [...(day.registros_emocionales || [])];
      const idx = list.findIndex((r) => r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === block.id);
      const base = idx >= 0 ? list[idx] : { plantilla_id: 'sintesis_bloque', bloque_tiempo_id: block.id, franja: 'bloque', metricas: {} };
      const next = createEmotionalRecord({ ...base, ...patch, metricas: patch.metricas ? { ...base.metricas, ...patch.metricas } : base.metricas });
      if (idx >= 0) list[idx] = next; else list.push(next);
      day.registros_emocionales = list;
      onMutateContinuous();
    };
    const synthNote = el('input', {
      type: 'text', placeholder: 'Síntesis rápida del tramo (opcional)…', value: existingSynth?.texto || '',
      onInput: () => upsertSynth({ texto: synthNote.value.trim() || null })
    });
    synthDrawer = el('div', { className: 'block-synthesis-drawer' }, [
      el('span', { className: 'micro-label', textContent: '📊 Síntesis de bloque (descriptivo, blindado)' }),
      createFloatSlider({ label: 'Balance del bloque', min: -10, max: 10, bipolar: true, value: existingSynth?.metricas?.balance_m10_10 ?? null, leftLabel: '-10', midLabel: '0', rightLabel: '+10', onChange: (v) => upsertSynth({ metricas: { balance_m10_10: v } }) }).element,
      createFloatSlider({ label: 'Presencia / aprovechamiento', min: 0, max: 10, value: existingSynth?.metricas?.presencia_0_10 ?? null, leftLabel: '0', rightLabel: '10', onChange: (v) => upsertSynth({ metricas: { presencia_0_10: v } }) }).element,
      synthNote
    ]);
  }

  card.append(...[header, dualRange.element, capa1, capa2, capa3, capa4, synthDrawer].filter(Boolean));
  return card;
}
