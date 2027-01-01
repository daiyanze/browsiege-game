// Films the siege for its card on the website: eight seconds out of two rounds of a bot, and a still.
// bun games/siege/tools/film.mjs <folder> [language], after `bun build.mjs --siege`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// Level (from 0), wave, seconds into the wave, and the six of the round.
const SHOTS = [
  [4, 12, 43, ['kangaroo', 'flamingo', 'badger', 'peacock', 'armadillo', 'octopus']],
  [8, 13, 12, ['shark', 'llama', 'panda', 'gorilla', 'flamingo', 'otter']],
];
const bots = (await build({ entryPoints: ['games/siege/src/bots.ts'], bundle: true, format: 'iife', globalName: 'Bots', write: false })).outputFiles[0].text;
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/siege/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/siege/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForFunction(() => window.__siege);
  await page.addScriptTag({ content: bots });
  // The page fits the map to the window for the last time after a second and a half. From then on the clock is turned by hand.
  await page.waitForTimeout(1700);
  const frames = `/tmp/siege-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [level, wave, secs, team] of SHOTS) {
    const at = await page.evaluate(([level, wave, secs, team]) => {
      const S = window.__siege;
      S.byHand();
      S.team = team;
      S.start(level);
      const bot = new window.Bots.Bot({ drags: true, maze: 1.2, wants: [...team, ...team], first: 5 });
      window.act = () => { const { s } = S.sim; if (s.phase === 'build') { while (!bot.act(S.sim)); S.sim.call(); } else if (s.tick % 90 === 0) while (!bot.act(S.sim)); };
      const { s } = S.sim;
      while (s.wave < wave && (s.phase === 'build' || s.phase === 'wave')) { window.act(); S.sim.step(); }
      for (let i = 0; i < secs * 30; i++) { window.act(); S.tick(1 / 30); }
      return [s.phase, s.wave, s.lives, s.pets.length];
    }, [level, wave, secs, team]);
    console.log(lang, at.join(' '));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => { window.act(); window.__siege.tick(dt); }, 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/siege-${lang}.mp4`);
  run('-i', `${frames}/0040.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/siege-${lang}.webp`);
}));
await browser.close();
