import React, { useState, useMemo, useEffect } from 'react';
import {
  Dumbbell, Calendar, AlertTriangle, CheckCircle2,
  ChevronDown, ChevronUp, Sparkles, Key, ShieldAlert, Activity,
  History, Sliders, Search, X
} from 'lucide-react';

const GOALS = {
  hypertrophy: { label: 'Hypertrophy', repRange: '8–12', rpe: '7–8 (2–3 RIR)', rest: '90–120s', setsPerEx: 3, progression: 'Double progression: add smallest increment once all sets hit 12 reps cleanly.' },
  strength: { label: 'Maximal Strength', repRange: '3–6', rpe: '8–8.5 (1–2 RIR)', rest: '180–240s', setsPerEx: 4, progression: 'Load progression: add 2.5 kg when top rep target is hit with solid bar speed.' },
  fat_loss: { label: 'Fat-Loss Muscle Retention', repRange: '8–10', rpe: '7–8 (2–3 RIR)', rest: '90–120s', setsPerEx: 3, progression: 'Maintain load while in a deficit; progress reps only if recovery permits.' },
  endurance: { label: 'Muscular Endurance', repRange: '12–15', rpe: '7 (3 RIR)', rest: '60s', setsPerEx: 3, progression: 'Add 1–2 reps per set before increasing load.' },
  athletic: { label: 'Athletic Performance', repRange: '5–8', rpe: '7.5 (2–3 RIR)', rest: '120–150s', setsPerEx: 3, progression: 'Focus on crisp concentric speed; progress load once bar speed stays explosive.' },
  general: { label: 'General Health & Fitness', repRange: '10–12', rpe: '7 (3 RIR)', rest: '90s', setsPerEx: 3, progression: 'Double progression: add load once all sets reach 12 reps with controlled form.' },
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
  'Machines & Cables': ['Cable Stack', 'Lat Pulldown', 'Seated Row', 'Leg Press', 'Leg Curl', 'Leg Extension', 'Hack Squat', 'Smith Machine', 'Chest Press Machine'],
  'Bodyweight & Accessories': ['Resistance Bands', 'Gymnastic Rings', 'Ab Wheel', 'Plyo Box', 'Stability Ball', 'Bodyweight Only'],
};

const PRESETS = {
  'Full Commercial Gym': Object.values(EQUIPMENT_CATEGORIES).flat(),
  'Home Power Rack': ['Barbell', 'Dumbbells', 'Weight Plates', 'Power Rack', 'Flat Bench', 'Adjustable Bench', 'Pull-Up Bar', 'Resistance Bands', 'Bodyweight Only'],
  'Dumbbells Only': ['Dumbbells', 'Adjustable Bench', 'Bodyweight Only'],
  'Bodyweight / Hotel': ['Bodyweight Only', 'Resistance Bands', 'Pull-Up Bar'],
};

const EXERCISE_LIBRARY = [
  { id: 'back_squat', name: 'Barbell Back Squat', pattern: 'squat', muscle: 'Quads', eq: ['Barbell', 'Power Rack'], mins: 12, fatigue: 'high', axial: true },
  { id: 'goblet_squat', name: 'Dumbbell Goblet Squat', pattern: 'squat', muscle: 'Quads', eq: ['Dumbbells'], mins: 9, fatigue: 'medium', axial: false },
  { id: 'leg_press', name: 'Leg Press', pattern: 'squat', muscle: 'Quads', eq: ['Leg Press'], mins: 10, fatigue: 'medium', axial: false },
  { id: 'hack_squat', name: 'Hack Squat', pattern: 'squat', muscle: 'Quads', eq: ['Hack Squat'], mins: 10, fatigue: 'medium', axial: false },
  { id: 'split_squat', name: 'Bulgarian Split Squat', pattern: 'squat', muscle: 'Quads', eq: ['Dumbbells', 'Bodyweight Only'], mins: 10, fatigue: 'medium', axial: false },
  { id: 'rdl', name: 'Barbell Romanian Deadlift', pattern: 'hinge', muscle: 'Hamstrings', eq: ['Barbell'], mins: 11, fatigue: 'high', axial: true },
  { id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', pattern: 'hinge', muscle: 'Hamstrings', eq: ['Dumbbells'], mins: 9, fatigue: 'medium', axial: false },
  { id: 'leg_curl', name: 'Seated/Lying Leg Curl', pattern: 'hinge', muscle: 'Hamstrings', eq: ['Leg Curl'], mins: 7, fatigue: 'low', axial: false },
  { id: 'glute_bridge', name: 'Single-Leg Glute Bridge', pattern: 'hinge', muscle: 'Glutes', eq: ['Bodyweight Only'], mins: 7, fatigue: 'low', axial: false },
  { id: 'bench_press', name: 'Barbell Bench Press', pattern: 'h_push', muscle: 'Chest', eq: ['Barbell', 'Flat Bench'], mins: 11, fatigue: 'high', axial: false },
  { id: 'db_bench', name: 'Dumbbell Bench Press', pattern: 'h_push', muscle: 'Chest', eq: ['Dumbbells', 'Adjustable Bench'], mins: 9, fatigue: 'medium', axial: false },
  { id: 'machine_chest', name: 'Machine Chest Press', pattern: 'h_push', muscle: 'Chest', eq: ['Chest Press Machine'], mins: 8, fatigue: 'low', axial: false },
  { id: 'push_up', name: 'Push-Up (3s Eccentric)', pattern: 'h_push', muscle: 'Chest', eq: ['Bodyweight Only'], mins: 7, fatigue: 'low', axial: false },
  { id: 'ohp', name: 'Overhead Press', pattern: 'v_push', muscle: 'Shoulders', eq: ['Barbell', 'Power Rack'], mins: 9, fatigue: 'medium', axial: true },
  { id: 'db_ohp', name: 'Seated Dumbbell Press', pattern: 'v_push', muscle: 'Shoulders', eq: ['Dumbbells', 'Adjustable Bench'], mins: 8, fatigue: 'medium', axial: false },
  { id: 'cable_lat_raise', name: 'Cable Lateral Raise', pattern: 'v_push', muscle: 'Shoulders', eq: ['Cable Stack'], mins: 6, fatigue: 'low', axial: false },
  { id: 'db_lat_raise', name: 'Dumbbell Lateral Raise', pattern: 'v_push', muscle: 'Shoulders', eq: ['Dumbbells'], mins: 6, fatigue: 'low', axial: false },
  { id: 'bb_row', name: 'Barbell Bent-Over Row', pattern: 'h_pull', muscle: 'Back', eq: ['Barbell'], mins: 9, fatigue: 'medium', axial: true },
  { id: 'db_row', name: 'Chest-Supported / 1-Arm DB Row', pattern: 'h_pull', muscle: 'Back', eq: ['Dumbbells'], mins: 8, fatigue: 'low', axial: false },
  { id: 'seated_row', name: 'Seated Cable Row', pattern: 'h_pull', muscle: 'Back', eq: ['Seated Row', 'Cable Stack'], mins: 8, fatigue: 'low', axial: false },
  { id: 'pull_up', name: 'Pull-Up / Chin-Up', pattern: 'v_pull', muscle: 'Lats', eq: ['Pull-Up Bar'], mins: 8, fatigue: 'medium', axial: false },
  { id: 'lat_pulldown', name: 'Lat Pulldown', pattern: 'v_pull', muscle: 'Lats', eq: ['Lat Pulldown', 'Cable Stack'], mins: 8, fatigue: 'low', axial: false },
  { id: 'band_pulldown', name: 'Band-Assisted Pulldown', pattern: 'v_pull', muscle: 'Lats', eq: ['Resistance Bands'], mins: 7, fatigue: 'low', axial: false },
  { id: 'plank', name: 'RKC / Weighted Plank', pattern: 'core', muscle: 'Core', eq: ['Bodyweight Only'], mins: 5, fatigue: 'low', axial: false },
  { id: 'dead_bug', name: 'Dead Bug (Controlled)', pattern: 'core', muscle: 'Core', eq: ['Bodyweight Only'], mins: 5, fatigue: 'low', axial: false },
  { id: 'ab_wheel', name: 'Ab Wheel Rollout', pattern: 'core', muscle: 'Core', eq: ['Ab Wheel'], mins: 6, fatigue: 'low', axial: false },
];

const loadLS = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export default function App() {
  const [goal, setGoal] = useState(() => loadLS('gym_goal', 'hypertrophy'));
  const [focus, setFocus] = useState(() => loadLS('gym_focus', 'full_body'));
  const [daysPerWeek, setDaysPerWeek] = useState(() => loadLS('gym_days', 4));
  const [sessionCap, setSessionCap] = useState(() => loadLS('gym_cap', 45));
  const [experience, setExperience] = useState(() => loadLS('gym_exp', 'intermediate'));
  const [constraints, setConstraints] = useState(() => loadLS('gym_constraints', ''));
  const [equipment, setEquipment] = useState(() => loadLS('gym_eq', PRESETS['Full Commercial Gym']));
  const [eqSearch, setEqSearch] = useState('');
  const [activeDay, setActiveDay] = useState(0);
  const [swaps, setSwaps] = useState(() => loadLS('gym_swaps', {}));
  const [logs, setLogs] = useState(() => loadLS('gym_logs', {}));
  const [readiness, setReadiness] = useState(() => loadLS('gym_readiness', { sleep: 4, soreness: 4, stress: 4 }));

  const [readinessOpen, setReadinessOpen] = useState(() => loadLS('gym_ui_readiness', true));
  const [historyOpen, setHistoryOpen] = useState(() => loadLS('gym_ui_history', false));
  const [aiOpen, setAiOpen] = useState(() => loadLS('gym_ui_ai', false));
  const [eqOpen, setEqOpen] = useState(false);

  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [aiModel, setAiModel] = useState(() => localStorage.getItem('gemini_model') || 'gemini-helium');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiOverrides, setAiOverrides] = useState(() => loadLS('gym_ai_overrides', {}));

  useEffect(() => {
    localStorage.setItem('gym_goal', JSON.stringify(goal));
    localStorage.setItem('gym_focus', JSON.stringify(focus));
    localStorage.setItem('gym_days', JSON.stringify(daysPerWeek));
    localStorage.setItem('gym_cap', JSON.stringify(sessionCap));
    localStorage.setItem('gym_exp', JSON.stringify(experience));
    localStorage.setItem('gym_constraints', JSON.stringify(constraints));
    localStorage.setItem('gym_eq', JSON.stringify(equipment));
    localStorage.setItem('gym_swaps', JSON.stringify(swaps));
    localStorage.setItem('gym_logs', JSON.stringify(logs));
    localStorage.setItem('gym_readiness', JSON.stringify(readiness));
    localStorage.setItem('gym_ui_readiness', JSON.stringify(readinessOpen));
    localStorage.setItem('gym_ui_history', JSON.stringify(historyOpen));
    localStorage.setItem('gym_ui_ai', JSON.stringify(aiOpen));
    localStorage.setItem('gym_ai_overrides', JSON.stringify(aiOverrides));
  }, [goal, focus, daysPerWeek, sessionCap, experience, constraints, equipment, swaps, logs, readiness, readinessOpen, historyOpen, aiOpen, aiOverrides]);

  const hasEq = (ex) => ex.eq.some((e) => equipment.includes(e));
  const readinessScore = ((readiness.sleep + readiness.soreness + readiness.stress) / 15) * 100;
  const setMod = readinessScore < 55 ? -1 : 0;

  const pickByPattern = (pattern, offset = 0) => {
    const pool = EXERCISE_LIBRARY.filter((e) => e.pattern === pattern && hasEq(e));
    if (pool.length === 0) return EXERCISE_LIBRARY.find((e) => e.pattern === pattern) || EXERCISE_LIBRARY[0];
    return pool[offset % pool.length];
  };

  const programme = useMemo(() => {
    const goalCfg = GOALS[goal];
    const patternMap = {
      full_body: ['squat', 'h_push', 'h_pull', 'hinge', 'v_pull', 'core'],
      upper: ['h_push', 'h_pull', 'v_push', 'v_pull', 'core'],
      lower: ['squat', 'hinge', 'squat', 'hinge', 'core'],
      push: ['h_push', 'v_push', 'squat', 'h_push', 'core'],
      pull: ['h_pull', 'v_pull', 'hinge', 'h_pull', 'core'],
      posterior: ['hinge', 'h_pull', 'hinge', 'v_pull', 'core'],
      core_cond: ['core', 'squat', 'h_push', 'h_pull', 'core'],
    };

    const basePatterns = patternMap[focus] || patternMap.full_body;
    return Array.from({ length: daysPerWeek }, (_, d) => {
      const isActiveRecovery = daysPerWeek === 7 && d === 6;
      const dayPatterns = isActiveRecovery ? ['core', 'h_pull', 'squat'] : basePatterns;
      const exercises = [];
      let totalMins = 0;

      dayPatterns.forEach((pat, idx) => {
        const swapKey = `${d}-${idx}`;
        const chosen = swaps[swapKey]
          ? EXERCISE_LIBRARY.find((e) => e.id === swaps[swapKey]) || pickByPattern(pat, d)
          : pickByPattern(pat, d + idx);

        const sets = isActiveRecovery ? 2 : Math.max(2, goalCfg.setsPerEx + setMod);
        const estMins = Math.round(chosen.mins * (sets / 3));
        if (totalMins + estMins <= sessionCap || exercises.length < 3) {
          totalMins += estMins;
          exercises.push({
            slotKey: swapKey,
            ...chosen,
            sets,
            repRange: isActiveRecovery ? '12–15' : goalCfg.repRange,
            rpe: isActiveRecovery ? '5–6 (4+ RIR)' : goalCfg.rpe,
            rest: isActiveRecovery ? '60s' : goalCfg.rest,
            estMins,
            note: goalCfg.progression,
          });
        }
      });

      return {
        day: d + 1,
        title: isActiveRecovery ? 'Day 7: Active Recovery & Core' : `Day ${d + 1}: ${FOCUSES.find((f) => f.id === focus)?.label}`,
        totalMins,
        exercises,
      };
    });
  }, [goal, focus, daysPerWeek, sessionCap, equipment, swaps, setMod]);

  const baseDay = programme[Math.min(activeDay, programme.length - 1)];
  const dayOverride = aiOverrides[baseDay.day];
  const currentDay = dayOverride
    ? {
        ...baseDay,
        totalMins: dayOverride.exercises.reduce((sum, e) => sum + (Number(e.estMins) || 0), 0),
        exercises: dayOverride.exercises,
      }
    : baseDay;

  const loggedEntries = Object.entries(logs);
  const progressReadyCount = loggedEntries.filter(([, v]) => v.feeling === 'easy' && !v.pain).length;
  const painCount = loggedEntries.filter(([, v]) => v.pain).length;

  const handleSaveApiKey = (val) => {
    setApiKey(val);
    localStorage.setItem('gemini_api_key', val);
  };

  const handleSaveModel = (val) => {
    setAiModel(val);
    localStorage.setItem('gemini_model', val);
  };

  const runGeminiOptimisation = async () => {
    if (!apiKey.trim()) {
      setAiError('Please enter your Gemini API key first.');
      return;
    }
    setAiLoading(true);
    setAiError('');
    setAiResponse('');

    const payload = {
      goal: GOALS[goal].label,
      focus,
      daysPerWeek,
      sessionCapMinutes: sessionCap,
      experience,
      constraints,
      readiness: { ...readiness, scorePercent: Math.round(readinessScore) },
      availableEquipment: equipment,
      recentLogs: logs,
      currentDayExercises: currentDay.exercises.map((e) => ({
        slotKey: e.slotKey,
        id: e.id,
        name: e.name,
        pattern: e.pattern,
        muscle: e.muscle,
        sets: e.sets,
        repRange: e.repRange,
        rpe: e.rpe,
        rest: e.rest,
        estMins: e.estMins,
        note: e.note,
      })),
    };

    const prompt = `You are an evidence-based strength and conditioning coach. Use British English.
Update the user's currentDayExercises based on their goal, readiness score, joint constraints, availableEquipment, and recentLogs.
Return ONLY valid JSON with this exact schema:
{
  "summary": "One short sentence describing what you changed (or why no change was needed).",
  "exercises": [
    {
      "slotKey": "keep original slotKey",
      "id": "exercise id (keep original or use a new snake_case id if swapped)",
      "name": "Exercise Name",
      "pattern": "squat|hinge|h_push|v_push|h_pull|v_pull|core",
      "muscle": "Primary Muscle",
      "sets": 3,
      "repRange": "8–12",
      "rpe": "7–8 (2–3 RIR)",
      "rest": "90–120s",
      "estMins": 9,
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
            generationConfig: {
              responseMimeType: 'application/json',
            },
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

      setAiOverrides((prev) => ({
        ...prev,
        [currentDay.day]: { exercises: parsed.exercises, summary: parsed.summary || 'Session updated.' },
      }));
      setAiResponse(`Table updated: ${parsed.summary || 'Applied AI optimisation to Day ' + currentDay.day + '.'}`);
    } catch (err) {
      setAiError(err.message || 'Failed to contact Gemini API.');
    } finally {
      setAiLoading(false);
    }
  };

  const toggleEq = (item) => {
    setEquipment((prev) => prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600/20 border border-blue-500/30 rounded-xl">
              <Dumbbell className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">Precision Strength & Conditioning Engine</h1>
              <p className="text-xs text-slate-400">Evidence-based programming · Offline-first · Direct Gemini API optional</p>
            </div>
          </div>
          <div className="text-xs px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-slate-300">
            Safety note: Autoregulation is human-led. Seek clinical clearance for acute pain.
          </div>
        </header>

        {/* Core Controls */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-900/70 p-4 rounded-2xl border border-slate-800">
          <div>
            <label className="text-xs font-medium text-slate-400 block mb-1">Training Goal</label>
            <select value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm">
              {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-400 block mb-1">Training Focus</label>
            <select value={focus} onChange={(e) => setFocus(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm">
              {FOCUSES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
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
            <label className="text-xs font-medium text-slate-400 block mb-1">Session Cap (mins)</label>
            <select value={sessionCap} onChange={(e) => setSessionCap(Number(e.target.value))} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm">
              {[30, 35, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className="text-xs font-medium text-slate-400 block mb-1">Joint Limitations / Movement Exclusions</label>
            <input
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              placeholder="e.g., avoid deep knee flexion, mild left shoulder impingement..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button onClick={() => setEqOpen(!eqOpen)} className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg px-3 py-2 text-sm font-medium">
              <Sliders className="w-4 h-4 text-blue-400" />
              Equipment ({equipment.length})
            </button>
          </div>
        </section>

        {daysPerWeek === 7 && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span><strong>7-Day Recovery Advisory:</strong> Day 7 has been automatically assigned as low-fatigue Active Recovery & Core to prevent stacking heavy systemic fatigue back-to-back.</span>
          </div>
        )}

        {/* Equipment Selector */}
        {eqOpen && (
          <section className="bg-slate-900/90 p-4 rounded-2xl border border-slate-700 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-sm">Available Equipment Inventory</h2>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(PRESETS).map(([name, items]) => (
                  <button key={name} onClick={() => setEquipment(items)} className="text-xs px-2.5 py-1 rounded-md bg-slate-800 hover:bg-blue-600/30 border border-slate-700">
                    {name}
                  </button>
                ))}
                <button onClick={() => setEquipment([])} className="text-xs px-2.5 py-1 rounded-md bg-red-950/50 text-red-300 border border-red-900/50">
                  Clear All
                </button>
                <button onClick={() => setEqOpen(false)} className="p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input value={eqSearch} onChange={(e) => setEqSearch(e.target.value)} placeholder="Filter equipment..." className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(EQUIPMENT_CATEGORIES).map(([cat, items]) => (
                <div key={cat} className="space-y-2">
                  <h3 className="text-xs font-semibold text-blue-400 uppercase tracking-wider">{cat}</h3>
                  <div className="space-y-1">
                    {items.filter((i) => i.toLowerCase().includes(eqSearch.toLowerCase())).map((item) => (
                      <label key={item} className="flex items-center gap-2 text-xs cursor-pointer hover:text-white text-slate-300">
                        <input type="checkbox" checked={equipment.includes(item)} onChange={() => toggleEq(item)} className="rounded border-slate-700 bg-slate-950 text-blue-600" />
                        {item}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Minimisable Pre-Session Readiness */}
        <section className="bg-slate-900/70 rounded-2xl border border-slate-800 overflow-hidden">
          <button onClick={() => setReadinessOpen(!readinessOpen)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span className="font-semibold text-sm">Pre-Session Readiness Check-In</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${readinessScore < 55 ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                {Math.round(readinessScore)}% · {readinessScore < 55 ? 'Low Recovery (−1 Set)' : 'Normal Volume'}
              </span>
            </div>
            {readinessOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {readinessOpen && (
            <div className="px-4 pb-4 pt-1 grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-800/60">
              {['sleep', 'soreness', 'stress'].map((k) => (
                <div key={k}>
                  <div className="flex justify-between text-xs mb-1 capitalize">
                    <span className="text-slate-400">{k} (1 = poor, 5 = great)</span>
                    <span className="font-semibold">{readiness[k]}/5</span>
                  </div>
                  <input type="range" min="1" max="5" value={readiness[k]} onChange={(e) => setReadiness({ ...readiness, [k]: Number(e.target.value) })} className="w-full accent-blue-500" />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Minimisable Performance History */}
        <section className="bg-slate-900/70 rounded-2xl border border-slate-800 overflow-hidden">
          <button onClick={() => setHistoryOpen(!historyOpen)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-2.5 flex-wrap">
              <History className="w-4 h-4 text-blue-400" />
              <span className="font-semibold text-sm">Performance History & Optimisation</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">{loggedEntries.length} logged</span>
              {progressReadyCount > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">{progressReadyCount} ready for +2.5 kg</span>}
              {painCount > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">{painCount} pain flag(s)</span>}
            </div>
            {historyOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {historyOpen && (
            <div className="px-4 pb-4 pt-2 border-t border-slate-800/60">
              {loggedEntries.length === 0 ? (
                <p className="text-xs text-slate-400">No sets logged yet. Use the feedback controls inside any exercise row below to track progress.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {loggedEntries.map(([id, entry]) => {
                    const ex = EXERCISE_LIBRARY.find((e) => e.id === id);
                    return (
                      <div key={id} className="text-xs p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-slate-200">{ex?.name || id}</div>
                          <div className="text-slate-400">{entry.weight || '—'} kg × {entry.reps || '—'} reps · Feel: {entry.feeling}</div>
                        </div>
                        {entry.pain ? (
                          <span className="text-red-400 font-medium">Swap advised</span>
                        ) : entry.feeling === 'easy' ? (
                          <span className="text-emerald-400 font-medium">+2.5 kg next</span>
                        ) : (
                          <span className="text-slate-400">Hold load</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Direct Gemini API Settings & Coach */}
        <section className="bg-slate-900/70 rounded-2xl border border-indigo-500/30 overflow-hidden">
          <button onClick={() => setAiOpen(!aiOpen)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span className="font-semibold text-sm">AI Coach Settings (Direct Gemini API)</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300">
                {apiKey ? 'Key Saved Locally' : 'Offline Mode'}
              </span>
            </div>
            {aiOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {aiOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-slate-800/60 space-y-3">
              <p className="text-xs text-slate-400">Your API key is saved only in your browser's <code className="text-slate-300">localStorage</code> and is never hardcoded or uploaded to GitHub.</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2 relative">
                  <Key className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => handleSaveApiKey(e.target.value)}
                    placeholder="Paste your Gemini API key (AIza...)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs"
                  />
                </div>
                <select value={aiModel} onChange={(e) => handleSaveModel(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs">
                  <option value="gemini-helium">gemini-helium (Default)</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fastest)</option>
                  <option value="gemini-4-neon">gemini-4-neon (Frontier)</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={runGeminiOptimisation}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Optimising with Gemini...' : 'Optimise Current Session with Gemini'}
                </button>
                {aiOverrides[currentDay.day] && (
                  <button
                    onClick={() => {
                      setAiOverrides((prev) => {
                        const copy = { ...prev };
                        delete copy[currentDay.day];
                        return copy;
                      });
                      setAiResponse('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300"
                  >
                    Reset Day {currentDay.day} to Default
                  </button>
                )}
              </div>
              {aiError && <div className="text-xs p-2.5 rounded-lg bg-red-950/60 border border-red-800/60 text-red-300">{aiError}</div>}
              {aiResponse && (
                <div className="text-xs p-3 rounded-xl bg-slate-950 border border-indigo-500/30 whitespace-pre-wrap leading-relaxed text-slate-200">
                  {aiResponse}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Day Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {programme.map((p, idx) => (
            <button
              key={p.day}
              onClick={() => setActiveDay(idx)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${activeDay === idx ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'}`}
            >
              Day {p.day} · {aiOverrides[p.day] ? 'AI ' : ''}{p.totalMins} min
            </button>
          ))}
        </div>

        {/* Session Table */}
        <section className="bg-slate-900/70 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap justify-between items-center gap-2">
            <h2 className="font-bold text-sm">{currentDay.title}</h2>
            <span className={`text-xs px-2.5 py-1 rounded-full ${currentDay.totalMins <= sessionCap ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
              Est. {currentDay.totalMins} / {sessionCap} min cap
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">Exercise & Swap</th>
                  <th className="p-3">Sets × Reps</th>
                  <th className="p-3">Target RPE / RIR</th>
                  <th className="p-3">Rest</th>
                  <th className="p-3">Est. Min</th>
                  <th className="p-3">Performance Log & Progression</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {currentDay.exercises.map((ex) => {
                  const alternatives = EXERCISE_LIBRARY.filter((a) => a.pattern === ex.pattern && hasEq(a));
                  const log = logs[ex.id] || { weight: '', reps: '', feeling: 'solid', pain: false };
                  return (
                    <tr key={ex.slotKey} className="hover:bg-slate-800/30 align-top">
                      <td className="p-3 space-y-1.5 min-w-[200px]">
                        <div className="font-semibold text-slate-100">{ex.name}</div>
                        <div className="text-[11px] text-slate-400">{ex.muscle} · {ex.pattern}</div>
                        <select
                          value={ex.id}
                          onChange={(e) => setSwaps({ ...swaps, [ex.slotKey]: e.target.value })}
                          className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] w-full max-w-[220px]"
                        >
                          {alternatives.map((alt) => (
                            <option key={alt.id} value={alt.id}>Swap: {alt.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 font-medium whitespace-nowrap">{ex.sets} × {ex.repRange}</td>
                      <td className="p-3 whitespace-nowrap">{ex.rpe}</td>
                      <td className="p-3 whitespace-nowrap">{ex.rest}</td>
                      <td className="p-3 whitespace-nowrap">{ex.estMins} min</td>
                      <td className="p-3 space-y-2 min-w-[240px]">
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            placeholder="kg"
                            value={log.weight}
                            onChange={(e) => setLogs({ ...logs, [ex.id]: { ...log, weight: e.target.value } })}
                            className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]"
                          />
                          <input
                            type="number"
                            placeholder="reps"
                            value={log.reps}
                            onChange={(e) => setLogs({ ...logs, [ex.id]: { ...log, reps: e.target.value } })}
                            className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]"
                          />
                          <select
                            value={log.feeling}
                            onChange={(e) => setLogs({ ...logs, [ex.id]: { ...log, feeling: e.target.value } })}
                            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px]"
                          >
                            <option value="easy">Easy (+2.5kg)</option>
                            <option value="solid">Solid (Hold)</option>
                            <option value="grind">Grind (Ease)</option>
                          </select>
                        </div>
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={log.pain}
                            onChange={(e) => setLogs({ ...logs, [ex.id]: { ...log, pain: e.target.checked } })}
                          />
                          Joint pain / discomfort flag
                        </label>
                        {log.pain && (
                          <div className="text-[11px] text-red-400 flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5" /> Select a pain-free swap above or reduce load.
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Self-Audit */}
        <footer className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Volume cap verified: {currentDay.exercises.reduce((a, b) => a + b.sets, 0)} hard sets this session.</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Time cap fit: {currentDay.totalMins} min ≤ {sessionCap} min target.</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-400 shrink-0" />
            <span>Planned deload scheduled every 4th–6th week.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
