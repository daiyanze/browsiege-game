// Draws the frames only the football match needs, from the same figures as the heroes: swinging the leg
// back, hitting the ball (seen from the side, the front and the back) and sliding. Whoever carries
// something in the other games leaves it at home, and so gets frames for standing and walking too.
//   bun games/football/tools/draw.mjs [folder for a contact sheet]
// Needs Playwright, like shared/tools/heroes/draw.mjs, and turns the drawings into pixels the same way.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { G } from '../../../shared/tools/heroes/lib.mjs';
import { build } from 'esbuild';

const { outputFiles } = await build({ entryPoints: ['games/football/src/data.ts'], bundle: true, format: 'esm', write: false });
const { SKILLS } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
/** What each of them carries, by its name inside the drawing. Boxing gloves become paws. */
const LEFT_AT_HOME = {
  gorilla: ['key'], croc: ['brush'], elephant: ['nozzle'], beaver: ['saw'], raccoon: ['bin'], shark: ['board', 'float'], penguin: ['cross'], kangaroo: ['glove'], frog: ['link'],
  panda: ['knob'], pig: ['card', 'coin'], lion: ['pin'], llama: ['say'], fox: ['rod'], octopus: ['tab'], rabbit: ['spin'], squirrel: ['acorn'],
};
const bare = { name: 'bare', setup(b) {
  b.onLoad({ filter: /tools\/heroes\/.*\.mjs$/ }, ({ path }) => {
    let code = readFileSync(path, 'utf8');
    for (const [id, props] of Object.entries(LEFT_AT_HOME)) {
      const from = code.indexOf(`const ${id} = (() => {`);
      if (from < 0) continue;
      const to = code.indexOf('\n})();', from);
      let hero = code.slice(from, to);
      for (const name of props) {
        const was = new RegExp(`const ${name} = `);
        if (!was.test(hero)) throw new Error(`${id} has no ${name}`);
        hero = hero.replace(was, `const ${name} = ${name === 'float' ? "''" : name === 'glove' ? '(x, y) => E(x, y, 36, 33, d)' : "() => ''"}; const ${name}0 = `);
      }
      code = code.slice(0, from) + hero + code.slice(to);
    }
    return { contents: code, loader: 'js' };
  });
} };
const shapes = await build({ entryPoints: ['shared/tools/heroes/shapes.mjs'], bundle: true, format: 'esm', write: false, plugins: [bare] });
const { HEROES } = await import('data:text/javascript;base64,' + Buffer.from(shapes.outputFiles[0].contents).toString('base64'));
const W = 58;
const H = 68;
/** The feet are the ellipses with claws or without that `foot` in lib.mjs draws: the last one is the kicking one. */
const FOOT = /<g transform="translate\((-?[\d.]+),(522|540)\)">(.*?)<\/g>/g;
const POSES = {
  'right-back': { view: 'side', lean: 9, foot: (x, y) => [x - 170, y - 62, 52] },
  'right-kick': { view: 'side', lean: -13, foot: (x, y) => [x + 128, y - 74, -34] },
  'right-slide': { view: 'side', lean: -52, foot: (x, y) => [x + 40, y - 6, 24] },
  'down-kick': { view: 'front', lean: 0, foot: (x, y) => [x - 30, y - 18, 0, 1.5] },
  'up-kick': { view: 'back', lean: 0, foot: (x, y) => [x - 26, y - 34, 0, 0.8] },
};
function pose(id, p) {
  let svg = HEROES[id][p.view]({ step: 0 });
  const feet = [...svg.matchAll(FOOT)];
  // Whoever has no such feet throws the whole body into it.
  const last = feet.sort((a, b) => +a[1] - +b[1]).at(-1);
  if (last) {
    const [x, y, r, k = 1] = p.foot(+last[1], +last[2]);
    const color = /fill="(#[0-9a-f]{6})"/.exec(last[3])[1];
    const leg = p.view === 'side' && p.lean > -40 ? `<path d="M${+last[1] - 6},496 L${x},${y - 4}" stroke="${color}" stroke-width="40" stroke-linecap="round"/>` : '';
    svg = svg.replace(last[0], leg + G(`translate(${x},${y}) rotate(${r}) scale(${k})`, last[3]));
  }
  if (id === 'shark') svg = G('translate(0,26)', svg);
  const lean = last ? p.lean : p.lean * 1.4;
  const fit = p.lean === -52 ? 'translate(128,40) scale(.74)' : '';
  return `<g transform="${fit} rotate(${lean},250,540)">${svg}</g>`;
}
const jobs = Object.keys(SKILLS).filter((id) => id !== 'badger').flatMap((id) => Object.entries(POSES).map(([name, p]) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="680" viewBox="-40 -80 580 680">${pose(id, p)}</svg>`;
  return { id, name, svg, colors: [...new Set(svg.match(/#[0-9a-f]{6}\b/g))] };
}));
for (const id of Object.keys(LEFT_AT_HOME)) for (const [dir, view] of Object.entries({ down: 'front', right: 'side', up: 'back' })) for (const step of [0, 1, 2]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="680" viewBox="-40 -80 580 680">${id === 'shark' ? G('translate(0,26)', HEROES[id][view]({ step })) : HEROES[id][view]({ step })}</svg>`;
  jobs.push({ id, name: `${dir}-${step}`, svg, colors: [...new Set(svg.match(/#[0-9a-f]{6}\b/g))] });
}
const browser = await chromium.launch();
const page = await browser.newPage();
const urls = await page.evaluate(async ([jobs, W, H]) => {
  const out = [];
  for (const { svg, colors } of jobs) {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
    await img.decode();
    const big = new OffscreenCanvas(W * 10, H * 10).getContext('2d');
    big.drawImage(img, 0, 0);
    const d = big.getImageData(0, 0, W * 10, H * 10).data;
    const pal = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    const grid = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const votes = new Array(pal.length).fill(0);
      let solid = 0;
      for (let v = 0; v < 10; v++) for (let u = 0; u < 10; u++) {
        const i = ((y * 10 + v) * W * 10 + x * 10 + u) * 4;
        if (d[i + 3] < 128) continue;
        solid++;
        let best = 0;
        let bd = 1e9;
        pal.forEach((p, k) => { const e = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2; if (e < bd) [bd, best] = [e, k]; });
        votes[best]++;
      }
      grid.push(solid >= 45 ? colors[votes.indexOf(Math.max(...votes))] : null);
    }
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      c.fillStyle = at(x, y) || (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? '#0b0f1a' : 'transparent');
      c.fillRect(x, y, 1, 1);
    }
    out.push(cv.toDataURL());
  }
  return out;
}, [jobs, W, H]);
jobs.forEach((j, i) => { mkdirSync(`games/football/assets/${j.id}`, { recursive: true }); writeFileSync(`games/football/assets/${j.id}/${j.name}.png`, Buffer.from(urls[i].split(',')[1], 'base64')); });
if (process.argv[2]) {
  await page.setViewportSize({ width: 15 * 92, height: Math.ceil(jobs.length / 15) * 108 });
  await page.setContent(`<body style="margin:0;background:#6fae62;font-size:0">${urls.map((u) => `<img src="${u}" width="87" height="102" style="image-rendering:pixelated;margin:2px">`).join('')}`);
  await page.screenshot({ path: `${process.argv[2]}/football.png` });
}
await browser.close();
console.log(jobs.length, 'frames');
