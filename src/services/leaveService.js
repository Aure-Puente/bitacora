import { leaveBlockers, nextOwner } from '../utils/leave';
import { db } from './firebase';
import {
  arrayRemove,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from './sdk/firestore';
import { removeObject } from './sdk/storage';
import { ensureOnline, writeBatch } from './syncService';

// Todo lo que vive dentro de un viaje (para borrarlo cuando sale el último).
const COLLECTIONS = [
  'expenses',
  'settlements',
  'activities',
  'polls',
  'checklistItems',
  'tasks',
  'bookings',
  'contacts',
  'journal',
  'journalComments',
  'members',
];
const BATCH_SIZE = 400; // Firestore acepta hasta 500 operaciones por lote

const col = (tripId, ...path) => collection(db, 'trips', tripId, ...path);
const docsOf = async (ref) => (await getDocs(ref)).docs;

async function deleteInBatches(refs) {
  for (let i = 0; i < refs.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_SIZE).forEach((r) => batch.delete(r));
    await batch.commitNow();
  }
}

// Qué impide salir del viaje (saldo o cuotas). Lee del servidor: hace falta conexión.
export async function checkLeave(trip, uid) {
  ensureOnline('salir del viaje');
  const [members, expenses, settlements, plans] = await Promise.all([
    docsOf(col(trip.id, 'members')),
    docsOf(col(trip.id, 'expenses')),
    docsOf(col(trip.id, 'settlements')),
    docsOf(col(trip.id, 'plans')),
  ]);
  const payments = {};
  await Promise.all(
    plans.map(async (p) => {
      payments[p.id] = (await docsOf(col(trip.id, 'plans', p.id, 'payments'))).map((d) => d.data());
    })
  );
  const memberIds = members.filter((m) => !m.data().leftAt).map((m) => m.id);
  const owner = nextOwner(trip, uid);
  const ownerDoc = members.find((m) => m.id === owner);
  const result = leaveBlockers({
    uid,
    memberIds,
    expenses: expenses.map((d) => d.data()),
    settlements: settlements.map((d) => d.data()),
    plans: plans.map((d) => ({ id: d.id, ...d.data() })),
    payments,
  });
  return {
    ...result,
    isLast: !owner,
    // A quién pasa la organización (solo si la tenía yo).
    newOwnerName: owner && owner !== trip.ownerId ? (ownerDoc && ownerDoc.data().displayName) || 'otro integrante' : null,
  };
}

// Mis documentos "solo yo" se van conmigo (nadie más los puede ver ni borrar).
async function deleteMyPrivateFiles(tripId, uid) {
  const mine = await docsOf(
    query(col(tripId, 'files'), where('ownerId', '==', uid), where('visibility', '==', 'private'))
  );
  for (const d of mine) {
    await removeObject(d.data().thumbPath);
    await removeObject(d.data().path);
  }
  await deleteInBatches(mine.map((d) => d.ref));
}

// Último integrante: se borra todo (archivos, colecciones, código de invitación y el viaje).
async function deleteWholeTrip(trip, uid) {
  // Archivos: los del grupo y los míos (los privados de los demás ya se borraron cuando salieron).
  const [group, mine] = await Promise.all([
    docsOf(query(col(trip.id, 'files'), where('visibility', '==', 'group'))),
    docsOf(query(col(trip.id, 'files'), where('ownerId', '==', uid))),
  ]);
  const files = [...group, ...mine.filter((d) => !group.some((g) => g.id === d.id))];
  for (const d of files) {
    await removeObject(d.data().thumbPath);
    await removeObject(d.data().path);
  }
  // Fotos de los viajeros sin app.
  for (const d of await docsOf(col(trip.id, 'members'))) {
    await removeObject(d.data().photoPath);
  }
  // Audios y videos del diario (no están en files).
  for (const d of await docsOf(col(trip.id, 'journal'))) {
    await removeObject(d.data().audioPath);
    await removeObject(d.data().videoPath);
    await removeObject(d.data().videoThumbPath);
  }
  const plans = await docsOf(col(trip.id, 'plans'));
  const refs = files.map((d) => d.ref);
  for (const p of plans) {
    (await docsOf(col(trip.id, 'plans', p.id, 'payments'))).forEach((d) => refs.push(d.ref));
    refs.push(p.ref);
  }
  for (const name of COLLECTIONS) {
    (await docsOf(col(trip.id, name))).forEach((d) => refs.push(d.ref));
  }
  await deleteInBatches(refs);

  const batch = writeBatch(db);
  if (trip.code) batch.delete(doc(db, 'tripCodes', trip.code));
  batch.delete(doc(db, 'trips', trip.id));
  await batch.commitNow();
}

// Sale del viaje. Si queda gente, deja de ser integrante (y si organizaba, pasa a otro);
// si era el último, se borra todo. Devuelve 'left' | 'deleted'.
export async function leaveTrip(trip, uid) {
  ensureOnline('salir del viaje');
  const owner = nextOwner(trip, uid);
  if (!owner) {
    await deleteWholeTrip(trip, uid);
    return 'deleted';
  }
  await deleteMyPrivateFiles(trip.id, uid);
  const batch = writeBatch(db);
  const changes = { memberIds: arrayRemove(uid) };
  if (owner !== trip.ownerId) changes.ownerId = owner;
  batch.update(doc(db, 'trips', trip.id), changes);
  // Mi ficha queda (para que se vea mi nombre en gastos y en el diario), marcada como que salí y sin avisos.
  batch.update(doc(db, 'trips', trip.id, 'members', uid), { leftAt: serverTimestamp(), pushTokens: [] });
  await batch.commitNow();
  return 'left';
}
