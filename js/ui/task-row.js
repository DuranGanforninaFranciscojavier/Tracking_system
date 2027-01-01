/**
 * js/ui/task-row.js — Fila compacta de 1 línea y detalle desplegable v3.9 (TS-22)
 */
import { formatMissingFieldsHint } from '../catalogs/task-views.js';
import { TASK_ENTORNO_META, TASK_MODO_META, formatEstimadoM, formatShortTaskLabel } from '../utils/tasks.js';
import { el } from './dom.js';

function shortDue(dateStr) {
  if (!dateStr || dateStr.length < 10) return '';
  return `${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}`;
}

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
  const isDone = node.estado === 'hecha';

  const classes = [
    'task-row-wrap',
    `prio-${imp}`,
    node.importancia_heredada ? 'is-inherited' : '',
    node.estado === 'esperando' ? 'is-waiting' : '',
    node.es_archivo ? 'is-archived' : '',
    ctx.anchorJumped ? 'is-anchor-jumped' : ''
  ].filter(Boolean).join(' ');

  const metaNodes = [];
  if (Array.isArray(ctx.missingFields) && ctx.missingFields.length > 0) {
    metaNodes.push(el('span', { className: 'task-missing-tag', textContent: `falta ${formatMissingFieldsHint(ctx.missingFields)}` }));
  }
  if (ctx.badgeText) metaNodes.push(el('span', { className: 'pill mono', textContent: ctx.badgeText }));
  if (typeof ctx.childCountBadge === 'number' && ctx.childCountBadge > 0) {
    metaNodes.push(el('span', { className: 'pill mono', textContent: `${ctx.childCountBadge}` }));
  }
  if (Number(node.compromiso_terceros) === 1) metaNodes.push(el('span', { className: 'task-lock', textContent: '👥', title: 'Compromiso con terceros' }));
  if (Number(node.friccion_comunicacion) === 1) metaNodes.push(el('span', { className: 'task-lock', textContent: '📞', title: 'Fricción comunicativa' }));
  if (Number(node.revisar_restante) === 1 && !isDone) metaNodes.push(el('span', { className: 'task-lock', textContent: '🔄', title: 'Revisar restante vivo (+15m)' }));
  if (node.estado === 'esperando') metaNodes.push(el('span', { className: 'task-lock', textContent: '⏳', title: node.bloqueo || 'Esperando' }));

  const estDisplay = estLabel ? `${node.estimado_agregado ? '∑' : ''}${estLabel}` : '?m';
  const estTitle = estLabel
    ? (node.restante_vivo_m !== null && node.restante_vivo_m !== undefined && !isDone
      ? `Restante: ${node.restante_vivo_m}m`
      : (node.estimado_agregado ? 'Suma de subtareas abiertas' : 'Estimación'))
    : 'Sin estimación de tiempo';
  metaNodes.push(el('span', { className: `task-peso mono${estLabel ? '' : ' is-missing'}`, textContent: estDisplay, title: estTitle }));

  const sched = ctx.scheduleMap?.get?.(node.id) || null;
  if (ctx.showSimpleIndex && sched && Number.isFinite(sched.indice_simple)) {
    metaNodes.push(el('span', {
      className: 'task-idx-pill mono', textContent: `⚡${sched.indice_simple.toFixed(1)}`,
      title: 'Índice simple R2 (importancia efectiva + urgencia)'
    }));
  }
  if (isDone && node.cerrado_en) {
    metaNodes.push(el('span', { className: 'task-due mono', textContent: `✓${shortDue(node.cerrado_en)}` }));
  } else if (dueTxt) {
    const dueTitle = sched?.holgura_d !== null && sched?.holgura_d !== undefined
      ? `${node.fecha_limite} · Holgura ${sched.holgura_d >= 0 ? '+' : ''}${sched.holgura_d}d`
      : node.fecha_limite;
    metaNodes.push(el('span', { className: 'task-due', textContent: `${sched?.en_riesgo ? '⚠️' : ''}${dueTxt}`, title: dueTitle }));
  }

  const rowBtn = el('button', {
    type: 'button', className: 'task-row-btn', 'aria-expanded': String(expanded),
    title: node.titulo, onClick: () => ctx.onToggle?.(node.id)
  }, [
    el('span', { className: `task-imp mono${node.importancia_heredada ? ' is-inherited' : ''}`, textContent: String(imp), title: `Importancia ${imp}` }),
    ctx.isBlockAnchor ? el('span', { className: `task-anchor-star${ctx.anchorJumped ? ' is-jumped' : ''}`, textContent: '⚓', title: ctx.anchorJumped ? 'Ancla del bloque (salto por contenedor)' : 'Ancla del bloque' }) : null,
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
    const pasos = Array.isArray(node.pasos) ? node.pasos : [];
    const depsN = Array.isArray(node.dependencias_ids) ? node.dependencias_ids.length : 0;
    const r2Pills = [];
    if (sched && !isDone) {
      r2Pills.push(el('span', { className: 'task-r2-pill mono', textContent: `⚡ Índice ${sched.indice_simple.toFixed(2)}` }));
      r2Pills.push(el('span', { className: 'task-r2-pill mono', textContent: `⏱️ Rest ${Math.round(sched.restante_vivo_m)}m · Eff ${Math.round(sched.duracion_efectiva_m)}m` }));
      if (Number.isFinite(sched.r_efectivo) && sched.r_efectivo < 900) {
        r2Pills.push(el('span', { className: `task-r2-pill mono${sched.en_riesgo || sched.comprimida ? ' is-warn' : ''}`, textContent: `R ${sched.r_efectivo.toFixed(2)}` }));
      }
      if (sched.es_ancla) {
        const isHard = sched.tipo_ancla === 'dura';
        r2Pills.push(el('span', { className: `task-r2-pill${isHard ? ' is-hard' : ''}`, textContent: isHard ? '⚓ Ancla dura' : '🧭 Ancla valor' }));
        if (sched.salto_ancla) r2Pills.push(el('span', { className: 'task-r2-pill is-warn', textContent: '⚓ Salto de ancla' }));
      }
      if (sched.arrastrada) {
        r2Pills.push(el('span', { className: 'task-r2-pill mono', textContent: `↳ ${sched.motivo_arrastre || 'Arrastrada'} (${Number(sched.atraccion || 0).toFixed(1)})` }));
      }
      if (sched.comprimida) r2Pills.push(el('span', { className: 'task-r2-pill is-warn', textContent: '⚡ Compresión' }));
      if (sched.en_riesgo) r2Pills.push(el('span', { className: 'task-r2-pill is-hard', textContent: '⚠️ En riesgo' }));
      if (sched.hereda_plazo_de) r2Pills.push(el('span', { className: 'task-r2-pill', textContent: '⛓️ Plazo heredado' }));
    }
    if (pasos.length > 0) {
      const doneN = pasos.filter((p) => p?.hecha).length;
      r2Pills.push(el('span', { className: 'task-r2-pill mono', textContent: `☑ Pasos ${doneN}/${pasos.length}` }));
    }
    if (depsN > 0) r2Pills.push(el('span', { className: 'task-r2-pill mono', textContent: `⛓️ ${depsN} dep.` }));

    const metaParts = [
      node.ruta?.length ? node.ruta.join(' / ') : '',
      `Imp ${imp}${node.importancia_heredada ? ' (h)' : ''}`,
      node.area_efectiva || '',
      modoMeta ? `${modoMeta.icon} ${modoMeta.label}` : '',
      node.fecha_propuesta ? `📅 Pref: ${shortDue(node.fecha_propuesta)}` : '',
      node.fecha_limite ? `⏰ Límite: ${shortDue(node.fecha_limite)}` : '',
      sched?.fecha_fin_est && !isDone ? `🗓️ Fin est: ${shortDue(sched.fecha_fin_est)}` : '',
      mins > 0 ? `${mins}m hecho` : ''
    ].filter(Boolean);

    const actions = isDone
      ? [ctx.onReopen ? el('button', { type: 'button', className: 'btn-xs btn-primary', textContent: '↩ Reabrir', onClick: () => ctx.onReopen(node) }) : null].filter(Boolean)
      : [
        ctx.onStart ? el('button', { type: 'button', className: 'btn-xs btn-primary', textContent: '▶ Iniciar', onClick: () => ctx.onStart(node) }) : null,
        ctx.activeTaskId === node.id && ctx.onFocusConsole
          ? el('button', { type: 'button', className: 'btn-xs', textContent: '🎛️ Distracción', onClick: () => ctx.onFocusConsole() }) : null,
        ctx.onComplete ? el('button', { type: 'button', className: 'btn-xs', textContent: '✓ Hecha', onClick: () => ctx.onComplete(node) }) : null,
        ctx.onAddChild && node.puede_tener_hijos ? el('button', { type: 'button', className: 'btn-xs', textContent: '+ Hijo', onClick: () => ctx.onAddChild(node) }) : null,
        ctx.onEditSteps && !node.es_contenedor ? el('button', { type: 'button', className: 'btn-xs', textContent: '⏱️ Pasos', onClick: () => ctx.onEditSteps(node) }) : null,
        ctx.onEdit ? el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '✎ Editar', onClick: () => ctx.onEdit(node) }) : null
      ].filter(Boolean);

    detailEl = el('div', { className: 'task-row-detail' }, [
      node.titulo && node.titulo !== node.titulo_corto ? el('div', { className: 'task-detail-meta', textContent: node.titulo }) : null,
      r2Pills.length ? el('div', { className: 'task-r2-metrics' }, r2Pills) : null,
      node.estado === 'esperando' && node.bloqueo && !ctx.showBloqueo ? el('div', { className: 'task-detail-meta', textContent: `⏳ ${node.bloqueo}` }) : null,
      metaParts.length ? el('div', { className: 'task-detail-meta', textContent: metaParts.join(' · ') }) : null,
      actions.length ? el('div', { className: 'task-detail-actions' }, actions) : null
    ]);
  }

  return el('div', { className: classes }, [rowBtn, inlineBloqueo, detailEl]);
}
