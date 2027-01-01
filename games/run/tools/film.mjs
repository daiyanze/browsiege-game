// Films the shooter for its card on the website: eight seconds out of two rounds of a bot, and a still.
// bun games/run/tools/film.mjs <folder> [language], after `bun build.mjs --run`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
/** Hero, seconds of film, and from when on: how far along the level, or how long the printer has been at something. */
const SHOTS = [
  ['fox', 3, { x: 2850 }],
  ['kangaroo', 2, { x: 5600 }],
  ['gorilla', 3, { boss: 'planes', t: 0.6 }],
];
/** The picture that stands for the film. */
const STILL = 2;
const bot = (await build({ stdin: { contents: "export * from './games/run/src/bot'", resolveDir: '.' }, bundle: true, format: 'iife', globalName: 'Bots', write: false })).outputFiles[0].text;
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/run/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/run/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`).replace('</style>', '#help{display:none!important}</style>'));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForSelector('#title:not([hidden])');
  await page.addScriptTag({ content: bot });
  const frames = `/tmp/run-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [hero, secs, when] of SHOTS) {
    const at = await page.evaluate(([hero, when]) => {
      // The same luck in every language.
      let seed = 11;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      document.querySelector(`#heroes [data-value=${hero}]`).click();
      document.querySelector('#levels button').click();
      const player = new window.Bots.Bot(window.Bots.GOOD, 3);
      run.byHand((sim) => player.think(sim));
      run.start();
      const there = (s) => (when.x ? s.p.x >= when.x : s.boss.doing === when.boss && s.boss.t > when.t);
      while (!there(run.sim.s) && run.sim.s.tick < 24000 && run.mode === 'play') run.turn(1 / 30);
      const { s } = run.sim;
      return [run.mode, s.tick, Math.round(s.p.x), s.p.hearts, s.p.gun, s.p.car, s.boss.hp];
    }, [hero, when]);
    console.log(lang, at.join(' '));
    for (let i = 0; i < FPS * secs; i++) {
      await page.evaluate((dt) => run.turn(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
    await page.evaluate(() => document.querySelector('#other').click());
  }
  await page.close();
  rmSync(file);
  const ffmpeg = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  ffmpeg('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/run-${lang}.mp4`);
  ffmpeg('-i', `${frames}/${String(STILL).padStart(4, '0')}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/run-${lang}.webp`);
}));
await browser.close();
