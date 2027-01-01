export const picks = ['badger', 'fox'];
export const opts = { level: 0 };
export const secrets = (_, me, v) => [...v.s.shoe, ...(v.s.bank.length > 1 && !v.s.open && v.s.bank[1] >= 0 ? [v.s.bank[1]] : []), ...(v.s.seed ? ['seed'] : [])];
export const ends = true;
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.waitForFunction(() => blackjack.game);
  const look = (g) => g.evaluate(() => ({ s: blackjack.game.s, names: [...document.querySelectorAll('.seat b')].map((e) => e.textContent) })), [x, y] = [await look(a), await look(b)];
  check('blackjack: nobody is told the cards to come', !x.s.shoe.length && !y.s.shoe.length && !x.s.seed && !y.s.seed);
  check("blackjack: they see each other's names", x.names.includes('Bo') && y.names.includes('Ada'), x.names.join());
  let mine = 0, hidden = true;
  for (let i = 0; i < 260 && await b.evaluate(() => blackjack.game.s.dealt) < 3; i++) {
    for (const g of [a, b]) { const r = await g.evaluate(() => { const s = blackjack.game.s, on = blackjack.mine; if (on) document.querySelector(s.phase === 'bet' ? '#b-bet' : '#b-stand').click(); else blackjack.hurry(); return [+on, s.bank.length < 2 || s.open || s.bank[1] === -1]; }); mine += r[0]; hidden &&= r[1]; }
    await page.waitForTimeout(100);
  }
  const hands = [await a.evaluate(() => blackjack.game.s.dealt), await b.evaluate(() => blackjack.game.s.dealt)];
  check('blackjack: both play, hand after hand', mine > 3 && Math.min(...hands) > 1, `${mine} turns, hands ${hands}`);
  check('blackjack: the card face down is not known before it is turned', hidden);
}
