import { db } from './firebase';
import { collection, deleteField, doc, getDocs, query, serverTimestamp, where } from './sdk/firestore';
import { removeObject, uploadLocalFile } from './sdk/storage';
import { addDoc, deleteDoc, updateDoc, writeBatch } from './syncService';
import { audioPath, videoPaths } from '../utils/journal';
import { deleteFile } from './fileService';

const entryRef = (tripId, id) => doc(db, 'trips', tripId, 'journal', id);
const commentsOf = (tripId) => collection(db, 'trips', tripId, 'journalComments');

// Sube el audio grabado (file://) y devuelve su ruta en Storage. Hace falta conexión.
export async function uploadJournalAudio(tripId, user, uri, onProgress) {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = audioPath(tripId, user.uid, id);
  await uploadLocalFile(path, uri, 'audio/mp4', onProgress);
  return path;
}

// Borra un audio que dejó de usarse (si falla no importa: queda huérfano, no visible).
export function removeJournalAudio(path) {
  return removeObject(path).catch((e) => console.warn('No se pudo borrar el audio:', e));
}

// Sube el video grabado y su miniatura. video: { uri, posterUri }. Devuelve { path, thumbPath }.
export async function uploadJournalVideo(tripId, user, video, onProgress) {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const { path, thumbPath } = videoPaths(tripId, user.uid, id);
  try {
    await uploadLocalFile(thumbPath, video.posterUri, 'image/jpeg');
    await uploadLocalFile(path, video.uri, 'video/mp4', onProgress);
  } catch (e) {
    await Promise.all([removeObject(path), removeObject(thumbPath)]).catch(() => {});
    throw e;
  }
  return { path, thumbPath };
}

// Borra un video (y su miniatura) que dejó de usarse.
export function removeJournalVideo(video) {
  if (!video || !video.path) return Promise.resolve();
  return Promise.all([removeObject(video.path), removeObject(video.thumbPath)]).catch((e) =>
    console.warn('No se pudo borrar el video:', e)
  );
}

// Borra la foto de una entrada (las fotos del diario son solo del diario, no del álbum).
export function removeJournalPhoto(tripId, file) {
  if (!file) return Promise.resolve();
  return deleteFile(tripId, file).catch((e) => console.warn('No se pudo borrar la foto:', e));
}

// Crea o edita una entrada del diario. Todo es opcional, pero tiene que haber texto, foto o audio.
// photoFileId: la foto (kind 'diario'). audio: { path, duration (ms) } o null.
// video: { path, thumbPath, duration (ms), aspect } o null. Foto o video, y el video no lleva audio aparte.
export async function saveJournalEntry(tripId, user, { day, time, place, placeKind, text, photoFileId, audio, video }, id) {
  const data = {
    day,
    time: time || null,
    place: (place || '').trim(),
    placeKind: place && placeKind ? String(placeKind).slice(0, 60) : null,
    text: (text || '').trim(),
    photoFileId: photoFileId || null,
    audioPath: audio ? audio.path : null,
    audioDuration: audio ? Math.round(audio.duration) : null,
    videoPath: video ? video.path : null,
    videoThumbPath: video ? video.thumbPath : null,
    videoDuration: video ? Math.round(video.duration) : null,
    videoAspect: video ? video.aspect : null,
    updatedAt: serverTimestamp(),
  };
  if (id) {
    await updateDoc(entryRef(tripId, id), data);
    return id;
  }
  const ref = await addDoc(collection(db, 'trips', tripId, 'journal'), {
    ...data,
    reactions: {},
    authorId: user.uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// Cambia solo el texto de una entrada (la foto, el audio o el video no se editan: se borra la entrada).
export function updateJournalText(tripId, id, text) {
  return updateDoc(entryRef(tripId, id), { text: (text || '').trim(), updatedAt: serverTimestamp() });
}

// Me gusta / no me gusta: cada uno toca solo su propia reacción. value = null la saca.
export function setReaction(tripId, entryId, uid, value) {
  return updateDoc(entryRef(tripId, entryId), { [`reactions.${uid}`]: value || deleteField() });
}

export async function addComment(tripId, user, entryId, text) {
  const ref = await addDoc(commentsOf(tripId), {
    entryId,
    text: text.trim(),
    authorId: user.uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export function deleteComment(tripId, commentId) {
  return deleteDoc(doc(db, 'trips', tripId, 'journalComments', commentId));
}

// Borra la entrada con sus comentarios, y su foto, audio y video.
// media: { audio: path, video: { path, thumbPath }, photo: archivo } (lo que tenga).
export async function deleteJournalEntry(tripId, id, media = {}) {
  const comments = await getDocs(query(commentsOf(tripId), where('entryId', '==', id)));
  const batch = writeBatch(db);
  comments.forEach((c) => batch.delete(c.ref));
  batch.delete(entryRef(tripId, id));
  await batch.commit();
  if (media.audio) removeJournalAudio(media.audio);
  if (media.video) removeJournalVideo(media.video);
  if (media.photo) removeJournalPhoto(tripId, media.photo);
}
