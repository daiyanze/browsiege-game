// The rules: banners fly in on the beat, and each wants a cut the way its arrow points when it arrives. No page in here.
import { Rng } from '../../../shared/engine';
import { AGAINST, BREAK, HEAL, HEALTH, HZ, LATE, LEAN, MOST, OFTEN, POINTS, ROW, RULES, SHOWN, TEXTS, TO, WAVES, WAYS, type Level, type Rules, type Way } from './data';

/** 'ad' wants one cut, 'thick' two. A 'turn' points the other way at first, a 'load' shows no arrow at first.
 *  A 'letter' is from a friend and wants none. A 'gift' may be cut any way, and so may a 'shield', which makes up for the next mistake. The 'boss' covers the page. */
export type Kind = 'ad' | 'thick' | 'turn' | 'load' | 'letter' | 'gift' | 'shield' | 'boss';
export const anyWay = (k: Kind): boolean => k === 'gift' || k === 'shield';
export interface Note {
  id: number; kind: Kind;
  /** When the first cut is due, and how much later each of the others. */
  due: number; gap: number;
  /** One for every cut it takes. */
  ways: Way[];
  /** How many of them are over. */
  done: number;
  /** From which side it comes, -1 to 1, and which text is on it. */
  lane: number; text: number; wave: number;
}
export interface Cut { /** The way, with a length of 1: right and down are positive. */ x: number; y: number; /** How many steps ago it was. */ ago: number }
export type Event =
  | { e: 'cut'; note: Note; x: number; y: number; off: number; perfect: boolean; last: boolean }
  | { e: 'air'; x: number; y: number }
  /** `why`: it got through, was cut the wrong way, or should not have been cut. */
  | { e: 'hurt'; note: Note; why: 'missed' | 'wrong' | 'letter' }
  /** The shield took it. */
  | { e: 'blocked'; note: Note; why: 'missed' | 'wrong' | 'letter' }
  | { e: 'kept'; note: Note } | { e: 'row'; n: number } | { e: 'wave'; n: number } | { e: 'boss' } | { e: 'beat'; strong: boolean } | { e: 'won' } | { e: 'lost' };
export interface State {
  seed: number; level: Level; /** One can be out before the end. Not when two play for points. */ mortal: boolean;
  tick: number; phase: 'run' | 'won' | 'lost'; hp: number; score: number; row: number; best: number;
  cuts: number; perfect: number; missed: number; wrong: number; letters: number;
  /** Whether the next mistake is free. */ shield: boolean;
  /** Those on their way, and how many have set out. */
  notes: Note[]; sent: number;
}
export interface Chart { notes: Note[]; /** When each wave begins, and the boss at last. */ waves: number[]; beats: { t: number; strong: boolean }[]; end: number }

/**
 * Everything that comes, from the seed alone, so that all who play against each other get the same. An arm that has swung one
 * way is best placed to swing back, so that is what mostly comes next, and never the same way twice without a rest.
 */
export function chart(seed: number, level: Level): Chart {
  const rng = new Rng(seed), r = RULES[level], notes: Note[] = [], waves: number[] = [], beats: Chart['beats'] = [];
  let t = r.flight + HZ, was: Way | null = null, text = rng.int(TEXTS), rested = true;
  const next = (all: readonly Way[]): Way => {
    const of = all.map((w): number => (!was ? 1 : w === was ? (rested ? 1 : 0) : w === AGAINST[was] ? 5 : 2)), sum = of.reduce((a, b) => a + b, 0);
    let at = rng.next() * sum;
    for (let i = 0; i < all.length; i++) if ((at -= of[i]) < 0) return all[i];
    return all[all.length - 1];
  };
  const add = (kind: Kind, gap: number, ways: Way[], wave: number) => { notes.push({ id: notes.length, kind, due: Math.round(t), gap, ways, done: 0, lane: [-1, 0, 1][rng.int(3)] * (kind === 'boss' ? 0 : 1), text: (text = (text + 1 + rng.int(TEXTS - 1)) % TEXTS), wave }); was = anyWay(kind) ? null : ways[ways.length - 1]; rested = false; };
  const rest = () => { rested = true; };
  let beat = r.beat[0];
  WAVES.forEach((long, wave) => {
    beat = Math.round(r.beat[0] + ((r.beat[1] - r.beat[0]) * wave) / (WAVES.length - 1));
    waves.push(Math.round(t - r.flight));
    const all = wave ? WAYS : WAYS.slice(0, 2);
    let quiet = 0, second = false, letters = 0, thick = 0, gift = false, shield = wave !== 1 && wave !== 3, turns = 0, loads = 0;
    for (let i = 0; i < long; i++, t += beat) {
      beats.push({ t: Math.round(t), strong: i % 4 === 0 });
      const roll = rng.next(), left = long - i;
      // The second cut of a thick one is no rest.
      if (quiet > 0) { quiet--; if (!second) rest(); second = false; continue; }
      // A letter has a beat to itself on both sides, so that no swing on its way back can hit it.
      if (wave >= 1 && letters < wave * OFTEN.more && rested && i > 1 && left > 2 && roll < OFTEN.letter) { add('letter', 0, [WAYS[rng.int(4)]], wave); letters++; quiet = 1; was = null; continue; }
      if (wave >= 2 && thick < (wave + 1) * OFTEN.more && left > 2 && roll < OFTEN.thick) { const w = next(all); add('thick', beat, [w, AGAINST[w]], wave); thick++; quiet = 1; second = true; continue; }
      if (!gift && i > long / 2) { add('gift', 0, [WAYS[rng.int(4)]], wave); gift = true; continue; }
      if (!shield && i > long / 4) { add('shield', 0, [WAYS[rng.int(4)]], wave); shield = true; continue; }
      if (i > 2 && roll > (wave < 2 ? 0.78 : 0.86)) { rest(); continue; }
      const trick = rng.next(), kind = wave >= 2 && turns < wave * OFTEN.more && trick < OFTEN.turn ? 'turn' : wave >= 3 && loads < wave * OFTEN.more && trick >= 1 - OFTEN.load ? 'load' : 'ad';
      if (kind === 'turn') turns++; else if (kind === 'load') loads++;
      add(kind, 0, [next(all)], wave);
    }
    t += beat * BREAK;
    rest();
  });
  waves.push(Math.round(t - r.flight));
  const ways: Way[] = [];
  was = null; rested = true;
  for (let i = 0; i < r.boss; i++) { const w = next(WAYS); ways.push(w); was = w; rested = false; beats.push({ t: Math.round(t + i * beat), strong: i % 4 === 0 }); }
  add('boss', beat, ways, WAVES.length);
  return { notes, waves, beats, end: Math.round(t + r.boss * beat + HZ / 2) };
}

/** What one sees of a banner with `left` steps to go: one that turns or loads is like any other afterwards, and before that a lie or no arrow at all. */
export function seen(n: Note, left: number, flight: number): Note {
  if (n.kind !== 'turn' && n.kind !== 'load') return n;
  if (left <= flight * SHOWN) return { ...n, kind: 'ad' };
  return { ...n, ways: n.kind === 'turn' ? [AGAINST[n.ways[0]]] : [] };
}

export class Sim {
  readonly chart: Chart;
  readonly rules: Rules;
  /** What happened in the last step. */
  events: Event[] = [];
  s: State;
  constructor(seed: number, level: Level = 'normal', mortal = true) {
    this.rules = RULES[level];
    this.chart = chart(seed, level);
    this.s = { seed, level, mortal, tick: 0, phase: 'run', hp: HEALTH, score: 0, row: 0, best: 0, cuts: 0, perfect: 0, missed: 0, wrong: 0, letters: 0, shield: false, notes: [], sent: 0 };
  }
  static from(s: State): Sim { const sim = new Sim(s.seed, s.level, s.mortal); sim.s = structuredClone(s); return sim; }

  /** How many times everything counts now. */
  get times(): number { return Math.min(MOST, 1 + Math.floor(this.s.row / ROW)); }
  /** When the next cut of a banner is due. */
  static due(n: Note): number { return n.due + n.done * n.gap; }

  step(cuts: readonly Cut[] = []): void {
    this.events = [];
    const { s, chart: c, rules: r } = this;
    if (s.phase !== 'run') return;
    s.tick++;
    const wave = c.waves.indexOf(s.tick);
    if (wave >= 0) this.events.push(wave < WAVES.length ? { e: 'wave', n: wave } : { e: 'boss' });
    for (const b of c.beats) if (b.t === s.tick) this.events.push({ e: 'beat', strong: b.strong });
    while (s.sent < c.notes.length && c.notes[s.sent].due - r.flight <= s.tick) s.notes.push({ ...c.notes[s.sent++] });
    for (const cut of cuts) this.cut(cut);
    for (const n of [...s.notes]) {
      const past = s.tick - Sim.due(n);
      if (n.kind === 'letter') { if (past > r.good) { this.over(n); s.letters++; s.score += POINTS.letter * this.times; this.events.push({ e: 'kept', note: n }); } continue; }
      if (past <= r.good + LATE) continue;
      s.missed++;
      this.hurt(n, 'missed');
    }
    if (s.mortal && s.hp <= 0) { s.phase = 'lost'; this.events.push({ e: 'lost' }); }
    else if (s.tick >= c.end && !s.notes.length) { s.phase = 'won'; this.events.push({ e: 'won' }); }
  }
  private over(n: Note): void { this.s.notes = this.s.notes.filter((o) => o !== n); }
  private cut({ x, y, ago }: Cut): void {
    const { s, rules: r } = this, at = s.tick - Math.max(0, Math.min(HZ / 4, ago));
    let n: Note | null = null, off = Infinity;
    for (const o of s.notes) {
      const d = at - Sim.due(o);
      // A letter that is still some way off, or almost gone, is safe.
      if (Math.abs(d) <= (o.kind === 'letter' ? r.good * 0.6 : r.good) && Math.abs(d) < Math.abs(off)) { n = o; off = d; }
    }
    if (!n) { this.events.push({ e: 'air', x, y }); return; }
    if (n.kind === 'letter') { this.hurt(n, 'letter'); return; }
    const [wx, wy] = TO[n.ways[n.done]];
    if (!anyWay(n.kind) && x * wx + y * wy < LEAN) {
      // Drawing back for the swing is none yet.
      if (off < -r.good * 0.4) { this.events.push({ e: 'air', x, y }); return; }
      s.wrong++;
      this.hurt(n, 'wrong');
      return;
    }
    const perfect = Math.abs(off) <= r.perfect;
    s.score += (n.kind === 'gift' ? POINTS.gift : n.kind === 'shield' ? POINTS.shield : perfect ? POINTS.perfect : POINTS.good) * this.times;
    s.cuts++;
    if (perfect) s.perfect++;
    s.row++;
    s.best = Math.max(s.best, s.row);
    n.done++;
    const last = n.done >= n.ways.length;
    this.events.push({ e: 'cut', note: { ...n }, x, y, off, perfect, last });
    if (last) this.over(n);
    if (n.kind === 'shield') s.shield = true;
    if (n.kind === 'gift') s.hp = Math.min(HEALTH, s.hp + HEAL);
    if (s.row % ROW === 0) { s.hp = Math.min(HEALTH, s.hp + HEAL); this.events.push({ e: 'row', n: s.row }); }
  }
  private hurt(n: Note, why: 'missed' | 'wrong' | 'letter'): void {
    const { s, rules: r } = this;
    if (s.shield) { s.shield = false; this.events.push({ e: 'blocked', note: { ...n }, why }); }
    else {
      this.events.push({ e: 'hurt', note: { ...n }, why });
      s.row = 0;
      s.hp = Math.max(0, s.hp - (why === 'letter' ? r.sorry : r.hurt));
    }
    // The boss stays and wants the next one.
    if (n.kind === 'boss' && n.done < n.ways.length - 1) n.done++; else this.over(n);
  }
}
