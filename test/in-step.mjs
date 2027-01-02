// A card table keeps up on a slow phone: a sound is never ahead of its picture, and painting only what moves leaves the same picture as painting everything.
// Needs the games built (`bun build.mjs --<game>`). `bun test/in-step.mjs [game ...]` runs some of them.
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from '../shared/tools/browser.mjs';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const only = process.argv.slice(2), TABLES = ['partners', 'admin', 'maximize', 'hearts', 'mahjong', 'poker', 'blackjack', 'patience'];
if (process.env.IDS) { console.log('IDS', ...TABLES); process.exit(); }
// Dot by dot, and a graphics card rounds them a little otherwise each time.
const browser = await chromium.launch({ soft: true, args: ['--autoplay-policy=no-user-gesture-required'] });
await Promise.all(TABLES.filter((g) => !only.length || only.includes(g)).map(async (g) => {
  if (!existsSync(`dist/${g}/index.html`)) return check(`${g} is built`, false);
  for (const [width, height] of g === 'patience' ? [[412, 860]] : [[860, 400], [412, 860]]) {
    const name = `${g} ${width}x${height}`, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true });
    page.on('pageerror', (e) => check(name, false, e.message));
    // Counts the pictures between something that is asked for and its first sound.
    await page.addInitScript(() => {
      window.frames1 = 0; window.heard = [];
      const count = () => { frames1++; requestAnimationFrame(count); }; requestAnimationFrame(count);
      const Card = AudioContext;
      window.AudioContext = class extends Card { constructor() { super(); window.card = this; } };
      for (const kind of [AudioScheduledSourceNode, AudioBufferSourceNode]) { const start = kind.prototype.start; kind.prototype.start = function (t) { heard.push(frames1); return start.call(this, t); }; }
    });
    await page.goto(pathToFileURL(`dist/${g}/index.html`).href);
    // The first touch wakes the sound card, which takes a moment.
    await page.touchscreen.tap(2, height - 2);
    await page.waitForFunction(() => window.card?.state === 'running');
    const late = await page.evaluate(async (g) => {
      const wait = (n) => new Promise((r) => setTimeout(r, n));
      if (g === 'poker') poker.begin(5, true); else if (g === 'blackjack') blackjack.begin(false, 5); else if (g === 'patience') { patience.choose('freecell'); patience.begin(5, 0); } else document.querySelector('#start').click();
      const asked = frames1;
      for (let i = 0; i < 40 && !heard.length; i++) await wait(50);
      return heard.length ? heard[0] - asked : null;
    }, g);
    check(`${name}: the sound comes after the picture`, late >= 1, `${late} pictures later`);
    if (g !== 'patience') {
      const off = await page.evaluate((g) => {
        const all = window[g], s = all.scene, last = s.seats.length - 1, bets = !!s.slides;
        all.film();
        const seen = () => ['under', 'over'].map((i) => { const c = document.getElementById(i); return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; });
        let most = 0;
        for (let i = 0; i < 9; i++) s.tick(0.1);
        for (const [p, m] of [[1, 'lay'], [2, 'slam'], [0, 'slam'], [last, 'pass'], [0, 'pass']]) {
          s.move(p, bets ? { lay: 'bet', slam: 'all', pass: 'check' }[m] : m);
          for (let i = 0; i < 9; i++) {
            s.tick(0.1);
            const part = seen(), moved = s.moved;
            s.floorKey = s.sat = ''; s.wide = s.stale = true; s.draw(true); s.moved = moved;
            seen().forEach((whole, k) => { let n = 0; for (let j = 0; j < whole.length; j += 4) if (Math.abs(whole[j] - part[k][j]) + Math.abs(whole[j + 1] - part[k][j + 1]) + Math.abs(whole[j + 2] - part[k][j + 2]) + Math.abs(whole[j + 3] - part[k][j + 3]) > 60) n++; most = Math.max(most, n); });
          }
        }
        return most;
      }, g);
      // Slanted edges round differently by a dot here and there.
      check(`${name}: what moves is painted whole`, off < 30, `${off} dots differ`);
    }
    await page.close();
  }
}));
await browser.close();
process.exit(failures ? 1 : 0);
