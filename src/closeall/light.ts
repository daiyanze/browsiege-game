// What a blow looks like: blades of light, sparks that fly the way it went, cracks in the ground.
import { glow, see } from './night';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** A blade of light, thick in the middle and pointed at both ends, from angle `a` to `b` around x, y. */
export function blade(g: G, x: number, y: number, rx: number, ry: number, a: number, b: number, thick: number, color: string): void {
  const N = 18;
  const path = (more: number, w: number) => {
    g.beginPath();
    for (let i = 0; i <= N; i++) { const t = a + ((b - a) * i) / N; g.lineTo(x + Math.cos(t) * (rx + more), y + Math.sin(t) * (ry + more)); }
    for (let i = N; i >= 0; i--) {
      const u = i / N;
      const t = a + (b - a) * u;
      // The end it goes to is the thicker one.
      const d = w * Math.sin(u * Math.PI) ** 0.8 * (0.35 + u * 0.9);
      g.lineTo(x + Math.cos(t) * (rx - d), y + Math.sin(t) * (ry - (d * ry) / rx));
    }
    g.closePath();
    g.fill();
  };
  const had = g.globalAlpha;
  g.globalAlpha = had * 0.35;
  g.fillStyle = color; path(12, thick + 26);
  g.globalAlpha = had;
  path(3, thick);
  g.fillStyle = '#ffffff'; path(-1, thick * 0.5);
}

/** Straight ahead: pointed in front, open behind, with a few lines beside it that show how fast it was. */
export function spear(g: G, x: number, y: number, long: number, thick: number, turn: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  const had = g.globalAlpha;
  const path = (l: number, w: number, back: number) => { g.beginPath(); g.moveTo(l, 0); g.quadraticCurveTo(l * 0.5, -w * 0.75, -back, -w * 0.42); g.lineTo(-back * 0.35, 0); g.lineTo(-back, w * 0.42); g.quadraticCurveTo(l * 0.5, w * 0.75, l, 0); g.fill(); };
  g.fillStyle = color;
  g.globalAlpha = had * 0.35; path(long + 16, thick + 24, 30);
  g.globalAlpha = had; path(long, thick, 16);
  g.fillStyle = '#ffffff'; path(long * 0.9, thick * 0.5, 4);
  for (const [k, l] of [[-0.95, 0.7], [0.9, 0.85]]) { g.beginPath(); g.moveTo(-34, k * thick); g.lineTo(long * l, k * thick - 1.5); g.lineTo(-34, k * thick + 3); g.fill(); }
  g.restore();
}
/** All around: two blades that chase each other. */
export function halo(g: G, x: number, y: number, rx: number, ry: number, turn: number, thick: number, color: string): void {
  for (const k of [0, Math.PI]) blade(g, x, y, rx, ry, turn + k, turn + k + 2.1, thick, color);
}

/** `warm` is its edge. `u` goes from 1 to 0. `dir` is the way the blow went, `seed` makes each one different. */
export function burst(g: G, x: number, y: number, r: number, color: string, dir: number, seed: number, u: number, warm = color): void {
  const rnd = (n: number) => { const v = Math.sin((n + seed) * 127.1) * 43758.5453; return v - Math.floor(v); };
  const had = g.globalAlpha;
  glow(g, x, y, r * 2.2, warm, 0.42 * u);
  const out = 1 - u;
  // Sparks: long at first, then away and thin.
  for (const light of [true, false]) {
    g.fillStyle = light ? '#fff3c4' : warm;
    g.beginPath();
    for (let i = light ? 0 : 1; i < 16; i += 2) {
      const a = dir + (rnd(i) - 0.5) * (i < 11 ? 1.6 : 6);
      const from = r * (0.3 + out * 1.3 * (0.4 + rnd(i * 3)));
      const long = r * (0.6 + rnd(i * 5) * 1.3) * Math.min(1, u * 1.5);
      const w = (2 + rnd(i * 7) * 4.5) * u;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      g.moveTo(x + c * from - s * w, y + s * from + c * w);
      g.lineTo(x + c * (from + long), y + s * (from + long));
      g.lineTo(x + c * from + s * w, y + s * from - c * w);
    }
    g.fill();
  }
  const star = (size: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = dir + (i * TAU) / 16; const d = size * (i % 2 ? 0.3 : i % 4 ? 0.62 : 1.05); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.closePath();
    g.fill();
  };
  const k = u > 0.75 ? 1.1 : u / 0.75;
  star(r * k, warm); star(r * k * 0.66, '#ffffff');
  g.globalAlpha = had;
}

/** Cracks around a place on the ground. */
export function cracks(g: G, x: number, y: number, r: number, color: string, seed: number): void {
  const rnd = (n: number) => { const v = Math.sin((n + seed) * 91.7) * 43758.5453; return v - Math.floor(v); };
  g.beginPath();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + rnd(i) * 0.4;
    let d = r * 0.12;
    g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5);
    for (let k = 0; k < 4; k++) { d += r * (0.1 + rnd(i * 5 + k) * 0.16); const b = a + (rnd(i * 9 + k) - 0.5) * 0.5; g.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d * 0.5); }
  }
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 11; g.strokeStyle = see(color, 0.5); g.stroke();
  g.lineWidth = 3.5; g.strokeStyle = '#ffffff'; g.stroke();
}

/** Lines that all point to one place, over a picture that goes dark. */
export function focus(g: G, x: number, y: number, color: string, u: number, view: { x: number; y: number; w: number; h: number }): void {
  const had = g.globalAlpha;
  g.globalAlpha = 0.55 * u;
  g.fillStyle = '#06051c'; g.fillRect(view.x - 60, view.y - 60, view.w + 120, view.h + 120);
  g.globalAlpha = 0.3 * u;
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 70; i++) {
    const v = Math.sin(i * 57.3) * 43758.5453;
    const q = v - Math.floor(v);
    const a = (i / 70) * TAU + q * 0.06;
    const near = 300 + q * 330 + (1 - u) * 260;
    const w = 0.0016 + q * 0.0042;
    g.moveTo(x + Math.cos(a) * near, y + Math.sin(a) * near); g.lineTo(x + Math.cos(a - w) * 1900, y + Math.sin(a - w) * 1900); g.lineTo(x + Math.cos(a + w) * 1900, y + Math.sin(a + w) * 1900);
  }
  g.fill();
  g.globalAlpha = had;
}
