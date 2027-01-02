/**
 * js/ui/thermal-pulse.js — Botón Térmico de Episodio Emocional L3 (🌡️) (TS-24)
 * 100% nativo: Pointer Events + requestAnimationFrame + navigator.vibrate (con fallback visual).
 * Estrictamente prohibido leer o usar fuerza/área de presión capacitiva.
 */
import { getTemplateById, mergeEmotionCatalog } from '../catalogs/templates.js';
import { ensureDayRecord, getActiveDateIso, getCustomCatalog, getTemplatesCfg, saveDayPatch } from '../store.js';
import { scheduleAutoSync } from '../sync.js';
import { computeThermalHoldIntensity, recordEpisodePulse } from '../utils/episodes.js';
import { el, setChildren } from './dom.js';

let activePopoverEl = null;

function closeActivePopover() {
  if (activePopoverEl) {
    activePopoverEl.remove();
    activePopoverEl = null;
  }
}

function openEpisodePopover({ episodeId, intensidad, onEpisodeSaved }) {
  closeActivePopover();
  const fechaIso = getActiveDateIso();
  const tpl = getTemplateById('episodio_vivo', getTemplatesCfg());
  const priorityEmos = Array.isArray(tpl?.emociones_prioritarias) && tpl.emociones_prioritarias.length
    ? tpl.emociones_prioritarias
    : ['Atasco', 'Agobio', 'Frustración', 'Fatiga'];
  const fullCatalog = mergeEmotionCatalog(getCustomCatalog());
  let showAll = false;

  const getEpisode = () => {
    const day = ensureDayRecord(fechaIso);
    return (day.registros_emocionales || []).find((r) => r && r.id === episodeId) || null;
  };
  const updateEpisode = (updater) => {
    const day = ensureDayRecord(fechaIso);
    const list = Array.isArray(day.registros_emocionales) ? [...day.registros_emocionales] : [];
    const idx = list.findIndex((r) => r && r.id === episodeId);
    if (idx < 0) return;
    list[idx] = updater({ ...list[idx] });
    saveDayPatch(fechaIso, { registros_emocionales: list });
    scheduleAutoSync();
    onEpisodeSaved?.(list[idx]);
    paintChips();
  };

  const chipsHost = el('div', { className: 'chip-row' });
  const extraHost = el('div', { className: 'chip-row' });
  const initEp = getEpisode();
  const noteIn = el('input', {
    type: 'text',
    placeholder: 'Nota breve opcional…',
    'aria-label': 'Nota del episodio',
    value: initEp?.texto || '',
    onInput: () => updateEpisode((ep) => ({ ...ep, texto: noteIn.value.trim() || null }))
  });

  const makeEmoChip = (label) => {
    const cur = getEpisode();
    const on = (cur?.emociones || []).includes(label);
    return el('button', {
      type: 'button',
      className: `chip${on ? ' is-selected' : ''}`,
      'aria-pressed': String(on),
      textContent: label,
      onClick: () => updateEpisode((ep) => {
        const prev = Array.isArray(ep.emociones) ? ep.emociones : [];
        const has = prev.includes(label);
        return { ...ep, emociones: has ? prev.filter((x) => x !== label) : [...prev, label] };
      })
    });
  };

  function paintChips() {
    const prioNodes = priorityEmos.map(makeEmoChip);
    prioNodes.push(el('button', {
      type: 'button',
      className: `chip${showAll ? ' is-selected' : ''}`,
      'aria-label': 'Más emociones',
      title: 'Mostrar resto del catálogo',
      textContent: showAll ? '−' : '(+)',
      onClick: () => { showAll = !showAll; paintChips(); }
    }));
    setChildren(chipsHost, prioNodes);
    if (!showAll) {
      setChildren(extraHost, []);
      return;
    }
    const prioLower = new Set(priorityEmos.map((s) => s.toLowerCase()));
    const rest = [];
    Object.values(fullCatalog).forEach((q) => (q.items || []).forEach((item) => {
      if (!prioLower.has(String(item).toLowerCase())) rest.push(item);
    }));
    setChildren(extraHost, rest.map(makeEmoChip));
  }

  const pop = el('div', { className: 'thermal-popover', role: 'dialog', 'aria-label': 'Episodio emocional en vivo' }, [
    el('div', { className: 'thermal-pop-hdr' }, [
      el('div', {}, [
        el('div', { className: 'field-label', textContent: `🌡️ Pulso ${Number(intensidad).toFixed(1).replace(/\.0$/, '')}/10` }),
        el('span', { className: 'subtext', textContent: 'Etiqueta opcional · sin efecto en tiempos' })
      ]),
      el('button', {
        type: 'button',
        className: 'thermal-close-lg',
        'aria-label': 'Cerrar ventana de episodio',
        textContent: '✕',
        onClick: () => closeActivePopover()
      })
    ]),
    chipsHost,
    extraHost,
    noteIn
  ]);
  paintChips();
  document.body.appendChild(pop);
  activePopoverEl = pop;
}

/**
 * Crea el botón térmico 🌡️ reutilizable para Bloque Vivo.
 * @param {{ getContext: () => { bloque_id: string|null, tarea_id: string|null, franja?: string }, onEpisodeSaved?: (ep: object) => void }} opts
 */
export function createThermalPulseButton({ getContext, onEpisodeSaved } = {}) {
  let holding = false;
  let pointerId = null;
  let downAtMs = 0;
  let rafId = null;
  let haloEl = null;
  let lastVibStep = 0;

  const btn = el('button', {
    type: 'button',
    className: 'thermal-btn',
    'aria-label': 'Registrar episodio emocional en vivo',
    title: 'Toque corto = pulso base · Mantener = halo térmico',
    textContent: '🌡️'
  });

  const vibrateSafe = (pattern) => {
    try { globalThis.navigator?.vibrate?.(pattern); } catch { /* degradación visual limpia */ }
  };

  const cleanupHold = () => {
    holding = false;
    pointerId = null;
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    if (haloEl) { haloEl.remove(); haloEl = null; }
    btn.classList.remove('is-holding');
  };

  const applyHalo = (intensity, clientX, clientY) => {
    if (!haloEl) return;
    const norm = Math.max(0, Math.min(1, (intensity - 1) / 9));
    haloEl.style.setProperty('--tx', `${Math.round(clientX)}px`);
    haloEl.style.setProperty('--ty', `${Math.round(clientY)}px`);
    haloEl.style.setProperty('--ta', (0.18 + norm * 0.56).toFixed(3));
    haloEl.style.setProperty('--tb', (0.08 + norm * 0.32).toFixed(3));
    haloEl.style.setProperty('--tr', `${Math.round(14 + norm * 42)}%`);
    haloEl.style.setProperty('--to', `${Math.round(36 + norm * 58)}%`);
  };

  const finishHold = (ev) => {
    if (!holding || (pointerId !== null && ev.pointerId !== undefined && ev.pointerId !== pointerId)) return;
    const holdMs = Math.max(0, performance.now() - downAtMs);
    cleanupHold();
    const intensidad = computeThermalHoldIntensity(holdMs);
    vibrateSafe(intensidad <= 1.2 ? 18 : [24, 24, Math.min(90, Math.round(intensidad * 9))]);
    const ctx = getContext?.() || {};
    const fechaIso = getActiveDateIso();
    const day = ensureDayRecord(fechaIso);
    const { records, episode } = recordEpisodePulse(day.registros_emocionales || [], {
      ts: Date.now(),
      intensidad,
      bloque_id: ctx.bloque_id || null,
      tarea_id: ctx.tarea_id || null,
      franja: ctx.franja || 'bloque'
    });
    saveDayPatch(fechaIso, { registros_emocionales: records });
    scheduleAutoSync();
    onEpisodeSaved?.(episode);
    openEpisodePopover({ episodeId: episode.id, intensidad, onEpisodeSaved });
  };

  btn.addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    ev.preventDefault();
    cleanupHold();
    holding = true;
    pointerId = ev.pointerId ?? null;
    downAtMs = performance.now();
    lastVibStep = 0;
    btn.classList.add('is-holding');
    try { if (pointerId !== null && btn.setPointerCapture) btn.setPointerCapture(pointerId); } catch { /* noop */ }
    haloEl = el('div', { className: 'thermal-halo-overlay', 'aria-hidden': 'true' });
    document.body.appendChild(haloEl);
    const cx = Number.isFinite(ev.clientX) ? ev.clientX : window.innerWidth * 0.5;
    const cy = Number.isFinite(ev.clientY) ? ev.clientY : window.innerHeight * 0.4;
    applyHalo(1, cx, cy);
    vibrateSafe(12);

    const tick = () => {
      if (!holding) return;
      const intensity = computeThermalHoldIntensity(performance.now() - downAtMs);
      applyHalo(intensity, cx, cy);
      const step = Math.floor(intensity);
      if (step > lastVibStep && step >= 2) {
        lastVibStep = step;
        vibrateSafe(Math.min(55, 10 + step * 5));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  });

  btn.addEventListener('pointerup', finishHold);
  btn.addEventListener('pointercancel', () => cleanupHold());
  btn.addEventListener('contextmenu', (ev) => ev.preventDefault());

  return { element: btn, closePopover: closeActivePopover };
}
