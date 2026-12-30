// Films the poker table for its card on the website: a flop, a raise all the way and the cards on the table, eight seconds, and a still.
// bun games/poker/tools/film.mjs <folder> [language], after `bun build.mjs --poker`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24, LENGTH = 8, STILL = 6.9;
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const deck = 'Ah Jh 9s 9c Kd Qd 7h 6h 10s 10c 8c 8d Qh 10h 4s 2h 9d'.split(' ').map((c) => ranks.indexOf(c.slice(0, -1)) * 4 + 'hdsc'.indexOf(c.slice(-1)));
const call = { do: 'call' }, fold = { do: 'fold' }, raise = (n) => ({ do: 'raise', to: n });
// When, who and what. Nobody: the next cards.
const PLAN = [[0.35, -1], [1.3, 0, raise(400)], [1.9, 1, raise(900)], [2.4, 2, call], [2.8, 3, fold], [3.1, 4, fold], [3.5, 0, raise(3160)], [4.1, 1, call], [4.5, 2, call], [5.0, -1], [5.6, -1], [6.2, -1]];

async function film(lang) {
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 }, locale: lang === 'zh' ? 'zh-CN' : lang }), frames = `/tmp/poker-film-${lang}`;
  page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
  await page.goto(`file://${resolve('dist/poker/index.html')}`);
  // Only the table: a card is small.
  await page.addStyleTag({ content: '#bar,#acts,#help{display:none!important}' });
  await page.evaluate((deck) => {
    const g = poker.Game.start(1);
    Object.assign(g.s, { stacks: [3260, 2310, 1450, 1980, 900, 2100], button: 4, hand: 29, gone: [] });
    g.deal(deck);
    for (const [p, what] of [[2, 'call'], [3, 'call'], [4, 'call'], [5, 'fold'], [0, 'call'], [1, 'call']]) g.act(p, { do: what });
    poker.sit(g, ['badger', 'croc', 'pig', 'fox', 'penguin', 'shark'].map((hero, i) => ({ hero, style: i ? ['reader', 'caller', 'liar', 'rock', 'hunter'][i - 1] : '' })));
    poker.film(); poker.dress({ cloth: 'green', wood: 'walnut', tilt: true }); poker.scene.snap(); poker.scene.tick(2);
  }, deck);
  await page.waitForTimeout(400);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  const todo = [...PLAN];
  for (let i = 0; i < FPS * LENGTH; i++) {
    while (todo.length && todo[0][0] <= i / FPS) { const [, p, a] = todo.shift(); await page.evaluate(([p, a]) => { if (p < 0) poker.game.next(); else poker.game.act(p, a); poker.redraw(p < 0); }, [p, a]); }
    // What the page moves by itself goes at the speed of the film too.
    await page.evaluate((dt) => { poker.scene.tick(dt); for (const a of document.getAnimations()) { a.pause(); const end = a.effect.getComputedTiming().endTime; a.currentTime = Math.min(+a.currentTime + dt * 1000, end); if (a.currentTime >= end && end < Infinity) a.finish(); } }, 1 / FPS);
    await page.screenshot({ path: `${frames}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await page.close();
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/poker-${lang}.mp4`);
  run('-i', `${frames}/${String(Math.round(STILL * FPS)).padStart(4, '0')}.jpg`, '-c:v', 'libwebp', '-quality', '70', `${to}/poker-${lang}.webp`);
}
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(film));
await browser.close();
