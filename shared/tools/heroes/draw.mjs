// Turns the drawings in shapes.mjs into the pixel frames under shared/assets/heroes.
//   bun shared/tools/heroes/draw.mjs [folder for a contact sheet] [--moves | --fight]
// Needs Playwright, like the tests. The frames are kept in the repository, so a build doesn't.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { colorsOf, pixelate, svgOf } from './pixels.mjs';
import { HEROES } from './shapes.mjs';
import { moves } from './moves.mjs';
import { build } from 'esbuild';
import { FIGHT, fights } from './fight.mjs';
import { ring } from './ring.mjs';

// `--moves` draws only the extra poses for the side-scrolling games, and leaves the rest alone.
const MOVES_ONLY = process.argv.includes('--moves');
// `--fight` draws the blows of "Close All", which are larger.
const FIGHTS_ONLY = process.argv.includes('--fight');
const SHEET = process.argv.slice(2).find((a) => !a.startsWith('--'));

const POSES = { 0: { step: 0 }, 1: { step: 1 }, 2: { step: 2 }, hit: { step: 0, act: true } };
// To the left they are the same, mirrored. build.mjs does that.
const VIEWS = { down: 'front', right: 'side', up: 'back' };

const LETTERS = { X: ['#.#', '#.#', '.#.', '#.#', '#.#'], 4: ['#.#', '#.#', '###', '..#', '..#'], 0: ['###', '#.#', '#.#', '#.#', '###'], C: ['###', '#..', '#..', '#..', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], 9: ['###', '#.#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'] };

// HERO=cat,dog draws only these.
const only = process.env.HERO?.split(',');
/** The pictures that the moves of "End Task" ask for. */
async function others() {
  const { outputFiles } = await build({ stdin: { contents: "export { FIRST_SIX } from './games/fighter/src/data'; export { PICS } from './games/fighter/src/kits';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { FIRST_SIX, PICS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  return ring(Object.fromEntries(Object.entries(PICS).filter(([id]) => !only || only.includes(id))), FIRST_SIX);
}
const jobs = MOVES_ONLY ? moves() : FIGHTS_ONLY ? [...fights(), ...(await others())].filter((j) => !only || only.includes(j.id)) : [];
if (!MOVES_ONLY && !FIGHTS_ONLY) for (const [id, hero] of Object.entries(HEROES)) {
  if (only && !only.includes(id)) continue;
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
const urls = await (FIGHTS_ONLY ? pixelate(page, jobs, FIGHT.W, FIGHT.H) : pixelate(page, jobs));

jobs.forEach((j, i) => {
  const dir = j.id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${j.id}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${j.name}.png`, Buffer.from(urls[i].split(',')[1], 'base64'));
});
if (SHEET && FIGHTS_ONLY) {
  const COLS = 9;
  const seen = jobs.map((j, i) => [j, urls[i]]).filter(([j]) => !j.name.endsWith('-left'));
  await page.setViewportSize({ width: COLS * 212, height: Math.ceil(seen.length / COLS) * 182 });
  await page.setContent(`<body style="margin:0;background:#20264d;font:14px sans-serif;color:#fff;line-height:0">${seen.map(([j, u]) => `<div style="display:inline-block;width:210px;margin:1px;position:relative;background:#2b3266"><b style="position:absolute;left:4px;top:12px">${j.id} ${j.name.slice(6)}</b><img src="${u}" width="210" height="180" style="image-rendering:pixelated;object-fit:contain"></div>`).join('')}`);
  await page.screenshot({ path: `${SHEET}/fight.png` });
} else if (SHEET) {
  const badger = MOVES_ONLY ? [] : Object.keys(VIEWS).flatMap((d) => Object.keys(POSES).map((n) => 'data:image/png;base64,' + readFileSync(`shared/assets/player/${d}-${n}.png`).toString('base64')));
  await page.setViewportSize({ width: 12 * 120, height: Math.ceil((jobs.length + (MOVES_ONLY ? 0 : 12)) / 12) * 142 });
  await page.setContent(`<body style="margin:0;background:#dfe3ea;font-size:0">${[...badger, ...urls].map((u) => `<img src="${u}" width="116" height="136" style="image-rendering:pixelated;margin:2px">`).join('')}`);
  await page.screenshot({ path: `${SHEET}/${MOVES_ONLY ? 'moves' : 'heroes'}.png` });
}
await browser.close();
console.log(jobs.length, 'frames');
