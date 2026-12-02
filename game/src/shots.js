// Deterministic screenshot presets: ?shot=start|play|lap3|end&seed=1 puts the
// game into a real, rendered state — no staged images, the same code path
// the player sees. The first screenshot by name is the cover.

import { RACE_LAPS } from './config.js';

/** Place a car on the centreline at a fraction of the lap, at speed. */
function placeOnTrack(track, car, frac, speed, lap) {
  const index = Math.floor(frac * track.count) % track.count;
  const p = track.points[index];
  const h = track.heading[index];
  car.x = p[0];
  car.y = p[1];
  car.angle = h;
  car.speed = speed;
  car.nearIndex = index;
  car.lap = lap;
  car.nextGate = Math.floor(frac * 8) + 1;
  if (car.nextGate > 8) car.nextGate = 8;
  car.progress = frac * track.length;
  car.totalProgress = (lap - 1) * track.length + frac * track.length;
  car.started = true;
}

/** Apply a shot preset to a fresh world; returns the screen to show. */
export function applyShot(world, name) {
  const { track, cars, player } = world;
  const rivals = cars.filter((c) => c !== player);
  if (name === 'play') {
    placeOnTrack(track, player, 0.44, 195, 1);
    placeOnTrack(track, rivals[0], 0.47, 190, 1);
    placeOnTrack(track, rivals[1], 0.40, 185, 1);
    placeOnTrack(track, rivals[2], 0.52, 180, 1);
    player.lapStart = 0;
    world.raceTime = 8.4;
    world.bestLap = 13.93;
    world.frozen = true;
    world.screen = 'race';
    return 'race';
  }
  if (name === 'lap3') {
    placeOnTrack(track, player, 0.82, 205, RACE_LAPS);
    placeOnTrack(track, rivals[0], 0.79, 195, RACE_LAPS);
    placeOnTrack(track, rivals[1], 0.85, 190, RACE_LAPS);
    placeOnTrack(track, rivals[2], 0.74, 185, RACE_LAPS);
    player.lapTimes = [13.93, 12.85];
    player.lapStart = 26.78;
    world.raceTime = 35.9;
    world.bestLap = 12.85;
    world.banner = { text: 'FINAL LAP', until: 999999 };
    world.frozen = true;
    world.screen = 'race';
    return 'race';
  }
  if (name === 'end') {
    placeOnTrack(track, player, 0.02, 0, RACE_LAPS + 1);
    placeOnTrack(track, rivals[0], 0.97, 0, RACE_LAPS);
    placeOnTrack(track, rivals[1], 0.95, 0, RACE_LAPS);
    placeOnTrack(track, rivals[2], 0.93, 0, RACE_LAPS);
    player.lapTimes = [13.93, 12.85, 12.9];
    player.finished = true;
    player.finishTime = 39.68;
    world.raceTime = 39.68;
    world.bestLap = 12.85;
    world.newBest = true;
    world.frozen = true;
    world.screen = 'results';
    return 'results';
  }
  // 'start' and anything else: title over the live grid.
  world.screen = 'title';
  return 'title';
}

/** The ?shot= value from the page URL, or null for normal play. */
export function shotFromUrl() {
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get('shot');
  } catch {
    return null;
  }
}
