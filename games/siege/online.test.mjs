// For test/online.mjs and test/two.mjs: what somebody might place, and what both have to see.
const KINDS = ['badger', 'kangaroo', 'fox', 'croc', 'flamingo', 'octopus'];
export const picks = [null];
export const opts = { level: 1 };
export const press = (r) => ({ o: r() < 0.6 ? null : r() < 0.5 ? { do: 'place', kind: KINDS[Math.floor(r() * 6)], x: Math.floor(r() * 14), y: Math.floor(r() * 9) } : [{ do: 'call' }, { do: 'raise', id: 100 + Math.floor(r() * 9) }, { do: 'turn', id: 100 + Math.floor(r() * 9) }, { do: 'sell', id: 100 + Math.floor(r() * 9) }][Math.floor(r() * 4)] });
export const steps = 2400;
export const keys = [];
export const start = async (g) => { await g.waitForSelector('button[data-first]:visible', { timeout: 60000 }); await g.evaluate(() => document.querySelector('button[data-first]').click()); };
/** Each places an animal, and one of them calls the wave. */
export async function play(a, b, check, page) {
  const put = (g, n) => g.evaluate((n) => { const l = __siege, { sim } = l; let k = 0; for (let y = 0; y < sim.map.rows; y++) for (let x = 0; x < sim.map.cols; x++) if (typeof sim.fits([[x, y]]) !== 'string' && k++ === n) return l.order({ do: 'place', kind: 'badger', x, y }); }, n);
  await put(a, 3); await put(b, 9);
  await page.waitForTimeout(600);
  const pets = (g) => g.evaluate(() => __siege.sim.s.pets.map((p) => [p.x, p.y].join()).sort().join(' '));
  const [x, y] = [await pets(a), await pets(b)];
  check('siege: what both have placed stands on both pages', x === y && x.split(' ').length === 2, `${x} | ${y}`);
  await b.evaluate(() => document.querySelector('#go').click());
  for (const g of [a, b]) await g.waitForFunction(() => __siege.sim.s.phase === 'wave', null, { timeout: 15000 });
  await page.waitForTimeout(3000);
}
export const same = () => { const { s } = __siege.sim; return [s.phase, s.wave, s.money, s.pets.length, s.bugs.length, Math.round(s.tick / 15)]; };
export const near = (a, b) => a[0] === b[0] && a[1] === b[1] && a[3] === b[3] && Math.abs(a[4] - b[4]) < 3 && Math.abs(a[5] - b[5]) < 4;
/** For test/friends-mods.mjs: the first sample, rush.json, has quicker popups. */
export const modded = () => __siege.mod?.id === 'rush' && __siege.sim.s.lives <= 10;
