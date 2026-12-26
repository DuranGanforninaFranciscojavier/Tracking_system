/**
 * js/views/ficha.js — Vista 4: Ficha consolidada del día
 * Contrato L2 (implementación prevista en TS-07).
 */

export const viewMeta = Object.freeze({
  id: 'ficha',
  title: 'Ficha del día',
  subtitle: 'Resumen y revisión bidireccional',
  ticket: 'TS-07'
});

const CONTRACT_ITEMS = [
  'Apartado 1: Sueño y jornada (sueno_m, descanso_0_10, jornada_tipo).',
  'Apartado 2: Bloques por 4 ejes y coactividades efectivas en minutos.',
  'Apartado 3: Clima emocional registrado (separado de hechos observables).',
  'Apartado 4: Estado de sincronización y selector bidireccional de fecha_iso.'
];

/**
 * Renderiza el cascarón de la vista Ficha del día dentro de container.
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
  desc.textContent = 'Esqueleto modular para consultar, completar o corregir cualquier fecha.';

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
