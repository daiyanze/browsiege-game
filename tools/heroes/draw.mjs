// Turns the drawings in shapes.mjs into the pixel frames under assets/heroes.
//   node tools/heroes/draw.mjs [folder for a contact sheet]
// Needs Playwright, like the tests. The frames are kept in the repository, so a build doesn't.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { colorsOf, pixelate, svgOf } from './pixels.mjs';
import { HEROES } from './shapes.mjs';

const POSES = { 0: { step: 0 }, 1: { step: 1 }, 2: { step: 2 }, hit: { step: 0, act: true } };
// To the left they are the same, mirrored. build.mjs does that.
const VIEWS = { down: 'front', right: 'side', up: 'back' };

const LETTERS = { X: ['#.#', '#.#', '.#.', '#.#', '#.#'], 4: ['#.#', '#.#', '###', '..#', '..#'], 0: ['###', '#.#', '#.#', '#.#', '###'], C: ['###', '#..', '#..', '#..', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], 9: ['###', '#.#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'] };

const jobs = [];
for (const [id, hero] of Object.entries(HEROES)) {
  for (const [dir, view] of Object.entries(VIEWS)) {
    for (const [n, pose] of Object.entries(POSES)) {
      const svg = svgOf(hero[view](pose));
      const marks = (hero.marks?.(pose, view) || []).flatMap(([word, x, y]) => [...word].map((ch, i) => [LETTERS[ch], Math.floor((x + 40) / 10) - 2 * word.length + 1 + i * 4, Math.floor((y + 80) / 10) - 2]));
      jobs.push({ marks, id, name: `${dir}-${n}`, svg, colors: colorsOf(svg) });
    }
  }
}

const browser = await chromium.launch();
const page = await browser.newPage();
const urls = await pixelate(page, jobs);

jobs.forEach((j, i) => {
  mkdirSync(`assets/heroes/${j.id}`, { recursive: true });
  writeFileSync(`assets/heroes/${j.id}/${j.name}.png`, Buffer.from(urls[i].split(',')[1], 'base64'));
});
if (process.argv[2]) {
  const badger = Object.keys(VIEWS).flatMap((d) => Object.keys(POSES).map((n) => 'data:image/png;base64,' + readFileSync(`assets/player/${d}-${n}.png`).toString('base64')));
  await page.setViewportSize({ width: 12 * 120, height: (jobs.length / 12 + 1) * 142 });
  await page.setContent(`<body style="margin:0;background:#dfe3ea;font-size:0">${[...badger, ...urls].map((u) => `<img src="${u}" width="116" height="136" style="image-rendering:pixelated;margin:2px">`).join('')}`);
  await page.screenshot({ path: `${process.argv[2]}/heroes.png` });
}
await browser.close();
console.log(jobs.length, 'frames');
