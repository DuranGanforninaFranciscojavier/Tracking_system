/**
 * js/views/ajustes.js — Vista 5: Drive, Hábitos, Plantillas, Apariencia y Respaldo (TS-08)
 */
import { FONT_FAMILIES, VALID_FONT_SIZES } from '../schema.js';
import { DEFAULT_TEMPLATES_CATALOG, getTemplateById } from '../catalogs/templates.js';
import {
  exportFullBackup,
  getActiveDateIso,
  getAppearance,
  getTemplatesCfg,
  getWorkSchedule,
  importFullBackup,
  resetDayRecord,
  saveAppearance,
  saveTemplatesCfg,
  saveWorkSchedule
} from '../store.js';
import { pushTemplatesConfig } from '../sync.js';
import { migrateLegacyTasksExtOnce } from '../task-gate.js';
import { DEFAULT_WORK_SCHEDULE } from '../utils/day-slots.js';
import { applyAppearanceToDom, el, showToast } from '../ui/dom.js';
import { renderDrivePanel } from '../ui/drive-panel.js';
import { renderHabitsConfigPanel } from '../ui/habits-config.js';
import { renderInspectorPanel } from '../ui/inspector-panel.js';
import { buildPlanningCapacityCard } from '../ui/planning-panel.js';

export const viewMeta = Object.freeze({
  id: 'ajustes',
  title: 'Ajustes',
  subtitle: 'Sistema'
});

const SUBTABS = [
  ['drive', '☁️ Drive'],
  ['habitos', '🌱 Hábitos'],
  ['plantillas', '✍️ Plantillas'],
  ['apariencia', '🎨 Estilo'],
  ['respaldo', '💾 Backup'],
  ['inspector', '🔬 Inspector']
];

const FONT_OPTIONS = [
  ['system', 'Sistema', 'Plus Jakarta · Limpia'],
  ['hyperlegible', 'Hiperlegible', 'Atkinson · Alta claridad'],
  ['rounded', 'Redondeada', 'Nunito · Suave'],
  ['serif', 'Editorial', 'Literata · Pausada'],
  ['mono', 'Técnica', 'JetBrains · 16:15–21:30']
];

function buildWorkScheduleCard() {
  const badge = el('span', { className: 'pill mono' });
  const startIn = el('input', { type: 'time', 'aria-label': 'Inicio horario laboral' });
  const endIn = el('input', { type: 'time', 'aria-label': 'Fin horario laboral' });
  const paint = (s) => { startIn.value = s.inicio; endIn.value = s.fin; badge.textContent = `${s.inicio}–${s.fin}`; };
  const save = () => { const next = saveWorkSchedule({ inicio: startIn.value, fin: endIn.value }); paint(next); showToast(`Horario: ${next.inicio}–${next.fin}`); };
  startIn.addEventListener('change', save);
  endIn.addEventListener('change', save);
  paint(getWorkSchedule());
  return el('details', { className: 'ficha-acc' }, [
    el('summary', {}, [el('span', { textContent: '💼 Horario laboral' }), badge]),
    el('div', { className: 'ficha-acc-body' }, [
      el('div', { className: 'work-sched-grid' }, [
        el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Inicio' }), startIn]),
        el('label', { className: 'field' }, [el('span', { className: 'micro-label', textContent: 'Fin' }), endIn])
      ]),
      el('div', { className: 'row-actions', style: 'justify-content:flex-end;' }, [
        el('button', { type: 'button', className: 'btn-xs btn-ghost', textContent: 'Restablecer', onClick: () => { const next = saveWorkSchedule(DEFAULT_WORK_SCHEDULE); paint(next); showToast(`Horario: ${next.inicio}–${next.fin}`); } })
      ])
    ])
  ]);
}

/**
 * Renderiza la vista completa Ajustes dentro de container.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  let activeTab = 'drive';
  let armedReset = false;

  const tabsBar = el('div', { className: 'subtabs-bar' });
  const paneCard = el('section', { className: 'card' });
  container.append(tabsBar, buildWorkScheduleCard(), buildPlanningCapacityCard(), paneCard);

  function renderTabs() {
    tabsBar.replaceChildren(...SUBTABS.map(([id, lbl]) => el('button', {
      type: 'button',
      className: `subtab-btn${activeTab === id ? ' is-active' : ''}`,
      textContent: lbl,
      onClick: () => { activeTab = id; armedReset = false; renderTabs(); renderPane(); }
    })));
  }

  function renderTemplatesPane() {
    const cfg = getTemplatesCfg();
    const saveTplPatch = (id, patch, toastMsg) => {
      const next = DEFAULT_TEMPLATES_CATALOG.map((t) => {
        const cur = getTemplateById(t.id, cfg);
        const baseObj = {
          id: t.id, icono: cur.icono || t.icono, nombre: cur.nombre || t.nombre,
          rol: t.rol, estado_vida: cur.estado_vida,
          emociones_prioritarias: Array.isArray(cur.emociones_prioritarias) ? cur.emociones_prioritarias : []
        };
        return t.id === id ? { ...baseObj, ...patch } : baseObj;
      });
      saveTemplatesCfg(next);
      pushTemplatesConfig();
      if (toastMsg) showToast(toastMsg);
      renderPane();
    };

    const rows = DEFAULT_TEMPLATES_CATALOG.map((base) => {
      const cur = getTemplateById(base.id, cfg);
      const prioIn = el('input', {
        type: 'text', placeholder: 'Emociones prioritarias (coma)…',
        value: (cur.emociones_prioritarias || []).join(', '),
        'aria-label': `Emociones prioritarias ${base.nombre}`,
        onChange: () => saveTplPatch(base.id, { emociones_prioritarias: prioIn.value.split(',').map((s) => s.trim()).filter(Boolean) }, `Emociones: ${base.nombre}`)
      });
      return el('div', { className: 'habit-item' }, [
        el('div', { className: 'habit-top' }, [
          el('div', {}, [
            el('div', { className: 'habit-title', textContent: `${base.icono} ${base.nombre}` }),
            el('div', { className: 'subtext', textContent: `${base.rol}${base.fija ? ' · fija' : ''}` })
          ]),
          base.fija
            ? el('span', { className: 'pill pill-ok', textContent: 'Fija' })
            : el('div', { className: 'row-actions' }, ['activo', 'sugerencia', 'pausado'].map((st) => el('button', {
              type: 'button',
              className: `btn-xs${cur.estado_vida === st ? ' is-active' : ' btn-ghost'}`,
              textContent: st === 'activo' ? '🟢' : (st === 'sugerencia' ? '💡' : '⏸️'),
              onClick: () => saveTplPatch(base.id, { estado_vida: st }, `Plantilla: ${st}`)
            })))
        ]),
        base.emociones ? el('div', { className: 'field', style: 'margin-top:0.35rem;' }, [prioIn]) : null
      ]);
    });

    paneCard.replaceChildren(
      el('h2', { className: 'card-title', textContent: '✍️ Plantillas' }),
      el('p', { className: 'subtext info-only', textContent: 'Config_Plantillas (7 cols): estado y emociones prioritarias.' }),
      el('div', { className: 'item-list' }, rows)
    );
  }

  function renderAppearancePane() {
    const cur = getAppearance();
    const updateApp = (patch) => {
      const next = saveAppearance(patch);
      applyAppearanceToDom(next);
      renderPane();
    };

    const sizeSelect = el('select', {
      'aria-label': 'Tamaño de fuente',
      onChange: () => updateApp({ fontSize: sizeSelect.value })
    }, VALID_FONT_SIZES.map((sz) => el('option', {
      value: sz,
      textContent: `${sz} px`
    })));
    sizeSelect.value = cur.fontSize;

    paneCard.replaceChildren(
      el('h2', { className: 'card-title', textContent: '🎨 Apariencia' }),
      el('label', { className: 'field' }, [
        el('span', { className: 'micro-label', textContent: 'Tamaño' }),
        sizeSelect
      ]),
      el('span', { className: 'micro-label', textContent: 'Fuente' }),
      el('div', { className: 'appearance-grid' }, FONT_OPTIONS.map(([key, title, sample]) => el('button', {
        type: 'button',
        className: `appearance-opt${cur.fontFamily === key ? ' is-active' : ''}`,
        style: `font-family: ${FONT_FAMILIES[key]};`,
        dataset: { fontKey: key },
        onClick: () => updateApp({ fontFamily: key })
      }, [
        el('span', { className: 'field-label', textContent: title }),
        el('span', { className: 'subtext', textContent: sample })
      ]))),
      el('div', {
        className: 'font-preview-box',
        style: `font-family: ${FONT_FAMILIES[cur.fontFamily] || FONT_FAMILIES.system};`,
        textContent: 'Aa Bb 0123 · 16:15–21:30 · Lectura y seguimiento'
      })
    );
  }

  function renderBackupPane() {
    const fileIn = el('input', {
      type: 'file',
      accept: 'application/json,.json',
      onChange: async () => {
        const file = fileIn.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          const res = importFullBackup(parsed);
          if (res.legacy_tasks_ext) migrateLegacyTasksExtOnce(res.legacy_tasks_ext);
          applyAppearanceToDom(getAppearance());
          showToast(`Importadas ${res.imported_days} ficha(s)`);
        } catch (err) {
          showToast(`Archivo inválido: ${err.message}`);
        }
      }
    });

    paneCard.replaceChildren(
      el('h2', { className: 'card-title', textContent: '💾 Backup' }),
      el('p', { className: 'subtext info-only', textContent: 'Exporta datos locales. Importar migra respaldos v2.x y v3.0 automáticamente.' }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        textContent: '⬇️ Exportar JSON',
        onClick: () => {
          const blob = new Blob([JSON.stringify(exportFullBackup(), null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = el('a', { href: url, download: `tracking-system-backup-${getActiveDateIso()}.json` });
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast('Backup generado');
        }
      }),
      el('label', { className: 'field' }, [el('span', { className: 'field-label', textContent: '⬆️ Importar JSON' }), fileIn]),
      el('div', { className: 'danger-zone' }, [
        el('span', { className: 'subtext', textContent: `Día ${getActiveDateIso()}` }),
        el('button', {
          type: 'button',
          className: 'btn-xs btn-danger',
          textContent: armedReset ? 'Confirmar reset' : '🗑️ Reset día',
          onClick: () => {
            if (!armedReset) { armedReset = true; renderPane(); return; }
            resetDayRecord(getActiveDateIso());
            armedReset = false;
            showToast(`Ficha ${getActiveDateIso()} reiniciada`);
            renderPane();
          }
        })
      ])
    );
  }

  function renderPane() {
    if (activeTab === 'drive') renderDrivePanel(paneCard);
    else if (activeTab === 'habitos') renderHabitsConfigPanel(paneCard);
    else if (activeTab === 'plantillas') renderTemplatesPane();
    else if (activeTab === 'apariencia') renderAppearancePane();
    else if (activeTab === 'inspector') renderInspectorPanel(paneCard);
    else renderBackupPane();
  }

  renderTabs();
  renderPane();
}
