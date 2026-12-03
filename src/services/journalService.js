import { db } from './firebase';
import { collection, doc, serverTimestamp } from './sdk/firestore';
import { addDoc, deleteDoc, updateDoc } from './syncService';

const entryRef = (tripId, id) => doc(db, 'trips', tripId, 'journal', id);

// Crea o edita una entrada del diario. photoFileId: una foto del álbum (opcional).
export async function saveJournalEntry(tripId, user, { day, text, photoFileId }, id) {
  const data = { day, text: text.trim(), photoFileId: photoFileId || null, updatedAt: serverTimestamp() };
  if (id) {
    await updateDoc(entryRef(tripId, id), data);
    return id;
  }
  const ref = await addDoc(collection(db, 'trips', tripId, 'journal'), {
    ...data,
    authorId: user.uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// La foto queda en el álbum.
export function deleteJournalEntry(tripId, id) {
  return deleteDoc(entryRef(tripId, id));
}
