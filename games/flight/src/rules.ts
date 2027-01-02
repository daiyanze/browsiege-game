// The rules of the flying chess, without a page. Every seat counts its own way: -1 in the hangar, 0 on the pad, 1 to 50 around
// the board, 51 to 55 on the last stretch, 56 at home. The cell in front of the last stretch of seat s is number s * 13 of 52.

export const HOME = 56, TURN = 50, FLY = 18, LAND = 30, STRETCH = 53, RING = 52;
/** What a mod may change. */
export const HOUSE = { /** What is on the six sides of the die. */ die: [1, 2, 3, 4, 5, 6], /** So many sixes in a row end the turn. */ sixes: 3, /** How far a jump on one's own colour goes, in steps of four. 0: none. */ jump: 1 };
export function tune(h: Partial<typeof HOUSE> = {}): void { Object.assign(HOUSE, h); }
export type Act = { do: 'roll' } | { do: 'go'; i: number };
/** What an act did, for the page: a roll or the legs of a plane. */
export interface Heard { seat: number; die: number; what?: 'go' | 'stuck' | 'three'; i?: number; from?: number; legs?: Leg[]; /** The place of a seat that has all planes home now. */ done?: number }
export interface Setup { /** Who plays, by seat: 0 below, then on clockwise. */ seats: number[]; planes: number; /** What takes a plane out of the hangar. */ off: number[] }
export interface State extends Setup {
  seed: number; /** Rolls so far. */ n: number;
  turn: number; /** 0: has to roll. */ die: number; /** Sixes in a row. */ sixes: number;
  at: number[][]; /** Seats that are done, the first first. */ done: number[];
  /** For the last page: how often each has hit somebody and was hit. */ hits: number[]; lost: number[];
}
export type Hit = [seat: number, plane: number, from: number];
/** One part of a move. `hits` are those who go back to the hangar when it ends, or on the way for a flight. */
export interface Leg { how: 'out' | 'walk' | 'jump' | 'fly'; to: number[]; hits: Hit[] }

/** An even number from 0 to 1, so that leaving and coming back changes nothing. */
export function dice(seed: number, n: number, what = 0): number {
  let h = seed ^ Math.imul(n + 1, 0x85ebca6b) ^ Math.imul(what + 1, 0xc2b2ae35);
  for (let i = 0; i < 2; i++) { h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16; }
  return (h >>> 0) / 2 ** 32;
}
/** The number of the cell, or -1 where nobody else can come. */
export const cell = (seat: number, p: number) => (p >= 1 && p <= TURN ? (seat * 13 + 2 + p) % RING : -1);
/** Whose colour a cell has. */
export const colour = (c: number) => c % 4;

/** Where a plane goes with that number, leg by leg. Knows nothing of hits. */
export function route(from: number, die: number): Leg[] {
  if (from < 0) return [{ how: 'out', to: [0], hits: [] }];
  const walk: number[] = [];
  for (let i = 1, p = from, way = 1; i <= die; i++) { if (p === HOME) way = -1; p += way; walk.push(p); }
  const legs: Leg[] = [{ how: 'walk', to: walk, hits: [] }], end = walk[die - 1];
  if (!HOUSE.jump || end < 1 || end >= TURN || end % 4 !== 2) return legs;
  const far = (p: number) => Math.min(TURN, p + 4 * HOUSE.jump);
  const add = (how: 'jump' | 'fly', to: number) => legs.push({ how, to: [to], hits: [] });
  if (end === FLY) { add('fly', LAND); add('jump', far(LAND)); }
  else { add('jump', far(end)); if (far(end) === FLY) add('fly', LAND); }
  return legs;
}
export const last = (legs: Leg[]) => { const l = legs[legs.length - 1]; return l.to[l.to.length - 1]; };

export class Game {
  /** What the last act did. Not kept. */
  heard: Heard | null = null;
  constructor(public s: State) {}
  static start(seed: number, o: Setup): Game {
    const all = () => [0, 0, 0, 0];
    return new Game({ ...o, seed, n: 0, turn: o.seats[Math.floor(dice(seed, -1) * o.seats.length)], die: 0, sixes: 0, at: [0, 1, 2, 3].map((p) => (o.seats.includes(p) ? Array(o.planes).fill(-1) : [])), done: [], hits: all(), lost: all() });
  }
  get over(): boolean { return this.s.done.length >= this.s.seats.length - 1; }
  /** The planes that can go now. */
  get can(): number[] {
    const { s } = this;
    return !s.die || this.over ? [] : s.at[s.turn].flatMap((p, i) => (p === HOME || (p < 0 && !s.off.includes(s.die)) ? [] : [i]));
  }
  /** Rolls. 'three': the third six in a row ends the turn. 'stuck': nothing can go. */
  roll(): { die: number; what: 'go' | 'stuck' | 'three' } {
    const { s } = this;
    if (s.die || this.over) throw new Error('not allowed');
    const die = (s.die = HOUSE.die[Math.floor(dice(s.seed, s.n++) * 6)]);
    s.sixes = die === 6 ? s.sixes + 1 : 0;
    if (s.sixes >= HOUSE.sixes) { this.next(); return { die, what: 'three' }; }
    if (this.can.length) return { die, what: 'go' };
    this.next();
    return { die, what: 'stuck' };
  }
  /** The legs of a move, with everybody it would send back. */
  look(i: number): Leg[] {
    const { s } = this, me = s.turn, legs = route(s.at[me][i], s.die), gone = new Set<string>();
    const strike = (l: Leg, ok: (seat: number, p: number) => boolean) => {
      for (const o of s.seats) if (o !== me) s.at[o].forEach((p, k) => { if (ok(o, p) && !gone.has(`${o}.${k}`)) { gone.add(`${o}.${k}`); l.hits.push([o, k, p]); } });
    };
    for (const l of legs) {
      // The flight crosses the last stretch of whoever sits opposite.
      if (l.how === 'fly') strike(l, (o, p) => o === (me + 2) % 4 && p === STRETCH);
      const c = cell(me, l.to[l.to.length - 1]);
      if (c >= 0) strike(l, (o, p) => cell(o, p) === c);
    }
    return legs;
  }
  move(i: number): Leg[] {
    const { s } = this, me = s.turn;
    if (!this.can.includes(i)) throw new Error('not allowed');
    const legs = this.look(i);
    s.at[me][i] = last(legs);
    for (const l of legs) for (const [o, k] of l.hits) { s.at[o][k] = -1; s.hits[me]++; s.lost[o]++; }
    const home = s.at[me].every((p) => p === HOME);
    if (home) s.done.push(me);
    if (s.die === 6 && !home && !this.over) s.die = 0; else this.next();
    return legs;
  }
  /** Everything that is done to a match goes through here, so that every device does the same. */
  act(seat: number, a: Act): boolean {
    const { s } = this;
    if (this.over || seat !== s.turn) return false;
    if (a.do === 'roll') { if (s.die) return false; this.heard = { seat, ...this.roll() }; return true; }
    if (a.do !== 'go' || !this.can.includes(a.i)) return false;
    const from = s.at[seat][a.i], die = s.die, had = s.done.length;
    this.heard = { seat, die, i: a.i, from, legs: this.move(a.i), ...(s.done.length > had ? { done: s.done.length } : {}) };
    return true;
  }
  /** For the rules of a mod: puts a plane somewhere, but never home. */
  put(seat: number, i: number, to: number): boolean {
    const at = this.s.at[seat];
    if (this.over || !at || at[i] === undefined || at[i] === HOME || this.s.done.includes(seat)) return false;
    at[i] = Math.min(HOME - 1, Math.max(-1, Math.round(to)));
    return true;
  }
  private next(): void {
    const { s } = this;
    s.die = 0; s.sixes = 0;
    if (this.over) return;
    do s.turn = (s.turn + 1) % 4; while (!s.seats.includes(s.turn) || s.done.includes(s.turn));
  }
  /** How far somebody is, from 0 to 1. */
  far(p: number): number { return this.s.at[p].reduce((n, x) => n + x + 1, 0) / (this.s.planes * (HOME + 1)); }
  /** Everybody, the best first. */
  get order(): number[] { const { done, seats } = this.s; return [...done, ...seats.filter((p) => !done.includes(p)).sort((a, b) => this.far(b) - this.far(a))]; }
}
/** Whether what was kept is a match that can go on. */
export function whole(s: State): boolean {
  const int = (x: unknown, a: number, b: number) => Number.isInteger(x) && (x as number) >= a && (x as number) <= b;
  return int(s.seed, -(2 ** 31), 2 ** 32) && int(s.n, 0, 1e6) && int(s.die, 0, 6) && int(s.sixes, 0, 20) && int(s.planes, 1, 4) && s.seats.length >= 2 && s.seats.every((p) => int(p, 0, 3)) && s.seats.includes(s.turn) && !s.done.includes(s.turn)
    && s.off.every((d) => int(d, 1, 6)) && s.off.includes(6) && s.at.length === 4 && s.at.every((a, p) => a.length === (s.seats.includes(p) ? s.planes : 0) && a.every((x) => int(x, -1, HOME))) && s.done.length < s.seats.length - 1 && s.hits.length === 4 && s.lost.length === 4;
}
