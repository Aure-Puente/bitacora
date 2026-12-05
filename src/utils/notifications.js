import { installmentAmounts, remainingCents } from './installments';
import { formatCents } from './money';
import { expenseShares, toCents } from './settle';

// Lógica pura de los avisos: a quién y qué decir. Los textos se arman para cada destinatario.

export const DEFAULT_REMINDER_DAY = 10;
export const REMINDER_HOUR = 10;
const MAX_PER_REQUEST = 100; // límite del servicio de Expo

const nameOf = (membersById, uid) => (membersById[uid] && membersById[uid].displayName) || 'Alguien';
const tokensOf = (member) => (member && Array.isArray(member.pushTokens) ? member.pushTokens : []);
export const tripTitle = (trip) => trip.name;

// Un mensaje por cada celular de cada destinatario.
function toMessages(uids, membersById, build) {
  const out = [];
  uids.forEach((uid) => {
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
  });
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
  }));
}

// Quien cobra confirmó: le llega al deudor.
export function paymentConfirmedMessages({ trip, plan, debtorId, number, membersById }) {
  return toMessages([debtorId], membersById, () => ({
    title: tripTitle(trip),
    body: `${nameOf(membersById, plan.creditorId)} confirmó tu cuota ${number}/${plan.installments} de "${plan.title}".`,
    data: { tripId: trip.id, tab: 'Dinero', seccion: 'cuotas' },
  }));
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
  const what = preview(entry.text) || (entry.photoFileId ? 'Subió una foto.' : '');
  return toMessages(uids, membersById, () => ({
    title: `${tripTitle(trip)} · Diario`,
    body: `${author} escribió${where}: ${what}`,
    data: { tripId: trip.id, seccion: 'diario', entryId },
  }));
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
  }));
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
