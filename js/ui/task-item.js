/**
 * js/ui/task-item.js — Componente TaskItem reutilizable (mode: 'live' | 'future') (TS-24)
 * Sin botón «Avanzada» (estado derivado). Sin segundos. Escala macro en ⏱/⏳, micro en pasos.
 */
import { closeTask, upsertTask } from '../task-gate.js';
import {
  MACRO_DELTAS_M, MICRO_DELTAS_M, adjustStepMicroMinutes, applyTaskElapsedMacroDelta,
  computeCompletedDiffM, getLiveTaskMinutes, shiftBlockStartAndTrimPrevious
} from '../utils/live-block-state.js';
import { checkTaskMacroOverflow, stopAllLiveTimers, toggleLiveTaskTimer } from '../utils/live-block-deviations.js';
import { formatShortTaskLabel, parsePasosJson, serializePasosJson } from '../utils/tasks.js';
import { el, showToast } from './dom.js';
import { createTaskEditorForm } from './task-editor.js';

function openTaskEditorModal(task, treeNodes, onDone) {
  const backdrop = el('div', { className: 'close-modal-backdrop', role: 'dialog', 'aria-label': 'Editar tarea' });
  const close = () => backdrop.remove();
  const card = el('div', { className: 'close-modal-card' }, [
    el('div', { className: 'card-header' }, [
      el('h3', { className: 'card-title', textContent: `✎ ${formatShortTaskLabel(task.titulo, 5)}` }),
      el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '✕', 'aria-label': 'Cerrar editor', onClick: close })
    ]),
    createTaskEditorForm({
      task, treeNodes,
      onSave: () => { close(); onDone?.(); },
      onCancel: close
    })
  ]);
  backdrop.appendChild(card);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);
}

function fmtDiffBadge(diffM) {
  if (diffM === null || diffM === undefined) return null;
  if (diffM === 0) return el('span', { className: 'ti-diff is-under', textContent: '0m' });
  return el('span', {
    className: `ti-diff ${diffM > 0 ? 'is-over' : 'is-under'}`,
    textContent: diffM > 0 ? `+${diffM}m` : `${diffM}m`
  });
}

/**
 * Construye una tarjeta TaskItem reutilizable.
 * @param {object} task
 * @param {object|null} blockEntry
 * @param {object} [opts]
 */
export function createTaskItem(task, blockEntry, opts = {}) {
  const mode = opts.mode === 'future' ? 'future' : 'live';
  const isFuture = mode === 'future';
  const day = opts.day || null;
  const session = opts.session || null;
  const nowM = opts.nowM ?? 960;
  const nowMs = opts.nowMs ?? Date.now();
  const treeNodes = opts.treeNodes || [];
  const ui = opts.uiState || { expanded: false, macroTarget: null, showStepDiff: false, stepAdjust: null };
  const onMutate = opts.onMutate || (() => {});

  const isDone = blockEntry?.estado === 'hecha' || task?.estado === 'hecha';
  const isRunning = !isFuture && !isDone && Number.isFinite(blockEntry?.timer_start_ms);
  const elapsedInBlockM = !isFuture ? getLiveTaskMinutes(blockEntry, nowMs) : 0;
  const baseRestM = task?.restante_vivo_m !== null && task?.restante_vivo_m !== undefined
    ? Math.max(0, Math.round(Number(task.restante_vivo_m)))
    : (task?.estimado_m !== null && task?.estimado_m !== undefined ? Math.max(0, Math.round(Number(task.estimado_m))) : 0);
  const titleLabel = task?.titulo ? formatShortTaskLabel(task.titulo, 5) : 'Tarea';

  const hdrNodes = [];
  if (!isFuture) {
    const clockBtn = el('button', {
      type: 'button',
      className: `ti-clock-btn${isRunning ? ' is-running' : ''}`,
      disabled: isDone,
      'aria-label': isRunning ? 'Detener contador de tarea' : 'Iniciar contador de tarea',
      textContent: isDone ? '✓' : `${isRunning ? '■' : '▶'} ${elapsedInBlockM}m`,
      onClick: () => {
        if (!session || isDone) return;
        const willStart = !Number.isFinite(blockEntry?.timer_start_ms);
        toggleLiveTaskTimer(session, task.id, nowM, Date.now());
        if (willStart) ui.expanded = true;
        onMutate({ persist: true });
      }
    });
    hdrNodes.push(clockBtn);
  }

  hdrNodes.push(el('button', {
    type: 'button',
    className: 'ti-title-btn',
    'aria-expanded': String(Boolean(ui.expanded)),
    title: task?.titulo || titleLabel,
    textContent: titleLabel,
    onClick: () => { ui.expanded = !ui.expanded; onMutate({ renderOnly: true }); }
  }));

  const pills = [];
  if (!isFuture) {
    pills.push(el('button', {
      type: 'button',
      className: `ti-time-pill${ui.macroTarget === 'elapsed' ? ' is-selected' : ''}`,
      title: 'Tiempo llevado en este bloque (ajuste macro)',
      textContent: `⏱ ${elapsedInBlockM}m`,
      onClick: () => {
        ui.macroTarget = ui.macroTarget === 'elapsed' ? null : 'elapsed';
        onMutate({ renderOnly: true });
      }
    }));
  }
  if (!isDone) {
    pills.push(el('button', {
      type: 'button',
      className: `ti-time-pill${ui.macroTarget === 'restante' ? ' is-selected' : ''}`,
      title: 'Tiempo restante real (ajuste macro)',
      textContent: `⏳ ${baseRestM}m`,
      onClick: () => {
        if (isFuture) { ui.expanded = !ui.expanded; onMutate({ renderOnly: true }); return; }
        ui.macroTarget = ui.macroTarget === 'restante' ? null : 'restante';
        onMutate({ renderOnly: true });
      }
    }));
  } else {
    const totalSpent = Math.max(0, Number(task?.minutos_acumulados || 0)) + (blockEntry?.closed_in_live ? elapsedInBlockM : 0);
    const estRef = task?.estimado_inicial_m ?? task?.estimado_m ?? null;
    const diffBadge = fmtDiffBadge(computeCompletedDiffM(totalSpent, estRef, true));
    if (diffBadge) pills.push(diffBadge);
  }

  if (!isFuture && !isDone) {
    pills.push(el('button', {
      type: 'button',
      className: 'ti-done-btn',
      'aria-label': 'Marcar tarea como hecha',
      title: 'Marcar hecha',
      textContent: '✓',
      onClick: () => {
        if (!session) return;
        stopAllLiveTimers(session, nowM, Date.now());
        const res = closeTask(task, { immediateSync: true });
        if (!res.ok) return;
        session.tareas_bloque = (session.tareas_bloque || []).map((tb) => tb.tarea_id === task.id
          ? { ...tb, estado: 'hecha', closed_in_live: true, base_acum_m: task.minutos_acumulados || 0 }
          : tb);
        const extra = res.unblockedIds?.length ? ` · +${res.unblockedIds.length} desbloqueada(s)` : '';
        showToast(`Hecha: ${formatShortTaskLabel(task.titulo)}${extra}`);
        onMutate({ persist: true });
      }
    }));
  } else if (isFuture) {
    pills.push(el('button', {
      type: 'button',
      className: 'btn-xs btn-ghost',
      'aria-label': 'Editar tarea',
      title: 'Editar',
      textContent: '✎',
      onClick: () => openTaskEditorModal(task, treeNodes, () => onMutate({ renderOnly: true }))
    }));
  }
  hdrNodes.push(el('div', { className: 'ti-pills' }, pills));

  const children = [el('div', { className: 'ti-hdr' }, hdrNodes)];

  // Micro-barra compartida macro (-1h / -15m / +15m / +1h) sin repetir valor central.
  if (!isFuture && ui.macroTarget) {
    const isElapsed = ui.macroTarget === 'elapsed';
    children.push(el('div', { className: 'ti-macro-bar' }, MACRO_DELTAS_M.map((d) => {
      const ov = isElapsed && d > 0 && session ? checkTaskMacroOverflow(session, d, nowM, nowMs) : { overflows: false, deficit_m: 0 };
      const label = d === -60 ? '-1h' : (d === 60 ? '+1h' : (d > 0 ? `+${d}m` : `${d}m`));
      return el('button', {
        type: 'button',
        className: `ti-macro-btn${ov.overflows ? ' is-overflow-red' : ''}`,
        textContent: label,
        onClick: () => {
          if (isElapsed && session) {
            if (ov.overflows && day) {
              const ok = globalThis.confirm ? globalThis.confirm(`Supera el tiempo libre del bloque en ${ov.deficit_m}m. ¿Adelantar el inicio del bloque (y recortar el anterior si colinda)?`) : true;
              if (!ok) return;
              shiftBlockStartAndTrimPrevious(day, ov.deficit_m);
            }
            applyTaskElapsedMacroDelta(session, task.id, d, Date.now());
            onMutate({ persist: true });
          } else {
            const nextRest = Math.max(1, baseRestM + d);
            upsertTask(task, { restante_vivo_m: nextRest, revisar_restante: 0 }, { immediateSync: true });
            onMutate({ renderOnly: true });
          }
        }
      });
    })));
  }

  if (ui.expanded) {
    const steps = parsePasosJson(task?.pasos_json || task?.pasos);
    const saveSteps = (nextSteps) => {
      upsertTask(task, { pasos_json: serializePasosJson(nextSteps) }, { immediateSync: true });
      onMutate({ renderOnly: true });
    };
    const detailNodes = [
      el('div', { className: 'ti-detail-bar' }, [
        el('div', { className: 'row-actions', style: 'gap:0.35rem;' }, [
          el('span', { className: 'micro-label', textContent: steps.length ? `Pasos (${steps.filter((s) => s.hecha).length}/${steps.length})` : 'Pasos' }),
          steps.length ? el('button', {
            type: 'button',
            className: `btn-xs${ui.showStepDiff ? ' is-active' : ' btn-ghost'}`,
            textContent: 'Δ Dif.',
            'aria-pressed': String(Boolean(ui.showStepDiff)),
            onClick: () => { ui.showStepDiff = !ui.showStepDiff; onMutate({ renderOnly: true }); }
          }) : null
        ]),
        el('button', {
          type: 'button',
          className: 'btn-xs btn-ghost',
          'aria-label': 'Editar tarea completa',
          title: 'Abrir editor de tarea',
          textContent: '✎ Editar',
          onClick: () => openTaskEditorModal(task, treeNodes, () => onMutate({ renderOnly: true }))
        })
      ])
    ];

    if (steps.length) {
      detailNodes.push(el('div', { className: `ti-step-row${ui.showStepDiff ? ' has-diff' : ''}`, style: 'font-size:0.68rem;color:var(--text-secondary);' }, [
        el('span', { textContent: '' }),
        el('span', { textContent: 'Paso' }),
        el('span', { textContent: 'Dur.' }),
        el('span', { textContent: 'Est.' }),
        ui.showStepDiff ? el('span', { textContent: 'Dif.' }) : null
      ]));
      steps.forEach((st, idx) => {
        const isDurSel = ui.stepAdjust?.idx === idx && ui.stepAdjust?.field === 'duracion_m';
        const isEstSel = ui.stepAdjust?.idx === idx && ui.stepAdjust?.field === 'estimado_m';
        const diff = st.hecha ? computeCompletedDiffM(st.duracion_m, st.estimado_m, true) : null;
        detailNodes.push(el('div', { className: `ti-step-row${ui.showStepDiff ? ' has-diff' : ''}` }, [
          el('input', {
            type: 'checkbox', checked: st.hecha, 'aria-label': `Marcar paso ${st.titulo}`,
            onChange: (e) => {
              const next = steps.map((x, i) => (i === idx ? { ...x, hecha: Boolean(e.currentTarget.checked) } : x));
              saveSteps(next);
            }
          }),
          el('span', { className: `ti-step-title${st.hecha ? ' is-done' : ''}`, textContent: st.titulo }),
          el('button', {
            type: 'button', className: `ti-time-pill${isDurSel ? ' is-selected' : ''}`,
            textContent: `${st.duracion_m}m`,
            onClick: () => { ui.stepAdjust = isDurSel ? null : { idx, field: 'duracion_m' }; onMutate({ renderOnly: true }); }
          }),
          el('button', {
            type: 'button', className: `ti-time-pill${isEstSel ? ' is-selected' : ''}`,
            textContent: `${st.estimado_m}m`,
            onClick: () => { ui.stepAdjust = isEstSel ? null : { idx, field: 'estimado_m' }; onMutate({ renderOnly: true }); }
          }),
          ui.showStepDiff ? (fmtDiffBadge(diff) || el('span', { className: 'subtext mono', textContent: '—' })) : null
        ]));
        if (isDurSel || isEstSel) {
          detailNodes.push(el('div', { className: 'ti-macro-bar' }, MICRO_DELTAS_M.map((d) => el('button', {
            type: 'button', className: 'ti-macro-btn',
            textContent: d > 0 ? `+${d}m` : `${d}m`,
            onClick: () => saveSteps(adjustStepMicroMinutes(steps, idx, ui.stepAdjust.field, d))
          }))));
        }
      });
    }

    if (!isFuture) {
      const stepTxt = el('input', { type: 'text', placeholder: 'Nuevo paso en vivo…', 'aria-label': 'Nuevo micro-paso' });
      const stepMin = el('input', { type: 'number', min: '1', max: '240', step: '5', value: '15', 'aria-label': 'Estimación en minutos' });
      detailNodes.push(el('div', { className: 'ti-step-add' }, [
        stepTxt, stepMin,
        el('button', {
          type: 'button', className: 'btn-xs', textContent: '+ Paso',
          onClick: () => {
            const titulo = stepTxt.value.trim();
            if (!titulo) { stepTxt.focus(); return; }
            const est = Math.max(1, Math.min(480, Math.round(Number(stepMin.value) || 15)));
            saveSteps([...steps, { titulo, estimado_m: est, duracion_m: 0, hecha: false }]);
          }
        })
      ]));
    }
    children.push(el('div', { className: 'ti-detail' }, detailNodes));
  }

  return el('div', { className: `task-item${isDone ? ' is-done' : ''}${isFuture ? ' is-future' : ''}` }, children);
}
