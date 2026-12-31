// Films "占线" for its card on the website: eight seconds, half through the eyes and half from above, and a still.
// bun games/busyline/tools/film.mjs <folder> [language], after `bun build.mjs --busyline`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24, SECS = 4, SHOTS = [['eyes', 31], ['above', 25]];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync(to, { recursive: true });
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/busyline/film-${lang}.html`);
  // As on the website, where nothing is measured.
  writeFileSync(file, readFileSync('dist/busyline/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  page.on('pageerror', (e) => { console.error(lang, e.message); process.exitCode = 1; });
  // The clock is turned by hand.
  await page.addInitScript(() => {
    let now = 1000, waiting = [];
    performance.now = () => now;
    window.requestAnimationFrame = (f) => waiting.push(f);
    window.turn = (ms) => { now += ms; const all = waiting; waiting = []; for (const f of all) f(now); };
  });
  await page.goto(`file://${file}`);
  await page.waitForFunction(() => window.busyline?.view, null, { polling: 100 });
  const frames = `/tmp/busyline-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [look, seed] of SHOTS) {
    console.log(lang, look, await page.evaluate(([look, seed, secs]) => {
      const B = window.busyline, len = Math.round(secs * 60);
      // Plays the match once to find the best moment of the player, and once more up to there.
      B.begin(look, seed);
      const seen = [], value = [];
      let kills = 0, close = 0;
      for (let i = 0; i < 24000 && B.sim.s.over === null; i++) {
        B.sim.step(B.bots.think([]));
        const p = B.sim.s.people[0];
        if (i % 6 === 0) close = p.hp <= 0 ? 0 : B.sim.s.people.filter((o) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; return o !== p && o.hp > 0 && d < (look === 'above' ? 9 : 16) && (look === 'above' || (dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / d > 0.8) && B.sim.ground.clear(p.x, B.sim.eye(p), p.z, o.x, o.y + 0.8, o.z); }).reduce((s, o) => s + (o.team ? 1 : 0.4), 0);
        seen.push(p.hp > 0 && p.white <= 0 && p.car < 0); // on foot, and not blinded: a white screen looks broken on a card
        value.push(Math.min(6, close) / 60 + (p.kills - kills) * 3);
        kills = p.kills;
      }
      let best = -1, at = 0;
      for (let i = 1200; i + len < seen.length; i += 10) {
        if (!seen.slice(i - 60, i + len).every(Boolean)) continue;
        const v = value.slice(i, i + len - 20).reduce((a, b) => a + b, 0);
        if (v > best) { best = v; at = i; }
      }
      B.begin(look, seed);
      B.pilot = true;
      for (let i = 0; i < at - 48; i++) B.sim.step(B.bots.think([]));
      for (let i = 0; i < 48; i++) window.turn(1000 / 60);
      return `${at} ${best.toFixed(1)}`;
    }, [look, seed, SECS]));
    for (let i = 0; i < FPS * SECS; i++) {
      await page.evaluate((ms) => window.turn(ms), 1000 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '31', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/busyline-${lang}.mp4`);
  run('-i', `${frames}/0040.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/busyline-${lang}.webp`);
}));
await browser.close();
