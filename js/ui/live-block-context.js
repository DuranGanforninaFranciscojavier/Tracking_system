/**
 * js/ui/live-block-context.js — Cuerpo Hábito-acción y acordeón Contexto filtrado por matriz (TS-24)
 */
import { COACTIVIDAD_TIPOS, EJE_2_COMPANIA, createEmotionalRecord } from '../schema.js';
import { COACTIVIDAD_META, EJE_1_META, EJE_2_META, getSuggestedObjectTags } from '../catalogs/axes-tags.js';
import { getAllowedCoactivities } from '../catalogs/config-files.js';
import { getAllowedCoactivitiesCfg, saveDayPatch } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { deriveEmbeddedRuleAutoState } from '../utils/live-block-state.js';
import { el, showToast } from './dom.js';
import { createFloatSlider } from './float-slider.js';
import { createNonlinearPctSlider } from './nonlinear-slider.js';

const CONTEXT_MODES = ['foco', 'gestion', 'cuidado', 'ocio', 'descanso'];
const RULE_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'cumplido', label: 'Sí' },
  { id: 'fallado', label: 'No' },
  { id: 'na', label: 'N/A' }
];

/** Cuerpo 2 del Bloque Vivo: Hábito-acción con meta_schema, reglas incrustadas y acceso a plantilla emocional. */
export function buildHabitActionBody({ fechaIso, day, session, habitDef, linkedRules = [], thermalEl = null, onMutate }) {
  const ms = habitDef?.meta_schema || {};
  const datos = session.habito_datos && typeof session.habito_datos === 'object' ? session.habito_datos : {};
  const nodes = [
    el('div', { className: 'live-rule-row' }, [
      el('span', { className: 'field-label', textContent: `${habitDef?.icono || '🌱'} ${habitDef?.nombre || 'Hábito'}` }),
      thermalEl
    ])
  ];

  if (ms.porcentaje_pct) {
    nodes.push(createFloatSlider({
      label: `❄️ ${ms.porcentaje_label || '%'}`,
      min: 0, max: 100, step: 1,
      value: datos.porcentaje_pct ?? null,
      leftLabel: '0%', rightLabel: '100%',
      onChange: (v) => {
        session.habito_datos = { ...session.habito_datos, porcentaje_pct: v };
        onMutate({ persist: true, skipRender: true });
      }
    }).element);
  }
  if (Array.isArray(ms.opciones) && ms.opciones.length) {
    nodes.push(el('div', { className: 'chip-row' }, ms.opciones.map((opt) => {
      const on = datos.opcion === opt;
      return el('button', {
        type: 'button',
        className: `chip${on ? ' is-selected' : ''}`,
        textContent: opt,
        onClick: () => {
          session.habito_datos = { ...session.habito_datos, opcion: on ? null : opt };
          onMutate({ persist: true });
        }
      });
    })));
  }
  if (ms.intensidad_0_10) {
    nodes.push(createFloatSlider({
      label: 'Intensidad', min: 0, max: 10,
      value: datos.intensidad_0_10 ?? null, leftLabel: '0', rightLabel: '10',
      onChange: (v) => {
        session.habito_datos = { ...session.habito_datos, intensidad_0_10: v };
        onMutate({ persist: true, skipRender: true });
      }
    }).element);
  }
  if (ms.minutos_m) {
    const minIn = el('input', {
      type: 'number', min: '0', max: '360', step: '5', style: 'width:4.5rem;',
      'aria-label': 'Minutos objetivos del hábito',
      value: datos.minutos_m !== undefined && datos.minutos_m !== null ? String(datos.minutos_m) : '',
      onChange: () => {
        const val = minIn.value === '' ? null : Math.max(0, Math.round(Number(minIn.value) || 0));
        session.habito_datos = { ...session.habito_datos, minutos_m: val };
        onMutate({ persist: true, skipRender: true });
      }
    });
    nodes.push(el('label', { className: 'live-rule-row' }, [
      el('span', { className: 'micro-label', textContent: 'Minutos objetivo' }),
      minIn
    ]));
  }

  for (const rule of linkedRules) {
    const selected = session.reglas_estado?.[rule.id] || 'auto';
    const autoState = deriveEmbeddedRuleAutoState(session);
    const autoTxt = autoState === 'cumplido' ? 'Sí' : 'No';
    nodes.push(el('div', { className: 'live-rule-row' }, [
      el('span', { className: 'subtext', textContent: `${rule.icono || '📵'} ${rule.nombre}${selected === 'auto' ? ` (Auto: ${autoTxt})` : ''}` }),
      el('div', { className: 'chip-row' }, RULE_OPTIONS.map((opt) => el('button', {
        type: 'button',
        className: `chip${selected === opt.id ? ' is-selected' : ''}`,
        style: 'min-height:28px;font-size:0.72rem;padding:0.1rem 0.45rem;',
        textContent: opt.label,
        onClick: () => {
          session.reglas_estado = { ...(session.reglas_estado || {}), [rule.id]: opt.id };
          onMutate({ persist: true });
        }
      })))
    ]));
  }

  if (habitDef?.plantilla_emocional_id) {
    nodes.push(el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
      el('button', {
        type: 'button',
        className: 'btn-xs btn-ghost',
        textContent: '◉ Abrir plantilla emocional',
        onClick: () => {
          const prev = Array.isArray(day.registros_emocionales) ? [...day.registros_emocionales] : [];
          if (!prev.some((r) => r.plantilla_id === habitDef.plantilla_emocional_id && r.bloque_tiempo_id === session.id)) {
            prev.push(createEmotionalRecord({ plantilla_id: habitDef.plantilla_emocional_id, bloque_tiempo_id: session.id, franja: 'bloque', metricas: {} }));
            saveDayPatch(fechaIso, { registros_emocionales: prev });
            scheduleAutoSync();
          }
          showToast('Registro listo en Emocional');
          globalThis.location.hash = '#emocional';
        }
      })
    ]));
  }

  return el('div', { className: 'live-habit-body' }, nodes);
}

/** Acordeón plegado Contexto: Modo, Compañía, Tags, Paralelo filtrado por matriz, Nota breve y ⚖️ Síntesis. */
export function buildLiveContextAccordion({ session, elapsedM, uiState, onMutate }) {
  const mode = session.modo || session.eje_1_intencion || 'foco';
  const comp = session.compania || session.eje_2_compania || 'solo';
  const tags = Array.isArray(session.objeto_tags) ? session.objeto_tags : [];
  const coacts = Array.isArray(session.coactividad_dispersion) ? session.coactividad_dispersion : [];
  const allowedCoacts = getAllowedCoactivities({ modo: mode, habito_id: session.habito_id || null }, getAllowedCoactivitiesCfg())
    .filter((ct) => COACTIVIDAD_TIPOS.includes(ct) && COACTIVIDAD_META[ct]);
  const tagSuggestions = [...new Set([...getSuggestedObjectTags(mode, comp), ...tags])].slice(0, 10);

  const customTagIn = el('input', {
    type: 'text', placeholder: '+ tag…', 'aria-label': 'Añadir etiqueta al bloque',
    style: 'width:6.5rem;min-height:28px;font-size:0.76rem;padding:0.15rem 0.4rem;'
  });
  const addTag = () => {
    const val = customTagIn.value.trim().toLowerCase();
    if (!val) return;
    if (!tags.includes(val)) {
      session.objeto_tags = [...tags, val];
      session.tags = session.objeto_tags;
      onMutate({ persist: true });
    }
    customTagIn.value = '';
  };

  const notaIn = el('input', {
    type: 'text', placeholder: 'Nota breve del bloque…', 'aria-label': 'Nota breve del bloque',
    value: session.objeto_texto || '',
    onChange: () => {
      session.objeto_texto = notaIn.value.trim() || null;
      session.nota = session.objeto_texto;
      onMutate({ persist: true, skipRender: true });
    }
  });

  const synthDraft = session.sintesis_draft && typeof session.sintesis_draft === 'object' ? session.sintesis_draft : { metricas: {}, texto: null };
  const patchSynth = (patch) => {
    session.sintesis_draft = {
      ...synthDraft,
      ...patch,
      metricas: patch.metricas ? { ...(synthDraft.metricas || {}), ...patch.metricas } : (synthDraft.metricas || {})
    };
    onMutate({ persist: true, skipRender: true });
  };
  const synthNote = el('input', {
    type: 'text', placeholder: 'Nota síntesis…', 'aria-label': 'Nota síntesis de bloque',
    value: synthDraft.texto || '',
    onInput: () => patchSynth({ texto: synthNote.value.trim() || null })
  });

  const summaryBits = [EJE_1_META[mode]?.label || mode, EJE_2_META[comp]?.label || comp];
  if (tags.length) summaryBits.push(`${tags.length} tag${tags.length > 1 ? 's' : ''}`);
  if (coacts.length) summaryBits.push(`${coacts.length} par.`);

  const synthDetails = el('details', { open: Boolean(uiState.synthOpen) }, [
    el('summary', { className: 'micro-label', style: 'cursor:pointer;', textContent: '⚖️ Síntesis' }),
    el('div', { className: 'live-context-body' }, [
      createFloatSlider({
        label: '⚖️ Balance', min: -10, max: 10, bipolar: true,
        value: synthDraft.metricas?.balance_m10_10 ?? null, leftLabel: '-10', midLabel: '0', rightLabel: '+10',
        onChange: (v) => patchSynth({ metricas: { balance_m10_10: v } })
      }).element,
      createFloatSlider({
        label: '🎯 Presencia', min: 0, max: 10,
        value: synthDraft.metricas?.presencia_0_10 ?? null, leftLabel: '0', rightLabel: '10',
        onChange: (v) => patchSynth({ metricas: { presencia_0_10: v } })
      }).element,
      synthNote
    ])
  ]);
  synthDetails.addEventListener('toggle', () => { uiState.synthOpen = synthDetails.open; });

  const details = el('details', { className: 'live-context-acc', open: Boolean(uiState.contextOpen) }, [
    el('summary', {}, [
      el('span', { textContent: 'Contexto' }),
      el('span', { className: 'subtext mono', textContent: summaryBits.join(' · ') })
    ]),
    el('div', { className: 'live-context-body' }, [
      el('div', {}, [
        el('span', { className: 'micro-label', textContent: 'Modo' }),
        el('div', { className: 'chip-row' }, CONTEXT_MODES.map((m) => el('button', {
          type: 'button', className: `chip${mode === m ? ' is-selected' : ''}`, textContent: EJE_1_META[m].label,
          onClick: () => {
            session.modo = m;
            session.eje_1_intencion = m;
            const nextAllowed = new Set(getAllowedCoactivities({ modo: m, habito_id: session.habito_id || null }, getAllowedCoactivitiesCfg()));
            const kept = (session.coactividad_dispersion || []).filter((c) => nextAllowed.has(c.tipo));
            session.coactividad_dispersion = kept;
            session.coactividades = kept;
            onMutate({ persist: true });
          }
        })))
      ]),
      el('div', {}, [
        el('span', { className: 'micro-label', textContent: 'Compañía' }),
        el('div', { className: 'chip-row' }, EJE_2_COMPANIA.map((c) => el('button', {
          type: 'button', className: `chip${comp === c ? ' is-selected' : ''}`,
          textContent: `${EJE_2_META[c].icon} ${EJE_2_META[c].label}`,
          onClick: () => { session.compania = c; session.eje_2_compania = c; onMutate({ persist: true }); }
        })))
      ]),
      el('div', {}, [
        el('span', { className: 'micro-label', textContent: 'Tags del bloque' }),
        el('div', { className: 'chip-row' }, [
          ...tagSuggestions.map((tg) => {
            const on = tags.includes(tg);
            return el('button', {
              type: 'button', className: `chip${on ? ' is-selected' : ''}`, textContent: tg,
              onClick: () => {
                session.objeto_tags = on ? tags.filter((x) => x !== tg) : [...tags, tg];
                session.tags = session.objeto_tags;
                onMutate({ persist: true });
              }
            });
          }),
          customTagIn,
          el('button', { type: 'button', className: 'btn-xs', textContent: '+', 'aria-label': 'Añadir tag', onClick: addTag })
        ])
      ]),
      el('div', {}, [
        el('span', { className: 'micro-label', textContent: 'Paralelo' }),
        allowedCoacts.length ? el('div', { className: 'chip-row' }, allowedCoacts.map((ct) => {
          const exists = coacts.some((x) => x.tipo === ct);
          return el('button', {
            type: 'button', className: `chip${exists ? ' is-selected' : ''}`,
            textContent: `${COACTIVIDAD_META[ct].icon} ${COACTIVIDAD_META[ct].label}`,
            onClick: () => {
              const next = exists ? coacts.filter((x) => x.tipo !== ct) : [...coacts, { tipo: ct, pct_0_100: 25 }];
              session.coactividad_dispersion = next;
              session.coactividades = next;
              onMutate({ persist: true });
            }
          });
        })) : el('span', { className: 'subtext', textContent: 'Sin coactividades permitidas en este modo.' }),
        ...coacts.filter((c) => COACTIVIDAD_META[c.tipo]).map((c) => createNonlinearPctSlider({
          label: COACTIVIDAD_META[c.tipo].label, icon: COACTIVIDAD_META[c.tipo].icon,
          pctValue: c.pct_0_100, durationM: Math.max(5, elapsedM),
          onChange: (pct) => { c.pct_0_100 = pct; onMutate({ persist: true, skipRender: true }); },
          onRemove: () => {
            const next = coacts.filter((x) => x.tipo !== c.tipo);
            session.coactividad_dispersion = next; session.coactividades = next;
            onMutate({ persist: true });
          }
        }).element)
      ]),
      notaIn,
      synthDetails
    ])
  ]);
  details.addEventListener('toggle', () => { uiState.contextOpen = details.open; });
  return details;
}
