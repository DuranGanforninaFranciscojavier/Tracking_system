/**
 * js/views/ajustes.js — Vista 5: Drive, Hábitos, Plantillas, Apariencia y Respaldo (TS-08)
 */
import { FONT_FAMILIES, VALID_FONT_SIZES } from '../schema.js';
import { DEFAULT_TEMPLATES_CATALOG, getTemplateById } from '../catalogs/templates.js';
import {
  exportFullBackup,
  getActiveDateIso,
  getAppearance,
  getSyncQueue,
  getTasksQueue,
  getTemplatesCfg,
  importFullBackup,
  resetDayRecord,
  saveAppearance,
  saveTemplatesCfg
} from '../store.js';
import {
  flushSyncQueue,
  getSyncConfig,
  isSyncConfigured,
  pingSync,
  pullBootstrap,
  pullPendientes,
  pushTemplatesConfig,
  setSyncConfig
} from '../sync.js';
import { applyAppearanceToDom, el, showToast } from '../ui/dom.js';
import { renderHabitsConfigPanel } from '../ui/habits-config.js';
import { renderInspectorPanel } from '../ui/inspector-panel.js';

export const viewMeta = Object.freeze({
  id: 'ajustes',
  title: 'Ajustes',
  subtitle: 'Drive, hábitos, apariencia y respaldo'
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

/**
 * Renderiza la vista completa Ajustes dentro de container.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  let activeTab = 'drive';
  let armedReset = false;

  const tabsBar = el('div', { className: 'subtabs-bar' });
  const paneCard = el('section', { className: 'card' });
  container.append(tabsBar, paneCard);

  function renderTabs() {
    tabsBar.replaceChildren(...SUBTABS.map(([id, lbl]) => el('button', {
      type: 'button',
      className: `subtab-btn${activeTab === id ? ' is-active' : ''}`,
      textContent: lbl,
      onClick: () => { activeTab = id; armedReset = false; renderTabs(); renderPane(); }
    })));
  }

  function renderDrivePane() {
    const cfg = getSyncConfig();
    const inUrl = el('input', { type: 'url', placeholder: 'https://script.google.com/macros/s/…/exec', value: cfg.endpointUrl || '' });
    const inToken = el('input', { type: 'password', placeholder: 'API_TOKEN de Propiedades del Script', value: cfg.token || '' });
    const qDays = getSyncQueue().length;
    const qTasks = getTasksQueue().length;
    const statusEl = el('div', {
      className: 'subtext mono',
      textContent: isSyncConfigured()
        ? `Configurado · cola pendiente: ${qDays} ficha(s), ${qTasks} tarea(s)`
        : 'Sin configurar (operando 100% local offline).'
    });

    paneCard.replaceChildren(
      el('h2', { className: 'card-title', textContent: '☁️ Conexión Google Apps Script (Vía A)' }),
      el('p', { className: 'subtext', textContent: '🔐 La URL /exec y el API_TOKEN se guardan solo en localStorage de este dispositivo; nunca en GitHub.' }),
      el('label', { className: 'field' }, [el('span', { className: 'field-label', textContent: 'URL Web App (/exec)' }), inUrl]),
      el('label', { className: 'field' }, [el('span', { className: 'field-label', textContent: 'Token secreto (API_TOKEN)' }), inToken]),
      statusEl,
      el('div', { className: 'row-actions' }, [
        el('button', { type: 'button', className: 'btn-sm btn-primary', textContent: '💾 Guardar', onClick: () => { setSyncConfig({ endpointUrl: inUrl.value, token: inToken.value }); showToast('Ajustes de Drive guardados'); renderPane(); } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '🔌 Probar', onClick: async () => {
          setSyncConfig({ endpointUrl: inUrl.value, token: inToken.value });
          const res = await pingSync();
          showToast(res.ok ? `OK: ${res.status}` : `Error: ${res.error}`);
        } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '☁️ Sync cola', onClick: async () => {
          const res = await flushSyncQueue();
          showToast(`Subidas: ${res.flushed} · pendientes: ${res.remaining}`);
          renderPane();
        } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '⬇️ Bootstrap', onClick: async () => {
          try { await pullBootstrap(getActiveDateIso()); showToast('Bootstrap completo descargado'); renderPane(); }
          catch (err) { showToast(`Error: ${err.message}`); }
        } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '📌 Pendientes', onClick: async () => {
          try { const list = await pullPendientes(); showToast(`${list.length} pendientes actualizados`); }
          catch (err) { showToast(`Error: ${err.message}`); }
        } })
      ])
    );
  }

  function renderTemplatesPane() {
    const cfg = getTemplatesCfg();
    const setTplState = (id, nextState) => {
      const next = DEFAULT_TEMPLATES_CATALOG.map((t) => {
        const cur = getTemplateById(t.id, cfg);
        return { id: t.id, nombre: t.nombre, rol: t.rol, estado_vida: t.id === id ? nextState : cur.estado_vida };
      });
      saveTemplatesCfg(next);
      pushTemplatesConfig();
      showToast(`Plantilla actualizada (${nextState})`);
      renderPane();
    };

    const rows = DEFAULT_TEMPLATES_CATALOG.map((base) => {
      const cur = getTemplateById(base.id, cfg);
      return el('div', { className: 'habit-item' }, [
        el('div', { className: 'habit-top' }, [
          el('div', {}, [
            el('div', { className: 'habit-title', textContent: `${base.icono} ${base.nombre}` }),
            el('div', { className: 'subtext', textContent: `${base.rol}${base.fija ? ' · fija' : ''}` })
          ]),
          base.fija
            ? el('span', { className: 'pill pill-ok', textContent: 'Activa (fija)' })
            : el('div', { className: 'row-actions' }, ['activo', 'sugerencia', 'pausado'].map((st) => el('button', {
              type: 'button',
              className: `btn-xs${cur.estado_vida === st ? ' is-active' : ' btn-ghost'}`,
              textContent: st === 'activo' ? '🟢' : (st === 'sugerencia' ? '💡' : '⏸️'),
              onClick: () => setTplState(base.id, st)
            })))
        ])
      ]);
    });

    paneCard.replaceChildren(
      el('h2', { className: 'card-title', textContent: '✍️ Plantillas de Registro Emocional' }),
      el('p', { className: 'subtext', textContent: 'Activa o pausa plantillas propuestas (1/día) y libres sin borrar registros pasados.' }),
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
      textContent: `${sz} px${sz === '17.5' ? ' (estándar)' : ''}`
    })));
    sizeSelect.value = cur.fontSize;

    paneCard.replaceChildren(
      el('h2', { className: 'card-title', textContent: '🎨 Apariencia y legibilidad' }),
      el('label', { className: 'field' }, [
        el('span', { className: 'micro-label', textContent: 'Tamaño de fuente (px)' }),
        sizeSelect
      ]),
      el('span', { className: 'micro-label', textContent: 'Familia tipográfica' }),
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
          applyAppearanceToDom(getAppearance());
          showToast(`Importadas ${res.imported_days} ficha(s) (migración v3.1 aplicada)`);
        } catch (err) {
          showToast(`Archivo inválido: ${err.message}`);
        }
      }
    });

    paneCard.replaceChildren(
      el('h2', { className: 'card-title', textContent: '💾 Respaldo JSON y mantenimiento' }),
      el('p', { className: 'subtext', textContent: 'Exporta todas las fichas locales, hábitos, plantillas y apariencia. La importación migra automáticamente respaldos v2.x y v3.0.' }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        textContent: '⬇️ Descargar respaldo JSON',
        onClick: () => {
          const blob = new Blob([JSON.stringify(exportFullBackup(), null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = el('a', { href: url, download: `tracking-system-backup-${getActiveDateIso()}.json` });
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast('Respaldo JSON generado');
        }
      }),
      el('label', { className: 'field' }, [el('span', { className: 'field-label', textContent: '⬆️ Importar respaldo JSON (v2.x, v3.0 o v3.1)' }), fileIn]),
      el('div', { className: 'danger-zone' }, [
        el('span', { className: 'subtext', textContent: `⚠️ Solo borra la ficha del día activo (${getActiveDateIso()})` }),
        el('button', {
          type: 'button',
          className: 'btn-xs btn-danger',
          textContent: armedReset ? 'Confirmar reset del día' : '🗑️ Reset ficha actual',
          onClick: () => {
            if (!armedReset) { armedReset = true; renderPane(); return; }
            resetDayRecord(getActiveDateIso());
            armedReset = false;
            showToast(`Ficha ${getActiveDateIso()} reiniciada a null`);
            renderPane();
          }
        })
      ])
    );
  }

  function renderPane() {
    if (activeTab === 'drive') renderDrivePane();
    else if (activeTab === 'habitos') renderHabitsConfigPanel(paneCard);
    else if (activeTab === 'plantillas') renderTemplatesPane();
    else if (activeTab === 'apariencia') renderAppearancePane();
    else if (activeTab === 'inspector') renderInspectorPanel(paneCard);
    else renderBackupPane();
  }

  renderTabs();
  renderPane();
}
