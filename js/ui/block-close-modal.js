/**
 * js/ui/block-close-modal.js — Modal ■ Cerrar bloque con reparto híbrido y deriva sana (TS-24)
 */
import { createEmotionalRecord } from '../schema.js';
import {
  getHabitsCfg, getPlanningConfig, getRecentHechasCache, getTasksCache, saveDayRecord
} from '../store.js';
import { consolidateBlockTasks } from '../task-gate.js';
import { scheduleAutoSync } from '../sync.js';
import { DEFAULT_HEALTHY_DRIFT_PCT } from '../utils/block-container.js';
import { MACRO_DELTAS_M } from '../utils/live-block-state.js';
import { stopAllLiveTimers } from '../utils/live-block-deviations.js';
import { buildClosedBlockBundle, computeHybridCloseAllocation } from '../utils/live-block-close.js';
import { formatShortTaskLabel } from '../utils/tasks.js';
import { minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { el, setChildren, showToast } from './dom.js';
import { createFloatSlider } from './float-slider.js';

function hasSynthData(draft) {
  if (!draft || typeof draft !== 'object') return false;
  const m = draft.metricas || {};
  return (m.balance_m10_10 !== null && m.balance_m10_10 !== undefined)
    || (m.presencia_0_10 !== null && m.presencia_0_10 !== undefined)
    || Boolean(draft.texto && String(draft.texto).trim());
}

/**
 * Abre el modal de confirmación y reparto híbrido al cerrar Bloque Vivo.
 */
export function openBlockCloseModal({ day, session, onConfirmed, onCancel }) {
  const nowMs = Date.now();
  const workingSession = JSON.parse(JSON.stringify(session || {}));
  const finRealM = Math.max(workingSession.start_m + 1, nowLogicalMins());
  stopAllLiveTimers(workingSession, finRealM, nowMs);

  const planningCfg = getPlanningConfig() || {};
  const umbralPct = Number(planningCfg.umbral_deriva_sana_pct ?? DEFAULT_HEALTHY_DRIFT_PCT);
  const allTasks = [...getTasksCache(), ...getRecentHechasCache()];
  const tasksMap = new Map(allTasks.map((t) => [t.id, t]));

  const manualOverrides = {};
  const estadoOverrides = {};
  let esTrabajoLibre = false;
  let synthOpen = false;
  let synthDraft = workingSession.sintesis_draft && typeof workingSession.sintesis_draft === 'object'
    ? { metricas: { ...(workingSession.sintesis_draft.metricas || {}) }, texto: workingSession.sintesis_draft.texto || null }
    : { metricas: {}, texto: null };

  const backdrop = el('div', { className: 'close-modal-backdrop', role: 'dialog', 'aria-label': 'Cerrar bloque' });
  const bodyHost = el('div', { style: 'display:flex;flex-direction:column;gap:0.55rem;' });
  const close = () => { backdrop.remove(); onCancel?.(); };

  const synthNote = el('input', {
    type: 'text', placeholder: 'Nota síntesis opcional…', 'aria-label': 'Nota síntesis al cerrar',
    value: synthDraft.texto || '',
    onInput: () => { synthDraft.texto = synthNote.value.trim() || null; }
  });
  const synthSection = el('details', { className: 'live-context-acc', open: synthOpen }, [
    el('summary', { textContent: '⚖️ Síntesis (opcional)' }),
    el('div', { className: 'live-context-body' }, [
      createFloatSlider({
        label: '⚖️ Balance', min: -10, max: 10, bipolar: true,
        value: synthDraft.metricas?.balance_m10_10 ?? null, leftLabel: '-10', midLabel: '0', rightLabel: '+10',
        onChange: (v) => { synthDraft.metricas.balance_m10_10 = v; }
      }).element,
      createFloatSlider({
        label: '🎯 Presencia', min: 0, max: 10,
        value: synthDraft.metricas?.presencia_0_10 ?? null, leftLabel: '0', rightLabel: '10',
        onChange: (v) => { synthDraft.metricas.presencia_0_10 = v; }
      }).element,
      synthNote
    ])
  ]);
  synthSection.addEventListener('toggle', () => { synthOpen = synthSection.open; });

  function paint() {
    const alloc = computeHybridCloseAllocation(workingSession, tasksMap, {
      finRealM, esTrabajoLibre, manualOverrides, estadoOverrides, umbralPct
    });
    const ds = alloc.deriva_sana_real;
    const nodes = [
      el('div', { className: 'cm-summary-row' }, [
        el('span', { className: 'mono', textContent: `${minsToHHMM(workingSession.start_m)} → ${minsToHHMM(finRealM)} · ${alloc.duracion_real_m}m` }),
        el('span', {
          className: `dev-drift-chip ${ds.dentro_umbral ? 'is-healthy' : 'is-over'}`,
          style: 'min-height:28px;font-size:0.74rem;cursor:default;',
          textContent: `🌀 ${alloc.deriva_total_real_m}m (${ds.deriva_pct}%)`
        })
      ]),
      el('div', { className: 'subtext mono', textContent: `Neto ${alloc.neto_disponible_m}m · ⚡ ${alloc.imprevisto_m}m · ☕ ${alloc.descanso_m}m · 🌀 seg ${alloc.seg_deriva_m}m` })
    ];

    if (alloc.entries.length) {
      nodes.push(el('span', { className: 'micro-label', textContent: 'Reparto de tareas (escala macro)' }));
      alloc.entries.forEach((ent) => {
        const task = tasksMap.get(ent.tarea_id);
        const title = task?.titulo ? formatShortTaskLabel(task.titulo, 5) : 'Tarea';
        const originLbl = ent.origen_tiempo === 'calculado'
          ? `~${ent.tiempo_m}m · calc`
          : `${ent.tiempo_m}m · ${ent.origen_tiempo}`;
        const isDone = ent.estado === 'hecha';
        const isSug = ent.estado === 'sugerida';

        nodes.push(el('div', { className: 'cm-task-row' }, [
          el('div', { className: 'cm-task-hdr' }, [
            el('div', { style: 'min-width:0;' }, [
              el('div', { className: 'field-label', textContent: title }),
              el('span', {
                className: 'cm-origin-tag',
                textContent: isSug ? '0m · sugerida (se descarta si queda en 0)' : originLbl
              })
            ]),
            el('button', {
              type: 'button',
              className: `btn-xs${isDone ? ' is-active' : ' btn-ghost'}`,
              textContent: isDone ? '✓ Hecha' : 'Avanzada',
              disabled: ent.closed_in_live,
              onClick: () => {
                estadoOverrides[ent.tarea_id] = isDone ? 'avanzada' : 'hecha';
                paint();
              }
            })
          ]),
          ent.floor_applied ? el('span', { className: 'cm-floor-warn', textContent: '⚠️ Suelo +15m · revisar restante tras cerrar' }) : null,
          el('div', { className: 'ti-macro-bar' }, MACRO_DELTAS_M.map((d) => {
            const lbl = d === -60 ? '-1h' : (d === 60 ? '+1h' : (d > 0 ? `+${d}m` : `${d}m`));
            return el('button', {
              type: 'button', className: 'ti-macro-btn', textContent: lbl,
              onClick: () => {
                const nextM = Math.max(0, ent.tiempo_m + d);
                manualOverrides[ent.tarea_id] = nextM;
                paint();
              }
            });
          }))
        ]));
      });

      if (alloc.sobrante_m > 0) {
        nodes.push(el('div', { className: 'cm-summary-row', style: 'padding:0.4rem 0.5rem;border-radius:9px;background:#1d1d1d;' }, [
          el('span', {
            className: 'subtext',
            textContent: esTrabajoLibre
              ? `Sobrante ${alloc.sobrante_m}m → trabajo libre`
              : `Sobrante / prep. ${alloc.sobrante_m}m → 🌀 deriva`
          }),
          el('button', {
            type: 'button',
            className: `btn-xs cm-free-toggle${esTrabajoLibre ? ' is-active' : ''}`,
            'aria-pressed': String(esTrabajoLibre),
            textContent: esTrabajoLibre ? '✓ Es trabajo libre' : 'Es trabajo libre',
            onClick: () => { esTrabajoLibre = !esTrabajoLibre; paint(); }
          })
        ]));
      }
    } else {
      nodes.push(el('span', { className: 'subtext', textContent: 'Bloque sin tareas vinculadas.' }));
    }

    const confirmBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      textContent: 'Confirmar cierre',
      onClick: () => {
        const sintesisRecord = hasSynthData(synthDraft)
          ? createEmotionalRecord({
            plantilla_id: 'sintesis_bloque',
            bloque_tiempo_id: workingSession.id,
            franja: 'bloque',
            metricas: synthDraft.metricas || {},
            texto: synthDraft.texto || null
          })
          : null;

        const bundle = buildClosedBlockBundle(day, workingSession, {
          finRealM,
          nowMs,
          esTrabajoLibre,
          allocationEntries: alloc.entries,
          umbralPct,
          habitsCfg: getHabitsCfg(),
          sintesisRecord
        });

        saveDayRecord(bundle.day, { enqueue: true });
        if (bundle.taskEntriesForConsolidation.length > 0) {
          consolidateBlockTasks(bundle.closedBlock.id, bundle.taskEntriesForConsolidation, {
            cerrado_en: bundle.day.fecha_iso,
            immediateSync: true
          });
        }
        scheduleAutoSync();
        showToast('Bloque cerrado y guardado');
        backdrop.remove();
        onConfirmed?.(bundle.closedBlock);
      }
    });

    setChildren(bodyHost, [
      ...nodes,
      synthSection,
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;gap:0.4rem;padding-top:0.2rem;' }, [
        el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Seguir en bloque', onClick: close }),
        confirmBtn
      ])
    ]);
  }

  const card = el('div', { className: 'close-modal-card' }, [
    el('div', { className: 'card-header' }, [
      el('h3', { className: 'card-title', textContent: '■ Cerrar bloque' }),
      el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '✕', 'aria-label': 'Cerrar modal', onClick: close })
    ]),
    bodyHost
  ]);
  backdrop.appendChild(card);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);
  paint();
}
