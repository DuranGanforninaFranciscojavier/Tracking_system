/**
 * js/catalogs/templates.js — Plantillas RegistroEmocional, factores y Russell/GEW
 * PROHIBIDO tocar el DOM desde este módulo.
 *
 * INVARIANTE BLINDADO (L1/L2): todo dato capturado aquí es puramente descriptivo.
 * Nunca bonifica ni penaliza disciplina, micro-victorias ni la futura economía L5.
 */

export const MAX_EMOTIONS_PER_RECORD = 3;
export const MAX_FACTORS_PER_RECORD = 4;

export const DEFAULT_FACTOR_CATALOGS = Object.freeze({
  laboral: Object.freeze({
    'Ejecución técnica': Object.freeze([
      'imprevisto-tecnico', 'fallo-medida', 'falta-material', 'fallo-herramienta',
      'error-propio', 'remate-pesado', 'ejecucion-limpia', 'problema-resuelto', 'aprendizaje'
    ]),
    'Coordinación y personas': Object.freeze([
      'mala-coordinacion', 'espera-terceros', 'cambio-planes', 'cliente-dificil',
      'tension-entorno', 'presion-plazos', 'buen-ambiente', 'cliente-satisfecho', 'autonomia-alta'
    ]),
    'Cuerpo y entorno': Object.freeze([
      'desgaste-fisico', 'clima-adverso', 'jornada-larga', 'desplazamiento-largo',
      'molestia-fisica', 'ritmo-fluido', 'jornada-ligera'
    ]),
    'Operación mental': Object.freeze([
      'bloqueo', 'dispersion', 'tedio', 'sobrecarga', 'foco-alto', 'flujo'
    ])
  }),
  friccion: Object.freeze({
    'Ámbito y origen': Object.freeze(['familia', 'pareja-entorno', 'amigos', 'trabajo-externo', 'hogar-convivencia', 'imprevisto']),
    'Detonante y estado': Object.freeze(['malentendido', 'cansancio-previo', 'hambre-sueno', 'interrupcion', 'exigencia-externa', 'prisa']),
    Respuesta: Object.freeze(['reaccion-impulsiva', 'rumiacion', 'puse-limite', 'escucha-calma', 'resuelto', 'arrastre'])
  }),
  satisfaccion: Object.freeze({
    Fuente: Object.freeze(['avance-proyecto', 'conexion-personal', 'autocuidado', 'tarea-cerrada', 'claridad-mental', 'tiempo-calidad', 'aprendizaje'])
  }),
  bloqueo: Object.freeze({
    Causa: Object.freeze(['tarea-ambigua', 'cansancio', 'distraccion-movil', 'perfeccionismo', 'sobrecarga', 'falta-energia'])
  })
});

export const DEFAULT_EMOTIONS = Object.freeze({
  pos_alta: Object.freeze({ label: '⚡ Pos + Alta energía', items: Object.freeze(['entusiasmo', 'alegria', 'interes-foco']) }),
  pos_baja: Object.freeze({ label: '🌿 Pos + Baja energía', items: Object.freeze(['calma', 'alivio', 'satisfaccion']) }),
  neg_alta: Object.freeze({ label: '🔥 Neg + Alta energía', items: Object.freeze(['ansiedad', 'frustracion', 'enfado']) }),
  neg_baja: Object.freeze({ label: '🌧️ Neg + Baja energía', items: Object.freeze(['apatia', 'agotamiento', 'tristeza']) })
});

export const EMOTION_ICONS = Object.freeze({
  entusiasmo: '🤩',
  alegria: '😊',
  'interes-foco': '🧐',
  calma: '😌',
  alivio: '😮‍💨',
  satisfaccion: '🙂',
  ansiedad: '😰',
  frustracion: '😤',
  enfado: '😠',
  apatia: '😶',
  agotamiento: '🪫',
  tristeza: '😔'
});

export const BLOCK_SYNTHESIS_TEMPLATE = Object.freeze({
  id: 'sintesis_bloque',
  icono: '📊',
  nombre: 'Síntesis de bloque',
  rol: 'sintesis_bloque',
  cardinalidad: 'unica_bloque',
  alcance: 'sintesis',
  ventana_tipo: 'bloque_tiempo',
  estado_vida: 'activo',
  sliders: Object.freeze([
    { key: 'balance_m10_10', label: '⚖️ Balance', hora_min: -10, hora_max: 10, bipolar: true },
    { key: 'presencia_0_10', label: '🎯 Presencia', hora_min: 0, hora_max: 10, bipolar: false }
  ]),
  factores_catalogo: null,
  positivo: false,
  texto_modo: '1_linea',
  emociones: true
});

export const DEFAULT_TEMPLATES_CATALOG = Object.freeze([
  Object.freeze({
    id: 'cierre_laboral', icono: '💼', nombre: 'Cierre laboral', rol: 'propuesto',
    cardinalidad: 'unica_dia', alcance: 'sintesis', ventana_tipo: 'jornada_laboral',
    cadencia: 'laborables', estado_vida: 'activo',
    sliders: Object.freeze([
      { key: 'balance_m10_10', label: '⚖️ Balance', hora_min: -10, hora_max: 10, bipolar: true },
      { key: 'lab_energia_m10_10', label: '⚡ Energía', hora_min: -10, hora_max: 10, bipolar: true }
    ]),
    factores_catalogo: 'laboral', positivo: true, texto_modo: 'off', emociones: false
  }),
  Object.freeze({
    id: 'recepcion_hogar', icono: '❤️', nombre: 'Recepción hogar', rol: 'propuesto',
    cardinalidad: 'unica_dia', alcance: 'instante', ventana_tipo: 'ninguna',
    cadencia: 'diario', estado_vida: 'activo',
    sliders: Object.freeze([
      { key: 'clima_m10_10', label: '❤️ Recepción', hora_min: -10, hora_max: 10, bipolar: true }
    ]),
    factores_catalogo: null, positivo: false, texto_modo: '1_linea', emociones: true
  }),
  Object.freeze({
    id: 'cierre_nocturno', icono: '🌙', nombre: 'Cierre nocturno', rol: 'propuesto',
    cardinalidad: 'unica_dia', alcance: 'mixto', ventana_tipo: 'dia_completo',
    cadencia: 'diario', estado_vida: 'activo',
    sliders: Object.freeze([
      { key: 'percepcion_dia_m10_10', label: '🌙 Día', hora_min: -10, hora_max: 10, bipolar: true },
      { key: 'sensacion_acostarse_m10_10', label: '🛏️ Ahora', hora_min: -10, hora_max: 10, bipolar: true }
    ]),
    factores_catalogo: null, positivo: false, texto_modo: 'libre', emociones: true
  }),
  Object.freeze({
    id: 'nota_libre', icono: '✍️', nombre: 'Nota libre', rol: 'libre',
    cardinalidad: 'multiple', alcance: 'instante', ventana_tipo: 'ninguna',
    estado_vida: 'activo', fija: true,
    sliders: Object.freeze([
      { key: 'valencia_m10_10', label: '⚖️ Valencia', hora_min: -10, hora_max: 10, bipolar: true },
      { key: 'energia_m10_10', label: '⚡ Energía', hora_min: -10, hora_max: 10, bipolar: true }
    ]),
    factores_catalogo: null, positivo: false, texto_modo: 'libre', emociones: true
  }),
  Object.freeze({
    id: 'friccion', icono: '⚡', nombre: 'Fricción', rol: 'libre',
    cardinalidad: 'multiple', alcance: 'instante', ventana_tipo: 'ninguna',
    estado_vida: 'activo',
    sliders: Object.freeze([
      { key: 'intensidad_0_10', label: '⚡ Intensidad', hora_min: 0, hora_max: 10, bipolar: false },
      { key: 'valencia_m10_10', label: '⚖️ Valencia', hora_min: -10, hora_max: 10, bipolar: true }
    ]),
    factores_catalogo: 'friccion', positivo: false, texto_modo: 'libre', emociones: true
  }),
  Object.freeze({
    id: 'satisfaccion', icono: '✨', nombre: 'Satisfacción', rol: 'libre',
    cardinalidad: 'multiple', alcance: 'instante', ventana_tipo: 'ninguna',
    estado_vida: 'activo',
    sliders: Object.freeze([
      { key: 'valencia_0_10', label: '✨ Satisfacción', hora_min: 0, hora_max: 10, bipolar: false }
    ]),
    factores_catalogo: 'satisfaccion', positivo: false, texto_modo: 'libre', emociones: true
  }),
  Object.freeze({
    id: 'bloqueo', icono: '🧱', nombre: 'Bloqueo', rol: 'libre',
    cardinalidad: 'multiple', alcance: 'instante', ventana_tipo: 'ninguna',
    estado_vida: 'sugerencia',
    sliders: Object.freeze([
      { key: 'intensidad_0_10', label: '🧱 Intensidad', hora_min: 0, hora_max: 10, bipolar: false }
    ]),
    factores_catalogo: 'bloqueo', positivo: false, texto_modo: 'libre', emociones: true
  }),
  Object.freeze({
    id: 'idea_captura', icono: '💡', nombre: 'Idea', rol: 'libre',
    cardinalidad: 'multiple', alcance: 'instante', ventana_tipo: 'ninguna',
    estado_vida: 'sugerencia',
    sliders: Object.freeze([]),
    factores_catalogo: null, positivo: false, texto_modo: 'libre', emociones: false
  })
]);

/**
 * Normaliza una entrada de Config_Plantillas garantizando icono (6 columnas).
 * @param {object} raw
 * @returns {{ id: string, icono: string, nombre: string, rol: string, estado_vida: string }|null}
 */
export function normalizeTemplateConfig(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const base = DEFAULT_TEMPLATES_CATALOG.find((t) => t.id === raw.id);
  if (!base) return null;
  return {
    id: base.id,
    icono: String(raw.icono || base.icono || '✍️').trim() || base.icono,
    nombre: String(raw.nombre || base.nombre).trim() || base.nombre,
    rol: String(raw.rol || base.rol),
    estado_vida: String(raw.estado_vida || base.estado_vida)
  };
}

/**
 * Busca una plantilla por ID integrando overrides del usuario.
 * @param {string} tplId
 * @param {object[]} [templatesCfg]
 * @returns {object}
 */
export function getTemplateById(tplId, templatesCfg = []) {
  if (tplId === BLOCK_SYNTHESIS_TEMPLATE.id) return BLOCK_SYNTHESIS_TEMPLATE;
  const base = DEFAULT_TEMPLATES_CATALOG.find((t) => t.id === tplId)
    || DEFAULT_TEMPLATES_CATALOG.find((t) => t.id === 'nota_libre');
  const override = (Array.isArray(templatesCfg) ? templatesCfg : []).find((t) => t && t.id === base.id);
  if (!override) return base;
  return {
    ...base,
    icono: override.icono || base.icono,
    nombre: override.nombre || base.nombre,
    estado_vida: override.estado_vida || base.estado_vida
  };
}

/**
 * Fusiona un catálogo base de factores con etiquetas añadidas por el usuario.
 * @param {string} catalogKey
 * @param {object} [customCatalog]
 * @returns {Record<string, string[]>}
 */
export function mergeFactorCatalog(catalogKey, customCatalog = {}) {
  const base = DEFAULT_FACTOR_CATALOGS[catalogKey] || {};
  const extraStore = catalogKey === 'laboral'
    ? (customCatalog?.labTags || {})
    : (customCatalog?.templateTags?.[catalogKey] || {});
  const merged = {};
  for (const fam of Object.keys(base)) {
    merged[fam] = [...new Set([...base[fam], ...(extraStore[fam] || [])])];
  }
  return merged;
}

/**
 * Fusiona los 4 cuadrantes Russell/GEW base con emociones personalizadas.
 * @param {object} [customCatalog]
 * @returns {Record<string, { label: string, items: string[] }>}
 */
export function mergeEmotionCatalog(customCatalog = {}) {
  const custom = customCatalog?.emotions || {};
  const result = {};
  for (const [quad, meta] of Object.entries(DEFAULT_EMOTIONS)) {
    result[quad] = { label: meta.label, items: [...new Set([...meta.items, ...(custom[quad] || [])])] };
  }
  return result;
}
