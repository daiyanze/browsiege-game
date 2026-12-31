// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Rng } from '../../../shared/engine';
import { ACE, COLOUR, GREY, Game, HOUSE, TWO, combos, rank, read, view, type Act, type Card, type Combo, type State, type View } from './rules';

export interface Skill {
  /** How much chance there is in its choices. */
  noise: number;
  /** Whether it minds who is on its side and how few cards the others hold. */
  minds: boolean;
  /** How many deals of the unknown cards it plays to the end before it chooses. 0 is none. */
  dreams: number;
  /** How much less of a chance is enough for it to bid. The better it plays, the more an admin gets out of a hand. */
  dare: number;
}
export const SKILLS: Skill[] = [
  { noise: 0.55, minds: false, dreams: 0, dare: 0 },
  { noise: 0.1, minds: true, dreams: 0, dare: 0.03 },
  { noise: 0, minds: true, dreams: 14, dare: 0.22 },
];

// ---- how good a hand is --------------------------------------------------------------------------
/** How many rounds a group costs: a whole one when others will surely beat it, less than none when it wins one. */
const one = (r: number) => (r === COLOUR ? 0.05 : r === GREY ? 0.2 : r === TWO ? 0.35 : r === ACE ? 0.62 : r === ACE - 1 ? 0.86 : 1.03 - r * 0.012);
const two = (r: number) => (r === TWO ? 0.12 : r === ACE ? 0.4 : r === ACE - 1 ? 0.65 : 1.02 - r * 0.018);
const three = (r: number) => (r === TWO ? 0 : r === ACE ? 0.25 : 0.88 - r * 0.035);
const BOMB = -0.35, ROCKET = -0.5;

const memo = new Map<string, number>();
/** The fewest rounds a hand needs, as well as a player can see it. */
export function rounds(hand: readonly Card[]): number {
  const n = new Array<number>(15).fill(0);
  for (const c of hand) n[rank(c)]++;
  const key = n.join('');
  let v = memo.get(key);
  if (v === undefined) {
    if (memo.size > 300_000) memo.clear();
    v = plan(n);
    memo.set(key, v);
  }
  return v;
}
/** Takes rows out in every way that makes sense, and counts what is left. */
function plan(n: number[]): number {
  let best = Infinity;
  const go = (at: number, sum: number, planes: number[]) => {
    best = Math.min(best, sum + loose(n, planes));
    for (let i = at; i < 36; i++) {
      const w = (i / 12 | 0) + 1, a = i % 12, least = [HOUSE.run, HOUSE.runs, HOUSE.plane][w - 1];
      let b = a;
      while (b <= ACE && n[b] >= w) b++;
      for (let len = least; a + len <= b; len++) {
        const h = a + len - 1;
        for (let r = a; r <= h; r++) n[r] -= w;
        go(i, sum + (w === 1 ? 0.97 - len * 0.045 - h * 0.02 : w === 2 ? 0.8 - len * 0.03 - h * 0.025 : 0.6 - len * 0.05 - h * 0.025), w === 3 ? [...planes, len] : planes);
        for (let r = a; r <= h; r++) n[r] += w;
      }
    }
  };
  go(0, 0, []);
  return best;
}
/** Without rows: singles, pairs, threes that take some of them along, and bombs. */
function loose(n: number[], planes: number[]): number {
  const singles: number[] = [], pairs: number[] = [], takes = [...planes];
  let sum = 0;
  for (let r = 0; r <= TWO; r++) {
    if (n[r] === 1) singles.push(one(r)); else if (n[r] === 2) pairs.push(two(r)); else if (n[r] === 3) { sum += three(r); takes.push(1); } else if (n[r] === 4) sum += BOMB;
  }
  if (n[GREY] && n[COLOUR]) sum += ROCKET; else if (n[GREY]) singles.push(one(GREY)); else if (n[COLOUR]) singles.push(one(COLOUR));
  // The lowest cost most, and they come first.
  let a = 0, b = 0;
  for (const m of takes.sort((x, y) => y - x)) {
    const s = a + m <= singles.length ? singles.slice(a, a + m).reduce((x, y) => x + y, 0) : -1, p = b + m <= pairs.length ? pairs.slice(b, b + m).reduce((x, y) => x + y, 0) : -1;
    if (s < 0 && p < 0) continue;
    if (s >= p) a += m; else b += m;
  }
  for (; a < singles.length; a++) sum += singles[a];
  for (; b < pairs.length; b++) sum += pairs[b];
  return sum;
}

// ---- bidding --------------------------------------------------------------------------------------
/** Aces, twos and jokers. */
export const high = (hand: readonly Card[]) => hand.reduce((v, c) => v + ([1, 2, 3, 4][rank(c) - ACE] ?? 0), 0);
/** How likely this hand wins as the admin, before the kitty is seen. Fitted to hands that the computer played with itself: games/admin/tools/fit.mjs. */
export function chance(hand: readonly Card[]): number {
  return 1 / (1 + Math.exp(-(FIT[0] + FIT[1] * rounds(hand) + FIT[2] * high(hand))));
}
export const FIT = [-0.289, -0.176, 0.171];
/** From which chance on it bids one, two and three. */
export const BIDS = [0.42, 0.50, 0.58];

// ---- choosing ------------------------------------------------------------------------------------
const less = (hand: readonly Card[], cards: readonly Card[]) => hand.filter((c) => !cards.includes(c));
const strong = (c: Combo) => c.kind === 'bomb' || c.kind === 'rocket';

/** How good it would be to lay these cards. Passing is worth 0, more is better. */
function worth(v: View, cards: Card[], c: Combo, now: number, minds: boolean): number {
  const rest = less(v.hand, cards);
  if (!rest.length) return 100;
  const left = rounds(rest), top = v.top, foe = (p: number) => p !== v.me && (v.me === v.admin || p === v.admin);
  let gain = now - left;
  const after = (v.me + 1) % 3, before = (v.me + 2) % 3;
  const near = minds ? Math.min(...[after, before].filter(foe).map((p) => v.count[p])) : 17;
  const hurry = near <= 2 ? 0.8 : near <= 4 ? 0.4 : near <= 7 ? 0.12 : 0;
  // A bomb is best kept until the rest can follow.
  if (strong(c)) gain += left < 1.1 ? 0.9 : -0.55 + hurry;
  if (!top) {
    gain += c.n * 0.05 - c.high * 0.01;
    // With one or two cards left somewhere, those are not what to lead.
    if (minds) for (const p of [after, before]) if (v.count[p] === c.n && c.n < 3) gain += foe(p) ? -1.3 + c.high * 0.07 : c.high < 8 && p === after ? 0.9 : 0.3;
    return gain + 5;
  }
  if (foe(top.seat) || !minds) return gain + (v.me === v.admin ? 0.12 : minds ? 0.55 : 0.3) + hurry + (near === 1 && c.kind === 'single' ? c.high * 0.08 : 0);
  // My partner leads: let them, unless what lies there is low and the admin is next.
  const low = top.as.high < 9 && c.high < TWO && after === v.admin && v.count[top.seat] > 3;
  return gain - (strong(c) ? 2 : low ? -0.2 : 0.75 + (v.count[top.seat] < 4 ? 0.6 : 0)) - (left < 1 ? -0.5 : 0);
}
/** The moves in order, best first, `null` for passing. */
function ranked(v: View, skill: Skill, rng: Rng): { cards: Card[] | null; worth: number }[] {
  const on = v.top?.as ?? null, now = rounds(v.hand), wobble = () => (rng.next() - 0.5) * 2 * skill.noise;
  const all: { cards: Card[] | null; worth: number }[] = [];
  for (const cards of combos(v.hand)) { const c = read(cards, on); if (c) all.push({ cards, worth: worth(v, cards, c, now, skill.minds) + wobble() }); }
  if (on) all.push({ cards: null, worth: wobble() });
  return all.sort((a, b) => b.worth - a.worth);
}
const asAct = (cards: Card[] | null): Act => (cards ? { do: 'play', cards } : { do: 'no' });

function bid(v: View, skill: Skill, rng: Rng): Act {
  const p = chance(v.hand) + (rng.next() - 0.5) * skill.noise * 0.5;
  let n = 0;
  while (n < HOUSE.most && p + skill.dare >= BIDS[n]) n++;
  return n > v.bid ? { do: 'bid', n } : { do: 'no' };
}
const QUICK: Skill = { noise: 0.05, minds: true, dreams: 0, dare: 0 };

/** A deal in which every unknown card is somewhere it could be. */
function dream(v: View, rng: Rng): State {
  const gone = new Set([...v.played, ...v.hand]), hands: Card[][] = [[], [], []];
  hands[v.me] = [...v.hand];
  // Everybody saw the kitty.
  if (v.me !== v.admin) for (const c of v.kitty) if (!gone.has(c)) { hands[v.admin].push(c); gone.add(c); }
  const rest: Card[] = [];
  for (let c = 0; c < 54; c++) if (!gone.has(c)) rest.push(c);
  rng.shuffle(rest);
  for (const p of [0, 1, 2]) if (p !== v.me) while (hands[p].length < v.count[p]) hands[p].push(rest.pop()!);
  return { seed: 0, hands, kitty: v.kitty, phase: 'play', ask: v.me, first: v.first, bids: v.bids, bid: 1, admin: v.admin, top: v.top, passes: v.passes, times: 1, played: v.played, laid: [...v.laid], log: [], end: null };
}

/** What a computer player does when it is asked. The same view and seed give the same answer. */
export function decide(v: View, skill: Skill, seed: number): Act {
  const rng = new Rng(seed);
  if (v.phase === 'bid') return bid(v, skill, rng);
  const list = ranked(v, skill, rng);
  if (!skill.dreams || list.length < 2 || list[0].worth >= 100) return asAct(list[0].cards);
  const few = list.slice(0, 6), pass = list.find((m) => !m.cards);
  if (pass && !few.includes(pass)) few.push(pass);
  const sum = few.map((m) => Math.max(-2, m.worth) * 0.05);
  for (let d = 0; d < skill.dreams; d++) {
    const start = dream(v, rng);
    few.forEach((m, i) => {
      const g = new Game({ ...start, hands: [...start.hands], played: [...start.played], laid: [...start.laid], log: [] }), luck = new Rng(seed + d);
      g.trial = true;
      g.act(v.me, asAct(m.cards));
      for (let n = 0; n < 200 && !g.s.end; n++) g.act(g.s.ask, asAct(ranked(view(g, g.s.ask), QUICK, luck)[0].cards));
      // Winning counts most, doubling a little.
      const p = g.s.end?.points[v.me] ?? 0;
      sum[i] += (Math.sign(p) * (1 + 0.25 * Math.log2(g.s.times))) / skill.dreams;
    });
  }
  return asAct(few[sum.indexOf(Math.max(...sum))].cards);
}

/** What the hint button suggests: the moves in order, the best first. */
export function hints(v: View): Card[][] { return ranked(v, { noise: 0, minds: true, dreams: 0, dare: 0 }, new Rng(1)).flatMap((m) => (m.cards ? [m.cards] : [])); }
