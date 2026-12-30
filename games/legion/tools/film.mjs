// Films the lane game for its card on the website: eight seconds out of a round of computers, and a still.
// bun games/legion/tools/film.mjs <folder> [language], after `bun build.mjs --legion`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// The squad, the seed, the wave, the seconds into its fight, and how long: placing aside, only what moves.
const SHOTS = [['drawn', 11, 23, 4, 4], ['rush', 7, 27, 5, 4]];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/legion/film-${lang}.html`);
  // The card is small: only the lanes are filmed, without the lists.
  writeFileSync(file, readFileSync('dist/legion/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`).replace('</head>', '<style>#app{display:block!important;padding:0!important}#top,#side,#dock,#tabs,#tip,#toast,#info,#home,#next{display:none!important}#mid{position:absolute!important;inset:0;border-radius:0!important}</style></head>'));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForFunction(() => window.__legion);
  await page.waitForTimeout(1700);
  const frames = `/tmp/legion-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [squad, seed, wave, into, long] of SHOTS) {
    const at = await page.evaluate(([squad, seed, wave, into]) => {
      const L = window.__legion;
      L.squad = squad; L.size = 4;
      L.start(seed); L.byHand(); L.helper();
      const s = () => L.sim.s;
      while (s().phase !== 'over' && !(s().wave === wave && s().phase === 'fight' && s().since >= into)) L.step(1 / 30);
      for (let i = 0; i < 20; i++) L.tick(1 / 60);
      return [s().phase, s().wave, s().since.toFixed(1), s().players[L.ME].pets.length, s().zones[L.sim.f.zone(L.ME)].filter((b) => b.foe).length];
    }, [squad, seed, wave, into]);
    console.log(lang, at.join(' '));
    for (let i = 0; i < FPS * long; i++) {
      await page.evaluate((dt) => window.__legion.tick(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/legion-${lang}.mp4`);
  run('-i', `${frames}/0030.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/legion-${lang}.webp`);
}));
await browser.close();
