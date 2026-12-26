/**
 * js/views/emocional.js — Vista 3: Registro emocional unificado (energía -10..+10, blindado)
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
  subtitle: 'Clima subjetivo y plantillas (blindado)'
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
    return { leftLabel: '-10 · Muy cansado', midLabel: '0 · Neutro', rightLabel: '+10 · Hiperactivo' };
  }
  if (s.key === 'valencia_m10_10') {
    return { leftLabel: '-10 · Negativa', midLabel: '0 · Neutra', rightLabel: '+10 · Positiva' };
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
 * Renderiza la vista Emocional con un único panel unificado (Clima base + Propuestos + Libres).
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const fechaIso = getActiveDateIso();
  const templatesCfg = getTemplatesCfg();
  let day = ensureDayRecord(fechaIso);
  let activeMode = 'clima';
  let draft = newDraftFor('nota_libre', templatesCfg);

  const composerHost = el('section', { className: 'card' });
  const listHost = el('section', { className: 'card' });
  container.append(composerHost, listHost);

  const saveClimaPatch = (patch) => {
    day = saveDayPatch(fechaIso, { clima_emocional: patch });
    scheduleAutoSync();
  };

  function buildModeSelector() {
    const activeTpls = DEFAULT_TEMPLATES_CATALOG
      .map((t) => getTemplateById(t.id, templatesCfg))
      .filter((t) => t.estado_vida === 'activo' || t.fija);
    const proposed = activeTpls.filter((t) => t.rol === 'propuesto');
    const freeTpls = activeTpls.filter((t) => t.rol === 'libre');

    return [
      el('div', { className: 'shield-banner', textContent: 'Invariante blindado: tus registros emocionales son descriptivos y nunca afectan disciplina ni ⭐.' }),
      el('span', { className: 'micro-label', textContent: 'Clima base y propuestos (1/día)' }),
      el('div', { className: 'chip-row' }, [
        el('button', {
          type: 'button',
          className: `chip${activeMode === 'clima' ? ' is-selected' : ''}`,
          textContent: '◉ Clima del día',
          onClick: () => { activeMode = 'clima'; renderComposer(); }
        }),
        ...proposed.map((pt) => {
          const done = (day.registros_emocionales || []).some((r) => r.plantilla_id === pt.id);
          return el('button', {
            type: 'button',
            className: `chip${activeMode === 'template' && draft.plantilla_id === pt.id ? ' is-selected' : ''}`,
            textContent: `${pt.icono} ${pt.nombre}${done ? ' ✅' : ''}`,
            onClick: () => {
              const existing = (day.registros_emocionales || []).find((r) => r.plantilla_id === pt.id) || null;
              activeMode = 'template';
              draft = newDraftFor(pt.id, templatesCfg, existing);
              renderComposer();
            }
          });
        })
      ]),
      el('span', { className: 'micro-label', textContent: 'Plantillas libres' }),
      el('div', { className: 'chip-row' }, freeTpls.map((ft) => el('button', {
        type: 'button',
        className: `chip${activeMode === 'template' && draft.plantilla_id === ft.id ? ' is-selected' : ''}`,
        textContent: `${ft.icono} ${ft.nombre}`,
        onClick: () => { activeMode = 'template'; draft = newDraftFor(ft.id, templatesCfg); renderComposer(); }
      })))
    ];
  }

  function renderComposer() {
    const modeSelector = buildModeSelector();

    if (activeMode === 'clima') {
      const c = day.clima_emocional || {};
      const ctxIn = el('input', {
        type: 'text',
        placeholder: 'Contexto breve del clima de hoy (opcional)…',
        value: c.contexto_breve || '',
        onInput: () => saveClimaPatch({ contexto_breve: ctxIn.value.trim() || null })
      });
      setChildren(composerHost, [
        el('div', { className: 'card-header' }, [
          el('h2', { className: 'card-title', textContent: '◉ Clima del día' }),
          el('span', { className: 'contract-meta', textContent: 'Autoguardado' })
        ]),
        ...modeSelector,
        createFloatSlider({
          label: '⚖️ Valencia (-10.00 a +10.00)', min: -10, max: 10, bipolar: true, value: c.valencia_m10_10 ?? null,
          leftLabel: '-10 · Negativa', midLabel: '0 · Neutra', rightLabel: '+10 · Positiva',
          onChange: (v) => saveClimaPatch({ valencia_m10_10: v })
        }).element,
        createFloatSlider({
          label: '⚡ Energía (-10.00 a +10.00)', min: -10, max: 10, bipolar: true, value: c.energia_m10_10 ?? null,
          leftLabel: '-10 · Muy cansado', midLabel: '0 · Neutro', rightLabel: '+10 · Hiperactivo',
          onChange: (v) => saveClimaPatch({ energia_m10_10: v })
        }).element,
        buildEmotionGrid({ selected: c.emociones_tags || [], max: 3, onChange: (next) => saveClimaPatch({ emociones_tags: next }) }),
        ctxIn
      ]);
      return;
    }

    const tpl = getTemplateById(draft.plantilla_id, templatesCfg);
    const sliders = (tpl.sliders || []).map((s) => createFloatSlider({
      label: s.label, min: s.hora_min, max: s.hora_max, bipolar: Boolean(s.bipolar),
      value: draft.metricas[s.key] ?? null, ...sliderAnchors(s),
      onChange: (v) => { draft.metricas[s.key] = v; }
    }).element);

    const franjaSel = el('select', { style: 'width:auto;' }, FRANJAS.map((f) => el('option', { value: f, textContent: f })));
    franjaSel.value = draft.franja;
    franjaSel.addEventListener('change', () => { draft.franja = franjaSel.value; });

    const posIn = tpl.positivo ? el('input', {
      type: 'text', placeholder: '✨ Positivo verificable (1 línea · opcional)…',
      value: draft.positivo || '', onInput: () => { draft.positivo = posIn.value; }
    }) : null;

    const textEl = tpl.texto_modo !== 'off' ? el(tpl.texto_modo === '1_linea' ? 'input' : 'textarea', {
      type: tpl.texto_modo === '1_linea' ? 'text' : undefined,
      placeholder: 'Nota, contexto o reflexión sin filtro…',
      value: draft.texto || '', onInput: (e) => { draft.texto = e.target.value; }
    }) : null;

    const saveBtn = el('button', {
      type: 'button', className: 'btn btn-primary',
      textContent: draft.id ? '💾 Actualizar registro' : '💾 Guardar registro',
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
        draft = newDraftFor(tpl.id, templatesCfg);
        renderComposer();
        renderList();
      }
    });

    setChildren(composerHost, [
      el('div', { className: 'card-header' }, [el('h2', { className: 'card-title', textContent: `${tpl.icono} ${tpl.nombre}` }), franjaSel]),
      ...modeSelector,
      ...sliders,
      tpl.factores_catalogo ? buildFactorSelector({ catalogKey: tpl.factores_catalogo, selected: draft.factores, onChange: (next) => { draft.factores = next; } }) : null,
      posIn,
      textEl,
      tpl.emociones ? buildEmotionGrid({ selected: draft.emociones, onChange: (next) => { draft.emociones = next; } }) : null,
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
        draft.id ? el('button', {
          type: 'button', className: 'btn-sm btn-ghost', textContent: 'Cancelar edición',
          onClick: () => { activeMode = 'clima'; draft = newDraftFor('nota_libre', templatesCfg); renderComposer(); }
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
            el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '✏️', title: 'Editar registro', onClick: () => { activeMode = 'template'; draft = newDraftFor(r.plantilla_id, templatesCfg, r); renderComposer(); } }),
            el('button', { type: 'button', className: 'btn-xs btn-danger', textContent: '🗑️', title: 'Eliminar registro', onClick: () => {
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
      el('div', { className: 'card-header' }, [el('h2', { className: 'card-title' }, ['✍️ Registros del día ', el('span', { className: 'pill', textContent: String(records.length) })])]),
      items.length ? el('div', { className: 'item-list' }, items) : el('div', { className: 'empty-hint', textContent: 'Aún no hay registros emocionales en esta fecha.' })
    ]);
  }

  renderComposer();
  renderList();
}
