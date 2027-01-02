/**
 * tests/verify-ts14.mjs — Tests unitarios TS-14 (Poka-Yoke ocio/descanso, inicio retroactivo y grupos funcionales)
 */
import assert from 'node:assert/strict';
import {
  DEFAULT_HABITS_CATALOG,
  HABIT_FUNCTIONAL_GROUPS,
  getHabitFunctionalGroup,
  normalizeHabitDefinition
} from '../js/catalogs/habits.js';
import {
  NO_PRIMARY_TASK_MODES,
  clearPrimaryTaskIfRelaxMode,
  createActiveSession,
  createTimeBlock,
  finalizeActiveSession
} from '../js/schema.js';
import { getDayRecord, startActiveSession } from '../js/store.js';
import { clampRetroactiveStartM } from '../js/utils/time.js';

export function runTs14Tests() {
  // 1. Ocultar/limpiar tarea principal en descanso y ocio (manteniendo createTimeBlock sin pérdida para migraciones)
  assert.deepEqual([...NO_PRIMARY_TASK_MODES], ['descanso', 'ocio']);

  for (const mode of ['descanso', 'ocio']) {
    const rawBlk = createTimeBlock({
      inicio_m: 1000, fin_m: 1030, eje_1_intencion: mode,
      objeto_ref_tipo: 'tarea', objeto_ref_id: 'P-004',
      vinculos: [{ tipo: 'tarea', ref_id: 'P-004' }]
    });
    assert.equal(rawBlk.objeto_ref_id, 'P-004', 'createTimeBlock conserva legado en migraciones');

    const blk = clearPrimaryTaskIfRelaxMode(rawBlk);
    assert.equal(blk.objeto_ref_id, null, `${mode} debe limpiar objeto_ref_id de tarea`);
    assert.equal(blk.objeto_ref_tipo, null, `${mode} debe limpiar objeto_ref_tipo de tarea`);
    assert.deepEqual(blk.vinculos, []);

    const ses = createActiveSession({
      eje_1_intencion: mode, start_m: 1000,
      objeto_ref_tipo: 'tarea', objeto_ref_id: 'P-009',
      vinculos: [{ tipo: 'tarea', ref_id: 'P-009' }]
    });
    assert.equal(ses.objeto_ref_id, null);
    assert.equal(ses.objeto_ref_tipo, null);
    assert.deepEqual(ses.vinculos, []);

    // Vínculo de hábito no se ve afectado por la limpieza de tareas
    const habBlk = clearPrimaryTaskIfRelaxMode(createTimeBlock({
      inicio_m: 1000, fin_m: 1030, eje_1_intencion: mode,
      objeto_ref_tipo: 'habito', objeto_ref_id: 'ducha',
      vinculos: [{ tipo: 'tarea', ref_id: 'P-004' }, { tipo: 'habito', ref_id: 'ducha' }]
    }));
    assert.equal(habBlk.objeto_ref_tipo, 'habito');
    assert.equal(habBlk.objeto_ref_id, 'ducha');
    assert.deepEqual(habBlk.vinculos, [{ tipo: 'habito', ref_id: 'ducha' }]);
  }

  for (const mode of ['foco', 'gestion', 'cuidado']) {
    const blk = clearPrimaryTaskIfRelaxMode(createTimeBlock({
      inicio_m: 1000, fin_m: 1030, eje_1_intencion: mode,
      objeto_ref_tipo: 'tarea', objeto_ref_id: 'P-004'
    }));
    assert.equal(blk.objeto_ref_tipo, 'tarea');
    assert.equal(blk.objeto_ref_id, 'P-004');
    assert.deepEqual(blk.vinculos, [{ tipo: 'tarea', ref_id: 'P-004' }]);
  }

  // 2. Hora de inicio retroactiva en día lógico 05:00..05:00+1
  assert.equal(clampRetroactiveStartM(null, 1080), 1080);
  assert.equal(clampRetroactiveStartM('', 1080), 1080);
  assert.equal(clampRetroactiveStartM(1050, 1080), 1050);
  assert.equal(clampRetroactiveStartM(1200, 1080), 1080, 'No permite futuro sobre nowM');
  assert.equal(clampRetroactiveStartM(120, 1080), 300, 'Respeta corte mínimo 05:00');
  assert.equal(clampRetroactiveStartM('17:15', 1080), 1035);
  assert.equal(clampRetroactiveStartM('23:45', 1530), 1425, 'Cruce de medianoche 01:30 -> 23:45');
  assert.equal(clampRetroactiveStartM('02:00', 1530), 1530, 'Cruce de medianoche futuro acotado');
  assert.equal(clampRetroactiveStartM('bad', 1080), 1080);

  const testDate = '2026-12-20';
  const retroSes = startActiveSession(testDate, {
    eje_1_intencion: 'descanso', start_m: 1020,
    objeto_ref_tipo: 'tarea', objeto_ref_id: 'P-001'
  }, 1050);
  assert.equal(retroSes.start_m, 1020);
  assert.equal(retroSes.objeto_ref_id, null);
  assert.equal(getDayRecord(testDate)?.checkins?.active_session?.start_m, 1020);

  const clampedSes = startActiveSession(testDate, { eje_1_intencion: 'foco', start_m: 1200 }, 1050);
  assert.equal(clampedSes.start_m, 1050);

  const finalized = finalizeActiveSession(retroSes, 1065);
  assert.equal(finalized.length, 1);
  assert.equal(finalized[0].inicio_m, 1020);
  assert.equal(finalized[0].fin_m, 1065);

  // 3. 4 grupos funcionales de hábitos (independientes de categoria_default)
  const expected = {
    base_biologia: ['ducha', 'alimentacion_kefir', 'luz_matutina'],
    inhibicion_limites: ['comer_sin_movil', 'cenar_sin_movil', 'sin_pantallas_cama', 'hora_objetivo_sueno', 'arranque_limpio_1705'],
    entorno_limpieza: ['fregar_platos', 'recoger_habitacion', 'tender_ropa', 'recoger_cocina', 'ponerme_al_dia'],
    alto_impacto: ['deporte', 'meditacion', 'lectura_estudio', 'diario_reflexion']
  };
  assert.equal(HABIT_FUNCTIONAL_GROUPS.length, 4);
  assert.equal(DEFAULT_HABITS_CATALOG.length, 23);
  for (const [gid, ids] of Object.entries(expected)) {
    for (const id of ids) {
      const h = DEFAULT_HABITS_CATALOG.find((x) => x.id === id);
      assert.ok(h, `Falta hábito ${id}`);
      assert.equal(getHabitFunctionalGroup(h), gid, `Grupo funcional incorrecto en ${id}`);
    }
  }

  // Persistencia round-trip vía meta_schema.grupo_funcional (sin tocar Config_Habitos en Apps Script)
  const edited = normalizeHabitDefinition({
    id: 'meditacion',
    nombre: 'Meditación',
    tipo: 'con_datos',
    grupo: 'cuidado',
    categoria_default: 'cuidado',
    grupo_funcional: 'base_biologia'
  });
  assert.equal(edited.categoria_default, 'cuidado');
  assert.equal(edited.grupo_funcional, 'base_biologia');
  assert.equal(edited.meta_schema.grupo_funcional, 'base_biologia');

  // Simula recarga desde Config_Habitos (solo llega meta_schema_json, sin columna grupo_funcional)
  const fromSheet = normalizeHabitDefinition({
    id: 'meditacion',
    nombre: 'Meditación',
    tipo: 'con_datos',
    grupo: 'cuidado',
    categoria_default: 'cuidado',
    meta_schema: JSON.parse(JSON.stringify(edited.meta_schema))
  });
  assert.equal(getHabitFunctionalGroup(fromSheet), 'base_biologia');
  assert.equal(fromSheet.categoria_default, 'cuidado');
  assert.equal(fromSheet.grupo, 'cuidado');
}
