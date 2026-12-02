// The interface that stays off the road: lap, time, position and speed
// panels, the countdown, and the title / pause / results screens.

import { FIELD, PALETTE, FONT, FONT_DISPLAY, RACE_LAPS, KMH_PER_PX_S, CORNERS } from './config.js';
import { kmh } from './car.js';

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'left') {
  ctx.fillStyle = color || PALETTE.muted;
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size, color, align = 'left') {
  ctx.fillStyle = color || PALETTE.text;
  ctx.font = `800 ${size}px ${FONT_DISPLAY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function positionSuffix(pos) {
  return pos === 1 ? '1st' : pos === 2 ? '2nd' : pos === 3 ? '3rd' : `${pos}th`;
}

/** Race HUD: lap, race time, best lap, position, speed, corner callout. */
export function drawHud(ctx, world, player, position, raceTime) {
  // Lap panel, top-left.
  panel(ctx, 16, 14, 196, 64);
  label(ctx, 'LAP', 30, 36, 12);
  value(ctx, `${Math.min(player.lap, RACE_LAPS)}/${RACE_LAPS}`, 30, 66, 26);
  // Checkpoint dots.
  for (let g = 0; g < 8; g++) {
    ctx.fillStyle = g < player.nextGate - 1 || (player.lap > 1 && g === 0) ? PALETTE.accent : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(128 + g * 11, 58, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  label(ctx, 'CHECKPOINTS', 122, 36, 10);

  // Time panel, top-center.
  panel(ctx, FIELD.width / 2 - 150, 14, 300, 64);
  label(ctx, 'TIME', FIELD.width / 2 - 136, 36, 12);
  value(ctx, formatTime(raceTime), FIELD.width / 2 - 136, 66, 24);
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : world.bestLap;
  label(ctx, 'BEST LAP', FIELD.width / 2 + 52, 36, 12);
  value(ctx, formatTime(best), FIELD.width / 2 + 52, 66, 24, PALETTE.accent);

  // Position panel, top-right.
  panel(ctx, FIELD.width - 212, 14, 196, 64);
  label(ctx, 'POSITION', FIELD.width - 198, 36, 12);
  value(ctx, `${positionSuffix(position)} / 4`, FIELD.width - 198, 66, 26, position === 1 ? PALETTE.accent : PALETTE.text);

  // Speed, bottom-right: big number, km/h, and a speed bar.
  panel(ctx, FIELD.width - 216, FIELD.height - 92, 200, 76);
  value(ctx, String(kmh(player)), FIELD.width - 202, FIELD.height - 34, 44, PALETTE.text);
  label(ctx, 'km/h', FIELD.width - 96, FIELD.height - 34, 13);
  const ratio = Math.min(1, Math.abs(player.speed) / 270);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(FIELD.width - 202, FIELD.height - 24, 172, 6);
  ctx.fillStyle = player.boosting ? '#39d5ff' : PALETTE.accent;
  ctx.fillRect(FIELD.width - 202, FIELD.height - 24, 172 * ratio, 6);

  // Off-track / boost callouts, bottom-left.
  if (player.offTrack) {
    panel(ctx, 16, FIELD.height - 92, 190, 40);
    value(ctx, 'OFF TRACK — SLOW', 30, FIELD.height - 64, 15, '#ffb14d');
  } else if (player.boosting) {
    panel(ctx, 16, FIELD.height - 92, 150, 40);
    value(ctx, 'BOOST!', 30, FIELD.height - 64, 15, '#39d5ff');
  }

  // Next-corner callout, bottom-left above the off-track/boost panel.
  const frac = (player.progress / world.track.length + (player.lap - 1)) % 1;
  const next = CORNERS.find((c) => c.at > frac + 0.01) || CORNERS[0];
  label(ctx, `NEXT: ${next.name.toUpperCase()}`, 16, FIELD.height - 104, 12, PALETTE.muted, 'left');
}

/** Countdown digits and the green-light flash. */
export function drawCountdown(ctx, text, sub) {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  value(ctx, text, FIELD.width / 2, FIELD.height / 2 + 40, 150, text === 'GO!' ? '#7ee787' : PALETTE.accent, 'center');
  if (sub) label(ctx, sub, FIELD.width / 2, FIELD.height / 2 + 92, 18, PALETTE.text, 'center');
}

export function drawTitle(ctx, bestTime) {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  value(ctx, 'DUSTLINE GP', FIELD.width / 2, 168, 84, PALETTE.text, 'center');
  label(ctx, 'EMBER RIDGE CIRCUIT  •  3 LAPS  •  4 CARS  •  ONE WINNER', FIELD.width / 2, 206, 17, PALETTE.accent, 'center');
  panel(ctx, FIELD.width / 2 - 250, 250, 500, 118);
  label(ctx, 'ARROWS / WASD — drive     •     MOUSE — steer while held', FIELD.width / 2, 282, 15, PALETTE.text, 'center');
  label(ctx, 'BRAKE EARLY INTO THE HAIRPIN  •  CYAN PADS ARE BOOST', FIELD.width / 2, 310, 15, PALETTE.text, 'center');
  label(ctx, 'P — pause     R — restart     M — mute', FIELD.width / 2, 338, 15, PALETTE.muted, 'center');
  value(ctx, 'PRESS ENTER OR CLICK TO RACE', FIELD.width / 2, 428, 26, PALETTE.accent, 'center');
  if (bestTime) {
    label(ctx, `BEST RACE: ${formatTime(bestTime)}`, FIELD.width / 2, 470, 16, PALETTE.text, 'center');
  }
  label(ctx, 'T1 SUNSET SWEEP  •  T2 RIDGE HAIRPIN  •  THE ESSES  •  T7 DUST BOWL  •  T9 PADDOCK BEND', FIELD.width / 2, 660, 13, PALETTE.muted, 'center');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  value(ctx, 'PAUSED', FIELD.width / 2, FIELD.height / 2, 64, PALETTE.text, 'center');
  label(ctx, 'P — resume     R — restart from the grid', FIELD.width / 2, FIELD.height / 2 + 44, 17, PALETTE.muted, 'center');
}

export function drawResults(ctx, world, player, position, totalTime) {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  value(ctx, position === 1 ? 'YOU WIN!' : `FINISHED ${positionSuffix(position).toUpperCase()}`, FIELD.width / 2, 150, 64, position === 1 ? PALETTE.accent : PALETTE.text, 'center');
  label(ctx, 'EMBER RIDGE CIRCUIT  •  3 LAPS', FIELD.width / 2, 188, 16, PALETTE.muted, 'center');
  panel(ctx, FIELD.width / 2 - 260, 230, 520, 210);
  const rows = [
    ['TOTAL TIME', formatTime(totalTime)],
    ['BEST LAP', formatTime(Math.min(...player.lapTimes))],
    ['LAP 1', formatTime(player.lapTimes[0])],
    ['LAP 2', formatTime(player.lapTimes[1])],
    ['LAP 3', formatTime(player.lapTimes[2])],
  ];
  rows.forEach(([k, v], i) => {
    const y = 272 + i * 34;
    label(ctx, k, FIELD.width / 2 - 236, y, 15);
    value(ctx, v, FIELD.width / 2 + 236, y, 19, i === 0 ? PALETTE.accent : PALETTE.text, 'right');
  });
  value(ctx, 'R — RACE AGAIN', FIELD.width / 2, 500, 24, PALETTE.accent, 'center');
  if (world.newBest) {
    label(ctx, 'NEW BEST RACE TIME!', FIELD.width / 2, 540, 17, '#7ee787', 'center');
  }
}
