const VALID_PATTERNS = new Set(['squat', 'hinge', 'h_push', 'v_push', 'h_pull', 'v_pull', 'core', 'custom']);
const VALID_REGIONS = new Set(['upper', 'lower', 'core']);

export function validateExerciseLibrary(library = []) {
  const issues = [];
  const seen = new Set();
  if (!Array.isArray(library)) return [{ severity: 'error', code: 'not-array', message: 'Exercise library must be an array.' }];
  library.forEach((exercise, index) => {
    const prefix = exercise?.name || 'Exercise ' + (index + 1);
    const add = (code, message) => issues.push({ severity: 'error', code, id: exercise?.id || null, message: prefix + ': ' + message });
    const warn = (code, message) => issues.push({ severity: 'warning', code, id: exercise?.id || null, message: prefix + ': ' + message });
    if (!exercise || typeof exercise !== 'object') { issues.push({ severity: 'error', code: 'invalid-entry', id: null, message: 'Entry ' + (index + 1) + ' is not an object.' }); return; }
    if (!String(exercise.id || '').trim()) add('missing-id', 'missing a stable ID.');
    else if (seen.has(exercise.id)) add('duplicate-id', 'duplicates exercise ID "' + exercise.id + '".');
    else seen.add(exercise.id);
    if (!String(exercise.name || '').trim()) add('missing-name', 'missing a display name.');
    if (!VALID_PATTERNS.has(exercise.pattern)) add('invalid-pattern', 'has an unsupported movement pattern.');
    if (!VALID_REGIONS.has(exercise.region)) add('invalid-region', 'has an unsupported training region.');
    if (!String(exercise.muscle || '').trim()) add('missing-muscle', 'has no primary muscle classification.');
    if (!Array.isArray(exercise.eq) || exercise.eq.length === 0 || exercise.eq.some((item) => typeof item !== 'string' || !item.trim())) add('invalid-equipment', 'must declare at least one valid equipment requirement.');
    if (exercise.fatigue && !['low', 'medium', 'high'].includes(exercise.fatigue)) add('invalid-fatigue', 'has an invalid fatigue classification.');
    if (exercise.mins != null && (!Number.isFinite(Number(exercise.mins)) || Number(exercise.mins) <= 0)) add('invalid-duration', 'must have a positive estimated duration.');
    if (exercise.sets != null && (!Number.isFinite(Number(exercise.sets)) || Number(exercise.sets) < 1)) add('invalid-sets', 'must prescribe at least one set.');
    if (exercise.videoSlug != null && typeof exercise.videoSlug !== 'string') add('invalid-video', 'has an invalid video slug.');
    if (!exercise.videoSlug) warn('missing-video', 'has no directly matched demonstration video.');
    if (exercise.videoCues != null && !Array.isArray(exercise.videoCues)) add('invalid-cues', 'technique cues must be an array.');
    else if (!exercise.videoCues?.length) warn('missing-cues', 'has no recorded technique cues.');
  });
  return issues.sort((a, b) => (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1));
}

export function getExerciseLibrarySummary(library = []) {
  const issues = validateExerciseLibrary(library);
  return { total: Array.isArray(library) ? library.length : 0, errors: issues.filter((issue) => issue.severity === 'error').length, warnings: issues.filter((issue) => issue.severity === 'warning').length, issues };
}
