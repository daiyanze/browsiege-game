// Round shapes set in pixels, seen from one side: every player of the basketball game is put together from them for each
// picture. Nothing is a model on the graphics card, only a small picture with light from the upper left. Lengths are
// pixels; x is to the right of who stands there, y up from the ground and z ahead.
import { hyp, hyp3 } from '../../../shared/content/hyp';
export type V3 = [number, number, number];
export type Rgb = readonly [number, number, number];
export const W = 128, H = 150;
/** Where the ground is in the picture, and its middle. */
export const FOOT = 128, MID = W / 2;
const INK: Rgb = [24, 27, 40];
export const shade = (c: Rgb, by: number): Rgb => [Math.min(255, c[0] * by), Math.min(255, c[1] * by), Math.min(255, c[2] * by)];

/** A small picture that is laid into the space, like a head. */
export interface Card { w: number; h: number; px: Uint8ClampedArray }

/** How a ball lies: its own right, up and front, each as seen in the picture (right, up, near). */
export type Turn = readonly number[];
export const LEVEL: Turn = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** What a ball turns around that flies `way` and rolled off the fingers: its top comes back to whoever threw it. */
export const backspin = (way: V3): V3 => [-way[2], 0, way[0]];
/** Turned further around an axis in the picture, against the clock for whoever it points at. */
export function spun(t: Turn, axis: V3, by: number): Turn {
  const n = hyp(hyp(axis[0], axis[1]), axis[2]);
  if (!n || !by) return t;
  const [x, y, z] = axis.map((v) => v / n), c = Math.cos(by), s = Math.sin(by), out: number[] = [];
  for (let i = 0; i < 9; i += 3) {
    const [a, b, d] = [t[i], t[i + 1], t[i + 2]], k = (x * a + y * b + z * d) * (1 - c);
    out.push(a * c + (y * d - z * b) * s + x * k, b * c + (z * a - x * d) * s + y * k, d * c + (x * b - y * a) * s + z * k);
  }
  return out;
}

export class Solid {
  private z = new Float32Array(W * H).fill(-1e9);
  private part = new Uint16Array(W * H);
  readonly px = new Uint8ClampedArray(W * H * 4);
  private n = 0;
  private c = 1;
  private s = 0;
  /** What has been drawn on, so that the rest need not be looked at. */
  private x0 = W; private x1 = 0; private y0 = H; private y1 = 0;

  /** Empties it. `turn` 0 looks into the face, a quarter turn has them look to the right. */
  begin(turn: number): void {
    for (let y = Math.max(0, this.y0 - 2); y < Math.min(H, this.y1 + 2); y++) {
      const a = y * W;
      this.z.fill(-1e9, a, a + W); this.part.fill(0, a, a + W); this.px.fill(0, a * 4, (a + W) * 4);
    }
    this.n = 0;
    this.x0 = W; this.x1 = 0; this.y0 = H; this.y1 = 0;
    this.c = Math.cos(turn);
    this.s = Math.sin(turn);
  }
  /** Where a point is in the picture, and how near. */
  see(p: V3): V3 { return [-p[0] * this.c + p[2] * this.s, p[1], p[0] * this.s + p[2] * this.c]; }

  private mark(x: number, y: number): void { if (x < this.x0) this.x0 = x; if (x >= this.x1) this.x1 = x + 1; if (y < this.y0) this.y0 = y; if (y >= this.y1) this.y1 = y + 1; }
  /**
   * Round spots from `p` to `q`, in `n` steps, from `r` to `r2` thick. They are all set in here: a call for each of the
   * thousands of them in a picture would leave all its numbers behind in memory.
   */
  private spots(p: V3, q: V3, n: number, r1: number, r2: number, colour: Rgb, fx: number, fy: number, fz: number): void {
    const x0 = p[0], y0 = p[1], z0 = p[2], dx = q[0] - x0, dy = q[1] - y0, dz = q[2] - z0;
    for (let k = 0; k <= n; k++) {
      const t = n ? k / n : 0, x = x0 + dx * t, y = y0 + dy * t, z = z0 + dz * t, r = r1 + (r2 - r1) * t;
      const cx = MID + x, cy = FOOT - y, rx = r * fx, ry = r * fy;
      const ax = Math.max(0, Math.ceil(cx - rx - 0.5)), bx = Math.min(W - 1, Math.floor(cx + rx - 0.5)), ay = Math.max(0, Math.ceil(cy - ry - 0.5)), by = Math.min(H - 1, Math.floor(cy + ry - 0.5));
      if (ax > bx || ay > by) continue;
      this.mark(ax, ay); this.mark(bx, by);
      for (let j = ay; j <= by; j++) {
        const ny = (cy - j - 0.5) / ry, q1 = 1 - ny * ny;
        for (let i = ax; i <= bx; i++) {
          const nx = (i + 0.5 - cx) / rx, q = q1 - nx * nx;
          if (q <= 0) continue;
          const nz = Math.sqrt(q), d = z + nz * r * fz, at = j * W + i;
          if (d <= this.z[at]) continue;
          const light = -nx * 0.45 + ny * 0.5 + nz * 0.72, tone = light < 0.12 ? 0.55 : light < 0.45 ? 0.78 : light < 0.93 ? 1 : 1.18, o = at * 4;
          this.z[at] = d;
          this.part[at] = this.n;
          this.px[o] = colour[0] * tone; this.px[o + 1] = colour[1] * tone; this.px[o + 2] = colour[2] * tone; this.px[o + 3] = 255;
        }
      }
    }
  }
  /** One limb, or a piece of it: `line` false goes on with the piece before, without a dark line between them. */
  rod(a: V3, b: V3, r: number, colour: Rgb, r2 = r, line = true): void {
    if (line) this.n++;
    const p = this.see(a), q = this.see(b), far = hyp3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.ceil(far * 0.8));
    this.spots(p, q, n, r, r2, colour, 1, 1, 1);
  }
  /** Part of what was drawn last. */
  ball(at: V3, r: number, colour: Rgb): void { const p = this.see(at); this.spots(p, p, 0, r, r, colour, 1, 1, 1); }
  /** An egg, `flat` wide, high and deep; how wide it looks depends on the side. */
  blob(at: V3, colour: Rgb, flat: V3): void {
    this.n++;
    const p = this.see(at);
    this.spots(p, p, 0, 1, 1, colour, hyp(flat[0] * this.c, flat[2] * this.s), flat[1], hyp(flat[0] * this.s, flat[2] * this.c));
  }
  /** The ball, with its lines, turned every way a ball can be. */
  globe(at: V3, r: number, t: Turn): void {
    this.n++;
    const p = this.see(at), cx = MID + p[0], cy = FOOT - p[1];
    this.spots(p, p, 0, r, r, [240, 138, 44], 1, 1, 1);
    for (let j = Math.max(0, Math.floor(cy - r)); j < Math.min(H, cy + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i < Math.min(W, cx + r); i++) {
      const at2 = j * W + i, x = (i + 0.5 - cx) / r, y = (cy - j - 0.5) / r, q = 1 - x * x - y * y;
      if (q <= 0 || this.part[at2] !== this.n) continue;
      // Where on the ball this is: its own axes, seen from here.
      const z = Math.sqrt(q), u = x * t[0] + y * t[1] + z * t[2], v = x * t[3] + y * t[4] + z * t[5], w = x * t[6] + y * t[7] + z * t[8];
      if (Math.abs(u) < 0.13 || Math.abs(v) < 0.13 || Math.abs(Math.abs(u) - 0.45 - 0.33 * w * w) < 0.1) { const o = at2 * 4; this.px[o] = 96; this.px[o + 1] = 44; this.px[o + 2] = 22; }
    }
  }
  /** A picture that stands at `at` with the middle of its lower edge, turned by `turn` around it. */
  card(at: V3, img: Card, flip: boolean, turn = 0, near = 7, dx = 0): void {
    this.n++;
    const p = this.see(at), cx = MID + p[0], cy = FOOT - p[1], cos = Math.cos(turn), sin = Math.sin(turn), far = hyp(img.w / 2 + Math.abs(dx), img.h) + 1;
    const ax = Math.max(0, Math.floor(cx - far)), bx = Math.min(W - 1, Math.ceil(cx + far)), ay = Math.max(0, Math.floor(cy - far)), by = Math.min(H - 1, Math.ceil(cy + far));
    for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) {
      const u = i + 0.5 - cx, v = j + 0.5 - cy;
      let x = u * cos + v * sin;
      const y = -u * sin + v * cos + img.h;
      if (flip) x = -x;
      x += img.w / 2 - dx;
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      const o = ((y | 0) * img.w + (x | 0)) * 4;
      if (img.px[o + 3] < 128) continue;
      const k = 1 - ((x - img.w / 2) / (img.w / 2)) ** 2, d = p[2] + near * Math.sqrt(Math.max(0, k)), to = j * W + i;
      if (d <= this.z[to]) continue;
      this.mark(i, j);
      this.z[to] = d; this.part[to] = this.n;
      this.px[to * 4] = img.px[o]; this.px[to * 4 + 1] = img.px[o + 1]; this.px[to * 4 + 2] = img.px[o + 2]; this.px[to * 4 + 3] = 255;
    }
  }
  /** Something flat on the last shape, like a number on a shirt: it is only painted where that shape is seen. */
  print(x: number, y: number, colour: Rgb): void {
    const i = Math.round(MID + x), j = Math.round(FOOT - y), at = j * W + i;
    if (i < 0 || j < 0 || i >= W || j >= H || this.part[at] !== this.n) return;
    this.px[at * 4] = colour[0]; this.px[at * 4 + 1] = colour[1]; this.px[at * 4 + 2] = colour[2];
  }
  /** Dark lines where one part ends in front of another and all around, and then a rim in the colour of the team. */
  end(team: Rgb | null): void {
    const { z, part, px } = this, x0 = Math.max(2, this.x0), x1 = Math.min(W - 2, this.x1), y0 = Math.max(2, this.y0), y1 = Math.min(H - 2, this.y1);
    const near = [1, -1, W, -W];
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const at = j * W + i, me = z[at];
      if (me < -1e8) continue;
      let cut = false, edge = false;
      for (const d of near) { const o = z[at + d]; if (o < -1e8) edge = true; else if (part[at + d] !== part[at] && o > me + 2.5) cut = true; }
      const o = at * 4;
      if (edge) { px[o] = INK[0]; px[o + 1] = INK[1]; px[o + 2] = INK[2]; } else if (cut) { px[o] *= 0.45; px[o + 1] *= 0.45; px[o + 2] *= 0.45; }
    }
    if (!team) return;
    for (let j = y0 - 1; j <= y1; j++) for (let i = x0 - 1; i <= x1; i++) {
      const at = j * W + i;
      if (z[at] > -1e8 || (z[at - 1] < -1e8 && z[at + 1] < -1e8 && z[at - W] < -1e8 && z[at + W] < -1e8)) continue;
      const o = at * 4;
      px[o] = team[0]; px[o + 1] = team[1]; px[o + 2] = team[2]; px[o + 3] = 255;
    }
  }
}
