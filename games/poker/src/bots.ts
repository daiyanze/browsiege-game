// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Rng } from '../../../shared/engine';
import { CHART } from './chart';
import { PAIR, RANKS, draws, kindOf, rank, score, suit, type Card } from './hand';
import { type Act, type Said, type View } from './rules';

/** The way somebody plays. 1 is usual for the first two, 0 for the others. */
export interface Style {
  /** How many hands it plays. */
  loose: number;
  /** How often it raises where others would call, from 0 to 1. */
  raise: number;
  /** How much it likes to bet and raise, and to call, in parts of the pot. */
  bold: number;
  stick: number;
  /** How often it takes a bad hand for a chance to frighten the others away. */
  bluff: number;
  /** Whether it plays against what it has seen of the others. */
  learns?: boolean;
}
export type StyleId = 'rock' | 'hunter' | 'caller' | 'liar' | 'reader';
export const STYLES: Record<StyleId, Style> = {
  rock: { loose: 0.6, raise: 0.4, bold: -0.05, stick: -0.05, bluff: 0.02 },
  hunter: { loose: 0.85, raise: 1, bold: 0.08, stick: 0, bluff: 0.2 },
  caller: { loose: 2.3, raise: 0.12, bold: -0.14, stick: 0.14, bluff: 0.02 },
  liar: { loose: 1.45, raise: 0.85, bold: 0.05, stick: 0, bluff: 0.5 },
  reader: { loose: 1.05, raise: 0.85, bold: 0.02, stick: 0, bluff: 0.2, learns: true },
};
export interface Skill {
  /** How far off its judgement is. */
  noise: number;
  /** How many ways the cards may fall it looks at. */
  deals: number;
  /** What it makes of what the others did: nothing, what they came in with, or every bet. */
  reads: 0 | 1 | 2;
}
export const SKILLS: Skill[] = [
  { noise: 0.16, deals: 60, reads: 0 },
  { noise: 0.06, deals: 160, reads: 1 },
  { noise: 0.015, deals: 420, reads: 2 },
];

// ---- before the flop ------------------------------------------------------------------------------
/** For every two ranks and suited or not: how many of all hands are better, 0 to 1. */
const BETTER = new Float32Array(13 * 13 * 2);
const slot = (a: number, b: number, same: boolean) => (Math.max(a, b) * 13 + Math.min(a, b)) * 2 + +same;
{
  let n = 0;
  for (const h of CHART.split(' ')) {
    const [a, b] = [...h].slice(0, 2).map((x) => RANKS.indexOf((x === 'T' ? '10' : x) as '10')), same = h[2] === 's', many = a === b ? 6 : same ? 4 : 12;
    BETTER[slot(a, b, same)] = (n + many / 2) / 1326;
    n += many;
  }
}
export const better = (a: Card, b: Card) => BETTER[slot(rank(a), rank(b), suit(a) === suit(b))];

// ---- how likely it is to win ----------------------------------------------------------------------
interface Guess { /** The part of all hands it came in with. */ wide: number; /** How often it has bet or called since. */ bets: number; calls: number }
/** What somebody may hold, after what they did in this hand. */
function guess(v: View, p: number, reads: number, learns: boolean): Guess {
  if (!reads) return { wide: 1, bets: 0, calls: 0 };
  const log = v.log.filter((e) => e.seat === p), first = log.filter((e) => e.street === 0 && (e.act === 'raise' || e.act === 'call'));
  const seen = v.seen[p], known = (n: number, usual: number) => (learns || reads > 1 ? (n + usual * 8) / (seen.hands + 8) : usual);
  let wide = 1;
  if (first.length) {
    const raises = first.filter((e) => e.act === 'raise').length, before = v.log.slice(0, v.log.indexOf(first[0])).some((e) => e.act === 'raise');
    wide = raises ? known(seen.raised, 0.18) * (before || raises > 1 ? 0.4 : 1) : known(seen.came, 0.32);
    // Who has little left goes in with more.
    if (first.some((e) => e.all && e.to < v.big * 12)) wide = Math.max(wide, 0.3);
    wide = Math.min(1, Math.max(0.04, wide * 1.15));
  }
  const since = reads > 1 ? log.filter((e) => e.street > 0) : [];
  return { wide, bets: since.filter((e) => e.act === 'bet' || e.act === 'raise').length, calls: since.filter((e) => e.act === 'call').length };
}
/** Whether somebody who bet or called on this board would have done it with these. */
function likely(g: Guess, two: readonly Card[], board: readonly Card[], base: number, rng: Rng): boolean {
  if (!g.bets && !g.calls) return true;
  const s = score([...two, ...board]), kind = kindOf(s), more = kind > kindOf(base), d = board.length < 5 ? draws(two, board) : null;
  const top = Math.max(...board.map(rank)), high = more && (kind > PAIR || two.some((c) => rank(c) >= top) && (rank(two[0]) === rank(two[1]) || two.some((c) => rank(c) === top)));
  const good = high ? 1 : more ? 0.6 : d && (d.flush || d.straight > 1) ? 0.55 : 0.15;
  const weak = more || (d && (d.flush || d.straight)) ? 1 : 0.2;
  return rng.next() < good ** Math.min(2, g.bets) * weak ** Math.min(2, g.calls);
}
/** How much of the pot these cards win on average if everybody stays to the end. */
export function chance(hole: readonly Card[], board: readonly Card[], others: Guess[], deals: number, rng: Rng): number {
  if (!others.length) return 1;
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((c) => !hole.includes(c) && !board.includes(c));
  const base = board.length ? score(board) : 0, need = 5 - board.length;
  let won = 0;
  for (let n = 0; n < deals; n++) {
    let at = 0;
    const draw = (k: number) => { for (let i = at; i < at + k; i++) { const j = i + rng.int(deck.length - i), t = deck[i]; deck[i] = deck[j]; deck[j] = t; } };
    for (const g of others) {
      for (let tries = 0; tries < 24; tries++) {
        draw(2);
        if (better(deck[at], deck[at + 1]) <= g.wide && likely(g, [deck[at], deck[at + 1]], board, base, rng)) break;
      }
      at += 2;
    }
    draw(need);
    const full = [...board, ...deck.slice(at, at + need)], mine = score([...hole, ...full]);
    let same = 1;
    for (let i = 0; i < others.length && same; i++) { const s = score([deck[i * 2], deck[i * 2 + 1], ...full]); if (s > mine) same = 0; else if (s === mine) same++; }
    if (same) won += 1 / same;
  }
  return won / deals;
}
/** The same against any cards, for the helper beside the player's own hand. */
export const blind = (hole: readonly Card[], board: readonly Card[], others: number, seed: number, deals = 1500) => chance(hole, board, Array.from({ length: others }, () => ({ wide: 1, bets: 0, calls: 0 })), deals, new Rng(seed));

// ---- what to do ----------------------------------------------------------------------------------
const mid = (a: number, x: number, b: number) => Math.min(b, Math.max(a, x));
export function decide(v: View, style: Style, skill: Skill, seed: number): Act {
  const rng = new Rng(seed ^ 0x2f6e2b1), off = () => (rng.next() + rng.next() + rng.next() - 1.5) * 1.6 * skill.noise;
  const me = v.me, others = v.seats.filter((p) => p !== me && !v.folded[p]), pot = v.put.reduce((a, b) => a + b, 0);
  const { call, least, most } = v.can, stack = v.stacks[me];
  const odds = call / (pot + call || 1);
  /** A raise to about this much. Nobody keeps back the last few. */
  const raise = (to: number): Act => {
    if (!most) return { do: 'call' };
    to = Math.round(to / (v.big / 2)) * (v.big / 2);
    return { do: 'raise', to: to >= least && (to - v.bets[me]) < stack * 0.6 ? Math.floor(to) : to < least && least - v.bets[me] < stack * 0.6 ? least : most };
  };
  const quit: Act = call ? { do: 'fold' } : { do: 'call' };
  const guesses = () => others.map((p) => guess(v, p, skill.reads, !!style.learns));

  if (v.street === 0) {
    const q = better(v.hole[0], v.hole[1]) * Math.exp(off() * 3), raises = v.log.filter((e: Said) => e.act === 'raise').length;
    const richest = Math.max(...others.map((p) => v.stacks[p] + v.bets[p])), deep = Math.min(stack + v.bets[me], richest) / v.big;
    // How many still speak after this one, if nobody raises.
    const behind = others.filter((p) => v.faced[p] < 0 && v.stacks[p] > 0).length, few = 6 / Math.max(2, v.seats.length);
    // For a large part of what is left, only the chance to win counts.
    if (call > stack * 0.3 || (raises && deep < 12)) {
      const e = chance(v.hole, v.board, guesses(), skill.deals, rng) + off() * 0.6;
      if (most && e > odds + 0.16 - style.bold * 0.5) return { do: 'raise', to: most };
      return e > odds + 0.03 - style.stick * 0.5 ? { do: 'call' } : quit;
    }
    if (!raises) {
      const wide = [0.8, 0.5, 0.36, 0.27, 0.21, 0.17][Math.min(5, behind)] * style.loose;
      if (deep <= 10) return q < mid(0, wide * (deep < 5 ? 1.5 : 1.1), 0.85) && most ? { do: 'raise', to: most } : call && style.stick > 0.1 && q < 0.6 ? { do: 'call' } : quit;
      if (q < wide) { const strong = q < 0.06; if (strong || rng.next() < style.raise) return raise(v.big * (2.5 + v.log.filter((e: Said) => e.act === 'call').length)); return { do: 'call' }; }
      return call && call <= v.big / 2 && q < 0.6 * style.loose ? { do: 'call' } : quit;
    }
    const price = mid(0.6, 0.3 / odds, 1.7);
    if (q < 0.045 * (0.5 + style.raise) * few ** 0.5 / raises || (raises === 1 && others.length < 3 && rng.next() < style.bluff * 0.16)) return raise(v.high * 3);
    return q < (0.2 * style.loose * price * few ** 0.7) / raises ? { do: 'call' } : quit;
  }

  const e = mid(0, chance(v.hole, v.board, guesses(), skill.deals, rng) + off(), 1);
  const calm = others.filter((p) => v.stacks[p] > 0), last = v.street === 3;
  const noisy = () => off() * 1.2;
  // Not everything that would win at the end gets there. What is worth something can still win more.
  const real = last ? 1 : 0.92;
  let best: Act = quit, worth = call ? 0 : e * real * pot;
  if (call) { const w = e * real * (pot + call) - call + (style.stick + noisy()) * Math.min(pot, call * 1.5); if (w > worth) { best = { do: 'call' }; worth = w; } }
  if (most) {
    const lies = rng.next() < style.bluff && others.length < 3;
    // One size a time, so that the size says little. And everything.
    for (const part of [rng.pick([0.35, 0.5, 0.65, 0.8, 1]), 9]) {
      const a = part === 9 ? ({ do: 'raise', to: most } as Act) : raise(v.high + part * (pot + call));
      if (a.do !== 'raise') continue;
      const inn = a.to - v.bets[me], over = a.to - v.high;
      if (part === 9 && inn > 2.2 * (pot + call)) continue;
      /** How often everybody gives up. Who has bet already does it less often. */
      const flee = calm.length < others.length ? 0 : calm.reduce((f, p) => {
        const s = v.seen[p], shy = style.learns || skill.reads > 1 ? (s.folds + 3.6) / (s.folds + s.calls + s.bets + 8) / 0.45 : 1;
        return f * mid(0.02, (over / (pot + call + over)) * shy * (v.bets[p] ? 0.6 : 0.95), 0.85);
      }, 1);
      // Those who stay have the better hands.
      const left = mid(0.02, (e - flee * (e + (1 - e) * 0.45)) / (1 - flee), 1);
      const w = flee * pot + (1 - flee) * (left * (pot + inn + over) - inn) + (style.bold + noisy() + (lies ? 0.3 : 0)) * pot * (flee > 0 ? 1 : 0.5) - (last ? 0 : 0.02 * pot);
      if (w > worth) { best = a; worth = w; }
    }
  }
  return best;
}
