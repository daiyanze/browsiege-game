// The computer pilots. They see the board and the die, and never what is rolled next.
import { HOME, TURN, cell, dice, last, route, type Game } from './rules';

/** Easy goes with any plane half of the time. Hard also looks at who could hit it. */
export const SKILLS = [{ blind: 0.55, fear: 0 }, { blind: 0.08, fear: 0.35 }, { blind: 0, fear: 1 }];
/** How likely a plane of `me` at `p` is hit before it is my turn again. */
export function danger(g: Game, me: number, p: number, gone: Set<string>): number {
  const c = cell(me, p);
  if (c < 0) return 0;
  let safe = 1;
  for (const o of g.s.seats) if (o !== me && !g.s.done.includes(o)) {
    let bad = 0;
    for (let d = 1; d <= 6; d++) if (g.s.at[o].some((q, k) => q >= 0 && q < TURN && !gone.has(`${o}.${k}`) && route(q, d).some((l) => cell(o, l.to[l.to.length - 1]) === c))) bad++;
    safe *= 1 - bad / 6;
  }
  return 1 - safe;
}
export function choose(g: Game, level: number): number {
  const { s } = g, can = g.can, k = SKILLS[level];
  if (can.length < 2) return can[0];
  if (dice(s.seed, s.n, 1) < k.blind) return can[Math.floor(dice(s.seed, s.n, 2) * can.length)];
  let best = can[0], most = -Infinity;
  for (const i of can) {
    const from = s.at[s.turn][i], legs = g.look(i), to = last(legs), hits = legs.flatMap((l) => l.hits), gone = new Set(hits.map(([o, x]) => `${o}.${x}`));
    let v = to - from;
    if (from < 0) v += 14;
    if (to === HOME) v += 24;
    // Whoever is on the last stretch can wait: only the right number helps there.
    if (from > TURN && to !== HOME) v -= 6;
    for (const [, , p] of hits) v += 10 + p;
    if (k.fear) {
      const worth = (p: number) => p + 8;
      v += k.fear * (danger(g, s.turn, from, new Set()) * worth(from) - danger(g, s.turn, to, gone) * worth(to));
    }
    if (v > most) { most = v; best = i; }
  }
  return best;
}
