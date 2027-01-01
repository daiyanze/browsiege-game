// Moves of one animal of the basketball game, picture after picture as they are seen in a game: bun games/hoops/tools/strip.mjs <file.png> [animal] [moves,with,commas] [ticks between two pictures]
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
const [to = '/tmp/strip.png', who = 'tiger', only = '', each = '4'] = process.argv.slice(2), from = process.env.BODY ?? 'body';
const code = await build({ stdin: { contents: `
import { Solid, W, H, LEVEL, spun } from './games/hoops/src/solid'; import * as B from './games/hoops/src/${from}'; import { HEROES, HERO_OF, TRICKS, MOVE, FALL, QUICK, leapOf } from './games/hoops/src/data'; import { Sim, lineup } from './games/hoops/src/sim'; import { Rng } from './shared/engine';
globalThis.sheet = async (src, who, only, each) => {
  const i = new Image(); i.src = src; await i.decode();
  const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const heads = B.cut(g.getImageData(0, 0, c.width, c.height)), s = new Solid(), sim = new Sim(1, lineup('badger', new Rng(1))), base = sim.s.players[0];
  const small = document.createElement('canvas'); small.width = W; small.height = H; const q = small.getContext('2d');
  const run = { vx: 4.6 }, rise = (t0, v) => (t) => { const q = t0 ? QUICK.shot : QUICK.leap, u = (t - t0) / 60 * q; return u < 0 ? 0 : Math.max(0, v * u - FALL * u * u / 2); }, up = leapOf(HERO_OF[who].stats ?? HERO_OF[who]) || 7;
  const rush = (pre, go, high) => (t) => { const a = (t - pre) / (go - pre); return a <= 0 ? 0 : t <= go ? high * (a < 0.68 ? Math.sin(a / 0.68 * Math.PI / 2) : 1 - ((a - 0.68) / 0.32) ** 2 * 0.2) : high * 0.8; };
  // Each: how it is before, what it does and for how long, how high it is, and until when it has the ball.
  const all = {
    run: [run, { do: 'free' }, 60], start: [{}, { do: 'free' }, 50, , , (t) => ({ vx: t < 24 ? Math.min(4.8, t * 0.5) : Math.max(0, 4.8 - (t - 24) * 0.6) })], slide: [{ pose: 'stance' }, { do: 'free' }, 50, , , () => ({ vy: 2.6, pose: 'stance' })], back: [{}, { do: 'free' }, 50, , , () => ({ vx: -2.6 })], dribble: [{ ...run, dribble: 1 }, { do: 'free' }, 56, , 99], stand: [{ dribble: 1 }, { do: 'free' }, 56, , 99],
    jump: [{ dribble: 1 }, { do: 'shot', kind: 'jump', go: 23, long: 46 }, 46, rise(7, up * 0.72), 23], side: [{ dribble: 1 }, { do: 'shot', kind: 'side', tx: 1, go: 23, long: 46 }, 46, rise(7, up * 0.72), 23], fade: [{ dribble: 1 }, { do: 'shot', kind: 'fade', go: 23, long: 46 }, 46, rise(7, up * 0.72), 23], hook: [{ dribble: 1 }, { do: 'shot', kind: 'hook', go: 23, long: 46 }, 46, rise(7, up * 0.58), 23], float: [{ ...run, dribble: 1 }, { do: 'shot', kind: 'float', go: 18, long: 41 }, 41, rise(7, up * 0.62), 18],
    layup: [{ ...run, dribble: 1 }, { do: 'rush', kind: 'layup', pre: 8, go: 32, best: 32, long: 44 }, 44, rush(8, 40, 1.05), 32], switch: [{ ...run, dribble: 1 }, { do: 'rush', kind: 'switch', pre: 8, x2: 15, go: 40, best: 40, long: 52 }, 52, rush(8, 50, 1.05), 40], ...Object.fromEntries([0, 1, 2, 3, 4].map((style) => ['dunk' + style, [{ ...run, dribble: 1 }, { do: 'rush', kind: 'dunk', style, pre: 13, go: 46, long: 70 }, 70, rush(13, 46, 1.5), 46]])),
    board: [{}, { do: 'leap' }, 52, rise(0, up)], block: [{ pose: 'stance' }, { do: 'leap', style: 1, x2: 17 }, 52, rise(0, up)], keep: [{ pose: 'stance' }, { do: 'leap', style: 2, x2: 15 }, 52, rise(0, up), 99], swatted: [{}, { do: 'land', style: 1, long: 24 }, 24, (t) => Math.max(0, 1 - t * t / 200)], tipin: [{}, { do: 'leap', kind: 'tip', go: 24 }, 46, rise(0, up), 24], throw: [{}, { do: 'throw' }, 11], steal: [{ pose: 'stance' }, { do: 'steal' }, 20], fall: [{}, { do: 'fall', long: 52 }, 52], dive: [run, { do: 'dive', long: 44 }, 44],
    ...Object.fromEntries(['dash', 'cross', 'behind', 'under', 'spin', 'back', 'hesi', ...TRICKS].map((how) => [how === 'back' ? 'stepback' : how, [{ ...run, dribble: 1 }, { do: 'drive', how, long: MOVE[how].t }, MOVE[how].t, , 99]])) };
  const rows = Object.entries(all).filter(([n]) => !only || only.split(',').includes(n)), across = 18, k = 1.5, cw = 124, ch = 190, out = document.body.appendChild(document.createElement('canvas')); document.body.style.margin = 0; out.style.cssText = 'display:block';
  out.width = across * cw * k; out.height = rows.length * ch * k; const o = out.getContext('2d'); o.imageSmoothingEnabled = false; o.fillStyle = '#d8c9a8'; o.fillRect(0, 0, out.width, out.height); o.fillStyle = '#000'; o.font = '16px sans-serif';
  const cut = new Set();
  rows.forEach(([name, [before, act, long, z, held = -1, more]], row) => {
    o.fillText(name, 4, row * ch * k + 16);
    let m, pose, gait = 0, n = 0;
    Object.assign(sim.s, { phase: 'live', side: 0 });
    for (let t = -12; t < across * each - 12; t++) {
      const on = t >= 0 && t < long, p = { ...base, id: 0, hero: who, role: HERO_OF[who].role, face: 0, vx: 0, vy: 0, vz: 0, hand: 1, z: t >= 0 && z ? z(t) : 0, ...(on ? { ...before } : t < 0 ? before : {}), act: { ...base.act, ...(on ? { ...act, t, done: held >= 0 && t >= held } : { do: 'free' }) }, ...(more ? more(Math.max(0, t)) : {}) };
      if (on && act.do !== 'free' && act.do !== 'drive') p.vx = 0;
      if (t >= long && p.z > 0 && z(t) >= 1.15 && act.do === 'rush') { const u = (t - long) / 60; p.z = Math.max(0, p.z - 7 * u * u); }
      p.vz = z && z(t + 1) > z(t) ? 1 : -1;
      sim.s.ball.held = t < held ? 0 : -1;
      let a;
      if (B.animate) { const r = B.animate(m, p, sim.s, t + 100, 0.02); m = r.m; a = r.o; pose = m.pose; } else { gait += Math.hypot(p.vx, p.vy) * 0.02 * 3.1; a = B.aim(p, sim.s, t + 100, gait); pose = B.follow(pose, a, 0.02); }
      if ((t + 12) % each) continue;
      B.paint(s, who, heads.get(who), 0, 7, pose, Math.PI / 2 - p.face + a.turn - 0.45, a.has ? spun(LEVEL, [1, 0, 0.5], t * 0.14) : null);
      for (let y = 0; y < H; y++) if (s.px[(y * W) * 4 + 3] || s.px[(y * W + W - 1) * 4 + 3]) { cut.add(name); break; }
      for (let x = 0; x < W; x++) if (s.px[x * 4 + 3] || s.px[((H - 1) * W + x) * 4 + 3]) { cut.add(name); break; }
      q.putImageData(new ImageData(s.px.slice(), W, H), 0, 0);
      o.drawImage(small, 2, 0, cw, H, n * cw * k, (row * ch + 38 - p.z * 24) * k, cw * k, H * k);
      o.fillRect(n * cw * k, (row * ch + 38 + 128) * k, cw * k - 6, 1); n++;
    }
  });
  return [out.width, out.height, [...cut]];
};`, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', write: false });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }), page = await browser.newPage();
page.on('pageerror', (e) => console.log(e.message));
await page.setContent('<body></body>');
await page.addScriptTag({ content: code.outputFiles[0].text });
const [w, h, cut] = await page.evaluate(([src, ...a]) => sheet(src, ...a), [`data:image/png;base64,${readFileSync('shared/assets/heads.png').toString('base64')}`, who, only, +each]);
await page.setViewportSize({ width: w, height: h });
await page.screenshot({ path: to });
if (cut.length) console.log('wider than the picture:', cut.join());
await browser.close();
