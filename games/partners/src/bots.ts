// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Rng } from '../../../shared/engine';
import { Game, REDS, combos, isRed10, rank, read, view, type Act, type Card, type Rule, type State, type View } from './rules';
import { foes, holders, rounds, weigh, type Move } from './sense';

export { W, foe, foes, rounds } from './sense';

export interface Skill {
  /** How much chance there is in its choices. */
  noise: number;
  /** How many deals of the unknown cards it plays to the end before it chooses. 0 is none. */
  dreams: number;
  /** How many moves it tries. */
  wide: number;
  /** Whether it also looks ahead before it doubles, gives up or cuts in. */
  asks: boolean;
}
export const SKILLS: Skill[] = [
  { noise: 1.1, dreams: 0, wide: 0, asks: false },
  { noise: 0.05, dreams: 0, wide: 0, asks: false },
  { noise: 0, dreams: 32, wide: 6, asks: false },
  { noise: 0, dreams: 192, wide: 9, asks: true },
];

// ---- choosing ------------------------------------------------------------------------------------
/** The moves in order, best first. */
function ranked(v: View, noise: number, rng: Rng): Move[] {
  const all = weigh(v);
  if (noise) for (const m of all) m.worth += (rng.next() - 0.5) * 2 * noise;
  return all.sort((a, b) => b.worth - a.worth);
}
const asAct = (cards: Card[] | null): Act => (cards ? { do: 'play', cards } : { do: 'no' });
const no: Act = { do: 'no' };

/**
 * A hand of fewer rounds than this doubles, by how many red tens it holds. The holders win more often and lose less, so they
 * dare to with worse hands. They would gain with worse ones still, but then the sides would hardly ever be a secret.
 */
const DOUBLE: Record<Rule, [number, number, number]> = { classic: [2.9, 3.2, 3.8], bounty: [2.9, 2.9, 3.2], even: [2.9, 2.9, 2.9] };

/** Everything but the choice of cards: what could be done besides keeping quiet, and how gladly. Above 0 it is done. Null when cards are asked for. */
function urge(v: View): { act: Act; by: number } | null {
  const red = v.hand.filter(isRed10).length;
  switch (v.phase) {
    case 'show': {
      const by = DOUBLE[v.rule][red] - rounds(v.hand);
      if (red) return { act: { do: 'show' }, by };
      const bomb = combos(v.hand).filter((c) => { const k = read(c)!.kind; return k === 'bomb' || k === 'four'; }).sort((a, b) => rank(a[0]) - rank(b[0]))[0];
      return bomb ? { act: { do: 'call', cards: bomb }, by } : { act: no, by: -9 };
    }
    // Giving up costs as much as being last, before doubling, so only a hopeless hand does.
    case 'yield': return { act: { do: 'yield' }, by: rounds(v.hand) - 7 };
    case 'raise': return { act: { do: 'raise' }, by: (red ? DOUBLE[v.rule][red] - 0.4 : v.reds[0] === v.reds[1] ? 1.5 : 1.9) - rounds(v.hand) };
    case 'fork':
    case 'hook': {
      const r = rank(v.top!.cards[0]), cards = v.hand.filter((c) => rank(c) === r).slice(0, v.phase === 'fork' ? 2 : 1);
      if (cards.length === v.hand.length) return { act: { do: v.phase }, by: 99 };
      const against = foes(v)[v.top!.seat];
      return { act: { do: v.phase }, by: rounds(v.hand) - rounds(v.hand.filter((c) => !cards.includes(c))) - 0.6 + 1.05 * against };
    }
    case 'play': return null;
    case 'over': return { act: no, by: -9 };
  }
}
/** What comes to mind first. */
function quick(v: View, noise: number, rng: Rng): Act {
  const u = urge(v);
  if (!u) return asAct(ranked(v, noise, rng)[0].cards);
  return u.by + (rng.next() - 0.5) * 2 * noise > 0 ? u.act : no;
}

// ---- looking ahead -------------------------------------------------------------------------------
/** A deal in which every unknown card is somewhere it could be. */
function guess(v: View, rng: Rng, holds: number[]): { hands: Card[][]; reds: [number, number] } {
  const gone = new Set([...v.played, ...v.hand]);
  const hands: Card[][] = [[], [], [], []];
  hands[v.me] = [...v.hand];
  const give = (p: number, c: Card) => { hands[p].push(c); gone.add(c); };
  if (v.called) for (const c of v.called.cards) if (!gone.has(c)) give(v.called.seat, c);
  const reds = [...v.reds] as [number, number];
  REDS.forEach((c, i) => { if (!gone.has(c) && reds[i] >= 0) give(reds[i], c); });
  REDS.forEach((c, i) => {
    if (gone.has(c)) return;
const odds = holds.map((h, p) => (hands[p].length < v.count[p] ? h : 0));
    let at = rng.next() * odds.reduce((a, b) => a + b, 0), p = 0;
    while (p < 3 && (at -= odds[p]) >= 0) p++;
    while (!odds[p]) p = (p + 1) % 4;
    reds[i] = p;
    give(p, c);
  });
  const rest: Card[] = [];
  for (let c = 0; c < 52; c++) if (!gone.has(c)) rest.push(c);
  rng.shuffle(rest);
  for (let p = 0; p < 4; p++) if (p !== v.me) while (hands[p].length < v.count[p]) hands[p].push(rest.pop()!);
  return { hands, reds };
}
const thought = (s: State): Game => { const g = new Game(s); g.trial = true; return g; };
const copy = ({ s }: Game): Game => thought({ ...s, hands: [...s.hands], queue: [...s.queue], out: [...s.out], played: [...s.played], seen: [...s.seen], beat: s.beat, met: s.met.map((m) => [...m]), log: [] });
/** Where the hand stands, if this is the deal. */
function plain(v: View, hands: Card[][], reds: [number, number]): Game {
  return thought({
    seed: 0, rule: v.rule, hands, reds, phase: v.phase, ask: v.me, queue: [], first: v.first, top: v.top && { seat: v.top.seat, cards: v.top.cards }, passes: v.passes, out: [...v.out],
    open: v.open, times: v.times, bold: v.bold, called: v.called, played: [...v.played], seen: [v.played.includes(REDS[0]), v.played.includes(REDS[1])], beat: v.beat.map((b) => [...b]), met: v.met.map((m) => [...m]), log: [], end: null,
  });
}
/** What a computer player does when it is asked, a little at a time. The same view and seed give the same answer. */
export function* think(v: View, skill: Skill, seed: number): Generator<void, Act> {
  const rng = new Rng(seed), u = urge(v);
  let few: { act: Act; sum: number }[];
  if (u) {
    if (!skill.asks || !skill.dreams || v.phase === 'show' || u.by >= 99 || u.by <= -9) return u.by + (rng.next() - 0.5) * 2 * skill.noise > 0 ? u.act : no;
    few = [{ act: u.act, sum: u.by * 0.02 }, { act: no, sum: 0 }];
  } else {
    const list = ranked(v, skill.noise, rng);
    if (!skill.dreams || list.length < 2 || list[0].worth >= 100) return asAct(list[0].cards);
    const some = list.slice(0, skill.wide), pass = list.find((m) => !m.cards);
    if (pass && !some.includes(pass)) some.push(pass);
    few = some.map((m) => ({ act: asAct(m.cards), sum: m.worth * 0.04 * skill.dreams }));
  }
  const holds = holders(v);
  for (let d = 0; d < skill.dreams; d++) {
    const { hands, reds } = guess(v, rng, holds), deal = plain(v, hands, reds);
    for (const m of few) {
      const g = copy(deal), luck = new Rng(seed + d);
      g.act(v.me, m.act);
      for (let n = 0; n < 300 && !g.s.end; n++) g.act(g.s.ask, quick(view(g, g.s.ask), 0.05, luck));
      m.sum += (g.s.end?.points[v.me] ?? 0) / v.times;
    }
    // Those that fall behind are not looked at any further.
    if (few.length > 3 && (d + 1 === skill.dreams >> 2 || d + 1 === skill.dreams >> 1)) few = few.sort((a, b) => b.sum - a.sum).slice(0, Math.max(3, few.length + 1 >> 1));
    yield;
  }
  return few.reduce((a, b) => (b.sum > a.sum ? b : a)).act;
}
export function decide(v: View, skill: Skill, seed: number): Act {
  const t = think(v, skill, seed);
  for (;;) { const r = t.next(); if (r.done) return r.value; }
}

/** Thinks a little at a time, so that the picture never has to wait for it, and remembers what it settled on until something is done. */
export class Mind {
  private of: { g: Game; n: number; p: number; run: Generator<void, Act>; act: Act | null } | null = null;
  /** What `p` does in `g`, or null if that is not known after so many milliseconds. Then ask again. */
  ask(g: Game, p: number, skill: Skill, ms = Infinity): Act | null {
    const n = g.s.log.length, until = performance.now() + ms;
    let o = this.of;
    if (!o || o.g !== g || o.n !== n || o.p !== p) o = this.of = { g, n, p, run: think(structuredClone(view(g, p)), skill, (g.s.seed ^ (n * 7919 + p)) | 0), act: null };
    while (!o.act) {
      const r = o.run.next();
      if (r.done) o.act = r.value; else if (performance.now() >= until) return null;
    }
    return o.act;
  }
}

/** What the hint button suggests: the moves in order, the best first. */
export function hints(v: View): Card[][] {
  return ranked(v, 0, new Rng(1)).flatMap((m) => (m.cards ? [m.cards] : []));
}
