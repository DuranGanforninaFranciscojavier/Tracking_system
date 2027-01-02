/**
 * js/ui/live-block-card.js — Cabina Bloque Vivo (Caso 1) con 3 cuerpos limpios (TS-24)
 */
import { EJE_1_META } from '../catalogs/axes-tags.js';
import {
  ensureDayRecord, getActiveDateIso, getHabitsCfg, getPlanningConfig,
  getRecentHechasCache, getTasksCache, saveDayPatch, saveDayRecord
} from '../store.js';
import { upsertTask } from '../task-gate.js';
import { scheduleAutoSync } from '../sync.js';
import { DEFAULT_HEALTHY_DRIFT_PCT } from '../utils/block-container.js';
import { evaluateBlockPolicy } from '../utils/block-policies.js';
import { MACRO_DELTAS_M, adjustBlockClockMacro } from '../utils/live-block-state.js';
import { computeLiveBlockTiming } from '../utils/live-block-deviations.js';
import { buildTaskTree, formatShortTaskLabel } from '../utils/tasks.js';
import { minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { openBlockCloseModal } from './block-close-modal.js';
import { createBlockDeviationsBar } from './block-deviations.js';
import { el, showToast } from './dom.js';
import { buildHabitActionBody, buildLiveContextAccordion } from './live-block-context.js';
import { createTaskItem } from './task-item.js';
import { createThermalPulseButton } from './thermal-pulse.js';

let liveCardTick = null;
const uiCache = new Map();

function stopTicker() {
  if (liveCardTick) { clearInterval(liveCardTick); liveCardTick = null; }
}

function getUiState(sessionId) {
  if (!uiCache.has(sessionId)) {
    uiCache.set(sessionId, {
      clockOpen: false,
      addTaskOpen: false,
      contextOpen: false,
      synthOpen: false,
      dev: { openTab: null, proposedM: 5, guardOpen: false, breakdownOpen: false, pendingTags: [] },
      tasks: {}
    });
  }
  return uiCache.get(sessionId);
}

/**
 * Monta la cabina de Bloque Vivo sustituyendo la tarjeta Tramo cuando hay sesión activa.
 */
export function renderLiveBlockCard(container, opts = {}) {
  const host = el('div');
  container.replaceChildren(host);

  function render() {
    stopTicker();
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const session = day.checkins?.active_session;
    if (!session) { opts.onSessionChange?.(); return; }

    const ui = getUiState(session.id || 'active');
    const nowM = nowLogicalMins();
    const nowMs = Date.now();
    const mode = session.modo || session.eje_1_intencion || 'foco';
    const meta1 = EJE_1_META[mode] || EJE_1_META.foco;
    const habitsCfg = getHabitsCfg();
    const planningCfg = getPlanningConfig() || {};
    const umbralPct = Number(planningCfg.umbral_deriva_sana_pct ?? DEFAULT_HEALTHY_DRIFT_PCT);
    const habitDef = session.habito_id ? habitsCfg.find((h) => h && h.id === session.habito_id) : null;
    const linkedRules = habitDef ? habitsCfg.filter((r) => r && r.rol === 'regla' && r.vinculo_habito_id === habitDef.id) : [];

    const timing = computeLiveBlockTiming(session, nowM, nowMs, umbralPct);
    const policy = evaluateBlockPolicy({
      modo: mode,
      tags: session.objeto_tags || session.tags,
      now_m: nowM,
      fin_propuesto_m: session.fin_propuesto_m,
      prorrogado: session.prorrogado
    });
    const pct = Math.min(100, Math.max(0, Math.round((timing.elapsed_m / Math.max(1, timing.propuesto_dur_m)) * 100)));

    const persistSession = (skipRender = false) => {
      saveDayPatch(fechaIso, { checkins: { active_session: session } });
      scheduleAutoSync();
      if (!skipRender) render();
    };
    const handleMutate = ({ persist = false, renderOnly = false, skipRender = false } = {}) => {
      if (persist) persistSession(skipRender);
      else if (renderOnly && !skipRender) render();
    };

    const headerTitle = habitDef
      ? `${habitDef.icono || '🌱'} ${habitDef.nombre}`
      : meta1.label;

    const endBtn = el('button', {
      type: 'button',
      className: `live-end-trigger${ui.clockOpen ? ' is-open' : ''}`,
      'aria-expanded': String(Boolean(ui.clockOpen)),
      title: 'Ajustar inicio / fin propuesto (escala macro)',
      textContent: `Fin ${minsToHHMM(session.fin_propuesto_m)}`,
      onClick: () => { ui.clockOpen = !ui.clockOpen; render(); }
    });

    const header = el('div', { className: 'live-cabin-hdr' }, [
      el('div', { className: 'live-hdr-left' }, [
        el('span', { className: 'live-mode-title', textContent: headerTitle })
      ]),
      el('div', { className: 'live-hdr-right' }, [
        el('span', { className: 'live-clock-int', textContent: `⏱ ${timing.elapsed_m}m` }),
        endBtn
      ])
    ]);

    const progressTrack = el('div', { className: 'live-policy-track', 'aria-label': 'Progreso del bloque' }, [
      el('div', { className: `live-policy-fill is-${policy.estado_visual}`, style: `width:${pct}%;` })
    ]);

    const clockDrawer = ui.clockOpen ? el('div', { className: 'live-clock-drawer' }, [
      el('div', { className: 'live-clock-row' }, [
        el('span', { className: 'micro-label mono', textContent: `Inicio ${minsToHHMM(session.start_m)}` }),
        el('div', { className: 'live-clock-btns' }, MACRO_DELTAS_M.map((d) => el('button', {
          type: 'button', className: 'ti-macro-btn',
          textContent: d === -60 ? '-1h' : (d === 60 ? '+1h' : (d > 0 ? `+${d}m` : `${d}m`)),
          onClick: () => {
            const fresh = ensureDayRecord(fechaIso);
            adjustBlockClockMacro(fresh, 'start', d, nowLogicalMins());
            saveDayRecord(fresh, { enqueue: true });
            scheduleAutoSync();
            render();
          }
        })))
      ]),
      el('div', { className: 'live-clock-row' }, [
        el('span', { className: 'micro-label mono', textContent: `Fin prop. ${minsToHHMM(session.fin_propuesto_m)}` }),
        el('div', { className: 'live-clock-btns' }, MACRO_DELTAS_M.map((d) => el('button', {
          type: 'button', className: 'ti-macro-btn',
          textContent: d === -60 ? '-1h' : (d === 60 ? '+1h' : (d > 0 ? `+${d}m` : `${d}m`)),
          onClick: () => {
            const fresh = ensureDayRecord(fechaIso);
            adjustBlockClockMacro(fresh, 'end', d, nowLogicalMins());
            saveDayRecord(fresh, { enqueue: true });
            scheduleAutoSync();
            render();
          }
        })))
      ]),
      el('div', { className: 'live-cancel-wrap' }, [
        el('button', {
          type: 'button', className: 'btn-xs btn-danger', textContent: '🗑️ Cancelar bloque',
          onClick: () => {
            const ok = globalThis.confirm ? globalThis.confirm('¿Cancelar y descartar este bloque en curso sin guardarlo?') : true;
            if (!ok) return;
            uiCache.delete(session.id);
            saveDayPatch(fechaIso, { checkins: { active_session: null } });
            scheduleAutoSync();
            showToast('Bloque cancelado');
            opts.onSessionChange?.();
          }
        })
      ])
    ]) : null;

    const thermal = createThermalPulseButton({
      getContext: () => ({ bloque_id: session.id, tarea_id: session.active_task_id || null, franja: 'bloque' })
    });

    const isHabitBody = Boolean(habitDef);
    const hasTaskBody = !isHabitBody && (mode === 'foco' || mode === 'gestion' || (session.tareas_bloque || []).length > 0);
    const bodyNodes = [];

    if (isHabitBody) {
      bodyNodes.push(buildHabitActionBody({
        fechaIso, day, session, habitDef, linkedRules, thermalEl: thermal.element, onMutate: handleMutate
      }));
    } else if (hasTaskBody) {
      bodyNodes.push(createBlockDeviationsBar({
        session, nowM, nowMs, umbralPct, microBreakCfg: planningCfg.micro_descanso,
        thermalEl: thermal.element, uiState: ui.dev, onMutate: handleMutate
      }));

      const openTasks = getTasksCache();
      const closedRecent = getRecentHechasCache();
      const taskMap = new Map([...openTasks, ...closedRecent].map((t) => [t.id, t]));
      const treeNodes = buildTaskTree(openTasks).nodes;

      const listEl = el('div', { className: 'ti-list' });
      const blockEntries = Array.isArray(session.tareas_bloque) ? session.tareas_bloque : [];
      blockEntries.forEach((entry) => {
        const taskNode = taskMap.get(entry.tarea_id) || { id: entry.tarea_id, titulo: 'Tarea', estado: entry.estado };
        if (!ui.tasks[entry.tarea_id]) {
          ui.tasks[entry.tarea_id] = { expanded: false, macroTarget: null, showStepDiff: false, stepAdjust: null };
        }
        listEl.appendChild(createTaskItem(taskNode, entry, {
          mode: 'live',
          day,
          session,
          nowM,
          nowMs,
          treeNodes,
          uiState: ui.tasks[entry.tarea_id],
          onMutate: ({ persist, renderOnly } = {}) => {
            if (persist) {
              saveDayRecord(day, { enqueue: true });
              scheduleAutoSync();
            }
            if (persist || renderOnly) render();
          }
        }));
      });
      bodyNodes.push(listEl);

      const addRow = el('div', { className: 'row-actions', style: 'justify-content:flex-start;' }, [
        el('button', {
          type: 'button', className: 'btn-xs btn-ghost',
          textContent: ui.addTaskOpen ? '− Ocultar' : '+ Otra',
          onClick: () => { ui.addTaskOpen = !ui.addTaskOpen; render(); }
        })
      ]);
      bodyNodes.push(addRow);

      if (ui.addTaskOpen) {
        const already = new Set(blockEntries.map((e) => e.tarea_id));
        const candidates = openTasks.filter((t) => !already.has(t.id) && t.estado !== 'hecha').slice(0, 8);
        const quickIn = el('input', { type: 'text', placeholder: 'Nueva tarea rápida…', 'aria-label': 'Nueva tarea rápida' });
        bodyNodes.push(el('div', { className: 'live-add-picker' }, [
          candidates.length ? el('div', { className: 'chip-row' }, candidates.map((t) => el('button', {
            type: 'button', className: 'chip',
            textContent: `+ ${formatShortTaskLabel(t.titulo, 3)}`,
            onClick: () => {
              session.tareas_bloque = [...blockEntries, { tarea_id: t.id, estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'medido', timer_start_ms: null }];
              ui.addTaskOpen = false;
              persistSession();
            }
          }))) : el('span', { className: 'subtext', textContent: 'Sin más tareas abiertas para añadir.' }),
          el('div', { className: 'ti-step-add' }, [
            quickIn,
            el('button', {
              type: 'button', className: 'btn-xs', textContent: 'Crear',
              onClick: () => {
                const titulo = quickIn.value.trim();
                if (!titulo) { quickIn.focus(); return; }
                const newId = upsertTask(null, { titulo, estado: 'activa', modo_vinculado: mode === 'foco' || mode === 'gestion' ? mode : 'gestion', estimado_m: 15, restante_vivo_m: 15 }, { immediateSync: true });
                session.tareas_bloque = [...blockEntries, { tarea_id: newId, estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'medido', timer_start_ms: null }];
                ui.addTaskOpen = false;
                persistSession();
              }
            })
          ])
        ]));
      }
    } else {
      const policyLabel = policy.persistir_metricas_prorroga ? 'Política vigilada (prórroga/exceso)' : 'Política estándar';
      bodyNodes.push(el('div', { className: 'live-free-body' }, [
        el('div', {}, [
          el('div', { className: 'field-label', textContent: `${meta1.label} libre` }),
          el('span', { className: 'subtext', textContent: policyLabel })
        ]),
        thermal.element
      ]));
    }

    const contextAcc = buildLiveContextAccordion({
      session, elapsedM: timing.elapsed_m, uiState: ui, onMutate: handleMutate
    });

    const closeBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      textContent: '■ Cerrar bloque',
      onClick: () => openBlockCloseModal({
        day, session,
        onConfirmed: () => {
          uiCache.delete(session.id);
          opts.onSessionChange?.();
          opts.onBlocksCreated?.();
        }
      })
    });

    host.replaceChildren(el('section', {
      className: 'live-cabin',
      style: `--mode-color: var(${meta1.tokenVar});`
    }, [header, progressTrack, clockDrawer, ...bodyNodes, contextAcc, closeBtn]));

    liveCardTick = setInterval(() => {
      if (!host.isConnected) { stopTicker(); return; }
      render();
    }, 15000);
  }

  render();
  return { refresh: render };
}
