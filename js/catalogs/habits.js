/**
 * js/catalogs/habits.js — Catálogo de 15 hábitos evolutivos rescatados de v2.3
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * Tipos: accion (Sí/No), restriccion (cumplido/fallado/na), con_datos (metadatos _m/_pct/0-10/opciones).
 */

export const HABIT_TIPOS = Object.freeze(['accion', 'restriccion', 'con_datos']);
export const HABIT_ESTADOS_VIDA = Object.freeze(['activo', 'sugerencia', 'pausado']);
export const HABIT_CADENCIAS = Object.freeze(['diario', 'laborables', 'finde', 'semanal_n']);
export const HABIT_FRANJAS = Object.freeze(['manana', 'sobremesa', 'tarde', 'noche', 'todo_el_dia']);
export const HABIT_GRUPOS = Object.freeze(['cuidado', 'gestion', 'foco']);
export const HABIT_FUNCTIONAL_GROUPS = Object.freeze([
  'base_biologia', 'inhibicion_limites', 'entorno_limpieza', 'alto_impacto'
]);
export const HABIT_FUNCTIONAL_GROUP_META = Object.freeze({
  base_biologia: Object.freeze({ id: 'base_biologia', icon: '🧬', label: 'Base / Biología' }),
  inhibicion_limites: Object.freeze({ id: 'inhibicion_limites', icon: '🛡️', label: 'Inhibición / Límites' }),
  entorno_limpieza: Object.freeze({ id: 'entorno_limpieza', icon: '🧹', label: 'Entorno / Limpieza' }),
  alto_impacto: Object.freeze({ id: 'alto_impacto', icon: '🚀', label: 'Alto impacto / Habilidades' })
});
export const MAX_RECOMMENDED_ACTIVE_HABITS = 5;

export const FRANJA_ORDER = Object.freeze({
  manana: 1,
  sobremesa: 2,
  tarde: 3,
  noche: 4,
  todo_el_dia: 5
});

export const FRANJA_LABELS = Object.freeze({
  manana: '🌅 Mañana',
  sobremesa: '🍽️ Sobremesa',
  tarde: '🌤️ Tarde',
  noche: '🌙 Noche',
  todo_el_dia: '🕒 Todo el día'
});

const rawHabit = (h) => Object.freeze({
  ...h,
  meta_schema: Object.freeze({ ...(h.meta_schema || {}) })
});

export const DEFAULT_HABITS_CATALOG = Object.freeze([
  rawHabit({
    id: 'ducha', icono: '🚿', nombre: 'Ducha', tipo: 'con_datos', grupo: 'cuidado', grupo_funcional: 'base_biologia',
    vinculable: false, estado_vida: 'activo', cadencia: 'diario', semanal_n: 0,
    franja: 'sobremesa', categoria_default: 'cuidado', es_hito_tramo: true, admite_coactividad: false, micro_victoria: true,
    meta_schema: { momento: ['antes_comer', 'tarde_noche', 'sin_ducha'], porcentaje_pct: true, porcentaje_label: '% fría' }
  }),
  rawHabit({
    id: 'comer_sin_movil', icono: '📵', nombre: 'Comer sin móvil', tipo: 'restriccion', grupo: 'foco', grupo_funcional: 'inhibicion_limites',
    vinculable: false, estado_vida: 'activo', cadencia: 'diario', semanal_n: 0,
    franja: 'sobremesa', categoria_default: '', micro_victoria: true, meta_schema: {}
  }),
  rawHabit({
    id: 'cenar_sin_movil', icono: '🌙', nombre: 'Cenar sin móvil', tipo: 'restriccion', grupo: 'foco', grupo_funcional: 'inhibicion_limites',
    vinculable: false, estado_vida: 'activo', cadencia: 'diario', semanal_n: 0,
    franja: 'noche', categoria_default: '', micro_victoria: true, meta_schema: {}
  }),
  rawHabit({
    id: 'deporte', icono: '🏋️', nombre: 'Deporte / Entreno', tipo: 'con_datos', grupo: 'cuidado', grupo_funcional: 'alto_impacto',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'semanal_n', semanal_n: 3,
    franja: 'tarde', categoria_default: 'cuidado', micro_victoria: true,
    meta_schema: { opciones: ['fuerza', 'cardio', 'movilidad'], minutos_m: true, intensidad_0_10: true }
  }),
  rawHabit({
    id: 'meditacion', icono: '🧘', nombre: 'Meditación / Respiración', tipo: 'con_datos', grupo: 'cuidado', grupo_funcional: 'alto_impacto',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'noche', categoria_default: 'cuidado', micro_victoria: true,
    meta_schema: { minutos_m: true }
  }),
  rawHabit({
    id: 'fregar_platos', icono: '🍽️', nombre: 'Fregar platos', tipo: 'accion', grupo: 'gestion', grupo_funcional: 'entorno_limpieza',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'sobremesa', categoria_default: 'gestion', micro_victoria: false, meta_schema: {}
  }),
  rawHabit({
    id: 'tender_ropa', icono: '👕', nombre: 'Tender ropa', tipo: 'accion', grupo: 'gestion', grupo_funcional: 'entorno_limpieza',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'semanal_n', semanal_n: 2,
    franja: 'tarde', categoria_default: 'gestion', micro_victoria: false, meta_schema: {}
  }),
  rawHabit({
    id: 'recoger_cocina', icono: '🧹', nombre: 'Recoger cocina / orden', tipo: 'accion', grupo: 'gestion', grupo_funcional: 'entorno_limpieza',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'noche', categoria_default: 'gestion', micro_victoria: false, meta_schema: {}
  }),
  rawHabit({
    id: 'ponerme_al_dia', icono: '📋', nombre: 'Ponerme al día', tipo: 'accion', grupo: 'gestion', grupo_funcional: 'entorno_limpieza',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'laborables', semanal_n: 0,
    franja: 'tarde', categoria_default: 'gestion', micro_victoria: true, meta_schema: {}
  }),
  rawHabit({
    id: 'diario_reflexion', icono: '📓', nombre: 'Diario / Reflexión', tipo: 'accion', grupo: 'foco', grupo_funcional: 'alto_impacto',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'noche', categoria_default: '', micro_victoria: true, meta_schema: {}
  }),
  rawHabit({
    id: 'lectura_estudio', icono: '📖', nombre: 'Lectura / Estudio técnico', tipo: 'con_datos', grupo: 'foco', grupo_funcional: 'alto_impacto',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'tarde', categoria_default: 'foco', micro_victoria: true,
    meta_schema: { minutos_m: true }
  }),
  rawHabit({
    id: 'sin_pantallas_cama', icono: '🌙', nombre: 'Sin pantallas en la cama', tipo: 'restriccion', grupo: 'cuidado', grupo_funcional: 'inhibicion_limites',
    vinculable: false, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'noche', categoria_default: '', micro_victoria: true, meta_schema: {}
  }),
  rawHabit({
    id: 'arranque_limpio_1705', icono: '⚡', nombre: 'Arranque limpio 17:05', tipo: 'restriccion', grupo: 'foco', grupo_funcional: 'inhibicion_limites',
    vinculable: false, estado_vida: 'sugerencia', cadencia: 'laborables', semanal_n: 0,
    franja: 'sobremesa', categoria_default: '', micro_victoria: true, meta_schema: {}
  }),
  rawHabit({
    id: 'luz_matutina', icono: '☀️', nombre: 'Luz matutina', tipo: 'con_datos', grupo: 'cuidado', grupo_funcional: 'base_biologia',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'manana', categoria_default: 'cuidado', micro_victoria: false,
    meta_schema: { minutos_m: true }
  }),
  rawHabit({
    id: 'alimentacion_kefir', icono: '🥛', nombre: 'Alimentación cuidada / kéfir', tipo: 'accion', grupo: 'cuidado', grupo_funcional: 'base_biologia',
    vinculable: false, estado_vida: 'sugerencia', cadencia: 'diario', semanal_n: 0,
    franja: 'todo_el_dia', categoria_default: '', micro_victoria: false, meta_schema: {}
  }),
  rawHabit({
    id: 'hora_objetivo_sueno', icono: '🛏️', nombre: 'Acostarse antes de 00:00', tipo: 'restriccion', grupo: 'cuidado', grupo_funcional: 'inhibicion_limites',
    vinculable: false, estado_vida: 'sugerencia', cadencia: 'laborables', semanal_n: 0,
    franja: 'noche', categoria_default: '', micro_victoria: true, meta_schema: {}
  }),
  rawHabit({
    id: 'recoger_habitacion', icono: '🛋️', nombre: 'Recoger habitación', tipo: 'accion', grupo: 'gestion', grupo_funcional: 'entorno_limpieza',
    vinculable: true, estado_vida: 'sugerencia', cadencia: 'semanal_n', semanal_n: 3,
    franja: 'tarde', categoria_default: 'gestion', micro_victoria: true, meta_schema: {}
  })
]);

const DEFAULT_HABIT_MAP = Object.freeze(
  Object.fromEntries(DEFAULT_HABITS_CATALOG.map((h) => [h.id, h]))
);

export const SPAN_MILESTONE_IDS = Object.freeze(['ducha', 'comer', 'cenar']);
export const SPAN_MILESTONE_HABITS = Object.freeze({
  ducha: Object.freeze({ id: 'ducha', icon: '🚿', label: 'Ducha', grupo_funcional: 'base_biologia', categoria_default: 'cuidado', es_hito_tramo: true, admite_coactividad: false, editable_compania: false, restriction_habit_id: null }),
  comer: Object.freeze({ id: 'comer', icon: '🍽️', label: 'Comer', grupo_funcional: 'base_biologia', categoria_default: 'cuidado', es_hito_tramo: true, admite_coactividad: true, editable_compania: true, restriction_habit_id: 'comer_sin_movil' }),
  cenar: Object.freeze({ id: 'cenar', icon: '🌙', label: 'Cenar', grupo_funcional: 'base_biologia', categoria_default: 'cuidado', es_hito_tramo: true, admite_coactividad: true, editable_compania: true, restriction_habit_id: 'cenar_sin_movil' })
});

export const isSpanMilestoneId = (id) => SPAN_MILESTONE_IDS.includes(id);

export function getSpanMilestoneDef(id, habitsCfg = DEFAULT_HABITS_CATALOG) {
  const base = SPAN_MILESTONE_HABITS[id];
  if (!base) return null;
  const custom = Array.isArray(habitsCfg) ? habitsCfg.find((h) => h && h.id === id) : null;
  return {
    ...base,
    categoria_default: HABIT_GRUPOS.includes(custom?.categoria_default) ? custom.categoria_default : base.categoria_default,
    es_hito_tramo: custom?.es_hito_tramo !== undefined ? Boolean(custom.es_hito_tramo) : base.es_hito_tramo,
    admite_coactividad: custom?.admite_coactividad !== undefined ? Boolean(custom.admite_coactividad) : base.admite_coactividad
  };
}

export function isSpanMilestoneBlock(block, habitsCfg = DEFAULT_HABITS_CATALOG) {
  if (!block || block.objeto_ref_tipo !== 'habito' || !isSpanMilestoneId(block.objeto_ref_id)) return false;
  return Boolean(getSpanMilestoneDef(block.objeto_ref_id, habitsCfg)?.es_hito_tramo);
}

const NON_LINKABLE_IDS = new Set(['ducha', 'comer_sin_movil', 'cenar_sin_movil', 'alimentacion_kefir']);

/** @param {object} habit */
export function getHabitFunctionalGroup(habit) {
  if (!habit) return 'base_biologia';
  const candidates = [habit.grupo_funcional, habit.meta_schema?.grupo_funcional, DEFAULT_HABIT_MAP[habit.id]?.grupo_funcional];
  const hit = candidates.find((g) => HABIT_FUNCTIONAL_GROUPS.includes(g));
  if (hit) return hit;
  if (habit.tipo === 'restriccion') return 'inhibicion_limites';
  if (habit.grupo === 'gestion' || habit.categoria_default === 'gestion') return 'entorno_limpieza';
  if (habit.grupo === 'foco' || habit.categoria_default === 'foco') return 'alto_impacto';
  return 'base_biologia';
}

/**
 * Normaliza una definición de hábito v2.x/v3.x garantizando sufijos _m/_pct/_0_10 en meta_schema.
 * @param {object} raw
 * @returns {object|null}
 */
export function normalizeHabitDefinition(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const id = String(raw.id).trim();
  if (!id) return null;
  const def = DEFAULT_HABIT_MAP[id];
  const spanDef = SPAN_MILESTONE_HABITS[id];
  const ms = raw.meta_schema && typeof raw.meta_schema === 'object' ? raw.meta_schema : {};
  const metaSchema = {};
  if (Array.isArray(ms.momento)) metaSchema.momento = ms.momento.map(String);
  if (Array.isArray(ms.opciones)) metaSchema.opciones = ms.opciones.map(String).filter(Boolean);
  if (ms.minutos_m || ms.minutos) metaSchema.minutos_m = true;
  if (ms.porcentaje_pct || ms.porcentaje) {
    metaSchema.porcentaje_pct = true;
    if (ms.porcentaje_label || def?.meta_schema?.porcentaje_label) {
      metaSchema.porcentaje_label = String(ms.porcentaje_label || def.meta_schema.porcentaje_label);
    }
  }
  if (ms.intensidad_0_10 || ms.intensidad) metaSchema.intensidad_0_10 = true;

  const tipo = HABIT_TIPOS.includes(raw.tipo) ? raw.tipo : (def?.tipo || 'accion');
  const estadoVida = HABIT_ESTADOS_VIDA.includes(raw.estado_vida) ? raw.estado_vida : (def?.estado_vida || 'sugerencia');
  const cadencia = HABIT_CADENCIAS.includes(raw.cadencia) ? raw.cadencia : (def?.cadencia || 'diario');
  const franja = HABIT_FRANJAS.includes(raw.franja) ? raw.franja : (def?.franja || 'todo_el_dia');
  let catDef = String(raw.categoria_default ?? def?.categoria_default ?? '');
  let grupoRaw = raw.grupo || ms.grupo || def?.grupo || catDef;
  if (id === 'recoger_habitacion') {
    if (!grupoRaw || grupoRaw === 'cuidado') grupoRaw = 'gestion';
    if (!catDef || catDef === 'cuidado') catDef = 'gestion';
  }
  if (spanDef && !catDef) catDef = spanDef.categoria_default;
  const grupo = HABIT_GRUPOS.includes(grupoRaw) ? grupoRaw : 'cuidado';
  const grupoFuncional = getHabitFunctionalGroup({ ...raw, id, tipo, grupo, categoria_default: catDef, meta_schema: ms });
  metaSchema.grupo_funcional = grupoFuncional;
  const esHitoTramo = spanDef ? true : Boolean(raw.es_hito_tramo ?? def?.es_hito_tramo);
  const admiteCoact = spanDef ? spanDef.admite_coactividad : (raw.admite_coactividad !== undefined ? Boolean(raw.admite_coactividad) : true);

  return {
    id,
    icono: String(raw.icono || ms.icono || def?.icono || '🌱'),
    nombre: String(raw.nombre || def?.nombre || id).trim(),
    tipo,
    grupo,
    grupo_funcional: grupoFuncional,
    es_hito_tramo: esHitoTramo,
    admite_coactividad: admiteCoact,
    vinculable: raw.vinculable !== undefined ? Boolean(raw.vinculable) : (def ? def.vinculable : tipo !== 'restriccion'),
    estado_vida: estadoVida,
    cadencia,
    semanal_n: Math.max(0, Math.min(7, Number(raw.semanal_n ?? def?.semanal_n ?? 0) || 0)),
    franja,
    categoria_default: HABIT_GRUPOS.includes(catDef) ? catDef : '',
    micro_victoria: raw.micro_victoria !== undefined ? Boolean(raw.micro_victoria) : Boolean(def?.micro_victoria),
    meta_schema: metaSchema
  };
}

/** @param {object} habit */
export function getHabitGroup(habit) {
  if (!habit) return 'cuidado';
  const g = habit.grupo || habit.meta_schema?.grupo || DEFAULT_HABIT_MAP[habit.id]?.grupo;
  if (HABIT_GRUPOS.includes(g)) return g;
  if (HABIT_GRUPOS.includes(habit.categoria_default)) return habit.categoria_default;
  return 'cuidado';
}

/** @param {object} habit */
export function isHabitLinkable(habit) {
  if (!habit || habit.tipo === 'restriccion') return false;
  if (habit.vinculable === false || NON_LINKABLE_IDS.has(habit.id)) return false;
  const def = DEFAULT_HABIT_MAP[habit.id];
  if (def && def.vinculable === false) return false;
  return true;
}

/**
 * Filtra y ordena por franja los hábitos activos aplicables al tipo de jornada.
 * @param {object[]} habitsCfg
 * @param {string} jornadaTipo
 * @returns {object[]}
 */
export function getActiveHabitsForDay(habitsCfg, jornadaTipo) {
  const isLab = jornadaTipo === 'laborable';
  const isFinde = jornadaTipo === 'finde' || jornadaTipo === 'festivo';
  return (Array.isArray(habitsCfg) ? habitsCfg : [])
    .filter((h) => {
      if (!h || h.estado_vida !== 'activo') return false;
      if (h.cadencia === 'laborables' && !isLab) return false;
      if (h.cadencia === 'finde' && !isFinde) return false;
      return true;
    })
    .sort((a, b) => (FRANJA_ORDER[a.franja] || 9) - (FRANJA_ORDER[b.franja] || 9));
}
