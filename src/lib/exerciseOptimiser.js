const MUSCLE_ALIASES = {
  chest: 'chest', pec: 'chest', pectoral: 'chest',
  back: 'back', lat: 'back', lats: 'back', trapezius: 'back', traps: 'back',
  shoulder: 'shoulders', shoulders: 'shoulders', deltoid: 'shoulders', delts: 'shoulders',
  quad: 'quads', quadriceps: 'quads',
  hamstring: 'hamstrings', hamstrings: 'hamstrings',
  glute: 'glutes', glutes: 'glutes',
  bicep: 'biceps', biceps: 'biceps',
  tricep: 'triceps', triceps: 'triceps',
  calf: 'calves', calves: 'calves',
  core: 'core', abs: 'core', abdominals: 'core',
  forearm: 'forearms', forearms: 'forearms',
};

const normaliseMuscle = (value = '') => {
  const key = String(value).toLowerCase().replace(/[^a-z]/g, '');
  return MUSCLE_ALIASES[key] || key || 'other';
};

const SECONDARY = {
  squat: { quads: 0.5, glutes: 0.5, core: 0.2 },
  hinge: { hamstrings: 0.6, glutes: 0.5, back: 0.15, core: 0.15 },
  h_push: { chest: 0.5, triceps: 0.35, shoulders: 0.25 },
  v_push: { shoulders: 0.5, triceps: 0.35, chest: 0.1 },
  h_pull: { back: 0.5, biceps: 0.3, shoulders: 0.15 },
  v_pull: { back: 0.5, biceps: 0.3 },
  core: { core: 0.5 },
};

const FOCUS_GROUPS = {
  full_body: ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes', 'core'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'],
  lower: ['quads', 'hamstrings', 'glutes', 'calves', 'core'],
  push: ['chest', 'shoulders', 'triceps'],
  pull: ['back', 'biceps', 'hamstrings'],
  posterior: ['hamstrings', 'glutes', 'back', 'biceps'],
  core_cond: ['core', 'quads', 'chest', 'back'],
};

const GOAL_MULTIPLIER = {
  hypertrophy: 1,
  strength: 0.85,
  fat_loss: 0.8,
  endurance: 0.9,
  athletic: 0.85,
  general: 0.75,
};

function exerciseExposure(exercise) {
  const primary = normaliseMuscle(exercise.muscle);
  const exposure = { [primary]: 1 };
  Object.entries(SECONDARY[exercise.pattern] || {}).forEach(([muscle, factor]) => {
    if (muscle !== primary) exposure[muscle] = Math.max(exposure[muscle] || 0, factor);
  });
  // Recognise common catalogue labels for compound exercises where the pattern
  // alone does not describe the full contribution.
  const name = String(exercise.name || '').toLowerCase();
  if (/bench|push.?up|dip|fly|pec/.test(name)) exposure.chest = Math.max(exposure.chest || 0, 1);
  if (/row|pulldown|pull.?up|chin.?up|face.?pull/.test(name)) exposure.back = Math.max(exposure.back || 0, 1);
  if (/squat|leg press|hack squat|lunge|split squat/.test(name)) exposure.quads = Math.max(exposure.quads || 0, 1);
  if (/deadlift|rdl|leg curl|good morning/.test(name)) exposure.hamstrings = Math.max(exposure.hamstrings || 0, 1);
  if (/lateral raise|overhead press|shoulder press|arnold press/.test(name)) exposure.shoulders = Math.max(exposure.shoulders || 0, 1);
  if (/curl/.test(name) && /bicep|hammer|preacher|ez.?bar|dumbbell curl/.test(name)) exposure.biceps = Math.max(exposure.biceps || 0, 1);
  if (/tricep|pushdown|skullcrusher|overhead extension/.test(name)) exposure.triceps = Math.max(exposure.triceps || 0, 1);
  return exposure;
}

function targetVolumes(goal, focus, days) {
  const groups = FOCUS_GROUPS[focus] || FOCUS_GROUPS.full_body;
  const multiplier = GOAL_MULTIPLIER[goal] || 0.85;
  const base = goal === 'strength' ? 8 : goal === 'general' || goal === 'fat_loss' ? 8 : 10;
  const weekly = {};
  groups.forEach((muscle) => {
    const emphasis = ['push', 'pull', 'posterior'].includes(focus) ? 1.35 : 1;
    weekly[muscle] = Math.round(base * multiplier * emphasis * (days >= 5 ? 1.15 : 1));
  });
  return weekly;
}

function scoreCandidate(candidate, context) {
  const { volume, targets, dayIds, weekIds, dayPatterns, historyCounts, sets, goal } = context;
  const exposure = exerciseExposure(candidate);
  let score = 0;
  Object.entries(exposure).forEach(([muscle, factor]) => {
    const target = targets[muscle] || 0;
    if (!target) return;
    const current = volume[muscle] || 0;
    const deficit = Math.max(0, target - current);
    // Diminishing returns: prioritise underserved muscles without allowing one
    // exercise to dominate the objective after the target has been reached.
    score += factor * (deficit > 0 ? 8 + Math.min(8, deficit) : -4);
  });
  if (!weekIds.has(candidate.id)) score += 2.2;
  else score -= 2.5;
  if (!dayIds.has(candidate.id)) score += 1.2;
  else score -= 8;
  if ((dayPatterns[candidate.pattern] || 0) > 0) score -= 1.5;
  score -= (historyCounts[candidate.id] || 0) * 0.7;
  const fatiguePenalty = candidate.fatigue === 'high' ? 1.4 : candidate.fatigue === 'medium' ? 0.5 : 0;
  score -= fatiguePenalty * (goal === 'strength' ? 1.25 : 1);
  score -= Math.max(0, Number(candidate.mins) || 8) * 0.045;
  if (candidate.axial) score -= 0.25;
  // Prefer a candidate that fills a genuine primary-muscle gap over another
  // isolation movement when the week is already balanced.
  if ((volume[normaliseMuscle(candidate.muscle)] || 0) >= (targets[normaliseMuscle(candidate.muscle)] || 99)) score -= 2;
  return score;
}

/**
 * Deterministic greedy optimiser across all sessions. It honours equipment,
 * focus-region and user swap constraints, then scores each slot against the
 * remaining weekly muscle-volume deficits, movement-pattern variety, fatigue,
 * session time and recent exercise history. No network or AI dependency.
 */
export function optimiseWeeklyExerciseSelection({
  days, library, hasEquipment, swaps = {}, goal = 'hypertrophy',
  focus = 'full_body', sessionCap = 45, setsPerExercise = 3, history = [],
}) {
  const targets = targetVolumes(goal, focus, days.length);
  const historyCounts = {};
  history.slice(0, 8).forEach((session) => (session.exercises || []).forEach((item) => {
    historyCounts[item.id] = (historyCounts[item.id] || 0) + 1;
  }));
  const volume = {};
  const weekIds = new Set();
  const results = days.map((day) => ({ ...day, exercises: [], totalMins: 0 }));
  const slots = [];
  results.forEach((day, dayIndex) => {
    day.patterns.forEach((pattern, slotIndex) => slots.push({
      dayIndex, slotIndex, pattern, swapKey: day.swapPrefix + slotIndex,
      allowedRegions: day.allowedRegions,
    }));
  });

  slots.forEach((slot) => {
    const day = results[slot.dayIndex];
    const forced = swaps[slot.swapKey]
      ? library.find((item) => item.id === swaps[slot.swapKey])
      : null;
    const pool = library.filter((item) =>
      item.pattern === slot.pattern &&
      (!slot.allowedRegions || slot.allowedRegions.includes(item.region)) &&
      hasEquipment(item)
    );
    const validForced = forced && pool.some((item) => item.id === forced.id) ? forced : null;
    const candidates = validForced ? [validForced] : pool;
    if (!candidates.length) return;

    const isRecovery = day.isActiveRecovery;
    const sets = isRecovery ? 2 : setsPerExercise;
    const ranked = candidates.map((candidate) => {
      const exposure = exerciseExposure(candidate);
      const score = scoreCandidate(candidate, {
        volume, targets, dayIds: new Set(day.exercises.map((item) => item.id)),
        weekIds, dayPatterns: day.patternCounts || {},
        historyCounts, sets, goal,
      });
      return { candidate, exposure, score };
    }).sort((a, b) => b.score - a.score || a.candidate.id.localeCompare(b.candidate.id));

    const selected = ranked[0];
    if (!selected) return;
    const restNumbers = String(selected.candidate.rest || (goal === 'strength' ? '180s' : '90s')).match(/\\d+/g)?.map(Number) || [90];
    const restSeconds = restNumbers.reduce((sum, value) => sum + value, 0) / restNumbers.length;
    const minutes = Math.max(1, Math.ceil(sets * 1.25 + Math.max(0, sets - 1) * restSeconds / 60));
    if (day.totalMins + minutes > sessionCap && day.exercises.length >= 3) return;

    day.totalMins += minutes;
    day.exercises.push({
      slotKey: slot.swapKey,
      ...selected.candidate,
      sets,
      optimiserScore: Math.round(selected.score * 100) / 100,
    });
    day.patternCounts = day.patternCounts || {};
    day.patternCounts[slot.pattern] = (day.patternCounts[slot.pattern] || 0) + 1;
    weekIds.add(selected.candidate.id);
    Object.entries(selected.exposure).forEach(([muscle, factor]) => {
      volume[muscle] = (volume[muscle] || 0) + factor * sets;
    });
  });

  return results.map(({ patterns, swapPrefix, isActiveRecovery, patternCounts, ...day }) => day);
}

export { exerciseExposure, targetVolumes };
