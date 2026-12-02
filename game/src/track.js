// The circuit: a closed Catmull-Rom loop through TRACK_POINTS, resampled to
// evenly spaced points so progress, checkpoints and AI driving all read off
// one array. Everything a car needs to know about the track lives here.

import { TRACK_POINTS, TRACK_HALF_WIDTH, CHECKPOINTS, BOOST } from './config.js';

const SAMPLES = 900;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Resample the closed spline to evenly spaced points with headings. */
function resample(points, count) {
  const raw = [];
  const n = points.length;
  const per = 24;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < per; j++) raw.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  // Walk the raw polyline and drop a point every step of arc length.
  const segLen = [];
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLen.push(d);
    total += d;
  }
  const step = total / count;
  const out = [];
  let acc = 0;
  let ri = 0;
  let dist = 0;
  for (let i = 0; i < count; i++) {
    const target = i * step;
    while (dist + segLen[ri] < target) {
      dist += segLen[ri];
      ri = (ri + 1) % raw.length;
    }
    const a = raw[ri];
    const b = raw[(ri + 1) % raw.length];
    const f = segLen[ri] === 0 ? 0 : (target - dist) / segLen[ri];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points: out, length: total, step };
}

/** Curvature ahead of a sample: how much the heading turns over the next stretch. */
function curvatureAt(pts, i, ahead) {
  const n = pts.length;
  const a = pts[i];
  const b = pts[(i + ahead) % n];
  const c = pts[(i + ahead * 2) % n];
  const h1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const h2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
  let d = h2 - h1;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export function buildTrack() {
  const { points, length, step } = resample(TRACK_POINTS, SAMPLES);
  const n = points.length;
  const heading = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = points[(i - 1 + n) % n];
    const b = points[(i + 1) % n];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  // Checkpoints: evenly spaced gates, gate 0 is the start/finish line.
  const gates = [];
  for (let g = 0; g < CHECKPOINTS; g++) {
    gates.push(Math.floor((g / CHECKPOINTS) * n));
  }
  // Boost pads sit on the two longest straights: just after the start line
  // and on the top straight, each BOOST.length long.
  const pads = [
    { from: Math.floor(0.03 * n), to: Math.floor(0.03 * n) + Math.floor(BOOST.length / step) },
    { from: Math.floor(0.40 * n), to: Math.floor(0.40 * n) + Math.floor(BOOST.length / step) },
  ];
  return {
    points,
    heading,
    length,
    step,
    count: n,
    halfWidth: TRACK_HALF_WIDTH,
    gates,
    pads,
    curvatureAt: (i, ahead) => curvatureAt(points, i, ahead),
  };
}

/**
 * Nearest centreline sample to (x, y), searching a window around `hint` and
 * falling back to a full scan. Returns { index, dist, along } where along is
 * the signed distance past the sample along the heading.
 */
export function nearestOnTrack(track, x, y, hint) {
  const { points, count } = track;
  let best = -1;
  let bestD2 = Infinity;
  const scan = (from, to) => {
    for (let k = from; k < to; k++) {
      const i = ((k % count) + count) % count;
      const dx = points[i][0] - x;
      const dy = points[i][1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  };
  if (hint >= 0) {
    scan(hint - 60, hint + 60);
    // If the window found nothing close, the car jumped: scan everything.
    if (bestD2 > 120 * 120) scan(0, count);
  } else {
    scan(0, count);
  }
  const p = points[best];
  const h = track.heading[best];
  const along = (x - p[0]) * Math.cos(h) + (y - p[1]) * Math.sin(h);
  return { index: best, dist: Math.sqrt(bestD2), along };
}

/** True when the point is on the asphalt (inside the track half-width). */
export function isOnTrack(track, near) {
  return near.dist <= track.halfWidth;
}

/** True when the car sits on a boost pad (index inside either pad span). */
export function onBoostPad(track, index) {
  return track.pads.some((pad) => index >= pad.from && index <= pad.to);
}

/** Progress along the lap in pixels, from the nearest sample. */
export function progressPx(track, near) {
  return near.index * track.step + Math.max(0, near.along);
}
