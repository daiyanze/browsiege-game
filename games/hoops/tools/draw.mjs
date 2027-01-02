// A picture of all animals of the basketball game, or of all that one of them can do: bun games/hoops/tools/draw.mjs <file.png> [animal]
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
const [to = '/tmp/hoops.png', who = ''] = process.argv.slice(2);
const code = await build({ stdin: { contents: `
import { Solid, W, H, LEVEL, spun } from './games/hoops/src/solid'; import { cut, paint, posed } from './games/hoops/src/body'; import { HEROES, TRICKS } from './games/hoops/src/data'; import { Sim, lineup } from './games/hoops/src/sim'; import { Rng } from './shared/engine';
globalThis.sheet = async (src, who) => {
  const i = new Image(); i.src = src; await i.decode();
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const heads = cut(g.getImageData(0, 0, c.width, c.height)), s = new Solid(), Q = Math.PI / 4;
  const sim = new Sim(1, lineup('badger', new Rng(1))), base = sim.s.players[0];
  const small = document.createElement('canvas'); small.width = W; small.height = H; const q = small.getContext('2d');
  const shots = [];
  const put = (h, turn, act, more = {}, held = false, team = 0) => { const p = { ...base, id: 0, hero: h, role: ({ rabbit: 'PG' })[h] ?? base.role, ...more, act: { ...base.act, ...act } }; Object.assign(sim.s, { phase: 'live', side: 0 }); sim.s.ball.held = held ? 0 : -1; const o = posed(p, sim.s, 20, more.gait ?? 0.9); paint(s, h, heads.get(h), team, HEROES.indexOf(h) + 1, o, turn + o.turn, o.has ? 0.4 : null); q.putImageData(new ImageData(s.px.slice(), W, H), 0, 0); shots.push(createImageBitmap(small)); };
  if (!who) for (const h of HEROES) { const n = HEROES.indexOf(h); put(h, Q * 0.6, { do: 'free' }, {}, false, n % 2); put(h, Q * 2, { do: 'free' }, { vx: 5, face: 0, dribble: 1, gait: 1.2 }, true, n % 2); put(h, Q * 3.4, { do: 'shot', t: 20, go: 23, long: 46 }, { z: 0.5 }, true, n % 2); }
  else {
    const all = [['stand', {}], ['run', {}, { vx: 5, face: 0 }], ['stance', {}, { pose: 'stance' }], ['hands', {}, { pose: 'hands' }], ['screen', {}, { pose: 'screen' }], ['box', {}, { pose: 'box' }], ['dribble', {}, { dribble: 1 }, 1], ['post', {}, { pose: 'post', dribble: 1 }, 1],
      ...['cross', 'behind', 'spin', 'back', 'hesi', 'dash'].flatMap((how) => [6, 12, 18].map((t) => [how, { do: 'drive', how, t, long: 24 }, { dribble: 1 }, 1])), ...TRICKS.flatMap((how) => [4, 10, 16, 22, 28, 36].map((t) => [how, { do: 'drive', how, t, long: 42 }, { dribble: 1 }, 1])),
      ['aim', { do: 'aim' }, {}, 1], ['fake', { do: 'fake', t: 10, long: 20 }, {}, 1], ...['jump', 'side', 'fade', 'hook', 'float'].flatMap((kind) => [10, 22].map((t) => [kind, { do: 'shot', kind, t, go: 23, long: 46 }, { z: 0.5 }, 1])), ['layup', { do: 'rush', kind: 'layup', t: 27, pre: 8, go: 31 }, { z: 0.6 }, 1], ['switch', { do: 'rush', kind: 'switch', t: 30, x2: 13, pre: 8, go: 32 }, { z: 0.6 }, 1],
      ...[0, 1, 2, 3, 4].flatMap((style) => [6, 26, 38, 54].map((t) => ['dunk', { do: 'rush', kind: 'dunk', style, t, pre: 13, go: 46, long: 70 }, { z: t < 13 ? 0 : 1 }, t < 46])),
      ['leap', { do: 'leap', t: 10 }, { z: 0.6 }], ...[12, 20, 24, 30].map((t) => ['block', { do: 'leap', style: 1, t, x2: 21 }, { z: 1 }]), ['throw', { do: 'throw', t: 2 }], ['steal', { do: 'steal', t: 7 }], ['fall', { do: 'fall', t: 20, long: 52 }], ['dive', { do: 'dive', t: 14, long: 44 }], ['dive', { do: 'dive', t: 14, long: 44 }, {}, 1], ['slow', {}, { slow: 20 }]];
    for (const [, act, more, held] of all) for (const v of [0.7, 2]) put(who, Q * v, { do: 'free', ...act }, more, !!held);
  }
  const pics = await Promise.all(shots), across = who ? 14 : 18, out = document.body.appendChild(document.createElement('canvas')), k = 2; out.width = across * 92 * k; out.height = Math.ceil(pics.length / across) * 142 * k; out.style.cssText = 'display:block'; document.body.style.margin = 0;
  const o = out.getContext('2d'); o.imageSmoothingEnabled = false; o.fillStyle = '#d8c9a8'; o.fillRect(0, 0, out.width, out.height);
  pics.forEach((p, n) => o.drawImage(p, 18 * (who ? 0.6 : 1), 0, 92, 142, (n % across) * 92 * k, Math.floor(n / across) * 142 * k, 92 * k, 142 * k));
  return [out.width, out.height];
};`, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', write: false });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }), page = await browser.newPage();
page.on('pageerror', (e) => console.log(e.message));
await page.setContent('<body></body>');
await page.addScriptTag({ content: code.outputFiles[0].text });
const [w, h] = await page.evaluate(([src, who]) => sheet(src, who), [`data:image/png;base64,${readFileSync('shared/assets/heads.png').toString('base64')}`, who]);
await page.setViewportSize({ width: w, height: h });
await page.screenshot({ path: to });
await browser.close();
