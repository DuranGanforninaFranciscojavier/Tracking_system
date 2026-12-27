/**
 * js/ui/float-slider.js — Slider float continuo Poka-Yoke (null '—' vs 0.00)
 */
import { roundFloat2 } from '../utils/curves.js';
import { el } from './dom.js';

/**
 * Crea un control deslizante continuo con distinción estricta entre null y 0.00.
 * @param {object} opts
 * @returns {{ element: HTMLElement, setValue: (v: number|null) => void, getValue: () => number|null }}
 */
export function createFloatSlider(opts = {}) {
  const {
    label = '',
    labelBadge = null,
    min = 0,
    max = 10,
    step = 0.01,
    value = null,
    bipolar = false,
    leftLabel = '',
    midLabel = '',
    rightLabel = '',
    unit = '',
    accentVar = '--accent',
    onChange = () => {}
  } = opts;

  let currentVal = roundFloat2(value);

  const valBadge = el('span', { className: 'val-badge is-null', textContent: '—' });
  const btnZero = el('button', {
    type: 'button',
    className: 'btn-xs btn-ghost',
    title: 'Establecer 0.00 verificado',
    textContent: '0.00'
  });
  const btnNull = el('button', {
    type: 'button',
    className: 'btn-xs btn-ghost',
    title: 'Dejar vacío (null)',
    textContent: '×'
  });

  const fillEl = el('div', { className: 'slider-fill' });
  const track = el('div', { className: 'slider-track' }, [
    bipolar ? el('div', { className: 'slider-center-mark' }) : null,
    fillEl
  ]);

  const range = el('input', {
    className: 'range-input is-null',
    type: 'range',
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(bipolar ? 0 : min),
    'aria-label': label || 'Valor continuo'
  });

  function paint(val) {
    currentVal = roundFloat2(val);
    const accentColor = `var(${accentVar})`;
    if (currentVal === null) {
      valBadge.textContent = '—';
      valBadge.classList.add('is-null');
      valBadge.style.color = '';
      range.classList.add('is-null');
      range.value = String(bipolar ? 0 : min);
      fillEl.style.opacity = '0';
      return;
    }

    const clamped = Math.max(min, Math.min(max, currentVal));
    currentVal = clamped;
    const prefix = bipolar && clamped > 0 ? '+' : '';
    valBadge.textContent = `${prefix}${clamped.toFixed(2)}${unit}`;
    valBadge.classList.remove('is-null');
    valBadge.style.color = accentVar === '--accent' ? '' : accentColor;
    range.classList.remove('is-null');
    range.value = String(clamped);
    fillEl.style.opacity = '1';

    const pct = ((clamped - min) / (max - min)) * 100;
    if (bipolar) {
      const zeroPct = ((0 - min) / (max - min)) * 100;
      if (clamped >= 0) {
        fillEl.style.left = `${zeroPct}%`;
        fillEl.style.width = `${Math.max(0, pct - zeroPct)}%`;
        fillEl.style.backgroundColor = accentColor;
      } else {
        fillEl.style.left = `${pct}%`;
        fillEl.style.width = `${Math.max(0, zeroPct - pct)}%`;
        fillEl.style.backgroundColor = 'var(--status-danger)';
      }
    } else {
      fillEl.style.left = '0%';
      fillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      fillEl.style.backgroundColor = accentColor;
    }
  }

  range.addEventListener('input', () => {
    const next = roundFloat2(parseFloat(range.value));
    paint(next);
    onChange(currentVal);
  });

  btnZero.addEventListener('click', () => {
    paint(0);
    onChange(0);
  });

  btnNull.addEventListener('click', () => {
    paint(null);
    onChange(null);
  });

  const anchors = (leftLabel || midLabel || rightLabel)
    ? el('div', { className: 'slider-anchors' }, [
      el('span', { textContent: leftLabel }),
      el('span', { textContent: midLabel }),
      el('span', { textContent: rightLabel })
    ])
    : null;

  const labelNode = labelBadge
    ? el('div', { className: 'row-actions' }, [
      el('span', { className: 'field-label', textContent: label }),
      typeof labelBadge === 'string' ? el('span', { className: 'contract-meta mono', textContent: labelBadge }) : labelBadge
    ])
    : el('span', { className: 'field-label', textContent: label });

  const element = el('div', { className: 'float-slider' }, [
    el('div', { className: 'field-head' }, [
      labelNode,
      el('div', { className: 'slider-controls' }, [valBadge, btnZero, btnNull])
    ]),
    el('div', { className: 'slider-wrap' }, [track, range]),
    anchors
  ]);

  paint(currentVal);

  return {
    element,
    setValue: paint,
    getValue: () => currentVal
  };
}
