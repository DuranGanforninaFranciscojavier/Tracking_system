/**
 * js/ui/task-views-nav.js — Navegación jerárquica 2+4 de la bandeja de Tareas en Live (TS-17)
 */
import {
  PRIMARY_TASK_VIEWS,
  SECONDARY_TASK_VIEWS,
  getTaskViewById
} from '../catalogs/task-views.js';
import { el } from './dom.js';

/**
 * Construye el selector compacto 2+4 (Ahora + Explorar en 1 toque, y botón discreto Otras ▾ con Sofá/Salidas/Mapa/Archivo)
 * más la descripción contextual visible solo en modo ⓘ (.info-only).
 * @param {{
 *   activeViewId: string,
 *   menuOpen: boolean,
 *   countShown: number,
 *   collapsed: boolean,
 *   onSelectView: (id: string) => void,
 *   onToggleMenu: () => void
 * }} opts
 */
export function buildTaskViewsNav({ activeViewId, menuOpen, countShown, collapsed, onSelectView, onToggleMenu }) {
  const activeView = getTaskViewById(activeViewId);
  const activeSecondary = SECONDARY_TASK_VIEWS.find((v) => v.id === activeView.id) || null;

  const primaryBtns = PRIMARY_TASK_VIEWS.map((v) => el('button', {
    type: 'button',
    className: `task-view-primary${activeView.id === v.id ? ' is-active' : ''}`,
    'aria-pressed': String(activeView.id === v.id),
    textContent: `${v.icono} ${v.nombre}`,
    onClick: () => onSelectView(v.id)
  }));

  const secondaryToggleBtn = el('button', {
    type: 'button',
    className: `task-view-more${activeSecondary ? ' is-active' : ''}${menuOpen ? ' is-open' : ''}`,
    'aria-expanded': String(Boolean(menuOpen)),
    'aria-label': activeSecondary ? `Otra vista activa: ${activeSecondary.nombre}` : 'Otras vistas de tareas',
    textContent: activeSecondary ? `${activeSecondary.icono} ${activeSecondary.nombre} ▾` : 'Otras ▾',
    onClick: () => onToggleMenu()
  });

  const navRow = el('div', { className: 'task-views-nav' }, [
    ...primaryBtns,
    secondaryToggleBtn,
    !collapsed ? el('span', { className: 'pill mono', textContent: String(countShown) }) : null
  ]);

  const secondaryMenu = menuOpen
    ? el('div', { className: 'task-view-menu', role: 'menu', 'aria-label': 'Vistas secundarias de tareas' },
      SECONDARY_TASK_VIEWS.map((v) => el('button', {
        type: 'button',
        role: 'menuitem',
        className: `task-view-menu-item${activeView.id === v.id ? ' is-active' : ''}`,
        textContent: `${v.icono} ${v.nombre}`,
        onClick: () => onSelectView(v.id)
      }))
    )
    : null;

  const infoDesc = el('div', {
    className: 'task-view-info info-only',
    role: 'note',
    textContent: `ⓘ ${activeView.icono} ${activeView.nombre}: ${activeView.descripcion}`
  });

  return { navRow, secondaryMenu, infoDesc };
}
