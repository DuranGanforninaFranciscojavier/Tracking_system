/**
 * js/ui/dual-range.js — Selector táctil de doble punto (rango horario 05:00–05:00+1)
 */
import { formatDurationHM, minsToHHMM } from '../utils/time.js';
import { el } from './dom.js';

/**
 * Crea un selector de rango de doble punto sincronizado con separación mínima de 5 m.
 * @param {object} opts
 * @returns {{ element: HTMLElement, setRange: (s: number, e: number) => void, setColorVar: (v: string) => void }}
 */
export function createDualTimeRange(opts = {}) {
  const {
    inicioM = 960,
    finM = 990,
    minM = 300,
    maxM = 1740,
    stepM = 5,
    colorVar = '--accent',
    onChange = () => {}
  } = opts;

  let curStart = Math.max(minM, Math.min(maxM - stepM, Math.round(inicioM)));
  let curEnd = Math.max(curStart + stepM, Math.min(maxM, Math.round(finM)));
  let curColorVar = colorVar;

  const summary = el('span', { className: 'val-badge mono' });
  const fillEl = el('div', { className: 'slider-fill' });
  const track = el('div', { className: 'slider-track' }, [fillEl]);

  const inStart = el('input', {
    className: 'range-input dual-range-input',
    type: 'range',
    min: String(minM),
    max: String(maxM),
    step: String(stepM),
    value: String(curStart),
    'aria-label': 'Hora inicio'
  });

  const inEnd = el('input', {
    className: 'range-input dual-range-input',
    type: 'range',
    min: String(minM),
    max: String(maxM),
    step: String(stepM),
    value: String(curEnd),
    'aria-label': 'Hora fin'
  });

  function paint() {
    const dur = Math.max(stepM, curEnd - curStart);
    summary.textContent = `${minsToHHMM(curStart)}–${minsToHHMM(curEnd)} · ${formatDurationHM(dur)}`;
    inStart.value = String(curStart);
    inEnd.value = String(curEnd);
    const span = maxM - minM;
    const leftPct = ((curStart - minM) / span) * 100;
    const rightPct = ((curEnd - minM) / span) * 100;
    fillEl.style.left = `${leftPct}%`;
    fillEl.style.width = `${Math.max(0.5, rightPct - leftPct)}%`;
    fillEl.style.backgroundColor = `var(${curColorVar})`;
    inStart.style.zIndex = curStart > maxM - 120 ? '5' : '3';
    inEnd.style.zIndex = '4';
  }

  inStart.addEventListener('input', () => {
    let val = Math.round(Number(inStart.value));
    if (val > curEnd - stepM) val = curEnd - stepM;
    curStart = Math.max(minM, val);
    paint();
    onChange(curStart, curEnd);
  });

  inEnd.addEventListener('input', () => {
    let val = Math.round(Number(inEnd.value));
    if (val < curStart + stepM) val = curStart + stepM;
    curEnd = Math.min(maxM, val);
    paint();
    onChange(curStart, curEnd);
  });

  const element = el('div', { className: 'dual-range' }, [
    el('div', { className: 'field-head' }, [
      el('span', { className: 'micro-label', textContent: 'Horario' }),
      summary
    ]),
    el('div', { className: 'slider-wrap' }, [track, inStart, inEnd]),
    el('div', { className: 'slider-anchors' }, [
      el('span', { textContent: minsToHHMM(minM) }),
      el('span', { textContent: '16:00' }),
      el('span', { textContent: '21:30' }),
      el('span', { textContent: minsToHHMM(maxM) })
    ])
  ]);

  paint();

  return {
    element,
    setRange: (s, e) => {
      curStart = Math.max(minM, Math.min(maxM - stepM, Math.round(s)));
      curEnd = Math.max(curStart + stepM, Math.min(maxM, Math.round(e)));
      paint();
    },
    setColorVar: (v) => { curColorVar = v; paint(); }
  };
}
