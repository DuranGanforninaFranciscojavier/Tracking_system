/**
 * js/ui/tasks-habits-panel.js — Bandeja Pendientes A:I y Hábitos de hoy (TS-04)
 */
import { createTimeBlock } from '../schema.js';
import { getActiveHabitsForDay } from '../catalogs/habits.js';
import { computeDayMetrics } from '../projections.js';
import {
  enqueueTaskMutation,
  ensureDayRecord,
  getActiveDateIso,
  getDayRecord,
  getHabitsCfg,
  getTasksCache,
  saveDayPatch,
  saveDayRecord,
  setTasksCache
} from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { formatShortTaskLabel } from '../utils/tasks.js';
import { nowLogicalMins, shiftIsoDate } from '../utils/time.js';
import { el, setChildren, showToast } from './dom.js';
import { createFloatSlider } from './float-slider.js';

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
        inicio_m: startM,
        fin_m: Math.min(1740, startM + mins),
        eje_1_intencion: habit.categoria_default,
        eje_2_compania: 'solo',
        objeto_ref_tipo: 'habito',
        objeto_ref_id: habit.id,
        objeto_tags: [habit.id],
        origen: 'auto_habito'
      });
      reg.bloque_id = nb.id;
      blocks.push(nb);
    }
    day.bloques_tiempo = blocks;
  }
}

/**
 * Renderiza tarjetas de Pendientes Compartidos (A:I) y Hábitos de hoy.
 * @param {HTMLElement} tasksHost
 * @param {HTMLElement} habitsHost
 * @param {{ onStartTaskSession?: (task: object) => void }} [opts]
 */
export function renderTasksAndHabits(tasksHost, habitsHost, opts = {}) {
  let showInboxForm = false;
  let tasksCollapsed = false;
  let habitsCollapsed = false;
  const expandedMeta = new Set();

  function renderTasks() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const metrics = computeDayMetrics(day, { habitsCfg: getHabitsCfg() });
    const focusTasks = getTasksCache().filter((t) => ['hoy', 'semana', 'inbox'].includes(t.estado));

    const form = !tasksCollapsed && showInboxForm ? buildInboxForm(() => { showInboxForm = false; renderTasks(); }) : null;

    const listEl = tasksCollapsed ? null : (focusTasks.length
      ? el('div', { className: 'item-list' }, focusTasks.slice(0, 12).map((t) => {
        const totalM = Number(t.minutos_acumulados || 0) + Number(metrics.task_mins[t.id] || 0);
        return el('div', { className: 'task-item' }, [
          el('div', { className: 'task-top' }, [
            el('div', {}, [
              el('div', { className: 'task-title', textContent: formatShortTaskLabel(t.titulo), title: t.titulo }),
              t.siguiente_paso_5m ? el('div', { className: 'subtext', textContent: `⚡ ${t.siguiente_paso_5m}` }) : null
            ]),
            el('span', { className: 'pill mono', textContent: `${totalM}m` })
          ]),
          el('div', { className: 'row-actions' }, [
            t.proyecto ? el('span', { className: 'contract-meta', textContent: t.proyecto }) : null,
            el('span', { className: 'contract-meta', textContent: t.estado }),
            el('button', { type: 'button', className: 'btn-xs btn-primary', textContent: '▶', title: 'Iniciar tramo', 'aria-label': 'Iniciar tramo', onClick: () => opts.onStartTaskSession?.(t) }),
            el('button', { type: 'button', className: 'btn-xs', textContent: '✓ Hecha', onClick: () => completeTask(t) }),
            el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '↪ +1d', onClick: () => postponeTask(t) })
          ])
        ]);
      }))
      : el('div', { className: 'empty-hint', textContent: 'Sin tareas' }));

    setChildren(tasksHost, [el('section', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title' }, [
          '📌 Tareas ',
          el('span', { className: 'pill', textContent: String(focusTasks.length) })
        ]),
        el('div', { className: 'row-actions' }, [
          el('button', {
            type: 'button',
            className: `btn-xs${showInboxForm && !tasksCollapsed ? ' is-active' : ''}`,
            textContent: showInboxForm && !tasksCollapsed ? '✕ Cerrar' : '➕ Nueva',
            onClick: () => {
              if (tasksCollapsed) { tasksCollapsed = false; showInboxForm = true; }
              else showInboxForm = !showInboxForm;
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
            onClick: () => { tasksCollapsed = !tasksCollapsed; renderTasks(); }
          })
        ])
      ]),
      form,
      listEl
    ])]);
  }

  function buildInboxForm(onDone) {
    const inTitle = el('input', { type: 'text', placeholder: 'Título…', required: true });
    const inStep = el('input', { type: 'text', placeholder: '⚡ Primer paso…' });
    const inProj = el('input', { type: 'text', placeholder: 'Proyecto' });
    const inEst = el('select', {}, ['inbox', 'hoy', 'semana'].map((s) => el('option', { value: s, textContent: s })));
    const inMode = el('select', {}, [['', 'Modo'], ['foco', '🎯 Foco'], ['gestion', '🔧 Gestión'], ['cuidado', '💪 Cuidado'], ['ocio', '🎮 Ocio']].map(([v, l]) => el('option', { value: v, textContent: l })));
    const inMovil = el('select', {}, [['', 'Móvil'], ['si', '📱 Sí'], ['no', '💻 No']].map(([v, l]) => el('option', { value: v, textContent: l })));
    const inProp = el('input', { type: 'date', title: 'Propuesta' });
    const inLim = el('input', { type: 'date', title: 'Límite' });

    const form = el('form', {
      className: 'inline-form',
      onSubmit: (e) => {
        e.preventDefault();
        const titulo = inTitle.value.trim();
        if (!titulo) return;
        const localId = `local_${Date.now().toString(36)}`;
        const payload = {
          titulo, estado: inEst.value, siguiente_paso_5m: inStep.value.trim(),
          proyecto: inProj.value.trim(), modo_sugerido: inMode.value,
          apto_movil: inMovil.value, fecha_propuesta: inProp.value, fecha_limite: inLim.value
        };
        setTasksCache([{ id: localId, ...payload, veces_postergada: 0, minutos_acumulados: 0 }, ...getTasksCache()]);
        enqueueTaskMutation({ op: 'create', local_id: localId, payload });
        scheduleAutoSync();
        showToast(`Añadida: ${formatShortTaskLabel(titulo)}`);
        onDone();
      }
    }, [
      inTitle, inStep,
      el('div', { className: 'form-grid-2' }, [inProj, inEst]),
      el('div', { className: 'form-grid-2' }, [inMode, inMovil]),
      el('div', { className: 'form-grid-2' }, [
        el('label', { className: 'field' }, [el('span', { className: 'subtext', textContent: 'Propuesta' }), inProp]),
        el('label', { className: 'field' }, [el('span', { className: 'subtext', textContent: 'Límite' }), inLim])
      ]),
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
        el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Cancelar', onClick: onDone }),
        el('button', { type: 'submit', className: 'btn-xs btn-primary', textContent: '✓ Añadir' })
      ])
    ]);
    return form;
  }

  function completeTask(task) {
    setTasksCache(getTasksCache().filter((x) => x.id !== task.id));
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    if (day.checkins?.active_session) {
      const curMc = day.checkins.active_session.micro_cierres_ids || [];
      if (!curMc.includes(task.id)) {
        saveDayPatch(fechaIso, { checkins: { active_session: { ...day.checkins.active_session, micro_cierres_ids: [...curMc, task.id] } } });
      }
    }
    enqueueTaskMutation({ op: 'complete', id: task.id });
    scheduleAutoSync();
    showToast(`Hecha: ${formatShortTaskLabel(task.titulo)}`);
    renderTasks();
  }

  function postponeTask(task) {
    const nextDate = shiftIsoDate(getActiveDateIso(), 1);
    const updated = getTasksCache().map((x) => x.id !== task.id ? x : {
      ...x, fecha_propuesta: nextDate, estado: x.estado === 'hoy' ? 'semana' : x.estado,
      veces_postergada: Number(x.veces_postergada || 0) + 1
    });
    setTasksCache(updated);
    enqueueTaskMutation({ op: 'postpone', id: task.id, payload: { fecha_propuesta: nextDate } });
    scheduleAutoSync();
    showToast(`${formatShortTaskLabel(task.titulo)} → ${nextDate}`);
    renderTasks();
  }

  function renderHabits() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const habits = getActiveHabitsForDay(getHabitsCfg(), day.jornada_tipo);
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
        saveDayRecord(fresh, { enqueue: true });
        scheduleAutoSync();
        if (rerender) renderHabits();
      };

      const states = h.tipo === 'restriccion'
        ? [['cumplido', '✓'], ['fallado', '✗'], ['na', 'N/A']]
        : [['cumplido', '✓'], ['fallado', '✗']];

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
        el('h2', { className: 'card-title' }, ['🌱 Hábitos ', el('span', { className: 'pill', textContent: `${metrics.habitos_cumplidos_n ?? 0}/${habits.length}` })]),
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
