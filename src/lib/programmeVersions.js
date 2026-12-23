export const PROGRAMME_VERSION_LIMIT = 12;

export function createProgrammeVersion({ programme, settings, existing = [], now = Date.now() }) {
  const signature = JSON.stringify({
    settings,
    days: programme.map((day) => ({
      day: day.day,
      exercises: (day.exercises || []).map((exercise) => ({ id: exercise.id, name: exercise.name, sets: exercise.sets, repRange: exercise.repRange })),
    })),
  });
  if (existing[0]?.signature === signature) return existing;
  const version = {
    id: now,
    createdAt: new Date(now).toISOString(),
    signature,
    settings: structuredCloneSafe(settings),
    programme: structuredCloneSafe(programme),
    summary: describeProgrammeChange(programme, existing[0]?.programme),
  };
  return [version, ...existing].slice(0, PROGRAMME_VERSION_LIMIT);
}

export function describeProgrammeChange(next = [], previous = []) {
  if (!previous?.length) return 'Initial programme saved';
  const oldIds = new Set(previous.flatMap((day) => (day.exercises || []).map((exercise) => exercise.id)));
  const newIds = new Set(next.flatMap((day) => (day.exercises || []).map((exercise) => exercise.id)));
  const added = [...newIds].filter((id) => !oldIds.has(id)).length;
  const removed = [...oldIds].filter((id) => !newIds.has(id)).length;
  const oldSets = previous.reduce((sum, day) => sum + (day.exercises || []).reduce((v, exercise) => v + Number(exercise.sets || 0), 0), 0);
  const newSets = next.reduce((sum, day) => sum + (day.exercises || []).reduce((v, exercise) => v + Number(exercise.sets || 0), 0), 0);
  return [added ? added + ' exercises added' : '', removed ? removed + ' removed' : '', newSets !== oldSets ? 'weekly sets ' + (newSets > oldSets ? '+' : '') + (newSets - oldSets) : ''].filter(Boolean).join(' · ') || 'Programme structure updated';
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}
