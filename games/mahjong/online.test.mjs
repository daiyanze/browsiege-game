export const picks = ['badger', 'fox'];
export const opts = { level: 0, rule: 'sc', length: 4, swaps: true };
/** Tiles that somebody else holds or that are still in the wall, in anything that place `me` is told. */
export const secrets = ({ g: { s } }, me, v, did) => {
  const shut = !['scored', 'over'].includes(v.s.phase), hidden = new Set([...s.hands.flatMap((h, p) => (p === me ? [] : h)), ...s.wall, ...(s.rule === 'gb' ? s.melds.flatMap((l, p) => (p === me ? [] : l.filter((m) => m.hidden).flatMap((m) => m.tiles))) : [])]);
  const told = [...v.s.hands.flat(), ...v.s.wall, v.s.drawn, ...v.s.given.flatMap((c) => c ?? []), ...v.s.got.flat(), ...v.s.melds.flat().flatMap((m) => m.tiles), ...v.s.news.map((n) => n.c ?? -1), ...(did.seat ? [did.a?.tile ?? -1, ...(did.a?.tiles ?? [])] : [])];
  // What one gave away oneself, one knows. And what is told may be older than what the real table holds by now.
  const mine = new Set([...(v.s.given[0] ?? []), ...v.s.hands[0]]);
  return shut ? [...told.filter((c) => c >= 0 && hidden.has(c) && !mine.has(c)), ...(v.s.seed ? ['seed'] : []), ...(did.seat && did.a?.do === 'kong' ? ['kong'] : [])] : v.s.seed ? ['seed'] : [];
};
const go = (g) => g.evaluate(() => { const m = window.mahjong; if (!m.mine) return; m.suggest(); (document.querySelector('#acts .meant') ?? document.querySelector('#acts .go:not(:disabled)'))?.click(); });
export const play = async (a, b, check, page) => {
  await b.waitForFunction(() => window.mahjong.game);
  const hands = await Promise.all([a, b].map((g) => g.evaluate(() => window.mahjong.game.s.hands)));
  check('mahjong: each sees only their own tiles', hands.every((h) => h[0].every((c) => c >= 0) && h.slice(1).flat().every((c) => c < 0)) && !hands[0][0].some((c) => hands[1][0].includes(c)));
  for (let i = 0; i < 90; i++) { await go(a); await go(b); await page.waitForTimeout(150); }
  check('mahjong: tiles are thrown', await b.evaluate(() => window.mahjong.game.s.rivers.flat().length + window.mahjong.game.s.melds.flat().length) > 4);
  check('mahjong: they sit opposite each other, by their names', await a.evaluate(() => document.querySelector('#s2 b').textContent) === 'Bo' && await b.evaluate(() => document.querySelector('#s2 b').textContent) === 'Ada');
};
export const ends = true;
