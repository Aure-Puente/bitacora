import assert from 'node:assert/strict';
import { test } from 'node:test';

import { leaveBlockers, nextOwner } from '../src/utils/leave.js';

const memberIds = ['ana', 'beto', 'caro'];

test('sin gastos ni cuotas se puede salir', () => {
  const r = leaveBlockers({ uid: 'beto', memberIds, expenses: [], settlements: [] });
  assert.deepEqual(r, { balanceCents: 0, pendingPlans: [], blocked: false });
});

test('con saldo pendiente no se puede salir', () => {
  const expenses = [{ amount: 300, paidBy: 'ana', splitBetween: memberIds }];
  const r = leaveBlockers({ uid: 'beto', memberIds, expenses, settlements: [] });
  assert.equal(r.balanceCents, -10000);
  assert.equal(r.blocked, true);
  // quien pagó también queda bloqueado: le deben
  assert.equal(leaveBlockers({ uid: 'ana', memberIds, expenses, settlements: [] }).balanceCents, 20000);
});

test('saldado con pagos, se puede salir', () => {
  const expenses = [{ amount: 300, paidBy: 'ana', splitBetween: memberIds }];
  const settlements = [{ from: 'beto', to: 'ana', amount: 100 }];
  const r = leaveBlockers({ uid: 'beto', memberIds, expenses, settlements });
  assert.equal(r.balanceCents, 0);
  assert.equal(r.blocked, false);
});

test('cuotas sin terminar bloquean al deudor y a quien cobra', () => {
  const plans = [{ id: 'p', title: 'Vuelos', creditorId: 'ana', installments: 3, debtors: [{ uid: 'beto' }, { uid: 'caro' }] }];
  const payments = {
    p: [
      { debtorId: 'beto', status: 'confirmed' },
      { debtorId: 'beto', status: 'confirmed' },
      { debtorId: 'beto', status: 'confirmed' },
      { debtorId: 'caro', status: 'confirmed' },
      { debtorId: 'caro', status: 'pending' },
    ],
  };
  const base = { memberIds, expenses: [], settlements: [], plans, payments };
  assert.deepEqual(leaveBlockers({ ...base, uid: 'beto' }).pendingPlans, []); // terminó las suyas
  assert.deepEqual(leaveBlockers({ ...base, uid: 'caro' }).pendingPlans, [{ title: 'Vuelos', role: 'debtor' }]);
  assert.deepEqual(leaveBlockers({ ...base, uid: 'ana' }).pendingPlans, [{ title: 'Vuelos', role: 'creditor' }]);
});

test('quién organiza después de salir', () => {
  const trip = { ownerId: 'ana', memberIds: ['ana', 'beto', 'caro'] };
  assert.equal(nextOwner(trip, 'beto'), 'ana'); // no cambia
  assert.equal(nextOwner(trip, 'ana'), 'beto'); // pasa al que se sumó primero
  assert.equal(nextOwner({ ownerId: 'ana', memberIds: ['ana'] }, 'ana'), null); // último
});
