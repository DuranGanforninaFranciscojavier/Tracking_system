/**
 * js/catalogs/config-files.js — Configuraciones modulares de Backup_Raw/config/ (TS-23 v4.0)
 * calendario_laboral.json, compromisos_recurrentes.json y coactividades_permitidas.json.
 * PROHIBIDO tocar el DOM desde este módulo.
 */

export const COACTIVIDADES_V4 = Object.freeze([
  'trabajo_movil', 'comunicacion', 'audio_fondo', 'video', 'feed_scroll'
]);

const WEEKDAY_KEYS = Object.freeze(['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab']);

export const DEFAULT_WORK_CALENDAR = Object.freeze({
  version: '4.0',
  patron_semanal: Object.freeze({
    lun: Object.freeze({ laborable: true, inicio_m: 480, fin_m: 975 }),
    mar: Object.freeze({ laborable: true, inicio_m: 480, fin_m: 975 }),
    mie: Object.freeze({ laborable: true, inicio_m: 480, fin_m: 975 }),
    jue: Object.freeze({ laborable: true, inicio_m: 480, fin_m: 975 }),
    vie: Object.freeze({ laborable: true, inicio_m: 480, fin_m: 975 }),
    sab: Object.freeze({ laborable: false, inicio_m: 0, fin_m: 0 }),
    dom: Object.freeze({ laborable: false, inicio_m: 0, fin_m: 0 })
  }),
  excepciones: Object.freeze({})
});

export function normalizeWorkCalendar(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const patron = {};
  for (const dk of WEEKDAY_KEYS) {
    const def = DEFAULT_WORK_CALENDAR.patron_semanal[dk];
    const row = src.patron_semanal?.[dk] || {};
    const lab = row.laborable !== undefined ? Boolean(row.laborable) : def.laborable;
    patron[dk] = {
      laborable: lab,
      inicio_m: lab ? Math.max(300, Math.min(1740, Math.round(Number(row.inicio_m ?? def.inicio_m)))) : 0,
      fin_m: lab ? Math.max(300, Math.min(1740, Math.round(Number(row.fin_m ?? def.fin_m)))) : 0
    };
  }
  const excepciones = {};
  if (src.excepciones && typeof src.excepciones === 'object') {
    for (const [iso, ex] of Object.entries(src.excepciones)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !ex || typeof ex !== 'object') continue;
      const lab = Boolean(ex.laborable);
      excepciones[iso] = {
        laborable: lab,
        inicio_m: lab ? Math.max(300, Math.min(1740, Math.round(Number(ex.inicio_m ?? 480)))) : 0,
        fin_m: lab ? Math.max(300, Math.min(1740, Math.round(Number(ex.fin_m ?? 975)))) : 0,
        motivo: String(ex.motivo || '').trim()
      };
    }
  }
  return { version: '4.0', patron_semanal: patron, excepciones };
}

export function getWeekdayKey(fechaIso) {
  const [y, m, d] = String(fechaIso || '').split('-').map(Number);
  if (!y || !m || !d) return 'lun';
  return WEEKDAY_KEYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] || 'lun';
}

/** Resolución al vuelo: excepcion[YYYY-MM-DD] ?? patron_semanal[dia]. */
export function resolveWorkCalendarForDate(calCfg, fechaIso) {
  const cal = normalizeWorkCalendar(calCfg);
  const ex = cal.excepciones[fechaIso];
  if (ex) return { ...ex, es_excepcion: true, fecha_iso: fechaIso };
  const base = cal.patron_semanal[getWeekdayKey(fechaIso)] || cal.patron_semanal.lun;
  return { ...base, motivo: '', es_excepcion: false, fecha_iso: fechaIso };
}

export function normalizeRecurringCommitments(raw) {
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : []);
  return list.filter((c) => c && typeof c === 'object' && c.id).map((c) => {
    const out = {
      id: String(c.id).trim(),
      nombre: String(c.nombre || c.id).trim(),
      dias_semana: Array.isArray(c.dias_semana) ? c.dias_semana.filter((d) => WEEKDAY_KEYS.includes(d)) : [],
      inicio_m: Math.max(300, Math.min(1735, Math.round(Number(c.inicio_m ?? c.rango_inicio_m ?? 1080)))),
      fin_m: Math.max(305, Math.min(1740, Math.round(Number(c.fin_m ?? c.rango_fin_m ?? 1140)))),
      margen_m: Math.max(0, Math.round(Number(c.margen_m ?? 0))),
      rigidez: c.rigidez === 'blando' ? 'blando' : 'fijo',
      modo: String(c.modo || 'ocio'),
      compania: String(c.compania || 'amigos'),
      consume_ocio: c.consume_ocio !== undefined ? Boolean(c.consume_ocio) : c.modo === 'ocio',
      activo: c.activo !== false
    };
    if (c.rango_inicio_m !== undefined && c.rango_inicio_m !== null) out.rango_inicio_m = Math.max(300, Math.min(1735, Math.round(Number(c.rango_inicio_m))));
    if (c.rango_fin_m !== undefined && c.rango_fin_m !== null) out.rango_fin_m = Math.max(305, Math.min(1740, Math.round(Number(c.rango_fin_m))));
    if (c.duracion_m !== undefined && c.duracion_m !== null) out.duracion_m = Math.max(15, Math.round(Number(c.duracion_m)));
    return out;
  });
}

/** Resuelve compromisos efectivos de hoy aplicando cancelaciones, movimientos y puntuales. */
export function resolveCommitmentsForDate(commitmentsCfg, dayRecord, fechaIso) {
  const wk = getWeekdayKey(fechaIso);
  const dayComp = dayRecord?.compromisos_dia || {};
  const canceled = new Set(Array.isArray(dayComp.cancelados_ids) ? dayComp.cancelados_ids : []);
  const moved = dayComp.movidos && typeof dayComp.movidos === 'object' ? dayComp.movidos : {};
  const rec = normalizeRecurringCommitments(commitmentsCfg)
    .filter((c) => c.activo && c.dias_semana.includes(wk) && !canceled.has(c.id))
    .map((c) => {
      const mv = moved[c.id];
      const inicioM = mv?.inicio_m !== undefined ? Number(mv.inicio_m) : c.inicio_m;
      const finM = mv?.fin_m !== undefined ? Number(mv.fin_m) : Math.max(inicioM + 15, c.fin_m);
      return { ...c, inicio_m: inicioM, fin_m: finM, origen: 'recurrente', cancelable: true };
    });
  const puntuales = (Array.isArray(dayComp.puntuales) ? dayComp.puntuales : [])
    .filter((p) => p && !p.cancelado && !canceled.has(p.id))
    .map((p) => {
      const out = {
        id: String(p.id || `pt_${p.inicio_m}`),
        nombre: String(p.nombre || 'Compromiso'),
        inicio_m: Number(p.inicio_m ?? p.rango_inicio_m ?? 1080),
        fin_m: Number(p.fin_m ?? p.rango_fin_m ?? 1140),
        margen_m: Math.max(0, Number(p.margen_m ?? 0)),
        rigidez: p.rigidez === 'blando' ? 'blando' : 'fijo',
        modo: String(p.modo || 'ocio'),
        compania: String(p.compania || 'amigos'),
        consume_ocio: p.consume_ocio !== undefined ? Boolean(p.consume_ocio) : p.modo === 'ocio',
        origen: 'puntual'
      };
      if (p.rango_inicio_m !== undefined && p.rango_inicio_m !== null) out.rango_inicio_m = Number(p.rango_inicio_m);
      if (p.rango_fin_m !== undefined && p.rango_fin_m !== null) out.rango_fin_m = Number(p.rango_fin_m);
      if (p.duracion_m !== undefined && p.duracion_m !== null) out.duracion_m = Number(p.duracion_m);
      return out;
    });
  return [...rec, ...puntuales].sort((a, b) => a.inicio_m - b.inicio_m);
}

/**
 * Fuente de verdad configurable de coactividades permitidas (retira `dispersion`).
 * `feed_scroll` apagado en `foco`/`gestion`, pero activo en `comer`/`cenar` para derivar `Sin móvil`.
 */
export const DEFAULT_ALLOWED_COACTIVITIES = Object.freeze({
  version: '4.0',
  por_modo: Object.freeze({
    foco: Object.freeze(['audio_fondo', 'comunicacion']),
    gestion: Object.freeze(['audio_fondo', 'comunicacion', 'video']),
    cuidado: Object.freeze(['audio_fondo', 'comunicacion', 'video', 'trabajo_movil']),
    ocio: Object.freeze(['comunicacion', 'audio_fondo']),
    descanso: Object.freeze(['audio_fondo', 'comunicacion', 'video', 'feed_scroll']),
    deriva: Object.freeze(['audio_fondo', 'comunicacion', 'video', 'feed_scroll'])
  }),
  por_habito: Object.freeze({
    ducha: Object.freeze([]),
    comer: Object.freeze(['audio_fondo', 'comunicacion', 'video', 'feed_scroll', 'trabajo_movil']),
    cenar: Object.freeze(['audio_fondo', 'comunicacion', 'video', 'feed_scroll', 'trabajo_movil'])
  }),
  exclusiones_por_entorno: Object.freeze({
    pc: Object.freeze(['trabajo_movil'])
  })
});

export function normalizeAllowedCoactivities(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanList = (arr, fallback) => {
    const base = Array.isArray(arr) ? arr : fallback;
    return [...new Set(base.map((x) => String(x || '').trim()).filter((x) => COACTIVIDADES_V4.includes(x)))];
  };
  const porModo = {};
  for (const [m, def] of Object.entries(DEFAULT_ALLOWED_COACTIVITIES.por_modo)) {
    porModo[m] = cleanList(src.por_modo?.[m], def);
  }
  const porHabito = {};
  for (const [h, def] of Object.entries(DEFAULT_ALLOWED_COACTIVITIES.por_habito)) {
    porHabito[h] = cleanList(src.por_habito?.[h], def);
  }
  if (src.por_habito && typeof src.por_habito === 'object') {
    for (const [h, arr] of Object.entries(src.por_habito)) {
      if (!porHabito[h]) porHabito[h] = cleanList(arr, []);
    }
  }
  const excl = {};
  for (const [e, def] of Object.entries(DEFAULT_ALLOWED_COACTIVITIES.exclusiones_por_entorno)) {
    excl[e] = cleanList(src.exclusiones_por_entorno?.[e], def);
  }
  return { version: '4.0', por_modo: porModo, por_habito: porHabito, exclusiones_por_entorno: excl };
}

/** Devuelve coactividades permitidas según prioridad: habito_id > modo, restando exclusiones de entorno. */
export function getAllowedCoactivities(ctx = {}, matrixCfg = DEFAULT_ALLOWED_COACTIVITIES) {
  const m = normalizeAllowedCoactivities(matrixCfg);
  const hid = ctx.habito_id || (ctx.objeto_ref_tipo === 'habito' ? ctx.objeto_ref_id : '');
  let base;
  if (hid && Object.prototype.hasOwnProperty.call(m.por_habito, hid)) base = m.por_habito[hid];
  else {
    const modo = String(ctx.modo || ctx.eje_1_intencion || 'gestion').toLowerCase();
    base = m.por_modo[modo] || COACTIVIDADES_V4;
  }
  const env = String(ctx.entorno || '').toLowerCase();
  const excluded = new Set(env ? (m.exclusiones_por_entorno[env] || []) : []);
  return base.filter((t) => !excluded.has(t));
}

export function filterValidCoactivities(coacts = [], ctx = {}, matrixCfg = DEFAULT_ALLOWED_COACTIVITIES) {
  const allowed = new Set(getAllowedCoactivities(ctx, matrixCfg));
  return (Array.isArray(coacts) ? coacts : []).filter((c) => c && allowed.has(c.tipo));
}
