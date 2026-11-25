import { toCents } from './settle';

export const NEAR_RATIO = 0.8; // desde acá se avisa que queda poco

// budget: monto en la moneda del viaje, o null/0 si no hay. Devuelve null si no hay presupuesto.
export function budgetStatus(totalCents, budget) {
  const limit = toCents(budget);
  if (limit <= 0) return null;
  const ratio = totalCents / limit;
  return {
    limit,
    ratio,
    remaining: limit - totalCents,
    level: ratio > 1 ? 'over' : ratio >= NEAR_RATIO ? 'near' : 'ok',
  };
}

// Aviso al guardar un gasto, solo si con él se cruzó un límite.
export function crossedLevel(beforeCents, afterCents, budget) {
  const before = budgetStatus(beforeCents, budget);
  const after = budgetStatus(afterCents, budget);
  if (!after || afterCents <= beforeCents || after.level === before.level || after.level === 'ok') return null;
  return after.level;
}
