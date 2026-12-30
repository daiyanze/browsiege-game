// The players of the computer: how they bet, how they play their cards, and what they make of the others.
import { Rng } from '../../../shared/engine';
import { HOUSE, count, guess, worth, type Act, type Card, type View } from './rules';

/** How somebody bets. How well they play is a matter of the level. */
export type StyleId = 'miser' | 'steady' | 'gambler' | 'copycat' | 'reader';
export const STYLES: StyleId[] = ['miser', 'steady', 'gambler', 'copycat', 'reader'];
/** `table`: plays by the best table there is, else by its own number alone. `slips`: how often it does what comes to mind. `tries`: how often it plays a last hand through in its head. */
export interface Skill { table: boolean; slips: number; tries: number }
export const SKILLS: Skill[] = [{ table: false, slips: 0.12, tries: 0 }, { table: true, slips: 0.04, tries: 0 }, { table: true, slips: 0, tries: 90 }];

/** What wins most in the long run against this card of the bank (1 is an ace). It is common knowledge, worked out in the 1950s. */
export function table(cards: readonly Card[], bank: number, double: boolean, split: boolean): 'hit' | 'stand' | 'double' | 'split' {
  const { n, soft } = count(cards), low = bank >= 2 && bank <= 6;
  if (split) {
    const p = worth(cards[0]);
    if (p === 1 || p === 8 || (p === 9 && ![1, 7, 10].includes(bank)) || ((p === 2 || p === 3 || p === 7) && bank >= 2 && bank <= 7) || (p === 6 && low) || (p === 4 && (bank === 5 || bank === 6))) return 'split';
  }
  if (soft) {
    if (double && ((n >= 17 && n <= 18 && bank >= 3 && bank <= 6) || (n >= 15 && n <= 16 && bank >= 4 && bank <= 6) || (n < 15 && (bank === 5 || bank === 6)))) return 'double';
    return n >= 19 || (n === 18 && bank >= 2 && bank <= 8) ? 'stand' : 'hit';
  }
  if (n >= 17) return 'stand';
  if (double && ((n === 11 && bank !== 1) || (n === 10 && bank >= 2 && bank <= 9) || (n === 9 && bank >= 3 && bank <= 6))) return 'double';
  return n >= 13 ? (low ? 'stand' : 'hit') : n === 12 && bank >= 4 && bank <= 6 ? 'stand' : 'hit';
}
const usual = (v: View): Act => ({ do: table(v.hands[v.ask][v.at].cards, worth(v.bank[0]), v.double, v.split) });
/** How likely one more card is too much. */
export function risk(cards: readonly Card[]): number { let n = 0; for (let c = 0; c < 52; c += 4) if (count([...cards, c]).n > 21) n++; return n / 13; }

/** A bet that may be made, near this one. */
export function round(n: number, least: number, most: number): number { const x = Math.round(n / HOUSE.step) * HOUSE.step; return x >= most ? most : Math.max(least, x); }
/** What somebody has with everything on the table. */
const whole = (v: View, p: number) => v.stacks[p] + (v.phase === 'bet' ? v.bets[p] : v.hands[p].reduce((n, h) => n + h.bet, 0));

/** How likely this keeps the seat at the table when somebody has to leave after this hand: the rest is played through many times with other cards. */
export function stays(v: View, a: Act, tries: number, rng: Rng): number {
  let n = 0;
  for (let t = 0; t < tries; t++) {
    const g = guess(v, rng), s = g.s;
    if (!g.act(v.seat, a)) return -1;
    while (!s.end) {
      if (s.ask < 0) { g.next(); continue; }
      const p = s.ask;
      if (s.phase === 'bet') { const { least, most } = g.range(); g.act(p, { do: 'bet', n: round(most * 0.12, least, most) }); } else { const { double, split } = g.can(); g.act(p, { do: table(s.hands[p][s.at].cards, worth(s.bank[0]), double, split) }); }
    }
    n += s.gone.includes(v.seat) ? 0 : s.end.tie ? 0.5 : 1;
  }
  return n / tries;
}
/** Bets worth a thought: little, some, much, and just enough to get past others. */
function bets(v: View): number[] {
  const most = v.stacks[v.seat], least = Math.min(most, v.least), others = v.order.filter((p) => p !== v.seat).map((p) => whole(v, p) - most);
  return [...new Set([least, most * 0.15, most * 0.3, most * 0.5, most, ...others.flatMap((d) => (d > 0 ? [d + HOUSE.step, d + v.least + HOUSE.step] : []))].map((n) => round(n, least, most)))];
}
/** The best of these for staying at the table. The first wins if none is clearly better. */
export function safest(v: View, tries: number, rng: Rng): { act: Act; stays: number } {
  const acts: Act[] = v.phase === 'bet' ? bets(v).map((n) => ({ do: 'bet', n })) : ([usual(v), { do: 'hit' }, { do: 'stand' }, ...(v.double ? [{ do: 'double' }] : []), ...(v.split ? [{ do: 'split' }] : [])] as Act[]).filter((a, i, l) => l.findIndex((b) => b.do === a.do) === i);
  let best = { act: acts[0], stays: stays(v, acts[0], tries, rng) };
  for (const act of acts.slice(1)) { const n = stays(v, act, tries, rng); if (n > best.stays + 0.03) best = { act, stays: n }; }
  return best;
}

function wager(v: View, style: StyleId, rng: Rng): number {
  const most = v.stacks[v.seat], others = v.order.filter((p) => p !== v.seat), before = v.order[v.order.indexOf(v.seat) - 1];
  if (style === 'miser') return v.least;
  if (style === 'gambler') return most * rng.range(0.15, 0.45);
  if (style === 'copycat') return before === undefined ? most * 0.1 : v.bets[before];
  if (style === 'steady') return most * 0.1;
  // The reader looks at who is last, and at how many hands are left to pass them.
  const low = Math.min(...others.map((p) => whole(v, p))), behind = low - most;
  if (behind >= 0) return v.until === 1 ? behind + v.least * 2 : behind / v.until + v.least * 1.5;
  return v.until === 1 ? v.least : Math.max(v.least, most * 0.08);
}
/** What this one does now. The same view and seed always give the same. */
export function decide(v: View, style: StyleId, skill: Skill, seed: number): Act {
  const rng = new Rng(seed);
  const slip = rng.next() < skill.slips;
  if (skill.tries && v.until === 1) return safest(v, skill.tries, rng).act;
  if (v.phase === 'bet') { const most = v.stacks[v.seat]; return { do: 'bet', n: round(wager(v, style, rng) * (slip ? 2 : 1), Math.min(most, v.least), most) }; }
  const { cards } = v.hands[v.ask][v.at], { n } = count(cards);
  if (slip) return { do: n < 12 || (n < 17 && rng.next() < 0.5) ? 'hit' : 'stand' };
  return skill.table ? usual(v) : { do: n < 16 ? 'hit' : 'stand' };
}
