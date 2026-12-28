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
  const param = (name, log) => new Proxy({}, { get: (_, k) => (...a) => { log.push(`${name}.${String(k)}(${a.map((v) => +(+v).toFixed(5))})`); }, set: (_, k, v) => { log.push(`${name}.${String(k)}=${v}`); return true; } });
  globalThis.AudioContext = class {
    state = 'running';
    destination = {};
    get currentTime() { return clock / 1000; }
    resume() { return Promise.resolve(); }
    #node(params) { const node = { connect: (to) => to, start: (t) => sounds.push(`start ${t.toFixed(4)}`), stop: (t) => sounds.push(`stop ${t.toFixed(4)}`), set type(v) { sounds.push(v); } }; for (const p of params) node[p] = param(p, sounds); return node; }
    createOscillator() { return this.#node(['frequency', 'detune']); }
    createGain() { return this.#node(['gain']); }
  };
  let spent = 0;
  globalThis.SAME = {
    sounds, real,
    get spent() { return spent; },
    /** One frame, `ms` after the last. */
    frame(ms) { clock += ms; const run = next; next = []; const t = real(); for (const f of run) f(clock); spent += real() - t; },
    touch(type, all, changed) {
      const el = document.querySelector('#pad') ?? document.body;
      const make = ([id, x, y]) => new Touch({ identifier: id, target: el, clientX: x, clientY: y });
      el.dispatchEvent(new TouchEvent(type, { touches: all.map(make), changedTouches: changed.map(make), bubbles: true, cancelable: true }));
    },
    key(type, code) { dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })); },
  };
}

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
/** One scene in one build. `look` is whether pictures are taken; without them it is timed. */
async function play(dir, scene, look) {
  const context = await browser.newContext({ ...(scene.device ? devices[scene.device] : { viewport: { width: 1280, height: 720 } }), deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(takeOver);
  await page.goto(pathToFileURL(resolve(dir, 'index.html')).href);
  await scene.begin(page);
  const out = await page.evaluate(async ({ play, state, many, look, EVERY }) => {
    const act = (0, eval)(`(${play})`);
    const say = (0, eval)(`(${state})`);
    const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ (s.charCodeAt ? s.charCodeAt(i) : s[i]), 16777619); return h >>> 0; };
    const res = { states: [], pictures: [], texts: [] };
    const c = document.querySelector('canvas');
    // Uneven frames, as on a real screen, from the same sequence in both builds.
    for (let i = 0; i < many; i++) {
      act(i, SAME);
      SAME.frame([16.7, 16.6, 16.7, 33.3, 16.7, 8.3][i % 6]);
      if (!look) { if (i % EVERY === 0) c.getContext('2d').getImageData(0, 0, 1, 1); continue; }
      res.states.push(hash(say()));
      if (i % EVERY === 0) { res.pictures.push(hash(c.getContext('2d').getImageData(0, 0, c.width, c.height).data)); res.texts.push(hash(document.body.innerText)); }
    }
    return { ...res, sounds: SAME.sounds, kept: JSON.stringify(Object.entries(localStorage).sort()), spent: SAME.spent / many, end: say().slice(0, 300) };
  }, { play: scene.play.toString(), state: scene.state.toString(), many: +many, look, EVERY });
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
  for (const k of ['states', 'pictures', 'texts', 'sounds']) {
    const at = a[k].findIndex((v, i) => v !== b[k][i]);
    check(`${name}: ${k}`, at < 0 && a[k].length === b[k].length, at < 0 ? `${a[k].length}, ${new Set(a[k]).size} unlike each other` : `from number ${at} of ${a[k].length}`);
  }
  check(`${name}: what is saved`, a.kept === b.kept, a.kept);
  check(`${name}: errors`, !a.errors.length && !b.errors.length, [...a.errors, ...b.errors].join(' | '));
  // Turn about and the best of each, because a busy machine only ever makes things slower.
  const time = { old: [], new: [] };
  for (let i = 0; i < 8; i++) { time.old.push((await play(was, scene, false)).spent); time.new.push((await play(now, scene, false)).spent); }
  const [before, after] = [Math.min(...time.old), Math.min(...time.new)];
  check(`${name}: time for a frame`, after <= before * 1.05, `${before.toFixed(3)} ms before, ${after.toFixed(3)} ms now`);
}
await browser.close();
console.log(bad ? `${bad} different` : 'all the same');
process.exit(bad ? 1 : 0);
