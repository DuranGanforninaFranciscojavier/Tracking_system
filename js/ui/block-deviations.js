/**
 * js/ui/block-deviations.js — Franja de desvíos temporales en vivo (Opción B) (TS-24)
 * Solo 2 botones temporales (⚡ Imprevisto / ☕ Descanso) + chip limpio 🌀 Deriva + slot 🌡️.
 */
import { PAUSE_ACTIVITY_TAGS, MICRO_DELTAS_M } from '../utils/live-block-state.js';
import {
  adjustDeviationPostHocMicro,
  computeBlockBreakBreakdown,
  computeLiveBlockTiming,
  getBreakBudgetForSession,
  startLiveDeviation,
  stopLiveDeviation
} from '../utils/live-block-deviations.js';
import { el, setChildren } from './dom.js';

/**
 * Crea la franja de desvíos temporales del Bloque Vivo.
 * @param {object} opts
 */
export function createBlockDeviationsBar({
  session, nowM, nowMs = Date.now(), umbralPct = 10, microBreakCfg, thermalEl = null,
  uiState, onMutate
}) {
  const st = uiState || { openTab: null, proposedM: 5, guardOpen: false, breakdownOpen: false, pendingTags: [] };
  const timing = computeLiveBlockTiming(session, nowM, nowMs, umbralPct);
  const budget = getBreakBudgetForSession(session, nowM, nowMs, microBreakCfg);
  const liveDev = timing.live_dev;
  const activeTipo = liveDev.active ? liveDev.tipo : null;

  const isCollapsedWithRunning = Boolean(activeTipo && st.openTab !== activeTipo);
  const impText = isCollapsedWithRunning && activeTipo === 'imprevisto'
    ? `⚡ ${liveDev.imprevisto_m}m corriendo`
    : `⚡ ${timing.imprevisto_m}m`;
  const descText = isCollapsedWithRunning && activeTipo === 'descanso'
    ? `☕ ${liveDev.descanso_m}m corriendo`
    : `☕ ${timing.descanso_m}m`;

  const toggleTab = (tab) => {
    st.openTab = st.openTab === tab ? null : tab;
    st.guardOpen = false;
    onMutate?.({ renderOnly: true });
  };

  const impPill = el('button', {
    type: 'button',
    className: `dev-pill${st.openTab === 'imprevisto' ? ' is-open' : ''}${isCollapsedWithRunning && activeTipo === 'imprevisto' ? ' is-running-pill' : ''}`,
    'aria-expanded': String(st.openTab === 'imprevisto'),
    textContent: impText,
    onClick: () => toggleTab('imprevisto')
  });

  const descPill = el('button', {
    type: 'button',
    className: `dev-pill${st.openTab === 'descanso' ? ' is-open' : ''}${isCollapsedWithRunning && activeTipo === 'descanso' ? ' is-running-pill' : ''}`,
    'aria-expanded': String(st.openTab === 'descanso'),
    textContent: descText,
    onClick: () => toggleTab('descanso')
  });

  const driftHealthy = timing.deriva_sana_viva.dentro_umbral;
  const driftChip = el('button', {
    type: 'button',
    className: `dev-drift-chip ${driftHealthy ? 'is-healthy' : 'is-over'}`,
    title: driftHealthy ? 'Deriva sana dentro del umbral' : 'Deriva por encima del umbral',
    'aria-expanded': String(Boolean(st.breakdownOpen)),
    textContent: `🌀 ${timing.deriva_m}m`,
    onClick: () => { st.breakdownOpen = !st.breakdownOpen; onMutate?.({ renderOnly: true }); }
  });

  const rowNodes = [impPill, descPill, driftChip];
  if (thermalEl) rowNodes.push(thermalEl);
  const root = el('div', { className: 'dev-strip' }, [el('div', { className: 'dev-pill-row' }, rowNodes)]);

  const activeTags = activeTipo === 'descanso' ? (session.active_deviation?.tags || []) : (st.pendingTags || []);
  const togglePauseTag = (tag) => {
    if (activeTipo === 'descanso' && session.active_deviation) {
      const cur = session.active_deviation.tags || [];
      session.active_deviation.tags = cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag];
      onMutate?.({ persist: true });
    } else {
      const cur = st.pendingTags || [];
      st.pendingTags = cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag];
      onMutate?.({ renderOnly: true });
    }
  };

  const buildGuardPanel = (tipo) => el('div', { className: 'dev-guard-panel' }, [
    el('span', { textContent: `Ajuste manual a posteriori (${tipo === 'imprevisto' ? 'Imprevisto' : 'Descanso'} · ±5m / ±20m)` }),
    el('div', { className: 'row-actions', style: 'justify-content:flex-end;gap:0.3rem;' }, MICRO_DELTAS_M.map((d) => el('button', {
      type: 'button',
      className: 'dev-guard-btn-micro',
      textContent: d > 0 ? `+${d}m` : `${d}m`,
      onClick: () => {
        adjustDeviationPostHocMicro(session, tipo, d, {
          propuestoM: st.proposedM,
          tags: activeTags,
          nowM,
          microBreakCfg
        });
        onMutate?.({ persist: true });
      }
    })))
  ]);

  if (st.openTab === 'imprevisto') {
    const runningImp = activeTipo === 'imprevisto';
    const main = el('div', { className: 'dev-panel-main' }, [
      el('div', { className: 'dev-line' }, [
        el('span', { className: 'mono', textContent: runningImp ? `Llevo ${liveDev.imprevisto_m}m (activo)` : `Imprevisto acumulado: ${timing.imprevisto_m}m` }),
        el('button', {
          type: 'button',
          className: `btn-xs${runningImp ? ' is-active' : ''}`,
          textContent: runningImp ? '■ Parar' : '▶ Contar',
          onClick: () => {
            if (runningImp) stopLiveDeviation(session, nowM, Date.now());
            else startLiveDeviation(session, 'imprevisto', { nowM, nowMs: Date.now() });
            onMutate?.({ persist: true });
          }
        })
      ]),
      el('span', { className: 'subtext', textContent: 'Interrupción externa descontada del neto del bloque.' })
    ]);
    const guardBtn = el('button', {
      type: 'button',
      className: `dev-guard-btn${st.guardOpen ? ' is-open' : ''}`,
      'aria-label': 'Ajuste manual protegido de imprevisto',
      title: 'Ajuste manual protegido (±5m / ±20m)',
      textContent: '>',
      onClick: () => { st.guardOpen = !st.guardOpen; onMutate?.({ renderOnly: true }); }
    });
    root.appendChild(el('div', { className: 'dev-panel-shell' }, [main, guardBtn]));
    if (st.guardOpen) root.appendChild(buildGuardPanel('imprevisto'));
  }

  if (st.openTab === 'descanso') {
    const runningDesc = activeTipo === 'descanso';
    const proposed = runningDesc ? (session.active_deviation?.propuesto_m ?? st.proposedM) : st.proposedM;
    const dispM = runningDesc ? (session.active_deviation?.disponible_m ?? budget.disponible_m) : budget.disponible_m;
    const techo = Math.min(proposed, dispM);
    const excessWarn = proposed > dispM || (runningDesc && liveDev.en_exceso);
    const nextPlusExceeds = (proposed + 5) > dispM;

    const line1 = el('div', { className: 'dev-line' }, [
      el('div', { className: 'row-actions', style: 'gap:0.35rem;' }, [
        el('span', { className: 'mono', textContent: `Disp: ${dispM}m` }),
        budget.en_cooldown && !runningDesc ? el('span', { className: 'dev-warn-badge', textContent: `⏳ ${budget.cooldown_restante_m}m` }) : null,
        excessWarn ? el('span', { className: 'dev-warn-badge', textContent: '⚠️ Exceso' }) : null
      ]),
      el('div', { className: 'dev-prop-ctrl' }, [
        el('span', { className: 'subtext', textContent: 'Propuesto:' }),
        el('button', {
          type: 'button',
          className: 'dev-prop-btn',
          'aria-label': 'Restar 5m a descanso propuesto',
          textContent: '−',
          onClick: () => {
            const nextVal = Math.max(0, proposed - 5);
            st.proposedM = nextVal;
            if (runningDesc && session.active_deviation) { session.active_deviation.propuesto_m = nextVal; onMutate?.({ persist: true }); }
            else onMutate?.({ renderOnly: true });
          }
        }),
        el('span', { textContent: `${proposed}m` }),
        el('button', {
          type: 'button',
          className: `dev-prop-btn${nextPlusExceeds ? ' is-budget-exceed' : ''}`,
          'aria-label': 'Sumar 5m a descanso propuesto',
          title: nextPlusExceeds ? 'Excede el disponible: el exceso irá a deriva' : 'Sumar 5m',
          textContent: '+',
          onClick: () => {
            const nextVal = Math.min(60, proposed + 5);
            st.proposedM = nextVal;
            if (runningDesc && session.active_deviation) { session.active_deviation.propuesto_m = nextVal; onMutate?.({ persist: true }); }
            else onMutate?.({ renderOnly: true });
          }
        })
      ])
    ]);

    const llevoTxt = runningDesc
      ? `Llevo ${liveDev.elapsed_m}m / ${proposed}m${liveDev.deriva_m > 0 ? ` · +${liveDev.deriva_m}m deriva` : ''}`
      : `Llevo 0m / ${proposed}m (techo ${techo}m)`;
    const line2 = el('div', { className: 'dev-line' }, [
      el('span', { className: 'mono', textContent: llevoTxt }),
      el('button', {
        type: 'button',
        className: `btn-xs${runningDesc ? ' is-active' : ''}`,
        textContent: runningDesc ? '■ Parar' : '▶ Contar',
        onClick: () => {
          if (runningDesc) stopLiveDeviation(session, nowM, Date.now());
          else startLiveDeviation(session, 'descanso', { nowM, nowMs: Date.now(), propuestoM: proposed, tags: st.pendingTags, microBreakCfg });
          onMutate?.({ persist: true });
        }
      })
    ]);

    const barDenom = Math.max(1, proposed, runningDesc ? liveDev.elapsed_m : 0);
    const restPct = runningDesc ? Math.min(100, (liveDev.descanso_m / barDenom) * 100) : 0;
    const driftPct = runningDesc ? Math.min(100 - restPct, (liveDev.deriva_m / barDenom) * 100) : 0;
    const progBar = el('div', { className: 'dev-progress-track', 'aria-hidden': 'true' }, [
      el('div', { className: 'dev-prog-rest', style: `width:${restPct.toFixed(1)}%;` }),
      el('div', { className: 'dev-prog-drift', style: `width:${driftPct.toFixed(1)}%;` })
    ]);

    const tagRow = el('div', { className: 'dev-tags-row' }, PAUSE_ACTIVITY_TAGS.map((tg) => {
      const on = activeTags.includes(tg);
      return el('button', {
        type: 'button',
        className: `chip${on ? ' is-selected' : ''}`,
        style: 'min-height:26px;font-size:0.72rem;padding:0.1rem 0.45rem;',
        'aria-pressed': String(on),
        textContent: tg,
        onClick: () => togglePauseTag(tg)
      });
    }));

    const main = el('div', { className: 'dev-panel-main' }, [line1, line2, progBar, tagRow]);
    const guardBtn = el('button', {
      type: 'button',
      className: `dev-guard-btn${st.guardOpen ? ' is-open' : ''}`,
      'aria-label': 'Ajuste manual protegido de descanso',
      title: 'Ajuste manual protegido (±5m / ±20m)',
      textContent: '>',
      onClick: () => { st.guardOpen = !st.guardOpen; onMutate?.({ renderOnly: true }); }
    });
    root.appendChild(el('div', { className: 'dev-panel-shell' }, [main, guardBtn]));
    if (st.guardOpen) root.appendChild(buildGuardPanel('descanso'));
  }

  if (st.breakdownOpen) {
    const bk = computeBlockBreakBreakdown(session, nowMs);
    const items = [
      el('div', { className: 'dev-line' }, [
        el('span', { textContent: `Reparto: ☕ ${bk.descanso_m}m · 🌀 ${bk.deriva_m}m · ⚡ ${bk.imprevisto_m}m` }),
        el('span', { className: 'mono', textContent: `${timing.deriva_sana_viva.deriva_pct}% / ${timing.deriva_sana_viva.umbral_pct}%` })
      ])
    ];
    if (bk.tags_breakdown.length) {
      const tagBox = el('div', { className: 'dev-tags-row' });
      setChildren(tagBox, bk.tags_breakdown.map((x) => el('span', { className: 'pill', textContent: `${x.tag} ${x.min}m` })));
      items.push(tagBox);
    } else {
      items.push(el('span', { className: 'subtext', textContent: 'Sin etiquetas de pausa registradas en este bloque.' }));
    }
    root.appendChild(el('div', { className: 'dev-breakdown' }, items));
  }

  return root;
}
