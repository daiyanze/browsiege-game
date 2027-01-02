// How the players stand and move. A pose is a handful of numbers: where the hips, the feet and the paws are. What a player
// does gives the pose it should have, the picture runs after it, so that every move flows into the next, and the
// limbs find their own way between hip and foot and between shoulder and paw. Lengths are pixels of the picture.
import { CAST } from '../../../shared/content/cast';
import { BEAT, HERO_OF, HZ, LURE, MOVE, QUICK, SHOT, TALL, TIP, type HeroId, type Role } from './data';
import { LEGS } from './legs';
import { shade, type Card, type Rgb, type Solid, type Turn, type V3 } from './solid';
import { SWAP, type Player, type State } from './sim';
import { hyp, hyp3 } from '../../../shared/content/hyp';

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
  /** The shoulders turned against the hips, the right one ahead when above 0. */
  twist: number;
  /** 0: the feet stand on the ground. 1: they go with the body. */
  stiff: number;
  /** Feet from between them on the ground, paws and ball from between the shoulders; the left one first. */
  f0: V3; f1: V3; h0: V3; h1: V3; ball: V3;
  tip: number;
}
interface Aim extends Pose { /** Turned further than it looks. */ turn: number; has: boolean; sharp: number }
const stand = (): Aim => ({ hip: 1, hx: 0, hz: 0, pitch: 0, roll: 0, bend: 0.08, twist: 0, stiff: 0, f0: [-7, 0, 0], f1: [7, 0, 1], h0: [-15, -25, 4], h1: [15, -25, 4], ball: [12, -22, 12], tip: 0, turn: 0, has: false, sharp: 20 });

/** Legs, back and breadth: the first two by how tall somebody is, the last by position, since those under the hoop are the big ones. */
const WIDE: Record<Role, number> = { PG: 3.4, SG: 3.8, SF: 4.6, PF: 5.6, C: 6.6 };
export const build = (h: HeroId): [leg: number, back: number, wide: number] => { const all = TALL[h] / 100 / PX - 33 - (NECK[h] ?? 0); return [all * 0.66, all * 0.34, WIDE[HERO_OF[h].role]]; };
/** How long the arms are, 1 for somebody of about two metres: as the back and the legs are. */
export const armsOf = (h: HeroId): number => { const [leg, back] = build(h); return (leg + back) / 62; };
export const tall = (h: HeroId): number => TALL[h] / 100 / PX;
/** Who carries the head higher than the others, by how much. */
const NECK: Partial<Record<HeroId, number>> = { giraffe: 10 };
const NO_LEGS: Partial<Record<HeroId, true>> = { octopus: true, crab: true };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixed = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Where t is on a way of several stations. */
const way = (t: number, ...at: [number, V3][]): V3 => { for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return mixed(at[i - 1][1], at[i][1], ease((t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]))); return at.at(-1)![1]; };

/** How somebody steps at the speed it has: how far ahead a foot comes down, which part of a round it stays there, and how
 * far the round goes on for each metre. A foot on the ground stays where it is while the body goes over it. */
export function stride(p: Player): { far: number; down: number; rate: number } {
  const v = Math.min(7.5, hyp(p.vx, p.vy)) * (HZ / BEAT), side = Math.abs(Math.sin(Math.atan2(p.vy, p.vx) - p.face));
  const far = Math.min(24, 6.5 + v * 4.1) * (1 - side * 0.35), down = Math.max(0.38, 0.62 - v * 0.055);
  return { far, down, rate: (Math.PI * 2 * down) / (2 * far * PX) };
}

/** What a player's body does right now. */
export function aim(p: Player, s: State, tick: number, gait: number): Aim {
  const o = stand(), a = p.act, has = s.ball.held === p.id, side = p.hand;
  const speed = hyp(p.vx, p.vy), beat = tick * 0.07 + p.id * 1.7, air = p.z > 0.06;
  const set = (more: Partial<Aim>) => Object.assign(o, more);
  o.has = has;
  o.hip = 0.985 + Math.sin(beat) * 0.012; o.hx = Math.sin(beat * 0.31) * 1.8;
  o.h0 = [-14, -37 + Math.sin(beat), 4]; o.h1 = [14, -37 + Math.sin(beat + 0.4), 4];

  // Legs: they step the way it goes, which need not be the way it looks.
  if (speed > 0.5 && !air) {
    const to = Math.atan2(p.vy, p.vx) - p.face, mz = Math.cos(to), mx = Math.sin(to), { far, down } = stride(p), v = speed * (HZ / BEAT);
    const round = (k: number) => { const u = gait / (Math.PI * 2) + (k < 0 ? 0 : 0.5); return u - Math.floor(u); };
    const foot = (k: number): V3 => {
      const u = round(k), w = (u - down) / (1 - down), z = u < down ? far * (1 - (2 * u) / down) : far * (2 * ease(w) - 1), up = u < down ? 0 : Math.sin(Math.PI * w ** 0.7) * Math.min(19, 3 + v * 4);
      return [k * 6 + mx * z, up, mz * z];
    };
    o.f0 = foot(-1); o.f1 = foot(1);
    // Lowest over the foot that stands, highest between two steps; the shoulders go against the hips.
    const c = Math.cos(gait) * Math.min(1, v / 3.4) * (mz < -0.3 ? -0.6 : 1);
    o.hip = 0.93 - v * 0.012 - Math.cos((round(-1) - down / 2) * Math.PI * 4) * Math.min(0.075, v * 0.02);
    o.bend = 0.08 + Math.max(-0.1, mz * 0.045 * v);
    o.twist = c * 0.34; o.roll = mx * 0.03 * v;
    o.h0 = [-14, -14 - c * 10, 4 - c * 22]; o.h1 = [14, -14 + c * 10, 4 + c * 22];
    o.sharp = 30;
  }
  if (air) { const up = p.vz > 0; o.f0 = [-6, up ? 2 : 5, up ? -8 : 1]; o.f1 = [6, up ? 0 : 3, up ? -3 : 5]; o.tip = up ? 7 : 3; }
  const low = (k: number, wide: number) => { o.hip = Math.min(o.hip, k); if (speed < 0.5) { o.f0 = [-wide, 0, 0]; o.f1 = [wide, 0, 1]; } else { o.f0[0] -= wide * 0.45; o.f1[0] += wide * 0.45; } };

  // The ball bounces beside the paw that has it.
  const bounce = (x: number, z: number, high: number, rate = 0.2) => {
    const up = Math.abs(Math.sin(tick * rate)), [leg, back] = build(p.hero), floor = -(leg * o.hip + back), y = floor + BALL_PX + up * high;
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
      set({ hip: mix(0.85, 0.36, d), pitch: 1.45 * d, bend: 0.12, stiff: d, f0: [-5, 1, -2], f1: [5, 4, 2], h0: [-6, 27 * d - 10 * (1 - d), 7], h1: [6, 29 * d - 10 * (1 - d), 7], tip: 6 * d, ball: [0, 34 * d - 12 * (1 - d), 9], sharp: 30 });
      break;
    }
    case 'aim': case 'fake': {
      const k = a.do === 'fake' ? Math.sin(Math.min(1, a.t / a.long) * Math.PI) : 0;
      if (a.kind === 'pass') { both(-8, 12 + 13 * k, -side * 4 * k); set({ hip: 0.88, bend: 0.15 }); break; }
      set({ hip: a.do === 'fake' ? 0.72 + k * 0.28 : 0.68, bend: 0.32 - k * 0.32, twist: 0.16, f0: [-9, 0, -4], f1: [9, 0, 7] });
      both(-11 + k * 32, 12);
      break;
    }
    case 'shot': {
      const t = a.t, gone = t >= a.go, k = ease(t / Math.max(6, a.go - 3));
      set({ hip: t < SHOT.up ? 0.7 : 1, bend: 0.02, f0: [-6, 0, 1], f1: [6, 0, -2], tip: air ? 6 : 0, sharp: 30 });
      if (a.kind === 'hook') {
        set({ roll: -0.2 * side, turn: side * 1.2, twist: side * 0.3 });
        if (air) { const knee: V3 = [side * 9, 20, 13]; if (side > 0) { o.f1 = knee; o.f0 = [-6, 1, -9]; } else { o.f0 = knee; o.f1 = [6, 1, -9]; } }
        const up = way(t, [0, [side * 14, -8, 6]], [a.go - 3, [side * 17, 25, 0]], [a.go + 3, [side * 3, 33, 4]]), low2: V3 = [-side * 22, 2, 7];
        o.ball = [up[0], up[1] + 8, up[2]];
        if (side > 0) { o.h1 = up; o.h0 = low2; } else { o.h0 = up; o.h1 = low2; }
        break;
      }
      if (a.kind === 'float') {
        const up = way(t, [0, [side * 6, -10, 10]], [a.go, [side * 6, 29, 9]], [a.go + 5, [side * 6, 30, 15]]);
        set({ f0: [-6, 20, 13], f1: [6, 2, -13] });
        o.ball = [up[0], up[1] + 8, up[2] + 1];
        if (side > 0) { o.h1 = up; o.h0 = [-21, -2, 8]; } else { o.h0 = up; o.h1 = [21, -2, 8]; }
        break;
      }
      // Down a little, past the face, over the forehead, and out of the wrist; on the way down the paws come back in.
      const quick = a.go - 14, h = way(t, [0, [1, -12, 11]], [Math.max(3, quick), [9, 6, 14]], [Math.max(6, a.go - 5), [7, 25, 7]], [a.go, [3, 33, 9]]), after = ease((t - a.go - 9) / 13);
      o.ball = [h[0], h[1] + 5, h[2]];
      o.h1 = gone ? way(after, [0, [4, 33, 15]], [0.5, [20, 14, 15]], [1, [15, -8, 10]]) : [h[0] + 3, h[1] - 2, h[2] - 3];
      o.h0 = gone ? way(after, [0, [-9, 24, 9]], [0.5, [-21, 10, 11]], [1, [-15, -10, 8]]) : [h[0] - 7, h[1], h[2] + 1];
      o.twist = 0.22 * (1 - after); o.bend = t < SHOT.up ? 0.24 : gone ? 0.08 + after * 0.12 : -0.04;
      if (air) { const kick = ease((t - a.go + 6) / 8); o.f0 = [-7, mix(12, 2, kick), mix(-15, -9, kick)]; o.f1 = [7, mix(9, 5, kick), mix(-12, 11, kick)]; }
      // To the side: the body leans that way, the leg behind stays out.
      if (a.kind === 'side') { const w = ease((t - SHOT.up + 3) / 7) * (1 - after), out = a.tx; set({ roll: out * 0.24 * w, hx: out * 4 * w, twist: 0.22 * (1 - after) - out * 0.12 * w }); if (air) { const trail: V3 = [-out * 17, 5, -5], tuck: V3 = [out * 5, 13, -7]; o.f0 = out > 0 ? trail : tuck; o.f1 = out > 0 ? tuck : trail; } }
      if (a.kind === 'fade') { const kick = ease((t - SHOT.up) / 11) * (1 - after); set({ pitch: air ? -0.38 : -0.1, stiff: air ? 1 : 0, f0: [-6, 2, 1], f1: [6, 4 + 17 * kick, 5 + 22 * kick], hz: -3 }); }
      break;
    }
    case 'rush': {
      // Still running while a high pass is on its way to it.
      if (a.t < 0) break;
      if (a.t < a.pre) {
        // Two long steps with the ball in both paws.
        const c = Math.cos((a.t / a.pre) * Math.PI);
        const s2 = a.t / a.pre, flip = -side;
        set({ hip: 0.8 - 0.12 * s2, bend: 0.3 + 0.14 * s2, twist: side * (0.3 - 0.6 * s2), sharp: 34 });
        const one = Math.sin(s2 * Math.PI) * 9;
        if (flip < 0) { o.f0 = [-5, one, -c * 21]; o.f1 = [5, 0, c * 21]; } else { o.f1 = [5, one, -c * 21]; o.f0 = [-5, 0, c * 21]; }
        both(-14 + s2 * 4, 11, side * mix(12, 5, s2));
        break;
      }
      const t = (a.t - a.pre) / ((a.best || a.go) - a.pre), slam = a.t >= a.go - 3;
      set({ tip: 5, bend: 0.08, sharp: 30 });
      // The knee under the paw with the ball goes up, the other leg stays long.
      const knee: V3 = [side * 6, 22, 14], long: V3 = [-side * 6, 4, -17];
      if (side > 0) { o.f1 = knee; o.f0 = long; } else { o.f0 = knee; o.f1 = long; }
      if (a.kind === 'dunk' || a.kind === 'alley' || a.kind === 'putback') {
        // The back bends like a bow on the way up and snaps forwards onto the rim.
        const bow = ease(t * 1.5);
        set({ bend: slam ? 0.42 : 0.1 - 0.38 * bow, twist: a.style === 1 || a.style === 4 ? 0 : side * (slam ? 0.4 : -0.45 * bow) });
        if (a.style === 1 || a.style === 4) { o.f0 = [-13, 6 + 13 * bow, -4 - 14 * bow]; o.f1 = [13, 4 + 10 * bow, -2 - 12 * bow]; }
        const st = a.style, one = (v: V3) => { o.ball = [v[0], v[1] + 7, v[2] + 1]; if (side > 0) { o.h1 = v; o.h0 = [-23, 5, 8]; } else { o.h0 = v; o.h1 = [23, 5, 8]; } };
        const down: V3 = [side * 4, 25, 17];
        if (st === 1) { const v = slam ? 24 : mix(-6, 30, ease(t * 1.4)), z = slam ? 16 : mix(12, -9, ease(t * 1.6 - 0.4)); both(v, z); }
        else if (st === 2) one(slam ? down : way(t, [0, [side * 8, -8, 10]], [0.4, [side * 13, -14, -12]], [0.75, [side * 12, 24, -10]], [1, [side * 5, 33, 6]]));
        else if (st === 3) { set({ turn: ease(Math.min(1, t * 1.1)) * Math.PI * 2 * side }); one(slam ? down : way(t, [0, [side * 8, -8, 10]], [0.8, [side * 12, 27, 2]], [1, [side * 6, 33, 6]])); }
        else if (st === 4) { set({ turn: ease(t * 1.2) * Math.PI }); const v = slam ? 25 : mix(-6, 32, ease(t * 1.3)), z = slam ? -15 : mix(11, 1, ease(t)); both(v, z); }
        else one(slam ? down : way(t, [0, [side * 8, -8, 10]], [0.6, [side * 17, 27, -14]], [1, [side * 6, 34, 4]]));
        if (slam) { const w = Math.sin((a.t - a.go) * 0.26 + 0.9) * Math.max(0, 1 - (a.t - a.go) / 30); set({ f0: [-7, 9 + Math.max(0, w) * 7, 3 + w * 19], f1: [7, 11 + Math.max(0, w) * 7, 1 + w * 17], pitch: -w * 0.16, bend: 0.2 * Math.max(0, w) }); }
        if (a.t > a.go + 2) { const grip: V3 = [side * 4, 31, 11]; if (st === 1 || st === 4) { o.h0 = [-7, 31, st === 4 ? -10 : 11]; o.h1 = [7, 31, st === 4 ? -10 : 11]; } else if (side > 0) o.h1 = grip; else o.h0 = grip; }
        if (a.kind === 'alley' && !has) { o.h0 = [-7, 27, 9]; o.h1 = [7, 27, 9]; }
      } else {
        // A layup goes up with one paw; changed in the air it comes down and goes up with the other.
        const rise = (u: number): V3 => way(u, [0, [side * 7, -8, 11]], [0.8, [side * 6, 29, 10]], [1, [side * 5, 32, 11]]), turned = a.kind === 'switch', mid = a.x2 + 8;
        const up = !turned ? rise(t) : way(a.t, [a.x2, rise((a.x2 - a.pre) / (a.best - a.pre))], [mid, [0, 1, 17]], [a.x2 + SWAP + 1, [-side * 7, 25, 11]], [a.best, [-side * 7, 32, 11]]);
        // Both paws are on the ball while it goes across; the one that is free comes to meet it and the other one stays behind.
        const on = turned && a.t > mid ? -side : side, near = turned ? 1 - ease((Math.abs(a.t - mid) - 1) / 8) : 0, off: V3 = mixed([-on * 19, 1, 8], [up[0] - on * 9, up[1] + 3, up[2]], near);
        o.ball = [up[0], up[1] + 8, up[2] + 1];
        if (on > 0) { o.h1 = up; o.h0 = off; } else { o.h0 = up; o.h1 = off; }
        if (turned) { const w = ease((a.t - a.x2) / SWAP); set({ roll: -side * 0.12 * w, twist: side * mix(0.1, -0.2, w), bend: 0.08 + 0.14 * near }); o.f0 = mixed(o.f0, [-6, 12, side > 0 ? 6 : -10], w); o.f1 = mixed(o.f1, [6, 12, side > 0 ? -10 : 6], w); }
        // The paw follows the ball for a moment.
        if (a.t > a.go) o[on > 0 ? 'h1' : 'h0'] = [on * 5, 33, 15];
      }
      break;
    }
    case 'throw': { const k = Math.max(0, 1 - a.t / 12); set({ bend: 0.1 + 0.26 * k, hip: 0.9, hz: 4 * k, f0: [-7, 0, -7], f1: [7, 0, 11], sharp: 40 });
      if (s.fly.how === 'alley' && s.fly.by === p.id) { set({ bend: -0.06, tip: 3 }); o.h0 = [-7, mix(-6, 32, k), 11]; o.h1 = [7, mix(-6, 32, k), 11]; break; }
      o.h0 = [-5 - 8 * (1 - k), -7 - 14 * (1 - k), 8 + 19 * k]; o.h1 = [5 + 8 * (1 - k), -7 - 14 * (1 - k), 8 + 19 * k]; break; }
    case 'leap': {
      if (a.style && !has) {
        // Up with the paw drawn back, and then right through the ball.
        const hit = a.x2 > 0 ? a.t - a.x2 : a.t - 17, v = way(hit, [-9, [side * 18, 25, -9]], [-3, [side * 17, 32, -15]], [0, [side * 5, 38, 15]], [5, [-side * 9, 14, 28]], [10, [-side * 19, -12, 17]], [18, [-side * 17, -16, 6]]);
        set({ f0: [-10, hit > 0 ? 6 : 15, hit > 0 ? 12 : -18], f1: [10, hit > 0 ? 3 : 7, hit > 0 ? -6 : -8], tip: 6, bend: hit > 0 ? 0.36 : -0.24, roll: side * (hit > 0 ? 0.16 : -0.1), sharp: 40 });
        // A hit goes through the whole body, from the shoulder down.
        if (a.x2 > 0) { const k = ease(hit / 5) * (1 - ease((hit - 12) / 10)); set({ twist: -side * 0.5 * k, bend: 0.1 + 0.4 * k, roll: -side * 0.18 * k, sharp: 52 }); }
        const low2: V3 = [-side * 17, hit > 0 ? -14 : 12, hit > 0 ? -6 : 9];
        if (side > 0) { o.h1 = v; o.h0 = low2; } else { o.h0 = v; o.h1 = low2; }
        break;
      }
      if (a.style === 2) {
        // The ball of a shot, plucked out of the air: both paws clap round it up high, then tear it down to the chest, elbows out, knees up.
        const u = a.t - a.x2, clap = ease(u / 3), pull = ease((u - 4) / 8), v = (s: number): V3 => mixed([s * mix(15, 6, clap), 36, 12], [s * 8, 2, 12], pull);
        set({ bend: mix(-0.2, 0.34, pull), twist: side * 0.32 * Math.sin(pull * Math.PI), roll: 0, tip: 6, sharp: 46, f0: [-12, 6 + 9 * pull, -4], f1: [12, 4 + 11 * pull, 2] });
        o.h0 = v(-1); o.h1 = v(1); o.ball = mixed([0, 41, 13], [0, 4, 15], pull);
        break;
      }
      if (a.kind === 'tip') {
        // Back in with one paw: caught over the head, the body drawn like a bow, and then straight up through the ball, one knee high.
        const from = a.go - TIP.go, k = ease((a.t - from) / (TIP.go - 3)), hit = ease((a.t - a.go + 3) / 4) * (1 - ease((a.t - a.go - 10) / 8)), cock = k * (1 - ease((a.t - a.go + 3) / 4));
        const v = mixed(mixed([side * 8, 24, 11], [side * 11, 27, -7], cock), [side * 3, 39, 15], hit), off: V3 = mixed([-side * 9, 25, 9], [-side * 23, 0, 7], k), knee: V3 = [side * 7, 8 + 16 * k, 13 * k], long: V3 = [-side * 7, 3, -6 - 12 * k];
        set({ bend: 0.04 - 0.3 * cock + 0.24 * hit, twist: side * (-0.4 * cock + 0.4 * hit), roll: -side * 0.1 * k, tip: 6, sharp: 46 });
        o.ball = [v[0], v[1] + 7, v[2] + 1];
        if (side > 0) { o.h1 = v; o.h0 = off; o.f1 = knee; o.f0 = long; } else { o.h0 = v; o.h1 = off; o.f0 = knee; o.f1 = long; }
        break;
      }
      // So many times as quick as it was drawn for.
      const at = a.t * QUICK.leap, down = at > 34; set({ f0: [-6, 6, -6], f1: [6, 2, 1], tip: 6, bend: 0.02, sharp: 28 }); o.h0 = a.t < 4 ? [-18, -18, -18] : down ? [-22, 4, 9] : [-7, 30, 6]; o.h1 = a.t < 4 ? [18, -18, -18] : down ? [22, 6, 9] : [6, 35, 8]; if (a.t > 4) { const tuck = Math.sin(Math.min(1, at / 40) * Math.PI); o.f0 = [-12, 3 + tuck * 14, -5 - tuck * 10]; o.f1 = [12, 2 + tuck * 10, -3 - tuck * 6]; } if (has) { both(mix(24, 4, ease((at - 24) / 14)), 11); o.h0[0] -= 2; o.h1[0] += 2; o.bend = 0.16; } break; }
    case 'land': {
      if (a.style) {
        // Its shot has been hit away: the arms fly up and back, and it comes down leaning back.
        const k = ease(a.t / 4) * (1 - ease((a.t - 13) / 11));
        set({ hip: 0.94, pitch: -0.34 * k, bend: -0.12 * k + 0.1, twist: side * 0.3 * k, f0: [-9, air ? 7 : 0, air ? 11 : 2], f1: [9, air ? 2 : 0, air ? 4 : -3], h0: mixed([-17, -14, 6], [-22, 24, -9], k), h1: mixed([17, -14, 6], [22, 27, -7], k), sharp: 40 });
        break;
      }
      const k = 1 - ease(a.t / Math.max(8, a.long)); set({ hip: 0.9 - 0.14 * k, bend: 0.14 + 0.18 * k, f0: [-10, 0, 1], f1: [10, 0, -2] }); o.h0 = [-19, -17 + 7 * k, 7]; o.h1 = [19, -17 + 7 * k, 7]; if (has) both(-4, 12); break; }
    case 'steal': { const k = Math.sin(Math.min(1, a.t / 15) * Math.PI); low(0.76, 11); set({ bend: 0.28 + 0.3 * k, twist: side * 0.55 * k, hz: 5 * k, sharp: 36 }); if (speed < 2) { const front: V3 = [side * 9, 0, 3 + 13 * k], rear: V3 = [-side * 11, 0, -5]; if (side > 0) { o.f1 = front; o.f0 = rear; } else { o.f0 = front; o.f1 = rear; } } const v: V3 = [side * 6 * (1 - k) + side * 3, -15, 11 + 22 * k]; if (side > 0) { o.h1 = v; o.h0 = [-17, -14, 3]; } else { o.h0 = v; o.h1 = [17, -14, 3]; } break; }
    case 'drive': {
      const t = a.t / a.long, k = ease(t), from = side, tox = -side, [leg, back] = build(p.hero), turn = Math.PI * 2;
      // Where the floor is for the ball, from between the shoulders.
      const floor = () => BALL_PX - (leg * o.hip + back), hop = (times: number) => Math.abs(Math.cos(t * Math.PI * times));
      /** The ball where it should be, with the paw that is on its side on top of it, and the other one out for balance. */
      const hold = (x: number, y: number, z: number, free: V3 = [0, -16, 7]) => {
        o.ball = [x, y, z];
        const on: V3 = [x, y + 8, z], off: V3 = [x < 0 ? 19 : -19, free[1], free[2]];
        if (x < 0) { o.h0 = on; o.h1 = off; } else { o.h1 = on; o.h0 = off; }
      };
      const around = (x: number, y: number, z: number) => { o.ball = [x, y, z]; o.h0 = [x - 6, y - 1, z]; o.h1 = [x + 6, y - 1, z]; };
      o.sharp = 34;
      o.twist = -side * 0.42 * Math.cos(k * Math.PI);
      // The hero of the moment leans, sways and steps wide, so that each move can be told from the others.
      switch (a.how) {
        // Wide to one side with the ball far out, until the other one leans that way, and then low across to the other.
        case 'cross': {
          const u = LURE / MOVE[a.how].t, w = ease(t / u) * (1 - ease((t - u) / 0.14)), b = ease((t - u) / 0.2) * (1 - ease((t - 0.8) / 0.2) * 0.6);
          low(0.72 - b * 0.08, 15);
          set({ bend: 0.22 + b * 0.24, roll: from * 0.3 * w + tox * 0.3 * b, hx: from * 9 * w + tox * 7 * b, twist: from * (0.5 * w - 0.55 * b), sharp: 44 });
          const over = ease((t - u * 0.9) / 0.2);
          hold(mix(from * (20 + 13 * w), tox * 26, over), floor() + (t < u ? 20 + 8 * w : 4 + Math.abs(Math.cos(over * Math.PI)) * 20), 9 + Math.sin(over * Math.PI) * 9, [0, -6, 9]);
          break;
        }
        case 'behind': {
          const u = LURE / MOVE[a.how].t, w = ease(t / u) * (1 - ease((t - u) / 0.14)), b = ease((t - u) / 0.2) * (1 - ease((t - 0.8) / 0.2) * 0.6), over = ease((t - u * 0.8) / 0.34);
          low(0.76, 15);
          set({ bend: 0.12 + b * 0.2, roll: from * 0.28 * w + tox * 0.28 * b, hx: from * 9 * w + tox * 7 * b, twist: from * (-0.5 * w + 0.5 * b), sharp: 44 });
          hold(mix(from * (21 + 11 * w), tox * 25, over), floor() + 10 + Math.abs(Math.cos(over * Math.PI)) * 18, mix(8, -19, Math.sin(over * Math.PI)), [0, -6, 9]);
          break;
        }
        // Across between one's own legs, one foot far ahead of the other.
        case 'under': {
          const u = LURE / MOVE[a.how].t, w = ease(t / u) * (1 - ease((t - u) / 0.14)), b = ease((t - u) / 0.22) * (1 - ease((t - 0.8) / 0.2) * 0.6), over = ease((t - u * 0.8) / 0.3), mid = Math.sin(over * Math.PI);
          low(0.74, 9);
          set({ bend: 0.26 + b * 0.16, roll: from * 0.2 * w + tox * 0.24 * b, hx: from * 6 * w + tox * 6 * b, twist: from * (0.4 * w - 0.45 * b), sharp: 44 });
          if (mid > 0.05) { o.f0 = mixed(o.f0, [-8, 0, from * 15], mid); o.f1 = mixed(o.f1, [8, 0, -from * 15], mid); }
          hold(mix(from * (20 + 8 * w), tox * 24, over), floor() + 3 + Math.abs(Math.cos(over * Math.PI)) * 20, mix(10, 0, mid), [0, -4, 10]);
          break;
        }
        case 'spin': { low(0.74, 12); set({ turn: k * turn * from, bend: 0.24, roll: Math.sin(t * Math.PI) * from * 0.2 }); hold(from * 17, floor() + hop(2) * 22, 12, [0, -4, 5]); break; }
        case 'back': { const s2 = Math.sin(t * Math.PI); set({ pitch: -0.3 * s2, bend: 0.05, hip: 0.82 + s2 * 0.1 }); o.f0 = [-9, 6 * s2, 20 * (1 - t)]; o.f1 = [9, 9 * s2, -12 * s2]; if (t < 0.5) hold(from * 17, floor() + hop(1.5) * 26, 11); else around(0, -7, 12); break; }
        // Tall, as if it were all over, and then away.
        case 'hesi': {
          const up = ease(t / 0.25) * (1 - ease((t - 0.5) / 0.1)), b = ease((t - 0.5) / 0.14);
          low(mix(0.74, 1, up), 8); set({ bend: 0.16 - 0.3 * up + 0.5 * b, roll: -from * 0.1 * up, twist: from * (0.35 * up - 0.3 * b), sharp: 44 });
          hold(from * (17 + 6 * up), floor() + (b > 0 ? 6 + hop(4) * 20 : 24 + 10 * up), mix(6, 20, b), [0, 6 * up - 12 * b, 10]);
          break;
        }
        // Through the legs of whoever stands there, and round them.
        case 'tunnel': { low(0.66, 14); set({ bend: 0.5 * (1 - k), roll: Math.sin(t * Math.PI) * from * 0.3 }); const out = Math.sin(Math.min(1, t * 1.15) * Math.PI); o.ball = [from * 6 * (1 - out), floor() + Math.abs(Math.sin(t * Math.PI * 3)) * 6, 14 + out * 40]; o.h0 = t < 0.25 ? [-6, -24, 22] : [-22, -6 + out * 8, 6]; o.h1 = t < 0.25 ? [6, -24, 22] : [22, -6 + out * 8, 6]; break; }
        // Once round the head, once round the waist.
        case 'loop': { const high = t < 0.45, u = high ? t / 0.45 : (t - 0.45) / 0.55, c = u * turn * from; low(high ? 0.92 : 0.76, 13); set({ bend: 0.05, roll: Math.sin(c) * 0.16 }); around(Math.sin(c) * (high ? 17 : 19), high ? 17 : -16, Math.cos(c) * (high ? 15 : 17)); break; }
        // Over the head of the one in front.
        case 'hop': { const fly = ease((t - 0.14) / 0.72), up = Math.sin(fly * Math.PI); set({ hip: 0.78 + 0.22 * up, bend: 0.1, roll: up * from * 0.26 }); o.ball = [from * 5 * (1 - up), -8 + up * 56, 12 + up * 20]; o.h0 = up > 0.2 ? [-15, 22 * up, 12] : [-6, -10, 11]; o.h1 = up > 0.2 ? [15, 22 * up, 12] : [6, -10, 11]; break; }
        // From one to the other and back, close to the floor.
        case 'buffer': { low(0.54, 20); const x = Math.sin(t * Math.PI * 3 + Math.PI / 2) * from * 22; set({ bend: 0.56, roll: x * -0.008, hx: x * 0.2, sharp: 44 }); hold(x, floor() + Math.abs(Math.cos(t * Math.PI * 3)) * 12, 17); break; }
        // On the tip of one finger.
        case 'hover': { const u = ease(t / 0.3) * (1 - ease((t - 0.78) / 0.22)); set({ hip: 0.84 + 0.14 * u, bend: 0.1, roll: Math.sin(t * 14) * 0.07 * u }); const v: V3 = [from * mix(15, 12, u), mix(-20, 27, u), mix(10, 7, u)]; o.ball = [v[0], v[1] + 9 * u, v[2]]; if (from > 0) { o.h1 = v; o.h0 = [-22, -6 + u * 10, 5]; } else { o.h0 = v; o.h1 = [22, -6 + u * 10, 5]; } break; }
        // Up, legs far apart, and the ball between them.
        case 'split': { const u = Math.sin(Math.min(1, t * 1.25) * Math.PI); set({ hip: 0.74 + u * 0.5, bend: 0.34 * u, stiff: u > 0.25 ? 1 : 0, tip: 6 * u }); o.f0 = [-9 - 17 * u, 15 * u, 11 * u]; o.f1 = [9 + 17 * u, 15 * u, -7 * u]; o.ball = [mix(from * 18, tox * 18, k), -24 - 12 * u, 8]; o.h0 = [-9 - 3 * u, -23 - 4 * u, 9]; o.h1 = [9 + 3 * u, -23 - 4 * u, 9]; if (u < 0.25) hold(t < 0.5 ? from * 16 : tox * 16, floor() + 18, 10); break; }
        // Along both arms and the shoulders.
        case 'roller': { const x = mix(from * 34, tox * 34, ease((t - 0.14) / 0.72)), lean = -x * 0.008; set({ hip: 0.88, bend: 0.02, roll: lean }); o.f0 = [-12, 0, 0]; o.f1 = [12, 0, 1]; o.h0 = [-35, 1, 5]; o.h1 = [35, 1, 5]; o.ball = [x, 10 - Math.abs(x) * 0.05, 6 - Math.cos((x / 34) * 1.5) * 10]; break; }
        // Twice round, the ball far out.
        case 'whirl': { low(0.78, 12); set({ turn: k * turn * 2 * from, bend: 0.12 }); const up = Math.sin(t * Math.PI); around(from * 6, -14 + up * 22, 24); break; }
        // Hard onto the floor and caught again over the head.
        case 'bounce': { const u = t < 0.28 ? 0 : t < 0.78 ? Math.sin(((t - 0.28) / 0.5) * Math.PI * 0.62) : 1 - ease((t - 0.78) / 0.22); set({ hip: t < 0.28 ? 0.7 : 0.8 + u * 0.24, bend: t < 0.28 ? 0.5 : 0.04, tip: u * 5 }); const y = t < 0.2 ? mix(8, floor(), (t / 0.2) ** 2) : t < 0.28 ? floor() : mix(floor(), 38, u); o.ball = [0, y, 16 - u * 6]; o.h0 = t < 0.28 ? [-9, -18, 15] : [-9, mix(-8, 34, u), 9]; o.h1 = t < 0.28 ? [9, -18, 15] : [9, mix(-8, 34, u), 9]; break; }
        // Half round, and back the other way.
        case 'rewind': { const u = t < 0.45 ? ease(t / 0.45) : 1 - ease((t - 0.45) / 0.4); low(0.7, 15); set({ turn: u * Math.PI * 0.95 * from, bend: 0.3, roll: (t < 0.45 ? 1 : -1) * from * 0.24 * Math.sin(t * Math.PI), hx: (t < 0.45 ? from : tox) * 4 }); around(from * 11, -12 + Math.sin(t * Math.PI * 2) * 7, 14); break; }
        default: low(0.72, 4); o.bend = 0.58; hold(from * 15, floor() + Math.abs(Math.cos(t * Math.PI * 1.5)) * 20, 21, [0, -10, 14]);
      }
      break;
    }
    default:
      if (has) {
        if (p.pose === 'post') { low(0.76, 11); o.bend = 0.18; bounce(side * 12, 15, 15, 0.17); o[side > 0 ? 'h0' : 'h1'] = [-side * 17, -10, -7]; }
        else if (p.dribble === 1) { low(speed > 2 ? 0.92 : 0.84, speed > 2 ? 0 : 9); o.bend = Math.max(o.bend, 0.24); bounce(side * 15, speed > 2 ? 14 : 8, speed > 2 ? 27 : 20, speed > 2 ? 0.2 : 0.16); if (speed < 2) o[side > 0 ? 'h0' : 'h1'] = [-side * 15, -13, 11]; }
        else { both(-12, 12); set({ hip: 0.9, bend: 0.14 }); }
      } else if (p.slow > 8 && !air) { const w = Math.sin(tick * 0.42); set({ roll: w * 0.3, pitch: -0.16, bend: -0.12, hip: 0.82, hx: w * 4 }); o.f0 = [-11, Math.max(0, w) * 8, 4]; o.f1 = [11, Math.max(0, -w) * 8, -3]; o.h0 = [-27, 4 + w * 11, 4]; o.h1 = [27, 4 - w * 11, 4]; }
      else if (p.pose === 'hands') { low(0.92, 9); o.h0 = [-11, 22, 9]; o.h1 = [11, 25, 9]; }
      else if (p.pose === 'stance') { low(0.7, 14); o.bend = 0.34; const w = Math.sin(tick * 0.12) * 2; o.h0 = [-24, -12 + w, 11]; o.h1 = [24, -9 - w, 13]; }
      else if (p.pose === 'box') { low(0.74, 14); o.bend = 0.24; o.h0 = [-22, -13, -7]; o.h1 = [22, -13, -7]; }
      else if (p.pose === 'screen') { low(0.9, 11); o.h0 = [4, -12, 10]; o.h1 = [-4, -14, 11]; }
      else if (p.call > 0) { o.h1 = [9, 27, 7]; if (speed < 0.5) o.f1 = [9, 0, 2]; }
      else if (s.phase === 'dead' && s.wait > 8 && s.hero === p.id && speed < 2.5 && p.id % 3) {
        // One pulls the fist down, another one shows how strong it is.
        const w = Math.abs(Math.sin(tick * 0.13));
        low(0.86, 10);
        if (p.id % 3 === 1) { set({ bend: 0.1 + 0.25 * w, twist: 0.3 * w }); o.h1 = [11, 20 - w * 26, 12]; o.h0 = [-15, -14, 6]; } else { set({ bend: -0.1, hip: 0.86 + 0.1 * w }); o.h0 = [-19, 9 + w * 5, 3]; o.h1 = [19, 9 + w * 5, 3]; }
      } else if (s.phase === 'dead' && s.wait > 8 && s.hero === p.id) { const w = Math.abs(Math.sin(tick * 0.16)); o.h0 = [-9, 20 + w * 9, 8]; o.h1 = [9, 23 + w * 9, 8]; o.hip = 0.94 + w * 0.06; }
      else if (s.phase === 'over' && s.winner === p.team) { const w = Math.abs(Math.sin(tick * 0.12 + p.id)); o.h0 = [-13, 20 + w * 9, 5]; o.h1 = [13, 20 + w * 9, 5]; o.f0[1] = w * 5; }
      else if (s.phase === 'over') { o.bend = 0.4; o.h0 = [-9, -27, 9]; o.h1 = [9, -27, 9]; o.hip = 0.92; }
      else if (s.side >= 0 && s.side !== p.team && speed < 3) { low(0.86, 10); o.bend = 0.2; o.h0 = [-17, -15, 9]; o.h1 = [17, -15, 9]; }
  }
  return o;
}

/** Everything a little further than somebody real would go: the players are small, and a move has to be seen from the far end of the court. */
function big(o: Aim, p: Player): void {
  if (p.act.do === 'fall' || p.act.do === 'dive') return;
  // Whoever only stands, walks, dribbles or guards does so upright; the knees are for what is done.
  const free = p.act.do === 'free' || p.act.do === 'land', hip = Math.max(0.62, 1 - (1 - o.hip) * (free ? 0.42 : 0.85)), down = build(p.hero)[0] * (o.hip - hip), runs = (p.act.do === 'free' || p.act.do === 'drive') && hyp(p.vx, p.vy) > 0.5;
  o.hip = hip; o.pitch *= 1.05; o.roll *= 1.1; o.twist *= 1.15; o.hx *= 1.1; o.hz *= 1.1;
  o.bend = Math.min(0.56, 0.08 + (o.bend - 0.08) * (free ? 0.7 : 1.08));
  if (!runs) for (const f of [o.f0, o.f1]) { f[0] *= 1.05; f[1] *= 1.05; f[2] *= 1.08; }
  for (const h of [o.h0, o.h1]) { h[0] *= 1.06; h[2] *= 1.06; }
  o.ball[0] *= 1.06; o.ball[2] = Math.min(50, o.ball[2] * 1.06);
  // Lower hips bring the floor closer: a ball that bounces goes along with it, and so does the paw on top.
  const low = Math.max(0, Math.min(1, (-o.ball[1] - 12) / 15)) * down;
  if (o.has && low) { o.ball[1] += low; if (Math.abs(o.h0[0] - o.ball[0]) < 9) o.h0[1] += low; if (Math.abs(o.h1[0] - o.ball[0]) < 9) o.h1[1] += low; }
}

/** The pose somebody ends up in, without a moment before it. */
export function posed(p: Player, s: State, tick: number, gait: number): Aim { const o = aim(p, s, tick, gait); big(o, p); return o; }

/** What is remembered of a body from one picture to the next. */
export interface Motion {
  pose: Pose; speed: Pose; gait: number;
  /** The velocity a moment ago, how high it was, and how much of a landing is still in the knees. */
  vx: number; vy: number; z: number; hit: number;
}
const ONES = ['hip', 'hx', 'hz', 'pitch', 'roll', 'bend', 'twist', 'stiff', 'tip'] as const, LIMBS = ['f0', 'f1', 'h0', 'h1'] as const;
const copy = (o: Pose): Pose => ({ hip: o.hip, hx: o.hx, hz: o.hz, pitch: o.pitch, roll: o.roll, bend: o.bend, twist: o.twist, stiff: o.stiff, tip: o.tip, f0: [...o.f0], f1: [...o.f1], h0: [...o.h0], h1: [...o.h1], ball: [...o.ball] });
const still = (): Pose => ({ hip: 0, hx: 0, hz: 0, pitch: 0, roll: 0, bend: 0, twist: 0, stiff: 0, tip: 0, f0: [0, 0, 0], f1: [0, 0, 0], h0: [0, 0, 0], h1: [0, 0, 0], ball: [0, 0, 0] });

/**
 * A body on its way to the pose it should be in, `dt` seconds later. Everything hangs on springs: it takes a moment to
 * get going, and swings a little past where it stops. It leans into a start, a stop and a bend, and the knees give at a landing. `more` may change where it goes to.
 */
export function animate(m: Motion | undefined, p: Player, s: State, tick: number, dt: number, more?: (o: Pose) => void): { m: Motion; o: Aim } {
  const gait = (m?.gait ?? p.id) + hyp(p.vx, p.vy) * (HZ / BEAT) * dt * stride(p).rate, o = aim(p, s, tick, gait);
  // Whatever goes wrong in one picture is gone in the next: a pose that is no number would stay so, and nothing be drawn.
  if (m && !Number.isFinite(m.pose.hip + m.pose.bend + m.pose.twist + m.speed.hip)) m = undefined;
  m ??= { pose: copy(o), speed: still(), gait, vx: p.vx, vy: p.vy, z: p.z, hit: 0 };
  m.gait = gait % (Math.PI * 2);
  big(o, p);
  more?.(o);
  const calm = p.act.do !== 'fall' && p.act.do !== 'dive', k = 1 - Math.exp(-dt * 9);
  if (m.z > 0.12 && p.z <= 0.02 && calm) m.hit = 1;
  m.z = p.z > 0.02 ? Math.max(m.z, p.z) : 0;
  m.hit *= Math.exp(-dt * 6.5);
  m.vx += (p.vx - m.vx) * k; m.vy += (p.vy - m.vy) * k;
  if (calm && p.z <= 0.06) {
    const ax = p.vx - m.vx, ay = p.vy - m.vy, c = Math.cos(p.face), d = Math.sin(p.face), limit = (v: number) => Math.max(-0.4, Math.min(0.4, v * 0.11));
    o.pitch += limit(ax * c + ay * d); o.roll += limit(ay * c - ax * d);
    o.hip -= m.hit * 0.26; o.bend += m.hit * 0.24;
  }
  const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, w = o.sharp * 1.5, pull = w * w * h, drag = 1 / (1 + 1.3 * w * h);
  for (let i = 0; i < n; i++) {
    for (const j of ONES) { m.speed[j] = (m.speed[j] + (o[j] - m.pose[j]) * pull) * drag; m.pose[j] += m.speed[j] * h; }
    for (const j of LIMBS) for (let q = 0; q < 3; q++) { m.speed[j][q] = (m.speed[j][q] + (o[j][q] - m.pose[j][q]) * pull) * drag; m.pose[j][q] += m.speed[j][q] * h; }
  }
  m.pose.stiff = Math.max(0, Math.min(1, m.pose.stiff));
  m.pose.ball = mixed(m.pose.ball, o.ball, Math.max(0.6, 1 - Math.exp(-dt * o.sharp)));
  return { m, o };
}

/** The joint between two bones of these lengths, bent towards `pole`. What is too far away gets longer bones. */
function joint(a: V3, c: V3, l1: number, l2: number, pole: V3): V3 {
  const d: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], far = hyp3(d[0], d[1], d[2]) || 1e-3, all = l1 + l2;
  if (far >= all * 0.995) return mixed(a, c, l1 / all);
  const along = (far * far + l1 * l1 - l2 * l2) / (2 * far), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const dot = (pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2]) / (far * far), q: V3 = [pole[0] - d[0] * dot, pole[1] - d[1] * dot, pole[2] - d[2] * dot], n = hyp3(q[0], q[1], q[2]) || 1;
  return [a[0] + (d[0] * along) / far + (q[0] * out) / n, a[1] + (d[1] * along) / far + (q[1] * out) / n, a[2] + (d[2] * along) / far + (q[2] * out) / n];
}

export interface Head { views: Card[]; fur: Rgb }
/** Those on the sheet who are not in every game, in the order of MORE in shared/tools/heads.py. */
const MORE = ['cat', 'tiger', 'rhino', 'giraffe', 'dog', 'monkey', 'wolf', 'hippo'] as const;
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
    out.set(h as HeroId, { views, fur: [sheet.data[last + k * 4], sheet.data[last + k * 4 + 1], sheet.data[last + k * 4 + 2]] });
  });
  return out;
}

const DIGITS = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71122', '75757', '75717'];
/** Draws one player. `turn` is the way it looks: 0 at us, a quarter to the right. */
export function paint(s: Solid, hero: HeroId, head: Head, team: number, number: number, o: Pose, turn: number, ball: Turn | null, rim = true): [number, number] | null {
  const [leg, back, wide] = build(hero), shirt = TEAM[team], shorts = SHORTS[team], hip = leg * o.hip;
  const [cp, sp, cr, sr] = [Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.roll), Math.sin(o.roll)];
  /** From the hips, turned with the body. */
  const from = (x: number, y: number, z: number): V3 => { const y1 = y * cp - z * sp, z1 = z * cp + y * sp; return [o.hx + x * cr + y1 * sr, hip + y1 * cr - x * sr, o.hz + z1]; };
  const [cb, sb] = [Math.cos(o.bend), Math.sin(o.bend)];
  const up = (x: number, y: number, z: number): V3 => { const w = o.twist * Math.min(1, y / back), x1 = x * Math.cos(w) - z * Math.sin(w), z1 = z * Math.cos(w) + x * Math.sin(w); return from(x1, y * cb - z1 * sb, y * sb + z1 * cb); };
  /** From between the shoulders; only the back takes them along, so that a paw can stay where it is wanted. */
  const chest = (v: V3): V3 => { const k = 1 + (back - 22) * 0.02; return from(v[0] * k, back * cb + (v[1] > 0 ? v[1] * 1.26 : v[1]), back * sb + v[2]); };
  // Arms as long as the rest of the body is tall. Overhead they stretch a little, so that a ball clears the head; a ball near the floor stays there, and so does the paw on it.
  const arm = armsOf(hero), high = (arm + 1) / 2, hang = arm * 0.88;
  const near = (v: V3, held: boolean): V3 => [v[0] * (held ? arm : hang), v[1] > 0 ? v[1] * high * 0.95 : held ? v[1] : v[1] * hang, v[2] * (held ? arm : hang)], holds = (v: V3) => ball !== null && hyp3(v[0] - o.ball[0], v[1] - o.ball[1], v[2] - o.ball[2]) < 13;
  s.begin(turn);

  for (const side of [-1, 1]) {
    const f = side < 0 ? o.f0 : o.f1, a = from(side * (wide * 0.5 + 2.6), 0, 0), stiff = from(f[0], f[1] - leg, f[2]);
    const c = mixed(f, stiff, o.stiff), pole: V3 = [side * 0.25, 0.1 - sp, 1];
    c[1] = Math.max(0, c[1]);
    const b = joint(a, c, leg * 0.503, leg * 0.503, pole);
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
  let seen: [number, number] | null = null;
  if (ball !== null) { const b = chest(near(o.ball, true)); b[1] = Math.max(BALL_PX, b[1]); s.globe(b, BALL_PX, ball); const [x, y] = s.see(b); seen = [x, y]; }
  for (const side of [-1, 1]) {
    const a = up(side * (wide + 6.4), back - 2, 0), to = side < 0 ? o.h0 : o.h1, c = chest(near(to, holds(to)));
    // Those who reach far get longer arms, but not endless ones.
    const far = hyp3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), most = 43 * high;
    const e = far > most ? mixed(a, c, most / far) : c, b = joint(a, e, 17.2 * arm, 17.2 * arm, [side * 0.8, -0.7, -0.7 - sb]);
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
  return seen;
}
/** Some have arms of another colour than most of their head. */
const NO_ARMS_LIKE_FUR: Partial<Record<HeroId, Rgb>> = { badger: [64, 60, 70], panda: [50, 48, 60], penguin: [44, 54, 98], raccoon: [125, 136, 163], shark: [96, 130, 160], owl: [150, 101, 77], peacock: [36, 150, 150] };
