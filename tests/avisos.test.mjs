import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  chunkMessages,
  expenseMessages,
  paymentConfirmedMessages,
  paymentReportedMessages,
  planReminders,
  reminderFor,
} from '../src/utils/notifications.js';
import { escapeHtml, reportFileName, reportHtml } from '../src/utils/report.js';

const trip = { id: 't1', name: 'Mendoza', emoji: '🍇', departureAt: new Date(2027, 1, 26), returnAt: new Date(2027, 2, 3) };
const membersById = {
  ana: { displayName: 'Ana', pushTokens: ['A1', 'A2'] },
  beto: { displayName: 'Beto', pushTokens: ['B1'] },
  caro: { displayName: 'Caro' }, // sin avisos activados
  dani: { displayName: 'Dani', pushTokens: ['D1'] },
};

test('gasto nuevo: le avisa a quienes participan, con lo que le toca a cada uno', () => {
  const expense = { description: 'Cena', amount: 90, paidBy: 'ana', splitBetween: ['ana', 'beto', 'caro'] };
  const out = expenseMessages({ trip, expense, expenseId: 'e1', authorId: 'ana', membersById, currency: 'ARS' });
  assert.deepEqual(out.map((m) => m.to), ['B1']); // Ana lo cargó; Caro no tiene avisos; Dani no participa
  assert.equal(out[0].title, '🍇 Mendoza');
  assert.equal(out[0].body, 'Ana cargó "Cena": $ 90 · te toca $ 30');
  assert.deepEqual(out[0].data, { tripId: 't1', tab: 'Dinero', seccion: 'gastos', expenseId: 'e1' });
  assert.equal(out[0].channelId, 'avisos');

  // Lo cargó Beto pero pagó Ana: a Ana le llega en sus dos celulares
  const other = expenseMessages({ trip, expense, expenseId: 'e1', authorId: 'beto', membersById, currency: 'ARS' });
  assert.deepEqual(other.map((m) => m.to), ['A1', 'A2']);
  assert.equal(other[0].body, 'Beto cargó "Cena": $ 90 · lo pagaste vos · te toca $ 30');

  // Montos exactos: a quien le toca cero no le avisa (salvo que haya pagado)
  const exact = { ...expense, shares: { ana: 9000, beto: 0, dani: 0 }, splitBetween: ['ana', 'beto', 'dani'] };
  assert.deepEqual(
    expenseMessages({ trip, expense: exact, expenseId: 'e2', authorId: 'ana', membersById, currency: 'ARS' }),
    []
  );
});

test('cuotas: aviso a quien cobra y a quien pagó', () => {
  const plan = { id: 'p', title: 'Vuelos', creditorId: 'ana', installments: 12 };
  const reported = paymentReportedMessages({ trip, plan, debtorId: 'beto', amountCents: 2083334, membersById, currency: 'ARS' });
  assert.deepEqual(reported.map((m) => m.to), ['A1', 'A2']);
  assert.equal(reported[0].body, 'Beto avisó que pagó una cuota de "Vuelos" ($ 20.833,34). Confirmala en Cuotas.');
  const confirmed = paymentConfirmedMessages({ trip, plan, debtorId: 'beto', number: 3, membersById });
  assert.deepEqual(confirmed.map((m) => [m.to, m.body]), [['B1', 'Ana confirmó tu cuota 3/12 de "Vuelos".']]);
  assert.deepEqual(paymentConfirmedMessages({ trip, plan, debtorId: 'caro', number: 1, membersById }), []);
});

test('de a 100 por envío', () => {
  const many = Array.from({ length: 250 }, (_, i) => ({ to: String(i) }));
  assert.deepEqual(chunkMessages(many).map((c) => c.length), [100, 100, 50]);
  assert.deepEqual(chunkMessages([]), []);
});

test('recordatorio mensual de cuota', () => {
  const plan = { id: 'p', title: 'Vuelos', creditorId: 'ana', installments: 3, debtors: [{ uid: 'beto', owed: 100 }] };
  const base = { trip, plan, uid: 'beto', membersById, currency: 'ARS' };
  const first = reminderFor({ ...base, payments: [] });
  assert.equal(first.id, 'cuota-t1-p');
  assert.equal(first.day, 10); // día por defecto
  assert.equal(first.body, 'Te quedan 3 cuotas para Ana: $ 33,34. Restan $ 100.');
  const pays = [
    { debtorId: 'beto', status: 'confirmed' },
    { debtorId: 'beto', status: 'pending' },
    { debtorId: 'dani', status: 'confirmed' },
  ];
  const later = reminderFor({ ...base, plan: { ...plan, reminderDay: 5 }, payments: pays });
  assert.equal(later.day, 5);
  assert.equal(later.body, 'Te queda 1 cuota para Ana: $ 33,33. Restan $ 66,66.');
  assert.equal(reminderFor({ ...base, payments: [...pays, { debtorId: 'beto', status: 'pending' }] }), null);
  assert.equal(reminderFor({ ...base, uid: 'ana', payments: [] }), null); // quien cobra no recibe
});

test('recordatorios: solo toca los del viaje abierto', () => {
  const wanted = [{ id: 'cuota-t1-a' }];
  const scheduled = ['cuota-t1-a', 'cuota-t1-viejo', 'cuota-t2-x', 'otro'];
  assert.deepEqual(planReminders('t1', wanted, scheduled).cancel, ['cuota-t1-viejo']);
  assert.deepEqual(planReminders('t1', [], []).cancel, []);
});

test('resumen en PDF: datos y textos seguros', () => {
  assert.equal(escapeHtml('<b>"Ana" & Co\'</b>'), '&lt;b&gt;&quot;Ana&quot; &amp; Co&#39;&lt;/b&gt;');
  assert.equal(reportFileName({ name: 'Mendoza 2/27' }), 'Resumen Mendoza 2-27.pdf');
  const html = reportHtml({
    trip,
    members: [{ uid: 'ana', displayName: 'Ana <script>' }, { uid: 'beto', displayName: 'Beto' }],
    expenses: [
      { description: 'Cena & vino', amount: 100, paidBy: 'ana', splitBetween: ['ana', 'beto'], category: 'comida', date: new Date(2027, 1, 26) },
      { description: 'Entradas', amount: 27010, paidBy: 'beto', splitBetween: [], category: 'salidas', date: new Date(2027, 1, 27), currency: 'USD', originalAmount: 20 },
    ],
    balances: { ana: -1345500, beto: 1345500 },
    transfers: [{ from: 'ana', to: 'beto', amount: 1345500 }],
    currency: 'ARS',
    colors: { primary: '#000', ink: '#000', muted: '#666', line: '#ccc' },
    generatedAt: new Date(2027, 2, 4),
  });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('Total: $ 27.110'));
  assert.ok(html.includes('Ana &lt;script&gt; le paga a Beto'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('Cena &amp; vino'));
  assert.ok(html.includes('(US$ 20)'));
  assert.ok(html.includes('debe $ 13.455'));
});
