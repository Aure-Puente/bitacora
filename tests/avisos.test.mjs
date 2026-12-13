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
import { palettes } from '../src/theme/colors.js';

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
  assert.equal(out[0].title, 'Mendoza');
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
    palette: palettes.light,
    generatedAt: new Date(2027, 2, 4),
  });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('$ 27.110'));
  assert.ok(html.includes('Ana &lt;script&gt;</span> <span class="muted">le paga a</span> <span class="strong">Beto'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('Cena &amp; vino'));
  assert.ok(html.includes('(US$ 20)'));
  assert.ok(html.includes('Debe $ 13.455'));
  assert.ok(html.includes('<svg'));
});

import {
  activityAddedMessages,
  activityReminders,
  albumMessages,
  countdownReminders,
  expenseDeletedMessages,
  expenseEditedMessages,
  memberJoinedMessages,
  memberLeftMessages,
  packingReminder,
  planTripReminders,
  settlementMessages,
  taskAssignedMessages,
  tripDatesMessages,
} from '../src/utils/notifications.js';

const mutedBeto = { ...membersById, beto: { ...membersById.beto, mutedTopics: ['gastos'] } };

test('temas apagados: no le llega a quien apagó ese tema', () => {
  const expense = { description: 'Cena', amount: 90, paidBy: 'ana', splitBetween: ['ana', 'beto', 'dani'] };
  const out = expenseMessages({ trip, expense, expenseId: 'e1', authorId: 'ana', membersById: mutedBeto, currency: 'ARS' });
  assert.deepEqual(out.map((m) => m.to), ['D1']);
  // Otro tema sí le llega
  assert.deepEqual(albumMessages({ trip, count: 2, authorId: 'ana', membersById: mutedBeto }).map((m) => m.to), ['B1', 'D1']);
});

test('gasto editado y borrado: a quienes participaban o participan', () => {
  const before = { description: 'Cena', amount: 90, paidBy: 'ana', splitBetween: ['ana', 'beto', 'dani'] };
  const after = { description: 'Cena', amount: 60, paidBy: 'ana', splitBetween: ['ana', 'beto'] };
  const out = expenseEditedMessages({ trip, before, after, expenseId: 'e1', authorId: 'ana', membersById, currency: 'ARS' });
  assert.deepEqual(out.map((m) => m.to), ['B1', 'D1']);
  assert.equal(out[0].body, 'Ana editó "Cena": $ 60 · te toca $ 30');
  assert.equal(out[1].body, 'Ana editó "Cena": $ 60 · ya no participás');
  const del = expenseDeletedMessages({ trip, expense: before, authorId: 'beto', membersById, currency: 'ARS' });
  assert.deepEqual(del.map((m) => m.to), ['A1', 'A2', 'D1']);
  assert.equal(del[0].body, 'Beto borró el gasto "Cena" ($ 90).');
});

test('pago registrado: a quien cobra (y a quien paga si lo registró otro)', () => {
  const own = settlementMessages({ trip, from: 'beto', to: 'ana', amountCents: 500000, authorId: 'beto', membersById, currency: 'ARS' });
  assert.deepEqual(own.map((m) => m.to), ['A1', 'A2']);
  assert.equal(own[0].body, 'Beto marcó que te pagó $ 5.000.');
  const third = settlementMessages({ trip, from: 'beto', to: 'ana', amountCents: 500000, authorId: 'dani', membersById, currency: 'ARS' });
  assert.deepEqual(third.map((m) => m.body), [
    'Dani registró que Beto te pagó $ 5.000.',
    'Dani registró que Beto te pagó $ 5.000.',
    'Dani registró que le pagaste $ 5.000 a Ana.',
  ]);
});

test('tarea: solo a los encargados nuevos, menos quien la guardó', () => {
  const out = taskAssignedMessages({ trip, title: 'Comprar protector', before: ['beto'], after: ['beto', 'dani', 'ana'], authorId: 'ana', membersById });
  assert.deepEqual(out.map((m) => m.to), ['D1']);
  assert.equal(out[0].body, 'Ana te asignó una tarea: Comprar protector');
  assert.equal(out[0].data.seccion, 'tareas');
});

test('itinerario, fechas, álbum y quién se suma o se va', () => {
  const act = activityAddedMessages({ trip, activity: { title: 'Bodega', day: '2027-02-27', time: '10:00' }, authorId: 'ana', membersById });
  assert.deepEqual(act.map((m) => m.to), ['B1', 'D1']);
  assert.match(act[0].body, /^Ana sumó al itinerario: Bodega · .+ 10:00$/);
  const same = tripDatesMessages({ trip, before: trip, after: { departureAt: trip.departureAt, returnAt: trip.returnAt }, authorId: 'ana', membersById });
  assert.equal(same.length, 0);
  const moved = tripDatesMessages({ trip, before: trip, after: { departureAt: new Date(2027, 1, 27, 8, 0), returnAt: trip.returnAt }, authorId: 'ana', membersById });
  assert.equal(moved.length, 2);
  assert.match(moved[0].body, /^Ana cambió las fechas: salen el 27 feb.* a las 08:00/);
  assert.equal(albumMessages({ trip, count: 12, authorId: 'ana', membersById })[0].body, 'Ana subió 12 fotos al álbum.');
  assert.equal(albumMessages({ trip, count: 1, authorId: 'ana', membersById })[0].body, 'Ana subió una foto al álbum.');
  assert.equal(albumMessages({ trip, count: 0, authorId: 'ana', membersById }).length, 0);
  assert.equal(memberJoinedMessages({ trip, uid: 'dani', name: 'Dani', membersById })[0].body, 'Dani se sumó al viaje.');
  assert.deepEqual(memberLeftMessages({ trip, uid: 'dani', membersById }).map((m) => m.to), ['A1', 'A2', 'B1']);
});

test('cuenta regresiva: semana, día antes y 3 horas antes; solo las que no pasaron', () => {
  const t = { id: 't1', name: 'Mendoza', departureAt: new Date(2027, 1, 26, 8, 0) };
  const all = countdownReminders({ trip: t, transport: { id: 'auto', label: 'Auto' }, now: new Date(2027, 0, 1) });
  assert.deepEqual(all.map((r) => r.id), ['viaje-t1-cuenta-semana', 'viaje-t1-cuenta-manana', 'viaje-t1-cuenta-hoy']);
  assert.equal(all[1].body, 'Mañana salen en auto a las 08:00. ¡Último repaso del equipaje!');
  assert.equal(all[2].date.getHours(), 5);
  const late = countdownReminders({ trip: t, transport: null, now: new Date(2027, 1, 25, 21, 0) });
  assert.deepEqual(late.map((r) => r.id), ['viaje-t1-cuenta-hoy']);
  assert.equal(late[0].body, 'Hoy salen a las 08:00. ¡Buen viaje!');
});

test('actividades: una hora antes, sin las hechas ni las sin hora', () => {
  const t = { id: 't1', name: 'Mendoza' };
  const activities = [
    { id: 'a1', title: 'Bodega', day: '2027-02-27', time: '10:30', place: 'Luján' },
    { id: 'a2', title: 'Cena', day: '2027-02-27', time: '21:00', status: 'hecho' },
    { id: 'a3', title: 'Idea suelta', day: null, time: null },
    { id: 'a4', title: 'Ya pasó', day: '2027-01-01', time: '10:00' },
  ];
  const out = activityReminders({ trip: t, activities, now: new Date(2027, 1, 1) });
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'viaje-t1-actividad-a1');
  assert.equal(out[0].title, 'En 1 hora: Bodega');
  assert.equal(out[0].body, '10:30 hs · Luján');
  assert.equal(out[0].date.getHours(), 9);
  assert.equal(out[0].date.getMinutes(), 30);
});

test('equipaje: el día anterior si me quedan cosas (mías y compartidas)', () => {
  const t = { id: 't1', name: 'Mendoza', departureAt: new Date(2027, 1, 26, 8, 0) };
  const items = [
    { scope: 'shared', done: false },
    { scope: 'personal', ownerId: 'ana', done: false },
    { scope: 'personal', ownerId: 'beto', done: false },
    { scope: 'personal', ownerId: 'ana', done: true },
  ];
  const out = packingReminder({ trip: t, items, uid: 'ana', now: new Date(2027, 1, 1) });
  assert.equal(out[0].body, 'Mañana salen y te quedan 2 cosas sin tildar.');
  assert.equal(out[0].date.getDate(), 25);
  assert.equal(packingReminder({ trip: t, items: [], uid: 'ana', now: new Date(2027, 1, 1) }).length, 0);
});

test('recordatorios del viaje: cancela solo los de ese viaje que ya no van', () => {
  const { cancel } = planTripReminders('t1', [{ id: 'viaje-t1-cuenta-hoy' }], ['viaje-t1-cuenta-hoy', 'viaje-t1-actividad-x', 'viaje-t2-equipaje', 'cuota-t1-p1']);
  assert.deepEqual(cancel, ['viaje-t1-actividad-x']);
});
