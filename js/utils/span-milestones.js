/**
 * js/utils/span-milestones.js — Lógica pura de hitos-tramo (ducha, comer, cenar) (TS-15)
 * PROHIBIDO tocar el DOM desde este módulo.
 */
import { createActiveSession, createTimeBlock, finalizeActiveSession } from '../schema.js';
import { getSpanMilestoneDef, isSpanMilestoneBlock, isSpanMilestoneId } from '../catalogs/habits.js';
import {
  LOGICAL_DAY_CUTOFF_M,
  LOGICAL_DAY_END_M,
  clampRetroactiveStartM,
  hhmmToLogicalMins,
  minsToHHMM,
  nowLogicalMins
} from './time.js';

export const SCREEN_COACT_TYPES = Object.freeze(['feed_scroll', 'video', 'trabajo_movil']);

/** @param {object|null|undefined} block */
export function hasScreenCoactivity(block) {
  const list = Array.isArray(block?.coactividad_dispersion) ? block.coactividad_dispersion : [];
  return list.some((c) => c && SCREEN_COACT_TYPES.includes(c.tipo) && Number(c.pct_0_100) > 0);
}

/** @param {object} day @param {string} milestoneId */
export function findSpanMilestoneBlock(day, milestoneId) {
  return (day?.bloques_tiempo || []).find(
    (b) => b && b.objeto_ref_tipo === 'habito' && b.objeto_ref_id === milestoneId
  ) || null;
}

/** @param {object} day */
export function getActiveSpanMilestoneId(day) {
  const active = day?.checkins?.active_session;
  if (active && active.objeto_ref_tipo === 'habito' && isSpanMilestoneId(active.objeto_ref_id)) {
    return active.objeto_ref_id;
  }
  return null;
}

/** @param {object} day @param {string} milestoneId */
export function getSpanMilestoneStatus(day, milestoneId) {
  const active = day?.checkins?.active_session || null;
  const session = active && active.objeto_ref_tipo === 'habito' && active.objeto_ref_id === milestoneId ? active : null;
  const block = findSpanMilestoneBlock(day, milestoneId);
  const legacyTime = day?.checkins?.[milestoneId] || null;
  const state = session ? 'en_curso' : (block || legacyTime ? 'completado' : 'pendiente');
  return { state, session, block, legacyTime };
}

/**
 * Deriva ducha_momento desde el bloque de ducha (respetando override manual si existe).
 * @param {object} record
 * @returns {'antes_comer'|'tarde_noche'|'sin_ducha'|null}
 */
export function deriveDuchaMomentoFromBlock(record) {
  const duchaReg = record?.registros_habito?.ducha || null;
  if (duchaReg?.metadatos?.momento) return duchaReg.metadatos.momento;
  if (duchaReg?.estado === 'fallado') return 'sin_ducha';
  const duchaBlock = findSpanMilestoneBlock(record, 'ducha');
  if (!duchaBlock) return null;
  const comerBlock = findSpanMilestoneBlock(record, 'comer');
  const comerStartM = comerBlock?.inicio_m ?? hhmmToLogicalMins(record?.checkins?.comer) ?? 930;
  return duchaBlock.inicio_m < comerStartM ? 'antes_comer' : 'tarde_noche';
}

/**
 * Deriva comer_sin_movil / cenar_sin_movil desde Capa 4 del bloque y/o registro manual.
 * Pantalla en Capa 4 (feed_scroll, video o trabajo_movil > 0) => fallado.
 * @param {object} record
 * @param {'comer'|'cenar'} mealId
 * @returns {'cumplido'|'fallado'|'na'|null}
 */
export function deriveMealNoPhoneState(record, mealId) {
  const habitId = mealId === 'comer' ? 'comer_sin_movil' : 'cenar_sin_movil';
  const block = findSpanMilestoneBlock(record, mealId);
  const reg = record?.registros_habito?.[habitId] || null;
  if (block && hasScreenCoactivity(block)) return 'fallado';
  if (reg?.estado) return reg.estado;
  if (block) return 'cumplido';
  return null;
}

function linkDuchaHabitRecord(day, blockId) {
  day.registros_habito = day.registros_habito && typeof day.registros_habito === 'object' ? day.registros_habito : {};
  const prev = day.registros_habito.ducha || { habito_id: 'ducha', estado: null, metadatos: {} };
  day.registros_habito.ducha = {
    ...prev,
    habito_id: 'ducha',
    estado: prev.estado || 'cumplido',
    metadatos: { ...(prev.metadatos || {}) },
    bloque_id: blockId || prev.bloque_id || null,
    updated_at_iso: new Date().toISOString()
  };
}

/**
 * Cierra cualquier sesión activa en day a la hora endM evitando solapamientos.
 * @param {object} day
 * @param {number} endM
 */
export function closeActiveSessionIntoDay(day, endM) {
  const prev = day?.checkins?.active_session || null;
  if (!prev) return { closedBlocks: [], prevSession: null };
  day.bloques_tiempo = Array.isArray(day.bloques_tiempo) ? day.bloques_tiempo : [];
  const clampedEnd = Math.min(LOGICAL_DAY_END_M, Math.round(Number(endM)));
  let closedBlocks = [];
  if (clampedEnd >= prev.start_m + 5) {
    closedBlocks = finalizeActiveSession(prev, clampedEnd);
    day.bloques_tiempo.push(...closedBlocks);
    if (isSpanMilestoneBlock(prev) && closedBlocks[0]) {
      day.checkins[prev.objeto_ref_id] = minsToHHMM(prev.start_m);
      if (prev.objeto_ref_id === 'ducha') linkDuchaHabitRecord(day, closedBlocks[0].id);
    }
  }
  day.checkins.active_session = null;
  return { closedBlocks, prevSession: prev };
}

/**
 * Inicia un hito-tramo cerrando antes cualquier otra sesión activa en curso.
 * @param {object} day
 * @param {string} milestoneId
 * @param {number|string|null} [rawStartM]
 * @param {number} [nowM]
 */
export function startSpanMilestoneOnDay(day, milestoneId, rawStartM = null, nowM = nowLogicalMins()) {
  const def = getSpanMilestoneDef(milestoneId);
  if (!def) return { day, session: null, closedBlocks: [] };
  const startM = clampRetroactiveStartM(rawStartM, nowM);
  day.checkins = day.checkins && typeof day.checkins === 'object' ? day.checkins : {};
  const { closedBlocks } = closeActiveSessionIntoDay(day, startM);
  const session = createActiveSession({
    eje_1_intencion: def.categoria_default || 'cuidado',
    eje_2_compania: 'solo',
    start_m: startM,
    habito_id: milestoneId,
    default_dur_m: 30,
    objeto_ref_tipo: 'habito',
    objeto_ref_id: milestoneId,
    vinculos: [{ tipo: 'habito', ref_id: milestoneId }]
  });
  day.checkins.active_session = session;
  return { day, session, closedBlocks };
}

/**
 * Finaliza un hito-tramo activo guardando su bloque en bloques_tiempo.
 * @param {object} day
 * @param {string} milestoneId
 * @param {number} [endM]
 */
export function finishSpanMilestoneOnDay(day, milestoneId, endM = nowLogicalMins()) {
  const active = day?.checkins?.active_session || null;
  if (!active || active.objeto_ref_tipo !== 'habito' || active.objeto_ref_id !== milestoneId) {
    return { day, block: null };
  }
  const safeEnd = Math.max(active.start_m + 5, Math.min(LOGICAL_DAY_END_M, Math.round(Number(endM))));
  const def = getSpanMilestoneDef(milestoneId);
  const block = finalizeActiveSession(active, safeEnd)[0];
  block.coactividad_dispersion = def?.admite_coactividad ? block.coactividad_dispersion : [];
  block.origen = 'hito_tramo';
  day.bloques_tiempo = Array.isArray(day.bloques_tiempo) ? [...day.bloques_tiempo, block] : [block];
  day.checkins[milestoneId] = minsToHHMM(block.inicio_m);
  day.checkins.active_session = null;
  if (milestoneId === 'ducha') linkDuchaHabitRecord(day, block.id);
  return { day, block };
}

/**
 * Crea o actualiza manualmente un bloque de hito-tramo en bloques_tiempo.
 * @param {object} day
 * @param {string} milestoneId
 * @param {number} inicioM
 * @param {number} finM
 */
export function upsertManualSpanMilestoneBlock(day, milestoneId, inicioM, finM) {
  const def = getSpanMilestoneDef(milestoneId);
  if (!def) return { day, block: null };
  const startM = Math.max(LOGICAL_DAY_CUTOFF_M, Math.min(LOGICAL_DAY_END_M - 5, Math.round(Number(inicioM))));
  const endM = Math.max(startM + 5, Math.min(LOGICAL_DAY_END_M, Math.round(Number(finM))));
  day.bloques_tiempo = Array.isArray(day.bloques_tiempo) ? [...day.bloques_tiempo] : [];
  const existingIdx = day.bloques_tiempo.findIndex(
    (b) => b && b.objeto_ref_tipo === 'habito' && b.objeto_ref_id === milestoneId
  );
  let block;
  if (existingIdx >= 0) {
    const prev = day.bloques_tiempo[existingIdx];
    block = createTimeBlock({
      ...prev,
      inicio_m: startM,
      fin_m: endM,
      coactividad_dispersion: def.admite_coactividad ? (prev.coactividad_dispersion || []) : []
    });
    day.bloques_tiempo[existingIdx] = block;
  } else {
    block = createTimeBlock({
      inicio_m: startM,
      fin_m: endM,
      eje_1_intencion: def.categoria_default || 'cuidado',
      eje_2_compania: 'solo',
      objeto_ref_tipo: 'habito',
      objeto_ref_id: milestoneId,
      vinculos: [{ tipo: 'habito', ref_id: milestoneId }],
      origen: 'hito_tramo'
    });
    day.bloques_tiempo.push(block);
  }
  day.checkins = day.checkins && typeof day.checkins === 'object' ? day.checkins : {};
  day.checkins[milestoneId] = minsToHHMM(startM);
  if (milestoneId === 'ducha') linkDuchaHabitRecord(day, block.id);
  return { day, block };
}
