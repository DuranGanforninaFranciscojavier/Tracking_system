/**
 * js/catalogs/habits.js — Catálogo unificado Config_Habitos (23 cols, sin Hitos) (TS-23 v4.0)
 * PROHIBIDO tocar el DOM desde este módulo.
 */

export const HABITS_CFG_HEADERS = Object.freeze([
  'id', 'icono', 'nombre', 'rol', 'modo', 'estado_vida', 'valor_habito', 'nivel_maestria',
  'cadencia', 'semanal_n', 'ref_jornada', 'repetible_dia',
  'hora_lab', 'margen_lab_m', 'hora_nolab', 'margen_nolab_m',
  'dur_min_m', 'dur_std_m', 'dur_max_m',
  'vinculo_habito_id', 'plantilla_emocional_id', 'meta_schema_json', 'updated_at_iso'
]);

export const HABIT_ROLES = Object.freeze(['marco', 'accion', 'regla']);
export const HABIT_MODOS = Object.freeze(['cuidado', 'gestion', 'foco', '']);
export const HABIT_ESTADOS_VIDA = Object.freeze(['activo', 'sugerencia', 'pausado']);
export const HABIT_CADENCIAS = Object.freeze(['diario', 'laborables', 'no_laborables', 'semanal_n']);
export const HABIT_REF_JORNADA = Object.freeze(['hoy', 'manana']);
export const HABIT_TIPOS = Object.freeze(['accion', 'restriccion', 'con_datos']); // adapter UI v3
export const HABIT_FRANJAS = Object.freeze(['manana', 'sobremesa', 'tarde', 'noche', 'todo_el_dia']); // adapter UI v3
export const HABIT_GRUPOS = Object.freeze(['cuidado', 'gestion', 'foco']);
export const HABIT_FUNCTIONAL_GROUPS = Object.freeze(['base_biologia', 'inhibicion_limites', 'entorno_limpieza', 'alto_impacto']);
export const HABIT_FUNCTIONAL_GROUP_META = Object.freeze({
  base_biologia: Object.freeze({ id: 'base_biologia', icon: '🧬', label: 'Base / Biología' }),
  inhibicion_limites: Object.freeze({ id: 'inhibicion_limites', icon: '🛡️', label: 'Inhibición / Límites' }),
  entorno_limpieza: Object.freeze({ id: 'entorno_limpieza', icon: '🧹', label: 'Entorno / Limpieza' }),
  alto_impacto: Object.freeze({ id: 'alto_impacto', icon: '🚀', label: 'Alto impacto / Habilidades' })
});
export const MAX_RECOMMENDED_ACTIVE_HABITS = 5;
export const FRANJA_ORDER = Object.freeze({ manana: 1, sobremesa: 2, tarde: 3, noche: 4, todo_el_dia: 5 });
export const FRANJA_LABELS = Object.freeze({ manana: '🌅 Mañana', sobremesa: '🍽️ Sobremesa', tarde: '🌤️ Tarde', noche: '🌙 Noche', todo_el_dia: '🕒 Todo el día' });

const round15 = (v, min = 0) => Math.max(min, Math.round(Number(v || 0) / 15) * 15);
const raw = (h) => Object.freeze({
  valor_habito: 1, nivel_maestria: 1, semanal_n: 0, ref_jornada: 'hoy', repetible_dia: 0,
  hora_lab: '', margen_lab_m: 0, hora_nolab: '', margen_nolab_m: 0,
  dur_min_m: 0, dur_std_m: 0, dur_max_m: 0, vinculo_habito_id: '', plantilla_emocional_id: '',
  ...h, meta_schema: Object.freeze({ ...(h.meta_schema || {}) })
});

export const DEFAULT_HABITS_CATALOG = Object.freeze([
  // Marcos de jornada (0 min en el plan)
  raw({ id: 'despertar', icono: '☀️', nombre: 'Despertar', rol: 'marco', modo: '', estado_vida: 'activo', cadencia: 'diario', hora_lab: '07:30', margen_lab_m: 30, hora_nolab: '09:30', margen_nolab_m: 90, plantilla_emocional_id: 'registro_despertar' }),
  raw({ id: 'llegada', icono: '🏠', nombre: 'Llegada', rol: 'marco', modo: '', estado_vida: 'activo', cadencia: 'laborables', hora_lab: '16:15', margen_lab_m: 30, plantilla_emocional_id: 'recepcion_hogar' }),
  raw({ id: 'acostarse', icono: '🛏️', nombre: 'Acostarse', rol: 'marco', modo: '', estado_vida: 'activo', cadencia: 'diario', ref_jornada: 'manana', hora_lab: '23:45', margen_lab_m: 45, hora_nolab: '00:45', margen_nolab_m: 60, plantilla_emocional_id: 'cierre_nocturno' }),
  // Acciones / Rutina base
  raw({ id: 'desayuno', icono: '☕', nombre: 'Desayuno', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', cadencia: 'no_laborables', hora_nolab: '10:00', margen_nolab_m: 60, dur_min_m: 15, dur_std_m: 30, dur_max_m: 45 }),
  raw({ id: 'comer', icono: '🍽️', nombre: 'Comer', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', cadencia: 'diario', hora_lab: '14:30', margen_lab_m: 90, hora_nolab: '14:30', margen_nolab_m: 90, dur_min_m: 30, dur_std_m: 30, dur_max_m: 60 }),
  raw({ id: 'ducha', icono: '🚿', nombre: 'Ducha', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', cadencia: 'diario', dur_min_m: 15, dur_std_m: 30, dur_max_m: 45, meta_schema: { porcentaje_pct: true, porcentaje_label: '% fría' } }),
  raw({ id: 'cenar', icono: '🌙', nombre: 'Cenar', rol: 'accion', modo: 'cuidado', estado_vida: 'activo', cadencia: 'diario', hora_lab: '21:15', margen_lab_m: 60, hora_nolab: '21:30', margen_nolab_m: 60, dur_min_m: 30, dur_std_m: 30, dur_max_m: 60 }),
  // Reglas vinculadas (0 min)
  raw({ id: 'comer_sin_movil', icono: '📵', nombre: 'Comer sin móvil', rol: 'regla', modo: '', estado_vida: 'activo', cadencia: 'diario', vinculo_habito_id: 'comer' }),
  raw({ id: 'cenar_sin_movil', icono: '📵', nombre: 'Cenar sin móvil', rol: 'regla', modo: '', estado_vida: 'activo', cadencia: 'diario', vinculo_habito_id: 'cenar' }),
  raw({ id: 'sin_pantallas_cama', icono: '📴', nombre: 'Sin pantallas en la cama', rol: 'regla', modo: '', estado_vida: 'sugerencia', cadencia: 'diario', vinculo_habito_id: 'acostarse' }),
  raw({ id: 'hora_objetivo_sueno', icono: '🕛', nombre: 'Acostarse antes de 00:00', rol: 'regla', modo: '', estado_vida: 'sugerencia', cadencia: 'laborables', ref_jornada: 'manana', vinculo_habito_id: 'acostarse' }),
  raw({ id: 'arranque_limpio_1705', icono: '⚡', nombre: 'Arranque limpio 17:05', rol: 'regla', modo: '', estado_vida: 'sugerencia', cadencia: 'laborables' }),
  // Hábitos evolutivos adicionales
  raw({ id: 'deporte', icono: '🏋️', nombre: 'Deporte / Entreno', rol: 'accion', modo: 'cuidado', estado_vida: 'sugerencia', cadencia: 'semanal_n', semanal_n: 3, repetible_dia: 1, dur_min_m: 30, dur_std_m: 60, dur_max_m: 90, meta_schema: { opciones: ['fuerza', 'cardio', 'movilidad'], minutos_m: true, intensidad_0_10: true } }),
  raw({ id: 'meditacion', icono: '🧘', nombre: 'Meditación / Respiración', rol: 'accion', modo: 'cuidado', estado_vida: 'sugerencia', cadencia: 'diario', repetible_dia: 1, dur_min_m: 15, dur_std_m: 15, dur_max_m: 30, meta_schema: { minutos_m: true } }),
  raw({ id: 'fregar_platos', icono: '🧼', nombre: 'Fregar platos', rol: 'accion', modo: 'gestion', estado_vida: 'sugerencia', cadencia: 'diario', dur_min_m: 15, dur_std_m: 15, dur_max_m: 30 }),
  raw({ id: 'tender_ropa', icono: '👕', nombre: 'Tender ropa', rol: 'accion', modo: 'gestion', estado_vida: 'sugerencia', cadencia: 'semanal_n', semanal_n: 2, dur_min_m: 15, dur_std_m: 15, dur_max_m: 30 }),
  raw({ id: 'recoger_cocina', icono: '🧹', nombre: 'Recoger cocina / orden', rol: 'accion', modo: 'gestion', estado_vida: 'sugerencia', cadencia: 'diario', dur_min_m: 15, dur_std_m: 15, dur_max_m: 30 }),
  raw({ id: 'recoger_habitacion', icono: '🛋️', nombre: 'Recoger habitación', rol: 'accion', modo: 'gestion', estado_vida: 'sugerencia', cadencia: 'semanal_n', semanal_n: 3, dur_min_m: 15, dur_std_m: 30, dur_max_m: 45 }),
  raw({ id: 'ponerme_al_dia', icono: '📋', nombre: 'Ponerme al día', rol: 'accion', modo: 'gestion', estado_vida: 'sugerencia', cadencia: 'laborables', dur_min_m: 15, dur_std_m: 15, dur_max_m: 30 }),
  raw({ id: 'diario_reflexion', icono: '📓', nombre: 'Diario / Reflexión', rol: 'accion', modo: 'foco', estado_vida: 'sugerencia', cadencia: 'diario', dur_min_m: 15, dur_std_m: 15, dur_max_m: 30 }),
  raw({ id: 'lectura_estudio', icono: '📖', nombre: 'Lectura / Estudio técnico', rol: 'accion', modo: 'foco', estado_vida: 'sugerencia', cadencia: 'diario', repetible_dia: 1, dur_min_m: 15, dur_std_m: 30, dur_max_m: 60, meta_schema: { minutos_m: true } }),
  raw({ id: 'luz_matutina', icono: '🌤️', nombre: 'Luz matutina', rol: 'accion', modo: 'cuidado', estado_vida: 'sugerencia', cadencia: 'diario', hora_lab: '08:00', margen_lab_m: 45, dur_min_m: 15, dur_std_m: 15, dur_max_m: 30, meta_schema: { minutos_m: true } }),
  raw({ id: 'alimentacion_kefir', icono: '🥛', nombre: 'Alimentación cuidada / kéfir', rol: 'accion', modo: 'cuidado', estado_vida: 'sugerencia', cadencia: 'diario', dur_min_m: 0, dur_std_m: 0, dur_max_m: 0 })
]);

const DEFAULT_HABIT_MAP = Object.freeze(Object.fromEntries(DEFAULT_HABITS_CATALOG.map((h) => [h.id, h])));

// Adaptadores ligeros para UI existente hasta TS-24/TS-25
export const SPAN_MILESTONE_IDS = Object.freeze(['ducha', 'comer', 'cenar']);
export const SPAN_MILESTONE_HABITS = Object.freeze({
  ducha: Object.freeze({ id: 'ducha', icon: '🚿', label: 'Ducha', categoria_default: 'cuidado', es_hito_tramo: true, admite_coactividad: false, editable_compania: false, restriction_habit_id: null }),
  comer: Object.freeze({ id: 'comer', icon: '🍽️', label: 'Comer', categoria_default: 'cuidado', es_hito_tramo: true, admite_coactividad: true, editable_compania: true, restriction_habit_id: 'comer_sin_movil' }),
  cenar: Object.freeze({ id: 'cenar', icon: '🌙', label: 'Cenar', categoria_default: 'cuidado', es_hito_tramo: true, admite_coactividad: true, editable_compania: true, restriction_habit_id: 'cenar_sin_movil' })
});
export const isSpanMilestoneId = (id) => SPAN_MILESTONE_IDS.includes(id);
export function getSpanMilestoneDef(id, habitsCfg = DEFAULT_HABITS_CATALOG) {
  const base = SPAN_MILESTONE_HABITS[id];
  if (!base) return null;
  const custom = Array.isArray(habitsCfg) ? habitsCfg.find((h) => h && h.id === id) : null;
  return { ...base, categoria_default: HABIT_GRUPOS.includes(custom?.modo) ? custom.modo : base.categoria_default };
}
export function isSpanMilestoneBlock(block) {
  const ref = block?.habito_id || (block?.objeto_ref_tipo === 'habito' ? block?.objeto_ref_id : null);
  return Boolean(ref && isSpanMilestoneId(ref));
}

export function getHabitFunctionalGroup(habit) {
  if (!habit) return 'base_biologia';
  const explicit = habit.grupo_funcional || habit.meta_schema?.grupo_funcional;
  if (HABIT_FUNCTIONAL_GROUPS.includes(explicit)) return explicit;
  if (habit.rol === 'regla' || habit.tipo === 'restriccion') return 'inhibicion_limites';
  if (habit.rol === 'marco' || ['desayuno', 'comer', 'ducha', 'cenar', 'luz_matutina', 'alimentacion_kefir'].includes(habit.id)) return 'base_biologia';
  if (habit.modo === 'gestion' || habit.grupo === 'gestion') return 'entorno_limpieza';
  return 'alto_impacto';
}

export function getHabitGroup(habit) {
  return HABIT_GRUPOS.includes(habit?.modo) ? habit.modo : (HABIT_GRUPOS.includes(habit?.grupo) ? habit.grupo : 'cuidado');
}
export function isHabitLinkable(habit) {
  return Boolean(habit && habit.rol === 'accion' && !['ducha', 'alimentacion_kefir'].includes(habit.id));
}

/** Normaliza una fila de Config_Habitos (23 cols) aceptando migración de campos v3.x. */
export function normalizeHabitDefinition(input) {
  if (!input || typeof input !== 'object' || !input.id) return null;
  const id = String(input.id).trim();
  if (!id) return null;
  const def = DEFAULT_HABIT_MAP[id];
  const ms = input.meta_schema && typeof input.meta_schema === 'object'
    ? input.meta_schema
    : (typeof input.meta_schema_json === 'string' && input.meta_schema_json.trim() ? (() => { try { return JSON.parse(input.meta_schema_json); } catch { return {}; } })() : {});
  const metaSchema = {};
  if (Array.isArray(ms.opciones)) metaSchema.opciones = ms.opciones.map(String).filter(Boolean);
  if (ms.minutos_m || ms.minutos) metaSchema.minutos_m = true;
  if (ms.porcentaje_pct || ms.porcentaje) { metaSchema.porcentaje_pct = true; if (ms.porcentaje_label || def?.meta_schema?.porcentaje_label) metaSchema.porcentaje_label = String(ms.porcentaje_label || def.meta_schema.porcentaje_label); }
  if (ms.intensidad_0_10 || ms.intensidad) metaSchema.intensidad_0_10 = true;
  const gfRaw = input.grupo_funcional || ms.grupo_funcional;
  if (HABIT_FUNCTIONAL_GROUPS.includes(gfRaw)) metaSchema.grupo_funcional = gfRaw;

  const rawRol = String(input.rol || (input.tipo === 'restriccion' ? 'regla' : (def?.rol || 'accion'))).toLowerCase();
  const rol = HABIT_ROLES.includes(rawRol) ? rawRol : 'accion';
  let modoRaw = String(input.modo ?? (rol === 'accion' ? (input.categoria_default || input.grupo || def?.modo || 'cuidado') : '')).toLowerCase();
  if (id === 'recoger_habitacion' && (!modoRaw || modoRaw === 'cuidado')) modoRaw = 'gestion';
  const modo = rol === 'accion' && HABIT_GRUPOS.includes(modoRaw) ? modoRaw : '';
  const cadRaw = String(input.cadencia || def?.cadencia || 'diario').toLowerCase();
  const cadencia = cadRaw === 'finde' ? 'no_laborables' : (HABIT_CADENCIAS.includes(cadRaw) ? cadRaw : 'diario');
  const estadoVida = HABIT_ESTADOS_VIDA.includes(input.estado_vida) ? input.estado_vida : (def?.estado_vida || 'sugerencia');
  const refJornada = HABIT_REF_JORNADA.includes(input.ref_jornada) ? input.ref_jornada : (def?.ref_jornada || 'hoy');
  const repDia = Number(input.repetible_dia ?? def?.repetible_dia ?? 0) ? 1 : 0;
  const durMin = rol === 'accion' ? round15(input.dur_min_m ?? def?.dur_min_m ?? 0) : 0;
  const durStd = rol === 'accion' ? Math.max(durMin, round15(input.dur_std_m ?? def?.dur_std_m ?? durMin)) : 0;
  const durMax = rol === 'accion' ? Math.max(durStd, round15(input.dur_max_m ?? def?.dur_max_m ?? durStd)) : 0;
  const hasMeta = Object.keys(metaSchema).length > 0;
  const uiTipo = rol === 'regla' ? 'restriccion' : (hasMeta ? 'con_datos' : 'accion');

  return {
    id,
    icono: String(input.icono || def?.icono || '🌱').trim() || '🌱',
    nombre: String(input.nombre || def?.nombre || id).trim(),
    rol,
    modo,
    estado_vida: estadoVida,
    valor_habito: Math.max(0, Number(input.valor_habito ?? def?.valor_habito ?? 1) || 0),
    nivel_maestria: Math.max(0, Number(input.nivel_maestria ?? def?.nivel_maestria ?? 1) || 0),
    cadencia,
    semanal_n: cadencia === 'semanal_n' ? Math.max(1, Math.min(7, Math.round(Number(input.semanal_n ?? def?.semanal_n ?? 1)))) : 0,
    ref_jornada: refJornada,
    repetible_dia: rol === 'accion' ? repDia : 0,
    hora_lab: String(input.hora_lab ?? def?.hora_lab ?? '').trim(),
    margen_lab_m: round15(input.margen_lab_m ?? def?.margen_lab_m ?? 0),
    hora_nolab: String(input.hora_nolab ?? def?.hora_nolab ?? '').trim(),
    margen_nolab_m: round15(input.margen_nolab_m ?? def?.margen_nolab_m ?? 0),
    dur_min_m: durMin,
    dur_std_m: durStd,
    dur_max_m: durMax,
    vinculo_habito_id: String(input.vinculo_habito_id ?? def?.vinculo_habito_id ?? '').trim(),
    plantilla_emocional_id: String(input.plantilla_emocional_id ?? def?.plantilla_emocional_id ?? '').trim(),
    meta_schema: metaSchema,
    meta_schema_json: hasMeta ? JSON.stringify(metaSchema) : '',
    updated_at_iso: String(input.updated_at_iso || ''),
    // Propiedades derivadas de compatibilidad UI v3 hasta TS-24/TS-25
    tipo: uiTipo,
    grupo: modo || 'cuidado',
    grupo_funcional: getHabitFunctionalGroup({ id, rol, modo, meta_schema: metaSchema }),
    categoria_default: modo,
    ...(SPAN_MILESTONE_HABITS[id] ? { es_hito_tramo: true, admite_coactividad: SPAN_MILESTONE_HABITS[id].admite_coactividad } : {}),
    franja: id === 'despertar' || id === 'desayuno' || id === 'luz_matutina' ? 'manana' : (id === 'comer' || id === 'comer_sin_movil' || id === 'fregar_platos' ? 'sobremesa' : (id === 'cenar' || id === 'cenar_sin_movil' || id === 'acostarse' || id === 'sin_pantallas_cama' || id === 'hora_objetivo_sueno' ? 'noche' : 'todo_el_dia'))
  };
}

/** Filtra hábitos activos aplicables a la jornada de hoy (usando isTomorrowLab para ref_jornada='manana'). */
export function getActiveHabitsForDay(habitsCfg, jornadaTipo, { isTomorrowLab = null } = {}) {
  const isLab = jornadaTipo === 'laborable';
  const tomLab = isTomorrowLab !== null ? Boolean(isTomorrowLab) : isLab;
  return (Array.isArray(habitsCfg) ? habitsCfg : []).filter((h) => {
    if (!h || h.estado_vida !== 'activo') return false;
    const refLab = h.ref_jornada === 'manana' ? tomLab : isLab;
    if (h.cadencia === 'laborables' && !refLab) return false;
    if (h.cadencia === 'no_laborables' && refLab) return false;
    return true;
  }).sort((a, b) => (FRANJA_ORDER[a.franja] || 9) - (FRANJA_ORDER[b.franja] || 9));
}
