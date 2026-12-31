// The rules of the machine and of a match: four players, a machine each, forty pulls, most cookies win.

/** badger (stands for anything but R), lion, fox, frog, cookie, pointer, folder, and refresh, which counts wherever it shows. */
export type Sym = 'W' | 'L' | 'F' | 'G' | 'C' | 'P' | 'D' | 'R';
export const SIZE = 24;
/** The three reels from top to bottom. Every stop is as likely as any other, and nothing is changed behind the scenes. */
export const STRIPS = ['DPCDGPRDCPFDLPCDGRWDCFPG', 'PDCPGDRCPDFCPLDGRCWDPFDG', 'CDPGDCRPFDPCDLGRDCWPFDPG'];
/** What three alike on a line give, in times of the bet. The least is the bet itself, so nobody is cheered for a loss. */
export const PAY: Record<Exclude<Sym, 'R'>, number> = { W: 20, L: 12, F: 7, G: 5, C: 3, P: 2, D: 1 };
/** Which row of each reel a line runs through. */
export const LINES = [[0, 0, 0], [1, 1, 1], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
export const HOUSE = {
  seats: 4, pulls: 40, bet: 20,
  /** A forced refresh bets this many times as much, and there are so many of them in a match. */
  force: 5, forces: 8,
  /** More than forty pulls can cost, so everybody plays to the end. */
  stack: 1500,
  /** Pulls for nothing after a refresh on every reel, and what they multiply. */
  free: 5, times: 2,
};
const cost = () => HOUSE.bet * (HOUSE.pulls - HOUSE.forces + HOUSE.forces * HOUSE.force);
export let COST = cost();
/** For a mod, before anything has begun. */
export function tune(house: Partial<typeof HOUSE> = {}, pay: Partial<typeof PAY> = {}): void { Object.assign(HOUSE, house); Object.assign(PAY, pay); COST = cost(); }

export type Stops = [number, number, number];
export const at = (reel: number, stop: number, row: number) => STRIPS[reel][(stop + row) % SIZE] as Sym;
export interface Hit { line: number; sym: Exclude<Sym, 'R'>; times: number }
export function hits(s: Stops): Hit[] {
  return LINES.flatMap((rows, line) => {
    const three = rows.map((row, reel) => at(reel, s[reel], row)), plain = three.filter((x) => x !== 'W');
    if (three.includes('R') || plain.some((x) => x !== plain[0])) return [];
    const sym = (plain[0] ?? 'W') as Hit['sym'];
    return [{ line, sym, times: PAY[sym] }];
  });
}
/** Whether every reel shows a refresh. */
export const refreshed = (s: Stops) => s.every((stop, reel) => [0, 1, 2].some((row) => at(reel, stop, row) === 'R'));
export const times = (s: Stops) => hits(s).reduce((n, h) => n + h.times, 0);

export interface Seat { cash: number; forces: number; stops: Stops; /** Whether reels may be held for the next pull. */ can: boolean; paid: number; back: number; hits: number }
/** What somebody has decided: the reels to hold, one bit each, and whether to force it. */
export interface Move { pins: number; force: boolean }
export interface Spin { stops: Stops; hits: Hit[]; won: number }
export interface Result extends Spin { pins: number; force: boolean; bet: number; free: Spin[]; /** Everything together. */ all: number }
export interface State { seed: number; pull: number; seats: Seat[] }

/** An even number from 0 to 1 for this seat, pull and purpose, so that leaving and coming back changes nothing. */
export function dice(seed: number, seat: number, pull: number, what: number): number {
  let h = seed ^ Math.imul(seat + 1, 0x9e3779b1) ^ Math.imul(pull + 1, 0x85ebca6b) ^ Math.imul(what + 1, 0xc2b2ae35);
  for (let i = 0; i < 2; i++) { h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); h ^= h >>> 16; }
  return (h >>> 0) / 2 ** 32;
}

export class Game {
  constructor(public s: State) {}
  static start(seed: number): Game {
    return new Game({ seed, pull: 0, seats: Array.from({ length: HOUSE.seats }, (_, p) => ({ cash: HOUSE.stack, forces: HOUSE.forces, stops: opening(seed, p), can: false, paid: 0, back: 0, hits: 0 })) });
  }
  get over(): boolean { return this.s.pull >= HOUSE.pulls; }
  /** Whether this seat may do this now. One reel has to turn. */
  may(p: number, m: Move): boolean { const s = this.s.seats[p]; return !this.over && (!m.force || s.forces > 0) && (!m.pins || (s.can && m.pins > 0 && m.pins < 7)); }
  /** Everybody pulls once, all at the same time. */
  pull(moves: Move[]): Result[] {
    if (moves.length !== HOUSE.seats || !moves.every((m, p) => this.may(p, m))) throw new Error('not allowed');
    const { seed, pull } = this.s;
    this.s.pull++;
    return moves.map((m, p) => {
      const s = this.s.seats[p], bet = HOUSE.bet * (m.force ? HOUSE.force : 1);
      const roll = (k: number) => [0, 1, 2].map((r) => Math.floor(dice(seed, p, pull, k * 3 + r) * SIZE)) as Stops;
      const stops = roll(0).map((x, r) => (m.pins >> r & 1 ? s.stops[r] : x)) as Stops;
      const spin = (x: Stops, k: number): Spin => ({ stops: x, hits: hits(x), won: times(x) * bet * k });
      const first = spin(stops, 1), free = refreshed(stops) ? Array.from({ length: HOUSE.free }, (_, i) => spin(roll(i + 1), HOUSE.times)) : [];
      const all = first.won + free.reduce((n, f) => n + f.won, 0);
      if (m.force) s.forces--;
      s.cash += all - bet; s.paid += bet; s.back += all; if (all) s.hits++;
      // Reels can be held after a miss, but not twice running. With free pulls it was no miss.
      s.can = !all && !free.length && !m.pins;
      s.stops = free.length ? free[free.length - 1].stops : stops;
      return { ...first, pins: m.pins, force: m.force, bet, free, all };
    });
  }
  /** 1 for the most cookies. Equal ones share a place. */
  place(p: number): number { return 1 + this.s.seats.filter((x) => x.cash > this.s.seats[p].cash).length; }
}
/** What a machine shows before the first pull: something that wins nothing. */
function opening(seed: number, p: number): Stops {
  for (let k = 0; ; k++) { const s = [0, 1, 2].map((r) => Math.floor(dice(seed, p, -1, k * 3 + r) * SIZE)) as Stops; if (!times(s) && !refreshed(s)) return s; }
}

// ---- the exact chances ------------------------------------------------------------------------------
const ALL = SIZE ** 3;
const key = (s: Stops) => (s[0] * SIZE + s[1]) * SIZE + s[2];
const unkey = (i: number): Stops => [Math.floor(i / SIZE / SIZE), Math.floor(i / SIZE) % SIZE, i % SIZE];
const held = (i: number, pins: number) => { const s = unkey(i); return key(s.map((x, r) => (pins >> r & 1 ? x : 0)) as Stops); };
/** For every choice of held reels: what the next pull gives on average (in bets), how often it gives anything, and at best. */
interface Table { mean: Float64Array; some: Float64Array; most: Float64Array }
let tables: Table[] | null = null;
function table(pins: number): Table {
  if (!tables) {
    const line = new Float64Array(ALL), ref = new Uint8Array(ALL);
    let base = 0;
    for (let i = 0; i < ALL; i++) { const s = unkey(i); base += line[i] = times(s); ref[i] = +refreshed(s); }
    base /= ALL;
    tables = Array.from({ length: 7 }, (_, m) => {
      const t: Table = { mean: new Float64Array(ALL), some: new Float64Array(ALL), most: new Float64Array(ALL) };
      let turning = 1;
      for (let r = 0; r < 3; r++) if (!(m >> r & 1)) turning *= SIZE;
      for (let i = 0; i < ALL; i++) { const k = held(i, m); t.mean[k] += (line[i] + ref[i] * HOUSE.free * HOUSE.times * base) / turning; t.some[k] += (line[i] || ref[i] ? 1 : 0) / turning; t.most[k] = Math.max(t.most[k], line[i]); }
      return t;
    });
  }
  return tables[pins];
}
export function chance(stops: Stops, pins: number): { mean: number; some: number; most: number } { const t = table(pins), k = held(key(stops), pins); return { mean: t.mean[k], some: t.some[k], most: t.most[k] }; }
/** The reels that are best held. 0 if none are. */
export function advice(stops: Stops): number { let best = 0; for (let m = 1; m < 7; m++) if (chance(stops, m).mean > chance(stops, best).mean + 1e-9) best = m; return best; }
/** What comes back of every cookie in the long run: never holding a reel, and always holding the best ones. */
export function returns(): { plain: number; best: number } {
  const plain = chance([0, 0, 0], 0).mean;
  let miss = 0, sum = 0;
  for (let i = 0; i < ALL; i++) { const s = unkey(i); if (times(s) || refreshed(s)) continue; miss++; sum += chance(s, advice(s)).mean; }
  const q = miss / ALL;
  return { plain, best: (plain + q * (sum / miss)) / (1 + q) };
}
