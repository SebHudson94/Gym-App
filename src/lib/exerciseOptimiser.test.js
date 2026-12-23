import test from 'node:test';
import assert from 'node:assert/strict';
import { optimiseWeeklyExerciseSelection, exerciseExposure, targetVolumes, analyseTrainingPerformance } from './exerciseOptimiser.js';

const library = [
  { id: 'bench_a', name: 'Barbell Bench Press', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Barbell'], mins: 8, fatigue: 'high' },
  { id: 'bench_b', name: 'Dumbbell Bench Press', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Dumbbells'], mins: 7, fatigue: 'medium' },
  { id: 'push_triceps', name: 'Close Grip Bench Press', pattern: 'h_push', region: 'upper', muscle: 'Triceps', eq: ['Barbell'], mins: 7, fatigue: 'medium' },
  { id: 'row_a', name: 'Seated Cable Row', pattern: 'h_pull', region: 'upper', muscle: 'Back', eq: ['Cable Stack'], mins: 7, fatigue: 'low' },
  { id: 'row_b', name: 'Dumbbell Row', pattern: 'h_pull', region: 'upper', muscle: 'Back', eq: ['Dumbbells'], mins: 7, fatigue: 'low' },
];

const days = [
  { day: 1, patterns: ['h_push', 'h_pull'], allowedRegions: ['upper'], swapPrefix: 'upper-0-' },
  { day: 2, patterns: ['h_push', 'h_pull'], allowedRegions: ['upper'], swapPrefix: 'upper-1-' },
];

const run = (options = {}) => optimiseWeeklyExerciseSelection({
  days, library, hasEquipment: (exercise) => exercise.eq.every((item) => (options.equipment || ['Barbell', 'Dumbbells', 'Cable Stack']).includes(item)),
  goal: 'hypertrophy', focus: 'upper', sessionCap: 45, setsPerExercise: 3, history: [], ...options,
});

test('selection is deterministic for identical inputs', () => {
  assert.deepEqual(run(), run());
});

test('never selects an exercise requiring unavailable equipment', () => {
  const result = run({ equipment: ['Dumbbells'] });
  assert.ok(result.flatMap((day) => day.exercises).every((exercise) => exercise.eq.every((item) => item === 'Dumbbells')));
});

test('honours a valid user-selected slot substitution', () => {
  const result = run({ swaps: { 'upper-0-0': 'push_triceps' } });
  assert.equal(result[0].exercises[0].id, 'push_triceps');
});

test('keeps exercises within the requested region and movement pattern', () => {
  const result = run();
  result.forEach((day, index) => {
    day.exercises.forEach((exercise) => {
      assert.equal(exercise.region, 'upper');
      assert.ok(days[index].patterns.includes(exercise.pattern));
    });
  });
});

test('respects session time cap unless fewer than three exercises would remain', () => {
  const result = optimiseWeeklyExerciseSelection({
    days: [{ day: 1, patterns: ['h_push', 'h_pull', 'h_push', 'h_pull'], allowedRegions: ['upper'], swapPrefix: 'x-' }],
    library: library.map((item) => ({ ...item, mins: 8 })),
    hasEquipment: () => true, goal: 'hypertrophy', focus: 'upper', sessionCap: 8, setsPerExercise: 3,
  });
  assert.ok(result[0].exercises.length <= 3);
});

const historyFor = (loads, reps = 10) => loads.map((weight, index) => ({
  id: index + 1,
  date: new Date(Date.UTC(2026, 0, 1 + index * 7)).toISOString(),
  exercises: [{
    id: 'bench_a', name: 'Barbell Bench Press', muscle: 'Chest', performanceDataVersion: 2,
    setDetails: [{ weight, reps, warmup: false }],
  }],
}));

test('fractional volume credits primary muscles fully and secondary movers by half sets', () => {
  const exposure = exerciseExposure({ pattern: 'h_push', muscle: 'Chest', name: 'Bench Press' });
  assert.equal(exposure.chest, 1);
  assert.equal(exposure.triceps, 0.5);
  assert.equal(exposure.shoulders, 0.5);
});

test('hypertrophy targets centre on approximately ten weekly effective sets for major muscles', () => {
  const targets = targetVolumes('hypertrophy', 'upper', 3, [], library);
  assert.equal(targets.chest, 10);
  assert.equal(targets.back, 10);
  assert.equal(targets.biceps, 6);
});

test('strength targets are lower than hypertrophy targets', () => {
  const hypertrophy = targetVolumes('hypertrophy', 'full_body', 3, [], library);
  const strength = targetVolumes('strength', 'full_body', 3, [], library);
  assert.ok(strength.chest < hypertrophy.chest);
});

test('sustained regression reduces the affected muscle target by one set', () => {
  const history = historyFor([50, 47.5, 45]);
  const performance = analyseTrainingPerformance(history, library);
  assert.equal(performance.chest.status, 'regressing');
  assert.equal(targetVolumes('hypertrophy', 'upper', 3, history, library).chest, 9);
});

test('a sustained plateau over at least three weeks modestly increases the target', () => {
  const history = historyFor([50, 50, 50, 50]);
  const performance = analyseTrainingPerformance(history, library);
  assert.equal(performance.chest.status, 'plateau');
  assert.equal(targetVolumes('hypertrophy', 'upper', 3, history, library).chest, 11);
});

test('continued progress maintains the existing target rather than adding volume automatically', () => {
  const history = historyFor([45, 47.5, 50]);
  const performance = analyseTrainingPerformance(history, library);
  assert.equal(performance.chest.status, 'progressing');
  assert.equal(targetVolumes('hypertrophy', 'upper', 3, history, library).chest, 10);
});

test('warm-up-only and incomplete set records do not create a performance signal', () => {
  const history = historyFor([50, 50, 50]).map((session) => ({
    ...session,
    exercises: [{ ...session.exercises[0], setDetails: [{ weight: 50, reps: 10, warmup: true }] }],
  }));
  assert.deepEqual(analyseTrainingPerformance(history, library), {});
});
