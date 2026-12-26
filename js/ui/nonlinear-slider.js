/**
 * js/ui/nonlinear-slider.js — Control de coactividad Capa 4 con zoom 5–25%
 */
import { pctToSliderPos, projectCoactivityMinutes, sliderPosToPct } from '../utils/curves.js';
import { el } from './dom.js';

/**
 * Crea un slider no lineal 0–100% conectado a curves.js y minutos efectivos.
 * @param {object} opts
 * @returns {{ element: HTMLElement, updateDuration: (durM: number|null) => void, setPct: (pct: number) => void }}
 */
export function createNonlinearPctSlider(opts = {}) {
  const {
    label = '',
    icon = '',
    pctValue = 25,
    durationM = null,
    onChange = () => {},
    onRemove = null
  } = opts;

  let currentPct = Math.max(0, Math.min(100, Number(pctValue) || 0));
  let currentDurM = durationM;

  const badge = el('span', { className: 'val-badge' });
  const fillEl = el('div', { className: 'slider-fill' });
  const track = el('div', { className: 'slider-track' }, [
    el('div', { className: 'nl-tick', style: 'left:12%;' }),
    el('div', { className: 'nl-tick', style: 'left:57%;' }),
    el('div', { className: 'nl-tick', style: 'left:88%;' }),
    fillEl
  ]);

  const range = el('input', {
    className: 'range-input',
    type: 'range',
    min: '0',
    max: '1000',
    step: '1',
    value: String(Math.round(pctToSliderPos(currentPct) * 1000)),
    'aria-label': `Intensidad ${label}`
  });

  function formatPct(pct) {
    return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
  }

  function paint() {
    const pos = pctToSliderPos(currentPct);
    const effM = projectCoactivityMinutes(currentDurM, currentPct);
    badge.textContent = effM !== null ? `${formatPct(currentPct)} · ${effM}m` : formatPct(currentPct);
    range.value = String(Math.round(pos * 1000));
    fillEl.style.left = '0%';
    fillEl.style.width = `${pos * 100}%`;
    fillEl.style.backgroundColor = currentPct >= 99.5 ? 'var(--status-warn)' : 'var(--accent)';
  }

  function setPct(nextPct, emit = false) {
    currentPct = Math.max(0, Math.min(100, Number(nextPct) || 0));
    paint();
    if (emit) onChange(currentPct);
  }

  range.addEventListener('input', () => {
    const pos01 = Number(range.value) / 1000;
    currentPct = sliderPosToPct(pos01);
    paint();
    onChange(currentPct);
  });

  const quickRow = el('div', { className: 'row-actions' }, [
    [10, 25, 100].map((preset) => el('button', {
      type: 'button',
      className: 'btn-xs btn-ghost',
      textContent: `${preset}%`,
      onClick: () => setPct(preset, true)
    })),
    onRemove ? el('button', {
      type: 'button',
      className: 'btn-xs btn-ghost',
      title: 'Quitar coactividad',
      textContent: '×',
      onClick: () => onRemove()
    }) : null
  ]);

  const element = el('div', { className: 'nl-slider' }, [
    el('div', { className: 'field-head' }, [
      el('span', { className: 'field-label', textContent: `${icon ? `${icon} ` : ''}${label}` }),
      el('div', { className: 'slider-controls' }, [badge, quickRow])
    ]),
    el('div', { className: 'slider-wrap' }, [track, range]),
    el('div', { className: 'nl-anchors' }, [
      el('span', { textContent: '0%' }),
      el('span', { style: 'left:12%;', textContent: '5%' }),
      el('span', { style: 'left:57%;', textContent: '25%' }),
      el('span', { style: 'left:88%;', textContent: '90%' }),
      el('span', { textContent: '100%' })
    ])
  ]);

  paint();

  return {
    element,
    updateDuration: (durM) => { currentDurM = durM; paint(); },
    setPct: (pct) => setPct(pct, false)
  };
}
