/**
 * js/ui/checkins-panel.js — Hitos adaptativos rápidos (despertar/llegada/comer/ducha)
 */
import { createEmotionalRecord } from '../schema.js';
import { ensureDayRecord, getActiveDateIso, saveDayPatch } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { el } from './dom.js';
import { createFloatSlider } from './float-slider.js';

export const CHECKIN_META = Object.freeze([
  Object.freeze({ id: 'despertar', icon: '☀️', label: 'Despertar' }),
  Object.freeze({ id: 'llegada', icon: '🏠', label: 'Llegada' }),
  Object.freeze({ id: 'comer', icon: '🍽️', label: 'Comer' }),
  Object.freeze({ id: 'ducha', icon: '🚿', label: 'Ducha' })
]);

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

/**
 * Construye el panel adaptativo contextual para el hito seleccionado.
 * @param {string} evId
 * @param {() => void} closeFn
 * @param {() => void} repaintFn
 * @returns {HTMLElement}
 */
export function buildAdaptiveCheckinPanel(evId, closeFn, repaintFn) {
  const fechaIso = getActiveDateIso();
  const day = ensureDayRecord(fechaIso);
  const curTime = day.checkins?.[evId] || (evId === 'despertar' ? day.sueno?.hora_despertar : null) || '';
  const timeIn = el('input', {
    type: 'time',
    value: curTime,
    style: 'width:auto;',
    onChange: () => {
      const val = timeIn.value || null;
      const patch = { checkins: { [evId]: val } };
      if (evId === 'despertar') patch.sueno = { hora_despertar: val };
      saveDayPatch(fechaIso, patch);
      scheduleAutoSync();
      repaintFn();
    }
  });

  const bodyNodes = [
    el('div', { className: 'field-head' }, [
      el('span', { className: 'micro-label', textContent: `Hito ${evId}` }),
      el('div', { className: 'row-actions' }, [
        timeIn,
        el('button', {
          type: 'button',
          className: 'btn-xs',
          textContent: '↻ Ahora',
          onClick: () => {
            const hhmm = minsToHHMM(nowLogicalMins());
            const patch = { checkins: { [evId]: hhmm } };
            if (evId === 'despertar') patch.sueno = { hora_despertar: hhmm };
            saveDayPatch(fechaIso, patch);
            scheduleAutoSync();
            repaintFn();
          }
        }),
        el('button', {
          type: 'button',
          className: 'btn-xs btn-ghost',
          textContent: '×',
          onClick: () => {
            const patch = { checkins: { [evId]: null } };
            if (evId === 'despertar') patch.sueno = { hora_despertar: null };
            saveDayPatch(fechaIso, patch);
            scheduleAutoSync();
            closeFn();
          }
        })
      ])
    ])
  ];

  if (evId === 'llegada') {
    const rec = (day.registros_emocionales || []).find((r) => r.plantilla_id === 'recepcion_hogar');
    bodyNodes.push(createFloatSlider({
      label: '❤️ Recepción del hogar (blindado)',
      min: -10, max: 10, bipolar: true,
      value: rec?.metricas?.clima_m10_10 ?? null,
      leftLabel: '-10 · Tensa', midLabel: '0 · Neutra', rightLabel: '+10 · Cálida',
      onChange: (v) => upsertRecepcionHogar(v)
    }).element);
  } else if (evId === 'comer') {
    const csm = day.registros_habito?.comer_sin_movil?.estado || null;
    const setCsm = (estado) => {
      saveDayPatch(fechaIso, {
        registros_habito: {
          comer_sin_movil: { habito_id: 'comer_sin_movil', estado, metadatos: {}, bloque_id: null, updated_at_iso: new Date().toISOString() }
        }
      });
      scheduleAutoSync();
      repaintFn();
    };
    bodyNodes.push(el('div', { className: 'row-actions' }, [
      el('span', { className: 'subtext', textContent: '📵 Comer sin móvil:' }),
      [['cumplido', '✓ Sí'], ['fallado', '✗ No'], ['na', 'N/A']].map(([st, lbl]) =>
        el('button', {
          type: 'button',
          className: `btn-xs${csm === st ? ' is-active' : ''}`,
          textContent: lbl,
          onClick: () => setCsm(csm === st ? null : st)
        })
      )
    ]));
  } else if (evId === 'ducha') {
    const reg = day.registros_habito?.ducha || { habito_id: 'ducha', estado: null, metadatos: {} };
    const saveDucha = (estado, meta) => {
      saveDayPatch(fechaIso, {
        registros_habito: { ducha: { ...reg, habito_id: 'ducha', estado, metadatos: meta, updated_at_iso: new Date().toISOString() } }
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
            repaintFn();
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
  }
  return el('div', { className: 'adaptive-panel' }, bodyNodes);
}
