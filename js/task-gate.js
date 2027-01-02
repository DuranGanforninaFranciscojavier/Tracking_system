/**
 * js/task-gate.js — Puerta única centralizada de tareas (TS-22)
 * Cierre/reapertura/consolidación, tombstones anti-resurrección, desbloqueo en cadena y migración ts_v3_tasks_ext.
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import {
  deleteLegacyTasksExtRaw, enqueueTaskMutation, ensureDayRecord, getActiveDateIso,
  getConsolidatedBlockIds, getHechasPorPadre, getPendingCloseIds, getRecentHechasCache,
  getTasksCache, getTasksQueue, readLegacyTasksExtRaw, saveDayPatch,
  setConsolidatedBlockIds, setHechasPorPadre, setPendingCloseIds, setRecentHechasCache,
  setTasksCache, triggerImmediateTaskSync
} from './store.js';
import {
  normalizeTaskNode, parseDependenciasIds, parseExactMinutes, parsePasosJson,
  serializeDependenciasIds, serializePasosJson, sumPasosMinutes
} from './utils/tasks.js';
import { shiftIsoDate } from './utils/time.js';

export const REOPEN_WINDOW_DAYS = 7;

function freezeInitialEstimate(task, payload = {}) {
  const existing = parseExactMinutes(task?.estimado_inicial_m);
  if (existing !== null) return existing;
  const est = parseExactMinutes(payload.estimado_m ?? task?.estimado_m);
  const steps = parsePasosJson(payload.pasos_json ?? payload.pasos ?? task?.pasos_json ?? task?.pasos);
  if ((payload.estado ?? task?.estado) === 'activa' || est !== null || steps.length > 0) {
    if (steps.length > 0) return sumPasosMinutes(steps);
    if (est !== null) return est;
  }
  return null;
}

/** Desbloquea en cadena tareas esperando sin dependencias abiertas ni bloqueo externo (col M). */
export function applyChainUnblockingLocal(tasksList, closedId) {
  const openIds = new Set(tasksList.map((t) => t.id));
  const unblockedIds = [];
  const next = tasksList.map((t) => {
    if (t.estado !== 'esperando' || String(t.bloqueo || '').trim()) return t;
    const deps = parseDependenciasIds(t.dependencias_ids, t.id);
    if (!deps.includes(closedId) || deps.some((d) => openIds.has(d))) return t;
    unblockedIds.push(t.id);
    return normalizeTaskNode({ ...t, estado: 'activa', estimado_inicial_m: freezeInitialEstimate(t, { estado: 'activa' }) ?? t.estimado_inicial_m });
  });
  return { tasks: next, unblockedIds };
}

/** Migra una sola vez ts_v3_tasks_ext a los campos 27 cols A:AA y elimina la clave legacy. */
export function migrateLegacyTasksExtOnce(externalLegacyMap = null) {
  const src = externalLegacyMap && typeof externalLegacyMap === 'object' ? externalLegacyMap : readLegacyTasksExtRaw();
  if (!src || !Object.keys(src).length) { deleteLegacyTasksExtRaw(); return { migrated: 0, removed: true }; }
  let migrated = 0;
  const nextTasks = getTasksCache().map((t) => {
    const ext = src[t.id];
    if (!ext || typeof ext !== 'object') return t;
    const pasosArr = parsePasosJson(ext.pasos || t.pasos_json);
    const deps = [...new Set([...parseDependenciasIds(t.dependencias_ids, t.id), ...parseDependenciasIds(ext.dependencias_ids, t.id)])];
    const patch = {
      estimado_inicial_m: parseExactMinutes(t.estimado_inicial_m) ?? parseExactMinutes(ext.estimado_inicial_m),
      restante_vivo_m: parseExactMinutes(t.restante_vivo_m, { allowZero: true }) ?? parseExactMinutes(ext.restante_manual_m, { allowZero: true }) ?? (pasosArr.length ? sumPasosMinutes(pasosArr, { onlyPending: true }) : null),
      dependencias_ids: serializeDependenciasIds(deps),
      pasos_json: serializePasosJson(pasosArr)
    };
    if (/^P-\d+$/i.test(t.id)) enqueueTaskMutation({ op: 'update', id: t.id, payload: patch, origen: 'mig_ext' });
    migrated++;
    return normalizeTaskNode({ ...t, ...patch });
  });
  if (migrated > 0) setTasksCache(nextTasks);
  deleteLegacyTasksExtRaw();
  return { migrated, removed: true };
}

/** Filtra respuestas remotas descartando tombstones pending_close_ids y reaplicando cola local. */
export function filterIncomingPendientes(remoteList = []) {
  const queue = getTasksQueue();
  const tombstones = new Set(getPendingCloseIds());
  for (const m of queue) {
    if (m?.op === 'complete' && m.id) tombstones.add(String(m.id));
    if (m?.op === 'consolidate_block' && Array.isArray(m.entries)) {
      m.entries.forEach((e) => { if (e?.estado === 'hecha' && e.tarea_id) tombstones.add(String(e.tarea_id)); });
    }
  }
  const byId = new Map();
  for (const raw of (Array.isArray(remoteList) ? remoteList : [])) {
    const n = normalizeTaskNode(raw);
    if (n && !tombstones.has(n.id)) byId.set(n.id, n);
  }
  for (const m of queue) {
    if (m?.op === 'create' && m.local_id && !tombstones.has(m.local_id) && !byId.has(m.local_id)) {
      byId.set(m.local_id, normalizeTaskNode({ id: m.local_id, ...(m.payload || {}), creado_en: getActiveDateIso() }));
    } else if (m?.op === 'update' && m.id && byId.has(m.id)) {
      byId.set(m.id, normalizeTaskNode({ ...byId.get(m.id), ...(m.payload || {}) }));
    } else if (m?.op === 'reopen' && m.id && !byId.has(m.id)) {
      const h = getRecentHechasCache().find((x) => x.id === m.id);
      if (h) byId.set(m.id, normalizeTaskNode({ ...h, estado: 'activa', cerrado_en: '', revisar_restante: 1 }));
    }
  }
  return [...byId.values()];
}

export function ackPendingCloseIds(ackedIds = []) {
  if (!ackedIds.length) return;
  const ackSet = new Set(ackedIds.map(String));
  setPendingCloseIds(getPendingCloseIds().filter((id) => !ackSet.has(id)));
}

/** Alta o edición centralizada (27 cols A:AA, sin espejo en siguiente_paso_5m). */
export function upsertTask(existingTask, payload = {}, opts = {}) {
  const cur = getTasksCache(), cp = { ...payload };
  if (cp.pasos !== undefined && cp.pasos_json === undefined) { cp.pasos_json = serializePasosJson(cp.pasos); delete cp.pasos; }
  else if (cp.pasos_json !== undefined) cp.pasos_json = serializePasosJson(cp.pasos_json);
  if (cp.dependencias_ids !== undefined) cp.dependencias_ids = serializeDependenciasIds(cp.dependencias_ids);
  if (String(cp.entorno || '').toLowerCase() === 'hablar') { cp.entorno = 'movil'; cp.friccion_comunicacion = 1; }
  const nowIso = new Date().toISOString();

  if (existingTask?.id) {
    const merged = normalizeTaskNode({ ...existingTask, ...cp, estimado_inicial_m: freezeInitialEstimate(existingTask, cp), actualizado_en: nowIso });
    setTasksCache(cur.map((t) => (t.id === existingTask.id ? merged : t)));
    enqueueTaskMutation({
      op: 'update', id: existingTask.id,
      payload: { ...cp, estimado_inicial_m: merged.estimado_inicial_m, restante_vivo_m: merged.restante_vivo_m, revisar_restante: merged.revisar_restante, entorno: merged.entorno, friccion_comunicacion: merged.friccion_comunicacion }
    });
    if (opts.immediateSync) triggerImmediateTaskSync();
    return merged.id;
  }
  const localId = opts.localId || `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const created = normalizeTaskNode({ id: localId, ...cp, estimado_inicial_m: freezeInitialEstimate({ estado: cp.estado }, cp), veces_postergada: 0, minutos_acumulados: 0, creado_en: opts.todayIso || getActiveDateIso(), actualizado_en: nowIso, cerrado_en: '' });
  setTasksCache([created, ...cur]);
  enqueueTaskMutation({ op: 'create', local_id: localId, payload: { ...cp, estimado_inicial_m: created.estimado_inicial_m, restante_vivo_m: created.restante_vivo_m } });
  if (opts.immediateSync) triggerImmediateTaskSync();
  return localId;
}

/** Puerta única de cierre: tombstone + pasos_json intacto + restante=0 + desbloqueo + sync inmediato. */
export function closeTask(taskOrId, opts = {}) {
  const cur = getTasksCache(), id = typeof taskOrId === 'string' ? taskOrId : taskOrId?.id;
  const task = cur.find((t) => t.id === id) || (typeof taskOrId === 'object' && taskOrId?.id ? normalizeTaskNode(taskOrId) : null);
  if (!task?.id) return { ok: false, unblockedIds: [] };
  const closedDate = opts.cerrado_en || getActiveDateIso(), nowIso = new Date().toISOString();
  setPendingCloseIds([...getPendingCloseIds(), task.id]);
  const { tasks: afterUnblock, unblockedIds } = applyChainUnblockingLocal(cur.filter((x) => x.id !== task.id), task.id);
  setTasksCache(afterUnblock);
  const closedSnap = normalizeTaskNode({ ...task, estado: 'hecha', cerrado_en: closedDate, actualizado_en: nowIso, restante_vivo_m: 0, revisar_restante: 0 });
  setRecentHechasCache([closedSnap, ...getRecentHechasCache().filter((h) => h.id !== task.id)]);
  if (task.padre_id && task.padre_id !== 'ninguno') {
    const map = { ...getHechasPorPadre() }; map[task.padre_id] = Number(map[task.padre_id] || 0) + 1; setHechasPorPadre(map);
  }
  if (!opts.skipActiveLink) {
    const day = ensureDayRecord(closedDate), act = day.checkins?.active_session;
    if (act && !(act.micro_cierres_ids || []).includes(task.id)) {
      saveDayPatch(closedDate, { checkins: { active_session: { ...act, micro_cierres_ids: [...(act.micro_cierres_ids || []), task.id] } } });
    }
  }
  enqueueTaskMutation({ op: 'complete', id: task.id, cerrado_en: closedDate });
  if (opts.immediateSync !== false) triggerImmediateTaskSync();
  return { ok: true, task: closedSnap, unblockedIds };
}

/** Reapertura acotada a los últimos 7 días (cerrado_en >= hoy - 7d). */
export function reopenTask(taskId, opts = {}) {
  const id = String(taskId || '').trim(), cutoff = shiftIsoDate(opts.refDateIso || getActiveDateIso(), -REOPEN_WINDOW_DAYS);
  const recent = getRecentHechasCache(), target = recent.find((h) => h.id === id);
  if (!target) return { ok: false, error: 'Tarea no encontrada en Hechas recientes' };
  if (target.cerrado_en && target.cerrado_en < cutoff) return { ok: false, error: 'Solo se pueden reabrir tareas cerradas en los últimos 7 días' };
  const rest = parseExactMinutes(opts.restante_vivo_m) || (target.pasos?.some((p) => !p.hecha) ? sumPasosMinutes(target.pasos, { onlyPending: true }) : 15);
  const reopened = normalizeTaskNode({ ...target, estado: 'activa', cerrado_en: '', actualizado_en: new Date().toISOString(), restante_vivo_m: Math.max(1, rest), revisar_restante: 1 });
  setRecentHechasCache(recent.filter((h) => h.id !== id));
  ackPendingCloseIds([id]);
  setTasksCache([reopened, ...getTasksCache().filter((t) => t.id !== id)]);
  if (target.padre_id && target.padre_id !== 'ninguno') {
    const map = { ...getHechasPorPadre() }; map[target.padre_id] = Math.max(0, Number(map[target.padre_id] || 0) - 1); setHechasPorPadre(map);
  }
  enqueueTaskMutation({ op: 'reopen', id, payload: { restante_vivo_m: reopened.restante_vivo_m } });
  if (opts.immediateSync !== false) triggerImmediateTaskSync();
  return { ok: true, task: reopened };
}

/** Consolida minutos con candado bloque_id y suelo +15m (jamás cierra automáticamente). */
export function consolidateBlockTasks(bloqueId, entries = [], opts = {}) {
  const bid = String(bloqueId || '').trim();
  if (!bid) return { ok: false, skipped: true };
  const doneIds = getConsolidatedBlockIds();
  if (doneIds.includes(bid)) return { ok: true, duplicate: true };
  const list = Array.isArray(entries) ? entries.filter((e) => e && e.tarea_id) : [];
  if (!list.length) return { ok: true, applied: 0 };
  let cur = getTasksCache();
  const mutEntries = [], toClose = [];
  for (const ent of list) {
    const delta = Math.max(0, Math.round(Number(ent.tiempo_m) || 0)), idx = cur.findIndex((t) => t.id === ent.tarea_id);
    if (idx < 0) {
      if (delta > 0) {
        const rec = getRecentHechasCache();
        if (rec.some((h) => h.id === ent.tarea_id)) {
          setRecentHechasCache(rec.map((h) => (h.id === ent.tarea_id ? normalizeTaskNode({ ...h, minutos_acumulados: (h.minutos_acumulados || 0) + delta }) : h)));
        }
      }
      mutEntries.push({ tarea_id: ent.tarea_id, estado: ent.estado === 'hecha' ? 'hecha' : 'avanzada', tiempo_m: delta });
      continue;
    }
    const t = cur[idx], nextAcum = t.minutos_acumulados + delta, frozen = freezeInitialEstimate(t);
    if (ent.estado === 'hecha') {
      const ready = normalizeTaskNode({ ...t, minutos_acumulados: nextAcum, estimado_inicial_m: frozen ?? t.estimado_inicial_m });
      cur = cur.map((x, i) => (i === idx ? ready : x));
      mutEntries.push({ tarea_id: t.id, estado: 'hecha', tiempo_m: delta }); toClose.push(ready);
    } else {
      const baseRest = t.restante_vivo_m !== null ? t.restante_vivo_m : (t.estimado_m !== null ? Math.max(0, t.estimado_m - t.minutos_acumulados) : 0);
      const theo = baseRest - delta, floor = theo <= 0, nextRest = floor ? 15 : theo, nextRev = floor ? 1 : t.revisar_restante;
      cur = cur.map((x, i) => (i === idx ? normalizeTaskNode({ ...t, minutos_acumulados: nextAcum, estimado_inicial_m: frozen ?? t.estimado_inicial_m, restante_vivo_m: nextRest, revisar_restante: nextRev }) : x));
      mutEntries.push({ tarea_id: t.id, estado: 'avanzada', tiempo_m: delta, restante_vivo_m: nextRest, revisar_restante: nextRev });
    }
  }
  setTasksCache(cur); setConsolidatedBlockIds([...doneIds, bid]);
  enqueueTaskMutation({ op: 'consolidate_block', bloque_id: bid, entries: mutEntries });
  for (const ct of toClose) closeTask(ct, { skipActiveLink: true, immediateSync: false, cerrado_en: opts.cerrado_en });
  if (opts.immediateSync !== false) triggerImmediateTaskSync();
  return { ok: true, applied: mutEntries.length };
}
