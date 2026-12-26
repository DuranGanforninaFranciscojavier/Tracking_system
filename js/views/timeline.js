/**
 * js/views/timeline.js — Vista 2: Bloques de 4 capas ortogonales
 * Contrato L2 (implementación prevista en TS-05).
 */

export const viewMeta = Object.freeze({
  id: 'timeline',
  title: 'Timeline',
  subtitle: 'Bloques de tiempo en 4 capas',
  ticket: 'TS-05'
});

const CONTRACT_ITEMS = [
  'Edición y división de rangos horarios con slider de doble punto.',
  'Capa 1 (eje_1_intencion, excluyente): foco, gestion, cuidado, ocio, descanso, deriva.',
  'Capa 2 (eje_2_compania, ortogonal): solo (defecto), familia, amigos, conocidos.',
  'Capa 3 (opcional): objeto_ref_id, objeto_tags, objeto_texto y micro_cierres_ids.',
  'Capa 4 (coactividad_dispersion): curva no lineal (5–25% ampliado, 100% separado).'
];

/**
 * Renderiza el cascarón de la vista Timeline dentro de container.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const card = document.createElement('section');
  card.className = 'card';

  const header = document.createElement('div');
  header.className = 'card-header';
  const title = document.createElement('h2');
  title.className = 'card-title';
  title.textContent = viewMeta.title;
  const badge = document.createElement('span');
  badge.className = 'contract-meta';
  badge.textContent = viewMeta.ticket;
  header.append(title, badge);

  const desc = document.createElement('p');
  desc.className = 'card-text';
  desc.textContent = 'Esqueleto modular listo para las 4 capas ortogonales y curves.js.';

  const list = document.createElement('ul');
  list.className = 'contract-list';
  CONTRACT_ITEMS.forEach((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    list.append(li);
  });

  card.append(header, desc, list);
  container.append(card);
}
