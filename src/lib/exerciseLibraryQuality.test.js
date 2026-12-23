import test from 'node:test';
import assert from 'node:assert/strict';
import { validateExerciseLibrary, getExerciseLibrarySummary } from './exerciseLibraryQuality.js';

const valid = { id: 'bench', name: 'Bench Press', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Barbell'], mins: 8, fatigue: 'high' };

test('accepts a complete exercise definition', () => {
  assert.deepEqual(validateExerciseLibrary([valid]), []);
});

test('detects duplicate IDs and missing equipment', () => {
  const issues = validateExerciseLibrary([valid, { ...valid }, { ...valid, id: 'bad', eq: [] }]);
  assert.ok(issues.some((issue) => issue.code === 'duplicate-id'));
  assert.ok(issues.some((issue) => issue.code === 'invalid-equipment'));
});

test('detects invalid movement metadata', () => {
  const issues = validateExerciseLibrary([{ ...valid, pattern: 'press', region: 'arms', muscle: '' }]);
  assert.deepEqual(new Set(issues.map((issue) => issue.code)), new Set(['invalid-pattern', 'invalid-region', 'missing-muscle']));
});

test('summary exposes counts and actionable issues', () => {
  const summary = getExerciseLibrarySummary([valid, { ...valid, id: 'bad', name: '' }]);
  assert.equal(summary.total, 2);
  assert.equal(summary.errors, 1);
  assert.equal(summary.issues[0].code, 'missing-name');
});
