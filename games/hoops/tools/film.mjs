// Films the basketball for its card on the website: eight seconds out of two games of the computer, and a still.
// bun games/hoops/tools/film.mjs <folder> [language], after `bun build.mjs --hoops`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// Who plays, what must happen, and how many seconds of the clip come before it.
const SHOTS = [['gorilla', 'dunk', 2.6], ['penguin', 'three', 2.7]];
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/hoops/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/hoops/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForSelector('#heroes button');
  // The hints are for whoever plays. A card is small, so the film is closer than the game.
  await page.addStyleTag({ content: '#tip,#keys,#hold{display:none!important}#stage{transform:scale(1.35);transform-origin:50% 0}' });
  const frames = `/tmp/hoops-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [hero, what, lead] of SHOTS) {
    const at = await page.evaluate(([hero, what, lead]) => {
      hoops.film();
      const begin = (seed) => { Math.random = () => seed / 2 ** 31; document.querySelector(`#heroes [data-value=${hero}]`).click(); document.querySelector('#start').click(); };
      const random = Math.random;
      for (let seed = 1; seed < 60; seed++) {
        begin(seed);
        const { sim } = hoops;
        let quiet = 0;
        for (let t = 1; t < 9000; t++) {
          sim.step();
          const hit = sim.events.find((e) => e.e === 'score' && e.id === hoops.me && (what === 'three' ? e.pts === 3 : e.kind === what));
          // Long enough after the last whistle that the clip shows a whole attack, with something before it.
          if (!hit || t - quiet < lead * 50) { if (sim.s.phase !== 'live') quiet = t; continue; }
          begin(seed);
          for (let i = 0; i < t - Math.round(lead * 50) - 30; i++) hoops.sim.step();
          for (let i = 0; i < 30; i++) hoops.frame(1 / 50);
          Math.random = random;
          return `seed ${seed} tick ${t}`;
        }
      }
      throw new Error(`no ${what}`);
    }, [hero, what, lead]);
    console.log(lang, what, at);
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => hoops.frame(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/hoops-${lang}.mp4`);
  run('-i', `${frames}/0059.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/hoops-${lang}.webp`);
}));
await browser.close();
