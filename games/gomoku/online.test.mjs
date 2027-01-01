export const picks = ['badger', 'fox'];
export const opts = { level: 0, variant: 'renju' };
/** Over after thirty moves or so. */
export const early = 5;
export const stir = (m) => { m.s.no = 77; };
export const same = () => JSON.stringify([gomoku.match.s.log, gomoku.match.s.variant]);
/** Plays on when it is one's turn, so that the computer in the other seat has something to answer. */
export const time = () => { if (gomoku.mine) gomoku.tap(gomoku.match.p.moves()[40], true); return gomoku.match.count; };
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.waitForFunction(() => gomoku.match && gomoku.mode === 'play', null, { timeout: 10000 });
  const both = new Set(), count = (g) => g.evaluate(() => gomoku.match.count), turn = async () => { for (let i = 0; i < 100; i++) { for (const g of [a, b]) if (await g.evaluate(() => gomoku.mine && !gomoku.view.moving)) return g; await page.waitForTimeout(50); } return null; };
  for (let n = 0; n < 5; n++) {
    const g = await turn();
    if (!g) return check('gomoku: they take turns', false, `after ${n}`);
    both.add(g);
    await g.evaluate(() => gomoku.tap(gomoku.match.p.moves()[gomoku.match.count * 3], true));
    for (const x of [a, b]) await x.waitForFunction((n) => gomoku.match.count === n + 1, n, { timeout: 5000 });
  }
  check('gomoku: they take turns, and each sees what the other one does', both.size === 2 && await count(a) === 5);
  // Whoever asks for a move back needs the other one to agree.
  const g = await turn(), other = g === a ? b : a;
  await g.evaluate(() => document.getElementById('b-undo').click());
  await other.waitForSelector('#ask-how button', { timeout: 5000 });
  await other.evaluate(() => document.querySelector('#ask-how button').click());
  for (const x of [a, b]) await x.waitForFunction(() => gomoku.match.count === 3, null, { timeout: 5000 });
  check('gomoku: a move is taken back when the other one agrees', true);
}
