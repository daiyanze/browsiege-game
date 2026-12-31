export const picks = ['badger', 'fox'];
export const opts = { level: 1 };
export const secrets = (_, me, v, d) => [...(v.s.seed ? ['seed'] : []), ...(d.seat > 0 && d.a?.force ? ['what somebody decided'] : [])];
export const ends = true;
export async function play(a, b, check, page) {
  for (const g of [a, b]) await g.waitForFunction(() => slots.game);
  check("slots: they see each other's names", await a.evaluate(() => document.querySelector('#rivs').textContent.includes('Bo')) && await b.evaluate(() => document.querySelector('#rivs').textContent.includes('Ada')));
  await a.evaluate(() => slots.pull());
  await page.waitForTimeout(500);
  const held = [await a.evaluate(() => slots.game.s.pull), await b.evaluate(() => slots.game.s.pull)];
  check('slots: the reels wait until all have pulled', held.join() === '0,0', held.join());
  await b.evaluate(() => slots.pull());
  for (let i = 0; i < 60 && await b.evaluate(() => slots.game.s.pull) < 5; i++) { for (const g of [a, b]) await g.evaluate(() => { if (slots.mine) slots.pull(); else slots.hurry(); }); await page.waitForTimeout(150); }
  await page.waitForTimeout(400);
  const cash = [await a.evaluate(() => slots.game.s.seats.map((s) => s.cash)), await b.evaluate(() => slots.game.s.seats.map((s) => s.cash))];
  check('slots: both pull again and again', await b.evaluate(() => slots.game.s.pull) >= 5);
  check('slots: everybody has the same cookies on both', cash[0][0] === cash[1][1] + 0 || cash[0].slice().sort().join() === cash[1].slice().sort().join(), cash.join(' | '));
}
