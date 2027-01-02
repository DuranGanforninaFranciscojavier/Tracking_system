/**
 * js/ui/live-console.js — Lanzador Tramo y montaje de Bloque Vivo (TS-24 v4.0)
 */
import { EJE_1_META } from '../catalogs/axes-tags.js';
import { ensureDayRecord, getActiveDateIso, getWorkSchedule, startActiveSession } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { formatFranjaLabel, resolveFranja } from '../utils/day-slots.js';
import { formatShortTaskLabel } from '../utils/tasks.js';
import { clampRetroactiveStartM, hhmmToLogicalMins, minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { el, setChildren, showToast } from './dom.js';
import { renderLiveBlockCard } from './live-block-card.js';

const LAUNCH_MODES = ['foco', 'gestion', 'cuidado', 'ocio', 'descanso'];

/** Arranca en 1 toque un Bloque Vivo vinculado a una tarea (con contador iniciado). */
export function startLinkedLiveSession(task, opts = {}) {
  const fechaIso = getActiveDateIso();
  const mode = task?.modo_efectivo || task?.modo_vinculado || task?.modo_sugerido || 'foco';
  const eje1 = LAUNCH_MODES.includes(mode) ? mode : 'foco';
  const estM = Math.max(15, Math.min(120, Math.round(Number(task?.restante_vivo_m || task?.estimado_m || 45))));
  const companions = Array.isArray(opts.companionTasks) ? opts.companionTasks : [];
  const entries = [
    { tarea_id: task.id, estado: 'avanzada', tiempo_m: 0, origen_tiempo: 'medido', timer_start_ms: Date.now() },
    ...companions
      .filter((t) => t && t.id && t.id !== task.id)
      .map((t) => ({ tarea_id: t.id, estado: 'sugerida', tiempo_m: 0, origen_tiempo: 'medido', timer_start_ms: null }))
  ];
  startActiveSession(fechaIso, {
    eje_1_intencion: eje1,
    eje_2_compania: 'solo',
    start_m: opts.start_m,
    default_dur_m: estM,
    objeto_ref_tipo: 'tarea',
    objeto_ref_id: task.id,
    objeto_texto: task.titulo || null,
    tareas_bloque: entries,
    active_task_id: task.id
  });
  scheduleAutoSync();
  showToast(`Iniciado: ${formatShortTaskLabel(task.titulo)}`);
}

/**
 * Monta la consola Live: Bloque Vivo cuando existe sesión activa, lanzador Tramo si está libre.
 * @param {HTMLElement} container
 * @param {{ onBlocksCreated?: () => void, onSessionChange?: () => void }} [opts]
 */
export function renderLiveConsole(container, opts = {}) {
  const host = el('div');
  container.replaceChildren(host);
  let retroStartM = null;

  function render() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const active = day.checkins?.active_session || null;

    if (active) {
      renderLiveBlockCard(host, {
        onBlocksCreated: opts.onBlocksCreated,
        onSessionChange: () => { render(); opts.onSessionChange?.(); }
      });
      return;
    }

    const franjaTxt = formatFranjaLabel(resolveFranja(nowLogicalMins(), day.jornada_tipo, getWorkSchedule()));
    const nowM = nowLogicalMins();
    const retroIn = el('input', {
      type: 'time',
      className: 'retro-time-input',
      'aria-label': 'Hora de inicio',
      value: minsToHHMM(retroStartM ?? nowM),
      onChange: () => {
        const curNow = nowLogicalMins();
        const parsed = hhmmToLogicalMins(retroIn.value);
        const clamped = clampRetroactiveStartM(parsed, curNow);
        retroStartM = clamped === curNow ? null : clamped;
        render();
      }
    });

    const card = el('section', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title', textContent: '🎛️ Tramo' }),
        el('span', { className: 'contract-meta', textContent: franjaTxt })
      ]),
      el('div', { className: 'retro-start-row' }, [
        el('span', { className: 'micro-label', textContent: 'Inicio' }),
        el('div', { className: 'row-actions' }, [
          el('button', { type: 'button', className: `btn-xs${retroStartM === null ? ' is-active' : ' btn-ghost'}`, textContent: 'Ahora', onClick: () => { retroStartM = null; render(); } }),
          ...[-15, -30].map((d) => el('button', {
            type: 'button', className: 'btn-xs btn-ghost', textContent: `${d}m`,
            onClick: () => { const curNow = nowLogicalMins(); retroStartM = clampRetroactiveStartM(curNow + d, curNow); render(); }
          })),
          retroIn
        ])
      ]),
      el('span', { className: 'micro-label', textContent: 'Actividad' }),
      el('div', { className: 'mode-launcher-grid' }, LAUNCH_MODES.map((m) => {
        const meta = EJE_1_META[m];
        return el('button', {
          type: 'button',
          className: 'mode-btn',
          style: `--mode-color: var(${meta.tokenVar});`,
          onClick: () => {
            startActiveSession(fechaIso, { eje_1_intencion: m, start_m: retroStartM });
            scheduleAutoSync();
            retroStartM = null;
            render();
            opts.onSessionChange?.();
          }
        }, [
          el('span', { className: 'mode-btn-title', textContent: meta.label }),
          el('span', { className: 'mode-btn-sub', textContent: '▶ Iniciar' })
        ]);
      }))
    ]);
    setChildren(host, [card]);
  }

  render();
  return { refresh: render };
}
