/**
 * js/views/emocional.js — Vista 3: Registro emocional blindado
 * Contrato L2 (implementación prevista en TS-06).
 */

export const viewMeta = Object.freeze({
  id: 'emocional',
  title: 'Emocional',
  subtitle: 'Clima subjetivo descriptivo',
  ticket: 'TS-06'
});

const CONTRACT_ITEMS = [
  'Sliders continuos float (máx. 2 decimales): valencia_m10_10 (-10.00 a +10.00).',
  'energia_0_10 y cansancio_0_10 en rango 0.00 a 10.00 (null si no se registra).',
  'Chips de emoción (emociones_tags) y contexto breve opcional.',
  'Invariante blindado: nunca penaliza ni bonifica disciplina ni economía L5.'
];

/**
 * Renderiza el cascarón de la vista Emocional dentro de container.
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
  desc.textContent = 'Captura descriptiva desacoplada de las métricas de tiempo y conducta.';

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
