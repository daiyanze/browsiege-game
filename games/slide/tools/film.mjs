// Films the lane shooter for its card on the website and in the hall: eight seconds out of three rounds of the computer, and a still.
// bun games/slide/tools/film.mjs <folder> [language], after `bun build.mjs --slide`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2), FPS = 24;
/** Who runs with whom and with what, in which part of the way, how far into it, and for how many seconds. The last part is the boss. */
const SHOTS = [
  { hero: 'fox', part: 0, into: 8, secs: 2.4, arms: ['dart'], team: [] },
  { hero: 'croc', part: 2, into: 47, secs: 3, arms: ['scrollSaw', 'firewall'], team: ['duck', 'panda', 'rabbit'] },
  { hero: 'duck', part: 5, into: 3.4, secs: 2.6, arms: ['massMail', 'rocket'], team: ['fox', 'lion', 'penguin', 'owl'] },
];
mkdirSync(to, { recursive: true });
const { outputFiles } = await build({ stdin: { contents: "export { Bot, GOOD } from './games/slide/src/bot'; export { PART, PARTS } from './games/slide/src/data';", resolveDir: '.', loader: 'ts' }, bundle: true, write: false, format: 'iife', globalName: 'botlib' });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/slide/film-${lang}.html`), frames = `/tmp/slide-film-${lang}`;
  writeFileSync(file, readFileSync('dist/slide/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  page.on('pageerror', (e) => { console.error(lang, e.message); process.exitCode = 1; });
  await page.goto(`file://${file}`);
  await page.waitForSelector('#title:not([hidden])');
  await page.evaluate(`${outputFiles[0].text};globalThis.botlib = botlib`);
  // The panels are for whoever plays. A card is small, so the film is closer than the game.
  await page.addStyleTag({ content: '#hud,#help,#pause,#slider,#hurt,.coin-drops{display:none!important}#stage{transform:scale(var(--near,1.35));transform-origin:50% var(--at,62%)}' });
  rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [i, shot] of SHOTS.entries()) {
    await page.evaluate(([shot, i]) => {
      const { Bot, GOOD, PART, PARTS } = botlib, random = Math.random;
      let s0 = 11 + i; Math.random = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };
      slide.start();
      document.querySelector(`[data-value=${shot.hero}]`)?.click(); slide.start();
      const { sim } = slide, { s } = sim, bot = new Bot(GOOD, 5 + i), first = s.team[0];
      slide.byHand((q) => { q.s.hp = Math.max(q.s.hp, 80); return bot.think(q); });
      s.arms = shot.arms.map((gun) => ({ gun, lv: Math.min(5, 1 + shot.part), cd: 0, n: 0 }));
      for (const hero of shot.team) s.team.push({ ...first, hero, lv: 1 + (s.team.length % 4) });
      first.lv = 1 + Math.min(4, shot.part); s.walls = shot.part;
      const boss = shot.part === PARTS;
      s.part = Math.min(shot.part, PARTS - 1);
      s.at = s.was = boss ? PART * PARTS - 0.1 : PART * shot.part + shot.into - 4;
      s.things = s.things.filter((t) => t.y > s.at + 4); s.finds = s.finds.filter((f) => f.y > s.at);
      for (const m of s.team) m.y = m.oy = s.at - 1;
      if (boss) { for (let k = 0; k < 40 && s.phase !== 'pick'; k++) sim.step({ mx: 0, to: null, pick: -1 }); sim.step({ mx: 0, to: null, pick: 0 }); }
      for (let k = 0; k < (boss ? shot.into * 60 : 110); k++) sim.step(bot.think(sim));
      for (let k = 0; k < 50; k++) slide.turn(1 / 60);
      // The boss stands high up.
      if (boss) { document.body.style.setProperty('--near', '1.16'); document.body.style.setProperty('--at', '14%'); }
      Math.random = random;
    }, [shot, i]);
    for (let k = 0; k < Math.round(FPS * shot.secs); k++) {
      await page.evaluate((k) => slide.turn(k % 2 ? 3 / 60 : 2 / 60), k);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
    }
  }
  await page.close(); rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/slide-${lang}.mp4`);
  run('-i', `${frames}/0110.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/slide-${lang}.webp`);
}));
await browser.close();
