/**
 * js/ui/live-console.js — Consola en vivo de 4 capas con tope Poka-Yoke (TS-04)
 */
import { COACTIVIDAD_TIPOS, EJE_2_COMPANIA, createActiveSession, finalizeActiveSession } from '../schema.js';
import { COACTIVIDAD_META, EJE_1_META, EJE_2_META, getSuggestedObjectTags } from '../catalogs/axes-tags.js';
import { ensureDayRecord, getActiveDateIso, getTasksCache, saveDayPatch, saveDayRecord } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { inferDaySegment, minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { CHECKIN_META, buildAdaptiveCheckinPanel } from './checkins-panel.js';
import { el, showToast } from './dom.js';
import { createNonlinearPctSlider } from './nonlinear-slider.js';

const LAUNCH_MODES = ['foco', 'gestion', 'cuidado', 'ocio', 'descanso'];
let liveTickTimer = null;

function stopLiveTicker() {
  if (liveTickTimer) { clearInterval(liveTickTimer); liveTickTimer = null; }
}

/** Arranca en 1 toque una sesión en vivo vinculada a una tarea P-XXX. */
export function startLinkedLiveSession(task) {
  const fechaIso = getActiveDateIso();
  const eje1 = LAUNCH_MODES.includes(task?.modo_sugerido) ? task.modo_sugerido : 'foco';
  const session = createActiveSession({
    eje_1_intencion: eje1,
    eje_2_compania: 'solo',
    start_m: nowLogicalMins(),
    objeto_ref_tipo: 'tarea',
    objeto_ref_id: task.id,
    objeto_texto: task.titulo || null
  });
  saveDayPatch(fechaIso, { checkins: { active_session: session } });
  scheduleAutoSync();
  showToast(`Sesión iniciada: ${task.id}`);
}

/**
 * Monta hitos adaptativos y consola de sesión en vivo de 4 ejes dentro de container.
 * @param {HTMLElement} container
 * @param {{ onBlocksCreated?: () => void }} [opts]
 */
export function renderLiveConsole(container, opts = {}) {
  let openCheckin = null;
  const host = el('section', { className: 'card' });
  container.replaceChildren(host);

  function saveSession(nextSession) {
    saveDayPatch(getActiveDateIso(), { checkins: { active_session: nextSession } });
    scheduleAutoSync();
  }

  function render() {
    stopLiveTicker();
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const active = day.checkins?.active_session || null;

    const ckButtons = CHECKIN_META.map((ck) => {
      const val = day.checkins?.[ck.id] || (ck.id === 'despertar' ? day.sueno?.hora_despertar : null);
      return el('button', {
        type: 'button',
        className: `checkin-btn${val ? ' is-done' : ''}${openCheckin === ck.id ? ' is-open' : ''}`,
        onClick: () => {
          if (!val) {
            const hhmm = minsToHHMM(nowLogicalMins());
            const patch = { checkins: { [ck.id]: hhmm } };
            if (ck.id === 'despertar') patch.sueno = { hora_despertar: hhmm };
            saveDayPatch(fechaIso, patch);
            scheduleAutoSync();
          }
          openCheckin = openCheckin === ck.id ? null : ck.id;
          render();
        }
      }, [
        el('span', { className: 'ck-label', textContent: `${ck.icon} ${ck.label}` }),
        el('span', { className: 'ck-time', textContent: val || '--:--' })
      ]);
    });

    const nodes = [
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title', textContent: '🎛️ Hitos y Consola en vivo' }),
        el('span', { className: 'contract-meta', textContent: inferDaySegment() })
      ]),
      el('div', { className: 'checkin-grid' }, ckButtons),
      openCheckin ? buildAdaptiveCheckinPanel(openCheckin, () => { openCheckin = null; render(); }, render) : null
    ];

    if (!active) {
      nodes.push(el('span', { className: 'micro-label', textContent: 'Iniciar tramo en vivo (Capa 1)' }));
      nodes.push(el('div', { className: 'mode-launcher-grid' }, LAUNCH_MODES.map((m) => {
        const meta = EJE_1_META[m];
        return el('button', {
          type: 'button',
          className: 'mode-btn',
          style: `--mode-color: var(${meta.tokenVar});`,
          onClick: () => { saveSession(createActiveSession({ eje_1_intencion: m, start_m: nowLogicalMins() })); render(); }
        }, [
          el('span', { className: 'mode-btn-title', textContent: meta.label }),
          el('span', { className: 'mode-btn-sub', textContent: '▶ Iniciar' })
        ]);
      })));
    } else {
      const meta1 = EJE_1_META[active.eje_1_intencion] || EJE_1_META.foco;
      const elapsedEl = el('span', { className: 'subtext mono' });
      const topeHost = el('div');

      const paintClock = () => {
        const nowM = nowLogicalMins();
        elapsedEl.textContent = `Inicio ${minsToHHMM(active.start_m)} · ⏱️ ${Math.max(0, nowM - active.start_m)}m`;
        if (active.eje_1_intencion !== 'descanso' && active.eje_1_intencion !== 'ocio') return;
        const overdue = active.tope_m !== null && nowM > active.tope_m;
        if (overdue) {
          topeHost.replaceChildren(el('div', { className: 'tope-bar is-overdue' }, [
            el('span', { className: 'field-label', textContent: `Tope ${minsToHHMM(active.tope_m)} vencido (+${nowM - active.tope_m}m → deriva automática)` }),
            el('span', { className: 'subtext', textContent: 'Poka-Yoke: no ampliable tras vencer.' })
          ]));
        } else {
          const label = active.tope_m !== null ? `Tope: ${minsToHHMM(active.tope_m)} (quedan ${active.tope_m - nowM}m)` : 'Tope opcional (sin límite)';
          topeHost.replaceChildren(el('div', { className: 'tope-bar' }, [
            el('span', { className: 'micro-label', textContent: label }),
            el('div', { className: 'row-actions' }, [
              el('button', { type: 'button', className: `btn-xs${active.tope_m === null ? ' is-active' : ''}`, textContent: 'Sin tope', onClick: () => { saveSession({ ...active, tope_m: null }); render(); } }),
              [15, 30, 45, 60].map((d) => el('button', { type: 'button', className: 'btn-xs', textContent: `+${d}m`, onClick: () => { saveSession({ ...active, tope_m: nowLogicalMins() + d }); render(); } })),
              active.tope_m !== null ? el('button', { type: 'button', className: 'btn-xs', textContent: '+15m más', onClick: () => { if (nowLogicalMins() <= active.tope_m) { saveSession({ ...active, tope_m: active.tope_m + 15 }); render(); } } }) : null
            ])
          ]));
        }
      };

      const coactSliders = (active.coactividad_dispersion || []).map((c) => {
        const cm = COACTIVIDAD_META[c.tipo];
        return createNonlinearPctSlider({
          label: cm.label, icon: cm.icon, pctValue: c.pct_0_100, durationM: Math.max(5, nowLogicalMins() - active.start_m),
          onChange: (pct) => { c.pct_0_100 = pct; saveSession(active); },
          onRemove: () => { saveSession({ ...active, coactividad_dispersion: active.coactividad_dispersion.filter((x) => x.tipo !== c.tipo) }); render(); }
        }).element;
      });

      const tasks = getTasksCache().filter((t) => ['hoy', 'semana', 'inbox'].includes(t.estado)).slice(0, 6);
      const tagSuggestions = getSuggestedObjectTags(active.eje_1_intencion, active.eje_2_compania).slice(0, 8);

      nodes.push(el('div', { className: 'active-session-box', style: `--mode-color: var(${meta1.tokenVar});` }, [
        el('div', { className: 'card-header' }, [
          el('div', {}, [el('div', { className: 'field-label', textContent: `${meta1.label}${active.objeto_ref_id ? ` · ${active.objeto_ref_id}` : ''}` }), elapsedEl]),
          el('button', { type: 'button', className: 'btn-xs btn-danger', textContent: '🗑️ Cancelar', onClick: () => { saveSession(null); render(); } })
        ]),
        topeHost,
        el('div', { className: 'layer-section' }, [
          el('span', { className: 'micro-label', textContent: 'Capa 2 · Compañía' }),
          el('div', { className: 'chip-row' }, EJE_2_COMPANIA.map((c) =>
            el('button', { type: 'button', className: `chip${active.eje_2_compania === c ? ' is-selected' : ''}`, textContent: `${EJE_2_META[c].icon} ${EJE_2_META[c].label}`, onClick: () => { saveSession({ ...active, eje_2_compania: c }); render(); } })
          ))
        ]),
        el('div', { className: 'layer-section' }, [
          el('span', { className: 'micro-label', textContent: 'Capa 3 · Chips rápidos y micro-cierres' }),
          el('div', { className: 'chip-row' }, tagSuggestions.map((tag) => {
            const on = (active.objeto_tags || []).includes(tag);
            return el('button', { type: 'button', className: `chip${on ? ' is-selected' : ''}`, textContent: tag, onClick: () => {
              const nextTags = on ? active.objeto_tags.filter((x) => x !== tag) : [...(active.objeto_tags || []), tag];
              saveSession({ ...active, objeto_tags: nextTags }); render();
            } });
          })),
          tasks.length ? el('div', { className: 'chip-row' }, tasks.map((t) => {
            const on = (active.objeto_ref_tipo === 'tarea' && active.objeto_ref_id === t.id) || (active.micro_cierres_ids || []).includes(t.id);
            return el('button', { type: 'button', className: `chip${on ? ' is-selected' : ''}`, textContent: `📌 ${t.id}`, title: t.titulo, onClick: () => {
              const nextMc = (active.micro_cierres_ids || []).includes(t.id) ? active.micro_cierres_ids.filter((x) => x !== t.id) : [...(active.micro_cierres_ids || []), t.id];
              saveSession({ ...active, objeto_ref_tipo: active.objeto_ref_tipo || 'tarea', objeto_ref_id: active.objeto_ref_id || t.id, micro_cierres_ids: nextMc }); render();
            } });
          })) : null
        ]),
        el('div', { className: 'layer-section' }, [
          el('span', { className: 'micro-label', textContent: 'Capa 4 · Coactividades' }),
          el('div', { className: 'chip-row' }, COACTIVIDAD_TIPOS.map((ct) => {
            const exists = (active.coactividad_dispersion || []).some((x) => x.tipo === ct);
            return el('button', { type: 'button', className: `chip${exists ? ' is-selected' : ''}`, textContent: `${COACTIVIDAD_META[ct].icon} ${COACTIVIDAD_META[ct].label}`, onClick: () => {
              const nextCoact = exists ? active.coactividad_dispersion.filter((x) => x.tipo !== ct) : [...(active.coactividad_dispersion || []), { tipo: ct, pct_0_100: 25 }];
              saveSession({ ...active, coactividad_dispersion: nextCoact }); render();
            } });
          })),
          ...coactSliders
        ]),
        el('button', { type: 'button', className: 'btn btn-primary', textContent: '⏹️ Terminar tramo', onClick: () => {
          const fresh = ensureDayRecord(fechaIso);
          const created = finalizeActiveSession(active, Math.max(active.start_m + 5, nowLogicalMins()));
          fresh.bloques_tiempo = [...(fresh.bloques_tiempo || []), ...created];
          fresh.checkins.active_session = null;
          saveDayRecord(fresh, { enqueue: true });
          scheduleAutoSync();
          showToast(created.length > 1 ? 'Tramo cerrado y exceso dividido a deriva' : 'Bloque añadido al Timeline');
          render();
          opts.onBlocksCreated?.();
        } })
      ]));
      paintClock();
      liveTickTimer = setInterval(() => { if (!host.isConnected) { stopLiveTicker(); return; } paintClock(); }, 20000);
    }

    host.replaceChildren(...nodes.filter(Boolean));
  }

  render();
  return { refresh: render };
}
