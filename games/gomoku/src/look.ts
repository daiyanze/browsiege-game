// What it looks like: the front of a patch panel with its ports in groups of five. Each plug has the head of the animal that is played.
import type { Look } from '../../../shared/board/view';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SIZE } from './data';
import { HEADS, HELD } from './heads';

const PANEL = '#e9dfc7', SHADE = '#e0d4b7', RIM = '#cdbf9f', LINE = '#8b7d62', INK = '#6a5d45';
/** By side: the plug, its bright and its dark edge, and its light. */
const PLUGS = [['#2b3036', '#5a636d', '#0e1114', '#ffb52e'], ['#fbfaf5', '#ffffff', '#a9a596', '#2f8fe0']] as const;
const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
export const letter = (x: number): string => String.fromCharCode(65 + x);

/** Who sits in the plugs of both sides, and their pictures: as usual and when hit. */
let who: [HeroId, HeroId] = [CAST[0], CAST[1]], faces: HTMLCanvasElement[][] = [[], []];
const bare = (h: HeroId, i: HTMLImageElement): HTMLCanvasElement => {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = i.naturalWidth; c.height = i.naturalHeight; g.drawImage(i, 0, 0);
  for (const [l, t, r, b] of HELD[h] ?? []) g.clearRect(l, t, r - l, b - t);
  return c;
};
/** The head of a side with its face at 0, 0. It looks out over the upper edge of the plug, and the plug hides what is below. */
function head(g: CanvasRenderingContext2D, side: 0 | 1, u: number): void {
  const i = faces[side][0], [x, y, wide] = HEADS[who[side]], k = (u * 0.8) / wide, r = u * 0.375;
  if (!i) return;
  g.save();
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.lineTo(-r, -u * 0.64); g.lineTo(r, -u * 0.64); g.closePath(); g.clip();
  g.imageSmoothingEnabled = k * g.getTransform().a < 1; g.imageSmoothingQuality = 'high';
  g.drawImage(i, -x * k, -y * k, i.width * k, i.height * k);
  g.restore();
}
/** All lines of three plugs or more of one side, from end to end. */
export function lines(at: (cell: number) => number, n: number): { side: 0 | 1; from: number; to: number; long: number }[] {
  const out: { side: 0 | 1; from: number; to: number; long: number }[] = [], side = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : Math.sign(at(y * n + x)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const s = side(x, y);
    if (s) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      if (side(x - dx, y - dy) === s) continue;
      let long = 1;
      while (side(x + dx * long, y + dy * long) === s) long++;
      if (long > 2) out.push({ side: s > 0 ? 0 : 1, from: y * n + x, to: (y + dy * (long - 1)) * n + x + dx * (long - 1), long });
    }
  }
  return out;
}
export const look: Look = {
  edge: 0.38, size: 0.92,
  sides(w, f) { who = w; faces = f.map((all, s) => all.map((i) => bare(w[s], i))); },
  last: '#d9482b', may: '#2a7d6a', pick: '#e0452b', cursor: '#0f766e', danger: '#c62f3b',
  board(g, u, flip) {
    const n = SIZE, e = u * 0.36, w = n * u, mid = (i: number) => (i + 0.5) * u;
    g.fillStyle = RIM; g.beginPath(); g.roundRect(-e, -e, w + e * 2, w + e * 2, u * 0.45); g.fill();
    g.fillStyle = PANEL; g.beginPath(); g.roundRect(-e + u * 0.09, -e + u * 0.09, w + e * 2 - u * 0.18, w + e * 2 - u * 0.18, u * 0.37); g.fill();
    // Groups of ports, as on a real panel.
    g.fillStyle = SHADE;
    if (n % 5 === 0) for (let y = 0; y < n / 5; y++) for (let x = y % 2; x < n / 5; x += 2) { g.beginPath(); g.roundRect((x * 5 + 0.06) * u, (y * 5 + 0.06) * u, u * 4.88, u * 4.88, u * 0.3); g.fill(); }
    g.strokeStyle = LINE; g.lineWidth = Math.max(1, u * 0.035); g.beginPath();
    for (let i = 0; i < n; i++) { g.moveTo(mid(0), mid(i)); g.lineTo(mid(n - 1), mid(i)); g.moveTo(mid(i), mid(0)); g.lineTo(mid(i), mid(n - 1)); }
    g.stroke();
    // Letters along the bottom and numbers at the left, as seen from this side.
    g.fillStyle = INK; g.font = `700 ${Math.max(7, u * 0.27)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) { const at = flip ? n - 1 - i : i; g.fillText(letter(at), mid(i), w + u * 0.13); g.fillText(String(n - at), -u * 0.1, mid(i)); }
  },
  piece(g, code, u) {
    const side = code < 0 ? 1 : 0, [body, high, low] = PLUGS[side], r = u * 0.46;
    disc(g, u * 0.02, u * 0.05, r, '#2a211466');
    const ring = g.createLinearGradient(0, -r, 0, r);
    ring.addColorStop(0, high); ring.addColorStop(1, low);
    disc(g, 0, 0, r, ring);
    disc(g, 0, 0, r * 0.93, body);
    head(g, side, u);
  },
  under(g, at, spot, u) {
    // Three in a line are connected already, and four shine.
    g.lineCap = 'round';
    for (const { side, from, to, long } of lines(at, SIZE)) for (const [color, wide] of [[`${PLUGS[side][3]}55`, long > 3 ? 1.15 : 0], [PLUGS[side][0], 0.5], [PLUGS[side][3], 0.36]] as const) {
      if (!wide) continue;
      g.strokeStyle = color; g.lineWidth = u * wide; g.beginPath(); g.moveTo(...spot(from)); g.lineTo(...spot(to)); g.stroke();
    }
  },
  row(g, spots, u, t, code) {
    // A cable goes from plug to plug, and each animal jumps when it is reached.
    const all = [...spots].sort(([a, b], [c, d]) => a - c || b - d), at = t * (all.length - 1), n = Math.floor(at), [x, y] = all[n], [nx, ny] = all[Math.min(n + 1, all.length - 1)];
    g.lineCap = g.lineJoin = 'round';
    for (const [color, wide] of [['#ffd25799', 1.2], ['#5e1a10', 0.62], ['#e2573a', 0.48], ['#ffb199', 0.1]] as const) {
      g.strokeStyle = color; g.lineWidth = u * wide; g.beginPath(); g.moveTo(...all[0]);
      for (const p of all.slice(1, n + 1)) g.lineTo(...p);
      g.lineTo(x + (nx - x) * (at - n), y + (ny - y) * (at - n)); g.stroke();
    }
    all.forEach(([px, py], i) => {
      const since = Math.min(1, Math.max(0, at - i)), up = i <= at ? Math.sin(since * Math.PI) * 0.35 : 0;
      g.save(); g.translate(px, py - up * u); look.piece(g, code, u * 1.08); g.restore();
    });
  },
};
