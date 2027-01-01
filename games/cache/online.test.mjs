export const picks = [{ hero: 'fox' }, { hero: 'octopus' }, { hero: 'hamster' }];
export const opts = { many: 4, effort: 1 };
let n = 0;
/** Two cells side by side, or a try at the skill. */
export const press = (r) => { const a = Math.floor(r() * 56), side = r() < 0.5 ? 1 : 7; return { n: ++n, do: r() < 0.15 ? 'skill' : 'swap', a, b: Math.min(55, a + side) }; };
export const same = () => { const s = gems.sim.s; return [s.people.map((p) => [p.hero, p.bot]), s.people.map((p) => p.score), Math.round(s.clock / 30)]; };
export const near = (a, b) => JSON.stringify(a[0]) === JSON.stringify(b[0]) && Math.abs(a[2] - b[2]) < 3 && a[1].every((v, i) => Math.abs(v - b[1][i]) < 400);
/** The one who is left plays on, with a move of their own. */
export async function lastly(b, check) {
  const was = await b.evaluate(() => { const s = gems.sim.s; if (s.phase !== 'play') return -1; gems.act('swap', ...(gems.swaps() ?? [0, 1])); return s.people[gems.me].moves; });
  check('cache: the one who stays can still make a move', was >= 0 && await b.waitForFunction((n) => gems.sim.s.people[gems.me].moves > n, was, { timeout: 8000 }).then(() => true, () => false), `${was}`);
}
