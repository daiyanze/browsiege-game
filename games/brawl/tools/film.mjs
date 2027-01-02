// Films the brawl for its card on the website: eight seconds out of two rounds of bots, and a still.
// bun games/brawl/tools/film.mjs <folder> [language], after `bun build.mjs --brawl`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 30;
const SECS = 4;
/** The round, who is in the middle of it, seconds into it, and how close the picture is, or 0 for all of the page. */
const SHOTS = [[1, 'badger', 83, 0], [12, 'shark', 71, 0.86]];
/** The frame for the still. */
const STILL = '0060';
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/brawl/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/brawl/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForSelector('#heroes button');
  await page.addStyleTag({ content: '#help{display:none}' });
  // The sparks are thrown at random. The same ones every time.
  await page.evaluate(() => { brawl.byHand(); let n = 1; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; });
  const frames = `/tmp/brawl-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [seed, hero, secs, close] of SHOTS) {
    await page.evaluate(([seed, hero, secs, close]) => {
      document.querySelector(`#heroes [data-value=${hero}]`).click();
      document.getElementById('start').click();
      const Sim = brawl.sim.constructor;
      const sim = new Sim(seed, [], { 0: hero }, 0.7, 0.7);
      brawl.sim = sim;
      for (let i = 0; i < secs * 60; i++) sim.step();
      const { stage } = brawl;
      stage.phone = !!close;
      stage.fit();
      if (close) { stage.cam.scale = close; stage.css = 1 / close; }
      stage.reset();
      // Long enough for the picture to find the one it follows.
      for (let i = 0; i < 60; i++) brawl.frame(1 / 60);
    }, [seed, hero, secs, close]);
    for (let i = 0; i < FPS * SECS; i++) {
      const jpg = await page.evaluate((dt) => { brawl.frame(dt); return document.getElementById('stage').toDataURL('image/jpeg', 0.92); }, 1 / FPS);
      writeFileSync(`${frames}/${String(n++).padStart(4, '0')}.jpg`, Buffer.from(jpg.split(',')[1], 'base64'));
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '29', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/brawl-${lang}.mp4`);
  run('-i', `${frames}/${STILL}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/brawl-${lang}.webp`);
}));
await browser.close();
