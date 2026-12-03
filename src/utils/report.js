import { categoryById } from '../constants/categories';
import { formatDate, formatLongDate, toDate } from './dates';
import { formatCents, formatMoney } from './money';
import { toCents } from './settle';
import { byCategory, byPerson } from './stats';

// HTML del resumen de gastos para exportar en PDF.

export function escapeHtml(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const rows = (list) => list.map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');

// colors: { primary, ink, muted, line } (del tema claro del viaje)
export function reportHtml({ trip, members, expenses, balances, transfers, currency, colors, generatedAt }) {
  const nameOf = (uid) => escapeHtml((members.find((m) => (m.uid || m.id) === uid) || {}).displayName || 'Alguien');
  const ids = members.map((m) => m.uid || m.id);
  const money = (cents) => escapeHtml(formatCents(cents, currency));
  const total = expenses.reduce((s, e) => s + toCents(e.amount), 0);
  const people = byPerson(ids, expenses);
  const consumed = Object.fromEntries(people.consumed.map((p) => [p.id, p.cents]));
  const paid = Object.fromEntries(people.paid.map((p) => [p.id, p.cents]));
  const sorted = expenses
    .slice()
    .sort((a, b) => (toDate(a.date)?.getTime() || 0) - (toDate(b.date)?.getTime() || 0));

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(trip.name)}</title>
<style>
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: ${colors.ink}; margin: 32px; font-size: 12px; }
  h1 { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; font-weight: 800; color: ${colors.primary}; font-size: 26px; margin: 0; }
  h2 { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; font-weight: 700; font-size: 16px; margin: 28px 0 8px; }
  .muted { color: ${colors.muted}; }
  .total { font-size: 22px; font-weight: bold; margin: 16px 0 0; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 6px 8px; border-bottom: 1px solid ${colors.line}; text-align: left; vertical-align: top; }
  th { color: ${colors.muted}; font-weight: normal; font-size: 11px; }
  td:last-child, th:last-child { text-align: right; white-space: nowrap; }
  tr { page-break-inside: avoid; }
</style></head><body>
<h1>${escapeHtml(trip.name)}</h1>
<div class="muted">${escapeHtml(formatDate(trip.departureAt))} al ${escapeHtml(formatDate(trip.returnAt))}${
    trip.destination ? ` · ${escapeHtml(trip.destination)}` : ''
  }</div>
<div class="total">Total: ${money(total)}</div>
<div class="muted">${expenses.length} ${expenses.length === 1 ? 'gasto' : 'gastos'} · ${members.length} integrantes</div>

<h2>Por persona</h2>
<table><tr><th>Integrante</th><th>Pagó</th><th>Le toca</th><th>Saldo</th></tr>
${rows(
  ids.map((id) => {
    const b = balances[id] || 0;
    return [nameOf(id), money(paid[id] || 0), money(consumed[id] || 0), b === 0 ? 'al día' : `${b > 0 ? 'le deben' : 'debe'} ${money(Math.abs(b))}`];
  })
)}</table>

<h2>Para dejar todo en cero</h2>
${
  transfers.length
    ? `<table>${rows(transfers.map((t) => [`${nameOf(t.from)} le paga a ${nameOf(t.to)}`, money(t.amount)]))}</table>`
    : '<p>Están todos a mano.</p>'
}

<h2>Por categoría</h2>
<table>${rows(byCategory(expenses).map((c) => [escapeHtml(categoryById(c.id).label), money(c.cents)]))}</table>

<h2>Todos los gastos</h2>
<table><tr><th>Fecha</th><th>Gasto</th><th>Pagó</th><th>Monto</th></tr>
${rows(
  sorted.map((e) => [
    escapeHtml(formatDate(e.date)),
    `${escapeHtml(e.description)}${
      e.currency ? ` <span class="muted">(${escapeHtml(formatMoney(e.originalAmount, e.currency))})</span>` : ''
    }`,
    nameOf(e.paidBy),
    money(toCents(e.amount)),
  ])
)}</table>
<p class="muted" style="margin-top:24px">Generado con Bitácora el ${escapeHtml(formatLongDate(generatedAt))}.</p>
</body></html>`;
}

// "Resumen Mendoza.pdf" (sin caracteres que los sistemas de archivos rechazan)
export function reportFileName(trip) {
  const name = String(trip.name || 'viaje').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim() || 'viaje';
  return `Resumen ${name}.pdf`;
}
