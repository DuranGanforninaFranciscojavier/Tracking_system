/**
 * js/ui/preset-editor.js — Formulario CRUD de presets configurables de Tareas (TS-13)
 */
import {
  PRESET_GROUPINGS,
  PRESET_LAYOUTS,
  PRESET_ORDERS,
  normalizeTaskPreset
} from '../catalogs/task-presets.js';
import {
  TASK_AREAS,
  TASK_ENTORNOS,
  TASK_ENTORNO_META,
  TASK_ESTADOS,
  TASK_MODOS,
  TASK_MODO_META,
  TASK_PESOS
} from '../utils/tasks.js';
import { el } from './dom.js';

function makeMultiChecks(label, items, selected, formatter) {
  const chosen = new Set(selected || []);
  const row = el('div', { className: 'chip-row' }, items.map((it) => {
    const btn = el('button', {
      type: 'button',
      className: `chip${chosen.has(it) ? ' is-selected' : ''}`,
      textContent: formatter ? formatter(it) : it,
      onClick: () => {
        if (chosen.has(it)) chosen.delete(it);
        else chosen.add(it);
        btn.classList.toggle('is-selected', chosen.has(it));
      }
    });
    return btn;
  }));
  return {
    element: el('div', { className: 'field' }, [el('span', { className: 'micro-label', textContent: label }), row]),
    getValues: () => [...chosen]
  };
}

/**
 * Crea formulario inline para añadir, editar o eliminar un preset de tareas.
 * @param {{ preset?: object|null, canDelete?: boolean, onSave?: (preset: object) => void, onDelete?: (id: string) => void, onCancel?: () => void }} opts
 */
export function createPresetEditorForm({ preset = null, canDelete = false, onSave, onDelete, onCancel }) {
  const isEdit = Boolean(preset?.id);
  const f = preset?.filtros || {};

  const inIcono = el('input', { type: 'text', placeholder: 'Emoji', value: preset?.icono || '📌', maxLength: 4 });
  const inNombre = el('input', { type: 'text', placeholder: 'Nombre preset…', required: true, value: preset?.nombre || '' });

  const inLayout = el('select', { 'aria-label': 'Layout' }, PRESET_LAYOUTS.map((l) => el('option', { value: l, textContent: l })));
  inLayout.value = preset?.layout || 'lista';

  const inGroup = el('select', { 'aria-label': 'Agrupar' }, PRESET_GROUPINGS.map((g) => el('option', { value: g, textContent: g.replace('_', ' ') })));
  inGroup.value = preset?.agrupar_por || 'prioridad_bandas';

  const orderLabels = { prioridad: 'Importancia', orden_plan: 'Plan (ATC)', fecha_limite: 'Fecha límite', progreso_desc: 'Progreso', peso_asc: 'Estimación' };
  const inOrder = el('select', { 'aria-label': 'Orden' }, PRESET_ORDERS.map((o) => el('option', { value: o, textContent: orderLabels[o] || o.replace('_', ' ') })));
  inOrder.value = preset?.orden || 'prioridad';

  const inModo = el('select', { 'aria-label': 'Modo' }, [
    el('option', { value: 'todos', textContent: 'Todos' }),
    el('option', { value: 'auto', textContent: 'Auto (Live)' }),
    ...TASK_MODOS.map((m) => el('option', { value: m, textContent: `${TASK_MODO_META[m].icon} ${TASK_MODO_META[m].label}` }))
  ]);
  inModo.value = f.modo_vinculado || 'todos';

  const estadosPick = makeMultiChecks('Estados', TASK_ESTADOS, f.estados || ['activa']);
  const entornoPick = makeMultiChecks('Entorno', TASK_ENTORNOS, f.entornos || [], (e) => `${TASK_ENTORNO_META[e].icon} ${TASK_ENTORNO_META[e].label}`);
  const pesoPick = makeMultiChecks('Peso', TASK_PESOS, f.pesos || []);
  const areaPick = makeMultiChecks('Área', TASK_AREAS, f.areas || [], (a) => a.replace('_', '/'));

  const chkLive = el('input', { type: 'checkbox', checked: Boolean(preset?.en_live) });
  const chkHojas = el('input', { type: 'checkbox', checked: Boolean(f.solo_hojas) });
  const chkLim = el('input', { type: 'checkbox', checked: Boolean(f.con_fecha_limite) });
  const chkArch = el('input', { type: 'checkbox', checked: Boolean(f.mostrar_archivo) });

  const form = el('form', {
    className: 'inline-form task-editor-grid',
    onSubmit: (e) => {
      e.preventDefault();
      const nombre = inNombre.value.trim();
      if (!nombre) return;
      const next = normalizeTaskPreset({
        id: isEdit ? preset.id : `pre_${Date.now().toString(36)}`,
        icono: inIcono.value.trim() || '📌',
        nombre,
        layout: inLayout.value,
        agrupar_por: inGroup.value,
        orden: inOrder.value,
        en_live: chkLive.checked,
        filtros: {
          estados: estadosPick.getValues().length ? estadosPick.getValues() : ['activa'],
          modo_vinculado: inModo.value,
          entornos: entornoPick.getValues(),
          pesos: pesoPick.getValues(),
          areas: areaPick.getValues(),
          solo_hojas: chkHojas.checked,
          con_fecha_limite: chkLim.checked,
          mostrar_archivo: chkArch.checked,
          solo_archivo: false
        }
      });
      onSave?.(next);
    }
  }, [
    el('div', { className: 'form-grid-2' }, [inIcono, inNombre]),
    el('div', { className: 'form-grid-2' }, [
      el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Vista' }), inLayout]),
      el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Grupo' }), inGroup])
    ]),
    el('div', { className: 'form-grid-2' }, [
      el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Orden' }), inOrder]),
      el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Modo' }), inModo])
    ]),
    estadosPick.element,
    entornoPick.element,
    pesoPick.element,
    areaPick.element,
    el('div', { className: 'preset-flags-row' }, [
      el('label', { className: 'preset-check-label' }, [chkLive, '⚡ En Live']),
      el('label', { className: 'preset-check-label' }, [chkHojas, 'Solo hojas']),
      el('label', { className: 'preset-check-label' }, [chkLim, 'Con fecha']),
      el('label', { className: 'preset-check-label' }, [chkArch, 'Archivo'])
    ]),
    el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
      isEdit && canDelete
        ? el('button', { type: 'button', className: 'btn-xs btn-danger', textContent: '🗑️ Borrar', onClick: () => onDelete?.(preset.id) })
        : el('span'),
      el('div', { className: 'row-actions' }, [
        el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Cancelar', onClick: () => onCancel?.() }),
        el('button', { type: 'submit', className: 'btn-xs btn-primary', textContent: 'Guardar' })
      ])
    ])
  ]);

  return form;
}
