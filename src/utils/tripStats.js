import { categoryById } from '../constants/categories';
import { formatDayLong } from './itinerary';
import { formatCents } from './money';
import { toCents } from './settle';
import { byCategory, byDay, byPerson } from './stats';

// Resumen del viaje con datos curiosos. Devuelve tarjetas listas para mostrar; solo las que tienen datos.
// Cada tarjeta: { id, icon, label, value, detail? }
export function tripStats({ trip, days, members, expenses, activities = [], polls = [], files = [], journal = [], checklist = [], currency }) {
  const nameOf = (uid) => (members.find((m) => (m.uid || m.id) === uid) || {}).displayName || 'Alguien';
  const ids = members.map((m) => m.uid || m.id);
  const money = (cents) => formatCents(cents, currency);
  const cards = [];
  const add = (card) => cards.push(card);

  const total = expenses.reduce((s, e) => s + toCents(e.amount), 0);
  if (expenses.length) {
    add({ id: 'total', icon: 'cash-multiple', label: 'Gastaron en total', value: money(total), detail: `${expenses.length} ${expenses.length === 1 ? 'gasto' : 'gastos'}` });
    if (ids.length) {
      const perPersonDay = days.length ? Math.round(total / ids.length / days.length) : 0;
      add({
        id: 'promedio',
        icon: 'account-cash-outline',
        label: 'Por persona',
        value: money(Math.round(total / ids.length)),
        detail: perPersonDay ? `${money(perPersonDay)} por día` : undefined,
      });
    }

    const top = expenses.reduce((a, b) => (toCents(b.amount) > toCents(a.amount) ? b : a));
    add({ id: 'caro', icon: 'diamond-stone', label: 'El gasto más caro', value: top.description, detail: `${money(toCents(top.amount))} · pagó ${nameOf(top.paidBy)}` });

    const category = byCategory(expenses)[0];
    add({ id: 'categoria', icon: categoryById(category.id).icon, label: 'Donde más se gastó', value: categoryById(category.id).label, detail: `${Math.round((category.cents / total) * 100)} % del total` });

    const people = byPerson(ids, expenses);
    const payer = people.paid[0];
    if (payer && payer.cents > 0) {
      add({ id: 'pagador', icon: 'credit-card-outline', label: 'Quien más pagó', value: nameOf(payer.id), detail: money(payer.cents) });
    }
    const counts = {};
    expenses.forEach((e) => {
      counts[e.paidBy] = (counts[e.paidBy] || 0) + 1;
    });
    const quick = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    if (quick) add({ id: 'cajero', icon: 'hand-coin-outline', label: 'Sacó la billetera más veces', value: nameOf(quick), detail: `${counts[quick]} ${counts[quick] === 1 ? 'vez' : 'veces'}` });

    const meals = expenses.filter((e) => e.category === 'comida');
    if (meals.length) {
      const byPayer = {};
      meals.forEach((e) => {
        byPayer[e.paidBy] = (byPayer[e.paidBy] || 0) + 1;
      });
      const host = Object.keys(byPayer).sort((a, b) => byPayer[b] - byPayer[a])[0];
      add({ id: 'comidas', icon: 'silverware-fork-knife', label: 'Comidas pagadas', value: String(meals.length), detail: `${nameOf(host)} invitó ${byPayer[host]}` });
    }

    const peak = byDay(expenses, days).days.reduce((a, b) => (b.cents > a.cents ? b : a), { cents: 0 });
    if (peak.cents > 0) add({ id: 'dia', icon: 'calendar-star', label: 'El día más caro', value: formatDayLong(peak.day), detail: money(peak.cents) });

    const foreign = expenses.filter((e) => e.currency);
    if (foreign.length) add({ id: 'monedas', icon: 'currency-usd', label: 'Gastos en otra moneda', value: String(foreign.length), detail: [...new Set(foreign.map((e) => e.currency))].join(', ') });
  }

  const done = activities.filter((a) => a.status === 'hecho').length;
  if (done) add({ id: 'actividades', icon: 'map-marker-check-outline', label: 'Actividades hechas', value: String(done), detail: `de ${activities.filter((a) => a.day).length} planeadas` });
  if (polls.length) {
    const votes = polls.reduce((s, p) => s + Object.keys(p.votes || {}).length, 0);
    add({ id: 'votos', icon: 'vote-outline', label: 'Votaciones', value: String(polls.length), detail: `${votes} ${votes === 1 ? 'voto' : 'votos'}` });
  }
  const photos = files.filter((f) => f.kind === 'album');
  if (photos.length) {
    const byOwner = {};
    photos.forEach((f) => {
      byOwner[f.ownerId] = (byOwner[f.ownerId] || 0) + 1;
    });
    const photographer = Object.keys(byOwner).sort((a, b) => byOwner[b] - byOwner[a])[0];
    add({ id: 'fotos', icon: 'camera-outline', label: 'Fotos en el álbum', value: String(photos.length), detail: `${nameOf(photographer)} subió ${byOwner[photographer]}` });
  }
  if (journal.length) add({ id: 'diario', icon: 'notebook-outline', label: 'Entradas en el diario', value: String(journal.length) });
  if (checklist.length) {
    const packed = checklist.filter((i) => i.done).length;
    add({ id: 'equipaje', icon: 'bag-suitcase-outline', label: 'Equipaje tildado', value: `${Math.round((packed / checklist.length) * 100)} %`, detail: `${packed} de ${checklist.length} cosas` });
  }
  if (trip && days.length) add({ id: 'dias', icon: 'calendar-range', label: 'Días de viaje', value: String(days.length), detail: members.length ? `${members.length} viajeros` : undefined });
  return cards;
}
