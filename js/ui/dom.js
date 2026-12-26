/**
 * js/ui/dom.js — Creación declarativa segura de nodos, toast y apariencia
 */
import { FONT_FAMILIES, VALID_FONT_SIZES } from '../schema.js';

let toastTimer = null;

/**
 * Crea un elemento DOM sin usar innerHTML (anti-XSS).
 * @param {string} tag
 * @param {object} [attrs]
 * @param {Array<Node|string|null|undefined|false>} [children]
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === 'object') {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'className') node.className = String(v);
      else if (k === 'textContent') node.textContent = String(v);
      else if (k === 'value') node.value = String(v);
      else if (k === 'checked') node.checked = Boolean(v);
      else if (k === 'hidden') node.hidden = Boolean(v);
      else if (k === 'disabled') node.disabled = Boolean(v);
      else if (k === 'style' && typeof v === 'string') node.style.cssText = v;
      else if (k === 'dataset' && typeof v === 'object') {
        Object.entries(v).forEach(([dk, dv]) => {
          if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
        });
      } else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v === true) {
        node.setAttribute(k, '');
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  const appendChild = (child) => {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(appendChild); return; }
    if (child instanceof Node) node.append(child);
    else node.append(document.createTextNode(String(child)));
  };
  appendChild(children);
  return node;
}

/**
 * Reemplaza los hijos de un nodo filtrando null, undefined y false (evita texto "null").
 * @param {HTMLElement} parent
 * @param {Array<Node|string|null|undefined|false>} children
 */
export function setChildren(parent, children) {
  const flat = [];
  const collect = (item) => {
    if (item === null || item === undefined || item === false) return;
    if (Array.isArray(item)) { item.forEach(collect); return; }
    flat.push(item instanceof Node ? item : document.createTextNode(String(item)));
  };
  collect(children);
  parent.replaceChildren(...flat);
}

/**
 * Muestra una notificación breve flotante sobre la navegación inferior.
 * @param {string} msg
 * @param {number} [durationMs]
 */
export function showToast(msg, durationMs = 2400) {
  const box = document.getElementById('app-toast');
  if (!box) return;
  box.textContent = String(msg || '');
  box.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.hidden = true;
  }, durationMs);
}

/**
 * Aplica tamaño tipográfico (16–20.5 px) y familia de fuente al documento.
 * @param {{ fontSize?: string, fontFamily?: string }} appearance
 */
export function applyAppearanceToDom(appearance) {
  const size = VALID_FONT_SIZES.includes(String(appearance?.fontSize))
    ? String(appearance.fontSize)
    : '17.5';
  const fam = FONT_FAMILIES[appearance?.fontFamily] || FONT_FAMILIES.system;
  document.documentElement.style.setProperty('--base-font-size', `${size}px`);
  document.documentElement.style.setProperty('--font-sans', fam);
}
