const KINDS = ['pig', 'beaver', 'goat', 'hamster', 'frog', 'owl', 'duck', 'rabbit', 'squirrel'];
export const picks = ['site', 'night', 'drawn'];
export const opts = { level: 'normal', size: 2, versus: true };
export const press = (r) => ({ o: r() < 0.5 ? null : r() < 0.6 ? { do: 'place', kind: KINDS[Math.floor(r() * 9)], x: Math.floor(r() * 18) / 2, y: Math.floor(r() * 12) / 2 } : [{ do: 'hire', n: 0 }, { do: 'ready' }, { do: 'thread' }, { do: 'host', part: 'hp' }][Math.floor(r() * 4)] });
export const steps = 2700;
export const keys = [];
/** Both place an animal and say that they are ready: the wave comes to both. */
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.evaluate(() => { const l = __legion; l.see({ lane: l.ME }); l.put(l.sim.s.players[l.ME].kinds[0], [2, 3]); });
  // Each page shows it when the other's word has come, which takes a while on a slow computer.
  const people = await Promise.all([a, b].map((g) => g.evaluate(() => __legion.ME)));
  for (const g of [a, b]) await g.waitForFunction((who) => who.every((p) => __legion.sim.s.players[p].pets.some((q) => q.x === 2 && q.y === 3)), people, { timeout: 5000 }).catch(() => {});
  const pets = (g) => g.evaluate(() => __legion.sim.s.players.map((p) => p.pets.filter((q) => q.x === 2 && q.y === 3).length));
  const [x, y] = [await pets(a), await pets(b)], who = [await a.evaluate(() => __legion.ME), await b.evaluate(() => __legion.ME)];
  check('legion: what both have placed stands on both pages', who[0] !== who[1] && who.every((p) => x[p] && y[p]), `${x} | ${y} | ${who}`);
  await b.evaluate(() => document.querySelector('#go').click());
  await b.waitForFunction(() => /1\/2/.test(document.querySelector('#go').textContent), null, { timeout: 5000 }).catch(() => {});
  check('legion: one who is ready waits for the other', await b.evaluate(() => /1\/2/.test(document.querySelector('#go').textContent) && __legion.sim.s.phase === 'break'), await b.evaluate(() => document.querySelector('#go').textContent));
  await a.evaluate(() => document.querySelector('#go').click());
  for (const g of [a, b]) await g.waitForFunction(() => __legion.sim.s.phase === 'fight', null, { timeout: 15000 });
  await page.waitForTimeout(4000);
}
export const same = () => { const s = __legion.sim.s; return [s.players.map((p) => p.squad), s.wave, s.phase, s.zones.map((z) => z.length), Math.round(s.tick / 15)]; };
export const near = (a, b) => a[0].join() === b[0].join() && a[1] === b[1] && a[2] === b[2] && a[3].every((n, i) => Math.abs(n - b[3][i]) < 4) && Math.abs(a[4] - b[4]) < 3;
/** People in a team, for the rules. */
export const sides = 2;
