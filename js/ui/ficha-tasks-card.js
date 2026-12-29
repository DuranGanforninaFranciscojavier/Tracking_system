/**
 * js/ui/ficha-tasks-card.js — Tarjeta global de Tareas y Presets en Ficha (independiente de fecha_iso)
 */
import { ARCHIVO_VIEW_PRESET, INBOX_VIEW_PRESET } from '../catalogs/task-presets.js';
import {
  getActiveDateIso,
  getHechasPorPadre,
  getPlanningConfig,
  getTaskPresets,
  getTasksCache,
  listLocalDayRecords,
  saveTaskPresets
} from '../store.js';
import { buildSchedulePlan } from '../utils/scheduler.js';
import { buildTaskTree } from '../utils/tasks.js';
import { el, setChildren, showToast } from './dom.js';
import { createPresetEditorForm } from './preset-editor.js';
import { completeTaskAction, createTaskEditorForm } from './task-editor.js';
import { renderPresetTaskList } from './task-list-renderer.js';

/**
 * Monta en host la tarjeta global de Tareas y Presets (no depende de la fecha activa).
 * @param {HTMLElement} host
 * @param {{ onStartTaskSession?: (task: object) => void }} [opts]
 */
export function renderFichaTasksCard(host, opts = {}) {
  let selectedPresetId = getTaskPresets()[0]?.id || 'ahora';
  let taskFormState = null; // { task: object|null, parentId: string }
  let presetFormState = null; // { preset: object|null }
  let collapsed = false;
  const expandedIds = new Set();
  const treeOpenIds = new Set();
  const bandOpenState = { p34: true, p12: false };

  function getActivePreset(presets) {
    if (selectedPresetId === INBOX_VIEW_PRESET.id) return INBOX_VIEW_PRESET;
    if (selectedPresetId === ARCHIVO_VIEW_PRESET.id) return ARCHIVO_VIEW_PRESET;
    return presets.find((p) => p.id === selectedPresetId) || presets[0] || INBOX_VIEW_PRESET;
  }

  function render() {
    const presets = getTaskPresets();
    const activePreset = getActivePreset(presets);
    const isSpecial = activePreset.id === INBOX_VIEW_PRESET.id || activePreset.id === ARCHIVO_VIEW_PRESET.id;
    const tree = buildTaskTree(getTasksCache(), getHechasPorPadre());
    const schedule = buildSchedulePlan(tree, {
      refDateIso: getActiveDateIso(),
      dayRecords: listLocalDayRecords(),
      planningConfig: getPlanningConfig()
    });
    const listHost = el('div');

    const countShown = collapsed ? 0 : renderPresetTaskList(listHost, tree, activePreset, {
      expandedIds,
      treeOpenIds,
      bandOpenState,
      liveMode: null,
      scheduleMap: schedule.by_id,
      onRerender: render,
      onToggle: (id) => { if (expandedIds.has(id)) expandedIds.delete(id); else expandedIds.add(id); render(); },
      onStart: (node) => opts.onStartTaskSession?.(node),
      onComplete: (node) => { completeTaskAction(node); render(); },
      onAddChild: (node) => { presetFormState = null; taskFormState = { task: null, parentId: node.id }; collapsed = false; render(); },
      onEdit: (node) => { presetFormState = null; taskFormState = { task: node, parentId: node.padre_id }; collapsed = false; render(); }
    });

    const presetBar = el('div', { className: 'preset-bar' }, [
      ...presets.map((p) => el('button', {
        type: 'button',
        className: `preset-chip${activePreset.id === p.id ? ' is-active' : ''}${p.en_live ? ' is-live' : ''}`,
        textContent: `${p.icono} ${p.nombre}`,
        title: p.en_live ? 'Visible en Live' : 'Solo Ficha',
        onClick: () => { selectedPresetId = p.id; collapsed = false; render(); }
      })),
      el('button', {
        type: 'button',
        className: `preset-chip${activePreset.id === INBOX_VIEW_PRESET.id ? ' is-active' : ''}`,
        textContent: '📥 Inbox',
        onClick: () => { selectedPresetId = INBOX_VIEW_PRESET.id; collapsed = false; render(); }
      }),
      el('button', {
        type: 'button',
        className: `preset-chip${activePreset.id === ARCHIVO_VIEW_PRESET.id ? ' is-active' : ''}`,
        textContent: '🗄️ Archivo',
        onClick: () => { selectedPresetId = ARCHIVO_VIEW_PRESET.id; collapsed = false; render(); }
      })
    ]);

    const actionsBar = el('div', { className: 'row-actions', style: 'flex-wrap:wrap;' }, [
      !isSpecial ? el('button', {
        type: 'button',
        className: `btn-xs${activePreset.en_live ? ' is-active' : ''}`,
        textContent: activePreset.en_live ? '⚡ Live' : 'Live',
        title: 'Mostrar u ocultar este preset en el bucle de Live',
        onClick: () => {
          const next = presets.map((p) => (p.id === activePreset.id ? { ...p, en_live: !p.en_live } : p));
          saveTaskPresets(next);
          showToast(activePreset.en_live ? 'Quitado de Live' : 'Añadido a Live');
          render();
        }
      }) : null,
      !isSpecial ? el('button', {
        type: 'button',
        className: 'btn-xs btn-ghost',
        textContent: '✎ Preset',
        onClick: () => { taskFormState = null; presetFormState = { preset: activePreset }; collapsed = false; render(); }
      }) : null,
      el('button', {
        type: 'button',
        className: 'btn-xs btn-ghost',
        textContent: '➕ Preset',
        onClick: () => { taskFormState = null; presetFormState = { preset: null }; collapsed = false; render(); }
      }),
      el('button', {
        type: 'button',
        className: 'btn-xs btn-primary',
        textContent: '➕ Tarea',
        onClick: () => { presetFormState = null; taskFormState = { task: null, parentId: 'ninguno' }; collapsed = false; render(); }
      })
    ].filter(Boolean));

    const editorEl = taskFormState
      ? createTaskEditorForm({
        task: taskFormState.task,
        initialParentId: taskFormState.parentId,
        treeNodes: tree.nodes,
        onSave: () => { taskFormState = null; render(); },
        onCancel: () => { taskFormState = null; render(); }
      })
      : (presetFormState
        ? createPresetEditorForm({
          preset: presetFormState.preset,
          canDelete: presets.length > 1,
          onSave: (saved) => {
            const exists = presets.some((p) => p.id === saved.id);
            const next = exists ? presets.map((p) => (p.id === saved.id ? saved : p)) : [...presets, saved];
            saveTaskPresets(next);
            selectedPresetId = saved.id;
            presetFormState = null;
            showToast(`Preset: ${saved.nombre}`);
            render();
          },
          onDelete: (id) => {
            const next = presets.filter((p) => p.id !== id);
            saveTaskPresets(next);
            selectedPresetId = next[0]?.id || INBOX_VIEW_PRESET.id;
            presetFormState = null;
            showToast('Preset eliminado');
            render();
          },
          onCancel: () => { presetFormState = null; render(); }
        })
        : null);

    setChildren(host, [el('section', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title' }, [
          '📌 Tareas y Presets ',
          !collapsed ? el('span', { className: 'pill mono', textContent: String(countShown) }) : null
        ]),
        el('button', {
          type: 'button',
          className: 'block-toggle-btn',
          'aria-label': 'Colapsar o desplegar Tareas y Presets',
          'aria-expanded': String(!collapsed),
          textContent: collapsed ? '▸' : '▾',
          onClick: () => { collapsed = !collapsed; render(); }
        })
      ]),
      collapsed ? null : el('div', { className: 'task-editor-grid' }, [presetBar, actionsBar, editorEl, listHost])
    ])]);
  }

  render();
  return { refresh: render };
}
