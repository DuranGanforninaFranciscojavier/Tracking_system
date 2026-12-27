/**
 * js/ui/drive-panel.js — Sub-pestaña Drive en Ajustes (incluye Reconstruir BD desde Raw)
 */
import { rebuildTelemetryFromRaw } from '../rebuild.js';
import { getActiveDateIso, getSyncQueue, getTasksQueue } from '../store.js';
import {
  flushSyncQueue,
  getSyncConfig,
  isSyncConfigured,
  pingSync,
  pullBootstrap,
  pullPendientes,
  setSyncConfig
} from '../sync.js';
import { el, setChildren, showToast } from './dom.js';

/**
 * Renderiza el panel Drive (configuración Vía A, sincronización y reconstrucción desde Backup_Raw).
 * @param {HTMLElement} container
 */
export function renderDrivePanel(container) {
  let armedRebuild = false;
  let rebuilding = false;
  let progressText = '';
  let progressIsError = false;

  function render() {
    const cfg = getSyncConfig();
    const inUrl = el('input', { type: 'url', placeholder: 'https://script.google.com/macros/s/…/exec', value: cfg.endpointUrl || '' });
    const inToken = el('input', { type: 'password', placeholder: 'API_TOKEN de Propiedades del Script', value: cfg.token || '' });
    const qDays = getSyncQueue().length;
    const qTasks = getTasksQueue().length;
    const statusEl = el('div', {
      className: 'subtext mono',
      textContent: isSyncConfigured()
        ? `Cola: ${qDays} ficha(s), ${qTasks} tarea(s)`
        : 'Modo local'
    });

    const rebuildStatusEl = progressText
      ? el('div', {
        className: 'subtext mono',
        style: progressIsError ? 'color:var(--danger);' : '',
        textContent: progressText
      })
      : null;

    const runRebuild = async () => {
      if (rebuilding) return;
      armedRebuild = false;
      rebuilding = true;
      progressIsError = false;
      progressText = 'Iniciando…';
      render();
      try {
        const res = await rebuildTelemetryFromRaw({
          onProgress: (msg) => {
            progressText = msg;
            progressIsError = false;
            render();
          }
        });
        const warnTxt = res.warnings?.length ? ` (${res.warnings.length} aviso/s)` : '';
        progressText = `✅ Reconstruido: ${res.days} fichas, ${res.events} eventos${warnTxt}`;
        showToast(`BD reconstruida (${res.days} fichas)`);
      } catch (err) {
        progressIsError = true;
        progressText = `❌ ${err.message || 'Error al reconstruir'}`;
        showToast(`Error: ${err.message}`);
      } finally {
        rebuilding = false;
        render();
      }
    };

    const rebuildControls = rebuilding
      ? [el('button', { type: 'button', className: 'btn-sm btn-danger', disabled: true, textContent: '⏳ Reconstruyendo…' })]
      : (armedRebuild
        ? [
          el('button', { type: 'button', className: 'btn-sm btn-danger', textContent: '⚠️ Confirmar reconstrucción', onClick: runRebuild }),
          el('button', { type: 'button', className: 'btn-sm btn-ghost', textContent: 'Cancelar', onClick: () => { armedRebuild = false; render(); } })
        ]
        : [
          el('button', {
            type: 'button',
            className: 'btn-sm',
            textContent: '🔄 Reconstruir BD desde Raw',
            onClick: () => { armedRebuild = true; render(); }
          })
        ]);

    setChildren(container, [
      el('h2', { className: 'card-title', textContent: '☁️ Drive' }),
      el('p', { className: 'subtext info-only', textContent: 'La URL /exec y el API_TOKEN se guardan solo en localStorage; nunca en GitHub.' }),
      el('label', { className: 'field' }, [el('span', { className: 'field-label', textContent: 'URL /exec' }), inUrl]),
      el('label', { className: 'field' }, [el('span', { className: 'field-label', textContent: 'Token' }), inToken]),
      statusEl,
      el('div', { className: 'row-actions' }, [
        el('button', { type: 'button', className: 'btn-sm btn-primary', textContent: '💾 Guardar', onClick: () => { setSyncConfig({ endpointUrl: inUrl.value, token: inToken.value }); showToast('Ajustes guardados'); render(); } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '🔌 Probar', onClick: async () => {
          setSyncConfig({ endpointUrl: inUrl.value, token: inToken.value });
          const res = await pingSync();
          showToast(res.ok ? `OK: ${res.status}` : `Error: ${res.error}`);
        } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '☁️ Sync', onClick: async () => {
          const res = await flushSyncQueue();
          showToast(`Subidas: ${res.flushed} · pendientes: ${res.remaining}`);
          render();
        } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '⬇️ Bootstrap', onClick: async () => {
          try { await pullBootstrap(getActiveDateIso()); showToast('Bootstrap descargado'); render(); }
          catch (err) { showToast(`Error: ${err.message}`); }
        } }),
        el('button', { type: 'button', className: 'btn-sm', textContent: '📌 Tareas', onClick: async () => {
          try { const list = await pullPendientes(); showToast(`${list.length} tareas`); }
          catch (err) { showToast(`Error: ${err.message}`); }
        } })
      ]),
      el('div', { className: 'danger-zone' }, [
        el('span', { className: 'micro-label', textContent: 'Telemetría' }),
        el('p', { className: 'subtext info-only', textContent: 'Descarga Backup_Raw/YYYY/MM/*.json, migra a la versión vigente y reescribe Fichas_Diarias y Eventos_Atomicos sin tocar Planificación Personal.' }),
        el('div', { className: 'row-actions' }, rebuildControls),
        rebuildStatusEl
      ])
    ]);
  }

  render();
}
