/**
 * js/ui/steps-editor.js — Editor reutilizable de pasos_json con escala micro (±5m / ±20m) (TS-22)
 */
import { parsePasosJson } from '../utils/tasks.js';
import { el, setChildren } from './dom.js';

const MICRO_DELTAS = [-20, -5, 5, 20];

/**
 * Construye editor interactivo para pasos_json ({ titulo, estimado_m, duracion_m, hecha }).
 * @param {Array<object>} initialSteps
 * @param {{ onChange?: (steps: Array<object>) => void }} [opts]
 */
export function buildStepsEditor(initialSteps = [], opts = {}) {
  const steps = parsePasosJson(initialSteps).map((s) => ({ ...s }));
  let openAdjustIdx = -1;

  const listHost = el('div', { className: 'task-band-list', style: 'gap:0.25rem;' });
  const textIn = el('input', { type: 'text', placeholder: 'Nuevo paso…', 'aria-label': 'Título del micro-paso' });
  const minIn = el('input', { type: 'number', min: '1', max: '480', step: '1', value: '15', 'aria-label': 'Minutos del micro-paso' });

  const emit = () => {
    paint();
    opts.onChange?.(steps.map((s) => ({ ...s })));
  };

  function paint() {
    setChildren(listHost, steps.map((st, idx) => {
      const adjustBar = openAdjustIdx === idx
        ? el('div', { className: 'row-actions', style: 'justify-content:flex-end;gap:0.25rem;padding-top:0.2rem;' }, MICRO_DELTAS.map((d) => el('button', {
          type: 'button',
          className: 'btn-xs mono',
          textContent: d > 0 ? `+${d}m` : `${d}m`,
          onClick: () => {
            st.estimado_m = Math.max(1, Math.min(480, st.estimado_m + d));
            emit();
          }
        })))
        : null;

      return el('div', { className: 'steps-item-wrap' }, [
        el('div', { className: 'steps-row' }, [
          el('input', {
            type: 'checkbox',
            checked: st.hecha,
            'aria-label': 'Paso hecho',
            onChange: (e) => { st.hecha = Boolean(e.currentTarget.checked); emit(); }
          }),
          el('span', { className: `steps-row-text${st.hecha ? ' is-done' : ''}`, textContent: st.titulo }),
          el('button', {
            type: 'button',
            className: `btn-xs mono${openAdjustIdx === idx ? ' is-active' : ' btn-ghost'}`,
            textContent: `${st.estimado_m}m`,
            title: 'Ajustar estimación (±5m / ±20m)',
            onClick: () => { openAdjustIdx = openAdjustIdx === idx ? -1 : idx; paint(); }
          }),
          el('button', {
            type: 'button',
            className: 'btn-xs btn-ghost',
            textContent: '×',
            'aria-label': 'Quitar paso',
            onClick: () => {
              if (openAdjustIdx === idx) openAdjustIdx = -1;
              steps.splice(idx, 1);
              emit();
            }
          })
        ]),
        adjustBar
      ]);
    }));
  }

  const root = el('div', { className: 'steps-editor' }, [
    el('span', { className: 'micro-label', textContent: 'Micro-pasos (escala ±5m / ±20m)' }),
    listHost,
    el('div', { className: 'steps-add-row' }, [
      textIn,
      minIn,
      el('button', {
        type: 'button',
        className: 'btn-xs',
        textContent: '+ Paso',
        'aria-label': 'Añadir micro-paso',
        onClick: () => {
          const titulo = textIn.value.trim();
          const est = Math.max(1, Math.min(480, Math.round(Number(minIn.value) || 15)));
          if (!titulo) { textIn.focus(); return; }
          steps.push({ titulo, estimado_m: est, duracion_m: 0, hecha: false });
          textIn.value = '';
          emit();
        }
      })
    ])
  ]);

  paint();
  return { element: root, getSteps: () => steps.map((s) => ({ ...s })), focusInput: () => textIn.focus() };
}
