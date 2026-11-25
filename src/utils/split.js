// División de un gasto. Todo en enteros: centavos, o centésimos de punto para los porcentajes.

export const SPLIT_MODES = [
  { id: 'equal', label: 'Iguales' },
  { id: 'percent', label: 'Porcentaje' },
  { id: 'exact', label: 'Montos' },
];

export const FULL_PERCENT = 10000; // 100,00 %

// Reparte `total` (entero) en proporción a los pesos (enteros). Siempre suma exactamente el total:
// los centavos sueltos van a quienes más fracción perdieron. Con BigInt porque el producto puede
// superar el máximo entero exacto de JavaScript.
export function allocate(total, weights) {
  const ids = Object.keys(weights).filter((id) => weights[id] > 0);
  const sum = ids.reduce((s, id) => s + BigInt(weights[id]), 0n);
  if (sum === 0n) return {};
  const parts = ids.map((id, order) => {
    const product = BigInt(total) * BigInt(weights[id]);
    return { id, order, value: Number(product / sum), rest: product % sum };
  });
  let left = total - parts.reduce((s, p) => s + p.value, 0);
  const byRest = parts.slice().sort((a, b) => (a.rest === b.rest ? a.order - b.order : a.rest > b.rest ? -1 : 1));
  for (let i = 0; left > 0; i += 1, left -= 1) byRest[i % byRest.length].value += 1;
  const out = {};
  parts.forEach((p) => {
    out[p.id] = p.value;
  });
  return out;
}

export const sumValues = (map) => Object.values(map).reduce((s, v) => s + v, 0);

// Calcula cuánto le toca a cada uno, en centavos de la moneda del viaje.
//   input: { uid: entero }  percent -> centésimos de punto | exact -> centavos de la moneda del gasto
//   inputTotal: lo que tiene que sumar input (100,00 % o el monto del gasto)
// Devuelve { shares, missing }: missing distinto de 0 es lo que falta (o sobra, si es negativo).
export function resolveShares({ input, inputTotal, totalCents }) {
  const missing = inputTotal - sumValues(input);
  if (missing !== 0) return { shares: null, missing };
  return { shares: allocate(totalCents, input), missing: 0 };
}

// Valores sugeridos al cambiar de modo: lo mismo que partes iguales.
export function equalInput(ids, inputTotal) {
  const weights = {};
  ids.forEach((id) => {
    weights[id] = 1;
  });
  return inputTotal > 0 ? allocate(inputTotal, weights) : {};
}

// 2550 -> "25,5" | 100000 -> "1000"  (para mostrar en un campo de texto)
export function unitsToText(units) {
  if (!units) return '';
  const text = (units / 100).toFixed(2).replace(/\.?0+$/, '');
  return text.replace('.', ',');
}
