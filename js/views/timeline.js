/**
 * js/views/timeline.js — Vista 2: Línea temporal dinámica (despertar..acostarse), Guardar explícito y colapsables
 */
import { COACTIVIDAD_TIPOS, EJE_1_INTENCION, EJE_2_COMPANIA, createTimeBlock } from '../schema.js';
import { COACTIVIDAD_META, EJE_1_META, EJE_2_META } from '../catalogs/axes-tags.js';
import { isSpanMilestoneBlock } from '../catalogs/habits.js';
import { computeDayMetrics } from '../projections.js';
import { ensureDayRecord, getActiveDateIso, getHabitsCfg, getTasksCache, saveDayRecord } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import {
  AFTERNOON_WINDOW_MAX_M,
  AFTERNOON_WINDOW_MIN_M,
  LOGICAL_DAY_CUTOFF_M,
  LOGICAL_DAY_END_M,
  getTimelineAxisBounds,
  minsToHHMM,
  nowLogicalMins
} from '../utils/time.js';
import { createBlockCard } from '../ui/block-card.js';
import { el, setChildren, showToast } from '../ui/dom.js';

export const viewMeta = Object.freeze({
  id: 'timeline',
  title: 'Timeline',
  subtitle: 'Bloques'
});

function suggestStartM(blocks, bounds) {
  if (!blocks.length) {
    const rounded = Math.round(nowLogicalMins() / 5) * 5;
    return Math.max(bounds.hora_min, Math.min(LOGICAL_DAY_END_M - 30, rounded));
  }
  const maxEnd = Math.max(...blocks.map((b) => Number(b.fin_m || bounds.hora_min)));
  return Math.max(bounds.hora_min, Math.min(LOGICAL_DAY_END_M - 5, maxEnd));
}

/**
 * Renderiza la vista completa Timeline dentro de container.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const fechaIso = getActiveDateIso();
  let day = ensureDayRecord(fechaIso);
  const openSynthSet = new Set();
  const collapsedSet = new Set();
  const newBlockIds = new Set();
  let cardControllers = [];

  const barHost = el('div', { className: 'timeline-24h' });
  const axisHost = el('div', { className: 'timeline-axis' });
  const axisMetaBadge = el('span', { className: 'subtext mono' });
  const summaryHost = el('div', { className: 'axis-summary-grid' });
  const gapBadge = el('span', { className: 'contract-meta mono' });
  const blocksCountLbl = el('span', { className: 'micro-label' });
  const toggleAllBtn = el('button', { type: 'button', className: 'btn-xs btn-ghost' });
  const toolbarHost = el('div', { className: 'blocks-toolbar', hidden: true }, [blocksCountLbl, toggleAllBtn]);
  const blocksHost = el('div', { className: 'blocks-list' });
  const globalCoactHost = el('div', { className: 'global-coact-list' });

  const sortBlocks = () => {
    day.bloques_tiempo = [...(day.bloques_tiempo || [])].sort((a, b) => a.inicio_m - b.inicio_m);
  };

  const updateToolbar = () => {
    const blocks = day.bloques_tiempo || [];
    toolbarHost.hidden = blocks.length === 0;
    blocksCountLbl.textContent = `Bloques (${blocks.length})`;
    const allCollapsed = blocks.length > 0 && blocks.every((b) => collapsedSet.has(b.id));
    toggleAllBtn.textContent = allCollapsed ? '▾ Desplegar todas' : '▴ Colapsar todas';
  };

  toggleAllBtn.addEventListener('click', () => {
    const blocks = day.bloques_tiempo || [];
    const shouldExpand = blocks.length > 0 && blocks.every((b) => collapsedSet.has(b.id));
    cardControllers.forEach((ctrl) => ctrl.setCollapsed(!shouldExpand));
    updateToolbar();
  });

  function persist(rerenderBlocks = false) {
    day = saveDayRecord(day, { enqueue: true });
    scheduleAutoSync();
    paintSummary();
    if (rerenderBlocks) paintBlocks();
    paintGlobalCoact();
  }

  function paintSummary() {
    const m = computeDayMetrics(day, { habitsCfg: getHabitsCfg() });
    const bounds = getTimelineAxisBounds(day);
    const span = Math.max(60, bounds.hora_max - bounds.hora_min);

    const gStart = Math.max(bounds.hora_min, AFTERNOON_WINDOW_MIN_M);
    const gEnd = Math.min(bounds.hora_max, AFTERNOON_WINDOW_MAX_M);
    const guideEl = gEnd > gStart
      ? el('div', {
        className: 'timeline-window-guide',
        style: `left:${((gStart - bounds.hora_min) / span) * 100}%;width:${((gEnd - gStart) / span) * 100}%;`
      })
      : null;

    const segs = (day.bloques_tiempo || []).map((b) => {
      const s = Math.max(bounds.hora_min, b.inicio_m);
      const e = Math.min(bounds.hora_max, b.fin_m);
      if (e <= s) return null;
      const meta = EJE_1_META[b.eje_1_intencion] || EJE_1_META.gestion;
      return el('div', {
        className: 'timeline-seg',
        title: `${meta.shortLabel} (${minsToHHMM(b.inicio_m)}–${minsToHHMM(b.fin_m)})`,
        style: `left:${((s - bounds.hora_min) / span) * 100}%;width:${Math.max(0.5, ((e - s) / span) * 100)}%;background-color:var(${meta.tokenVar});`
      });
    });
    setChildren(barHost, [guideEl, ...segs]);

    const endLabel = bounds.hora_max === LOGICAL_DAY_END_M ? '05:00+1' : minsToHHMM(bounds.hora_max);
    const ticks = [minsToHHMM(bounds.hora_min)];
    if (bounds.hora_min < 900 && bounds.hora_max > 1020) ticks.push('16:00');
    if (bounds.hora_min < 1230 && bounds.hora_max > 1350) ticks.push('21:30');
    ticks.push(endLabel);
    setChildren(axisHost, ticks.map((t) => el('span', { textContent: t })));

    axisMetaBadge.textContent = bounds.isDynamic
      ? `${minsToHHMM(bounds.hora_min)} → ${endLabel}`
      : '05:00 → 05:00+1';

    setChildren(gapBadge, [
      m.sin_dato_libre_m === null ? 'Libre s/d —' : `Libre s/d ${m.sin_dato_libre_m}m`,
      el('span', { className: 'info-only-inline', textContent: ' (despierto no laboral)' })
    ]);

    const pills = [];
    EJE_1_INTENCION.forEach((e1) => {
      const val = m.eje_1[e1];
      if (val !== null && val > 0) {
        const meta = EJE_1_META[e1];
        pills.push(el('span', { className: 'pill mono', style: `border-color:var(${meta.tokenVar});color:var(${meta.tokenVar});`, textContent: `${meta.icon} ${meta.shortLabel} ${val}m` }));
      }
    });
    EJE_2_COMPANIA.forEach((e2) => {
      const val = m.eje_2[e2];
      if (val !== null && val > 0 && e2 !== 'solo') {
        pills.push(el('span', { className: 'contract-meta mono', textContent: `${EJE_2_META[e2].icon} ${EJE_2_META[e2].label} ${val}m` }));
      }
    });
    setChildren(summaryHost, pills.length ? pills : [el('span', { className: 'subtext', textContent: 'Sin bloques' })]);
  }

  function paintGlobalCoact() {
    const m = computeDayMetrics(day, { habitsCfg: getHabitsCfg() });
    setChildren(globalCoactHost, COACTIVIDAD_TIPOS.map((tipo) => {
      const st = m.coact_stats[tipo];
      const cm = COACTIVIDAD_META[tipo];
      const ovIn = el('input', {
        type: 'number', min: '0', max: '1440', step: '1',
        placeholder: st.auto_m === null ? '—' : String(st.auto_m),
        value: st.override_m === null ? '' : String(st.override_m),
        className: 'global-coact-input',
        'aria-label': `Override minutos ${cm.label}`
      });
      ovIn.addEventListener('change', () => {
        const nextOv = { ...(day.coactividades_override_m || {}) };
        if (ovIn.value === '') delete nextOv[tipo];
        else nextOv[tipo] = Math.max(0, Math.round(Number(ovIn.value)));
        day.coactividades_override_m = nextOv;
        day = saveDayRecord(day, { enqueue: true });
        scheduleAutoSync();
        paintGlobalCoact();
      });
      return el('div', { className: 'global-coact-row' }, [
        el('div', {}, [
          el('div', { className: 'field-label', textContent: `${cm.icon} ${cm.label}` }),
          el('div', { className: 'row-actions' }, [
            el('span', { className: 'subtext mono', textContent: `${st.auto_m === null ? 'auto —' : `auto ${st.auto_m}m`} → efectivo ${st.efectivo_m === null ? '—' : `${st.efectivo_m}m`}` }),
            st.deriva_m > 0 ? el('span', { className: 'pill pill-danger mono', textContent: `🌀 ${st.deriva_m}m` }) : null,
            st.override_m !== null ? el('span', { className: 'pill pill-warn', textContent: 'Manual' }) : null
          ])
        ]),
        el('div', { className: 'row-actions' }, [
          ovIn,
          el('button', {
            type: 'button', className: 'btn-xs btn-ghost', title: 'Volver a automático', textContent: '×',
            onClick: () => {
              const nextOv = { ...(day.coactividades_override_m || {}) };
              delete nextOv[tipo];
              day.coactividades_override_m = nextOv;
              day = saveDayRecord(day, { enqueue: true });
              scheduleAutoSync();
              paintGlobalCoact();
            }
          })
        ])
      ]);
    }));
  }

  function paintBlocks() {
    sortBlocks();
    const bounds = getTimelineAxisBounds(day);
    const tasksCache = getTasksCache();
    const habitsCfg = getHabitsCfg();
    cardControllers = (day.bloques_tiempo || []).map((b) => createBlockCard(b, {
      day,
      axisMinM: bounds.hora_min,
      axisMaxM: bounds.hora_max,
      tasksCache,
      habitsCfg,
      openSynthSet,
      collapsedSet,
      isNew: newBlockIds.has(b.id),
      onToggleCollapse: updateToolbar,
      onSaveBlock: (savedBlock, savedSynth, savedHabitPatch) => {
        const idx = day.bloques_tiempo.findIndex((x) => x.id === savedBlock.id);
        if (idx >= 0) day.bloques_tiempo[idx] = savedBlock;
        if (savedHabitPatch) day.registros_habito = { ...(day.registros_habito || {}), ...savedHabitPatch };
        if (isSpanMilestoneBlock(savedBlock, habitsCfg)) day.checkins[savedBlock.objeto_ref_id] = minsToHHMM(savedBlock.inicio_m);
        const emoList = [...(day.registros_emocionales || [])];
        const sIdx = emoList.findIndex((r) => r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === savedBlock.id);
        if (savedSynth) {
          if (sIdx >= 0) emoList[sIdx] = savedSynth;
          else emoList.push(savedSynth);
          day.registros_emocionales = emoList;
        } else if (sIdx >= 0) {
          emoList.splice(sIdx, 1);
          day.registros_emocionales = emoList;
        }
        newBlockIds.delete(savedBlock.id);
        persist(true);
        showToast('Bloque actualizado');
      },
      onSplitBlock: (id, parts) => {
        const idx = day.bloques_tiempo.findIndex((x) => x.id === id);
        if (idx < 0) return;
        day.bloques_tiempo.splice(idx, 1, ...parts);
        persist(true);
      },
      onDeleteBlock: (id) => {
        const removed = day.bloques_tiempo.find((x) => x.id === id);
        day.bloques_tiempo = day.bloques_tiempo.filter((x) => x.id !== id);
        if (removed && isSpanMilestoneBlock(removed, habitsCfg) && !day.bloques_tiempo.some((x) => x.objeto_ref_tipo === 'habito' && x.objeto_ref_id === removed.objeto_ref_id)) {
          day.checkins[removed.objeto_ref_id] = null;
        }
        day.registros_emocionales = (day.registros_emocionales || []).filter((r) => !(r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === id));
        Object.values(day.registros_habito || {}).forEach((r) => { if (r && r.bloque_id === id) r.bloque_id = null; });
        openSynthSet.delete(id);
        collapsedSet.delete(id);
        newBlockIds.delete(id);
        persist(true);
      }
    }));

    setChildren(blocksHost, cardControllers.length ? cardControllers.map((c) => c.element) : [
      el('div', { className: 'card empty-hint', textContent: 'Sin bloques' })
    ]);
    updateToolbar();
  }

  const addBar = el('div', { className: 'chip-row' }, EJE_1_INTENCION.map((e1) => {
    const meta = EJE_1_META[e1];
    return el('button', {
      type: 'button', className: 'btn-xs', style: `border-color: var(${meta.tokenVar});`, textContent: `+ ${meta.icon} ${meta.shortLabel}`,
      onClick: () => {
        const bounds = getTimelineAxisBounds(day);
        const startM = suggestStartM(day.bloques_tiempo || [], bounds);
        const endM = Math.min(LOGICAL_DAY_END_M, startM + 30);
        const nb = createTimeBlock({ inicio_m: Math.min(startM, endM - 5), fin_m: endM, eje_1_intencion: e1, eje_2_compania: 'solo', origen: 'manual' });
        newBlockIds.add(nb.id);
        day.bloques_tiempo = [...(day.bloques_tiempo || []), nb];
        persist(true);
        showToast(`Bloque ${meta.shortLabel} añadido`);
      }
    });
  }));

  const overviewCard = el('section', { className: 'card' }, [
    el('div', { className: 'card-header' }, [el('h2', { className: 'card-title', textContent: '◷ Timeline' }), gapBadge]),
    axisMetaBadge, barHost, axisHost, summaryHost,
    el('span', { className: 'micro-label', textContent: 'Añadir' }),
    addBar
  ]);
  const globalCard = el('section', { className: 'card' }, [
    el('div', { className: 'card-header' }, [el('h2', { className: 'card-title', textContent: '🧩 Paralelo' })]),
    globalCoactHost
  ]);

  container.append(overviewCard, toolbarHost, blocksHost, globalCard);
  paintSummary();
  paintBlocks();
  paintGlobalCoact();
}
