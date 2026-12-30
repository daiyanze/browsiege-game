// Films the side-scroller for its card on the website: eight seconds out of two rounds the computer plays, and a still.
// bun games/closeall/tools/film.mjs <folder> [language], after `bun build.mjs --closeall`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// Seed, hero (from 0), stretch (from 0), seconds after it closed.
const SHOTS = [[1000, 0, 2, 14], [1077, 1, 4, 14]];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/closeall/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/closeall/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForFunction(() => window.closeall);
  // The bars and the numbers change at once, because here a second is much longer than a second.
  await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}#hold,#say{display:none!important}' });
  const frames = `/tmp/closeall-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [seed, hero, stretch, secs] of SHOTS) {
    await page.evaluate(() => { document.getElementById('title').hidden = false; });
    await page.click(`#heroes button:nth-child(${hero + 1})`);
    console.log(lang, await page.evaluate(([seed, stretch, secs]) => {
      const C = window.closeall;
      C.begin(seed);
      C.stop();
      Object.assign(C.sim.me, { human: false });
      Object.assign(C.sim.me.mind, { skill: 0.9, leads: true });
      while (!(C.sim.s.at === stretch && C.sim.s.locked) && C.mode === 'play') C.tick();
      // The last seconds are drawn, so that the camera has arrived.
      for (let i = 0; i < secs * 60 - 120; i++) C.tick();
      for (let i = 0; i < 60; i++) C.frame(1 / 30);
      return `${C.mode} at ${C.sim.s.at}, ${C.sim.foes().length} foes`;
    }, [seed, stretch, secs]));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => window.closeall.frame(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/closeall-${lang}.mp4`);
  run('-i', `${frames}/0188.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/closeall-${lang}.webp`);
}));
await browser.close();
