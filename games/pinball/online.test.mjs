// For test/online.mjs and test/two.mjs: the same table on both pages, how many points the other one has, and who has won.
export const picks = [0, 0];
export const opts = { table: 'router', level: 'easy' };
export const task = ({ table, level }, seed) => ({ table, level, seed });
export const start = async (g) => { await g.waitForFunction(() => window.pinball?.view, null, { timeout: 60000 }); await g.evaluate(() => { document.querySelector('#tables [data-value=router]').click(); document.querySelector('#start').click(); }); };
export async function play(a, b, check, page) {
  const at = (g) => g.evaluate(() => [pinball.sim.s.table, pinball.sim.s.level, pinball.sim.s.rng].join());
  check('pinball: both have the same table', (await at(a)) === (await at(b)) && (await at(a)).startsWith('router'), await at(b));
  await b.evaluate(() => { pinball.sim.s.score = 4321; });
  check('pinball: points are seen by the other', await a.waitForFunction(() => /4\D?321/.test(document.querySelector('#rivals').textContent), null, { timeout: 4000 }).then(() => true, () => false), await b.evaluate(() => `${pinball.mode} ${pinball.sim.s.score}`));
  check('pinball: a pause stops the table, not the race', await b.evaluate(async () => { document.querySelector('#pause').click(); const t = pinball.race.time, k = pinball.sim.s.tick; await new Promise((r) => setTimeout(r, 100)); const ok = pinball.mode === 'paused' && pinball.race.time > t && pinball.sim.s.tick === k; document.querySelector('#on').click(); return ok; }));
}
export const same = () => pinball.race.order.map((r) => [r.id, r.far]);
export const time = () => pinball.race.time;
export async function lastly(b, check, page) {
  // The other page is closed, which can pause this one.
  await b.evaluate(() => { if (pinball.mode === 'paused') document.querySelector('#on').click(); const { s } = pinball.sim; s.left = 1; s.save = s.feed = 0; for (const q of s.balls) { q.rail = q.hole = -1; q.y = 999; } });
  await page.waitForTimeout(2500);
  check('pinball: the end says who has the most', await b.evaluate(() => pinball.mode === 'done' && !document.querySelector('#stand').hidden && document.querySelector('#stand').textContent.length > 8), await b.evaluate(() => [pinball.mode, document.querySelector('#stand').textContent].join()));
}
