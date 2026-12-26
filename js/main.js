/**
 * js/main.js — Router hash mínimo y arranque PWA (TS-01)
 */
import * as buenosDiasView from './views/buenos-dias.js';
import * as timelineView from './views/timeline.js';
import * as emocionalView from './views/emocional.js';
import * as fichaView from './views/ficha.js';
import * as ajustesView from './views/ajustes.js';

const VIEWS = Object.freeze({
  'buenos-dias': buenosDiasView,
  timeline: timelineView,
  emocional: emocionalView,
  ficha: fichaView,
  ajustes: ajustesView
});

const DEFAULT_VIEW = 'buenos-dias';

function resolveViewId(rawHash) {
  const cleaned = String(rawHash || '').replace(/^#\/?/, '').trim();
  return Object.prototype.hasOwnProperty.call(VIEWS, cleaned) ? cleaned : DEFAULT_VIEW;
}

function updateNavigationUI(activeId) {
  const buttons = document.querySelectorAll('.nav-tab[data-view]');
  buttons.forEach((btn) => {
    const isActive = btn.dataset.view === activeId;
    btn.classList.toggle('is-active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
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
  const viewModule = VIEWS[nextId];
  const root = document.getElementById('view-root');
  const subtitle = document.getElementById('view-subtitle');
  if (!root || !viewModule) return;

  root.replaceChildren();
  viewModule.renderView(root);
  if (subtitle) subtitle.textContent = viewModule.viewMeta.subtitle;
  updateNavigationUI(nextId);

  if (window.location.hash !== `#${nextId}`) {
    window.history.replaceState(null, '', `#${nextId}`);
  }
}

/**
 * Inicializa listeners de pestañas, hash y capa PWA.
 */
export function initApp() {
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
