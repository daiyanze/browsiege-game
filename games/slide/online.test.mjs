// For test/online.mjs and test/two.mjs: the same road on both pages, how far the other one is, and who has won.
import { Sim } from './src/sim.ts';
export const picks = ['croc', 'fox'];
export const opts = { level: 'easy' };
export const task = ({ level }, seed) => { const { things, finds } = new Sim(seed, 'croc', level).s; return { things, finds }; };
export const start = async (g) => { await g.waitForFunction(() => window.slide?.view, null, { timeout: 60000 }); await g.evaluate(() => document.querySelector('#start').click()); };
export async function play(a, b, check, page) {
  const road = (g) => g.evaluate(() => JSON.stringify([slide.sim.s.seed, slide.sim.s.level, slide.sim.s.things.filter((t) => t.is === 'card' && t.y > 60).map((t) => [t.hero, t.x, t.y, t.max])]));
  check('slide: both have the same road', (await road(a)) === (await road(b)));
  await b.evaluate(() => { slide.sim.s.at = 55; });
  await page.waitForTimeout(500);
  check('slide: a pause stops the road, not the race', await b.evaluate(async () => { document.querySelector('#pause').click(); const t = slide.race.time; await new Promise((r) => setTimeout(r, 100)); const ok = slide.mode === 'paused' && slide.race.time > t; document.querySelector('#on').click(); return ok; }));
}
export const same = () => slide.race.order.map((r) => [r.id, Math.round(r.far / 4)]);
export const time = () => slide.race.time;
export async function lastly(b, check, page) {
  // The other page is closed, which can pause this one.
  await b.evaluate(() => { if (slide.mode === 'paused') document.querySelector('#on').click(); const s = slide.sim.s; s.team.length = 1; s.safe = 0; const step = slide.sim.step.bind(slide.sim); slide.sim.step = (i) => { step(i); slide.sim.s.safe = 0; slide.sim.hurt(1e4, 'popup'); slide.sim.step = step; }; });
  await page.waitForTimeout(2500);
  check('slide: the end says who got the furthest', await b.evaluate(() => slide.mode === 'done' && !document.querySelector('#stand').hidden && document.querySelector('#stand').textContent.length > 8), await b.evaluate(() => [slide.mode, slide.sim.s.phase, slide.sim.s.hp, document.querySelector('#stand').textContent].join()));
}
