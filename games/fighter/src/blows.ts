// What a blow is, and the usual numbers of each sort of blow. The heroes in kits.ts and kits-more.ts change what is different.
// Times are in ticks of 1/60 second, lengths in units of the ring, seen from whoever strikes: x ahead, y up.

/** `cut` sweeps from angle to angle, 0 ahead and -1.57 up; `jab` goes straight ahead; `ring` goes all around. */
export type Light = { cut: [x: number, y: number, rx: number, ry: number, from: number, to: number, thick: number] } | { jab: [x: number, y: number, long: number, thick: number, turn?: number] } | { ring: [y: number, rx: number, ry: number, thick: number] };
/** What a hit does. */
export interface Hit {
  dmg: number;
  /** How far it pushes, and how long whoever is hit or blocks can do nothing. */
  push: number; stun: number; guard: number;
  /** Both stand still for so long: how heavy it feels. */
  stop: number;
  /** `low` has to be blocked crouching, `over` standing. */
  at?: 'low' | 'over';
  /** Throws into the air that fast. */
  lift?: number;
  /** Knocks over. */
  drop?: boolean;
  /** Breaks the edge of the window. */
  big?: boolean;
  /** Pulls closer instead of pushing away. */
  pull?: boolean;
  /** Whoever is hit walks slowly for so many ticks and cannot run. */
  slow?: number;
  /** What it gives when it hits: a share of the damage as life, and battery taken from the others. */
  heal?: number; steal?: number;
}
export interface Shot extends Hit {
  kind: ShotKind; x: number; y: number; vx: number; vy?: number; fall?: number; w: number; h: number; life: number; hits?: number;
  /** Comes back after so many ticks. */
  back?: number;
  /** Lies in wait after it has landed. */
  lies?: boolean;
  /** Comes down over the other one, `x` counts from there, and nothing stops it on the way. */
  rain?: boolean;
  /** For `own`: its picture, how fast it turns, and how large it is. */
  pic?: string; turn?: number; size?: number;
}
export type ShotKind = 'enter' | 'mail' | 'wheel' | 'cross' | 'spam' | 'own';
export interface Hold { pics: string[]; ticks: number; dmg: number; /** Holds it up high. */ high?: boolean; /** Right through the window. */ through?: boolean; back?: boolean }
export interface Move extends Hit {
  /** 1 light, 2 heavy, 3 special, 4 super. A move that has touched goes over into a higher one. */
  level: number;
  wait: number; live: number; rest: number;
  box: readonly [x0: number, x1: number, y0: number, y1: number];
  /** How fast it goes forward while it strikes, and while it gets ready. */
  go?: number; ready?: number;
  /** Leaves the ground that fast when it begins to strike. */
  rise?: number;
  /** Strikes again each so many ticks; `last` is what is different about the last time. */
  every?: number; last?: Partial<Hit>;
  /** Cannot be hit from the first tick to this one. */
  safe?: number;
  /** Takes one hit without being stopped. */
  armor?: boolean;
  shots?: Shot[]; each?: number;
  /** Takes hold of whoever is in the box. Blocking does not help. */
  hold?: Hold;
  /** Low down while it lasts. */
  low?: boolean;
  /** Goes past the other one instead of pushing. */
  soft?: boolean;
  /** Cannot be seen while it gets ready: under the ground, or as clear as glass. */
  hide?: 'dig' | 'gone';
  /** Can begin in the air with the button for specials. */
  sky?: boolean;
  /** Jumps off whoever it hits. */
  hop?: number;
  w: string; s: string[]; beat?: number; spin?: number; light?: Light;
}
export type MoveId = 'l' | 'l2' | 'h' | 'cl' | 'ch' | 'al' | 'ah' | 'throw' | 'f' | 'u' | 'd' | 'super' | 'finish';
export type Kit = Record<MoveId, Move>;

export type Some = Partial<Move>;
const pics = (w: string, s: string) => ({ w, s: s.split(' ') });
export const L = (w: string, s: string, x: number, light: Light, m: Some = {}): Move => ({ level: 1, wait: 5, live: 3, rest: 9, dmg: 32, push: 7, stun: 17, guard: 13, stop: 6, box: [0, x, 90, 210], ...pics(w, s), light, ...m });
export const H = (w: string, s: string, x: number, light: Light, m: Some = {}): Move => ({ level: 2, wait: 10, live: 4, rest: 19, dmg: 76, push: 14, stun: 23, guard: 17, stop: 10, big: true, box: [0, x, 60, 230], go: 4, ...pics(w, s), light, ...m });
export const CL = (w: string, s: string, x: number, m: Some = {}): Move => ({ level: 1, wait: 5, live: 3, rest: 9, dmg: 28, push: 7, stun: 16, guard: 12, stop: 5, at: 'low', low: true, box: [0, x, 20, 120], ...pics(w, s), light: { jab: [80, -90, 120, 40] }, ...m });
export const CH = (w: string, s: string, x: number, m: Some = {}): Move => ({ level: 2, wait: 9, live: 4, rest: 22, dmg: 66, push: 9, stun: 0, guard: 16, stop: 8, at: 'low', drop: true, low: true, box: [0, x, 0, 80], ...pics(w, s), light: { cut: [40, -40, x, 60, 1.6, -0.2, 50] }, ...m });
export const AL = (w: string, s: string, x: number, light: Light, m: Some = {}): Move => ({ level: 1, wait: 4, live: 14, rest: 6, dmg: 40, push: 7, stun: 18, guard: 13, stop: 6, at: 'over', box: [-20, x, -60, 150], ...pics(w, s), light, ...m });
export const AH = (w: string, s: string, x: number, light: Light, m: Some = {}): Move => ({ level: 2, wait: 7, live: 12, rest: 8, dmg: 72, push: 10, stun: 23, guard: 17, stop: 9, at: 'over', big: true, box: [-20, x, -90, 170], ...pics(w, s), light, ...m });
export const S = (w: string, s: string, box: Move['box'], m: Some): Move => ({ level: 3, wait: 12, live: 6, rest: 20, dmg: 90, push: 13, stun: 22, guard: 16, stop: 10, box, ...pics(w, s), ...m });
export const T = (w: string, hold: Partial<Hold> & { pics: string[] }, m: Some = {}): Move => ({ level: 2, wait: 4, live: 2, rest: 20, dmg: 0, push: 0, stun: 0, guard: 0, stop: 0, box: [0, 170, 0, 250], w, s: [hold.pics[0]], hold: { ticks: 26, dmg: 105, ...hold }, ...m });
export const U = (w: string, s: string, box: Move['box'], m: Some): Move => ({ level: 4, wait: 16, live: 10, rest: 26, dmg: 240, push: 20, stun: 0, guard: 20, stop: 12, drop: true, big: true, safe: 16, box, ...pics(w, s), ...m });
/** Runs into the other one; what follows is shown by the rules, see `FINAL` in sim.ts. */
export const X = (w: string, s: string, m: Some = {}): Move => ({ level: 4, wait: 16, live: 26, rest: 30, dmg: 40, push: 16, stun: 0, guard: 22, stop: 14, safe: 20, go: 22, box: [0, 170, 20, 250], ...pics(w, s), ...m });


// ---- light, by how far it goes -----------------------------------------------------------------------------------
export const straight = (x: number, y = 135, thick = 56, turn = 0): Light => ({ jab: [x * 0.72, -y, x * 0.8, thick, turn] });
export const down = (x: number, thick = 95): Light => ({ cut: [28, -115, x * 1.12, x, -2.1, 0.75, thick] });
export const up = (x: number, thick = 90): Light => ({ cut: [30, -140, x * 1.05, x * 1.15, 1.3, -1.3, thick] });
export const side = (x: number, y = 110, thick = 80): Light => ({ cut: [15, -y, x * 1.25, x * 0.45, -2.6, 0.5, thick] });
export const round = (x: number, y = 130, high = x * 0.5, thick = 65): Light => ({ ring: [-y, x, high, thick] });

// ---- sorts of specials --------------------------------------------------------------------------------------------
/** Rises and strikes again and again; hits whoever comes from above. */
export const RISE = (w: string, s: string, x: number, m: Some = {}): Move => S(w, s, [-60, x, 0, 320], { wait: 5, live: 20, rest: 25, safe: 8, rise: 21, go: 3, every: 6, dmg: 28, stop: 4, lift: 16, push: 3, beat: 4, last: { lift: 12, push: 10, stop: 9, big: true }, light: up(x), ...m });
/** Throws something. */
export const FIRE = (w: string, s: string, shot: Partial<Shot> | Partial<Shot>[], m: Some = {}): Move => S(w, s, [0, 0, 0, 0], { wait: 14, live: 3, rest: 22, dmg: 0, shots: [shot].flat().map((o) => ({ kind: 'own' as const, x: 140, y: 130, vx: 13, w: 100, h: 90, life: 100, dmg: 62, push: 11, stun: 22, guard: 16, stop: 7, ...o })), ...m });
/** Takes hold, which nobody can block. */
export const SEIZE = (w: string, hold: Partial<Hold> & { pics: string[] }, m: Some = {}): Move => S(w, hold.pics[0], [0, 205, 0, 250], { wait: 9, live: 3, rest: 32, dmg: 0, hold: { ticks: 38, dmg: 160, ...hold }, ...m });
/** A super of many blows. */
export const STORM = (w: string, s: string, box: Move['box'], m: Some = {}): Move => U(w, s, box, { live: 56, every: 8, dmg: 32, go: 5, stop: 5, drop: false, stun: 22, push: 5, beat: 4, ...m, last: { drop: true, dmg: 62, push: 20, stop: 16, ...m.last } });
/** A super that throws many things; `f` gives what is different about each. */
export const HAIL = (w: string, s: string, n: number, each: number, f: (i: number) => Partial<Shot>, m: Some = {}): Move => U(w, s, [0, 0, 0, 0], { live: n * each, dmg: 0, each, beat: each, shots: Array.from({ length: n }, (_, i) => ({ kind: 'own' as const, x: 140, y: 130, vx: 17, w: 110, h: 90, life: 90, dmg: Math.round(330 / n), push: 6, stun: 26, guard: 18, stop: 4, ...f(i), ...(i === n - 1 ? { drop: true, big: true } : {}) })), ...m });
