import { db } from './firebase';
import { collection, deleteField, doc, getDocs, query, serverTimestamp, where } from './sdk/firestore';
import { addDoc, deleteDoc, updateDoc, writeBatch } from './syncService';

const entryRef = (tripId, id) => doc(db, 'trips', tripId, 'journal', id);
const commentsOf = (tripId) => collection(db, 'trips', tripId, 'journalComments');

// Crea o edita una entrada del diario. photoFileId: una foto del álbum (opcional).
export async function saveJournalEntry(tripId, user, { day, time, place, text, photoFileId }, id) {
  const data = {
    day,
    time: time || null,
    place: (place || '').trim(),
    text: text.trim(),
    photoFileId: photoFileId || null,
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

// Borra la entrada y sus comentarios. La foto queda en el álbum.
export async function deleteJournalEntry(tripId, id) {
  const comments = await getDocs(query(commentsOf(tripId), where('entryId', '==', id)));
  const batch = writeBatch(db);
  comments.forEach((c) => batch.delete(c.ref));
  batch.delete(entryRef(tripId, id));
  await batch.commit();
}
