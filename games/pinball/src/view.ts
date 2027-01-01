// Draws a table on a flat canvas, seen a little from the front: whatever stands up is drawn a bit higher than where it stands.
// What does not move is drawn once and kept; each frame puts it down and draws the rest on top.
import { but, used } from '../../../shared/content/paint';
import { FONT, picture } from '../../../shared/engine';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { foePic, type PopupKind } from '../../../shared/content/popups';
import { BEAST, FLIP, PULL, R, WIDE, type TableId } from './data';
import { EDGE, table, type P, type Table } from './tables';
import { Sim, aim, moved, tip, where, type Ball } from './sim';
import { hyp } from '../../../shared/content/hyp';

type Ctx = CanvasRenderingContext2D;
/** Each table's own colours: the floor, what is printed on it, the walls from the side and from above, and what shines. */
export interface Paint { floor: string; print: string; side: string; top: string; glow: string; pop: string }
export const PAINT: Record<TableId, Paint> = {
  home: { floor: '#2b6a78', print: '#3a7f8d', side: '#123740', top: '#f2e6c9', glow: '#ffd447', pop: '#e8483f' },
  servers: { floor: '#343d4c', print: '#424d5f', side: '#151a22', top: '#b9c6d6', glow: '#67e08a', pop: '#ff9f45' },
  spam: { floor: '#8a5a35', print: '#9c6b43', side: '#40230f', top: '#f6e3bd', glow: '#ff6b5a', pop: '#3f7be0' },
  firewall: { floor: '#5a2a2c', print: '#6e3536', side: '#260d10', top: '#f0b48a', glow: '#ff9438', pop: '#ffd447' },
  router: { floor: '#3b3a72', print: '#4a4989', side: '#17163a', top: '#c9d2ff', glow: '#5fe3e0', pop: '#ff7ab8' },
  split: { floor: '#4f6b45', print: '#5e7c53', side: '#1e2e1a', top: '#efe9d0', glow: '#ffe07a', pop: '#d8573e' },
  loading: { floor: '#4a5360', print: '#586271', side: '#1c2129', top: '#e6ebf2', glow: '#5ab4ff', pop: '#ffb52e' },
  scroll: { floor: '#7a3f63', print: '#8c4e74', side: '#34142a', top: '#ffdcea', glow: '#ffd447', pop: '#4fc4b0' },
  feed: { floor: '#24524a', print: '#30655b', side: '#0c2621', top: '#d8f0e4', glow: '#ff8fb0', pop: '#ffd447' },
  chat: { floor: '#b56a3c', print: '#c67c4c', side: '#55290f', top: '#fff0d6', glow: '#8ff0a0', pop: '#2f6fd0' },
};
/** Who watches at each table, left and right below the flippers. */
export const HOSTS: Record<TableId, [HeroId, HeroId]> = {
  home: ['badger', 'duck'], servers: ['octopus', 'beaver'], spam: ['raccoon', 'hamster'], firewall: ['turtle', 'rooster'], router: ['otter', 'bat'],
  split: ['panda', 'crab'], loading: ['sloth', 'armadillo'], scroll: ['llama', 'frog'], feed: ['fox', 'owl'], chat: ['flamingo', 'penguin'],
};
const INK = '#0b0f1a';
/** How high walls, balls and tracks are, as they look from here. */
const HIGH = 2.1, UP = 1.1, RAIL = 7;
const SHEET = { w: 58, h: 68 };
const round = (g: Ctx, x: number, y: number, r: number, fill: string): void => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function path(g: Ctx, at: readonly P[], dx = 0, dy = 0): void { g.beginPath(); for (let i = 0; i < at.length; i++) { const q = at[i]; if (i) g.lineTo(q[0] + dx, q[1] + dy); else g.moveTo(q[0] + dx, q[1] + dy); } if (at.length === 1) g.lineTo(at[0][0] + dx + 0.01, at[0][1] + dy); }
function stroke(g: Ctx, at: readonly P[], wide: number, color: string, dx = 0, dy = 0): void { g.lineCap = g.lineJoin = 'round'; g.lineWidth = wide; g.strokeStyle = color; path(g, at, dx, dy); g.stroke(); }
/** Something that stands up: its shadow is drawn before, on the floor. */
function solid(g: Ctx, at: readonly P[], wide: number, side: string, top: string, high = HIGH): void { for (let z = 0; z < high; z += 0.35) stroke(g, at, wide, side, 0, -z); stroke(g, at, wide, top, 0, -high); }
function sheetOf(w: number, h: number, k: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d')!; g.scale(k, k); return [c, g]; }

type Box = [x: number, y: number, w: number, h: number];
function part(g: Ctx, c: HTMLCanvasElement, [x, y, w, h]: Box, ox: number, oy: number): void { if (w && h) g.drawImage(c, x, y, w, h, ox + x, oy + y, w, h); }

/** The floor with everything that only lies or stands there. `k` is how many pixels one length has. */
export function floorOf(t: Table, k: number, team: HTMLImageElement | null = null): HTMLCanvasElement {
  const [c, g] = sheetOf(WIDE, t.h, k), p = PAINT[t.id];
  g.fillStyle = p.side; g.fillRect(0, 0, WIDE, t.h);
  const arch = t.lines[0].at, inside = (): void => { path(g, arch); g.closePath(); };
  g.save(); inside(); g.clip();
  g.fillStyle = p.floor; g.fillRect(0, 0, WIDE, t.h);
  print(g, t, p); art(g, t, p);
  // Light from above falls on the middle.
  for (let y = 60; y < t.h; y += 150) { const l = g.createRadialGradient(46.5, y, 5, 46.5, y, 90); l.addColorStop(0, '#ffffff26'); l.addColorStop(1, '#00000038'); g.fillStyle = l; g.fillRect(0, y === 60 ? 0 : y - 75, WIDE, y + 75 > t.h ? 400 : y === 60 ? 135 : 150); }
  g.fillStyle = '#0003'; g.fillRect(EDGE, 34, 8, t.h);
  // Shadows, all to the same side.
  g.globalAlpha = 0.3;
  for (const l of t.lines) if (l.kind !== 'gate' && !l.deck) stroke(g, l.at, l.r * 2 + 0.4, '#000', 1.3, 1.5);
  for (const q of t.pins) round(g, q.x + 1.2, q.y + 1.3, q.r + 0.1, '#000');
  for (const b of t.bumps) if (!b.turn && !b.deck) round(g, b.x + 1.6, b.y + 1.9, b.r, '#000');
  for (const r of t.rails) stroke(g, r.at, 4.4, '#000', 2.4, 1);
  for (const k of t.decks) { g.fillStyle = '#000'; g.fillRect(k.x0 + 3, k.y0 + 3, k.x1 - k.x0, k.y1 - k.y0 - 8); }
  for (const b of t.beasts) { g.fillStyle = '#000'; g.fillRect(b.x - b.w / 2 + 1, b.y - b.h, b.w + 2, b.h + 1.6); }
  g.globalAlpha = 1;
  // Where moons and moving targets go.
  g.lineWidth = 0.8; g.strokeStyle = p.side; g.lineCap = 'round';
  for (const b of t.bumps) if (b.turn) { g.beginPath(); g.arc(b.turn.x, b.turn.y, b.turn.r, 0, 7); g.stroke(); }
  for (const k of t.targets) if (k.move) stroke(g, [[(k.x1 + k.x2) / 2 - k.move.dx, k.y1 + 0.8], [(k.x1 + k.x2) / 2 + k.move.dx, k.y1 + 0.8]], 1.3, p.side);
  g.restore();
  holes(g, t, p, false);
  for (const r of t.rails) { const [a, b] = r.at, u = Math.atan2(b[1] - a[1], b[0] - a[0]); g.save(); g.translate(a[0], a[1] + 2); g.rotate(u); g.fillStyle = p.glow; for (const x of [-3.4, 0]) { g.beginPath(); g.moveTo(x, -2.4); g.lineTo(x + 2.6, 0); g.lineTo(x, 2.4); g.fill(); } g.restore(); }
  for (const s of t.slings) { g.fillStyle = p.pop; path(g, [s.a, s.b, s.c], 0, -HIGH); g.closePath(); g.fill(); }
  // From the back to the front, so that what is nearer covers what is behind it.
  const all = [...t.lines.filter((l) => l.kind !== 'gate' && !l.deck).map((l) => ({ y: Math.max(...l.at.map((q) => q[1])), at: l.at, r: l.r, top: p.top })), ...t.pins.map((q) => ({ y: q.y, at: [[q.x, q.y]] as P[], r: q.r, top: p.pop }))].sort((a, b) => a.y - b.y);
  for (const w of all) solid(g, w.at, w.r * 2, p.side, w.top);
  for (const s of t.slings) stroke(g, [s.a, s.b], 1, p.glow, 0, -HIGH);
  // Posts with rubber rings where a wall ends or turns, and bolts on the slings.
  for (const l of t.lines.slice(1)) if (l.kind === 'wall' && !l.deck && l.at.length < 9) for (const [x, y] of l.at) if (y < t.h - 12) { round(g, x, y - HIGH, l.r + 0.75, INK); round(g, x, y - HIGH, l.r + 0.45, p.glow); round(g, x, y - HIGH, 0.55, p.side); }
  for (const s of t.slings) { const x = (s.a[0] + s.b[0] + s.c[0]) / 3, y = (s.a[1] + s.b[1] + s.c[1]) / 3 - HIGH; g.fillStyle = p.side; path(g, [s.a, s.b, s.c].map(([a, b]) => [x + (a - x) * 0.62, y + (b - HIGH - y) * 0.62] as P)); g.closePath(); g.fill(); g.fillStyle = p.glow; path(g, [s.a, s.b, s.c].map(([a, b]) => [x + (a - x) * 0.36, y + (b - HIGH - y) * 0.36] as P)); g.closePath(); g.fill(); }
  // The spectators in the two lower corners.
  if (team) HOSTS[t.id].forEach((h, i) => { g.imageSmoothingEnabled = false; const w = 13, x = i ? 68 : 12, y = t.h - 16.5; g.drawImage(team, 0, CAST.indexOf(h) * SHEET.h, SHEET.w, SHEET.h, x, y, w, (w * SHEET.h) / SHEET.w); });
  return c;
}
/** What is printed on the floor: a web page in plain blocks, another one for each table. */
function print(g: Ctx, t: Table, p: Paint): void {
  g.fillStyle = g.strokeStyle = p.print;
  const box = (x: number, y: number, w: number, h: number): void => g.fillRect(x, y, w, h), lines = (x: number, y: number, w: number, n: number): void => { for (let i = 0; i < n; i++) box(x, y + i * 3.2, w * (i === n - 1 ? 0.6 : 1), 1.4); };
  const kind: Record<TableId, () => void> = {
    home() { box(8, 12, 76, 5); box(20, 34, 54, 40); lines(20, 78, 54, 6); box(24, 104, 20, 14); box(49, 104, 20, 14); },
    servers() { for (let y = 14; y < 116; y += 9) { box(26, y, 41, 6); g.fillStyle = p.floor; for (let x = 0; x < 5; x++) box(29 + x * 4, y + 2, 2, 2); g.fillStyle = p.print; } },
    spam() { for (let y = 16; y < 100; y += 14) { g.lineWidth = 1; g.strokeRect(10, y, 73, 10); g.beginPath(); g.moveTo(10, y); g.lineTo(46.5, y + 6); g.lineTo(83, y); g.stroke(); } },
    firewall() { for (let r = 0; r < 20; r++) for (let i = -1; i < 9; i++) box(i * 12 + (r % 2) * 6, 6 + r * 6, 11, 5); },
    router() { g.lineWidth = 1.6; for (const r of [14, 24, 34, 44, 54]) { g.beginPath(); g.arc(46.5, 62, r, 0, 7); g.stroke(); } },
    split() { box(6, 44, 36, 70); box(51, 44, 36, 70); g.fillStyle = p.floor; for (const x of [10, 55]) for (let i = 0; i < 7; i++) box(x, 50 + i * 9, 28 - (i % 3) * 6, 3); },
    loading() { g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.globalAlpha = 0.35 + (i / 12) * 0.65; g.beginPath(); g.moveTo(46.5 + 26 * Math.cos(a), 60 + 26 * Math.sin(a)); g.lineTo(46.5 + 36 * Math.cos(a), 60 + 36 * Math.sin(a)); g.stroke(); } g.globalAlpha = 1; },
    scroll() { for (let y = 14, i = 0; y < t.h - 40; y += 34, i++) { box(10, y, i % 2 ? 24 : 73, 20); if (i % 2) lines(40, y + 2, 43, 5); lines(10, y + 23, 73, 2); } },
    feed() { for (const m of t.magnets) for (const r of [6, 12, 18]) { g.lineWidth = 1.2; g.beginPath(); g.arc(m.x, m.y, r, 0, 7); g.stroke(); } },
    chat() { for (let i = 0; i < 6; i++) { const x = i % 2 ? 40 : 10; g.beginPath(); g.roundRect(x, 16 + i * 17, 43, 12, 4); g.fill(); g.beginPath(); g.moveTo(i % 2 ? x + 38 : x + 5, 26 + i * 17); g.lineTo(i % 2 ? x + 47 : x - 4, 31 + i * 17); g.lineTo(i % 2 ? x + 30 : x + 13, 28 + i * 17); g.fill(); } },
  };
  kind[t.id]();
}
function holes(g: Ctx, t: Table, p: Paint, deck: boolean): void {
  for (const h of t.holes) if (h.beast === undefined && !!h.deck === deck) { round(g, h.x, h.y, h.r + 1.1, p.top); round(g, h.x, h.y, h.r + 0.2, INK); round(g, h.x, h.y + 0.9, h.r - 0.6, '#1d2434'); if (h.tag === 'port') { g.lineWidth = 0.9; g.strokeStyle = p.glow; g.beginPath(); g.arc(h.x, h.y, h.r + 1.1, 0, 7); g.stroke(); } }
}
function rays(g: Ctx, p: Paint, x: number, y: number): void {
  g.save(); g.beginPath(); g.rect(0, y - 80, EDGE, 120); g.clip();
  for (let i = 0; i < 24; i += 2) { const a = (i / 24) * 6.283 + 0.065; g.globalAlpha = 0.13; g.fillStyle = i % 4 ? p.pop : p.glow; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 100 * Math.cos(a), y + 100 * Math.sin(a)); g.lineTo(x + 100 * Math.cos(a + 0.2618), y + 100 * Math.sin(a + 0.2618)); g.fill(); }
  g.restore();
}
/** More print, so that no part of the floor is empty: rays from the task lights, lines like on a circuit board, frames around all that does something. */
function art(g: Ctx, t: Table, p: Paint): void {
  const [x, y] = t.dial ?? [46.5, t.h - 60];
  for (let q = y; q > 40; q -= 120) rays(g, p, x, q);
  // From the task lights to everything that can be hit: bent lines with a dot at each end.
  const spots: [number, number, number][] = [...t.captives.map((k): [number, number, number] => [k.x, k.y, 5]), ...t.discs.map((k): [number, number, number] => [k.x, k.y, k.r + 2.6]), ...t.arms.map((k): [number, number, number] => [k.x, k.y, k.len + 1.6]), ...t.holes.filter((k) => !k.deck && k.beast === undefined).map((k): [number, number, number] => [k.x, k.y, 6.6]), ...t.bumps.filter((k) => !k.deck && !k.turn).map((k): [number, number, number] => [k.x, k.y, k.r + 2.2])];
  for (const [i, [a, b, r]] of spots.entries()) {
    g.globalAlpha = 0.45; if (Math.abs(b - y) < 120) { const at: P[] = Math.abs(a - x) < 4 ? [[a, b], [a, y]] : [[a, b], [a, b + (y - b) * 0.55], [x + (a - x) * 0.25, y]]; stroke(g, at, 0.7, i % 2 ? p.glow : p.pop); }
    g.globalAlpha = 1; round(g, a, b, r, p.side); round(g, a, b, r - 0.8, i % 3 ? p.print : p.floor);
    g.globalAlpha = 0.8; for (let j = 0; j < 12; j++) { const u = (j / 12) * 6.283; round(g, a + (r - 0.1) * Math.cos(u), b + (r - 0.1) * Math.sin(u), 0.55, j % 2 ? p.glow : p.top); }
    g.globalAlpha = 1;
  }
  // Stripes along both sides and the plates in the lower corners.
  for (const s of [3.4, EDGE - 1.6]) for (let q = 44; q < t.h - 72; q += 5) { g.globalAlpha = 0.5; g.fillStyle = (q / 5) % 2 < 1 ? p.pop : p.top; g.fillRect(s - 0.5, q, 1, 3); }
  g.globalAlpha = 1; g.fillStyle = p.side; g.beginPath(); g.moveTo(2, t.h - 20); g.lineTo(10, t.h - 20); g.lineTo(38, t.h - 8); g.lineTo(55, t.h - 8); g.lineTo(83, t.h - 20); g.lineTo(EDGE, t.h - 20); g.lineTo(EDGE, t.h); g.lineTo(2, t.h); g.fill();
  g.fillStyle = p.print; for (const q of [27, 52]) for (let i = 0; i < 3; i++) g.fillRect(q, t.h - 5.6 + i * 2, i === 2 ? 8 : 13, 0.9);
}
/** The raised second floors with their walls. One sees a little of what is below. */
function decksOf(t: Table, k: number): HTMLCanvasElement | null {
  if (!t.decks.length) return null;
  const [c, g] = sheetOf(WIDE, t.h, k), p = PAINT[t.id];
  for (const d of t.decks) {
    const m = (d.x0 + d.x1) / 2, at: P[] = [[m - 5, d.y1 - 1.5], [m - 13, d.y1 - 5], [d.x0, d.y1 - 12], [d.x0, d.y0 + 4], [d.x0 + 4, d.y0], [d.x1 - 4, d.y0], [d.x1, d.y0 + 4], [d.x1, d.y1 - 12], [m + 13, d.y1 - 5], [m + 5, d.y1 - 1.5]];
    for (const [x, y] of [at[2], at[3], at[6], at[7]]) stroke(g, [[x, y], [x, y + 4]], 1.6, p.side);
    path(g, at, 0, 1.6); g.closePath(); g.fillStyle = INK; g.globalAlpha = 0.8; g.fill();
    path(g, at); g.closePath(); g.fillStyle = p.side; g.globalAlpha = 0.86; g.fill(); g.save(); g.clip(); g.globalAlpha = 0.3; g.fillStyle = p.pop;
    for (let i = -6; i < 12; i++) { g.beginPath(); g.moveTo(d.x0 + i * 8, d.y1); g.lineTo(d.x0 + i * 8 + 4, d.y1); g.lineTo(d.x0 + i * 8 + 34, d.y0); g.lineTo(d.x0 + i * 8 + 30, d.y0); g.fill(); }
    g.restore(); g.globalAlpha = 1; path(g, at); g.closePath(); g.lineWidth = 0.6; g.strokeStyle = p.glow; g.stroke();
  }
  holes(g, t, p, true);
  for (const l of t.lines) if (l.deck) { solid(g, l.at, l.r * 2, INK, p.top, 1.6); for (const [x, y] of l.at) round(g, x, y - 1.6, 0.5, p.pop); }
  return c;
}
/** The raised tracks, which go over everything on the floor. */
function railsOf(t: Table, k: number): HTMLCanvasElement | null {
  if (!t.rails.length) return null;
  const [c, g] = sheetOf(WIDE, t.h, k), p = PAINT[t.id];
  for (const r of t.rails) {
    const at = lifted(r.at, r.way, r.long);
    for (let i = 0; i < at.length; i += 6) { const q = at[i], f = r.at[i]; stroke(g, [[f[0] + 3, f[1]], [q[0] + 3, q[1]]], 0.7, p.side); }
    // Two rails of wire with hoops, so that one still sees what is below.
    const edge = (side: number): P[] => at.map((q, i) => { const a = at[Math.max(0, i - 1)], b = at[Math.min(at.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - ((b[1] - a[1]) / l) * side, q[1] + ((b[0] - a[0]) / l) * side]; }), l = edge(-2.3), q = edge(2.3);
    g.globalAlpha = 0.28; stroke(g, at, 4.6, p.side); g.globalAlpha = 1;
    for (let i = 0, last = -9; i < at.length; i++) if (r.way[i] - last > 5) { last = r.way[i]; stroke(g, [l[i], q[i]], 0.9, INK); stroke(g, [l[i], q[i]], 0.5, p.top); }
    for (const w of [l, q]) { stroke(g, w, 1.5, INK); stroke(g, w, 0.9, p.top); stroke(g, w, 0.3, '#fff', -0.15, -0.15); }
  }
  return c;
}
/** It comes up from the floor, stays up and comes down again. */
const liftAt = (at: number, long: number): number => RAIL * Math.max(0, Math.min(1, at / 14, (long - at) / 14));
const lifted = (at: P[], way: number[], long: number): P[] => at.map(([x, y], i) => [x, y - liftAt(way[i], long)]);

/** The beast, dot by dot as fine as the characters: a browser window with a jaw. Three looks: shut, hurt, open. */
const beasts = new Map<string, HTMLCanvasElement>();
function beastPic(p: Paint, w: number, h: number, look: 0 | 1 | 2): HTMLCanvasElement {
  const key = [p.floor, w, h, look].join(), had = beasts.get(key); if (had) return had;
  const W = Math.round((w + 3) * GRAIN), H = Math.round((h + 9) * GRAIN), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, box = (x: number, y: number, a: number, b: number, color: string): void => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b)); };
  const skin = look === 1 ? '#ffffff' : p.pop, dark = p.side, top = 12, jaw = look === 2 ? 12 : 0, deep = H - 14;
  // Horns, the window and its bar.
  for (const s of [0, 1]) for (let i = 0; i < 6; i++) { const a = 12 - i * 2, x = s ? W - 8 - a + i : 8 - i; box(x - 1, top - i * 2 - 2, a + 2, 3, INK); box(x, top - i * 2 - 1, a, 2, p.top); }
  box(2, top, W - 4, H - top - 2, INK); box(3, top + 1, W - 6, H - top - 4, skin); box(3, top + 1, W - 6, 2, '#ffffff'); box(3, H - 6, W - 6, 3, dark);
  box(4, top + 4, W - 8, 8, dark); for (let i = 0; i < 3; i++) box(7 + i * 6, top + 6, 4, 4, [p.glow, p.top, '#ffffff'][i]); box(W - 13, top + 6, 6, 4, '#e8483f');
  // Eyes that look down, with brows.
  for (const s of [0, 1]) { const x = s ? W * 0.72 - 7 : W * 0.28 - 7, y = top + 16; box(x - 1, y - 1, 16, 14, INK); box(x, y, 14, 12, '#ffffff'); box(x + 5, y + (look === 1 ? 2 : 5), 6, 7, INK); box(x + 6, y + (look === 1 ? 3 : 6), 2, 2, '#ffffff'); for (let i = 0; i < 5; i++) box(s ? x + 12 - i * 3 : x + i * 3, y - 4 + i, 4, 3, INK); }
  // The mouth: a row of teeth, or wide open with the throat behind.
  const m = deep - 10 - jaw; box(6, m, W - 12, H - m - 5, INK); if (jaw) { box(8, m + 5, W - 16, H - m - 12, '#5a1020'); box(W / 2 - 10, H - 13, 20, 6, '#ff7a8a'); }
  for (let x = 8, i = 0; x < W - 12; x += 8, i++) { box(x, m + 1, 6, 5, '#ffffff'); box(x + 1, m + 6, 4, 2, '#ffffff'); if (!jaw) { box(x + 4, H - 14, 5, 5, '#ffffff'); box(x + 5, H - 16, 3, 2, '#ffffff'); } }
  beasts.set(key, c); return c;
}
/** Dots to one length in the pictures of the characters. */
const GRAIN = SHEET.w / 13;
interface Bit { x: number; y: number; vx: number; vy: number; t: number; color: string }
const blink = (now: number): boolean => Math.sin(now * 12) > 0;
interface Say { x: number; y: number; text: string; t: number; big: boolean }
export class View {
  private g: Ctx; private floor: HTMLCanvasElement | null = null; private rails: HTMLCanvasElement | null = null; private decks: HTMLCanvasElement | null = null; private made = '';
  /** Where these two have something. The rest of them is empty. */
  private railsAt: Box = [0, 0, 0, 0]; private decksAt: Box = [0, 0, 0, 0];
  /** Pixels of the page to one length, where the table begins, and how far down the picture is. */
  k = 3; left = 0; top = 0; cam = 0; /** Shows all of a table, however small. */ whole = false;
  /** When something big happened last. */ private big = -9;
  private bits: Bit[] = []; private says: Say[] = []; private hits = new Map<string, number>(); private shake = 0; private now = 0; private trail: P[] = [];
  private still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** What of the window is free for the table. */
  room = { left: 0, top: 0, right: 0, bottom: 0 };
  constructor(private c: HTMLCanvasElement, private team: HTMLImageElement) { this.g = c.getContext('2d')!; }
  reset(): void { this.bits = []; this.says = []; this.hits.clear(); this.trail = []; this.shake = 0; this.cam = 0; }

  /** Whether not all of it can be seen at once. */
  follows(t: Table): boolean { return t.h * this.k > innerHeight - this.room.top - this.room.bottom + 1; }
  fit(t: Table): void {
    const d = picture.scale(), w = innerWidth, h = innerHeight, r = this.room;
    if (this.c.width !== Math.round(w * d) || this.c.height !== Math.round(h * d)) { this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); }
    const across = (w - r.left - r.right) / WIDE, high = h - r.top - r.bottom, all = Math.min(across, high / t.h);
    // Where it would get too small to see the ball well, the picture goes along with the ball.
    this.k = this.whole ? all : Math.min(across, Math.max(all, Math.min(high / 112, 2.6), t.h > 260 ? high / 205 : 0));
    this.left = r.left + (w - r.left - r.right - WIDE * this.k) / 2;
    this.top = r.top + Math.max(0, (high - t.h * this.k) / 2);
    const key = [t.id, this.k * d].join();
    if (key !== this.made) { this.made = key; this.floor = floorOf(t, this.k * d, this.team); this.rails = railsOf(t, this.k * d); this.decks = decksOf(t, this.k * d); if (this.rails) this.railsAt = used(this.rails); if (this.decks) this.decksAt = used(this.decks); }
  }
  /** Where a place of the table is in the window. */
  spot(x: number, y: number): P { return [this.left + x * this.k, this.top + (y - this.cam) * this.k]; }

  events(sim: Sim, words: { task: string; clear: string; tilt: string; saved: string; multi: string }): void {
    const p = PAINT[sim.s.table];
    for (const e of sim.events) {
      if (e.e === 'hit') {
        this.hits.set(e.tag + e.id, this.now);
        if (e.worth >= 1000) this.big = this.now;
        if (e.worth >= 400 && e.tag !== 'peg') this.say(e.x, e.y - 4, e.tag === 'multi' ? words.multi : e.tag === 'jackpot' ? `★ ${e.worth.toLocaleString('en')}` : `+${e.worth.toLocaleString('en')}`, e.tag === 'multi' || e.tag === 'jackpot');
        if (e.tag !== 'peg' && e.tag !== 'spin' && e.tag !== 'magnet' && e.tag !== 'disc') this.burst(e.x, e.y, e.tag === 'brick' || e.tag === 'wall' ? p.top : p.glow, e.tag === 'bump' || e.tag === 'core' ? 6 : e.worth >= 1000 ? 12 : 4);
      } else if (e.e === 'task') this.say(46.5, this.cam + 11, words.task, true);
      else if (e.e === 'clear') { this.say(46.5, this.cam + 19, words.clear, true); for (let i = 0; i < 5; i++) this.burst(15 + i * 15, this.cam + 50 + (i % 2) * 20, i % 2 ? p.glow : p.pop, 10); }
      else if (e.e === 'tilt') { this.say(46.5, this.cam + 27, words.tilt, true); this.shake = 0.5; }
      else if (e.e === 'saved') this.say(46.5, sim.t.h - 48, words.saved, true);
      else if (e.e === 'push') this.shake = 0.22;
    }
  }
  private say(x: number, y: number, text: string, big = false): void { this.says = this.says.filter((s) => !big || !s.big || Math.abs(s.y - y) > 8 || (s.t = Math.max(s.t, 1.1), false)); this.says.push({ x: Math.max(12, Math.min(80, x)), y, text, t: 0, big }); if (this.says.length > 8) this.says.shift(); }
  private burst(x: number, y: number, color: string, n: number): void { if (this.still) return; for (let i = 0; i < n && this.bits.length < 90; i++) { const a = Math.random() * 6.283, v = 20 + Math.random() * 45; this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, color }); } }
  /** From 1 right after a hit down to 0. */
  private fresh(key: string, secs = 0.18): number { const t = this.hits.get(key); return t === undefined ? 0 : Math.max(0, 1 - (this.now - t) / secs); }

  draw(sim: Sim, dt: number, between: number): void {
    const { g, k } = this, { s, t } = sim, p = PAINT[t.id], d = this.c.width / innerWidth, high = (innerHeight - this.room.top - this.room.bottom) / k;
    this.now += dt;
    const at = (b: Ball): P => [b.ox + (b.x - b.ox) * between, b.oy + (b.y - b.oy) * between];
    if (this.follows(t)) {
      // The lowest ball is the one that needs help.
      const low = s.balls.filter((b) => b.x < EDGE || b.y < 60).map((b) => b.y), want = Math.max(0, Math.min(t.h - high, (low.length ? Math.max(...low) : t.h) - high * 0.52));
      this.cam += (want - this.cam) * Math.min(1, dt * (Math.abs(want - this.cam) > high * 0.4 ? 9 : 6));
    } else this.cam = 0;
    this.shake = Math.max(0, this.shake - dt);
    const sx = this.still ? 0 : Math.sin(this.now * 70) * this.shake * 5, sy = this.still ? 0 : -this.shake * 6;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = p.side;
    const ox = Math.round((this.left + sx) * d), oy = Math.round((this.top - this.cam * k + sy) * d), y0 = Math.max(oy, this.room.top * d), y1 = Math.min(oy + t.h * k * d, (innerHeight - this.room.bottom) * d);
    // The floor covers the rest.
    but(g, 0, 0, this.c.width, this.c.height, ox, y0, WIDE * k * d, y1 - y0);
    g.save();
    g.beginPath(); g.rect((this.left - k) * d, this.room.top * d, (WIDE + 2) * k * d, (innerHeight - this.room.top - this.room.bottom) * d); g.clip();
    if (this.floor) g.drawImage(this.floor, ox, oy);
    g.setTransform(k * d, 0, 0, k * d, ox, oy);
    this.lying(sim, p);
    const shown = s.balls.filter((b) => b.hole < 0);
    for (const b of shown) { const [x, y] = at(b); g.globalAlpha = 0.35; const l = b.rail >= 0 ? 2.5 : 0; round(g, x + 1 + l, y + 1.2 + l, R, '#000'); g.globalAlpha = 1; }
    this.standing(sim, p, false);
    for (const b of shown) if (b.rail < 0 && !b.deck) this.ball(...at(b), p);
    if (this.decks) {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); part(g, this.decks, this.decksAt, ox, oy); g.restore();
      // A ball below the deck shines through.
      g.globalAlpha = 0.4; for (const b of shown) if (b.rail < 0 && !b.deck) { const [x, y] = at(b); if (t.decks.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 - 3)) round(g, x, y - UP, R, p.top); } g.globalAlpha = 1;
      this.standing(sim, p, true);
      for (const b of shown) if (b.rail < 0 && b.deck) this.ball(...at(b), p);
    }
    if (this.rails) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); part(g, this.rails, this.railsAt, ox, oy); g.restore(); }
    for (const b of shown) if (b.rail >= 0) { const [x, y] = at(b); this.ball(x, y - liftAt(b.at, t.rails[b.rail].long), p); }
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 60 * dt; g.globalAlpha = Math.max(0, 1 - b.t / 0.45); g.fillStyle = b.color; g.fillRect(b.x - 0.6, b.y - 0.6, 1.2, 1.2); }
    this.bits = this.bits.filter((b) => b.t < 0.45);
    g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const q of this.says) {
      q.t += dt; const last = q.big ? 1.6 : 0.8;
      g.globalAlpha = Math.max(0, Math.min(1, (last - q.t) * 4));
      let px = q.big ? 6.6 : 4.4; do g.font = `900 ${px}px ${FONT}`; while (q.big && g.measureText(q.text).width > 80 && (px -= 0.5) > 4);
      const y = q.y - (this.still ? 0 : q.t * (q.big ? 3 : 8)), x = q.big ? 46.5 : q.x; g.lineWidth = q.big ? 2 : 1.2; g.strokeStyle = INK; g.strokeText(q.text, x, y); g.fillStyle = q.big ? '#fff' : p.glow; g.fillText(q.text, x, y);
    }
    this.says = this.says.filter((q) => q.t < (q.big ? 1.6 : 0.8));
    g.restore(); g.globalAlpha = 1;
  }
  /** A small picture of a table, for choosing one. */
  card(id: TableId, c: HTMLCanvasElement, w: number, h: number): void {
    const t = table(id), d = picture.scale(), k = Math.min(w / WIDE, h / t.h) * d, g = c.getContext('2d')!, was = this.g, sim = new Sim(1, id);
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    const x = (c.width - WIDE * k) / 2;
    g.fillStyle = PAINT[id].side; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(floorOf(t, k, this.team), x, 0); g.setTransform(k, 0, 0, k, x, 0);
    this.g = g; this.hits.clear(); this.lying(sim, PAINT[id]); this.standing(sim, PAINT[id], false); const q = decksOf(t, k); if (q) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(q, x, 0); g.setTransform(k, 0, 0, k, x, 0); this.standing(sim, PAINT[id], true); } this.g = was;
    const r = railsOf(t, k); if (r) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(r, x, 0); }
  }
  /** Lights, magnets, and the plunger. */
  private lying(sim: Sim, p: Paint): void {
    const { g } = this, { s, t } = sim, flash = this.still || Math.sin(this.now * 7) > -0.2;
    // Little bulbs along the walls. They run round when something big happens.
    const arch = t.lines[0].at, party = this.now - this.big < 1.6;
    for (let i = 2; i < arch.length - 2; i += 2) { const [x, y] = arch[i], u = Math.atan2(40 - y, 50 - x), on = party ? (i / 2 + Math.floor(this.now * 14)) % 3 === 0 : (i / 2 + Math.floor(this.now * 1.5)) % 4 === 0; round(g, x + Math.cos(u) * 2.6, y + Math.sin(u) * 2.6, 0.75, on ? p.glow : p.side); }
    // Two domes on each side that flash.
    for (const [i, y] of [48, 100, 152].entries()) for (const s of [0, 1]) { const x = s ? EDGE - 1.4 : 3.4, on = party && (Math.floor(this.now * 10) + i + s) % 2 === 0; if (on) { g.globalAlpha = 0.25; round(g, x, y, 7, s ? p.pop : p.glow); g.globalAlpha = 1; } round(g, x, y, 1.9, INK); round(g, x, y, 1.5, on ? '#fff' : s ? p.pop : p.glow); round(g, x - 0.4, y - 0.5, 0.5, '#fff'); }
    for (const k of t.belts) {
      const across = k.ux !== 0, long = across ? k.w : k.h, wide = across ? k.h : k.w, way = sim.flow * (k.ux + k.uy), move = this.still ? 0 : this.now * way * 9;
      g.save(); g.translate(across ? k.x : k.x + k.w, k.y); if (!across) g.rotate(Math.PI / 2); g.beginPath(); g.rect(0, 0, long, wide); g.fillStyle = p.side; g.fill(); g.clip();
      for (let q = -8 + (((move % 5) + 5) % 5); q < long + 5; q += 5) { g.globalAlpha = 0.85; g.fillStyle = p.print; g.beginPath(); const e = 2 * way; g.moveTo(q, 0.6); g.lineTo(q + e, wide / 2); g.lineTo(q, wide - 0.6); g.lineTo(q + 1.8, wide - 0.6); g.lineTo(q + 1.8 + e, wide / 2); g.lineTo(q + 1.8, 0.6); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = p.glow; g.fillRect(0, 0, long, 0.5); g.fillRect(0, wide - 0.5, long, 0.5); g.restore();
    }
    for (let i = 0, k = t.discs[0]; i < t.discs.length; k = t.discs[++i]) {
      const w = sim.whirl(i), a = this.still ? 0 : this.now * w * 4;
      round(g, k.x, k.y, k.r + 0.9, p.side); round(g, k.x, k.y, k.r, p.print); g.fillStyle = p.glow; g.globalAlpha = 0.75;
      for (let j = 0; j < 6; j += 2) { g.beginPath(); g.moveTo(k.x, k.y); g.arc(k.x, k.y, k.r - 0.6, a + (j * Math.PI) / 3, a + ((j + 1) * Math.PI) / 3); g.fill(); }
      g.globalAlpha = 1; round(g, k.x, k.y, 2, p.side); round(g, k.x, k.y, 1.2, p.top);
    }
    for (let i = 0, k = t.arrows[0]; i < t.arrows.length; k = t.arrows[++i]) {
      const on = i === s.arrow && flash; g.save(); g.translate(k.x, k.y); g.rotate(k.dir);
      const shape = (r: number, color: string): void => { g.fillStyle = color; g.beginPath(); g.moveTo(4 + r, 0); g.lineTo(-0.6, -3 - r); g.lineTo(-0.6, -1.3 - r * 0.6); g.lineTo(-4 - r * 0.6, -1.3 - r * 0.6); g.lineTo(-4 - r * 0.6, 1.3 + r * 0.6); g.lineTo(-0.6, 1.3 + r * 0.6); g.lineTo(-0.6, 3 + r); g.fill(); };
      if (on) { g.globalAlpha = 0.3; shape(2, p.glow); g.globalAlpha = 1; } shape(0.8, p.side); shape(0, on ? p.glow : p.print);
      // Three small lights that run towards it.
      for (let j = 0; j < 3; j++) { const x = -7.4 - j * 3; round(g, x, 0, 1.2, p.side); round(g, x, 0, 0.85, i === s.arrow && (this.still || Math.floor(this.now * 8) % 3 === 2 - j) ? p.pop : p.print); }
      g.restore();
    }
    // How far the three tasks are: a third of the ring each.
    if (t.dial) {
      const [x, y] = t.dial; round(g, x, y, 11.6, p.side);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const a = -Math.PI / 2 + ((i * 6 + j + 0.5 + i * 0.001) / 18) * 2 * Math.PI, on = s.done[i] / sim.need(i) >= (j + 1) / 6 - 1e-6; round(g, x + 9.2 * Math.cos(a), y + 9.2 * Math.sin(a), 1.25, on ? [p.glow, p.pop, p.top][i] : p.print); }
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + ((i * 6 + 3) / 18) * 2 * Math.PI, ok = s.done[i] >= sim.need(i); round(g, x + 4.1 * Math.cos(a), y + 4.1 * Math.sin(a), 2.6, ok ? [p.glow, p.pop, p.top][i] : p.floor); round(g, x + 4.1 * Math.cos(a), y + 4.1 * Math.sin(a), 1.2, ok ? INK : [p.glow, p.pop, p.top][i]); }
    }
    for (const [x, y] of t.posts) { round(g, x, y, 2.1, p.side); if (!s.post) round(g, x, y, 1.3, p.print); }
    if (t.kicks) for (const i of [0, 1]) { const x = i ? 87 : 6, y = t.h - 7, on = s.kick[i], hit = this.fresh(`kick${i}`, 0.3); g.fillStyle = p.side; g.fillRect(x - 3.2, y - 1 - hit * 9, 6.4, 8 + hit * 9); g.fillStyle = on ? p.glow : p.print; g.fillRect(x - 2.6, y - 1.6 - hit * 9, 5.2, 2.2); for (let j = 0; j < 3; j++) stroke(g, [[x - 1.8, y + 2 + j * 1.6], [x + 1.8, y + 2.7 + j * 1.6]], 0.5, '#cfd6e2'); }
    for (let i = 0, k = t.captives[0]; i < t.captives.length; k = t.captives[++i]) { const on = this.fresh(`captive${i}`, 0.4), x = k.x + k.ux * (k.long + R + 0.6), y = k.y + k.uy * (k.long + R + 0.6); stroke(g, [[k.x, k.y], [x, y]], 5.6, p.side); round(g, x, y, 1.9, on ? '#fff' : p.pop); }
    for (let i = 0, m = t.magnets[0]; i < t.magnets.length; m = t.magnets[++i]) {
      const on = sim.magnetOn(i), u = ((s.tick / 60 / PULL.every + m.from) % 1) * PULL.every;
      g.globalAlpha = on ? 0.55 : u > PULL.every - 0.7 ? 0.3 : 0; g.strokeStyle = p.glow; g.lineWidth = 1.3;
      for (let j = 0; j < 3; j++) { const r = on ? m.r * (1 - ((this.now * 1.4 + j / 3) % 1)) : m.r; g.beginPath(); g.arc(m.x, m.y, Math.max(1, r), 0, 7); g.stroke(); }
      g.globalAlpha = 1;
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0, l = t.lamps[0]; i < t.lamps.length; l = t.lamps[++i]) {
      const on = s.lit[i]; round(g, l.x, l.y, 3.3, p.side); round(g, l.x, l.y, 2.7, on ? p.glow : p.print);
      g.font = `900 3.8px ${FONT}`; g.fillStyle = on ? INK : p.top; g.fillText(l.text, l.x, l.y + 0.2);
    }
    if (s.locked) for (const h of t.holes) if (h.lock) for (let i = 0; i < s.locked; i++) this.ball(h.x - 2.6 + i * 5.2, h.y - 11, p);
    const [x, y] = t.lane, low = y + s.pull * 5 + 4.4; stroke(g, [[x, low + 1], [x, t.h - 1]], 1.4, p.top); g.fillStyle = p.pop; g.fillRect(x - 2.6, low, 5.2, 1.8);
    for (let i = 0; i < 4; i++) { const q = low + 2.6 + (i * (t.h - low - 4)) / 4; stroke(g, [[x - 2, q], [x + 2, q + 1]], 0.6, '#cfd6e2'); }
    if (s.pull) { g.fillStyle = INK; g.fillRect(x + 2.4, y - 40, 1.6, 36); g.fillStyle = p.glow; g.fillRect(x + 2.4, y - 4 - 36 * s.pull, 1.6, 36 * s.pull); }
  }
  private standing(sim: Sim, p: Paint, deck: boolean): void {
    const { g } = this, { s, t } = sim;
    if (!deck) this.moving(sim, p);
    if (!deck) for (let i = 0, k = t.captives[0]; i < t.captives.length; k = t.captives[++i]) { const c = s.cage[i]; this.ball(k.x + k.ux * c.at, k.y + k.uy * c.at, p); }
    for (let i = 0, k = t.targets[0]; i < t.targets.length; k = t.targets[++i]) {
      if (!!k.deck !== deck) continue;
      if (k.move) {
        const [dx, dy] = moved(k, sim.secs), hit = this.fresh(`mover${i}`), at: P[] = [[k.x1 + dx, k.y1 + dy], [k.x2 + dx, k.y2 + dy]], q = foePic('popup', hit ? 1 : 0), w = 9, h = (w * q.h) / q.w;
        solid(g, at, 2.6, p.side, hit ? '#fff' : p.glow, 2.4); g.imageSmoothingEnabled = false; g.drawImage(q.img, (at[0][0] + at[1][0]) / 2 - w / 2, at[0][1] - h - 0.6, w, h); g.imageSmoothingEnabled = true; continue;
      }
      if (s.hp[i] <= 0) { stroke(g, [[k.x1, k.y1], [k.x2, k.y2]], 1.4, p.side); continue; }
      const hit = this.fresh(`target${i}`), at: P[] = [[k.x1, k.y1], [k.x2, k.y2]];
      if (k.brick) { const w = k.x2 - k.x1 + 3.6, x = k.x1 - 1.8, y = k.y1 - 2; g.fillStyle = p.side; g.fillRect(x, y - HIGH, w, 4 + HIGH); g.fillStyle = s.hp[i] > 1 ? p.top : p.glow; g.fillRect(x, y - HIGH, w, 4); g.fillStyle = '#fff6'; g.fillRect(x, y - HIGH, w, 0.8); } else solid(g, at, 2.2, p.side, hit ? '#fff' : k.stand ? p.pop : p.glow, 3);
    }
    if (!deck) for (let i = 0, k = t.spins[0]; i < t.spins.length; k = t.spins[++i]) {
      const a = s.spin[i] * 5, h = k.x1 === k.x2;
      if (h) { stroke(g, [[k.x1, k.y1], [k.x2, k.y2]], 0.6, p.top); stroke(g, [[k.x1 - Math.sin(a) * 2, k.y1 + 3], [k.x1 - Math.sin(a) * 2, k.y2 - 3]], 1.2, p.glow); } else { const q = Math.abs(Math.cos(a)) * 5 + 0.7; stroke(g, [[k.x1, k.y1 - 2], [k.x2, k.y2 - 2]], 0.6, p.top); g.fillStyle = Math.cos(a) > 0 ? p.glow : p.pop; g.fillRect(k.x1 + 1.4, k.y1 - 2 - q / 2, k.x2 - k.x1 - 2.8, q); }
    }
    if (!deck) for (let i = 0, k = t.rings[0]; i < t.rings.length; k = t.rings[++i]) {
      const each = 6.2832 / k.gaps; g.lineCap = 'round';
      for (const [z, c] of [[0, p.side], [0.7, p.side], [1.4, p.side], [HIGH, p.glow]] as [number, string][]) for (let j = 0; j < k.gaps; j++) { g.lineWidth = 1.9; g.strokeStyle = c; g.beginPath(); g.arc(k.x, k.y - z, k.r, s.turn[i] + j * each + k.wide, s.turn[i] + (j + 1) * each); g.stroke(); }
    }
    for (let i = 0, k = t.bumps[0]; i < t.bumps.length; k = t.bumps[++i]) {
      if (!!k.deck !== deck) continue;
      const [bx, by] = where(k, sim.secs), b = { ...k, x: bx, y: by }, hit = this.fresh(b.tag + i), r = b.r * (1 + hit * 0.12);
      if (b.turn) { g.globalAlpha = 0.3; round(g, b.x + 1.2, b.y + 1.4, b.r, '#000'); g.globalAlpha = 1; }
      for (let z = 0; z < HIGH; z += 0.5) round(g, b.x, b.y - z, r, p.side);
      round(g, b.x, b.y - HIGH, r, hit ? '#fff' : p.top); round(g, b.x, b.y - HIGH, r * 0.8, hit ? p.glow : p.pop);
      const q = foePic(b.pic as PopupKind, hit ? 1 : 0), w = Math.min(r * 1.75, (r * 1.5 * q.w) / q.h), h = (w * q.h) / q.w; g.imageSmoothingEnabled = false; g.drawImage(q.img, b.x - w / 2, b.y - HIGH - h * 0.56, w, h); g.imageSmoothingEnabled = true;
    }
    if (!deck) for (let i = 0, k = t.slings[0]; i < t.slings.length; k = t.slings[++i]) { const hit = this.fresh(`sling${i}`); if (hit) { const mx = (k.a[0] + k.b[0]) / 2 + (k.a[0] < 46 ? 1.6 : -1.6) * hit, my = (k.a[1] + k.b[1]) / 2 - 1.2 * hit; stroke(g, [k.a, [mx, my], k.b], 1.4, '#fff', 0, -HIGH); } }
    for (let i = 0, f = t.flips[0]; i < t.flips.length; f = t.flips[++i]) {
      if (!!f.deck !== deck) continue;
      const a = s.angle[i], [x, y] = tip(f, a), shape = (dy: number, grow: number, color: string): void => {
        const u = Math.atan2(y - f.y, x - f.x), r1 = 2.1 + grow, r2 = 1.5 + grow; g.fillStyle = color; g.beginPath(); g.arc(f.x, f.y + dy, r1, u + 1.6, u - 1.6); g.arc(x, y + dy, r2, u - 1.6, u + 1.6); g.closePath(); g.fill();
      };
      g.globalAlpha = 0.3; g.save(); g.translate(1.2, 1.4); shape(0, 0, '#000'); g.restore(); g.globalAlpha = 1;
      for (let z = 0; z < HIGH; z += 0.5) shape(-z, 0, p.side); shape(-HIGH, 0, '#fff'); shape(-HIGH, -0.55, s.tilt ? '#8a8f99' : a < FLIP.rest - 0.1 ? p.glow : p.pop); round(g, f.x, f.y - HIGH, 0.8, '#fff');
    }
    if (deck) return;
    for (let i = 0, k = t.beasts[0]; i < t.beasts.length; k = t.beasts[++i]) {
      const q = s.beast[i], hit = this.fresh(`beast${i}`, 0.25), pic = beastPic(p, k.w, k.h, q.open ? 2 : hit ? 1 : 0), w = pic.width / GRAIN, h = pic.height / GRAIN, eats = s.balls.some((b) => b.hole >= 0 && t.holes[b.hole].beast === i);
      const jig = this.still ? 0 : eats ? Math.sin(this.now * 26) * 0.7 : hit * Math.sin(this.now * 60) * 0.8;
      g.imageSmoothingEnabled = false; g.drawImage(pic, k.x - w / 2 + jig, k.y - h + 1.4 - (eats ? Math.abs(jig) : 0), w, h); g.imageSmoothingEnabled = true;
      // How many more hits it takes.
      for (let j = 0; j < BEAST.hits; j++) round(g, k.x + (j - (BEAST.hits - 1) / 2) * 3.4, k.y + 3.4, 1, q.open || j >= q.hp ? p.glow : p.side);
    }
    for (let i = 0, h = t.holes[0]; i < t.holes.length; h = t.holes[++i]) if (h.gun) {
      const a = aim(h.gun, sim.secs), full = s.balls.some((b) => b.hole === i), kick = this.fresh(`cannon${i}`, 0.25) * 2, x = h.x - Math.cos(a) * kick, y = h.y - Math.sin(a) * kick, end: P = [x + Math.cos(a) * 8, y + Math.sin(a) * 8];
      if (full && !this.still) { g.setLineDash([1.6, 2.6]); g.globalAlpha = 0.8; stroke(g, [end, [x + Math.cos(a) * 34, y + Math.sin(a) * 34]], 0.8, p.glow, 0, -HIGH); g.globalAlpha = 1; g.setLineDash([]); }
      for (let z = 0; z < HIGH; z += 0.5) round(g, h.x, h.y - z, 4.4, p.side); round(g, h.x, h.y - HIGH, 4.4, p.top); round(g, h.x, h.y - HIGH, 3.4, p.floor);
      stroke(g, [[x, y], end], 5.6, INK, 0, -HIGH); stroke(g, [[x, y], end], 4.4, full ? p.glow : p.pop, 0, -HIGH); stroke(g, [end, [end[0] + 0.01, end[1]]], 3.4, INK, 0, -HIGH); round(g, h.x, h.y - HIGH, 1.5, p.top);
    }
    if (s.post) for (const [x, y] of t.posts) { const end = s.post < 3 && !blink(this.now); solid(g, [[x, y]], 3.2, p.side, end ? p.top : p.glow, 4); }
    // Which of two tracks is open.
    for (const r of t.rails) if (r.fork === s.fork) { const q = r.at[Math.min(r.at.length - 1, r.at.findIndex((_, i) => r.way[i] > r.long * 0.5))]; g.globalAlpha = blink(this.now) ? 1 : 0.5; round(g, q[0], q[1] - RAIL, 1.5, p.glow); g.globalAlpha = 1; }
    for (const l of t.lines) if (l.kind === 'gate') stroke(g, l.at, 0.9, p.glow, 0, -1);
  }
  /** Doors and paddles. */
  private moving(sim: Sim, p: Paint): void {
    const { g } = this, { t } = sim;
    for (let i = 0, k = t.doors[0]; i < t.doors.length; k = t.doors[++i]) {
      const u = (sim.secs / k.secs + k.from) % 1, on = sim.shut(i), soon = !on && u > 1 - 0.7 / k.secs, a: P = [k.x1, k.y1], b: P = [k.x2, k.y2];
      stroke(g, [a, b], 1.5, p.side); if (on) solid(g, [a, b], 1.8, p.side, p.pop, HIGH);
      if (on) { g.setLineDash([1.6, 2]); stroke(g, [a, b], 0.7, '#fff', 0, -HIGH); g.setLineDash([]); }
      for (const [x, y] of [a, b]) { round(g, x, y - 0.8, 1.7, p.side); round(g, x, y - 1.2, 1.2, on || soon ? '#ff5148' : '#6fe08a'); }
    }
    for (let i = 0, k = t.arms[0]; i < t.arms.length; k = t.arms[++i]) {
      const a = sim.turned(i), hit = this.fresh(`arm${i}`);
      for (let n = 0; n < k.n; n++) {
        const u = a + (n * Math.PI) / k.n, dx = Math.cos(u) * k.len, dy = Math.sin(u) * k.len, at: P[] = [[k.x - dx, k.y - dy], [k.x + dx, k.y + dy]];
        stroke(g, at, 2.2, '#0005', 1.2, 1.4); solid(g, at, 2.2, p.side, hit ? '#fff' : p.glow, HIGH); for (const e of [-1, 1]) round(g, k.x + dx * e, k.y + dy * e - HIGH, 1.5, p.pop);
      }
      round(g, k.x, k.y - HIGH, 2.3, INK); round(g, k.x, k.y - HIGH, 1.7, p.top); round(g, k.x, k.y - HIGH, 0.7, p.pop);
    }
  }
  private ball(x: number, y: number, p: Paint): void {
    const { g } = this; y -= UP;
    round(g, x, y, R + 0.25, INK); round(g, x, y, R, '#7d8798'); round(g, x - 0.25, y - 0.35, R * 0.84, '#c4ccd8'); round(g, x - 0.5, y - 0.7, R * 0.55, '#eef2f7'); round(g, x - 0.8, y - 1, R * 0.24, '#fff');
    g.globalAlpha = 0.5; g.strokeStyle = p.glow; g.lineWidth = 0.45; g.beginPath(); g.arc(x, y, R * 0.78, 0.3, 1.8); g.stroke(); g.globalAlpha = 1;
  }
}
