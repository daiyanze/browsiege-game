// The banners, letters and gifts as pictures. Each is painted once for a size and then only copied, because words are slow to draw.
import { TO, WAYS, type Way } from './data';
import { anyWay, type Note } from './sim';
import { T } from './words';

export const INK = '#1b1a2e', SHIELD = '#1fb6d1', COOKIE = '#d99a5b';
/** The colour says the way as well as the arrow does: one sees it earlier. */
export const HUE: Record<Way, [body: string, dark: string]> = { left: ['#2f6bff', '#1741b8'], right: ['#ff6a1a', '#bd3f00'], up: ['#0fa36b', '#07694a'], down: ['#7b45e8', '#4c1fa8'] };
/** What banners shout on every website of the world, so nobody has to translate it. */
const ADS = ['FREE!', '-90%', 'WINNER', '1,000,000', '00:30', 'NEW', 'TOP 10', 'WOW', '100%', 'LAST ONE'];
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';
export const font = (size: number, weight = 900): string => `${weight} ${size}px ${FONT}`;

/** As big as it fits, but no bigger than `size`. */
export function write(g: CanvasRenderingContext2D, text: string, x: number, y: number, room: number, size: number, weight = 900): void {
  g.font = font(size, weight);
  const w = g.measureText(text).width;
  if (w > room) g.font = font((size * room) / w, weight);
  g.fillText(text, x, y);
}
export function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void { g.beginPath(); g.roundRect(x, y, w, h, r); }
/** An arrow around a point, `r` from the middle to its tip. */
export function arrow(g: CanvasRenderingContext2D, x: number, y: number, r: number, way: Way): void {
  g.save();
  g.translate(x, y);
  g.rotate([Math.PI, 0, -Math.PI / 2, Math.PI / 2][WAYS.indexOf(way)]);
  g.beginPath();
  for (const [a, b] of [[1, 0], [0.12, -0.86], [0.12, -0.34], [-0.92, -0.34], [-0.92, 0.34], [0.12, 0.34], [0.12, 0.86]]) g.lineTo(a * r, b * r);
  g.closePath();
  g.fill();
  g.restore();
}
/** A disc with the arrow, which has to be seen from far away. */
function sign(g: CanvasRenderingContext2D, x: number, y: number, r: number, way: Way, dark: string): void {
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = dark; arrow(g, x, y, r * 0.74, way);
}

function paint(g: CanvasRenderingContext2D, n: Note, step: number, w: number, h: number): void {
  const way = n.ways[step] ?? n.ways[0], u = h / 100, [body, dark] = HUE[way ?? 'left'];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (n.kind === 'letter') {
    // An envelope: no arrow, and a hand's breadth of red to say so.
    g.fillStyle = '#fffdf6'; round(g, 0, 0, w, h, 7 * u); g.fill();
    g.strokeStyle = '#d9cfb8'; g.lineWidth = 2.5 * u; round(g, 1.2 * u, 1.2 * u, w - 2.4 * u, h - 2.4 * u, 6 * u); g.stroke();
    g.beginPath(); g.moveTo(3 * u, 5 * u); g.lineTo(w / 2, 40 * u); g.lineTo(w - 3 * u, 5 * u); g.stroke();
    g.fillStyle = '#e0374a'; g.beginPath(); g.arc(w / 2, 36 * u, 13 * u, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, 43 * u); g.bezierCurveTo(w / 2 - 15 * u, 33 * u, w / 2 - 6 * u, 25 * u, w / 2, 32 * u); g.bezierCurveTo(w / 2 + 6 * u, 25 * u, w / 2 + 15 * u, 33 * u, w / 2, 43 * u); g.fill();
    g.fillStyle = INK; write(g, T.letters[n.text], w / 2, 63 * u, w * 0.86, 15 * u, 700);
    g.fillStyle = '#e0374a'; round(g, w * 0.2, 75 * u, w * 0.6, 17 * u, 8.5 * u); g.fill();
    g.fillStyle = '#fff'; write(g, T.dont, w / 2, 84 * u, w * 0.54, 12 * u);
    return;
  }
  if (n.kind === 'gift') {
    // A cookie, as every website offers one.
    const y0 = 46 * u, bite = (x: number, y: number, r: number) => { g.beginPath(); g.arc(w / 2 + x * u, y0 + y * u, r * u, 0, 7); g.fill(); };
    g.fillStyle = '#d5f0f2'; round(g, 0, 0, w, h, 9 * u); g.fill();
    g.fillStyle = '#b8783f'; bite(0, 0, 41); g.fillStyle = '#d99a5b'; bite(0, -1.5, 38);
    g.fillStyle = '#5a3216'; for (const [x, y, r] of [[-29, -12, 4], [-24, 17, 5], [-6, -31, 4.5], [12, 31, 4], [30, 12, 4.5], [-9, 31, 3]]) bite(x, y, r);
    g.fillStyle = '#d5f0f2'; for (const [x, y, r] of [[33, -29, 13], [22, -39, 9], [42, -15, 8]]) bite(x, y, r);
    g.fillStyle = '#fff'; bite(0, 0, 25);
    g.fillStyle = '#5a3216'; for (const q of WAYS) { const [x, y] = [[-1, 0], [1, 0], [0, -1], [0, 1]][WAYS.indexOf(q)]; arrow(g, w / 2 + x * 14 * u, y0 + y * 14 * u, 8.5 * u, q); }
    g.fillStyle = INK; write(g, T.gift, w / 2, 93 * u, w * 0.9, 10 * u);
    return;
  }
  if (n.kind === 'shield') {
    const y0 = 45 * u, plate = (k: number) => { g.beginPath(); g.moveTo(w / 2, y0 - 42 * u * k); g.quadraticCurveTo(w / 2 + 18 * u * k, y0 - 30 * u * k, w / 2 + 37 * u * k, y0 - 29 * u * k); g.bezierCurveTo(w / 2 + 38 * u * k, y0 + 8 * u * k, w / 2 + 24 * u * k, y0 + 29 * u * k, w / 2, y0 + 42 * u * k); g.bezierCurveTo(w / 2 - 24 * u * k, y0 + 29 * u * k, w / 2 - 38 * u * k, y0 + 8 * u * k, w / 2 - 37 * u * k, y0 - 29 * u * k); g.quadraticCurveTo(w / 2 - 18 * u * k, y0 - 30 * u * k, w / 2, y0 - 42 * u * k); g.fill(); };
    g.fillStyle = '#123b46'; round(g, 0, 0, w, h, 9 * u); g.fill();
    g.fillStyle = '#fff'; plate(1); g.fillStyle = SHIELD; plate(0.9);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, y0 - 2 * u, 24 * u, 0, 7); g.fill();
    g.fillStyle = '#123b46'; for (const q of WAYS) { const [x, y] = TO[q]; arrow(g, w / 2 + x * 13.5 * u, y0 + (y * 13.5 - 2) * u, 8.2 * u, q); }
    g.fillStyle = '#fff'; write(g, T.shield, w / 2, 93 * u, w * 0.9, 10 * u);
    return;
  }
  if (n.kind === 'load' && !n.ways.length) {
    // Grey, with a gap where the arrow will be.
    g.fillStyle = '#a7a5b5'; round(g, 0, 0, w, h, 7 * u); g.fill();
    g.save(); g.clip(); g.fillStyle = '#6a6880'; g.fillRect(0, 0, w, 12 * u); g.restore();
    g.fillStyle = '#fff'; g.textAlign = 'left'; write(g, 'AD', 5 * u, 6.5 * u, w * 0.4, 7.5 * u, 800);
    g.textAlign = 'right'; write(g, '✕', w - 5 * u, 6.5 * u, w * 0.4, 8 * u, 800);
    g.fillStyle = INK; g.textAlign = 'center'; write(g, 'LOADING…', w / 2, 24 * u, w * 0.9, 13 * u);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, 62 * u, 30 * u, 0, 7); g.fill();
    return;
  }
  const boss = n.kind === 'boss', left = n.ways.length - step;
  // A thick one shows what is under it, in the colour of what comes next.
  if (n.kind === 'thick' && left > 1) { g.fillStyle = HUE[n.ways[step + 1]][0]; round(g, 5 * u, 6 * u, w - 5 * u, h - 6 * u, 7 * u); g.fill(); w -= 5 * u; h -= 6 * u; }
  g.fillStyle = body; round(g, 0, 0, w, h, 7 * u); g.fill();
  g.save(); g.clip();
  // Rays, as on every cheap banner.
  g.globalAlpha = 0.16; g.fillStyle = '#fff';
  for (let i = 0; i < 12; i += 2) { const a = (i / 12) * Math.PI * 2 + 0.2, b = a + Math.PI / 6; g.beginPath(); g.moveTo(w / 2, h * 0.56); g.lineTo(w / 2 + Math.cos(a) * w, h * 0.56 + Math.sin(a) * w); g.lineTo(w / 2 + Math.cos(b) * w, h * 0.56 + Math.sin(b) * w); g.fill(); }
  g.globalAlpha = 1;
  g.fillStyle = dark; g.fillRect(0, 0, w, 12 * u);
  g.restore();
  g.fillStyle = '#fff';
  g.textAlign = 'left'; write(g, 'AD', 5 * u, 6.5 * u, w * 0.4, 7.5 * u, 800);
  g.textAlign = 'right'; write(g, boss ? `${T.skip} (${left})` : '✕', w - 5 * u, 6.5 * u, w * 0.4, 8 * u, 800);
  g.textAlign = 'center'; write(g, boss ? T.full : ADS[n.text], w / 2, 24 * u, w * 0.9, 16 * u);
  sign(g, w / 2, 62 * u, 30 * u, way, dark);
  // Two arrows chase each other around the disc of one that is about to turn.
  if (n.kind === 'turn') for (const a of [0, Math.PI]) {
    g.save(); g.translate(w / 2, 62 * u); g.rotate(a);
    g.strokeStyle = '#fff'; g.lineWidth = 5 * u; g.beginPath(); g.arc(0, 0, 41 * u, -0.75, 0.45); g.stroke();
    g.rotate(0.45); g.beginPath(); g.moveTo(31 * u, 0); g.lineTo(51 * u, 0); g.lineTo(40 * u, 14 * u); g.fill();
    g.restore();
  }
}

/** Keeps every picture until the size changes. */
export class Art {
  private all = new Map<string, HTMLCanvasElement>();
  private size = 0;
  /** The picture of a banner with so many cuts done, `w` pixels wide on the canvas. */
  of(n: Note, step: number, w: number, h: number): HTMLCanvasElement {
    if (Math.abs(this.size - w) > 1) { this.all.clear(); this.size = w; }
    const key = n.kind === 'letter' ? n.kind + n.text : anyWay(n.kind) ? n.kind : `${n.kind}${n.text}${n.ways[step]}${n.ways[step + 1] ?? ''}${n.kind === 'boss' ? step : ''}`;
    let c = this.all.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil(w); c.height = Math.ceil(h);
      paint(c.getContext('2d')!, n, step, c.width, c.height);
      if (this.all.size > 90) this.all.clear();
      this.all.set(key, c);
    }
    return c;
  }
}
