// DUSTLINE GP — game loop and state machine: title (with a live attract
// race behind it), countdown, race, pause, results. Fixed 60 Hz steps, so
// replays and screenshots are deterministic for a given seed.

import { FIELD, STEP, RACE_LAPS, DRIVERS, BEST_KEY } from './config.js';
import { buildTrack } from './track.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeCar, stepCar, kmh } from './car.js';
import { makeRival, stepRival } from './opponents.js';
import { buildDecor, drawScene } from './render.js';
import { drawHud, drawCountdown, drawTitle, drawPaused, drawResults, formatTime } from './hud.js';
import { applyShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const track = buildTrack();
const decor = buildDecor(track, 1);
const input = createInput(canvas);
const audio = createAudio();

function freshCars() {
  const cars = DRIVERS.map((d, i) => makeCar(d, track, i));
  return cars;
}

function loadBest() {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function saveBest(seconds) {
  try {
    window.localStorage.setItem(BEST_KEY, String(seconds));
  } catch {
    // Private mode or blocked storage: best time just does not persist.
  }
}

const world = {
  track,
  decor,
  cars: freshCars(),
  rivals: [],
  particles: [],
  skids: [],
  screen: 'title',
  raceTime: 0,
  bestLap: 0,
  bestRace: loadBest(),
  newBest: false,
  countdownT: 0,
  countdownStep: -1,
  banner: null,
  attractTime: 0,
};
world.player = world.cars[0];
world.rivals = world.cars.slice(1).map((car, i) => makeRival(car, i + 1));
const playerRival = makeRival(world.player, 0);

function resetRace() {
  world.cars = freshCars();
  world.player = world.cars[0];
  world.rivals = world.cars.slice(1).map((car, i) => makeRival(car, i + 1));
  world.particles = [];
  world.skids = [];
  world.raceTime = 0;
  world.bestLap = 0;
  world.newBest = false;
  world.banner = null;
  world.countdownT = 0;
  world.countdownStep = -1;
  for (const car of world.cars) {
    car.lapStart = 0;
  }
}

function startCountdown() {
  resetRace();
  world.screen = 'countdown';
  world.countdownT = 0;
  world.countdownStep = -1;
  audio.unlock();
}

function positionOf(car) {
  const ranked = [...world.cars].sort((a, b) => b.totalProgress - a.totalProgress);
  return ranked.indexOf(car) + 1;
}

function finishRace() {
  const player = world.player;
  player.finished = true;
  player.finishTime = world.raceTime;
  const pos = positionOf(player);
  if (!world.bestRace || world.raceTime < world.bestRace) {
    world.bestRace = world.raceTime;
    world.newBest = true;
    saveBest(world.raceTime);
  }
  world.screen = 'results';
  audio.fanfare();
  audio.setEngine(0, 0, false);
  statusEl.textContent = `Race finished in ${formatTime(world.raceTime)}, position ${pos} of 4.`;
}

const events = {
  checkpoint(car) {
    if (car === world.player) audio.checkpoint();
  },
  lap(car, lapTime) {
    if (car !== world.player) return;
    audio.lap();
    if (!world.bestLap || lapTime < world.bestLap) world.bestLap = lapTime;
    if (car.lap <= RACE_LAPS) {
      world.banner = { text: car.lap > RACE_LAPS ? 'FINAL LAP' : `LAP ${car.lap}`, until: world.raceTime + 2.2 };
    }
    if (car.lap > RACE_LAPS) finishRace();
  },
  thud() {
    audio.thud();
  },
};

function playerControls() {
  const steerKeys = (input.held.has('left') ? -1 : 0) + (input.held.has('right') ? 1 : 0);
  let steer = steerKeys;
  // Mouse steering: hold the button and the car steers toward the pointer.
  if (input.pointer.down && input.pointer.active) {
    const dx = input.pointer.x - world.player.x;
    const dy = input.pointer.y - world.player.y;
    const want = Math.atan2(dy, dx);
    let diff = want - world.player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, diff * 1.6));
  }
  return {
    throttle: input.held.has('up') ? 1 : 0,
    brake: input.held.has('down') ? 1 : 0,
    steer,
  };
}

function spawnEffects(car, dt) {
  if (car.offTrack && Math.abs(car.speed) > 120 && Math.random() < dt * 22) {
    world.particles.push({
      x: car.x - Math.cos(car.angle) * 16 + (Math.random() - 0.5) * 14,
      y: car.y - Math.sin(car.angle) * 16 + (Math.random() - 0.5) * 14,
      size: 5 + Math.random() * 5,
      life: 0.7,
      maxLife: 0.7,
      kind: 'dust',
    });
  }
  if (car.scrapeTimer > 0 && Math.random() < dt * 40) {
    world.particles.push({
      x: car.x + (Math.random() - 0.5) * 30,
      y: car.y + (Math.random() - 0.5) * 30,
      size: 2 + Math.random() * 2,
      life: 0.3,
      maxLife: 0.3,
      kind: 'spark',
    });
  }
  if (car.skid > 0.4 && Math.abs(car.speed) > 200) {
    const px = car.x - Math.cos(car.angle) * 14;
    const py = car.y - Math.sin(car.angle) * 14;
    const nx = -Math.sin(car.angle);
    const ny = Math.cos(car.angle);
    for (const side of [-8, 8]) {
      world.skids.push({
        x1: px + nx * side, y1: py + ny * side,
        x2: px + nx * side - Math.cos(car.angle) * car.speed * dt,
        y2: py + ny * side - Math.sin(car.angle) * car.speed * dt,
        life: 1.6, maxLife: 1.6,
      });
    }
    if (world.skids.length > 220) world.skids.splice(0, world.skids.length - 220);
  }
}

function step(dt) {
  if (world.screen === 'title') {
    // Attract mode: all four cars race the circuit behind the title.
    world.attractTime += dt;
    for (const rival of world.rivals) {
      stepRival(rival, track, dt, world.attractTime, rival.car.totalProgress, {});
    }
    stepRival(playerRival, track, dt, world.attractTime, playerRival.car.totalProgress, {});
    if (input.wasPressed('confirm')) {
      audio.unlock();
      startCountdown();
    }
  } else if (world.screen === 'countdown') {
    world.countdownT += dt;
    const stepIndex = Math.floor(world.countdownT / 0.8);
    if (stepIndex !== world.countdownStep && stepIndex <= 3) {
      world.countdownStep = stepIndex;
      audio.countBeep(stepIndex === 3);
    }
    if (world.countdownT >= 3.2) {
      world.screen = 'race';
      world.raceTime = 0;
      for (const car of world.cars) car.lapStart = 0;
      statusEl.textContent = 'Race started. Three laps of Ember Ridge Circuit.';
    }
  } else if (world.screen === 'race') {
    world.raceTime += dt;
    const player = world.player;
    if (!player.finished) {
      stepCar(player, track, playerControls(), player.driver.topSpeed, dt, world.raceTime, events);
      spawnEffects(player, dt);
      audio.setEngine(Math.min(1, Math.abs(player.speed) / 270), player.skid, true);
    }
    for (const rival of world.rivals) {
      stepRival(rival, track, dt, world.raceTime, player.totalProgress, events);
      spawnEffects(rival.car, dt);
    }
    if (input.wasPressed('pause')) {
      world.screen = 'paused';
      audio.setEngine(0, 0, false);
    }
    if (input.wasPressed('restart')) startCountdown();
  } else if (world.screen === 'paused') {
    if (input.wasPressed('pause')) world.screen = 'race';
    if (input.wasPressed('restart')) startCountdown();
  } else if (world.screen === 'results') {
    if (input.wasPressed('restart') || input.wasPressed('confirm')) startCountdown();
  }

  if (input.wasPressed('mute')) {
    const muted = audio.toggleMute();
    statusEl.textContent = muted ? 'Sound muted.' : 'Sound on.';
  }
  // Particles and skid marks age out in every screen.
  for (const p of world.particles) p.life -= dt;
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const s of world.skids) s.life -= dt;
  world.skids = world.skids.filter((s) => s.life > 0);
  if (world.banner && world.raceTime > world.banner.until) world.banner = null;
  input.endFrame();
}

function draw() {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawScene(ctx, world);
  if (world.screen === 'title') {
    drawTitle(ctx, world.bestRace);
  } else if (world.screen === 'countdown') {
    const t = world.countdownT;
    const label = t < 0.8 ? '3' : t < 1.6 ? '2' : t < 2.4 ? '1' : 'GO!';
    drawCountdown(ctx, label, 'EMBER RIDGE CIRCUIT — 3 LAPS');
    drawHud(ctx, world, world.player, positionOf(world.player), 0);
  } else if (world.screen === 'race' || world.screen === 'paused') {
    drawHud(ctx, world, world.player, positionOf(world.player), world.raceTime);
    if (world.banner) {
      ctx.fillStyle = 'rgba(12,16,22,0.78)';
      ctx.font = `800 34px ${'Arial Black'}, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(world.banner.text, FIELD.width / 2, 150);
      ctx.fillStyle = '#ffcf3d';
      ctx.fillText(world.banner.text, FIELD.width / 2 - 1, 149);
    }
    if (world.screen === 'paused') drawPaused(ctx);
  } else if (world.screen === 'results') {
    drawHud(ctx, world, world.player, positionOf(world.player), world.raceTime);
    drawResults(ctx, world, world.player, positionOf(world.player), world.raceTime);
  }
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

const shot = shotFromUrl();
if (shot) {
  applyShot(world, shot);
  // Shots render from the real state; the loop keeps drawing them.
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!world.frozen) {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      step(STEP);
      acc -= STEP;
      guard++;
    }
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for the play-test harness (and curious players): read-only state.
window.__dustline = {
  get screen() { return world.screen; },
  get raceTime() { return world.raceTime; },
  get player() { return world.player; },
  get cars() { return world.cars; },
  world,
  track,
  kmh,
};
