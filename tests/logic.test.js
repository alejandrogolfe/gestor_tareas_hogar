import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isoWeek, weekMonday, addWeeks, addDays, daysBetween, normalize,
  emptyState, migrate, applyOp, commitMessage,
} from '../js/logic.js';

test('isoWeek: semanas ISO, incluidos cambios de año', () => {
  assert.equal(isoWeek('2026-12-15'), '2026-W51');
  assert.equal(isoWeek('2026-12-14'), '2026-W51'); // lunes
  assert.equal(isoWeek('2026-12-20'), '2026-W51'); // domingo
  assert.equal(isoWeek('2027-01-01'), '2026-W53'); // 2026 tiene 53 semanas
  assert.equal(isoWeek('2027-01-04'), '2027-W01');
  assert.equal(isoWeek('2024-12-30'), '2025-W01');
  assert.equal(isoWeek('2021-01-03'), '2020-W53');
});

test('weekMonday y addWeeks', () => {
  assert.equal(weekMonday('2026-W51'), '2026-12-14');
  assert.equal(weekMonday('2026-W01'), '2025-12-29');
  assert.equal(addWeeks('2026-W52', 1), '2026-W53');
  assert.equal(addWeeks('2026-W53', 1), '2027-W01');
  assert.equal(addWeeks('2027-W01', -1), '2026-W53');
});

test('addDays y daysBetween cruzan meses y cambio de hora', () => {
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-03-01', '2026-04-01'), 31);
});

test('normalize ignora mayúsculas, acentos y espacios', () => {
  assert.equal(normalize('  Plátano   MADURO '), 'platano maduro');
  assert.equal(normalize('Leche'), normalize('léche'));
});

test('migrate completa campos que falten y conserva los existentes', () => {
  const s = migrate({ version: 1, members: { ana: 'Ana' } });
  assert.deepEqual(s.members, { ana: 'Ana' });
  assert.deepEqual(s.tasks, []);
  assert.equal(s.lastRollover, null);
});

test('join es idempotente y commitMessage es legible', () => {
  const s = emptyState();
  const op = { type: 'join', args: { login: 'ana', name: 'Ana' }, user: 'ana', ts: '' };
  applyOp(s, op);
  applyOp(s, { ...op, args: { login: 'ana', name: 'Otro' } });
  assert.deepEqual(s.members, { ana: 'Ana' });
  assert.equal(commitMessage([op]), 'ana: se une Ana');
});
