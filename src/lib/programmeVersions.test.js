import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgrammeVersion, describeProgrammeChange } from './programmeVersions.js';

const plan = [{ day: 1, exercises: [{ id: 'bench', name: 'Bench Press', sets: 3, repRange: '8–12' }] }];

test('creates an initial programme version with a reproducible snapshot', () => {
  const versions = createProgrammeVersion({ programme: plan, settings: { goal: 'hypertrophy' }, now: 1000 });
  assert.equal(versions.length, 1);
  assert.deepEqual(versions[0].programme, plan);
  assert.equal(versions[0].summary, 'Initial programme saved');
});

test('does not duplicate identical programme versions', () => {
  const first = createProgrammeVersion({ programme: plan, settings: { goal: 'hypertrophy' }, now: 1000 });
  const second = createProgrammeVersion({ programme: plan, settings: { goal: 'hypertrophy' }, existing: first, now: 2000 });
  assert.equal(second.length, 1);
});

test('describes exercise and volume changes', () => {
  const next = [{ day: 1, exercises: [{ id: 'row', name: 'Row', sets: 4 }] }];
  assert.match(describeProgrammeChange(next, plan), /exercises added/);
  assert.match(describeProgrammeChange(next, plan), /removed/);
  assert.match(describeProgrammeChange(next, plan), /weekly sets/);
});
