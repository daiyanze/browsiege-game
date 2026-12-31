// What a blow looks like: blades of light, thrusts, stars with a white heart, and cracks in the window.
type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const rnd = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

/** A blade, thick in the middle and pointed at both ends, from angle `a` to `b` around x, y. */
export function blade(g: G, x: number, y: number, rx: number, ry: number, a: number, b: number, thick: number, color: string): void {
  const N = 16;
  const path = (more: number, w: number) => {
    g.beginPath();
    for (let i = 0; i <= N; i++) { const t = a + ((b - a) * i) / N; g.lineTo(x + Math.cos(t) * (rx + more), y + Math.sin(t) * (ry + more)); }
    for (let i = N; i >= 0; i--) {
      const u = i / N, t = a + (b - a) * u;
      // The end it goes to is the thicker one.
      const d = w * Math.sin(u * Math.PI) ** 0.8 * (0.35 + u * 0.9);
      g.lineTo(x + Math.cos(t) * (rx - d), y + Math.sin(t) * (ry - (d * ry) / rx));
    }
    g.fill();
  };
  const had = g.globalAlpha;
  g.fillStyle = color;
  g.globalAlpha = had * 0.35; path(10, thick + 22);
  g.globalAlpha = had; path(3, thick);
  g.fillStyle = '#ffffff'; path(-2, thick * 0.45);
}
/** Straight ahead, pointed in front, with a line on each side that shows how fast it was. */
export function spear(g: G, x: number, y: number, long: number, thick: number, turn: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  const had = g.globalAlpha;
  const path = (l: number, w: number, back: number) => { g.beginPath(); g.moveTo(l, 0); g.quadraticCurveTo(l * 0.5, -w * 0.75, -back, -w * 0.42); g.lineTo(-back * 0.35, 0); g.lineTo(-back, w * 0.42); g.quadraticCurveTo(l * 0.5, w * 0.75, l, 0); g.fill(); };
  g.fillStyle = color;
  g.globalAlpha = had * 0.35; path(long + 16, thick + 22, 34);
  g.globalAlpha = had; path(long, thick, 20);
  g.fillStyle = '#ffffff'; path(long * 0.9, thick * 0.45, 6);
  for (const [k, l] of [[-0.95, 0.7], [0.9, 0.85]]) { g.beginPath(); g.moveTo(-40, k * thick); g.lineTo(long * l, k * thick - 2); g.lineTo(-40, k * thick + 4); g.fill(); }
  g.restore();
}
/** A star where somebody is hit. `u` goes from 0 to 1, `seed` makes each one different. */
export function star(g: G, x: number, y: number, r: number, color: string, seed: number, u: number): void {
  const k = u < 0.2 ? 0.7 + u * 2 : 1.1 - (u - 0.2) * 1.3;
  if (k <= 0.05) return;
  g.save();
  g.translate(x, y);
  g.rotate(rnd(seed) * TAU);
  // Long thin rays first, half of them white.
  for (let i = 0; i < 12; i++) {
    const long = r * (1.2 + rnd(seed + i) * 0.9) * (0.7 + u * 0.7), w = r * 0.09 * (1 - u);
    g.rotate(TAU / 12);
    g.fillStyle = i % 2 ? '#ffffff' : color;
    g.beginPath(); g.moveTo(-w, -r * (0.5 + u * 0.6)); g.lineTo(0, -long); g.lineTo(w, -r * (0.5 + u * 0.6)); g.fill();
  }
  const spikes = (size: number, fill: string) => { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, d = size * (i % 2 ? 0.56 : 1); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.fill(); };
  spikes(r * k, color); spikes(r * k * 0.84, '#ffe14d');
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, r * k * 0.34, 0, TAU); g.fill();
  g.restore();
}
/** A shield of light where somebody blocks. */
export function shield(g: G, x: number, y: number, r: number, face: number, u: number): void {
  const had = g.globalAlpha;
  g.globalAlpha = had * (1 - u);
  g.lineWidth = 12 * (1 - u) + 2; g.strokeStyle = '#bfe6ff';
  g.beginPath(); g.ellipse(x - face * r * 0.5, y, r * (0.7 + u * 0.3), r * (1 + u * 0.4), 0, face > 0 ? -1.1 : Math.PI - 1.1, face > 0 ? 1.1 : Math.PI + 1.1); g.stroke();
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) { const a = (face > 0 ? 0 : Math.PI) + (i - 2.5) * 0.42, d = r * (0.5 + u * 1.1); g.fillRect(x + Math.cos(a) * d - 5, y + Math.sin(a) * d - 5, 10 * (1 - u), 10 * (1 - u)); }
  g.globalAlpha = had;
}
/** Cracks in a pane at the edge of the window, spreading inwards. */
export function cracks(g: G, x: number, y: number, way: number, r: number, seed: number): void {
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    let a = (i / 8 - 0.5) * 2.9, px = x, py = y;
    g.moveTo(px, py);
    for (let k = 0; k < 4; k++) { a += (rnd(seed + i * 9 + k) - 0.5) * 0.7; const d = r * (0.14 + rnd(seed + i * 5 + k) * 0.18); px += Math.cos(a) * d * way; py += Math.sin(a) * d; g.lineTo(px, py); }
  }
  g.lineJoin = 'round';
  g.lineWidth = 9; g.strokeStyle = '#8fd8ff66'; g.stroke();
  g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.stroke();
}
/** Lines that all point to one place. */
export function focus(g: G, x: number, y: number, color: string, far: number, turn: number): void {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 60; i++) {
    const q = rnd(i + Math.floor(turn) * 61), a = (i / 60) * TAU + q * 0.08, near = 330 + q * 330, w = 0.002 + q * 0.006;
    g.moveTo(x + Math.cos(a) * near, y + Math.sin(a) * near); g.lineTo(x + Math.cos(a - w) * far, y + Math.sin(a - w) * far); g.lineTo(x + Math.cos(a + w) * far, y + Math.sin(a + w) * far);
  }
  g.fill();
}
