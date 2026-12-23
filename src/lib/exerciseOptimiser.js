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
  // Fractional set accounting: primary movers count as 1 set; meaningful
  // secondary movers generally count as 0.5. Stabilisation is weighted lower.
  squat: { glutes: 0.5, core: 0.25 },
  hinge: { glutes: 0.5, back: 0.25, core: 0.25 },
  h_push: { triceps: 0.5, shoulders: 0.5 },
  v_push: { triceps: 0.5, chest: 0.25 },
  h_pull: { biceps: 0.5, shoulders: 0.25 },
  v_pull: { biceps: 0.5 },
  core: {},
};

const FOCUS_TARGETS = {
  full_body: { chest: 10, back: 10, shoulders: 8, quads: 10, hamstrings: 10, glutes: 8, core: 6 },
  upper: { chest: 10, back: 10, shoulders: 8, biceps: 6, triceps: 6 },
  lower: { quads: 10, hamstrings: 10, glutes: 8, calves: 6, core: 6 },
  push: { chest: 10, shoulders: 8, triceps: 6 },
  pull: { back: 10, biceps: 8, hamstrings: 6 },
  posterior: { hamstrings: 10, glutes: 8, back: 8, biceps: 6 },
  core_cond: { core: 10, quads: 6, chest: 6, back: 6 },
};

// Practical weekly effective-set targets informed by the 2026 ACSM position
// stand: hypertrophy benefits from >=10 sets/week, with diminishing returns
// as volume approaches roughly 18-20. Other goals use lower starting targets.
const GOAL_VOLUME = {
  hypertrophy: { min: 8, target: 10, max: 16 },
  strength: { min: 4, target: 7, max: 12 },
  fat_loss: { min: 6, target: 8, max: 12 },
  endurance: { min: 6, target: 8, max: 12 },
  athletic: { min: 4, target: 6, max: 10 },
  general: { min: 4, target: 6, max: 10 },
};

const normaliseDate = (value) => {
  const time = new Date(value || 0).getTime();
  return Number.isFinite(time) ? time : 0;
};

const estimatedOneRepMax = (sets = []) => {
  const values = sets.filter((set) => !set.warmup && Number(set.weight) > 0 && Number(set.reps) > 0)
    .map((set) => Number(set.weight) * (1 + Math.min(12, Number(set.reps)) / 30));
  return values.length ? Math.max(...values) : null;
};

/**
 * Derive conservative performance signals from completed working sets.
 * Uses the same exercise over time (never compares raw loads across exercises).
 * A plateau requires >=4 exposures over >=21 days; regression requires three
 * consecutive observations and a >=5% drop from first to latest.
 */
export function analyseTrainingPerformance(history = [], library = []) {
  const byExercise = new Map();
  const definitions = new Map(library.map((exercise) => [exercise.id, exercise]));
  history.forEach((session) => {
    const date = normaliseDate(session.date);
    (session.exercises || []).forEach((entry) => {
      const definition = definitions.get(entry.id) || entry;
      // Version 2 records contain completed working sets only. Older saved
      // backups included uncompleted input rows, so use their first logged set
      // as a conservative single observation rather than overcounting them.
      const sets = entry.performanceDataVersion >= 2 && Array.isArray(entry.setDetails)
        ? entry.setDetails
        : [{ weight: entry.weight, reps: entry.reps }];
      const e1rm = estimatedOneRepMax(sets);
      if (!e1rm) return;
      const id = entry.id || definition.id;
      if (!id) return;
      if (!byExercise.has(id)) byExercise.set(id, { muscle: normaliseMuscle(entry.muscle || definition.muscle), observations: [] });
      byExercise.get(id).observations.push({ date, e1rm });
    });
  });

  const byMuscle = {};
  byExercise.forEach(({ muscle, observations }) => {
    const allPoints = observations.sort((a, b) => a.date - b.date);
    const points = allPoints.slice(-4);
    if (points.length < 3) return;
    const first = points[0];
    const last = points[points.length - 1];
    if (!first.e1rm || !last.e1rm) return;
    const change = (last.e1rm / first.e1rm) - 1;
    const monotonicDown = points.slice(1).every((point, index) => point.e1rm <= points[index].e1rm * 1.005);
    const spanDays = (last.date - first.date) / 86400000;
    let status = 'developing';
    if (points.length >= 3 && spanDays >= 7 && change <= -0.05 && monotonicDown) status = 'regressing';
    else if (points.length >= 4 && spanDays >= 21 && Math.abs(change) <= 0.02) status = 'plateau';
    else if (change >= 0.03) status = 'progressing';
    (byMuscle[muscle] ||= []).push({ status, change, exposures: points.length, spanDays });
  });

  return Object.fromEntries(Object.entries(byMuscle).map(([muscle, trends]) => {
    const regressing = trends.filter((trend) => trend.status === 'regressing');
    const plateau = trends.filter((trend) => trend.status === 'plateau');
    const progressing = trends.filter((trend) => trend.status === 'progressing');
    // A single movement needs repeated observations to qualify (handled above);
    // two independent movements can corroborate the signal sooner.
    const status = regressing.length >= 1 && (regressing.length >= 2 || trends.length === 1) ? 'regressing'
      : plateau.length >= 1 && (plateau.length >= 2 || trends.length === 1) ? 'plateau'
        : progressing.length ? 'progressing' : 'developing';
    return [muscle, { status, movementsTracked: trends.length, evidenceCount: trends.length }];
  }));
}

export function targetVolumes(goal = 'hypertrophy', focus = 'full_body', days = 3, history = [], library = []) {
  const baseline = FOCUS_TARGETS[focus] || FOCUS_TARGETS.full_body;
  const profile = GOAL_VOLUME[goal] || GOAL_VOLUME.general;
  const performance = analyseTrainingPerformance(history, library);
  const sessionCount = new Set(history.map((session) => session.date).filter(Boolean)).size;
  const noviceFactor = sessionCount < 3 && goal === 'hypertrophy' ? 0.85 : 1;
  const targets = {};
  Object.entries(baseline).forEach(([muscle, focusTarget]) => {
    const scaled = profile.target * (focusTarget / 10) * noviceFactor;
    const localMin = Math.max(3, Math.min(profile.min, Math.floor(scaled * 0.75)));
    const localMax = Math.min(20, Math.max(profile.max, Math.ceil(scaled * 1.6)));
    let target = Math.round(scaled);
    const trend = performance[muscle]?.status;
    // Adjust only after a repeated performance trend and only within the
    // evidence-informed bounds. Never increase volume just because a user
    // is progressing; maintain an effective stimulus while gains continue.
    if (trend === 'plateau') target += 1;
    if (trend === 'regressing') target -= 1;
    targets[muscle] = Math.max(localMin, Math.min(localMax, target));
  });
  return targets;
}

export function getTrainingAdaptation(goal, focus, days, history, library) {
  const performance = analyseTrainingPerformance(history, library);
  const targets = targetVolumes(goal, focus, days, history, library);
  const adjustments = Object.entries(performance).filter(([, item]) => ['plateau', 'regressing'].includes(item.status));
  return { performance, targets, adjustments };
}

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



function scoreCandidate(candidate, context) {
  const { volume, targets, dayIds, weekIds, dayPatterns, historyCounts, sets, goal } = context;
  const exposure = exerciseExposure(candidate);
  let score = 0;
  const primaryMuscle = normaliseMuscle(candidate.muscle);
  Object.entries(exposure).forEach(([muscle, factor]) => {
    const target = targets[muscle] || 0;
    if (!target) return;
    const current = volume[muscle] || 0;
    const deficit = Math.max(0, target - current);
    const isPrimary = muscle === primaryMuscle;
    const contributionWeight = isPrimary ? 1 : factor;
    // Direct sets carry full weight; indirect work contributes partially.
    // Strongly penalise further direct volume once a muscle's weekly target is met.
    score += contributionWeight * (deficit > 0
      ? 5 + Math.min(6, deficit) * 0.8
      : (isPrimary ? -10 : -2));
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
  const targets = targetVolumes(goal, focus, days.length, history, library);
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
    if (!selected || (!validForced && selected.score < -4.5)) return;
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
