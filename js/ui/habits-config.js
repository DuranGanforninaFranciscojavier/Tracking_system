/**
 * js/ui/habits-config.js — Panel CRUD de hábitos agrupado por 4 grupos funcionales (TS-14)
 */
import {
  HABIT_CADENCIAS,
  HABIT_ESTADOS_VIDA,
  HABIT_FRANJAS,
  HABIT_FUNCTIONAL_GROUPS,
  HABIT_FUNCTIONAL_GROUP_META,
  HABIT_GRUPOS,
  HABIT_TIPOS,
  MAX_RECOMMENDED_ACTIVE_HABITS,
  getHabitFunctionalGroup,
  normalizeHabitDefinition
} from '../catalogs/habits.js';
import { getHabitsCfg, saveHabitsCfg } from '../store.js';
import { pushHabitsConfig } from '../sync.js';
import { el, setChildren, showToast } from './dom.js';

const STATE_ORDER = Object.freeze({ activo: 0, sugerencia: 1, pausado: 2 });

function slugifyId(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `hab_${Date.now().toString(36)}`;
}

/**
 * Renderiza el gestor completo de hábitos evolutivos dentro de container.
 * @param {HTMLElement} container
 */
export function renderHabitsConfigPanel(container) {
  let editingHabit = null;
  let showForm = false;
  const initialAll = getHabitsCfg();
  const openGroups = new Set(
    HABIT_FUNCTIONAL_GROUPS.filter((gid) => initialAll.some((h) => h.estado_vida === 'activo' && getHabitFunctionalGroup(h) === gid))
  );
  if (!openGroups.size) { openGroups.add('base_biologia'); openGroups.add('inhibicion_limites'); }

  function persist(nextList, toastMsg) {
    saveHabitsCfg(nextList);
    pushHabitsConfig();
    if (toastMsg) showToast(toastMsg);
    render();
  }

  function buildForm() {
    const h = editingHabit || {
      id: '', icono: '🌱', nombre: '', tipo: 'accion', estado_vida: 'activo',
      grupo: 'cuidado', grupo_funcional: 'base_biologia', categoria_default: '', cadencia: 'diario',
      semanal_n: 3, franja: 'todo_el_dia', micro_victoria: false, meta_schema: {}
    };
    const inIcon = el('input', { type: 'text', value: h.icono || '🌱', maxLength: 4, style: 'width:3.2rem;text-align:center;' });
    const inName = el('input', { type: 'text', value: h.nombre || '', placeholder: 'Nombre del hábito…', required: true });
    const inTipo = el('select', {}, HABIT_TIPOS.map((t) => el('option', { value: t, textContent: t })));
    inTipo.value = h.tipo;
    const inEstado = el('select', {}, HABIT_ESTADOS_VIDA.map((s) => el('option', { value: s, textContent: s })));
    inEstado.value = h.estado_vida;
    const inFuncGrupo = el('select', { 'aria-label': 'Grupo funcional' }, HABIT_FUNCTIONAL_GROUPS.map((g) => {
      const m = HABIT_FUNCTIONAL_GROUP_META[g];
      return el('option', { value: g, textContent: `${m.icon} ${m.label}` });
    }));
    inFuncGrupo.value = getHabitFunctionalGroup(h);
    const inGrupo = el('select', { 'aria-label': 'Eje' }, HABIT_GRUPOS.map((g) => el('option', { value: g, textContent: `Eje: ${g}` })));
    inGrupo.value = h.grupo;
    const inCat = el('select', { 'aria-label': 'Auto-bloque' }, [
      el('option', { value: '', textContent: 'Sin auto-bloque' }),
      ...HABIT_GRUPOS.map((g) => el('option', { value: g, textContent: `Auto-bloque: ${g}` }))
    ]);
    inCat.value = h.categoria_default || '';
    const inCad = el('select', {}, HABIT_CADENCIAS.map((c) => el('option', { value: c, textContent: c })));
    inCad.value = h.cadencia;
    const inSem = el('input', { type: 'number', min: '1', max: '7', value: String(h.semanal_n || 3), style: 'width:4.5rem;' });
    const inFranja = el('select', {}, HABIT_FRANJAS.map((f) => el('option', { value: f, textContent: f })));
    inFranja.value = h.franja;
    const chkMv = el('input', { type: 'checkbox', checked: Boolean(h.micro_victoria) });

    const chkMin = el('input', { type: 'checkbox', checked: Boolean(h.meta_schema?.minutos_m) });
    const chkPct = el('input', { type: 'checkbox', checked: Boolean(h.meta_schema?.porcentaje_pct) });
    const chkInt = el('input', { type: 'checkbox', checked: Boolean(h.meta_schema?.intensidad_0_10) });
    const inOpts = el('input', {
      type: 'text',
      placeholder: 'Opciones separadas por coma',
      value: Array.isArray(h.meta_schema?.opciones) ? h.meta_schema.opciones.join(',') : ''
    });

    return el('form', {
      className: 'inline-form',
      onSubmit: (e) => {
        e.preventDefault();
        const nombre = inName.value.trim();
        if (!nombre) return;
        const id = h.id || slugifyId(nombre);
        const metaSchema = {};
        if (inTipo.value === 'con_datos') {
          if (chkMin.checked) metaSchema.minutos_m = true;
          if (chkPct.checked) metaSchema.porcentaje_pct = true;
          if (chkInt.checked) metaSchema.intensidad_0_10 = true;
          const optsArr = inOpts.value.split(',').map((s) => s.trim()).filter(Boolean);
          if (optsArr.length) metaSchema.opciones = optsArr;
          if (Array.isArray(h.meta_schema?.momento)) metaSchema.momento = h.meta_schema.momento;
        }
        const def = normalizeHabitDefinition({
          id, icono: inIcon.value.trim() || '🌱', nombre,
          tipo: inTipo.value, estado_vida: inEstado.value, grupo: inGrupo.value,
          grupo_funcional: inFuncGrupo.value,
          categoria_default: inCat.value, cadencia: inCad.value,
          semanal_n: inCad.value === 'semanal_n' ? Number(inSem.value || 3) : 0,
          franja: inFranja.value, micro_victoria: chkMv.checked, meta_schema: metaSchema
        });
        openGroups.add(def.grupo_funcional);
        const list = getHabitsCfg();
        const idx = list.findIndex((x) => x.id === def.id);
        const next = idx >= 0 ? list.map((x, i) => (i === idx ? def : x)) : [...list, def];
        editingHabit = null;
        showForm = false;
        persist(next, `Hábito "${def.nombre}" guardado`);
      }
    }, [
      el('div', { className: 'row-actions' }, [inIcon, inName]),
      el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Grupo funcional' }), inFuncGrupo]),
      el('div', { className: 'form-grid-2' }, [inTipo, inEstado]),
      el('div', { className: 'form-grid-2' }, [inGrupo, inCat]),
      el('div', { className: 'form-grid-2' }, [inCad, inFranja]),
      el('div', { className: 'row-actions' }, [
        el('label', { className: 'row-actions' }, [chkMv, el('span', { className: 'subtext', textContent: '⭐ Micro-victoria' })]),
        el('label', { className: 'row-actions' }, [el('span', { className: 'subtext', textContent: 'N/sem:' }), inSem])
      ]),
      el('div', { className: 'row-actions' }, [
        el('label', { className: 'row-actions' }, [chkMin, el('span', { className: 'subtext', textContent: 'Minutos' })]),
        el('label', { className: 'row-actions' }, [chkPct, el('span', { className: 'subtext', textContent: '%' })]),
        el('label', { className: 'row-actions' }, [chkInt, el('span', { className: 'subtext', textContent: 'Intensidad' })])
      ]),
      inOpts,
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
        el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Cancelar', onClick: () => { editingHabit = null; showForm = false; render(); } }),
        el('button', { type: 'submit', className: 'btn-xs btn-primary', textContent: '💾 Guardar' })
      ])
    ]);
  }

  function renderGroupAccordion(groupId, items) {
    const meta = HABIT_FUNCTIONAL_GROUP_META[groupId];
    const sorted = [...items].sort((a, b) => (STATE_ORDER[a.estado_vida] ?? 9) - (STATE_ORDER[b.estado_vida] ?? 9));
    const activeN = sorted.filter((h) => h.estado_vida === 'activo').length;
    const badgeTxt = activeN > 0 ? `${activeN}/${sorted.length}` : String(sorted.length);

    const details = el('details', { className: 'habit-group-acc', dataset: { groupId } });
    details.open = openGroups.has(groupId);
    details.addEventListener('toggle', () => {
      if (details.open) openGroups.add(groupId);
      else openGroups.delete(groupId);
    });

    details.append(
      el('summary', { className: 'habit-group-summary' }, [
        el('span', { textContent: `${meta.icon} ${meta.label}` }),
        el('span', { className: `pill mono${activeN > 0 ? ' pill-ok' : ''}`, textContent: badgeTxt })
      ]),
      el('div', { className: 'habit-group-body' }, sorted.length
        ? sorted.map((h) => el('div', { className: 'habit-item' }, [
          el('div', { className: 'habit-top' }, [
            el('div', {}, [
              el('div', { className: 'habit-title', textContent: `${h.icono} ${h.nombre}${h.micro_victoria ? ' ⭐' : ''}` }),
              el('div', { className: 'subtext', textContent: `${h.tipo} · ${h.estado_vida} · ${h.cadencia}${h.categoria_default ? ` · auto: ${h.categoria_default}` : ''}` })
            ]),
            el('div', { className: 'row-actions' }, [
              ...HABIT_ESTADOS_VIDA.map((st) => el('button', {
                type: 'button',
                className: `btn-xs${h.estado_vida === st ? ' is-active' : ' btn-ghost'}`,
                textContent: st === 'activo' ? '🟢' : (st === 'sugerencia' ? '💡' : '⏸️'),
                title: `Pasar a ${st}`,
                onClick: () => {
                  const next = getHabitsCfg().map((x) => (x.id === h.id ? { ...x, estado_vida: st } : x));
                  persist(next, `${h.nombre} → ${st}`);
                }
              })),
              el('button', {
                type: 'button',
                className: 'btn-xs btn-ghost',
                textContent: '✏️',
                title: 'Editar',
                onClick: () => { editingHabit = h; showForm = true; render(); }
              })
            ])
          ])
        ]))
        : [el('div', { className: 'subtext', textContent: '—' })])
    );
    return details;
  }

  function render() {
    const all = getHabitsCfg();
    const activos = all.filter((h) => h.estado_vida === 'activo');
    const byGroup = Object.fromEntries(HABIT_FUNCTIONAL_GROUPS.map((g) => [g, []]));
    all.forEach((h) => { byGroup[getHabitFunctionalGroup(h)].push(h); });

    setChildren(container, [
      el('div', { className: 'card-header' }, [
        el('span', { className: 'subtext info-only', textContent: 'Los hábitos evolucionan sin perder histórico.' }),
        el('button', {
          type: 'button',
          className: 'btn-xs btn-primary',
          textContent: showForm ? '✕ Cerrar' : '➕ Nuevo',
          onClick: () => { editingHabit = null; showForm = !showForm; render(); }
        })
      ]),
      activos.length > MAX_RECOMMENDED_ACTIVE_HABITS
        ? el('div', { className: 'warn-banner info-only', textContent: `⚠️ ${activos.length} activos (> ${MAX_RECOMMENDED_ACTIVE_HABITS}).` })
        : null,
      showForm ? buildForm() : null,
      ...HABIT_FUNCTIONAL_GROUPS.map((g) => renderGroupAccordion(g, byGroup[g]))
    ]);
  }

  render();
}
