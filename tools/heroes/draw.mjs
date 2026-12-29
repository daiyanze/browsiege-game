// Turns the drawings in shapes.mjs into the pixel frames under assets/heroes.
//   node tools/heroes/draw.mjs [folder for a contact sheet]
// Needs Playwright, like the tests. The frames are kept in the repository, so a build doesn't.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { HEROES } from './shapes.mjs';

const W = 58;
const H = 68;
const POSES = { 0: { step: 0 }, 1: { step: 1 }, 2: { step: 2 }, hit: { step: 0, act: true } };
// To the left they are the same, mirrored. build.mjs does that.
const VIEWS = { down: 'front', right: 'side', up: 'back' };

const LETTERS = { X: ['#.#', '#.#', '.#.', '#.#', '#.#'], 4: ['#.#', '#.#', '###', '..#', '..#'], 0: ['###', '#.#', '#.#', '#.#', '###'], C: ['###', '#..', '#..', '#..', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], 9: ['###', '#.#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'] };

// HERO=cat,dog draws only these.
const only = process.env.HERO?.split(',');
const jobs = [];
for (const [id, hero] of Object.entries(HEROES)) {
  if (only && !only.includes(id)) continue;
  for (const [dir, view] of Object.entries(VIEWS)) {
    for (const [n, pose] of Object.entries(POSES)) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="680" viewBox="-40 -80 580 680">${hero[view](pose)}</svg>`;
      const marks = (hero.marks?.(pose, view) || []).flatMap(([word, x, y]) => [...word].map((ch, i) => [LETTERS[ch], Math.floor((x + 40) / 10) - 2 * word.length + 1 + i * 4, Math.floor((y + 80) / 10) - 2]));
      jobs.push({ marks, id, name: `${dir}-${n}`, svg, colors: [...new Set(svg.match(/#[0-9a-f]{6}\b/g))] });
    }
  }
}

const browser = await chromium.launch();
const page = await browser.newPage();
const urls = await page.evaluate(async ([jobs, W, H]) => {
  const out = [];
  for (const { svg, colors, marks } of jobs) {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
    await img.decode();
    const big = new OffscreenCanvas(W * 10, H * 10).getContext('2d');
    big.drawImage(img, 0, 0);
    const d = big.getImageData(0, 0, W * 10, H * 10).data;
    const pal = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    // Every pixel takes the colour that covers most of it, so there are no mixed colours.
    const grid = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const votes = new Array(pal.length).fill(0);
        let solid = 0;
        for (let v = 0; v < 10; v++) {
          for (let u = 0; u < 10; u++) {
            const i = ((y * 10 + v) * W * 10 + x * 10 + u) * 4;
            if (d[i + 3] < 128) continue;
            solid++;
            let best = 0;
            let bd = 1e9;
            pal.forEach((p, k) => {
              const e = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2;
              if (e < bd) [bd, best] = [e, k];
            });
            votes[best]++;
          }
        }
        grid.push(solid >= 45 ? colors[votes.indexOf(Math.max(...votes))] : null);
      }
    }
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        c.fillStyle = at(x, y) || (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? '#0b0f1a' : 'transparent');
        c.fillRect(x, y, 1, 1);
      }
    }
    c.fillStyle = '#fffaf2';
    for (const [rows, x, y] of marks) rows.forEach((row, v) => [...row].forEach((dot, u) => dot === '#' && c.fillRect(x + u, y + v, 1, 1)));
    out.push(cv.toDataURL());
  }
  return out;
}, [jobs, W, H]);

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
