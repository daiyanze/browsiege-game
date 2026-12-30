// Films the patiences for their card on the website: eight seconds of three games, and a still.
// bun games/patience/tools/film.mjs <folder> [language], after `bun build.mjs --patience`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
const STILL = '0050';
/** Game, mode, deal, how many moves are done before the film, frames, frames between two moves. */
const SCENES = [['klondike', 0, 11, 60, 64, 8], ['peaks', 0, 11, 12, 58, 7], ['spider', 0, 11, 'suit', 70, 9]];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/patience/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/patience/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
  const page = await browser.newPage({ viewport: { width: 952, height: 574 }, deviceScaleFactor: 8 / 7 });
  // Time in the page goes on by one frame per picture: its timers and everything that is on its way.
  await page.addInitScript(() => {
    let now = 0, id = 1; const due = new Map();
    window.setTimeout = (f, ms = 0) => { due.set(++id, [now + ms, f]); return id; };
    window.clearTimeout = (i) => due.delete(i);
    window.tick = (ms) => {
      now += ms;
      for (const [i, [t, f]] of [...due].sort((a, b) => a[1][0] - b[1][0])) if (t <= now) { due.delete(i); f(); }
      for (const a of document.getAnimations()) { if (a.playState === 'running') a.pause(); a.currentTime = Number(a.currentTime ?? 0) + ms; if (a.currentTime >= a.effect.getComputedTiming().endTime) a.finish(); }
    };
  });
  await page.goto(`file://${file}`);
  await page.addStyleTag({ content: '#foot{display:none!important}#steps,#time,#pause{visibility:hidden}' });
  const frames = `/tmp/patience-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [id, mode, no, skip, long, pace] of SCENES) {
    // Once to the end by hints, to know the way.
    await page.evaluate(([id, mode, no]) => { patience.choose(id); patience.begin(no, mode); }, [id, mode, no]);
    for (let i = 0; i < 1500 && !await page.evaluate(() => patience.game.won(patience.s)); i++) { await page.evaluate(() => patience.hint()); await page.waitForFunction(() => !patience.busy); }
    if (!await page.evaluate(() => patience.game.won(patience.s))) throw new Error(`${id} ${no} is not in the pool`);
    await page.evaluate(([id, mode, no, skip]) => {
      const p = patience, way = p.steps.slice();
      p.choose(id); p.begin(no, mode);
      let done = skip;
      // A few moves before the second suit goes away.
      if (skip === 'suit') { let i = 0; for (; !p.s.p[12].length; i++) p.move(way[i].slice(0, 3)); done = i - 6; p.begin(no, mode); }
      for (let i = 0; i < done; i++) p.move(way[i].slice(0, 3));
      window.way = way.slice(done);
      for (let i = 0; i < 100; i++) tick(50);
    }, [id, mode, no, skip]);
    for (let f = 0; f < long; f++) {
      await page.evaluate(([move, ms]) => { if (move && window.way.length > 3) patience.move(window.way.shift().slice(0, 3)); void document.body.offsetWidth; tick(ms); }, [f >= 6 && (f - 6) % pace === 0 && f < long - 6, 1000 / FPS]);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/patience-${lang}.mp4`);
  run('-i', `${frames}/${STILL}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/patience-${lang}.webp`);
}));
await browser.close();
