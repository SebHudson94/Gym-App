import React, { useState } from 'react';

const VIDEO_BASE = 'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';

// Exact matches are preferred. Where the source library does not contain the
// exercise, no unrelated movement is substituted.
const EXERCISE_VIDEOS = {
  back_squat: 'barbell-back-squat',
  goblet_squat: 'dumbbell-goblet-squat',
  leg_press: 'leg-press',
  hack_squat: 'machine-hack-squat',
  split_squat: 'bulgarian-split-squat',
  db_rdl: 'dumbbell-romanian-deadlift',
  leg_curl: 'seated-leg-curl',
  glute_bridge: 'bodyweight-glute-bridge',
  bench_press: 'barbell-bench-press',
  db_bench: 'dumbbell-bench-press',
  push_up: 'push-up',
  ohp: 'military-press',
  db_ohp: 'seated-dumbbell-press',
  cable_lat_raise: 'two-arm-cable-lateral-raise',
  db_lat_raise: 'dumbbell-lateral-raise',
  bb_row: 'bent-over-row',
  db_row: 'chest-supported-dumbbell-row',
  seated_row: 'seated-cable-row',
  pull_up: 'wide-grip-pull-up',
  lat_pulldown: 'lat-pull-down',
  dead_bug: 'dead-bug',
};

export default function ExerciseVideo({ exerciseId, cue }) {
  const slug = EXERCISE_VIDEOS[exerciseId];
  const [failed, setFailed] = useState(false);

  if (!slug || failed) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Video demonstration unavailable
        </div>
        <p className="text-xs text-slate-400">
          {slug
            ? 'The video could not be loaded. Check your connection and try again.'
            : 'The video library does not currently contain a sufficiently close match for this exercise.'}
        </p>
        {cue && (
          <div className="grid gap-1 pt-1 text-[11px] leading-relaxed text-slate-400">
            <p><span className="font-semibold text-slate-300">Setup:</span> {cue.setup}</p>
            <p><span className="font-semibold text-slate-300">Execution:</span> {cue.execute}</p>
            <p><span className="font-semibold text-slate-300">Avoid:</span> {cue.avoid}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Exercise demonstration
        </span>
        <span className="text-[10px] text-emerald-300">Video</span>
      </div>
      <video
        key={slug}
        src={VIDEO_BASE + slug + '.mp4'}
        autoPlay
        muted
        loop
        playsInline
        controls
        preload="metadata"
        onError={() => setFailed(true)}
        aria-label={`Video demonstration of ${slug.replaceAll('-', ' ')}`}
        className="block w-full aspect-video rounded-lg bg-slate-950 object-contain"
      />
      {cue && (
        <div className="grid gap-1 pt-1 text-[11px] leading-relaxed text-slate-400">
          <p><span className="font-semibold text-slate-300">Setup:</span> {cue.setup}</p>
          <p><span className="font-semibold text-slate-300">Execution:</span> {cue.execute}</p>
          <p><span className="font-semibold text-slate-300">Avoid:</span> {cue.avoid}</p>
        </div>
      )}
      <p className="text-[10px] text-slate-500">
        Video: namnq/workout-free-videos · CC0 1.0
      </p>
    </div>
  );
}
