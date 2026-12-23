import test from 'node:test';
import assert from 'node:assert/strict';
import { optimiseWeeklyExerciseSelection } from './exerciseOptimiser.js';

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
