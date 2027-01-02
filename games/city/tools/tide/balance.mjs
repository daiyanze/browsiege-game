// Plays the popup tide from the first wave to the last and says how far it gets. It is no measure of real people.
// bun games/city/tools/tide/balance.mjs [runs] [desk|phone] [keen|slow|still] [hero, or all in turn]
// The rules live on a web page, so it needs Chrome, and the builds: bun build.mjs --test --web && bun games/city/test/make-fixtures.mjs
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from '../../../../tools/auto/browser.mjs';
import { chance } from '../../../../tools/auto/chance.mjs';
import { from, kitOf, purse, tell } from '../../../../tools/auto/tell.mjs';

const [n = 12, where = 'desk', player = 'keen', only] = process.argv.slice(2);
const res = await build({ stdin: { contents: "export { HEROES } from './games/city/src/tide/data';export { boosts } from './games/city/src/tide/boosts';export { GOODS } from './shared/content/kit'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { HEROES, boosts, GOODS } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const all = Array.isArray(HEROES) ? HEROES.map((h) => h.id ?? h) : Object.keys(HEROES);
const phone = where === 'phone', LAST = 30;
const code = readFileSync('games/city/tools/tide/player.js', 'utf8');
const browser = await launch();
const sum = { runs: 0, past10: 0, past20: 0, won: 0, secs: 0, stuck: 0, errors: 0, fell: {}, heroes: {} };
const pay = purse();
const began = performance.now();
for (let i = from; i < from + +n; i++) {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: phone ? { width: 520, height: 860 } : { width: 1360, height: 820 } });
  page.on('pageerror', (e) => { sum.errors++; console.log('error', e.message); });
  await page.addInitScript(chance, 7919 * (i + 1));
  await page.goto(pathToFileURL(resolve(phone ? 'dist/arcade/level-sale.html' : 'games/city/test/fixtures/article.html')).href);
  if (!phone) await page.addScriptTag({ content: readFileSync('dist/extension-test/game.js', 'utf8') });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
  await page.evaluate(() => { const g = window.__browsiege; if (g.dialogState) g.close(); g.loop.stop(); g.audio.muted = true; if (!g.layer) g.startTide(); });
  // Steps of five, so that a short lot meets animals from all over the list.
  const hero = only || all[(i * 5) % all.length];
  const r = await page.evaluate(`${code};playTide(${JSON.stringify({ player, weapon: (i % 3) + 1, hero, most: 600, kit: kitOf(boosts, GOODS) })})`);
  const coins = await page.evaluate(() => window.__browsiege.coinsMade);
  await page.close();
  pay.add(r.won ? 'won' : 'lost', coins * 10, r.secs);
  const got = r.won ? LAST + 1 : r.wave;
  sum.runs++; sum.secs += r.secs; sum.stuck += +!r.over; sum.past10 += +(got > 10); sum.past20 += +(got > 20); sum.won += +r.won;
  if (!r.won) sum.fell[r.wave] = (sum.fell[r.wave] || 0) + 1;
  const h = (sum.heroes[hero] ??= { n: 0, won: 0, past10: 0 }); h.n++; h.won += +r.won; h.past10 += +(got > 10);
  if (r.hangs) console.log(`run ${i} never ends: ${JSON.stringify(r.hangs)}`);
  console.log(`${hero.padEnd(10)} ${r.won ? 'won' : `fell in ${r.wave}`}  ${Math.round(r.secs)} s  ${coins} coins  ${r.arms}`);
}
await browser.close();
console.log(`${where}, ${player}: past wave 10 ${sum.past10}, past 20 ${sum.past20}, won ${sum.won} of ${sum.runs}; ${((performance.now() - began) / 1000 / n).toFixed(1)} s a run`);
tell({ ...sum, pay: pay.sum });
