import test from 'node:test';
import assert from 'node:assert/strict';
import { validateExerciseLibrary, getExerciseLibrarySummary } from './exerciseLibraryQuality.js';

const valid = { id: 'bench', name: 'Bench Press', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Barbell'], mins: 8, fatigue: 'high', videoSlug: 'bench-press', videoCues: ['Set feet', 'Lower with control'] };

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
  assert.ok(['invalid-pattern', 'invalid-region', 'missing-muscle'].every((code) => issues.some((issue) => issue.code === code && issue.severity === 'error')));
});

test('summary exposes counts and actionable issues', () => {
  const summary = getExerciseLibrarySummary([valid, { ...valid, id: 'bad', name: '' }]);
  assert.equal(summary.total, 2);
  assert.equal(summary.errors, 1);
  assert.ok(summary.issues.some((issue) => issue.code === 'missing-name' && issue.severity === 'error'));
});

test('reports missing demonstration videos as warnings, not structural errors', () => {
  const summary = getExerciseLibrarySummary([{ ...valid, videoSlug: null, videoCues: [] }]);
  assert.equal(summary.errors, 0);
  assert.equal(summary.warnings, 2);
});
