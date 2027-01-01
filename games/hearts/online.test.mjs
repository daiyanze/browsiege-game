export const picks = ['badger', 'fox'];
export const opts = { level: 0, limit: 50 };
/** Cards that somebody else holds, in anything that place `me` is told. */
export const secrets = ({ g: { s } }, me, v, did) => {
  const theirs = new Set(s.hands.flatMap((h, p) => (p === me ? [] : h))), told = [...v.s.hands.flat(), ...v.s.given.flatMap((c) => c ?? []), ...v.s.got.flat(), ...(did.seat && did.a?.cards ? did.a.cards : [])];
  // What one gave away oneself, one knows. And what is told may be older than what the real table holds by now.
  const mine = new Set([...(v.s.given[0] ?? []), ...v.s.hands[0]]);
  return [...told.filter((c) => theirs.has(c) && !mine.has(c)), ...(v.s.seed ? ['seed'] : [])];
};
const card = (g) => g.evaluate(() => { const h = window.hearts; if (!h.mine) return false; const b = [...document.querySelectorAll('#hand .card')].filter((x) => x.getAttribute('aria-disabled') !== 'true' && x.getAttribute('aria-pressed') !== 'true'); const go = () => document.querySelector('#acts .go'); for (let i = 0; i < 9 && !h.picked.length || i < 9 && go()?.disabled; i++) b.shift()?.click(); go()?.click(); return true; });
export const play = async (a, b, check, page) => {
  await b.waitForFunction(() => window.hearts.game);
  const hands = await Promise.all([a, b].map((g) => g.evaluate(() => window.hearts.game.s.hands)));
  check('hearts: each sees only their own cards', hands.every((h) => h[0].every((c) => c >= 0) && h.slice(1).flat().every((c) => c < 0)) && !hands[0][0].some((c) => hands[1][0].includes(c)));
  for (let i = 0; i < 90; i++) { await card(a); await card(b); await page.waitForTimeout(150); }
  check('hearts: tricks are taken', await b.evaluate(() => window.hearts.game.s.tricks.length) > 1);
  check('hearts: they sit opposite each other, by their names', await a.evaluate(() => document.querySelector('#s2 b').textContent) === 'Bo' && await b.evaluate(() => document.querySelector('#s2 b').textContent) === 'Ada');
};
export const ends = true;
