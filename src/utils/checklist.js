// Lógica pura del equipaje.

// Minúsculas, sin tildes y con espacios simples, para comparar textos.
export function normalizeText(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ');
}

// listId: 'shared' (compartida) o el uid de quien es la lista personal.
export function itemsOfList(items, listId) {
  return listId === 'shared'
    ? items.filter((i) => i.scope === 'shared')
    : items.filter((i) => i.scope === 'personal' && i.ownerId === listId);
}

export function progressOf(items) {
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length, ratio: items.length ? done / items.length : 0 };
}
