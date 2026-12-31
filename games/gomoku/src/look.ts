// What it looks like: the front of a patch panel with a socket at every crossing, and round plugs with a ring of light.
import type { Look } from '../../../shared/board/view';
import { SIZE } from './data';

const PANEL = '#e9dfc7', RIM = '#cdbf9f', LINE = '#8b7d62', INK = '#6a5d45';
/** By side: the plug, its bright and its dark edge, and its light. */
const PLUGS = [['#2b3036', '#5a636d', '#0e1114', '#ffb52e'], ['#fbfaf5', '#ffffff', '#a9a596', '#2f8fe0']] as const;
const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
export const letter = (x: number): string => String.fromCharCode(65 + x);

/** The nine places that help to count, or the middle alone. */
function stars(n: number): [number, number][] {
  const mid = n >> 1, near = n > 12 ? 3 : 2, at = n % 2 ? [near, mid, n - 1 - near] : [near, n - 1 - near];
  return at.flatMap((x) => at.map((y): [number, number] => [x, y])).filter(([x, y]) => n > 14 || (x === mid) === (y === mid));
}
export const look: Look = {
  edge: 0.62, size: 0.88,
  last: '#d9482b', may: '#2a7d6a', pick: '#e0452b', cursor: '#0f766e', danger: '#c62f3b',
  board(g, u, flip) {
    const n = SIZE, e = u * 0.56, w = n * u, mid = (i: number) => (i + 0.5) * u;
    g.fillStyle = RIM; g.beginPath(); g.roundRect(-e, -e, w + e * 2, w + e * 2, u * 0.45); g.fill();
    g.fillStyle = PANEL; g.beginPath(); g.roundRect(-e + u * 0.09, -e + u * 0.09, w + e * 2 - u * 0.18, w + e * 2 - u * 0.18, u * 0.37); g.fill();
    g.strokeStyle = LINE; g.lineWidth = Math.max(1, u * 0.035); g.beginPath();
    for (let i = 0; i < n; i++) { g.moveTo(mid(0), mid(i)); g.lineTo(mid(n - 1), mid(i)); g.moveTo(mid(i), mid(0)); g.lineTo(mid(i), mid(n - 1)); }
    g.stroke();
    // A socket: a dark hole in a ring.
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { disc(g, mid(x), mid(y), u * 0.13, PANEL); disc(g, mid(x), mid(y), u * 0.105, LINE); disc(g, mid(x), mid(y), u * 0.06, '#3c3426'); }
    for (const [x, y] of stars(n)) { disc(g, mid(x), mid(y), u * 0.2, INK); disc(g, mid(x), mid(y), u * 0.12, PANEL); disc(g, mid(x), mid(y), u * 0.07, '#3c3426'); }
    // Letters along the bottom and numbers at the left, as seen from this side.
    g.fillStyle = INK; g.font = `700 ${Math.max(7, u * 0.3)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) { const at = flip ? n - 1 - i : i; g.fillText(letter(at), mid(i), w + u * 0.24); g.fillText(String(n - at), -u * 0.22, mid(i)); }
  },
  piece(g, code, u) {
    const [body, high, low, light] = PLUGS[+(code < 0)], r = u * 0.43;
    disc(g, u * 0.02, u * 0.06, r, '#2a211455');
    const ring = g.createLinearGradient(0, -r, 0, r);
    ring.addColorStop(0, high); ring.addColorStop(1, low);
    disc(g, 0, 0, r, ring);
    disc(g, 0, 0, r * 0.88, body);
    // The light goes around the hole, so that it is no eye.
    g.strokeStyle = light; g.lineWidth = r * 0.17; g.beginPath(); g.arc(0, 0, r * 0.5, 0, 7); g.stroke();
    disc(g, 0, 0, r * 0.14, low);
  },
  row(g, spots, u, t) {
    // A cable goes from plug to plug, and each one lights up when it is reached.
    const all = [...spots].sort(([a, b], [c, d]) => a - c || b - d), at = t * (all.length - 1), n = Math.floor(at), [x, y] = all[n], [nx, ny] = all[Math.min(n + 1, all.length - 1)];
    g.lineCap = g.lineJoin = 'round';
    for (const [color, wide] of [['#5e1a10', 0.3], ['#e2573a', 0.2], ['#ffb199', 0.05]] as const) {
      g.strokeStyle = color; g.lineWidth = u * wide; g.beginPath(); g.moveTo(...all[0]);
      for (const p of all.slice(1, n + 1)) g.lineTo(...p);
      g.lineTo(x + (nx - x) * (at - n), y + (ny - y) * (at - n)); g.stroke();
    }
    for (const [px, py] of all.slice(0, n + 1)) { disc(g, px, py, u * 0.24, '#5e1a10'); disc(g, px, py, u * 0.19, '#ffd257'); disc(g, px, py, u * 0.09, '#fff'); }
  },
};
