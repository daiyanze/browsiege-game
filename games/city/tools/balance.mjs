// Plays the missions of the open world on made-up addresses, each of which has missions of its own.
// bun games/city/tools/balance.mjs [addresses] [article|tilt|random|all]
// It needs Chrome, and the builds: bun build.mjs --test && bun games/city/test/make-fixtures.mjs. It is no measure of real people.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from '../../../tools/auto/browser.mjs';
import { chance } from '../../../tools/auto/chance.mjs';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';

const [n = 12, which = 'all'] = process.argv.slice(2);
const PAGES = which === 'all' ? ['article', 'tilt', 'random'] : [which];
const code = readFileSync('games/city/tools/player.js', 'utf8'), game = readFileSync('dist/extension-test/game.js', 'utf8');
const browser = await launch();
const pay = purse();
const sum = { pages: 0, chapters: 0, secs: 0, errors: 0, kinds: {} };
for (let i = from; i < from + +n; i++) {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
  page.on('pageerror', (e) => { sum.errors++; console.log('error', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && m.text().includes('[browsiege]')) { sum.errors++; console.log('error', m.text()); } });
  await page.addInitScript(chance, 7919 * (i + 1));
  const name = PAGES[i % PAGES.length];
  await page.goto(`${pathToFileURL(resolve(`games/city/test/fixtures/${name}.html`)).href}?auto=${i}`);
  await page.addScriptTag({ content: game });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
  await page.evaluate(() => { const g = window.__browsiege; g.loop.stop(); g.audio.muted = true; });
  const r = await page.evaluate(`${code};playCity({ most: 900 })`);
  const coins = await page.evaluate(() => window.__browsiege.coinsMade);
  await page.close();
  pay.add(r.done ? 'won' : 'lost', coins * 10, r.secs);
  sum.pages++; sum.chapters += +r.done; sum.secs += r.secs;
  for (const [k, t] of Object.entries(r.told)) { const s = (sum.kinds[k] ??= { n: 0, done: 0, failed: 0, late: 0, dead: 0, secs: 0, left: 0, timed: 0, spare: { min: 1e9 } }); for (const q in t) if (q === 'spare') s.spare.min = Math.min(s.spare.min, t.spare.min); else s[q] += t[q]; }
  console.log(`${name} ${i}: ${r.done ? 'all done' : `left over: ${JSON.stringify(r.open)}`} after ${Math.round(r.secs)} s  ${Object.entries(r.told).map(([k, t]) => `${k} ${t.done}/${t.n}`).join(' ')}`);
}
await browser.close();
console.log(`${sum.chapters} of ${sum.pages} pages done`);
for (const [k, t] of Object.entries(sum.kinds)) console.log(`${k.padEnd(10)} ${t.done} done in ${t.n} tries (late ${t.late}, knocked out ${t.dead}), ${(t.secs / (t.done || 1)).toFixed(0)} s each${t.timed ? `, ${Math.round((t.left / t.timed) * 100)}% of the time left, least ${t.spare.min.toFixed(1)} s` : ''}`);
tell({ ...sum, pay: pay.sum });
