/**
 * js/ui/tasks-habits-panel.js — Bandeja Live con navegación 2+4 de Tareas y Hábitos de hoy (TS-17)
 */
import { createTimeBlock } from '../schema.js';
import { getActiveHabitsForDay } from '../catalogs/habits.js';
import { computeDayMetrics } from '../projections.js';
import {
  ensureDayRecord, getActiveDateIso, getActiveTaskView, getDayRecord, getExplorerWagons,
  getHabitsCfg, getHechasPorPadre, getPlanningConfig, getRecentHechasCache, getTasksCache, getWorkSchedule,
  listLocalDayRecords, saveDayRecord, saveExplorerWagons, setActiveTaskView
} from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { reopenTask } from '../task-gate.js';
import { buildSchedulePlan } from '../utils/scheduler.js';
import { setHabitDayState } from '../utils/habits-day.js';
import { buildTaskTree, formatShortTaskLabel } from '../utils/tasks.js';
import { nowLogicalMins, shiftIsoDate } from '../utils/time.js';
import { el, setChildren, showToast } from './dom.js';
import { createFloatSlider } from './float-slider.js';
import { completeTaskAction, createTaskEditorForm } from './task-editor.js';
import { renderExplorerView } from './task-explorer.js';
import { renderTaskViewContent } from './task-list-renderer.js';
import { buildTaskViewsNav } from './task-views-nav.js';

function countWeeklyCompletions(habitId, refFechaIso) {
  let count = 0;
  for (let i = -6; i <= 0; i++) {
    const rec = getDayRecord(shiftIsoDate(refFechaIso, i));
    if (rec?.registros_habito?.[habitId]?.estado === 'cumplido') count++;
  }
  return count;
}

function syncHabitAutoBlock(day, habit, reg) {
  if (!habit.categoria_default) return;
  const mins = Number(reg?.metadatos?.minutos_m || 0);
  const blocks = [...(day.bloques_tiempo || [])];
  if (reg.estado === 'cumplido' && mins >= 5) {
    const existingIdx = blocks.findIndex((b) => b.id === reg.bloque_id);
    if (existingIdx >= 0) {
      const b = blocks[existingIdx];
      blocks[existingIdx] = createTimeBlock({ ...b, fin_m: Math.min(1740, b.inicio_m + mins) });
    } else {
      const startM = Math.min(1710, Math.round(nowLogicalMins() / 5) * 5);
      const nb = createTimeBlock({
        inicio_m: startM, fin_m: Math.min(1740, startM + mins),
        eje_1_intencion: habit.categoria_default, eje_2_compania: 'solo',
        objeto_ref_tipo: 'habito', objeto_ref_id: habit.id, objeto_tags: [habit.id], origen: 'auto_habito'
      });
      reg.bloque_id = nb.id;
      blocks.push(nb);
    }
    day.bloques_tiempo = blocks;
  }
}

export function renderTasksAndHabits(tasksHost, habitsHost, opts = {}) {
  let taskFormState = null;
  let tasksCollapsed = false;
  let habitsCollapsed = false;
  let secondaryMenuOpen = false;
  let explorerBreadcrumbs = [];
  let explorerOrder = 'indice_simple';
  let sofaOrder = 'indice_simple';
  let salidasOrder = 'indice_simple';
  let hideSofaFriccion = false;
  const expandedTaskIds = new Set();
  const treeOpenIds = new Set();
  const bandOpenState = {};
  const expandedMeta = new Set();

  function renderTasks() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const activeViewId = getActiveTaskView();
    const tree = buildTaskTree(getTasksCache(), getHechasPorPadre());
    const schedule = buildSchedulePlan(tree, {
      refDateIso: fechaIso,
      dayRecords: listLocalDayRecords(),
      todayRecord: day,
      workSchedule: getWorkSchedule(),
      planningConfig: getPlanningConfig()
    });
    const metrics = computeDayMetrics(day, { habitsCfg: getHabitsCfg() });
    const activeSess = day.checkins?.active_session;
    const activeTaskId = activeSess?.objeto_ref_tipo === 'tarea' ? activeSess.objeto_ref_id : null;

    const sharedCtx = {
      expandedIds: expandedTaskIds,
      treeOpenIds,
      bandOpenState,
      schedule,
      scheduleMap: schedule.by_id,
      hechasRecientes: getRecentHechasCache(),
      refDateIso: fechaIso,
      hideSofaFriccion,
      activeTaskId,
      sofaOrder,
      salidasOrder,
      taskMinsMap: metrics.task_mins,
      onRerender: renderTasks,
      onToggle: (id) => { if (expandedTaskIds.has(id)) expandedTaskIds.delete(id); else expandedTaskIds.add(id); renderTasks(); },
      onStart: (node) => opts.onStartTaskSession?.(node),
      onComplete: (node) => { completeTaskAction(node); renderTasks(); },
      onReopen: (node) => {
        const res = reopenTask(node.id, { refDateIso: fechaIso, immediateSync: true });
        showToast(res.ok ? `Reabierta: ${formatShortTaskLabel(node.titulo)}` : (res.error || 'No se pudo reabrir'));
        renderTasks();
      },
      onAddChild: (node) => { tasksCollapsed = false; taskFormState = { task: null, parentId: node.id }; renderTasks(); },
      onEdit: (node) => { tasksCollapsed = false; taskFormState = { task: node, parentId: node.padre_id }; renderTasks(); },
      onEditSteps: (node) => { tasksCollapsed = false; taskFormState = { task: node, parentId: node.padre_id, focusSteps: true }; renderTasks(); },
      onFocusConsole: () => opts.onFocusConsole?.(),
      onToggleSofaFriccion: () => { hideSofaFriccion = !hideSofaFriccion; renderTasks(); },
      onSofaOrderChange: (ord) => { sofaOrder = ord; renderTasks(); },
      onSalidasOrderChange: (ord) => { salidasOrder = ord; renderTasks(); },
      onWagonsChange: (nextWagons) => { saveExplorerWagons(nextWagons); explorerBreadcrumbs = []; renderTasks(); },
      onOrderChange: (ord) => { explorerOrder = ord; renderTasks(); },
      onPushCrumb: (crumb) => { explorerBreadcrumbs = [...explorerBreadcrumbs, crumb]; renderTasks(); },
      onPopCrumb: () => { explorerBreadcrumbs = explorerBreadcrumbs.slice(0, -1); renderTasks(); },
      onResetCrumbs: () => { explorerBreadcrumbs = []; renderTasks(); }
    };

    const listHost = el('div');
    let countShown = 0;
    if (!tasksCollapsed) {
      if (activeViewId === 'explorar') {
        countShown = renderExplorerView(listHost, tree, {
          wagons: getExplorerWagons(),
          breadcrumbs: explorerBreadcrumbs,
          order: explorerOrder
        }, sharedCtx);
      } else {
        countShown = renderTaskViewContent(listHost, activeViewId, tree, sharedCtx);
      }
    }

    const { navRow, secondaryMenu, infoDesc } = buildTaskViewsNav({
      activeViewId,
      menuOpen: secondaryMenuOpen && !tasksCollapsed,
      countShown,
      collapsed: tasksCollapsed,
      onSelectView: (id) => {
        setActiveTaskView(id);
        secondaryMenuOpen = false;
        tasksCollapsed = false;
        renderTasks();
      },
      onToggleMenu: () => {
        secondaryMenuOpen = !secondaryMenuOpen;
        if (secondaryMenuOpen) tasksCollapsed = false;
        renderTasks();
      }
    });

    const form = !tasksCollapsed && taskFormState
      ? createTaskEditorForm({
        task: taskFormState.task,
        initialParentId: taskFormState.parentId,
        treeNodes: tree.nodes,
        focusSteps: Boolean(taskFormState.focusSteps),
        onSave: () => { taskFormState = null; renderTasks(); },
        onCancel: () => { taskFormState = null; renderTasks(); }
      })
      : null;

    setChildren(tasksHost, [el('section', { className: 'card' }, [
      el('div', { className: 'card-header task-tray-head' }, [
        navRow,
        el('div', { className: 'row-actions' }, [
          el('button', {
            type: 'button',
            className: `btn-xs${taskFormState && !tasksCollapsed ? ' is-active' : ''}`,
            textContent: taskFormState && !tasksCollapsed ? '✕' : '➕',
            title: 'Nueva tarea',
            'aria-label': 'Nueva tarea',
            onClick: () => {
              if (tasksCollapsed) { tasksCollapsed = false; taskFormState = { task: null, parentId: 'ninguno' }; }
              else taskFormState = taskFormState ? null : { task: null, parentId: 'ninguno' };
              renderTasks();
            }
          }),
          el('button', {
            type: 'button',
            className: 'block-toggle-btn',
            title: 'Colapsar / desplegar Tareas',
            'aria-label': 'Colapsar o desplegar Tareas',
            'aria-expanded': String(!tasksCollapsed),
            textContent: tasksCollapsed ? '▸' : '▾',
            onClick: () => { tasksCollapsed = !tasksCollapsed; secondaryMenuOpen = false; renderTasks(); }
          })
        ])
      ]),
      secondaryMenu,
      infoDesc,
      form,
      tasksCollapsed ? null : listHost
    ])]);
  }

  function renderHabits() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const habits = getActiveHabitsForDay(getHabitsCfg(), day.jornada_tipo).filter((h) => h.rol !== 'marco');
    const metrics = computeDayMetrics(day, { habitsCfg: getHabitsCfg() });

    const rows = habits.map((h) => {
      const reg = day.registros_habito?.[h.id] || { habito_id: h.id, estado: null, metadatos: {}, bloque_id: null };
      const weeklyBadge = h.cadencia === 'semanal_n' ? ` · ${countWeeklyCompletions(h.id, fechaIso)}/${h.semanal_n} sem` : '';
      const saveHabit = (estado, metaPatch = null, rerender = true) => {
        const fresh = ensureDayRecord(fechaIso);
        const curReg = fresh.registros_habito?.[h.id] || { habito_id: h.id, estado: null, metadatos: {}, bloque_id: null };
        const nextReg = { ...curReg, habito_id: h.id, estado, metadatos: metaPatch ? { ...(curReg.metadatos || {}), ...metaPatch } : (curReg.metadatos || {}), updated_at_iso: new Date().toISOString() };
        syncHabitAutoBlock(fresh, h, nextReg);
        fresh.registros_habito = { ...fresh.registros_habito, [h.id]: nextReg };
        const dState = h.rol === 'regla' ? (estado || 'pendiente') : (estado === 'cumplido' ? 'hecho' : (estado === 'fallado' ? 'omitido' : 'pendiente'));
        fresh.habitos_dia = setHabitDayState(fresh.habitos_dia || {}, h, dState, { bloque_id: nextReg.bloque_id, datos: nextReg.metadatos });
        saveDayRecord(fresh, { enqueue: true });
        scheduleAutoSync();
        if (rerender) renderHabits();
      };
      const states = h.tipo === 'restriccion' ? [['cumplido', '✓'], ['fallado', '✗'], ['na', 'N/A']] : [['cumplido', '✓'], ['fallado', '✗']];
      const hasMeta = h.tipo === 'con_datos';
      const metaNodes = [];
      if (hasMeta && expandedMeta.has(h.id)) {
        const ms = h.meta_schema || {};
        if (Array.isArray(ms.momento)) {
          metaNodes.push(el('div', { className: 'chip-row' }, ms.momento.map((m) =>
            el('button', { type: 'button', className: `chip${reg.metadatos?.momento === m ? ' is-selected' : ''}`, textContent: m, onClick: () => saveHabit(m === 'sin_ducha' ? 'fallado' : 'cumplido', { momento: m }) })
          )));
        }
        if (Array.isArray(ms.opciones)) {
          metaNodes.push(el('div', { className: 'chip-row' }, ms.opciones.map((op) =>
            el('button', { type: 'button', className: `chip${reg.metadatos?.opcion === op ? ' is-selected' : ''}`, textContent: op, onClick: () => saveHabit('cumplido', { opcion: op }) })
          )));
        }
        if (ms.minutos_m) {
          const mIn = el('input', { type: 'number', min: '0', max: '600', step: '5', placeholder: 'min', value: reg.metadatos?.minutos_m ?? '', style: 'width:5rem;', onChange: () => saveHabit(reg.estado || 'cumplido', { minutos_m: mIn.value === '' ? null : Number(mIn.value) }, false) });
          metaNodes.push(el('label', { className: 'row-actions' }, [el('span', { className: 'subtext', textContent: 'Minutos' }), mIn]));
        }
        if (ms.porcentaje_pct) {
          const pk = h.id === 'ducha' ? 'fria_pct' : 'porcentaje_pct';
          metaNodes.push(createFloatSlider({ label: ms.porcentaje_label || '%', min: 0, max: 100, step: 1, unit: '%', value: reg.metadatos?.[pk] ?? null, leftLabel: '0%', rightLabel: '100%', onChange: (v) => saveHabit(reg.estado || 'cumplido', { [pk]: v }, false) }).element);
        }
        if (ms.intensidad_0_10) {
          metaNodes.push(createFloatSlider({ label: 'Intensidad', min: 0, max: 10, value: reg.metadatos?.intensidad_0_10 ?? null, leftLabel: '0', rightLabel: '10', onChange: (v) => saveHabit(reg.estado || 'cumplido', { intensidad_0_10: v }, false) }).element);
        }
      }
      return el('div', { className: 'habit-item' }, [
        el('div', { className: 'habit-top' }, [
          el('div', {}, [
            el('div', { className: 'habit-title', textContent: `${h.icono} ${h.nombre}${h.micro_victoria ? ' ⭐' : ''}` }),
            el('div', { className: 'subtext', textContent: `${h.franja}${weeklyBadge}` })
          ]),
          el('div', { className: 'row-actions' }, [
            ...states.map(([st, lbl]) => el('button', { type: 'button', className: `btn-xs${reg.estado === st ? ' is-active' : ''}`, textContent: lbl, onClick: () => saveHabit(reg.estado === st ? null : st) })),
            hasMeta ? el('button', { type: 'button', className: `btn-xs btn-ghost${expandedMeta.has(h.id) ? ' is-active' : ''}`, textContent: '⋯', title: 'Detalle', onClick: () => { if (expandedMeta.has(h.id)) expandedMeta.delete(h.id); else expandedMeta.add(h.id); renderHabits(); } }) : null
          ])
        ]),
        metaNodes.length ? el('div', { className: 'habit-meta-box' }, metaNodes) : null
      ]);
    });

    setChildren(habitsHost, [el('section', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title' }, ['🌱 Hábitos ', el('span', { className: 'pill', textContent: `${(metrics.habitos_hechos_n ?? 0) + (metrics.reglas_cumplidas_n ?? 0)}/${habits.length}` })]),
        el('div', { className: 'row-actions' }, [
          el('span', { className: 'contract-meta', textContent: day.jornada_tipo }),
          el('button', {
            type: 'button',
            className: 'block-toggle-btn',
            title: 'Colapsar / desplegar Hábitos',
            'aria-label': 'Colapsar o desplegar Hábitos',
            'aria-expanded': String(!habitsCollapsed),
            textContent: habitsCollapsed ? '▸' : '▾',
            onClick: () => { habitsCollapsed = !habitsCollapsed; renderHabits(); }
          })
        ])
      ]),
      habitsCollapsed ? null : (rows.length ? el('div', { className: 'item-list' }, rows) : el('div', { className: 'empty-hint', textContent: 'Sin hábitos' }))
    ])]);
  }

  renderTasks();
  renderHabits();
  return { refreshTasks: renderTasks, refreshHabits: renderHabits };
}
