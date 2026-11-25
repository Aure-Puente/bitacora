import { splitCents } from './settle';

// Monto de cada cuota, en centavos: suman exactamente lo que se debe y los centavos sueltos
// van en las primeras. No hace falta cambiar los planes ya cargados: se calcula al mostrar.
export function installmentAmounts(owedCents, count) {
  const ids = Array.from({ length: count }, (_, i) => i);
  const shares = splitCents(owedCents, ids);
  return ids.map((i) => shares[i]);
}

// Lo que falta devolver con `confirmed` cuotas confirmadas.
export function remainingCents(amounts, confirmed) {
  return amounts.slice(confirmed).reduce((s, v) => s + v, 0);
}
