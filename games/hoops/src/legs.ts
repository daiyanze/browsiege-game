// The legs of the players, a pair for every animal. A leg gets its hip, its knee and where its foot is, so that it can
// run, squat, jump and dive; `tip` is how far the toes hang down in the air. x to the right, y up, z ahead; `side` is -1 or
// 1. Nothing here is as blue or as red as the teams.
import type { HeroId } from './data';
import { shade, type Rgb, type Solid, type V3 } from './solid';

export interface Leg { side: number; a: V3; b: V3; c: V3; tip: number }
export type Draw = (s: Solid, l: Leg) => void;
const DARK: Rgb = [46, 44, 56], NAIL: Rgb = [240, 232, 208], HORN: Rgb = [70, 62, 66];
const at = (a: V3, b: V3, t: number, dx = 0, dy = 0, dz = 0): V3 => [a[0] + (b[0] - a[0]) * t + dx, a[1] + (b[1] - a[1]) * t + dy, a[2] + (b[2] - a[2]) * t + dz];
const off = (a: V3, dx: number, dy: number, dz: number): V3 => [a[0] + dx, a[1] + dy, a[2] + dz];

function line(s: Solid, points: V3[], radii: number[], colours: Rgb[]): void { for (let i = 0; i + 1 < points.length; i++) s.rod(points[i], points[i + 1], radii[i], colours[i], radii[i + 1], i === 0); }
function bands(s: Solid, a: V3, b: V3, r: number, colours: Rgb[], r2 = r, n = 6): void { for (let i = 0; i < n; i++) s.rod(at(a, b, i / n), at(a, b, (i + 0.7) / n), r + ((r2 - r) * i) / n, colours[i % colours.length], undefined, i === 0); }
function dots(s: Solid, a: V3, b: V3, r: number, colour: Rgb, size = 1.5, n = 4): void { for (let i = 0; i < n * 3; i++) { const t = (i + 0.5) / (n * 3), w = i * 2.4; s.ball(at(a, b, t, Math.sin(w) * r * 0.86, 0, Math.cos(w) * r * 0.86), size, colour); } }

interface Paw { r?: number; long?: number; toes?: Rgb; claws?: Rgb; n?: number }
function paw(s: Solid, l: Leg, c: V3, colour: Rgb, { r = 4.2, long = 5, toes, claws, n = 3 }: Paw = {}): void {
  const y = c[1] + r, e: V3 = [c[0], y - 0.4 - l.tip, c[2] + long - l.tip * 0.4];
  s.rod([c[0], y, c[2] - 1], e, r, colour, r * 0.86);
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * r * 0.62;
    s.ball(off(e, dx, -r * 0.4, r * 0.5), r * 0.5, toes ?? shade(colour, 1.12));
    if (claws) s.rod(off(e, dx, -r * 0.4, r * 0.8), off(e, dx * 1.1, -r * 0.7, r * 1.5), 1.1, claws, 0.7, false);
  }
}
function hoof(s: Solid, l: Leg, c: V3, colour: Rgb = HORN, r = 2.6): void { for (const dx of [-1.7, 1.7]) s.rod(off(c, dx, 5, 0), off(c, dx * 1.15, r - l.tip * 0.5, 2.6), r, colour, r * 1.05); }
interface Claw { long?: number; r?: number; web?: Rgb; back?: boolean; wide?: number; nail?: Rgb }
function claw(s: Solid, l: Leg, c: V3, colour: Rgb, { long = 8, r = 1.5, web, back = true, wide = 5, nail }: Claw = {}): void {
  const from: V3 = [c[0], c[1] + r + 0.3, c[2]], end = (dx: number): V3 => off(from, dx, -0.2 - l.tip * 1.3, long - Math.abs(dx) * 0.35 - l.tip * 0.6);
  if (web) for (let i = 0; i < 9; i++) { const t = (i / 8) * 2 - 1; s.rod(from, at(from, end(wide * t), 0.88), 1.3, web, undefined, i === 0); }
  for (const dx of [-wide, 0, wide]) { const e = end(dx); s.rod(from, e, r, colour, r * 0.9, !web); if (nail) s.ball(off(e, 0, 0, 1), r * 0.9, nail); }
  if (back) s.rod(from, off(from, 0, 0, -4), r, colour, r * 0.8, false);
}
/** A foot that is a fin. */
function fan(s: Solid, l: Leg, c: V3, fin: Rgb, ray: Rgb, long = 8): void { for (let i = 0; i < 9; i++) { const t = i / 4 - 1; s.rod(off(c, 0, 7, 0), off(c, t * 5.4, 1.8 - l.tip, long - Math.abs(t) * 2), 1.7, i % 2 ? ray : fin, 1.5, i === 0); } }
/** The heel of somebody who walks on the toes: up in the air behind them. */
const heel = (l: Leg, back = 5): V3 => { const c = at(l.b, l.c, 0.56); return [c[0], c[1], Math.min(c[2], l.c[2]) - back * 0.8]; };

const plain = (upper: Rgb, lower: Rgb, foot: Rgb, r = [5.6, 4.8, 4.2], more: Paw = {}): Draw => (s, l) => { line(s, [l.a, l.b, off(l.c, 0, 4, 0)], r, [upper, lower]); paw(s, l, l.c, foot, more); };
const tiptoe = (upper: Rgb, lower: Rgb, foot: Rgb, r = [5.8, 4.4, 2.9, 3], back = 5, more: Paw = {}): Draw => (s, l) => { line(s, [l.a, l.b, heel(l, back), off(l.c, 0, 3, 0)], r, [upper, upper, lower]); paw(s, l, l.c, foot, { r: 3.6, long: 4, ...more }); };
/** Feathers down to the knee, and a bare shank below. */
const bird = (down: Rgb, shank: Rgb, { thin = 1.7, fluff = 5.4, low = 0.62, ...more }: Claw & { thin?: number; fluff?: number; low?: number } = {}): Draw => (s, l) => {
  const c = heel(l, 3), knee = low < 0.6 ? at(l.a, l.b, low / 0.6) : at(l.b, c, (low - 0.6) / 0.4);
  line(s, [knee, c, off(l.c, 0, 2, 0)], [thin, thin * 1.35, thin], [shank, shank]);
  line(s, low < 0.6 ? [l.a, knee] : [l.a, l.b, knee], low < 0.6 ? [5.8, fluff * 0.72] : [5.8, fluff, fluff * 0.72], [down, down]);
  s.ball(c, thin * 1.5, shade(shank, 0.9));
  claw(s, l, l.c, shank, more);
};

export const LEGS: Record<HeroId, Draw> = {
  badger(s, l) {
    line(s, [l.a, l.b, off(l.c, 0, 4, 0)], [5.8, 5, 4.4], [[58, 54, 64], [44, 42, 52]]);
    s.rod(off(l.a, l.side * 3.6, -2, 0), off(l.b, l.side * 3.4, -1, 0), 2.6, [236, 230, 220], 1.4);
    paw(s, l, l.c, [44, 42, 52], { claws: NAIL });
  },
  croc(s, l) {
    const c = off(l.c, 0, 4, 0);
    line(s, [l.a, l.b, c], [6, 5.2, 4.2], [[53, 176, 74], [44, 150, 64]]);
    for (const t of [0.15, 0.45, 0.75]) for (const [p, q] of [[l.a, l.b], [l.b, c]]) { s.rod(at(p, q, t, -2, 0, 4.2), at(p, q, t, 2, 0, 4.2), 1.2, [214, 226, 132]); s.ball(at(p, q, t, l.side * 4.4, 0, -1.5), 1.7, [244, 205, 70]); }
    paw(s, l, l.c, [44, 150, 64], { claws: NAIL, long: 6 });
  },
  fox: tiptoe([242, 98, 42], [48, 40, 50], [48, 40, 50], undefined, 5, { toes: [82, 70, 82] }),
  kangaroo(s, l) {
    const c: V3 = [l.c[0], l.c[1] + 4, l.c[2] - 6], e = off(l.c, 0, 3 - l.tip, 9);
    line(s, [l.a, l.b, c], [7, 5.4, 2.8], [[201, 96, 58], [201, 96, 58]]);
    s.rod(c, e, 2.9, [232, 158, 110], 2.6);
    for (const dx of [-1.5, 1.5]) s.rod(off(e, dx, -0.6, 1), off(e, dx, -1, 3), 1.4, DARK, 1);
  },
  raccoon(s, l) { const c = off(l.c, 0, 4, 0); s.rod(l.a, l.b, 5.6, [125, 136, 163], 5); bands(s, l.b, c, 4.8, [[58, 62, 82], [172, 182, 204]], 4, 5); paw(s, l, l.c, [50, 52, 70], { n: 4, r: 3.9, toes: [84, 88, 110] }); },
  goat(s, l) {
    const wool: Rgb = [243, 227, 201], c = heel(l, 4);
    line(s, [l.a, l.b, c, off(l.c, 0, 3, 0)], [6, 4.4, 2.6, 2.4], [wool, wool, shade(wool, 0.86)]);
    for (let i = 0; i < 3; i++) s.rod(off(l.b, (i - 1) * 2.4, -1, -2), at(l.b, c, 0.8, (i - 1) * 3, 0, -2), 1.8, shade(wool, 0.93), 0.8);
    hoof(s, l, l.c, [96, 74, 62]);
  },
  puffer(s, l) {
    line(s, [l.a, l.b, off(l.c, 0, 7, 0)], [6.4, 5.8, 3], [[20, 168, 157], [20, 150, 142]]);
    for (const [p, q, t] of [[l.a, l.b, 0.4], [l.a, l.b, 0.85], [l.b, l.c, 0.25], [l.b, l.c, 0.55]] as const) { const m = at(p, q, t); s.rod(off(m, l.side * 4, 0, -1), off(m, l.side * 7.4, 1.6, -1), 1.5, [255, 176, 66], 0.6); s.rod(off(m, 0, -1, 4), off(m, 0, 0, 8), 1.4, [255, 176, 66], 0.6); }
    fan(s, l, l.c, [255, 154, 61], [214, 112, 40]);
  },
  penguin: bird([38, 46, 84], [255, 154, 50], { web: [255, 186, 92], thin: 2.4, fluff: 7.4, low: 0.8, long: 9, back: false }),
  octopus(s, l) {
    const skin: Rgb = [226, 74, 112];
    [[-2, 5, 1], [2.5, 0, -1], [-1, -5, 1]].forEach(([x, z, turn], n) => {
      let last = off(l.a, l.side * x * 0.4, -1, z * 0.5);
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, m = t < 0.5 ? at(l.a, l.b, t * 2) : at(l.b, l.c, t * 2 - 1);
        const now = off(m, l.side * (x * t + Math.sin(t * 5 + n * 2) * 1.8 * turn), t > 0.9 ? 2 : 0, z * t + Math.sin(t * 6 + n) * 1.2 + Math.max(0, t - 0.8) * 12);
        s.rod(last, now, 3.9 - 2 * (t - 0.12), skin, 3.9 - 2 * t, i === 1);
        if (i > 1) s.ball(off(now, 0, 0, 3.3 - 1.8 * t), 1.15, [255, 196, 208]);
        last = now;
      }
    });
  },
  bat(s, l) {
    const skin: Rgb = [62, 44, 88], c = heel(l, 4);
    line(s, [l.a, l.b, c, off(l.c, 0, 2, 0)], [5.4, 2.8, 1.9, 1.9], [[113, 70, 184], skin, skin]);
    for (let i = 0; i < 7; i++) { const t = i / 6; s.rod(at(l.a, l.b, t * 0.8, l.side * 2, 0, -2), at(l.b, c, t, l.side * (3 - 2 * t), 0, -2), 1.2, [150, 96, 206], undefined, i === 0); }
    claw(s, l, l.c, skin, { long: 5, r: 1.4, wide: 3.6, nail: NAIL });
  },
  flamingo(s, l) {
    const pink: Rgb = [255, 128, 178], b = at(l.a, l.b, 0.6), c = at(l.b, l.c, 0.3, 0, 0, -4);
    line(s, [b, c, off(l.c, 0, 2, 0)], [1.6, 1.6, 1.5], [pink, pink]);
    s.rod(l.a, b, 5.2, [255, 92, 158], 3);
    s.ball(c, 2.7, [214, 62, 122]);
    claw(s, l, l.c, [214, 62, 122], { web: [255, 150, 192], long: 7, wide: 4.6 });
  },
  snail(s, l) {
    // One foot for both: it glides, and draws itself together with every step.
    if (l.side < 0) return;
    const skin: Rgb = [255, 211, 107], a: V3 = [0, l.a[1] - 1, l.a[2]], c: V3 = [l.c[0] - 6, l.c[1] + 5, l.c[2] * 0.4 + l.a[2] * 0.6];
    s.rod(a, off(c, 0, 4, -1), 8.6, skin, 9);
    for (let i = 0; i < 3; i++) { const m = at(a, c, 0.25 + i * 0.25); s.rod(off(m, -6, 0, 5.4), off(m, 6, 0, 5.4), 1.9, shade(skin, 0.86)); }
    s.rod(off(c, 0, 0, -9), off(c, 0, -l.tip * 0.5, 9), 5, skin, 6);
    for (let i = 0; i < 7; i++) s.ball(off(c, -9 + i * 3, -2.6 - l.tip * 0.5, 11 - Math.abs(i - 3) * 1.6), 2.4, [255, 236, 178]);
  },
  beaver(s, l) { line(s, [l.a, l.b, off(l.c, 0, 5, 0)], [6.8, 5.8, 3.4], [[154, 90, 51], [132, 74, 42]]); claw(s, l, l.c, [66, 50, 46], { web: [98, 74, 64], long: 9, r: 1.9, back: false, wide: 4.6 }); },
  opossum: plain([150, 148, 166], [112, 108, 128], [255, 176, 188], [5.2, 4, 3], { n: 4, long: 5 }),
  capybara: plain([201, 133, 73], [168, 106, 58], [92, 66, 56], [6.8, 5.6, 4.4], { long: 5, toes: [126, 92, 74] }),
  hamster(s, l) {
    const c = off(l.c, 0, 6, 0);
    line(s, [l.a, l.b, c], [7, 6.6, 3], [[250, 240, 226], [250, 240, 226]]);
    s.rod(off(l.a, l.side * 3.4, -1, -1), off(l.b, l.side * 3.6, 1, -1), 3.6, [246, 160, 66], 3);
    paw(s, l, l.c, [255, 164, 172], { r: 2.9, long: 5, n: 4 });
  },
  sloth(s, l) {
    const c = off(l.c, 0, 4, 0);
    line(s, [l.a, l.b, c], [5.8, 5.2, 4.8], [[142, 160, 95], [122, 138, 82]]);
    for (let i = 0; i < 4; i++) s.rod(off(l.b, -4 + i * 2.7, -1, 3), at(l.b, c, 0.6, -4 + i * 2.7, 0, 4), 1.7, [164, 182, 116], 0.9);
    s.rod(off(c, 0, 0, -1), off(c, 0, -l.tip * 0.4, 3), 4, [106, 92, 72]);
    for (const dx of [-2.8, 0, 2.8]) s.rod(off(c, dx, -l.tip * 0.5, 5), off(c, dx, -2.6 - l.tip, 11), 1.4, NAIL, 1);
  },
  rooster(s, l) { bird([255, 246, 234], [255, 178, 40], { thin: 1.9, low: 0.58, long: 8 })(s, l); const c = heel(l, 3); s.rod(off(c, 0, -3, 1), off(c, -l.side, -2.4, -5), 1.4, NAIL, 0.8); },
  elephant(s, l) {
    const skin: Rgb = [147, 183, 230], c = off(l.c, 0, 5, 0);
    line(s, [l.a, l.b, c], [7, 6, 6], [skin, skin]);
    for (const t of [0.3, 0.6]) s.rod(at(l.a, c, t, -3, 0, 6.5), at(l.a, c, t, 3, -0.6, 6.5), 0.9, shade(skin, 0.7));
    s.rod(off(c, 0, -0.6, 0), off(c, 0, -0.8 - l.tip * 0.3, 1.5), 6.2, shade(skin, 0.94));
    for (const dx of [-3.6, 0, 3.6]) s.ball(off(c, dx, -3 - l.tip * 0.3, 7 - Math.abs(dx) * 0.4), 1.7, NAIL);
  },
  chameleon(s, l) {
    const b = off(l.b, l.side * 1.6, 0, 0), c = off(l.c, 0, 5, 0), green: Rgb = [195, 224, 44];
    bands(s, l.a, b, 4.8, [green, [240, 150, 44]], 4, 4);
    bands(s, b, c, 3.8, [green, [118, 168, 40]], 2.6, 5);
    for (const dx of [-1, 1]) s.rod(off(c, 0, -1, 0), off(c, dx * 4.6, -2.8 - l.tip, 4.6), 2.6, [150, 190, 42], 2.2);
  },
  crab(s, l) {
    const shell: Rgb = [236, 122, 52];
    [[5, 0, 1], [0, 3, 0.3], [-5, 1, 0.8]].forEach(([z, out, k]) => {
      const a = off(l.a, 0, -1, z * 0.6), b = off(l.b, l.side * (out + 1), 1, z), c = off(at(l.b, l.c, 0.5), l.side * out, 0, z * 1.2 * k), e = off(l.c, l.side * (out - 2), 1.2, z * 1.4);
      s.rod(a, b, 3.6, shell, 3); s.rod(b, c, 3, shade(shell, 0.92), 2.2); s.rod(c, e, 2.1, [255, 214, 160], 0.8);
    });
  },
  shark(s, l) {
    const c = off(l.c, 0, 7, 0);
    line(s, [l.a, l.b, c], [6, 4.8, 3], [[86, 118, 146], [86, 118, 146]]);
    s.rod(off(l.a, -l.side, -2, 4), at(l.b, c, 0.4, -l.side, 0, 3), 2.8, [232, 238, 244], 1.6);
    for (let i = 0; i < 5; i++) s.rod(at(l.b, c, i * 0.12, l.side * 2, 0, -3), at(l.b, c, 0.5, l.side * 3, 0, -8 + i * 1.4), 1.3, [62, 88, 112], 0.9, i === 0);
    fan(s, l, l.c, [86, 118, 146], [62, 88, 112], 9);
  },
  bee(s, l) {
    const c = heel(l, 3), dark: Rgb = [48, 42, 44], e = off(l.c, 0, 2, 0);
    bands(s, l.a, l.b, 4.8, [[255, 210, 31], dark], 3.8, 4);
    line(s, [l.b, c, e], [2.4, 2, 1.6], [dark, dark]);
    s.blob(off(c, l.side * 1.4, 2.4, -0.5), [255, 170, 40], [3.8, 4.6, 3.8]);
    for (const dx of [-2, 2]) s.rod(e, off(e, dx, -0.8 - l.tip, 4), 1.4, dark, 0.9);
  },
  gorilla(s, l) {
    const fur: Rgb = [79, 85, 124], b = off(l.b, l.side, 0, 0), c = off(l.c, 0, 5, 0), toes: Rgb = [74, 72, 92];
    line(s, [l.a, b, c], [7, 6.2, 4.6], [fur, fur]);
    for (let i = 0; i < 3; i++) s.rod(off(b, -3 + i * 3, -3, 3), at(b, c, 0.75, -3 + i * 2.6, 0, 4), 1.7, shade(fur, 1.2), 0.9);
    const f = off(l.c, 0, 3, 0);
    s.rod(off(f, 0, 0, -2), off(f, 0, -l.tip * 0.6, 5), 3.4, [46, 46, 62]);
    for (let i = 0; i < 3; i++) s.rod(off(f, -2.4 + i * 2.4, -0.6 - l.tip * 0.7, 6), off(f, -2.6 + i * 2.6, -1.2 - l.tip, 9), 1.6, toes);
    s.rod(off(f, -l.side * 2, 0, 1), off(f, -l.side * 5.4, -1, 5), 1.7, toes);
  },
  panda(s, l) { const dark: Rgb = [44, 42, 54]; line(s, [l.a, l.b, off(l.c, 0, 5, 0)], [6.8, 6.4, 5.4], [dark, dark]); paw(s, l, l.c, dark, { r: 4.8, long: 3.4, toes: [238, 228, 220] }); },
  rabbit(s, l) {
    const fur: Rgb = [244, 241, 250], c: V3 = [l.c[0], l.c[1] + 4, l.c[2] - 5], e = off(l.c, 0, 3.4 - l.tip, 7);
    line(s, [l.a, l.b, c], [7.2, 6, 3.2], [fur, fur]);
    s.rod(c, e, 3.4, fur, 3.6);
    for (const dx of [-2, 0, 2]) s.ball(off(e, dx, 0, 3), 1.6, [255, 168, 190]);
  },
  turtle(s, l) { const skin: Rgb = [112, 164, 72], c = off(l.c, 0, 5, 0); line(s, [l.a, l.b, c], [6.6, 6, 5.4], [skin, skin]); dots(s, l.a, c, 5.8, [206, 220, 128], 1.7, 5); paw(s, l, l.c, shade(skin, 0.9), { r: 4.9, long: 2.6, claws: NAIL }); },
  frog(s, l) {
    const skin: Rgb = [38, 72, 140], b = off(l.b, l.side * 3, 1, 1), c = heel(l, 4);
    line(s, [l.a, b, c, off(l.c, 0, 2, 0)], [6, 4.4, 2.8, 2.4], [skin, skin, skin]);
    dots(s, l.a, b, 5, [16, 24, 58], 1.6, 3);
    claw(s, l, l.c, [255, 160, 52], { long: 10, r: 1.6, web: [255, 206, 110], back: false, wide: 5.4, nail: [255, 160, 52] });
  },
  owl(s, l) {
    const down: Rgb = [150, 101, 77], pale: Rgb = [232, 206, 170], c = off(l.c, 0, 5, 0);
    line(s, [l.a, l.b, c], [6.6, 6.4, 4], [down, pale]);
    for (let n = 0; n < 4; n++) for (const dx of [-3.6, 0, 3.6]) { const m = n < 2 ? at(l.a, l.b, 0.35 + n * 0.4) : at(l.b, c, (n - 2) * 0.4 + 0.15); s.rod(off(m, dx, 0, 5.4 - n * 0.4), off(m, dx, -2.4, 5.6 - n * 0.4), 1.7, n % 2 ? pale : down, 1); }
    claw(s, l, l.c, [240, 186, 66], { long: 6, r: 2, wide: 4.4, nail: DARK });
  },
  peacock: bird([36, 150, 150], [156, 146, 132], { thin: 1.8, low: 0.66, long: 8, nail: DARK }),
  spider(s, l) {
    const shell: Rgb = [81, 68, 122], ring: Rgb = [255, 96, 168];
    [[6, 0], [2, 4], [-2, 5.5], [-6, 1]].forEach(([z, out], n) => {
      const a = off(l.a, -l.side * 1.6, -1, z * 0.5), b = off(l.b, l.side * out, 3 - (n % 2) * 2, z), c = at(l.b, l.c, 0.55, l.side * out, 0, z * 1.3);
      s.rod(a, b, 2.4, shell, 2.1); bands(s, b, c, 2, [shell, ring, shell], 1.8, 3); s.rod(c, off(l.c, l.side * (out - 2), 1, z * 1.4), 1.7, shade(shell, 0.8), 0.8, false);
    });
  },
  snake(s, l) {
    // No legs at all: the body goes down and lies in a coil, and stretches when it jumps.
    if (l.side < 0) return;
    const skin: Rgb = [255, 207, 47], mark: Rgb = [232, 142, 40], turn = l.c[2] * 0.1, low = l.c[1], top = l.a[1], z = l.a[2] * 0.6 + l.c[2] * 0.2, mid = low + (top - low) * 0.42;
    let last: V3 | null = null;
    for (let i = 0; i < 65; i += 2) {
      const t = i / 64, u = t < 0.34 ? t / 0.34 : (t - 0.34) / 0.66, w = u * 11.4 + turn;
      const now: V3 = t < 0.34 ? [Math.sin(u * 3 + turn) * 2.6, top - u * (top - mid), z + Math.cos(u * 3) * 1.4] : [Math.sin(w) * (4 + u * 4.4), mid - u * (mid - low - 3), z + 1 + Math.cos(w) * (4 + u * 5)];
      const r = t < 0.34 ? 6.4 - u * 0.8 : 5.4 - u * 2.6;
      if (last) s.rod(last, now, r, (i >> 2) % 2 ? mark : skin, undefined, i % 8 === 2);
      last = now;
    }
  },
  duck: bird([255, 210, 31], [255, 138, 40], { web: [255, 164, 70], thin: 2.6, fluff: 7, low: 0.7, long: 10, back: false, wide: 5.6 }),
  llama(s, l) {
    const wool: Rgb = [255, 246, 234], skin: Rgb = [196, 158, 122], c = heel(l, 3);
    line(s, [l.b, c, off(l.c, 0, 3, 0)], [2.8, 2.5, 2.4], [skin, skin]);
    for (let i = 0; i < 12; i++) { const t = i / 11, w = i * 2.3; s.ball(at(l.a, l.b, t * 1.25, Math.sin(w) * 3.2, 0, Math.cos(w) * 3.2), 4 - t * 0.9, i % 3 ? wool : shade(wool, 0.9)); }
    hoof(s, l, l.c, [120, 92, 80], 2.5);
  },
  pig(s, l) { const skin: Rgb = [255, 157, 181]; line(s, [l.a, l.b, off(l.c, 0, 5, 0)], [7.2, 5.6, 3.6], [skin, shade(skin, 0.95)]); hoof(s, l, l.c, [150, 88, 96], 2.9); },
  lion(s, l) {
    const fur: Rgb = [240, 178, 78], c = heel(l, 4);
    line(s, [l.a, l.b, c, off(l.c, 0, 3, 0)], [6.8, 5.2, 3.6, 3.6], [fur, fur, fur]);
    s.rod(off(c, 0, 1, -2), off(c, 0, -3, -5), 2.4, [190, 92, 40], 1);
    paw(s, l, l.c, [252, 208, 132], { r: 4.6, long: 4, claws: [110, 70, 50] });
  },
  cat: tiptoe([250, 158, 66], [250, 158, 66], [255, 240, 220], [5.4, 4, 2.7, 2.8], 5, { r: 3.4, toes: [255, 250, 240] }),
  tiger(s, l) {
    const fur: Rgb = [255, 150, 40], dark: Rgb = [52, 40, 48], c = heel(l, 4);
    line(s, [l.a, l.b, c, off(l.c, 0, 3, 0)], [6.6, 5, 3.5, 3.5], [fur, fur, fur]);
    for (const [p, q, t, r] of [[l.a, l.b, 0.25, 6.3], [l.a, l.b, 0.6, 5.7], [l.b, c, 0.1, 5], [l.b, c, 0.6, 4.2]] as const) s.rod(at(p, q, t, l.side * r * 0.1, 0, r * 0.45), at(p, q, t, l.side * r * 0.75, 1, -r * 0.1), r * 0.42, dark, 0.8);
    paw(s, l, l.c, [255, 240, 214], { r: 4.5, long: 4, claws: [110, 70, 50] });
  },
  rhino(s, l) {
    const hide: Rgb = [138, 146, 166], c = off(l.c, 0, 5, 0);
    line(s, [l.a, l.b, c], [7.4, 6.2, 5.6], [hide, hide]);
    // A fold of thick skin over the knee.
    s.rod(off(l.b, -3.4, 1, 3.4), off(l.b, 3.4, 1, 3.4), 3, shade(hide, 0.84));
    s.rod(off(c, 0, -0.6, 0), off(c, 0, -0.8 - l.tip * 0.3, 1.5), 5.8, shade(hide, 0.92));
    for (const dx of [-3.4, 0, 3.4]) s.ball(off(c, dx, -3 - l.tip * 0.3, 6.6 - Math.abs(dx) * 0.4), 2, [214, 218, 230]);
  },
  giraffe(s, l) {
    const fur: Rgb = [255, 205, 70], patch: Rgb = [184, 108, 38], c = heel(l, 3);
    line(s, [l.a, l.b, c, off(l.c, 0, 4, 0)], [5.8, 4, 2.9, 2.6], [fur, fur, [255, 236, 190]]);
    for (const [p, q, t, w] of [[l.a, l.b, 0.2, 0], [l.a, l.b, 0.5, 2], [l.a, l.b, 0.8, 4.4], [l.b, c, 0.25, 1], [l.b, c, 0.7, 3]] as const) s.ball(at(p, q, t, Math.sin(w) * 3, 0, Math.cos(w) * 3), 2.6, patch);
    hoof(s, l, l.c, [120, 72, 44], 2.7);
  },
};
