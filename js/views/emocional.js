/**
 * js/views/emocional.js — Vista 3: Registro emocional unificado iniciando en Nota libre
 */
import { createEmotionalRecord } from '../schema.js';
import { DEFAULT_TEMPLATES_CATALOG, EMOTION_ICONS, getTemplateById } from '../catalogs/templates.js';
import { ensureDayRecord, getActiveDateIso, getTemplatesCfg, saveDayPatch } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { inferDaySegment } from '../utils/time.js';
import { el, setChildren, showToast } from '../ui/dom.js';
import { buildEmotionGrid, buildFactorSelector } from '../ui/emotion-editor.js';
import { createFloatSlider } from '../ui/float-slider.js';

export const viewMeta = Object.freeze({
  id: 'emocional',
  title: 'Emocional',
  subtitle: 'Notas'
});

const FRANJAS = ['manana', 'trabajo', 'sobremesa', 'tarde', 'noche'];

function newDraftFor(tplId, templatesCfg, existing = null) {
  const tpl = getTemplateById(tplId, templatesCfg);
  if (existing) {
    return {
      id: existing.id, plantilla_id: existing.plantilla_id, bloque_tiempo_id: existing.bloque_tiempo_id || null,
      franja: existing.franja || inferDaySegment(), metricas: { ...(existing.metricas || {}) },
      emociones: [...(existing.emociones || [])], factores: [...(existing.factores || [])],
      positivo: existing.positivo || '', texto: existing.texto || ''
    };
  }
  const defFranja = tpl.id === 'cierre_laboral' ? 'trabajo'
    : (tpl.id === 'cierre_nocturno' ? 'noche' : (tpl.id === 'recepcion_hogar' ? 'sobremesa' : inferDaySegment()));
  return {
    id: null, plantilla_id: tpl.id, bloque_tiempo_id: null, franja: defFranja,
    metricas: {}, emociones: [], factores: [], positivo: '', texto: ''
  };
}

function sliderAnchors(s) {
  if (s.key === 'energia_m10_10' || s.key === 'lab_energia_m10_10') {
    return { leftLabel: '-10', midLabel: '0', rightLabel: '+10' };
  }
  if (s.key === 'valencia_m10_10') {
    return { leftLabel: '-10', midLabel: '0', rightLabel: '+10' };
  }
  return { leftLabel: String(s.hora_min), midLabel: s.bipolar ? '0' : '', rightLabel: String(s.hora_max) };
}

function summarizeMetrics(metricas) {
  return Object.entries(metricas || {})
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${k.replace(/_m10_10|_0_10/g, '')}: ${Number(v).toFixed(2)}`)
    .join(' · ');
}

/**
 * Renderiza la vista Emocional arrancando en Nota libre con selector único Tipo.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const fechaIso = getActiveDateIso();
  const templatesCfg = getTemplatesCfg();
  let day = ensureDayRecord(fechaIso);
  let draft = newDraftFor('nota_libre', templatesCfg);

  const composerHost = el('section', { className: 'card' });
  const listHost = el('section', { className: 'card' });
  container.append(composerHost, listHost);

  function getOrderedTemplates() {
    const active = DEFAULT_TEMPLATES_CATALOG
      .map((t) => getTemplateById(t.id, templatesCfg))
      .filter((t) => t.estado_vida !== 'pausado' || t.fija);
    const notaLibre = active.filter((t) => t.id === 'nota_libre');
    const restFree = active.filter((t) => t.rol === 'libre' && t.id !== 'nota_libre');
    const proposed = active.filter((t) => t.rol === 'propuesto');
    return [...notaLibre, ...restFree, ...proposed];
  }

  function renderComposer() {
    const tpl = getTemplateById(draft.plantilla_id, templatesCfg);
    const options = getOrderedTemplates();

    const tipoSel = el('select', { 'aria-label': 'Tipo', style: 'flex:1;min-width:0;' }, options.map((t) => {
      const done = t.cardinalidad === 'unica_dia' && (day.registros_emocionales || []).some((r) => r.plantilla_id === t.id);
      return el('option', { value: t.id, textContent: `${t.icono} ${t.nombre}${done ? ' ✅' : ''}` });
    }));
    tipoSel.value = draft.plantilla_id;
    tipoSel.addEventListener('change', () => {
      const nextTpl = getTemplateById(tipoSel.value, templatesCfg);
      const existing = nextTpl.cardinalidad === 'unica_dia'
        ? ((day.registros_emocionales || []).find((r) => r.plantilla_id === nextTpl.id) || null)
        : null;
      draft = newDraftFor(nextTpl.id, templatesCfg, existing);
      renderComposer();
    });

    const franjaSel = el('select', { 'aria-label': 'Franja', style: 'width:auto;' }, FRANJAS.map((f) => el('option', { value: f, textContent: f })));
    franjaSel.value = draft.franja;
    franjaSel.addEventListener('change', () => { draft.franja = franjaSel.value; });

    const sliders = (tpl.sliders || []).map((s) => createFloatSlider({
      label: s.label, min: s.hora_min, max: s.hora_max, bipolar: Boolean(s.bipolar),
      value: draft.metricas[s.key] ?? null, ...sliderAnchors(s),
      onChange: (v) => { draft.metricas[s.key] = v; }
    }).element);

    const posIn = tpl.positivo ? el('input', {
      type: 'text', placeholder: '✨ Positivo…', 'aria-label': 'Positivo',
      value: draft.positivo || '', onInput: () => { draft.positivo = posIn.value; }
    }) : null;

    const textEl = tpl.texto_modo !== 'off' ? el(tpl.texto_modo === '1_linea' ? 'input' : 'textarea', {
      type: tpl.texto_modo === '1_linea' ? 'text' : undefined,
      placeholder: 'Escribe una nota…', 'aria-label': 'Nota',
      value: draft.texto || '', onInput: (e) => { draft.texto = e.target.value; }
    }) : null;

    const saveBtn = el('button', {
      type: 'button', className: 'btn btn-primary',
      textContent: draft.id ? '💾 Actualizar' : '💾 Guardar',
      onClick: () => {
        const rec = createEmotionalRecord({ ...draft, rol: tpl.rol, positivo: draft.positivo, texto: draft.texto });
        const list = [...(day.registros_emocionales || [])];
        const idx = draft.id
          ? list.findIndex((r) => r.id === draft.id)
          : (tpl.cardinalidad === 'unica_dia' ? list.findIndex((r) => r.plantilla_id === tpl.id) : -1);
        if (idx >= 0) list[idx] = rec; else list.push(rec);
        day = saveDayPatch(fechaIso, { registros_emocionales: list });
        scheduleAutoSync();
        showToast(`${tpl.icono} ${tpl.nombre} guardado`);
        draft = newDraftFor('nota_libre', templatesCfg);
        renderComposer();
        renderList();
      }
    });

    setChildren(composerHost, [
      el('div', { className: 'card-header', style: 'flex-wrap:nowrap;' }, [tipoSel, franjaSel]),
      ...sliders,
      tpl.factores_catalogo ? buildFactorSelector({ catalogKey: tpl.factores_catalogo, selected: draft.factores, onChange: (next) => { draft.factores = next; } }) : null,
      posIn,
      textEl,
      tpl.emociones ? buildEmotionGrid({ selected: draft.emociones, onChange: (next) => { draft.emociones = next; } }) : null,
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
        draft.id ? el('button', {
          type: 'button', className: 'btn-sm btn-ghost', textContent: 'Cancelar',
          onClick: () => { draft = newDraftFor('nota_libre', templatesCfg); renderComposer(); }
        }) : null,
        saveBtn
      ])
    ]);
  }

  function renderList() {
    const records = day.registros_emocionales || [];
    const items = records.map((r) => {
      const tpl = getTemplateById(r.plantilla_id, templatesCfg);
      const metricsTxt = summarizeMetrics(r.metricas);
      const emoTxt = (r.emociones || []).map((e) => `${EMOTION_ICONS[e] || '💭'} ${e}`).join(' · ');
      return el('div', { className: 'record-item' }, [
        el('div', { className: 'card-header' }, [
          el('span', { className: 'field-label', textContent: `${tpl.icono} ${tpl.nombre} · ${r.franja}` }),
          el('div', { className: 'row-actions' }, [
            el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '✏️', title: 'Editar', 'aria-label': 'Editar registro', onClick: () => { draft = newDraftFor(r.plantilla_id, templatesCfg, r); renderComposer(); } }),
            el('button', { type: 'button', className: 'btn-xs btn-danger', textContent: '🗑️', title: 'Eliminar', 'aria-label': 'Eliminar registro', onClick: () => {
              day = saveDayPatch(fechaIso, { registros_emocionales: records.filter((x) => x.id !== r.id) });
              scheduleAutoSync(); renderComposer(); renderList();
            } })
          ])
        ]),
        metricsTxt ? el('div', { className: 'subtext mono', textContent: metricsTxt }) : null,
        emoTxt ? el('div', { className: 'subtext', textContent: emoTxt }) : null,
        (r.factores || []).length ? el('div', { className: 'subtext', textContent: `🏷️ ${r.factores.join(', ')}` }) : null,
        r.positivo ? el('div', { className: 'subtext', textContent: `✨ ${r.positivo}` }) : null,
        r.texto ? el('div', { className: 'card-text', textContent: r.texto }) : null
      ]);
    });

    setChildren(listHost, [
      el('div', { className: 'card-header' }, [el('h2', { className: 'card-title' }, ['✍️ Registros ', el('span', { className: 'pill', textContent: String(records.length) })])]),
      items.length ? el('div', { className: 'item-list' }, items) : el('div', { className: 'empty-hint', textContent: 'Sin registros' })
    ]);
  }

  renderComposer();
  renderList();
}
