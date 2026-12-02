// Local play-test + screenshot tool for DUSTLINE GP.
// Serves game/ with serve.ts on :8080, drives it in headless Chromium via
// playwright-core, plays a full race for real (real keys, an autopilot that
// steers by reading the live game state), then takes the four deterministic
// screenshots from shots.json.
//
// Usage: node tools/playtest.mjs [--shots-only]
// playwright-core lives in ~/workspace/makefun/shot-tool/node_modules.
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/makefun/shot-tool/package.json');
const { chromium } = require('playwright-core');
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname;
const shots = JSON.parse(readFileSync(`${ROOT}/shots.json`, 'utf8'));
const shotsOnly = process.argv.includes('--shots-only');
const exe = process.env.CHROME_PATH
  ?? '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const failures = [];
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures.push(name);
}

const server = spawn('node', ['serve.ts', '--port', '8080'], { cwd: ROOT, stdio: 'pipe' });
await new Promise((resolve) => setTimeout(resolve, 1200));

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));

  if (!shotsOnly) {
    await page.goto('http://localhost:8080/', { waitUntil: 'load' });
    await page.waitForTimeout(900);
    let state = await page.evaluate(() => ({
      screen: window.__dustline.screen,
      cars: window.__dustline.cars.length,
    }));
    check('title screen shows', state.screen === 'title' && state.cars === 4, JSON.stringify(state));

    // Start the race: Enter, then the 3-2-1-GO countdown.
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1000);
    state = await page.evaluate(() => ({ screen: window.__dustline.screen }));
    check('Enter starts countdown', state.screen === 'countdown', JSON.stringify(state));
    await page.waitForTimeout(2600);
    state = await page.evaluate(() => ({ screen: window.__dustline.screen }));
    check('countdown reaches race', state.screen === 'race', JSON.stringify(state));

    // Autopilot: hold throttle, steer toward a point ahead on the track,
    // brake when the turn is sharp. Real keys, real physics.
    await page.keyboard.down('ArrowUp');
    const deadline = Date.now() + 150000;
    let lastLap = 1;
    let sawLap2 = false;
    let sawLap3 = false;
    let finished = false;
    while (Date.now() < deadline) {
      const s = await page.evaluate(() => {
        const g = window.__dustline;
        const p = g.player;
        const t = g.track;
        const ahead = (p.nearIndex + 26) % t.count;
        const tx = t.points[ahead][0];
        const ty = t.points[ahead][1];
        const want = Math.atan2(ty - p.y, tx - p.x);
        let diff = want - p.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return {
          screen: g.screen, lap: p.lap, speed: Math.abs(p.speed),
          diff, raceTime: g.raceTime, nextGate: p.nextGate,
          lapTimes: p.lapTimes, finished: p.finished,
        };
      });
      if (s.screen === 'results') { finished = true; break; }
      if (s.lap === 2) sawLap2 = true;
      if (s.lap === 3) sawLap3 = true;
      if (s.lap > lastLap) {
        console.log(`  lap ${s.lap} at ${s.raceTime.toFixed(1)}s, lap times: ${s.lapTimes.map((x) => x.toFixed(2)).join(', ')}`);
        lastLap = s.lap;
      }
      // Steering: release both, then press the side we need.
      await page.keyboard.up('ArrowLeft');
      await page.keyboard.up('ArrowRight');
      await page.keyboard.up('ArrowDown');
      const needBrake = Math.abs(s.diff) > 0.7 && s.speed > 180;
      if (needBrake) await page.keyboard.down('ArrowDown');
      if (s.diff < -0.06) await page.keyboard.down('ArrowLeft');
      else if (s.diff > 0.06) await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(120);
    }
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowDown');
    state = await page.evaluate(() => {
      const g = window.__dustline;
      return {
        screen: g.screen, lap: g.player.lap, raceTime: g.raceTime,
        lapTimes: g.player.lapTimes, finished: g.player.finished,
      };
    });
    console.log('  end of autopilot:', JSON.stringify(state));
    check('lap 2 reached', sawLap2, `sawLap2=${sawLap2}`);
    check('lap 3 reached', sawLap3, `sawLap3=${sawLap3}`);
    check('race finishes with results screen', finished && state.screen === 'results', JSON.stringify(state));
    check('three lap times recorded', state.lapTimes.length === 3, `lapTimes=${state.lapTimes.length}`);

    // R restarts instantly from the results screen.
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(400);
    state = await page.evaluate(() => ({ screen: window.__dustline.screen }));
    check('R restarts from results', state.screen === 'countdown', JSON.stringify(state));
    await page.waitForTimeout(3000);
    state = await page.evaluate(() => ({ screen: window.__dustline.screen }));
    check('restarted race runs', state.screen === 'race', JSON.stringify(state));

    // P pauses and resumes.
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(300);
    state = await page.evaluate(() => ({ screen: window.__dustline.screen }));
    check('P pauses', state.screen === 'paused', JSON.stringify(state));
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(300);
    state = await page.evaluate(() => ({ screen: window.__dustline.screen }));
    check('P resumes', state.screen === 'race', JSON.stringify(state));
  }

  // --- Deterministic screenshots from shots.json. ---
  for (const shot of shots) {
    await page.goto(`http://localhost:8080/${shot.query}`, { waitUntil: 'load' });
    await page.waitForTimeout(1400);
    const path = `${ROOT}/screenshots/${shot.name}`;
    await page.screenshot({ path, type: 'jpeg', quality: 82 });
    const bytes = statSync(path).size;
    console.log(`  shot ${shot.name}: ${bytes} bytes`);
    check(`screenshot ${shot.name} under 256 KiB`, bytes <= 262144, `${bytes} bytes`);
  }
  check('zero console/page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  server.kill();
}

if (failures.length > 0) {
  console.log(`\n${failures.length} FAILURES: ${failures.join(', ')}`);
  process.exit(1);
}
console.log('\nAll play-test checks passed.');
