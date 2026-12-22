import React, { useEffect, useMemo, useState } from 'react';
import animationData from '../animations/animations_data.json';

const FLOOR_Y = {
  back_squat: 350, goblet_squat: 350, hack_squat: 350, split_squat: 350,
  bb_row: 350, db_row: 350, rdl: 350, db_rdl: 350, ohp: 350,
  db_lat_raise: 350, cable_lat_raise: 350, ab_wheel: 350,
  push_up: 285, plank: 285,
};

const EQUIPMENT_COLOURS = {
  bar: '#aeb8c5', dumbbell: '#aeb8c5', bench: '#64748b',
  machine: '#64748b', cable: '#94a3b8', floor: '#475569', wheel: '#38bdf8'
};

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const length = v => Math.hypot(v[0], v[1]);
const unit = (v, fallback = [0, 1]) => {
  const d = length(v);
  return d > 0.001 ? mul(v, 1 / d) : fallback;
};
const distance = (a, b) => length(sub(a, b));
const point = (p, fallback) => Array.isArray(p) && p.length === 2 ? p : fallback;

function solveJoint(a, b, upperLength, lowerLength, guide) {
  const axis = sub(b, a);
  const rawDistance = length(axis);
  if (rawDistance < 0.001) return guide || a;
  // Small proportional tolerance handles imperfect source keyframes without visibly
  // stretching a limb. The same lengths are used throughout each exercise.
  const maxReach = upperLength + lowerLength - 0.01;
  const minReach = Math.abs(upperLength - lowerLength) + 0.01;
  const d = Math.max(minReach, Math.min(maxReach, rawDistance));
  const direction = unit(axis);
  const along = (upperLength * upperLength - lowerLength * lowerLength + d * d) / (2 * d);
  const height = Math.sqrt(Math.max(0, upperLength * upperLength - along * along));
  const base = add(a, mul(direction, along));
  const normal = [-direction[1], direction[0]];
  const candidates = [add(base, mul(normal, height)), add(base, mul(normal, -height))];
  const reference = guide || candidates[0];
  return candidates.sort((p1, p2) => distance(p1, reference) - distance(p2, reference))[0];
}

function measureRig(first) {
  const j = first || {};
  const shoulder = point(j.shoulder, [135, 125]);
  const hip = point(j.hip, [135, 205]);
  const torso = Math.max(48, distance(shoulder, hip));
  const knee = point(j.knee, [128, 275]);
  const ankle = point(j.ankle, [128, 340]);
  const elbow = point(j.elbow, [105, 118]);
  const wrist = point(j.wrist, [90, 118]);
  return {
    torso,
    upperArm: Math.max(24, torso * 0.40),
    forearm: Math.max(24, torso * 0.40),
    thigh: Math.max(38, distance(hip, knee)),
    shin: Math.max(38, distance(knee, ankle)),
    rearThigh: Math.max(38, distance(point(j.rearHip, hip), point(j.rearKnee, knee))),
    rearShin: Math.max(38, distance(point(j.rearKnee, knee), point(j.rearAnkle, ankle))),
    armReach: Math.max(42, distance(shoulder, wrist)),
  };
}

function makePose(raw, rig, exerciseId) {
  const j = raw?.j || raw || {};
  if (!j.shoulder && exerciseId === 'seated_row') {
    return {
      head: [105, 95], shoulder: [125, 145], hip: [205, 205],
      elbow: [95, 165], wrist: [65, 180], knee: [225, 260],
      ankle: [275, 300], foot: [305, 305],
      rearHip: [205, 205], rearKnee: [235, 260], rearAnkle: [285, 300], rearFoot: [315, 305],
      equipment: [{ x1: 45, y1: 180, x2: 75, y2: 180, type: 'cable' }, { x1: 75, y1: 180, x2: 330, y2: 180, type: 'cable' }]
    };
  }

  let shoulder = point(j.shoulder, [135, 125]);
  const hip = point(j.hip, [135, 205]);
  // Keep torso length fixed; the source animation controls orientation and translation.
  const spine = unit(sub(hip, shoulder));
  shoulder = sub(hip, mul(spine, rig.torso));

  const head = sub(shoulder, mul(spine, rig.torso * 0.34));
  const wrist = point(j.wrist, add(shoulder, [0, -rig.armReach]));
  const elbowGuide = point(j.elbow, add(shoulder, [0, -rig.upperArm]));
  const elbow = solveJoint(shoulder, wrist, rig.upperArm, rig.forearm, elbowGuide);

  let ankle = point(j.ankle, [128, 340]);
  let foot = point(j.foot, [ankle[0] + 30, ankle[1] + 5]);
  const kneeGuide = point(j.knee, add(hip, [0, rig.thigh]));
  const floor = FLOOR_Y[exerciseId];
  if (floor && (exerciseId === 'push_up' || exerciseId === 'plank')) {
    ankle = [ankle[0] - 15, floor - 25];
    foot = [ankle[0] + 25, floor];
  } else if (floor && floor === 350) {
    ankle = [ankle[0], Math.min(340, floor - 8)];
    foot = [ankle[0] + 30, floor];
  }
  const knee = solveJoint(hip, ankle, rig.thigh, rig.shin, kneeGuide);

  let rearHip, rearKnee, rearAnkle, rearFoot;
  if (j.rearHip || j.rearKnee || j.rearAnkle) {
    rearHip = point(j.rearHip, hip);
    rearAnkle = point(j.rearAnkle, ankle);
    rearFoot = point(j.rearFoot, [rearAnkle[0] + 25, floor || rearAnkle[1] + 5]);
    if (floor === 350) {
      rearAnkle = [rearAnkle[0], 342];
      rearFoot = [rearAnkle[0] + 25, 350];
    }
    rearKnee = solveJoint(rearHip, rearAnkle, rig.rearThigh, rig.rearShin, point(j.rearKnee, knee));
  }

  let equipment = raw.e || [];
  // The bar follows the hands on free-weight lifts instead of floating at a fixed height.
  if (['bench_press', 'ohp', 'rdl', 'bb_row'].includes(exerciseId)) {
    equipment = equipment.map(item => item.type === 'bar'
      ? { ...item, y1: wrist[1], y2: wrist[1] }
      : item);
  }
  return {
    head, shoulder, elbow, wrist, hip, knee, ankle, foot,
    rearHip, rearKnee, rearAnkle, rearFoot, equipment
  };
}

function Capsule({ a, b, width, colour, opacity = 1 }) {
  if (!a || !b) return null;
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
    stroke={colour} strokeWidth={width} strokeLinecap="round" opacity={opacity} />;
}

function Foot({ ankle, toe, floorY }) {
  if (!ankle || !toe) return null;
  const direction = unit(sub(toe, ankle), [1, 0]);
  const normal = [-direction[1], direction[0]];
  const heel = add(ankle, mul(direction, -7));
  const tip = add(toe, mul(direction, 3));
  const upper = add(heel, mul(normal, -5));
  const lower = add(heel, mul(normal, 5));
  const toeUpper = add(tip, mul(normal, -4));
  const toeLower = add(tip, mul(normal, 4));
  return <polygon points={[upper, toeUpper, toeLower, lower].map(p => p.join(',')).join(' ')}
    fill="#94a3b8" stroke="#e2e8f0" strokeWidth="1.5" strokeLinejoin="round" />;
}

function Person({ pose, floorY }) {
  const { head, shoulder, elbow, wrist, hip, knee, ankle, foot,
    rearHip, rearKnee, rearAnkle, rearFoot } = pose;
  const spine = unit(sub(hip, shoulder));
  const normal = [-spine[1], spine[0]];
  const shoulderLeft = add(shoulder, mul(normal, 10));
  const shoulderRight = add(shoulder, mul(normal, -10));
  const hipLeft = add(hip, mul(normal, 15));
  const hipRight = add(hip, mul(normal, -15));
  const neckBase = add(shoulder, mul(spine, 5));
  const headBase = add(head, mul(spine, 16));

  return <g>
    {rearHip && rearKnee && rearAnkle && <>
      <Capsule a={rearHip} b={rearKnee} width={13} colour="#64748b" opacity={0.8} />
      <Capsule a={rearKnee} b={rearAnkle} width={11} colour="#64748b" opacity={0.8} />
      <Foot ankle={rearAnkle} toe={rearFoot} floorY={floorY} />
      <circle cx={rearKnee[0]} cy={rearKnee[1]} r="6" fill="#94a3b8" />
    </>}
    <polygon points={[shoulderLeft, shoulderRight, hipRight, hipLeft].map(p => p.join(',')).join(' ')}
      fill="#94a3b8" stroke="#e2e8f0" strokeWidth="2" strokeLinejoin="round" />
    <Capsule a={neckBase} b={headBase} width={13} colour="#94a3b8" />
    <ellipse cx={head[0]} cy={head[1]} rx="14" ry="18" fill="#cbd5e1" stroke="#f1f5f9" strokeWidth="1.5" />
    <Capsule a={hip} b={knee} width={16} colour="#cbd5e1" />
    <Capsule a={knee} b={ankle} width={13} colour="#cbd5e1" />
    <Foot ankle={ankle} toe={foot} floorY={floorY} />
    <Capsule a={shoulder} b={elbow} width={12} colour="#cbd5e1" />
    <Capsule a={elbow} b={wrist} width={10} colour="#cbd5e1" />
    {[shoulder, hip, knee, elbow, wrist].map((p, i) =>
      <circle key={i} cx={p[0]} cy={p[1]} r={i === 1 || i === 2 ? 7 : 5.5}
        fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />)}
  </g>;
}

function Equipment({ items = [] }) {
  return items.map((item, index) => (
    <g key={index}>
      <line x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2}
        stroke={EQUIPMENT_COLOURS[item.type] || '#94a3b8'}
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

export default function ExerciseAnimation({ exerciseId, cue }) {
  const animation = animationData.exercises[exerciseId];
  const frames = animation?.frames || [];
  const rig = useMemo(() => measureRig(frames[0]?.j), [exerciseId, frames]);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || frames.length < 2) return undefined;
    const timer = window.setInterval(() => setFrame(current => (current + 1) % frames.length), 120);
    return () => window.clearInterval(timer);
  }, [playing, frames.length]);

  useEffect(() => {
    setFrame(0);
    setPlaying(false);
  }, [exerciseId]);

  if (!animation) return null;
  const current = frames[frame] || frames[0];
  const pose = makePose(current, rig, exerciseId);
  const phaseIndex = Math.min(4, Math.floor((frame / Math.max(1, frames.length - 1)) * 5));
  const phase = cue?.phases?.[phaseIndex] || 'Controlled repetition';
  const floorY = FLOOR_Y[exerciseId] || 350;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Anatomical movement guide · side view</span>
        <span className="text-[10px] text-sky-300">{phase}</span>
      </div>
      <svg viewBox="0 0 400 360" role="img"
        aria-label={`Anatomical schematic movement demonstration for ${exerciseId.replaceAll('_', ' ')}`}
        className="w-full h-44 rounded-lg bg-slate-950/70">
        <line x1="18" y1={floorY} x2="382" y2={floorY} stroke="#475569" strokeWidth="2" />
        <Equipment items={pose.equipment} />
        <Person pose={pose} floorY={floorY} />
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
      <p className="text-[10px] text-slate-500">Proportioned 2D anatomical schematic. Individual anatomy and exercise technique vary; this is a coaching illustration, not motion-capture validation.</p>
    </div>
  );
}
