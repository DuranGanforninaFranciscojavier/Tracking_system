/**
 * js/ui/inspector-panel.js — Inspector técnico (CSV 43 cols, Eventos_Atomicos y Raw JSON)
 */
import { buildAtomicEvents, buildDailyCsv } from '../projections.js';
import { ensureDayRecord, getActiveDateIso, getDayRecord, getHabitsCfg } from '../store.js';
import { shiftIsoDate } from '../utils/time.js';
import { el, setChildren, showToast } from './dom.js';

/**
 * Renderiza el Inspector técnico para la fecha activa dentro de container.
 * @param {HTMLElement} container
 */
export function renderInspectorPanel(container) {
  let techTab = 'csv';

  function render() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const habitsCfg = getHabitsCfg();
    const prevDay = getDayRecord(shiftIsoDate(fechaIso, -1));
    const codeBox = el('pre', { className: 'code-box' });

    if (techTab === 'json') codeBox.textContent = JSON.stringify(buildAtomicEvents(day), null, 2);
    else if (techTab === 'csv') codeBox.textContent = buildDailyCsv(day, { habitsCfg, prevDayRecord: prevDay });
    else codeBox.textContent = JSON.stringify(day, null, 2);

    setChildren(container, [
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title', textContent: '🔬 Inspector técnico' }),
        el('span', { className: 'contract-meta mono', textContent: fechaIso })
      ]),
      el('p', {
        className: 'subtext',
        textContent: 'Vista de solo lectura de la proyección actual: CSV (43 columnas), Eventos_Atomicos y raw_state_json.'
      }),
      el('div', { className: 'row-actions' }, [
        [['csv', '📄 CSV (43 cols)'], ['json', '{ } Eventos'], ['raw', '🧬 Raw v3.1']].map(([id, lbl]) =>
          el('button', {
            type: 'button',
            className: `btn-xs${techTab === id ? ' is-active' : ' btn-ghost'}`,
            textContent: lbl,
            onClick: () => { techTab = id; render(); }
          })
        ),
        el('button', {
          type: 'button',
          className: 'btn-xs',
          textContent: '📋 Copiar',
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(codeBox.textContent || '');
              showToast('Copiado al portapapeles');
            } catch {
              showToast('No se pudo copiar automáticamente');
            }
          }
        })
      ]),
      codeBox
    ]);
  }

  render();
}
