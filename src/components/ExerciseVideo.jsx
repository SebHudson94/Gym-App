import React, { useEffect, useState } from 'react';

const VIDEO_BASE = 'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';

export default function ExerciseVideo({ exerciseId, videoSlug, videoCues = [] }) {
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const slug = videoSlug;
  const panelId = `exercise-video-${exerciseId}`;

  // A failed video or expanded panel must not carry over to the next exercise.
  useEffect(() => {
    setFailed(false);
    setExpanded(false);
  }, [slug, exerciseId]);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="w-full min-h-11 flex items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            Exercise demonstration
          </span>
          <span className="text-[10px] text-slate-500">
            {slug ? 'Video' : 'Technique cues'}
          </span>
        </span>
        <span className="shrink-0 flex items-center gap-1.5 text-[11px] font-medium text-blue-300">
          {expanded ? 'Hide' : 'Show'}
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
          >
            <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {expanded && (
        <div id={panelId} className="px-3 pb-3 space-y-2">
          {!slug || failed ? (
            <div className="space-y-2 pt-1">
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
                  className="min-h-11 text-xs font-medium text-blue-300 hover:text-blue-200 underline underline-offset-2"
                >
                  Retry video
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-end">
                <span className="text-[10px] text-emerald-300">Video demonstration</span>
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
            </>
          )}
          {videoCues.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Technique cues</p>
              <ul className="list-disc pl-4 grid gap-1 text-[11px] leading-relaxed text-slate-400">
                {videoCues.slice(0, 3).map((cue, index) => <li key={index}>{cue}</li>)}
              </ul>
            </div>
          )}
          {slug && !failed && (
            <p className="text-[10px] text-slate-500">
              Video: namnq/workout-free-videos · CC0 1.0
            </p>
          )}
        </div>
      )}
    </section>
  );
}
