// For the online.test.mjs of card games: both people play by the hints of the page, and neither ever sees the other's cards.
/** `name` is what the page is called on its window, `across` the place in which the other one is seen by the first and by the second. */
export function table(name, across = ['s2', 's2']) {
  const turn = (g) => g.evaluate((name) => {
    const h = window[name];
    if (!h.mine) return false;
    const all = () => [...document.querySelectorAll('#acts button:not(:disabled)')], had = h.game.s.log.length;
    const press = (key) => dispatchEvent(new KeyboardEvent('keydown', { code: key, bubbles: true }));
    document.activeElement?.blur?.();
    press('KeyH');
    const go = document.querySelector('#acts .go:not(:disabled)') ?? all()[0];
    go?.click();
    return had;
  }, name);
  return {
    ends: true,
    async play(a, b, check, page) {
      for (const g of [a, b]) await g.waitForFunction((n) => window[n].game, name);
      const look = (g) => g.evaluate((n) => ({ hands: window[n].game.s.hands, seed: window[n].game.s.seed }), name), [x, y] = [await look(a), await look(b)];
      check(`${name}: each sees only their own cards`, [x, y].every(({ hands: h, seed }) => h[0].every((c) => c >= 0) && h.slice(1).flat().every((c) => c < 0) && !seed) && !x.hands[0].some((c) => y.hands[0].includes(c)));
      let mine = 0;
      // Longer where the cards fall so that one is seldom asked.
      for (let i = 0; i < (mine > 2 ? 110 : 330); i++) { if (await turn(a) !== false) mine++; if (await turn(b) !== false) mine++; await page.waitForTimeout(120); }
      check(`${name}: both play, and the game goes on`, mine > 2, `${mine} turns`);
      const names = [await a.evaluate((s) => document.querySelector(`#${s} b`).textContent, across[0]), await b.evaluate((s) => document.querySelector(`#${s} b`).textContent, across[1])];
      check(`${name}: they see each other's names where they sit`, names.join() === 'Bo,Ada', names.join());
    },
  };
}
/** Cards of others, in anything that place `me` is told, where a table has `g.s.hands` and shows everything once a hand is over. */
export const secrets = ({ g: { s } }, me, v) => {
  if (v.s.end) return [];
  // What is told may be older than the table, on which cards only ever get fewer, so a new deal says nothing.
  const theirs = new Set(s.hands.flatMap((h, p) => (p === me ? [] : h))), mine = new Set(v.s.hands[0]);
  return [...v.s.hands.slice(1).flat().filter((c) => c >= 0), ...(v.s.log.flatMap((e) => e.cards ?? []).length ? [] : v.s.hands[0].filter((c) => theirs.has(c) && !mine.has(c))), ...(v.s.seed ? ['seed'] : [])];
};
