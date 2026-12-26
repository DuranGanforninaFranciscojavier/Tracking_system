/**
 * js/views/buenos-dias.js — Vista 1: Apertura, sueño 24h, hitos, consola y foco (TS-04)
 */
import { ensureDayRecord, getActiveDateIso, getDayRecord, saveDayPatch } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import {
  LOGICAL_DAY_CUTOFF_M,
  LOGICAL_DAY_END_M,
  SUENO_ZOOM_FINDE,
  SUENO_ZOOM_LAB,
  computeAutoSleepMinutes,
  formatDurationHM,
  minsToHHMM,
  nowLogicalMins,
  shiftIsoDate
} from '../utils/time.js';
import { el } from '../ui/dom.js';
import { createFloatSlider } from '../ui/float-slider.js';
import { renderLiveConsole, startLinkedLiveSession } from '../ui/live-console.js';
import { renderTasksAndHabits } from '../ui/tasks-habits-panel.js';

export const viewMeta = Object.freeze({
  id: 'buenos-dias',
  title: 'Buenos días',
  subtitle: 'Sueño, consola en vivo y foco',
  ticket: 'TS-04'
});

/**
 * Renderiza la vista completa Buenos días dentro de container.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const fechaIso = getActiveDateIso();
  const prevDay = getDayRecord(shiftIsoDate(fechaIso, -1));
  let full24h = false;

  const sleepSummaryEl = el('div', { className: 'sleep-summary mono' });
  const bedValBadge = el('span', { className: 'val-badge is-null mono', textContent: '—' });
  const bedRange = el('input', { className: 'range-input is-null', type: 'range', step: '5', 'aria-label': 'Hora de acostarse' });
  const bedFill = el('div', { className: 'slider-fill' });
  const bedMinLbl = el('span');
  const bedModeLbl = el('span');
  const bedMaxLbl = el('span');
  const zoomBtn = el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Ver 24h' });

  const wakeInput = el('input', {
    type: 'time',
    style: 'width:auto;',
    'aria-label': 'Hora de despertar'
  });

  const manualSleepInput = el('input', {
    type: 'number',
    min: '0',
    max: '960',
    step: '5',
    placeholder: 'auto',
    style: 'width:5.2rem;'
  });

  const noteInput = el('input', {
    type: 'text',
    placeholder: 'Nota breve opcional de sueño / apertura…'
  });

  function updateSleepCalcSummary(day) {
    const wake = day.sueno?.hora_despertar || day.checkins?.despertar || null;
    const prevBed = prevDay?.sueno?.hora_acostarse_m ?? null;
    const auto = computeAutoSleepMinutes(wake, prevBed);
    if (day.sueno?.sueno_manual_m !== null && day.sueno?.sueno_manual_m !== undefined) {
      sleepSummaryEl.textContent = `🛌 Sueño manual: ${formatDurationHM(day.sueno.sueno_manual_m)} (${day.sueno.sueno_manual_m} m)`;
    } else if (auto) {
      sleepSummaryEl.textContent = `☀️ Despertar ${auto.wakeHHMM} − Ayer ${auto.prevBedHHMM} = ${formatDurationHM(auto.sueno_m)}`;
    } else if (wake) {
      sleepSummaryEl.textContent = `☀️ Despertar ${wake} (falta hora de acostarse de ayer para cálculo automático)`;
    } else {
      sleepSummaryEl.textContent = 'Sin datos suficientes de sueño (regla de huecos: null).';
    }
  }

  function paintBedSlider(day) {
    const isFinde = day.jornada_tipo === 'finde' || day.jornada_tipo === 'festivo';
    const zoom = isFinde ? SUENO_ZOOM_FINDE : SUENO_ZOOM_LAB;
    const val = day.sueno?.hora_acostarse_m ?? null;
    const outOfZoom = val !== null && (val < zoom.hora_min || val > zoom.hora_max);
    const useFull = full24h || outOfZoom;
    const min = useFull ? LOGICAL_DAY_CUTOFF_M : zoom.hora_min;
    const max = useFull ? LOGICAL_DAY_END_M : zoom.hora_max;

    bedRange.min = String(min);
    bedRange.max = String(max);
    bedMinLbl.textContent = minsToHHMM(min);
    bedMaxLbl.textContent = minsToHHMM(max);
    bedModeLbl.textContent = useFull ? 'Rango 24h' : zoom.label;
    zoomBtn.textContent = useFull ? 'Zoom' : 'Ver 24h';

    if (val === null) {
      bedValBadge.textContent = '—';
      bedValBadge.classList.add('is-null');
      bedRange.classList.add('is-null');
      bedRange.value = String(Math.round((min + max) / 2));
      bedFill.style.opacity = '0';
    } else {
      bedValBadge.textContent = minsToHHMM(val);
      bedValBadge.classList.remove('is-null');
      bedRange.classList.remove('is-null');
      bedRange.value = String(val);
      const pct = ((val - min) / (max - min)) * 100;
      bedFill.style.opacity = '1';
      bedFill.style.left = '0%';
      bedFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      bedFill.style.backgroundColor = 'var(--eje-ocio)';
    }
  }

  const initDay = ensureDayRecord(fechaIso);
  wakeInput.value = initDay.sueno?.hora_despertar || initDay.checkins?.despertar || '';
  manualSleepInput.value = initDay.sueno?.sueno_manual_m ?? '';
  noteInput.value = initDay.sueno?.nota_breve || '';

  const saveSuenoPatch = (patch, repaintBed = false) => {
    const saved = saveDayPatch(fechaIso, { sueno: patch, ...(patch.hora_despertar !== undefined ? { checkins: { despertar: patch.hora_despertar } } : {}) });
    scheduleAutoSync();
    updateSleepCalcSummary(saved);
    if (repaintBed) paintBedSlider(saved);
  };

  wakeInput.addEventListener('change', () => saveSuenoPatch({ hora_despertar: wakeInput.value || null }));
  manualSleepInput.addEventListener('input', () => {
    const v = manualSleepInput.value === '' ? null : Math.max(0, Math.min(960, Math.round(Number(manualSleepInput.value))));
    saveSuenoPatch({ sueno_manual_m: Number.isNaN(v) ? null : v });
  });
  noteInput.addEventListener('input', () => saveSuenoPatch({ nota_breve: noteInput.value.trim() || null }));
  bedRange.addEventListener('input', () => saveSuenoPatch({ hora_acostarse_m: Number(bedRange.value) }, true));
  zoomBtn.addEventListener('click', () => { full24h = !full24h; paintBedSlider(ensureDayRecord(fechaIso)); });

  const calidadSlider = createFloatSlider({
    label: 'Calidad de descanso (0.00–10.00)',
    min: 0, max: 10, value: initDay.sueno?.descanso_0_10 ?? null,
    leftLabel: '0 · Fatal', rightLabel: '10 · Reparador',
    onChange: (v) => saveSuenoPatch({ descanso_0_10: v })
  });

  const sleepCard = el('section', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('h2', { className: 'card-title', textContent: '☀️ Apertura y sueño' }),
      el('span', { className: 'contract-meta', textContent: 'TS-04' })
    ]),
    sleepSummaryEl,
    el('div', { className: 'form-grid-2' }, [
      el('div', { className: 'field' }, [
        el('span', { className: 'micro-label', textContent: 'Hora despertar' }),
        el('div', { className: 'row-actions' }, [
          wakeInput,
          el('button', { type: 'button', className: 'btn-xs', textContent: 'Ahora', onClick: () => {
            const hhmm = minsToHHMM(nowLogicalMins());
            wakeInput.value = hhmm;
            saveSuenoPatch({ hora_despertar: hhmm });
            consoleCtrl.refresh();
          } }),
          el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '×', onClick: () => { wakeInput.value = ''; saveSuenoPatch({ hora_despertar: null }); consoleCtrl.refresh(); } })
        ])
      ]),
      el('label', { className: 'field' }, [
        el('span', { className: 'micro-label', textContent: 'Sueño manual (_m)' }),
        manualSleepInput
      ])
    ]),
    el('div', { className: 'float-slider' }, [
      el('div', { className: 'field-head' }, [
        el('span', { className: 'field-label', textContent: 'Hora de acostarse (este día)' }),
        el('div', { className: 'slider-controls' }, [
          bedValBadge,
          zoomBtn,
          el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '×', title: 'Dejar vacío (null)', onClick: () => saveSuenoPatch({ hora_acostarse_m: null }, true) })
        ])
      ]),
      el('div', { className: 'slider-wrap' }, [
        el('div', { className: 'slider-track' }, [bedFill]),
        bedRange
      ]),
      el('div', { className: 'slider-anchors' }, [bedMinLbl, bedModeLbl, bedMaxLbl])
    ]),
    calidadSlider.element,
    noteInput
  ]);

  const consoleHost = el('div');
  const tasksHost = el('div');
  const habitsHost = el('div');
  container.append(sleepCard, consoleHost, tasksHost, habitsHost);

  updateSleepCalcSummary(initDay);
  paintBedSlider(initDay);

  const consoleCtrl = renderLiveConsole(consoleHost, {
    onBlocksCreated: () => thCtrl.refreshTasks()
  });
  const thCtrl = renderTasksAndHabits(tasksHost, habitsHost, {
    onStartTaskSession: (task) => {
      startLinkedLiveSession(task);
      consoleCtrl.refresh();
    }
  });
}
