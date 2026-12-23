import React, { useEffect, useMemo, useRef, useState } from 'react';
import ExerciseVideo from './ExerciseVideo.jsx';
import {
  Check, ChevronDown, ChevronUp, Clock, Copy, Dumbbell, Heart, Maximize2,
  Minimize2, Minus, Pause, Play, Plus, RotateCcw, Save, Search, SkipForward,
  Timer, Trophy, X, ArrowUp, ArrowDown, Bell, CalendarDays, BarChart3,
  Scale, Info, Layers, Eye, EyeOff
} from 'lucide-react';

const readStore = (key, fallback) => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
  catch { return fallback; }
};
const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const kgList = (value) => String(value || '').split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0).sort((a,b) => a-b);
const restSeconds = (value) => {
  const n = String(value || '90').match(/\d+/g)?.map(Number) || [90];
  return Math.round(n.reduce((a,b) => a+b, 0) / n.length);
};
const targetReps = (value) => {
  const n = String(value || '8-12').match(/\d+/g)?.map(Number) || [8,12];
  return n.length > 1 ? Math.round((n[0]+n[n.length-1])/2) : n[0];
};
const muscleName = (s) => String(s || 'Other').replace(/\b\w/g, (c) => c.toUpperCase());
const findPlateCombination = (targetKg, plates) => {
  const target = Math.round(targetKg * 100);
  let states = new Map([[0, []]]);
  plates.forEach((plate) => {
    const p = Math.round(plate * 100);
    [...states.entries()].forEach(([sum, combo]) => {
      if (sum + p <= target && !states.has(sum + p)) states.set(sum + p, [...combo, plate]);
    });
  });
  if (states.has(target)) return { chosen: states.get(target), remainder: 0 };
  const best = Math.max(...[...states.keys()].filter((sum) => sum <= target));
  return { chosen: states.get(best) || [], remainder: (target - best) / 100 };
};
const attainableBarLoads = (inventory) => {
  const bars = kgList(inventory.barWeightsKg || inventory.barWeightKg);
  const plates = kgList(inventory.barPlatesPerSide);
  let totals = [0];
  plates.forEach((plate) => { totals = [...new Set([...totals, ...totals.map((v) => Math.round((v + plate) * 100) / 100)])]; });
  return [...new Set(bars.flatMap((bar) => totals.map((v) => Math.round((bar + 2 * v) * 100) / 100)))].sort((a,b)=>a-b);
};

export default function WorkoutWorkspace({
  day, programme = [], history = [], equipment = [], inventory = {},
  exerciseLibrary = [], hasEq = () => true, onSwap = () => {}, onComplete = () => {},
  goal = 'hypertrophy'
}) {
  const [setData, setSetData] = useState(() => readStore('gym_workout_sets', {}));
  const [active, setActive] = useState(() => readStore('gym_workout_active', false));
  const [compact, setCompact] = useState(() => readStore('gym_workout_compact', false));
  const [activeOnly, setActiveOnly] = useState(false);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [restDuration, setRestDuration] = useState(() => readStore('gym_rest_duration', 0));
  const [restDeadline, setRestDeadline] = useState(() => readStore('gym_rest_deadline', 0));
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil((readStore('gym_rest_deadline', 0) - Date.now()) / 1000)));
  const [restRunning, setRestRunning] = useState(() => readStore('gym_rest_deadline', 0) > Date.now());
  const [elapsed, setElapsed] = useState(() => readStore('gym_workout_elapsed', 0));
  const [startedAtTimestamp, setStartedAtTimestamp] = useState(() => readStore('gym_workout_started_at', 0));
  const elapsedAtStart = useRef(readStore('gym_workout_elapsed_base', readStore('gym_workout_elapsed', 0)));
  const [notes, setNotes] = useState(() => readStore('gym_exercise_notes', {}));
  const [favourites, setFavourites] = useState(() => readStore('gym_favourites', []));
  const [supersets, setSupersets] = useState(() => readStore('gym_supersets', {}));
  const [expanded, setExpanded] = useState({});
  const [showPlate, setShowPlate] = useState(false);
  const [plateLoad, setPlateLoad] = useState('');
  const [barWeight, setBarWeight] = useState(() => kgList(inventory.barWeightsKg || inventory.barWeightKg)[0] || 20);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [showCompare, setShowCompare] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templates, setTemplates] = useState(() => readStore('gym_workout_templates', []));
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState('Other');
  const [customExercises, setCustomExercises] = useState(() => readStore('gym_custom_exercises', []));
  const [extraIds, setExtraIds] = useState(() => readStore('gym_custom_session_exercises', {}));
  const [order, setOrder] = useState(() => readStore('gym_workout_order', []));
  const [undoStack, setUndoStack] = useState([]);
  const [theme, setTheme] = useState(() => readStore('gym_theme', 'dark'));
  const [unit, setUnit] = useState(() => readStore('gym_weight_unit', 'kg'));
  const [notificationEnabled, setNotificationEnabled] = useState(false);
  const [wakeError, setWakeError] = useState('');
  const wakeRef = useRef(null);
  const startedAt = useRef(null);
  const sessionKey = String(day?.day || 1);
  const baseExercises = day?.exercises || [];
  const extras = (extraIds[sessionKey] || []).map((id) => customExercises.find((e) => e.id === id) || exerciseLibrary.find((e) => e.id === id)).filter(Boolean);
  const exercises = useMemo(() => {
    const all = [...baseExercises, ...extras];
    if (!order.length) return all;
    const map = new Map(all.map((e) => [e.slotKey || e.id, e]));
    return [...order.map((id) => map.get(id)).filter(Boolean), ...all.filter((e) => !order.includes(e.slotKey || e.id))];
  }, [baseExercises, extras, order]);

  useEffect(() => { writeStore('gym_workout_sets', setData); }, [setData]);
  useEffect(() => { writeStore('gym_workout_active', active); }, [active]);
  useEffect(() => { writeStore('gym_workout_compact', compact); }, [compact]);
  useEffect(() => { writeStore('gym_rest_duration', restDuration); }, [restDuration]);
  useEffect(() => { writeStore('gym_exercise_notes', notes); }, [notes]);
  useEffect(() => { writeStore('gym_favourites', favourites); }, [favourites]);
  useEffect(() => { writeStore('gym_supersets', supersets); }, [supersets]);
  useEffect(() => { writeStore('gym_workout_templates', templates); }, [templates]);
  useEffect(() => { writeStore('gym_custom_exercises', customExercises); }, [customExercises]);
  useEffect(() => { writeStore('gym_custom_session_exercises', extraIds); }, [extraIds]);
  useEffect(() => { writeStore('gym_theme', theme); }, [theme]);
  useEffect(() => { writeStore('gym_weight_unit', unit); }, [unit]);
  useEffect(() => { writeStore('gym_workout_elapsed', elapsed); }, [elapsed]);
  useEffect(() => { writeStore('gym_workout_order', order); }, [order]);
  useEffect(() => { writeStore('gym_workout_started_at', startedAtTimestamp); }, [startedAtTimestamp]);
  useEffect(() => { writeStore('gym_workout_elapsed_base', elapsedAtStart.current); }, [elapsed, startedAtTimestamp]);
  useEffect(() => { writeStore('gym_rest_deadline', restRunning ? restDeadline : 0); }, [restRunning, restDeadline]);

  // Absolute timestamps keep workout and rest timers accurate across reloads
  // and background-tab throttling.
  useEffect(() => {
    if (!active || !startedAtTimestamp) return undefined;
    const tick = () => setElapsed(elapsedAtStart.current + Math.max(0, Math.floor((Date.now() - startedAtTimestamp) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [active, startedAtTimestamp]);
  useEffect(() => {
    if (!restRunning || !restDeadline) return undefined;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((restDeadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds <= 0) {
        setRestRunning(false);
        setRestDeadline(0);
        if (notificationEnabled && 'Notification' in window && Notification.permission === 'granted') new Notification('Rest complete', { body: 'Ready for your next set.' });
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [restRunning, restDeadline, notificationEnabled]);

  useEffect(() => {
    if (!active) return undefined;
    const warnBeforeLeaving = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [active]);

  useEffect(() => {
    const persistOnExit = () => {
      try {
        localStorage.setItem('gym_workout_sets', JSON.stringify(setData));
        localStorage.setItem('gym_workout_active', JSON.stringify(active));
        localStorage.setItem('gym_workout_elapsed', JSON.stringify(elapsed));
        localStorage.setItem('gym_workout_started_at', JSON.stringify(startedAtTimestamp));
        localStorage.setItem('gym_workout_elapsed_base', JSON.stringify(elapsedAtStart.current));
        localStorage.setItem('gym_workout_order', JSON.stringify(order));
        localStorage.setItem('gym_rest_deadline', JSON.stringify(restRunning ? restDeadline : 0));
      } catch {}
    };
    window.addEventListener('pagehide', persistOnExit);
    return () => window.removeEventListener('pagehide', persistOnExit);
  }, [setData, active, elapsed, startedAtTimestamp, restRunning, restDeadline, order]);
  useEffect(() => {
    if (!active) return undefined;
    const request = async () => {
      try { if ('wakeLock' in navigator) wakeRef.current = await navigator.wakeLock.request('screen'); }
      catch (e) { setWakeError(e?.message || 'Screen wake lock unavailable'); }
    };
    request();
    return () => { try { wakeRef.current?.release(); } catch {} wakeRef.current = null; };
  }, [active]);
  useEffect(() => {
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible' && active && 'wakeLock' in navigator) {
        try { wakeRef.current = await navigator.wakeLock.request('screen'); } catch {}
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [active]);

  const keyFor = (ex) => ex.slotKey || ex.id;
  const setsFor = (ex) => {
    const key = keyFor(ex);
    const stored = setData[key];
    if (Array.isArray(stored) && stored.length) return stored;
    const legacy = readStore('gym_logs', {})[key] || readStore('gym_logs', {})[ex.id];
    return Array.from({ length: Math.max(1, Number(ex.sets) || 3) }, (_, i) => ({
      weight: legacy?.weight ?? ex.suggestedKg ?? '', reps: legacy?.reps ?? targetReps(ex.repRange),
      done: false, warmup: false
    }));
  };
  const updateSet = (ex, index, patch) => {
    const key = keyFor(ex);
    const current = setsFor(ex);
    setUndoStack((prev) => [...prev, { key, value: current }].slice(-20));
    const next = current.map((s, i) => i === index ? { ...s, ...patch } : s);
    setSetData((prev) => ({ ...prev, [key]: next }));
  };
  const addSet = (ex, warmup = false) => {
    const current = setsFor(ex);
    setSetData((prev) => ({ ...prev, [keyFor(ex)]: [...current, { weight: current.at(-1)?.weight ?? ex.suggestedKg ?? '', reps: targetReps(ex.repRange), done: false, warmup }] }));
  };
  const removeSet = (ex, index) => setSetData((prev) => ({ ...prev, [keyFor(ex)]: setsFor(ex).filter((_, i) => i !== index) }));
  const undo = () => {
    const previous = undoStack.at(-1);
    if (!previous) return;
    setSetData((prev) => ({ ...prev, [previous.key]: previous.value }));
    setUndoStack((prev) => prev.slice(0, -1));
  };
  const startRest = (seconds = restDuration) => { const deadline = Date.now() + Math.max(0, seconds) * 1000; setRestDeadline(deadline); setRemaining(seconds); setRestRunning(seconds > 0); };
  const toggleDone = (ex, index) => {
    const current = setsFor(ex);
    const nextDone = !current[index]?.done;
    updateSet(ex, index, { done: nextDone });
    if (nextDone) {
      try { navigator.vibrate?.(25); } catch {}
      startRest(restDuration || restSeconds(ex.rest));
    }
  };
  const completedSets = exercises.reduce((n, ex) => n + setsFor(ex).filter((s) => s.done && !s.warmup).length, 0);
  const totalSets = exercises.reduce((n, ex) => n + setsFor(ex).filter((s) => !s.warmup).length, 0);
  const progress = totalSets ? Math.round(completedSets / totalSets * 100) : 0;
  const volume = exercises.reduce((sum, ex) => sum + setsFor(ex).filter((s) => s.done && !s.warmup).reduce((v, s) => v + (Number(s.weight)||0)*(Number(s.reps)||0), 0), 0);
  const duration = (n) => `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
  const previousFor = (ex) => history.find((s) => s.exercises?.some((e) => e.id === ex.id))?.exercises?.find((e) => e.id === ex.id);
  const previousLabel = (ex) => {
    const p = previousFor(ex);
    if (!p) return 'No previous performance';
    const rows = p.setDetails?.filter((s) => !s.warmup) || [];
    return rows.length ? `Last: ${rows.map((s) => `${s.weight} × ${s.reps}`).join(' · ')}` : `Last: ${p.weight ?? '—'} kg × ${p.reps ?? '—'}`;
  };
  const progressionFor = (ex) => {
    const previous = previousFor(ex);
    if (!previous) return { label: ex.suggestedLoad || 'Starter load', detail: 'Use a conservative starting load and establish repeatable technique.' };
    const rows = previous.setDetails?.filter((set) => !set.warmup) || [{ weight: previous.weight, reps: previous.reps }];
    const range = String(ex.repRange || '8–12').match(/\d+/g)?.map(Number) || [8, 12];
    const lowerTarget = range[0], upperTarget = range.at(-1);
    const prescribedSets = Math.max(1, Number(ex.sets) || 1);
    const allHit = rows.length >= prescribedSets && rows.every((set) => Number(set.reps) >= upperTarget);
    const recentReps = rows.map((set) => Number(set.reps) || 0);
    const lastWeight = Number(rows.at(-1)?.weight ?? previous.weight ?? ex.suggestedKg ?? 0);
    const name = (ex.name || '').toLowerCase();
    const assisted = /assisted/.test(name);
    const timed = /plank|wall sit|isometric|static hold/.test(name);
    const bodyweight = (Number(ex.suggestedKg) === 0 || /bodyweight|pull.?up|chin.?up|push.?up|dip/.test(name)) && lastWeight === 0;
    const dumbbells = /dumbbell|db_/i.test(ex.name + ' ' + ex.id);
    const isBarbell = ex.eq?.includes('Barbell') || /barbell/i.test(ex.name);
    const available = dumbbells ? kgList(inventory.dumbbellPerHand) : (isBarbell ? attainableBarLoads(inventory) : []);
    const step = Number(ex.stepKg) > 0 ? Number(ex.stepKg) : (dumbbells ? 1 : 2.5);
    let label = lastWeight ? lastWeight + ' kg · build reps' : 'Build reps';
    let detail = 'Repeat ' + lowerTarget + '–' + upperTarget + ' reps with consistent technique.';
    if (timed) {
      detail = allHit ? 'Increase each hold by 5–10 seconds while maintaining position.' : 'Build hold duration gradually without losing position.';
      label = allHit ? 'Increase hold duration' : 'Repeat hold duration';
    } else if (assisted) {
      detail = allHit ? 'Reduce assistance by the smallest available increment.' : 'Maintain assistance and build towards the top of the rep range.';
      label = allHit ? 'Reduce assistance' : 'Repeat assistance';
    } else if (bodyweight && !dumbbells && !isBarbell) {
      const nextRep = Math.min(upperTarget, Math.max(lowerTarget, Math.max(...recentReps, lowerTarget - 1) + 1));
      detail = allHit ? 'All prescribed sets reached the top of the range. Progress to a harder variation or add external load if available.' : 'Aim for ' + nextRep + ' reps per set, building towards ' + upperTarget + '.';
      label = allHit ? 'Progress variation' : 'Target ' + nextRep + ' reps';
    } else if (allHit) {
      const raw = lastWeight + step;
      const nextAvailable = available.length ? available.find((weight) => weight >= raw) : raw;
      if (nextAvailable != null && (!available.length || nextAvailable > lastWeight)) {
        label = (unit === 'lb' ? (nextAvailable * 2.20462262).toFixed(1) : nextAvailable) + ' ' + unit + (dumbbells ? ' / hand' : '');
        detail = 'All ' + prescribedSets + ' working sets reached ' + upperTarget + ' reps. Increase to ' + nextAvailable + ' kg and rebuild reps from the lower end.';
      } else {
        label = lastWeight + ' kg · inventory-limited';
        detail = 'All sets reached the rep ceiling, but the next load is not in your equipment inventory. Keep the load and build controlled reps or use a harder variation.';
      }
    } else {
      detail = 'Keep ' + lastWeight + ' kg and add reps to sets below ' + upperTarget + '.';
    }
    return { label, detail, allHit, lowerTarget, upperTarget };
  };
  const suggestionFor = (ex) => progressionFor(ex).label;

  const saveSession = () => {
    if (!exercises.length || completedSets === 0) return;
    const totalElapsed = active && startedAtTimestamp ? elapsedAtStart.current + Math.max(0, Math.floor((Date.now() - startedAtTimestamp) / 1000)) : elapsed;
    const records = exercises.map((ex) => {
      const completedWorkingSets = setsFor(ex).filter((set) => set.done && !set.warmup);
      return {
        id: ex.id, name: ex.name, muscle: ex.muscle, pattern: ex.pattern,
        performanceDataVersion: 2,
        sets: completedWorkingSets.length,
        // Store only completed working sets. Unfinished inputs and warm-ups must
        // not influence the performance trend or weekly training-volume model.
        setDetails: completedWorkingSets.map((set) => ({
          weight: Number(set.weight) || 0,
          reps: Number(set.reps) || 0,
          warmup: false,
        })),
        weight: Number(completedWorkingSets[0]?.weight) || 0,
        reps: Number(completedWorkingSets[0]?.reps) || 0,
      };
    }).filter((record) => record.setDetails.length > 0);
    onComplete(records, totalElapsed);
    setSetData((prev) => {
      const next = { ...prev };
      exercises.forEach((ex) => { delete next[keyFor(ex)]; });
      return next;
    });
    setActive(false); setStartedAtTimestamp(0); elapsedAtStart.current = 0; setRestRunning(false); setRestDeadline(0); setRemaining(0); setElapsed(0); setActiveOnly(false);
  };

  const startWorkout = () => { elapsedAtStart.current = elapsed; setStartedAtTimestamp(Date.now()); setActive(true); setActiveOnly(true); if (remaining > 0) startRest(remaining); };
  const pauseWorkout = () => {
    if (startedAtTimestamp) {
      const total = elapsedAtStart.current + Math.max(0, Math.floor((Date.now() - startedAtTimestamp) / 1000));
      elapsedAtStart.current = total;
      setElapsed(total);
    }
    setStartedAtTimestamp(0);
    if (restRunning) { const seconds = Math.max(0, Math.ceil((restDeadline - Date.now()) / 1000)); setRemaining(seconds); setRestRunning(false); setRestDeadline(0); }
    setActive(false);
  };
  const toggleFavourite = (id) => setFavourites((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  const move = (index, delta) => {
    const ids = exercises.map(keyFor); const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]]; setOrder(ids);
  };
  const saveTemplate = () => {
    if (!templateName.trim()) return;
    setTemplates((prev) => [...prev, { id: Date.now(), name: templateName.trim(), focus: day?.title, exercises: exercises.map((e) => ({ id: e.id, name: e.name })) }]);
    setTemplateName('');
  };
  const applyTemplate = (template) => {
    const ids = template.exercises.map((e) => e.id);
    setOrder(ids.map((id) => exercises.find((e) => e.id === id)?.slotKey || id));
  };
  const addCustom = () => {
    if (!customName.trim()) return;
    const item = { id: `custom_${Date.now()}`, name: customName.trim(), muscle: customMuscle, pattern: 'custom', region: 'upper', eq: ['Bodyweight Only'], sets: 3, repRange: '8–12', rest: '90s', suggestedKg: 0, suggestedLoad: 'Bodyweight', mins: 5 };
    setCustomExercises((prev) => [...prev, item]);
    setExtraIds((prev) => ({ ...prev, [sessionKey]: [...(prev[sessionKey] || []), item.id] }));
    setCustomName('');
  };
  const platePairs = useMemo(() => {
    const total = Number(plateLoad);
    const plates = kgList(inventory.barPlatesPerSide);
    if (!total || total < barWeight || !plates.length) return null;
    return findPlateCombination((total - barWeight) / 2, plates);
  }, [plateLoad, barWeight, inventory.barPlatesPerSide]);
  const muscleCoverage = useMemo(() => {
    const totals = {};
    programme.forEach((d) => d.exercises.forEach((e) => { totals[e.muscle || 'Other'] = (totals[e.muscle || 'Other'] || 0) + Number(e.sets || 0); }));
    return Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  }, [programme]);
  const recentVolumes = history.slice(0, 8).reverse().map((session) => ({
    label: new Date(session.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    volume: Number(session.volume) || (session.exercises || []).reduce((sum, ex) => sum + ((ex.setDetails || []).length ? ex.setDetails.reduce((v, set) => v + (Number(set.weight)||0)*(Number(set.reps)||0), 0) : (Number(ex.weight)||0)*(Number(ex.reps)||0)*(Number(ex.sets)||1)), 0)
  }));
  const maxVolume = Math.max(1, ...recentVolumes.map((v) => v.volume));
  const personalRecords = Object.values(history.reduce((acc, session) => {
    (session.exercises || []).forEach((ex) => {
      const best = Math.max(0, ...(ex.setDetails || []).filter((set) => !set.warmup).map((set) => Number(set.weight)||0), Number(ex.weight)||0);
      if (!acc[ex.id] || best > acc[ex.id].weight) acc[ex.id] = { id: ex.id, name: ex.name, weight: best };
    });
    return acc;
  }, {})).sort((a,b) => b.weight-a.weight).slice(0,5);
  const exerciseOptions = exerciseLibrary.filter((e) => hasEq(e));
  const comparisonA = exerciseLibrary.find((e) => e.id === compareA);
  const comparisonB = exerciseLibrary.find((e) => e.id === compareB);
  const monthDays = useMemo(() => {
    const now = new Date(); const year = now.getFullYear(); const month = now.getMonth();
    const first = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    const dates = Array.from({ length: first }, () => null).concat(Array.from({ length: count }, (_,i)=>i+1));
    return { label: now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), dates, completed: new Set(history.filter((s)=>{const d=new Date(s.date);return d.getFullYear()===year&&d.getMonth()===month;}).map((s)=>new Date(s.date).getDate())) };
  }, [history]);

  const shell = theme === 'dark' ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const panel = theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200';
  const muted = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';

  return <div className={`space-y-4 ${theme === 'light' ? 'theme-light' : ''}`}>
    <section className={`rounded-2xl border p-3 md:p-4 ${panel}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><div className="font-semibold text-sm">{day?.title || 'Workout'}</div><div className={`text-xs mt-1 ${muted}`}>{completedSets}/{totalSets} working sets · {duration(elapsed)} elapsed · {Math.round(volume).toLocaleString('en-GB')} kg volume</div></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="px-2.5 py-2 rounded-lg border border-slate-700 text-xs">{theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>
          <button onClick={() => setCompact(!compact)} className="px-2.5 py-2 rounded-lg border border-slate-700 text-xs">{compact ? 'Expanded cards' : 'Compact cards'}</button>
          <button onClick={() => setActiveOnly(!activeOnly)} className="px-2.5 py-2 rounded-lg border border-slate-700 text-xs">{activeOnly ? 'Show all' : 'Active mode'}</button>
          <button onClick={() => setFavouritesOnly(!favouritesOnly)} className="px-2.5 py-2 rounded-lg border border-slate-700 text-xs">{favouritesOnly ? 'All exercises' : 'Favourites'}</button>
          <button onClick={undo} disabled={!undoStack.length} className="px-2.5 py-2 rounded-lg border border-slate-700 text-xs disabled:opacity-40"><RotateCcw className="inline w-3 h-3 mr-1"/>Undo</button>
        </div>
      </div>
      <div className="mt-3 h-2 rounded-full bg-slate-700/60 overflow-hidden" role="progressbar" aria-label="Workout completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}><div className="h-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }}/></div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!active ? <button onClick={startWorkout} className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold"><Play className="inline w-4 h-4 mr-1"/>Start workout</button> : <button onClick={pauseWorkout} className="min-h-11 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-semibold"><Pause className="inline w-4 h-4 mr-1"/>Pause workout</button>}
        <button onClick={()=>setShowPlate(!showPlate)} className="px-3 py-2.5 rounded-xl border border-slate-700 text-xs"><Scale className="inline w-3.5 h-3.5 mr-1"/>Plate calculator</button>
        <label className={`flex items-center gap-2 text-xs ${muted}`}><Bell className="w-3.5 h-3.5"/><input type="checkbox" checked={notificationEnabled} onChange={async(e)=>{if(e.target.checked&&'Notification'in window){const p=await Notification.requestPermission();setNotificationEnabled(p==='granted');}else setNotificationEnabled(false);}}/>Rest notifications</label>
        <label className={`flex items-center gap-2 text-xs ${muted}`}>Units <select value={unit} onChange={(e)=>setUnit(e.target.value)} className="rounded-lg bg-slate-950 border border-slate-700 p-1.5"><option value="kg">kg</option><option value="lb">lb</option></select></label>
        <label className={`flex items-center gap-2 text-xs ${muted}`}>Auto-rest <select value={restDuration} onChange={(e)=>setRestDuration(Number(e.target.value))} className="rounded-lg bg-slate-950 border border-slate-700 p-1.5"><option value={0}>Exercise default</option><option value={30}>30s</option><option value={45}>45s</option><option value={60}>60s</option><option value={90}>90s</option><option value={120}>120s</option><option value={150}>150s</option><option value={180}>180s</option><option value={240}>240s</option></select></label>
      </div>
      {restRunning && <div className="mt-3 rounded-xl bg-blue-950/50 border border-blue-500/30 p-3 flex items-center justify-between"><div><div className="text-xs text-blue-200">Rest timer</div><div className="text-2xl font-bold tabular-nums" role="timer" aria-live="off">{duration(remaining)}</div></div><div className="flex gap-2"><button onClick={()=>{const deadline=(restDeadline||Date.now())+15000;setRestDeadline(deadline);setRemaining(Math.ceil((deadline-Date.now())/1000));}} className="min-h-11 px-3 py-2 rounded-lg bg-blue-900 text-xs">+15s</button><button onClick={()=>{setRestRunning(false);setRestDeadline(0);setRemaining(0);}} className="min-h-11 px-3 py-2 rounded-lg bg-blue-600 text-xs">Skip</button></div></div>}
      {wakeError && <p className={`text-xs mt-2 ${muted}`}>{wakeError}</p>}
    </section>

    {showPlate && <section className={`rounded-2xl border p-3 space-y-3 ${panel}`}><div className="flex justify-between"><h3 className="font-semibold text-sm">Barbell plate calculator</h3><button onClick={()=>setShowPlate(false)}><X className="w-4 h-4"/></button></div><div className="grid grid-cols-2 gap-2"><label className="text-xs">Target total (kg)<input type="number" value={plateLoad} onChange={(e)=>setPlateLoad(e.target.value)} className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-2" placeholder="e.g. 80"/></label><label className="text-xs">Bar weight<select value={barWeight} onChange={(e)=>setBarWeight(Number(e.target.value))} className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-2">{kgList(inventory.barWeightsKg || inventory.barWeightKg).map((w)=><option key={w} value={w}>{w} kg</option>)}</select></label></div>{plateLoad && <div className="rounded-xl bg-slate-950 p-3"><div className="text-xs text-slate-400">Each side of the bar</div>{platePairs?.chosen ? <><div className="flex flex-wrap gap-1 mt-2">{platePairs.chosen.map((w,i)=><span key={i} className="px-2 py-2 rounded-md bg-blue-700 text-white text-xs font-bold">{w} kg</span>)}</div><p className="text-xs mt-2">{platePairs.remainder === 0 ? 'Exact match' : `Not achievable with listed plates (unloaded remainder: ${platePairs.remainder} kg per side).`}</p></> : <p className="text-xs text-amber-300">Enter a valid target and configure bar plates in Settings.</p>}</div>}</section>}

    <section className={`rounded-2xl border p-3 space-y-3 ${panel}`}>
      <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-sm">Programme overview</h3><span className={`text-xs ${muted}`}>{programme.length} sessions / week</span></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{programme.map((d)=>{const done=d.exercises.reduce((n,e)=>n+(setData[e.slotKey||e.id]||[]).filter((s)=>s.done&&!s.warmup).length,0);return <div key={d.day} className="rounded-xl bg-slate-950/70 border border-slate-800 p-2"><div className="text-xs font-semibold">Day {d.day}</div><div className={`text-[10px] mt-1 ${muted}`}>{d.exercises.length} exercises · {d.totalMins} min</div><div className="h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden"><div className="h-full bg-emerald-500" style={{width:`${d.exercises.length?done/(d.exercises.reduce((n,e)=>n+Number(e.sets||0),0)||1)*100:0}%`}}/></div></div>})}</div>
      <div className="flex flex-wrap gap-2 items-center"><input value={templateName} onChange={(e)=>setTemplateName(e.target.value)} placeholder="Template name" className="min-w-0 flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs"/><button onClick={saveTemplate} className="rounded-lg bg-slate-800 px-3 py-2 text-xs"><Save className="inline w-3 h-3 mr-1"/>Save template</button></div>
      {templates.length>0&&<div className="flex flex-wrap gap-2">{templates.map((t)=><button key={t.id} onClick={()=>applyTemplate(t)} className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs">Use {t.name}</button>)}</div>}
    </section>

    {!activeOnly && <section className={`rounded-2xl border p-3 space-y-3 ${panel}`}>
      <div className="flex items-center gap-2"><BarChart3 className="w-4 h-4"/><h3 className="font-semibold text-sm">Training balance</h3></div>
      {muscleCoverage.map(([muscle,sets])=><div key={muscle}><div className="flex justify-between text-xs mb-1"><span>{muscleName(muscle)}</span><span>{sets} planned sets / week</span></div><div className="h-2 rounded-full bg-slate-700 overflow-hidden"><div className="h-full bg-blue-500" style={{width:`${Math.min(100,sets/Math.max(1,...muscleCoverage.map(x=>x[1]))*100)}%`}}/></div></div>)}
      <div className="pt-2 border-t border-slate-700"><div className="flex items-center gap-2 mb-2"><CalendarDays className="w-4 h-4"/><h4 className="text-xs font-semibold">Training calendar · {monthDays.label}</h4></div><div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-400">{['S','M','T','W','T','F','S'].map((d,i)=><span key={i}>{d}</span>)}{monthDays.dates.map((d,i)=><span key={i} className={`rounded-md py-1.5 ${d&&monthDays.completed.has(d)?'bg-emerald-600 text-white':d?'bg-slate-950':''}`}>{d||''}</span>)}</div></div>
    </section>}

    {!activeOnly && history.length > 0 && <section className={`rounded-2xl border p-3 space-y-3 ${panel}`}>
      <div className="flex items-center gap-2"><BarChart3 className="w-4 h-4"/><h3 className="font-semibold text-sm">Progress dashboard</h3></div>
      <div><div className="text-xs font-semibold mb-2">Training volume · last {recentVolumes.length} sessions</div><div className="flex items-end gap-2 h-24">{recentVolumes.map((v,i)=><div key={i} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1"><div className="w-full rounded-t bg-blue-500/80" style={{height:`${Math.max(3,v.volume/maxVolume*72)}px`}}/><span className="text-[9px] text-slate-400 truncate w-full text-center">{v.label}</span></div>)}</div></div>
      {personalRecords.length>0&&<div className="border-t border-slate-700 pt-2"><div className="text-xs font-semibold mb-2">Heaviest recorded working loads</div><div className="grid grid-cols-1 sm:grid-cols-2 gap-1">{personalRecords.map((p)=><div key={p.id} className="flex justify-between gap-2 text-xs"><span className="truncate">{p.name}</span><b>{p.weight} kg</b></div>)}</div></div>}
    </section>}

    {showCompare && <section className={`rounded-2xl border p-3 space-y-3 ${panel}`}><div className="flex justify-between"><h3 className="font-semibold text-sm">Exercise comparison</h3><button onClick={()=>setShowCompare(false)}><X className="w-4 h-4"/></button></div><div className="grid grid-cols-2 gap-2">{[compareA,setCompareA,compareB,setCompareB].filter((_,i)=>i%2===0).map((value,i)=><select key={i} value={value} onChange={(e)=>(i===0?setCompareA:setCompareB)(e.target.value)} className="min-w-0 rounded-lg bg-slate-950 border border-slate-700 p-2 text-xs"><option value="">Choose exercise</option>{exerciseLibrary.map((e)=><option key={e.id} value={e.id}>{e.name}</option>)}</select>)}</div>{comparisonA&&comparisonB&&<div className="grid grid-cols-2 gap-2 text-xs"><div className="rounded-xl bg-slate-950 p-3"><b>{comparisonA.name}</b><p className="mt-2">Muscle: {comparisonA.muscle}</p><p>Pattern: {comparisonA.pattern}</p><p>Equipment: {comparisonA.eq?.join(', ')}</p></div><div className="rounded-xl bg-slate-950 p-3"><b>{comparisonB.name}</b><p className="mt-2">Muscle: {comparisonB.muscle}</p><p>Pattern: {comparisonB.pattern}</p><p>Equipment: {comparisonB.eq?.join(', ')}</p></div></div>}</section>}

    <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-sm">Exercises · {exercises.length}</h3><div className="flex gap-3"><button onClick={()=>setLibraryOpen(!libraryOpen)} className="text-xs text-blue-300">Exercise library</button><button onClick={()=>setShowCompare(!showCompare)} className="text-xs text-blue-300">Compare exercises</button></div></div>
    {libraryOpen && <section className={`rounded-2xl border p-3 space-y-2 ${panel}`}><h3 className="font-semibold text-sm">Exercise library</h3><input value={librarySearch} onChange={(e)=>setLibrarySearch(e.target.value)} placeholder="Search by exercise, muscle or movement" className="w-full rounded-lg bg-slate-950 border border-slate-700 p-2 text-xs"/><div className="max-h-64 overflow-y-auto space-y-1">{exerciseOptions.filter((e)=>[e.name,e.muscle,e.pattern].join(' ').toLowerCase().includes(librarySearch.toLowerCase())).slice(0,60).map((e)=><div key={e.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 p-2"><div className="min-w-0"><div className="text-xs font-semibold">{e.name}</div><div className="text-[10px] text-slate-400">{e.muscle} · {e.pattern} · {e.fatigue==='high'?'Advanced':e.fatigue==='medium'?'Intermediate':'Beginner'}</div></div><button onClick={()=>setExtraIds((p)=>({...p,[sessionKey]:[...(p[sessionKey]||[]),e.id]}))} disabled={exercises.some((x)=>x.id===e.id)} className="shrink-0 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[10px] disabled:opacity-40">Add</button></div>)}</div></section>}
    {exercises.map((ex,index)=>{
      const key=keyFor(ex); const sets=setsFor(ex); const previous=previousFor(ex);
      const alternatives=exerciseLibrary.filter((a)=>a.id!==ex.id&&a.pattern===ex.pattern&&hasEq(a)&&(!day.allowedRegions||day.allowedRegions.includes(a.region)));
      const isOpen=expanded[key] ?? !compact;
      if((activeOnly&&sets.every((s)=>s.done))||(favouritesOnly&&!favourites.includes(ex.id)))return null;
      return <section key={key} className={`rounded-2xl border p-3 space-y-3 ${panel}`}>
        <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><button onClick={()=>setExpanded((p)=>({...p,[key]:!isOpen}))} className="text-left font-semibold text-sm">{ex.name}</button><p className={`text-[11px] mt-1 ${muted}`}>{ex.muscle} · {ex.pattern} · {ex.eq?.join(', ')||'Custom'}</p></div><div className="flex gap-1"><button title="Favourite" onClick={()=>toggleFavourite(ex.id)} className={`p-2 rounded-lg ${favourites.includes(ex.id)?'text-pink-400':'text-slate-500'}`}><Heart className="w-4 h-4" fill={favourites.includes(ex.id)?'currentColor':'none'}/></button><button onClick={()=>move(index,-1)} className="p-2 text-slate-400"><ArrowUp className="w-4 h-4"/></button><button onClick={()=>move(index,1)} className="p-2 text-slate-400"><ArrowDown className="w-4 h-4"/></button><button onClick={()=>setExpanded((p)=>({...p,[key]:!isOpen}))} className="p-2 text-slate-400">{isOpen?<ChevronUp className="w-4 h-4"/>:<ChevronDown className="w-4 h-4"/>}</button></div></div>
        <div className="flex flex-wrap gap-2 text-[11px]"><span className="rounded-full bg-blue-500/15 text-blue-300 px-2 py-1">Suggested: {suggestionFor(ex)}</span><span className="rounded-full bg-slate-800 px-2 py-1">{ex.sets} × {ex.repRange}</span><span className="rounded-full bg-slate-800 px-2 py-1">Rest {ex.rest}</span></div>
        <p className={`text-[11px] ${muted}`}>{previousLabel(ex)}</p><p className={`text-[11px] ${muted}`}>{progressionFor(ex).detail}</p>
        {isOpen&&<>
          <ExerciseVideo exerciseId={ex.id} videoSlug={ex.videoSlug} videoCues={ex.videoCues || []} />
          {alternatives.length>0&&<label className="block text-xs">Exercise substitution<select value={ex.id} onChange={(e)=>onSwap(ex.slotKey,e.target.value)} className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-2 text-xs">{[ex,...alternatives].map((a)=><option key={a.id} value={a.id}>{a.name} · {a.muscle}</option>)}</select><span className={`block mt-1 ${muted}`}>Alternatives retain the movement pattern and respect selected equipment.</span></label>}
          <div className="space-y-2">{sets.map((s,i)=><div key={i} className={`grid grid-cols-[auto_1fr_1fr_auto] gap-2 items-center rounded-xl p-2 ${s.done?'bg-emerald-950/40 border border-emerald-700/40':'bg-slate-950/70'}`}><span className="text-xs font-semibold text-slate-400 w-6">{s.warmup?'W':i+1}</span><label className="text-[10px] text-slate-400">{unit}<input type="number" inputMode="decimal" min="0" step="0.5" value={s.weight===''?'':(unit==='lb'?(Number(s.weight)*2.20462262).toFixed(1):s.weight)} onChange={(e)=>updateSet(ex,i,{weight:e.target.value===''?'':(unit==='lb'?Number(e.target.value)/2.20462262:Number(e.target.value))})} className="block w-full min-w-0 mt-1 rounded-md bg-slate-900 border border-slate-700 px-2 py-2 text-sm text-white"/></label><label className="text-[10px] text-slate-400">{/plank|wall sit|isometric|static hold/i.test(ex.name) ? "Seconds" : "Reps"}<input type="number" inputMode="numeric" min="0" step="1" value={s.reps} onChange={(e)=>updateSet(ex,i,{reps:e.target.value})} className="block w-full min-w-0 mt-1 rounded-md bg-slate-900 border border-slate-700 px-2 py-2 text-sm text-white"/></label><button onClick={()=>toggleDone(ex,i)} className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.done?'bg-emerald-600 text-white':'bg-slate-800 text-slate-300'}`} aria-label={s.done?'Undo completed set':'Complete set'}>{s.done?<Check className="w-5 h-5"/>:<Plus className="w-5 h-5"/>}</button></div>)}</div>
          <div className="flex flex-wrap gap-2"><button onClick={()=>addSet(ex,false)} className="text-xs px-3 py-2 rounded-lg border border-slate-700"><Plus className="inline w-3 h-3 mr-1"/>Add set</button><button onClick={()=>addSet(ex,true)} className="text-xs px-3 py-2 rounded-lg border border-slate-700">Add warm-up</button><button onClick={()=>removeSet(ex,sets.length-1)} disabled={sets.length<=1} className="text-xs px-3 py-2 rounded-lg border border-slate-700 disabled:opacity-40"><Minus className="inline w-3 h-3 mr-1"/>Remove last</button><button onClick={()=>setSupersets((p)=>({...p,[key]:!p[key]}))} className={`text-xs px-3 py-2 rounded-lg border ${supersets[key]?'border-indigo-500 text-indigo-300':'border-slate-700'}`}><Layers className="inline w-3 h-3 mr-1"/>Superset</button></div>
          {supersets[key]&&<p className="text-[11px] text-indigo-300">Marked for a superset. Pair with the adjacent marked exercise.</p>}
          <label className="block text-xs">Exercise notes<textarea value={notes[key]||''} onChange={(e)=>setNotes((p)=>({...p,[key]:e.target.value}))} rows={2} placeholder="Technique cues, setup or observations..." className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-2 text-xs"/></label>
        </>}
      </section>;
    })}

    {!activeOnly&&<section className={`rounded-2xl border p-3 space-y-2 ${panel}`}><h3 className="font-semibold text-sm">Custom exercise</h3><div className="grid grid-cols-2 gap-2"><input value={customName} onChange={(e)=>setCustomName(e.target.value)} placeholder="Exercise name" className="min-w-0 rounded-lg bg-slate-950 border border-slate-700 p-2 text-xs"/><input value={customMuscle} onChange={(e)=>setCustomMuscle(e.target.value)} placeholder="Primary muscle" className="min-w-0 rounded-lg bg-slate-950 border border-slate-700 p-2 text-xs"/></div><button onClick={addCustom} className="rounded-lg bg-slate-800 px-3 py-2 text-xs"><Plus className="inline w-3 h-3 mr-1"/>Add to this workout</button></section>}

    <section className={`rounded-2xl border p-3 space-y-3 ${panel}`}><div className="flex justify-between items-center"><div><h3 className="font-semibold text-sm">Workout summary</h3><p className={`text-xs mt-1 ${muted}`}>{completedSets} of {totalSets} working sets complete</p></div><Trophy className="w-5 h-5 text-amber-400"/></div><div className="grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-slate-950 p-2"><div className="text-lg font-bold">{completedSets}</div><div className={`text-[10px] ${muted}`}>Sets</div></div><div className="rounded-xl bg-slate-950 p-2"><div className="text-lg font-bold">{Math.round(volume).toLocaleString('en-GB')}</div><div className={`text-[10px] ${muted}`}>kg volume</div></div><div className="rounded-xl bg-slate-950 p-2"><div className="text-lg font-bold">{duration(elapsed)}</div><div className={`text-[10px] ${muted}`}>Duration</div></div></div><button onClick={saveSession} disabled={completedSets===0} className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold text-sm py-3"><Save className="inline w-4 h-4 mr-2"/>Save completed workout</button><p className={`text-[11px] ${muted}`}>Completed set details, notes, duration and volume are saved to your training history. Unfinished sets remain available.</p></section>
  </div>;
}
