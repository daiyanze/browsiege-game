// Films the combo game for its card on the website: eight seconds out of two rounds of bots, and a still.
// bun games/combo/tools/film.mjs <folder> [language], after `bun build.mjs --combo`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// The seed of a run of ten, and the step to film from: a busy wave of level 9, and the last boss.
// Any change to the rules or the numbers makes other rounds of these, and then new ones have to be found.
const SHOTS = [[6, 23970], [10, 31290]];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/combo/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/combo/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForFunction(() => window.__combo);
  // The page is measured for the last time after a second and a half. From then on the clock is turned by hand.
  await page.waitForTimeout(1700);
  const frames = `/tmp/combo-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [seed, from] of SHOTS) {
    const at = await page.evaluate(([seed, from]) => {
      const C = window.__combo;
      C.stop();
      const sim = new C.sim.constructor(seed, [], { 0: 'badger' }, undefined, 10);
      while (sim.s.tick < from - 60 && sim.s.phase !== 'won' && sim.s.phase !== 'lost') sim.step({});
      C.sim = sim;
      C.begin();
      C.banner('', '', '', 0.01, 99);
      for (let i = 0; i < 60; i++) C.tick(1 / 60);
      return [sim.s.phase, sim.s.stage, sim.s.foes.length, sim.s.people.map((p) => Math.round(p.hp)).join('/')];
    }, [seed, from]);
    console.log(lang, at.join(' '));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => window.__combo.tick(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/combo-${lang}.mp4`);
  run('-i', `${frames}/0176.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/combo-${lang}.webp`);
}));
await browser.close();
