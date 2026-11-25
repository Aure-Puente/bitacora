import assert from 'node:assert/strict';
import { test } from 'node:test';

import { budgetStatus, crossedLevel } from '../src/utils/budget.js';
import { convertCents, lastRate, rateToText } from '../src/utils/currency.js';
import { installmentAmounts, remainingCents } from '../src/utils/installments.js';
import { formatMoney, parseAmount } from '../src/utils/money.js';
import { computeBalances, expenseShares } from '../src/utils/settle.js';
import { allocate, equalInput, FULL_PERCENT, resolveShares, sumValues, unitsToText } from '../src/utils/split.js';
import { byCategory, byDay, byPerson } from '../src/utils/stats.js';

test('reparto proporcional: siempre suma el total exacto', () => {
  assert.deepEqual(allocate(100, { a: 1, b: 1, c: 1 }), { a: 34, b: 33, c: 33 });
  assert.deepEqual(allocate(10000, { a: 5000, b: 3000, c: 2000 }), { a: 5000, b: 3000, c: 2000 });
  assert.deepEqual(allocate(1, { a: 5000, b: 5000 }), { a: 1, b: 0 });
  assert.deepEqual(allocate(100, { a: 0, b: 1 }), { b: 100 });
  assert.deepEqual(allocate(100, {}), {});
  // Montos enormes: el producto supera el entero exacto de JavaScript
  const big = allocate(99999999999, { a: 33333333333, b: 33333333333, c: 33333333333 });
  assert.equal(sumValues(big), 99999999999);
  // Muchos casos al azar (con semilla fija)
  let seed = 7;
  const rnd = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  for (let i = 0; i < 3000; i += 1) {
    const total = rnd(5000000);
    const weights = { a: 1 + rnd(9999), b: rnd(9999), c: rnd(9999), d: rnd(9999) };
    const out = allocate(total, weights);
    assert.equal(sumValues(out), total);
    const w = sumValues(weights);
    Object.keys(out).forEach((id) => assert.ok(Math.abs(out[id] - (total * weights[id]) / w) < 1.000001));
  }
});

test('división por porcentaje y por montos', () => {
  const ok = resolveShares({ input: { a: 5000, b: 2500, c: 2500 }, inputTotal: FULL_PERCENT, totalCents: 10001 });
  assert.equal(ok.missing, 0);
  assert.equal(sumValues(ok.shares), 10001);
  assert.deepEqual(resolveShares({ input: { a: 5000 }, inputTotal: FULL_PERCENT, totalCents: 100 }), {
    shares: null,
    missing: 5000,
  });
  assert.equal(resolveShares({ input: { a: 700, b: 400 }, inputTotal: 1000, totalCents: 1000 }).missing, -100);
  // En la misma moneda, los montos exactos quedan tal cual
  const exact = resolveShares({ input: { a: 701, b: 299 }, inputTotal: 1000, totalCents: 1000 });
  assert.deepEqual(exact.shares, { a: 701, b: 299 });
  // En otra moneda se reparte la conversión en la misma proporción
  const foreign = resolveShares({ input: { a: 1500, b: 500 }, inputTotal: 2000, totalCents: 2700001 });
  assert.deepEqual(foreign.shares, { a: 2025001, b: 675000 });
  assert.equal(sumValues(equalInput(['a', 'b', 'c'], FULL_PERCENT)), FULL_PERCENT);
  assert.deepEqual(equalInput(['a'], 0), {});
});

test('texto de los campos: ida y vuelta sin perder centavos', () => {
  assert.equal(unitsToText(2550), '25,5');
  assert.equal(unitsToText(100000), '1000');
  assert.equal(unitsToText(3334), '33,34');
  assert.equal(unitsToText(0), '');
  [1, 10, 99, 100, 3334, 100000, 123456].forEach((n) =>
    assert.equal(Math.round(parseAmount(unitsToText(n)) * 100), n)
  );
});

test('saldos con división flexible: cierran en cero y la v1 no cambia', () => {
  const ids4 = ['a', 'b', 'c', 'd'];
  const expenses = [
    { amount: 100, paidBy: 'a', splitBetween: ['a', 'b'], splitMode: 'exact', shares: { a: 2500, b: 7500 } },
    { amount: 100.01, paidBy: 'b', splitBetween: ids4, splitMode: 'percent', shares: { a: 5001, b: 2500, c: 2500 } },
    { amount: 77.77, paidBy: 'd', splitBetween: [] }, // v1
  ];
  const bal = computeBalances(ids4, expenses, []);
  assert.equal(Object.values(bal).reduce((x, y) => x + y, 0), 0);
  assert.deepEqual(expenseShares(expenses[0], ids4), { a: 2500, b: 7500 });

  // Si lo guardado no cierra, vuelve a partes iguales en vez de descuadrar los saldos
  const half = { a: 500, b: 500 };
  const bad = (shares) => expenseShares({ amount: 10, splitBetween: ['a', 'b'], shares }, ids4);
  assert.deepEqual(bad({ a: 900 }), half);
  assert.deepEqual(bad({ a: 1500, b: -500 }), half);
  assert.deepEqual(bad({ a: 500.5, b: 499.5 }), half);

  const person = byPerson(ids4, expenses);
  const total = expenses.reduce((s, e) => s + Math.round(e.amount * 100), 0);
  assert.equal(person.paid.reduce((s, p) => s + p.cents, 0), total);
  assert.equal(person.consumed.reduce((s, p) => s + p.cents, 0), total);
});

test('otra moneda', () => {
  assert.equal(convertCents(2000, 1350.5), 2701000);
  assert.equal(convertCents(100000, 0.0043), 430);
  const when = (ms) => ({ toDate: () => new Date(ms) });
  const list = [
    { currency: 'USD', rate: 1000, createdAt: when(1) },
    { currency: 'USD', rate: 1300, createdAt: when(5) },
    { currency: 'BRL', rate: 250, createdAt: when(9) },
    { currency: null, createdAt: when(10) },
  ];
  assert.equal(lastRate(list, 'USD'), 1300);
  assert.equal(lastRate(list, 'EUR'), null);
  // Recién cargado, todavía sin fecha del servidor
  assert.equal(lastRate([...list, { currency: 'USD', rate: 1400, createdAt: null }], 'USD'), 1400);
  assert.equal(rateToText(1350.5), '1350,5');
  assert.equal(rateToText(0.0043), '0,0043');
  assert.equal(parseAmount(rateToText(1350)), 1350);
  assert.equal(formatMoney(20, 'USD'), 'US$ 20');
  assert.equal(formatMoney(5000, 'CLP'), 'CLP$ 5.000');
});

test('presupuesto: niveles y aviso solo al cruzarlos', () => {
  assert.equal(budgetStatus(100, null), null);
  assert.equal(budgetStatus(100, 0), null);
  assert.equal(budgetStatus(7999, 100).level, 'ok');
  assert.equal(budgetStatus(8000, 100).level, 'near');
  assert.equal(budgetStatus(10000, 100).level, 'near');
  assert.equal(budgetStatus(10001, 100).remaining, -1);
  assert.equal(budgetStatus(10001, 100).level, 'over');
  assert.equal(crossedLevel(7000, 8500, 100), 'near');
  assert.equal(crossedLevel(8500, 9000, 100), null);
  assert.equal(crossedLevel(7000, 12000, 100), 'over');
  assert.equal(crossedLevel(12000, 9000, 100), null); // bajar un gasto no avisa
  assert.equal(crossedLevel(0, 99999, null), null);
});

test('cuotas en centavos exactos', () => {
  const amounts = installmentAmounts(25000000, 12);
  assert.equal(amounts.length, 12);
  assert.equal(amounts.reduce((s, v) => s + v, 0), 25000000);
  assert.deepEqual([amounts[0], amounts[11]], [2083334, 2083333]);
  assert.equal(remainingCents(amounts, 0), 25000000);
  assert.equal(remainingCents(amounts, 12), 0);
  assert.equal(remainingCents(amounts, 1), 25000000 - 2083334);
  assert.deepEqual(installmentAmounts(100, 1), [100]);
});

test('gráficos: categorías y días', () => {
  const e = (amount, category, day) => ({ amount, category, date: new Date(2027, 1, day, 22), paidBy: 'a' });
  const list = [e(10, 'comida', 26), e(5, 'transporte', 26), e(7, 'comida', 27), e(3, undefined, 1), e(2, 'comida', 28)];
  assert.deepEqual(byCategory(list), [
    { id: 'comida', cents: 1900 },
    { id: 'transporte', cents: 500 },
    { id: 'otros', cents: 300 },
  ]);
  assert.deepEqual(byDay(list, ['2027-02-25', '2027-02-26', '2027-02-27']), {
    days: [
      { day: '2027-02-25', cents: 0 },
      { day: '2027-02-26', cents: 1500 },
      { day: '2027-02-27', cents: 700 },
    ],
    before: 300,
    after: 200,
  });
});
