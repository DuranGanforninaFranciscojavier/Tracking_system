/**
 * js/views/ajustes.js — Vista 5: Configuración local y cola offline
 * Contrato L1/L2 (implementación prevista en TS-08).
 */

export const viewMeta = Object.freeze({
  id: 'ajustes',
  title: 'Ajustes',
  subtitle: 'Conexión local y respaldo JSON',
  ticket: 'TS-08'
});

const CONTRACT_ITEMS = [
  'URL WebApp de Code.gs y token guardados únicamente en localStorage.',
  'Estado de cola offline y botón de reintento manual vía sync.js.',
  'Exportación JSON local de respaldo sin exponer credenciales en GitHub.'
];

/**
 * Renderiza el cascarón de la vista Ajustes dentro de container.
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
  desc.textContent = 'Esqueleto modular para configuración local segura y sincronización.';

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
