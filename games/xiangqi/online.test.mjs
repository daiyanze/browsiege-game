export const picks = ['badger', 'fox'];
export const opts = { level: 0 };
/** A match can be over after some forty moves, so one side comes apart sooner than usual. */
export const early = 12;
export const stir = (m) => { m.s.no = 77; };
export const same = () => window.xiangqi.match.s.log.join();
/** Whoever has the move takes the first one there is, with a real press on the board. */
const step = (g) => g.evaluate(() => {
  const x = window.xiangqi;
  if (!x.mine || x.view.moving) return false;
  const m = x.match.p.moves(), n = m[(x.match.count * 7) % m.length], c = document.getElementById('board'), r = c.getBoundingClientRect();
  for (const cell of [x.rules.from(n), x.rules.to(n)]) { const [px, py] = x.view.spot(cell), at = { clientX: r.left + px, clientY: r.top + py, pointerId: 1, pointerType: 'mouse', bubbles: true }; c.dispatchEvent(new PointerEvent('pointerdown', at)); c.dispatchEvent(new PointerEvent('pointerup', at)); }
  return true;
});
const both = (a, b, f, arg) => Promise.all([a, b].map((g) => g.evaluate(f, arg)));
export const play = async (a, b, check, page) => {
  for (const g of [a, b]) await g.waitForFunction(() => window.xiangqi.match && window.xiangqi.mode === 'play');
  const [ma, mb] = await both(a, b, () => window.xiangqi.me);
  check('xiangqi: one has red, the other black, and both sit at the bottom', ma !== mb && (await both(a, b, () => { const x = window.xiangqi, k = x.match.p.board.kings[x.me]; return x.view.spot(k)[1] > x.view.spot(45)[1]; })).every(Boolean));
  let made = 0;
  for (let i = 0; i < 80 && made < 6; i++) { for (const g of [a, b]) if (await step(g)) made++; await page.waitForTimeout(120); }
  await page.waitForTimeout(400);
  const [la, lb] = await both(a, b, same);
  check('xiangqi: moves of both are on both boards', made >= 6 && la === lb && la.split(',').length === made, `${made}: ${la} | ${lb}`);
  // To take a move back the other one is asked.
  const [one, two] = (await a.evaluate(() => window.xiangqi.mine)) ? [a, b] : [b, a];
  await one.evaluate(() => document.getElementById('b-undo').click());
  await two.waitForSelector('#ask:not([hidden])', { timeout: 4000 });
  check('xiangqi: the other one is asked before a move is taken back', /Ada|Bo/.test(await two.textContent('#ask-what')), await two.textContent('#ask-what'));
  await two.evaluate(() => document.querySelector('#ask-how button').click());
  await page.waitForTimeout(500);
  const [ua, ub] = await both(a, b, same);
  check('xiangqi: and then it is gone on both', ua === ub && ua.split(',').length === made - 2, `${ua} | ${ub}`);
};
/** Goes on against the computer: a move of one's own, then an answer. */
export const time = () => { const x = window.xiangqi; if (x.mine && !x.view.moving) x.act({ do: 'move', m: x.match.p.moves()[0] }); return x.match.s.log.length; };
