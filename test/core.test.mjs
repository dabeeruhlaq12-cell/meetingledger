import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { parseDue, extract, byPerson, recap, nudge } from '../lib/core.js';
const M = '2026-03-11'; // a Wednesday
test('relative due dates', () => {
  assert.equal(parseDue('by Friday', M).date, '2026-03-13'); assert.equal(parseDue('next Tuesday', M).date, '2026-03-24');
  assert.equal(parseDue('by Wednesday', M).date, '2026-03-18'); assert.equal(parseDue('tomorrow', M).date, '2026-03-12');
  assert.equal(parseDue('by EOD', M).date, M); assert.equal(parseDue('end of month', M).date, '2026-03-31');
  assert.equal(parseDue('in 2 weeks', M).date, '2026-03-25'); assert.equal(parseDue('by end of week', M).date, '2026-03-13');
  assert.equal(parseDue('next week', M).date, '2026-03-20'); assert.equal(parseDue('by 5th', M).date, '2026-04-05');
  assert.equal(parseDue('on Jan 4', M).date, '2027-01-04'); assert.equal(parseDue('by 20 March', M).date, '2026-03-20');
  assert.equal(parseDue('no date here', M), null);
});
const items = extract(readFileSync(new URL('../samples/notes.txt', import.meta.url), 'utf8'), M);
const get = re => items.find(c => re.test(c.task));
test('first-person promises belong to the speaker', () => {
  const c = get(/chase them/i); assert.equal(c.owner, 'Arjun'); assert.equal(c.due, '2026-03-13');
  assert.equal(get(/updated layout/i).owner, 'Meera'); assert.equal(get(/updated layout/i).due, '2026-03-12');
});
test('"Name to …" and "Name will …"', () => {
  const c = get(/server credentials/i); assert.equal(c.owner, 'Meera'); assert.equal(c.due, M);
  assert.equal(get(/incident runbook/i).owner, 'Sam'); assert.equal(get(/incident runbook/i).due, '2026-03-25');
});
test('action-item lists and team items', () => {
  assert.equal(get(/venue walkthrough/i).owner, 'Priya'); assert.equal(get(/venue walkthrough/i).due, '2026-03-24');
  assert.equal(get(/risk register/i).owner, 'Arjun'); assert.equal(get(/finalise the budget/i).owner, 'Team');
});
test('opinions and questions are not commitments', () => {
  assert.ok(!items.some(c => /logistics cost/.test(c.task))); assert.ok(!items.some(c => /where are we/i.test(c.task)));
});
test('grouping, recap and nudge', () => {
  items.forEach(c => c.done = false); const g = byPerson(items, '2026-03-20');
  assert.ok(g[0].overdue >= 1); assert.match(recap({ title: 'Ops sync', date: M }, items), /Arjun:\n {2}- /);
  assert.match(nudge('Arjun', items, '2026-03-20'), /was due 2026-03-13/);
});
test('task text drops the due phrase and trailing caveats', () => {
  assert.equal(get(/updated layout/i).task, 'Share the updated layout'); assert.equal(get(/runbook/i).task, 'Draft the incident runbook');
  assert.equal(get(/staging server/i).task, 'Set up the staging server'); assert.equal(get(/venue/i).task, 'Book the venue walkthrough');
});
