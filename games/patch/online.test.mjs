// For test/online.mjs and test/two.mjs: who somebody might pick, how two pages come apart, and a first day with a friend.
export const picks = ['badger', 'badger'];
export const opts = { hard: 1 };
export const stir = (g) => { g.g.players[0].res.bytes += 1; };
export const start = async (g) => { await g.waitForFunction(() => window.patch && document.querySelector('#start'), null, { timeout: 60000 }); await g.evaluate(() => document.querySelector('#start').click()); };
/** One builds something and ends the day, then the other one does. */
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.evaluate(() => { patch.rate = 6; });
  const day = async (g, other, side) => {
    await g.waitForFunction(() => patch.ready, null, { timeout: 15000 });
    check(`patch: only one moves at a time (${side})`, await other.evaluate(() => !patch.ready));
    await g.evaluate(() => { const { game } = patch, t = game.town(game.g.human)[0]; patch.order({ do: 'build', what: 'wall' }) || patch.order({ do: 'build', what: 'd1b' }); patch.endDay(); });
  };
  await day(a, b, 0); await day(b, a, 1);
  await a.waitForFunction(() => patch.ready && patch.game.g.day === 2, null, { timeout: 15000 });
  await page.waitForTimeout(300);
}
export const same = () => { const { g } = patch.game; return { ...g, human: 0, world: g.world.nodes.length }; };
/** With the other one gone, the computer moves for them. */
export const time = () => { if (patch.ready) patch.endDay(); return patch.game.g.day; };
