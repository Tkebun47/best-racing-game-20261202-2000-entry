// One car: position, heading, speed and the arcade physics shared by the
// player and the AI rivals. Steering bites harder with speed, grip pulls the
// car back onto its heading, grass drags, and the track edge knocks speed off.

import { PLAYER, BOOST, KMH_PER_PX_S } from './config.js';
import { nearestOnTrack, isOnTrack, onBoostPad, progressPx } from './track.js';

export function makeCar(driver, track, gridIndex) {
  const start = track.points[0];
  const heading = track.heading[0];
  // Grid slots: two rows behind the line, staggered left/right.
  const row = Math.floor(gridIndex / 2);
  const side = gridIndex % 2 === 0 ? -1 : 1;
  const back = 34 + row * 46;
  const x = start[0] - Math.cos(heading) * back - Math.sin(heading) * side * 20;
  const y = start[1] - Math.sin(heading) * back + Math.cos(heading) * side * 20;
  return {
    driver,
    x,
    y,
    angle: heading,
    speed: 0,
    nearIndex: 0,
    nearDist: 0,
    lap: 1,
    nextGate: 1,
    progress: 0,
    totalProgress: 0,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    offTrack: false,
    boosting: false,
    skid: 0,
    scrapeTimer: 0,
    thudTimer: 0,
    steerVisual: 0,
  };
}

/**
 * Advance one car one fixed step.
 * controls: { throttle 0..1, brake 0..1, steer -1..1 } — steer is the wheel.
 * topSpeed lets rivals run their own pace; events fires lap/checkpoint/finish.
 */
export function stepCar(car, track, controls, topSpeed, dt, raceTime, events) {
  const near = nearestOnTrack(track, car.x, car.y, car.nearIndex);
  car.nearIndex = near.index;
  car.nearDist = near.dist;
  car.offTrack = !isOnTrack(track, near);
  car.boosting = onBoostPad(track, near.index) && car.speed > 60;

  const boosting = car.boosting;
  const maxSpeed = (boosting ? BOOST.topSpeed : topSpeed) * (car.offTrack ? 0.43 : 1);
  const accel = (boosting ? PLAYER.accel + BOOST.accel : PLAYER.accel) * (car.offTrack ? 0.44 : 1);

  // Steering: full lock at low speed, less as the car goes faster.
  const steerAuthority = 1 / (1 + Math.abs(car.speed) * 0.0022);
  const steerTarget = controls.steer * PLAYER.steerRate * steerAuthority;
  const turnRate = steerTarget * Math.min(1, Math.abs(car.speed) / 60 + 0.12);
  car.angle += turnRate * dt * Math.sign(car.speed || 1);
  car.steerVisual += (controls.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Longitudinal: throttle, brake, reverse, drag and grass drag.
  if (controls.throttle > 0) car.speed += accel * controls.throttle * dt;
  if (controls.brake > 0) {
    if (car.speed > 20) car.speed -= PLAYER.brake * controls.brake * dt;
    else car.speed -= PLAYER.accel * 0.6 * controls.brake * dt; // reverse
  }
  car.speed -= car.speed * (car.offTrack ? 0.9 : 0.22) * dt;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -PLAYER.reverseMax) car.speed = -PLAYER.reverseMax;

  // Grip: velocity follows the heading, with a little slide at high steer.
  const slide = Math.abs(controls.steer) * Math.min(1, Math.abs(car.speed) / 420);
  car.skid = Math.max(0, slide - 0.45) + (car.offTrack && Math.abs(car.speed) > 120 ? 0.5 : 0);
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Track edge: the asphalt ends, the fence does not. Push the car back
  // inside the drivable strip and knock speed off with a scrape.
  const after = nearestOnTrack(track, car.x, car.y, car.nearIndex);
  const limit = track.halfWidth + 26;
  if (after.dist > limit) {
    const p = track.points[after.index];
    const h = track.heading[after.index];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const side = (car.x - p[0]) * nx + (car.y - p[1]) * ny;
    const sgn = side >= 0 ? 1 : -1;
    car.x = p[0] + nx * sgn * limit;
    car.y = p[1] + ny * sgn * limit;
    if (Math.abs(car.speed) > 80 && car.thudTimer <= 0) {
      events?.thud?.();
      car.thudTimer = 0.35;
    }
    car.speed *= 0.62;
    car.scrapeTimer = 0.3;
  }
  car.thudTimer = Math.max(0, car.thudTimer - dt);
  car.scrapeTimer = Math.max(0, car.scrapeTimer - dt);

  // Progress + checkpoints + laps. Gates must be passed in order; the lap
  // only counts when every gate was hit and the start line is crossed.
  // raceDistance accumulates wrapped progress deltas, so the grid slots
  // behind the line start negative and nobody jumps the ranking at the start.
  const prog = progressPx(track, after);
  let delta = prog - car.progress;
  if (delta < -track.length / 2) delta += track.length;
  if (delta > track.length / 2) delta -= track.length;
  if (car.progress === 0 && !car.started) {
    // First step: seed from the grid position (behind the line = negative).
    car.totalProgress = prog > track.length / 2 ? prog - track.length : prog;
    car.started = true;
  } else {
    car.totalProgress += delta;
  }
  car.progress = prog;
  const gateIndex = track.gates[car.nextGate];
  const wrapped = (v) => ((v % track.count) + track.count) % track.count;
  const gateDist = wrapped(after.index - gateIndex);
  const prevDist = wrapped(car.nearIndex - gateIndex);
  const crossedGate = prevDist > track.count / 2 && gateDist < track.count / 2;
  if (crossedGate && car.nextGate < track.gates.length) {
    car.nextGate++;
    events?.checkpoint?.(car);
  }
  const startDist = wrapped(after.index - track.gates[0]);
  const startPrev = wrapped(car.nearIndex - track.gates[0]);
  const crossedStart = startPrev > track.count / 2 && startDist < track.count / 2;
  if (crossedStart && car.nextGate >= track.gates.length) {
    const lapTime = raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    car.lapStart = raceTime;
    car.nextGate = 1;
    car.lap++;
    events?.lap?.(car, lapTime);
  }
  car.nearIndex = after.index;
  return car;
}

/** km/h readout for the HUD. */
export function kmh(car) {
  return Math.round(Math.abs(car.speed) * KMH_PER_PX_S);
}
