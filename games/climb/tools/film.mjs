// Films the climb for its card on the website: eight seconds out of two races of the computer, and a still.
// bun games/climb/tools/film.mjs <folder> [language], after `bun build.mjs --climb`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// Who is followed, the seed of the tower, from which second on, and how well it is moved: the crowd low down, then the last floors.
const SHOTS = [['badger', 11, 0.8, 0.62], ['kangaroo', 11, -3, 0.97]];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/climb/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/climb/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForSelector('#heroes button');
  // The hints are for whoever plays. A card is small, so the film is closer than the game and shows only the tower.
  await page.addStyleTag({ content: '#tip,#hold,#ahead,#skip,#hud{display:none!important}#stage{transform:scale(1.44);transform-origin:50% 50%}' });
  const frames = `/tmp/climb-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [hero, seed, from, skill] of SHOTS) {
    console.log(lang, await page.evaluate(([hero, seed, from, skill]) => {
      climb.film();
      const random = Math.random;
      const begin = () => {
        Math.random = () => seed / 2 ** 31;
        climb.race(hero, seed);
        // The one followed is moved by the computer too.
        const { racers } = climb.sim.s;
        racers[0].mind = { ...structuredClone(racers[1].mind), skill, from: -1, way: -1 };
        const step = climb.sim.step.bind(climb.sim);
        climb.sim.step = () => step({});
      };
      begin();
      let t = 0;
      if (from < 0) { while (!climb.sim.s.racers[0].done && t < 12000) { climb.sim.step(); t++; } t += from * 60; begin(); } else t = from * 60 + 180;
      for (let i = 0; i < t - 60; i++) climb.sim.step();
      for (let i = 0; i < 60; i++) climb.frame(1 / 60);
      Math.random = random;
      return `${hero} from ${(t / 60).toFixed(1)} s`;
    }, [hero, seed, from, skill]));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => climb.frame(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/climb-${lang}.mp4`);
  run('-i', `${frames}/0078.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/climb-${lang}.webp`);
}));
await browser.close();
