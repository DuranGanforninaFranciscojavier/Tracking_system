/**
 * js/ui/compact-picker.js — Selección múltiple compacta en 1 fila (píldoras activas + botón '+')
 */
import { el, setChildren } from './dom.js';

/**
 * Muestra solo las píldoras seleccionadas + botón '+' que abre/cierra el catálogo.
 * @param {{ label: string, selectedIds: string[], options: Array<{ id: string, label: string, title?: string }>, onToggle: (id: string) => void, emptyText?: string }} opts
 * @returns {{ element: HTMLElement, refresh: (nextSelected: string[], nextOptions?: Array<{ id: string, label: string, title?: string }>) => void }}
 */
export function createCompactMultiSelect(opts) {
  let selectedIds = [...(opts.selectedIds || [])];
  let options = [...(opts.options || [])];
  let trayOpen = false;
  const emptyText = opts.emptyText || 'Sin opciones';

  const rowEl = el('div', { className: 'compact-multi-row' });
  const trayEl = el('div', { className: 'compact-picker-tray', hidden: true });
  const addBtn = el('button', {
    type: 'button',
    className: 'btn-xs compact-add-btn',
    textContent: '+',
    title: `Añadir ${opts.label || ''}`.trim(),
    'aria-expanded': 'false',
    onClick: () => {
      trayOpen = !trayOpen;
      addBtn.setAttribute('aria-expanded', String(trayOpen));
      addBtn.textContent = trayOpen ? '−' : '+';
      trayEl.hidden = !trayOpen;
    }
  });

  function labelFor(id) {
    const found = options.find((o) => o.id === id);
    return found ? found.label : id;
  }

  function render() {
    const selChips = selectedIds.map((id) => el('button', {
      type: 'button',
      className: 'chip is-selected',
      textContent: `${labelFor(id)} ×`,
      onClick: () => opts.onToggle(id)
    }));
    setChildren(rowEl, [...selChips, addBtn]);

    const trayItems = options.length
      ? options.map((opt) => {
        const on = selectedIds.includes(opt.id);
        return el('button', {
          type: 'button',
          className: `chip${on ? ' is-selected' : ''}`,
          textContent: opt.label,
          title: opt.title || null,
          onClick: () => opts.onToggle(opt.id)
        });
      })
      : [el('span', { className: 'subtext', textContent: emptyText })];
    setChildren(trayEl, trayItems);
    trayEl.hidden = !trayOpen;
  }

  const element = el('div', { className: 'compact-picker' }, [
    opts.label ? el('span', { className: 'micro-label', textContent: opts.label }) : null,
    rowEl,
    trayEl
  ]);

  render();

  return {
    element,
    refresh: (nextSelected, nextOptions) => {
      selectedIds = [...(nextSelected || [])];
      if (Array.isArray(nextOptions)) options = [...nextOptions];
      render();
    }
  };
}
