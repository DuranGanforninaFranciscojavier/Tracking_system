/**
 * js/ui/sleep-panel.js — Cuerpos adaptativos para los hitos Despertar y Acostarse
 */
import { getDayRecord, saveDayPatch } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import {
  LOGICAL_DAY_CUTOFF_M,
  LOGICAL_DAY_END_M,
  SUENO_ZOOM_FINDE,
  SUENO_ZOOM_LAB,
  computeAutoSleepMinutes,
  formatDurationHM,
  hhmmToLogicalMins,
  minsToHHMM,
  shiftIsoDate
} from '../utils/time.js';
import { el } from './dom.js';
import { createFloatSlider } from './float-slider.js';

/**
 * Construye el cuerpo adaptativo simplificado del hito Despertar:
 * solo slider bipolar "Descanso" (-10..+10) con cuadro pequeño de horas calculadas al lado.
 * @param {object} day
 * @param {string} fechaIso
 * @returns {HTMLElement[]}
 */
export function buildDespertarAdaptiveBody(day, fechaIso) {
  const prevDay = getDayRecord(shiftIsoDate(fechaIso, -1));
  const wake = day.sueno?.hora_despertar || day.checkins?.despertar || null;
  const prevBedM = prevDay?.sueno?.hora_acostarse_m ?? hhmmToLogicalMins(prevDay?.checkins?.acostarse);
  const auto = computeAutoSleepMinutes(wake, prevBedM);
  const manualM = day.sueno?.sueno_manual_m;
  const sleepM = manualM !== null && manualM !== undefined
    ? Math.round(Number(manualM))
    : (auto ? auto.sueno_m : null);

  const sleepTitle = auto
    ? `Sueño calculado: ${auto.prevBedHHMM} ayer → ${auto.wakeHHMM} hoy`
    : (sleepM !== null ? 'Sueño registrado (solo lectura)' : 'Falta hora de acostarse de ayer o despertar');

  const sleepChip = el('span', {
    className: 'contract-meta mono',
    title: sleepTitle,
    textContent: sleepM !== null ? `🛌 ${formatDurationHM(sleepM)}` : '🛌 —'
  });

  const descansoSlider = createFloatSlider({
    label: 'Descanso',
    labelBadge: sleepChip,
    min: -10,
    max: 10,
    bipolar: true,
    value: day.sueno?.descanso_m10_10 ?? null,
    leftLabel: '-10 · Fatal',
    midLabel: '0 · Neutro',
    rightLabel: '+10 · Reparador',
    onChange: (v) => {
      saveDayPatch(fechaIso, { sueno: { descanso_m10_10: v } });
      scheduleAutoSync();
    }
  }).element;

  return [descansoSlider];
}

/**
 * Construye los controles adaptativos del hito Acostarse:
 * acostarse_energia_m10_10 (-10 a +10) y ajuste visual de hora de acostarse.
 * @param {object} day
 * @param {string} fechaIso
 * @param {() => void} onRefresh
 * @returns {HTMLElement[]}
 */
export function buildAcostarseAdaptiveBody(day, fechaIso, onRefresh) {
  let full24h = false;
  const isFinde = day.jornada_tipo === 'finde' || day.jornada_tipo === 'festivo';
  const zoom = isFinde ? SUENO_ZOOM_FINDE : SUENO_ZOOM_LAB;

  const bedValBadge = el('span', { className: 'val-badge is-null mono', textContent: '—' });
  const bedRange = el('input', { className: 'range-input is-null', type: 'range', step: '5', 'aria-label': 'Ajuste visual acostarse' });
  const bedFill = el('div', { className: 'slider-fill' });
  const bedMinLbl = el('span');
  const bedModeLbl = el('span');
  const bedMaxLbl = el('span');
  const zoomBtn = el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Ver 24h' });

  const paintBed = (curDay) => {
    const val = curDay.sueno?.hora_acostarse_m ?? hhmmToLogicalMins(curDay.checkins?.acostarse);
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
  };

  bedRange.addEventListener('input', () => {
    const m = Number(bedRange.value);
    const saved = saveDayPatch(fechaIso, {
      sueno: { hora_acostarse_m: m },
      checkins: { acostarse: minsToHHMM(m) }
    });
    scheduleAutoSync();
    paintBed(saved);
  });
  bedRange.addEventListener('change', () => onRefresh());
  zoomBtn.addEventListener('click', () => { full24h = !full24h; paintBed(day); });
  paintBed(day);

  const energiaSlider = createFloatSlider({
    label: '⚡ Energía al acostarse (-10.00 a +10.00)',
    min: -10,
    max: 10,
    bipolar: true,
    value: day.sueno?.acostarse_energia_m10_10 ?? null,
    leftLabel: '-10 · Muy cansado',
    midLabel: '0 · Neutro',
    rightLabel: '+10 · Hiperactivo',
    onChange: (v) => {
      saveDayPatch(fechaIso, { sueno: { acostarse_energia_m10_10: v } });
      scheduleAutoSync();
    }
  }).element;

  const bedSliderBox = el('div', { className: 'float-slider' }, [
    el('div', { className: 'field-head' }, [
      el('span', { className: 'micro-label', textContent: 'Ajuste visual de hora' }),
      el('div', { className: 'slider-controls' }, [bedValBadge, zoomBtn])
    ]),
    el('div', { className: 'slider-wrap' }, [el('div', { className: 'slider-track' }, [bedFill]), bedRange]),
    el('div', { className: 'slider-anchors' }, [bedMinLbl, bedModeLbl, bedMaxLbl])
  ]);

  return [energiaSlider, bedSliderBox];
}
