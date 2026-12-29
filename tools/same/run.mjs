// Plays the same round in two builds of a game and compares them frame by frame: the state of the
// rules, every pixel, every sound, what is saved, and how long a frame takes.
// node tools/same/run.mjs <game> <folder of the old build> <folder of the new build> [how many frames] [one scene]
// The page's clock, its chance and its frames are ours here, so both builds see exactly the same.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [game, was, now, many = '1800', one] = process.argv.slice(2);
const { scenes } = await import(pathToFileURL(resolve(`tools/same/${game}.mjs`)).href);
const EVERY = 15;

/** Runs in the page before the game does. */
function takeOver() {
  let seed = 7;
  let clock = 1000;
  let next = [];
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const real = performance.now.bind(performance);
  performance.now = () => clock;
  Date.now = () => 1.7e12 + clock;
  globalThis.requestAnimationFrame = (f) => next.push(f);
  globalThis.cancelAnimationFrame = () => {};
  const sounds = [];
  const param = (name, log) => new Proxy({}, { get: (_, k) => (...a) => { log.push(`${name}.${String(k)}(${a.map((v) => +(+v).toFixed(5))})`); }, set: (_, k, v) => { log.push(`${name}.${String(k)}=${typeof v === 'number' ? +v.toFixed(5) : v}`); return true; } });
  globalThis.AudioContext = class {
    state = 'running';
    destination = {};
    get currentTime() { return clock / 1000; }
    resume() { return Promise.resolve(); }
    #node(params) { const node = { connect: (to) => to, start: (t) => sounds.push(`start ${t.toFixed(4)}`), stop: (t) => sounds.push(`stop ${t.toFixed(4)}`), set type(v) { sounds.push(v); } }; for (const p of params) node[p] = param(p, sounds); return node; }
    createOscillator() { return this.#node(['frequency', 'detune']); }
    createGain() { return this.#node(['gain']); }
    sampleRate = 100;
    createStereoPanner() { return this.#node(['pan']); }
    createBiquadFilter() { return this.#node(['frequency']); }
    createDynamicsCompressor() { return this.#node([]); }
    createBufferSource() { return this.#node([]); }
    createBuffer(_, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  };
  let spent = 0;
  globalThis.SAME = {
    sounds, real,
    get spent() { return spent; },
    /** One frame, `ms` after the last. */
    frame(ms) { clock += ms; const run = next; next = []; const t = real(); for (const f of run) f(clock); spent += real() - t; },
    touch(type, all, changed) {
      const el = document.querySelector('#pad') ?? document.querySelector('#stage') ?? document.body;
      const make = ([id, x, y]) => new Touch({ identifier: id, target: el, clientX: x, clientY: y });
      el.dispatchEvent(new TouchEvent(type, { touches: all.map(make), changedTouches: changed.map(make), bubbles: true, cancelable: true }));
    },
    key(type, code) { dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })); },
  };
}

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
/**
 * One scene in one build. `look` is whether pictures are taken; without them it is timed.
 * A scene may name its `page` and its `canvas`, further canvases to look at in `also`, a window in `size`, and in `near` how far
 * a spot may be off, for worlds that are drawn another way and only have to look the same.
 */
async function play(dir, scene, look) {
  const context = await browser.newContext({ ...(scene.device ? devices[scene.device] : { viewport: scene.size ?? { width: 1280, height: 720 } }), deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(takeOver);
  if (scene.before) await page.addInitScript(scene.before);
  await page.goto(pathToFileURL(resolve(dir, scene.page ?? 'index.html')).href);
  await scene.begin(page, dir);
  const out = await page.evaluate(async ({ play, state, many, look, EVERY, also, loose, canvas }) => {
    const act = (0, eval)(`(${play})`);
    const say = (0, eval)(`(${state})`);
    const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ (s.charCodeAt ? s.charCodeAt(i) : s[i]), 16777619); return h >>> 0; };
    /** The mean of every 16 by 16 pixels, to tell a rounded edge from a change. */
    const spots = ({ data, width, height }) => {
      const across = Math.ceil(width / 16);
      const sum = new Float64Array(across * Math.ceil(height / 16));
      for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) sum[(y >> 4) * across + (x >> 4)] += data[i] + data[i + 1] + data[i + 2];
      return Array.from(sum, (v) => Math.round(v / 76.8) / 10);
    };
    const res = { states: [], pictures: [], spots: [], texts: [] };
    const c = document.querySelector(canvas ?? 'canvas');
    // One that the graphics card draws on is copied while its picture is still there.
    const flat = document.createElement('canvas');
    const pen = flat.getContext('2d', { willReadFrequently: true });
    const read = (c) => {
      const g = c.getContext('2d');
      if (g) return g.getImageData(0, 0, c.width, c.height);
      Object.assign(flat, { width: c.width, height: c.height });
      pen.drawImage(c, 0, 0);
      return pen.getImageData(0, 0, c.width, c.height);
    };
    // Uneven frames, as on a real screen, from the same sequence in both builds.
    for (let i = 0; i < many; i++) {
      await act(i, SAME);
      SAME.frame([16.7, 16.6, 16.7, 33.3, 16.7, 8.3][i % 6]);
      if (!look) { if (i % EVERY === 0) c.getContext('2d')?.getImageData(0, 0, 1, 1); continue; }
      res.states.push(hash(say()));
      if (i % EVERY === 0) {
        const canvases = [c, ...(also ? document.querySelectorAll(also) : [])].filter((c) => c.width > 1);
        const data = canvases.map(read);
        res.pictures.push(data.map((d) => hash(d.data)).join());
        res.spots.push(data.flatMap(spots));
        res.texts.push(hash(document.body.innerText));
      }
    }
    return { ...res, sounds: loose ? SAME.sounds.sort() : SAME.sounds, kept: JSON.stringify(Object.entries(localStorage).sort()), spent: SAME.spent / many, end: say().slice(0, 300) };
  }, { play: scene.play.toString(), state: scene.state.toString(), also: scene.also, loose: scene.loose, canvas: scene.canvas, many: +many, look, EVERY });
  await context.close();
  return { ...out, errors };
}

let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'SAME' : 'DIFFERENT'}  ${name}  ${extra}`); };
const chosen = Object.entries(scenes).filter(([name]) => !one || one === name);
// The pictures of all scenes at once, the timing afterwards with nothing else going on.
const seen = await Promise.all(chosen.map(([, scene]) => Promise.all([play(was, scene, true), play(now, scene, true)])));
for (const [n, [name, scene]] of chosen.entries()) {
  const [a, b] = seen[n];
  // Skia rounds edges now one way, now the other when a number differs in its last digit.
  let most = 0, worst = 0;
  a.spots.forEach((x, n) => x.forEach((v, i) => { const d = Math.abs(v - (b.spots[n][i] ?? 999)); if (d > most) [most, worst] = [d, n * EVERY]; }));
  const odd = a.pictures.filter((v, i) => v !== b.pictures[i]).length;
  check(`${name}: pictures`, most <= (scene.near ?? 2), `${a.pictures.length}, ${new Set(a.pictures).size} unlike each other, ${odd ? `${odd} not to the last pixel, by at most ${most.toFixed(1)} of 255 in any spot, in frame ${worst}` : 'all to the last pixel'}`);
  for (const k of ['states', 'texts', 'sounds']) {
    const at = a[k].findIndex((v, i) => v !== b[k][i]);
    check(`${name}: ${k}`, at < 0 && a[k].length === b[k].length, at < 0 ? `${a[k].length}, ${new Set(a[k]).size} unlike each other` : `from number ${at} of ${a[k].length}`);
  }
  check(`${name}: what is saved`, a.kept === b.kept, a.kept);
  check(`${name}: errors`, !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].join(' | '));
  // Turn about and the best of each, because a busy machine only ever makes things slower.
  const time = { old: [], new: [] };
  for (let i = 0; i < +(process.env.TIMES ?? 8); i++) { time.old.push((await play(was, scene, false)).spent); time.new.push((await play(now, scene, false)).spent); }
  const [before, after] = [Math.min(...time.old), Math.min(...time.new)];
  if (time.old.length) check(`${name}: time for a frame`, after <= before * 1.05, `${before.toFixed(3)} ms before, ${after.toFixed(3)} ms now`);
}
await browser.close();
console.log(bad ? `${bad} different` : 'all the same');
process.exit(bad ? 1 : 0);
