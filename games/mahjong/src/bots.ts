// The computer players, and the hints. They get what their seat may know, `sight()` with themselves as seat 0, and nothing else.
import { Rng } from '../../../shared/engine';
import { KNITTED } from './gb';
import { missing, missingPairs, type Limits } from './hands';
import { Game, HOUSE, kindsOf, type Act, type May, type State } from './rules';
import { count, isEnd, kindOf, rankOf, suitOf, KINDS, type Kind, type Tile } from './tiles';

export interface Skill {
  /** How often a loose tile goes without much thought. By the official rules it spoils a plan, in Sichuan hardly. */
  slips: { gb: number; sc: number };
  /** Whether it looks at what the next tile could bring, and how many of its best ideas it does that for. */
  ahead: number;
  /** Whether it goes for more than the quickest hand. */
  plans: boolean;
  /** How much it minds giving others what they need. */
  care: number;
}
export const SKILLS: Skill[] = [{ slips: { gb: 0.3, sc: 0.3 }, ahead: 0, plans: false, care: 0 }, { slips: { gb: 0.05, sc: 0.22 }, ahead: 0, plans: true, care: 0 }, { slips: { gb: 0, sc: 0 }, ahead: 4, plans: true, care: 1 }];

/** A way to go: what a hand like that is worth, and how many tiles are missing for it. */
interface Plan { worth: number; miss(n: number[], melds: Melds): number }
type Melds = State['melds'][number];
const FAR = 99, ALL = [true, true, true, true];
/** Every tile that is missing makes it this much less likely. */
const STEP = 0.24;

/** Any hand in which only these tiles are used. */
const only = (worth: number, suits: boolean[], limits: Limits = {}, more = (_: Melds) => true): Plan => {
  const { low = 0, high = 8, rows = true } = limits, ok = (k: Kind) => suits[suitOf(k)] && (k >= 27 || (rankOf(k) >= low && rankOf(k) <= high));
  return { worth, miss: (n, melds) => (melds.every((m) => m.k < 0 || (ok(m.k) && (m.t !== 'chow' || (rows && rankOf(m.k) + 2 <= high)))) && more(melds) ? missing(n, 4 - melds.length, suits, limits) : FAR) };
};
/** Three rows that belong together, and whatever else. */
const three = (worth: number, rows: Kind[]): Plan => ({ worth, miss(n, melds) {
  const want = [...rows];
  let other = 0;
  for (const m of melds) { const i = m.t === 'chow' ? want.indexOf(m.k) : -1; if (i >= 0) want.splice(i, 1); else if (++other > 1) return FAR; }
  const rest = [...n];
  let miss = 0;
  for (const r of want) for (const k of [r, r + 1, r + 2]) if (rest[k]) rest[k]--; else miss++;
  return miss + missing(rest, 1 - other);
} });
const PAIRS = (worth: number): Plan => ({ worth, miss: (n, melds) => (melds.length ? FAR : missingPairs(n)) });
const suit = (s: number, honors = false) => ALL.map((_, i) => i === s || (honors && i === 3));

/** Hands of eight points and more. What a hand brings is mostly what everybody pays anyway. */
function plansGb(): Plan[] {
  const w = (points: number, odds = 1) => (24 + points) * odds, out: Plan[] = [], open = (m: Melds) => !m.length;
  // By itself a hand is hardly ever worth enough, but closed and drawn it may be, or with a dragon and all pungs.
  out.push(only(w(8, 0.12), ALL), only(w(8, 0.2), ALL, { low: 1, high: 7 }, open));
  out.push(PAIRS(w(26)), only(w(8, 0.75), ALL, { rows: false }));
  for (const s of [0, 1, 2]) out.push(only(w(27), suit(s)), only(w(9, 0.8), suit(s, true)));
  for (const [low, high, p] of [[6, 8, 26], [3, 5, 26], [0, 2, 26], [5, 8, 14], [0, 3, 14]]) out.push(only(w(p), [true, true, true, false], { low, high }));
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    out.push(three(w(10), [a * 9, b * 9 + 3, c * 9 + 6]));
    for (let i = 0; i < 5; i++) out.push(three(w(8, 0.62), [a * 9 + i, b * 9 + i + 1, c * 9 + i + 2]));
  }
  for (let i = 0; i < 7; i++) out.push(three(w(10), [i, 9 + i, 18 + i]));
  for (const s of [0, 9, 18]) {
    out.push(three(w(18), [s, s + 3, s + 6]));
    for (let i = 0; i < 5; i++) out.push(three(w(18), [s + i, s + i + 1, s + i + 2]));
    for (let i = 0; i < 3; i++) out.push(three(w(18), [s + i, s + i + 2, s + i + 4]));
  }
  for (const k of KNITTED) {
    out.push({ worth: w(13), miss(n, melds) { if (melds.length > 1) return FAR; const rest = [...n]; let m = 0; for (const x of k) if (rest[x]) rest[x]--; else m++; return m + missing(rest, 1 - melds.length); } });
    // Fourteen different ones out of these nine and the seven honors.
    out.push({ worth: w(13), miss: (n, melds) => (melds.length ? FAR : 14 - k.filter((x) => n[x]).length - n.slice(27).filter(Boolean).length) });
  }
  out.push({ worth: w(88), miss: (n, melds) => (melds.length ? FAR : 14 - n.filter((x, i) => x && isEnd(i)).length - +n.some((x, i) => x > 1 && isEnd(i))) });
  return out;
}
/** In Sichuan every hand counts, and big ones count double and double again. The tiles of the suit one is without are of no use at all. */
const plansSc = (without: number): Plan[] => {
  const may = ALL.map((_, i) => i < 3 && i !== without), most = HOUSE.sc.most, w = (points: number) => 1.6 + Math.min(most, points);
  return [only(w(1), may), only(w(2), may, { rows: false }), PAIRS(w(4)), ...[0, 1, 2].filter((s) => s !== without).flatMap((s) => [only(w(4), suit(s)), only(w(8), suit(s), { rows: false })])];
};
const simple = [only(1, ALL)];
let gbPlans: Plan[] | null = null;

class Mind {
  readonly plans: Plan[];
  /** How many of each kind nobody has shown yet. */
  readonly left: number[];
  /** Every tile that is missing makes a hand this much less likely. The hard one knows that it takes time. */
  readonly step: number;
  private readonly game: Game;
  constructor(readonly s: State, readonly skill: Skill) {
    this.game = new Game(s);
    this.step = skill.ahead && s.rule === 'sc' ? 0.05 + 0.2 * s.wall.length / 56 : STEP;
    this.plans = s.rule === 'sc' ? (skill.plans ? plansSc(s.without[0]) : plansSc(s.without[0]).slice(0, 1)) : skill.plans ? (gbPlans ??= plansGb()) : [...simple, ...(gbPlans ??= plansGb()).slice(2, 10)];
    const seen = count(kindsOf([...s.hands[0], ...s.rivers.flat(), ...s.melds.flatMap((l) => l.flatMap((m) => m.tiles)), ...s.wins.map((w) => w.tile)]));
    this.left = seen.map((n, k) => (s.rule === 'sc' && k >= 27 ? 0 : 4 - n));
  }
  /** Only plans that are not much farther than the nearest: the rest would hardly count. */
  near(n: number[], melds: Melds): Plan[] {
    if (this.plans.length < 12) return this.plans;
    const all = this.plans.map((p) => ({ p, v: p.worth * this.step ** p.miss(n, melds) })).sort((a, b) => b.v - a.v);
    return all.slice(0, 14).map((x) => x.p);
  }
  /** What a hand is worth that waits for its next tile. */
  value(n: number[], melds: Melds, plans: Plan[]): number {
    let sum = 0, best = 0;
    for (const p of plans) { const v = p.worth * this.step ** p.miss(n, melds); sum += v; if (v > best) best = v; }
    return best + (sum - best) * 0.35;
  }
  /** A hand that is ready: what it really wins with, and how many of those there are still. */
  wait(hand: Tile[], melds: Melds): number {
    const mine = this.s.melds[0];
    this.s.melds[0] = melds;
    const all = this.game.ready(0, hand);
    this.s.melds[0] = mine;
    return all.reduce((n, w) => n + (w.points ? this.left[w.k] * (this.s.rule === 'gb' ? 24 + w.points : 1.6 + w.points) : 0), 0);
  }
  /** The best tile to throw, and how good things are then. */
  throwing(hand: Tile[], melds: Melds, may: Tile[]): { tile: Tile; v: number } {
    const n = count(kindsOf(hand)), plans = this.near(n, melds), one = new Map(may.map((c) => [kindOf(c), c]));
    let all = [...one].map(([k, tile]) => {
      n[k]--;
      let v = this.value(n, melds, plans);
      if (this.skill.plans && missing(n, 4 - melds.length) < 2 || (!melds.length && missingPairs(n) < 2) || (this.s.rule === 'gb' && plans[0].miss(n, melds) < 2)) v = Math.max(v * 0.5, this.wait(hand.filter((c) => c !== tile), melds) * this.step / 4);
      n[k]++;
      return { tile, k, v: v * (1 - this.danger(k)) + this.idle(k) };
    }).sort((a, b) => b.v - a.v);
    if (this.skill.ahead && all.length > 1) {
      const top = all.slice(0, this.skill.ahead), unseen = this.left.reduce((a, b) => a + b, 0) || 1;
      all = top.map((x) => {
        n[x.k]--;
        let sum = 0;
        for (let k = 0; k < KINDS; k++) if (this.left[k] > 0) { n[k]++; sum += this.left[k] * this.value(n, melds, plans); n[k]--; }
        n[x.k]++;
        return { ...x, v: x.v + (sum / unseen) * 1.5 * (1 - this.danger(x.k)) };
      }).sort((a, b) => b.v - a.v);
    }
    return all[0];
  }
  /** Of two that are as good, the one of which fewer are left. */
  private idle(k: Kind): number { return ((4 - this.left[k]) * 2 + +isEnd(k)) * 1e-5; }
  /** How likely somebody waits for this one: more so late in a hand, and never where it was thrown before or is of no use to them. */
  private danger(k: Kind): number {
    const s = this.s, late = Math.max(0, 1 - s.wall.length / (s.rule === 'gb' ? 60 : 40));
    if (!this.skill.care || !late) return 0;
    let n = 0;
    for (const p of [1, 2, 3]) {
      if (s.wins.some((w) => w.p === p) || suitOf(k) === s.without[p]) continue;
      const seen = s.rivers[p].filter((c) => kindOf(c) === k).length, far = k < 27 ? 1 - Math.abs(rankOf(k) - 4) / 8 : 0.5;
      n += (seen ? 0.2 : 1) * far * Math.min(1, this.left[k] / 2) * (0.6 + s.melds[p].length * 0.2);
    }
    return Math.min(0.8, n * late * 0.3 * this.skill.care);
  }
}

/** The suit with the least in it, by how much there is to do with it. */
function weakest(hand: readonly Tile[]): number {
  const n = count(kindsOf(hand)), worth = [0, 1, 2].map((s) => { let v = 0; for (let i = 0; i < 9; i++) { const x = n[s * 9 + i]; v += x * 1.4 + (x > 1 ? 1.2 : 0) + (x > 2 ? 1.5 : 0) + (x && i < 8 && n[s * 9 + i + 1] ? 0.5 : 0); } return v; });
  return worth.indexOf(Math.min(...worth));
}
/** What to give away: from the weakest suit that has enough, the tiles that go together least. */
function giving(hand: readonly Tile[]): Tile[] {
  const swap = HOUSE.sc.swap, n = count(kindsOf(hand)), by = [0, 1, 2].map((s) => hand.filter((c) => suitOf(kindOf(c)) === s)), weak = weakest(hand);
  const from = by[weak].length >= swap ? by[weak] : by.filter((t) => t.length >= swap).sort((a, b) => a.length - b.length)[0];
  const tie = (c: Tile) => { const k = kindOf(c), at = (d: number) => (rankOf(k) + d >= 0 && rankOf(k) + d < 9 ? n[k + d] : 0); return n[k] * 3 + at(1) + at(-1) + (at(2) + at(-2)) * 0.5; };
  return [...from].sort((a, b) => tie(a) - tie(b) || a - b).slice(0, swap);
}

/** What the computer does in seat 0 of what it sees. */
export function decide(s: State, skill: Skill, seed: number): Act {
  const rng = new Rng(seed), g = new Game(s), hand = s.hands[0];
  if (s.phase === 'swap') return { do: 'swap', tiles: giving(hand) };
  if (s.phase === 'void') return { do: 'void', suit: weakest(hand) };
  const may = g.may(0), mind = new Mind(s, skill);
  if (may.win) return { do: 'win' };
  return s.phase === 'claim' ? claim(s, mind, may) : turn(s, mind, may, rng);
}
function turn(s: State, mind: Mind, may: May, rng: Rng): Act {
  const hand = s.hands[0], melds = s.melds[0], n = count(kindsOf(hand)), plans = mind.near(n, melds), best = mind.throwing(hand, melds, may.drops);
  for (const k of may.kongs) {
    const rest = [...n], has = melds.some((m) => m.t === 'pung' && m.k === k);
    rest[k] = 0;
    // A kong costs nothing when the hand is as near as before, and brings one more tile.
    if (mind.value(rest, has ? melds : [...melds, { t: 'kong', k, tiles: [], from: -1, hidden: true }], plans) >= best.v * (s.rule === 'sc' ? 0.7 : 0.95)) return { do: 'kong', k };
  }
  if (rng.next() < mind.skill.slips[s.rule]) { const drops = may.drops.filter((c) => n[kindOf(c)] === 1); if (drops.length) return { do: 'drop', tile: drops[Math.floor(rng.next() * drops.length)] }; }
  return { do: 'drop', tile: best.tile };
}
function claim(s: State, mind: Mind, may: May): Act {
  const hand = s.hands[0], melds = s.melds[0], n = count(kindsOf(hand)), c = s.last!.c, k = kindOf(c), plans = mind.near(n, melds), quick = missing(n, 4 - melds.length) < 2;
  let stay = mind.value(n, melds, plans);
  if (quick || stay > 5) stay = Math.max(stay * 0.5, mind.wait(hand, melds) * mind.step / 4);
  let best: Act = { do: 'pass' }, top = stay * 1.25;
  const weigh = (a: Act, used: Kind[], meld: Melds[number]) => {
    const gone: Tile[] = [];
    for (const x of used) gone.push(hand.find((y) => kindOf(y) === x && !gone.includes(y))!);
    const rest = hand.filter((x) => !gone.includes(x)), after = [...melds, meld];
    const v = a.do === 'kong' ? mind.value(count(kindsOf(rest)), after, plans) * 1.6 : mind.throwing(rest, after, legal(rest, s)).v / (mind.skill.ahead ? 3 : 1);
    if (v > top) { top = v; best = a; }
  };
  if (may.pung) weigh({ do: 'pung' }, [k, k], { t: 'pung', k, tiles: [c], from: 1 });
  for (const x of may.kongs) weigh({ do: 'kong', k: x }, [k, k, k], { t: 'kong', k, tiles: [c], from: 1 });
  for (const x of may.chows) weigh({ do: 'chow', k: x }, [x, x + 1, x + 2].filter((y) => y !== k), { t: 'chow', k: x, tiles: [c], from: 3 });
  return best;
}
const legal = (hand: Tile[], s: State): Tile[] => { const bad = hand.filter((c) => suitOf(kindOf(c)) === s.without[0]); return bad.length ? bad : hand; };
/** What the best of them would do. */
export const hint = (s: State): Act => decide(s, SKILLS[2], 1);
