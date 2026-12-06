const test = require('node:test');
const assert = require('node:assert');
const { addNeed, needList } = require('../main/needs');

const now = Date.UTC(2026, 11, 6, 14, 50);
const M = 60e3;

test('posted needs replace by id and clear with done', () => {
  let l = addNeed([], { source: 'Claude', text: '1 thread waiting', id: 'claude' }, now);
  l = addNeed(l, { source: 'Claude', text: '2 threads waiting', id: 'claude' }, now);
  assert.equal(l.length, 1);
  assert.equal(l[0].text, '2 threads waiting');
  l = addNeed(l, { id: 'claude', done: true }, now);
  assert.equal(l.length, 0);
  assert.throws(() => addNeed([], { source: 'x' }, now));
});

test('need list orders by urgency and skips far-off events', () => {
  const s = {
    needs: addNeed([], { source: 'Claude', text: '2 threads waiting' }, now),
    calendar: { events: [{ title: 'Dentist', start: now + 40 * M, allDay: false }, { title: 'Gym', start: now + 3 * 60 * M }] },
    deck: { due: 4 },
    reminders: [{ title: 'Water the monstera', kind: 'plant', due: true }, { title: 'Fish', kind: 'pet', due: false }],
  };
  const l = needList(s, now);
  assert.deepEqual(l.map((x) => x.source), ['Claude', 'Calendar', 'Flight Deck', 'Plants']);
  assert.equal(l[1].text, 'Dentist in 40 min');
});

test('expired needs drop off', () => {
  const s = { needs: addNeed([], { source: 'Claude', text: 'hi', minutes: 5 }, now) };
  assert.equal(needList(s, now + 6 * M).length, 0);
});
