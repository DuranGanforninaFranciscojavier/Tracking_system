/**
 * js/views/ficha.js — Vista 4: Ficha consolidada en 4 acordeones e inspector (TS-07)
 */
import { EJE_1_META, EJE_2_META } from '../catalogs/axes-tags.js';
import { buildAtomicEvents, buildDailyCsv, projectDayToSheetRow } from '../projections.js';
import {
  ensureDayRecord,
  getActiveDateIso,
  getDayRecord,
  getHabitsCfg,
  saveDayPatch
} from '../store.js';
import { isSyncConfigured, pullDayRecord, scheduleAutoSync } from '../sync.js';
import { appendAccumulativeNote } from '../utils/curves.js';
import { formatDurationHM, minsToHHMM, shiftIsoDate } from '../utils/time.js';
import { el, showToast } from '../ui/dom.js';

export const viewMeta = Object.freeze({
  id: 'ficha',
  title: 'Ficha del día',
  subtitle: 'Resumen consolidado e inspector'
});

const fmtVal = (v, suffix = '') => (v === null || v === undefined || v === '' ? '—' : `${v}${suffix}`);

function kv(label, value) {
  return el('div', { className: 'kv-box' }, [
    el('span', { className: 'kv-label', textContent: label }),
    el('span', { className: 'kv-val', textContent: String(value) })
  ]);
}

/**
 * Renderiza la vista consolidada Ficha del día dentro de container.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const fechaIso = getActiveDateIso();
  let techTab = 'csv';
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
    const day = ensureDayRecord(fechaIso);
    const habitsCfg = getHabitsCfg();
    const prevDay = getDayRecord(shiftIsoDate(fechaIso, -1));
    const row = projectDayToSheetRow(day, { habitsCfg, prevDayRecord: prevDay, includeRawJson: false });

    const topBar = el('section', { className: 'card' }, [
      el('div', { className: 'card-header' }, [
        el('div', {}, [
          el('h2', { className: 'card-title', textContent: `▤ Ficha ${day.fecha_iso}` }),
          el('p', { className: 'subtext mono', textContent: `v${day.schema_version} · ${day.jornada_tipo} · editado ${String(day.updated_at_iso || '').slice(11, 16) || '—'}` })
        ]),
        el('button', {
          type: 'button',
          className: 'btn-xs',
          textContent: '⬇️ Cargar remoto',
          onClick: async () => {
            if (!isSyncConfigured()) { showToast('Configura Drive en Ajustes primero'); return; }
            try {
              const remote = await pullDayRecord(fechaIso);
              showToast(remote ? `Ficha ${fechaIso} cargada de Drive` : 'No existe ficha remota para esta fecha');
              render();
            } catch (err) {
              showToast(`Error al cargar: ${err.message}`);
            }
          }
        })
      ])
    ]);

    // Acordeón 1: Hitos y Hábitos
    const acc1 = el('details', accProps('hitos'), [
      el('summary', {}, [
        el('span', { textContent: '🏠 Hitos y Hábitos' }),
        el('span', { className: 'contract-meta mono', textContent: `⭐ ${fmtVal(row.micro_victorias_n)} · ${fmtVal(row.habitos_cumplidos_n)} hab.` })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('☀️ Despertar', fmtVal(day.checkins?.despertar || row.hora_despertar)),
          kv('🏠 Llegada', fmtVal(day.checkins?.llegada)),
          kv('🍽️ Comer', fmtVal(day.checkins?.comer)),
          kv('🚿 Ducha', fmtVal(day.checkins?.ducha)),
          kv('🌙 Cenar', fmtVal(day.checkins?.cenar)),
          kv('🛏️ Acostarse', fmtVal(day.checkins?.acostarse || row.hora_acostarse)),
          kv('Ducha momento', fmtVal(row.ducha_momento)),
          kv('Ducha % fría', fmtVal(row.ducha_fria_pct, '%')),
          kv('Comer sin móvil', fmtVal(row.comer_sin_movil)),
          kv('Cenar sin móvil', fmtVal(row.cenar_sin_movil)),
          kv('Micro-victorias', `⭐ ${fmtVal(row.micro_victorias_n)}`)
        ])
      ])
    ]);

    // Acordeón 2: Actividad y Bloques (4 Capas)
    const blockLines = (day.bloques_tiempo || []).map((b) => {
      const m1 = EJE_1_META[b.eje_1_intencion] || EJE_1_META.gestion;
      const m2 = EJE_2_META[b.eje_2_compania] || EJE_2_META.solo;
      const co = (b.coactividad_dispersion || []).map((c) => `${c.tipo}:${c.pct_0_100}%`).join(', ');
      return el('div', { className: 'subtext mono', textContent: `${minsToHHMM(b.inicio_m)}–${minsToHHMM(b.fin_m)} · ${m1.shortLabel} (${m2.label})${b.objeto_ref_id ? ` [${b.objeto_ref_id}]` : ''}${co ? ` · ${co}` : ''}` });
    });

    const acc2 = el('details', accProps('bloques'), [
      el('summary', {}, [
        el('span', { textContent: '◷ Actividad y Bloques (4 Capas)' }),
        el('span', { className: 'contract-meta mono', textContent: `${(day.bloques_tiempo || []).length} bloque(s)` })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('🎯 Foco', fmtVal(row.foco_m, 'm')),
          kv('🔧 Gestión', fmtVal(row.gestion_m, 'm')),
          kv('💪 Cuidado', fmtVal(row.cuidado_m, 'm')),
          kv('🎮 Ocio', fmtVal(row.ocio_m, 'm')),
          kv('🛋️ Descanso', fmtVal(row.descanso_m, 'm')),
          kv('🌀 Deriva', fmtVal(row.deriva_m, 'm')),
          kv('Hueco 16:00–21:30', fmtVal(row.sin_dato_tarde_m, 'm')),
          kv('🤝 Amigos (Capa 2)', fmtVal(row.comp_amigos_m, 'm')),
          kv('🏠 Familia (Capa 2)', fmtVal(row.comp_familia_m, 'm')),
          kv('📌 Tareas', fmtVal(row.tareas_vinculadas))
        ]),
        el('span', { className: 'micro-label', textContent: 'Coactividades efectivas (_m)' }),
        el('div', { className: 'kv-grid' }, [
          kv('📱 Trabajo móvil', fmtVal(row.coact_trabajo_movil_m, 'm')),
          kv('📞 Comunicación', fmtVal(row.coact_comunicacion_m, 'm')),
          kv('🎧 Audio fondo', fmtVal(row.coact_audio_fondo_m, 'm')),
          kv('▶️ Video', fmtVal(row.coact_video_m, 'm')),
          kv('📜 Feed/Scroll', fmtVal(row.coact_feed_scroll_m, 'm')),
          kv('⚡ Dispersión', fmtVal(row.coact_dispersion_m, 'm'))
        ]),
        blockLines.length ? el('div', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Detalle de tramos' }), ...blockLines]) : null
      ])
    ]);

    // Acordeón 3: Clima y Registros Emocionales
    const acc3 = el('details', accProps('emocional'), [
      el('summary', {}, [
        el('span', { textContent: '◉ Registros del día (blindado)' }),
        el('span', { className: 'contract-meta mono', textContent: `${row.registros_emocionales_n} reg.` })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('Valencia', fmtVal(row.valencia_m10_10)),
          kv('Energía (-10..+10)', fmtVal(row.energia_m10_10)),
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

    // Acordeón 4: Sueño, Nota acumulativa e Inspector Técnico
    const noteIn = el('input', { type: 'text', placeholder: 'Añadir apunte a nota_breve (se une con " | ")…' });
    const codeBox = el('pre', { className: 'code-box' });
    const paintInspector = () => {
      if (techTab === 'json') codeBox.textContent = JSON.stringify(buildAtomicEvents(day), null, 2);
      else if (techTab === 'csv') codeBox.textContent = buildDailyCsv(day, { habitsCfg, prevDayRecord: prevDay });
      else codeBox.textContent = JSON.stringify(day, null, 2);
    };
    paintInspector();

    const acc4 = el('details', accProps('auditoria'), [
      el('summary', {}, [
        el('span', { textContent: '🌙 Auditoría, Sueño e Inspector' }),
        el('span', { className: 'contract-meta mono', textContent: row.sueno_m !== null ? formatDurationHM(row.sueno_m) : 'Sueño —' })
      ]),
      el('div', { className: 'ficha-acc-body' }, [
        el('div', { className: 'kv-grid' }, [
          kv('Sueño (_m)', row.sueno_m !== null ? `${row.sueno_m}m (${formatDurationHM(row.sueno_m)})` : '—'),
          kv('Calidad descanso', fmtVal(row.descanso_0_10)),
          kv('Hora acostarse', fmtVal(row.hora_acostarse)),
          kv('Hora despertar', fmtVal(row.hora_despertar))
        ]),
        el('div', { className: 'field' }, [
          el('span', { className: 'micro-label', textContent: 'Nota breve acumulativa (" | ")' }),
          el('div', { className: 'subtext', textContent: day.nota_breve || 'Sin nota_breve (null).' }),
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
        ]),
        el('div', { className: 'row-actions' }, [
          [['csv', '📄 CSV (43 cols)'], ['json', '{ } Eventos'], ['raw', '🧬 Raw v3.1']].map(([id, lbl]) =>
            el('button', {
              type: 'button',
              className: `btn-xs${techTab === id ? ' is-active' : ' btn-ghost'}`,
              textContent: lbl,
              onClick: () => { techTab = id; render(); }
            })
          ),
          el('button', {
            type: 'button',
            className: 'btn-xs',
            textContent: '📋 Copiar',
            onClick: async () => {
              try {
                await navigator.clipboard.writeText(codeBox.textContent || '');
                showToast('Copiado al portapapeles');
              } catch {
                showToast('No se pudo copiar automáticamente');
              }
            }
          })
        ]),
        codeBox
      ])
    ]);

    container.replaceChildren(topBar, acc1, acc2, acc3, acc4);
  }

  render();
}
