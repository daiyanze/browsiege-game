// For test/online.mjs and test/two.mjs.
export const picks = ['badger', 'fox'];
export const opts = { level: 1, sides: 4, planes: 4, take: 1 };
/** How two pages come apart. */
export const stir = ({ g }) => { g.s.lost[0]++; };
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.waitForFunction(() => flight.game);
  check('flight: they see each other\'s names', await a.evaluate(() => document.querySelector('#plates').textContent.includes('Bo')) && await b.evaluate(() => document.querySelector('#plates').textContent.includes('Ada')));
  for (let i = 0; i < 80 && await b.evaluate(() => flight.game.s.n) < 14; i++) { for (const g of [a, b]) await g.evaluate(() => { flight.hurry(); if (flight.mine) flight.press(); }); await page.waitForTimeout(150); }
  check('flight: both play on', await b.evaluate(() => flight.game.s.n) >= 14);
  let same = false;
  for (let i = 0; i < 30 && !same; i++) { const [x, y] = await Promise.all([a, b].map((g) => g.evaluate(() => { flight.hurry(); return JSON.stringify(flight.game.s); }))); same = x === y; await page.waitForTimeout(60); }
  check('flight: the same board on both', same);
}
/** With the other one gone, the computer moves for them. */
export const time = () => { for (let i = 0; i < 8; i++) { flight.hurry(); if (flight.mine) flight.press(); } return flight.game.s.n; };
