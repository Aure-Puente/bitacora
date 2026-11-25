import { toDate } from './dates';
import { dayKey } from './itinerary';
import { expenseShares, toCents } from './settle';

// Datos para los gráficos de gastos. Todo en centavos.

const byCentsDesc = (a, b) => b.cents - a.cents || a.id.localeCompare(b.id);

function toList(map) {
  return Object.entries(map)
    .map(([id, cents]) => ({ id, cents }))
    .sort(byCentsDesc);
}

export function byCategory(expenses) {
  const map = {};
  expenses.forEach((e) => {
    const id = e.category || 'otros';
    map[id] = (map[id] || 0) + toCents(e.amount);
  });
  return toList(map);
}

// paid: lo que puso cada uno | consumed: lo que le toca según cómo se dividió cada gasto.
export function byPerson(memberIds, expenses) {
  const paid = {};
  const consumed = {};
  memberIds.forEach((id) => {
    paid[id] = 0;
    consumed[id] = 0;
  });
  expenses.forEach((e) => {
    paid[e.paidBy] = (paid[e.paidBy] || 0) + toCents(e.amount);
    const shares = expenseShares(e, memberIds);
    Object.keys(shares).forEach((id) => {
      consumed[id] = (consumed[id] || 0) + shares[id];
    });
  });
  return { paid: toList(paid), consumed: toList(consumed) };
}

// Por día del viaje (incluye los días sin gastos), más lo gastado antes y después.
export function byDay(expenses, days) {
  const map = {};
  days.forEach((d) => {
    map[d] = 0;
  });
  let before = 0;
  let after = 0;
  expenses.forEach((e) => {
    const key = dayKey(toDate(e.date));
    const cents = toCents(e.amount);
    if (key in map) map[key] += cents;
    else if (days.length && key && key > days[days.length - 1]) after += cents;
    else before += cents;
  });
  return { days: days.map((day) => ({ day, cents: map[day] })), before, after };
}
