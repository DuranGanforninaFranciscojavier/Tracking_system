/**
 * js/views/buenos-dias.js — Vista 1: Sueño y tipo de jornada
 * Contrato L2 (implementación prevista en TS-04).
 */

export const viewMeta = Object.freeze({
  id: 'buenos-dias',
  title: 'Buenos días',
  subtitle: 'Sueño y apertura de jornada',
  ticket: 'TS-04'
});

const CONTRACT_ITEMS = [
  'Selector visual de sueño en rango 24h con zoom (sueno_m).',
  'Slider continuo float de calidad de descanso (descanso_0_10, máx. 2 decimales).',
  'Selector jornada_tipo: laborable, finde, festivo o atipico.',
  'Nota breve opcional; sin tocar el campo permanece null.'
];

/**
 * Renderiza el cascarón de la vista Buenos días dentro de container.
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
  desc.textContent = 'Esqueleto modular listo para conectar con store.js en Hito 2.';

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
