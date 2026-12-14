import { db } from './firebase';
import { collection, doc, getDocs, serverTimestamp } from './sdk/firestore';
import { addDoc, deleteDoc, updateDoc, writeBatch } from './syncService';

// Plan de cuotas: alguien (creditorId) pagó por todos y los demás le devuelven en N cuotas.
// debtors: [{ uid, owed }]  (owed = lo que debe cada uno en total)
export async function createPlan(
  tripId,
  { title, totalAmount, installments, creditorId, debtors, createdBy, reminderDay }
) {
  const ref = await addDoc(collection(db, 'trips', tripId, 'plans'), {
    title: title.trim(),
    totalAmount,
    installments,
    creditorId,
    debtors,
    createdBy,
    reminderDay, // día del mes del recordatorio a quienes deben (1 a 28)
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function deletePlan(tripId, planId) {
  const payments = await getDocs(collection(db, 'trips', tripId, 'plans', planId, 'payments'));
  const batch = writeBatch(db);
  payments.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'trips', tripId, 'plans', planId));
  await batch.commit();
}

// Solo quien cobra (lo controlan las reglas).
export function setReminderDay(tripId, planId, reminderDay) {
  return updateDoc(doc(db, 'trips', tripId, 'plans', planId), { reminderDay });
}

// El deudor avisa "pagué una cuota": queda pendiente hasta que el acreedor confirme.
// Si el deudor no tiene la app, la registra directamente quien cobra (ya confirmada).
export function addPayment(tripId, planId, debtorId, confirmed = false) {
  return addDoc(collection(db, 'trips', tripId, 'plans', planId, 'payments'), {
    debtorId,
    status: confirmed ? 'confirmed' : 'pending',
    createdAt: serverTimestamp(),
    ...(confirmed ? { confirmedAt: serverTimestamp() } : {}),
  });
}

export function confirmPayment(tripId, planId, paymentId) {
  return updateDoc(doc(db, 'trips', tripId, 'plans', planId, 'payments', paymentId), {
    status: 'confirmed',
    confirmedAt: serverTimestamp(),
  });
}

// Rechazar (acreedor) o cancelar (deudor, si sigue pendiente).
export function removePayment(tripId, planId, paymentId) {
  return deleteDoc(doc(db, 'trips', tripId, 'plans', planId, 'payments', paymentId));
}
