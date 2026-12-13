import { categoryById, CATEGORIES } from '../constants/categories';
import { mix } from './color';
import { formatDate, formatLongDate, toDate } from './dates';
import { formatCents, formatMoney } from './money';
import { C, HUB, INNER, MAIN_POINTS, RING, roseColors, SHORT_POINTS, TICKS, VIEW } from './rose';
import { toCents } from './settle';
import { byCategory, byPerson } from './stats';

// HTML del resumen de gastos para exportar en PDF. Siempre con los colores de Bitácora (tema claro),
// nunca con el del viaje: así se lee bien impreso y no depende del color que cada uno eligió.

export function escapeHtml(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const rows = (list) => list.map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');

// La rosa de los vientos de la app como SVG en texto (la misma geometría que BrandRose).
export function roseSvg(palette, size) {
  const c = roseColors(palette, mix);
  const half = ([a, b], soft, solid) => `<path d="${a}" fill="${soft}"/><path d="${b}" fill="${solid}"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${VIEW} ${VIEW}" xmlns="http://www.w3.org/2000/svg">
<circle cx="${C}" cy="${C}" r="${RING.r}" stroke="${c.ink}" stroke-width="${RING.width}" fill="none"/>
<circle cx="${C}" cy="${C}" r="${INNER.r}" stroke="${c.ink}" stroke-width="${INNER.width}" fill="none" opacity="0.7"/>
${TICKS.map(
  (t) =>
    `<line x1="${t.x1.toFixed(2)}" y1="${t.y1.toFixed(2)}" x2="${t.x2.toFixed(2)}" y2="${t.y2.toFixed(2)}" stroke="${c.ink}" stroke-width="${t.width}" stroke-linecap="round" opacity="${t.width > 2 ? 1 : 0.6}"/>`
).join('')}
${SHORT_POINTS.map((p) => half(p, c.shortSoft, c.short)).join('')}
${MAIN_POINTS.map((p, i) => (i === 0 ? half(p, c.north, c.northShade) : half(p, c.inkSoft, c.ink))).join('')}
<circle cx="${C}" cy="${C}" r="${HUB.r}" fill="${c.hole}" stroke="${c.ink}" stroke-width="${HUB.ring}"/>
</svg>`;
}

const pct = (part, total) => (total ? Math.round((part / total) * 100) : 0);

// palette: palettes.light de src/theme/colors
export function reportHtml({ trip, members, expenses, balances, transfers, currency, palette, generatedAt }) {
  const p = palette;
  const soft = mix(p.primary, '#FFFFFF', 0.9); // fondo suave del azul de la app
  const nameOf = (uid) => escapeHtml((members.find((m) => (m.uid || m.id) === uid) || {}).displayName || 'Alguien');
  const ids = members.map((m) => m.uid || m.id);
  const money = (cents) => escapeHtml(formatCents(cents, currency));
  const total = expenses.reduce((s, e) => s + toCents(e.amount), 0);
  const people = byPerson(ids, expenses);
  const consumed = Object.fromEntries(people.consumed.map((x) => [x.id, x.cents]));
  const paid = Object.fromEntries(people.paid.map((x) => [x.id, x.cents]));
  const categories = byCategory(expenses);
  const sorted = expenses
    .slice()
    .sort((a, b) => (toDate(a.date)?.getTime() || 0) - (toDate(b.date)?.getTime() || 0));
  const perHead = members.length ? Math.round(total / members.length) : 0;

  const colorOf = (id) => {
    const i = CATEGORIES.findIndex((c) => c.id === id);
    return p.chart[i >= 0 ? i : CATEGORIES.length - 1];
  };
  const balance = (b) =>
    b === 0
      ? `<span class="pill even">Al día</span>`
      : b > 0
        ? `<span class="pill plus">Le deben ${money(b)}</span>`
        : `<span class="pill minus">Debe ${money(-b)}</span>`;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(trip.name)}</title>
<style>
  @page { margin: 30px 36px; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: ${p.onSurface}; margin: 0; padding: 0; font-size: 12px; line-height: 1.45; }
  .muted { color: ${p.onSurfaceVariant}; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 20px; border-bottom: 2px solid ${p.primary}; }
  .kicker { color: ${p.primary}; font-weight: 700; font-size: 12px; margin: 0 0 4px; }
  h1 { font-weight: 800; font-size: 28px; margin: 0; letter-spacing: -0.3px; }
  .brand { display: flex; align-items: center; gap: 8px; color: ${p.primary}; font-weight: 700; font-size: 13px; }
  .stats { display: flex; gap: 12px; margin: 22px 0 6px; }
  .stat { flex: 1; border-radius: 14px; padding: 14px 16px; background: ${soft}; }
  .stat.main { background: ${p.primary}; color: #FFFFFF; flex: 1.4; }
  .stat .label { font-size: 11px; color: ${p.onSurfaceVariant}; }
  .stat.main .label { color: ${mix(p.primary, '#FFFFFF', 0.75)}; }
  .stat .value { font-size: 20px; font-weight: 800; margin-top: 2px; white-space: nowrap; }
  .stat.main .value { font-size: 24px; }
  h2 { font-weight: 700; font-size: 15px; margin: 28px 0 10px; display: flex; align-items: center; gap: 8px; }
  h2::before { content: ''; width: 4px; height: 16px; border-radius: 2px; background: ${p.secondary}; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 8px 10px; border-bottom: 1px solid ${p.outlineVariant}; text-align: left; vertical-align: middle; }
  th { color: ${p.onSurfaceVariant}; font-weight: 600; font-size: 10.5px; background: ${p.background}; border-bottom: none; }
  th:first-child { border-radius: 8px 0 0 8px; } th:last-child { border-radius: 0 8px 8px 0; }
  td:last-child, th:last-child { text-align: right; white-space: nowrap; }
  tr { page-break-inside: avoid; }
  .num { white-space: nowrap; }
  .strong { font-weight: 700; }
  .pill { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .pill.even { background: ${p.surfaceVariant}; color: ${p.onSurfaceVariant}; }
  .pill.plus { background: ${mix(p.success, '#FFFFFF', 0.86)}; color: ${mix(p.success, '#000000', 0.35)}; }
  .pill.minus { background: ${mix(p.error, '#FFFFFF', 0.88)}; color: ${mix(p.error, '#000000', 0.3)}; }
  .settled { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 12px; background: ${mix(p.success, '#FFFFFF', 0.88)}; color: ${mix(p.success, '#000000', 0.35)}; font-weight: 600; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 3px; margin-right: 8px; vertical-align: middle; }
  .bar { height: 6px; border-radius: 3px; background: ${p.surfaceVariant}; overflow: hidden; width: 100%; }
  .bar span { display: block; height: 100%; border-radius: 3px; }
  .share { width: 44%; }
  .pc { color: ${p.onSurfaceVariant}; width: 52px; text-align: right; white-space: nowrap; }
  .cat { width: 30%; }
  .orig { color: ${p.onSurfaceVariant}; font-size: 11px; }
  .foot { display: flex; align-items: center; gap: 8px; margin-top: 32px; padding-top: 14px; border-top: 1px solid ${p.outlineVariant}; color: ${p.onSurfaceVariant}; font-size: 11px; }
</style></head><body>
<div class="head">
  <div>
    <p class="kicker">Resumen de gastos</p>
    <h1>${escapeHtml(trip.name)}</h1>
    <div class="muted">${escapeHtml(formatDate(trip.departureAt))} al ${escapeHtml(formatDate(trip.returnAt))}${
      trip.destination ? ` · ${escapeHtml(trip.destination)}` : ''
    }</div>
  </div>
  <div class="brand">${roseSvg(p, 34)}<span>Bitácora</span></div>
</div>

<div class="stats">
  <div class="stat main"><div class="label">Total del viaje</div><div class="value">${money(total)}</div></div>
  <div class="stat"><div class="label">Por persona</div><div class="value">${money(perHead)}</div></div>
  <div class="stat"><div class="label">${expenses.length === 1 ? 'Gasto' : 'Gastos'}</div><div class="value">${expenses.length}</div></div>
  <div class="stat"><div class="label">Integrantes</div><div class="value">${members.length}</div></div>
</div>

<h2>Por persona</h2>
<table><tr><th>Integrante</th><th>Pagó</th><th>Le toca</th><th>Saldo</th></tr>
${rows(
  ids.map((id) => [
    `<span class="strong">${nameOf(id)}</span>`,
    `<span class="num">${money(paid[id] || 0)}</span>`,
    `<span class="num">${money(consumed[id] || 0)}</span>`,
    balance(balances[id] || 0),
  ])
)}</table>

<h2>Para dejar todo en cero</h2>
${
  transfers.length
    ? `<table>${rows(
        transfers.map((t) => [
          `<span class="strong">${nameOf(t.from)}</span> <span class="muted">le paga a</span> <span class="strong">${nameOf(t.to)}</span>`,
          `<span class="strong">${money(t.amount)}</span>`,
        ])
      )}</table>`
    : `<div class="settled">✓ Están todos a mano.</div>`
}

<h2>Por categoría</h2>
<table>${categories
  .map(
    (c) => `<tr>
  <td class="cat"><span class="dot" style="background:${colorOf(c.id)}"></span>${escapeHtml(categoryById(c.id).label)}</td>
  <td class="share"><div class="bar"><span style="width:${pct(c.cents, total)}%;background:${colorOf(c.id)}"></span></div></td>
  <td class="pc">${pct(c.cents, total)} %</td>
  <td class="strong">${money(c.cents)}</td>
</tr>`
  )
  .join('')}</table>

<h2>Todos los gastos</h2>
<table><tr><th>Fecha</th><th>Gasto</th><th>Pagó</th><th>Monto</th></tr>
${rows(
  sorted.map((e) => [
    `<span class="num muted">${escapeHtml(formatDate(e.date))}</span>`,
    `${escapeHtml(e.description)}${
      e.currency ? ` <span class="orig">(${escapeHtml(formatMoney(e.originalAmount, e.currency))})</span>` : ''
    }`,
    nameOf(e.paidBy),
    `<span class="strong">${money(toCents(e.amount))}</span>`,
  ])
)}</table>

<div class="foot">${roseSvg(p, 16)}<span>Generado con Bitácora el ${escapeHtml(formatLongDate(generatedAt))}.</span></div>
</body></html>`;
}

// "Resumen Mendoza.pdf" (sin caracteres que los sistemas de archivos rechazan)
export function reportFileName(trip) {
  const name = String(trip.name || 'viaje').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim() || 'viaje';
  return `Resumen ${name}.pdf`;
}
