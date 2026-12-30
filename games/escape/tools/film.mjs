// Films the escape for its card on the website: eight seconds out of a round of bots, and a still.
// bun games/escape/tools/film.mjs <folder> [language], after `bun build.mjs --escape`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// Four seconds from above in the second hold, four from behind in the third. A change of the rules
// needs another seed: with `seeds` for a folder this looks for rounds in which the player is still there.
const SEED = 47;
const PARTS = [['above', 1, 0.55], ['behind', 2, 0.5]];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
if (to === 'seeds') {
  const page = await browser.newPage();
  await page.goto(`file://${resolve('dist/escape/index.html')}`);
  await page.waitForFunction(() => window.__escape);
  for (let from = 1; from <= 60; from += 10) console.log((await page.evaluate(([from, parts]) => {
    const Sim = window.__escape.sim.constructor;
    const good = [];
    for (let seed = from; seed < from + 10; seed++) {
      const sim = new Sim(seed, [0], { 0: 'croc' }, undefined, { 0: 300 });
      const p = sim.s.people[0];
      sim.step({ 0: { mx: 0, my: 0, aim: -1.57, ready: true } });
      p.live = false;
      p.gun = 'endless';
      const seen = [];
      for (const [, stage, done] of parts) {
        while (sim.s.phase !== 'over' && (sim.s.stage < stage || sim.s.done < done)) sim.step({});
        for (let i = 0; i < 240; i++) sim.step({});
        if (sim.s.phase === 'over' || !p.human) break;
        seen.push(sim.humans().length, sim.zombies().filter((z) => Math.hypot(z.x - p.x, z.y - p.y) < 260).length, sim.s.bytes.length);
      }
      if (seen.length === 6) good.push(`${seed}: ${seen.join(' ')}`);
    }
    return good;
  }, [from, PARTS])).join('\n'));
  await browser.close();
  process.exit();
}
for (const lang of only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']) {
  const file = resolve(`dist/escape/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/escape/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const frames = `/tmp/escape-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [view, stage, done] of PARTS) {
    const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
    // The clock is turned by hand, and every language gets the same round.
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(`file://${file}`);
    await page.waitForFunction(() => window.__escape);
    const at = await page.evaluate(([seed, view, stage, done]) => {
      const E = window.__escape;
      const dice = Math.random;
      document.getElementById('start').click();
      document.querySelector('#grid button:nth-child(2)').click();
      document.querySelector(`[data-view=${view}]`).click();
      Math.random = () => (seed + 0.5) / 2 ** 31;
      document.getElementById('leave').click();
      Math.random = dice;
      document.getElementById('ready').click();
      while (E.sim.s.prep) E.tick(1 / 60);
      const p = E.sim.s.people[0];
      p.live = false;
      p.gun = 'endless';
      while (E.mode === 'play' && (E.sim.s.stage < stage || E.sim.s.done < done)) { E.sim.step({}); E.art.take(E.sim, E.sim.events); }
      if (E.deep) { E.deep.reset(); E.deep.yaw = p.aim; }
      // The hud and the banner catch up.
      for (let i = 0; i < 60; i++) E.tick(1 / 600);
      document.getElementById('banner').className = '';
      return [E.mode, E.sim.s.stage, E.sim.humans().length, p.human];
    }, [SEED, view, stage, done]);
    console.log(lang, view, at.join(' '));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => {
        const { deep, sim, tick } = window.__escape;
        // Nobody holds the mouse, so the view follows the gun.
        if (deep) { const d = sim.s.people[0].aim - deep.yaw; deep.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * 0.09; }
        tick(dt);
      }, 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
    await page.close();
  }
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '33', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/escape-${lang}.mp4`);
  run('-i', `${frames}/0040.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/escape-${lang}.webp`);
}
await browser.close();
