import React, { useState, useMemo, useEffect, useRef } from 'react';
import ExerciseVideo from './components/ExerciseVideo.jsx';
import WorkoutWorkspace from './components/WorkoutWorkspace.jsx';
import AnalyticsDashboard from './components/AnalyticsDashboard.jsx';
import { getExerciseLibrarySummary } from './lib/exerciseLibraryQuality.js';
import { createProgrammeVersion } from './lib/programmeVersions.js';
import { additionalExercises, videoMetadataById } from './data/videoExerciseCatalog.js';
import { optimiseWeeklyExerciseSelection, exerciseExposure, getTrainingAdaptation } from './lib/exerciseOptimiser.js';

import {
  Dumbbell, Calendar, AlertTriangle, CheckCircle2, Menu, X,
  ChevronDown, ChevronUp, Sparkles, Key,
  History, Settings, Search, Save, RotateCcw, Clock, User
} from 'lucide-react';

const GOALS = {
  hypertrophy: { label: 'Hypertrophy', repRange: '8–12', rest: '90–120s', setsPerEx: 3, progression: 'Double progression: add smallest increment once all sets hit 12 reps cleanly.' },
  strength: { label: 'Maximal Strength', repRange: '3–6', rest: '180–240s', setsPerEx: 4, progression: 'Load progression: add 2.5 kg when top rep target is hit with solid bar speed.' },
  fat_loss: { label: 'Fat-Loss Muscle Retention', repRange: '8–10', rest: '90–120s', setsPerEx: 3, progression: 'Maintain load while in a deficit; progress reps only if recovery permits.' },
  endurance: { label: 'Muscular Endurance', repRange: '12–15', rest: '60s', setsPerEx: 3, progression: 'Add 1–2 reps per set before increasing load.' },
  athletic: { label: 'Athletic Performance', repRange: '5–8', rest: '120–150s', setsPerEx: 3, progression: 'Focus on crisp concentric speed; progress load once bar speed stays explosive.' },
  general: { label: 'General Health & Fitness', repRange: '10–12', rest: '90s', setsPerEx: 3, progression: 'Double progression: add load once all sets reach 12 reps with controlled form.' },
};

const FOCUSES = [
  { id: 'full_body', label: 'Full Body' },
  { id: 'upper', label: 'Upper Body Only' },
  { id: 'lower', label: 'Lower Body Only' },
  { id: 'push', label: 'Push Focus' },
  { id: 'pull', label: 'Pull Focus' },
  { id: 'posterior', label: 'Posterior Chain Focus' },
  { id: 'core_cond', label: 'Core & Conditioning' },
];

const EQUIPMENT_CATEGORIES = {
  'Free Weights': ['Barbell', 'Dumbbells', 'Kettlebells', 'EZ Curl Bar', 'Trap Bar', 'Weight Plates'],
  'Racks & Benches': ['Power Rack', 'Flat Bench', 'Adjustable Bench', 'Dip Station', 'Pull-Up Bar'],
  'Machines & Cables': ['Cable Stack', 'Cable Ankle Strap', 'Lat Pulldown', 'Seated Row', 'Leg Press', 'Leg Curl', 'Leg Extension', 'Hack Squat', 'Smith Machine', 'Chest Press Machine', 'Other Machines'],
  'Bodyweight & Accessories': ['Resistance Bands', 'Gymnastic Rings', 'Ab Wheel', 'Plyo Box', 'Exercise / Stability Ball', 'Cable Ankle Strap', 'Bodyweight Only', 'Foam Roller', 'Lacrosse Ball'],
};

const PRESETS = {
  'Full Commercial Gym': Object.values(EQUIPMENT_CATEGORIES).flat(),
  'Home Power Rack': ['Barbell', 'Dumbbells', 'Weight Plates', 'Power Rack', 'Flat Bench', 'Adjustable Bench', 'Pull-Up Bar', 'Resistance Bands', 'Bodyweight Only'],
  'Dumbbells Only': ['Dumbbells', 'Adjustable Bench', 'Bodyweight Only'],
  'Bodyweight / Hotel': ['Bodyweight Only', 'Resistance Bands', 'Pull-Up Bar'],
};

const CORE_EXERCISES = [
  // Quads / Squat
  { id: 'back_squat', name: 'Barbell Back Squat', pattern: 'squat', region: 'lower', muscle: 'Quads', eq: ['Barbell', 'Power Rack'], mins: 12, fatigue: 'high', axial: true, bwFactor: 0.45, minKg: 20, stepKg: 2.5 },
  { id: 'goblet_squat', name: 'Dumbbell Goblet Squat', pattern: 'squat', region: 'lower', muscle: 'Quads', eq: ['Dumbbells'], mins: 9, fatigue: 'medium', axial: false, bwFactor: 0.16, minKg: 6, stepKg: 2 },
  { id: 'leg_press', name: 'Leg Press', pattern: 'squat', region: 'lower', muscle: 'Quads', eq: ['Leg Press'], mins: 10, fatigue: 'medium', axial: false, bwFactor: 0.65, minKg: 20, stepKg: 5 },
  { id: 'hack_squat', name: 'Hack Squat', pattern: 'squat', region: 'lower', muscle: 'Quads', eq: ['Hack Squat'], mins: 10, fatigue: 'medium', axial: false, bwFactor: 0.40, minKg: 10, stepKg: 5 },
  { id: 'split_squat', name: 'Bulgarian Split Squat', pattern: 'squat', region: 'lower', muscle: 'Quads', eq: ['Dumbbells', 'Bodyweight Only'], mins: 10, fatigue: 'medium', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 2 },
  // Posterior / Hinge
  { id: 'rdl', name: 'Barbell Romanian Deadlift', pattern: 'hinge', region: 'lower', muscle: 'Hamstrings', eq: ['Barbell'], mins: 11, fatigue: 'high', axial: true, bwFactor: 0.45, minKg: 20, stepKg: 2.5 },
  { id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', pattern: 'hinge', region: 'lower', muscle: 'Hamstrings', eq: ['Dumbbells'], mins: 9, fatigue: 'medium', axial: false, bwFactor: 0.15, minKg: 6, stepKg: 2 },
  { id: 'leg_curl', name: 'Seated/Lying Leg Curl', pattern: 'hinge', region: 'lower', muscle: 'Hamstrings', eq: ['Leg Curl'], mins: 7, fatigue: 'low', axial: false, bwFactor: 0.25, minKg: 10, stepKg: 2.5 },
  { id: 'glute_bridge', name: 'Single-Leg Glute Bridge', pattern: 'hinge', region: 'lower', muscle: 'Glutes', eq: ['Bodyweight Only'], mins: 7, fatigue: 'low', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 0 },
  // Horizontal Push
  { id: 'bench_press', name: 'Barbell Bench Press', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Barbell', 'Flat Bench'], mins: 11, fatigue: 'high', axial: false, bwFactor: 0.35, minKg: 20, stepKg: 2.5 },
  { id: 'db_bench', name: 'Dumbbell Bench Press', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Dumbbells', 'Adjustable Bench'], mins: 9, fatigue: 'medium', axial: false, bwFactor: 0.12, minKg: 4, stepKg: 2 },
  { id: 'machine_chest', name: 'Machine Chest Press', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Chest Press Machine'], mins: 8, fatigue: 'low', axial: false, bwFactor: 0.25, minKg: 10, stepKg: 2.5 },
  { id: 'push_up', name: 'Push-Up (3s Eccentric)', pattern: 'h_push', region: 'upper', muscle: 'Chest', eq: ['Bodyweight Only'], mins: 7, fatigue: 'low', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 0 },
  // Vertical Push
  { id: 'ohp', name: 'Overhead Press', pattern: 'v_push', region: 'upper', muscle: 'Shoulders', eq: ['Barbell', 'Power Rack'], mins: 9, fatigue: 'medium', axial: true, bwFactor: 0.25, minKg: 20, stepKg: 2.5 },
  { id: 'db_ohp', name: 'Seated Dumbbell Press', pattern: 'v_push', region: 'upper', muscle: 'Shoulders', eq: ['Dumbbells', 'Adjustable Bench'], mins: 8, fatigue: 'medium', axial: false, bwFactor: 0.09, minKg: 4, stepKg: 1 },
  { id: 'cable_lat_raise', name: 'Cable Lateral Raise', pattern: 'v_push', region: 'upper', muscle: 'Shoulders', eq: ['Cable Stack'], mins: 6, fatigue: 'low', axial: false, bwFactor: 0.05, minKg: 2.5, stepKg: 1.25 },
  { id: 'db_lat_raise', name: 'Dumbbell Lateral Raise', pattern: 'v_push', region: 'upper', muscle: 'Shoulders', eq: ['Dumbbells'], mins: 6, fatigue: 'low', axial: false, bwFactor: 0.05, minKg: 2, stepKg: 1 },
  // Horizontal Pull
  { id: 'bb_row', name: 'Barbell Bent-Over Row', pattern: 'h_pull', region: 'upper', muscle: 'Back', eq: ['Barbell'], mins: 9, fatigue: 'medium', axial: true, bwFactor: 0.35, minKg: 20, stepKg: 2.5 },
  { id: 'db_row', name: 'Chest-Supported / 1-Arm DB Row', pattern: 'h_pull', region: 'upper', muscle: 'Back', eq: ['Dumbbells'], mins: 8, fatigue: 'low', axial: false, bwFactor: 0.14, minKg: 6, stepKg: 2 },
  { id: 'seated_row', name: 'Seated Cable Row', pattern: 'h_pull', region: 'upper', muscle: 'Back', eq: ['Seated Row', 'Cable Stack'], mins: 8, fatigue: 'low', axial: false, bwFactor: 0.30, minKg: 10, stepKg: 2.5 },
  // Vertical Pull
  { id: 'pull_up', name: 'Pull-Up / Chin-Up', pattern: 'v_pull', region: 'upper', muscle: 'Lats', eq: ['Pull-Up Bar'], mins: 8, fatigue: 'medium', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 0 },
  { id: 'lat_pulldown', name: 'Lat Pulldown', pattern: 'v_pull', region: 'upper', muscle: 'Lats', eq: ['Lat Pulldown', 'Cable Stack'], mins: 8, fatigue: 'low', axial: false, bwFactor: 0.32, minKg: 10, stepKg: 2.5 },
  { id: 'band_pulldown', name: 'Band-Assisted Pulldown', pattern: 'v_pull', region: 'upper', muscle: 'Lats', eq: ['Resistance Bands'], mins: 7, fatigue: 'low', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 0 },
  // Core
  { id: 'plank', name: 'RKC / Weighted Plank', pattern: 'core', region: 'core', muscle: 'Core', eq: ['Bodyweight Only'], mins: 5, fatigue: 'low', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 0 },
  { id: 'dead_bug', name: 'Dead Bug (Controlled)', pattern: 'core', region: 'core', muscle: 'Core', eq: ['Bodyweight Only'], mins: 5, fatigue: 'low', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 0 },
  { id: 'ab_wheel', name: 'Ab Wheel Rollout', pattern: 'core', region: 'core', muscle: 'Core', eq: ['Ab Wheel'], mins: 6, fatigue: 'low', axial: false, bwFactor: 0.0, minKg: 0, stepKg: 0 },
];

// Retain the original 26 exercises and add all non-duplicate video catalogue entries.
const EXERCISE_LIBRARY = [
  ...CORE_EXERCISES.map((exercise) => ({
    ...exercise,
    videoSlug: videoMetadataById[exercise.id]?.slug || null,
    videoCues: videoMetadataById[exercise.id]?.cues || [],
  })),
  ...additionalExercises,
];

// Attach catalogue video metadata to AI-generated exercises. Gemini may return a
// new ID for an exercise swap, so resolve by canonical ID first and exercise name second.
const normaliseExerciseName = (value = '') =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, '');

const enrichExerciseVideo = (exercise) => {
  const byId = EXERCISE_LIBRARY.find((item) => item.id === exercise.id);
  const targetName = normaliseExerciseName(exercise.name);
  const byName = byId || EXERCISE_LIBRARY.find(
    (item) => normaliseExerciseName(item.name) === targetName
  );
  const metadata = byName?.videoSlug
    ? { slug: byName.videoSlug, cues: byName.videoCues || [] }
    : Object.values(videoMetadataById).find(
        (item) => normaliseExerciseName(item.sourceName) === targetName
      );
  return {
    ...exercise,
    videoSlug: metadata?.slug || null,
    videoCues: metadata?.cues || [],
  };
};

const parseKgList = (value) => String(value || '').split(',').map((part) => Number(part.trim())).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);

const getAttainableBarbellLoads = (inventory) => {
  const bars = parseKgList(inventory.barWeightsKg || inventory.barWeightKg);
  const plates = parseKgList(inventory.barPlatesPerSide);
  if (!bars.length) return [];
  let totals = [0];
  plates.slice(0, 12).forEach((plate) => { totals = [...new Set([...totals, ...totals.map((total) => total + plate)])]; });
  return [...new Set(bars.flatMap((bar) => totals.map((total) => Math.round((bar + 2 * total) * 100) / 100)))].sort((a, b) => a - b);
};

const constrainLoadToInventory = (exercise, desiredKg, inventory) => {
  const id = (exercise?.id || '').toLowerCase();
  const name = (exercise?.name || '').toLowerCase();
  const isDumbbell = id.includes('db_') || name.includes('dumbbell') || exercise?.eq?.includes('Dumbbells');
  const isBarbell = id.includes('barbell') || name.includes('barbell') || exercise?.eq?.includes('Barbell');
  let available = [];
  if (isDumbbell) available = parseKgList(inventory.dumbbellPerHand);
  else if (isBarbell && String(inventory.barWeightsKg || inventory.barWeightKg || '').trim()) available = getAttainableBarbellLoads(inventory);
  if (!available.length) return { kg: desiredKg, constrained: false, belowMinimum: false };
  const lower = available.filter((weight) => weight <= desiredKg);
  const kg = lower.length ? lower[lower.length - 1] : available[0];
  return { kg, constrained: true, belowMinimum: kg > desiredKg };
};

const recommendExerciseLoad = (exercise, starterKg, repRange, history, inventory) => {
  const previousSession = history.find((session) => session.exercises?.some((entry) => entry.id === exercise.id));
  const previous = previousSession?.exercises?.find((entry) => entry.id === exercise.id);
  if (!previous) {
    const initial = constrainLoadToInventory(exercise, starterKg, inventory);
    return { kg: initial.kg, hasPrevious: false, limited: initial.constrained, belowMinimum: initial.belowMinimum };
  }
  const upperRep = Number(String(repRange).match(/\d+/g)?.slice(-1)[0]) || 12;
  const step = Number(exercise.stepKg) > 0 ? Number(exercise.stepKg) : 2.5;
  let target = Number(previous.weight) || starterKg;
  let reason = 'maintain';
  if (previous.feeling === 'easy' && Number(previous.reps) >= upperRep) {
    target += step;
    reason = 'progress';
  } else if (previous.feeling === 'grind') {
    target = Math.max(0, target - step);
    reason = 'reduce';
  }
  const available = constrainLoadToInventory(exercise, target, inventory);
  return { kg: available.kg, hasPrevious: true, previousKg: Number(previous.weight) || 0, reason, limited: available.constrained, belowMinimum: available.belowMinimum };
};

const estimateExerciseMinutes = (exercise, sets) => {
  const restNumbers = String(exercise.rest || '90s').match(/\d+/g)?.map(Number) || [90];
  const restSeconds = restNumbers.reduce((sum, value) => sum + value, 0) / restNumbers.length;
  return Math.max(1, Math.ceil(sets * 1.25 + Math.max(0, sets - 1) * restSeconds / 60));
};

const recommendRestPeriod = (exercise, goal, isActiveRecovery = false) => {
  if (isActiveRecovery) return '45–60s';
  const compound = exercise.fatigue !== 'low' && ['squat', 'hinge', 'h_push', 'v_push', 'h_pull', 'v_pull'].includes(exercise.pattern);
  if (goal === 'strength' && (compound || exercise.fatigue === 'high')) return '180–240s';
  if (compound && exercise.fatigue === 'high') return '150–180s';
  if (compound) return goal === 'endurance' ? '60–90s' : '90–150s';
  return goal === 'endurance' ? '45–60s' : '60–90s';
};
const sequenceExercises = (items) => {
  const remaining = [...items], ordered = [];
  const tier = (item) => item.pattern === 'core' ? 0 : item.fatigue === 'high' ? 3 : item.fatigue === 'medium' ? 2 : 1;
  while (remaining.length) {
    const previous = ordered.at(-1);
    const ranked = remaining.map((item, index) => {
      const shared = previous ? (item.eq || []).filter((eq) => (previous.eq || []).includes(eq)).length : 0;
      return { index, score: tier(item) * 10 + shared * 1.5 - (previous && !shared ? 0.35 : 0) };
    }).sort((a, b) => b.score - a.score || remaining[a.index].id.localeCompare(remaining[b.index].id));
    ordered.push(remaining.splice(ranked[0].index, 1)[0]);
  }
  return ordered;
};
const recentMuscleExposureHours = (history, muscle) => {
  const target = Object.keys(exerciseExposure({ muscle }))[0];
  const latest = history.reduce((max, session) => {
    const date = new Date(session.date).getTime();
    const hit = (session.exercises || []).some((entry) => (exerciseExposure(entry)[target] || 0) > 0);
    return hit && Number.isFinite(date) ? Math.max(max, date) : max;
  }, 0);
  return latest ? Math.max(0, (Date.now() - latest) / 3600000) : Infinity;
};

const loadLS = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

// Conservative beginner starting weight calculator based on profile (no previous gym experience)
const estimateBeginnerWeight = (ex, profile) => {
  if (!ex || ex.bwFactor === 0) return { label: 'Bodyweight', kg: 0 };
  const weightKg = Number(profile.weightKg) || 75;
  const genderMult = profile.gender === 'female' ? 0.65 : profile.gender === 'other' ? 0.80 : 1.0;
  // Slightly conservative for very tall lifters on long-lever compounds
  const heightCm = Number(profile.heightCm) || 175;
  const heightMult = heightCm > 190 && (ex.pattern === 'squat' || ex.pattern === 'hinge' || ex.pattern === 'h_push') ? 0.92 : 1.0;

  const raw = weightKg * ex.bwFactor * genderMult * heightMult;
  const step = ex.stepKg || 2.5;
  const rounded = Math.max(ex.minKg || 0, Math.round(raw / step) * step);
  const isPerHand = /db_|dumbbell/i.test(`${ex.id} ${ex.name}`) && !/goblet/i.test(ex.name);
  const label = isPerHand
    ? `${rounded} kg / hand`
    : `${rounded} kg`;
  return { label, kg: rounded, isPerHand };
};

export default function App() {
  const [goal, setGoal] = useState(() => loadLS('gym_goal', 'hypertrophy'));
  const [focus, setFocus] = useState(() => loadLS('gym_focus', 'upper'));
  const [daysPerWeek, setDaysPerWeek] = useState(() => loadLS('gym_days', 4));
  const [sessionCap, setSessionCap] = useState(() => loadLS('gym_cap', 45));
  const [constraints, setConstraints] = useState(() => loadLS('gym_constraints', ''));
  const [equipment, setEquipment] = useState(() => loadLS('gym_eq', PRESETS['Full Commercial Gym']));
  const [profile, setProfile] = useState(() => loadLS('gym_profile', { gender: 'male', heightCm: '', weightKg: '' }));
  const [equipmentWeights, setEquipmentWeights] = useState(() => loadLS('gym_weight_inventory', { barWeightsKg: '', barPlatesPerSide: '', dumbbellPerHand: '' }));
  const [dataNotice, setDataNotice] = useState('');
  const [eqSearch, setEqSearch] = useState('');
  const [activeDay, setActiveDay] = useState(0);
  const [swaps, setSwaps] = useState(() => loadLS('gym_swaps', {}));
  const [logs, setLogs] = useState(() => loadLS('gym_logs', {}));
  const [sessionHistory, setSessionHistory] = useState(() => loadLS('gym_session_history', []));
  const [programmeVersions, setProgrammeVersions] = useState(() => loadLS('gym_programme_versions', []));
  const [restoredProgramme, setRestoredProgramme] = useState(() => loadLS('gym_restored_programme', null));
  const [programmeVersionNotice, setProgrammeVersionNotice] = useState('');
  const [lastBackupAt, setLastBackupAt] = useState(() => loadLS('gym_last_backup_at', null));
  const [backupReminderDismissed, setBackupReminderDismissed] = useState(false);
  const [workspaceRestoreToken, setWorkspaceRestoreToken] = useState(0);
  const [autoBackupCount, setAutoBackupCount] = useState(() => loadLS('gym_auto_backups', []).length);

  // Minimisable section states
  const [settingsOpen, setSettingsOpen] = useState(() => loadLS('gym_ui_settings', false));
  const [controlsOpen, setControlsOpen] = useState(() => loadLS('gym_ui_controls', true));
  const [historyOpen, setHistoryOpen] = useState(() => loadLS('gym_ui_history', false));
  const [sessionOpen, setSessionOpen] = useState(() => loadLS('gym_ui_session', true));
  const [setupStep, setSetupStep] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(() => loadLS('gym_ui_audit', false));

  // Gemini API
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [aiModel, setAiModel] = useState(() => localStorage.getItem('gemini_model') || 'gemini-helium');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiOverrides, setAiOverrides] = useState(() => loadLS('gym_ai_overrides', {}));
  const [saveNotice, setSaveNotice] = useState('');

  // AI revisions are tied to the settings used to create them. Discard them
  // when the training context changes so stale plans cannot override new settings.
  const previousAiConfig = useRef(null);
  useEffect(() => {
    const signature = JSON.stringify({
      goal, focus, daysPerWeek, sessionCap, constraints,
      equipment: [...equipment].sort(),
      profile,
      equipmentWeights,
      swaps,
      lastSessionId: sessionHistory[0]?.id || null,
    });
    if (previousAiConfig.current !== null && previousAiConfig.current !== signature) {
      setAiOverrides({});
      setAiResponse('');
    }
    previousAiConfig.current = signature;
  }, [goal, focus, daysPerWeek, sessionCap, constraints, equipment, profile, swaps, sessionHistory]);

  useEffect(() => {
    localStorage.setItem('gym_goal', JSON.stringify(goal));
    localStorage.setItem('gym_focus', JSON.stringify(focus));
    localStorage.setItem('gym_days', JSON.stringify(daysPerWeek));
    localStorage.setItem('gym_cap', JSON.stringify(sessionCap));
    localStorage.setItem('gym_constraints', JSON.stringify(constraints));
    localStorage.setItem('gym_eq', JSON.stringify(equipment));
    localStorage.setItem('gym_profile', JSON.stringify(profile));
    localStorage.setItem('gym_weight_inventory', JSON.stringify(equipmentWeights));
    localStorage.setItem('gym_swaps', JSON.stringify(swaps));
    localStorage.setItem('gym_logs', JSON.stringify(logs));
    localStorage.setItem('gym_session_history', JSON.stringify(sessionHistory));
    localStorage.setItem('gym_programme_versions', JSON.stringify(programmeVersions));
    localStorage.setItem('gym_restored_programme', JSON.stringify(restoredProgramme));
    localStorage.setItem('gym_last_backup_at', JSON.stringify(lastBackupAt));
    localStorage.setItem('gym_ui_settings', JSON.stringify(settingsOpen));
    localStorage.setItem('gym_ui_controls', JSON.stringify(controlsOpen));
    localStorage.setItem('gym_ui_history', JSON.stringify(historyOpen));
    localStorage.setItem('gym_ui_session', JSON.stringify(sessionOpen));
    localStorage.setItem('gym_ui_audit', JSON.stringify(auditOpen));
    localStorage.setItem('gym_ai_overrides', JSON.stringify(aiOverrides));
  }, [goal, focus, daysPerWeek, sessionCap, constraints, equipment, profile, equipmentWeights, swaps, logs, sessionHistory, settingsOpen, controlsOpen, historyOpen, sessionOpen, auditOpen, aiOverrides, programmeVersions, lastBackupAt, restoredProgramme]);

  // Only completed sessions establish training experience; unfinished inputs do not.
  const hasHistory = sessionHistory.length > 0;

  const trainingAdaptation = useMemo(
    () => getTrainingAdaptation(goal, focus, daysPerWeek, sessionHistory, EXERCISE_LIBRARY),
    [goal, focus, daysPerWeek, sessionHistory]
  );

  // Date-based recovery estimation from the last saved session
  const recovery = useMemo(() => {
    if (sessionHistory.length === 0) {
      return {
        label: 'Beginner Baseline',
        detail: 'No session history yet — assuming no previous gym experience and setting conservative starter weights & reps.',
        setMod: 0,
        hoursSince: null,
        badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      };
    }
    const last = sessionHistory[0];
    const hoursSince = Math.max(0, (Date.now() - new Date(last.date).getTime()) / (1000 * 60 * 60));
    const daysSince = Math.floor(hoursSince / 24);
    const timeAgo = daysSince >= 1 ? `${daysSince}d ${Math.round(hoursSince % 24)}h ago` : `${Math.round(hoursSince)}h ago`;

    if (hoursSince < 24) {
      return {
        label: 'Recent Training Exposure',
        detail: `Last session (${last.title}) was ${timeAgo}. Recovery adjustments are applied only to the muscle groups trained recently.`,
        setMod: 0,
        hoursSince,
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      };
    }
    if (hoursSince < 48) {
      return {
        label: 'Moderate Recovery',
        detail: `Last session (${last.title}) was ${timeAgo}. The programme checks recent muscle-specific exposure before assigning volume.`,
        setMod: 0,
        hoursSince,
        badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      };
    }
    return {
      label: 'Well Recovered',
      detail: `Last session (${last.title}) was ${timeAgo}. Ready for full target volume and progression.`,
      setMod: 0,
      hoursSince,
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    };
  }, [sessionHistory]);

  // Keep the familiar exercise/stability/Swiss-ball names interchangeable.
  // Existing saved settings using the old "Stability Ball" label remain valid.
  const hasEq = (ex) => ex.eq.every((required) => {
    if (required === 'Exercise / Stability Ball') {
      return equipment.includes('Exercise / Stability Ball') || equipment.includes('Stability Ball');
    }
    return equipment.includes(required);
  });

  // Never silently prescribe equipment the user has not selected.
  const pickByPattern = (pattern, offset = 0, allowedRegion = null) => {
    const pool = EXERCISE_LIBRARY.filter((e) =>
      e.pattern === pattern &&
      hasEq(e) &&
      (!allowedRegion || allowedRegion.includes(e.region))
    );
    if (pool.length === 0) return null;
    return pool[offset % pool.length];
  };

  const generatedProgramme = useMemo(() => {
    const goalCfg = GOALS[goal];
    const patternMap = {
      full_body: { patterns: ['squat', 'h_push', 'h_pull', 'hinge', 'v_pull', 'core'], regions: ['upper', 'lower', 'core'] },
      upper: { patterns: ['h_push', 'h_pull', 'v_push', 'v_pull', 'h_push', 'h_pull'], regions: ['upper'] },
      lower: { patterns: ['squat', 'hinge', 'squat', 'hinge', 'core'], regions: ['lower', 'core'] },
      push: { patterns: ['h_push', 'v_push', 'h_push', 'v_push', 'core'], regions: ['upper', 'core'] },
      pull: { patterns: ['h_pull', 'v_pull', 'h_pull', 'v_pull', 'core'], regions: ['upper', 'core'] },
      posterior: { patterns: ['hinge', 'h_pull', 'hinge', 'v_pull', 'core'], regions: ['lower', 'upper', 'core'] },
      core_cond: { patterns: ['core', 'squat', 'h_push', 'h_pull', 'core'], regions: ['upper', 'lower', 'core'] },
    };
    const config = patternMap[focus] || patternMap.full_body;
    const daySpecs = Array.from({ length: daysPerWeek }, (_, d) => {
      const isActiveRecovery = daysPerWeek === 7 && d === 6;
      return {
        day: d + 1,
        title: isActiveRecovery ? 'Day 7: Active Recovery & Core' : `Day ${d + 1}: ${FOCUSES.find((f) => f.id === focus)?.label}`,
        patterns: isActiveRecovery ? ['core', 'h_pull', 'squat'] : config.patterns,
        allowedRegions: isActiveRecovery ? null : config.regions,
        isActiveRecovery,
        swapPrefix: `${focus}-${d}-`,
      };
    });
    const selectedDays = optimiseWeeklyExerciseSelection({
      days: daySpecs,
      library: EXERCISE_LIBRARY,
      hasEquipment: hasEq,
      swaps,
      goal,
      focus,
      sessionCap,
      setsPerExercise: Math.max(2, hasHistory ? goalCfg.setsPerEx : Math.min(3, goalCfg.setsPerEx)),
      history: sessionHistory,
    });
    return selectedDays.map((day) => ({
      ...day,
      exercises: sequenceExercises(day.exercises).map((chosen) => {
        const isActiveRecovery = day.day === 7 && daysPerWeek === 7;
        const hoursSinceMuscle = recentMuscleExposureHours(sessionHistory, chosen.muscle);
        const recoverySetAdjustment = hoursSinceMuscle < 24 ? -1 : 0;
        const sets = Math.max(1, chosen.sets + recoverySetAdjustment);
        const starterRaw = estimateBeginnerWeight(chosen, profile);
        const nextLoad = recommendExerciseLoad(chosen, starterRaw.kg, goalCfg.repRange, sessionHistory, equipmentWeights);
        const starter = {
          ...starterRaw,
          kg: nextLoad.kg,
          label: nextLoad.kg === 0 ? 'Bodyweight' : `${nextLoad.kg} kg${starterRaw.isPerHand ? ' / hand' : ''}`,
          inventoryLimited: nextLoad.limited,
          belowInventoryMinimum: nextLoad.belowMinimum,
        };
        const recommendedRest = recommendRestPeriod(chosen, goal, isActiveRecovery);
        const estMins = estimateExerciseMinutes({ ...chosen, rest: recommendedRest }, sets);
        return {
          ...chosen,
          repRange: /plank|wall sit|isometric|static hold/i.test(chosen.name) ? '30–45s' : (isActiveRecovery ? '12–15' : (!hasHistory && goal === 'strength' ? '8–10' : goalCfg.repRange)),
          rest: recommendedRest,
          estMins,
          suggestedLoad: starter.label,
          suggestedKg: starter.kg,
          inventoryLimited: starter.inventoryLimited,
          belowInventoryMinimum: starter.belowInventoryMinimum,
          progressionLoad: nextLoad.hasPrevious ? {
            kg: nextLoad.kg,
            label: `${nextLoad.kg} kg${starter.isPerHand ? ' / hand' : ''}`,
            changed: nextLoad.reason === 'progress',
            reason: nextLoad.reason,
            limited: nextLoad.limited,
          } : null,
          note: !hasHistory ? 'Beginner starter load — prioritise clean form before adding weight.' : goalCfg.progression,
        };
      }),
    }));
  }, [goal, focus, daysPerWeek, sessionCap, equipment, swaps, profile, hasHistory, sessionHistory, equipmentWeights]);

  const programmeSettings = {
    goal, focus, daysPerWeek, sessionCap, constraints, equipment: [...equipment].sort(),
    profile, equipmentWeights, swaps,
  };
  const programmeSettingsSignature = JSON.stringify(programmeSettings);
  const programme = restoredProgramme?.settingsSignature === programmeSettingsSignature
    ? restoredProgramme.programme
    : generatedProgramme;

  useEffect(() => {
    if (restoredProgramme && restoredProgramme.settingsSignature !== programmeSettingsSignature) setRestoredProgramme(null);
  }, [restoredProgramme, programmeSettingsSignature]);

  useEffect(() => {
    setProgrammeVersions((previous) => createProgrammeVersion({
      programme: generatedProgramme,
      settings: programmeSettings,
      existing: previous,
    }));
  }, [generatedProgramme, programmeSettingsSignature]);

  const restoreProgrammeVersion = (version) => {
    const settings = version.settings || {};
    if (settings.goal) setGoal(settings.goal);
    if (settings.focus) setFocus(settings.focus);
    if (settings.daysPerWeek) setDaysPerWeek(settings.daysPerWeek);
    if (settings.sessionCap) setSessionCap(settings.sessionCap);
    if (typeof settings.constraints === 'string') setConstraints(settings.constraints);
    if (settings.profile) setProfile(settings.profile);
    if (Array.isArray(settings.equipment)) setEquipment(settings.equipment);
    if (settings.equipmentWeights) setEquipmentWeights(settings.equipmentWeights);
    if (settings.swaps) setSwaps(settings.swaps);
    setRestoredProgramme({ settingsSignature: JSON.stringify(settings), programme: version.programme });
    setActiveDay(0);
    setProgrammeVersionNotice('Restored saved programme version from ' + new Date(version.createdAt).toLocaleString('en-GB') + '.');
  };

  const baseDay = programme[Math.min(activeDay, programme.length - 1)];
  const overrideKey = `${focus}-${baseDay.day}`;
  const dayOverride = aiOverrides[overrideKey];
  const currentDay = dayOverride
    ? {
        ...baseDay,
        totalMins: dayOverride.exercises.reduce((sum, e) => sum + (Number(e.estMins) || 0), 0),
        exercises: dayOverride.exercises,
      }
    : baseDay;

  const loggedEntries = Object.entries(logs);
  const progressReadyCount = loggedEntries.filter(([, v]) => v.feeling === 'easy').length;

  const handleSaveApiKey = (val) => {
    setApiKey(val);
    localStorage.setItem('gemini_api_key', val);
  };

  const handleSaveModel = (val) => {
    setAiModel(val);
    localStorage.setItem('gemini_model', val);
  };

  const handleSaveSession = () => {
    if (currentDay.exercises.length === 0) {
      setSaveNotice('No exercises are available with the selected equipment. Update your equipment settings first.');
      return;
    }

    const missing = currentDay.exercises.filter((ex) => {
      const entry = logs[ex.slotKey] || logs[ex.id];
      return !entry || entry.weight === '' || entry.weight == null ||
        !Number.isFinite(Number(entry.weight)) || entry.weight < 0 ||
        !Number.isFinite(Number(entry.reps)) || Number(entry.reps) <= 0;
    });
    if (missing.length) {
      setSaveNotice(`Complete weight and reps for all exercises before saving (${missing.length} remaining).`);
      return;
    }

    const newEntry = {
      id: Date.now(),
      date: new Date().toISOString(),
      title: currentDay.title,
      goal: GOALS[goal].label,
      exercises: currentDay.exercises.map((ex) => {
        const entry = logs[ex.slotKey] || logs[ex.id];
        return {
          id: ex.id,
          name: ex.name,
          sets: ex.sets,
          repRange: ex.repRange,
          weight: Number(entry.weight),
          reps: Number(entry.reps),
          feeling: entry.feeling || 'solid',
        };
      }),
    };
    setSessionHistory((prev) => [newEntry, ...prev].slice(0, 100));
    setLogs((prev) => {
      const next = { ...prev };
      currentDay.exercises.forEach((ex) => { delete next[ex.slotKey]; delete next[ex.id]; });
      return next;
    });
    setSaveNotice(`Completed session saved (${new Date().toLocaleDateString('en-GB')}). Workout inputs cleared.`);
  };

  const runGeminiOptimisation = async () => {
    if (!apiKey.trim()) {
      setAiError('No Gemini API key found. Open Settings to paste your key.');
      setSettingsOpen(true);
      return;
    }
    setAiLoading(true);
    setAiError('');
    setAiResponse('');

    const payload = {
      goal: GOALS[goal].label,
      focus,
      focusRule: `STRICTLY keep all exercises within allowed regions: ${(baseDay.allowedRegions || ['upper', 'lower', 'core']).join(', ')}. Do NOT swap an upper-body exercise for a lower-body exercise or vice versa.`,
      daysPerWeek,
      sessionCapMinutes: sessionCap,
      userProfile: {
        gender: profile.gender,
        heightCm: profile.heightCm || 'not specified',
        weightKg: profile.weightKg || 'not specified',
        assumedExperience: hasHistory ? 'Has logged session history' : 'Complete beginner (no previous gym experience — prescribe conservative starter weights and higher controlled reps)',
      },
      constraints,
      recoveryFromLastSession: recovery,
      availableEquipment: equipment,
      availableWeightInventory: equipmentWeights,
      weightRule: 'Only suggest barbell and dumbbell loads that can be assembled from the supplied inventory. If inventory is blank, do not assume specific weights.',
      recentLogs: Object.fromEntries(Object.entries(logs).map(([id, log]) => [id, { weight: log.weight, reps: log.reps, feeling: log.feeling }])),
      lastSavedSessionDate: sessionHistory[0]?.date || null,
      currentDayExercises: currentDay.exercises.map((e) => ({
        slotKey: e.slotKey,
        id: e.id,
        name: e.name,
        pattern: e.pattern,
        region: e.region,
        muscle: e.muscle,
        sets: e.sets,
        repRange: e.repRange,
        rest: e.rest,
        estMins: e.estMins,
        suggestedLoad: e.suggestedLoad,
        note: e.note,
      })),
    };

    const prompt = `You are an evidence-based strength and conditioning coach. Use British English.
Update the user's currentDayExercises based on their goal, focusRule, userProfile (gender, height, weight, assumedExperience), recoveryFromLastSession, joint constraints, availableEquipment, and recentLogs.
If userProfile.assumedExperience indicates no previous gym experience, set conservative beginner suggestedLoad values and controlled reps (e.g. 8–12).
NEVER violate focusRule.
Return ONLY valid JSON with this exact schema:
{
  "summary": "One short sentence describing what you changed (or why no change was needed).",
  "exercises": [
    {
      "slotKey": "keep original slotKey",
      "id": "exercise id (keep original or use a new snake_case id if swapped)",
      "name": "Exercise Name",
      "pattern": "squat|hinge|h_push|v_push|h_pull|v_pull|core",
      "region": "upper|lower|core",
      "muscle": "Primary Muscle",
      "sets": 3,
      "repRange": "8–12",
      "rest": "90–120s",
      "estMins": 9,
      "suggestedLoad": "20 kg",
      "note": "Brief progression or swap note"
    }
  ]
}

User data:
${JSON.stringify(payload, null, 2)}`;

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${aiModel}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error('No response returned from Gemini.');

      const parsed = JSON.parse(rawText);
      if (!Array.isArray(parsed.exercises) || parsed.exercises.length === 0) {
        throw new Error('Gemini returned an unexpected format (missing exercises array).');
      }

      // Treat Gemini output as untrusted suggestions. Keep the existing slots,
      // resolve every exercise against the catalogue, and enforce equipment,
      // movement-pattern and focus restrictions locally.
      const returnedBySlot = new Map(parsed.exercises.filter((item) => item && typeof item === 'object').map((item) => [item.slotKey, item]));
      const enrichedExercises = currentDay.exercises.map((original) => {
        const suggestion = returnedBySlot.get(original.slotKey) || {};
        const suggestedName = normaliseExerciseName(suggestion.name || '');
        const candidate = EXERCISE_LIBRARY.find((item) => item.id === suggestion.id) ||
          EXERCISE_LIBRARY.find((item) => normaliseExerciseName(item.name) === suggestedName);
        const validCandidate = candidate &&
          candidate.pattern === original.pattern &&
          candidate.region === original.region &&
          hasEq(candidate) &&
          (!baseDay.allowedRegions || baseDay.allowedRegions.includes(candidate.region));
        const definition = validCandidate ? candidate : original;
        const enriched = enrichExerciseVideo({
          ...definition,
          ...suggestion,
          id: definition.id,
          name: definition.name,
          pattern: definition.pattern,
          region: definition.region,
          muscle: definition.muscle,
          eq: definition.eq,
          slotKey: original.slotKey,
          mins: definition.mins,
          videoSlug: definition.videoSlug,
          videoCues: definition.videoCues,
        });
        const starterRaw = estimateBeginnerWeight(definition, profile);
        const nextLoad = recommendExerciseLoad(definition, starterRaw.kg, goal === 'strength' ? '8–10' : GOALS[goal].repRange, sessionHistory, equipmentWeights);
        const starter = { ...starterRaw, kg: nextLoad.kg, label: nextLoad.kg === 0 ? 'Bodyweight' : `${nextLoad.kg} kg${starterRaw.isPerHand ? ' / hand' : ''}` };
        return {
          ...enriched,
          sets: Math.max(1, Math.min(6, Math.round(Number(suggestion.sets) || original.sets))),
          estMins: estimateExerciseMinutes(definition, Math.max(1, Math.min(6, Math.round(Number(suggestion.sets) || original.sets)))),
          repRange: hasHistory
            ? (typeof suggestion.repRange === 'string' ? suggestion.repRange : original.repRange)
            : (goal === 'strength' ? '8–10' : '8–12'),
          rest: typeof suggestion.rest === 'string' ? suggestion.rest : original.rest,
          suggestedLoad: starter.label,
          suggestedKg: starter.kg,
          inventoryLimited: nextLoad.limited,
          belowInventoryMinimum: nextLoad.belowMinimum,
          note: !hasHistory
            ? 'No completed training history — conservative beginner starting load. Prioritise controlled technique before increasing weight.'
            : (typeof suggestion.note === 'string' ? suggestion.note : original.note),
        };
      });
      setAiOverrides((prev) => ({
        ...prev,
        [overrideKey]: { exercises: enrichedExercises, summary: parsed.summary || 'Session updated.' },
      }));
      setAiResponse(parsed.summary || 'Applied AI optimisation.');
    } catch (err) {
      setAiError(err.message || 'Failed to contact Gemini API.');
    } finally {
      setAiLoading(false);
    }
  };

  const weeklyMuscleVolume = useMemo(() => {
    const totals = {};
    programme.forEach((day) => day.exercises.forEach((exercise) => {
      const sets = Number(exercise.sets || 0);
      Object.entries(exerciseExposure(exercise)).forEach(([muscle, contribution]) => {
        totals[muscle] = (totals[muscle] || 0) + sets * contribution;
      });
    }));
    return Object.entries(totals)
      .map(([muscle, sets]) => [muscle.replace(/\b\w/g, (letter) => letter.toUpperCase()), Math.round(sets * 10) / 10])
      .sort((a, b) => b[1] - a[1]);
  }, [programme]);

  const makeBackupPayload = () => ({
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: { goal, focus, daysPerWeek, sessionCap, constraints, equipment, profile, equipmentWeights, swaps },
    sessionHistory,
    logs,
    programmeVersions,
    restoredProgramme,
    workspaceState: Object.fromEntries([
      'gym_workout_sets', 'gym_workout_active', 'gym_workout_elapsed',
      'gym_workout_started_at', 'gym_workout_elapsed_base', 'gym_rest_deadline', 'gym_rest_duration', 'gym_exercise_notes',
      'gym_favourites', 'gym_supersets', 'gym_workout_templates', 'gym_workout_compact', 'gym_theme', 'gym_weight_unit',
      'gym_custom_exercises', 'gym_custom_session_exercises', 'gym_workout_order',
    ].map((key) => [key, localStorage.getItem(key)]).filter(([, value]) => value != null)),
  });

  const exportTrainingData = () => {
    const backup = makeBackupPayload();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gym-engine-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    URL.revokeObjectURL(url);
    const exported = new Date().toISOString();
    setLastBackupAt(exported);
    setBackupReminderDismissed(false);
    setDataNotice('Full backup exported, including saved programme versions and active workout state.');
  };

  const exportTrainingCsv = () => {
    const rows = [['session_date', 'session_name', 'goal', 'exercise_id', 'exercise_name', 'muscle', 'set_number', 'weight_kg', 'reps', 'warmup']];
    sessionHistory.slice().reverse().forEach((session) => (session.exercises || []).forEach((exercise) => {
      const sets = exercise.performanceDataVersion >= 2 && Array.isArray(exercise.setDetails)
        ? exercise.setDetails
        : [{ weight: exercise.weight, reps: exercise.reps, warmup: false }];
      sets.forEach((set, index) => rows.push([
        session.date, session.title, session.goal, exercise.id, exercise.name, exercise.muscle,
        index + 1, set.weight ?? '', set.reps ?? '', Boolean(set.warmup),
      ]));
    }));
    const csv = rows.map((row) => row.map((value) => { const text = String(value ?? ''); return '"' + (/^[=+\-@]/.test(text) ? "'" : '') + text.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gym-training-history-' + new Date().toISOString().slice(0, 10) + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const importTrainingData = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (![1, 2].includes(backup.version) || !backup.settings || !Array.isArray(backup.sessionHistory)) throw new Error('This is not a recognised Gym Engine backup.');
      if (backup.settings.goal && !GOALS[backup.settings.goal]) throw new Error('The backup contains an unsupported training goal.');
      if (backup.settings.focus && !FOCUSES.some((item) => item.id === backup.settings.focus)) throw new Error('The backup contains an unsupported training focus.');
      if (backup.settings.equipment != null && (!Array.isArray(backup.settings.equipment) || backup.settings.equipment.some((item) => typeof item !== 'string'))) throw new Error('The backup contains invalid equipment settings.');
      if (backup.sessionHistory.length > 1000) throw new Error('The backup contains too many sessions to import safely.');
      const validSessions = backup.sessionHistory.every((session) =>
        session && typeof session === 'object' && Number.isFinite(new Date(session.date).getTime()) && Array.isArray(session.exercises) && session.exercises.every((exercise) => exercise && typeof exercise === 'object')
      );
      if (!validSessions) throw new Error('The backup contains invalid session records. No data has been changed.');
      const s = backup.settings;
      if (s.goal) setGoal(s.goal);
      if (s.focus) setFocus(s.focus);
      if (s.daysPerWeek) setDaysPerWeek(Math.max(1, Math.min(7, Number(s.daysPerWeek))));
      if (s.sessionCap) setSessionCap(Number(s.sessionCap));
      if (typeof s.constraints === 'string') setConstraints(s.constraints);
      if (Array.isArray(s.equipment)) setEquipment(s.equipment);
      if (s.profile) setProfile(s.profile);
      if (s.equipmentWeights) setEquipmentWeights(s.equipmentWeights);
      if (s.swaps) setSwaps(s.swaps);
      setSessionHistory(backup.sessionHistory.slice(0, 100));
      setLogs(backup.logs && typeof backup.logs === 'object' ? backup.logs : {});
      if (Array.isArray(backup.programmeVersions)) setProgrammeVersions(backup.programmeVersions.filter((version) => version && Array.isArray(version.programme) && version.settings && Number.isFinite(new Date(version.createdAt).getTime())).slice(0, 12));
      setRestoredProgramme(backup.restoredProgramme && Array.isArray(backup.restoredProgramme.programme) && backup.restoredProgramme.settingsSignature ? backup.restoredProgramme : null);
      const workspaceKeys = new Set(['gym_workout_sets', 'gym_workout_active', 'gym_workout_elapsed', 'gym_workout_started_at', 'gym_workout_elapsed_base', 'gym_rest_deadline', 'gym_rest_duration', 'gym_exercise_notes', 'gym_favourites', 'gym_supersets', 'gym_workout_templates', 'gym_custom_exercises', 'gym_custom_session_exercises', 'gym_workout_order', 'gym_workout_compact', 'gym_theme', 'gym_weight_unit']);
      Object.entries(backup.workspaceState || {}).forEach(([key, value]) => {
        if (workspaceKeys.has(key) && typeof value === 'string') localStorage.setItem(key, value);
      });
      if (backup.workspaceState) setWorkspaceRestoreToken((value) => value + 1);
      setAiOverrides({});
      setDataNotice('Backup imported and validated. Saved sessions, settings and programme versions have been restored.');
    } catch (error) {
      setDataNotice(error.message || 'Could not import this backup.');
    } finally {
      event.target.value = '';
    }
  };

  const libraryQuality = useMemo(() => getExerciseLibrarySummary(EXERCISE_LIBRARY), []);
  const backupDue = sessionHistory.length > 0 && (!lastBackupAt || Date.now() - new Date(lastBackupAt).getTime() > 14 * 86400000);
  useEffect(() => {
    if (!sessionHistory.length) return;
    try {
      const previous = JSON.parse(localStorage.getItem('gym_auto_backups') || '[]');
      const snapshot = { createdAt: new Date().toISOString(), version: 2, settings: { goal, focus, daysPerWeek, sessionCap, constraints, equipment, profile, equipmentWeights, swaps }, sessionHistory, logs, programmeVersions, restoredProgramme, workspaceState: Object.fromEntries(['gym_workout_sets', 'gym_workout_active', 'gym_workout_elapsed', 'gym_workout_started_at', 'gym_workout_elapsed_base', 'gym_rest_deadline', 'gym_rest_duration', 'gym_exercise_notes', 'gym_favourites', 'gym_supersets', 'gym_workout_templates', 'gym_custom_exercises', 'gym_custom_session_exercises', 'gym_workout_compact', 'gym_theme', 'gym_weight_unit'].map((key) => [key, localStorage.getItem(key)]).filter(([, value]) => value != null)) };
      localStorage.setItem('gym_auto_backups', JSON.stringify([snapshot, ...previous].slice(0, 3)));
      setAutoBackupCount(Math.min(3, previous.length + 1));
    } catch {
      setDataNotice('Automatic local backup could not be updated. Export a manual backup to protect your data.');
    }
  }, [sessionHistory, goal, focus, daysPerWeek, sessionCap, constraints, equipment, profile, equipmentWeights, swaps, logs, programmeVersions, restoredProgramme]);

  const restoreLatestLocalBackup = () => {
    try {
      const backups = JSON.parse(localStorage.getItem('gym_auto_backups') || '[]');
      const backup = backups[0];
      if (!backup || !Array.isArray(backup.sessionHistory) || !backup.settings) {
        setDataNotice('No valid automatic local backup is available.');
        return;
      }
      if (!window.confirm('Restore the latest local snapshot? This replaces the current saved training history and settings.')) return;
      const s = backup.settings;
      if (s.goal && GOALS[s.goal]) setGoal(s.goal);
      if (s.focus && FOCUSES.some((item) => item.id === s.focus)) setFocus(s.focus);
      if (s.daysPerWeek) setDaysPerWeek(Math.max(1, Math.min(7, Number(s.daysPerWeek))));
      if (s.sessionCap) setSessionCap(Number(s.sessionCap));
      if (typeof s.constraints === 'string') setConstraints(s.constraints);
      if (Array.isArray(s.equipment)) setEquipment(s.equipment);
      if (s.profile) setProfile(s.profile);
      if (s.equipmentWeights) setEquipmentWeights(s.equipmentWeights);
      if (s.swaps) setSwaps(s.swaps);
      setSessionHistory(backup.sessionHistory.slice(0, 100));
      setLogs(backup.logs && typeof backup.logs === 'object' ? backup.logs : {});
      if (Array.isArray(backup.programmeVersions)) setProgrammeVersions(backup.programmeVersions.slice(0, 12));
      setRestoredProgramme(backup.restoredProgramme || null);
      const workspaceKeys = new Set(['gym_workout_sets', 'gym_workout_active', 'gym_workout_elapsed', 'gym_workout_started_at', 'gym_workout_elapsed_base', 'gym_rest_deadline', 'gym_rest_duration', 'gym_exercise_notes', 'gym_favourites', 'gym_supersets', 'gym_workout_templates', 'gym_custom_exercises', 'gym_custom_session_exercises', 'gym_workout_compact', 'gym_theme', 'gym_weight_unit']);
      Object.entries(backup.workspaceState || {}).forEach(([key, value]) => {
        if (workspaceKeys.has(key) && typeof value === 'string') localStorage.setItem(key, value);
      });
      setWorkspaceRestoreToken((value) => value + 1);
      setAiOverrides({});
      setDataNotice('Latest automatic local snapshot restored (' + new Date(backup.createdAt).toLocaleString('en-GB') + ').');
    } catch (error) {
      setDataNotice(error.message || 'Could not restore the automatic local backup.');
    }
  };

  const toggleEq = (item) => {
    setEquipment((prev) => prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]);
  };

  const profileSummary = profile.weightKg || profile.heightCm
    ? `${profile.gender}, ${profile.heightCm || '?'}cm, ${profile.weightKg || '?'}kg`
    : 'No body stats';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-3 md:p-6">
      <div className="max-w-4xl mx-auto space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/20 border border-blue-500/30 rounded-xl">
              <Dumbbell className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold tracking-tight">Precision Strength Engine</h1>
              <p className="text-[11px] text-slate-400">Offline-first · Date-based recovery · Direct Gemini API</p>
            </div>
          </div>
          <button onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-haspopup="dialog" className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 hover:bg-slate-800">
            <Menu className="h-4 w-4" /><span>Menu</span>
          </button>
        </header>

        {menuOpen && (
          <div className="fixed inset-0 z-50 bg-black/70" onClick={() => setMenuOpen(false)}>
            <aside role="dialog" aria-modal="true" aria-label="App menu" onClick={(e) => e.stopPropagation()} className="absolute right-0 top-0 h-full w-full max-w-lg overflow-y-auto border-l border-slate-800 bg-slate-950 p-4 shadow-2xl space-y-4">
              <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-4 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur">
                <div><h2 className="text-base font-semibold">Menu</h2><p className="text-[11px] text-slate-400">Setup, settings and training history</p></div>
                <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"><X className="h-5 w-5" /></button>
              </div>
              <nav className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
                <button onClick={() => { setSettingsOpen(true); setControlsOpen(false); setHistoryOpen(false); }} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs">Settings</button>
                <button onClick={() => { setSettingsOpen(false); setControlsOpen(true); setHistoryOpen(false); }} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs">Session setup</button>
                <button onClick={() => { setSettingsOpen(false); setControlsOpen(false); setHistoryOpen(true); }} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs">History</button>
              </nav>
        <section className="rounded-2xl border border-blue-500/20 bg-blue-950/20 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div><h2 className="text-sm font-semibold">Guided setup</h2><p className="text-[11px] text-slate-400">Configure the programme in a logical order. Your choices save automatically.</p></div>
            <span className="text-xs text-blue-300">Step {setupStep + 1} of 4</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {['Goal & focus','Schedule','Equipment','Weights & profile'].map((label,index)=>(
              <button key={label} onClick={()=>{
                setSetupStep(index);
                if(index===0){setSettingsOpen(true);setControlsOpen(true);}
                if(index===1){setControlsOpen(true);}
                if(index===2||index===3){setSettingsOpen(true);}
              }} className={`rounded-lg border px-2 py-2 text-xs ${setupStep===index?'bg-blue-600 border-blue-500 text-white':'bg-slate-950 border-slate-800 text-slate-300'}`}>
                {index+1}. {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400">{[
            'Choose your training goal and focus to shape exercise selection and progression.',
            'Set weekly frequency, session duration and any exercise exclusions.',
            'Select only equipment you can reliably access; exercise suggestions will respect this list.',
            'Enter available bar and dumbbell weights, then optional profile details for conservative starting loads.'
          ][setupStep]}</p>
        </section>

        {/* Minimisable Settings (Profile, Training Goal, Equipment Inventory, Gemini API) */}
        <section className="bg-slate-900/70 rounded-2xl border border-slate-800 overflow-hidden">
          <button onClick={() => setSettingsOpen(!settingsOpen)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Settings className="w-4 h-4 text-blue-400" />
              <span className="font-semibold text-sm">Settings</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {profileSummary} · {GOALS[goal].label} · {equipment.length} eq · {apiKey ? 'API Ready' : 'Offline'}
              </span>
            </div>
            {settingsOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {settingsOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-800/60 space-y-5">
              {/* Body Profile */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-xs font-semibold text-slate-200">Body Profile (Used for Starter Weights & Reps)</h3>
                </div>
                <p className="text-[11px] text-slate-400">
                  {hasHistory
                    ? 'Logged history detected — starter estimates serve as a fallback for new exercises.'
                    : 'No session history yet — assuming no previous gym experience and setting conservative beginner weights & reps.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Gender</label>
                    <select
                      value={profile.gender}
                      onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other / Prefer not to say</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Height (cm)</label>
                    <input
                      type="number"
                      placeholder="e.g., 178"
                      value={profile.heightCm}
                      onChange={(e) => setProfile({ ...profile, heightCm: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      placeholder="e.g., 78"
                      value={profile.weightKg}
                      onChange={(e) => setProfile({ ...profile, weightKg: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Physical Weight Inventory */}
              <div className="space-y-3 pt-3 border-t border-slate-800/60">
                <div>
                  <h3 className="text-xs font-semibold text-slate-200">Available Weight Inventory</h3>
                  <p className="text-[11px] text-slate-400 mt-1">Enter the weights you physically own. Dumbbell values are per hand. Barbell plates are listed per side; repeat a value if you own multiple pairs. Leave a field blank if you do not want that equipment type constrained.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div><label className="text-[11px] text-slate-400 block mb-1">Bar weights (kg)</label><input type="number" min="0" step="0.5" placeholder="e.g. 10, 15, 20" value={equipmentWeights.barWeightsKg ?? equipmentWeights.barWeightKg ?? ''} onChange={(e) => setEquipmentWeights({ ...equipmentWeights, barWeightsKg: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs" /></div>
                  <div><label className="text-[11px] text-slate-400 block mb-1">Plate weights per side (kg)</label><input type="text" placeholder="1.25, 2.5, 5, 10, 20" value={equipmentWeights.barPlatesPerSide} onChange={(e) => setEquipmentWeights({ ...equipmentWeights, barPlatesPerSide: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs" /></div>
                  <div><label className="text-[11px] text-slate-400 block mb-1">Dumbbell weights (kg / hand)</label><input type="text" placeholder="2, 4, 6, 8, 10, 12" value={equipmentWeights.dumbbellPerHand} onChange={(e) => setEquipmentWeights({ ...equipmentWeights, dumbbellPerHand: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs" /></div>
                </div>
                <p className="text-[10px] text-slate-500">Barbell combinations are calculated for each bar plus matching plates on both sides. The app selects the heaviest available load not exceeding its target.</p>
              </div>

              {/* Training Goal */}
              <div className="pt-3 border-t border-slate-800/60">
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">Training Goal</label>
                <select value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                  {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>

              {/* Gemini API Settings */}
              <div className="space-y-2.5 pt-3 border-t border-slate-800/60">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-xs font-semibold text-slate-200">Gemini API Settings</h3>
                </div>
                <p className="text-[11px] text-slate-400">Stored strictly in your browser's <code className="text-slate-300">localStorage</code>.</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 relative">
                    <Key className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => handleSaveApiKey(e.target.value)}
                      placeholder="Paste Gemini API key (AIza...)"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs"
                    />
                  </div>
                  <select value={aiModel} onChange={(e) => handleSaveModel(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs">
                    <option value="gemini-helium">gemini-helium</option>
                    <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
                    <option value="gemini-4-neon">gemini-4-neon</option>
                  </select>
                </div>
              </div>

              {/* Equipment Inventory */}
              <div className="space-y-3 pt-3 border-t border-slate-800/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-200">Available Equipment Inventory ({equipment.length})</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(PRESETS).map(([name, items]) => (
                      <button key={name} onClick={() => setEquipment(items)} className="text-[11px] px-2 py-1 rounded-md bg-slate-800 hover:bg-blue-600/30 border border-slate-700">
                        {name}
                      </button>
                    ))}
                    <button onClick={() => setEquipment([])} className="text-[11px] px-2 py-1 rounded-md bg-red-950/50 text-red-300 border border-red-900/50">
                      Clear
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                  <input value={eqSearch} onChange={(e) => setEqSearch(e.target.value)} placeholder="Filter equipment..." className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {Object.entries(EQUIPMENT_CATEGORIES).map(([cat, items]) => (
                    <div key={cat} className="space-y-1.5">
                      <h4 className="text-[11px] font-semibold text-blue-400 uppercase tracking-wider">{cat}</h4>
                      <div className="space-y-1">
                        {items.filter((i) => i.toLowerCase().includes(eqSearch.toLowerCase())).map((item) => (
                          <label key={item} className="flex items-center gap-2 text-xs cursor-pointer text-slate-300 hover:text-white">
                            <input type="checkbox" checked={equipment.includes(item)} onChange={() => toggleEq(item)} className="rounded border-slate-700 bg-slate-950 text-blue-600" />
                            {item}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Minimisable Session Setup */}
        <section className="bg-slate-900/70 rounded-2xl border border-slate-800 overflow-hidden">
          <button onClick={() => setControlsOpen(!controlsOpen)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span className="font-semibold text-sm">Session Setup</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {FOCUSES.find((f) => f.id === focus)?.label} · {daysPerWeek}d/wk · {sessionCap}m cap
              </span>
            </div>
            {controlsOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {controlsOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-800/60 space-y-3">
              <p className="text-[11px] text-slate-400">{recovery.detail}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">Training Focus</label>
                  <select value={focus} onChange={(e) => { setFocus(e.target.value); setActiveDay(0); }} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                    {FOCUSES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">Session Cap (mins)</label>
                  <select value={sessionCap} onChange={(e) => setSessionCap(Number(e.target.value))} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                    {[30, 35, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">Days / Week ({daysPerWeek})</label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <button
                        key={d}
                        onClick={() => { setDaysPerWeek(d); setActiveDay(0); }}
                        className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition ${daysPerWeek === d ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'}`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">Joint Limitations / Exclusions</label>
                  <input
                    value={constraints}
                    onChange={(e) => setConstraints(e.target.value)}
                    placeholder="e.g., avoid deep shoulder flexion..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              {daysPerWeek === 7 && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Day 7 is assigned as low-fatigue Active Recovery & Core to prevent stacking fatigue.</span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Minimisable Performance & Session History */}
        <section className="bg-slate-900/70 rounded-2xl border border-slate-800 overflow-hidden">
          <button onClick={() => setHistoryOpen(!historyOpen)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-2.5 flex-wrap">
              <History className="w-4 h-4 text-blue-400" />
              <span className="font-semibold text-sm">Session History & Progress</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">{sessionHistory.length} saved</span>
              {progressReadyCount > 0 && <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">{progressReadyCount} ready +2.5 kg</span>}
            </div>
            {historyOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {historyOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-800/60 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button onClick={exportTrainingData} className="min-h-11 px-3 py-2 rounded-lg text-xs bg-blue-600/20 border border-blue-500/30 text-blue-200">Export full backup</button>
                <button onClick={exportTrainingCsv} className="min-h-11 px-3 py-2 rounded-lg text-xs bg-slate-800 border border-slate-700 text-slate-200">Export CSV</button>
                <button onClick={restoreLatestLocalBackup} disabled={!autoBackupCount} className="min-h-11 px-3 py-2 rounded-lg text-xs bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-40">Restore local snapshot ({autoBackupCount})</button>
                <label className="min-h-11 flex items-center px-3 py-2 rounded-lg text-xs bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer">Import backup<input type="file" accept="application/json,.json" onChange={importTrainingData} className="hidden" /></label>
              </div>
              {backupDue && !backupReminderDismissed && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-amber-200">Your last manual backup {lastBackupAt ? 'is over 14 days old' : 'has not been exported yet'}. Automatic local snapshots are retained in this browser, but an exported backup protects against device or browser data loss.</p>
                <div className="flex gap-2"><button onClick={exportTrainingData} className="min-h-11 px-3 rounded-lg bg-amber-500/20 text-xs text-amber-100">Back up now</button><button aria-label="Dismiss backup reminder" onClick={() => setBackupReminderDismissed(true)} className="min-h-11 min-w-11 rounded-lg border border-amber-500/30 text-xs">Later</button></div>
              </div>}
              {dataNotice && <p className="text-[11px] text-emerald-300">{dataNotice}</p>}
              <AnalyticsDashboard history={sessionHistory} library={EXERCISE_LIBRARY} weeklyVolume={weeklyMuscleVolume} targets={trainingAdaptation.targets} performance={trainingAdaptation.performance} daysPerWeek={daysPerWeek} />
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-semibold text-slate-200">Exercise library quality</h3><span className={libraryQuality.errors ? 'text-[10px] text-amber-300' : 'text-[10px] text-emerald-300'}>{libraryQuality.errors ? libraryQuality.errors + ' errors' : libraryQuality.warnings ? libraryQuality.warnings + ' video warnings' : libraryQuality.total + ' checks passed'}</span></div>
                <p className="text-[10px] text-slate-500">Automated checks cover duplicate IDs, movement pattern, training region, primary muscle, equipment and metadata consistency.</p>
                {libraryQuality.issues.slice(0, 8).map((issue, index) => <p key={index} className={'text-[10px] ' + (issue.severity === 'error' ? 'text-amber-300' : 'text-slate-500')}>{issue.message}</p>)}
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between"><h3 className="text-xs font-semibold text-slate-200">Programme versions</h3><span className="text-[10px] text-slate-500">{programmeVersions.length} saved · max 12</span></div>
                <p className="text-[10px] text-slate-500">Programme snapshots are saved when the generated exercise selection, sets or settings change. Restoring a version also restores its associated training settings.</p>
                {programmeVersionNotice && <p className="text-[10px] text-emerald-300">{programmeVersionNotice}</p>}
                {programmeVersions.slice(0, 5).map((version) => <div key={version.id} className="flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
                  <div className="min-w-0"><p className="text-[11px] text-slate-200">{new Date(version.createdAt).toLocaleString('en-GB')}</p><p className="text-[10px] text-slate-500 truncate">{version.summary}</p></div>
                  <button onClick={() => restoreProgrammeVersion(version)} className="min-h-10 shrink-0 px-3 rounded-lg border border-slate-700 text-[10px] disabled:opacity-40" title="Restore this programme snapshot">Restore</button>
                </div>)}
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-200">Weekly volume targets & performance adaptation</h3>
                  <p className="text-[10px] text-slate-500 mt-1">Evidence-informed effective-set targets. Secondary muscle work counts fractionally. Targets adapt only when repeated performance trends are detected.</p>
                </div>
                {Object.entries(trainingAdaptation.targets).map(([muscle, target]) => {
                  const planned = weeklyMuscleVolume.find(([name]) => name.toLowerCase() === muscle)?.[1] || 0;
                  const status = trainingAdaptation.performance[muscle]?.status || 'developing';
                  const label = status === 'plateau' ? 'Plateau detected'
                    : status === 'regressing' ? 'Performance decline'
                      : status === 'progressing' ? 'Progressing · maintain'
                        : 'Baseline · more data needed';
                  return <div key={muscle} className="flex items-center justify-between gap-2 text-[11px] border-t border-slate-800/70 pt-1.5">
                    <span className="text-slate-300 capitalize">{muscle}</span>
                    <span className="text-slate-400 tabular-nums">{planned.toFixed(1)} / {target} sets</span>
                    <span className={status === 'regressing' ? 'text-amber-300 text-right' : status === 'plateau' ? 'text-blue-300 text-right' : 'text-slate-500 text-right'}>{label}</span>
                  </div>;
                })}
                {!sessionHistory.length && <p className="text-[10px] text-slate-500">Complete and save workouts to enable performance-based adjustments. No adjustment is made from incomplete sessions.</p>}
              </div>
              {sessionHistory.length === 0 ? (
                <p className="text-xs text-slate-400">No saved sessions yet. Tap <strong>Save Completed Session</strong> at the bottom of your workout to log the date and track recovery automatically.</p>
              ) : (
                sessionHistory.map((s) => (
                  <div key={s.id} className="text-xs p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-slate-200">{s.title}</span>
                      <span className="text-[11px] text-slate-400">{new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">{s.goal} · {s.exercises.length} exercises</div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* Minimisable Self-Audit */}
        <section className="bg-slate-900/70 rounded-2xl border border-slate-800 overflow-hidden">
          <button onClick={() => setAuditOpen(!auditOpen)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="font-semibold text-sm">Session Self-Audit</span>
            </div>
            {auditOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {auditOpen && (
            <div className="px-4 pb-4 pt-2 border-t border-slate-800/60 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{currentDay.exercises.reduce((a, b) => a + Number(b.sets || 0), 0)} hard sets this session.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Est. {currentDay.totalMins} min ≤ {sessionCap} min cap.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Session duration includes estimated work, rest intervals and setup time.</span>
              </div>
            </div>
          )}
        </section>            </aside>
          </div>
        )}

        {/* Day Tabs + Inline Update with AI Button */}
        <div className="flex gap-2 overflow-x-auto pb-1 items-center">
          {programme.map((p, idx) => (
            <button
              key={p.day}
              onClick={() => setActiveDay(idx)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${activeDay === idx ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'}`}
            >
              Day {p.day} · {aiOverrides[`${focus}-${p.day}`] ? 'AI ' : ''}{p.totalMins} min
            </button>
          ))}
          <button
            onClick={runGeminiOptimisation}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white disabled:opacity-50 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {aiLoading ? 'Updating...' : 'Update with AI'}
          </button>
          {dayOverride && (
            <button
              onClick={() => {
                setAiOverrides((prev) => {
                  const copy = { ...prev };
                  delete copy[overrideKey];
                  return copy;
                });
                setAiResponse('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        {aiError && <div className="text-xs p-2.5 rounded-xl bg-red-950/60 border border-red-800/60 text-red-300">{aiError}</div>}
        {aiResponse && <div className="text-xs p-2.5 rounded-xl bg-indigo-950/50 border border-indigo-500/30 text-indigo-200">{aiResponse}</div>}

        {/* Set-based workout workspace: active mode, rest timer, progression, summaries and history */}
        <WorkoutWorkspace
          key={workspaceRestoreToken}
          day={currentDay}
          programme={programme}
          history={sessionHistory}
          equipment={equipment}
          inventory={equipmentWeights}
          exerciseLibrary={EXERCISE_LIBRARY}
          hasEq={hasEq}
          goal={goal}
          onSwap={(slotKey, exerciseId) => {
            setSwaps((prev) => ({ ...prev, [slotKey]: exerciseId }));
          }}
          onComplete={(records, durationSeconds) => {
            const volume = records.reduce((sum, ex) => sum + ex.setDetails.reduce((v, set) => v + (Number(set.weight) || 0) * (Number(set.reps) || 0), 0), 0);
            const newEntry = {
              id: Date.now(),
              date: new Date().toISOString(),
              title: currentDay.title,
              goal: GOALS[goal].label,
              durationSeconds,
              volume,
              exercises: records,
            };
            setSessionHistory((prev) => [newEntry, ...prev].slice(0, 100));
            setSaveNotice('Workout saved to training history.');
          }}
        />


      </div>
    </div>
  );
}
