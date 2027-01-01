/**
 * js/ui/task-editor.js — Formulario alta/edición 27 cols A:AA (sin siguiente_paso_5m ni Hablar) (TS-22)
 */
import { closeTask, upsertTask } from '../task-gate.js';
import {
  TASK_AREAS, TASK_ENTORNOS, TASK_ENTORNO_META, TASK_ESTADOS, TASK_MODOS, TASK_MODO_META,
  formatShortTaskLabel, getValidParentOptions, parseDependenciasIds, parseEstimadoM,
  parseExactMinutes, serializeDependenciasIds, serializePasosJson, sumPasosMinutes
} from '../utils/tasks.js';
import { createCompactMultiSelect } from './compact-picker.js';
import { el, showToast } from './dom.js';
import { buildStepsEditor } from './steps-editor.js';

function labeledField(labelText, controlEl) {
  return el('label', { className: 'field' }, [
    el('span', { className: 'micro-label', textContent: labelText }),
    controlEl
  ]);
}

/** Guarda o actualiza una tarea a través de la puerta única upsertTask. */
export function upsertTaskAction(existingTask, payload) {
  const id = upsertTask(existingTask, payload, { immediateSync: true });
  showToast(`${existingTask?.id ? 'Actualizada' : 'Añadida'}: ${formatShortTaskLabel(payload.titulo || existingTask?.titulo)}`);
  return id;
}

/** Cierra una tarea a través de la puerta única closeTask (anti-resurrección + desbloqueo). */
export function completeTaskAction(task) {
  if (!task?.id) return;
  const res = closeTask(task, { immediateSync: true });
  if (!res.ok) return;
  const extra = res.unblockedIds.length ? ` · +${res.unblockedIds.length} desbloqueada(s)` : '';
  showToast(`Hecha: ${formatShortTaskLabel(task.titulo)}${extra}`);
}

/**
 * Formulario compacto de alta / edición de nodo v4.0 (27 cols A:AA).
 * Retira Primer paso (5m) y Hablar; añade 👥, 📞, dependencias_ids y pasos_json (±5m/±20m).
 */
export function createTaskEditorForm({ task = null, initialParentId = 'ninguno', treeNodes = [], focusSteps = false, onSave, onCancel }) {
  const isEdit = Boolean(task?.id);
  const initPadre = isEdit ? (task.padre_id || 'ninguno') : (initialParentId || 'ninguno');
  const validParents = getValidParentOptions(treeNodes, isEdit ? task.id : null);
  const isContainer = Boolean(isEdit && task?.es_contenedor);

  const inTitle = el('input', { type: 'text', placeholder: 'Título…', required: true, value: task?.titulo || '' });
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
  inEntorno.value = TASK_ENTORNOS.includes(task?.entorno) ? task.entorno : (task?.entorno === 'hablar' ? 'movil' : '');

  const initEst = task ? (parseEstimadoM(task.estimado_m ?? task.peso) ?? '') : '';
  const inEstimado = el('input', {
    type: 'number', min: '1', max: '1440', step: '1', placeholder: 'ej. 30',
    'aria-label': 'Estimación en minutos', value: initEst === '' ? '' : String(initEst)
  });

  const inRestante = !isContainer ? el('input', {
    type: 'number', min: '0', max: '1440', step: '1', placeholder: 'Auto (min exacto)',
    'aria-label': 'Restante vivo en minutos',
    value: task?.restante_vivo_m !== null && task?.restante_vivo_m !== undefined ? String(task.restante_vivo_m) : ''
  }) : null;

  const inArea = el('select', { 'aria-label': 'Área' }, [
    el('option', { value: '', textContent: 'Heredar' }),
    ...TASK_AREAS.map((a) => el('option', { value: a, textContent: a.replace('_', ' / ') }))
  ]);
  inArea.value = task?.area || '';

  const chkCompromiso = el('input', { type: 'checkbox', checked: Boolean(Number(task?.compromiso_terceros)), 'aria-label': 'Compromiso con terceros' });
  const chkFriccion = el('input', { type: 'checkbox', checked: Boolean(Number(task?.friccion_comunicacion) || task?.entorno === 'hablar'), 'aria-label': 'Fricción comunicativa' });

  const inPropuesta = el('input', { type: 'date', 'aria-label': 'Fecha propuesta', value: task?.fecha_propuesta || '' });
  const inLimite = el('input', { type: 'date', 'aria-label': 'Fecha límite', value: task?.fecha_limite || '' });
  const inIcono = el('input', { type: 'text', placeholder: 'Emoji', value: task?.icono || '', maxLength: 4 });
  const inBloqueo = el('input', { type: 'text', placeholder: 'Motivo externo (ej. esperar respuesta)…', value: task?.bloqueo || '' });

  let selectedDeps = parseDependenciasIds(task?.dependencias_ids, isEdit ? task.id : '');
  const depOptions = treeNodes
    .filter((n) => n && n.id !== task?.id && !n.es_archivo)
    .map((n) => ({ id: n.id, label: `${n.icono ? `${n.icono} ` : ''}${n.titulo_corto}` }));
  const depsPicker = createCompactMultiSelect({
    label: 'Dependencias internas',
    options: depOptions,
    selected: selectedDeps,
    placeholder: 'Ninguna',
    onChange: (next) => { selectedDeps = next; }
  });

  const stepsEditor = !isContainer ? buildStepsEditor(task?.pasos || task?.pasos_json || [], {
    onChange: (nextSteps) => {
      if (inRestante && nextSteps.length > 0) {
        inRestante.value = String(sumPasosMinutes(nextSteps, { onlyPending: true }));
      }
    }
  }) : null;

  const form = el('form', {
    className: 'inline-form task-editor-grid',
    onSubmit: (e) => {
      e.preventDefault();
      const titulo = inTitle.value.trim();
      if (!titulo) return;
      const padreId = inPadre.value || 'ninguno';
      const estNum = inEstimado.value.trim() === '' ? '' : (parseEstimadoM(inEstimado.value) ?? '');
      if (inEstado.value === 'activa' && !isContainer && !(Number(estNum) > 0)) {
        showToast('Para pasar a activa indica Estimación (min) > 0');
        inEstimado.focus();
        return;
      }
      const steps = stepsEditor ? stepsEditor.getSteps() : [];
      const restRaw = inRestante ? inRestante.value.trim() : '';
      const restNum = restRaw === '' ? (steps.length ? sumPasosMinutes(steps, { onlyPending: true }) : null) : parseExactMinutes(restRaw, { allowZero: true });
      const payload = {
        titulo,
        estado: inEstado.value,
        importancia: inImportancia.value === '' ? (padreId === 'ninguno' ? 3 : '') : Number(inImportancia.value),
        padre_id: padreId,
        modo_vinculado: inModo.value,
        entorno: inEntorno.value,
        area: inArea.value,
        estimado_m: estNum,
        icono: inIcono.value.trim(),
        fecha_propuesta: inPropuesta.value,
        fecha_limite: inLimite.value,
        bloqueo: inBloqueo.value.trim(),
        compromiso_terceros: chkCompromiso.checked ? 1 : 0,
        friccion_comunicacion: chkFriccion.checked ? 1 : 0,
        dependencias_ids: serializeDependenciasIds(selectedDeps),
        ...(stepsEditor ? { pasos_json: serializePasosJson(steps), restante_vivo_m: restNum } : {})
      };
      upsertTaskAction(task, payload);
      onSave?.();
    }
  }, [
    labeledField('Título', inTitle),
    el('div', { className: 'form-grid-2' }, [labeledField('Estado', inEstado), labeledField('Importancia (1–5)', inImportancia)]),
    el('div', { className: 'form-grid-2' }, [labeledField('Padre', inPadre), labeledField('Modo', inModo)]),
    el('div', { className: 'form-grid-2' }, [labeledField('Entorno', inEntorno), labeledField('Estimación (min)', inEstimado)]),
    inRestante ? labeledField('Restante vivo (min exacto)', inRestante) : null,
    el('div', { className: 'form-grid-2' }, [
      el('label', { className: 'row-actions' }, [chkCompromiso, el('span', { className: 'subtext', textContent: '👥 Terceros' })]),
      el('label', { className: 'row-actions' }, [chkFriccion, el('span', { className: 'subtext', textContent: '📞 Fricción com.' })])
    ]),
    stepsEditor ? stepsEditor.element : null,
    el('div', { className: 'form-grid-2' }, [labeledField('Fecha propuesta', inPropuesta), labeledField('Fecha límite', inLimite)]),
    el('div', { className: 'form-grid-2' }, [labeledField('Área', inArea), labeledField('Icono', inIcono)]),
    depOptions.length ? depsPicker.element : null,
    labeledField('Bloqueo externo', inBloqueo),
    el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
      el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Cancelar', onClick: () => onCancel?.() }),
      el('button', { type: 'submit', className: 'btn-xs btn-primary', textContent: isEdit ? 'Guardar' : '✓ Añadir' })
    ])
  ]);
  if (focusSteps && stepsEditor) queueMicrotask(() => stepsEditor.focusInput());
  return form;
}
