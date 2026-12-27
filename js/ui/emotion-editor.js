/**
 * js/ui/emotion-editor.js — Cuadrícula Russell/GEW y selector de factores en familias
 */
import {
  EMOTION_ICONS,
  MAX_EMOTIONS_PER_RECORD,
  MAX_FACTORS_PER_RECORD,
  mergeEmotionCatalog,
  mergeFactorCatalog
} from '../catalogs/templates.js';
import { getCustomCatalog, saveCustomCatalog } from '../store.js';
import { el, setChildren, showToast } from './dom.js';

function normalizeSlug(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Construye el selector de 4 cuadrantes Russell/GEW con alta de emoción personalizada.
 * @param {{ selected: string[], max?: number, onChange: (next: string[]) => void }} opts
 * @returns {HTMLElement}
 */
export function buildEmotionGrid(opts) {
  const max = opts.max ?? MAX_EMOTIONS_PER_RECORD;
  let selected = [...(opts.selected || [])];
  const host = el('div', { className: 'field' });

  function render() {
    const catalog = mergeEmotionCatalog(getCustomCatalog());
    const quads = Object.entries(catalog).map(([quadKey, meta]) =>
      el('div', { className: 'emo-quad', dataset: { quad: quadKey } }, [
        el('span', { className: 'emo-quad-title', textContent: meta.label }),
        el('div', { className: 'chip-row' }, meta.items.map((emo) => {
          const isSel = selected.includes(emo);
          return el('button', {
            type: 'button',
            className: `chip${isSel ? ' is-selected' : ''}`,
            textContent: `${EMOTION_ICONS[emo] || '💭'} ${emo}`,
            onClick: () => {
              if (isSel) selected = selected.filter((x) => x !== emo);
              else if (selected.length < max) selected = [...selected, emo];
              else { showToast(`Máximo ${max} emociones por registro`); return; }
              opts.onChange([...selected]);
              render();
            }
          });
        }))
      ])
    );

    const customIn = el('input', { type: 'text', placeholder: 'Nueva emoción', style: 'flex:1;min-width:120px;' });
    const quadSel = el('select', { style: 'width:auto;' }, [
      ['pos_alta', '⚡ Pos+Alta'],
      ['pos_baja', '🌿 Pos+Baja'],
      ['neg_alta', '🔥 Neg+Alta'],
      ['neg_baja', '🌧️ Neg+Baja']
    ].map(([v, l]) => el('option', { value: v, textContent: l })));

    const addCustom = () => {
      const slug = normalizeSlug(customIn.value);
      if (!slug) return;
      const cur = getCustomCatalog();
      const q = quadSel.value;
      const nextList = [...new Set([...(cur.emotions[q] || []), slug])];
      saveCustomCatalog({ ...cur, emotions: { ...cur.emotions, [q]: nextList } });
      if (selected.length < max && !selected.includes(slug)) {
        selected = [...selected, slug];
        opts.onChange([...selected]);
      }
      render();
    };

    setChildren(host, [
      el('div', { className: 'field-head' }, [
        el('span', { className: 'micro-label' }, [
          '🧭 Emociones',
          el('span', { className: 'info-only-inline', textContent: ' (Russell / GEW)' })
        ]),
        el('span', { className: 'subtext mono', textContent: `${selected.length}/${max}` })
      ]),
      el('div', { className: 'emo-quad-grid' }, quads),
      el('div', { className: 'row-actions' }, [
        customIn,
        quadSel,
        el('button', { type: 'button', className: 'btn-xs', textContent: '➕', onClick: addCustom })
      ])
    ]);
  }

  render();
  return host;
}

/**
 * Construye el selector de factores atómicos agrupados por familias (máx. 4).
 * @param {{ catalogKey: string, selected: string[], onChange: (next: string[]) => void }} opts
 * @returns {HTMLElement}
 */
export function buildFactorSelector(opts) {
  const { catalogKey } = opts;
  let selected = [...(opts.selected || [])];
  const host = el('div', { className: 'field' });

  function render() {
    const catalog = mergeFactorCatalog(catalogKey, getCustomCatalog());
    const families = Object.keys(catalog);

    const groups = families.map((fam) =>
      el('div', { className: 'factor-group' }, [
        el('span', { className: 'subtext', textContent: fam }),
        el('div', { className: 'chip-row' }, catalog[fam].map((tag) => {
          const isSel = selected.includes(tag);
          return el('button', {
            type: 'button',
            className: `chip${isSel ? ' is-selected' : ''}`,
            textContent: tag,
            onClick: () => {
              if (isSel) selected = selected.filter((x) => x !== tag);
              else if (selected.length < MAX_FACTORS_PER_RECORD) selected = [...selected, tag];
              else { showToast(`Máximo ${MAX_FACTORS_PER_RECORD} factores`); return; }
              opts.onChange([...selected]);
              render();
            }
          });
        }))
      ])
    );

    const customIn = el('input', { type: 'text', placeholder: 'Nuevo factor', style: 'flex:1;min-width:120px;' });
    const famSel = el('select', { style: 'width:auto;' }, families.map((f) => el('option', { value: f, textContent: f })));
    const addFactor = () => {
      const slug = normalizeSlug(customIn.value);
      if (!slug || !famSel.value) return;
      const cur = getCustomCatalog();
      const fam = famSel.value;
      if (catalogKey === 'laboral') {
        const nextLab = { ...cur.labTags, [fam]: [...new Set([...(cur.labTags[fam] || []), slug])] };
        saveCustomCatalog({ ...cur, labTags: nextLab });
      } else {
        const prevMap = cur.templateTags?.[catalogKey] || {};
        const nextMap = { ...prevMap, [fam]: [...new Set([...(prevMap[fam] || []), slug])] };
        saveCustomCatalog({ ...cur, templateTags: { ...cur.templateTags, [catalogKey]: nextMap } });
      }
      if (selected.length < MAX_FACTORS_PER_RECORD && !selected.includes(slug)) {
        selected = [...selected, slug];
        opts.onChange([...selected]);
      }
      render();
    };

    setChildren(host, [
      el('div', { className: 'field-head' }, [
        el('span', { className: 'micro-label', textContent: '🏷️ Factores' }),
        el('span', { className: 'subtext mono', textContent: `${selected.length}/${MAX_FACTORS_PER_RECORD}` })
      ]),
      ...groups,
      families.length ? el('div', { className: 'row-actions' }, [
        customIn,
        famSel,
        el('button', { type: 'button', className: 'btn-xs', textContent: '➕', onClick: addFactor })
      ]) : null
    ]);
  }

  render();
  return host;
}
