export const picks = ['badger', 'fox'];
export const opts = { level: 0 };
export const secrets = ({ g }, me, v) => {
  const open = v.s.open || v.s.end;
  return [...(open ? [] : v.s.hole.slice(1).flat().filter((c) => c >= 0)), ...(v.s.end && !v.s.end.shown ? v.s.hole.slice(1).flat().filter((c) => c >= 0) : []), ...v.s.hole.filter((_, p) => p && v.s.folded[p]).flat().filter((c) => c >= 0), ...v.s.deck, ...(v.s.seed ? ['seed'] : [])];
};
export const ends = true;
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.waitForFunction(() => poker.game);
  const look = (g) => g.evaluate(() => ({ hole: poker.game.s.hole, deck: poker.game.s.deck, names: [...document.querySelectorAll('.seat b')].map((e) => e.textContent) })), [x, y] = [await look(a), await look(b)];
  check('poker: each sees only their own cards', [x, y].every(({ hole: h, deck }) => h[0].every((c) => c >= 0) && h.slice(1).flat().every((c) => c < 0) && !deck.length) && !x.hole[0].some((c) => y.hole[0].includes(c)));
  check("poker: they see each other's names", x.names.includes('Bo') && y.names.includes('Ada'), x.names.join());
  const sum = (g) => g.evaluate(() => poker.game.s.stacks.reduce((n, x) => n + x) + (poker.game.s.end ? 0 : poker.game.s.put.reduce((n, x) => n + x)));
  const start = await a.evaluate(() => poker.game.s.hand), cookies = await sum(a);
  let mine = 0;
  // Nobody goes all in, or the whole game may be over at once where a mod gives them little.
  for (let i = 0; i < 200 && await a.evaluate(() => poker.game.s.hand) < start + 2; i++) {
    for (const g of [a, b]) mine += await g.evaluate(() => { const on = poker.mine; const { bets, stacks } = poker.game.s, fold = document.querySelector('#b-fold'); if (on) (fold && !fold.disabled && Math.max(...bets) - bets[0] > stacks[0] / 5 ? fold : document.querySelector('#b-call')).click(); else poker.hurry(); return +on; });
    await page.waitForTimeout(100);
  }
  const hands = [await a.evaluate(() => poker.game.s.hand), await b.evaluate(() => poker.game.s.hand)];
  check('poker: both play, hand after hand', mine > 3 && Math.min(...hands) > start, `${mine} turns, hands ${hands}`);
  const all = await Promise.all([a, b].map(sum));
  check('poker: no cookie is lost', cookies > 0 && all.every((n) => n === cookies), `${cookies} ${all}`);
}
