/**
 * js/catalogs/axes-tags.js — Metadatos de 4 capas ortogonales y matriz de chips
 * PROHIBIDO tocar el DOM desde este módulo.
 */

export const EJE_1_META = Object.freeze({
  foco: Object.freeze({
    id: 'foco',
    label: '🎯 Foco',
    shortLabel: 'Foco',
    icon: '🎯',
    tokenVar: '--eje-foco',
    desc: 'Proyectos, estudio, programación y construcción deliberada.'
  }),
  gestion: Object.freeze({
    id: 'gestion',
    label: '🔧 Gestión',
    shortLabel: 'Gestión',
    icon: '🔧',
    tokenVar: '--eje-gestion',
    desc: 'Coche, hogar, papeleo, recados, correos y compras.'
  }),
  cuidado: Object.freeze({
    id: 'cuidado',
    label: '💪 Cuidado',
    shortLabel: 'Cuidado',
    icon: '💪',
    tokenVar: '--eje-cuidado',
    desc: 'Deporte, paseo activo, salud e higiene mental.'
  }),
  ocio: Object.freeze({
    id: 'ocio',
    label: '🎮 Ocio',
    shortLabel: 'Ocio',
    icon: '🎮',
    tokenVar: '--eje-ocio',
    desc: 'Disfrute activo de alta energía (juegos, simracing, salir, cine atento).'
  }),
  descanso: Object.freeze({
    id: 'descanso',
    label: '🛋️ Descanso',
    shortLabel: 'Descanso',
    icon: '🛋️',
    tokenVar: '--eje-descanso',
    desc: 'Reposo pasivo elegido conscientemente (siesta, sofá, música tumbado).'
  }),
  deriva: Object.freeze({
    id: 'deriva',
    label: '🌀 Deriva',
    shortLabel: 'Deriva',
    icon: '🌀',
    tokenVar: '--eje-deriva',
    desc: 'Tiempo fugado sin intención o exceso involuntario tras vencimiento.'
  })
});

export const EJE_2_META = Object.freeze({
  solo: Object.freeze({ id: 'solo', label: 'Solo', icon: '🧍' }),
  familia: Object.freeze({ id: 'familia', label: 'Familia', icon: '🏠' }),
  amigos: Object.freeze({ id: 'amigos', label: 'Amigos', icon: '🤝' }),
  conocidos: Object.freeze({ id: 'conocidos', label: 'Conocidos', icon: '👋' })
});

export const COACTIVIDAD_META = Object.freeze({
  trabajo_movil: Object.freeze({ id: 'trabajo_movil', label: 'Trabajo móvil', icon: '📱' }),
  comunicacion: Object.freeze({ id: 'comunicacion', label: 'Comunicación', icon: '📞' }),
  audio_fondo: Object.freeze({ id: 'audio_fondo', label: 'Audio fondo', icon: '🎧' }),
  video: Object.freeze({ id: 'video', label: 'Video', icon: '▶️' }),
  feed_scroll: Object.freeze({ id: 'feed_scroll', label: 'Feed / Scroll', icon: '📜' }),
  dispersion: Object.freeze({ id: 'dispersion', label: 'Dispersión', icon: '⚡' })
});

export const OBJECT_TAGS_MATRIX = Object.freeze({
  foco: Object.freeze({
    _base: Object.freeze(['cutplanner', 'programacion', 'estudio', 'escritura', 'arquitectura']),
    amigos: Object.freeze(['portatil-cochera', 'coworking', 'revision-conjunta']),
    familia: Object.freeze(['planificacion-familiar', 'portatil-casa'])
  }),
  gestion: Object.freeze({
    _base: Object.freeze(['coche', 'hogar', 'papeleo', 'compras', 'correos', 'recados']),
    amigos: Object.freeze(['coche-con-amigo', 'ayuda-tecnica', 'recado-compartido']),
    familia: Object.freeze(['recados-familia', 'gestion-casa', 'acompanar'])
  }),
  cuidado: Object.freeze({
    _base: Object.freeze(['deporte', 'paseo', 'estiramientos', 'descanso-activo', 'salud', 'meditacion']),
    familia: Object.freeze(['paseo-familia', 'deporte-familia']),
    amigos: Object.freeze(['entrenar-juntos', 'ruta-paseo'])
  }),
  ocio: Object.freeze({
    _base: Object.freeze(['cine', 'lectura', 'hobbies']),
    solo: Object.freeze(['videojuegos', 'simracing', 'musica-activa']),
    amigos: Object.freeze(['cochera', 'cine', 'salir', 'cena', 'juegos', 'motor']),
    familia: Object.freeze(['comida-familiar', 'pelicula', 'sobremesa', 'visita']),
    conocidos: Object.freeze(['evento', 'charla', 'cafe'])
  }),
  descanso: Object.freeze({
    _base: Object.freeze(['sofa', 'siesta', 'musica-tumbado', 'desconexion', 'serie-ligera']),
    familia: Object.freeze(['sofa-casa', 'sobremesa-tranquila']),
    amigos: Object.freeze(['descanso-cochera'])
  }),
  deriva: Object.freeze({
    _base: Object.freeze(['instagram', 'youtube', 'scroll-inercia', 'exceso-tope', 'noticias']),
    solo: Object.freeze(['cama-movil', 'sofa-scroll'])
  })
});

/**
 * Devuelve chips contextuales sin duplicados según el cruce eje_1_intencion × eje_2_compania.
 * @param {string} eje1
 * @param {string} [eje2]
 * @returns {string[]}
 */
export function getSuggestedObjectTags(eje1, eje2 = 'solo') {
  const bucket = OBJECT_TAGS_MATRIX[eje1];
  if (!bucket) return [];
  const specific = bucket[eje2] || [];
  const base = bucket._base || [];
  return [...new Set([...specific, ...base])];
}
