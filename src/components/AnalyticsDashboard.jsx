import React, { useMemo, useState } from 'react';
import { exerciseExposure } from '../lib/exerciseOptimiser.js';

const dateLabel = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const e1rm = (set) => {
  const weight = Number(set.weight) || 0;
  const reps = Math.min(12, Number(set.reps) || 0);
  return weight > 0 && reps > 0 ? weight * (1 + reps / 30) : null;
};
const weekStart = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

function Metric({ label, value, detail }) {
  return <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 min-w-0">
    <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-xl font-bold tabular-nums mt-1">{value}</div>
    <div className="text-[10px] text-slate-500 mt-1">{detail}</div>
  </div>;
}

function TrendChart({ points, label, unit }) {
  const width = 640, height = 190, pad = 28;
  const values = points.map((p) => p.value);
  const min = Math.min(...values), max = Math.max(...values);
  const spread = Math.max(1, max - min);
  const coords = points.map((p, i) => ({
    x: pad + (points.length === 1 ? (width - pad * 2) / 2 : i * (width - pad * 2) / (points.length - 1)),
    y: height - pad - ((p.value - min) / spread) * (height - pad * 2),
    ...p,
  }));
  const line = coords.map((p) => p.x + ',' + p.y).join(' ');
  return <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
    <div className="flex justify-between gap-2 text-xs"><span className="font-semibold">{label}</span><span className="text-slate-400">Latest: {values.at(-1).toFixed(1)} {unit}</span></div>
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={label + ' trend chart'} className="w-full h-auto overflow-visible">
      {[0, 0.5, 1].map((fraction) => <line key={fraction} x1={pad} x2={width - pad} y1={pad + fraction * (height - pad * 2)} y2={pad + fraction * (height - pad * 2)} stroke="#334155" strokeDasharray="4 5" />)}
      <polyline points={line} fill="none" stroke="#60a5fa" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {coords.map((p, i) => <g key={i}><circle cx={p.x} cy={p.y} r="4" fill="#93c5fd" /><title>{dateLabel(p.date)}: {p.value.toFixed(1)} {unit}</title></g>)}
    </svg>
    <div className="flex justify-between text-[10px] text-slate-500"><span>{dateLabel(points[0].date)}</span><span>{dateLabel(points.at(-1).date)}</span></div>
  </div>;
}

export default function AnalyticsDashboard({ history = [], library = [], weeklyVolume = [], targets = {}, performance = {}, daysPerWeek = 3 }) {
  const [selectedExercise, setSelectedExercise] = useState('');
  const [metric, setMetric] = useState('e1rm');
  const libraryById = useMemo(() => new Map(library.map((item) => [item.id, item])), [library]);
  const exerciseOptions = useMemo(() => {
    const found = new Map();
    history.forEach((session) => (session.exercises || []).forEach((entry) => {
      if (entry.id) found.set(entry.id, entry.name || libraryById.get(entry.id)?.name || entry.id);
    }));
    return [...found].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [history, libraryById]);
  const activeExercise = selectedExercise || exerciseOptions[0]?.id || '';
  const points = useMemo(() => history.slice().reverse().flatMap((session) => {
    const entry = (session.exercises || []).find((item) => item.id === activeExercise);
    if (!entry) return [];
    const sets = entry.performanceDataVersion >= 2 && Array.isArray(entry.setDetails)
      ? entry.setDetails.filter((set) => !set.warmup)
      : [{ weight: entry.weight, reps: entry.reps }];
    if (!sets.length) return [];
    let value = 0;
    if (metric === 'e1rm') value = Math.max(0, ...sets.map((set) => e1rm(set) || 0));
    if (metric === 'volume') value = sets.reduce((sum, set) => sum + (Number(set.weight) || 0) * (Number(set.reps) || 0), 0);
    if (metric === 'reps') value = Math.max(0, ...sets.map((set) => Number(set.reps) || 0));
    return value > 0 ? [{ date: session.date, value }] : [];
  }), [history, activeExercise, metric]);
  const muscleData = useMemo(() => {
    const totals = {};
    history.filter((session) => Date.now() - new Date(session.date).getTime() <= 7 * 86400000)
      .forEach((session) => (session.exercises || []).forEach((entry) => {
        const definition = libraryById.get(entry.id) || entry;
        const count = entry.performanceDataVersion >= 2 && Array.isArray(entry.setDetails)
          ? entry.setDetails.filter((set) => !set.warmup).length
          : (Number(entry.weight) > 0 && Number(entry.reps) > 0 ? 1 : 0);
        Object.entries(exerciseExposure(definition)).forEach(([muscle, factor]) => {
          totals[muscle] = (totals[muscle] || 0) + count * factor;
        });
      }));
    return Object.keys(targets).map((muscle) => ({
      muscle, actual: Math.round((totals[muscle] || 0) * 10) / 10,
      target: Number(targets[muscle]) || 0,
      planned: Number(weeklyVolume.find(([name]) => name.toLowerCase() === muscle)?.[1]) || 0,
      status: performance[muscle]?.status || 'developing',
    })).sort((a, b) => b.actual - a.actual);
  }, [history, libraryById, targets, weeklyVolume, performance]);
  const consistency = useMemo(() => {
    const now = new Date();
    const start = weekStart(now);
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const from = new Date(start);
      from.setDate(from.getDate() - (7 * (7 - i)));
      const to = new Date(from);
      to.setDate(to.getDate() + 7);
      const count = history.filter((session) => {
        const date = new Date(session.date);
        return date >= from && date < to;
      }).length;
      return { from, count };
    });
    const completed28 = history.filter((session) => { const age = now - new Date(session.date); return age >= 0 && age <= 28 * 86400000; }).length;
    const weeksWithTraining = weeks.filter((week) => week.count > 0).length;
    const average = weeks.reduce((sum, week) => sum + week.count, 0) / weeks.length;
    let streak = 0;
    for (let i = weeks.length - 1; i >= 0; i--) {
      if (weeks[i].count > 0) streak++;
      else break;
    }
    const adherence = Math.min(100, Math.round(average / Math.max(1, daysPerWeek) * 100));
    return { weeks, completed28, weeksWithTraining, average, streak, adherence };
  }, [history, daysPerWeek]);

  return <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-4 space-y-4" aria-labelledby="analytics-heading">
    <div><h3 id="analytics-heading" className="font-semibold text-sm">Progress analytics</h3><p className="text-[11px] text-slate-500 mt-1">Trends use saved completed sessions. Estimated 1RM is a performance proxy, not a direct measure of muscle growth.</p></div>
    <div className="space-y-2">
      <h4 className="text-xs font-semibold">Exercise performance</h4>
      {exerciseOptions.length ? <>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="text-xs text-slate-400">Exercise<select aria-label="Exercise for performance chart" value={activeExercise} onChange={(event) => setSelectedExercise(event.target.value)} className="mt-1 w-full min-h-11 rounded-lg bg-slate-950 border border-slate-700 p-2 text-white">{exerciseOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="text-xs text-slate-400">Metric<select aria-label="Performance chart metric" value={metric} onChange={(event) => setMetric(event.target.value)} className="mt-1 w-full min-h-11 rounded-lg bg-slate-950 border border-slate-700 p-2 text-white"><option value="e1rm">Estimated 1RM (kg)</option><option value="volume">Session volume (kg × reps)</option><option value="reps">Best set repetitions</option></select></label>
        </div>
        {points.length >= 2 ? <TrendChart points={points} label={metric === 'e1rm' ? 'Estimated 1RM' : metric === 'volume' ? 'Session volume' : 'Best set repetitions'} unit={metric === 'reps' ? 'reps' : metric === 'volume' ? 'kg × reps' : 'kg'} /> : <p className="text-xs text-slate-500 rounded-xl bg-slate-950 border border-slate-800 p-3">At least two saved exposures with usable data are needed to plot this metric.</p>}
      </> : <p className="text-xs text-slate-500 rounded-xl bg-slate-950 border border-slate-800 p-3">Exercise trends will appear after completed workouts have been saved.</p>}
    </div>
    <div className="space-y-2">
      <h4 className="text-xs font-semibold">Muscle-group development · last 7 days</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {muscleData.map((item) => {
          const ratio = item.target ? Math.min(100, item.actual / item.target * 100) : 0;
          const colour = item.actual > item.target * 1.25 ? 'bg-amber-500' : item.actual >= item.target * 0.75 ? 'bg-emerald-500' : 'bg-blue-500';
          return <div key={item.muscle} className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
            <div className="flex justify-between gap-2 text-xs"><span className="capitalize font-medium">{item.muscle}</span><span className="tabular-nums text-slate-300">{item.actual} / {item.target} sets</span></div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-label={item.muscle + ' weekly volume'} aria-valuemin="0" aria-valuemax={item.target || 1} aria-valuenow={item.actual}><div className={'h-full ' + colour} style={{ width: ratio + '%' }} /></div>
            <div className="flex justify-between text-[10px] text-slate-500"><span>Planned: {item.planned.toFixed(1)}</span><span>{item.status === 'regressing' ? 'Performance decline' : item.status === 'plateau' ? 'Plateau' : item.status === 'progressing' ? 'Progressing' : 'Building baseline'}</span></div>
          </div>;
        })}
      </div>
      <p className="text-[10px] text-slate-500">Completed effective sets are estimated using fractional secondary-muscle contributions. This is a training-allocation indicator, not a physiological recovery score.</p>
    </div>
    <div className="space-y-2">
      <h4 className="text-xs font-semibold">Training consistency · last 8 weeks</h4>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Metric label="Sessions · 28 days" value={consistency.completed28} detail="Completed workouts" />
        <Metric label="Weekly average" value={consistency.average.toFixed(1)} detail={'Target: ' + daysPerWeek + ' sessions'} />
        <Metric label="Adherence" value={consistency.adherence + '%'} detail="Average versus weekly target" />
        <Metric label="Active weeks" value={consistency.weeksWithTraining + '/8'} detail={consistency.streak + ' consecutive recent weeks'} />
      </div>
      <div className="grid grid-cols-8 gap-1 items-end h-16" role="img" aria-label="Weekly completed workout count for the last eight weeks">
        {consistency.weeks.map((week, index) => <div key={index} className="flex flex-col items-center justify-end gap-1 h-full"><div className="w-full rounded-t bg-blue-500/80" style={{ height: Math.max(3, week.count / Math.max(1, daysPerWeek) * 42) + 'px' }} /><span className="text-[9px] text-slate-500">{week.count}</span></div>)}
      </div>
    </div>
  </section>;
}
