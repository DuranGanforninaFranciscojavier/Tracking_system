/**
 * js/ui/action-block-list.js — Renderizado de Bloques de Acción del Oráculo R2 por jornada en Ahora (TS-20)
 */
import { buildAhoraBlocksModel } from '../utils/scheduler.js';
import { TASK_ENTORNO_META, TASK_MODO_META, formatEstimadoM } from '../utils/tasks.js';
import { el } from './dom.js';
import { createTaskRow } from './task-row.js';

const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function formatDayHeaderLabel(dayIdx, fechaIso) {
  const shortDate = fechaIso && fechaIso.length >= 10 ? `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}` : '';
  if (dayIdx === 0) return shortDate ? `Hoy · ${shortDate}` : 'Hoy';
  if (dayIdx === 1) return shortDate ? `Mañana · ${shortDate}` : 'Mañana';
  if (fechaIso && /^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    const [y, m, d] = fechaIso.split('-').map(Number);
    const wd = WEEKDAYS_ES[new Date(y, m - 1, d).getDay()] || '';
    return wd ? `${wd} ${shortDate}` : shortDate;
  }
  return shortDate || `Día ${dayIdx + 1}`;
}

function formatJornadaShort(jt) {
  if (jt === 'laborable') return 'lab';
  if (jt === 'finde') return 'finde';
  if (jt === 'festivo') return 'festivo';
  if (jt === 'atipico') return 'atípico';
  return jt || '';
}

function buildActionBlockCard(blk, ctx) {
  const isHard = blk.tipo_ancla === 'dura';
  const envMeta = blk.entorno_dominante ? TASK_ENTORNO_META[blk.entorno_dominante] : null;
  const modoMeta = TASK_MODO_META[blk.modo_dominante] || TASK_MODO_META.gestion;
  const ctxLabel = envMeta ? `${envMeta.icon} ${envMeta.label} · ${modoMeta.icon} ${modoMeta.label}` : `${modoMeta.icon} ${modoMeta.label}`;
  const elevMeta = blk.elevado_de ? TASK_ENTORNO_META[blk.elevado_de] : null;
  const durTxt = formatEstimadoM(blk.duracion_bloque_m) || `${blk.duracion_bloque_m}m`;
  const flags = `${blk.en_riesgo || blk.excede_jornada ? '⚠️ ' : ''}${blk.comprimido ? '⚡ ' : ''}`;
  const items = Array.isArray(blk.items) && blk.items.length
    ? blk.items
    : [{ node: blk.anchor, es_ancla: true, arrastrada: false, reason: '' }, ...(blk.dragged || []).map((d) => ({ ...d, es_ancla: false, arrastrada: true }))];

  let bodyNodes;
  if (blk.salto_ancla) {
    const anchorPos = items.findIndex((it) => it.es_ancla);
    bodyNodes = items.map((it, idx) => {
      if (it.es_ancla) {
        return el('div', { className: 'drag-row-item' }, [
          el('div', { className: 'drag-row-cue is-anchor-cue', textContent: '⚓ Ancla del bloque' }),
          createTaskRow(it.node, { ...ctx, blockRole: 'anchor', isBlockAnchor: true, anchorJumped: true })
        ]);
      }
      const beforeAnchor = anchorPos > 0 && idx < anchorPos;
      const cueTxt = beforeAnchor
        ? `↗ ${it.reason || 'Contenedor'}`
        : (it.reason ? `↳ Arrastre · ${it.reason}` : '↳ Arrastre');
      return el('div', { className: 'drag-row-item' }, [
        el('div', { className: `drag-row-cue${beforeAnchor ? ' is-elevate' : ''}`, textContent: cueTxt }),
        createTaskRow(it.node, { ...ctx, blockRole: 'dragged', dragMeta: it })
      ]);
    });
  } else {
    const first = items[0];
    const rest = items.slice(1);
    const draggedEl = rest.length
      ? el('div', { className: 'action-block-dragged' }, rest.map((d) => el('div', { className: 'drag-row-item' }, [
        el('div', { className: 'drag-row-cue', textContent: d.reason ? `↳ Arrastre · ${d.reason}` : '↳ Arrastre' }),
        createTaskRow(d.node, { ...ctx, blockRole: 'dragged', dragMeta: d })
      ])))
      : null;
    bodyNodes = [
      createTaskRow(first.node, { ...ctx, blockRole: 'anchor', isBlockAnchor: true, anchorJumped: false }),
      draggedEl
    ];
  }

  return el('article', { className: `action-block-card${isHard ? ' is-hard-anchor' : ''}` }, [
    el('header', { className: 'action-block-head' }, [
      el('span', { className: `action-block-badge${isHard ? ' is-hard' : ''}`, textContent: isHard ? '⚓ Ancla dura' : '🧭 Ancla valor' }),
      el('span', { className: 'action-block-ctx', textContent: ctxLabel }),
      elevMeta ? el('span', { className: 'action-block-elev', textContent: `↑ desde ${elevMeta.label.toLowerCase()}` }) : null,
      el('span', { className: 'action-block-dur mono', textContent: `${flags}⏱️ ${durTxt}` })
    ]),
    el('div', { className: 'action-block-body' }, bodyNodes)
  ]);
}

/**
 * Renderiza el plan en Bloques de Acción por jornada (cero tablas, cero IDs internos visibles).
 * @param {object|null} schedule
 * @param {object[]} readyNodes
 * @param {object} ctx
 * @returns {HTMLElement}
 */
export function renderAhoraActionBlocks(schedule, readyNodes, ctx = {}) {
  const model = buildAhoraBlocksModel(schedule, readyNodes);
  const children = [];

  if (model.riesgo_plazo || model.compresion_activa) {
    children.push(el('div', { className: 'oracle-status-bar' }, [
      model.riesgo_plazo ? el('span', { className: 'oracle-status-pill is-risk', textContent: '⚠️ Riesgo de plazo' }) : null,
      model.compresion_activa ? el('span', { className: 'oracle-status-pill is-comp', textContent: '⚡ Compresión activa (R < 1)' }) : null
    ]));
  }

  for (const day of model.days) {
    const capTxt = day.cap_aplicada_m > 0 ? `${day.usado_m}m / ${day.cap_aplicada_m}m` : `${day.usado_m}m`;
    const jtShort = formatJornadaShort(day.jornada_tipo);
    children.push(el('section', { className: 'oracle-day-group' }, [
      el('div', { className: 'oracle-day-head' }, [
        el('span', { className: 'oracle-day-title', textContent: formatDayHeaderLabel(day.day_idx, day.fecha_iso) }),
        el('span', { className: 'oracle-day-meta mono' }, [
          jtShort ? el('span', { className: 'pill', textContent: jtShort }) : null,
          el('span', { textContent: capTxt }),
          day.comprimido ? el('span', { className: 'oracle-status-pill is-comp', textContent: '⚡ Comp.' }) : null
        ])
      ]),
      ...day.blocks.map((blk) => buildActionBlockCard(blk, ctx))
    ]));
  }

  if (model.unplaced.length) {
    children.push(el('details', { className: 'prio-band', open: model.days.length === 0 }, [
      el('summary', {}, [
        el('span', { textContent: 'Más adelante' }),
        el('span', { className: 'prio-band-right' }, [el('span', { className: 'pill mono', textContent: String(model.unplaced.length) })])
      ]),
      el('div', { className: 'prio-band-items' }, model.unplaced.map((n) => createTaskRow(n, ctx)))
    ]));
  }

  return el('div', { className: 'task-band-list' }, children);
}
