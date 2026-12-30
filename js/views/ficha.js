/**
 * js/views/ficha.js — Vista 4: Estadísticas (auditoría diaria + métricas de planificación y calibración)
 */
import { EJE_1_META, EJE_2_META } from '../catalogs/axes-tags.js';
import { projectDayToSheetRow } from '../projections.js';
import {
  ensureDayRecord, getActiveDateIso, getDayRecord, getHabitsCfg,
  getPlanningConfig, getTasksCache, getTasksExtMap, getWorkSchedule, listLocalDayRecords, saveDayPatch
} from '../store.js';
import { isSyncConfigured, pullDayRecord, scheduleAutoSync } from '../sync.js';
import { computeCalibrationSummary } from '../utils/calibration.js';
import { buildSchedulePlan } from '../utils/scheduler.js';
import { appendAccumulativeNote } from '../utils/curves.js';
import { buildTaskTree, resolveTaskShortLabel } from '../utils/tasks.js';
import { formatDurationHM, minsToHHMM, shiftIsoDate } from '../utils/time.js';
import { el, setChildren, showToast } from '../ui/dom.js';

export const viewMeta = Object.freeze({
  id: 'ficha',
  title: 'Estadísticas',
  subtitle: 'Estadísticas'
});

const fmtVal = (v, suffix = '') => (v === null || v === undefined || v === '' ? '—' : `${v}${suffix}`);

function kv(label, value) {
  return el('div', { className: 'kv-box' }, [
    el('span', { className: 'kv-label', textContent: label }),
    el('span', { className: 'kv-val', textContent: String(value) })
  ]);
}

/**
 * Renderiza la vista Estadísticas (auditoría diaria y métricas limpias, sin tarjeta de tareas).
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const dailyHost = el('div', { className: 'task-editor-grid' });
  setChildren(container, [dailyHost]);

  const openAcc = new Set(['hitos', 'bloques']);

  const accProps = (key) => ({
    className: 'ficha-acc',
    open: openAcc.has(key),
    onToggle: (e) => {
      if (e.currentTarget.open) openAcc.add(key);
      else openAcc.delete(key);
    }
  });

  function render() {
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const habitsCfg = getHabitsCfg();
    const tasksCache = getTasksCache();
    const prevDay = getDayRecord(shiftIsoDate(fechaIso, -1));
    const row = projectDayToSheetRow(day, { habitsCfg, prevDayRecord: prevDay, includeRawJson: false });

    const topBar = el('section', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h2', { className: 'card-title', textContent: `▤ ${day.fecha_iso}` }),
          el('p', { className: 'subtext mono', textContent: `${day.jornada_tipo} · ${String(day.updated_at_iso || '').slice(11, 16) || '—'}` })
        ]),
        el('button', {
          type: 'button',
          className: 'btn-xs',
          textContent: '⬇️ Cargar',
          onClick: async () => {
            if (!isSyncConfigured()) { showToast('Configura Drive en Ajustes'); return; }
            try {
              const remote = await pullDayRecord(fechaIso);
              showToast(remote ? `Ficha ${fechaIso} cargada` : 'Sin ficha remota');
              render();
            } catch (err) {
              showToast(`Error: ${err.message}`);
            }
          }
        })
      ])
    ]);

    const showLlegada = day.jornada_tipo === 'laborable' || Boolean(day.checkins?.llegada);
    const hitosCells = [
      kv('☀️ Despertar', fmtVal(day.checkins?.despertar || row.hora_despertar)),
      showLlegada ? kv('🏠 Llegada', fmtVal(day.checkins?.llegada)) : null,
      kv('🍽️ Comer', fmtVal(day.checkins?.comer)),
      kv('🚿 Ducha', fmtVal(day.checkins?.ducha)),
      kv('🌙 Cenar', fmtVal(day.checkins?.cenar)),
      kv('🛏️ Acostarse', fmtVal(day.checkins?.acostarse || row.hora_acostarse)),
      kv('Ducha momento', fmtVal(row.ducha_momento)),
      kv('Ducha fría', fmtVal(row.ducha_fria_pct, '%')),
      kv('Comer sin móvil', fmtVal(row.comer_sin_movil)),
      kv('Cenar sin móvil', fmtVal(row.cenar_sin_movil)),
      kv('Micro-victorias', `⭐ ${fmtVal(row.micro_victorias_n)}`)
    ].filter(Boolean);

    const acc1 = el('details', accProps('hitos'), [
      el('summary', {}, [
        el('span', { textContent: '🏠 Hitos y Hábitos' }),
        el('span', { className: 'contract-meta mono', textContent: `⭐ ${fmtVal(row.micro_victorias_n)} · ${fmtVal(row.habitos_cumplidos_n)}` })
      ]),
      el('div', { className: 'ficha-acc-body' }, [el('div', { className: 'kv-grid' }, hitosCells)])
    ]);

    const taskTokens = row.tareas_vinculadas
      ? String(row.tareas_vinculadas).split('|').map((s) => s.trim()).filter(Boolean)
      : [];
    const tareasLabel = taskTokens.length
      ? taskTokens.map((tok) => {
        const [id, mins] = tok.split(':');
        return `${resolveTaskShortLabel(id, tasksCache)}${mins ? ` (${mins})` : ''}`;
      }).join(', ')
      : '—';

    const blockLines = (day.bloques_tiempo || []).map((b) => {
      const m1 = EJE_1_META[b.eje_1_intencion] || EJE_1_META.gestion;
      const m2 = EJE_2_META[b.eje_2_compania] || EJE_2_META.solo;
      const co = (b.coactividad_dispersion || []).map((c) => `${c.tipo}:${c.pct_0_100}%`).join(', ');
      const refTxt = b.objeto_ref_tipo === 'tarea' && b.objeto_ref_id
        ? resolveTaskShortLabel(b.objeto_ref_id, tasksCache)
        : (b.objeto_ref_tipo === 'habito' && b.objeto_ref_id
          ? (habitsCfg.find((h) => h.id === b.objeto_ref_id)?.nombre || b.objeto_ref_id)
          : null);
      return el('div', {
        className: 'subtext mono',
        textContent: `${minsToHHMM(b.inicio_m)}–${minsToHHMM(b.fin_m)} · ${m1.shortLabel} · ${m2.label}${refTxt ? ` · ${refTxt}` : ''}${co ? ` · ${co}` : ''}`
      });
    });

    const acc2 = el('details', accProps('bloques'), [
      el('summary', {}, [
        el('span', { textContent: '◷ Actividad' }),
        el('span', { className: 'contract-meta mono', textContent: `${(day.bloques_tiempo || []).length}` })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('🎯 Foco', fmtVal(row.foco_m, 'm')),
          kv('🔧 Gestión', fmtVal(row.gestion_m, 'm')),
          kv('💪 Cuidado', fmtVal(row.cuidado_m, 'm')),
          kv('🎮 Ocio', fmtVal(row.ocio_m, 'm')),
          kv('🛋️ Descanso', fmtVal(row.descanso_m, 'm')),
          kv('🌀 Deriva', fmtVal(row.deriva_m, 'm')),
          kv('Hueco tarde', fmtVal(row.sin_dato_tarde_m, 'm')),
          kv('🤝 Amigos', fmtVal(row.comp_amigos_m, 'm')),
          kv('🏠 Familia', fmtVal(row.comp_familia_m, 'm')),
          kv('📌 Tareas', tareasLabel)
        ]),
        el('span', { className: 'micro-label', textContent: 'Paralelo' }),
        el('div', { className: 'kv-grid' }, [
          kv('📱 Trabajo móvil', fmtVal(row.coact_trabajo_movil_m, 'm')),
          kv('📞 Comunicación', fmtVal(row.coact_comunicacion_m, 'm')),
          kv('🎧 Audio fondo', fmtVal(row.coact_audio_fondo_m, 'm')),
          kv('▶️ Video', fmtVal(row.coact_video_m, 'm')),
          kv('📜 Feed/Scroll', fmtVal(row.coact_feed_scroll_m, 'm')),
          kv('⚡ Dispersión', fmtVal(row.coact_dispersion_m, 'm'))
        ]),
        blockLines.length ? el('div', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Tramos' }), ...blockLines]) : null
      ])
    ]);

    const acc3 = el('details', accProps('emocional'), [
      el('summary', {}, [
        el('span', { textContent: '◉ Emocional' }),
        el('span', { className: 'contract-meta mono', textContent: `${row.registros_emocionales_n}` })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('Energía acostarse', fmtVal(row.acostarse_energia_m10_10)),
          kv('Lab. balance', fmtVal(row.lab_balance_m10_10)),
          kv('Lab. energía', fmtVal(row.lab_energia_m10_10)),
          kv('Recepción hogar', fmtVal(row.recepcion_hogar_m10_10)),
          kv('Cierre día', fmtVal(row.cierre_dia_m10_10)),
          kv('Cierre ahora', fmtVal(row.cierre_ahora_m10_10))
        ]),
        row.emociones_tags ? el('div', { className: 'subtext', textContent: `Emociones: ${row.emociones_tags}` }) : null
      ])
    ]);

    const noteIn = el('input', { type: 'text', placeholder: 'Añadir nota…' });
    const acc4 = el('details', accProps('auditoria'), [
      el('summary', {}, [
        el('span', { textContent: '🌙 Sueño y nota' }),
        el('span', { className: 'contract-meta mono', textContent: row.sueno_m !== null ? formatDurationHM(row.sueno_m) : '—' })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('Sueño', row.sueno_m !== null ? `${row.sueno_m}m (${formatDurationHM(row.sueno_m)})` : '—'),
          kv('Descanso', fmtVal(row.descanso_m10_10)),
          kv('Acostarse', fmtVal(row.hora_acostarse)),
          kv('Despertar', fmtVal(row.hora_despertar))
        ]),
        el('div', { className: 'field' }, [
          el('span', { className: 'micro-label', textContent: 'Nota' }),
          el('div', { className: 'subtext', textContent: day.nota_breve || '—' }),
          el('div', { className: 'row-actions' }, [
            noteIn,
            el('button', {
              type: 'button',
              className: 'btn-xs btn-primary',
              textContent: '➕ Unir',
              onClick: () => {
                const nextNote = appendAccumulativeNote(day.nota_breve, noteIn.value);
                saveDayPatch(fechaIso, { nota_breve: nextNote });
                scheduleAutoSync();
                render();
              }
            })
          ])
        ])
      ])
    ]);

    const extMap = getTasksExtMap();
    const tree = buildTaskTree(tasksCache);
    const plan = buildSchedulePlan(tree, {
      refDateIso: fechaIso,
      dayRecords: listLocalDayRecords(),
      todayRecord: day,
      workSchedule: getWorkSchedule(),
      tasksExtMap: extMap,
      planningConfig: getPlanningConfig()
    });
    const calNodes = tree.nodes.map((n) => (extMap[n.id]?.estimado_inicial_m ? { ...n, estimado_inicial_m: extMap[n.id].estimado_inicial_m } : n));
    const cal = computeCalibrationSummary(calNodes);
    const todayCap = plan.clock.days[0] || { disponible_normal_m: 0, disponible_comprimido_m: 0 };
    const hardAnchorsN = plan.bloques_accion.filter((b) => b.tipo_ancla === 'ancla_dura').length;
    const seqM = plan.sequia?.by_mode || { foco: 0, gestion: 0, cuidado: 0 };
    const acc5 = el('details', accProps('planificacion'), [
      el('summary', {}, [
        el('span', { textContent: '📊 Planificación y Calibración' }),
        el('span', { className: 'contract-meta mono', textContent: cal.precision_avg_pct !== null ? `${cal.precision_avg_pct}%` : `R2 · ${plan.bloques_accion.length}b` })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('Disp. normal', `${Math.round(todayCap.disponible_normal_m)}m`),
          kv('Disp. comp.', `${Math.round(todayCap.disponible_comprimido_m)}m`),
          kv('Bloques / Anclas Duras', `${plan.bloques_accion.length} / ${hardAnchorsN}`),
          kv('Sequía F/G/C', `${seqM.foco}d / ${seqM.gestion}d / ${seqM.cuidado}d`),
          kv('Precisión est.', cal.precision_avg_pct !== null ? `${cal.precision_avg_pct}% (${cal.count})` : '—'),
          kv('Sesgo est.', cal.sesgo_avg !== null ? `${cal.sesgo_avg >= 0 ? '+' : ''}${Math.round(cal.sesgo_avg * 100)}% (0🪙)` : '— (0🪙)')
        ])
      ])
    ]);

    setChildren(dailyHost, [topBar, acc1, acc2, acc3, acc4, acc5]);
  }

  render();
}
