import { formatShortDate, formatTime, toDate } from './dates';
import { installmentAmounts, remainingCents } from './installments';
import { dayKeyToDate, formatDayShort } from './itinerary';
import { formatCents } from './money';
import { tallyPoll } from './polls';
import { expenseShares, toCents } from './settle';

// Lógica pura de los avisos: a quién y qué decir. Los textos se arman para cada destinatario.

export const DEFAULT_REMINDER_DAY = 10;
export const REMINDER_HOUR = 10;
const MAX_PER_REQUEST = 100; // límite del servicio de Expo

const nameOf = (membersById, uid) => (membersById[uid] && membersById[uid].displayName) || 'Alguien';
const tokensOf = (member) => (member && Array.isArray(member.pushTokens) ? member.pushTokens : []);
export const tripTitle = (trip) => trip.name;

// Temas de avisos: cada integrante puede apagar los que no le interesan (Ajustes).
// Se guardan en su ficha de cada viaje (mutedTopics), así quien manda el aviso sabe a quién no mandarlo.
export const NOTIFY_TOPICS = [
  { id: 'gastos', label: 'Gastos y saldos', icon: 'cash-multiple', detail: 'Gastos nuevos, editados o borrados y pagos registrados' },
  { id: 'cuotas', label: 'Cuotas', icon: 'calendar-clock', detail: 'Cuotas avisadas, confirmadas y el recordatorio de cada mes' },
  { id: 'diario', label: 'Diario y álbum', icon: 'book-open-page-variant-outline', detail: 'Entradas nuevas, comentarios y fotos' },
  { id: 'plan', label: 'Plan', icon: 'map-outline', detail: 'Votaciones, tareas, itinerario y reservas' },
  { id: 'viaje', label: 'El viaje', icon: 'account-group-outline', detail: 'Cambios de fechas y quién se suma o se va' },
  { id: 'recordatorios', label: 'Recordatorios', icon: 'alarm', detail: 'Cuenta regresiva, actividades y equipaje' },
];

export function isMuted(member, topic) {
  return !!(member && Array.isArray(member.mutedTopics) && member.mutedTopics.includes(topic));
}

// Un mensaje por cada celular de cada destinatario (menos los que apagaron ese tema).
function toMessages(uids, membersById, build, topic) {
  const out = [];
  uids.forEach((uid) => {
    if (topic && isMuted(membersById[uid], topic)) return;
    const message = build(uid);
    if (!message) return;
    tokensOf(membersById[uid]).forEach((to) => out.push({ to, sound: 'default', channelId: 'avisos', ...message }));
  });
  return out;
}

// Gasto nuevo: a quienes participan (y a quien pagó), menos quien lo cargó.
export function expenseMessages({ trip, expense, expenseId, authorId, membersById, currency }) {
  const memberIds = Object.keys(membersById);
  const shares = expenseShares(expense, memberIds);
  const involved = new Set([...Object.keys(shares).filter((id) => shares[id] > 0), expense.paidBy]);
  involved.delete(authorId);
  const author = nameOf(membersById, authorId);
  const total = formatCents(toCents(expense.amount), currency);
  return toMessages([...involved], membersById, (uid) => {
    const parts = [`${author} cargó "${expense.description}": ${total}`];
    if (expense.paidBy === uid) parts.push('lo pagaste vos');
    if (shares[uid] > 0) parts.push(`te toca ${formatCents(shares[uid], currency)}`);
    return {
      title: tripTitle(trip),
      body: parts.join(' · '),
      data: { tripId: trip.id, tab: 'Dinero', seccion: 'gastos', expenseId },
    };
  }, 'gastos');
}

// El deudor avisó que pagó: le llega a quien cobra.
export function paymentReportedMessages({ trip, plan, debtorId, amountCents, membersById, currency }) {
  return toMessages([plan.creditorId], membersById, () => ({
    title: tripTitle(trip),
    body: `${nameOf(membersById, debtorId)} avisó que pagó una cuota de "${plan.title}" (${formatCents(
      amountCents,
      currency
    )}). Confirmala en Cuotas.`,
    data: { tripId: trip.id, tab: 'Dinero', seccion: 'cuotas' },
  }), 'cuotas');
}

// Quien cobra confirmó: le llega al deudor.
export function paymentConfirmedMessages({ trip, plan, debtorId, number, membersById }) {
  return toMessages([debtorId], membersById, () => ({
    title: tripTitle(trip),
    body: `${nameOf(membersById, plan.creditorId)} confirmó tu cuota ${number}/${plan.installments} de "${plan.title}".`,
    data: { tripId: trip.id, tab: 'Dinero', seccion: 'cuotas' },
  }), 'cuotas');
}

const preview = (text, max = 90) => {
  const t = (text || '').trim().replace(/\s+/g, ' ');
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

// Entrada nueva en el diario: a todo el grupo menos quien la escribió.
export function journalEntryMessages({ trip, entry, entryId, authorId, membersById }) {
  const uids = Object.keys(membersById).filter((uid) => uid !== authorId);
  const author = nameOf(membersById, authorId);
  const where = entry.place ? ` desde ${entry.place.trim()}` : '';
  // "Ana escribió una nueva entrada en el diario desde Playa Brava: …"
  const text = preview(entry.text);
  return toMessages(uids, membersById, () => ({
    title: `${tripTitle(trip)} · Diario`,
    body: `${author} escribió una nueva entrada en el diario${where}${text ? `: ${text}` : '. Entrá a verla.'}`,
    data: { tripId: trip.id, seccion: 'diario', entryId },
  }), 'diario');
}

// Comentario nuevo: al autor de la entrada y a quienes ya comentaron, menos quien comenta.
export function journalCommentMessages({ trip, entry, comments, commenterId, text, membersById }) {
  const uids = new Set([entry.authorId, ...(comments || []).map((c) => c.authorId)]);
  uids.delete(commenterId);
  const commenter = nameOf(membersById, commenterId);
  return toMessages([...uids], membersById, (uid) => ({
    title: `${tripTitle(trip)} · Diario`,
    body: `${commenter} comentó ${uid === entry.authorId ? 'tu entrada' : 'una entrada'}: ${preview(text)}`,
    data: { tripId: trip.id, seccion: 'diario', entryId: entry.id },
  }), 'diario');
}

// Integrantes que siguen en el viaje, menos uno (quien hizo el cambio).
const othersThan = (membersById, uid) => Object.keys(membersById).filter((id) => id !== uid && !membersById[id].leftAt);

// Votación nueva: a todo el grupo menos quien la creó.
export function pollOpenedMessages({ trip, poll, pollId, authorId, membersById }) {
  return toMessages(othersThan(membersById, authorId), membersById, () => ({
    title: `${tripTitle(trip)} · Votación`,
    body: `${nameOf(membersById, authorId)} abrió una votación: ${preview(poll.question)} Entrá a votar.`,
    data: { tripId: trip.id, tab: 'Plan', seccion: 'votaciones', pollId },
  }), 'plan');
}

// Votación cerrada: a todo el grupo menos quien la cerró, con el resultado.
export function pollClosedMessages({ trip, poll, closerId, membersById }) {
  const { winners, total } = tallyPoll(poll);
  let result;
  if (!total) result = 'Nadie votó.';
  else if (winners.length === 1) {
    const n = winners[0].voters.length;
    result = `Ganó "${winners[0].text}" con ${n} ${n === 1 ? 'voto' : 'votos'}.`;
  } else {
    const names = winners.map((w) => `"${w.text}"`);
    result = `Empate entre ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}.`;
  }
  return toMessages(othersThan(membersById, closerId), membersById, () => ({
    title: `${tripTitle(trip)} · Votación cerrada`,
    body: `${preview(poll.question, 70)} ${result}`,
    data: { tripId: trip.id, tab: 'Plan', seccion: 'votaciones', pollId: poll.id },
  }), 'plan');
}

export function chunkMessages(messages) {
  const out = [];
  for (let i = 0; i < messages.length; i += MAX_PER_REQUEST) out.push(messages.slice(i, i + MAX_PER_REQUEST));
  return out;
}

// Recordatorio mensual de un plan para quien debe, o null si ya no hace falta.
// payments: las cuotas avisadas de ese deudor (pendientes o confirmadas).
export function reminderFor({ trip, plan, uid, payments, membersById, currency }) {
  const debtor = (plan.debtors || []).find((d) => d.uid === uid);
  if (!debtor) return null;
  const amounts = installmentAmounts(toCents(debtor.owed), plan.installments);
  const reported = payments.filter((p) => p.debtorId === uid).length;
  if (reported >= plan.installments) return null;
  const confirmed = payments.filter((p) => p.debtorId === uid && p.status === 'confirmed').length;
  const left = plan.installments - reported;
  return {
    id: `cuota-${trip.id}-${plan.id}`,
    day: plan.reminderDay || DEFAULT_REMINDER_DAY,
    title: `Cuota de "${plan.title}"`,
    body: `Te ${left === 1 ? 'queda 1 cuota' : `quedan ${left} cuotas`} para ${nameOf(
      membersById,
      plan.creditorId
    )}: ${formatCents(amounts[reported], currency)}. Restan ${formatCents(remainingCents(amounts, confirmed), currency)}.`,
    data: { tripId: trip.id, tab: 'Dinero', seccion: 'cuotas' },
  };
}

// Qué recordatorios programar y cuáles cancelar para un viaje (los de otros viajes no se tocan).
export function planReminders(tripId, wanted, scheduledIds) {
  const prefix = `cuota-${tripId}-`;
  const keep = new Set(wanted.map((r) => r.id));
  return {
    schedule: wanted,
    cancel: scheduledIds.filter((id) => id.startsWith(prefix) && !keep.has(id)),
  };
}

// --- Avisos nuevos del grupo ------------------------------------------------------

// Quienes participan de un gasto (le toca una parte o lo pagó).
function involvedIn(expense, memberIds) {
  const shares = expenseShares(expense, memberIds);
  return [...Object.keys(shares).filter((id) => shares[id] > 0), expense.paidBy];
}

// Gasto editado: a quienes participaban antes o ahora, menos quien lo editó.
export function expenseEditedMessages({ trip, before, after, expenseId, authorId, membersById, currency }) {
  const memberIds = Object.keys(membersById);
  const uids = new Set([...involvedIn(before, memberIds), ...involvedIn(after, memberIds)]);
  uids.delete(authorId);
  const shares = expenseShares(after, memberIds);
  const total = formatCents(toCents(after.amount), currency);
  return toMessages([...uids], membersById, (uid) => {
    const parts = [`${nameOf(membersById, authorId)} editó "${after.description}": ${total}`];
    parts.push(shares[uid] > 0 ? `te toca ${formatCents(shares[uid], currency)}` : 'ya no participás');
    return { title: tripTitle(trip), body: parts.join(' · '), data: { tripId: trip.id, tab: 'Dinero', seccion: 'gastos', expenseId } };
  }, 'gastos');
}

// Gasto borrado: a quienes participaban, menos quien lo borró.
export function expenseDeletedMessages({ trip, expense, authorId, membersById, currency }) {
  const uids = new Set(involvedIn(expense, Object.keys(membersById)));
  uids.delete(authorId);
  const total = formatCents(toCents(expense.amount), currency);
  return toMessages([...uids], membersById, () => ({
    title: tripTitle(trip),
    body: `${nameOf(membersById, authorId)} borró el gasto "${expense.description}" (${total}).`,
    data: { tripId: trip.id, tab: 'Dinero', seccion: 'saldos' },
  }), 'gastos');
}

// Pago registrado en Saldos: a quien cobra y a quien paga, menos quien lo registró.
export function settlementMessages({ trip, from, to, amountCents, authorId, membersById, currency }) {
  const amount = formatCents(amountCents, currency);
  const author = nameOf(membersById, authorId);
  const uids = [to, from].filter((uid, i, all) => uid !== authorId && all.indexOf(uid) === i);
  return toMessages(uids, membersById, (uid) => {
    let body;
    if (uid === to) {
      body = authorId === from ? `${author} marcó que te pagó ${amount}.` : `${author} registró que ${nameOf(membersById, from)} te pagó ${amount}.`;
    } else {
      body = `${author} registró que le pagaste ${amount} a ${nameOf(membersById, to)}.`;
    }
    return { title: tripTitle(trip), body, data: { tripId: trip.id, tab: 'Dinero', seccion: 'saldos' } };
  }, 'gastos');
}

// Tarea: a quienes se suman como encargados (no a los que ya estaban), menos quien la guardó.
export function taskAssignedMessages({ trip, title, before = [], after = [], authorId, membersById }) {
  const added = after.filter((uid) => !before.includes(uid) && uid !== authorId);
  return toMessages(added, membersById, () => ({
    title: `${tripTitle(trip)} · Tareas`,
    body: `${nameOf(membersById, authorId)} te asignó una tarea: ${preview(title, 80)}`,
    data: { tripId: trip.id, tab: 'Plan', seccion: 'tareas' },
  }), 'plan');
}

// Actividad nueva en el itinerario: a todo el grupo menos quien la cargó.
export function activityAddedMessages({ trip, activity, authorId, membersById }) {
  const when = [activity.day ? formatDayShort(activity.day) : null, activity.time || null].filter(Boolean).join(' ');
  return toMessages(othersThan(membersById, authorId), membersById, () => ({
    title: `${tripTitle(trip)} · Itinerario`,
    body: `${nameOf(membersById, authorId)} sumó al itinerario: ${preview(activity.title, 70)}${when ? ` · ${when}` : ''}`,
    data: { tripId: trip.id, tab: 'Plan', seccion: 'itinerario' },
  }), 'plan');
}

// Reserva nueva: a todo el grupo menos quien la cargó.
export function bookingAddedMessages({ trip, booking, typeLabel, authorId, membersById }) {
  const when = [booking.day ? formatDayShort(booking.day) : null, booking.time || null].filter(Boolean).join(' ');
  return toMessages(othersThan(membersById, authorId), membersById, () => ({
    title: `${tripTitle(trip)} · Reservas`,
    body: `${nameOf(membersById, authorId)} cargó una reserva: ${typeLabel} · ${preview(booking.title, 60)}${when ? ` · ${when}` : ''}`,
    data: { tripId: trip.id, tab: 'Plan', seccion: 'reservas' },
  }), 'plan');
}

// Fechas del viaje cambiadas: a todo el grupo menos quien las cambió. null si no cambiaron.
export function tripDatesMessages({ trip, before, after, authorId, membersById }) {
  const same = (a, b) => (toDate(a) ? toDate(a).getTime() : null) === (toDate(b) ? toDate(b).getTime() : null);
  if (same(before.departureAt, after.departureAt) && same(before.returnAt, after.returnAt)) return [];
  const dep = toDate(after.departureAt);
  const ret = toDate(after.returnAt);
  return toMessages(othersThan(membersById, authorId), membersById, () => ({
    title: tripTitle(trip),
    body: `${nameOf(membersById, authorId)} cambió las fechas: salen el ${formatShortDate(dep)} a las ${formatTime(dep)} y vuelven el ${formatShortDate(ret)}.`,
    data: { tripId: trip.id },
  }), 'viaje');
}

// Fotos al álbum: un solo aviso por tanda.
export function albumMessages({ trip, count, authorId, membersById }) {
  if (!count) return [];
  return toMessages(othersThan(membersById, authorId), membersById, () => ({
    title: `${tripTitle(trip)} · Álbum`,
    body: `${nameOf(membersById, authorId)} subió ${count === 1 ? 'una foto' : `${count} fotos`} al álbum.`,
    data: { tripId: trip.id, seccion: 'album' },
  }), 'diario');
}

// Alguien se sumó o se fue del viaje: al resto del grupo.
export function memberJoinedMessages({ trip, uid, name, membersById }) {
  return toMessages(othersThan(membersById, uid), membersById, () => ({
    title: tripTitle(trip),
    body: `${name || nameOf(membersById, uid)} se sumó al viaje.`,
    data: { tripId: trip.id },
  }), 'viaje');
}

export function memberLeftMessages({ trip, uid, membersById }) {
  return toMessages(othersThan(membersById, uid), membersById, () => ({
    title: tripTitle(trip),
    body: `${nameOf(membersById, uid)} salió del viaje.`,
    data: { tripId: trip.id },
  }), 'viaje');
}

// --- Recordatorios que programa cada celular ----------------------------------------
// Cada uno: { id, date, title, body, data }. Solo los que todavía no pasaron.

const at = (base, hours, minutes = 0) => {
  const d = new Date(base);
  d.setHours(hours, minutes, 0, 0);
  return d;
};
const addDays = (base, n) => {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
};

// Cuenta regresiva: una semana antes (10 hs), el día anterior (20 hs) y 3 horas antes de salir.
// transport: el de utils/transport (para el texto).
export function countdownReminders({ trip, transport, now = new Date() }) {
  const dep = toDate(trip.departureAt);
  if (!dep) return [];
  const hour = formatTime(dep);
  const how = transport && transport.id ? ` en ${transport.label.toLowerCase()}` : '';
  const data = { tripId: trip.id };
  const list = [
    { id: 'semana', date: at(addDays(dep, -7), 10), body: `Falta una semana para ${trip.name}. ¿Ya está todo listo?` },
    { id: 'manana', date: at(addDays(dep, -1), 20), body: `Mañana salen${how} a las ${hour}. ¡Último repaso del equipaje!` },
    { id: 'hoy', date: new Date(dep.getTime() - 3 * 3600 * 1000), body: `Hoy salen${how} a las ${hour}. ¡Buen viaje!` },
  ];
  return list
    .filter((r) => r.date.getTime() > now.getTime())
    .map((r) => ({ id: `viaje-${trip.id}-cuenta-${r.id}`, date: r.date, title: trip.name, body: r.body, data }));
}

// Actividades del itinerario con día y hora: una hora antes. Las hechas no avisan.
export function activityReminders({ trip, activities, now = new Date(), max = 40 }) {
  return activities
    .filter((a) => a.day && a.time && a.status !== 'hecho')
    .map((a) => {
      const [h, m] = a.time.split(':').map(Number);
      const start = dayKeyToDate(a.day);
      start.setHours(h, m || 0, 0, 0);
      return { a, start };
    })
    .filter(({ start }) => start.getTime() - 3600 * 1000 > now.getTime())
    .sort((x, y) => x.start - y.start)
    .slice(0, max)
    .map(({ a, start }) => ({
      id: `viaje-${trip.id}-actividad-${a.id}`,
      date: new Date(start.getTime() - 3600 * 1000),
      title: `En 1 hora: ${preview(a.title, 60)}`,
      body: [a.time + ' hs', a.place ? a.place.trim() : null].filter(Boolean).join(' · '),
      data: { tripId: trip.id, tab: 'Plan', seccion: 'itinerario' },
    }));
}

// Equipaje: el día antes de salir (19 hs), si me quedan cosas sin tildar (mi lista y la compartida).
export function packingReminder({ trip, items, uid, now = new Date() }) {
  const dep = toDate(trip.departureAt);
  if (!dep) return [];
  const mine = items.filter((i) => i.scope === 'shared' || (i.scope === 'personal' && i.ownerId === uid));
  const left = mine.filter((i) => !i.done).length;
  const date = at(addDays(dep, -1), 19);
  if (!left || date.getTime() <= now.getTime()) return [];
  return [
    {
      id: `viaje-${trip.id}-equipaje`,
      date,
      title: `${trip.name} · Equipaje`,
      body: `Mañana salen y te ${left === 1 ? 'queda 1 cosa' : `quedan ${left} cosas`} sin tildar.`,
      data: { tripId: trip.id, seccion: 'equipaje' },
    },
  ];
}

// Qué recordatorios del viaje programar y cuáles cancelar (los de cuotas y otros viajes no se tocan).
export function planTripReminders(tripId, wanted, scheduledIds) {
  const prefix = `viaje-${tripId}-`;
  const keep = new Set(wanted.map((r) => r.id));
  return { schedule: wanted, cancel: scheduledIds.filter((id) => id.startsWith(prefix) && !keep.has(id)) };
}
