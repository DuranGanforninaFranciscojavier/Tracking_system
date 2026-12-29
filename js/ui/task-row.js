/**
 * js/ui/task-row.js — Fila compacta de 1 línea y detalle desplegable v3.5 (TS-17)
 */
import { formatMissingFieldsHint } from '../catalogs/task-views.js';
import { TASK_ENTORNO_META, TASK_MODO_META, formatEstimadoM, formatShortTaskLabel } from '../utils/tasks.js';
import { el } from './dom.js';

function shortDue(dateStr) {
  if (!dateStr || dateStr.length < 10) return '';
  return `${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}`;
}

/**
 * Construye una fila de tarea compacta de 1 línea con detalle desplegable al tocar.
 * Reposo: borde por importancia, número puro 1–5 (cero P1–P5, cero P-XXX), 📥 si inbox,
 * emoji de entorno, título corto (+ icono padre/propio), Xm o ?m, y fecha_limite (+ ⚠️ si en riesgo).
 * @param {object} node — Nodo devuelto por buildTaskTree
 * @param {object} ctx
 */
export function createTaskRow(node, ctx = {}) {
  const expanded = Boolean(ctx.expandedIds?.has(node.id));
  const imp = Math.min(5, Math.max(1, node.importancia_efectiva || 3));
  const envMeta = node.entorno ? TASK_ENTORNO_META[node.entorno] : null;
  const estLabel = formatEstimadoM(node.estimado_m_efectivo);
  const dueTxt = shortDue(node.fecha_limite);
  const titleSuffix = node.profundidad_real > 1
    ? (node.padre_icono ? ` ${node.padre_icono}` : '')
    : (node.icono ? ` ${node.icono}` : '');
  const displayTitle = `${formatShortTaskLabel(node.titulo, 3)}${titleSuffix}`;

  const classes = [
    'task-row-wrap',
    `prio-${imp}`,
    node.importancia_heredada ? 'is-inherited' : '',
    node.estado === 'esperando' ? 'is-waiting' : '',
    node.es_archivo ? 'is-archived' : ''
  ].filter(Boolean).join(' ');

  const metaNodes = [];
  if (Array.isArray(ctx.missingFields) && ctx.missingFields.length > 0) {
    metaNodes.push(el('span', { className: 'task-missing-tag', textContent: `falta ${formatMissingFieldsHint(ctx.missingFields)}` }));
  }
  if (ctx.badgeText) {
    metaNodes.push(el('span', { className: 'pill mono', textContent: ctx.badgeText }));
  }
  if (typeof ctx.childCountBadge === 'number' && ctx.childCountBadge > 0) {
    metaNodes.push(el('span', { className: 'pill mono', textContent: `${ctx.childCountBadge}` }));
  }
  if (node.estado === 'esperando') {
    metaNodes.push(el('span', { className: 'task-lock', textContent: '⏳', title: node.bloqueo || 'Esperando' }));
  }

  const estDisplay = estLabel ? `${node.estimado_agregado ? '∑' : ''}${estLabel}` : '?m';
  const estTitle = estLabel
    ? (node.minutos_acumulados > 0 && node.tiempo_restante_m !== null
      ? `Restante: ${formatEstimadoM(node.tiempo_restante_m) || '0m'}`
      : (node.estimado_agregado ? 'Suma de subtareas abiertas' : 'Estimación'))
    : 'Sin estimación de tiempo';
  metaNodes.push(el('span', { className: `task-peso mono${estLabel ? '' : ' is-missing'}`, textContent: estDisplay, title: estTitle }));

  const sched = ctx.scheduleMap?.get?.(node.id) || null;
  if (dueTxt) {
    const dueTitle = sched?.holgura_d !== null && sched?.holgura_d !== undefined
      ? `${node.fecha_limite} · Holgura ${sched.holgura_d >= 0 ? '+' : ''}${sched.holgura_d}d`
      : node.fecha_limite;
    metaNodes.push(el('span', { className: 'task-due', textContent: `${sched?.en_riesgo ? '⚠️' : ''}${dueTxt}`, title: dueTitle }));
  }

  const rowBtn = el('button', {
    type: 'button',
    className: 'task-row-btn',
    'aria-expanded': String(expanded),
    title: node.titulo,
    onClick: () => ctx.onToggle?.(node.id)
  }, [
    el('span', { className: `task-imp mono${node.importancia_heredada ? ' is-inherited' : ''}`, textContent: String(imp), title: `Importancia ${imp}` }),
    node.estado === 'inbox' ? el('span', { className: 'task-inbox-tag', textContent: '📥', title: 'Inbox' }) : null,
    envMeta ? el('span', { className: 'task-row-env', textContent: envMeta.icon, title: envMeta.label }) : null,
    el('span', { className: 'task-row-title', textContent: displayTitle }),
    metaNodes.length ? el('span', { className: 'task-row-meta' }, metaNodes) : null
  ]);

  const inlineBloqueo = ctx.showBloqueo && node.bloqueo
    ? el('div', { className: 'task-inline-bloqueo', textContent: `⏳ ${node.bloqueo}` })
    : null;

  let detailEl = null;
  if (expanded) {
    const modoMeta = TASK_MODO_META[node.modo_efectivo];
    const mins = Number(node.minutos_acumulados || 0) + Number(ctx.taskMinsMap?.[node.id] ?? ctx.taskMins ?? 0);
    const holgTxt = sched && sched.holgura_m !== null
      ? (sched.holgura_m < 0 ? `⚠️ Retraso ${formatEstimadoM(Math.abs(sched.holgura_m))}` : `Holgura +${formatEstimadoM(sched.holgura_m) || '0m'}`)
      : '';
    const metaParts = [
      node.ruta?.length ? node.ruta.join(' / ') : '',
      `Imp ${imp}${node.importancia_heredada ? ' (h)' : ''}`,
      node.area_efectiva || '',
      modoMeta ? `${modoMeta.icon} ${modoMeta.label}` : '',
      node.fecha_propuesta ? `📅 Pref: ${shortDue(node.fecha_propuesta)}` : '',
      node.fecha_limite ? `⏰ Límite: ${shortDue(node.fecha_limite)}` : '',
      sched?.fecha_fin_est ? `🗓️ Fin est: ${shortDue(sched.fecha_fin_est)}` : '',
      holgTxt,
      sched?.en_sprint ? 'Sprint ✓' : '',
      mins > 0 ? `${mins}m hecho` : '',
      mins > 0 && node.tiempo_restante_m !== null ? `Rest: ${formatEstimadoM(node.tiempo_restante_m) || '0m'}` : ''
    ].filter(Boolean);

    const actions = [
      ctx.onStart ? el('button', { type: 'button', className: 'btn-xs btn-primary', textContent: '▶ Iniciar', onClick: () => ctx.onStart(node) }) : null,
      ctx.onComplete ? el('button', { type: 'button', className: 'btn-xs', textContent: '✓ Hecha', onClick: () => ctx.onComplete(node) }) : null,
      ctx.onAddChild && node.puede_tener_hijos ? el('button', { type: 'button', className: 'btn-xs', textContent: '+ Hijo', onClick: () => ctx.onAddChild(node) }) : null,
      ctx.onEdit ? el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '✎ Editar', onClick: () => ctx.onEdit(node) }) : null
    ].filter(Boolean);

    detailEl = el('div', { className: 'task-row-detail' }, [
      node.titulo && node.titulo !== node.titulo_corto ? el('div', { className: 'task-detail-meta', textContent: node.titulo }) : null,
      node.siguiente_paso_5m ? el('div', { className: 'task-detail-step', textContent: `⚡ ${node.siguiente_paso_5m}` }) : null,
      node.estado === 'esperando' && node.bloqueo && !ctx.showBloqueo ? el('div', { className: 'task-detail-meta', textContent: `⏳ ${node.bloqueo}` }) : null,
      metaParts.length ? el('div', { className: 'task-detail-meta', textContent: metaParts.join(' · ') }) : null,
      el('div', { className: 'task-detail-actions' }, actions)
    ]);
  }

  return el('div', { className: classes }, [rowBtn, inlineBloqueo, detailEl]);
}
