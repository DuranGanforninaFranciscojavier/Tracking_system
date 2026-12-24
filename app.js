(() => {
  'use strict';

  // ---------- Storage Keys (preserva compatibilidad con v1) ----------
  const STORAGE_PREFIX = 'p016_day_';
  const CFG_KEY = 'p016_sync_cfg';
  const CATALOG_KEY = 'p016_custom_catalog';
  const QUEUE_KEY = 'p016_sync_queue';
  const HABITS_CFG_KEY = 'p016_habits_cfg_v2';
  const TASKS_CACHE_KEY = 'p016_tasks_cache_v2';
  const TASKS_QUEUE_KEY = 'p016_tasks_queue_v2';
  const APPEARANCE_KEY = 'p016_appearance_v2';
  const TEMPLATES_CFG_KEY = 'p016_templates_cfg_v23';

  const FONT_FAMILIES = {
    system: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    hyperlegible: '"Atkinson Hyperlegible", Verdana, Geneva, sans-serif',
    rounded: '"Nunito", "Segoe UI", Roboto, sans-serif',
    serif: '"Literata", Georgia, "Times New Roman", serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  };
  const VALID_FONT_SIZES = ['16', '17.5', '19', '20.5'];

  // ---------- Constants & Catalogs ----------
  const LEGACY_MODE_MAP = {
    escritorio: 'foco',
    recados: 'gestion',
    social: 'social',
    sofa: 'descanso'
  };

  const CAT_LABELS = {
    foco: '🎯 Foco ★',
    gestion: '🔧 Gestión',
    social: '👥 Social',
    descanso: '🛋️ Descanso',
    cuidado: '💪 Cuidado'
  };

  const CAT_COLORS = {
    foco: 'seg-foco',
    gestion: 'seg-gestion',
    social: 'seg-social',
    descanso: 'seg-descanso',
    cuidado: 'seg-cuidado'
  };

  const BLOQUE_BADGES = {
    manana: '🌅 Mañana',
    trabajo: '💼 Trabajo',
    sobremesa: '🍽️ Sobremesa',
    tarde: '🌤️ Tarde',
    noche: '🌙 Noche'
  };

  const HABIT_ICONS = {
    ducha: '🚿',
    comer_sin_movil: '📵',
    deporte: '🏋️',
    meditacion: '🧘',
    fregar_platos: '🍽️',
    tender_ropa: '👕',
    recoger_cocina: '🧹',
    ponerme_al_dia: '📋',
    diario_reflexion: '📓',
    lectura_estudio: '📖',
    sin_pantallas_cama: '🌙',
    arranque_limpio_1705: '⚡',
    luz_matutina: '☀️',
    alimentacion_kefir: '🥛',
    hora_objetivo_sueno: '🛏️'
  };

  function getHabitIcon(habit) {
    return (habit && (habit.icono || habit.meta_schema?.icono || HABIT_ICONS[habit.id])) || '🌱';
  }

  const COACT_SVG = {
    video: '<svg class="coact-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="4.5" fill="#FF0033"/><path d="M10 8.5L16.5 12L10 15.5V8.5Z" fill="#fff"/></svg>',
    comunicacion: '<svg class="coact-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#25D366"/><path d="M16.2 14.3c-.2-.1-1.3-.6-1.5-.7s-.3-.1-.5.1-.6.7-.7.9-.3.2-.5.1a6.4 6.4 0 0 1-1.9-1.2 7.2 7.2 0 0 1-1.3-1.6c-.1-.2 0-.4.1-.5l.4-.4.2-.4c.1-.2 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.4.1-.6.3a2.6 2.6 0 0 0-.8 1.9c0 1.1.8 2.2.9 2.3s1.6 2.5 4 3.4c1.4.5 2 .6 2.7.5.4-.1 1.3-.5 1.5-1s.2-.9.1-1-.2-.2-.4-.3z" fill="#fff"/></svg>'
  };

  const COACTIVITIES = [
    { id: 'trabajo_movil', label: '📱 Trabajo móvil', text: 'Trabajo móvil' },
    { id: 'comunicacion', label: '📞 Comunicación', text: 'Comunicación', svg: COACT_SVG.comunicacion },
    { id: 'audio', label: '🎧 Audio', text: 'Audio' },
    { id: 'video', label: '▶️ Video', text: 'Video', svg: COACT_SVG.video },
    { id: 'feed', label: '📜 Feed/Scroll', text: 'Feed/Scroll' },
    { id: 'noticias', label: '📰 Noticias', text: 'Noticias' }
  ];

  const COACT_MAP = Object.fromEntries(COACTIVITIES.map((c) => [c.id, c.label]));

  function getCoactChipHtml(c) {
    if (c.svg) return `${c.svg}<span>${escapeHtml(c.text)}</span>`;
    return escapeHtml(c.label);
  }

  const HABIT_GROUPS = [
    { id: 'cuidado', label: '💪 Cuidado' },
    { id: 'gestion', label: '🔧 Gestión' },
    { id: 'foco', label: '🎯 Foco' }
  ];

  const PURITY_LABELS = {
    limpio: '🟢 Limpio',
    con_deriva: '🟡 Con deriva',
    deriva_total: '🔴 Deriva total'
  };

  const INTENCION_OPTIONS = [
    { value: '', label: '🧭 Intención (auto)' },
    { value: 'producir', label: '⚙️ Producir' },
    { value: 'aprender_informarse', label: '📚 Aprender / Informarse' },
    { value: 'ocio_elegido', label: '🎮 Ocio elegido' },
    { value: 'deriva', label: '🌀 Deriva' }
  ];

  const FRANJA_ORDER = {
    manana: 1,
    sobremesa: 2,
    tarde: 3,
    noche: 4,
    todo_el_dia: 5
  };

  const FRANJA_LABELS = {
    manana: '🌅 Mañana',
    sobremesa: '🍽️ Sobremesa',
    tarde: '🌤️ Tarde',
    noche: '🌙 Noche',
    todo_el_dia: '🕒 Todo el día'
  };

  const DEFAULT_LAB_TAGS = {
    'Ejecución técnica': [
      'imprevisto-tecnico', 'fallo-medida', 'falta-material', 'fallo-herramienta',
      'error-propio', 'remate-pesado', 'ejecucion-limpia', 'problema-resuelto', 'aprendizaje'
    ],
    'Coordinación y personas': [
      'mala-coordinacion', 'espera-terceros', 'cambio-planes', 'cliente-dificil',
      'tension-entorno', 'presion-plazos', 'buen-ambiente', 'cliente-satisfecho', 'autonomia-alta'
    ],
    'Cuerpo y entorno': [
      'desgaste-fisico', 'clima-adverso', 'jornada-larga', 'desplazamiento-largo',
      'molestia-fisica', 'ritmo-fluido', 'jornada-ligera'
    ],
    'Operación mental': [
      'bloqueo', 'dispersion', 'tedio', 'sobrecarga', 'foco-alto', 'flujo'
    ]
  };

  const DEFAULT_FACTOR_CATALOGS = {
    laboral: DEFAULT_LAB_TAGS,
    friccion: {
      'Ámbito y origen': ['familia', 'pareja-entorno', 'amigos', 'trabajo-externo', 'hogar-convivencia', 'imprevisto'],
      'Detonante y estado': ['malentendido', 'cansancio-previo', 'hambre-sueno', 'interrupcion', 'exigencia-externa', 'prisa'],
      'Respuesta': ['reaccion-impulsiva', 'rumiacion', 'puse-limite', 'escucha-calma', 'resuelto', 'arrastre']
    },
    satisfaccion: {
      'Fuente': ['avance-proyecto', 'conexion-personal', 'autocuidado', 'tarea-cerrada', 'claridad-mental', 'tiempo-calidad', 'aprendizaje']
    },
    bloqueo: {
      'Causa': ['tarea-ambigua', 'cansancio', 'distraccion-movil', 'perfeccionismo', 'sobrecarga', 'falta-energia']
    }
  };

  const DEFAULT_TEMPLATES_CATALOG = [
    // Carril propuesto (1 al día)
    {
      id: 'cierre_laboral',
      icono: '💼',
      nombre: 'Cierre Laboral',
      nombre_largo: 'Cierre Laboral',
      rol: 'propuesto',
      cardinalidad: 'unica_dia',
      alcance: 'sintesis',
      ventana_tipo: 'jornada_laboral',
      cadencia: 'laborables',
      estado_vida: 'activo',
      pin_cls: 'pin-amber',
      sliders: [
        { key: 'balance', label: '⚖️ Balance emocional de jornada', min: -10, max: 10, bipolar: true, leftLabel: '-10 · Muy negativo', midLabel: '0 · Neutro', rightLabel: '+10 · Muy positivo' },
        { key: 'desgaste', label: '🔻 Desgaste físico / mental', min: 0, max: 10, bipolar: false, color: 'var(--red)', leftLabel: '0 · Ligero', rightLabel: '10 · Agotador' }
      ],
      factores_catalogo: 'laboral',
      factores_label: '🏷️ Factores objetivos (máx. 4)',
      positivo: true,
      positivo_label: '✨ Positivo verificable (1 línea · opcional)',
      positivo_placeholder: 'Algo concreto que salió bien hoy para cortar arrastre...',
      texto_modo: 'off',
      emociones: false
    },
    {
      id: 'recepcion_hogar',
      icono: '❤️',
      nombre: 'Recepción del hogar',
      nombre_largo: 'Recepción del hogar',
      rol: 'propuesto',
      cardinalidad: 'unica_dia',
      alcance: 'instante',
      ventana_tipo: 'ninguna',
      cadencia: 'diario',
      estado_vida: 'activo',
      pin_cls: 'pin-green',
      sliders: [
        { key: 'clima', label: '❤️ Recepción del hogar', min: -10, max: 10, bipolar: true, leftLabel: '-10 · Sobrecargada', midLabel: '0 · Neutra/ausente', rightLabel: '+10 · Cálida' }
      ],
      factores_catalogo: null,
      positivo: false,
      texto_modo: '1_linea',
      texto_label: '📝 Matiz al llegar (opcional)',
      texto_placeholder: 'Sensación o contexto breve al cruzar la puerta...',
      emociones: true
    },
    {
      id: 'cierre_nocturno',
      icono: '🌙',
      nombre: 'Cierre nocturno',
      nombre_largo: 'Cierre nocturno',
      rol: 'propuesto',
      cardinalidad: 'unica_dia',
      alcance: 'mixto',
      ventana_tipo: 'dia_completo',
      cadencia: 'diario',
      estado_vida: 'activo',
      pin_cls: 'pin-blue',
      sliders: [
        { key: 'percepcion_dia', label: '🌙 Percepción global del día (síntesis)', min: -10, max: 10, bipolar: true, leftLabel: '-10 · Difícil', midLabel: '0 · Neutro', rightLabel: '+10 · Gran día' },
        { key: 'sensacion_acostarse', label: '🛏️ Sensación ahora al acostarme', min: -10, max: 10, bipolar: true, leftLabel: '-10 · Cargado', midLabel: '0 · Neutro', rightLabel: '+10 · En paz' }
      ],
      factores_catalogo: null,
      positivo: false,
      texto_modo: 'libre',
      texto_label: '📝 Reflexión de cierre (opcional)',
      texto_placeholder: 'Con qué lectura o sensación cierras el día...',
      emociones: true
    },
    // Carril libre (barra superior de ✍️ + Nota)
    {
      id: 'nota_libre',
      icono: '✍️',
      nombre: 'Libre',
      nombre_largo: 'Nota libre',
      rol: 'libre',
      cardinalidad: 'multiple',
      alcance: 'instante',
      ventana_tipo: 'ninguna',
      estado_vida: 'activo',
      fija: true,
      pin_cls: 'pin-purple',
      sliders: [
        { key: 'valencia', label: '⚖️ Valencia emocional (opcional)', min: -10, max: 10, bipolar: true, leftLabel: '😞 -10', midLabel: '😐 0', rightLabel: '😊 +10' }
      ],
      factores_catalogo: null,
      positivo: false,
      texto_modo: 'libre',
      texto_label: '📝 Nota en crudo',
      texto_placeholder: 'Pensamiento, sensación, idea o descarga rápida sin filtro...',
      emociones: true
    },
    {
      id: 'friccion',
      icono: '⚡',
      nombre: 'Fricción',
      nombre_largo: 'Fricción / Discusión',
      rol: 'libre',
      cardinalidad: 'multiple',
      alcance: 'instante',
      ventana_tipo: 'ninguna',
      estado_vida: 'activo',
      pin_cls: 'pin-red',
      sliders: [
        { key: 'intensidad', label: '🔥 Intensidad del roce / carga', min: 0, max: 10, bipolar: false, color: 'var(--red)', leftLabel: '0 · Leve', rightLabel: '10 · Muy intensa' },
        { key: 'valencia', label: '⚖️ Valencia emocional', min: -10, max: 10, bipolar: true, leftLabel: '😞 -10', midLabel: '😐 0', rightLabel: '😊 +10' }
      ],
      factores_catalogo: 'friccion',
      factores_label: '🏷️ Ámbito, detonante y respuesta (máx. 4)',
      positivo: false,
      texto_modo: 'libre',
      texto_label: '📝 Qué ocurrió / detonante',
      texto_placeholder: 'Qué pasó, qué lo detonó y cómo respondiste...',
      emociones: true
    },
    {
      id: 'satisfaccion',
      icono: '✨',
      nombre: 'Satisfacción',
      nombre_largo: 'Satisfacción / Logro',
      rol: 'libre',
      cardinalidad: 'multiple',
      alcance: 'instante',
      ventana_tipo: 'ninguna',
      estado_vida: 'activo',
      pin_cls: 'pin-accent',
      sliders: [
        { key: 'valencia', label: '✨ Nivel de satisfacción / plenitud', min: 0, max: 10, bipolar: false, color: 'var(--accent)', leftLabel: '0 · Suave', rightLabel: '10 · Plena' }
      ],
      factores_catalogo: 'satisfaccion',
      factores_label: '🏷️ Fuente de satisfacción (máx. 4)',
      positivo: false,
      texto_modo: 'libre',
      texto_label: '📝 Qué salió bien',
      texto_placeholder: 'Momento, avance o sensación positiva que quieres fijar...',
      emociones: true
    },
    {
      id: 'bloqueo',
      icono: '🧱',
      nombre: 'Bloqueo',
      nombre_largo: 'Bloqueo / Resistencia',
      rol: 'libre',
      cardinalidad: 'multiple',
      alcance: 'instante',
      ventana_tipo: 'ninguna',
      estado_vida: 'sugerencia',
      pin_cls: 'pin-amber',
      sliders: [
        { key: 'intensidad', label: '🧱 Fricción para arrancar', min: 0, max: 10, bipolar: false, color: 'var(--amber)', leftLabel: '0 · Ligera', rightLabel: '10 · Bloqueo total' }
      ],
      factores_catalogo: 'bloqueo',
      factores_label: '🏷️ Posible causa (máx. 4)',
      positivo: false,
      texto_modo: 'libre',
      texto_label: '📝 Atasco y micro-paso',
      texto_placeholder: '¿Dónde está el bloqueo y cuál sería un paso de 2 minutos?...',
      emociones: true
    },
    {
      id: 'idea_captura',
      icono: '💡',
      nombre: 'Idea',
      nombre_largo: 'Idea / Reflexión',
      rol: 'libre',
      cardinalidad: 'multiple',
      alcance: 'instante',
      ventana_tipo: 'ninguna',
      estado_vida: 'sugerencia',
      pin_cls: 'pin-blue',
      sliders: [],
      factores_catalogo: null,
      positivo: false,
      texto_modo: 'libre',
      texto_label: '💡 Idea o reflexión',
      texto_placeholder: 'Idea, diseño o nota rápida sin valoración emocional...',
      emociones: false
    }
  ];

  const BLOCK_SYNTHESIS_TEMPLATE = {
    id: 'sintesis_bloque',
    icono: '📊',
    nombre: 'Síntesis de bloque',
    nombre_largo: 'Síntesis de bloque',
    rol: 'sintesis_bloque',
    cardinalidad: 'unica_bloque',
    alcance: 'sintesis',
    ventana_tipo: 'bloque_tiempo',
    pin_cls: 'pin-accent',
    sliders: [
      { key: 'balance', label: '⚖️ Balance del bloque', min: -10, max: 10, bipolar: true, leftLabel: '-10 · Frustrante', midLabel: '0 · Neutro', rightLabel: '+10 · Muy valioso' },
      { key: 'presencia', label: '⚡ Presencia / aprovechamiento', min: 0, max: 10, bipolar: false, color: 'var(--accent)', leftLabel: '0 · Disperso', rightLabel: '10 · Pleno' }
    ],
    factores_catalogo: null,
    positivo: false,
    texto_modo: '1_linea',
    texto_label: '📝 Síntesis rápida del tramo (opcional)',
    texto_placeholder: 'Qué tal fue este tramo en retrospectiva...',
    emociones: true
  };

  const DEFAULT_EMOTIONS = {
    pos_alta: { label: '⚡ Pos + Alta energía', items: ['entusiasmo', 'alegria', 'interes-foco'] },
    pos_baja: { label: '🌿 Pos + Baja energía', items: ['calma', 'alivio', 'satisfaccion'] },
    neg_alta: { label: '🔥 Neg + Alta energía', items: ['ansiedad', 'frustracion', 'enfado'] },
    neg_baja: { label: '🌧️ Neg + Baja energía', items: ['apatia', 'agotamiento', 'tristeza'] }
  };

  const EMOTION_ICONS = {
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
  };

  function getEmotionLabel(em) {
    return `${EMOTION_ICONS[em] || '💭'} ${em}`;
  }

  const DEFAULT_HABITS_CATALOG = [
    {
      id: 'ducha',
      nombre: 'Ducha',
      tipo: 'con_datos',
      grupo: 'cuidado',
      vinculable: false,
      estado_vida: 'activo',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'sobremesa',
      categoria_default: '',
      micro_victoria: true,
      meta_schema: {
        momento: ['antes_comer', 'tarde_noche', 'sin_ducha'],
        porcentaje: true,
        porcentaje_label: '% fría'
      }
    },
    {
      id: 'comer_sin_movil',
      nombre: 'Comer sin móvil',
      tipo: 'restriccion',
      grupo: 'foco',
      vinculable: false,
      estado_vida: 'activo',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'sobremesa',
      categoria_default: '',
      micro_victoria: true,
      meta_schema: {}
    },
    {
      id: 'deporte',
      nombre: 'Deporte / Entreno',
      tipo: 'con_datos',
      grupo: 'cuidado',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'semanal_n',
      semanal_n: 3,
      franja: 'tarde',
      categoria_default: 'cuidado',
      micro_victoria: true,
      meta_schema: {
        opciones: ['fuerza', 'cardio', 'movilidad'],
        minutos: true,
        intensidad: true
      }
    },
    {
      id: 'meditacion',
      nombre: 'Meditación / Respiración',
      tipo: 'con_datos',
      grupo: 'cuidado',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'noche',
      categoria_default: 'cuidado',
      micro_victoria: true,
      meta_schema: {
        minutos: true
      }
    },
    {
      id: 'fregar_platos',
      nombre: 'Fregar platos',
      tipo: 'accion',
      grupo: 'gestion',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'sobremesa',
      categoria_default: 'gestion',
      micro_victoria: false,
      meta_schema: {}
    },
    {
      id: 'tender_ropa',
      nombre: 'Tender ropa',
      tipo: 'accion',
      grupo: 'gestion',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'semanal_n',
      semanal_n: 2,
      franja: 'tarde',
      categoria_default: 'gestion',
      micro_victoria: false,
      meta_schema: {}
    },
    {
      id: 'recoger_cocina',
      nombre: 'Recoger cocina / orden',
      tipo: 'accion',
      grupo: 'gestion',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'noche',
      categoria_default: 'gestion',
      micro_victoria: false,
      meta_schema: {}
    },
    {
      id: 'ponerme_al_dia',
      nombre: 'Ponerme al día',
      tipo: 'accion',
      grupo: 'gestion',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'laborables',
      semanal_n: 0,
      franja: 'tarde',
      categoria_default: 'gestion',
      micro_victoria: true,
      meta_schema: {}
    },
    {
      id: 'diario_reflexion',
      nombre: 'Diario / Reflexión',
      tipo: 'accion',
      grupo: 'foco',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'noche',
      categoria_default: '',
      micro_victoria: true,
      meta_schema: {}
    },
    {
      id: 'lectura_estudio',
      nombre: 'Lectura / Estudio técnico',
      tipo: 'con_datos',
      grupo: 'foco',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'tarde',
      categoria_default: 'foco',
      micro_victoria: true,
      meta_schema: {
        minutos: true
      }
    },
    {
      id: 'sin_pantallas_cama',
      nombre: 'Sin pantallas en la cama',
      tipo: 'restriccion',
      grupo: 'cuidado',
      vinculable: false,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'noche',
      categoria_default: '',
      micro_victoria: true,
      meta_schema: {}
    },
    {
      id: 'arranque_limpio_1705',
      nombre: 'Arranque limpio 17:05',
      tipo: 'restriccion',
      grupo: 'foco',
      vinculable: false,
      estado_vida: 'sugerencia',
      cadencia: 'laborables',
      semanal_n: 0,
      franja: 'sobremesa',
      categoria_default: '',
      micro_victoria: true,
      meta_schema: {}
    },
    {
      id: 'luz_matutina',
      nombre: 'Luz matutina',
      tipo: 'con_datos',
      grupo: 'cuidado',
      vinculable: true,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'manana',
      categoria_default: 'cuidado',
      micro_victoria: false,
      meta_schema: {
        minutos: true
      }
    },
    {
      id: 'alimentacion_kefir',
      nombre: 'Alimentación cuidada / kéfir',
      tipo: 'accion',
      grupo: 'cuidado',
      vinculable: false,
      estado_vida: 'sugerencia',
      cadencia: 'diario',
      semanal_n: 0,
      franja: 'todo_el_dia',
      categoria_default: '',
      micro_victoria: false,
      meta_schema: {}
    },
    {
      id: 'hora_objetivo_sueno',
      nombre: 'Acostarse antes de 00:00',
      tipo: 'restriccion',
      grupo: 'cuidado',
      vinculable: false,
      estado_vida: 'sugerencia',
      cadencia: 'laborables',
      semanal_n: 0,
      franja: 'noche',
      categoria_default: '',
      micro_victoria: true,
      meta_schema: {}
    }
  ];

  const DEFAULT_HABIT_MAP = Object.fromEntries(DEFAULT_HABITS_CATALOG.map((h) => [h.id, h]));

  function getHabitGroup(h) {
    if (!h) return 'cuidado';
    const g = h.grupo || h.meta_schema?.grupo || DEFAULT_HABIT_MAP[h.id]?.grupo;
    if (g === 'cuidado' || g === 'gestion' || g === 'foco') return g;
    if (h.categoria_default === 'gestion') return 'gestion';
    if (h.categoria_default === 'foco') return 'foco';
    return 'cuidado';
  }

  function isHabitLinkable(h) {
    if (!h || h.tipo === 'restriccion') return false;
    if (h.vinculable === false) return false;
    const def = DEFAULT_HABIT_MAP[h.id];
    if (def && def.vinculable === false) return false;
    if (['ducha', 'comer_sin_movil', 'alimentacion_kefir'].includes(h.id)) return false;
    return true;
  }

  // Eje visual base de tramos de tarde: 14:00 (840) a 04:00 siguiente (1680)
  const TRAMO_MIN = 14 * 60;
  const TRAMO_MAX = 28 * 60;
  // Eje lógico completo de 24h: 05:00 (300) a 05:00 siguiente (1740)
  const SUENO_FULL_MIN = 5 * 60;
  const SUENO_FULL_MAX = 29 * 60;
  const SUENO_ZOOM_LAB = { min: 21 * 60 + 30, max: 25 * 60, label: 'Zoom laborable (21:30–01:00)' };
  const SUENO_ZOOM_FINDE = { min: 22 * 60, max: 28 * 60 + 30, label: 'Zoom finde (22:00–04:30)' };

  // ---------- Runtime State ----------
  let currentDiaLogico = computeDiaLogico(new Date());
  let currentTab = 'vivo';
  let state = null;
  let habitsCfg = loadHabitsCfg();
  let templatesCfg = loadTemplatesCfg();
  let tasksCache = loadTasksCache();
  let customCatalog = loadCustomCatalog();
  let syncCfg = loadSyncCfg();
  let appearance = loadAppearance();
  let suenoFull24h = false;
  let activeTechTab = 'json';
  let activeCheckinPanel = null;
  let expandAllCheckins = false;
  let showAllCompatibleHabits = false;
  let regDraft = {
    id: null,
    plantilla_id: 'nota_libre',
    rol: 'libre',
    bloque_tiempo_id: null,
    bloque: inferBloque(new Date()),
    timestamp_iso: null,
    metricas: {},
    emociones: [],
    factores: [],
    texto: '',
    positivo: ''
  };
  let autoSyncTimer = null;
  let liveTimer = null;
  const expandedHabitMeta = new Set();

  // ---------- Utilities ----------
  function pad2(n) { return String(n).padStart(2, '0'); }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function computeDiaLogico(date) {
    const d = new Date(date.getTime());
    if (d.getHours() < 5) d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function shiftDiaLogico(diaStr, deltaDays) {
    const [y, m, d] = diaStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays, 12, 0, 0);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function isWeekendDia(diaStr) {
    const [y, m, d] = diaStr.split('-').map(Number);
    const dow = new Date(y, m - 1, d, 12, 0, 0).getDay();
    return dow === 0 || dow === 6;
  }

  function inferBloque(date) {
    const mins = date.getHours() * 60 + date.getMinutes();
    if (mins >= 300 && mins < 480) return 'manana';
    if (mins >= 480 && mins < 960) return 'trabajo';
    if (mins >= 960 && mins < 1065) return 'sobremesa';
    if (mins >= 1065 && mins < 1290) return 'tarde';
    return 'noche';
  }

  function minsToHHMM(totalMins) {
    const m = ((Math.round(totalMins) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  }

  function hhmmToLogicalMins(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    let total = h * 60 + m;
    if (total < 300) total += 1440;
    return total;
  }

  function nowLogicalMins() {
    const d = new Date();
    let m = d.getHours() * 60 + d.getMinutes();
    if (m < 300) m += 1440;
    return m;
  }

  function formatSigned(num) {
    const n = Number(num);
    return (n > 0 ? '+' : '') + n.toFixed(2);
  }

  function normalizeSlug(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s_-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function getWeekRangeDays(diaStr) {
    const [y, m, d] = diaStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    const dow = dt.getDay() === 0 ? 7 : dt.getDay(); // Mon=1..Sun=7
    const monday = new Date(dt);
    monday.setDate(dt.getDate() - (dow - 1));
    const days = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      days.push(`${cur.getFullYear()}-${pad2(cur.getMonth() + 1)}-${pad2(cur.getDate())}`);
    }
    return days;
  }

  // ---------- Template & Record Helpers ----------
  function getTemplateById(tplId) {
    if (tplId === 'sintesis_bloque') return BLOCK_SYNTHESIS_TEMPLATE;
    return templatesCfg.find((t) => t.id === tplId)
      || DEFAULT_TEMPLATES_CATALOG.find((t) => t.id === tplId)
      || DEFAULT_TEMPLATES_CATALOG.find((t) => t.id === 'nota_libre');
  }

  function isTplActive(tplId) {
    const t = getTemplateById(tplId);
    return Boolean(t && t.estado_vida === 'activo');
  }

  function getProposedRecord(day, plantillaId) {
    if (!day || !Array.isArray(day.registros_emocionales)) return null;
    return day.registros_emocionales.find((r) => r.plantilla_id === plantillaId) || null;
  }

  function isRecordComplete(rec) {
    if (!rec) return false;
    const m = rec.metricas || {};
    const hasNum = (k) => m[k] !== null && m[k] !== undefined && !Number.isNaN(Number(m[k]));
    if (rec.plantilla_id === 'cierre_laboral') return hasNum('balance') && hasNum('desgaste');
    if (rec.plantilla_id === 'recepcion_hogar') return hasNum('clima');
    if (rec.plantilla_id === 'cierre_nocturno') return hasNum('percepcion_dia') || hasNum('sensacion_acostarse');
    return Object.values(m).some((v) => v !== null && v !== undefined && v !== '')
      || (Array.isArray(rec.emociones) && rec.emociones.length > 0)
      || (Array.isArray(rec.factores) && rec.factores.length > 0)
      || Boolean(String(rec.texto || '').trim())
      || Boolean(String(rec.positivo || '').trim());
  }

  function formatHoursMins(mins) {
    const total = Math.max(0, Math.round(Number(mins || 0)));
    const h = Math.floor(total / 60);
    const m = total % 60;
    return `${h}h ${pad2(m)}m`;
  }

  function computeSleepDurationMins(day) {
    if (!day?.checkins?.despertar) return null;
    const prevDia = shiftDiaLogico(day.dia_logico, -1);
    let prevBed = null;
    try {
      const rawPrev = localStorage.getItem(STORAGE_PREFIX + prevDia);
      if (rawPrev) {
        const parsedPrev = JSON.parse(rawPrev);
        if (parsedPrev?.sobremesa_tarde?.hora_acostarse_min !== null && parsedPrev?.sobremesa_tarde?.hora_acostarse_min !== undefined) {
          prevBed = Number(parsedPrev.sobremesa_tarde.hora_acostarse_min);
        }
      }
    } catch {}
    if (prevBed === null || Number.isNaN(prevBed)) return null;

    const parts = String(day.checkins.despertar).split(':').map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
    let wakeM = parts[0] * 60 + parts[1];
    if (wakeM < 300) wakeM += 1440;
    const diff = (wakeM + 1440) - prevBed;
    if (diff < 60 || diff > 960) return null;
    return {
      mins: Math.round(diff),
      prevBedHHMM: minsToHHMM(prevBed),
      wakeHHMM: day.checkins.despertar
    };
  }

  // ---------- Storage & v1/v2.2 -> v2.3 Migration ----------
  function createEmptyDay(diaStr) {
    return {
      schema_version: 2.3,
      dia_logico: diaStr,
      tipo_dia: isWeekendDia(diaStr) ? 'finde_festivo' : 'laborable',
      dia_atipico: false,
      updated_at: new Date().toISOString(),
      checkins: {
        despertar: null,
        llegada: null,
        comer: null,
        ducha: null,
        active_mode: null
      },
      laboral: {
        balance: null,
        desgaste: null,
        factores: [],
        positivo: ''
      },
      sobremesa_tarde: {
        recepcion_hogar: null,
        ducha: null,
        tramos: [],
        trabajo_movil: null,
        hora_acostarse_min: null
      },
      bloques_tiempo: [],
      registros_habito: {},
      registros_emocionales: [],
      coactividades_globales: {},
      expresiones: []
    };
  }

  function normalizeRegistroEmocional(rawReg) {
    const tpl = getTemplateById(rawReg?.plantilla_id || 'nota_libre');
    const metricas = {};
    if (rawReg?.metricas && typeof rawReg.metricas === 'object') {
      for (const [k, v] of Object.entries(rawReg.metricas)) {
        if (v === null || v === undefined || v === '') metricas[k] = null;
        else if (!Number.isNaN(Number(v))) metricas[k] = Number(v);
      }
    }
    return {
      id: rawReg?.id || uid(),
      plantilla_id: tpl.id,
      rol: rawReg?.rol || tpl.rol,
      alcance: rawReg?.alcance || tpl.alcance,
      ventana_tipo: rawReg?.ventana_tipo || tpl.ventana_tipo || 'ninguna',
      bloque_tiempo_id: rawReg?.bloque_tiempo_id || null,
      timestamp_iso: rawReg?.timestamp_iso || new Date().toISOString(),
      bloque: rawReg?.bloque || 'tarde',
      metricas,
      emociones: Array.isArray(rawReg?.emociones) ? [...new Set(rawReg.emociones)].slice(0, 3) : [],
      factores: Array.isArray(rawReg?.factores) ? [...new Set(rawReg.factores)].slice(0, 4) : [],
      texto: String(rawReg?.texto || ''),
      positivo: String(rawReg?.positivo || '')
    };
  }

  function normalizeBlock(rawBlock, diaStr) {
    const cat = LEGACY_MODE_MAP[rawBlock.categoria || rawBlock.mode] || rawBlock.categoria || rawBlock.mode || 'gestion';
    const inicio = Math.max(SUENO_FULL_MIN, Math.min(SUENO_FULL_MAX - 5, Number(rawBlock.inicio_min ?? TRAMO_MIN)));
    const fin = Math.max(inicio + 5, Math.min(SUENO_FULL_MAX, Number(rawBlock.fin_min ?? inicio + 30)));
    const topeMin = rawBlock.limite && rawBlock.limite.tope_min !== null && rawBlock.limite.tope_min !== undefined
      ? Number(rawBlock.limite.tope_min)
      : null;
    const excesoMin = topeMin !== null ? Math.max(0, fin - Math.max(inicio, topeMin)) : 0;
    const pureza = rawBlock.calidad && rawBlock.calidad.pureza ? rawBlock.calidad.pureza : 'limpio';
    const intencion = rawBlock.calidad && rawBlock.calidad.intencion ? rawBlock.calidad.intencion : '';
    const coactividades = Array.isArray(rawBlock.coactividades) ? [...new Set(rawBlock.coactividades)] : [];
    const vinculos = Array.isArray(rawBlock.vinculos)
      ? rawBlock.vinculos.filter((v) => v && v.tipo && v.ref_id).map((v) => ({ tipo: v.tipo, ref_id: String(v.ref_id) }))
      : [];

    return {
      id: rawBlock.id || uid(),
      dia_logico: rawBlock.dia_logico || diaStr,
      inicio_min: inicio,
      fin_min: fin,
      categoria: cat,
      origen: rawBlock.origen || 'manual',
      limite: { tope_min: topeMin, exceso_min: excesoMin },
      calidad: { pureza, intencion },
      coactividades,
      vinculos
    };
  }

  function migrateDayToV2(raw, diaStr) {
    const base = createEmptyDay(diaStr);
    if (!raw || typeof raw !== 'object') return base;

    base.tipo_dia = raw.tipo_dia || base.tipo_dia;
    base.dia_atipico = Boolean(raw.dia_atipico);
    base.updated_at = raw.updated_at || base.updated_at;

    base.laboral = Object.assign(base.laboral, raw.laboral || {});
    if (!Array.isArray(base.laboral.factores)) base.laboral.factores = [];
    if (typeof base.laboral.positivo !== 'string') base.laboral.positivo = '';

    base.sobremesa_tarde = Object.assign(base.sobremesa_tarde, raw.sobremesa_tarde || {});
    if (!Array.isArray(base.sobremesa_tarde.tramos)) base.sobremesa_tarde.tramos = [];

    base.checkins = Object.assign(base.checkins, raw.checkins || {});
    if (base.checkins.despertar === undefined) base.checkins.despertar = null;
    if (base.checkins.active_mode) {
      const am = base.checkins.active_mode;
      const cat = LEGACY_MODE_MAP[am.categoria || am.mode] || am.categoria || am.mode || 'foco';
      base.checkins.active_mode = {
        mode: cat,
        categoria: cat,
        start_min: Number(am.start_min ?? nowLogicalMins()),
        start_iso: am.start_iso || new Date().toISOString(),
        tope_min: am.tope_min !== undefined ? am.tope_min : null,
        pureza: am.pureza || 'limpio',
        coactividades: Array.isArray(am.coactividades) ? [...new Set(am.coactividades)] : [],
        vinculos: Array.isArray(am.vinculos) ? am.vinculos : []
      };
    }

    base.coactividades_globales = {};
    if (raw.coactividades_globales && typeof raw.coactividades_globales === 'object') {
      COACTIVITIES.forEach((c) => {
        const v = raw.coactividades_globales[c.id];
        if (v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v))) {
          base.coactividades_globales[c.id] = Math.max(0, Math.round(Number(v)));
        }
      });
    }

    if (Array.isArray(raw.bloques_tiempo) && raw.bloques_tiempo.length) {
      base.bloques_tiempo = raw.bloques_tiempo.map((b) => normalizeBlock(b, diaStr));
    } else if (Array.isArray(raw.sobremesa_tarde?.tramos) && raw.sobremesa_tarde.tramos.length) {
      base.bloques_tiempo = raw.sobremesa_tarde.tramos.map((t) => normalizeBlock({
        id: t.id,
        dia_logico: diaStr,
        inicio_min: t.inicio_min,
        fin_min: t.fin_min,
        categoria: LEGACY_MODE_MAP[t.mode] || t.mode,
        origen: 'migrado_v1'
      }, diaStr));
    }

    base.registros_habito = {};
    if (raw.registros_habito && typeof raw.registros_habito === 'object') {
      for (const [hid, reg] of Object.entries(raw.registros_habito)) {
        if (!reg) continue;
        base.registros_habito[hid] = {
          habito_id: hid,
          estado: reg.estado || null,
          metadatos: reg.metadatos && typeof reg.metadatos === 'object' ? Object.assign({}, reg.metadatos) : {},
          bloque_id: reg.bloque_id || null
        };
      }
    }

    // Compatibilidad v1 ducha -> RegistroHabito ducha
    if (!base.registros_habito.ducha && base.sobremesa_tarde.ducha) {
      const dVal = base.sobremesa_tarde.ducha;
      base.registros_habito.ducha = {
        habito_id: 'ducha',
        estado: dVal === 'sin_ducha' ? 'fallado' : 'cumplido',
        metadatos: { momento: dVal },
        bloque_id: null
      };
    }

    if (Array.isArray(raw.registros_emocionales)) {
      base.registros_emocionales = raw.registros_emocionales.map(normalizeRegistroEmocional);
    } else {
      base.registros_emocionales = [];
      if (base.laboral.balance !== null || base.laboral.desgaste !== null || base.laboral.factores.length > 0 || base.laboral.positivo.trim()) {
        base.registros_emocionales.push(normalizeRegistroEmocional({
          plantilla_id: 'cierre_laboral',
          rol: 'propuesto',
          alcance: 'sintesis',
          ventana_tipo: 'jornada_laboral',
          bloque: 'trabajo',
          timestamp_iso: base.updated_at,
          metricas: { balance: base.laboral.balance, desgaste: base.laboral.desgaste },
          factores: [...base.laboral.factores],
          positivo: base.laboral.positivo
        }));
      }
      if (base.sobremesa_tarde.recepcion_hogar !== null && base.sobremesa_tarde.recepcion_hogar !== undefined) {
        base.registros_emocionales.push(normalizeRegistroEmocional({
          plantilla_id: 'recepcion_hogar',
          rol: 'propuesto',
          alcance: 'instante',
          ventana_tipo: 'ninguna',
          bloque: 'sobremesa',
          timestamp_iso: base.updated_at,
          metricas: { clima: Number(base.sobremesa_tarde.recepcion_hogar) }
        }));
      }
      if (Array.isArray(raw.expresiones)) {
        raw.expresiones.forEach((ex) => {
          base.registros_emocionales.push(normalizeRegistroEmocional({
            id: ex.id || uid(),
            plantilla_id: 'nota_libre',
            rol: 'libre',
            alcance: 'instante',
            ventana_tipo: 'ninguna',
            bloque: ex.bloque || 'tarde',
            timestamp_iso: ex.timestamp_iso || base.updated_at,
            metricas: { valencia: ex.valencia !== undefined && ex.valencia !== null ? Number(ex.valencia) : null },
            emociones: Array.isArray(ex.emociones) ? ex.emociones : [],
            texto: String(ex.texto || '')
          }));
        });
      }
    }

    syncLegacyMirror(base);
    return base;
  }

  function syncLegacyMirror(day) {
    day.sobremesa_tarde.tramos = day.bloques_tiempo.map((b) => ({
      id: b.id,
      mode: b.categoria,
      inicio_min: b.inicio_min,
      fin_min: b.fin_min
    }));
    const dReg = day.registros_habito.ducha;
    if (dReg && dReg.metadatos && dReg.metadatos.momento) {
      day.sobremesa_tarde.ducha = dReg.metadatos.momento;
    } else if (dReg && dReg.estado === 'fallado') {
      day.sobremesa_tarde.ducha = 'sin_ducha';
    } else if (!dReg || dReg.estado === null) {
      day.sobremesa_tarde.ducha = null;
    }

    // Espejos bidireccionales hacia campos v1/v2 desde registros_emocionales
    const labRec = getProposedRecord(day, 'cierre_laboral');
    if (labRec) {
      day.laboral = {
        balance: labRec.metricas?.balance !== undefined ? labRec.metricas.balance : null,
        desgaste: labRec.metricas?.desgaste !== undefined ? labRec.metricas.desgaste : null,
        factores: Array.isArray(labRec.factores) ? [...labRec.factores] : [],
        positivo: String(labRec.positivo || '')
      };
    } else {
      day.laboral = { balance: null, desgaste: null, factores: [], positivo: '' };
    }

    const hogarRec = getProposedRecord(day, 'recepcion_hogar');
    day.sobremesa_tarde.recepcion_hogar = hogarRec?.metricas?.clima !== undefined && hogarRec?.metricas?.clima !== null
      ? hogarRec.metricas.clima
      : null;

    day.expresiones = (day.registros_emocionales || [])
      .filter((r) => r.rol === 'libre')
      .map((r) => ({
        id: r.id,
        timestamp_iso: r.timestamp_iso,
        bloque: r.bloque,
        texto: r.texto,
        valencia: r.metricas?.valencia !== undefined && r.metricas?.valencia !== null
          ? r.metricas.valencia
          : (r.metricas?.intensidad !== undefined ? r.metricas.intensidad : null),
        emociones: Array.isArray(r.emociones) ? [...r.emociones] : []
      }));
  }

  function loadDay(diaStr) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + diaStr);
      if (!raw) return createEmptyDay(diaStr);
      return migrateDayToV2(JSON.parse(raw), diaStr);
    } catch {
      return createEmptyDay(diaStr);
    }
  }

  function saveDayLocal(markQueue = true) {
    state.updated_at = new Date().toISOString();
    syncLegacyMirror(state);
    localStorage.setItem(STORAGE_PREFIX + state.dia_logico, JSON.stringify(state));
    if (markQueue && syncCfg.url && syncCfg.token) {
      addToSyncQueue(state.dia_logico);
      scheduleAutoSync();
    }
    updateMetaIndicators();
    renderContextSlot();
    renderAccordionSummaries();
    renderAuditSummary();
    renderTechPanel();
  }

  function loadHabitsCfg() {
    try {
      const raw = localStorage.getItem(HABITS_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {}
    return DEFAULT_HABITS_CATALOG.map((h) => JSON.parse(JSON.stringify(h)));
  }

  function saveHabitsCfg(markSync = true) {
    localStorage.setItem(HABITS_CFG_KEY, JSON.stringify(habitsCfg));
    if (markSync && syncCfg.url && syncCfg.token && navigator.onLine) {
      pushHabitsCfgToDrive();
    }
  }

  function loadTemplatesCfg() {
    const savedStates = {};
    try {
      const raw = localStorage.getItem(TEMPLATES_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((p) => {
            if (p && p.id && p.estado_vida) savedStates[p.id] = p.estado_vida;
          });
        }
      }
    } catch {}
    return DEFAULT_TEMPLATES_CATALOG.map((t) => {
      const copy = JSON.parse(JSON.stringify(t));
      if (!copy.fija && savedStates[copy.id] && ['activo', 'sugerencia', 'pausado'].includes(savedStates[copy.id])) {
        copy.estado_vida = savedStates[copy.id];
      }
      return copy;
    });
  }

  function saveTemplatesCfg(markSync = true) {
    const minimal = templatesCfg.map((t) => ({ id: t.id, nombre: t.nombre_largo || t.nombre, rol: t.rol, estado_vida: t.estado_vida }));
    localStorage.setItem(TEMPLATES_CFG_KEY, JSON.stringify(minimal));
    if (markSync && syncCfg.url && syncCfg.token && navigator.onLine) {
      pushTemplatesCfgToDrive();
    }
  }

  function loadTasksCache() {
    try {
      const raw = localStorage.getItem(TASKS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  function saveTasksCache() {
    localStorage.setItem(TASKS_CACHE_KEY, JSON.stringify(tasksCache));
  }

  function getTasksQueue() {
    try { return JSON.parse(localStorage.getItem(TASKS_QUEUE_KEY) || '[]'); } catch { return []; }
  }

  function enqueueTaskMutation(mut) {
    const q = getTasksQueue();
    q.push(mut);
    localStorage.setItem(TASKS_QUEUE_KEY, JSON.stringify(q));
    if (syncCfg.url && syncCfg.token) scheduleAutoSync();
  }

  function loadCustomCatalog() {
    try {
      const raw = localStorage.getItem(CATALOG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.labTags = parsed.labTags || {};
        parsed.emotions = parsed.emotions || { pos_alta: [], pos_baja: [], neg_alta: [], neg_baja: [] };
        parsed.templateTags = parsed.templateTags || {};
        return parsed;
      }
    } catch {}
    return { labTags: {}, templateTags: {}, emotions: { pos_alta: [], pos_baja: [], neg_alta: [], neg_baja: [] } };
  }

  function saveCustomCatalog() {
    localStorage.setItem(CATALOG_KEY, JSON.stringify(customCatalog));
  }

  function loadSyncCfg() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { url: '', token: '' };
  }

  function loadAppearance() {
    try {
      const raw = localStorage.getItem(APPEARANCE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          fontSize: VALID_FONT_SIZES.includes(String(parsed.fontSize)) ? String(parsed.fontSize) : '17.5',
          fontFamily: FONT_FAMILIES[parsed.fontFamily] ? parsed.fontFamily : 'system'
        };
      }
    } catch {}
    return { fontSize: '17.5', fontFamily: 'system' };
  }

  function saveAppearance() {
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
  }

  function applyAppearance() {
    const size = VALID_FONT_SIZES.includes(String(appearance.fontSize)) ? String(appearance.fontSize) : '17.5';
    const famKey = FONT_FAMILIES[appearance.fontFamily] ? appearance.fontFamily : 'system';
    document.documentElement.style.setProperty('--base-font-size', `${size}px`);
    document.documentElement.style.setProperty('--app-font', FONT_FAMILIES[famKey]);
    document.querySelectorAll('#appearanceSizeGrid button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.fontSize === size);
    });
    document.querySelectorAll('#appearanceFontGrid button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.fontFamily === famKey);
    });
  }

  function getSyncQueue() {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return []; }
  }

  function addToSyncQueue(diaStr) {
    const q = new Set(getSyncQueue());
    q.add(diaStr);
    localStorage.setItem(QUEUE_KEY, JSON.stringify([...q]));
  }

  function removeFromSyncQueue(diaStr) {
    const q = getSyncQueue().filter((d) => d !== diaStr);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  }

  function scheduleAutoSync() {
    clearTimeout(autoSyncTimer);
    if (!syncCfg.url || !syncCfg.token || !navigator.onLine) return;
    autoSyncTimer = setTimeout(() => {
      flushSyncQueue(true);
    }, 3500);
  }

  // ---------- Metrics & Poka-Yoke Calculations ----------
  function computeDayMetrics(day) {
    const coact_stats = {};
    COACTIVITIES.forEach((c) => {
      coact_stats[c.id] = { auto_min: 0, limpio_min: 0, deriva_min: 0, override_min: null, efectivo_min: 0 };
    });

    const sums = {
      foco_min: 0,
      gestion_min: 0,
      social_min: 0,
      descanso_limpio_min: 0,
      cuidado_min: 0,
      deriva_min: 0,
      contaminated_count: 0,
      coact_counts: {},
      coact_stats,
      task_mins: {},
      total_registered_min: 0,
      sin_dato_tarde_min: 0,
      sueno_calculado_min: null
    };

    const intervals = [];

    day.bloques_tiempo.forEach((b) => {
      const dur = Math.max(0, b.fin_min - b.inicio_min);
      sums.total_registered_min += dur;
      intervals.push([b.inicio_min, b.fin_min]);

      if (b.calidad?.pureza === 'con_deriva') sums.contaminated_count++;
      (b.vinculos || []).forEach((v) => {
        if (v.tipo === 'tarea' && v.ref_id) {
          sums.task_mins[v.ref_id] = (sums.task_mins[v.ref_id] || 0) + dur;
        }
      });

      let cleanPart = dur;
      let driftPart = 0;
      if (b.calidad?.pureza === 'deriva_total') {
        cleanPart = 0;
        driftPart = dur;
      } else if (b.calidad?.pureza === 'con_deriva') {
        cleanPart = 0;
        driftPart = dur;
      } else if (b.categoria === 'descanso' && b.limite && b.limite.tope_min !== null && b.fin_min > b.limite.tope_min) {
        const exceso = Math.max(0, b.fin_min - Math.max(b.inicio_min, b.limite.tope_min));
        cleanPart = Math.max(0, dur - exceso);
        driftPart = exceso;
      }

      (b.coactividades || []).forEach((c) => {
        sums.coact_counts[c] = (sums.coact_counts[c] || 0) + 1;
        if (!sums.coact_stats[c]) {
          sums.coact_stats[c] = { auto_min: 0, limpio_min: 0, deriva_min: 0, override_min: null, efectivo_min: 0 };
        }
        sums.coact_stats[c].auto_min += dur;
        sums.coact_stats[c].limpio_min += cleanPart;
        sums.coact_stats[c].deriva_min += driftPart;
      });

      if (b.calidad?.pureza === 'deriva_total') {
        sums.deriva_min += dur;
        return;
      }

      if (b.categoria === 'descanso' && b.limite && b.limite.tope_min !== null) {
        const exceso = Math.max(0, b.fin_min - Math.max(b.inicio_min, b.limite.tope_min));
        b.limite.exceso_min = exceso;
        sums.descanso_limpio_min += Math.max(0, dur - exceso);
        sums.deriva_min += exceso;
        return;
      }

      if (b.categoria === 'foco') sums.foco_min += dur;
      else if (b.categoria === 'gestion') sums.gestion_min += dur;
      else if (b.categoria === 'social') sums.social_min += dur;
      else if (b.categoria === 'descanso') sums.descanso_limpio_min += dur;
      else if (b.categoria === 'cuidado') sums.cuidado_min += dur;
    });

    // Overrides manuales opcionales (minutos) para las 6 coactividades
    COACTIVITIES.forEach((c) => {
      const st = sums.coact_stats[c.id];
      const ov = day.coactividades_globales?.[c.id];
      const hasOv = ov !== null && ov !== undefined && ov !== '' && !Number.isNaN(Number(ov));
      st.override_min = hasOv ? Math.max(0, Math.round(Number(ov))) : null;
      st.efectivo_min = st.override_min !== null ? st.override_min : st.auto_min;
    });

    // Huecos sin_dato en la franja vespertina estándar 16:00–21:30 (960..1290)
    const clipped = intervals
      .map(([s, e]) => [Math.max(960, s), Math.min(1290, e)])
      .filter(([s, e]) => e > s)
      .sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let curEnd = 960;
    clipped.forEach(([s, e]) => {
      if (s > curEnd) curEnd = s;
      if (e > curEnd) {
        covered += e - curEnd;
        curEnd = e;
      }
    });
    sums.sin_dato_tarde_min = Math.max(0, (1290 - 960) - covered);

    // Hábitos y micro-victorias ★
    const todayHabits = getHabitsForDay(day);
    let habitosCumplidos = 0;
    let microVictorias = sums.foco_min > 0 ? 1 : 0;

    todayHabits.forEach((h) => {
      const reg = day.registros_habito[h.id];
      if (!reg) return;
      if (h.id === 'ducha') {
        if (reg.metadatos?.momento === 'antes_comer') {
          habitosCumplidos++;
          if (h.micro_victoria) microVictorias++;
        } else if (reg.estado === 'cumplido' && reg.metadatos?.momento !== 'sin_ducha') {
          habitosCumplidos++;
        }
      } else if (reg.estado === 'cumplido') {
        habitosCumplidos++;
        if (h.micro_victoria) microVictorias++;
      }
    });

    sums.habitos_cumplidos = habitosCumplidos;
    sums.habitos_total = todayHabits.length;
    sums.micro_victorias = microVictorias;
    sums.sueno_calculado_min = computeSleepDurationMins(day)?.mins ?? null;
    return sums;
  }

  function isLaboralDone(day) {
    return isRecordComplete(getProposedRecord(day, 'cierre_laboral'));
  }

  function getHabitsForDay(day) {
    const isLab = day.tipo_dia === 'laborable';
    return habitsCfg
      .filter((h) => {
        if (h.estado_vida !== 'activo') return false;
        if (h.cadencia === 'laborables' && !isLab) return false;
        if (h.cadencia === 'finde' && isLab) return false;
        return true;
      })
      .sort((a, b) => (FRANJA_ORDER[a.franja] || 9) - (FRANJA_ORDER[b.franja] || 9));
  }

  function countWeeklyHabitDone(habitId, diaStr) {
    const weekDays = getWeekRangeDays(diaStr);
    let count = 0;
    weekDays.forEach((d) => {
      const dayObj = d === state?.dia_logico ? state : loadDay(d);
      const reg = dayObj.registros_habito[habitId];
      if (reg && reg.estado === 'cumplido') count++;
    });
    return count;
  }

  function localTotalLinkedMins(taskId) {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(STORAGE_PREFIX)) continue;
      const dStr = k.replace(STORAGE_PREFIX, '');
      const dObj = dStr === state?.dia_logico ? state : loadDay(dStr);
      dObj.bloques_tiempo.forEach((b) => {
        if ((b.vinculos || []).some((v) => v.tipo === 'tarea' && v.ref_id === taskId)) {
          total += Math.max(0, b.fin_min - b.inicio_min);
        }
      });
    }
    return total;
  }

  function displayTaskMinutes(task) {
    return Math.max(Number(task.minutos_acumulados || 0), localTotalLinkedMins(task.id));
  }

  // ---------- Float Slider Component (null vs 0.00) ----------
  function mountFloatSlider(target, opts) {
    const container = typeof target === 'string' ? document.getElementById(target) : target;
    if (!container) return { set: () => {} };
    container.innerHTML = `
      <div class="field-head">
        <span class="field-label">${escapeHtml(opts.label)}${opts.badge ? ` <span class="pill">${escapeHtml(opts.badge)}</span>` : ''}</span>
        <div class="slider-controls">
          <span class="val-badge is-null" data-val>—</span>
          <button type="button" class="btn-sm btn-ghost" data-zero>0.00</button>
          <button type="button" class="btn-sm btn-ghost" data-null title="Dejar vacío (null)">×</button>
        </div>
      </div>
      <div class="slider-wrap">
        <div class="slider-track">
          ${opts.bipolar ? '<div class="slider-center-mark"></div>' : ''}
          <div class="slider-fill" data-fill style="opacity:0;"></div>
        </div>
        <input class="float-range is-null" type="range" min="${opts.min}" max="${opts.max}" step="0.01" value="0" data-range />
      </div>
      <div class="slider-anchors">
        <span>${escapeHtml(opts.leftLabel)}</span>
        <span>${escapeHtml(opts.midLabel || '')}</span>
        <span>${escapeHtml(opts.rightLabel)}</span>
      </div>
    `;

    const range = container.querySelector('[data-range]');
    const valEl = container.querySelector('[data-val]');
    const fillEl = container.querySelector('[data-fill]');

    function paint(val) {
      if (val === null || val === undefined || Number.isNaN(Number(val))) {
        valEl.textContent = '—';
        valEl.classList.add('is-null');
        valEl.style.color = '';
        range.classList.add('is-null');
        range.classList.toggle('slider-red', opts.color === 'var(--red)');
        range.value = opts.bipolar ? 0 : opts.min;
        fillEl.style.opacity = '0';
      } else {
        const num = Number(val);
        valEl.textContent = (opts.bipolar && num > 0 ? '+' : '') + num.toFixed(2);
        valEl.classList.remove('is-null');
        valEl.style.color = opts.color || '';
        range.classList.remove('is-null');
        range.classList.toggle('slider-red', opts.color === 'var(--red)');
        range.value = num;
        fillEl.style.opacity = '1';
        const pct = ((num - opts.min) / (opts.max - opts.min)) * 100;
        if (opts.bipolar) {
          if (num >= 0) {
            fillEl.style.left = '50%';
            fillEl.style.width = `${pct - 50}%`;
            fillEl.style.background = 'var(--accent)';
          } else {
            fillEl.style.left = `${pct}%`;
            fillEl.style.width = `${50 - pct}%`;
            fillEl.style.background = 'var(--red)';
          }
        } else {
          fillEl.style.left = '0%';
          fillEl.style.width = `${pct}%`;
          fillEl.style.background = opts.color || 'var(--accent)';
        }
      }
    }

    range.addEventListener('input', () => {
      const v = Number(parseFloat(range.value).toFixed(2));
      paint(v);
      opts.onChange(v);
    });
    container.querySelector('[data-zero]').addEventListener('click', () => {
      paint(0);
      opts.onChange(0);
    });
    container.querySelector('[data-null]').addEventListener('click', () => {
      paint(null);
      opts.onChange(null);
    });

    return { set: paint };
  }

  // ---------- Tab Navigation & Unified RegistroEmocional Modal ----------
  function switchTab(tabName, accordionId = null) {
    currentTab = tabName;
    document.getElementById('tab-vivo').classList.toggle('hidden', tabName !== 'vivo');
    document.getElementById('tab-ficha').classList.toggle('hidden', tabName !== 'ficha');
    document.getElementById('navBtnVivo').classList.toggle('active', tabName === 'vivo');
    document.getElementById('navBtnFicha').classList.toggle('active', tabName === 'ficha');

    if (tabName === 'ficha' && accordionId) {
      const el = document.getElementById(accordionId);
      if (el) {
        el.open = true;
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  function resetRegDraft(plantillaId = 'nota_libre', bloqueTiempoId = null) {
    const tpl = getTemplateById(plantillaId);
    const defaultBloque = tpl.id === 'cierre_laboral'
      ? 'trabajo'
      : (tpl.id === 'cierre_nocturno' ? 'noche' : (tpl.id === 'recepcion_hogar' ? 'sobremesa' : inferBloque(new Date())));
    regDraft = {
      id: null,
      plantilla_id: tpl.id,
      rol: tpl.rol,
      bloque_tiempo_id: bloqueTiempoId,
      bloque: defaultBloque,
      timestamp_iso: null,
      metricas: {},
      emociones: [],
      factores: [],
      texto: '',
      positivo: ''
    };
  }

  function syncDraftInputsFromDom() {
    const txtEl = document.getElementById('exprTexto');
    const bEl = document.getElementById('exprBloque');
    const posEl = document.getElementById('regPositivoInput');
    if (txtEl) regDraft.texto = txtEl.value;
    if (bEl) regDraft.bloque = bEl.value;
    if (posEl) regDraft.positivo = posEl.value;
  }

  function switchDraftTemplate(newTplId) {
    if (regDraft.plantilla_id === newTplId) return;
    syncDraftInputsFromDom();
    const prevTpl = getTemplateById(regDraft.plantilla_id);
    const nextTpl = getTemplateById(newTplId);
    const prevMetricas = regDraft.metricas || {};
    const nextMetricas = {};
    (nextTpl.sliders || []).forEach((s) => {
      if (prevMetricas[s.key] !== undefined && prevMetricas[s.key] !== null) {
        const clamped = Math.max(s.min, Math.min(s.max, Number(prevMetricas[s.key])));
        nextMetricas[s.key] = Number(clamped.toFixed(2));
      } else {
        nextMetricas[s.key] = null;
      }
    });
    if (prevTpl.factores_catalogo !== nextTpl.factores_catalogo) {
      regDraft.factores = [];
    }
    regDraft.plantilla_id = nextTpl.id;
    regDraft.rol = nextTpl.rol;
    regDraft.metricas = nextMetricas;
    renderRegistroModal();
  }

  function openRegistroModal(opts = {}) {
    if (opts.editId) {
      const existing = state.registros_emocionales.find((r) => r.id === opts.editId);
      if (!existing) return;
      regDraft = {
        id: existing.id,
        plantilla_id: existing.plantilla_id,
        rol: existing.rol,
        bloque_tiempo_id: existing.bloque_tiempo_id || null,
        bloque: existing.bloque || inferBloque(new Date()),
        timestamp_iso: existing.timestamp_iso,
        metricas: Object.assign({}, existing.metricas || {}),
        emociones: [...(existing.emociones || [])],
        factores: [...(existing.factores || [])],
        texto: existing.texto || '',
        positivo: existing.positivo || ''
      };
    } else if (opts.bloqueTiempoId) {
      const existingSynth = state.registros_emocionales.find(
        (r) => r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === opts.bloqueTiempoId
      );
      if (existingSynth) {
        openRegistroModal({ editId: existingSynth.id });
        return;
      }
      resetRegDraft('sintesis_bloque', opts.bloqueTiempoId);
    } else if (opts.plantillaId) {
      const tpl = getTemplateById(opts.plantillaId);
      if (tpl.cardinalidad === 'unica_dia') {
        const existingProp = getProposedRecord(state, tpl.id);
        if (existingProp) {
          openRegistroModal({ editId: existingProp.id });
          return;
        }
      }
      resetRegDraft(tpl.id, null);
    } else {
      resetRegDraft('nota_libre', null);
    }

    renderRegistroModal();
    document.getElementById('noteSheetModal').classList.remove('hidden');
    const tpl = getTemplateById(regDraft.plantilla_id);
    if (tpl.texto_modo !== 'off' && !tpl.sliders.length) {
      setTimeout(() => document.getElementById('exprTexto').focus(), 80);
    }
  }

  function renderRegistroModal() {
    const tpl = getTemplateById(regDraft.plantilla_id);
    const isEditing = Boolean(regDraft.id);
    document.getElementById('noteModalTitle').textContent = isEditing
      ? `✏️ ${tpl.nombre_largo || tpl.nombre}`
      : `${tpl.icono} ${tpl.nombre_largo || tpl.nombre}`;

    // Barra superior de plantillas libres (solo en carril libre)
    const bar = document.getElementById('regTemplateBar');
    if (tpl.rol === 'libre' && !isEditing) {
      bar.classList.remove('hidden');
      bar.innerHTML = '';
      templatesCfg
        .filter((t) => t.rol === 'libre' && t.estado_vida === 'activo')
        .forEach((t) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'reg-tpl-chip' + (t.id === tpl.id ? ' active' : '');
          btn.textContent = `${t.icono} ${t.nombre}`;
          btn.addEventListener('click', () => switchDraftTemplate(t.id));
          bar.appendChild(btn);
        });
    } else {
      bar.classList.add('hidden');
      bar.innerHTML = '';
    }

    // Banner contextual para propuestos / síntesis de bloque
    const banner = document.getElementById('regContextBanner');
    if (tpl.rol === 'propuesto') {
      banner.classList.remove('hidden');
      const scopeTxt = tpl.alcance === 'sintesis'
        ? 'Síntesis retrospectiva (08:00–16:00)'
        : (tpl.alcance === 'mixto' ? 'Síntesis del día + estado actual' : 'Registro puntual de llegada');
      banner.innerHTML = `<span>📌 Registro propuesto (1 al día)</span><span class="pill">${escapeHtml(scopeTxt)}</span>`;
    } else if (tpl.rol === 'sintesis_bloque') {
      const bl = state.bloques_tiempo.find((b) => b.id === regDraft.bloque_tiempo_id);
      const blInfo = bl ? `${CAT_LABELS[bl.categoria] || bl.categoria} ${minsToHHMM(bl.inicio_min)}–${minsToHHMM(bl.fin_min)}` : 'Bloque vinculado';
      banner.classList.remove('hidden');
      banner.innerHTML = `<span>🔗 Síntesis vinculada al tramo</span><span class="pill accent">${escapeHtml(blInfo)}</span>`;
    } else {
      banner.classList.add('hidden');
      banner.innerHTML = '';
    }

    // Sliders dinámicos (0, 1 o 2)
    const slidersWrap = document.getElementById('regSlidersContainer');
    slidersWrap.innerHTML = '';
    (tpl.sliders || []).forEach((s) => {
      const f = document.createElement('div');
      f.className = 'field';
      slidersWrap.appendChild(f);
      const ctrl = mountFloatSlider(f, {
        label: s.label,
        min: s.min,
        max: s.max,
        bipolar: Boolean(s.bipolar),
        color: s.color,
        leftLabel: s.leftLabel,
        midLabel: s.midLabel || '',
        rightLabel: s.rightLabel,
        onChange: (v) => { regDraft.metricas[s.key] = v; }
      });
      const initVal = regDraft.metricas[s.key] !== undefined ? regDraft.metricas[s.key] : null;
      ctrl.set(initVal);
    });

    // Factores atómicos por catálogo
    const facSec = document.getElementById('regFactorsSection');
    if (tpl.factores_catalogo) {
      facSec.classList.remove('hidden');
      document.getElementById('regFactorsLabel').textContent = tpl.factores_label || '🏷️ Factores (máx. 4)';
      document.getElementById('regFactorSearch').value = '';
      document.getElementById('regFactorDropdown').classList.add('hidden');
      renderRegFactors();
    } else {
      facSec.classList.add('hidden');
    }

    // Campo positivo verificable
    const posSec = document.getElementById('regPositivoSection');
    if (tpl.positivo) {
      posSec.classList.remove('hidden');
      document.getElementById('regPositivoLabel').textContent = tpl.positivo_label || '✨ Positivo verificable (1 línea · opcional)';
      const posIn = document.getElementById('regPositivoInput');
      posIn.placeholder = tpl.positivo_placeholder || 'Algo concreto que salió bien hoy...';
      posIn.value = regDraft.positivo || '';
    } else {
      posSec.classList.add('hidden');
    }

    // Texto (off / 1_linea / libre)
    const txtSec = document.getElementById('regTextoSection');
    if (tpl.texto_modo === 'off') {
      txtSec.classList.add('hidden');
    } else {
      txtSec.classList.remove('hidden');
      document.getElementById('regTextoLabel').textContent = tpl.texto_label || '📝 Nota en crudo';
      document.getElementById('exprBloque').value = regDraft.bloque || inferBloque(new Date());
      const ta = document.getElementById('exprTexto');
      ta.placeholder = tpl.texto_placeholder || 'Pensamiento, sensación o descarga rápida...';
      ta.style.minHeight = tpl.texto_modo === '1_linea' ? '50px' : '86px';
      ta.value = regDraft.texto || '';
    }

    // Emociones Russell/GEW
    const emoSec = document.getElementById('regEmotionsSection');
    if (tpl.emociones) {
      emoSec.classList.remove('hidden');
      renderEmotionGrid();
    } else {
      emoSec.classList.add('hidden');
    }

    document.getElementById('btnSaveExpr').textContent = isEditing ? '💾 Guardar cambios' : '💾 Guardar registro';
    document.getElementById('btnCancelExprEdit').classList.toggle('hidden', !isEditing);
  }

  function closeNoteModal() {
    document.getElementById('noteSheetModal').classList.add('hidden');
    document.getElementById('regFactorDropdown').classList.add('hidden');
  }

  function saveRegistroModal() {
    syncDraftInputsFromDom();
    const tpl = getTemplateById(regDraft.plantilla_id);
    const txt = tpl.texto_modo === 'off' ? '' : String(regDraft.texto || '').trim();
    const pos = tpl.positivo ? String(regDraft.positivo || '').trim() : '';
    const metricas = {};
    (tpl.sliders || []).forEach((s) => {
      const v = regDraft.metricas[s.key];
      metricas[s.key] = (v !== undefined && v !== null && !Number.isNaN(Number(v))) ? Number(v) : null;
    });
    const hasMetric = Object.values(metricas).some((v) => v !== null);
    const emociones = tpl.emociones ? [...regDraft.emociones] : [];
    const factores = tpl.factores_catalogo ? [...regDraft.factores] : [];

    if (!hasMetric && !emociones.length && !factores.length && !txt && !pos) {
      showToast('Añade un valor, etiqueta, emoción o nota');
      return;
    }

    const record = normalizeRegistroEmocional({
      id: regDraft.id || uid(),
      plantilla_id: tpl.id,
      rol: tpl.rol,
      alcance: tpl.alcance,
      ventana_tipo: tpl.ventana_tipo || 'ninguna',
      bloque_tiempo_id: tpl.rol === 'sintesis_bloque' ? regDraft.bloque_tiempo_id : null,
      timestamp_iso: regDraft.timestamp_iso || new Date().toISOString(),
      bloque: regDraft.bloque || inferBloque(new Date()),
      metricas,
      emociones,
      factores,
      texto: txt,
      positivo: pos
    });

    if (regDraft.id) {
      const idx = state.registros_emocionales.findIndex((r) => r.id === regDraft.id);
      if (idx >= 0) state.registros_emocionales[idx] = record;
      else state.registros_emocionales.push(record);
      showToast(`${tpl.icono} ${tpl.nombre_largo || tpl.nombre} actualizado`);
    } else if (tpl.cardinalidad === 'unica_dia') {
      const idx = state.registros_emocionales.findIndex((r) => r.plantilla_id === tpl.id);
      if (idx >= 0) state.registros_emocionales[idx] = record;
      else state.registros_emocionales.push(record);
      showToast(`${tpl.icono} ${tpl.nombre_largo || tpl.nombre} guardado`);
    } else {
      state.registros_emocionales.push(record);
      showToast(`${tpl.icono} ${tpl.nombre_largo || tpl.nombre} guardado`);
    }

    saveDayLocal();
    resetRegDraft('nota_libre', null);
    closeNoteModal();
    renderAll();
  }

  function openSettingsModal(subTab = 'habitos') {
    document.getElementById('cfgUrl').value = syncCfg.url || '';
    document.getElementById('cfgToken').value = syncCfg.token || '';
    document.getElementById('settingsModal').classList.remove('hidden');
    switchCfgTab(subTab);
  }

  function closeSettingsModal() {
    document.getElementById('settingsModal').classList.add('hidden');
  }

  function switchCfgTab(subTab) {
    document.querySelectorAll('[data-cfg-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cfgTab === subTab);
    });
    document.getElementById('cfgPaneHabitos').classList.toggle('hidden', subTab !== 'habitos');
    document.getElementById('cfgPanePlantillas').classList.toggle('hidden', subTab !== 'plantillas');
    document.getElementById('cfgPaneApariencia').classList.toggle('hidden', subTab !== 'apariencia');
    document.getElementById('cfgPaneDrive').classList.toggle('hidden', subTab !== 'drive');
    document.getElementById('cfgPaneTecnico').classList.toggle('hidden', subTab !== 'tecnico');
    if (subTab === 'habitos') renderHabitsConfig();
    if (subTab === 'plantillas') renderTemplatesConfig();
    if (subTab === 'apariencia') applyAppearance();
    if (subTab === 'tecnico') renderTechPanel();
    if (subTab === 'drive') updateCfgStatusText();
  }

  // ---------- Wake-up Check-in (☀️ Buenos días) ----------
  function stampWakeUp() {
    const now = new Date();
    const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    state.checkins.despertar = hhmm;
    saveDayLocal();
    renderAll();
    const sleepInfo = computeSleepDurationMins(state);
    showToast(`☀️ Buenos días (${hhmm}${sleepInfo ? ` · ${formatHoursMins(sleepInfo.mins)} sueño` : ''})`);
  }

  // ---------- Context Slot (Dynamic single card in En vivo) ----------
  function renderContextSlot() {
    const slot = document.getElementById('contextSlot');
    const bloque = inferBloque(new Date());
    const isLab = state.tipo_dia === 'laborable';
    const wakeDone = Boolean(state.checkins.despertar);
    const labActive = isTplActive('cierre_laboral');
    const labDone = isLaboralDone(state);
    const nocturnoActive = isTplActive('cierre_nocturno');
    const nocturnoDone = isRecordComplete(getProposedRecord(state, 'cierre_nocturno'));
    const suenoDone = state.sobremesa_tarde.hora_acostarse_min !== null;

    slot.innerHTML = '';
    slot.classList.add('hidden');

    // 1. ☀️ Buenos días (mañana laborable 05:00-08:00 o finde/atípico antes de comer)
    const showWakePrompt = !wakeDone && (
      bloque === 'manana'
      || ((!isLab || state.dia_atipico) && bloque === 'trabajo' && !state.checkins.comer)
    );
    if (showWakePrompt) {
      slot.classList.remove('hidden');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'context-card morning';
      btn.innerHTML = `
        <div>
          <div class="context-kicker">☀️ Inicio del día</div>
          <div class="context-title">☀️ Buenos días</div>
          <div class="context-sub">Registra tu hora de despertar en 1 toque${!isLab ? ' (cálculo real de sueño)' : ''}</div>
        </div>
        <span class="pill warn">Despertar →</span>
      `;
      btn.addEventListener('click', stampWakeUp);
      slot.appendChild(btn);
      return;
    }

    // 2. 💼 Cierre Laboral (abre el modal unificado directamente)
    if (isLab && labActive && !labDone && (bloque === 'trabajo' || bloque === 'sobremesa' || bloque === 'tarde')) {
      slot.classList.remove('hidden');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'context-card';
      btn.innerHTML = `
        <div>
          <div class="context-kicker">⚡ Siguiente hito</div>
          <div class="context-title">💼 Cierre Laboral</div>
          <div class="context-sub">Síntesis de jornada (08:00–16:00) · balance y desgaste</div>
        </div>
        <span class="pill accent">Abrir →</span>
      `;
      btn.addEventListener('click', () => openRegistroModal({ plantillaId: 'cierre_laboral' }));
      slot.appendChild(btn);
      return;
    }

    // 3. 🌙 Cierre nocturno / Hora de sueño
    if (bloque === 'noche' && (!suenoDone || (nocturnoActive && !nocturnoDone))) {
      slot.classList.remove('hidden');
      const card = document.createElement('div');
      card.className = 'context-card night';
      card.style.cursor = 'pointer';
      const subTxt = nocturnoActive && !nocturnoDone
        ? 'Percepción del día + sensación al acostarme'
        : 'Revisa el resumen y registra tu hora de sueño';
      card.innerHTML = `
        <div>
          <div class="context-kicker">🌙 Cierre de jornada</div>
          <div class="context-title">${nocturnoActive && !nocturnoDone ? '🌙 Cierre nocturno' : '🛏️ Auditoría y hora de sueño'}</div>
          <div class="context-sub">${subTxt}</div>
        </div>
        <div class="context-card-actions">
          ${nocturnoActive && !nocturnoDone ? '<button type="button" class="btn-xs btn-primary" data-ctx-nocturno>🌙 Valorar día</button>' : ''}
          ${!suenoDone ? '<button type="button" class="btn-xs" data-ctx-sueno>🛏️ Hora sueño</button>' : ''}
        </div>
      `;
      card.querySelector('[data-ctx-nocturno]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openRegistroModal({ plantillaId: 'cierre_nocturno' });
      });
      card.querySelector('[data-ctx-sueno]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        switchTab('ficha', 'accCierre');
      });
      card.addEventListener('click', () => {
        if (nocturnoActive && !nocturnoDone) openRegistroModal({ plantillaId: 'cierre_nocturno' });
        else switchTab('ficha', 'accCierre');
      });
      slot.appendChild(card);
      return;
    }

    if (bloque === 'noche' && suenoDone && isLab && labActive && !labDone) {
      slot.classList.remove('hidden');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'context-card';
      btn.innerHTML = `
        <div>
          <div class="context-kicker">⚠️ Pendiente de hoy</div>
          <div class="context-title">💼 Cierre Laboral pendiente</div>
          <div class="context-sub">Sueño registrado · falta cerrar balance y desgaste laboral</div>
        </div>
        <span class="pill accent">Abrir →</span>
      `;
      btn.addEventListener('click', () => openRegistroModal({ plantillaId: 'cierre_laboral' }));
      slot.appendChild(btn);
      return;
    }

    if (isLab && labDone) {
      slot.classList.remove('hidden');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'context-card done';
      const facN = state.laboral.factores.length;
      btn.innerHTML = `
        <div>
          <span class="context-kicker">✅ 💼 Laboral cerrado</span>
          <span class="context-sub mono" style="margin-left:8px;">Bal ${formatSigned(state.laboral.balance)} · Desg ${Number(state.laboral.desgaste).toFixed(2)}${facN ? ` · ${facN} fact.` : ''}</span>
        </div>
        <span class="subtext">Editar</span>
      `;
      btn.addEventListener('click', () => openRegistroModal({ plantillaId: 'cierre_laboral' }));
      slot.appendChild(btn);
    }
  }

  // ---------- Tasks (Pendientes Compartidos) ----------
  function getFocusTasks() {
    const prioRank = { '1': 0, proyecto: 1, normal: 2, oportunista: 3 };
    const isDueToday = (t) => t.estado === 'hoy' || (t.fecha_propuesta && t.fecha_propuesta <= currentDiaLogico && t.estado !== 'hecha' && t.estado !== 'descartada');
    return tasksCache
      .filter((t) => isDueToday(t) || t.estado === 'semana')
      .sort((a, b) => {
        const aToday = isDueToday(a);
        const bToday = isDueToday(b);
        if (aToday !== bToday) return aToday ? -1 : 1;
        const pa = prioRank[a.prioridad] ?? 2;
        const pb = prioRank[b.prioridad] ?? 2;
        if (pa !== pb) return pa - pb;
        return String(a.id).localeCompare(String(b.id));
      })
      .slice(0, 6);
  }

  function renderLiveTasks() {
    const wrap = document.getElementById('liveTasksList');
    const countPill = document.getElementById('tasksCountPill');
    const openCount = tasksCache.filter((t) => t.estado === 'hoy' || t.estado === 'semana' || t.estado === 'inbox').length;
    countPill.textContent = String(openCount);

    const list = getFocusTasks();
    wrap.innerHTML = '';

    if (!list.length) {
      const msg = syncCfg.url && syncCfg.token
        ? 'Sin tareas en "hoy" o "semana". Añade una con ➕ Inbox o recarga Pendientes en ⚙️ → Drive.'
        : 'Sin tareas cargadas aún. Crea una rápida con ➕ Inbox o conecta Google Sheets en ⚙️ → Drive.';
      wrap.innerHTML = `<p class="subtext">${escapeHtml(msg)}</p>`;
      return;
    }

    const prioIconMap = { '1': '🔥 ', proyecto: '📦 ', oportunista: '✨ ' };

    list.forEach((task) => {
      const card = document.createElement('div');
      const modo = task.modo_sugerido || '';
      card.className = 'task-item' + (modo ? ` task-${modo}` : '');
      const mins = displayTaskMinutes(task);
      const isHoy = task.estado === 'hoy' || (task.fecha_propuesta && task.fecha_propuesta <= currentDiaLogico);
      const badges = [
        `<span class="pill ${isHoy ? 'accent' : ''}">${escapeHtml(task.id)}</span>`
      ];
      if (modo) badges.push(`<span class="pill">${escapeHtml(CAT_LABELS[modo] || modo)}</span>`);
      if (task.apto_movil === 'si') badges.push('<span class="pill purple">📱</span>');
      if (mins > 0) badges.push(`<span class="pill blue">⏱️ ${mins}m</span>`);
      if (Number(task.veces_postergada || 0) > 0) badges.push(`<span class="pill warn">↻${task.veces_postergada}</span>`);
      if (task.fecha_limite) badges.push(`<span class="pill err">⏳ ${escapeHtml(String(task.fecha_limite).slice(5))}</span>`);

      card.innerHTML = `
        <div class="task-top">
          <div class="task-title-wrap">
            <div class="task-title">${prioIconMap[task.prioridad] || ''}${escapeHtml(task.titulo)}</div>
            ${task.siguiente_paso_5m ? `<div class="task-step">⚡ ${escapeHtml(task.siguiente_paso_5m)}</div>` : ''}
          </div>
          <div class="task-actions">
            <button type="button" class="btn-sm task-btn-play" data-act="start" title="Iniciar sesión vinculada">▶</button>
            <button type="button" class="btn-sm" data-act="done" title="Marcar hecha">✓</button>
            <button type="button" class="btn-sm btn-ghost" data-act="postpone" title="Reprogramar fecha">📅</button>
          </div>
        </div>
        <div class="task-meta">
          ${badges.join('')}
          ${task.proyecto ? `<span class="subtext">📁 ${escapeHtml(task.proyecto)}</span>` : ''}
          ${task.fecha_propuesta ? `<span class="subtext mono">📅 ${escapeHtml(String(task.fecha_propuesta).slice(5))}</span>` : ''}
        </div>
      `;

      card.querySelector('[data-act="start"]').addEventListener('click', () => startSessionForTask(task));
      card.querySelector('[data-act="done"]').addEventListener('click', () => completeTask(task));
      card.querySelector('[data-act="postpone"]').addEventListener('click', () => postponeTask(task));
      wrap.appendChild(card);
    });
  }

  function startSessionForTask(task) {
    const modo = LEGACY_MODE_MAP[task.modo_sugerido] || task.modo_sugerido || 'foco';
    const active = state.checkins.active_mode;
    if (active && active.categoria !== modo) {
      stopActiveMode(true);
    }
    if (!state.checkins.active_mode) {
      state.checkins.active_mode = {
        mode: modo,
        categoria: modo,
        start_min: nowLogicalMins(),
        start_iso: new Date().toISOString(),
        tope_min: null,
        pureza: 'limpio',
        coactividades: [],
        vinculos: []
      };
    }
    const already = state.checkins.active_mode.vinculos.some((v) => v.tipo === 'tarea' && v.ref_id === task.id);
    if (!already) {
      state.checkins.active_mode.vinculos.push({ tipo: 'tarea', ref_id: task.id });
    }
    saveDayLocal();
    renderAll();
    showToast(`Sesión ${CAT_LABELS[modo]} · ${task.id}`);
  }

  function completeTask(task) {
    if (!confirm(`¿Marcar "${task.titulo}" (${task.id}) como hecha?`)) return;
    task.estado = 'hecha';
    task.cerrado_en = currentDiaLogico;
    task.actualizado_en = new Date().toISOString();
    saveTasksCache();
    enqueueTaskMutation({ op: 'complete', id: task.id, timestamp: new Date().toISOString(), origen: 'pulso' });
    renderLiveTasks();
    renderAuditSummary();
    showToast(`✅ ${task.id} completada`);
  }

  function postponeTask(task) {
    const baseDate = task.fecha_propuesta && task.fecha_propuesta >= currentDiaLogico ? task.fecha_propuesta : currentDiaLogico;
    const tomorrow = shiftDiaLogico(baseDate, 1);
    const chosen = prompt(`Reprogramar ${task.id} a fecha (YYYY-MM-DD):`, tomorrow);
    if (!chosen) return;
    const clean = chosen.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      showToast('Formato de fecha inválido (usa YYYY-MM-DD)');
      return;
    }
    if (!task.fecha_propuesta || clean > task.fecha_propuesta) {
      task.veces_postergada = Number(task.veces_postergada || 0) + 1;
    }
    task.fecha_propuesta = clean;
    if (task.estado === 'hoy' && clean > currentDiaLogico) {
      task.estado = 'semana';
    }
    task.actualizado_en = new Date().toISOString();
    saveTasksCache();
    enqueueTaskMutation({ op: 'postpone', id: task.id, payload: { fecha_propuesta: clean }, timestamp: new Date().toISOString(), origen: 'pulso' });
    renderLiveTasks();
    showToast(`📅 ${task.id} movida a ${clean}`);
  }

  function handleQuickInboxSubmit(e) {
    e.preventDefault();
    const titulo = document.getElementById('inboxTitle').value.trim();
    if (!titulo) return;
    const localId = 'L-' + Date.now().toString(36).slice(-4).toUpperCase();
    const nowIso = new Date().toISOString();
    const task = {
      id: localId,
      titulo,
      proyecto: document.getElementById('inboxProject').value.trim(),
      estado: document.getElementById('inboxEstado').value,
      prioridad: 'normal',
      modo_sugerido: document.getElementById('inboxModo').value,
      apto_movil: document.getElementById('inboxMovil').value,
      siguiente_paso_5m: document.getElementById('inboxStep').value.trim(),
      fecha_propuesta: document.getElementById('inboxFechaProp').value || '',
      fecha_limite: document.getElementById('inboxFechaLim').value || '',
      veces_postergada: 0,
      minutos_acumulados: 0,
      contexto: '',
      creado_en: currentDiaLogico,
      actualizado_en: nowIso,
      cerrado_en: ''
    };
    tasksCache.unshift(task);
    saveTasksCache();
    enqueueTaskMutation({ op: 'create', local_id: localId, payload: task, timestamp: nowIso, origen: 'pulso' });

    document.getElementById('quickInboxForm').reset();
    document.getElementById('quickInboxForm').classList.add('hidden');
    renderLiveTasks();
    showToast(`Añadido (${task.estado}): ${titulo}`);
  }

  // ---------- Check-ins & Live Session Console ----------
  function stampCheckinEvent(evName) {
    const now = new Date();
    const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    state.checkins[evName] = hhmm;

    if (evName === 'ducha') {
      const momento = state.checkins.comer ? 'tarde_noche' : 'antes_comer';
      const prev = state.registros_habito.ducha || { habito_id: 'ducha', estado: 'cumplido', metadatos: {}, bloque_id: null };
      prev.estado = 'cumplido';
      prev.metadatos = Object.assign({}, prev.metadatos, { momento });
      state.registros_habito.ducha = prev;
      showToast(`🚿 Ducha marcada (${hhmm} · ${momento === 'antes_comer' ? 'antes de comer ★' : 'tarde/noche'})`);
    } else if (evName === 'comer') {
      showToast(`🍽️ Comida marcada (${hhmm})`);
    } else {
      showToast(`🏠 Llegada marcada (${hhmm})`);
    }
  }

  function handleCheckinEvent(evName) {
    if (!state.checkins[evName]) {
      stampCheckinEvent(evName);
      activeCheckinPanel = evName;
      saveDayLocal();
      renderAll();
      return;
    }

    if (!expandAllCheckins) {
      activeCheckinPanel = activeCheckinPanel === evName ? null : evName;
    }
    renderCheckins();
  }

  function stopActiveMode(createBlock = true) {
    const active = state.checkins.active_mode;
    if (!active) return;
    if (createBlock) {
      const nowM = nowLogicalMins();
      const endMin = Math.min(SUENO_FULL_MAX, Math.max(SUENO_FULL_MIN + 5, Math.round(nowM / 5) * 5));
      const startMin = Math.max(SUENO_FULL_MIN, Math.min(endMin - 5, Math.round(active.start_min / 5) * 5));
      const cat = active.categoria || LEGACY_MODE_MAP[active.mode] || 'gestion';
      const topeMin = active.tope_min !== undefined ? active.tope_min : null;
      const excesoMin = (cat === 'descanso' && topeMin !== null)
        ? Math.max(0, endMin - Math.max(startMin, topeMin))
        : 0;

      state.bloques_tiempo.push({
        id: uid(),
        dia_logico: state.dia_logico,
        inicio_min: startMin,
        fin_min: Math.max(startMin + 5, endMin),
        categoria: cat,
        origen: 'checkin',
        limite: { tope_min: topeMin, exceso_min: excesoMin },
        calidad: { pureza: active.pureza || 'limpio', intencion: '' },
        coactividades: [...new Set(active.coactividades || [])],
        vinculos: (active.vinculos || []).map((v) => ({ tipo: v.tipo, ref_id: v.ref_id }))
      });
    }
    state.checkins.active_mode = null;
    showAllCompatibleHabits = false;
    document.getElementById('activeLinkPicker').classList.add('hidden');
  }

  function handleCheckinMode(mode) {
    const active = state.checkins.active_mode;
    if (active && active.categoria === mode) {
      stopActiveMode(true);
      showToast(`Bloque de ${CAT_LABELS[mode]} cerrado`);
    } else {
      if (active) stopActiveMode(true);
      state.checkins.active_mode = {
        mode,
        categoria: mode,
        start_min: nowLogicalMins(),
        start_iso: new Date().toISOString(),
        tope_min: null,
        pureza: 'limpio',
        coactividades: [],
        vinculos: []
      };
      showToast(`Iniciado: ${CAT_LABELS[mode]}`);
    }
    saveDayLocal();
    renderAll();
  }

  function getLinkDisplayName(vinculo) {
    if (vinculo.tipo === 'tarea') {
      const t = tasksCache.find((x) => x.id === vinculo.ref_id);
      return t ? `${t.id} ${t.titulo.slice(0, 18)}` : vinculo.ref_id;
    }
    const h = habitsCfg.find((x) => x.id === vinculo.ref_id);
    return h ? h.nombre : vinculo.ref_id;
  }

  function renderActiveTopeBar() {
    const bar = document.getElementById('descansoTopeBar');
    const active = state.checkins.active_mode;
    if (!active || active.categoria !== 'descanso') {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }

    bar.classList.remove('hidden');
    const nowM = nowLogicalMins();
    const tope = active.tope_min;
    const isOverdue = tope !== null && nowM > tope;
    bar.classList.toggle('overdue', isOverdue);

    if (isOverdue) {
      const over = nowM - tope;
      bar.innerHTML = `
        <div class="tope-alert">Tope ${minsToHHMM(tope)} vencido (+${over}m en deriva automática)</div>
        <div class="subtext">Regla Poka-Yoke: un tope vencido no puede ampliarse a posteriori.</div>
      `;
      return;
    }

    const topeInfo = tope !== null
      ? `Tope actual: ${minsToHHMM(tope)} (quedan ${tope - nowM} min)`
      : 'Tope opcional de descanso (sin tope)';

    bar.innerHTML = `
      <div class="micro-label">${escapeHtml(topeInfo)}</div>
      <div class="day-nav-group" style="flex-wrap:wrap;">
        <button type="button" class="btn-xs ${tope === null ? 'active' : ''}" data-tope-clear>Sin tope</button>
        <button type="button" class="btn-xs" data-tope-rel="15">+15m</button>
        <button type="button" class="btn-xs" data-tope-rel="30">+30m</button>
        <button type="button" class="btn-xs" data-tope-rel="45">+45m</button>
        <button type="button" class="btn-xs" data-tope-rel="60">+1h</button>
        ${tope !== null ? '<button type="button" class="btn-xs" data-tope-add="15">+15m más</button>' : ''}
      </div>
    `;

    bar.querySelector('[data-tope-clear]')?.addEventListener('click', () => {
      active.tope_min = null;
      saveDayLocal();
      renderActiveTopeBar();
    });
    bar.querySelectorAll('[data-tope-rel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        active.tope_min = nowLogicalMins() + Number(btn.dataset.topeRel);
        saveDayLocal();
        renderActiveTopeBar();
        showToast(`Tope fijado a las ${minsToHHMM(active.tope_min)}`);
      });
    });
    bar.querySelector('[data-tope-add]')?.addEventListener('click', () => {
      if (nowLogicalMins() > active.tope_min) return;
      active.tope_min += 15;
      saveDayLocal();
      renderActiveTopeBar();
    });
  }

  function renderActiveLinkPicker() {
    const picker = document.getElementById('activeLinkPicker');
    const active = state.checkins.active_mode;
    if (!active) return;

    const modeCat = active.categoria;
    const tasks = tasksCache
      .filter((t) => t.estado === 'hoy' || t.estado === 'semana' || t.estado === 'inbox')
      .sort((a, b) => {
        const aMatch = !a.modo_sugerido || a.modo_sugerido === modeCat ? 0 : 1;
        const bMatch = !b.modo_sugerido || b.modo_sugerido === modeCat ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return String(a.id).localeCompare(String(b.id));
      });

    const linkableActiveHabits = habitsCfg.filter((h) => h.estado_vida === 'activo' && isHabitLinkable(h));
    const matchesMode = (h) => {
      const cat = h.categoria_default || getHabitGroup(h);
      return cat === modeCat;
    };
    const matchingHabits = linkableActiveHabits.filter(matchesMode);
    const otherHabits = linkableActiveHabits.filter((h) => !matchesMode(h));
    const habitsToShow = showAllCompatibleHabits ? linkableActiveHabits : matchingHabits;

    picker.innerHTML = '';

    const taskTitle = document.createElement('div');
    taskTitle.className = 'tag-family-title';
    taskTitle.textContent = '📌 Tareas';
    picker.appendChild(taskTitle);

    const tList = document.createElement('div');
    tList.className = 'chip-list';
    if (!tasks.length) {
      tList.innerHTML = '<span class="subtext">Sin tareas cargadas</span>';
    } else {
      tasks.slice(0, 12).forEach((t) => {
        const isSel = active.vinculos.some((v) => v.tipo === 'tarea' && v.ref_id === t.id);
        const chip = document.createElement('span');
        chip.className = 'chip' + (isSel ? ' selected' : '');
        chip.textContent = `${t.id} ${t.titulo}`;
        chip.addEventListener('click', () => {
          toggleActiveLink('tarea', t.id);
        });
        tList.appendChild(chip);
      });
    }
    picker.appendChild(tList);

    const habHead = document.createElement('div');
    habHead.className = 'field-head';
    habHead.style.marginTop = '8px';
    const habTitle = document.createElement('div');
    habTitle.className = 'tag-family-title';
    habTitle.style.margin = '0';
    habTitle.textContent = `🌱 Hábitos compatibles (${CAT_LABELS[modeCat] || modeCat})`;
    habHead.appendChild(habTitle);
    if (otherHabits.length > 0) {
      const toggleOther = document.createElement('button');
      toggleOther.type = 'button';
      toggleOther.className = 'btn-xs btn-ghost';
      toggleOther.textContent = showAllCompatibleHabits ? 'Solo este modo' : `Ver otros (+${otherHabits.length})`;
      toggleOther.addEventListener('click', () => {
        showAllCompatibleHabits = !showAllCompatibleHabits;
        renderActiveLinkPicker();
      });
      habHead.appendChild(toggleOther);
    }
    picker.appendChild(habHead);

    const hList = document.createElement('div');
    hList.className = 'chip-list';
    if (!habitsToShow.length) {
      hList.innerHTML = '<span class="subtext">Ningún hábito activo vinculable en este modo</span>';
    } else {
      habitsToShow.forEach((h) => {
        const isSel = active.vinculos.some((v) => v.tipo === 'habito' && v.ref_id === h.id);
        const chip = document.createElement('span');
        chip.className = 'chip' + (isSel ? ' selected' : '');
        chip.textContent = `${getHabitIcon(h)} ${h.nombre}`;
        chip.addEventListener('click', () => toggleActiveLink('habito', h.id));
        hList.appendChild(chip);
      });
    }
    picker.appendChild(hList);
  }

  function toggleActiveLink(tipo, refId) {
    const active = state.checkins.active_mode;
    if (!active) return;
    const idx = active.vinculos.findIndex((v) => v.tipo === tipo && v.ref_id === refId);
    if (idx >= 0) active.vinculos.splice(idx, 1);
    else active.vinculos.push({ tipo, ref_id: refId });
    saveDayLocal();
    renderCheckins();
    renderActiveLinkPicker();
  }

  function buildAdaptivePanel(evName) {
    const panel = document.createElement('div');
    const hhmm = state.checkins[evName] || '--:--';
    const metaMap = {
      llegada: { icon: '🏠', title: 'Llegada', cls: 'strip-llegada' },
      comer: { icon: '🍽️', title: 'Comer', cls: 'strip-comer' },
      ducha: { icon: '🚿', title: 'Ducha', cls: 'strip-cold' }
    };
    const meta = metaMap[evName];
    panel.className = `adaptive-panel ${meta.cls}`;

    const head = document.createElement('div');
    head.className = 'adaptive-panel-head';
    head.innerHTML = `<span class="micro-label" style="color:var(--text);font-weight:700;">${meta.icon} ${meta.title} · <span class="mono">${escapeHtml(hhmm)}</span></span>`;

    const actions = document.createElement('div');
    actions.className = 'day-nav-group';
    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'btn-xs btn-ghost';
    refreshBtn.title = 'Actualizar a la hora actual';
    refreshBtn.textContent = '↻ Ahora';
    refreshBtn.addEventListener('click', () => {
      stampCheckinEvent(evName);
      saveDayLocal();
      renderAll();
    });
    actions.appendChild(refreshBtn);

    if (!expandAllCheckins) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'btn-xs btn-ghost';
      closeBtn.title = 'Ocultar panel';
      closeBtn.textContent = '✕';
      closeBtn.addEventListener('click', () => {
        activeCheckinPanel = null;
        renderCheckins();
      });
      actions.appendChild(closeBtn);
    }
    head.appendChild(actions);
    panel.appendChild(head);

    const body = document.createElement('div');
    body.className = 'adaptive-panel-body';

    if (evName === 'llegada') {
      const hogarRec = getProposedRecord(state, 'recepcion_hogar');
      const curClima = hogarRec?.metricas?.clima !== undefined ? hogarRec.metricas.clima : null;
      const sliderWrap = document.createElement('div');
      sliderWrap.className = 'inline-hogar-slider';
      const sliderCtrl = mountFloatSlider(sliderWrap, {
        label: '❤️ Recepción del hogar',
        min: -10,
        max: 10,
        bipolar: true,
        leftLabel: '-10 · Sobrecargada',
        midLabel: '0 · Neutra',
        rightLabel: '+10 · Cálida',
        onChange: (v) => upsertRecepcionHogarClima(v)
      });
      sliderCtrl.set(curClima);
      body.appendChild(sliderWrap);

      const extraRow = document.createElement('div');
      extraRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;gap:8px;flex-wrap:wrap;';
      const hasExtra = Boolean((hogarRec?.emociones || []).length || (hogarRec?.texto || '').trim());
      extraRow.innerHTML = `<span class="subtext">${hasExtra ? '✅ Con emociones / matiz' : 'Opcional: añadir emociones o contexto'}</span>`;
      const detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.className = 'btn-xs' + (hasExtra ? '' : ' btn-primary');
      detailBtn.textContent = hasExtra ? '✏️ Ver / editar' : '✍️ Emociones / matiz →';
      detailBtn.addEventListener('click', () => openRegistroModal({ plantillaId: 'recepcion_hogar' }));
      extraRow.appendChild(detailBtn);
      body.appendChild(extraRow);
    } else if (evName === 'comer') {
      const csmHabitActive = habitsCfg.some((h) => h.id === 'comer_sin_movil' && h.estado_vida === 'activo');
      if (!csmHabitActive) {
        body.innerHTML = '<span class="subtext">El hábito 📵 Comer sin móvil está pausado (actívalo en ⚙️ → 🌱 Hábitos).</span>';
      } else {
        const csmReg = state.registros_habito.comer_sin_movil;
        body.innerHTML = '<span class="micro-label">📵 ¿Comer sin móvil?</span>';
        const grp = document.createElement('div');
        grp.className = 'day-nav-group';
        [
          { st: 'cumplido', lbl: '✅ Sí' },
          { st: 'fallado', lbl: '❌ No' },
          { st: 'na', lbl: '➖ N/A' }
        ].forEach(({ st, lbl }) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-xs' + (csmReg?.estado === st ? ' active' : '');
          b.textContent = lbl;
          b.addEventListener('click', () => {
            const cur = state.registros_habito.comer_sin_movil || { habito_id: 'comer_sin_movil', estado: null, metadatos: {}, bloque_id: null };
            cur.estado = cur.estado === st ? null : st;
            state.registros_habito.comer_sin_movil = cur;
            saveDayLocal();
            renderAll();
          });
          grp.appendChild(b);
        });
        body.appendChild(grp);
      }
    } else if (evName === 'ducha') {
      const dReg = state.registros_habito.ducha;
      const curPct = dReg?.metadatos?.fria_pct;
      const isAntes = dReg?.metadatos?.momento === 'antes_comer';
      body.innerHTML = `<span class="micro-label">❄️ Ducha fría <span class="pill ${isAntes ? 'ok' : ''}">${isAntes ? 'Antes de comer ★' : 'Tarde-noche'}</span></span>`;
      const grp = document.createElement('div');
      grp.className = 'day-nav-group';
      grp.style.flexWrap = 'wrap';
      [0, 25, 50, 75, 100].forEach((pct) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-xs' + (curPct !== undefined && curPct !== null && Number(curPct) === pct ? ' active' : '');
        b.textContent = `${pct}%`;
        b.addEventListener('click', () => {
          const cur = state.registros_habito.ducha || {
            habito_id: 'ducha',
            estado: 'cumplido',
            metadatos: { momento: state.checkins.comer ? 'tarde_noche' : 'antes_comer' },
            bloque_id: null
          };
          cur.estado = 'cumplido';
          cur.metadatos = Object.assign({}, cur.metadatos, { fria_pct: pct });
          state.registros_habito.ducha = cur;
          saveDayLocal();
          renderAll();
          showToast(`❄️ Ducha fría: ${pct}%`);
        });
        grp.appendChild(b);
      });
      body.appendChild(grp);
    }

    panel.appendChild(body);
    return panel;
  }

  function upsertRecepcionHogarClima(val) {
    const idx = state.registros_emocionales.findIndex((r) => r.plantilla_id === 'recepcion_hogar');
    if (idx >= 0) {
      const rec = state.registros_emocionales[idx];
      rec.metricas = Object.assign({}, rec.metricas, { clima: val });
      const hasOther = (rec.emociones || []).length > 0 || Boolean((rec.texto || '').trim());
      if (val === null && !hasOther) {
        state.registros_emocionales.splice(idx, 1);
      }
    } else if (val !== null) {
      state.registros_emocionales.push(normalizeRegistroEmocional({
        plantilla_id: 'recepcion_hogar',
        rol: 'propuesto',
        alcance: 'instante',
        ventana_tipo: 'ninguna',
        bloque: 'sobremesa',
        timestamp_iso: new Date().toISOString(),
        metricas: { clima: val }
      }));
    }
    saveDayLocal();
    renderRegistros();
    renderTimelineBar();
  }

  function renderMorningWakeStrip() {
    const strip = document.getElementById('morningWakeStrip');
    if (!strip) return;
    const isNonWork = state.tipo_dia !== 'laborable' || state.dia_atipico;
    const wake = state.checkins.despertar;
    if (!isNonWork && !wake) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }
    strip.classList.remove('hidden');
    strip.innerHTML = '';
    if (!wake) {
      strip.innerHTML = '<span class="micro-label" style="color:var(--text);font-weight:700;">☀️ ¿Ya en pie?</span>';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-xs btn-primary';
      btn.textContent = '☀️ Buenos días';
      btn.addEventListener('click', stampWakeUp);
      strip.appendChild(btn);
    } else {
      const sleepInfo = computeSleepDurationMins(state);
      const sleepPill = sleepInfo ? ` <span class="pill blue">🛏️ ${formatHoursMins(sleepInfo.mins)}</span>` : '';
      strip.innerHTML = `<span class="micro-label" style="color:var(--text);font-weight:700;">☀️ Despertar · <span class="mono">${escapeHtml(wake)}</span>${sleepPill}</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-xs btn-ghost';
      btn.title = 'Actualizar hora de despertar a ahora';
      btn.textContent = '↻ Ahora';
      btn.addEventListener('click', stampWakeUp);
      strip.appendChild(btn);
    }
  }

  function renderAdaptiveCheckinArea() {
    const area = document.getElementById('adaptiveCheckinArea');
    if (!area) return;

    const btnExp = document.getElementById('btnToggleExpandStrips');
    if (btnExp) {
      btnExp.classList.toggle('active', expandAllCheckins);
      btnExp.title = expandAllCheckins ? 'Vista expandida (toca para panel único adaptativo)' : 'Panel único adaptativo (toca para expandir todos)';
    }

    const toRender = expandAllCheckins
      ? ['llegada', 'comer', 'ducha'].filter((k) => Boolean(state.checkins[k]))
      : (activeCheckinPanel && state.checkins[activeCheckinPanel] ? [activeCheckinPanel] : []);

    area.innerHTML = '';
    if (!toRender.length) {
      area.classList.add('hidden');
      return;
    }
    area.classList.remove('hidden');
    toRender.forEach((evName) => area.appendChild(buildAdaptivePanel(evName)));
  }

  function renderCheckins() {
    renderMorningWakeStrip();
    document.getElementById('ckLlegadaTime').textContent = state.checkins.llegada || '--:--';
    document.getElementById('ckComerTime').textContent = state.checkins.comer || '--:--';
    document.getElementById('ckDuchaTime').textContent = state.checkins.ducha || '--:--';

    document.querySelectorAll('[data-event]').forEach((btn) => {
      const ev = btn.dataset.event;
      const marked = Boolean(state.checkins[ev]);
      btn.classList.toggle('done-hit', marked);
      btn.classList.toggle('panel-open', marked && (expandAllCheckins || activeCheckinPanel === ev));
    });

    renderAdaptiveCheckinArea();

    const active = state.checkins.active_mode;
    document.getElementById('liveDot').classList.toggle('hidden', !active);
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      const m = btn.dataset.mode;
      const isRun = active && active.categoria === m;
      btn.classList.toggle('running', Boolean(isRun));
      btn.querySelector('[data-mode-status]').textContent = isRun ? `⏱️ Desde ${minsToHHMM(active.start_min)}` : '▶ Iniciar';
    });

    const panel = document.getElementById('activeSessionPanel');
    panel.classList.remove('panel-foco', 'panel-gestion', 'panel-social', 'panel-descanso');
    if (!active) {
      panel.classList.add('hidden');
      return;
    }

    panel.classList.remove('hidden');
    panel.classList.add(`panel-${active.categoria}`);
    const elapsed = Math.max(0, Math.round((Date.now() - new Date(active.start_iso).getTime()) / 60000));
    document.getElementById('activeSessionText').textContent = `En curso: ${CAT_LABELS[active.categoria] || active.categoria}`;
    document.getElementById('activeSessionElapsed').textContent = `⏱️ Desde ${minsToHHMM(active.start_min)} · ${elapsed} min`;

    renderActiveTopeBar();

    // Coactivities chips
    const coWrap = document.getElementById('activeCoactChips');
    coWrap.innerHTML = '';
    COACTIVITIES.forEach((c) => {
      const isSel = (active.coactividades || []).includes(c.id);
      const chip = document.createElement('span');
      chip.className = 'chip' + (isSel ? ' selected' : '');
      chip.innerHTML = getCoactChipHtml(c);
      chip.addEventListener('click', () => {
        const list = active.coactividades || [];
        if (list.includes(c.id)) active.coactividades = list.filter((x) => x !== c.id);
        else active.coactividades = [...list, c.id];
        saveDayLocal();
        renderCheckins();
      });
      coWrap.appendChild(chip);
    });

    // Links chips
    const lWrap = document.getElementById('activeLinksChips');
    lWrap.innerHTML = '';
    if (!(active.vinculos || []).length) {
      lWrap.innerHTML = '<span class="subtext">Sin vínculo aún (opcional)</span>';
    } else {
      active.vinculos.forEach((v) => {
        const chip = document.createElement('span');
        chip.className = 'chip selected';
        chip.innerHTML = `${escapeHtml(getLinkDisplayName(v))} <span class="x-btn">×</span>`;
        chip.addEventListener('click', () => toggleActiveLink(v.tipo, v.ref_id));
        lWrap.appendChild(chip);
      });
    }

    // Purity selector
    document.querySelectorAll('#activePurityGroup button').forEach((b) => {
      b.classList.toggle('active', b.dataset.purity === (active.pureza || 'limpio'));
    });
  }

  // ---------- Habits (Evolutivos + Auto-bloque) ----------
  function ensureHabitAutoBlock(habit, reg) {
    const mins = Number(reg?.metadatos?.minutos || 0);
    const shouldHaveBlock = reg && reg.estado === 'cumplido' && Boolean(habit.categoria_default) && mins > 0;

    if (!shouldHaveBlock) {
      if (reg?.bloque_id) {
        state.bloques_tiempo = state.bloques_tiempo.filter((b) => !(b.id === reg.bloque_id && b.origen === 'habito'));
        reg.bloque_id = null;
      }
      return;
    }

    const existing = reg.bloque_id ? state.bloques_tiempo.find((b) => b.id === reg.bloque_id) : null;
    if (existing) {
      existing.categoria = habit.categoria_default;
      existing.fin_min = Math.min(SUENO_FULL_MAX, existing.inicio_min + mins);
      return;
    }

    const nowM = Math.round(nowLogicalMins() / 5) * 5;
    const fin = Math.min(SUENO_FULL_MAX, Math.max(SUENO_FULL_MIN + mins, nowM));
    const inicio = Math.max(SUENO_FULL_MIN, fin - mins);
    const block = {
      id: uid(),
      dia_logico: state.dia_logico,
      inicio_min: inicio,
      fin_min: fin,
      categoria: habit.categoria_default,
      origen: 'habito',
      limite: { tope_min: null, exceso_min: 0 },
      calidad: { pureza: 'limpio', intencion: 'producir' },
      coactividades: [],
      vinculos: [{ tipo: 'habito', ref_id: habit.id }]
    };
    state.bloques_tiempo.push(block);
    reg.bloque_id = block.id;
  }

  function hasMetaSchema(habit) {
    const s = habit.meta_schema || {};
    return Boolean(s.momento || s.minutos || s.porcentaje || s.intensidad || (Array.isArray(s.opciones) && s.opciones.length));
  }

  function formatHabitMetaSummary(habit, reg) {
    if (!reg || !reg.metadatos) return '';
    const parts = [];
    if (reg.metadatos.momento) {
      const mMap = { antes_comer: 'antes de comer ★', tarde_noche: 'tarde/noche', sin_ducha: 'sin ducha' };
      parts.push(mMap[reg.metadatos.momento] || reg.metadatos.momento);
    }
    if (reg.metadatos.opcion) parts.push(reg.metadatos.opcion);
    if (reg.metadatos.minutos) parts.push(`${reg.metadatos.minutos}m`);
    if (reg.metadatos.fria_pct !== undefined && reg.metadatos.fria_pct !== null && reg.metadatos.fria_pct !== '') {
      parts.push(`${reg.metadatos.fria_pct}% fría`);
    }
    if (reg.metadatos.porcentaje !== undefined && reg.metadatos.porcentaje !== null && reg.metadatos.porcentaje !== '') {
      parts.push(`${reg.metadatos.porcentaje}%`);
    }
    if (reg.metadatos.intensidad !== undefined && reg.metadatos.intensidad !== null && reg.metadatos.intensidad !== '') {
      parts.push(`int ${reg.metadatos.intensidad}/10`);
    }
    return parts.join(' · ');
  }

  function renderHabitsInto(containerId, forceExpandMeta = false) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    const todayHabits = getHabitsForDay(state);
    wrap.innerHTML = '';

    if (!todayHabits.length) {
      wrap.innerHTML = '<p class="subtext">Sin hábitos activos para hoy. Pulsa "Configurar" para activar alguno.</p>';
      return;
    }

    todayHabits.forEach((h) => {
      const reg = state.registros_habito[h.id] || { habito_id: h.id, estado: null, metadatos: {}, bloque_id: null };
      const isDone = reg.estado === 'cumplido';
      const isFail = reg.estado === 'fallado';
      const metaSum = formatHabitMetaSummary(h, reg);
      const weekTxt = h.cadencia === 'semanal_n' ? ` · ${countWeeklyHabitDone(h.id, state.dia_logico)}/${h.semanal_n} sem` : '';

      const row = document.createElement('div');
      row.className = 'habit-row' + (isDone ? ' is-done' : '') + (isFail ? ' is-fail' : '');

      const ctrlsHtml = h.tipo === 'restriccion'
        ? `
          <button type="button" class="btn-xs ${isDone ? 'ok-active' : ''}" data-st="cumplido">✓</button>
          <button type="button" class="btn-xs ${isFail ? 'fail-active' : ''}" data-st="fallado">✗</button>
          <button type="button" class="btn-xs btn-ghost ${reg.estado === 'na' ? 'active' : ''}" data-st="na">N/A</button>
        `
        : `
          ${hasMetaSchema(h) && !forceExpandMeta ? `<button type="button" class="btn-xs btn-ghost" data-toggle-meta>${expandedHabitMeta.has(h.id) ? '−' : '···'}</button>` : ''}
          <button type="button" class="btn-xs ${isDone ? 'ok-active' : ''}" data-toggle-done>${isDone ? '✓ Hecho' : 'Hecho'}</button>
        `;

      row.innerHTML = `
        <div class="habit-main">
          <span class="habit-icon">${escapeHtml(getHabitIcon(h))}</span>
          <div class="habit-info">
            <div class="habit-name">${escapeHtml(h.nombre)}${h.micro_victoria ? ' <span style="color:var(--accent);font-size:0.75rem;">⭐</span>' : ''}</div>
            <div class="habit-sub">${escapeHtml(FRANJA_LABELS[h.franja] || h.franja)}${h.categoria_default ? ` · ${escapeHtml(CAT_LABELS[h.categoria_default] || h.categoria_default)}` : ''}${escapeHtml(weekTxt)}${metaSum ? ` · ${escapeHtml(metaSum)}` : ''}</div>
          </div>
          <div class="habit-ctrls">${ctrlsHtml}</div>
        </div>
      `;

      if (h.tipo === 'restriccion') {
        row.querySelectorAll('[data-st]').forEach((b) => {
          b.addEventListener('click', () => {
            const st = b.dataset.st;
            const cur = state.registros_habito[h.id] || { habito_id: h.id, estado: null, metadatos: {}, bloque_id: null };
            cur.estado = cur.estado === st ? null : st;
            state.registros_habito[h.id] = cur;
            saveDayLocal();
            renderAll();
          });
        });
      } else {
        row.querySelector('[data-toggle-done]').addEventListener('click', () => {
          const cur = state.registros_habito[h.id] || { habito_id: h.id, estado: null, metadatos: {}, bloque_id: null };
          if (cur.estado === 'cumplido') {
            cur.estado = null;
          } else {
            cur.estado = 'cumplido';
            if (h.id === 'ducha' && !cur.metadatos.momento) {
              cur.metadatos.momento = state.checkins.comer ? 'tarde_noche' : 'antes_comer';
            }
            if (hasMetaSchema(h)) expandedHabitMeta.add(h.id);
          }
          state.registros_habito[h.id] = cur;
          ensureHabitAutoBlock(h, cur);
          saveDayLocal();
          renderAll();
        });
        row.querySelector('[data-toggle-meta]')?.addEventListener('click', () => {
          if (expandedHabitMeta.has(h.id)) expandedHabitMeta.delete(h.id);
          else expandedHabitMeta.add(h.id);
          renderAll();
        });
      }

      const showMeta = hasMetaSchema(h) && (forceExpandMeta || expandedHabitMeta.has(h.id));
      if (showMeta) {
        const metaBox = document.createElement('div');
        metaBox.className = 'habit-meta-row';
        const s = h.meta_schema || {};

        const saveMeta = (patch) => {
          const cur = state.registros_habito[h.id] || { habito_id: h.id, estado: 'cumplido', metadatos: {}, bloque_id: null };
          cur.metadatos = Object.assign({}, cur.metadatos, patch);
          if (patch.momento === 'sin_ducha') cur.estado = 'fallado';
          else if (cur.estado === null) cur.estado = 'cumplido';
          state.registros_habito[h.id] = cur;
          ensureHabitAutoBlock(h, cur);
          saveDayLocal();
          renderAll();
        };

        if (Array.isArray(s.momento)) {
          const line = document.createElement('div');
          line.className = 'habit-meta-line';
          const lblMap = { antes_comer: 'Antes comer ★', tarde_noche: 'Tarde/noche', sin_ducha: 'Sin ducha' };
          line.innerHTML = `<span class="subtext">Momento</span><div class="day-nav-group" style="flex-wrap:wrap;"></div>`;
          const g = line.querySelector('.day-nav-group');
          s.momento.forEach((mVal) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-xs' + (reg.metadatos?.momento === mVal ? ' active' : '');
            b.textContent = lblMap[mVal] || mVal;
            b.addEventListener('click', () => saveMeta({ momento: mVal }));
            g.appendChild(b);
          });
          metaBox.appendChild(line);
        }

        if (Array.isArray(s.opciones) && s.opciones.length) {
          const line = document.createElement('div');
          line.className = 'habit-meta-line';
          line.innerHTML = `<span class="subtext">Tipo</span><div class="day-nav-group" style="flex-wrap:wrap;"></div>`;
          const g = line.querySelector('.day-nav-group');
          s.opciones.forEach((opt) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-xs' + (reg.metadatos?.opcion === opt ? ' active' : '');
            b.textContent = opt;
            b.addEventListener('click', () => saveMeta({ opcion: reg.metadatos?.opcion === opt ? '' : opt }));
            g.appendChild(b);
          });
          metaBox.appendChild(line);
        }

        if (s.minutos) {
          const line = document.createElement('div');
          line.className = 'habit-meta-line';
          line.innerHTML = `<span class="subtext">Minutos</span><div class="day-nav-group" style="flex-wrap:wrap;"></div>`;
          const g = line.querySelector('.day-nav-group');
          [10, 15, 30, 45, 60].forEach((m) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-xs' + (Number(reg.metadatos?.minutos) === m ? ' active' : '');
            b.textContent = `${m}m`;
            b.addEventListener('click', () => saveMeta({ minutos: Number(reg.metadatos?.minutos) === m ? null : m }));
            g.appendChild(b);
          });
          const numIn = document.createElement('input');
          numIn.type = 'number';
          numIn.min = '0';
          numIn.max = '480';
          numIn.placeholder = 'min';
          numIn.value = reg.metadatos?.minutos ?? '';
          numIn.style.cssText = 'width:58px;padding:3px 6px;font-size:0.72rem;';
          numIn.addEventListener('change', () => saveMeta({ minutos: numIn.value === '' ? null : Number(numIn.value) }));
          g.appendChild(numIn);
          metaBox.appendChild(line);
        }

        if (s.porcentaje) {
          const pKey = h.id === 'ducha' ? 'fria_pct' : 'porcentaje';
          const line = document.createElement('div');
          line.className = 'habit-meta-line';
          line.innerHTML = `<span class="subtext">${escapeHtml(s.porcentaje_label || '%')}</span><div class="day-nav-group" style="flex-wrap:wrap;"></div>`;
          const g = line.querySelector('.day-nav-group');
          [0, 25, 50, 75, 100].forEach((pct) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-xs' + (reg.metadatos?.[pKey] !== undefined && reg.metadatos?.[pKey] !== null && Number(reg.metadatos?.[pKey]) === pct ? ' active' : '');
            b.textContent = `${pct}%`;
            b.addEventListener('click', () => saveMeta({ [pKey]: pct }));
            g.appendChild(b);
          });
          metaBox.appendChild(line);
        }

        if (s.intensidad) {
          const line = document.createElement('div');
          line.className = 'habit-meta-line';
          line.innerHTML = `<span class="subtext">Intensidad (0–10)</span><div class="day-nav-group"></div>`;
          const g = line.querySelector('.day-nav-group');
          [3, 5, 7, 9].forEach((val) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-xs' + (Number(reg.metadatos?.intensidad) === val ? ' active' : '');
            b.textContent = String(val);
            b.addEventListener('click', () => saveMeta({ intensidad: val }));
            g.appendChild(b);
          });
          const numIn = document.createElement('input');
          numIn.type = 'number';
          numIn.min = '0';
          numIn.max = '10';
          numIn.step = '0.5';
          numIn.placeholder = '0-10';
          numIn.value = reg.metadatos?.intensidad ?? '';
          numIn.style.cssText = 'width:58px;padding:3px 6px;font-size:0.72rem;';
          numIn.addEventListener('change', () => saveMeta({ intensidad: numIn.value === '' ? null : Number(numIn.value) }));
          g.appendChild(numIn);
          metaBox.appendChild(line);
        }

        row.appendChild(metaBox);
      }

      wrap.appendChild(row);
    });
  }

  function renderHabits() {
    const metrics = computeDayMetrics(state);
    const pill = document.getElementById('habitsTodayPill');
    pill.textContent = `${metrics.habitos_cumplidos}/${metrics.habitos_total}`;
    pill.className = metrics.habitos_total > 0 && metrics.habitos_cumplidos === metrics.habitos_total ? 'pill ok' : 'pill';

    renderHabitsInto('liveHabitsList', false);
    renderHabitsInto('fichaHabitsList', true);
  }

  // ---------- Habits Config Modal ----------
  function renderHabitsConfig() {
    const actives = habitsCfg.filter((h) => h.estado_vida === 'activo');
    const suggestions = habitsCfg.filter((h) => h.estado_vida === 'sugerencia');
    const paused = habitsCfg.filter((h) => h.estado_vida === 'pausado');

    document.getElementById('habitsCountWarn').classList.toggle('hidden', actives.length <= 5);

    const mountGroup = (containerId, list, targetButtons) => {
      const wrap = document.getElementById(containerId);
      wrap.innerHTML = '';
      if (!list.length) {
        wrap.innerHTML = '<span class="subtext">Vacío.</span>';
        return;
      }

      HABIT_GROUPS.forEach((grp) => {
        const items = list.filter((h) => getHabitGroup(h) === grp.id);
        if (!items.length) return;

        const hdr = document.createElement('div');
        hdr.className = 'habit-group-hdr';
        hdr.textContent = `${grp.label} (${items.length})`;
        wrap.appendChild(hdr);

        items.forEach((h) => {
          const row = document.createElement('div');
          row.className = 'habit-cfg-row';
          const info = `${h.tipo} · ${h.cadencia}${h.cadencia === 'semanal_n' ? `(${h.semanal_n})` : ''} · ${FRANJA_LABELS[h.franja] || h.franja}${h.micro_victoria ? ' · ⭐' : ''}`;
          row.innerHTML = `
            <span class="habit-icon">${escapeHtml(getHabitIcon(h))}</span>
            <div style="min-width:0;flex:1;">
              <div style="font-size:0.86rem;font-weight:600;">${escapeHtml(h.nombre)}</div>
              <div class="subtext">${escapeHtml(info)}</div>
            </div>
            <div class="day-nav-group" data-btns></div>
          `;
          const btnWrap = row.querySelector('[data-btns]');
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn-xs btn-ghost';
          editBtn.textContent = '✏️';
          editBtn.title = 'Editar hábito';
          editBtn.addEventListener('click', () => openHabitForm(h));
          btnWrap.appendChild(editBtn);

          targetButtons.forEach((tb) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-xs' + (tb.primary ? ' btn-primary' : '');
            b.textContent = tb.label;
            b.addEventListener('click', () => {
              h.estado_vida = tb.to;
              saveHabitsCfg(true);
              renderHabitsConfig();
              renderAll();
              showToast(`${getHabitIcon(h)} "${h.nombre}" → ${tb.label}`);
            });
            btnWrap.appendChild(b);
          });
          wrap.appendChild(row);
        });
      });
    };

    mountGroup('habitsActiveList', actives, [{ label: '⏸️ Pausar', to: 'pausado' }]);
    mountGroup('habitsSuggestionsList', suggestions, [{ label: '➕ Activar', to: 'activo', primary: true }]);
    mountGroup('habitsPausedList', paused, [{ label: '🔄 Reactivar', to: 'activo', primary: true }]);
  }

  function openHabitForm(habit = null) {
    const form = document.getElementById('habitForm');
    form.classList.remove('hidden');
    document.getElementById('hfId').value = habit ? habit.id : '';
    document.getElementById('hfIcono').value = habit ? getHabitIcon(habit) : '🌱';
    document.getElementById('hfNombre').value = habit ? habit.nombre : '';
    document.getElementById('hfTipo').value = habit ? habit.tipo : 'accion';
    document.getElementById('hfEstadoVida').value = habit ? habit.estado_vida : 'activo';
    document.getElementById('hfCadencia').value = habit ? habit.cadencia : 'diario';
    document.getElementById('hfSemanalN').value = habit && habit.semanal_n ? habit.semanal_n : 3;
    document.getElementById('hfFranja').value = habit ? habit.franja : 'todo_el_dia';
    document.getElementById('hfGrupo').value = habit ? getHabitGroup(habit) : 'cuidado';
    document.getElementById('hfCategoria').value = habit ? (habit.categoria_default || '') : '';
    document.getElementById('hfMicroVictoria').checked = Boolean(habit?.micro_victoria);

    const s = habit?.meta_schema || {};
    document.getElementById('hfMetaMin').checked = Boolean(s.minutos);
    document.getElementById('hfMetaPct').checked = Boolean(s.porcentaje);
    document.getElementById('hfMetaInt').checked = Boolean(s.intensidad);
    const hasOpt = Array.isArray(s.opciones) && s.opciones.length > 0;
    document.getElementById('hfMetaOpt').checked = hasOpt;
    document.getElementById('hfMetaOptList').value = hasOpt ? s.opciones.join(', ') : '';
    syncHabitFormVisibility();
  }

  function syncHabitFormVisibility() {
    document.getElementById('hfMetaFields').classList.toggle('hidden', document.getElementById('hfTipo').value !== 'con_datos');
    document.getElementById('hfMetaOptList').classList.toggle('hidden', !document.getElementById('hfMetaOpt').checked);
    document.getElementById('hfSemanalWrap').classList.toggle('hidden', document.getElementById('hfCadencia').value !== 'semanal_n');
  }

  function handleHabitFormSubmit(e) {
    e.preventDefault();
    const idVal = document.getElementById('hfId').value.trim();
    const icono = document.getElementById('hfIcono').value.trim() || '🌱';
    const nombre = document.getElementById('hfNombre').value.trim();
    if (!nombre) return;

    const existing = idVal ? habitsCfg.find((h) => h.id === idVal) : null;
    const tipo = document.getElementById('hfTipo').value;
    const grupo = document.getElementById('hfGrupo').value || 'cuidado';
    const meta_schema = existing?.meta_schema?.momento ? { momento: [...existing.meta_schema.momento] } : {};
    meta_schema.icono = icono;
    meta_schema.grupo = grupo;
    if (tipo === 'con_datos') {
      if (document.getElementById('hfMetaMin').checked) meta_schema.minutos = true;
      if (document.getElementById('hfMetaPct').checked) {
        meta_schema.porcentaje = true;
        meta_schema.porcentaje_label = existing?.meta_schema?.porcentaje_label || '%';
      }
      if (document.getElementById('hfMetaInt').checked) meta_schema.intensidad = true;
      if (document.getElementById('hfMetaOpt').checked) {
        const opts = document.getElementById('hfMetaOptList').value.split(',').map((x) => normalizeSlug(x)).filter(Boolean);
        if (opts.length) meta_schema.opciones = opts;
      }
    }

    const updated = {
      id: existing ? existing.id : (normalizeSlug(nombre).replace(/-/g, '_') || `hab_${uid()}`),
      icono,
      nombre,
      tipo,
      grupo,
      vinculable: existing ? (existing.vinculable !== undefined ? existing.vinculable : isHabitLinkable({ id: existing.id, tipo })) : (tipo !== 'restriccion'),
      estado_vida: document.getElementById('hfEstadoVida').value,
      cadencia: document.getElementById('hfCadencia').value,
      semanal_n: document.getElementById('hfCadencia').value === 'semanal_n' ? Number(document.getElementById('hfSemanalN').value || 3) : 0,
      franja: document.getElementById('hfFranja').value,
      categoria_default: document.getElementById('hfCategoria').value,
      micro_victoria: document.getElementById('hfMicroVictoria').checked,
      meta_schema
    };

    if (existing) {
      Object.assign(existing, updated);
    } else {
      if (habitsCfg.some((h) => h.id === updated.id)) updated.id = `${updated.id}_${Date.now().toString(36).slice(-3)}`;
      habitsCfg.push(updated);
    }
    saveHabitsCfg(true);
    document.getElementById('habitForm').classList.add('hidden');
    renderHabitsConfig();
    renderAll();
    showToast(`Hábito "${nombre}" guardado`);
  }

  // ---------- Plantillas Config Modal ----------
  function renderTemplatesConfig() {
    const proposed = templatesCfg.filter((t) => t.rol === 'propuesto');
    const free = templatesCfg.filter((t) => t.rol === 'libre');

    const mountList = (containerId, list) => {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      wrap.innerHTML = '';
      list.forEach((t) => {
        const row = document.createElement('div');
        row.className = 'habit-cfg-row';
        const scopeLbl = t.alcance === 'sintesis' ? 'Síntesis' : (t.alcance === 'mixto' ? 'Mixto' : 'Instante');
        const stLbl = t.estado_vida === 'activo' ? '🟢 Activa' : (t.estado_vida === 'sugerencia' ? '💡 Sugerencia' : '⏸️ Pausada');
        const info = `${scopeLbl} · ${stLbl}${t.factores_catalogo ? ` · Catálogo: ${t.factores_catalogo}` : ''}`;
        row.innerHTML = `
          <span class="habit-icon">${escapeHtml(t.icono)}</span>
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.86rem;font-weight:600;">${escapeHtml(t.nombre_largo || t.nombre)}</div>
            <div class="subtext">${escapeHtml(info)}</div>
          </div>
          <div class="day-nav-group" data-btns></div>
        `;
        const btnWrap = row.querySelector('[data-btns]');
        if (t.fija) {
          btnWrap.innerHTML = '<span class="pill">🔒 Fija</span>';
        } else {
          const isAct = t.estado_vida === 'activo';
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-xs' + (isAct ? '' : ' btn-primary');
          b.textContent = isAct ? '⏸️ Pausar' : '➕ Activar';
          b.addEventListener('click', () => {
            t.estado_vida = isAct ? 'pausado' : 'activo';
            saveTemplatesCfg(true);
            renderTemplatesConfig();
            renderAll();
            showToast(`${t.icono} "${t.nombre_largo || t.nombre}" → ${t.estado_vida === 'activo' ? 'Activa' : 'Pausada'}`);
          });
          btnWrap.appendChild(b);
        }
        wrap.appendChild(row);
      });
    };

    mountList('templatesProposedCfgList', proposed);
    mountList('templatesFreeCfgList', free);
  }

  // ---------- Generalized Factor Catalog Selector ----------
  function getMergedFactorCatalog(catalogKey) {
    const base = DEFAULT_FACTOR_CATALOGS[catalogKey] || {};
    const store = catalogKey === 'laboral'
      ? (customCatalog.labTags || {})
      : (customCatalog.templateTags?.[catalogKey] || {});
    const merged = {};
    for (const fam of Object.keys(base)) {
      const extra = store[fam] || [];
      merged[fam] = [...new Set([...base[fam], ...extra])];
    }
    return merged;
  }

  function renderRegFactors() {
    const selectedWrap = document.getElementById('regSelectedFactors');
    const countEl = document.getElementById('regFactorCount');
    if (!selectedWrap || !countEl) return;
    countEl.textContent = `${regDraft.factores.length} / 4`;
    selectedWrap.innerHTML = '';

    regDraft.factores.forEach((tag) => {
      const chip = document.createElement('span');
      chip.className = 'chip selected';
      chip.innerHTML = `${escapeHtml(tag)} <span class="x-btn">×</span>`;
      chip.addEventListener('click', () => {
        regDraft.factores = regDraft.factores.filter((t) => t !== tag);
        renderRegFactors();
        const q = document.getElementById('regFactorSearch')?.value || '';
        if (!document.getElementById('regFactorDropdown').classList.contains('hidden')) {
          renderRegFactorDropdown(q);
        }
      });
      selectedWrap.appendChild(chip);
    });
  }

  function renderRegFactorDropdown(queryText) {
    const dd = document.getElementById('regFactorDropdown');
    const tpl = getTemplateById(regDraft.plantilla_id);
    if (!dd || !tpl.factores_catalogo) return;

    const catalogKey = tpl.factores_catalogo;
    const base = DEFAULT_FACTOR_CATALOGS[catalogKey] || {};
    const catalog = getMergedFactorCatalog(catalogKey);
    const qNorm = normalizeSlug(queryText || '');
    dd.innerHTML = '';
    let exactMatch = false;
    let totalMatches = 0;

    for (const [fam, tags] of Object.entries(catalog)) {
      const matches = tags.filter((t) => !qNorm || t.includes(qNorm));
      if (tags.includes(qNorm)) exactMatch = true;
      if (!matches.length) continue;
      totalMatches += matches.length;

      const title = document.createElement('div');
      title.className = 'tag-family-title';
      title.textContent = fam;
      dd.appendChild(title);

      const list = document.createElement('div');
      list.className = 'chip-list';
      matches.forEach((t) => {
        const isSel = regDraft.factores.includes(t);
        const chip = document.createElement('span');
        chip.className = 'chip' + (isSel ? ' selected' : '');
        chip.textContent = t;
        chip.addEventListener('click', () => {
          if (isSel) {
            regDraft.factores = regDraft.factores.filter((x) => x !== t);
          } else {
            if (regDraft.factores.length >= 4) {
              showToast('Máximo 4 factores por registro');
              return;
            }
            regDraft.factores.push(t);
          }
          renderRegFactors();
          renderRegFactorDropdown(document.getElementById('regFactorSearch').value);
        });
        list.appendChild(chip);
      });
      dd.appendChild(list);
    }

    if (qNorm && !exactMatch) {
      const words = qNorm.split('-').filter(Boolean);
      const box = document.createElement('div');
      box.className = 'create-tag-box';
      if (words.length > 3) {
        box.innerHTML = `<span class="subtext">Regla atómica: usa de 1 a 3 palabras (ahora: ${words.length}).</span>`;
      } else {
        const sel = document.createElement('select');
        sel.style.cssText = 'width:auto;padding:6px;font-size:0.76rem;';
        Object.keys(base).forEach((f) => {
          const opt = document.createElement('option');
          opt.value = f;
          opt.textContent = f;
          sel.appendChild(opt);
        });
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-sm btn-primary';
        btn.textContent = `+ Crear "${qNorm}"`;
        btn.addEventListener('click', () => {
          const fam = sel.value;
          if (catalogKey === 'laboral') {
            customCatalog.labTags[fam] = customCatalog.labTags[fam] || [];
            if (!customCatalog.labTags[fam].includes(qNorm)) customCatalog.labTags[fam].push(qNorm);
          } else {
            customCatalog.templateTags = customCatalog.templateTags || {};
            customCatalog.templateTags[catalogKey] = customCatalog.templateTags[catalogKey] || {};
            customCatalog.templateTags[catalogKey][fam] = customCatalog.templateTags[catalogKey][fam] || [];
            if (!customCatalog.templateTags[catalogKey][fam].includes(qNorm)) {
              customCatalog.templateTags[catalogKey][fam].push(qNorm);
            }
          }
          saveCustomCatalog();
          if (regDraft.factores.length < 4 && !regDraft.factores.includes(qNorm)) {
            regDraft.factores.push(qNorm);
          }
          document.getElementById('regFactorSearch').value = '';
          renderRegFactors();
          renderRegFactorDropdown('');
          showToast(`Etiqueta "${qNorm}" añadida`);
        });
        box.appendChild(sel);
        box.appendChild(btn);
      }
      dd.appendChild(box);
    } else if (!totalMatches) {
      dd.innerHTML = '<span class="subtext">Sin coincidencias.</span>';
    }
  }

  // ---------- BloquesTiempo (Timeline + Composición) ----------
  function addBlockManual(categoria) {
    const defaultStart = Math.max(TRAMO_MIN, Math.min(TRAMO_MAX - 60, Math.round(nowLogicalMins() / 15) * 15 - 60));
    state.bloques_tiempo.push({
      id: uid(),
      dia_logico: state.dia_logico,
      inicio_min: defaultStart,
      fin_min: Math.min(TRAMO_MAX, defaultStart + 60),
      categoria,
      origen: 'manual',
      limite: { tope_min: null, exceso_min: 0 },
      calidad: { pureza: 'limpio', intencion: '' },
      coactividades: [],
      vinculos: []
    });
    saveDayLocal();
    renderBlocks();
  }

  function splitBlock(blockId) {
    const idx = state.bloques_tiempo.findIndex((b) => b.id === blockId);
    if (idx < 0) return;
    const tr = state.bloques_tiempo[idx];
    const dur = tr.fin_min - tr.inicio_min;
    if (dur < 10) {
      showToast('Necesita al menos 10 min para partir');
      return;
    }
    const mid = Math.max(tr.inicio_min + 5, Math.min(tr.fin_min - 5, Math.round((tr.inicio_min + dur / 2) / 5) * 5));
    const origEnd = tr.fin_min;
    tr.fin_min = mid;
    if (tr.limite?.tope_min !== null && tr.limite?.tope_min !== undefined) {
      tr.limite.exceso_min = Math.max(0, tr.fin_min - Math.max(tr.inicio_min, tr.limite.tope_min));
    }

    const second = {
      id: uid(),
      dia_logico: state.dia_logico,
      inicio_min: mid,
      fin_min: origEnd,
      categoria: tr.categoria,
      origen: tr.origen,
      limite: { tope_min: null, exceso_min: 0 },
      calidad: { pureza: tr.calidad?.pureza || 'limpio', intencion: tr.calidad?.intencion || '' },
      coactividades: [...(tr.coactividades || [])],
      vinculos: (tr.vinculos || []).map((v) => ({ tipo: v.tipo, ref_id: v.ref_id }))
    };
    state.bloques_tiempo.splice(idx + 1, 0, second);
    saveDayLocal();
    renderBlocks();
    showToast(`Bloque partido en ${minsToHHMM(mid)}`);
  }

  function isoToLogicalMins(isoStr) {
    if (!isoStr) return null;
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return null;
    let m = d.getHours() * 60 + d.getMinutes();
    if (m < 300) m += 1440;
    return m;
  }

  function renderTimelineBar() {
    const wrap = document.getElementById('timelineBarWrap');
    const blocks = state.bloques_tiempo;
    const axisMin = SUENO_FULL_MIN; // 05:00 (300)
    const axisMax = SUENO_FULL_MAX; // 05:00+ (1740)
    const span = axisMax - axisMin; // 1440 (24h)

    let workBandHtml = '';
    if (state.tipo_dia === 'laborable') {
      const wStart = ((480 - axisMin) / span) * 100; // 08:00
      const wWidth = ((960 - 480) / span) * 100;     // 16:00
      workBandHtml = `<div class="timeline-work-band" style="left:${wStart}%;width:${wWidth}%;" title="Jornada laboral (08:00–16:00)"></div>`;
    }

    const tickMarks = [
      { min: 360, lbl: '6' },
      { min: 540, lbl: '9' },
      { min: 720, lbl: '12' },
      { min: 900, lbl: '15' },
      { min: 1080, lbl: '18' },
      { min: 1260, lbl: '21' },
      { min: 1440, lbl: '24' }
    ];
    const tickLinesHtml = tickMarks
      .map((t) => `<div class="timeline-tick-line" style="left:${((t.min - axisMin) / span) * 100}%;"></div>`)
      .join('');
    const tickLabelsHtml = tickMarks
      .map((t) => `<span class="timeline-tick-lbl" style="left:${((t.min - axisMin) / span) * 100}%;">${t.lbl}</span>`)
      .join('');

    let segsHtml = '';
    blocks.forEach((b) => {
      const startPct = ((b.inicio_min - axisMin) / span) * 100;
      const totalDur = Math.max(0, b.fin_min - b.inicio_min);
      if (b.calidad?.pureza === 'deriva_total') {
        segsHtml += `<div class="timeline-seg seg-deriva" style="left:${startPct}%;width:${Math.max(0.6, (totalDur / span) * 100)}%;" title="${escapeHtml(CAT_LABELS[b.categoria])} (deriva total)"></div>`;
      } else if (b.categoria === 'descanso' && b.limite?.tope_min !== null && b.fin_min > b.limite.tope_min) {
        const cleanEnd = Math.max(b.inicio_min, b.limite.tope_min);
        const cleanDur = Math.max(0, cleanEnd - b.inicio_min);
        const overDur = Math.max(0, b.fin_min - cleanEnd);
        if (cleanDur > 0) {
          segsHtml += `<div class="timeline-seg seg-descanso" style="left:${startPct}%;width:${Math.max(0.6, (cleanDur / span) * 100)}%;" title="Descanso limpio ${cleanDur}m"></div>`;
        }
        const overStartPct = ((cleanEnd - axisMin) / span) * 100;
        segsHtml += `<div class="timeline-seg seg-deriva" style="left:${overStartPct}%;width:${Math.max(0.6, (overDur / span) * 100)}%;" title="Exceso deriva ${overDur}m"></div>`;
      } else {
        const cls = CAT_COLORS[b.categoria] || 'seg-gestion';
        segsHtml += `<div class="timeline-seg ${cls}" style="left:${startPct}%;width:${Math.max(0.6, (totalDur / span) * 100)}%;" title="${escapeHtml(CAT_LABELS[b.categoria])} ${minsToHHMM(b.inicio_min)}–${minsToHHMM(b.fin_min)}"></div>`;
      }
    });

    const exprPinsHtml = (state.registros_emocionales || [])
      .map((rec) => {
        const exM = isoToLogicalMins(rec.timestamp_iso);
        if (exM === null || exM < axisMin || exM > axisMax) return '';
        const tpl = getTemplateById(rec.plantilla_id);
        const pct = ((exM - axisMin) / span) * 100;
        const hhmm = minsToHHMM(exM);
        const preview = (rec.texto || rec.positivo || rec.emociones.join(', ') || tpl.nombre_largo || tpl.nombre).slice(0, 36);
        const pinCls = tpl.pin_cls || 'pin-purple';
        return `<div class="timeline-expr-pin ${pinCls}" style="left:${pct}%;" title="${escapeHtml(tpl.icono)} ${hhmm} · ${escapeHtml(tpl.nombre_largo || tpl.nombre)}: ${escapeHtml(preview)}"></div>`;
      })
      .join('');

    wrap.innerHTML = `
      <div class="timeline-bar">${workBandHtml}${tickLinesHtml}${segsHtml}${exprPinsHtml}</div>
      <div class="timeline-ticks">${tickLabelsHtml}</div>
      <div class="timeline-legend">
        <span><span class="legend-dot seg-foco"></span>Foco</span>
        <span><span class="legend-dot seg-gestion"></span>Gestión</span>
        <span><span class="legend-dot seg-social"></span>Social</span>
        <span><span class="legend-dot seg-descanso"></span>Descanso</span>
        <span><span class="legend-dot seg-cuidado"></span>Cuidado</span>
        <span><span class="legend-dot seg-deriva"></span>Deriva</span>
        <span><span class="legend-diamond"></span>Registro</span>
      </div>
    `;
  }

  function renderBlocks() {
    renderTimelineBar();
    const wrap = document.getElementById('tramosList');
    wrap.innerHTML = '';

    if (!state.bloques_tiempo.length) {
      wrap.innerHTML = '<p class="subtext" style="margin-bottom:6px;">Sin bloques registrados aún. Inicia una sesión en En vivo o añade uno abajo.</p>';
      renderGlobalCoactivities();
      return;
    }

    const sorted = [...state.bloques_tiempo].sort((a, b) => a.inicio_min - b.inicio_min);
    sorted.forEach((tr) => {
      const card = document.createElement('div');
      const isDerivaCard = tr.calidad?.pureza === 'deriva_total';
      card.className = `tramo-card cat-${isDerivaCard ? 'deriva' : tr.categoria}`;
      const dur = Math.max(0, tr.fin_min - tr.inicio_min);
      const axisMin = Math.min(TRAMO_MIN, tr.inicio_min);
      const axisMax = Math.max(TRAMO_MAX, tr.fin_min);
      const exceso = tr.categoria === 'descanso' && tr.limite?.tope_min !== null
        ? Math.max(0, tr.fin_min - Math.max(tr.inicio_min, tr.limite.tope_min))
        : 0;

      const catOpts = Object.keys(CAT_LABELS)
        .map((c) => `<option value="${c}" ${tr.categoria === c ? 'selected' : ''}>${CAT_LABELS[c]}</option>`)
        .join('');
      const purOpts = Object.keys(PURITY_LABELS)
        .map((p) => `<option value="${p}" ${(tr.calidad?.pureza || 'limpio') === p ? 'selected' : ''}>${PURITY_LABELS[p]}</option>`)
        .join('');
      const intOpts = INTENCION_OPTIONS
        .map((o) => `<option value="${o.value}" ${(tr.calidad?.intencion || '') === o.value ? 'selected' : ''}>${o.label}</option>`)
        .join('');

      const synthRec = (state.registros_emocionales || []).find(
        (r) => r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === tr.id
      );
      const synthPillHtml = synthRec
        ? `<span class="synth-pin-pill" title="Síntesis vinculada a este bloque">📊 ${synthRec.metricas?.balance !== null && synthRec.metricas?.balance !== undefined ? `Bal ${formatSigned(synthRec.metricas.balance)}` : 'Síntesis'}</span>`
        : '';

      const matchingInstant = (state.registros_emocionales || []).filter((r) => {
        if (r.rol !== 'libre') return false;
        const em = isoToLogicalMins(r.timestamp_iso);
        return em !== null && em >= tr.inicio_min && em <= tr.fin_min;
      });
      const exprPillsHtml = matchingInstant
        .map((r) => {
          const tpl = getTemplateById(r.plantilla_id);
          return `<span class="expr-pin-pill" title="${escapeHtml(tpl.nombre_largo || tpl.nombre)} en esta hora">${escapeHtml(tpl.icono)} ${minsToHHMM(isoToLogicalMins(r.timestamp_iso))}</span>`;
        })
        .join('');

      card.innerHTML = `
        <div class="tramo-head">
          <div class="day-nav-group" style="flex-wrap:wrap;">
            <select class="tramo-cat-sel" data-cat>${catOpts}</select>
            ${tr.origen === 'habito' ? '<span class="pill ok">hábito</span>' : ''}
            ${synthPillHtml}
            ${exprPillsHtml}
          </div>
          <div class="day-nav-group">
            <span class="tramo-time" data-tr-time>${minsToHHMM(tr.inicio_min)}–${minsToHHMM(tr.fin_min)} (${dur}m)</span>
            <button type="button" class="btn-xs btn-ghost" data-synth title="Síntesis emocional de este bloque">${synthRec ? '📊' : '✍️'}</button>
            <button type="button" class="btn-xs btn-ghost" data-split title="Partir bloque en dos">✂</button>
            <button type="button" class="btn-xs btn-ghost" data-del title="Eliminar bloque">✕</button>
          </div>
        </div>
        ${exceso > 0 ? `<div class="tramo-tope-note">Tope ${minsToHHMM(tr.limite.tope_min)} → ${Math.max(0, dur - exceso)}m descanso + ${exceso}m deriva</div>` : ''}
        <div class="dual-range-wrap">
          <div class="dual-track"></div>
          <div class="dual-fill" data-fill></div>
          <input type="range" min="${axisMin}" max="${axisMax}" step="5" value="${tr.inicio_min}" data-start />
          <input type="range" min="${axisMin}" max="${axisMax}" step="5" value="${tr.fin_min}" data-end />
        </div>
        <div class="slider-anchors"><span>${minsToHHMM(axisMin)}</span><span>${minsToHHMM((axisMin + axisMax) / 2)}</span><span>${minsToHHMM(axisMax)}</span></div>
        <div class="tramo-controls-row">
          <select data-purity>${purOpts}</select>
          <select data-intencion>${intOpts}</select>
        </div>
        <div class="chip-list" data-coact></div>
        <div class="chip-list" data-links></div>
      `;

      const inStart = card.querySelector('[data-start]');
      const inEnd = card.querySelector('[data-end]');
      const fill = card.querySelector('[data-fill]');
      const timeLbl = card.querySelector('[data-tr-time]');

      const paintDual = () => {
        const sPct = ((tr.inicio_min - axisMin) / (axisMax - axisMin)) * 100;
        const ePct = ((tr.fin_min - axisMin) / (axisMax - axisMin)) * 100;
        fill.style.left = `${sPct}%`;
        fill.style.width = `${Math.max(1, ePct - sPct)}%`;
        const curDur = tr.fin_min - tr.inicio_min;
        timeLbl.textContent = `${minsToHHMM(tr.inicio_min)}–${minsToHHMM(tr.fin_min)} (${curDur}m)`;
      };
      paintDual();

      inStart.addEventListener('input', () => {
        let v = Number(inStart.value);
        if (v > tr.fin_min - 5) { v = tr.fin_min - 5; inStart.value = v; }
        tr.inicio_min = v;
        if (tr.categoria === 'descanso' && tr.limite?.tope_min !== null) {
          tr.limite.exceso_min = Math.max(0, tr.fin_min - Math.max(tr.inicio_min, tr.limite.tope_min));
        }
        paintDual();
        saveDayLocal();
        renderTimelineBar();
        renderGlobalCoactivities();
      });
      inEnd.addEventListener('input', () => {
        let v = Number(inEnd.value);
        if (v < tr.inicio_min + 5) { v = tr.inicio_min + 5; inEnd.value = v; }
        tr.fin_min = v;
        if (tr.categoria === 'descanso' && tr.limite?.tope_min !== null) {
          tr.limite.exceso_min = Math.max(0, tr.fin_min - Math.max(tr.inicio_min, tr.limite.tope_min));
        }
        paintDual();
        saveDayLocal();
        renderTimelineBar();
        renderGlobalCoactivities();
      });

      card.querySelector('[data-cat]').addEventListener('change', (e) => {
        tr.categoria = e.target.value;
        saveDayLocal();
        renderAll();
      });
      card.querySelector('[data-purity]').addEventListener('change', (e) => {
        tr.calidad = Object.assign({}, tr.calidad, { pureza: e.target.value });
        saveDayLocal();
        renderTimelineBar();
        renderGlobalCoactivities();
        renderAuditSummary();
      });
      card.querySelector('[data-intencion]').addEventListener('change', (e) => {
        tr.calidad = Object.assign({}, tr.calidad, { intencion: e.target.value });
        saveDayLocal();
      });
      card.querySelector('[data-synth]').addEventListener('click', () => openRegistroModal({ bloqueTiempoId: tr.id }));
      card.querySelector('[data-split]').addEventListener('click', () => splitBlock(tr.id));
      card.querySelector('[data-del]').addEventListener('click', () => {
        state.bloques_tiempo = state.bloques_tiempo.filter((x) => x.id !== tr.id);
        state.registros_emocionales = state.registros_emocionales.filter(
          (r) => !(r.plantilla_id === 'sintesis_bloque' && r.bloque_tiempo_id === tr.id)
        );
        Object.values(state.registros_habito).forEach((r) => {
          if (r.bloque_id === tr.id) r.bloque_id = null;
        });
        saveDayLocal();
        renderAll();
      });

      // Coactivities chips
      const coWrap = card.querySelector('[data-coact]');
      COACTIVITIES.forEach((c) => {
        const isSel = (tr.coactividades || []).includes(c.id);
        const chip = document.createElement('span');
        chip.className = 'chip' + (isSel ? ' selected' : '');
        chip.innerHTML = getCoactChipHtml(c);
        chip.addEventListener('click', () => {
          const list = tr.coactividades || [];
          tr.coactividades = list.includes(c.id) ? list.filter((x) => x !== c.id) : [...list, c.id];
          saveDayLocal();
          renderBlocks();
        });
        coWrap.appendChild(chip);
      });

      // Linked items chips
      const lWrap = card.querySelector('[data-links]');
      (tr.vinculos || []).forEach((v) => {
        const chip = document.createElement('span');
        chip.className = 'chip selected';
        chip.innerHTML = `${v.tipo === 'tarea' ? '📌 ' : '★ '}${escapeHtml(getLinkDisplayName(v))} <span class="x-btn">×</span>`;
        chip.addEventListener('click', () => {
          tr.vinculos = tr.vinculos.filter((x) => !(x.tipo === v.tipo && x.ref_id === v.ref_id));
          saveDayLocal();
          renderBlocks();
          renderLiveTasks();
        });
        lWrap.appendChild(chip);
      });

      wrap.appendChild(card);
    });
    renderGlobalCoactivities();
  }

  // ---------- Sleep Selector (24h + contextual zoom) ----------
  function renderSueno() {
    const range = document.getElementById('suenoRange');
    const valEl = document.getElementById('suenoVal');
    const fill = document.getElementById('suenoFill');
    const minLbl = document.getElementById('suenoMinLbl');
    const maxLbl = document.getElementById('suenoMaxLbl');
    const modeLbl = document.getElementById('suenoModeLbl');
    const btnZoom = document.getElementById('btnSuenoZoom');

    const zoomCfg = state.tipo_dia === 'finde_festivo' ? SUENO_ZOOM_FINDE : SUENO_ZOOM_LAB;
    const val = state.sobremesa_tarde.hora_acostarse_min;
    const outOfZoom = val !== null && (val < zoomCfg.min || val > zoomCfg.max);
    const useFull = suenoFull24h || outOfZoom;
    const min = useFull ? SUENO_FULL_MIN : zoomCfg.min;
    const max = useFull ? SUENO_FULL_MAX : zoomCfg.max;

    range.min = min;
    range.max = max;
    minLbl.textContent = minsToHHMM(min);
    maxLbl.textContent = minsToHHMM(max);
    modeLbl.textContent = useFull ? 'Rango 24h completo' : zoomCfg.label;
    btnZoom.textContent = useFull ? 'Zoom' : 'Ver 24h';

    if (val === null || val === undefined) {
      valEl.textContent = '—';
      valEl.classList.add('is-null');
      range.classList.add('is-null');
      range.value = Math.round((min + max) / 2);
      fill.style.opacity = '0';
    } else {
      valEl.textContent = minsToHHMM(val);
      valEl.classList.remove('is-null');
      range.classList.remove('is-null');
      range.value = val;
      const pct = ((val - min) / (max - min)) * 100;
      fill.style.opacity = '1';
      fill.style.left = '0%';
      fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      fill.style.background = 'var(--blue)';
    }

    const noteEl = document.getElementById('sleepCalcNote');
    if (noteEl) {
      const sleepInfo = computeSleepDurationMins(state);
      if (sleepInfo) {
        noteEl.textContent = `☀️ Despertar ${sleepInfo.wakeHHMM} − 🛏️ Ayer ${sleepInfo.prevBedHHMM} = ${formatHoursMins(sleepInfo.mins)}`;
      } else if (state.checkins.despertar) {
        noteEl.textContent = `☀️ Despertar ${state.checkins.despertar} (falta hora de acostarse de ayer para calcular sueño)`;
      } else {
        noteEl.textContent = '';
      }
    }

    renderCierreNocturnoSlot();
  }

  function renderCierreNocturnoSlot() {
    const slot = document.getElementById('cierreNocturnoSlot');
    if (!slot) return;
    slot.innerHTML = '';
    if (!isTplActive('cierre_nocturno')) return;
    const rec = getProposedRecord(state, 'cierre_nocturno');
    const done = isRecordComplete(rec);
    const card = document.createElement('div');
    card.className = 'cierre-nocturno-card';
    const summaryTxt = done
      ? `Día ${rec.metricas?.percepcion_dia !== null && rec.metricas?.percepcion_dia !== undefined ? formatSigned(rec.metricas.percepcion_dia) : '—'} · Ahora ${rec.metricas?.sensacion_acostarse !== null && rec.metricas?.sensacion_acostarse !== undefined ? formatSigned(rec.metricas.sensacion_acostarse) : '—'}`
      : 'Percepción global del día + sensación al acostarme';
    card.innerHTML = `
      <div style="min-width:0;">
        <div style="font-size:0.86rem;font-weight:700;">🌙 Cierre nocturno ${done ? '<span class="pill ok">✅</span>' : ''}</div>
        <div class="subtext mono">${escapeHtml(summaryTxt)}</div>
      </div>
      <button type="button" class="btn-xs ${done ? '' : 'btn-primary'}">${done ? '✏️ Editar' : '🌙 Valorar'}</button>
    `;
    card.querySelector('button').addEventListener('click', () => openRegistroModal({ plantillaId: 'cierre_nocturno' }));
    slot.appendChild(card);
  }

  // ---------- Symmetric Global Coactivities (Minutes) ----------
  function renderGlobalCoactivities() {
    const list = document.getElementById('globalCoactList');
    const sumEl = document.getElementById('sumGlobalCoact');
    if (!list) return;

    const m = computeDayMetrics(state);
    let totalEffective = 0;
    let overrideCount = 0;
    list.innerHTML = '';

    COACTIVITIES.forEach((c) => {
      const st = m.coact_stats[c.id] || { auto_min: 0, limpio_min: 0, deriva_min: 0, override_min: null, efectivo_min: 0 };
      totalEffective += st.efectivo_min;
      if (st.override_min !== null) overrideCount++;

      const row = document.createElement('div');
      row.className = 'global-coact-row';
      const driftBadge = st.deriva_min > 0 ? ` <span class="pill err">🌀 ${st.deriva_min}m</span>` : '';
      const ovBadge = st.override_min !== null ? ' <span class="pill warn">Manual</span>' : '';

      row.innerHTML = `
        <div class="global-coact-meta">
          <span class="global-coact-name">${getCoactChipHtml(c)}${ovBadge}</span>
          <span class="subtext mono">Auto: ${st.auto_min}m${driftBadge}</span>
        </div>
        <div class="global-coact-ctrl">
          <input type="number" min="0" max="1440" step="5" placeholder="${st.auto_min}" value="${st.override_min !== null ? st.override_min : ''}" aria-label="${escapeHtml(c.text)} minutos globales" />
          <span class="subtext">m</span>
          <button type="button" class="btn-xs btn-ghost" data-add15 title="Sumar 15 min">+15</button>
          ${st.override_min !== null ? '<button type="button" class="btn-xs btn-ghost" data-reset-auto title="Volver al cálculo automático">↺</button>' : ''}
        </div>
      `;

      const input = row.querySelector('input');
      input.addEventListener('change', () => {
        const raw = input.value.trim();
        if (raw === '') {
          delete state.coactividades_globales[c.id];
        } else {
          state.coactividades_globales[c.id] = Math.max(0, Math.round(Number(raw) || 0));
        }
        saveDayLocal();
        renderGlobalCoactivities();
      });
      row.querySelector('[data-add15]').addEventListener('click', () => {
        const cur = state.coactividades_globales[c.id] !== undefined ? Number(state.coactividades_globales[c.id]) : st.auto_min;
        state.coactividades_globales[c.id] = Math.min(1440, cur + 15);
        saveDayLocal();
        renderGlobalCoactivities();
      });
      row.querySelector('[data-reset-auto]')?.addEventListener('click', () => {
        delete state.coactividades_globales[c.id];
        saveDayLocal();
        renderGlobalCoactivities();
      });

      list.appendChild(row);
    });

    if (sumEl) {
      sumEl.textContent = overrideCount > 0 ? `${totalEffective}m (${overrideCount} man.)` : `Auto ${totalEffective}m`;
    }
  }

  // ---------- Unified Registros Viewer & Russell/GEW Grid ----------
  function renderEmotionGrid() {
    const grid = document.getElementById('emoGrid');
    document.getElementById('emoCount').textContent = `${regDraft.emociones.length} / 3`;
    grid.innerHTML = '';

    for (const [quadKey, qData] of Object.entries(DEFAULT_EMOTIONS)) {
      const items = [...new Set([...qData.items, ...(customCatalog.emotions[quadKey] || [])])];
      const box = document.createElement('div');
      box.className = `emo-quad quad-${quadKey}`;
      box.innerHTML = `<div class="emo-quad-title">${escapeHtml(qData.label)}</div>`;
      const list = document.createElement('div');
      list.className = 'chip-list';

      items.forEach((em) => {
        const isSel = regDraft.emociones.includes(em);
        const chip = document.createElement('span');
        chip.className = 'chip' + (isSel ? ' selected' : '');
        chip.textContent = getEmotionLabel(em);
        chip.addEventListener('click', () => {
          if (isSel) {
            regDraft.emociones = regDraft.emociones.filter((x) => x !== em);
          } else {
            if (regDraft.emociones.length >= 3) {
              showToast('Máximo 3 emociones por registro');
              return;
            }
            regDraft.emociones.push(em);
          }
          renderEmotionGrid();
        });
        list.appendChild(chip);
      });
      box.appendChild(list);
      grid.appendChild(box);
    }
  }

  function formatRecordMetricsHtml(rec, tpl) {
    const pills = [];
    (tpl.sliders || []).forEach((s) => {
      const v = rec.metricas?.[s.key];
      if (v === null || v === undefined || Number.isNaN(Number(v))) return;
      const cls = s.color === 'var(--red)' ? 'err' : (s.bipolar && Number(v) < 0 ? 'err' : 'accent');
      const shortIcon = s.label.split(' ')[0];
      const valStr = s.bipolar ? formatSigned(v) : Number(v).toFixed(2);
      pills.push(`<span class="pill ${cls}">${escapeHtml(shortIcon)} ${escapeHtml(valStr)}</span>`);
    });
    return pills.join('');
  }

  function renderRegistros() {
    const propWrap = document.getElementById('proposedRegistrosList');
    const freeWrap = document.getElementById('freeRegistrosList');
    const freeCount = document.getElementById('freeRegistrosCount');
    if (!propWrap || !freeWrap) return;

    // 1. Propuestos (1 al día)
    propWrap.innerHTML = '';
    const isLab = state.tipo_dia === 'laborable';
    const proposedTpls = templatesCfg.filter((t) => t.rol === 'propuesto' && t.estado_vida === 'activo');
    if (!proposedTpls.length) {
      propWrap.innerHTML = '<span class="subtext">Sin registros propuestos activos (configura en ⚙️ → ✍️ Plantillas).</span>';
    } else {
      proposedTpls.forEach((tpl) => {
        const rec = getProposedRecord(state, tpl.id);
        const done = isRecordComplete(rec);
        const isOptional = tpl.cadencia === 'laborables' && !isLab;
        const row = document.createElement('div');
        row.className = 'proposed-reg-row' + (done ? ' is-done' : '');

        const scopeLbl = tpl.alcance === 'sintesis' ? 'Síntesis' : (tpl.alcance === 'mixto' ? 'Mixto' : 'Instante');
        const metricsHtml = rec ? formatRecordMetricsHtml(rec, tpl) : '';
        const extraN = (rec?.factores || []).length;
        const extraTxt = extraN ? ` · ${extraN} fact.` : '';

        row.innerHTML = `
          <div class="proposed-reg-main">
            <span class="habit-icon">${escapeHtml(tpl.icono)}</span>
            <div style="min-width:0;flex:1;">
              <div class="proposed-reg-title">
                <span>${escapeHtml(tpl.nombre_largo || tpl.nombre)}</span>
                <span class="pill">${scopeLbl}</span>
                ${isOptional ? '<span class="pill">🌴 Opc.</span>' : ''}
              </div>
              <div class="expr-head-meta" style="margin-top:3px;">
                ${done ? `<span class="pill ok">✅</span>${metricsHtml}<span class="subtext">${escapeHtml(extraTxt)}</span>` : `<span class="subtext">${rec ? 'En curso' : '⏳ Pendiente'}</span>`}
              </div>
            </div>
          </div>
          <div class="day-nav-group">
            <button type="button" class="btn-xs ${done ? '' : 'btn-primary'}" data-open>${rec ? '✏️' : 'Abrir'}</button>
            ${rec ? '<button type="button" class="btn-xs btn-ghost" data-del title="Borrar registro">✕</button>' : ''}
          </div>
        `;
        row.querySelector('[data-open]').addEventListener('click', () => openRegistroModal({ plantillaId: tpl.id }));
        row.querySelector('[data-del]')?.addEventListener('click', () => {
          state.registros_emocionales = state.registros_emocionales.filter((r) => r.id !== rec.id);
          saveDayLocal();
          renderAll();
        });
        propWrap.appendChild(row);
      });
    }

    // 2. Libres + Síntesis de bloque
    const freeList = (state.registros_emocionales || [])
      .filter((r) => r.rol !== 'propuesto')
      .sort((a, b) => new Date(b.timestamp_iso) - new Date(a.timestamp_iso));
    if (freeCount) freeCount.textContent = String(freeList.length);
    freeWrap.innerHTML = '';

    if (!freeList.length) {
      freeWrap.innerHTML = '<p class="subtext">Sin registros libres hoy. Usa el botón central <strong>✍️ + Nota</strong> o el botón <strong>✍️</strong> de cualquier bloque.</p>';
      return;
    }

    freeList.forEach((rec) => {
      const tpl = getTemplateById(rec.plantilla_id);
      const div = document.createElement('div');
      div.className = 'expr-item';
      const hhmm = new Date(rec.timestamp_iso).toTimeString().slice(0, 5);
      const bloqueLbl = BLOQUE_BADGES[rec.bloque] || rec.bloque;
      const metricsHtml = formatRecordMetricsHtml(rec, tpl);
      let linkedHtml = '';
      if (rec.plantilla_id === 'sintesis_bloque' && rec.bloque_tiempo_id) {
        const bl = state.bloques_tiempo.find((b) => b.id === rec.bloque_tiempo_id);
        linkedHtml = bl
          ? `<span class="synth-pin-pill">🔗 ${escapeHtml(CAT_LABELS[bl.categoria] || bl.categoria)} ${minsToHHMM(bl.inicio_min)}–${minsToHHMM(bl.fin_min)}</span>`
          : '<span class="synth-pin-pill">🔗 Bloque</span>';
      }
      const factorsHtml = (rec.factores || []).length
        ? `<div class="chip-list" style="margin:4px 0;">${rec.factores.map((f) => `<span class="pill warn">#${escapeHtml(f)}</span>`).join('')}</div>`
        : '';
      const emosHtml = (rec.emociones || []).length
        ? `<div class="chip-list" style="margin:4px 0;">${rec.emociones.map((em) => `<span class="pill purple">${escapeHtml(getEmotionLabel(em))}</span>`).join('')}</div>`
        : '';

      div.innerHTML = `
        <div class="expr-meta">
          <div class="expr-head-meta">
            <span class="pill">${escapeHtml(tpl.icono)} ${escapeHtml(tpl.nombre)}</span>
            <span class="mono">🕒 ${escapeHtml(hhmm)}</span>
            <span class="pill">${escapeHtml(bloqueLbl)}</span>
            ${linkedHtml}
            ${metricsHtml}
          </div>
          <div class="day-nav-group">
            <button type="button" class="btn-xs btn-ghost" data-edit title="Editar registro">✏️</button>
            <button type="button" class="btn-xs btn-ghost" data-del title="Eliminar registro">✕</button>
          </div>
        </div>
        ${factorsHtml}
        ${emosHtml}
        <div class="expr-text-view"></div>
      `;
      const txtEl = div.querySelector('.expr-text-view');
      if (rec.texto) txtEl.textContent = rec.texto;
      else txtEl.classList.add('hidden');
      div.querySelector('[data-edit]').addEventListener('click', () => openRegistroModal({ editId: rec.id }));
      div.querySelector('[data-del]').addEventListener('click', () => {
        state.registros_emocionales = state.registros_emocionales.filter((x) => x.id !== rec.id);
        saveDayLocal();
        renderAll();
      });
      freeWrap.appendChild(div);
    });
  }

  // ---------- Summaries & Audit ----------
  function renderAccordionSummaries() {
    const m = computeDayMetrics(state);
    const wakeDone = Boolean(state.checkins.despertar);
    const hogarTouched = wakeDone || m.habitos_cumplidos > 0 || Boolean(state.checkins.llegada) || Boolean(state.checkins.comer) || Boolean(state.checkins.ducha);
    const hogarParts = [];
    if (wakeDone) hogarParts.push(`☀️ ${state.checkins.despertar}`);
    hogarParts.push(`Hábitos ${m.habitos_cumplidos}/${m.habitos_total}`);
    document.getElementById('dotHogar').className = 'dot-status' + (m.habitos_total > 0 && m.habitos_cumplidos === m.habitos_total ? ' done' : (hogarTouched ? ' partial' : ''));
    document.getElementById('sumHogar').textContent = hogarParts.join(' · ');

    document.getElementById('dotActividad').className = 'dot-status' + (state.bloques_tiempo.length ? ' done' : '');
    document.getElementById('sumActividad').textContent = state.bloques_tiempo.length
      ? `${m.total_registered_min}m${m.foco_min ? ` · Foco ${m.foco_min}m` : ''}${m.deriva_min ? ` · Der ${m.deriva_min}m` : ''}`
      : 'Sin bloques';

    const proposedTpls = templatesCfg.filter((t) => t.rol === 'propuesto' && t.estado_vida === 'activo');
    const propDone = proposedTpls.filter((t) => isRecordComplete(getProposedRecord(state, t.id))).length;
    const freeCount = (state.registros_emocionales || []).filter((r) => r.rol !== 'propuesto').length;
    document.getElementById('dotRegistros').className = 'dot-status' + (propDone === proposedTpls.length && proposedTpls.length > 0 ? ' done' : ((propDone > 0 || freeCount > 0) ? ' partial' : ''));
    document.getElementById('sumRegistros').textContent = `${propDone}/${proposedTpls.length} prop. · ${freeCount} lib.`;

    const cierreDone = state.sobremesa_tarde.hora_acostarse_min !== null;
    const nocturnoDone = isRecordComplete(getProposedRecord(state, 'cierre_nocturno'));
    document.getElementById('dotCierre').className = 'dot-status' + (cierreDone && (!isTplActive('cierre_nocturno') || nocturnoDone) ? ' done' : ((cierreDone || nocturnoDone) ? ' partial' : ''));
    document.getElementById('sumCierre').textContent = cierreDone
      ? `Sueño ${minsToHHMM(state.sobremesa_tarde.hora_acostarse_min)}${m.sueno_calculado_min ? ` (${formatHoursMins(m.sueno_calculado_min)})` : ''}`
      : 'Sueño pendiente';

    const totalBlocks = 4;
    const doneBlocks = (hogarTouched ? 1 : 0) + (state.bloques_tiempo.length ? 1 : 0) + ((propDone > 0 || freeCount > 0) ? 1 : 0) + (cierreDone ? 1 : 0);
    document.getElementById('fichaProgressBadge').textContent = `${doneBlocks}/${totalBlocks}`;
  }

  function renderAuditSummary() {
    const wrap = document.getElementById('auditSummaryLines');
    if (!wrap) return;
    const m = computeDayMetrics(state);
    const coactStr = Object.entries(m.coact_stats)
      .filter(([, st]) => st.efectivo_min > 0 || st.auto_min > 0)
      .map(([k, st]) => `${k}:${st.efectivo_min}m${st.deriva_min ? `(🌀${st.deriva_min}m)` : ''}`)
      .join(', ') || 'ninguna';
    const tasksStr = Object.entries(m.task_mins).map(([id, min]) => `${id}:${min}m`).join(', ') || 'ninguna';
    const duchaReg = state.registros_habito.ducha;
    const duchaPct = duchaReg?.metadatos?.fria_pct !== undefined ? ` (${duchaReg.metadatos.fria_pct}% fría)` : '';
    const csmReg = state.registros_habito.comer_sin_movil;
    const noctRec = getProposedRecord(state, 'cierre_nocturno');
    const sleepInfo = computeSleepDurationMins(state);
    const freeN = (state.registros_emocionales || []).filter((r) => r.rol !== 'propuesto').length;
    const propN = (state.registros_emocionales || []).filter((r) => r.rol === 'propuesto').length;

    const lines = [
      `<strong>Sueño / Hitos:</strong> Despertar ${state.checkins.despertar || 'null'}${sleepInfo ? ` (${formatHoursMins(sleepInfo.mins)})` : ''} · Llegada ${state.checkins.llegada || 'null'}`,
      `<strong>Laboral:</strong> Bal ${state.laboral.balance !== null ? formatSigned(state.laboral.balance) : 'null'} · Desg ${state.laboral.desgaste !== null ? Number(state.laboral.desgaste).toFixed(2) : 'null'} · Fact: ${state.laboral.factores.length || 0}`,
      `<strong>Hogar / Hábitos:</strong> ${state.sobremesa_tarde.recepcion_hogar !== null ? formatSigned(state.sobremesa_tarde.recepcion_hogar) : 'null'} · Ducha: ${duchaReg?.metadatos?.momento || duchaReg?.estado || 'null'}${escapeHtml(duchaPct)} · Comer s/móvil: ${csmReg?.estado || 'null'}`,
      `<strong>Tiempo (${state.bloques_tiempo.length} blq):</strong> Foco ${m.foco_min}m · Gest ${m.gestion_min}m · Soc ${m.social_min}m · Desc ${m.descanso_limpio_min}m · Cuid ${m.cuidado_min}m · Deriva ${m.deriva_min}m`,
      `<strong>Huecos tarde (16:00–21:30):</strong> ${m.sin_dato_tarde_min}m sin_dato · Contaminados: ${m.contaminated_count}`,
      `<strong>Coactividades (min):</strong> ${escapeHtml(coactStr)}`,
      `<strong>Hábitos y ★:</strong> ${m.habitos_cumplidos}/${m.habitos_total} hábitos · ${m.micro_victorias} micro-victorias ★`,
      `<strong>Registros:</strong> ${propN} propuestos · ${freeN} libres/bloque${noctRec ? ` · Noche: día ${noctRec.metricas?.percepcion_dia ?? 'null'} / ahora ${noctRec.metricas?.sensacion_acostarse ?? 'null'}` : ''}`,
      `<strong>Tareas trabajadas:</strong> ${escapeHtml(tasksStr)}`
    ];
    wrap.innerHTML = lines.map((l) => `<div>${l}</div>`).join('');
  }

  // ---------- Projections (Events JSON & Daily CSV) ----------
  function buildAtomicEvents(day) {
    const events = [];
    const ts = day.updated_at || new Date().toISOString();
    const push = (bloque, origen, variable, valor, notas = '') => {
      if (valor === null || valor === undefined || valor === '') return;
      events.push({
        id_evento: `${day.dia_logico}_${variable}_${events.length + 1}`,
        timestamp_real: ts,
        dia_logico: day.dia_logico,
        bloque,
        origen,
        variable,
        valor,
        notas
      });
    };

    push('dia', 'pwa_v23', 'tipo_dia', day.tipo_dia);
    if (day.dia_atipico) push('dia', 'pwa_v23', 'dia_atipico', true);
    if (day.checkins.despertar) push('manana', 'checkin', 'checkin_despertar', day.checkins.despertar);
    const sleepInfo = computeSleepDurationMins(day);
    if (sleepInfo) push('manana', 'calculado', 'sueno_calculado_min', sleepInfo.mins, `${sleepInfo.prevBedHHMM}->${sleepInfo.wakeHHMM}`);
    if (day.checkins.llegada) push('sobremesa', 'checkin', 'checkin_llegada', day.checkins.llegada);
    if (day.checkins.comer) push('sobremesa', 'checkin', 'checkin_comer', day.checkins.comer);
    if (day.checkins.ducha) push('sobremesa', 'checkin', 'checkin_ducha', day.checkins.ducha);

    if (day.tipo_dia === 'laborable' || day.laboral.balance !== null || day.laboral.desgaste !== null || day.laboral.factores.length) {
      push('trabajo', 'captura_directa_pwa', 'laboral_balance', day.laboral.balance);
      push('trabajo', 'captura_directa_pwa', 'laboral_desgaste', day.laboral.desgaste);
      if (day.laboral.factores.length) push('trabajo', 'captura_directa_pwa', 'laboral_factores', day.laboral.factores.join('|'));
      if (day.laboral.positivo.trim()) push('trabajo', 'captura_directa_pwa', 'laboral_positivo', day.laboral.positivo.trim());
    }

    push('sobremesa', 'captura_directa_pwa', 'recepcion_hogar', day.sobremesa_tarde.recepcion_hogar);

    // Hábitos
    Object.values(day.registros_habito).forEach((reg) => {
      if (!reg || (!reg.estado && (!reg.metadatos || !Object.keys(reg.metadatos).length))) return;
      const metaNote = reg.metadatos && Object.keys(reg.metadatos).length ? JSON.stringify(reg.metadatos) : '';
      push('habito', 'pwa_v23', `habito_${reg.habito_id}`, reg.estado || '', metaNote);
    });

    // BloquesTiempo con separación automática de descanso excedido / deriva
    day.bloques_tiempo.forEach((b) => {
      const dur = Math.max(0, b.fin_min - b.inicio_min);
      const baseNote = [
        `tramo_id=${b.id}`,
        `rango=${minsToHHMM(b.inicio_min)}-${minsToHHMM(b.fin_min)}`,
        `pureza=${b.calidad?.pureza || 'limpio'}`,
        b.calidad?.intencion ? `intencion=${b.calidad.intencion}` : '',
        (b.coactividades || []).length ? `coact=${b.coactividades.join('|')}` : '',
        (b.vinculos || []).length ? `vinculos=${b.vinculos.map((v) => `${v.tipo}:${v.ref_id}`).join('|')}` : ''
      ].filter(Boolean).join('; ');

      if (b.calidad?.pureza === 'deriva_total') {
        push('tarde', b.origen || 'manual', 'bloque_deriva', dur, `${baseNote}; origen_cat=${b.categoria}`);
      } else if (b.categoria === 'descanso' && b.limite?.tope_min !== null && b.fin_min > b.limite.tope_min) {
        const cleanEnd = Math.max(b.inicio_min, b.limite.tope_min);
        const cleanDur = Math.max(0, cleanEnd - b.inicio_min);
        const overDur = Math.max(0, b.fin_min - cleanEnd);
        if (cleanDur > 0) push('tarde', b.origen || 'manual', 'bloque_descanso_limpio', cleanDur, `${baseNote}; tope=${minsToHHMM(b.limite.tope_min)}`);
        if (overDur > 0) push('tarde', 'poka_yoke_tope', 'bloque_deriva', overDur, `${baseNote}; exceso_desde=${minsToHHMM(cleanEnd)}`);
      } else {
        push('tarde', b.origen || 'manual', `bloque_${b.categoria}`, dur, baseNote);
      }
    });

    // Coactividades globales (minutos)
    const m = computeDayMetrics(day);
    Object.entries(m.coact_stats).forEach(([cid, st]) => {
      if (st.efectivo_min > 0 || st.override_min !== null) {
        push('dia', st.override_min !== null ? 'override_manual' : 'calculado_bloques', `coact_min_${cid}`, st.efectivo_min, `auto=${st.auto_min}m; deriva=${st.deriva_min}m`);
      }
    });

    if (day.sobremesa_tarde.hora_acostarse_min !== null) {
      push('noche', 'captura_directa_pwa', 'hora_acostarse', minsToHHMM(day.sobremesa_tarde.hora_acostarse_min));
    }

    // Todos los registros emocionales (unificado v2.3)
    (day.registros_emocionales || []).forEach((rec) => {
      const mVals = rec.metricas || {};
      const valSummary = mVals.balance !== undefined && mVals.balance !== null
        ? mVals.balance
        : (mVals.valencia !== undefined && mVals.valencia !== null
          ? mVals.valencia
          : (mVals.clima !== undefined && mVals.clima !== null
            ? mVals.clima
            : (mVals.percepcion_dia !== undefined && mVals.percepcion_dia !== null
              ? mVals.percepcion_dia
              : (mVals.intensidad !== undefined && mVals.intensidad !== null ? mVals.intensidad : ''))));
      const notes = [
        `plantilla=${rec.plantilla_id}`,
        `alcance=${rec.alcance}`,
        rec.ventana_tipo && rec.ventana_tipo !== 'ninguna' ? `ventana=${rec.ventana_tipo}` : '',
        rec.bloque_tiempo_id ? `bloque_id=${rec.bloque_tiempo_id}` : '',
        Object.keys(mVals).length ? `metricas=${JSON.stringify(mVals)}` : '',
        rec.factores.length ? `factores=[${rec.factores.join('|')}]` : '',
        rec.emociones.length ? `emociones=[${rec.emociones.join('|')}]` : '',
        rec.positivo ? `positivo=${rec.positivo}` : '',
        rec.texto || ''
      ].filter(Boolean).join(' · ');

      events.push({
        id_evento: rec.id,
        timestamp_real: rec.timestamp_iso,
        dia_logico: day.dia_logico,
        bloque: rec.bloque,
        origen: 'pwa_v23',
        variable: `reg_${rec.plantilla_id}`,
        valor: valSummary,
        notas: notes
      });
    });

    return events;
  }

  function buildDailyRowObject(day) {
    const m = computeDayMetrics(day);
    const duchaReg = day.registros_habito.ducha;
    const csmReg = day.registros_habito.comer_sin_movil;
    const noctRec = getProposedRecord(day, 'cierre_nocturno');
    const coactMinResumen = Object.entries(m.coact_stats)
      .filter(([, st]) => st.efectivo_min > 0)
      .map(([k, st]) => `${k}:${st.efectivo_min}m`)
      .join('|');
    const coactDerivaResumen = Object.entries(m.coact_stats)
      .filter(([, st]) => st.deriva_min > 0)
      .map(([k, st]) => `${k}:${st.deriva_min}m`)
      .join('|');

    return {
      dia_logico: day.dia_logico,
      tipo_dia: day.tipo_dia,
      dia_atipico: day.dia_atipico ? 1 : 0,
      lab_balance: day.laboral.balance ?? '',
      lab_desgaste: day.laboral.desgaste ?? '',
      lab_factores: day.laboral.factores.join('|'),
      lab_positivo: day.laboral.positivo.trim(),
      recepcion_hogar: day.sobremesa_tarde.recepcion_hogar ?? '',
      ducha: duchaReg?.metadatos?.momento || (duchaReg?.estado === 'fallado' ? 'sin_ducha' : ''),
      sofa_min: m.descanso_limpio_min,
      escritorio_min: m.foco_min,
      social_min: m.social_min,
      recados_min: m.gestion_min,
      trabajo_movil_intensidad: m.coact_stats.trabajo_movil?.efectivo_min ?? '',
      hora_acostarse: day.sobremesa_tarde.hora_acostarse_min !== null ? minsToHHMM(day.sobremesa_tarde.hora_acostarse_min) : '',
      micro_victorias: m.micro_victorias,
      expresiones_n: day.expresiones.length,
      updated_at: day.updated_at,
      foco_min: m.foco_min,
      gestion_min: m.gestion_min,
      descanso_limpio_min: m.descanso_limpio_min,
      cuidado_min: m.cuidado_min,
      deriva_min: m.deriva_min,
      sin_dato_tarde_min: m.sin_dato_tarde_min,
      ducha_fria_pct: duchaReg?.metadatos?.fria_pct ?? '',
      comer_sin_movil: csmReg?.estado ?? '',
      habitos_cumplidos_n: m.habitos_cumplidos,
      coactividades_resumen: Object.entries(m.coact_counts).map(([k, v]) => `${k}:${v}`).join('|'),
      tareas_vinculadas: Object.entries(m.task_mins).map(([id, min]) => `${id}:${min}m`).join('|'),
      // Columnas v2.3
      hora_despertar: day.checkins.despertar || '',
      sueno_calculado_min: m.sueno_calculado_min ?? '',
      cierre_nocturno_dia: noctRec?.metricas?.percepcion_dia ?? '',
      cierre_nocturno_ahora: noctRec?.metricas?.sensacion_acostarse ?? '',
      registros_emocionales_n: (day.registros_emocionales || []).length,
      coact_min_resumen: coactMinResumen,
      coact_deriva_min_resumen: coactDerivaResumen
    };
  }

  function csvEscape(v) {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function buildCsvOutput(day) {
    const row = buildDailyRowObject(day);
    const headers = Object.keys(row);
    const values = headers.map((k) => csvEscape(row[k]));
    return headers.join(',') + '\n' + values.join(',');
  }

  function renderTechPanel() {
    const box = document.getElementById('techOutput');
    if (!box) return;
    if (activeTechTab === 'json') box.textContent = JSON.stringify(buildAtomicEvents(state), null, 2);
    else if (activeTechTab === 'csv') box.textContent = buildCsvOutput(state);
    else box.textContent = JSON.stringify(state, null, 2);
  }

  // ---------- Sync with Apps Script v2 ----------
  function updateMetaIndicators() {
    const pill = document.getElementById('syncPill');
    const q = getSyncQueue();
    const tq = getTasksQueue();
    const pendingTotal = q.length + tq.length;

    if (!syncCfg.url || !syncCfg.token) {
      pill.textContent = '💾 Local';
      pill.className = 'pill pill-btn';
    } else if (pendingTotal > 0) {
      pill.textContent = `⏳ Pend (${pendingTotal})`;
      pill.className = 'pill pill-btn warn';
    } else {
      pill.textContent = '☁️ Sync';
      pill.className = 'pill pill-btn ok';
    }

    const m = computeDayMetrics(state);
    const vb = document.getElementById('victoriasBadge');
    vb.textContent = `⭐ ${m.micro_victorias}`;
    vb.className = m.micro_victorias > 0 ? 'pill ok' : 'pill';

    updateCfgStatusText();
  }

  function updateCfgStatusText() {
    const el = document.getElementById('cfgSyncStatus');
    if (!el) return;
    if (!syncCfg.url || !syncCfg.token) {
      el.textContent = 'Estado: solo local (sin URL/token)';
      return;
    }
    const q = getSyncQueue().length;
    const tq = getTasksQueue().length;
    el.textContent = q || tq
      ? `Estado: ${q} ficha(s) y ${tq} cambio(s) de tareas pendientes de subir`
      : `Estado: sincronizado · última edición ${state.updated_at.slice(11, 16)}`;
  }

  async function pushHabitsCfgToDrive() {
    if (!syncCfg.url || !syncCfg.token) return false;
    try {
      const res = await fetch(syncCfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: syncCfg.token, action: 'saveHabitsCfg', habits_cfg: habitsCfg })
      });
      const data = await res.json();
      return Boolean(data.ok);
    } catch {
      return false;
    }
  }

  async function pushTemplatesCfgToDrive() {
    if (!syncCfg.url || !syncCfg.token) return false;
    const minimal = templatesCfg.map((t) => ({ id: t.id, nombre: t.nombre_largo || t.nombre, rol: t.rol, estado_vida: t.estado_vida }));
    try {
      const res = await fetch(syncCfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: syncCfg.token, action: 'saveTemplatesCfg', templates_cfg: minimal })
      });
      const data = await res.json();
      return Boolean(data.ok);
    } catch {
      return false;
    }
  }

  function remapLocalTaskIds(idMap) {
    if (!idMap || !Object.keys(idMap).length) return;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(STORAGE_PREFIX)) continue;
      const dObj = migrateDayToV2(JSON.parse(localStorage.getItem(k)), k.replace(STORAGE_PREFIX, ''));
      let changed = false;
      dObj.bloques_tiempo.forEach((b) => {
        (b.vinculos || []).forEach((v) => {
          if (v.tipo === 'tarea' && idMap[v.ref_id]) {
            v.ref_id = idMap[v.ref_id];
            changed = true;
          }
        });
      });
      if (dObj.checkins.active_mode) {
        (dObj.checkins.active_mode.vinculos || []).forEach((v) => {
          if (v.tipo === 'tarea' && idMap[v.ref_id]) {
            v.ref_id = idMap[v.ref_id];
            changed = true;
          }
        });
      }
      if (changed) {
        localStorage.setItem(k, JSON.stringify(dObj));
        if (dObj.dia_logico === state.dia_logico) state = dObj;
      }
    }
  }

  async function flushTasksQueue() {
    const queue = getTasksQueue();
    if (!queue.length || !syncCfg.url || !syncCfg.token) return true;
    try {
      const res = await fetch(syncCfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ token: syncCfg.token, action: 'mutatePendientes', mutations: queue })
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Error mutando pendientes');
      localStorage.setItem(TASKS_QUEUE_KEY, '[]');
      if (data.id_map) remapLocalTaskIds(data.id_map);
      if (Array.isArray(data.pendientes)) {
        tasksCache = data.pendientes;
        saveTasksCache();
      }
      renderLiveTasks();
      return true;
    } catch {
      return false;
    }
  }

  async function pushDayToDrive(diaStr, silent = false) {
    if (!syncCfg.url || !syncCfg.token) return false;
    const dayObj = loadDay(diaStr);
    const tplMinimal = templatesCfg.map((t) => ({ id: t.id, nombre: t.nombre_largo || t.nombre, rol: t.rol, estado_vida: t.estado_vida }));
    const payload = {
      token: syncCfg.token,
      action: 'upsertDay',
      dia_logico: dayObj.dia_logico,
      daily_row: buildDailyRowObject(dayObj),
      atomic_events: buildAtomicEvents(dayObj),
      raw_state: dayObj,
      habits_cfg: habitsCfg,
      templates_cfg: tplMinimal
    };
    try {
      const res = await fetch(syncCfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Error en conector');
      removeFromSyncQueue(diaStr);
      updateMetaIndicators();
      return true;
    } catch {
      addToSyncQueue(diaStr);
      updateMetaIndicators();
      const pill = document.getElementById('syncPill');
      pill.textContent = 'Offline';
      pill.className = 'pill err pill-btn';
      if (!silent) showToast('Sin conexión: guardado en cola offline');
      return false;
    }
  }

  async function flushSyncQueue(silent = false) {
    if (!syncCfg.url || !syncCfg.token) {
      saveDayLocal(false);
      if (!silent) showToast('Guardado local (configura Drive en ⚙)');
      return;
    }
    const tOk = await flushTasksQueue();
    addToSyncQueue(state.dia_logico);
    const queue = getSyncQueue();
    let okCount = 0;
    for (const d of queue) {
      const ok = await pushDayToDrive(d, silent);
      if (ok) okCount++;
    }
    updateMetaIndicators();
    if (!silent) {
      if (tOk && okCount === queue.length) showToast(`Sincronizado (${okCount} día${okCount === 1 ? '' : 's'})`);
      else showToast('Sincronización parcial (cola guardada)');
    }
  }

  async function pullBootstrapFromDrive(diaStr, silent = false) {
    if (!syncCfg.url || !syncCfg.token) {
      if (!silent) showToast('Configura URL y token primero');
      return;
    }
    try {
      const url = `${syncCfg.url}?action=getBootstrap&dia_logico=${encodeURIComponent(diaStr)}&token=${encodeURIComponent(syncCfg.token)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Error al leer Drive');

      if (Array.isArray(data.habits_cfg) && data.habits_cfg.length) {
        habitsCfg = data.habits_cfg;
        saveHabitsCfg(false);
      }
      if (Array.isArray(data.templates_cfg) && data.templates_cfg.length) {
        const remoteStates = {};
        data.templates_cfg.forEach((p) => {
          if (p && p.id && p.estado_vida) remoteStates[p.id] = p.estado_vida;
        });
        templatesCfg = templatesCfg.map((t) => {
          if (!t.fija && remoteStates[t.id] && ['activo', 'sugerencia', 'pausado'].includes(remoteStates[t.id])) {
            return Object.assign({}, t, { estado_vida: remoteStates[t.id] });
          }
          return t;
        });
        saveTemplatesCfg(false);
      }
      if (Array.isArray(data.pendientes) && getTasksQueue().length === 0) {
        tasksCache = data.pendientes;
        saveTasksCache();
      }
      if (data.raw_state) {
        const remote = migrateDayToV2(data.raw_state, diaStr);
        const local = loadDay(diaStr);
        const remoteTs = new Date(remote.updated_at || 0).getTime();
        const localTs = new Date(local.updated_at || 0).getTime();
        if (!silent || remoteTs > localTs) {
          state = remote;
          localStorage.setItem(STORAGE_PREFIX + diaStr, JSON.stringify(state));
        }
      }
      renderAll();
      if (!silent) showToast('Datos sincronizados desde Drive');
    } catch {
      if (!silent) showToast('No se pudo conectar con Drive (prueba v2.3 de Code.gs)');
    }
  }

  async function pullTasksOnly() {
    if (!syncCfg.url || !syncCfg.token) {
      showToast('Configura URL y token primero');
      return;
    }
    try {
      const url = `${syncCfg.url}?action=getPendientes&token=${encodeURIComponent(syncCfg.token)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Error');
      tasksCache = Array.isArray(data.pendientes) ? data.pendientes : [];
      saveTasksCache();
      renderLiveTasks();
      showToast(`Pendientes recargados (${tasksCache.length})`);
    } catch {
      showToast('No se pudieron cargar Pendientes');
    }
  }

  // ---------- Render All ----------
  function renderAll() {
    document.getElementById('diaLogicoLabel').textContent = state.dia_logico;
    const bNow = inferBloque(new Date());
    document.getElementById('bloqueBadge').textContent = BLOQUE_BADGES[bNow] || bNow;

    const btnTipo = document.getElementById('btnTipoDia');
    btnTipo.textContent = state.tipo_dia === 'laborable' ? '💼 Lab' : '🌴 Finde';
    btnTipo.classList.toggle('active', state.tipo_dia === 'finde_festivo');

    document.getElementById('atipicoBadge').classList.toggle('hidden', !state.dia_atipico);
    const btnAtip = document.getElementById('btnAtipico');
    btnAtip.classList.toggle('active', state.dia_atipico);
    btnAtip.textContent = state.dia_atipico ? '⚠️ Día atípico: SÍ' : '⚠️ Día atípico';

    document.getElementById('inTimeDespertar').value = state.checkins.despertar || '';
    document.getElementById('inTimeLlegada').value = state.checkins.llegada || '';
    document.getElementById('inTimeComer').value = state.checkins.comer || '';
    document.getElementById('inTimeDucha').value = state.checkins.ducha || '';

    renderContextSlot();
    renderLiveTasks();
    renderCheckins();
    renderHabits();
    renderBlocks();
    renderSueno();
    renderRegistros();

    renderAccordionSummaries();
    renderAuditSummary();
    updateMetaIndicators();
    renderTechPanel();
  }

  function switchDay(newDia) {
    currentDiaLogico = newDia;
    suenoFull24h = false;
    activeCheckinPanel = null;
    state = loadDay(currentDiaLogico);
    renderAll();
    if (syncCfg.url && syncCfg.token && navigator.onLine) {
      pullBootstrapFromDrive(currentDiaLogico, true);
    }
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    // Bottom nav & brand
    document.getElementById('btnBrandHome').addEventListener('click', () => switchTab('vivo'));
    document.getElementById('navBtnVivo').addEventListener('click', () => switchTab('vivo'));
    document.getElementById('navBtnFicha').addEventListener('click', () => switchTab('ficha'));
    document.getElementById('navBtnNota').addEventListener('click', () => openRegistroModal({}));

    // Header controls
    document.getElementById('btnPrevDay').addEventListener('click', () => switchDay(shiftDiaLogico(currentDiaLogico, -1)));
    document.getElementById('btnNextDay').addEventListener('click', () => switchDay(shiftDiaLogico(currentDiaLogico, 1)));
    document.getElementById('btnToday').addEventListener('click', () => switchDay(computeDiaLogico(new Date())));
    document.getElementById('syncPill').addEventListener('click', () => {
      if (syncCfg.url && syncCfg.token) flushSyncQueue(false);
      else openSettingsModal('drive');
    });
    document.getElementById('btnOpenSettings').addEventListener('click', () => openSettingsModal('habitos'));
    document.getElementById('btnHabitsCfgQuick').addEventListener('click', () => openSettingsModal('habitos'));
    document.getElementById('btnHabitsCfgFicha').addEventListener('click', () => openSettingsModal('habitos'));
    document.getElementById('btnTemplatesCfgFicha').addEventListener('click', () => openSettingsModal('plantillas'));

    document.getElementById('btnTipoDia').addEventListener('click', () => {
      state.tipo_dia = state.tipo_dia === 'laborable' ? 'finde_festivo' : 'laborable';
      saveDayLocal();
      renderAll();
    });
    document.getElementById('btnAtipico').addEventListener('click', () => {
      state.dia_atipico = !state.dia_atipico;
      saveDayLocal();
      renderAll();
    });

    // Guide & adaptive check-in strips toggle
    document.getElementById('btnToggleGuide').addEventListener('click', () => {
      document.getElementById('modesGuide').classList.toggle('hidden');
    });
    document.getElementById('btnToggleExpandStrips').addEventListener('click', () => {
      expandAllCheckins = !expandAllCheckins;
      if (!expandAllCheckins && !activeCheckinPanel) {
        activeCheckinPanel = ['ducha', 'comer', 'llegada'].find((k) => Boolean(state.checkins[k])) || null;
      }
      renderCheckins();
    });

    // Appearance controls
    document.querySelectorAll('#appearanceSizeGrid button').forEach((btn) => {
      btn.addEventListener('click', () => {
        appearance.fontSize = btn.dataset.fontSize;
        saveAppearance();
        applyAppearance();
      });
    });
    document.querySelectorAll('#appearanceFontGrid button').forEach((btn) => {
      btn.addEventListener('click', () => {
        appearance.fontFamily = btn.dataset.fontFamily;
        saveAppearance();
        applyAppearance();
      });
    });

    // Quick Inbox form
    document.getElementById('btnToggleInboxForm').addEventListener('click', () => {
      const f = document.getElementById('quickInboxForm');
      f.classList.toggle('hidden');
      if (!f.classList.contains('hidden')) {
        document.getElementById('inboxFechaProp').value = currentDiaLogico;
        document.getElementById('inboxTitle').focus();
      }
    });
    document.getElementById('btnCancelInbox').addEventListener('click', () => {
      document.getElementById('quickInboxForm').classList.add('hidden');
    });
    document.getElementById('quickInboxForm').addEventListener('submit', handleQuickInboxSubmit);

    // Check-ins
    document.querySelectorAll('[data-event]').forEach((btn) => {
      btn.addEventListener('click', () => handleCheckinEvent(btn.dataset.event));
    });

    // Modes & active session controls
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => handleCheckinMode(btn.dataset.mode));
    });
    document.getElementById('btnToggleLinkPicker').addEventListener('click', () => {
      const picker = document.getElementById('activeLinkPicker');
      picker.classList.toggle('hidden');
      if (!picker.classList.contains('hidden')) renderActiveLinkPicker();
    });
    document.querySelectorAll('#activePurityGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!state.checkins.active_mode) return;
        state.checkins.active_mode.pureza = btn.dataset.purity;
        saveDayLocal();
        renderCheckins();
      });
    });
    document.getElementById('btnStopMode').addEventListener('click', () => {
      stopActiveMode(true);
      saveDayLocal();
      renderAll();
      showToast('Bloque cerrado y guardado');
    });
    document.getElementById('btnCancelMode').addEventListener('click', () => {
      if (!confirm('¿Descartar la sesión en curso sin guardarla?')) return;
      stopActiveMode(false);
      saveDayLocal();
      renderAll();
      showToast('Sesión descartada');
    });

    // Manual time edits in Ficha (incluye ☀️ Despertar)
    [['inTimeDespertar', 'despertar'], ['inTimeLlegada', 'llegada'], ['inTimeComer', 'comer'], ['inTimeDucha', 'ducha']].forEach(([elId, key]) => {
      document.getElementById(elId).addEventListener('change', (e) => {
        state.checkins[key] = e.target.value || null;
        if (key === 'ducha' && state.checkins.ducha) {
          const cur = state.registros_habito.ducha || { habito_id: 'ducha', estado: 'cumplido', metadatos: {}, bloque_id: null };
          cur.estado = 'cumplido';
          cur.metadatos.momento = state.checkins.comer ? 'tarde_noche' : 'antes_comer';
          state.registros_habito.ducha = cur;
        }
        saveDayLocal();
        renderAll();
      });
    });
    document.querySelectorAll('[data-clear-ck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.clearCk;
        state.checkins[key] = null;
        if (activeCheckinPanel === key) activeCheckinPanel = null;
        saveDayLocal();
        renderAll();
      });
    });

    // Generalized factor dropdown inside unified RegistroEmocional modal
    const searchInput = document.getElementById('regFactorSearch');
    const dd = document.getElementById('regFactorDropdown');
    searchInput.addEventListener('focus', () => { dd.classList.remove('hidden'); renderRegFactorDropdown(searchInput.value); });
    searchInput.addEventListener('input', () => { dd.classList.remove('hidden'); renderRegFactorDropdown(searchInput.value); });
    document.addEventListener('click', (e) => {
      if (!dd.contains(e.target) && e.target !== searchInput) dd.classList.add('hidden');
    });

    // Add manual block
    document.querySelectorAll('[data-add-tramo]').forEach((btn) => {
      btn.addEventListener('click', () => addBlockManual(btn.dataset.addTramo));
    });

    // Sleep slider
    const suenoRange = document.getElementById('suenoRange');
    suenoRange.addEventListener('input', () => {
      state.sobremesa_tarde.hora_acostarse_min = Number(suenoRange.value);
      saveDayLocal();
      renderSueno();
    });
    document.getElementById('btnSuenoZoom').addEventListener('click', () => {
      suenoFull24h = !suenoFull24h;
      renderSueno();
    });
    document.getElementById('btnSuenoNull').addEventListener('click', () => {
      state.sobremesa_tarde.hora_acostarse_min = null;
      saveDayLocal();
      renderSueno();
    });

    // Unified RegistroEmocional Modal
    document.getElementById('btnCloseNoteModal').addEventListener('click', closeNoteModal);
    document.getElementById('noteSheetModal').addEventListener('click', (e) => {
      if (e.target.id === 'noteSheetModal') closeNoteModal();
    });
    document.getElementById('btnAddCustomEmo').addEventListener('click', () => {
      const slug = normalizeSlug(document.getElementById('customEmoInput').value);
      const quad = document.getElementById('customEmoQuad').value;
      if (!slug) return;
      customCatalog.emotions[quad] = customCatalog.emotions[quad] || [];
      if (!customCatalog.emotions[quad].includes(slug)) {
        customCatalog.emotions[quad].push(slug);
        saveCustomCatalog();
      }
      if (regDraft.emociones.length < 3 && !regDraft.emociones.includes(slug)) {
        regDraft.emociones.push(slug);
      }
      document.getElementById('customEmoInput').value = '';
      renderEmotionGrid();
    });
    document.getElementById('btnSaveExpr').addEventListener('click', saveRegistroModal);
    document.getElementById('btnCancelExprEdit').addEventListener('click', () => {
      resetRegDraft('nota_libre', null);
      renderRegistroModal();
    });

    // Settings Modal
    document.getElementById('btnCloseSettings').addEventListener('click', closeSettingsModal);
    document.getElementById('settingsModal').addEventListener('click', (e) => {
      if (e.target.id === 'settingsModal') closeSettingsModal();
    });
    document.querySelectorAll('[data-cfg-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchCfgTab(btn.dataset.cfgTab));
    });

    // Habits Config Form
    document.getElementById('btnToggleHabitForm').addEventListener('click', () => {
      const f = document.getElementById('habitForm');
      if (f.classList.contains('hidden')) openHabitForm(null);
      else f.classList.add('hidden');
    });
    document.getElementById('btnCancelHabitForm').addEventListener('click', () => {
      document.getElementById('habitForm').classList.add('hidden');
    });
    ['hfTipo', 'hfMetaOpt', 'hfCadencia'].forEach((id) => {
      document.getElementById(id).addEventListener('change', syncHabitFormVisibility);
    });
    document.getElementById('habitForm').addEventListener('submit', handleHabitFormSubmit);

    // Drive Config
    document.getElementById('btnSaveCfg').addEventListener('click', () => {
      syncCfg = {
        url: document.getElementById('cfgUrl').value.trim(),
        token: document.getElementById('cfgToken').value.trim()
      };
      localStorage.setItem(CFG_KEY, JSON.stringify(syncCfg));
      updateMetaIndicators();
      showToast('Ajustes guardados en este navegador');
    });
    document.getElementById('btnTestCfg').addEventListener('click', async () => {
      const url = document.getElementById('cfgUrl').value.trim();
      const token = document.getElementById('cfgToken').value.trim();
      if (!url || !token) { showToast('Introduce URL y token'); return; }
      try {
        const res = await fetch(`${url}?action=ping&token=${encodeURIComponent(token)}`);
        const data = await res.json();
        showToast(data.ok ? (data.status || 'Conexión verificada') : (data.error || 'Token inválido'));
      } catch {
        showToast('No se pudo alcanzar el Web App');
      }
    });
    document.getElementById('btnSyncNow').addEventListener('click', () => flushSyncQueue(false));
    document.getElementById('btnPullRemote').addEventListener('click', () => pullBootstrapFromDrive(currentDiaLogico, false));
    document.getElementById('btnPullTasks').addEventListener('click', pullTasksOnly);

    // Technical Panel
    const setTechTab = (tab, activeBtnId) => {
      activeTechTab = tab;
      ['tabJson', 'tabCsv', 'tabRaw'].forEach((id) => document.getElementById(id).classList.toggle('active', id === activeBtnId));
      renderTechPanel();
    };
    document.getElementById('tabJson').addEventListener('click', () => setTechTab('json', 'tabJson'));
    document.getElementById('tabCsv').addEventListener('click', () => setTechTab('csv', 'tabCsv'));
    document.getElementById('tabRaw').addEventListener('click', () => setTechTab('raw', 'tabRaw'));
    document.getElementById('btnCopyOutput').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(document.getElementById('techOutput').textContent);
        showToast('Copiado al portapapeles');
      } catch {
        showToast('No se pudo copiar');
      }
    });
    document.getElementById('btnExportBackup').addEventListener('click', () => {
      const all = { habits_cfg: habitsCfg, templates_cfg: templatesCfg, days: {}, pendientes: tasksCache };
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) {
          all.days[k.replace(STORAGE_PREFIX, '')] = JSON.parse(localStorage.getItem(k));
        }
      }
      const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `pulso-backup-${currentDiaLogico}.json`;
      a.click();
    });
    document.getElementById('btnResetDay').addEventListener('click', () => {
      if (!confirm(`¿Reiniciar la ficha del día ${state.dia_logico}?`)) return;
      activeCheckinPanel = null;
      state = createEmptyDay(state.dia_logico);
      saveDayLocal();
      renderAll();
      closeSettingsModal();
      showToast('Ficha reiniciada');
    });

    window.addEventListener('online', () => {
      if (getSyncQueue().length || getTasksQueue().length) flushSyncQueue(true);
    });
  }

  // ---------- Boot ----------
  applyAppearance();
  bindEvents();
  resetRegDraft('nota_libre', null);
  switchDay(currentDiaLogico);

  liveTimer = setInterval(() => {
    const bNow = inferBloque(new Date());
    document.getElementById('bloqueBadge').textContent = BLOQUE_BADGES[bNow] || bNow;
    renderContextSlot();
    if (state?.checkins?.active_mode) renderCheckins();
  }, 30000);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
