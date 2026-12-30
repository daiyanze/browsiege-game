// Films the fights for their card on the website: eight seconds out of two bouts of the computer, and a still.
// bun games/fighter/tools/film.mjs <folder> [language], after `bun build.mjs --fighter`. Needs ffmpeg.
import { build } from 'esbuild';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// Their order on the page.
const out = `${tmpdir()}/fighter-names.mjs`;
await build({ entryPoints: ['games/fighter/src/data.ts'], bundle: true, format: 'esm', outfile: out });
const { HEROES } = await import(pathToFileURL(out).href);
// The own team and the seed, which also picks the other team. The four liveliest seconds of the bout are shown,
// with `true` only out of the time in which the first of the team fights.
const SHOTS = [[['badger', 'fox', 'gorilla'], +(process.env.SEED1 ?? 8), true], [['kangaroo', 'penguin', 'lion'], +(process.env.SEED2 ?? 34)]];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/fighter/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/fighter/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  const frames = `/tmp/fighter-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [team, seed, first] of SHOTS) {
    await page.goto(`file://${file}`);
    await page.waitForSelector('#heroes button');
    // A card is small, so the film is closer than the game.
    await page.addStyleTag({ content: '#stage{transform:scale(1.3);transform-origin:50% 88%}#pause,#pad,#say,#log,.note{display:none!important}' });
    console.log(lang, await page.evaluate(async ([team, seed, first, order]) => {
      for (const b of document.querySelectorAll('#heroes [aria-pressed=true]')) b.click();
      for (const id of team) document.querySelector(`#heroes button:nth-child(${order.indexOf(id) + 1})`).click();
      document.querySelector('#levels').children[2].click();
      const begin = async () => {
        await fighter.begin(seed);
        fighter.stop();
        // The player is moved by the computer too.
        for (const t of fighter.sim.s.teams) t.human = false;
        return fighter.sim;
      };
      let sim = await begin();
      const worth = [], nobody = { x: 0, y: 0 };
      while (sim.s.phase !== 'over' && worth.length < 600 * 60) {
        sim.step([nobody, nobody]);
        worth.push(sim.events.reduce((v, e) => v + ({ hit: e.level >= 3 ? 3 : 1, super: 6, finish: 14, through: 12, ex: 3, shot: 1.5, grab: 2, ko: 5 }[e.e] ?? 0), sim.s.phase === 'fight' && (!first || !sim.s.teams[0].at) ? 0 : -0.5));
      }
      let best = -1e9, from = 0;
      for (let i = 60; i + 240 < worth.length; i += 10) { const v = worth.slice(i, i + 240).reduce((a, b) => a + b, 0); if (v > best) { best = v; from = i; } }
      sim = await begin();
      for (let i = 0; i < from - 60; i++) fighter.tick();
      for (let i = 0; i < 60; i++) fighter.frame(1 / 60);
      return `${sim.s.teams.map((t) => t.heroes.join(' ')).join(' against ')}, from ${(from / 60).toFixed(1)} s, ${best}`;
    }, [team, seed, first, [...HEROES]]));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => fighter.frame(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/fighter-${lang}.mp4`);
  run('-i', `${frames}/${process.env.STILL ?? '0168'}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/fighter-${lang}.webp`);
}));
await browser.close();
