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

// Hora de una entrada como 'HH:MM' (la elegida o la de carga), o null si todavía no tiene.
export function entryClock(entry) {
  const t = timeOf(entry);
  return t === '99:99' ? null : t;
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

// --- Audio de las entradas ---------------------------------------------------
export const MAX_AUDIO_SECONDS = 15;

// 12400 ms -> "0:12"
export function formatClip(ms) {
  const total = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// Una entrada vale si tiene al menos algo: texto, foto, video o audio.
export function hasContent({ text, photo, audio, video }) {
  return !!(String(text || '').trim() || photo || audio || video);
}

// Ids de las fotos que usa el diario (para no mostrarlas en el álbum).
export function diaryPhotoIds(entries) {
  return new Set(entries.map((e) => e.photoFileId).filter(Boolean));
}

// --- Video de las entradas ---------------------------------------------------
export const MAX_VIDEO_SECONDS = 10;
export const MAX_VIDEO_MB = 50;

// Revisa el video recién grabado. Devuelve el texto del problema o null si está bien.
// duration en ms, size en bytes.
export function videoProblem({ duration, size, contentType }) {
  if (contentType && contentType !== 'video/mp4') return 'Ese formato de video no se puede subir. Probá grabarlo de nuevo.';
  if (duration && duration > (MAX_VIDEO_SECONDS + 1) * 1000) return `El video dura más de ${MAX_VIDEO_SECONDS} segundos. Grabalo de nuevo, más cortito.`;
  if (size && size > MAX_VIDEO_MB * 1024 * 1024) {
    return `El video quedó muy pesado (${Math.round(size / 1024 / 1024)} MB). Probá grabarlo de nuevo en menor calidad.`;
  }
  return null;
}

// Dónde van el video y su miniatura en Storage.
export function videoPaths(tripId, uid, id) {
  const base = `trips/${tripId}/group/${uid}/${id}`;
  return { path: `${base}.mp4`, thumbPath: `${base}_poster.jpg` };
}

// Dónde va el audio en Storage: en la carpeta del grupo de quien lo graba.
export function audioPath(tripId, uid, id) {
  return `trips/${tripId}/group/${uid}/${id}.m4a`;
}
