// For test/online.mjs and test/two.mjs: the same banners on both pages, how many points the other one has, and who has won.
import { chart } from './src/sim.ts';
export const picks = ['blade'];
export const opts = { level: 'easy' };
export const task = ({ level }, seed) => chart(seed, level);
export const start = async (g) => { await g.waitForFunction(() => window.slash?.view, null, { timeout: 60000 }); await g.evaluate(() => document.querySelector('#start').click()); };
/** Cuts everything the right way, and leaves the letters. */
const right = (sim) => sim.s.notes.filter((n) => n.kind !== 'letter' && sim.s.tick >= n.due + n.done * n.gap).map((n) => { const w = n.ways[n.done]; return { x: { left: -1, right: 1 }[w] ?? 0, y: { up: -1, down: 1 }[w] ?? 0, ago: 0 }; });
export async function play(a, b, check, page) {
  const all = (g) => g.evaluate(() => JSON.stringify([slash.sims[0].s.seed, slash.sims[0].s.level, slash.sims[0].chart.notes]));
  check('slash: both have the same banners', (await all(a)) === (await all(b)));
  await b.evaluate((f) => { slash.drive(new Function(`return ${f}`)()); }, right.toString());
  await page.waitForTimeout(6500);
  check('slash: cuts make points for the race', await b.evaluate(() => slash.sims[0].s.score > 0 && slash.race.order.find((r) => r.me).far === slash.sims[0].s.score), await b.evaluate(() => JSON.stringify([slash.sims[0].s.score, slash.race.order])));
}
export const same = () => slash.race.order.map((r) => [r.id, Math.round(r.far / 400)]);
export const time = () => slash.race.time;
export async function lastly(b, check, page) {
  // The other page is closed, which can pause this one.
  await b.evaluate(() => { if (slash.mode === 'paused') document.querySelector('#on').click(); const [sim] = slash.sims; sim.s.notes = []; sim.s.sent = sim.chart.notes.length; sim.s.tick = sim.chart.end - 2; });
  await page.waitForTimeout(2500);
  check('slash: the end says who has the most', await b.evaluate(() => slash.mode === 'done' && !document.querySelector('#stand').hidden && document.querySelector('#stand').textContent.length > 8), await b.evaluate(() => [slash.mode, document.querySelector('#stand').textContent].join()));
}
