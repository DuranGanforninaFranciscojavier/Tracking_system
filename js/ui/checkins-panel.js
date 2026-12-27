/**
 * js/ui/checkins-panel.js — 6 hitos fijos de 1 toque + pestaña inferior adaptativa
 */
import { createEmotionalRecord } from '../schema.js';
import { ensureDayRecord, getActiveDateIso, saveDayPatch } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { hhmmToLogicalMins, inferSmartMilestone, minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { el, setChildren } from './dom.js';
import { createFloatSlider } from './float-slider.js';
import { buildAcostarseAdaptiveBody, buildDespertarAdaptiveBody } from './sleep-panel.js';

export const CHECKIN_META = Object.freeze([
  Object.freeze({ id: 'despertar', icon: '☀️', label: 'Despertar' }),
  Object.freeze({ id: 'llegada', icon: '🏠', label: 'Llegada' }),
  Object.freeze({ id: 'comer', icon: '🍽️', label: 'Comer' }),
  Object.freeze({ id: 'ducha', icon: '🚿', label: 'Ducha' }),
  Object.freeze({ id: 'cenar', icon: '🌙', label: 'Cenar' }),
  Object.freeze({ id: 'acostarse', icon: '🛏️', label: 'Acostarse' })
]);

function getCheckinTime(day, evId) {
  if (evId === 'despertar') return day.checkins?.despertar || day.sueno?.hora_despertar || null;
  if (evId === 'acostarse') {
    if (day.checkins?.acostarse) return day.checkins.acostarse;
    const m = day.sueno?.hora_acostarse_m;
    return m !== null && m !== undefined ? minsToHHMM(m) : null;
  }
  return day.checkins?.[evId] || null;
}

function buildCheckinTimePatch(evId, hhmmOrNull) {
  const patch = { checkins: { [evId]: hhmmOrNull } };
  if (evId === 'despertar') patch.sueno = { hora_despertar: hhmmOrNull };
  if (evId === 'acostarse') patch.sueno = { hora_acostarse_m: hhmmToLogicalMins(hhmmOrNull) };
  return patch;
}

function upsertRecepcionHogar(climaVal) {
  const fechaIso = getActiveDateIso();
  const day = ensureDayRecord(fechaIso);
  const list = [...(day.registros_emocionales || [])];
  const idx = list.findIndex((r) => r.plantilla_id === 'recepcion_hogar');
  if (idx >= 0) {
    list[idx] = createEmotionalRecord({ ...list[idx], metricas: { ...list[idx].metricas, clima_m10_10: climaVal } });
  } else {
    list.push(createEmotionalRecord({
      plantilla_id: 'recepcion_hogar',
      franja: 'sobremesa',
      metricas: { clima_m10_10: climaVal }
    }));
  }
  saveDayPatch(fechaIso, { registros_emocionales: list });
  scheduleAutoSync();
}

function buildRestrictionToggle(fechaIso, day, habitId, label, repaintFn) {
  const curState = day.registros_habito?.[habitId]?.estado || null;
  const setStatus = (estado) => {
    saveDayPatch(fechaIso, {
      registros_habito: {
        [habitId]: {
          habito_id: habitId,
          estado,
          metadatos: {},
          bloque_id: null,
          updated_at_iso: new Date().toISOString()
        }
      }
    });
    scheduleAutoSync();
    repaintFn();
  };
  return el('div', { className: 'row-actions' }, [
    el('span', { className: 'subtext', textContent: label }),
    [['cumplido', '✓ Sí'], ['fallado', '✗ No'], ['na', 'N/A']].map(([st, txt]) =>
      el('button', {
        type: 'button',
        className: `btn-xs${curState === st ? ' is-active' : ''}`,
        textContent: txt,
        onClick: () => setStatus(curState === st ? null : st)
      })
    )
  ]);
}

/**
 * Construye la pestaña inferior adaptativa para el hito seleccionado (o sugerido).
 * Incluye edición manual de hora para TODOS los hitos.
 * @param {string} evId
 * @param {{ isSuggested?: boolean, onRefresh: () => void }} opts
 * @returns {HTMLElement}
 */
export function buildAdaptiveCheckinPanel(evId, { isSuggested = false, onRefresh }) {
  const fechaIso = getActiveDateIso();
  const day = ensureDayRecord(fechaIso);
  const meta = CHECKIN_META.find((m) => m.id === evId) || CHECKIN_META[0];
  const curTime = getCheckinTime(day, evId) || '';

  const saveTime = (val) => {
    saveDayPatch(fechaIso, buildCheckinTimePatch(evId, val || null));
    scheduleAutoSync();
    onRefresh();
  };

  const timeIn = el('input', {
    type: 'time',
    value: curTime,
    style: 'width:auto;',
    'aria-label': `Hora manual de ${meta.label}`,
    onChange: () => saveTime(timeIn.value)
  });

  const bodyNodes = [
    el('div', { className: 'field-head' }, [
      el('div', { className: 'row-actions' }, [
        el('span', { className: 'field-label', textContent: `${meta.icon} ${meta.label}` }),
        isSuggested ? el('span', { className: 'pill', textContent: 'Siguiente' }) : null
      ]),
      el('div', { className: 'row-actions' }, [
        timeIn,
        el('button', {
          type: 'button',
          className: 'btn-xs',
          textContent: '↻ Ahora',
          onClick: () => saveTime(minsToHHMM(nowLogicalMins()))
        }),
        el('button', {
          type: 'button',
          className: 'btn-xs btn-ghost',
          title: 'Limpiar hora (null)',
          textContent: '×',
          onClick: () => saveTime(null)
        })
      ])
    ])
  ];

  if (evId === 'despertar') {
    bodyNodes.push(...buildDespertarAdaptiveBody(day, fechaIso));
  } else if (evId === 'llegada') {
    const rec = (day.registros_emocionales || []).find((r) => r.plantilla_id === 'recepcion_hogar');
    bodyNodes.push(createFloatSlider({
      label: '❤️ Recepción del hogar (blindado)',
      min: -10, max: 10, bipolar: true,
      value: rec?.metricas?.clima_m10_10 ?? null,
      leftLabel: '-10 · Tensa', midLabel: '0 · Neutra', rightLabel: '+10 · Cálida',
      onChange: (v) => upsertRecepcionHogar(v)
    }).element);
  } else if (evId === 'comer') {
    bodyNodes.push(buildRestrictionToggle(fechaIso, day, 'comer_sin_movil', '📵 Comer sin móvil:', onRefresh));
  } else if (evId === 'ducha') {
    const reg = day.registros_habito?.ducha || { habito_id: 'ducha', estado: null, metadatos: {} };
    const saveDucha = (estado, metaObj) => {
      saveDayPatch(fechaIso, {
        registros_habito: {
          ducha: { ...reg, habito_id: 'ducha', estado, metadatos: metaObj, updated_at_iso: new Date().toISOString() }
        }
      });
      scheduleAutoSync();
    };
    bodyNodes.push(el('div', { className: 'chip-row' },
      [['antes_comer', 'Antes comer'], ['tarde_noche', 'Tarde/noche'], ['sin_ducha', 'Sin ducha']].map(([m, lbl]) =>
        el('button', {
          type: 'button',
          className: `chip${reg.metadatos?.momento === m ? ' is-selected' : ''}`,
          textContent: lbl,
          onClick: () => {
            saveDucha(m === 'sin_ducha' ? 'fallado' : 'cumplido', { ...(reg.metadatos || {}), momento: m });
            onRefresh();
          }
        })
      )
    ));
    bodyNodes.push(createFloatSlider({
      label: '❄️ % Ducha fría',
      min: 0, max: 100, step: 1, unit: '%', accentVar: '--eje-foco',
      value: reg.metadatos?.fria_pct ?? null, leftLabel: '0%', rightLabel: '100%',
      onChange: (v) => saveDucha(reg.estado || 'cumplido', { ...(reg.metadatos || {}), fria_pct: v })
    }).element);
  } else if (evId === 'cenar') {
    bodyNodes.push(buildRestrictionToggle(fechaIso, day, 'cenar_sin_movil', '📵 Cenar sin móvil:', onRefresh));
  } else if (evId === 'acostarse') {
    bodyNodes.push(...buildAcostarseAdaptiveBody(day, fechaIso, onRefresh));
  }

  return el('div', { className: 'adaptive-panel' }, bodyNodes);
}

/**
 * Monta la tarjeta independiente de hitos filtrados por jornada + pestaña inferior toggleable.
 * @param {HTMLElement} container
 * @param {{ onDayMutated?: () => void }} [opts]
 */
export function renderCheckinsCard(container, opts = {}) {
  let panelMode = 'smart'; // 'smart' | 'manual' | 'closed'
  let selectedId = null;
  const host = el('section', { className: 'card' });
  container.replaceChildren(host);

  function render() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const isLab = (day.jornada_tipo || 'laborable') === 'laborable';
    const visibleMeta = isLab ? CHECKIN_META : CHECKIN_META.filter((m) => m.id !== 'llegada');
    const smartId = inferSmartMilestone(day);
    const safeSmartId = visibleMeta.some((m) => m.id === smartId) ? smartId : visibleMeta[0].id;
    const activeId = panelMode === 'closed'
      ? null
      : (panelMode === 'manual' && visibleMeta.some((m) => m.id === selectedId) ? selectedId : safeSmartId);
    const smartMeta = visibleMeta.find((m) => m.id === safeSmartId) || visibleMeta[0];

    const buttons = visibleMeta.map((ck) => {
      const val = getCheckinTime(day, ck.id);
      const isActive = activeId === ck.id;
      const isSmart = !val && safeSmartId === ck.id;
      return el('button', {
        type: 'button',
        className: `checkin-btn${val ? ' is-done' : ''}${isActive ? ' is-open' : ''}${isSmart ? ' is-suggested' : ''}`,
        dataset: { checkinId: ck.id },
        'aria-expanded': String(isActive),
        onClick: () => {
          if (activeId === ck.id) {
            panelMode = 'closed';
            selectedId = null;
          } else {
            if (!val) {
              const hhmm = minsToHHMM(nowLogicalMins());
              saveDayPatch(fechaIso, buildCheckinTimePatch(ck.id, hhmm));
              scheduleAutoSync();
              opts.onDayMutated?.();
            }
            panelMode = 'manual';
            selectedId = ck.id;
          }
          render();
        }
      }, [
        el('span', { className: 'ck-label', textContent: `${ck.icon} ${ck.label}` }),
        el('span', { className: 'ck-time', textContent: val || '--:--' })
      ]);
    });

    setChildren(host, [
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title', textContent: '📍 Hitos del día' }),
        el('span', { className: 'contract-meta', textContent: `Sugerido: ${smartMeta.icon} ${smartMeta.label}` })
      ]),
      el('div', { className: 'checkin-grid' }, buttons),
      activeId ? buildAdaptiveCheckinPanel(activeId, {
        isSuggested: activeId === safeSmartId,
        onRefresh: () => { render(); opts.onDayMutated?.(); }
      }) : null
    ]);
  }

  render();
  return { refresh: render };
}
