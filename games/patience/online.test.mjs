// For test/online.mjs and test/two.mjs: the same deal on both pages, how far the other one is, and who was first.
import { GAMES } from './src/games/index.ts';
import { Search } from './src/solve.ts';
export const opts = { id: 'golf', mode: 0, no: 7 };
export const task = ({ id, mode, no }) => GAMES.find((g) => g.id === id).deal(no, mode).p;
export const start = async (g) => { await g.waitForFunction(() => window.patience, null, { timeout: 60000 }); await g.evaluate(() => { patience.choose('golf'); document.querySelector('#start').click(); }); };
/** Goes on by what the solver says, so many moves or to the end. */
async function solve(g, n) {
  const golf = GAMES.find((x) => x.id === 'golf'), s = new Search(golf, await g.evaluate(() => patience.s), 0);
  while (!s.look(1000));
  await g.evaluate((all) => { for (const m of all) if (!patience.over) patience.move(m); }, s.path.flat().slice(0, n));
}
export async function play(a, b, check, page) {
  const deal = (g) => g.evaluate(() => JSON.stringify(patience.s.p));
  check('patience: both have the same deal', (await deal(a)) === (await deal(b)));
  await solve(b, 12);
  await page.waitForTimeout(300);
  check('patience: there is no hint in a race', await a.evaluate(() => document.querySelector('#b-hint').hidden));
}
export const same = () => patience.race.order.map((r) => [r.id, r.far]);
export const time = () => patience.race.time;
export async function lastly(b, check, page) {
  await solve(b, 200);
  await page.waitForTimeout(2500);
  check('patience: whoever clears it is told so', await b.evaluate(() => patience.page === 'done' && patience.race.first.me && document.querySelector('#won').textContent.length > 3));
}
