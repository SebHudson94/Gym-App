import React, { useEffect, useState } from 'react';

const VIDEO_BASE = 'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';

export default function ExerciseVideo({ exerciseId, videoSlug, videoCues = [] }) {
  const [failed, setFailed] = useState(false);
  const slug = videoSlug;

  // A failed video must not poison the next exercise rendered in this card.
  useEffect(() => {
    setFailed(false);
  }, [slug]);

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
            : 'No directly matched video is available for this exercise.'}
        </p>
        {slug && (
          <button
            type="button"
            onClick={() => setFailed(false)}
            className="text-xs font-medium text-blue-300 hover:text-blue-200 underline underline-offset-2"
          >
            Retry video
          </button>
        )}
        {videoCues.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Technique cues</p>
            <ul className="list-disc pl-4 grid gap-1 text-[11px] leading-relaxed text-slate-400">
              {videoCues.slice(0, 3).map((cue, index) => <li key={index}>{cue}</li>)}
            </ul>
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
        aria-label={`Video demonstration for exercise ${exerciseId.replaceAll('_', ' ')}`}
        className="block w-full aspect-video rounded-lg bg-slate-950 object-contain"
      />
      {videoCues.length > 0 && (
        <ul className="list-disc pl-4 grid gap-1 pt-1 text-[11px] leading-relaxed text-slate-400">
          {videoCues.slice(0, 3).map((cue, index) => <li key={index}>{cue}</li>)}
        </ul>
      )}
      <p className="text-[10px] text-slate-500">
        Video: namnq/workout-free-videos · CC0 1.0
      </p>
    </div>
  );
}
