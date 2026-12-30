// Draws the heroes of the side-scrolling shooter without their own weapons, so that they can hold
// a gun: standing, four steps of a run, crouching, in the air, throwing and lying down.
//   bun games/run/tools/draw.mjs [folder for a contact sheet]
// Needs Playwright. The frames are kept in games/run/assets, so a build doesn't.
// The gun and the arm that holds it are drawn by the game, which turns them where the player aims.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { E, G, K, P, PINK, R, RED, S, W, eye, foot as claws, fuzz } from '../../../shared/tools/heroes/lib.mjs';
import * as B from './badger.mjs';

const X = (x, y, r = 26) => S(`M${x - r},${y - r} L${x + r},${y + r} M${x + r},${y - r} L${x - r},${y + r}`, '#17151c', 15);
const wipe = (x, y, r, c) => E(x, y, r + 4, r + 6, c) + X(x, y);

// Every hero stands on y = 560, ten units to a pixel. `feet` are the far and the near one, `low` is how far
// the head comes down in a crouch, `arm` is where the throwing arm starts.
const HEROES = {
  badger: {
    size: 0.744, feet: [304, 226], low: 92, arm: [262, 440], paw: '#403c4c', sleeve: '#403c4c', lie: -70,
    foot: (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, E(0, 0, 44, 24, '#403c4c') + P('M-30,8 l-4,20 l18,-10Z M-8,12 l2,20 l13,-18Z M14,10 l10,18 l9,-22Z', W)),
    tail: (r) => G(`rotate(${r},200,520)`, B.TAIL), body: B.BODY, head: (out) => B.HEAD + (out ? wipe(330, 296, 34, '#403c4c') : B.EYE) + B.FACE,
  },
  fox: {
    size: 0.86, feet: [278, 214], low: 88, arm: [250, 432], paw: K, sleeve: '#c23f12', lie: -50,
    foot: (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, E(0, 0, 44, 22, K)),
    tail: (r) => G('translate(500,0) scale(-1,1) translate(20,0)', G(`rotate(${r},320,520)`, P('M300,526 Q470,560 494,420 Q510,300 420,240 Q430,330 380,380 Q330,420 300,526Z', '#f2622a') + P('M494,420 Q510,300 420,240 Q426,300 408,340 L440,344 L446,380 L478,384 L484,430Z', W))),
    body: E(240, 462, 84, 88, '#f2622a') + P('M262,392 Q326,410 322,480 Q306,536 276,530 L284,490 L256,480Z', W),
    head: (out) => P('M236,150 Q250,40 286,26 Q330,80 326,170Z', '#c23f12') + P('M258,80 Q268,36 286,26 Q308,50 318,88Z', K) +
      P('M120,250 Q110,120 236,116 Q330,120 356,220 Q420,250 484,304 Q486,330 450,332 Q360,340 316,376 Q230,410 160,366 Q122,330 120,250Z', '#f2622a') +
      P('M480,304 Q410,276 330,290 Q236,286 214,370 Q270,398 316,376 Q360,340 450,332 Q486,330 480,304Z', W) +
      P('M128,210 Q110,60 146,26 Q220,66 240,150Z', '#f2622a') + P('M126,100 Q124,46 146,26 Q186,48 206,86Z', K) + P('M156,176 Q144,110 154,92 Q190,118 206,150Z', PINK) +
      (out ? wipe(306, 226, 34, '#f2622a') : eye(306, 226, 40, 1, { skin: '#f2622a', iris: '#3fd6a0', dx: 8, lid: 0.36, slant: -0.4 })) + E(480, 302, 24, 20, K) + S('M352,346 Q400,352 440,334', K, 9),
  },
  kangaroo: {
    size: 0.82, feet: [290, 236], low: 96, arm: [240, 372], paw: '#e5283b', sleeve: '#c9603a', lie: 75,
    foot: (x, y, r, far) => G(`translate(${x},${y}) rotate(${r})`, P('M-62,14 q-4,-46 60,-46 q64,0 66,46 q0,8 -10,8 h-104 q-12,0 -12,-8Z', far ? '#6e2c15' : '#8f3b1e')),
    tail: (r) => G(`rotate(${-r},210,500)`, S('M210,500 Q100,470 60,520 Q36,546 -20,540', '#c9603a', 46)),
    body: P('M214,290 Q130,380 140,470 Q152,540 246,540 Q340,536 346,460 Q344,380 296,300Z', '#c9603a') + P('M276,320 Q340,400 336,470 L280,480 Q276,400 256,330Z', '#f6cfa5') +
      E(292, 380, 11, 30, '#c9603a') + E(330, 380, 11, 30, '#c9603a') + E(312, 424, 42, 34, '#c9603a') + E(312, 438, 22, 14, '#f6cfa5') + R(288, 412, 14, 16, 2, '#17151c') + R(322, 412, 14, 16, 2, '#17151c') +
      P('M250,446 Q300,466 346,446 Q350,536 268,534 Q238,500 250,446Z', '#8f3b1e') + S('M254,450 Q300,470 342,450', '#f6cfa5', 9),
    head: (out) => P('M226,130 Q220,-10 252,-46 Q306,0 292,130Z', '#8f3b1e') + P('M150,150 Q110,0 146,-46 Q222,-10 238,120Z', '#c9603a') + P('M168,110 Q140,16 154,-12 Q198,16 212,104Z', PINK) +
      P('M136,190 Q140,86 250,84 Q330,88 350,170 Q410,190 432,232 Q438,282 380,290 Q320,320 240,316 Q136,296 136,190Z', '#c9603a') + P('M430,226 Q380,206 336,240 Q312,290 330,304 Q360,300 380,290 Q438,282 430,226Z', '#f6cfa5') + E(424, 222, 26, 20, K) +
      (out ? wipe(294, 172, 36, '#c9603a') : eye(294, 172, 42, 1, { skin: '#c9603a', iris: '#ffb01f', dx: 8, slant: -0.4 })) + S('M352,278 Q390,276 410,262', K, 9),
  },
  gorilla: {
    size: 0.84, feet: [306, 200], low: 84, arm: [250, 390], paw: '#33375a', sleeve: '#4f557c', lie: 0,
    foot: (x, y, r) => G(`translate(${x},${y}) rotate(${r})`, R(-48, -36, 96, 58, 24, '#33375a')),
    tail: () => '',
    body: fuzz(226, 420, 146, 116, 20, 12, '#4f557c') + S('M160,380 Q118,440 132,500', '#33375a', 70),
    head: (out) => fuzz(276, 254, 126, 114, 20, 10, '#4f557c') + P('M300,196 Q388,176 396,234 Q392,262 392,280 Q430,330 372,356 Q300,366 272,336 Q262,280 300,196Z', '#a7adc4') +
      (out ? wipe(342, 238, 28, '#a7adc4') : eye(342, 236, 38, 1, { skin: '#a7adc4', iris: '#ff7a3d', dx: 8, slant: -0.4 }) + S('M290,206 L386,216', '#33375a', 22)) +
      R(320, 298, 88, 42, 16, '#4b1020') + R(330, 306, 68, 26, 6, W) + S('M362,306 V332', '#4b1020', 9) +
      G('translate(210,146) rotate(-20)', P('M0,0 Q-64,-54 -70,-8 Q-70,44 0,0Z M0,0 Q64,-54 70,-8 Q70,44 0,0Z', '#ff6fa5') + E(0, -2, 18, 18, '#e0407f')),
  },
};

/** [far foot, near foot] as [right, up, turn], how far the trunk comes up, its lean, the tail's swing. */
const POSES = {
  stand: { feet: [[0, 0, 0], [0, 0, 0]] },
  'run-0': { feet: [[-44, 26, 24], [40, 4, -14]], up: 2, lean: 4, tail: 8 },
  'run-1': { feet: [[2, 44, 10], [8, 0, 0]], up: 14, lean: 4, tail: 0 },
  'run-2': { feet: [[40, 4, -14], [-44, 26, 24]], up: 2, lean: 4, tail: -8 },
  'run-3': { feet: [[8, 0, 0], [2, 44, 10]], up: 14, lean: 4, tail: 0 },
  crouch: { feet: [[26, 0, 0], [-22, 0, 0]], crouch: true, tail: 6 },
  air: { feet: [[-40, 20, 30], [34, 52, -18]], up: 18, lean: -5, tail: 14 },
  throw: { feet: [[24, 0, 0], [-16, 0, 0]], lean: -8, arm: true },
  down: { feet: [[14, 10, -10], [-6, 24, 16]], out: true },
};
function figure(h, p) {
  const [far, near] = p.feet.map(([dx, up, r], i) => h.foot(h.feet[i] + dx, 540 - up, r, !i));
  const [ax, ay] = h.arm;
  const body = p.crouch ? G('translate(0,556) scale(1.06,.68) translate(-14,-556)', h.body) : h.body;
  const head = G(`translate(${p.crouch ? 16 : 0},${p.crouch ? h.low : 0})`, h.head(p.out));
  const arm = p.arm ? S(`M${ax},${ay} Q${ax + 80},${ay + 26} ${ax + 150},${ay - 6}`, h.sleeve, 40) + E(ax + 160, ay - 12, 31, 29, h.paw) : '';
  const all = far + G(`translate(0,${-(p.up || 0)}) rotate(${p.lean || 0},250,520)`, h.tail(p.out ? h.lie : p.tail || 0) + body + head + arm) + near;
  const own = G(`translate(250,560) scale(${h.size * (p.out && h.lie === 75 ? 0.84 : 1)}) translate(-250,-560)`, all);
  return p.out ? G('rotate(-82,250,400)', own) : own;
}

const jobs = [];
for (const [id, h] of Object.entries(HEROES)) for (const [name, p] of Object.entries(POSES)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="880" viewBox="-140 -180 780 880">${figure(h, p)}</svg>`;
  jobs.push({ id, name, lie: !!p.out, svg, colors: [...new Set(svg.match(/#[0-9a-f]{6}\b/g))] });
}
const browser = await chromium.launch();
const page = await browser.newPage();
const urls = await page.evaluate(async (jobs) => {
  const out = [];
  for (const { svg, colors, lie, id, name } of jobs) {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
    await img.decode();
    const [w, h] = [78, 88];
    const big = new OffscreenCanvas(w * 10, h * 10).getContext('2d');
    big.drawImage(img, 0, 0);
    const d = big.getImageData(0, 0, w * 10, h * 10).data;
    const pal = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    // Every pixel takes the colour that covers most of it, as in shared/tools/heroes/draw.mjs.
    const grid = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const votes = new Array(pal.length).fill(0);
      let solid = 0;
      for (let v = 0; v < 10; v++) for (let u = 0; u < 10; u++) {
        const i = ((y * 10 + v) * w * 10 + x * 10 + u) * 4;
        if (d[i + 3] < 128) continue;
        solid++;
        let best = 0, bd = 1e9;
        pal.forEach((p, k) => { const e = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2; if (e < bd) [bd, best] = [e, k]; });
        votes[best]++;
      }
      grid.push(solid >= 45 ? colors[votes.indexOf(Math.max(...votes))] : null);
    }
    // The canvas of every other picture of a hero: 58 by 68, feet on row 63 around column 29.
    let [ox, oy] = [10, 10];
    if (lie) {
      let [a, b, low] = [w, 0, 0];
      grid.forEach((c, i) => { if (c) { a = Math.min(a, i % w); b = Math.max(b, i % w); low = Math.max(low, Math.floor(i / w)); } });
      ox = Math.round((a + b) / 2) - 28;
      oy = low - 63;
    }
    const cv = document.createElement('canvas');
    cv.width = 58;
    cv.height = 68;
    const c = cv.getContext('2d');
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && grid[y * w + x];
    for (let y = 0; y < 68; y++) for (let x = 0; x < 58; x++) {
      const [q, r] = [x + ox, y + oy];
      c.fillStyle = at(q, r) || (at(q - 1, r) || at(q + 1, r) || at(q, r - 1) || at(q, r + 1) ? '#0b0f1a' : 'transparent');
      c.fillRect(x, y, 1, 1);
    }
    out.push(cv.toDataURL());
  }
  return out;
}, jobs);
jobs.forEach((j, i) => { mkdirSync(`games/run/assets/${j.id}`, { recursive: true }); writeFileSync(`games/run/assets/${j.id}/${j.name}.png`, Buffer.from(urls[i].split(',')[1], 'base64')); });
if (process.argv[2]) {
  await page.setViewportSize({ width: 9 * 180, height: 4 * 208 });
  await page.setContent(`<body style="margin:0;background:#9fb4c8;font-size:0">${urls.map((u) => `<img src="${u}" width="174" height="204" style="image-rendering:pixelated;margin:2px 3px;background:#b4c6d6">`).join('')}`);
  await page.screenshot({ path: `${process.argv[2]}/run-heroes.png` });
}
await browser.close();
console.log(jobs.length, 'frames');
