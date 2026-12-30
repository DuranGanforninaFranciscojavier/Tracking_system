/**
 * js/ui/task-editor.js — Formulario alta/edición de tareas 20 cols y acciones optimistas
 */
import {
  enqueueTaskMutation,
  ensureDayRecord,
  getActiveDateIso,
  getHechasPorPadre,
  getTaskExt,
  getTasksCache,
  saveDayPatch,
  saveTaskExt,
  setHechasPorPadre,
  setTasksCache
} from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import {
  TASK_AREAS, TASK_ENTORNOS, TASK_ENTORNO_META, TASK_ESTADOS,
  TASK_MODOS, TASK_MODO_META, formatShortTaskLabel, getValidParentOptions, parseEstimadoM
} from '../utils/tasks.js';
import { el, setChildren, showToast } from './dom.js';

function labeledField(labelText, controlEl) {
  return el('label', { className: 'field' }, [
    el('span', { className: 'micro-label', textContent: labelText }),
    controlEl
  ]);
}

function freezeInitialEstimateIfNeeded(taskId, payload) {
  if (!taskId || payload?.estado !== 'activa') return;
  const est = Number(payload?.estimado_m || 0);
  if (!(est > 0)) return;
  const curExt = getTaskExt(taskId);
  if (!(Number(curExt?.estimado_inicial_m) > 0)) {
    saveTaskExt(taskId, { estimado_inicial_m: est });
  }
}

/** Guarda una nueva tarea o actualiza una existente en caché local y cola remota. */
export function upsertTaskAction(existingTask, payload) {
  const cur = getTasksCache();
  if (existingTask?.id) {
    setTasksCache(cur.map((t) => (t.id === existingTask.id ? { ...t, ...payload } : t)));
    freezeInitialEstimateIfNeeded(existingTask.id, payload);
    enqueueTaskMutation({ op: 'update', id: existingTask.id, payload });
    scheduleAutoSync();
    showToast(`Actualizada: ${formatShortTaskLabel(payload.titulo || existingTask.titulo)}`);
    return existingTask.id;
  }
  const localId = `local_${Date.now().toString(36)}`;
  const nextObj = {
    id: localId, ...payload, veces_postergada: 0, minutos_acumulados: 0,
    creado_en: getActiveDateIso(), actualizado_en: new Date().toISOString(), cerrado_en: ''
  };
  setTasksCache([nextObj, ...cur]);
  freezeInitialEstimateIfNeeded(localId, payload);
  enqueueTaskMutation({ op: 'create', local_id: localId, payload });
  scheduleAutoSync();
  showToast(`Añadida: ${formatShortTaskLabel(payload.titulo)}`);
  return localId;
}

/** Marca una tarea como hecha, incrementa hechas_por_padre optimista y vincula a sesión Live. */
export function completeTaskAction(task) {
  if (!task?.id) return;
  setTasksCache(getTasksCache().filter((x) => x.id !== task.id));
  if (task.padre_id && task.padre_id !== 'ninguno') {
    const map = { ...getHechasPorPadre() };
    map[task.padre_id] = Number(map[task.padre_id] || 0) + 1;
    setHechasPorPadre(map);
  }
  const fechaIso = getActiveDateIso();
  const day = ensureDayRecord(fechaIso);
  if (day.checkins?.active_session) {
    const curMc = day.checkins.active_session.micro_cierres_ids || [];
    if (!curMc.includes(task.id)) {
      saveDayPatch(fechaIso, { checkins: { active_session: { ...day.checkins.active_session, micro_cierres_ids: [...curMc, task.id] } } });
    }
  }
  enqueueTaskMutation({ op: 'complete', id: task.id });
  scheduleAutoSync();
  showToast(`Hecha: ${formatShortTaskLabel(task.titulo)}`);
}

/**
 * Formulario compacto de alta / edición de nodo v3.3 con etiquetas <label> visibles en todos los campos.
 * @param {{ task?: object|null, initialParentId?: string, treeNodes?: object[], focusSteps?: boolean, onSave?: () => void, onCancel?: () => void }} opts
 */
export function createTaskEditorForm({ task = null, initialParentId = 'ninguno', treeNodes = [], focusSteps = false, onSave, onCancel }) {
  const isEdit = Boolean(task?.id);
  const initPadre = isEdit ? (task.padre_id || 'ninguno') : (initialParentId || 'ninguno');
  const validParents = getValidParentOptions(treeNodes, isEdit ? task.id : null);

  const inTitle = el('input', { type: 'text', placeholder: 'Título…', required: true, value: task?.titulo || '' });
  const inStep = el('input', { type: 'text', placeholder: '⚡ Primer paso 5m…', value: task?.siguiente_paso_5m || '' });
  const inEstado = el('select', { 'aria-label': 'Estado' }, TASK_ESTADOS.map((s) => el('option', { value: s, textContent: s })));
  inEstado.value = task?.estado || (initPadre !== 'ninguno' ? 'activa' : 'inbox');

  const inImportancia = el('select', { 'aria-label': 'Importancia' }, [
    el('option', { value: '', textContent: 'Heredar' }),
    ...([5, 4, 3, 2, 1].map((p) => el('option', { value: String(p), textContent: String(p) })))
  ]);
  const rawImp = task ? (task.importancia ?? task.prioridad) : null;
  inImportancia.value = task ? (rawImp !== null && rawImp !== undefined && rawImp !== '' ? String(rawImp) : '') : (initPadre !== 'ninguno' ? '' : '3');

  const inPadre = el('select', { 'aria-label': 'Padre' }, [
    el('option', { value: 'ninguno', textContent: '— Raíz —' }),
    ...validParents.map((p) => el('option', { value: p.id, textContent: `${p.icono ? `${p.icono} ` : ''}${p.titulo_corto}`, title: p.titulo }))
  ]);
  if (initPadre !== 'ninguno' && Array.from(inPadre.options).some((o) => o.value === initPadre)) inPadre.value = initPadre;

  const inModo = el('select', { 'aria-label': 'Modo' }, [
    el('option', { value: '', textContent: 'Heredar' }),
    ...TASK_MODOS.map((m) => el('option', { value: m, textContent: `${TASK_MODO_META[m].icon} ${TASK_MODO_META[m].label}` }))
  ]);
  inModo.value = task?.modo_vinculado || (initPadre === 'ninguno' ? 'gestion' : '');

  const inEntorno = el('select', { 'aria-label': 'Entorno' }, [
    el('option', { value: '', textContent: 'Sin definir' }),
    ...TASK_ENTORNOS.map((en) => el('option', { value: en, textContent: `${TASK_ENTORNO_META[en].icon} ${TASK_ENTORNO_META[en].label}` }))
  ]);
  inEntorno.value = task?.entorno || '';

  const initEst = task ? (parseEstimadoM(task.estimado_m ?? task.peso) ?? '') : '';
  const inEstimado = el('input', {
    type: 'number', min: '1', max: '1440', step: '1', placeholder: 'ej. 30',
    'aria-label': 'Estimación en minutos', value: initEst === '' ? '' : String(initEst)
  });

  const inArea = el('select', { 'aria-label': 'Área' }, [
    el('option', { value: '', textContent: 'Heredar' }),
    ...TASK_AREAS.map((a) => el('option', { value: a, textContent: a.replace('_', ' / ') }))
  ]);
  inArea.value = task?.area || '';

  const inPropuesta = el('input', { type: 'date', 'aria-label': 'Fecha propuesta', value: task?.fecha_propuesta || '' });
  const inLimite = el('input', { type: 'date', 'aria-label': 'Fecha límite', value: task?.fecha_limite || '' });
  const curExt = isEdit ? getTaskExt(task.id) : null;
  const inRestante = isEdit ? el('input', {
    type: 'number', min: '0', max: '1440', step: '1', placeholder: 'Auto',
    'aria-label': 'Restante vivo en minutos', value: curExt?.restante_manual_m > 0 ? String(curExt.restante_manual_m) : ''
  }) : null;
  const canSteps = Boolean(isEdit && !task?.es_contenedor);
  const steps = canSteps && Array.isArray(curExt?.pasos)
    ? curExt.pasos.map((p) => ({ texto: String(p?.texto || ''), minutos_m: Math.max(1, Math.round(Number(p?.minutos_m) || 5)), hecho: Boolean(p?.hecho) }))
    : [];
  const stepsListHost = canSteps ? el('div', { className: 'task-band-list', style: 'gap:0.2rem;' }) : null;
  const stepTextIn = canSteps ? el('input', { type: 'text', placeholder: 'Paso…', 'aria-label': 'Texto del micro-paso' }) : null;
  const stepMinIn = canSteps ? el('input', { type: 'number', min: '1', max: '480', step: '1', value: '15', 'aria-label': 'Minutos del micro-paso' }) : null;
  const paintSteps = () => {
    if (!stepsListHost) return;
    setChildren(stepsListHost, steps.map((st, idx) => el('div', { className: 'steps-row' }, [
      el('input', { type: 'checkbox', checked: st.hecho, 'aria-label': 'Paso hecho', onChange: (e) => { st.hecho = Boolean(e.currentTarget.checked); paintSteps(); } }),
      el('span', { className: `steps-row-text${st.hecho ? ' is-done' : ''}`, textContent: st.texto || 'Paso' }),
      el('span', { className: 'subtext mono', textContent: `${st.minutos_m}m` }),
      el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: '×', 'aria-label': 'Quitar paso', onClick: () => { steps.splice(idx, 1); paintSteps(); } })
    ])));
  };
  const stepsBox = canSteps ? el('div', { className: 'steps-editor' }, [
    el('span', { className: 'micro-label', textContent: 'Micro-pasos (opcional · actualiza Restante vivo)' }),
    stepsListHost,
    el('div', { className: 'steps-add-row' }, [
      stepTextIn, stepMinIn,
      el('button', {
        type: 'button', className: 'btn-xs', textContent: '➕', 'aria-label': 'Añadir micro-paso',
        onClick: () => {
          const txt = stepTextIn.value.trim();
          const mins = Math.max(1, Math.round(Number(stepMinIn.value) || 15));
          if (!txt) { stepTextIn.focus(); return; }
          steps.push({ texto: txt, minutos_m: mins, hecho: false });
          stepTextIn.value = '';
          paintSteps();
        }
      })
    ])
  ]) : null;
  if (canSteps) paintSteps();
  const inIcono = el('input', { type: 'text', placeholder: 'Emoji', value: task?.icono || '', maxLength: 4 });
  const inBloqueo = el('input', { type: 'text', placeholder: 'Motivo o ID bloqueante (ej. P-018)…', value: task?.bloqueo || '' });

  const form = el('form', {
    className: 'inline-form task-editor-grid',
    onSubmit: (e) => {
      e.preventDefault();
      const titulo = inTitle.value.trim();
      if (!titulo) return;
      const padreId = inPadre.value || 'ninguno';
      const estNum = inEstimado.value.trim() === '' ? '' : (parseEstimadoM(inEstimado.value) ?? '');
      const isContainer = Boolean(isEdit && task?.es_contenedor);
      if (inEstado.value === 'activa' && !isContainer && !(Number(estNum) > 0)) {
        showToast('Para pasar a activa indica Estimación (min) > 0');
        inEstimado.focus();
        return;
      }
      const payload = {
        titulo, estado: inEstado.value,
        importancia: inImportancia.value === '' ? (padreId === 'ninguno' ? 3 : '') : Number(inImportancia.value),
        padre_id: padreId, siguiente_paso_5m: inStep.value.trim(), modo_vinculado: inModo.value,
        entorno: inEntorno.value, area: inArea.value, estimado_m: estNum, icono: inIcono.value.trim(),
        fecha_propuesta: inPropuesta.value, fecha_limite: inLimite.value, bloqueo: inBloqueo.value.trim()
      };
      const savedId = upsertTaskAction(task, payload);
      if (isEdit && inRestante) {
        const rv = inRestante.value.trim();
        const restNum = rv === '' ? null : Math.max(0, Math.round(Number(rv) || 0));
        const sumTotal = steps.reduce((s, p) => s + p.minutos_m, 0);
        const sumPend = steps.filter((p) => !p.hecho).reduce((s, p) => s + p.minutos_m, 0);
        const initSum = Number(curExt?.suma_pasos_inicial_m) > 0 ? Number(curExt.suma_pasos_inicial_m) : sumTotal;
        saveTaskExt(savedId, {
          restante_manual_m: restNum > 0 ? restNum : null,
          ...(canSteps ? { usa_pasos: steps.length > 0, pasos: steps, suma_pasos_inicial_m: steps.length > 0 ? initSum : 0, suma_pasos_pendientes_m: sumPend } : {})
        });
      }
      onSave?.();
    }
  }, [
    labeledField('Título', inTitle),
    labeledField('Primer paso (5m)', inStep),
    el('div', { className: 'form-grid-2' }, [labeledField('Estado', inEstado), labeledField('Importancia (1–5)', inImportancia)]),
    el('div', { className: 'form-grid-2' }, [labeledField('Padre', inPadre), labeledField('Modo', inModo)]),
    el('div', { className: 'form-grid-2' }, [labeledField('Entorno', inEntorno), labeledField('Estimación (min)', inEstimado)]),
    isEdit ? labeledField('Restante vivo (min)', inRestante) : null,
    stepsBox,
    el('div', { className: 'form-grid-2' }, [labeledField('Fecha propuesta', inPropuesta), labeledField('Fecha límite', inLimite)]),
    el('div', { className: 'form-grid-2' }, [labeledField('Área', inArea), labeledField('Icono', inIcono)]),
    labeledField('Bloqueo', inBloqueo),
    el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
      el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Cancelar', onClick: () => onCancel?.() }),
      el('button', { type: 'submit', className: 'btn-xs btn-primary', textContent: isEdit ? 'Guardar' : '✓ Añadir' })
    ])
  ]);
  if (focusSteps && (stepTextIn || inRestante)) queueMicrotask(() => (stepTextIn || inRestante)?.focus());
  return form;
}
