// For test/online.mjs and test/two.mjs: who somebody might pick, how two pages come apart, and a few moves with a friend.
export const picks = ['badger', 'fox'];
export const opts = { level: 0 };
export const early = 20;
export const stir = (m) => { m.s.no = 999; };
export const same = () => chess.match.s;
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.waitForFunction(() => chess.match, null, { timeout: 10000 });
  check('chess: one has white, the other black, each at the bottom', new Set([await a.evaluate(() => chess.me), await b.evaluate(() => chess.me)]).size === 2 && await a.evaluate(() => chess.view.flip === (chess.me === 1)));
  const [w, k] = (await a.evaluate(() => chess.me)) === 0 ? [a, b] : [b, a];
  const go = (g, from, to) => g.waitForFunction(() => chess.mine && !chess.view.moving, null, { timeout: 8000 }).then(() => g.evaluate(([x, y]) => { chess.tap(x, true); chess.tap(y, true); }, [from, to]));
  await go(w, 52, 36);
  check('chess: nobody moves for the other', await w.evaluate(() => { chess.tap(12, true); chess.tap(28, true); return chess.match.s.log.length; }) === 1);
  await go(k, 12, 28); await go(w, 62, 45); await go(k, 1, 18);
  await w.waitForFunction(() => chess.match.count === 4 && chess.mine, null, { timeout: 8000 });
  // White would like the move before back, and black agrees.
  await w.evaluate(() => document.getElementById('b-undo').click());
  await k.waitForSelector('#ask:not([hidden]) button'); await k.evaluate(() => document.querySelector('#ask button').click());
  await w.waitForFunction(() => chess.match.count === 2, null, { timeout: 8000 });
  check('chess: a move is taken back when the other agrees', await k.waitForFunction(() => chess.match.count === 2, null, { timeout: 8000 }).then(() => true, () => false));
  await page.waitForTimeout(300);
}
/** With the other one gone, the computer moves for them. */
export const time = () => { const m = chess.match; if (chess.mine && !chess.view.moving) chess.act({ do: 'move', m: m.p.moves()[0] }); return m.s.log.length; };
