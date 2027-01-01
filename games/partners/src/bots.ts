// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Rng } from '../../../shared/engine';
import { ACE, FOUR, Game, RANKS, REDS, TEN, TWO, beats, combos, isRed10, rank, read, view, type Act, type Card, type Combo, type Rule, type State, type View } from './rules';

export interface Skill {
  /** How much chance there is in its choices. */
  noise: number;
  /** Whether it works out who must be on whose side from the cards played. Without it, only what has been said counts. */
  infers: boolean;
  /** How many deals of the unknown cards it plays to the end before it chooses. 0 is none. */
  dreams: number;
}
export const SKILLS: Skill[] = [
  { noise: 1.3, infers: false, dreams: 0 },
  { noise: 0.12, infers: true, dreams: 0 },
  { noise: 0, infers: true, dreams: 16 },
];

// ---- how good a hand is --------------------------------------------------------------------------
/** How many rounds a group costs: a whole one when others will surely beat it, less than none when it wins one. */
function cost(kind: Combo['kind'], high: number, n: number): number {
  switch (kind) {
    case 'single': return high === TWO ? 0.3 : high === ACE ? 0.45 : high === ACE - 1 ? 0.8 : 1.04 - high * 0.012;
    case 'pair': return high === TWO ? 0.2 : high === ACE ? 0.4 : high === ACE - 1 ? 0.65 : 1.02 - high * 0.014;
    case 'run': return 0.95 - n * 0.06 - high * 0.02;
    case 'runs': return 0.6 - n * 0.02 - high * 0.02;
    case 'bomb': return high > TWO ? 0 : 0.2 - high * 0.01;
    case 'four': return -0.25 - high * 0.01;
    case 'reds': return -0.4;
  }
}
const memo = new Map<string, number>();
/** The fewest rounds a hand needs, as well as a player can see it. */
export function rounds(hand: readonly Card[]): number {
  const n = new Array<number>(RANKS.length).fill(0);
  let red = 0;
  for (const c of hand) { n[rank(c)]++; if (isRed10(c)) red++; }
  if (memo.size > 400_000) memo.clear();
  return plan(n, red);
}
function plan(n: number[], red: number): number {
  let r = 0;
  while (r < n.length && !n[r]) r++;
  if (r === n.length) return 0;
  const key = n.join('') + red;
  const known = memo.get(key);
  if (known !== undefined) return known;
  let best = Infinity;
  const without = (kind: Combo['kind'], high: number, len: number, take: () => void, back: () => void, reds = red) => { take(); const v = cost(kind, high, len) + plan(n, reds); back(); if (v < best) best = v; };
  const have = n[r];
  for (let k = 1; k <= have; k++) {
    const kind = (['single', 'pair', 'bomb', 'four'] as const)[k - 1];
    const left = r === TEN ? Math.min(red, have - k) : red;
    without(kind, r, k, () => { n[r] -= k; }, () => { n[r] += k; }, left);
  }
  if (r === TEN && red === 2) without('reds', 0, 2, () => { n[r] -= 2; }, () => { n[r] += 2; }, 0);
  if (r === FOUR && have >= 2 && n[ACE]) without('bomb', TWO + 1, 3, () => { n[FOUR] -= 2; n[ACE]--; }, () => { n[FOUR] += 2; n[ACE]++; });
  for (const w of [1, 2]) {
    let end = r;
    while (end <= ACE && n[end] >= w) end++;
    for (let e = r + 2; e < end; e++) {
      const step = (by: number) => { for (let i = r; i <= e; i++) n[i] += by; };
      without(w === 1 ? 'run' : 'runs', e, (e - r + 1) * w, () => step(-w), () => step(w), r <= TEN && e >= TEN ? Math.min(red, n[TEN] - w) : red);
    }
  }
  memo.set(key, best);
  return best;
}

// ---- friend or foe --------------------------------------------------------------------------------
/** How likely `p` is on the other side, from 0 to 1. */
export function foe(v: View, p: number): number {
  const [a, b] = v.reds;
  const mine = v.hand.some(isRed10) || a === v.me || b === v.me;
  if (a >= 0 && b >= 0) return +((p === a || p === b) !== mine);
  const known = a >= 0 ? a : b;
  if (mine) return 2 / 3;
  if (p === known) return 1;
  return known >= 0 ? 0.4 : 2 / 3;
}

// ---- choosing ------------------------------------------------------------------------------------
const less = (hand: readonly Card[], cards: readonly Card[]) => hand.filter((c) => !cards.includes(c));
const next = (v: View, p: number) => { do p = (p + 1) % 4; while (!v.count[p]); return p; };

/** How good it would be to lay these cards, or to pass (null). More is better. */
function worth(v: View, cards: Card[] | null, sides: number[], now: number): number {
  const top = v.top;
  if (!cards) return 0;
  const rest = less(v.hand, cards);
  if (!rest.length) return 100;
  const c = read(cards)!;
  let gain = now - rounds(rest);
  const near = Math.min(...[0, 1, 2, 3].filter((p) => p !== v.me && v.count[p] && sides[p] > 0.5).map((p) => v.count[p]), 13);
  const hurry = near <= 2 ? 0.7 : near <= 4 ? 0.35 : near <= 7 ? 0.1 : 0;
  const strong = { single: 0, pair: 0, run: 0, runs: 0, bomb: 0.3, four: 0.6, reds: 0.75 }[c.kind];
  if (!top) {
    gain -= strong * 0.8;
    // Many cards at once, low ones first.
    gain += c.n * 0.05 - c.high * 0.008;
    const after = next(v, v.me);
    if (v.count[after] === c.n && c.n < 3) gain += (sides[after] > 0.5 ? -0.8 : 0.5) * (c.high < TEN + 2 ? 1 : 0.2);
    return gain + 5;
  }
  const against = sides[top.seat];
  gain -= strong * (1 - hurry);
  // Black tens upon red tens win the round at once.
  if (against > 0.5 && read(top.cards)!.kind === 'reds') gain += 0.6;
  if (against > 0.5) gain += 0.15 * against + hurry + (v.hand.length < 6 ? 0.1 : 0);
  else gain -= 0.65 + (v.count[top.seat] < 4 ? 0.5 : 0) - (v.hand.length < 4 ? 0.3 : 0);
  return gain - 0.1;
}

function sidesOf(v: View, skill: Skill): number[] {
  if (skill.infers || v.open) return [0, 1, 2, 3].map((p) => foe(v, p));
  return [0, 1, 2, 3].map((p) => (p === v.me ? 0 : 0.67));
}

/** The moves in order, best first, `null` for passing. */
function ranked(v: View, skill: Skill, rng: Rng): { cards: Card[] | null; worth: number }[] {
  const on = v.top && read(v.top.cards)!;
  const all: (Card[] | null)[] = combos(v.hand).filter((c) => !on || beats(read(c)!, on));
  if (on) all.push(null);
  const sides = sidesOf(v, skill);
  const now = rounds(v.hand);
  return all.map((cards) => ({ cards, worth: worth(v, cards, sides, now) + (rng.next() - 0.5) * 2 * skill.noise })).sort((a, b) => b.worth - a.worth);
}
const asAct = (cards: Card[] | null): Act => (cards ? { do: 'play', cards } : { do: 'no' });

/**
 * A hand of fewer rounds than this doubles, by how many red tens it holds. The holders win more often and lose less, so they
 * dare to with worse hands. They would gain with worse ones still, but then the sides would hardly ever be a secret.
 */
const DOUBLE: Record<Rule, [number, number, number]> = { classic: [2.9, 3.2, 3.8], bounty: [2.9, 2.9, 3.2], even: [2.9, 2.9, 2.9] };

/** Everything but the choice of cards. Null when that is what is asked. */
function answer(v: View, skill: Skill, rng: Rng): Act | null {
  const wobble = (rng.next() - 0.5) * skill.noise * 2;
  const now = rounds(v.hand) + wobble, red = v.hand.filter(isRed10).length;
  switch (v.phase) {
    case 'show': {
      if (red) return { do: now < DOUBLE[v.rule][red] ? 'show' : 'no' };
      if (now >= DOUBLE[v.rule][0]) return { do: 'no' };
      const bomb = combos(v.hand).filter((c) => { const k = read(c)!.kind; return k === 'bomb' || k === 'four'; }).sort((a, b) => rank(a[0]) - rank(b[0]))[0];
      return bomb ? { do: 'call', cards: bomb } : { do: 'no' };
    }
    // Giving up costs as much as being last, before doubling, so only a hopeless hand does.
    case 'yield': return { do: now > 7 ? 'yield' : 'no' };
    case 'raise': return { do: now < (red ? DOUBLE[v.rule][red] - 0.4 : v.reds[0] === v.reds[1] ? 1.5 : 1.9) ? 'raise' : 'no' };
    case 'fork':
    case 'hook': {
      const r = rank(v.top!.cards[0]);
      const cards = v.hand.filter((c) => rank(c) === r).slice(0, v.phase === 'fork' ? 2 : 1);
      if (cards.length === v.hand.length) return { do: v.phase };
      const against = sidesOf(v, skill)[v.top!.seat];
      const gain = rounds(v.hand) - rounds(less(v.hand, cards)) + wobble;
      return { do: gain > (against > 0.5 ? -0.45 : 0.6) ? v.phase : 'no' };
    }
    case 'play': return null;
    case 'over': return { do: 'no' };
  }
}

const QUICK: Skill = { noise: 0.05, infers: true, dreams: 0 };

/** A deal in which every unknown card is somewhere it could be. */
function dream(v: View, rng: Rng): Game {
  const gone = new Set([...v.played, ...v.hand]);
  const hands: Card[][] = [[], [], [], []];
  hands[v.me] = [...v.hand];
  const give = (p: number, c: Card) => { hands[p].push(c); gone.add(c); };
  if (v.called) for (const c of v.called.cards) if (!gone.has(c)) give(v.called.seat, c);
  const reds = [...v.reds] as [number, number];
  REDS.forEach((c, i) => { if (!gone.has(c) && reds[i] >= 0) give(reds[i], c); });
  // Those who keep beating each other are rarely on one side.
  REDS.forEach((c, i) => {
    if (gone.has(c)) return;
    const other = reds[1 - i];
    const odds = [0, 1, 2, 3].map((p) => (p === v.me || hands[p].length >= v.count[p] ? 0 : (v.count[p] - hands[p].length) * (other >= 0 ? Math.exp(-0.35 * (v.beat[p][other] + v.beat[other][p])) : 1)));
    let at = rng.next() * odds.reduce((a, b) => a + b, 0);
    let p = 0;
    while (p < 3 && (at -= odds[p]) >= 0) p++;
    while (!odds[p]) p = (p + 1) % 4;
    reds[i] = p;
    give(p, c);
  });
  const rest: Card[] = [];
  for (let c = 0; c < 52; c++) if (!gone.has(c)) rest.push(c);
  rng.shuffle(rest);
  for (let p = 0; p < 4; p++) if (p !== v.me) while (hands[p].length < v.count[p]) hands[p].push(rest.pop()!);
  const s: State = {
    seed: 0, rule: v.rule, hands, reds, phase: v.phase, ask: v.me, queue: [], first: v.first, top: v.top && { seat: v.top.seat, cards: v.top.cards }, passes: v.passes, out: [...v.out],
    open: v.open, times: v.times, bold: v.bold, called: v.called, played: [...v.played], seen: [v.played.includes(REDS[0]), v.played.includes(REDS[1])], beat: v.beat.map((b) => [...b]), log: [], end: null,
  };
  const g = new Game(s);
  g.trial = true;
  return g;
}

/** What a computer player does when it is asked. The same view and seed give the same answer. */
export function decide(v: View, skill: Skill, seed: number): Act {
  const rng = new Rng(seed);
  const said = answer(v, skill, rng);
  if (said) return said;
  const list = ranked(v, skill, rng);
  if (!skill.dreams || list.length < 2 || list[0].worth >= 100) return asAct(list[0].cards);
  const few = list.slice(0, 5);
  const pass = list.find((m) => !m.cards);
  if (pass && !few.includes(pass)) few.push(pass);
  const sum = few.map((m) => m.worth * 0.04);
  for (let d = 0; d < skill.dreams; d++) {
    const start = dream(v, rng);
    const text = JSON.stringify(start.s);
    few.forEach((m, i) => {
      const g = new Game(JSON.parse(text) as State);
      g.trial = true;
      g.act(v.me, asAct(m.cards));
      const luck = new Rng(seed + d);
      for (let n = 0; n < 300 && !g.s.end; n++) {
        const w = view(g, g.s.ask);
        g.act(g.s.ask, answer(w, QUICK, luck) ?? asAct(ranked(w, QUICK, luck)[0].cards));
      }
      const p = g.s.end?.points[v.me] ?? 0;
      sum[i] += p / g.s.times / skill.dreams;
    });
  }
  return asAct(few[sum.indexOf(Math.max(...sum))].cards);
}

/** What the hint button suggests: the moves in order, the best first. */
export function hints(v: View): Card[][] {
  return ranked(v, { noise: 0, infers: true, dreams: 0 }, new Rng(1)).flatMap((m) => (m.cards ? [m.cards] : []));
}
