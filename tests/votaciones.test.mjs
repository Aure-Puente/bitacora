import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pollClosedMessages, pollOpenedMessages } from '../src/utils/notifications.js';

const trip = { id: 't1', name: 'Mendoza' };
const membersById = {
  ana: { displayName: 'Ana', pushTokens: ['A1'] },
  beto: { displayName: 'Beto', pushTokens: ['B1', 'B2'] },
  caro: { displayName: 'Caro', pushTokens: ['C1'] },
  zoe: { displayName: 'Zoe', pushTokens: ['Z1'], leftAt: new Date() }, // salió del viaje
};
const options = [
  { id: 'o1', text: 'Centro' },
  { id: 'o2', text: 'Boliche' },
];

test('votación nueva: avisa a todos menos a quien la creó (y a quien salió)', () => {
  const msgs = pollOpenedMessages({ trip, poll: { question: '¿Dónde salimos?' }, pollId: 'p1', authorId: 'ana', membersById });
  assert.deepEqual(msgs.map((m) => m.to).sort(), ['B1', 'B2', 'C1']);
  assert.equal(msgs[0].title, 'Mendoza · Votación');
  assert.equal(msgs[0].body, 'Ana abrió una votación: ¿Dónde salimos? Entrá a votar.');
  assert.deepEqual(msgs[0].data, { tripId: 't1', tab: 'Plan', seccion: 'votaciones', pollId: 'p1' });
});

test('votación cerrada: avisa el resultado', () => {
  const poll = (votes) => ({ id: 'p1', question: '¿Dónde salimos?', options, votes });
  const one = pollClosedMessages({ trip, poll: poll({ ana: 'o2', beto: 'o2', caro: 'o1' }), closerId: 'beto', membersById });
  assert.deepEqual(one.map((m) => m.to).sort(), ['A1', 'C1']);
  assert.equal(one[0].title, 'Mendoza · Votación cerrada');
  assert.equal(one[0].body, '¿Dónde salimos? Ganó "Boliche" con 2 votos.');
  const tie = pollClosedMessages({ trip, poll: poll({ ana: 'o1', beto: 'o2' }), closerId: 'ana', membersById });
  assert.equal(tie[0].body, '¿Dónde salimos? Empate entre "Centro" y "Boliche".');
  const none = pollClosedMessages({ trip, poll: poll({}), closerId: 'ana', membersById });
  assert.equal(none[0].body, '¿Dónde salimos? Nadie votó.');
});
