// The basketball players: the heroes with empty hands, nine frames each, under games/hoops/assets.
//   bun games/hoops/tools/draw.mjs [folder for a contact sheet]
// The arms, the paws and the ball are not in the frames. The game draws those, so that one body does for every move.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { E, G, K, MIR, P, R, RED, S, W as WHITE, bob, eye, eyes, feet, foot, fuzz, size, sway, teeth } from '../../../shared/tools/heroes/lib.mjs';
import { colorsOf, pixelate, svgOf } from '../../../shared/tools/heroes/pixels.mjs';
import { HEROES } from '../../../shared/tools/heroes/shapes.mjs';

// The honey badger's own frames are drawn with the hammer in its paws, so here it is without.
const badger = (() => {
  const c = '#34323f', d = '#1f1d27', w = '#fffaf2', g = '#d9d4e6', a = '#ffb01f';
  const tail = (p, x) => G(`rotate(${sway(p, 7)},${x},500)`, fuzz(x, 470, 42, 60, 10, 16, w));
  const cape = 'M84,250 Q78,92 250,84 Q422,92 416,250 L396,224 L376,262 L352,206 L322,232 L290,192 L250,224 L210,192 L178,232 L148,206 L124,262 L104,224Z';
  return {
    front: (p) => size(0.86, tail(p, 128) + feet(d, p) + bob(p, fuzz(250, 460, 90, 84, 14, 10, c) + P('M168,404 Q250,380 332,404 L316,440 L290,418 L250,446 L210,418 L184,440Z', w) + MIR(E(116, 190, 36, 38, d) + E(118, 194, 17, 18, '#ff8f8a')) + fuzz(250, 230, 160, 132, 26, 26, w) + P('M96,262 Q110,190 250,196 Q390,190 404,262 Q412,374 250,382 Q88,374 96,262Z', c) + eyes(178, 322, 268, 45, { skin: c, iris: a }) + E(250, 312, 26, 19, d) + R(200, 336, 100, 34, 14, RED) + teeth(206, 294, 336, 26, 4))),
    side: (p) => size(0.86, tail(p, 118) + foot(214, d, p.step === 2) + foot(292, d, p.step === 1) + bob(p, fuzz(238, 460, 90, 84, 14, 10, c) + P('M148,420 Q160,380 250,384 L236,430 L206,410 L190,446Z', w) + fuzz(236, 230, 150, 130, 24, 26, w) + P('M206,262 Q220,190 330,204 Q400,220 424,290 Q444,350 340,374 Q210,380 206,262Z', c) + E(196, 206, 34, 36, d) + E(200, 210, 16, 17, '#ff8f8a') + eye(324, 262, 44, 1, { skin: c, iris: a, dx: 8, slant: -0.4 }) + E(424, 288, 24, 19, d) + P('M308,336 L416,326 Q412,366 360,370 Q316,366 308,336Z', RED) + teeth(320, 406, 332, 24, 3))),
    back: (p) => size(0.86, feet(d, p, null) + bob(p, fuzz(250, 460, 90, 84, 14, 10, c) + P('M172,392 H328 L304,520 L282,500 L250,540 L218,500 L196,520Z', w) + MIR(E(112, 190, 36, 38, d)) + fuzz(250, 236, 162, 140, 26, 26, w) + S('M196,190 v44 M250,170 v60 M304,190 v44', g, 13)) + tail(p, 250)),
  };
})();

const PLAYERS = ['rabbit', 'fox', 'frog', 'penguin', 'badger', 'kangaroo', 'croc', 'pig', 'elephant', 'gorilla'];
const VIEWS = { down: 'front', right: 'side', up: 'back' };
const all = { ...HEROES, badger };
const jobs = PLAYERS.flatMap((id) => Object.entries(VIEWS).flatMap(([dir, view]) => [0, 1, 2].map((step) => {
  const svg = svgOf(all[id][view]({ step, bare: true }));
  return { id, name: `${dir}-${step}`, svg, colors: colorsOf(svg), marks: [] };
})));
const browser = await chromium.launch();
const page = await browser.newPage();
const urls = await pixelate(page, jobs);
jobs.forEach((j, i) => {
  mkdirSync(`games/hoops/assets/${j.id}`, { recursive: true });
  writeFileSync(`games/hoops/assets/${j.id}/${j.name}.png`, Buffer.from(urls[i].split(',')[1], 'base64'));
});
if (process.argv[2]) {
  await page.setViewportSize({ width: 9 * 120, height: PLAYERS.length * 142 });
  await page.setContent(`<body style="margin:0;background:#dfe3ea;font-size:0">${urls.map((u) => `<img src="${u}" width="116" height="136" style="image-rendering:pixelated;margin:2px">`).join('')}`);
  await page.screenshot({ path: `${process.argv[2]}/hoops.png` });
}
await browser.close();
console.log(jobs.length, 'frames');
