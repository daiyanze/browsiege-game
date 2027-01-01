// For test/online.mjs and test/two.mjs: the same tabs on both pages, how far the other one is, and who has won.
import { Sim } from './src/sim.ts';
export const opts = { level: 9, hard: 'normal' };
export const task = ({ level, hard }, seed) => new Sim(seed, level, hard).s;
export const start = async (g) => { await g.waitForFunction(() => window.pairs, null, { timeout: 60000 }); await g.evaluate(() => { document.querySelector('#levels [data-value="7"]').click(); document.querySelector('#start').click(); }); };
/** Closes so many pairs, one with each step. */
const clear = (g, n) => g.evaluate((n) => new Promise((ok) => { pairs.byHand((sim) => { const p = n-- > 0 && sim.pair(); if (!p) { pairs.byHand(null); ok(); return {}; } return { pair: [p[0].id, p[1].id] }; }); }), n);
export async function play(a, b, check, page) {
  const tabs = (g) => g.evaluate(() => JSON.stringify([pairs.sim.s.level, pairs.sim.s.seed, pairs.sim.s.at]));
  check('pairs: both have the same tabs, on the level of the one who leads', (await tabs(a)) === (await tabs(b)) && (await a.evaluate(() => pairs.sim.s.level)) === 7);
  await clear(b, 12);
  await page.waitForTimeout(400);
  check('pairs: the other one hears how far it is', await a.evaluate(() => pairs.race.order[0].far === 25 && !pairs.race.order[0].me && /25%/.test(document.querySelector('#rivals').textContent)));
  check('pairs: a pause stops the tabs, not the race', await b.evaluate(async () => { document.querySelector('#pause').click(); const t = pairs.race.time; await new Promise((r) => setTimeout(r, 100)); const ok = pairs.mode === 'paused' && pairs.race.time > t; document.querySelector('#on').click(); return ok; }));
}
export const same = () => pairs.race.order.map((r) => [r.id, r.far]);
export const time = () => pairs.race.time;
export async function lastly(b, check, page) {
  // The other page is closed, which can pause this one.
  await b.evaluate(() => { if (pairs.mode === 'paused') document.querySelector('#on').click(); });
  await clear(b, 99);
  await page.waitForTimeout(1800);
  check('pairs: whoever is through first is told so', await b.evaluate(() => pairs.mode === 'done' && pairs.race.first.me && !document.querySelector('#stand').hidden && document.querySelector('#stand').textContent.length > 8));
}
