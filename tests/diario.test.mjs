import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  audioPath,
  diaryPhotoIds,
  MAX_VIDEO_SECONDS,
  videoPaths,
  videoProblem,
  commentsByEntry,
  entryTime,
  formatClip,
  groupByDay,
  hasContent,
  MAX_AUDIO_SECONDS,
  nextReaction,
  nowTime,
  reactionSummary,
  sortEntries,
} from '../src/utils/journal.js';
import { journalCommentMessages, journalEntryMessages } from '../src/utils/notifications.js';

const at = (h, m) => new Date(2027, 1, 26, h, m);
const days = ['2027-02-26', '2027-02-27', '2027-02-28'];

test('el camino ordena por día y hora (la elegida o la de carga)', () => {
  const entries = [
    { id: 'c', day: '2027-02-27', time: '09:00' },
    { id: 'b', day: '2027-02-26', time: null, createdAt: at(15, 30) },
    { id: 'a', day: '2027-02-26', time: '08:15' },
    { id: 'd', day: '2027-02-26', time: '20:00' },
  ];
  assert.deepEqual(sortEntries(entries).map((e) => e.id), ['a', 'b', 'd', 'c']);
});

test('una entrada recién enviada (sin fecha del servidor) va al final de su día', () => {
  const entries = [
    { id: 'nueva', day: '2027-02-26', time: null, createdAt: null },
    { id: 'vieja', day: '2027-02-26', time: '23:00' },
  ];
  assert.deepEqual(sortEntries(entries).map((e) => e.id), ['vieja', 'nueva']);
});

test('agrupa por día con el número de día del viaje', () => {
  const groups = groupByDay(
    [
      { id: 'a', day: '2027-02-27', time: '10:00' },
      { id: 'b', day: '2027-02-26', time: '10:00' },
      { id: 'c', day: '2027-02-27', time: '09:00' },
      { id: 'x', day: '2027-03-10', time: '09:00' },
    ],
    days
  );
  assert.deepEqual(
    groups.map((g) => [g.day, g.number, g.entries.map((e) => e.id)]),
    [
      ['2027-02-26', 1, ['b']],
      ['2027-02-27', 2, ['c', 'a']],
      ['2027-03-10', null, ['x']],
    ]
  );
});

test('reacciones: cuenta y marca la mía', () => {
  const entry = { reactions: { ana: 'like', beto: 'like', caro: 'dislike' } };
  assert.deepEqual(reactionSummary(entry, 'caro'), { likes: 2, dislikes: 1, mine: 'dislike' });
  assert.deepEqual(reactionSummary({}, 'ana'), { likes: 0, dislikes: 0, mine: null });
});

test('tocar la misma reacción la saca; la otra la cambia', () => {
  assert.equal(nextReaction(null, 'like'), 'like');
  assert.equal(nextReaction('like', 'like'), null);
  assert.equal(nextReaction('like', 'dislike'), 'dislike');
});

test('comentarios por entrada, en orden', () => {
  const out = commentsByEntry([
    { id: '2', entryId: 'a', createdAt: at(10, 5) },
    { id: '1', entryId: 'a', createdAt: at(10, 0) },
    { id: '3', entryId: 'b', createdAt: at(9, 0) },
    { id: '4', entryId: 'a', createdAt: null }, // enviándose
  ]);
  assert.deepEqual(out.a.map((c) => c.id), ['1', '2', '4']);
  assert.deepEqual(out.b.map((c) => c.id), ['3']);
});

test('hora de la entrada y hora actual', () => {
  assert.equal(entryTime({ time: '08:05' }), '08:05 hs');
  assert.equal(entryTime({ time: null, createdAt: at(7, 9) }), '07:09 hs');
  assert.equal(entryTime({ time: null, createdAt: null }), 'Recién');
  assert.equal(nowTime(at(9, 4)), '09:04');
});

const trip = { id: 't1', name: 'Mendoza' };
const membersById = {
  ana: { displayName: 'Ana', pushTokens: ['A1'] },
  beto: { displayName: 'Beto', pushTokens: ['B1', 'B2'] },
  caro: { displayName: 'Caro', pushTokens: ['C1'] },
  dani: { displayName: 'Dani' }, // sin avisos
};

test('entrada nueva: avisa a todo el grupo menos a quien la escribió', () => {
  const msgs = journalEntryMessages({
    trip,
    entry: { place: 'Playa Brava', text: 'Ahora en la playa', photoFileId: null },
    entryId: 'e1',
    authorId: 'ana',
    membersById,
  });
  assert.deepEqual(msgs.map((m) => m.to).sort(), ['B1', 'B2', 'C1']);
  assert.equal(msgs[0].title, 'Mendoza · Diario');
  assert.equal(msgs[0].body, 'Ana escribió una nueva entrada en el diario desde Playa Brava: Ahora en la playa');
  assert.deepEqual(msgs[0].data, { tripId: 't1', seccion: 'diario', entryId: 'e1' });
});

test('entrada sin texto (solo foto o solo audio)', () => {
  const [m] = journalEntryMessages({ trip, entry: { text: '', photoFileId: 'f' }, entryId: 'e', authorId: 'beto', membersById });
  assert.equal(m.body, 'Beto escribió una nueva entrada en el diario. Entrá a verla.');
  const [n] = journalEntryMessages({ trip, entry: { text: '', audioPath: 'x', place: 'Bar' }, entryId: 'e', authorId: 'beto', membersById });
  assert.equal(n.body, 'Beto escribió una nueva entrada en el diario desde Bar. Entrá a verla.');
});

test('comentario: al autor de la entrada y a quienes ya comentaron, menos quien comenta', () => {
  const entry = { id: 'e1', authorId: 'ana' };
  const comments = [{ authorId: 'beto' }, { authorId: 'caro' }, { authorId: 'beto' }];
  const msgs = journalCommentMessages({ trip, entry, comments, commenterId: 'caro', text: '¡Qué lindo!', membersById });
  assert.deepEqual(msgs.map((m) => m.to).sort(), ['A1', 'B1', 'B2']);
  assert.equal(msgs.find((m) => m.to === 'A1').body, 'Caro comentó tu entrada: ¡Qué lindo!');
  assert.equal(msgs.find((m) => m.to === 'B1').body, 'Caro comentó una entrada: ¡Qué lindo!');
  // El autor comentando su propia entrada no se avisa a sí mismo.
  const own = journalCommentMessages({ trip, entry, comments: [], commenterId: 'ana', text: 'Gracias', membersById });
  assert.equal(own.length, 0);
});

test('comentarios largos se recortan en el aviso', () => {
  const [m] = journalCommentMessages({
    trip,
    entry: { id: 'e', authorId: 'ana' },
    comments: [],
    commenterId: 'beto',
    text: 'x'.repeat(200),
    membersById,
  });
  assert.ok(m.body.endsWith('…'));
  assert.ok(m.body.length < 130);
});

test('audio: duración corta, contenido mínimo y ruta en Storage', () => {
  assert.equal(formatClip(12400), '0:12');
  assert.equal(formatClip(15000), '0:15');
  assert.equal(formatClip(0), '0:00');
  assert.equal(formatClip(65000), '1:05');
  assert.equal(hasContent({ text: '  ' }), false);
  assert.equal(hasContent({ audio: 'a' }), true);
  assert.equal(hasContent({ photo: 'p' }), true);
  assert.equal(hasContent({ text: 'hola' }), true);
  assert.equal(audioPath('t1', 'u1', 'abc'), 'trips/t1/group/u1/abc.m4a');
  assert.equal(MAX_AUDIO_SECONDS, 15);
});

test('video: límites y rutas', () => {
  assert.equal(MAX_VIDEO_SECONDS, 10);
  assert.equal(videoProblem({ duration: 9800, size: 8e6, contentType: 'video/mp4' }), null);
  assert.equal(videoProblem({ duration: 10900, size: 8e6, contentType: 'video/mp4' }), null);
  assert.match(videoProblem({ duration: 14000, size: 8e6, contentType: 'video/mp4' }), /más de 10 segundos/);
  assert.match(videoProblem({ duration: 9000, size: 60 * 1024 * 1024, contentType: 'video/mp4' }), /60 MB/);
  assert.match(videoProblem({ duration: 9000, size: 1e6, contentType: 'video/3gpp' }), /formato/);
  assert.deepEqual(videoPaths('t1', 'u1', 'v1'), { path: 'trips/t1/group/u1/v1.mp4', thumbPath: 'trips/t1/group/u1/v1_poster.jpg' });
  assert.equal(hasContent({ video: { path: 'x' } }), true);
});

test('las fotos del diario no van al álbum', () => {
  const ids = diaryPhotoIds([{ photoFileId: 'a' }, { photoFileId: null }, {}]);
  assert.deepEqual([...ids], ['a']);
});

test('recorrido del diario: partes del día y posiciones', async () => {
  const { dayPart, partChanges, routeLayout, ROUTE } = await import('../src/utils/route.js');
  assert.equal(dayPart('03:10'), 'madrugada');
  assert.equal(dayPart('06:00'), 'manana');
  assert.equal(dayPart('12:30'), 'tarde');
  assert.equal(dayPart('19:00'), 'noche');
  assert.equal(dayPart(null), null);

  const groups = [
    { day: '2027-01-02', number: 1, entries: [{ id: 'a', time: '08:33' }, { id: 'b', time: '09:10' }] },
    { day: '2027-01-03', number: 2, entries: [{ id: 'c', time: '21:00' }] },
  ];
  const r = routeLayout(groups, 400, (e) => e.time);
  assert.deepEqual(r.items.map((i) => i.type), ['start', 'day', 'stop', 'stop', 'day', 'stop', 'end']);
  assert.equal(r.height, ROUTE.start + ROUTE.day * 2 + ROUTE.stop * 3 + ROUTE.end);
  // Las paradas se alternan a los costados del camino.
  const stops = r.items.filter((i) => i.type === 'stop');
  assert.deepEqual(stops.map((s) => s.side), ['left', 'right', 'left']);
  assert.deepEqual(stops.map((s) => s.part), ['manana', 'manana', 'noche']);
  assert.ok(stops[0].x < 200 && stops[1].x > 200);
  // Franjas sin huecos de arriba a abajo.
  r.bands.forEach((b, i) => {
    if (i) assert.equal(b.top, r.bands[i - 1].bottom);
  });
  assert.equal(r.bands[r.bands.length - 1].bottom, r.height);
  assert.ok(r.path.startsWith(`M200 ${ROUTE.start / 2}`));
  // El cartel de la parte del día aparece al empezar una nueva o un día nuevo.
  assert.deepEqual([...partChanges(r.items)], [2, 5]);
});

test('recorrido: días completos, lo que falta y el destino prolijo', async () => {
  const { routeDays, routeLayout, titleCase, tripFinished } = await import('../src/utils/route.js');
  assert.equal(titleCase('mar del plata'), 'Mar del Plata');
  assert.equal(titleCase('  san carlos de bariloche '), 'San Carlos de Bariloche');
  assert.equal(titleCase('CABA'), 'CABA');

  const trip = ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'];
  const groups = [{ day: '2027-01-02', number: 1, entries: [{ id: 'a', time: '10:00' }] }];
  const days = routeDays(groups, trip, '2027-01-03');
  // Los días que faltan (y están vacíos) no aparecen: el camino crece con lo que pasa.
  assert.deepEqual(days.map((d) => [d.number, d.entries.length, d.status]), [
    [1, 1, 'past'],
    [2, 0, 'today'],
  ]);
  const r = routeLayout(days, 400, (e) => e.time);
  assert.equal(r.future, null);
  assert.equal(r.reached, r.items.length - 1);
  // Un día futuro que ya tiene un momento sí aparece.
  const ahead = routeDays([...groups, { day: '2027-01-05', number: 4, entries: [{ id: 'z', time: '09:00' }] }], trip, '2027-01-03');
  assert.deepEqual(ahead.map((d) => d.number), [1, 2, 4]);
  assert.equal(tripFinished(trip, '2027-01-03'), false);
  assert.equal(tripFinished(trip, '2027-01-06'), true);

  // Viaje terminado: todo recorrido, sin tramo pendiente.
  const done = routeLayout(routeDays(groups, trip, '2027-02-01'), 400, (e) => e.time);
  assert.equal(done.future, null);
  assert.equal(done.reached, done.items.length - 1);
});
