// Films the bubbles for their card on the website: eight seconds out of two matches of the computer, and a still.
// bun games/bubbles/tools/film.mjs <folder> [language], after `bun build.mjs --bubbles`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
// Who one is, the settings by their place on the title page, and the seed. The four liveliest seconds of the first round are shown.
const SHOTS = [['badger', { modes: 0, maps: 1, skills: 1 }, 21], ['octopus', { modes: 1, maps: 3, skills: 2 }, 34]];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist/bubbles/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist/bubbles/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}"`));
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
  await page.goto(`file://${file}`);
  await page.waitForSelector('#heroes button');
  // A card is small, so the film is closer than the game and shows only the field.
  await page.addStyleTag({ content: '#line,#pause,#skip,#hud,#stats,#tool,#big{display:none!important}#stage{transform:scale(1.5);transform-origin:50% 52%}' });
  const frames = `/tmp/bubbles-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let n = 0;
  for (const [hero, picks, seed] of SHOTS) {
    console.log(lang, await page.evaluate(([hero, picks, seed]) => {
      bubbles.film();
      document.querySelector('#leave').click();
      for (const [id, k] of Object.entries(picks)) document.querySelector(`#${id}`).children[k].click();
      document.querySelector('#levels').children[2].click();
      const begin = () => {
        bubbles.play(seed);
        const { sim } = bubbles, step = sim.step.bind(sim);
        sim.s.people[0].hero = hero;
        // The player is moved by the computer too.
        sim.s.people[0].mind = structuredClone(sim.s.people[1].mind);
        sim.step = () => step({});
        return sim;
      };
      // What happens near the middle counts, that is all one sees.
      let sim = begin();
      const worth = [];
      while (sim.s.round === 1 && sim.s.phase !== 'over' && worth.length < 130 * 60) {
        sim.step();
        worth.push(sim.events.reduce((v, e) => v + ('x' in e && Math.abs(e.x - 7.5) < 5 && Math.abs(e.y - 5.5) < 3.6 ? { send: 2, hung: 4, freed: 5, out: 4, load: 2, skill: 1.5 }[e.e] ?? 0 : 0), 0));
      }
      let best = 0, from = 600;
      for (let i = 600; i + 240 < worth.length; i += 10) { const v = worth.slice(i, i + 240).reduce((a, b) => a + b, 0); if (v > best) { best = v; from = i; } }
      sim = begin();
      for (let i = 0; i < from - 60; i++) sim.step();
      for (let i = 0; i < 60; i++) bubbles.frame(1 / 60);
      return `${hero} from ${(from / 60).toFixed(1)} s, ${best}`;
    }, [hero, picks, seed]));
    for (let i = 0; i < FPS * 4; i++) {
      await page.evaluate((dt) => bubbles.frame(dt), 1 / FPS);
      await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
    }
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/bubbles-${lang}.mp4`);
  run('-i', `${frames}/${process.env.STILL ?? '0170'}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/bubbles-${lang}.webp`);
}));
await browser.close();
