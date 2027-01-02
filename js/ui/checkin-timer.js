/**
 * js/ui/checkin-timer.js — Pestaña adaptativa para hitos-tramo (Ducha, Comer, Cenar) (TS-15)
 */
import { COACTIVIDAD_TIPOS, EJE_2_COMPANIA } from '../schema.js';
import { COACTIVIDAD_META, EJE_2_META } from '../catalogs/axes-tags.js';
import { getAllowedCoactivities } from '../catalogs/config-files.js';
import { getSpanMilestoneDef } from '../catalogs/habits.js';
import { ensureDayRecord, getActiveDateIso, getAllowedCoactivitiesCfg, getHabitsCfg, saveDayRecord } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import {
  deriveDuchaMomentoFromBlock,
  deriveMealNoPhoneState,
  finishSpanMilestoneOnDay,
  getSpanMilestoneStatus,
  hasScreenCoactivity,
  startSpanMilestoneOnDay,
  upsertManualSpanMilestoneBlock
} from '../utils/span-milestones.js';
import { clampRetroactiveStartM, hhmmToLogicalMins, minsToHHMM, nowLogicalMins } from '../utils/time.js';
import { el } from './dom.js';
import { createFloatSlider } from './float-slider.js';
import { createNonlinearPctSlider } from './nonlinear-slider.js';

const NO_PHONE_LABELS = Object.freeze({ cumplido: '✓ Sí', fallado: '✗ No', na: 'N/A' });

function commitDay(day, onRefresh, skipRefresh = false) {
  saveDayRecord(day, { enqueue: true });
  scheduleAutoSync();
  if (!skipRefresh) onRefresh();
}

function buildDuchaControls(day, evId, onRefresh) {
  const reg = day.registros_habito?.ducha || { habito_id: 'ducha', estado: null, metadatos: {} };
  const derivedMom = deriveDuchaMomentoFromBlock(day);
  const explicitMom = reg.metadatos?.momento || null;
  const saveDucha = (estado, metaPatch, skipRefresh = false) => {
    const fresh = ensureDayRecord(getActiveDateIso());
    const cur = fresh.registros_habito?.ducha || { habito_id: 'ducha', estado: null, metadatos: {} };
    fresh.registros_habito = {
      ...fresh.registros_habito,
      ducha: {
        ...cur, habito_id: 'ducha', estado,
        metadatos: { ...(cur.metadatos || {}), ...metaPatch },
        updated_at_iso: new Date().toISOString()
      }
    };
    commitDay(fresh, onRefresh, skipRefresh);
  };
  const momRow = el('div', { className: 'chip-row' }, [
    ['', 'Auto'],
    ['antes_comer', 'Antes comer'],
    ['tarde_noche', 'Tarde/noche'],
    ['sin_ducha', 'Sin ducha']
  ].map(([m, lbl]) => {
    const isSel = m === '' ? !explicitMom : explicitMom === m;
    return el('button', {
      type: 'button',
      className: `chip${isSel ? ' is-selected' : ''}`,
      textContent: lbl,
      onClick: () => saveDucha(m === 'sin_ducha' ? 'fallado' : (m === '' ? (reg.estado === 'fallado' ? null : reg.estado) : 'cumplido'), { momento: m || null })
    });
  }));
  const friaSlider = createFloatSlider({
    label: '❄️ Fría',
    min: 0, max: 100, step: 1, unit: '%', accentVar: '--eje-foco',
    value: reg.metadatos?.fria_pct ?? null, leftLabel: '0%', rightLabel: '100%',
    onChange: (v) => saveDucha(reg.estado || 'cumplido', { fria_pct: v }, true)
  }).element;
  return [
    el('div', { className: 'field-head' }, [
      el('span', { className: 'micro-label', textContent: 'Momento' }),
      derivedMom ? el('span', { className: 'pill', textContent: explicitMom ? derivedMom : `auto: ${derivedMom}` }) : null
    ]),
    momRow,
    friaSlider
  ];
}

function buildMealControls(day, evId, def, targetObj, isSession, onRefresh) {
  const habId = def.restriction_habit_id;
  const screenForced = Boolean(targetObj && hasScreenCoactivity(targetObj));
  const effState = screenForced ? 'fallado' : deriveMealNoPhoneState(day, evId);
  const curReg = day.registros_habito?.[habId]?.estado || null;

  const mutateTarget = (fn, skipRefresh = false) => {
    const fresh = ensureDayRecord(getActiveDateIso());
    const st = getSpanMilestoneStatus(fresh, evId);
    const t = isSession ? st.session : st.block;
    if (!t) return;
    fn(t, fresh);
    commitDay(fresh, onRefresh, skipRefresh);
  };

  const setNoPhone = (nextEstado) => {
    const fresh = ensureDayRecord(getActiveDateIso());
    fresh.registros_habito = {
      ...fresh.registros_habito,
      [habId]: { habito_id: habId, estado: nextEstado, metadatos: {}, bloque_id: targetObj?.id || null, updated_at_iso: new Date().toISOString() }
    };
    commitDay(fresh, onRefresh);
  };

  const statusPill = effState
    ? el('span', { className: `pill${effState === 'cumplido' ? ' pill-ok' : (effState === 'fallado' ? ' pill-danger' : '')}`, textContent: screenForced ? '✗ Pantalla' : (NO_PHONE_LABELS[effState] || effState) })
    : null;

  const nodes = [
    el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
      el('div', { className: 'row-actions' }, [
        el('span', { className: 'subtext', textContent: '📵 Sin móvil' }),
        statusPill
      ]),
      el('div', { className: 'row-actions' }, ['cumplido', 'fallado', 'na'].map((st) =>
        el('button', {
          type: 'button',
          className: `btn-xs${curReg === st ? ' is-active' : ''}`,
          textContent: NO_PHONE_LABELS[st],
          onClick: () => setNoPhone(curReg === st ? null : st)
        })
      ))
    ])
  ];

  if (targetObj && def.editable_compania) {
    nodes.push(el('div', { className: 'layer-section' }, [
      el('span', { className: 'micro-label', textContent: 'Compañía' }),
      el('div', { className: 'chip-row' }, EJE_2_COMPANIA.map((c) =>
        el('button', {
          type: 'button',
          className: `chip${(targetObj.eje_2_compania || 'solo') === c ? ' is-selected' : ''}`,
          textContent: `${EJE_2_META[c].icon} ${EJE_2_META[c].label}`,
          onClick: () => mutateTarget((t) => { t.eje_2_compania = c; })
        })
      ))
    ]));
  }

  if (targetObj && def.admite_coactividad) {
    const allowedCoacts = getAllowedCoactivities({ habito_id: evId, modo: 'cuidado' }, getAllowedCoactivitiesCfg()).filter((ct) => COACTIVIDAD_TIPOS.includes(ct) && COACTIVIDAD_META[ct]);
    const activeCoact = (targetObj.coactividad_dispersion || []).filter((c) => COACTIVIDAD_META[c.tipo]);
    const durM = isSession
      ? Math.max(5, nowLogicalMins() - targetObj.start_m)
      : Math.max(5, targetObj.fin_m - targetObj.inicio_m);
    nodes.push(el('div', { className: 'layer-section' }, [
      el('span', { className: 'micro-label', textContent: 'Paralelo' }),
      el('div', { className: 'chip-row' }, allowedCoacts.map((ct) => {
        const exists = activeCoact.some((x) => x.tipo === ct);
        return el('button', {
          type: 'button',
          className: `chip${exists ? ' is-selected' : ''}`,
          textContent: `${COACTIVIDAD_META[ct].icon} ${COACTIVIDAD_META[ct].label}`,
          onClick: () => mutateTarget((t) => {
            const list = t.coactividad_dispersion || [];
            t.coactividad_dispersion = exists ? list.filter((x) => x.tipo !== ct) : [...list, { tipo: ct, pct_0_100: 25 }];
          })
        });
      })),
      ...activeCoact.map((c) => createNonlinearPctSlider({
        label: COACTIVIDAD_META[c.tipo].label, icon: COACTIVIDAD_META[c.tipo].icon,
        pctValue: c.pct_0_100, durationM: durM,
        onChange: (pct) => mutateTarget((t) => {
          const hit = (t.coactividad_dispersion || []).find((x) => x.tipo === c.tipo);
          if (hit) hit.pct_0_100 = pct;
        }, true),
        onRemove: () => mutateTarget((t) => {
          t.coactividad_dispersion = (t.coactividad_dispersion || []).filter((x) => x.tipo !== c.tipo);
        })
      }).element)
    ]));
  }
  return nodes;
}

/**
 * Construye el panel adaptativo de un hito-tramo (ducha, comer, cenar).
 * @param {string} evId
 * @param {{ isSuggested?: boolean, onRefresh: () => void }} opts
 * @returns {HTMLElement}
 */
export function buildSpanMilestoneAdaptivePanel(evId, { isSuggested = false, onRefresh }) {
  const fechaIso = getActiveDateIso();
  const day = ensureDayRecord(fechaIso);
  const def = getSpanMilestoneDef(evId, getHabitsCfg());
  const st = getSpanMilestoneStatus(day, evId);
  const nowM = nowLogicalMins();
  const bodyNodes = [
    el('div', { className: 'field-head' }, [
      el('div', { className: 'row-actions' }, [
        el('span', { className: 'field-label', textContent: `${def.icon} ${def.label}` }),
        isSuggested ? el('span', { className: 'pill', textContent: 'Siguiente' }) : null,
        st.state === 'en_curso' ? el('span', { className: 'pill pill-warn mono', textContent: `⏱️ ${Math.max(0, nowM - st.session.start_m)}m` }) : null
      ]),
      el('span', { className: 'subtext mono', textContent: st.state === 'completado' && st.block ? `${minsToHHMM(st.block.inicio_m)}–${minsToHHMM(st.block.fin_m)}` : (st.legacyTime || '') })
    ])
  ];

  if (st.state === 'pendiente') {
    const startIn = el('input', { type: 'time', className: 'retro-time-input', value: minsToHHMM(nowM), 'aria-label': `Inicio retroactivo ${def.label}` });
    const endIn = el('input', { type: 'time', className: 'retro-time-input', value: minsToHHMM(Math.min(1735, nowM + 15)), 'aria-label': `Fin manual ${def.label}` });
    bodyNodes.push(el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
      el('div', { className: 'row-actions' }, [
        startIn,
        ...[-10, -20].map((d) => el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: `${d}m`, onClick: () => { startIn.value = minsToHHMM(clampRetroactiveStartM(nowLogicalMins() + d, nowLogicalMins())); } }))
      ]),
      el('button', { type: 'button', className: 'btn-xs is-active', textContent: '▶ Iniciar', onClick: () => {
        const fresh = ensureDayRecord(fechaIso);
        startSpanMilestoneOnDay(fresh, evId, startIn.value, nowLogicalMins());
        commitDay(fresh, onRefresh);
      } })
    ]));
    bodyNodes.push(el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
      el('div', { className: 'row-actions' }, [el('span', { className: 'subtext', textContent: 'Fin manual' }), endIn]),
      el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '💾 Guardar tramo', onClick: () => {
        const sM = hhmmToLogicalMins(startIn.value) ?? nowLogicalMins();
        const eM = hhmmToLogicalMins(endIn.value) ?? sM + 15;
        const fresh = ensureDayRecord(fechaIso);
        upsertManualSpanMilestoneBlock(fresh, evId, sM, eM);
        commitDay(fresh, onRefresh);
      } })
    ]));
  } else if (st.state === 'en_curso') {
    const startIn = el('input', {
      type: 'time', className: 'retro-time-input', value: minsToHHMM(st.session.start_m), 'aria-label': `Inicio ${def.label}`,
      onChange: () => {
        const fresh = ensureDayRecord(fechaIso);
        const cur = getSpanMilestoneStatus(fresh, evId).session;
        if (!cur) return;
        cur.start_m = clampRetroactiveStartM(startIn.value, nowLogicalMins());
        commitDay(fresh, onRefresh);
      }
    });
    bodyNodes.push(el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
      el('div', { className: 'row-actions' }, [el('span', { className: 'subtext', textContent: 'Inicio' }), startIn]),
      el('div', { className: 'row-actions' }, [
        el('button', { type: 'button', className: 'btn-xs is-active', textContent: '⏹️ Finalizar', onClick: () => {
          const fresh = ensureDayRecord(fechaIso);
          finishSpanMilestoneOnDay(fresh, evId, nowLogicalMins());
          commitDay(fresh, onRefresh);
        } }),
        el('button', { type: 'button', className: 'btn-xs btn-danger', textContent: '🗑️', title: 'Cancelar', 'aria-label': 'Cancelar tramo', onClick: () => {
          const fresh = ensureDayRecord(fechaIso);
          fresh.checkins.active_session = null;
          commitDay(fresh, onRefresh);
        } })
      ])
    ]));
  } else {
    const defStart = st.block ? st.block.inicio_m : (hhmmToLogicalMins(st.legacyTime) ?? nowM);
    const defEnd = st.block ? st.block.fin_m : Math.min(1740, defStart + 15);
    const startIn = el('input', { type: 'time', className: 'retro-time-input', value: minsToHHMM(defStart), 'aria-label': `Inicio ${def.label}` });
    const endIn = el('input', { type: 'time', className: 'retro-time-input', value: minsToHHMM(defEnd), 'aria-label': `Fin ${def.label}` });
    const applyRange = () => {
      const sM = hhmmToLogicalMins(startIn.value);
      const eM = hhmmToLogicalMins(endIn.value);
      if (sM === null || eM === null) return;
      const fresh = ensureDayRecord(fechaIso);
      upsertManualSpanMilestoneBlock(fresh, evId, sM, eM);
      commitDay(fresh, onRefresh);
    };
    startIn.addEventListener('change', applyRange);
    endIn.addEventListener('change', applyRange);
    bodyNodes.push(el('div', { className: 'row-actions', style: 'justify-content:space-between;' }, [
      el('div', { className: 'row-actions' }, [startIn, el('span', { className: 'subtext', textContent: '–' }), endIn]),
      el('button', {
        type: 'button', className: 'btn-xs btn-ghost', title: 'Limpiar hito', 'aria-label': 'Limpiar hito', textContent: '×',
        onClick: () => {
          const fresh = ensureDayRecord(fechaIso);
          fresh.bloques_tiempo = (fresh.bloques_tiempo || []).filter((b) => !(b.objeto_ref_tipo === 'habito' && b.objeto_ref_id === evId));
          fresh.checkins[evId] = null;
          if (evId === 'ducha' && fresh.registros_habito?.ducha) fresh.registros_habito.ducha.bloque_id = null;
          commitDay(fresh, onRefresh);
        }
      })
    ]));
  }

  const targetObj = st.state === 'en_curso' ? st.session : st.block;
  if (evId === 'ducha') bodyNodes.push(...buildDuchaControls(day, evId, onRefresh));
  else bodyNodes.push(...buildMealControls(day, evId, def, targetObj, st.state === 'en_curso', onRefresh));
  return el('div', { className: 'adaptive-panel' }, bodyNodes);
}
