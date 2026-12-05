import { toDate } from './dates';

// Lógica pura del diario de viaje.
// entrada: { id, day: 'AAAA-MM-DD', time: 'HH:MM' | null, place, text, photoFileId, authorId,
//            reactions: { uid: 'like' | 'dislike' }, createdAt }

const createdMs = (e) => toDate(e.createdAt)?.getTime() || Number.MAX_SAFE_INTEGER;
const timeOf = (e) => e.time || (toDate(e.createdAt) ? toDate(e.createdAt).toTimeString().slice(0, 5) : '99:99');

// Orden de recorrido: por día y por hora (la de la entrada o, si no tiene, la de carga).
export function sortEntries(entries) {
  return entries
    .slice()
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        timeOf(a).localeCompare(timeOf(b)) ||
        createdMs(a) - createdMs(b) ||
        a.id.localeCompare(b.id)
    );
}

// Agrupa por día: [{ day, number, entries }]. number = día del viaje (1, 2…) o null si cae fuera.
export function groupByDay(entries, tripDays) {
  const groups = [];
  sortEntries(entries).forEach((e) => {
    const last = groups[groups.length - 1];
    if (last && last.day === e.day) last.entries.push(e);
    else {
      const index = tripDays.indexOf(e.day);
      groups.push({ day: e.day, number: index >= 0 ? index + 1 : null, entries: [e] });
    }
  });
  return groups;
}

export function reactionSummary(entry, uid) {
  const reactions = entry.reactions || {};
  const values = Object.values(reactions);
  return {
    likes: values.filter((v) => v === 'like').length,
    dislikes: values.filter((v) => v === 'dislike').length,
    mine: reactions[uid] || null,
  };
}

// Tocar la misma reacción la saca; tocar la otra la cambia. Devuelve el valor nuevo o null.
export function nextReaction(current, tapped) {
  return current === tapped ? null : tapped;
}

// Comentarios por entrada, en orden de carga: { entryId: [comentario] }
export function commentsByEntry(comments) {
  const out = {};
  comments
    .slice()
    .sort((a, b) => createdMs(a) - createdMs(b) || a.id.localeCompare(b.id))
    .forEach((c) => {
      (out[c.entryId] = out[c.entryId] || []).push(c);
    });
  return out;
}

// Texto de la hora de una entrada: la elegida o, en las viejas sin hora, la de carga.
export function entryTime(entry) {
  const t = timeOf(entry);
  return t === '99:99' ? 'Recién' : `${t} hs`;
}

// Hora actual como 'HH:MM'.
export function nowTime(now = new Date()) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
