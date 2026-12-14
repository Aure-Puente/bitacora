import { pickMemberColor } from '../utils/code';
import { cleanGuestName, GUEST_PREFIX, guestUsage, listText } from '../utils/guests';
import { db } from './firebase';
import { prepareAvatar } from './imageService';
import { arrayRemove, arrayUnion, collection, doc, getDocs, serverTimestamp } from './sdk/firestore';
import { downloadUrl, removeObject, uploadLocalFile } from './sdk/storage';
import { ensureOnline, writeBatch } from './syncService';

// Viajeros sin app: una ficha más en trips/{id}/members (con guest: true) y su id en trips/{id}.guestIds,
// que es lo que miran las reglas para dejarlos en tareas y cuotas. La foto va en trips/{id}/guests/{guestId}/.

async function uploadPhoto(tripId, guestId, uri) {
  const path = `trips/${tripId}/guests/${guestId}/${Date.now()}.jpg`;
  await uploadLocalFile(path, await prepareAvatar(uri), 'image/jpeg');
  return { photoPath: path, photoURL: await downloadUrl(path) };
}

// Crea (sin `existing`) o edita uno. photoUri: foto nueva (local) · removePhoto: sacar la que tenía.
// Sin foto nueva se puede hacer sin conexión: se sube cuando vuelve la señal.
export async function saveGuest(tripId, user, { name, photoUri, removePhoto }, existing) {
  if (photoUri) ensureOnline('subir la foto');
  const id = existing ? existing.id : `${GUEST_PREFIX}${doc(collection(db, 'trips', tripId, 'members')).id}`;
  const ref = doc(db, 'trips', tripId, 'members', id);
  const changes = { displayName: cleanGuestName(name), updatedAt: serverTimestamp() };
  if (photoUri) Object.assign(changes, await uploadPhoto(tripId, id, photoUri));
  else if (removePhoto) Object.assign(changes, { photoURL: null, photoPath: null });

  const batch = writeBatch(db);
  if (existing) {
    batch.update(ref, changes);
  } else {
    batch.set(ref, {
      photoURL: null,
      photoPath: null,
      ...changes,
      guest: true,
      color: pickMemberColor(id),
      createdBy: user.uid,
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'trips', tripId), { guestIds: arrayUnion(id) });
  }
  await batch.commit();

  // La foto anterior ya no se usa.
  if (existing && existing.photoPath && (photoUri || removePhoto)) removeObject(existing.photoPath).catch(() => {});
  return id;
}

// En qué está metido (gastos, pagos, cuotas, tareas). Lee del servidor.
async function usageOf(tripId, guestId) {
  const all = async (name) => (await getDocs(collection(db, 'trips', tripId, name))).docs.map((d) => d.data());
  const [expenses, settlements, plans, tasks] = await Promise.all([
    all('expenses'),
    all('settlements'),
    all('plans'),
    all('tasks'),
  ]);
  return guestUsage(guestId, { expenses, settlements, plans, tasks });
}

// Lo saca del viaje, solo si no figura en nada (si no, las cuentas dejarían de cerrar).
export async function deleteGuest(tripId, guest) {
  ensureOnline('quitar a un viajero');
  const parts = await usageOf(tripId, guest.id);
  if (parts.length) {
    throw new Error(`${guest.displayName} figura en ${listText(parts)}. Primero hay que cambiar o borrar eso.`);
  }
  const batch = writeBatch(db);
  batch.delete(doc(db, 'trips', tripId, 'members', guest.id));
  batch.update(doc(db, 'trips', tripId), { guestIds: arrayRemove(guest.id) });
  await batch.commitNow();
  if (guest.photoPath) removeObject(guest.photoPath).catch(() => {});
}
