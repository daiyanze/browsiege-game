// Films the football for its card on the website: a goal the computer scores for blue, then the replay of it. Eight seconds, and a still.
// bun games/football/tools/film.mjs <folder> [language], after `bun build.mjs --football`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// A match with a good goal in it, and the step it falls in. When a rule or a number changes this has to be looked for again:
// the film stops with an error if there is no goal then.
const SEED = 4;
const GOAL = 1923;
const browser = await chromium.launch();
mkdirSync(to, { recursive: true });
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/football/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/football/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`).replace('</style>', '#help{display:none!important}</style>'));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForFunction(() => window.football?.mode === 'title');
  await page.evaluate(([seed, goal]) => {
    const f = window.football;
    f.loop.stop();
    const luck = Math.random;
    Math.random = () => seed / 2 ** 31;
    document.getElementById('start').click();
    Math.random = luck;
    f.loop.stop();
    f.film(goal - 290, 0, null);
    f.cut();
    // What was written long ago is gone by now.
    f.film(0, 9, null);
  }, [SEED, GOAL]);
  const frames = `/tmp/football-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  const shoot = () => page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
  for (let i = 0; i < FPS * 6; i++) { await page.evaluate(([n, dt]) => window.football.film(n, dt, null), [i % 2 ? 3 : 2, 1 / FPS]); await shoot(); }
  if ((await page.evaluate(() => window.football.sim.s.phase)) !== 'goal') throw new Error('no goal in the film');
  await page.evaluate(() => { const f = window.football; window.again = f.reel.slice(-105); f.cut(); });
  for (let i = 0; i < FPS * 2; i++) { await page.evaluate(([at, dt]) => window.football.film(0, dt, window.again, at), [i * 1.5, 1 / FPS]); await shoot(); }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '31', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/football-${lang}.mp4`);
  run('-i', `${frames}/0126.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/football-${lang}.webp`);
}));
await browser.close();
