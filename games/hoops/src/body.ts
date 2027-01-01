// How the players stand and move. A pose is a handful of numbers: where the hips, the feet and the paws are. What a player
// does gives the pose it should have, the picture runs after it, so that every move flows into the next, and the
// limbs find their own way between hip and foot and between shoulder and paw. Lengths are pixels of the picture.
import { CAST } from '../../../shared/content/cast';
import { HERO_OF, SHOT, type HeroId, type Role } from './data';
import { LEGS } from './legs';
import { shade, type Card, type Rgb, type Solid, type V3 } from './solid';
import type { Player, State } from './sim';

/** Metres for each pixel of a player. */
export const PX = 0.0208;
export const BALL_PX = 7.4;
export const TEAM: Rgb[] = [[31, 123, 255], [255, 45, 63]];
const SHORTS: Rgb[] = [[20, 78, 178], [178, 24, 42]];
const WHITE: Rgb = [250, 248, 240];

export interface Pose {
  /** How high the hips are, 1 when standing, and where they are moved to. */
  hip: number; hx: number; hz: number;
  /** The whole body forwards and to the side, and the back alone forwards. */
  pitch: number; roll: number; bend: number;
  /** 0: the feet stand on the ground. 1: they go with the body. */
  stiff: number;
  /** Feet from between them on the ground, paws and ball from between the shoulders; the left one first. */
  f0: V3; f1: V3; h0: V3; h1: V3; ball: V3;
  tip: number;
}
interface Aim extends Pose { /** Turned further than it looks. */ turn: number; has: boolean; sharp: number }
const stand = (): Aim => ({ hip: 1, hx: 0, hz: 0, pitch: 0, roll: 0, bend: 0.08, stiff: 0, f0: [-7, 0, 0], f1: [7, 0, 1], h0: [-15, -25, 4], h1: [15, -25, 4], ball: [12, -22, 12], tip: 0, turn: 0, has: false, sharp: 20 });

/** Legs, back and breadth. Those under the hoop are the big ones. */
const BUILD: Record<Role, [leg: number, back: number, wide: number]> = { PG: [30, 20, 3.4], SG: [32, 21, 3.8], SF: [33.5, 22, 4.6], PF: [35, 23, 5.6], C: [36, 24, 6.6] };
export const tall = (h: HeroId): number => { const [a, b] = BUILD[HERO_OF[h].role]; return a + b + 38 + (NECK[h] ?? 0); };
/** Who carries the head higher than the others, by how much. */
const NECK: Partial<Record<HeroId, number>> = { giraffe: 10 };
const NO_LEGS: Partial<Record<HeroId, true>> = { snake: true, snail: true, octopus: true, spider: true, crab: true };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixed = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Where t is on a way of several stations. */
const way = (t: number, ...at: [number, V3][]): V3 => { for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return mixed(at[i - 1][1], at[i][1], ease((t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]))); return at.at(-1)![1]; };

/** What a player's body does right now. */
export function aim(p: Player, s: State, tick: number, gait: number): Aim {
  const o = stand(), a = p.act, has = s.ball.held === p.id, side = p.hand;
  const speed = Math.hypot(p.vx, p.vy), beat = tick * 0.07 + p.id * 1.7, air = p.z > 0.06;
  const set = (more: Partial<Aim>) => Object.assign(o, more);
  o.has = has;
  o.hip = 1 + Math.sin(beat) * 0.012;
  o.h0 = [-14, -25 + Math.sin(beat), 4]; o.h1 = [14, -25 + Math.sin(beat + 0.4), 4];
  const crossed = a.do === 'drive' && a.how === 'behind';

  // Legs: they step the way it goes, which need not be the way it looks.
  if (speed > 0.5 && !air) {
    const to = Math.atan2(p.vy, p.vx) - p.face, mz = Math.cos(to), mx = Math.sin(to), w = gait, long = Math.min(17, 6 + speed * 2.2);
    const foot = (k: number): V3 => { const c = Math.sin(w + (k < 0 ? 0 : Math.PI)), up = Math.max(0, Math.cos(w + (k < 0 ? 0 : Math.PI))); return [k * 6 + mx * c * long * 0.8, up * Math.min(12, 3 + speed * 1.7), mz * c * long + (mz > 0 ? up * -3 : 0)]; };
    o.f0 = foot(-1); o.f1 = foot(1);
    o.hip = 0.95 + Math.abs(Math.cos(w)) * 0.04;
    o.bend = 0.1 + Math.max(-0.1, mz * 0.035 * speed);
    const c = Math.sin(w) * Math.min(1, speed / 4);
    o.h0 = [-13, -17 + c * 3, 5 - c * 14]; o.h1 = [13, -17 - c * 3, 5 + c * 14];
    o.sharp = 30;
  }
  if (air) { o.f0 = [-6, 4, -5]; o.f1 = [6, 2, 1]; o.tip = 4; }
  const low = (k: number, wide: number) => { o.hip = Math.min(o.hip, k); if (speed < 0.5) { o.f0 = [-wide, 0, 0]; o.f1 = [wide, 0, 1]; } else { o.f0[0] -= wide * 0.45; o.f1[0] += wide * 0.45; } };

  // The ball bounces beside the paw that has it.
  const bounce = (x: number, z: number, high: number, rate = 0.2) => {
    const up = Math.abs(Math.sin(tick * rate)), [leg, back] = BUILD[p.role], floor = -(leg * o.hip + back), y = floor + BALL_PX + up * high;
    o.ball = [x, y, z];
    const paw: V3 = [x * 0.96, Math.max(y + BALL_PX + 1, floor + 27), z - 1];
    if (x < 0) o.h0 = paw; else o.h1 = paw;
    o.sharp = 34;
  };
  const both = (y: number, z: number, x = 0) => { o.ball = [x, y, z]; o.h0 = [x - 7, y - 2, z - 2]; o.h1 = [x + 7, y - 3, z - 3]; };

  switch (a.do) {
    case 'fall': {
      const k = ease(a.t / 9), up = ease((a.t - (a.long - 16)) / 16), d = k * (1 - up);
      set({ hip: mix(0.9, 0.22, d), pitch: -0.75 * d, stiff: 0, bend: 0.3, f0: [-9, 3 * d, 22 * d], f1: [9, 1, 26 * d], h0: [-17, -17, -13 * d], h1: [17, -17, -13 * d], sharp: 26 });
      break;
    }
    case 'dive': {
      const out = ease(a.t / 8), up = ease((a.t - (a.long - 15)) / 15), d = out * (1 - up);
      set({ hip: mix(0.85, 0.24, d), pitch: 1.42 * d, bend: 0.12, stiff: d, f0: [-5, 1, -2], f1: [5, 4, 2], h0: [-6, 27 * d - 10 * (1 - d), 7], h1: [6, 29 * d - 10 * (1 - d), 7], tip: 6 * d, ball: [0, 34 * d - 12 * (1 - d), 9], sharp: 30 });
      break;
    }
    case 'aim': case 'fake': {
      const k = a.do === 'fake' ? Math.sin(Math.min(1, a.t / a.long) * Math.PI) : 0;
      if (a.kind === 'pass') { both(-8, 12 + 13 * k, -side * 4 * k); set({ hip: 0.88, bend: 0.15 }); break; }
      set({ hip: a.do === 'fake' ? 0.8 + k * 0.2 : 0.76, bend: 0.2 - k * 0.12, f0: [-8, 0, 2], f1: [8, 0, -2] });
      both(-6 + k * 25, 12);
      break;
    }
    case 'shot': {
      const t = a.t, gone = t >= a.go, k = ease(t / Math.max(6, a.go - 3));
      set({ hip: t < SHOT.up ? 0.8 : 1, bend: 0.02, f0: [-6, 0, 1], f1: [6, 0, -2], tip: air ? 6 : 0, sharp: 30 });
      if (a.kind === 'hook') {
        set({ roll: -0.16 * side, turn: side * 1.2, f0: [-6, air ? 9 : 0, 4] });
        const up = way(t, [0, [side * 14, -8, 6]], [a.go - 3, [side * 17, 25, 0]], [a.go + 3, [side * 3, 33, 4]]), low2: V3 = [-side * 13, -4, 9];
        o.ball = [up[0], up[1] + 8, up[2]];
        if (side > 0) { o.h1 = up; o.h0 = low2; } else { o.h0 = up; o.h1 = low2; }
        break;
      }
      if (a.kind === 'float') {
        const up = way(t, [0, [side * 6, -10, 10]], [a.go, [side * 6, 29, 9]], [a.go + 5, [side * 6, 30, 15]]);
        set({ f0: [-5, 14, 8], f1: [5, 0, -5] });
        o.ball = [up[0], up[1] + 8, up[2] + 1];
        if (side > 0) { o.h1 = up; o.h0 = [-13, -8, 9]; } else { o.h0 = up; o.h1 = [13, -8, 9]; }
        break;
      }
      const h = mixed([0, -4, 12], [2, 31, 7], k);
      o.ball = [h[0], h[1] + 5, h[2]];
      o.h1 = gone ? [4, 32, 13] : [h[0] + 3, h[1] - 2, h[2] - 3];
      o.h0 = gone ? [-8, 25, 8] : [h[0] - 7, h[1], h[2] + 1];
      if (a.kind === 'fade') set({ pitch: air ? -0.36 : -0.08, stiff: air ? 1 : 0, f0: [-6, 3, 2], f1: [5, 9, 9] });
      break;
    }
    case 'rush': {
      const t = a.t / a.go, slam = a.t >= a.go - 3;
      set({ f0: [-5, 15, 9], f1: [5, 1, -7], tip: 5, bend: 0.08, sharp: 30 });
      if (a.kind === 'dunk' || a.kind === 'alley' || a.kind === 'putback') {
        const st = a.style, one = (v: V3) => { o.ball = [v[0], v[1] + 7, v[2] + 1]; if (side > 0) { o.h1 = v; o.h0 = [-14, 2, 6]; } else { o.h0 = v; o.h1 = [14, 2, 6]; } };
        const down: V3 = [side * 4, 15, 17];
        if (st === 1) { const v = slam ? 16 : mix(-6, 30, ease(t * 1.4)), z = slam ? 16 : mix(12, -9, ease(t * 1.6 - 0.4)); both(v, z); }
        else if (st === 2) one(slam ? down : way(t, [0, [side * 8, -8, 10]], [0.4, [side * 13, -14, -12]], [0.75, [side * 12, 24, -10]], [1, [side * 5, 33, 6]]));
        else if (st === 3) { set({ turn: ease(Math.min(1, t * 1.1)) * Math.PI * 2 * side }); one(slam ? down : way(t, [0, [side * 8, -8, 10]], [0.8, [side * 12, 27, 2]], [1, [side * 6, 33, 6]])); }
        else if (st === 4) { set({ turn: ease(t * 1.2) * Math.PI }); const v = slam ? 22 : mix(-6, 32, ease(t * 1.3)), z = slam ? -15 : mix(11, 1, ease(t)); both(v, z); }
        else one(slam ? down : way(t, [0, [side * 8, -8, 10]], [0.6, [side * 12, 26, -7]], [1, [side * 6, 34, 4]]));
        if (slam) set({ f0: [-6, 12, 11], f1: [6, 13, 9] });
        if (a.kind === 'alley' && !has) { o.h0 = [-7, 27, 9]; o.h1 = [7, 27, 9]; }
      } else {
        // A layup goes up with one paw; changed in the air it comes down and goes up with the other.
        const up = a.kind === 'switch' ? way(a.t, [a.x2 - 1, [side * 7, 26, 10]], [a.x2 + 7, [0, -2, 15]], [a.go, [-side * 9, 28, 10]]) : way(t, [0, [side * 7, -8, 11]], [0.8, [side * 6, 29, 10]], [1, [side * 5, 32, 11]]);
        const on = a.kind === 'switch' && a.t > a.x2 + 7 ? -side : side;
        o.ball = [up[0], up[1] + 8, up[2] + 1];
        if (on > 0) { o.h1 = up; o.h0 = [-13, -6, 8]; } else { o.h0 = up; o.h1 = [13, -6, 8]; }
        if (a.kind === 'switch') o.roll = -side * 0.14;
      }
      break;
    }
    case 'throw': { const k = Math.max(0, 1 - a.t / 12); set({ bend: 0.12 + 0.12 * k }); o.h0 = [-5 - 8 * (1 - k), -7 - 14 * (1 - k), 8 + 19 * k]; o.h1 = [5 + 8 * (1 - k), -7 - 14 * (1 - k), 8 + 19 * k]; break; }
    case 'leap': { const down = a.t > 26; set({ f0: [-6, 6, -6], f1: [6, 2, 1], tip: 6, bend: 0.02, sharp: 28 }); o.h0 = down ? [-13, 8, 8] : [-6, 27, 5]; o.h1 = down ? [13, 10, 8] : [5, 34, 7]; if (a.t < 3) o.hip = 0.8; if (has) both(20, 11); break; }
    case 'land': { set({ hip: 0.8, bend: 0.25 }); o.h0 = [-16, -16, 8]; o.h1 = [16, -16, 8]; if (has) both(-4, 12); break; }
    case 'steal': { const k = Math.sin(Math.min(1, a.t / 15) * Math.PI); low(0.76, 11); set({ bend: 0.28 + 0.3 * k, sharp: 30 }); const v: V3 = [side * 6 * (1 - k) + side * 3, -15, 11 + 22 * k]; if (side > 0) { o.h1 = v; o.h0 = [-17, -14, 3]; } else { o.h0 = v; o.h1 = [17, -14, 3]; } break; }
    case 'drive': {
      const t = a.t / a.long, k = ease(t), from = side, tox = -side;
      o.sharp = 34;
      if (a.how === 'cross') { low(0.72, 9); o.bend = 0.38; o.roll = Math.sin(t * Math.PI) * -from * 0.22; const x = mix(from * 17, tox * 17, k); bounce(x, 13, 0); o.ball[1] += Math.abs(Math.cos(t * Math.PI)) * 12; o.h0 = x < 0 ? [x, o.ball[1] + 9, 12] : [-14, -20, 8]; o.h1 = x >= 0 ? [x, o.ball[1] + 9, 12] : [14, -20, 8]; }
      else if (crossed) { low(0.76, 9); o.bend = 0.26; o.roll = Math.sin(t * Math.PI) * from * 0.14; const x = mix(from * 16, tox * 16, k), z = mix(4, -15, Math.sin(t * Math.PI)); bounce(x, z, 0); o.ball[1] += Math.abs(Math.cos(t * Math.PI)) * 14; if (t < 0.5) { o.h0 = from < 0 ? [x, o.ball[1] + 8, z] : [-14, -18, 6]; o.h1 = from > 0 ? [x, o.ball[1] + 8, z] : [14, -18, 6]; } else { o.h0 = tox < 0 ? [x, o.ball[1] + 8, z] : [-14, -18, 6]; o.h1 = tox > 0 ? [x, o.ball[1] + 8, z] : [14, -18, 6]; } }
      else if (a.how === 'spin') { low(0.8, 6); set({ turn: k * Math.PI * 2 * from, bend: 0.2 }); bounce(from * 13, 11, 14, 0.24); }
      else if (a.how === 'back') { set({ pitch: -0.2 * Math.sin(t * Math.PI), bend: 0.05, hip: 0.84 }); o.f0 = [-8, 0, 12 * (1 - t)]; o.f1 = [8, 4 * Math.sin(t * Math.PI), -6]; if (t < 0.55) bounce(from * 14, 10, 20, 0.3); else both(-9, 11); }
      else if (a.how === 'hesi') { set({ hip: 0.86 + 0.14 * Math.sin(t * Math.PI), bend: 0.12 }); o.f0 = [-8, 0, from * 9]; o.f1 = [8, 0, -from * 9]; const x = mix(from * 13, tox * 13, k); bounce(x, 4, 0); o.ball[1] += Math.abs(Math.cos(t * Math.PI)) * 16; }
      else { low(0.8, 2); o.bend = 0.48; bounce(from * 14, 17, 20, 0.3); o[from > 0 ? 'h0' : 'h1'] = [-from * 14, -12, 10]; }
      break;
    }
    default:
      if (has) {
        if (p.pose === 'post') { low(0.76, 11); o.bend = 0.18; bounce(side * 12, 15, 15, 0.17); o[side > 0 ? 'h0' : 'h1'] = [-side * 17, -10, -7]; }
        else if (p.dribble === 1) { low(speed > 2 ? 0.92 : 0.84, speed > 2 ? 0 : 9); o.bend = Math.max(o.bend, 0.24); bounce(side * 15, speed > 2 ? 14 : 8, speed > 2 ? 27 : 20, speed > 2 ? 0.2 : 0.16); if (speed < 2) o[side > 0 ? 'h0' : 'h1'] = [-side * 15, -13, 11]; }
        else { both(-12, 12); set({ hip: 0.9, bend: 0.14 }); }
      } else if (p.slow > 8 && !air) { const w = Math.sin(tick * 0.5); set({ roll: w * 0.16, bend: -0.05, hip: 0.86 }); o.h0 = [-23, -2 + w * 6, 6]; o.h1 = [23, -2 - w * 6, 6]; }
      else if (p.pose === 'hands') { low(0.92, 9); o.h0 = [-11, 22, 9]; o.h1 = [11, 25, 9]; }
      else if (p.pose === 'stance') { low(0.7, 14); o.bend = 0.34; const w = Math.sin(tick * 0.12) * 2; o.h0 = [-24, -12 + w, 11]; o.h1 = [24, -9 - w, 13]; }
      else if (p.pose === 'box') { low(0.74, 14); o.bend = 0.24; o.h0 = [-22, -13, -7]; o.h1 = [22, -13, -7]; }
      else if (p.pose === 'screen') { low(0.9, 11); o.h0 = [4, -12, 10]; o.h1 = [-4, -14, 11]; }
      else if (p.call > 0) { o.h1 = [9, 27, 7]; if (speed < 0.5) o.f1 = [9, 0, 2]; }
      else if (s.phase === 'dead' && s.wait > 8 && s.hero === p.id) { const w = Math.abs(Math.sin(tick * 0.16)); o.h0 = [-9, 20 + w * 9, 8]; o.h1 = [9, 23 + w * 9, 8]; o.hip = 0.94 + w * 0.06; }
      else if (s.phase === 'over' && s.winner === p.team) { const w = Math.abs(Math.sin(tick * 0.12 + p.id)); o.h0 = [-13, 20 + w * 9, 5]; o.h1 = [13, 20 + w * 9, 5]; o.f0[1] = w * 5; }
      else if (s.phase === 'over') { o.bend = 0.4; o.h0 = [-9, -27, 9]; o.h1 = [9, -27, 9]; o.hip = 0.92; }
      else if (s.side >= 0 && s.side !== p.team && speed < 3) { low(0.86, 10); o.bend = 0.2; o.h0 = [-17, -15, 9]; o.h1 = [17, -15, 9]; }
  }
  return o;
}

/** The pose a player is in, a step closer to the one it should be in. */
export function follow(now: Pose | undefined, to: Aim, dt: number): Pose {
  if (!now) return { ...to, f0: [...to.f0], f1: [...to.f1], h0: [...to.h0], h1: [...to.h1], ball: [...to.ball] };
  const k = 1 - Math.exp(-dt * to.sharp);
  for (const n of ['hip', 'hx', 'hz', 'pitch', 'roll', 'bend', 'stiff', 'tip'] as const) now[n] = mix(now[n], to[n], k);
  for (const n of ['f0', 'f1', 'h0', 'h1'] as const) now[n] = mixed(now[n], to[n], k);
  now.ball = mixed(now.ball, to.ball, Math.max(k, 0.6));
  return now;
}

/** The joint between two bones of these lengths, bent towards `pole`. What is too far away gets longer bones. */
function joint(a: V3, c: V3, l1: number, l2: number, pole: V3): V3 {
  const d: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], far = Math.hypot(...d) || 1e-3, all = l1 + l2;
  if (far >= all * 0.995) return mixed(a, c, l1 / all);
  const along = (far * far + l1 * l1 - l2 * l2) / (2 * far), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const dot = (pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2]) / (far * far), q: V3 = [pole[0] - d[0] * dot, pole[1] - d[1] * dot, pole[2] - d[2] * dot], n = Math.hypot(...q) || 1;
  return [a[0] + (d[0] * along) / far + (q[0] * out) / n, a[1] + (d[1] * along) / far + (q[1] * out) / n, a[2] + (d[2] * along) / far + (q[2] * out) / n];
}

export interface Head { views: Card[]; fur: Rgb }
/** Those on the sheet who are not in every game, in the order of MORE in shared/tools/heads.py. */
const MORE = ['cat', 'tiger', 'rhino', 'giraffe'] as const;
/** Cuts the heads out of their sheet: five views for each animal, trimmed. */
export function cut(sheet: ImageData): Map<HeroId, Head> {
  const [cw, ch] = [64, 48], out = new Map<HeroId, Head>(), last = (sheet.height - 1) * sheet.width * 4;
  [...CAST, ...MORE].forEach((h, k) => {
    const views = [0, 1, 2, 3, 4].map((v): Card => {
      const at = (x: number, y: number) => ((k * ch + y) * sheet.width + v * cw + x) * 4;
      let top = ch, wide = 0;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (sheet.data[at(x, y) + 3]) { if (y < top) top = y; wide = Math.max(wide, Math.abs(x - cw / 2 + 0.5) + 1); }
      const w = Math.ceil(wide) * 2, tall2 = ch - top, px = new Uint8ClampedArray(w * tall2 * 4);
      for (let y = 0; y < tall2; y++) { const from = at(cw / 2 - w / 2, y + top); px.set(sheet.data.subarray(from, from + w * 4), y * w * 4); }
      return { w, h: tall2, px };
    });
    out.set(h, { views, fur: [sheet.data[last + k * 4], sheet.data[last + k * 4 + 1], sheet.data[last + k * 4 + 2]] });
  });
  return out;
}

const DIGITS = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71122', '75757', '75717'];
/** Draws one player. `turn` is the way it looks: 0 at us, a quarter to the right. */
export function paint(s: Solid, hero: HeroId, head: Head, team: number, number: number, o: Pose, turn: number, ball: number | null, rim = true): void {
  const [leg, back, wide] = BUILD[HERO_OF[hero].role], shirt = TEAM[team], shorts = SHORTS[team], hip = leg * o.hip;
  const [cp, sp, cr, sr] = [Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.roll), Math.sin(o.roll)];
  /** From the hips, turned with the body. */
  const from = (x: number, y: number, z: number): V3 => { const y1 = y * cp - z * sp, z1 = z * cp + y * sp; return [o.hx + x * cr + y1 * sr, hip + y1 * cr - x * sr, o.hz + z1]; };
  const [cb, sb] = [Math.cos(o.bend), Math.sin(o.bend)];
  const up = (x: number, y: number, z: number): V3 => from(x, y * cb - z * sb, y * sb + z * cb);
  /** From between the shoulders; only the back takes them along, so that a paw can stay where it is wanted. */
  const chest = (v: V3): V3 => { const k = 1 + (back - 22) * 0.02; return from(v[0] * k, back * cb + v[1], back * sb + v[2]); };
  s.begin(turn);

  for (const side of [-1, 1]) {
    const f = side < 0 ? o.f0 : o.f1, a = from(side * (wide * 0.5 + 2.6), 0, 0), stiff = from(f[0], f[1] - leg, f[2]);
    const c = mixed(f, stiff, o.stiff), pole: V3 = [side * 0.25, 0.1 - sp, 1];
    c[1] = Math.max(0, c[1]);
    const b = joint(a, c, leg * 0.52, leg * 0.52, pole);
    LEGS[hero](s, { side, a, b, c, tip: o.tip });
    if (!NO_LEGS[hero]) s.rod(a, mixed(a, b, 0.62), 6.6 + wide * 0.16, shorts, 6.4 + wide * 0.16);
  }
  const r = 6.4 + wide * 0.3;
  s.rod(from(-wide, 1, 0), from(wide, 1, 0), r, shorts);
  // The shirt is broader at the shoulders.
  for (const [n, x] of [-1, 1, 0].entries()) s.rod(up(x * wide * 0.8, 6, 0), up(x * (wide + 1.6), back - 3, 0.5), r - 0.2, shirt, r - (x ? 0.6 : 0), n === 0);
  // The number, where the shirt is seen from ahead or behind.
  const face = Math.cos(turn), flat = Math.abs(face);
  if (flat > 0.5 && Math.abs(o.pitch) < 0.5) {
    const mid = s.see(up(0, back * 0.56, face > 0 ? r : -r)), text = `${number}`;
    const wide2 = 1.9 * flat, all = text.length * 4 - 1;
    for (let y = 0; y < 9; y++) for (let x = -Math.ceil(all); x <= all; x++) {
      const u = Math.floor(x / wide2 + all / 2), digit = Math.floor(u / 4), bit = u - digit * 4;
      if (u >= 0 && u < all && bit < 3 && +DIGITS[+text[digit]][Math.floor(y / 1.8)] & (4 >> bit)) s.print(mid[0] + x, mid[1] + 5 - y, WHITE);
    }
  }
  const skin = NO_ARMS_LIKE_FUR[hero] ?? head.fur, paw = shade(skin, 0.82);
  if (ball !== null) s.globe(chest(o.ball), BALL_PX, ball);
  for (const side of [-1, 1]) {
    const a = up(side * (wide + 6.4), back - 2, 0), c = chest(side < 0 ? o.h0 : o.h1);
    // Those who reach far get longer arms, but not endless ones.
    const far = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), most = 36;
    const e = far > most ? mixed(a, c, most / far) : c, b = joint(a, e, 15.5, 15.5, [side * 0.8, -0.7, -0.7 - sb]);
    s.rod(a, b, 3.9 + wide * 0.1, skin, 3.5 + wide * 0.08);
    s.rod(b, e, 3.4 + wide * 0.08, skin, 3, false);
    s.rod(e, e, 3.7, paw);
  }
  const neck = (NECK[hero] ?? 0) * (Math.abs(o.pitch) > 0.9 ? 0.2 : 1);
  s.rod(up(0, back, 0), up(0, back + 4 + neck, 0.5), 5, skin);
  if (neck) for (let i = 0; i < 6; i++) s.ball(up(Math.sin(i * 2.2) * 4, back + 3 + i * 2, Math.cos(i * 2.2) * 4), 1.9, [184, 108, 38]);
  // The head keeps to the pictures there are: one for every eighth of a turn, and mirrored on the other side.
  const eighth = ((Math.round(turn / (Math.PI / 4)) % 8) + 8) % 8, view = eighth > 4 ? 8 - eighth : eighth;
  const n0 = up(0, back + 2 + neck, 0), n1 = up(0, back + 12 + neck, 0), p0 = s.see(n0), p1 = s.see(n1);
  s.card(n0, head.views[view], eighth > 4, Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) * (Math.abs(o.pitch) > 0.9 ? 0.6 : 0.9), 8);
  s.end(rim ? shirt : null);
}
/** Some have arms of another colour than most of their head. */
const NO_ARMS_LIKE_FUR: Partial<Record<HeroId, Rgb>> = { badger: [64, 60, 70], panda: [50, 48, 60], penguin: [44, 54, 98], bee: [255, 206, 40], raccoon: [125, 136, 163], shark: [96, 130, 160], owl: [150, 101, 77], peacock: [36, 150, 150] };
