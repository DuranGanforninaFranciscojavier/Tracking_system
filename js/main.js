/**
 * js/main.js — Router hash, arranque de apariencia/cabecera y registro PWA
 */
import * as liveView from './views/live.js';
import * as timelineView from './views/timeline.js';
import * as emocionalView from './views/emocional.js';
import * as fichaView from './views/ficha.js';
import * as ajustesView from './views/ajustes.js';
import { getAppearance } from './store.js';
import { migrateLegacyTasksExtOnce } from './task-gate.js';
import { applyAppearanceToDom } from './ui/dom.js';
import { initHeaderBar } from './ui/header-bar.js';
import { buildViewHelpCard } from './ui/view-help.js';

const VIEWS = Object.freeze({
  live: liveView,
  timeline: timelineView,
  emocional: emocionalView,
  ficha: fichaView,
  ajustes: ajustesView
});

const DEFAULT_VIEW = 'live';
let currentViewId = DEFAULT_VIEW;
let infoMode = false;

function setInfoMode(next) {
  infoMode = Boolean(next);
  document.body.classList.toggle('is-info-mode', infoMode);
  const btn = document.getElementById('btn-info-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', String(infoMode));
    btn.classList.toggle('is-active', infoMode);
  }
}

function resolveViewId(rawHash) {
  const cleaned = String(rawHash || '').replace(/^#\/?/, '').trim();
  if (cleaned === 'buenos-dias') return 'live';
  if (cleaned === 'estadisticas') return 'ficha';
  return Object.prototype.hasOwnProperty.call(VIEWS, cleaned) ? cleaned : DEFAULT_VIEW;
}

function updateNavigationUI(activeId) {
  document.querySelectorAll('.nav-tab[data-view]').forEach((btn) => {
    const isActive = btn.dataset.view === activeId;
    btn.classList.toggle('is-active', isActive);
    if (isActive) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').catch((err) => {
    console.warn('Service Worker no registrado:', err);
  });
}

/**
 * Navega a una de las 5 vistas registradas y sincroniza location.hash.
 * @param {string} viewId
 */
export function navigateTo(viewId) {
  const nextId = resolveViewId(viewId);
  currentViewId = nextId;
  setInfoMode(false);
  const viewModule = VIEWS[nextId];
  const root = document.getElementById('view-root');
  const subtitle = document.getElementById('view-subtitle');
  if (!root || !viewModule) return;

  root.replaceChildren();
  const helpCard = buildViewHelpCard(nextId);
  if (helpCard) root.append(helpCard);
  viewModule.renderView(root);
  if (subtitle) subtitle.textContent = viewModule.viewMeta.subtitle;
  updateNavigationUI(nextId);

  if (window.location.hash !== `#${nextId}`) {
    window.history.replaceState(null, '', `#${nextId}`);
  }
}

/**
 * Inicializa apariencia, cabecera global, botón ⓘ, router hash y Service Worker.
 */
export function initApp() {
  migrateLegacyTasksExtOnce();
  applyAppearanceToDom(getAppearance());
  initHeaderBar({
    onDateChange: () => navigateTo(currentViewId),
    onJornadaChange: () => navigateTo(currentViewId),
    onNavigate: navigateTo
  });

  const infoBtn = document.getElementById('btn-info-toggle');
  if (infoBtn) {
    infoBtn.addEventListener('click', () => setInfoMode(!infoMode));
  }

  document.querySelectorAll('.nav-tab[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.view));
  });
  window.addEventListener('hashchange', () => {
    navigateTo(resolveViewId(window.location.hash));
  });

  navigateTo(resolveViewId(window.location.hash));
  registerServiceWorker();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
