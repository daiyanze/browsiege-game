// Films the escape for its card on the website: eight seconds out of a round of bots, and a still.
// node tools/escape/film.mjs <folder> [language], after `node build.mjs --escape`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
const browser = await chromium.launch();
for (const lang of only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']) {
  const file = resolve(`dist-escape/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist-escape/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  // The clock is turned by hand, and every language gets the same round.
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(`file://${file}`);
  await page.waitForFunction(() => window.__escape);
  await page.evaluate(() => {
    const dice = Math.random;
    document.getElementById('start').click();
    document.querySelector('#grid button:nth-child(2)').click();
    Math.random = () => 0.0714;
    document.getElementById('leave').click();
    document.getElementById('ready').click();
    Math.random = dice;
    window.__escape.sim.s.people[0].live = false;
  });
  const frames = `/tmp/escape-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [stage, done] of [[1, 0.62], [2, 0.86]]) {
    const at = await page.evaluate(([stage, done]) => {
      const E = window.__escape;
      while (E.mode === 'play' && (E.sim.s.stage < stage || E.sim.s.done < done)) E.tick(1 / 20);
      return [E.mode, E.sim.s.stage, E.sim.humans().length, E.sim.s.people[0].human];
    }, [stage, done]);
    console.log(lang, at.join(' '));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => window.__escape.tick(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/escape-${lang}.mp4`);
  run('-i', `${frames}/0040.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/escape-${lang}.webp`);
}
await browser.close();
