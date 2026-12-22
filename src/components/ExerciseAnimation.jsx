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
  const reachScale = rawDistance > upperLength + lowerLength - 0.01
    ? rawDistance / (upperLength + lowerLength - 0.01) : 1;
  const upper = upperLength * Math.min(1.12, reachScale);
  const lower = lowerLength * Math.min(1.12, reachScale);
  const maxReach = upper + lower - 0.01;
  const minReach = Math.abs(upper - lower) + 0.01;
  const d = Math.max(minReach, Math.min(maxReach, rawDistance));
  const direction = unit(axis);
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));
  const base = add(a, mul(direction, along));
  const normal = [-direction[1], direction[0]];
  const candidates = [add(base, mul(normal, height)), add(base, mul(normal, -height))];
  const reference = guide || candidates[0];
  return candidates.sort((p1, p2) => distance(p1, reference) - distance(p2, reference))[0];
}

function measureRig(frames) {
  const first = frames?.[0]?.j || {};
  const shoulder = point(first.shoulder, [135, 125]);
  const hip = point(first.hip, [135, 205]);
  const torso = Math.max(48, distance(shoulder, hip));
  const quantile = values => {
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
    return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * 0.88))] : 55;
  };
  const measures = (a, b, fallback) => quantile((frames || []).map(frame =>
    frame?.j?.[a] && frame?.j?.[b] ? distance(frame.j[a], frame.j[b]) : null).filter(Boolean)) || fallback;
  const thigh = measures('hip', 'knee', 65);
  const shin = measures('knee', 'ankle', 65);
  const rearThigh = measures('rearHip', 'rearKnee', thigh);
  const rearShin = measures('rearKnee', 'rearAnkle', shin);
  return {
    torso,
    upperArm: Math.max(24, torso * 0.40),
    forearm: Math.max(24, torso * 0.40),
    thigh: Math.max(38, thigh),
    shin: Math.max(38, shin),
    rearThigh: Math.max(38, rearThigh),
    rearShin: Math.max(38, rearShin),
    armReach: Math.max(42, distance(shoulder, point(first.wrist, [90, 118]))),
  };
}
