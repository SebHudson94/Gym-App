import React, { useEffect, useState } from 'react';
import animationData from '../animations/animations_data.json';

const SEGMENTS = [
  ['head','shoulder'], ['shoulder','hip'],
  ['shoulder','elbow'], ['elbow','wrist'],
  ['hip','knee'], ['knee','ankle'], ['ankle','foot'],
  ['hip','rearHip'], ['rearHip','rearKnee'], ['rearKnee','rearAnkle'], ['rearAnkle','rearFoot'],
];
const COLOURS = {
  bar:'#aeb8c5', dumbbell:'#aeb8c5', bench:'#64748b',
  machine:'#64748b', cable:'#94a3b8', floor:'#475569', wheel:'#38bdf8'
};

function Equipment({ items = [] }) {
  return items.map((item, index) => (
    <g key={index}>
      <line x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2}
        stroke={COLOURS[item.type] || '#94a3b8'}
        strokeWidth={item.type === 'bar' ? 7 : item.type === 'dumbbell' ? 8 : 4}
        strokeLinecap="round" />
      {item.type === 'wheel' && <circle cx={item.x2} cy={item.y2} r={9} fill="#0f172a" stroke="#38bdf8" strokeWidth={4} />}
      {(item.type === 'bar' || item.type === 'dumbbell') && <>
        <circle cx={item.x1} cy={item.y1} r={item.type === 'bar' ? 7 : 5} fill="#64748b" />
        <circle cx={item.x2} cy={item.y2} r={item.type === 'bar' ? 7 : 5} fill="#64748b" />
      </>}
    </g>
  ));
}

function Skeleton({ joints }) {
  return <>
    {SEGMENTS.map(([a,b]) => joints[a] && joints[b] && (
      <line key={a+b} x1={joints[a][0]} y1={joints[a][1]} x2={joints[b][0]} y2={joints[b][1]}
        stroke="#e2e8f0" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    ))}
    {Object.entries(joints).map(([name, point]) => (
      <circle key={name} cx={point[0]} cy={point[1]} r={name === 'head' ? 16 : 5.5}
        fill={name === 'head' ? '#cbd5e1' : '#38bdf8'} />
    ))}
  </>;
}

export default function ExerciseAnimation({ exerciseId, cue }) {
  const animation = animationData.exercises[exerciseId];
  const frames = animation?.frames || [];
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || frames.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setFrame(current => (current + 1) % frames.length);
    }, 120);
    return () => window.clearInterval(timer);
  }, [playing, frames.length]);

  useEffect(() => {
    setFrame(0);
    setPlaying(false);
  }, [exerciseId]);

  if (!animation) return null;
  const current = frames[frame];
  const phaseIndex = Math.min(4, Math.floor((frame / Math.max(1, frames.length - 1)) * 5));
  const phase = cue?.phases?.[phaseIndex] || 'Controlled repetition';

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Movement demonstration · side view</span>
        <span className="text-[10px] text-sky-300">{phase}</span>
      </div>
      <svg viewBox="0 0 400 360" role="img" aria-label={`Schematic movement demonstration for ${exerciseId.replaceAll('_',' ')}`}
        className="w-full h-44 rounded-lg bg-slate-950/70">
        <line x1="18" y1="350" x2="382" y2="350" stroke="#334155" strokeWidth="2" />
        <Equipment items={current.e} />
        <Skeleton joints={current.j} />
      </svg>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => { setPlaying(false); setFrame(0); }}
          className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800">Reset</button>
        <button type="button" onClick={() => setFrame(value => Math.max(0, value - 1))}
          className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800">− Frame</button>
        <button type="button" onClick={() => setPlaying(value => !value)}
          className="rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-500">{playing ? 'Pause' : 'Play'}</button>
        <button type="button" onClick={() => setFrame(value => Math.min(frames.length - 1, value + 1))}
          className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800">+ Frame</button>
        <span className="ml-auto text-[10px] tabular-nums text-slate-500">{frame + 1}/{frames.length}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full rounded-full bg-sky-500" style={{ width: `${((frame + 1) / frames.length) * 100}%` }} />
      </div>
      {cue && <div className="grid gap-1 pt-1 text-[11px] leading-relaxed text-slate-400">
        <p><span className="font-semibold text-slate-300">Setup:</span> {cue.setup}</p>
        <p><span className="font-semibold text-slate-300">Execution:</span> {cue.execute}</p>
        <p><span className="font-semibold text-slate-300">Avoid:</span> {cue.avoid}</p>
      </div>}
      <p className="text-[10px] text-slate-500">Illustrative 2D coaching aid; individual proportions, equipment geometry and range of motion vary.</p>
    </div>
  );
}
