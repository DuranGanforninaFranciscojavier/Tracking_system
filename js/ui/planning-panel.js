/**
 * js/ui/planning-panel.js — Tarjeta de Capacidad diaria (C_plan), Akrasia (α) y Calibración Predictiva (TS-18)
 */
import {
  getActiveDateIso,
  getPlanningConfig,
  getTasksCache,
  listLocalDayRecords,
  savePlanningConfig
} from '../store.js';
import {
  DEFAULT_PLANNING_CONFIG,
  computeAkrasiaProfile,
  computeCalibrationSummary
} from '../utils/calibration.js';
import { TASK_MODOS, TASK_MODO_META, buildTaskTree } from '../utils/tasks.js';
import { el, setChildren, showToast } from './dom.js';

function numField(labelText, val, min, max, step, ariaLabel, onCommit) {
  const input = el('input', {
    type: 'number',
    min: String(min),
    max: String(max),
    step: String(step),
    'aria-label': ariaLabel || labelText,
    value: String(val)
  });
  input.addEventListener('change', () => onCommit(Number(input.value)));
  return el('label', { className: 'field' }, [
    el('span', { className: 'micro-label', textContent: labelText }),
    input
  ]);
}

function fmtBias(sesgo) {
  if (sesgo === null || sesgo === undefined) return '—';
  const pct = Math.round(sesgo * 100);
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

/**
 * Construye el acordeón de Capacidad diaria (C_plan por modo y tipo de jornada), Akrasia (α) y Calibración Predictiva.
 * @returns {HTMLDetailsElement}
 */
export function buildPlanningCapacityCard() {
  const summaryBadge = el('span', { className: 'pill mono' });
  const bodyHost = el('div', { className: 'ficha-acc-body' });

  function paint() {
    const cfg = getPlanningConfig();
    const refIso = getActiveDateIso();
    const dayRecords = listLocalDayRecords();
    const ak = computeAkrasiaProfile(dayRecords, cfg, refIso);
    const tree = buildTaskTree(getTasksCache());
    const cal = computeCalibrationSummary(tree.nodes);

    const labCap = cfg.capacidad_diaria.laborable;
    const nolabCap = cfg.capacidad_diaria.no_laborable;
    summaryBadge.textContent = `🎯${ak.laborable.foco.c_real_m} · 🔧${ak.laborable.gestion.c_real_m} · 💪${ak.laborable.cuidado.c_real_m}m`;

    const patchCap = (dayType, mode, nextVal) => {
      const next = savePlanningConfig({
        ...cfg,
        capacidad_diaria: {
          ...cfg.capacidad_diaria,
          [dayType]: { ...cfg.capacidad_diaria[dayType], [mode]: nextVal }
        }
      });
      showToast(`Capacidad ${dayType === 'laborable' ? 'lab' : 'no lab'} ${mode}: ${next.capacidad_diaria[dayType][mode]}m`);
      paint();
    };

    const patchParam = (key, nextVal) => {
      savePlanningConfig({ ...cfg, [key]: nextVal });
      showToast('Parámetro de planificación guardado');
      paint();
    };

    const modeGrid = (dayType, capObj) => el('div', { className: 'kv-grid' }, TASK_MODOS.map((m) => {
      const meta = TASK_MODO_META[m];
      return numField(
        `${meta.icon} ${meta.label} (min/d)`,
        capObj[m],
        5, 720, 5,
        `Capacidad ${dayType} ${meta.label}`,
        (v) => patchCap(dayType, m, v)
      );
    }));

    const akLine = (label, b) => {
      const tag = b.using_fallback ? `fallback C_plan (${b.sample_n}/${ak.min_sample}d)` : `${b.sample_n}d`;
      const parts = TASK_MODOS.map((m) => `${TASK_MODO_META[m].icon} α=${b[m].alpha.toFixed(2)} → ${b[m].c_real_m}m`).join(' · ');
      return el('div', { className: 'subtext mono', textContent: `${label} [${tag}]: ${parts}` });
    };

    const calText = cal.count > 0
      ? `Precisión ${cal.precision_avg_pct}% · Sesgo ${fmtBias(cal.sesgo_avg)} (${cal.count} muestra${cal.count === 1 ? '' : 's'} · 0 monedas)`
      : 'Sin tareas con estimado y minutos acumulados aún (0 monedas · independiente de α)';

    setChildren(bodyHost, [
      el('span', { className: 'micro-label', textContent: 'C_plan · Días laborables (min/día)' }),
      modeGrid('laborable', labCap),
      el('span', { className: 'micro-label', textContent: 'C_plan · Fines de semana / no laborables (min/día)' }),
      modeGrid('no_laborable', nolabCap),
      el('div', { className: 'form-grid-2' }, [
        numField('Ventana α (días)', cfg.akrasia_window_d, 5, 60, 1, 'Ventana akrasia días', (v) => patchParam('akrasia_window_d', v)),
        numField('Muestra mín. (días)', cfg.akrasia_min_sample, 1, 30, 1, 'Muestra mínima akrasia', (v) => patchParam('akrasia_min_sample', v))
      ]),
      el('div', { className: 'field' }, [
        el('span', { className: 'micro-label', textContent: 'Capacidad real estimada (C_real = C_plan × α)' }),
        akLine('Laborable', ak.laborable),
        akLine('No laborable', ak.no_laborable)
      ]),
      el('div', { className: 'field' }, [
        el('span', { className: 'micro-label', textContent: '🎯 Calibración Predictiva (Pilar Organización)' }),
        el('div', { className: 'subtext mono', textContent: calText })
      ]),
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
        el('button', {
          type: 'button',
          className: 'btn-xs btn-ghost',
          textContent: 'Restablecer',
          onClick: () => {
            savePlanningConfig(DEFAULT_PLANNING_CONFIG);
            showToast('Capacidad restablecida');
            paint();
          }
        })
      ])
    ]);
  }

  paint();
  return el('details', { className: 'ficha-acc' }, [
    el('summary', {}, [el('span', { textContent: '🗓️ Capacidad y Planificación' }), summaryBadge]),
    bodyHost
  ]);
}
