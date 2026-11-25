import { toDate } from './dates';

// Gastos en otra moneda, con cotización cargada a mano (cuánto vale 1 unidad en la moneda del viaje).

// Centavos de la moneda del gasto -> centavos de la moneda del viaje.
export function convertCents(originalCents, rate) {
  return Math.round(originalCents * rate);
}

// Última cotización usada para esa moneda (la del gasto cargado más recientemente), o null.
export function lastRate(expenses, currency) {
  const when = (e) => toDate(e.createdAt)?.getTime() || Number.MAX_SAFE_INTEGER;
  const found = expenses
    .filter((e) => e.currency === currency && e.rate > 0)
    .sort((a, b) => when(b) - when(a))[0];
  return found ? found.rate : null;
}

// 1350.5 -> "1350,5" | 0.0043 -> "0,0043"
export function rateToText(rate) {
  if (!rate) return '';
  return String(Number(Number(rate).toPrecision(10))).replace('.', ',');
}
