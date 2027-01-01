// Films the shooter for its card on the website: four seconds with one's own eyes, four from above, and a still.
// bun games/unpack/tools/film.mjs <folder> [language], after `bun build.mjs --unpack`. Needs ffmpeg.
// The computer plays every person, you too, and a match with the same seed always goes the same way:
// after a change to the rules or the bots the moments in SHOTS have to be looked for again.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24, SECS = 4;
// View, map, people in a team, seed, and the step of the match at which it begins.
const SHOTS = [
  ['eyes', 'bistro', 5, 13, 4790],
  ['above', 'bistro', 10, 6, 13875],
];
const STILL = 60;
mkdirSync(to, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/unpack/film-${lang}.html`);
  // With a list of games to go back to the page shows no frame rate.
  writeFileSync(file, readFileSync('dist/unpack/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="#"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  page.on('pageerror', (e) => { console.error(lang, e.message); process.exitCode = 1; });
  await page.goto(`file://${file}`);
  await page.waitForSelector('#cast button', { state: 'attached' });
  const frames = `/tmp/unpack-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [look, map, size, seed, from] of SHOTS) {
    await page.evaluate(([look, map, size, seed, from]) => {
      for (const b of [`#maps [data-value=${map}]`, `#set-size [data-value="${size}"]`, `#set-side [data-value=${seed % 2 ? 'raid' : 'guard'}]`]) document.querySelector(b).click();
      window.unpack.begin(look, seed);
      window.unpack.film(from - 240);
      for (let i = 0; i < 40; i++) window.unpack.tick(0.1);
    }, [look, map, size, seed, from]);
    for (let i = 0; i < FPS * SECS; i++) {
      await page.evaluate((dt) => window.unpack.tick(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/unpack-${lang}.mp4`);
  run('-i', `${frames}/${String(STILL).padStart(4, '0')}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/unpack-${lang}.webp`);
}));
await browser.close();
