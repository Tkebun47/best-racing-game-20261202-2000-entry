// The three rivals: each follows the racing line, brakes for corners by
// reading the curvature ahead, and runs its own pace with a little wobble.
// A mild rubber band keeps the field close for the whole race.

import { stepCar } from './car.js';

/** Per-rival driving state, created once per race. */
export function makeRival(car, seed) {
  return {
    car,
    phase: seed * 6.28,
    wobble: 0,
  };
}

/**
 * One fixed step of AI driving. Returns nothing; the car's stepCar does the
 * physics. playerProgress is the player's race distance, for rubber-banding.
 */
export function stepRival(rival, track, dt, raceTime, playerProgress, events) {
  const car = rival.car;
  if (car.finished) return;
  const look = Math.floor(26 + Math.abs(car.speed) * 0.055);
  const aheadIndex = (car.nearIndex + look) % track.count;
  const target = track.points[aheadIndex];
  // Racing line: the driver's own lateral offset, swaying gently.
  rival.wobble += dt * 0.7;
  const lateral = car.driver.offset + Math.sin(rival.wobble + rival.phase) * 7;
  const h = track.heading[aheadIndex];
  const tx = target[0] - Math.sin(h) * lateral;
  const ty = target[1] + Math.cos(h) * lateral;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Corner speed: the sharper the road ahead, the earlier the rival lifts.
  const bend = track.curvatureAt(car.nearIndex, 12) + track.curvatureAt(car.nearIndex, 30) * 0.7;
  const cornerSpeed = 210 / (1 + bend * 3.4);
  let top = car.driver.topSpeed * car.driver.skill;
  // Rubber band: a rival far behind gains a little, one far ahead gives a little.
  const gap = playerProgress - car.totalProgress;
  if (gap > 500) top *= 1.07;
  else if (gap < -500) top *= 0.94;
  const wantSpeed = Math.min(top, cornerSpeed);
  const throttle = car.speed < wantSpeed ? 1 : 0;
  const brake = car.speed > wantSpeed + 30 ? 1 : 0;
  stepCar(car, track, { throttle, brake, steer }, top, dt, raceTime, events);
}
