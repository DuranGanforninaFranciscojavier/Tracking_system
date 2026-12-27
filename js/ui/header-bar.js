/**
 * js/ui/header-bar.js — Barra global de fecha lógica, jornada, ⭐ y sync
 * Actualiza en sitio sin re-renderizar #view-root salvo cuando cambia activeDateIso.
 */
import { JORNADA_TIPOS } from '../schema.js';
import { computeDayMetrics } from '../projections.js';
import {
  getActiveDateIso,
  getDayRecord,
  getState,
  saveDayPatch,
  setActiveDateIso,
  subscribe
} from '../store.js';
import { flushSyncQueue, isSyncConfigured, scheduleAutoSync } from '../sync.js';
import { computeLogicalDayIso, shiftIsoDate } from '../utils/time.js';
import { applyAppearanceToDom, el, showToast } from './dom.js';

const JORNADA_LABELS = Object.freeze({
  laborable: '💼 Laborable',
  finde: '🌴 Finde',
  festivo: '🎉 Festivo',
  atipico: '⚠️ Atípico'
});

/**
 * Monta #app-daybar y mantiene sincronizados sus indicadores y el punto live inferior.
 * @param {{ onDateChange: (fechaIso: string) => void, onJornadaChange?: (tipo: string) => void, onNavigate: (viewId: string) => void }} opts
 */
export function initHeaderBar({ onDateChange, onJornadaChange, onNavigate }) {
  const host = document.getElementById('app-daybar');
  if (!host) return () => {};

  const dateInput = el('input', {
    type: 'date',
    className: 'daybar-date-input',
    'aria-label': 'Seleccionar fecha lógica',
    onChange: () => {
      if (!dateInput.value) return;
      setActiveDateIso(dateInput.value);
      onDateChange(dateInput.value);
    }
  });

  const btnPrev = el('button', {
    type: 'button',
    className: 'btn-xs',
    'aria-label': 'Día anterior',
    textContent: '◀',
    onClick: () => {
      const next = shiftIsoDate(getActiveDateIso(), -1);
      setActiveDateIso(next);
      onDateChange(next);
    }
  });

  const btnToday = el('button', {
    type: 'button',
    className: 'btn-xs',
    textContent: 'Hoy',
    onClick: () => {
      const today = computeLogicalDayIso();
      setActiveDateIso(today);
      onDateChange(today);
    }
  });

  const btnNext = el('button', {
    type: 'button',
    className: 'btn-xs',
    'aria-label': 'Día siguiente',
    textContent: '▶',
    onClick: () => {
      const next = shiftIsoDate(getActiveDateIso(), 1);
      setActiveDateIso(next);
      onDateChange(next);
    }
  });

  const jornadaSelect = el('select', {
    className: 'daybar-select',
    'aria-label': 'Tipo de jornada',
    onChange: () => {
      saveDayPatch(getActiveDateIso(), { jornada_tipo: jornadaSelect.value });
      scheduleAutoSync();
      onJornadaChange?.(jornadaSelect.value);
    }
  }, JORNADA_TIPOS.map((jt) => el('option', { value: jt, textContent: JORNADA_LABELS[jt] || jt })));

  const victoriasPill = el('span', { className: 'pill', title: 'Micro-victorias del día (blindado ante clima emocional)', textContent: '⭐ 0' });

  const syncBtn = el('button', {
    type: 'button',
    className: 'pill pill-btn',
    textContent: '💾 Local',
    onClick: async () => {
      if (!isSyncConfigured()) {
        onNavigate('ajustes');
        return;
      }
      syncBtn.textContent = '⏳ Sync…';
      const res = await flushSyncQueue();
      showToast(res.remaining === 0 ? `Sincronizado (${res.flushed} ficha/s)` : `Pendientes: ${res.remaining}`);
      paint(getState());
    }
  });

  host.replaceChildren(
    el('div', { className: 'daybar-row' }, [
      el('div', { className: 'daybar-nav' }, [btnPrev, dateInput, btnToday, btnNext]),
      syncBtn
    ]),
    el('div', { className: 'daybar-meta' }, [jornadaSelect, victoriasPill])
  );

  function paint(state) {
    applyAppearanceToDom(state.appearance);
    if (document.activeElement !== dateInput) dateInput.value = state.activeDateIso;
    if (document.activeElement !== jornadaSelect) jornadaSelect.value = state.currentDay.jornada_tipo || 'laborable';

    const prevDay = getDayRecord(shiftIsoDate(state.activeDateIso, -1));
    const metrics = computeDayMetrics(state.currentDay, { habitsCfg: state.habitsCfg, prevDayRecord: prevDay });
    const mv = metrics.micro_victorias_n ?? 0;
    victoriasPill.textContent = `⭐ ${mv}`;
    victoriasPill.className = mv > 0 ? 'pill pill-ok' : 'pill';

    const pendingTotal = state.syncQueue.length + state.tasksQueue.length;
    if (!isSyncConfigured()) {
      syncBtn.textContent = '💾 Local';
      syncBtn.className = 'pill pill-btn';
    } else if (pendingTotal > 0) {
      syncBtn.textContent = `⏳ Pend (${pendingTotal})`;
      syncBtn.className = 'pill pill-btn pill-warn';
    } else {
      syncBtn.textContent = '☁️ Sync';
      syncBtn.className = 'pill pill-btn pill-ok';
    }

    const liveDot = document.getElementById('live-session-dot');
    if (liveDot) liveDot.hidden = !state.currentDay.checkins?.active_session;
  }

  paint(getState());
  return subscribe(paint);
}
