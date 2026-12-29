/**
 * js/ui/checkins-panel.js — 3 hitos puntuales + 3 hitos-tramo (ducha/comer/cenar) (TS-15)
 */
import { createEmotionalRecord } from '../schema.js';
import { isSpanMilestoneId } from '../catalogs/habits.js';
import { ensureDayRecord, getActiveDateIso, getWorkSchedule, saveDayPatch, saveDayRecord } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { resolveFranja } from '../utils/day-slots.js';
import {
  finishSpanMilestoneOnDay,
  getSpanMilestoneStatus,
  startSpanMilestoneOnDay
} from '../utils/span-milestones.js';
import { hhmmToLogicalMins, inferSmartMilestone, minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { buildSpanMilestoneAdaptivePanel } from './checkin-timer.js';
import { el, setChildren, showToast } from './dom.js';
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

let spanTickTimer = null;
function stopSpanTicker() {
  if (spanTickTimer) { clearInterval(spanTickTimer); spanTickTimer = null; }
}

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
  const franja = resolveFranja(day.checkins?.llegada || nowLogicalMins(), day.jornada_tipo, getWorkSchedule());
  const list = [...(day.registros_emocionales || [])];
  const idx = list.findIndex((r) => r.plantilla_id === 'recepcion_hogar');
  if (idx >= 0) {
    list[idx] = createEmotionalRecord({ ...list[idx], franja, metricas: { ...list[idx].metricas, clima_m10_10: climaVal } });
  } else {
    list.push(createEmotionalRecord({ plantilla_id: 'recepcion_hogar', franja, metricas: { clima_m10_10: climaVal } }));
  }
  saveDayPatch(fechaIso, { registros_emocionales: list });
  scheduleAutoSync();
}

/**
 * Construye la pestaña inferior adaptativa para el hito seleccionado (o sugerido).
 * @param {string} evId
 * @param {{ isSuggested?: boolean, onRefresh: () => void }} opts
 * @returns {HTMLElement}
 */
export function buildAdaptiveCheckinPanel(evId, { isSuggested = false, onRefresh }) {
  if (isSpanMilestoneId(evId)) {
    return buildSpanMilestoneAdaptivePanel(evId, { isSuggested, onRefresh });
  }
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
    type: 'time', value: curTime, style: 'width:auto;',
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
        el('button', { type: 'button', className: 'btn-xs', textContent: '↻ Ahora', onClick: () => saveTime(minsToHHMM(nowLogicalMins())) }),
        el('button', { type: 'button', className: 'btn-xs btn-ghost', title: 'Limpiar hora', 'aria-label': 'Limpiar hora', textContent: '×', onClick: () => saveTime(null) })
      ])
    ])
  ];

  if (evId === 'despertar') {
    bodyNodes.push(...buildDespertarAdaptiveBody(day, fechaIso));
  } else if (evId === 'llegada') {
    const rec = (day.registros_emocionales || []).find((r) => r.plantilla_id === 'recepcion_hogar');
    bodyNodes.push(createFloatSlider({
      label: '❤️ Recepción', min: -10, max: 10, bipolar: true,
      value: rec?.metricas?.clima_m10_10 ?? null, leftLabel: '-10', midLabel: '0', rightLabel: '+10',
      onChange: (v) => upsertRecepcionHogar(v)
    }).element);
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
    stopSpanTicker();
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
    let hasRunningSpan = false;

    const buttons = visibleMeta.map((ck) => {
      const isSpan = isSpanMilestoneId(ck.id);
      const isActive = activeId === ck.id;
      if (isSpan) {
        const st = getSpanMilestoneStatus(day, ck.id);
        const isDone = st.state === 'completado';
        const isRunning = st.state === 'en_curso';
        if (isRunning) hasRunningSpan = true;
        const isSmart = st.state === 'pendiente' && safeSmartId === ck.id;
        const timeTxt = isRunning
          ? `▶ ${Math.max(0, nowLogicalMins() - st.session.start_m)}m`
          : (st.block ? `${minsToHHMM(st.block.inicio_m)}–${minsToHHMM(st.block.fin_m)}` : (st.legacyTime || '--:--'));
        return el('button', {
          type: 'button',
          className: `checkin-btn${isDone ? ' is-done' : ''}${isRunning ? ' is-running' : ''}${isActive ? ' is-open' : ''}${isSmart ? ' is-suggested' : ''}`,
          dataset: { checkinId: ck.id, spanState: st.state },
          'aria-expanded': String(isActive),
          onClick: () => {
            const fresh = ensureDayRecord(fechaIso);
            const curSt = getSpanMilestoneStatus(fresh, ck.id);
            if (curSt.state === 'pendiente') {
              const { closedBlocks } = startSpanMilestoneOnDay(fresh, ck.id, null, nowLogicalMins());
              saveDayRecord(fresh, { enqueue: true });
              scheduleAutoSync();
              if (closedBlocks.length) showToast(`${ck.label} iniciado · tramo previo cerrado`);
              panelMode = 'manual'; selectedId = ck.id;
              opts.onDayMutated?.();
            } else if (curSt.state === 'en_curso') {
              finishSpanMilestoneOnDay(fresh, ck.id, nowLogicalMins());
              saveDayRecord(fresh, { enqueue: true });
              scheduleAutoSync();
              showToast(`${ck.label} guardado en Timeline`);
              panelMode = 'manual'; selectedId = ck.id;
              opts.onDayMutated?.();
            } else {
              if (activeId === ck.id) { panelMode = 'closed'; selectedId = null; }
              else { panelMode = 'manual'; selectedId = ck.id; }
            }
            render();
          }
        }, [
          el('span', { className: 'ck-label', textContent: `${ck.icon} ${ck.label}` }),
          el('span', { className: 'ck-time', textContent: timeTxt })
        ]);
      }

      const val = getCheckinTime(day, ck.id);
      const isSmart = !val && safeSmartId === ck.id;
      return el('button', {
        type: 'button',
        className: `checkin-btn${val ? ' is-done' : ''}${isActive ? ' is-open' : ''}${isSmart ? ' is-suggested' : ''}`,
        dataset: { checkinId: ck.id },
        'aria-expanded': String(isActive),
        onClick: () => {
          if (activeId === ck.id) { panelMode = 'closed'; selectedId = null; }
          else {
            if (!val) {
              saveDayPatch(fechaIso, buildCheckinTimePatch(ck.id, minsToHHMM(nowLogicalMins())));
              scheduleAutoSync();
              opts.onDayMutated?.();
            }
            panelMode = 'manual'; selectedId = ck.id;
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
        el('h2', { className: 'card-title', textContent: '📍 Hitos' }),
        el('span', { className: 'contract-meta', textContent: `${smartMeta.icon} ${smartMeta.label}` })
      ]),
      el('div', { className: 'checkin-grid' }, buttons),
      activeId ? buildAdaptiveCheckinPanel(activeId, {
        isSuggested: activeId === safeSmartId,
        onRefresh: () => { render(); opts.onDayMutated?.(); }
      }) : null
    ]);

    if (hasRunningSpan) {
      spanTickTimer = setInterval(() => { if (!host.isConnected) { stopSpanTicker(); return; } render(); }, 20000);
    }
  }

  render();
  return { refresh: render };
}
