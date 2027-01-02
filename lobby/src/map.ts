// The map of the hall: small in a corner, and large when one opens it, to choose where to walk.
// Everything on it comes from hall/plan.ts, so it is right by itself when a game moves in or the house grows.
import { ATRIUM, CUT, D, DECOR, LOOK, MID, MIDZ, PLACES, ROOM, STAIRS, VACANT, W, placeOf, type Place } from './hall/plan';
import { carpets, FONT, region, coin, cookie, cup, wheel } from './hall/art';

export interface Who { x: number; z: number; tint: string; me?: boolean }
export interface Mark { name: string; paint: string; ink: string; cover: CanvasImageSource | null }
type Ctx = CanvasRenderingContext2D;
const GOLD = '#e3b45c', DARK = '#3b1a26';

export class HallMap {
  /** The place chosen on the large one. */
  at = 'exit';
  private marks: Record<string, Mark> = {};
  private still = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  private art = { coin: coin(), cookie: cookie(), cup: cup(1), wheel: wheel(192) };

  /** What the places are called and look like, in the language there is now. */
  set(marks: Record<string, Mark>): void {
    this.marks = marks;
    this.still = new WeakMap();
  }
  /** Makes the canvas as sharp as the screen, and as large as fits into `w` by `h`. The hall is drawn up to `most` times longer or wider than it is, so that there is room to touch and for the names. */
  fit(c: HTMLCanvasElement, w: number, h: number, most = 1.4): void {
    const kx = Math.min(w / W, (h / D) * most), kz = Math.min(h / D, kx * most), sharp = Math.min(devicePixelRatio || 1, 2);
    c.style.width = `${Math.round(kx * W)}px`; c.style.height = `${Math.round(kz * D)}px`;
    c.width = Math.round(kx * W * sharp); c.height = Math.round(kz * D * sharp);
    this.still.delete(c);
  }
  /** Only the hall, for a small picture of one that is somewhere else. */
  picture(c: HTMLCanvasElement, w: number, h: number): void { this.fit(c, w, h, 1); c.style.width = c.style.height = ''; const g = c.getContext('2d')!, [kx, kz] = [c.width / W, c.height / D]; this.paint(g, kx, kz, false, 1);
    for (const p of DECOR) { g.fillStyle = ['lamp', 'statue'].includes(p.kind) ? '#ffd23f' : p.kind === 'rug' ? '#c2406f' : ['bench', 'ropes', 'stand', 'tank', 'divider'].includes(p.kind) ? '#6cc6e4' : '#5fc07a'; g.fillRect((p.x - p.w / 2) * kx, (p.z - p.d / 2) * kz, Math.max(2, p.w * kx), Math.max(2, p.d * kz)); } }
  /** `large` has pictures, names where they fit, and the chosen place. `t` is the time, for what blinks. */
  draw(c: HTMLCanvasElement, who: Who[], large: boolean, t: number): void {
    const g = c.getContext('2d')!, kx = c.width / W, kz = c.height / D, px = c.width / (parseFloat(c.style.width) || c.width);
    let under = this.still.get(c);
    if (!under) {
      under = document.createElement('canvas'); under.width = c.width; under.height = c.height;
      this.paint(under.getContext('2d')!, kx, kz, large, px);
      this.still.set(c, under);
    }
    g.drawImage(under, 0, 0);
    if (large) {
      const p = placeOf(this.at), [x, z, w, d] = this.tile(p), o = (2 + Math.sin(t * 5)) * px;
      g.lineWidth = 7 * px; g.strokeStyle = '#1d0f22'; g.strokeRect(x * kx - o, z * kz - o, w * kx + o * 2, d * kz + o * 2);
      g.lineWidth = 4 * px; g.strokeStyle = '#ffd23f'; g.strokeRect(x * kx - o, z * kz - o, w * kx + o * 2, d * kz + o * 2);
    }
    // Oneself comes last, and is larger.
    for (const o of [...who].sort((a, b) => +!!a.me - +!!b.me)) {
      const r = (o.me ? (large ? 7 : 5) : large ? 5 : 3.5) * px, [x, z] = [o.x * kx, o.z * kz];
      if (o.me) { g.globalAlpha = 0.45 * (1 - (t % 1.4) / 1.4); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, z, r * (1 + (t % 1.4) * 1.5), 0, 7); g.fill(); g.globalAlpha = 1; }
      for (const [k, col] of [[2.4, '#1d0f22'], [1, '#fff'], [-1.2, o.tint]] as [number, string][]) { g.fillStyle = col; g.beginPath(); g.arc(x, z, r + k * px, 0, 7); g.fill(); }
    }
  }
  /** The part of the map that stands for a place. */
  private tile(p: Place): [number, number, number, number] { const w = Math.min(p.w, 7.8), d = p.of === 'exit' ? 2.6 : p.of === 'slots' ? 3.2 : 5.6; return [p.x - w / 2, Math.min(p.z - d / 2, D - d - 0.4), w, d]; }
  private paint(g: Ctx, kx: number, kz: number, large: boolean, px: number): void {
    const box = (c: string, x: number, z: number, w: number, d: number) => { g.fillStyle = c; g.fillRect(Math.round(x * kx), Math.round(z * kz), Math.ceil(w * kx), Math.ceil(d * kz)); };
    // The three parts as they are, with a line of gold along their edges. Around them is the night.
    g.save(); g.scale(kx, kz);
    const own = LOOK.carpet ? carpets(LOOK.carpet) : null;
    if (ROOM) { g.beginPath(); region(g, 0); g.fillStyle = own?.east[0] ?? '#7b2134'; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 0.5; g.stroke(); g.fillStyle = '#b72c44'; g.fillRect(MID - 2.4, D - 4.6, 4.8, 4); }
    else for (const [n, c] of [[2, own?.west[0] ?? '#352b5e'], [1, own?.middle[0] ?? '#5b2a53'], [0, own?.east[0] ?? '#7b2134']] as [0 | 1 | 2, string][]) { g.beginPath(); region(g, n); g.fillStyle = c; g.fill('evenodd');
      // The small games and the sports have a colour of their own, as on the floor itself.
      if (n === 1) { g.save(); g.clip('evenodd'); [[own?.puzzle[0] ?? '#1f4c7c', -1], [own?.sport[0] ?? '#855019', 1]].forEach(([tint, s], i) => { const a = CUT[i], r = +s * 70; g.fillStyle = tint as string; g.beginPath(); g.moveTo(MID, MIDZ); g.lineTo(MID + Math.sin(a) * r, MIDZ - Math.cos(a) * 70); g.lineTo(MID + r, MIDZ - 30); g.lineTo(MID + r, MIDZ + 9); g.lineTo(MID, MIDZ + 9); g.fill(); }); g.restore(); g.beginPath(); region(g, n); }
      g.strokeStyle = GOLD; g.lineWidth = large ? 0.5 : 0.8; g.stroke(); }
    if (!ROOM) { g.fillStyle = '#ecdec5'; g.beginPath(); g.ellipse(ATRIUM.x, ATRIUM.z, 16, 11, 0, 0, 7); g.fill(); g.fillRect(MID - 4.7, MIDZ + 8, 9.4, D - MIDZ - 8.6); g.fillStyle = '#b72c44'; g.fillRect(MID - 2.5, MIDZ + 10.5, 5, D - MIDZ - 11.1); }
    g.restore();
    for (const s of STAIRS) { box(GOLD, s.x - 0.4, s.z, s.w + 0.8, s.d); for (let i = 0; i < 5; i++) box(i % 2 ? '#b72c44' : '#ecdec5', s.x, s.z + (i * s.d) / 5, s.w, s.d / 5); }
    const round = (c: string, r: number) => { g.fillStyle = c; g.beginPath(); g.ellipse(ATRIUM.x * kx, ATRIUM.z * kz, r * kx, r * kz, 0, 0, 7); g.fill(); };
    if (!ROOM) { round(DARK, 5.4); round(GOLD, 4.4); round('#6cc6e4', 3.6); }
    for (const p of VACANT) { const [x, z, w, d] = this.tile(p); box('#0005', x, z, w, d); }
    for (const p of PLACES) {
      const [x, z, w, d] = this.tile(p), m = this.marks[p.of], e = large ? 0.35 : 0;
      if (large) box(DARK, x - e, z - e, w + e * 2, d + e * 2);
      box(m?.paint ?? '#a3223a', x, z, w, d);
      if (!large) continue;
      const [X, Z, Y, H] = [x * kx, z * kz, w * kx, d * kz];
      if (m?.cover) { // As much of its picture as fills the tile.
        const i = m.cover as HTMLImageElement, k = Math.max(Y / i.naturalWidth, H / i.naturalHeight), [a, b] = [Y / k, H / k];
        g.drawImage(i, (i.naturalWidth - a) / 2, (i.naturalHeight - b) / 2, a, b, X, Z, Y, H);
      } else this.sign(g, p.of, X + Y / 2, Z + H / 2, Math.min(Y, H) * 0.42);
      // The name below, where there is room for it.
      if (!m || kx / px < 8.5) continue;
      const size = 15 * px; g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const most = 9 * kx, wide = Math.min(g.measureText(m.name).width, most - 8 * px), y = p.of === 'exit' || p.of === 'mirror' ? Z - size * 0.75 : Z + H + size * 0.55;
      g.fillStyle = '#1d0f22e0'; g.fillRect(X + Y / 2 - wide / 2 - 5 * px, y - size * 0.65, wide + 10 * px, size * 1.3);
      g.fillStyle = '#ffe9c7'; g.fillText(m.name, X + Y / 2, y + size * 0.06, wide);
    }
  }
  /** What stands for a place that is no game. `r` is half as wide as it may be. */
  private sign(g: Ctx, id: string, x: number, y: number, r: number): void {
    const pic = (c: HTMLCanvasElement | null, k = 1, dx = 0) => { if (c) g.drawImage(c, x + dx - (r * k * c.width) / c.height, y - r * k, (2 * r * k * c.width) / c.height, 2 * r * k); };
    const bar = (c: string, a: number, b: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x + a * r, y + b * r, w * r, h * r); };
    if (id === 'bank') { pic(this.art.cookie, 0.75, -r * 0.6); pic(this.art.coin, 0.75, r * 0.6); }
    else if (id === 'till') { bar('#5a2f24', -1, 0.1, 2, 0.7); bar(GOLD, -1.1, -0.05, 2.2, 0.2); bar('#2b2238', -0.3, -0.9, 1.1, 0.8); for (let i = 0; i < 3; i++) bar('#7fe0a0', -0.15 + i * 0.3, -0.35 - i * 0.15, 0.2, 0.2 + i * 0.15); }
    else if (id === 'snack') { for (let i = 0; i < 4; i++) bar(i % 2 ? '#fff6e2' : '#e8483f', -0.8 + i * 0.4, -0.2, 0.4, 1); for (const [a, b] of [[-0.6, -0.5], [-0.2, -0.7], [0.2, -0.5], [-0.4, -0.3], [0, -0.35]]) bar('#fffbe8', a, b, 0.36, 0.34); }
    else if (id === 'spring') { bar('#efe2cb', -1.1, 0.25, 2.2, 0.6); bar('#6cc6e4', -0.9, 0.05, 1.8, 0.35); bar('#efe2cb', -0.15, -0.5, 0.3, 0.6); bar('#a8e8f8', -0.5, -0.8, 1, 0.3); }
    else if (id === 'bar') pic(this.art.cup);
    else if (id === 'wheel') pic(this.art.wheel);
    else if (id === 'mirror') { g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, r * 0.7, r, 0, 0, 7); g.fill(); g.fillStyle = '#d3f1f6'; g.beginPath(); g.ellipse(x, y, r * 0.5, r * 0.8, 0, 0, 7); g.fill(); }
    else if (id === 'scores') { bar('#c9d4e4', -1, -0.1, 0.62, 1); bar('#ffd23f', -0.31, -0.8, 0.62, 1.7); bar('#d99a5b', 0.38, 0.25, 0.62, 0.65); }
    else if (id === 'gifts') { bar('#fff6e2', -0.8, -0.2, 1.6, 1.1); bar('#ffd23f', -1, -0.5, 2, 0.42); bar('#e8483f', -0.17, -0.5, 0.34, 1.4); bar('#e8483f', -0.5, -0.9, 0.36, 0.4); bar('#e8483f', 0.14, -0.9, 0.36, 0.4); }
    else if (id === 'exit') { bar('#ffe9c7', -1.4, -0.22, 1.6, 0.44); g.beginPath(); g.moveTo(x + r * 1.4, y); g.lineTo(x + r * 0.1, y - r * 0.9); g.lineTo(x + r * 0.1, y + r * 0.9); g.fill(); }
    else { bar('#fff6e2', -1, -0.65, 2, 0.45); bar('#fff6e2', -1, -0.65, 0.45, 1.4); bar('#fff6e2', 0.55, -0.65, 0.45, 1.4); bar(GOLD, -0.25, 0.15, 0.5, 0.35); }
  }
  /** The place nearest to where one has touched, from 0 to 1 across and down. */
  touch(u: number, v: number): string {
    const far = (p: Place) => { const [x, z, w, d] = this.tile(p); return Math.hypot(u * W - x - w / 2, v * D - z - d / 2); };
    return PLACES.reduce((a, b) => (far(b) < far(a) ? b : a)).id;
  }
  /** On to the next one in that direction. */
  move([x, z]: [number, number]): boolean {
    const from = placeOf(this.at); let best: Place | null = null, least = Infinity;
    for (const p of PLACES) {
      const a = (p.x - from.x) * x + (p.z - from.z) * z, b = Math.abs((p.x - from.x) * z) + Math.abs((p.z - from.z) * x);
      if (a > 1.5 && b < a * 2.2 && a + b * 2 < least) { least = a + b * 2; best = p; }
    }
    if (best) this.at = best.id;
    return !!best;
  }
}
