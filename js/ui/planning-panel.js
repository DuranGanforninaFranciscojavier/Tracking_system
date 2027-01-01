/**
 * js/ui/planning-panel.js — Ajustes del Oráculo R2 v2.0, JSON W1 y Calibración Predictiva (TS-19)
 */
import {
  getPlanningConfig, getTasksCache, savePlanningConfig
} from '../store.js';
import {
  DEFAULT_ORACLE_CONFIG, computeCalibrationSummary,
  exportOracleConfigJson, parseOracleConfigJson
} from '../utils/calibration.js';
import { buildTaskTree } from '../utils/tasks.js';
import { el, setChildren, showToast } from './dom.js';

function numField(labelText, val, min, max, step, onCommit) {
  const input = el('input', {
    type: 'number', min: String(min), max: String(max), step: String(step),
    'aria-label': labelText, value: String(val)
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

export function buildPlanningCapacityCard() {
  const summaryBadge = el('span', { className: 'pill mono' });
  const bodyHost = el('div', { className: 'ficha-acc-body' });
  let importOpen = false;
  let importDraft = '';

  function copyConfigJson(cfg, textArea) {
    const json = exportOracleConfigJson(cfg);
    if (globalThis.navigator?.clipboard?.writeText) {
      globalThis.navigator.clipboard.writeText(json)
        .then(() => showToast('JSON R2 copiado al portapapeles'))
        .catch(() => { importOpen = true; importDraft = json; paint(); textArea?.select?.(); showToast('JSON listo para copiar'); });
      return;
    }
    importOpen = true; importDraft = json; paint();
    showToast('JSON listo para copiar');
  }

  function paint() {
    const cfg = getPlanningConfig();
    const nodes = buildTaskTree(getTasksCache()).nodes;
    const cal = computeCalibrationSummary(nodes, cfg.calibracion_banda_muerta_m);

    summaryBadge.textContent = `R2 · h=${cfg.hofstadter.toFixed(2)} · U=${cfg.u_max}`;

    const patchParam = (key, nextVal) => {
      savePlanningConfig({ ...cfg, [key]: nextVal });
      showToast('Parámetro R2 guardado');
      paint();
    };

    const calText = cal.count > 0
      ? `Precisión ${cal.precision_global_pct}% · Sesgo ${fmtBias(cal.sesgo_avg)} (${cal.count} muestra${cal.count === 1 ? '' : 's'} · ±${cfg.calibracion_banda_muerta_m}m · 0 monedas)`
      : `Sin tareas con estimado inicial y minutos acumulados (±${cfg.calibracion_banda_muerta_m}m · 0 monedas)`;

    const jsonArea = importOpen ? el('textarea', {
      rows: 6, className: 'mono', placeholder: '{"oraculo_r2_params": { ... }}',
      'aria-label': 'JSON de configuración Oráculo R2', value: importDraft,
      onInput: () => { importDraft = jsonArea.value; }
    }) : null;

    setChildren(bodyHost, [
      el('span', { className: 'micro-label', textContent: 'Reloj y Colchón de Ocio (R2 v2.2)' }),
      el('div', { className: 'kv-grid' }, [
        numField('Hofstadter (×)', cfg.hofstadter, 1, 2.5, 0.01, (v) => patchParam('hofstadter', v)),
        numField('Colchón ocio lab (m)', cfg.colchon_ocio_lab_m, 0, 600, 5, (v) => patchParam('colchon_ocio_lab_m', v)),
        numField('Colchón ocio no lab (m)', cfg.colchon_ocio_nolab_m, 0, 720, 5, (v) => patchParam('colchon_ocio_nolab_m', v)),
        numField('Suelo ocio comp. (m)', cfg.suelo_ocio_compresion_m, 0, 240, 5, (v) => patchParam('suelo_ocio_compresion_m', v))
      ]),
      el('span', { className: 'micro-label', textContent: 'Capa 1–2 · Sequía, Curva S y Fricción Com.' }),
      el('div', { className: 'kv-grid' }, [
        numField('Velocidad sequía', cfg.sequia_vel, 0, 5, 0.1, (v) => patchParam('sequia_vel', v)),
        numField('Coef. remate', cfg.remate_coef, 0, 5, 0.1, (v) => patchParam('remate_coef', v)),
        numField('Duración ref. (m)', cfg.dur_ref_m, 5, 180, 5, (v) => patchParam('dur_ref_m', v)),
        numField('Gamma (γ)', cfg.gamma, 0, 1.5, 0.05, (v) => patchParam('gamma', v)),
        numField('U_max (límite duro)', cfg.u_max, 0, 20, 0.5, (v) => patchParam('u_max', v)),
        numField('U_pref_max (prop.)', cfg.u_pref_max, 0, 10, 0.5, (v) => patchParam('u_pref_max', v)),
        numField('R_mid', cfg.r_mid, 0.25, 20, 0.25, (v) => patchParam('r_mid', v)),
        numField('Umbral ancla dura (R)', cfg.ancla_dura_r, 0.5, 30, 0.5, (v) => patchParam('ancla_dura_r', v)),
        numField('Peso fricción com. (📞)', cfg.peso_friccion_com, 0, 50, 1, (v) => patchParam('peso_friccion_com', v)),
        numField('Escala empuje imp.', cfg.empuje_imp_escala, 0, 10, 0.1, (v) => patchParam('empuje_imp_escala', v))
      ]),
      el('div', { className: 'row-actions', style: 'flex-wrap:wrap;' }, [
        el('button', { type: 'button', className: 'btn-xs', textContent: '📋 Copiar JSON R2', onClick: () => copyConfigJson(cfg, jsonArea) }),
        el('button', { type: 'button', className: `btn-xs${importOpen ? ' is-active' : ''}`, textContent: '📥 Importar JSON R2', onClick: () => { importOpen = !importOpen; if (importOpen && !importDraft) importDraft = exportOracleConfigJson(cfg); paint(); } })
      ]),
      importOpen ? el('div', { className: 'field' }, [
        jsonArea,
        el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
          el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Cerrar', onClick: () => { importOpen = false; paint(); } }),
          el('button', {
            type: 'button', className: 'btn-xs btn-primary', textContent: 'Aplicar JSON',
            onClick: () => {
              try {
                const parsed = parseOracleConfigJson(importDraft);
                savePlanningConfig(parsed);
                importOpen = false;
                showToast('Configuración R2 importada');
                paint();
              } catch (err) {
                showToast(`JSON inválido: ${err.message}`);
              }
            }
          })
        ])
      ]) : null,
      el('div', { className: 'field' }, [
        el('span', { className: 'micro-label', textContent: '🎯 Calibración Predictiva v2 (±15m · 0 monedas)' }),
        el('div', { className: 'subtext mono', textContent: calText })
      ]),
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
        el('button', {
          type: 'button', className: 'btn-xs btn-ghost', textContent: 'Restablecer',
          onClick: () => { savePlanningConfig(DEFAULT_ORACLE_CONFIG); importDraft = ''; showToast('Oráculo R2 restablecido'); paint(); }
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
