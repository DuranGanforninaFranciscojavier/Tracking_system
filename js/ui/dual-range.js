/**
 * js/ui/dual-range.js — Selector táctil de doble punto acotado + edición manual HH:MM
 */
import {
  LOGICAL_DAY_CUTOFF_M,
  LOGICAL_DAY_END_M,
  formatDurationHM,
  hhmmToLogicalMins,
  minsToHHMM
} from '../utils/time.js';
import { el, setChildren } from './dom.js';

/**
 * Crea un selector de rango de doble punto sincronizado con edición manual HH:MM.
 * Expande dinámicamente sus extremos si el bloque o el input manual los superan.
 * @param {object} opts
 * @returns {{ element: HTMLElement, setRange: (s: number, e: number) => void, setColorVar: (v: string) => void }}
 */
export function createDualTimeRange(opts = {}) {
  const {
    inicioM = 960,
    finM = 990,
    minM = LOGICAL_DAY_CUTOFF_M,
    maxM = LOGICAL_DAY_END_M,
    stepM = 5,
    colorVar = '--accent',
    headerExtra = null,
    onChange = () => {}
  } = opts;

  let curMinM = Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(minM, Math.floor(inicioM / stepM) * stepM));
  let curMaxM = Math.min(LOGICAL_DAY_END_M, Math.max(maxM, Math.ceil(finM / stepM) * stepM));
  if (curMaxM < Math.min(LOGICAL_DAY_END_M, curMinM + stepM * 2)) {
    curMaxM = Math.min(LOGICAL_DAY_END_M, curMinM + stepM * 2);
  }
  let curStart = Math.max(curMinM, Math.min(curMaxM - stepM, Math.round(inicioM)));
  let curEnd = Math.max(curStart + stepM, Math.min(curMaxM, Math.round(finM)));
  let curColorVar = colorVar;

  const summary = el('span', { className: 'val-badge mono' });
  const fillEl = el('div', { className: 'slider-fill' });
  const track = el('div', { className: 'slider-track' }, [fillEl]);
  const anchorsEl = el('div', { className: 'slider-anchors' });

  const timeStartIn = el('input', {
    type: 'time',
    className: 'dual-time-field mono',
    'aria-label': 'Hora de inicio manual'
  });

  const timeEndIn = el('input', {
    type: 'time',
    className: 'dual-time-field mono',
    'aria-label': 'Hora de fin manual'
  });

  const inStart = el('input', {
    className: 'range-input dual-range-input',
    type: 'range',
    min: String(curMinM),
    max: String(curMaxM),
    step: String(stepM),
    value: String(curStart),
    'aria-label': 'Hora inicio'
  });

  const inEnd = el('input', {
    className: 'range-input dual-range-input',
    type: 'range',
    min: String(curMinM),
    max: String(curMaxM),
    step: String(stepM),
    value: String(curEnd),
    'aria-label': 'Hora fin'
  });

  function paint() {
    if (curStart < curMinM) {
      curMinM = Math.max(LOGICAL_DAY_CUTOFF_M, Math.floor(curStart / stepM) * stepM);
    }
    if (curEnd > curMaxM) {
      curMaxM = Math.min(LOGICAL_DAY_END_M, Math.ceil(curEnd / stepM) * stepM);
    }
    inStart.min = String(curMinM);
    inEnd.min = String(curMinM);
    inStart.max = String(curMaxM);
    inEnd.max = String(curMaxM);

    const dur = Math.max(stepM, curEnd - curStart);
    summary.textContent = `${minsToHHMM(curStart)}–${minsToHHMM(curEnd)} · ${formatDurationHM(dur)}`;
    inStart.value = String(curStart);
    inEnd.value = String(curEnd);
    if (document.activeElement !== timeStartIn) timeStartIn.value = minsToHHMM(curStart);
    if (document.activeElement !== timeEndIn) timeEndIn.value = minsToHHMM(curEnd);

    const span = Math.max(stepM, curMaxM - curMinM);
    const leftPct = ((curStart - curMinM) / span) * 100;
    const rightPct = ((curEnd - curMinM) / span) * 100;
    fillEl.style.left = `${leftPct}%`;
    fillEl.style.width = `${Math.max(0.5, rightPct - leftPct)}%`;
    fillEl.style.backgroundColor = `var(${curColorVar})`;
    inStart.style.zIndex = curStart > curMaxM - 120 ? '5' : '3';
    inEnd.style.zIndex = '4';

    const ticks = [minsToHHMM(curMinM)];
    if (curMinM < 900 && curMaxM > 1020) ticks.push('16:00');
    if (curMinM < 1230 && curMaxM > 1350) ticks.push('21:30');
    ticks.push(curMaxM === LOGICAL_DAY_END_M ? '05:00+1' : minsToHHMM(curMaxM));
    setChildren(anchorsEl, ticks.map((t) => el('span', { textContent: t })));
  }

  inStart.addEventListener('input', () => {
    let val = Math.round(Number(inStart.value));
    if (val > curEnd - stepM) val = curEnd - stepM;
    curStart = Math.max(curMinM, val);
    paint();
    onChange(curStart, curEnd);
  });

  inEnd.addEventListener('input', () => {
    let val = Math.round(Number(inEnd.value));
    if (val < curStart + stepM) val = curStart + stepM;
    curEnd = Math.min(curMaxM, val);
    paint();
    onChange(curStart, curEnd);
  });

  const applyStartTime = (resetInvalid) => {
    const parsed = hhmmToLogicalMins(timeStartIn.value);
    if (parsed === null) { if (resetInvalid) timeStartIn.value = minsToHHMM(curStart); return; }
    curStart = Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(LOGICAL_DAY_END_M - stepM, parsed));
    if (curEnd < curStart + stepM) curEnd = Math.min(LOGICAL_DAY_END_M, curStart + stepM);
    paint();
    onChange(curStart, curEnd);
  };
  timeStartIn.addEventListener('input', () => applyStartTime(false));
  timeStartIn.addEventListener('change', () => applyStartTime(true));

  const applyEndTime = (resetInvalid) => {
    const parsed = hhmmToLogicalMins(timeEndIn.value);
    if (parsed === null) { if (resetInvalid) timeEndIn.value = minsToHHMM(curEnd); return; }
    curEnd = Math.max(LOGICAL_DAY_CUTOFF_M + stepM, Math.min(LOGICAL_DAY_END_M, parsed));
    if (curStart > curEnd - stepM) curStart = Math.max(LOGICAL_DAY_CUTOFF_M, curEnd - stepM);
    paint();
    onChange(curStart, curEnd);
  };
  timeEndIn.addEventListener('input', () => applyEndTime(false));
  timeEndIn.addEventListener('change', () => applyEndTime(true));

  const element = el('div', { className: 'dual-range' }, [
    el('div', { className: 'field-head' }, [
      el('span', { className: 'micro-label', textContent: 'Horario' }),
      el('div', { className: 'row-actions' }, [summary, headerExtra])
    ]),
    el('div', { className: 'dual-time-inputs' }, [
      el('label', { className: 'dual-time-label' }, [
        el('span', { className: 'subtext', textContent: 'Inicio' }),
        timeStartIn
      ]),
      el('label', { className: 'dual-time-label' }, [
        el('span', { className: 'subtext', textContent: 'Fin' }),
        timeEndIn
      ])
    ]),
    el('div', { className: 'slider-wrap' }, [track, inStart, inEnd]),
    anchorsEl
  ]);

  paint();

  return {
    element,
    setRange: (s, e) => {
      curStart = Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(LOGICAL_DAY_END_M - stepM, Math.round(s)));
      curEnd = Math.max(curStart + stepM, Math.min(LOGICAL_DAY_END_M, Math.round(e)));
      paint();
    },
    setColorVar: (v) => { curColorVar = v; paint(); }
  };
}
