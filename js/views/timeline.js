/**
 * js/views/timeline.js — Vista 2: Línea temporal dinámica (desde despertar), bloques 4 capas y coactividades
 */
import { COACTIVIDAD_TIPOS, EJE_1_INTENCION, EJE_2_COMPANIA, createTimeBlock } from '../schema.js';
import { COACTIVIDAD_META, EJE_1_META, EJE_2_META } from '../catalogs/axes-tags.js';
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
import { el, setChildren, showToast } from '../ui/dom.js';
import { createBlockCardElement } from '../ui/block-card.js';

export const viewMeta = Object.freeze({
  id: 'timeline',
  title: 'Timeline',
  subtitle: 'Bloques 4 capas y coactividades'
});

function suggestStartM(blocks, axisMinM = LOGICAL_DAY_CUTOFF_M) {
  if (!blocks.length) {
    const rounded = Math.round(nowLogicalMins() / 5) * 5;
    return Math.max(axisMinM, Math.min(LOGICAL_DAY_END_M - 30, rounded));
  }
  const maxEnd = Math.max(...blocks.map((b) => Number(b.fin_m || axisMinM)));
  return Math.max(axisMinM, Math.min(LOGICAL_DAY_END_M - 5, maxEnd));
}

/**
 * Renderiza la vista completa Timeline dentro de container.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const fechaIso = getActiveDateIso();
  let day = ensureDayRecord(fechaIso);
  const openSynthSet = new Set(
    (day.registros_emocionales || [])
      .filter((r) => r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id)
      .map((r) => r.bloque_tiempo_id)
  );

  const barHost = el('div', { className: 'timeline-24h' });
  const axisHost = el('div', { className: 'timeline-axis' });
  const axisMetaBadge = el('span', { className: 'subtext mono' });
  const summaryHost = el('div', { className: 'axis-summary-grid' });
  const gapBadge = el('span', { className: 'contract-meta mono' });
  const blocksHost = el('div', { className: 'blocks-list' });
  const globalCoactHost = el('div', { className: 'global-coact-list' });

  function sortBlocks() {
    day.bloques_tiempo = [...(day.bloques_tiempo || [])].sort((a, b) => a.inicio_m - b.inicio_m);
  }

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
      const left = ((s - bounds.hora_min) / span) * 100;
      const width = ((e - s) / span) * 100;
      const meta = EJE_1_META[b.eje_1_intencion] || EJE_1_META.gestion;
      return el('div', {
        className: 'timeline-seg',
        title: `${meta.shortLabel} (${minsToHHMM(b.inicio_m)}–${minsToHHMM(b.fin_m)})`,
        style: `left:${left}%;width:${Math.max(0.5, width)}%;background-color:var(${meta.tokenVar});`
      });
    });

    setChildren(barHost, [guideEl, ...segs]);

    const ticks = [minsToHHMM(bounds.hora_min)];
    if (bounds.hora_min < 900) ticks.push('16:00');
    if (bounds.hora_min < 1230) ticks.push('21:30');
    ticks.push('05:00+1');
    setChildren(axisHost, ticks.map((t) => el('span', { textContent: t })));

    axisMetaBadge.textContent = bounds.isDynamic
      ? `Eje dinámico desde despertar (${minsToHHMM(bounds.hora_min)} → 05:00+1)`
      : 'Eje por defecto 05:00 → 05:00+1 (registra Despertar en Live para ajustarlo)';

    gapBadge.textContent = m.sin_dato_tarde_m === null
      ? 'Hueco 16:00–21:30: —'
      : `Hueco 16:00–21:30: ${m.sin_dato_tarde_m}m`;

    const pills = [];
    EJE_1_INTENCION.forEach((e1) => {
      const val = m.eje_1[e1];
      if (val !== null && val > 0) {
        const meta = EJE_1_META[e1];
        pills.push(el('span', {
          className: 'pill mono',
          style: `border-color:var(${meta.tokenVar});color:var(${meta.tokenVar});`,
          textContent: `${meta.icon} ${meta.shortLabel} ${val}m`
        }));
      }
    });
    EJE_2_COMPANIA.forEach((e2) => {
      const val = m.eje_2[e2];
      if (val !== null && val > 0 && e2 !== 'solo') {
        pills.push(el('span', { className: 'contract-meta mono', textContent: `${EJE_2_META[e2].icon} ${EJE_2_META[e2].label} ${val}m` }));
      }
    });
    setChildren(summaryHost, pills.length ? pills : [el('span', { className: 'subtext', textContent: 'Día sin bloques registrados (columnas _m en null).' })]);
  }

  function paintGlobalCoact() {
    const m = computeDayMetrics(day, { habitsCfg: getHabitsCfg() });
    setChildren(globalCoactHost, COACTIVIDAD_TIPOS.map((tipo) => {
      const st = m.coact_stats[tipo];
      const cm = COACTIVIDAD_META[tipo];
      const ovIn = el('input', {
        type: 'number',
        min: '0',
        max: '1440',
        step: '1',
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

      const effTxt = st.efectivo_m === null ? '—' : `${st.efectivo_m}m`;
      const autoTxt = st.auto_m === null ? 'auto —' : `auto ${st.auto_m}m`;
      return el('div', { className: 'global-coact-row' }, [
        el('div', {}, [
          el('div', { className: 'field-label', textContent: `${cm.icon} ${cm.label}` }),
          el('div', { className: 'row-actions' }, [
            el('span', { className: 'subtext mono', textContent: `${autoTxt} → efectivo ${effTxt}` }),
            st.deriva_m > 0 ? el('span', { className: 'pill pill-danger mono', textContent: `🌀 ${st.deriva_m}m` }) : null,
            st.override_m !== null ? el('span', { className: 'pill pill-warn', textContent: 'Manual' }) : null
          ])
        ]),
        el('div', { className: 'row-actions' }, [
          ovIn,
          el('button', {
            type: 'button',
            className: 'btn-xs btn-ghost',
            title: 'Volver a automático',
            textContent: '×',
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
    const ctx = {
      day,
      axisMinM: bounds.hora_min,
      axisMaxM: bounds.hora_max,
      tasksCache: getTasksCache(),
      habitsCfg: getHabitsCfg(),
      openSynthSet,
      onMutateContinuous: () => {
        day = saveDayRecord(day, { enqueue: true });
        scheduleAutoSync();
        paintSummary();
        paintGlobalCoact();
      },
      onMutateStructural: () => persist(true)
    };
    const cards = (day.bloques_tiempo || []).map((b) => createBlockCardElement(b, ctx));
    setChildren(blocksHost, cards.length ? cards : [
      el('div', { className: 'card empty-hint', textContent: 'Todavía no hay bloques en este día. Usa los botones "+ Añadir bloque" arriba o cierra un tramo desde Live.' })
    ]);
  }

  const addBar = el('div', { className: 'chip-row' }, EJE_1_INTENCION.map((e1) => {
    const meta = EJE_1_META[e1];
    return el('button', {
      type: 'button',
      className: 'btn-xs',
      style: `border-color: var(${meta.tokenVar});`,
      textContent: `+ ${meta.icon} ${meta.shortLabel}`,
      onClick: () => {
        const bounds = getTimelineAxisBounds(day);
        const startM = suggestStartM(day.bloques_tiempo || [], bounds.hora_min);
        const endM = Math.min(LOGICAL_DAY_END_M, startM + 30);
        const nb = createTimeBlock({ inicio_m: Math.min(startM, endM - 5), fin_m: endM, eje_1_intencion: e1, eje_2_compania: 'solo', origen: 'manual' });
        day.bloques_tiempo = [...(day.bloques_tiempo || []), nb];
        persist(true);
        showToast(`Bloque ${meta.shortLabel} añadido`);
      }
    });
  }));

  const overviewCard = el('section', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('h2', { className: 'card-title', textContent: '◷ Línea temporal' }),
      gapBadge
    ]),
    axisMetaBadge,
    barHost,
    axisHost,
    summaryHost,
    el('span', { className: 'micro-label', textContent: 'Añadir bloque (Capa 1)' }),
    addBar
  ]);

  const globalCard = el('section', { className: 'card' }, [
    el('div', { className: 'card-header' }, [
      el('h2', { className: 'card-title', textContent: '🧩 Coactividades globales (_m)' }),
      el('span', { className: 'contract-meta', textContent: 'Override opc.' })
    ]),
    globalCoactHost
  ]);

  container.append(overviewCard, blocksHost, globalCard);
  paintSummary();
  paintBlocks();
  paintGlobalCoact();
}
