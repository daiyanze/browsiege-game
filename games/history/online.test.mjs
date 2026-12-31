// For test/online.mjs and test/two.mjs: what somebody on the island might do, and what both have to see.
const WANT = ['wall', 'door', 'fire', 'turret', 'tool', 'bow', null];
export const picks = [null];
export const opts = { mode: 'rescue', level: 1 };
export const press = (r) => ({ x: r() * 2 - 1, y: r() * 2 - 1, hit: r() < 0.5, shoot: r() < 0.2, eat: r() < 0.05, place: r() < 0.2, up: r() < 0.05, raze: r() < 0.01, at: r() < 0.3 ? { x: 1500 + r() * 200, y: 1500 + r() * 200 } : null, lay: r() < 0.05, drag: r() < 0.1, ...(r() < 0.05 && { want: WANT[Math.floor(r() * 7)] }), ...(r() < 0.03 && { undo: true }) });
export const steps = 1500;
export const start = async (g) => { await g.waitForFunction(() => window.island?.screen === 'title', null, { timeout: 60000 }); await g.evaluate(() => document.querySelector('#start').click()); };
/** The one who came second builds a wall out of what both have. */
export async function play(a, b, check, page) {
  await b.evaluate(() => document.querySelector('#bar [data-kind="wall"]').click());
  await b.waitForFunction(() => island.sim.plan === 'wall', null, { timeout: 5000 });
  await page.keyboard.press('Space', { delay: 200 });
  await page.waitForTimeout(500);
  const walls = (g) => g.evaluate(() => [island.sim.builds.filter((w) => w.kind === 'wall').length, island.sim.bag.wood].join());
  const [x, y] = [await walls(a), await walls(b)];
  check('history: a wall of one stands for both, and the wood is gone for both', x === y && x[0] !== '0', `${x} | ${y}`);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(1200); await page.keyboard.up('KeyD'); await page.waitForTimeout(400);
}
export const same = () => { const { sim } = island; return [sim.crew.map((h) => [Math.round(h.x), Math.round(h.y)]), sim.bag, sim.builds.length, Math.round(sim.tick / 20)]; };
export const near = (a, b) => a[0].every((p, i) => Math.hypot(p[0] - b[0][i][0], p[1] - b[0][i][1]) < 60) && a[2] === b[2] && Math.abs(a[3] - b[3]) < 4;
