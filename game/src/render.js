// Everything the eye sees: grass and decorations, the asphalt ribbon with
// curbs and the checkered start line, boost pads, cars, dust and sparks,
// and the minimap. All drawing is plain canvas 2D, no images.

import { FIELD, PALETTE, CORNERS } from './config.js';
import { makeRng } from './random.js';

/** Seeded trackside dressing: trees, rocks, sand traps, one grandstand. */
export function buildDecor(track, seed) {
  const rng = makeRng(seed);
  const trees = [];
  const rocks = [];
  const sands = [];
  const farFromTrack = (x, y, margin) => {
    for (let i = 0; i < track.count; i += 4) {
      const p = track.points[i];
      const dx = p[0] - x;
      const dy = p[1] - y;
      if (dx * dx + dy * dy < margin * margin) return false;
    }
    return true;
  };
  let tries = 0;
  while (trees.length < 46 && tries < 900) {
    tries++;
    const x = rng.range(30, FIELD.width - 30);
    const y = rng.range(30, FIELD.height - 30);
    if (farFromTrack(x, y, 78)) trees.push({ x, y, r: rng.range(9, 16), shade: rng.next() });
  }
  tries = 0;
  while (rocks.length < 18 && tries < 500) {
    tries++;
    const x = rng.range(30, FIELD.width - 30);
    const y = rng.range(30, FIELD.height - 30);
    if (farFromTrack(x, y, 70)) rocks.push({ x, y, r: rng.range(4, 9) });
  }
  tries = 0;
  while (sands.length < 6 && tries < 500) {
    tries++;
    const x = rng.range(60, FIELD.width - 60);
    const y = rng.range(60, FIELD.height - 60);
    if (farFromTrack(x, y, 95)) sands.push({ x, y, rx: rng.range(26, 44), ry: rng.range(16, 26) });
  }
  // Grandstand outside the start straight, facing the line.
  const grandstand = { x: 640, y: 700, w: 260, h: 34 };
  return { trees, rocks, sands, grandstand };
}

function tracePath(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
}

function drawGrass(ctx, decor) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Mown stripes, subtle.
  ctx.fillStyle = PALETTE.grassDark;
  for (let y = 0; y < FIELD.height; y += 96) ctx.fillRect(0, y, FIELD.width, 48);
  ctx.fillStyle = PALETTE.grassLight;
  for (const s of decor.sands) {
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.rx, s.ry, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of decor.rocks) {
    ctx.fillStyle = '#6f6a5e';
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const t of decor.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(t.x + 3, t.y + 4, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.shade > 0.5 ? PALETTE.treeLight : PALETTE.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grandstand.
  const g = decor.grandstand;
  ctx.fillStyle = '#5d4a26';
  ctx.fillRect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
  ctx.fillStyle = PALETTE.stand;
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(g.x - g.w / 2 + 6, g.y - g.h / 2 + 4 + i * 6, g.w - 12, 4);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 24; i++) {
    ctx.fillRect(g.x - g.w / 2 + 10 + i * 10, g.y - g.h / 2 + 6 + (i % 5) * 5, 3, 3);
  }
}

function drawTrackSurface(ctx, track) {
  // Asphalt ribbon.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath(ctx, track.points);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();
  // Edge lines.
  tracePath(ctx, track.points);
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = 3;
  ctx.setLineDash([]);
  ctx.stroke();
  // Inner asphalt edge to frame the ribbon.
  tracePath(ctx, track.points);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = track.halfWidth * 2 - 8;
  ctx.stroke();
  // Centre dashes.
  tracePath(ctx, track.points);
  ctx.strokeStyle = PALETTE.centerLine;
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 26]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs at the named corners: short alternating blocks on both edges.
  for (const corner of CORNERS) {
    const center = Math.floor(corner.at * track.count);
    const span = 16;
    for (let k = -span; k < span; k++) {
      const i = (center + k + track.count) % track.count;
      const p = track.points[i];
      const h = track.heading[i];
      const nx = -Math.sin(h);
      const ny = Math.cos(h);
      ctx.fillStyle = (k & 1) === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
      for (const side of [-1, 1]) {
        ctx.fillRect(
          p[0] + nx * side * (track.halfWidth - 2) - 3,
          p[1] + ny * side * (track.halfWidth - 2) - 3,
          6, 6,
        );
      }
    }
  }
  // Boost pads: cyan chevrons across the asphalt.
  for (const pad of track.pads) {
    for (let i = pad.from; i <= pad.to; i += 14) {
      const idx = i % track.count;
      const p = track.points[idx];
      const h = track.heading[idx];
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(h);
      ctx.fillStyle = (i % 28 < 14) ? PALETTE.boost : PALETTE.boostDark;
      ctx.beginPath();
      ctx.moveTo(-8, -30);
      ctx.lineTo(8, 0);
      ctx.lineTo(-8, 30);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  // Start/finish: checkered strip across the line.
  const p0 = track.points[0];
  const h0 = track.heading[0];
  const nx = -Math.sin(h0);
  const ny = Math.cos(h0);
  const cell = 8;
  for (let r = -6; r < 6; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2e8';
      ctx.fillRect(
        p0[0] + nx * r * cell - Math.cos(h0) * cell * c - 4,
        p0[1] + ny * r * cell - Math.sin(h0) * cell * c - 4,
        cell, cell,
      );
    }
  }
}

function drawCar(ctx, car) {
  const d = car.driver;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels (front pair steers visually).
  ctx.fillStyle = '#101010';
  const steer = car.steerVisual * 0.35;
  for (const [wx, wy, front] of [[12, -10, true], [12, 10, true], [-12, -10, false], [-12, 10, false]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(steer);
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }
  // Body: nose, cockpit, spoiler, number.
  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.roundRect(-19, -9, 38, 18, 6);
  ctx.fill();
  ctx.fillStyle = d.dark;
  ctx.fillRect(-19, -9, 7, 18); // rear spoiler band
  ctx.fillRect(13, -8, 6, 16); // nose band
  ctx.fillStyle = '#14181f';
  ctx.beginPath();
  ctx.roundRect(-4, -6, 12, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#dfe9ff';
  ctx.beginPath();
  ctx.roundRect(0, -4, 6, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(d.number), -8, 0);
  ctx.restore();
  // Boost flame.
  if (car.boosting) {
    ctx.save();
    ctx.translate(car.x - Math.cos(car.angle) * 22, car.y - Math.sin(car.angle) * 22);
    ctx.fillStyle = 'rgba(57,213,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 5 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.kind === 'spark'
      ? `rgba(255, 210, 90, ${a})`
      : `rgba(201, 168, 106, ${a * 0.55})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (pt.kind === 'spark' ? a : 1 + (1 - a) * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(10,10,12,0.4)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife) * 0.8;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, track, cars) {
  const w = 172;
  const h = 96;
  const x0 = FIELD.width - w - 16;
  const y0 = FIELD.height - h - 16;
  ctx.fillStyle = 'rgba(10, 14, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const sx = w / FIELD.width;
  const sy = h / FIELD.height;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.scale(sx, sy);
  ctx.beginPath();
  ctx.moveTo(track.points[0][0], track.points[0][1]);
  for (let i = 1; i < track.points.length; i++) ctx.lineTo(track.points[i][0], track.points[i][1]);
  ctx.closePath();
  ctx.strokeStyle = '#8a8f96';
  ctx.lineWidth = 7;
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('EMBER RIDGE', x0 + 8, y0 + 6);
}

/** Draw the whole racing scene: world, cars, effects and minimap. */
export function drawScene(ctx, world) {
  drawGrass(ctx, world.decor);
  drawTrackSurface(ctx, world.track);
  drawSkids(ctx, world.skids);
  const sorted = [...world.cars].sort((a, b) => a.totalProgress - b.totalProgress);
  for (const car of sorted) drawCar(ctx, car);
  drawParticles(ctx, world.particles);
  drawMinimap(ctx, world.track, world.cars);
}
