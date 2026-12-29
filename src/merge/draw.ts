// The map: cities, roads, armies of mouse pointers, and what flies about in a fight.
import { Camera, fillWindow } from '../engine';
import { CITIES, COLORS, LAND, NOBODY, PEOPLE, type Form } from './data';
import { INK, PAPER, SEA, ground, mix } from './land';
import { LINES, type Army, type Sim } from './sim';

export type Pictures = Record<string, HTMLImageElement[]>;
export interface Scene {
  g: Sim; before: Map<number, [number, number]>; between: number; time: number;
  city: number; army: number; goals: number[]; goal: number;
  routes: [path: [number, number][], color: string][];
  names: string[]; count: (n: number) => string;
}
export interface Pop { x: number; y: number; text: string; color: string; age: number; big: boolean }
export interface Burst { x: number; y: number; tx: number; ty: number; age: number; color: string }

/** A pointer that looks to the right, its tip at the front. */
const POINTER = (() => { const p = new Path2D(), a = 1.95; [[0, 0], [0, 11], [2.6, 8.6], [4.4, 12.4], [6.2, 11.5], [4.5, 7.9], [8, 7.9]].forEach(([x, y], i) => { const u = x - 2.5, v = y - 6; p[i ? 'lineTo' : 'moveTo'](u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)); }); p.closePath(); return p; })();
/** Where the soldiers stand, looking to the right, the ones at the front first. */
const PLACES: Record<Form, [number, number][]> = {
  arrow: Array.from({ length: 6 }, (_, i) => Array.from({ length: 2 * i + 1 }, (_, j): [number, number] => [2.5 - i, (j - i) * 0.85])).flat(),
  ring: [[3.3, 19], [2.1, 11], [0.9, 5]].flatMap(([r, n]) => Array.from({ length: n }, (_, i): [number, number] => [r * Math.cos((i / n) * 6.283), r * Math.sin((i / n) * 6.283)])),
  slash: Array.from({ length: 3 }, (_, j) => Array.from({ length: 11 }, (_, i): [number, number] => [3 - i * 0.62 - j, (i - 5) * 0.9])).flat(),
  block: Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j): [number, number] => [2.5 - i, j - 2.5])).flat(),
};
/** The sign of a formation for buttons, drawn with the same pointers. */
export function sign(c: HTMLCanvasElement, form: Form, color: string): void {
  const d = 2;
  c.width = 60 * d; c.height = 44 * d;
  const g = c.getContext('2d')!;
  g.scale(d, d);
  for (const [x, y] of [...PLACES[form]].sort((a, b) => a[1] - b[1])) pointer(g, 31 + x * 6.4, 22 + y * 3.9, 0, 0.55, color);
}
function pointer(g: CanvasRenderingContext2D, x: number, y: number, a: number, s: number, color: string): void {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.lineWidth = 2.2; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(POINTER); g.fillStyle = color; g.fill(POINTER); g.restore();
}

export class View {
  cam = new Camera(LAND.w, LAND.h);
  /** The part of the window that no panel covers, in page pixels. */
  room = { x: 0, y: 0, w: 1, h: 1 };
  zoom = 1;
  pops: Pop[] = [];
  bursts: Burst[] = [];
  private g: CanvasRenderingContext2D;
  private dots = 1;
  constructor(private canvas: HTMLCanvasElement, private pictures: Pictures) { this.g = canvas.getContext('2d')!; }

  resize(): void { this.dots = fillWindow(this.canvas); }
  /** Page pixels for each unit of the land when all of it is to be seen. */
  get least(): number { return Math.min(this.room.w / LAND.w, this.room.h / LAND.h); }
  set(zoom: number): void { this.zoom = Math.max(Math.max(this.least, 0.42), Math.min(2.6, zoom)); }
  private place(): void {
    const { cam, room } = this;
    this.set(this.zoom);
    cam.scale = this.zoom * this.dots;
    cam.frame(room.w / this.zoom, room.h / this.zoom);
    cam.ox += room.x * this.dots;
    cam.oy += room.y * this.dots;
  }
  /** From the page to the land. */
  land(x: number, y: number): [number, number] { return [(x * this.dots - this.cam.ox) / this.cam.scale, (y * this.dots - this.cam.oy) / this.cam.scale]; }
  page(x: number, y: number): [number, number] { return [(x * this.cam.scale + this.cam.ox) / this.dots, (y * this.cam.scale + this.cam.oy) / this.dots]; }
  /** What lies under a place on the page: an army before a city. */
  hit(g: Sim, x: number, y: number): { army?: number; city?: number } | null {
    const [u, v] = this.land(x, y), reach = Math.max(30, 26 / this.zoom);
    const army = g.s.armies.map((a) => ({ a, d: Math.hypot(a.x - u, a.y - 14 - v) })).sort((p, q) => p.d - q.d)[0];
    const city = CITIES.map((c, i) => ({ i, d: Math.hypot(c.x - u, c.y - 8 - v) })).sort((p, q) => p.d - q.d)[0];
    if (army && army.d < reach && army.d < city.d) return { army: army.a.id };
    return city.d < reach * 1.5 ? { city: city.i } : null;
  }

  draw(s: Scene, dt: number): void {
    const { g, cam } = this, sim = s.g.s;
    this.place();
    cam.settle(dt, 30);
    const [jx, jy] = cam.off(s.time * 60);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = SEA;
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(cam.scale, 0, 0, cam.scale, cam.ox + jx, cam.oy + jy);
    g.imageSmoothingEnabled = false;
    g.drawImage(ground(sim.cities.map((c) => c.side)), 0, 0);
    g.lineCap = g.lineJoin = 'round';
    const trace = (p: [number, number][]) => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); };
    for (const l of LINES) { trace(l); g.lineWidth = 6; g.strokeStyle = '#fff'; g.setLineDash([]); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#8f9ad6'; g.setLineDash([7, 7]); g.stroke(); }
    for (const [p, color] of s.routes) for (const [w, c] of [[9, INK], [5, color]] as const) { trace(p); g.lineWidth = w; g.strokeStyle = c; g.setLineDash([1, 13]); g.lineDashOffset = -s.time * 16; g.stroke(); }
    g.setLineDash([]);
    g.lineDashOffset = 0;
    const small = Math.max(1, 0.86 / this.zoom);
    [...CITIES.keys()].sort((a, b) => CITIES[a].y - CITIES[b].y).forEach((i) => this.city(s, i, small));
    for (const a of [...sim.armies].sort((p, q) => p.y - q.y)) this.army(s, a, small);
    this.effects(dt, small);
  }
  private text(t: string, x: number, y: number, size: number, fill: string, edge = INK, wide = 4): void { const { g } = this; g.font = `${size}px sm,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; if (edge) { g.lineWidth = wide; g.strokeStyle = edge; g.strokeText(t, x, y); } g.fillStyle = fill; g.fillText(t, x, y); }

  private city(s: Scene, i: number, small: number): void {
    const { g } = this, { x, y, size } = CITIES[i], c = s.g.s.cities[i], color = c.side < 0 ? NOBODY : COLORS[c.side], w = 32 + size * 9, h = 23 + size * 4;
    const box = (a: number, b: number, p: number, q: number, f: string) => { g.fillStyle = f; g.fillRect(Math.round(x + a), Math.round(y + b), p, q); };
    if (s.goals.includes(i) || s.city === i) { g.beginPath(); g.ellipse(x, y + 2, w * 0.95, h * 0.62, 0, 0, 7); g.lineWidth = 4; g.strokeStyle = s.city === i ? '#ffd43b' : s.goal === i ? '#ff3d5f' : '#fff'; if (s.city !== i && s.goal !== i) g.setLineDash([9, 8]); g.stroke(); g.setLineDash([]); }
    box(-w / 2 - 2, -h - 2, w + 4, h + 6, INK);
    const n = size + 1, tab = Math.floor(w / n) - 3;
    for (let k = 0; k < n; k++) { const a = -w / 2 + k * (w / n); box(a - 1, -h - 10, tab + 4, 10, INK); box(a + 1, -h - 8, tab, 9, k ? color : PAPER); }
    box(-w / 2, -h, w, 7, color);
    box(-w / 2, -h + 7, w, h - 5, PAPER);
    for (let k = 0; k < size + 1; k++) box(-w / 2 + 4, -h + 11 + k * 5, k % 2 ? w * 0.35 : w * 0.25, 2, '#b9c0e6');
    box(w / 2 - 14, -h + 11, 10, 7, color);
    box(-5, -7, 10, 9, INK);
    box(-3, -5, 6, 7, '#5b66ad');
    box(w / 2 - 1, -h - 26, 2, 20, INK);
    const wave = Math.round(Math.sin(s.time * 3 + i));
    box(w / 2 + 1, -h - 26, 8, 9, color);
    box(w / 2 + 9, -h - 26 + wave, 7, 9, color);
    // The firewall while somebody is at it.
    if (s.g.s.armies.some((a) => a.fights && a.to === i && a.side !== c.side)) { const full = Math.max(c.wall, 1400 * (size + 1) * 0.6); box(-w / 2 - 2, -h - 38, w + 4, 8, INK); box(-w / 2, -h - 36, (w * Math.max(0, c.wall)) / full, 4, '#ff8a2b'); }
    this.text(s.names[i], x, y + 4 + 16 * small, 16 * small, '#fff', INK, 4 * small);
    this.text(s.count(c.troops), x, y + 4 + 31 * small, 13.5 * small, '#ffe88f', INK, 3.5 * small);
  }

  private army(s: Scene, a: Army, small: number): void {
    const { g } = this, color = COLORS[a.side], old = s.before.get(a.id), t = s.between;
    const x = old ? old[0] + (a.x - old[0]) * t : a.x, y = old ? old[1] + (a.y - old[1]) * t : a.y, moving = !!old && Math.hypot(a.x - old[0], a.y - old[1]) > 0.05;
    const n = Math.max(5, Math.min(36, Math.round(a.troops / 260))), gap = 7.6, cos = Math.cos(a.a), sin = Math.sin(a.a);
    if (s.army === a.id) { g.beginPath(); g.ellipse(x, y + 2, 44, 32, 0, 0, 7); g.lineWidth = 4; g.strokeStyle = '#ffd43b'; g.stroke(); }
    const push = a.fights && !a.frozen ? Math.max(0, Math.sin(s.time * 9 + a.id)) * 3 : 0;
    const spots = PLACES[a.form].slice(0, n).map(([p, q], i): [number, number] => [x + gap * (p * cos - q * sin) + cos * push, y + gap * 0.8 * (p * sin + q * cos) + sin * push + (moving ? Math.sin(s.time * 14 + i * 1.7) * 1.1 : 0)]).sort((p, q) => p[1] - q[1]);
    g.fillStyle = 'rgba(20,27,77,.14)';
    g.beginPath();
    for (const [p, q] of spots) { g.moveTo(p + 5, q + 5); g.ellipse(p, q + 5, 5, 2.2, 0, 0, 7); }
    g.fill();
    const tint = a.frozen ? '#c3cbe6' : mix(color, '#ffffff', a.home ? 0.6 : 0.25);
    for (const [p, q] of spots) pointer(g, p, q, a.a, 0.78, tint);
    const pics = this.pictures[PEOPLE[a.who[0]].hero];
    // Standing, two steps, and striking.
    const im = pics?.[a.fights && !a.frozen && Math.sin(s.time * 9 + a.id) > 0.2 ? 3 : moving ? 1 + (Math.floor(s.time * 7) % 2) : 0];
    if (im) { const k = 46 / 58, w = im.width * k, h = im.height * k; g.save(); g.translate(x, y); if (cos < -0.01) g.scale(-1, 1); g.drawImage(im, -w / 2, -h * 0.82, w, h); g.restore(); }
    const tall = 15 * small, label = s.count(a.troops);
    g.font = `${13 * small}px sm,sans-serif`;
    const w = g.measureText(label).width + 16 * small, top = y - 46 - tall;
    g.fillStyle = INK;
    g.fillRect(x - w / 2, top, w, tall + 3);
    g.fillStyle = color;
    g.fillRect(x - w / 2, top, 4 * small, tall + 3);
    g.fillStyle = a.spirit > 50 ? '#7be0a8' : a.spirit > 32 ? '#ffd43b' : '#ff6b86';
    g.fillRect(x - w / 2, top + tall, (w * Math.max(0, a.spirit)) / 100, 3);
    this.text(label, x + 2 * small, top + tall - 3 * small, 13 * small, '#fff', '');
    // The hourglass everybody knows.
    if (a.frozen) { g.save(); g.translate(x, y - 24); g.rotate(s.time * 3); g.lineWidth = 7; g.strokeStyle = INK; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.strokeStyle = '#3f74ff'; g.beginPath(); g.arc(0, 0, 11, 0, 1.8); g.stroke(); g.restore(); }
  }

  private effects(dt: number, small: number): void {
    const { g } = this;
    this.bursts = this.bursts.filter((b) => (b.age += dt * 2.6) < 1);
    for (const b of this.bursts) {
      const go = Math.min(1, b.age * 2.2), x = b.x + (b.tx - b.x) * go, y = b.y - 10 + (b.ty - b.y) * go;
      if (go < 1) for (let i = 0; i < 5; i++) pointer(g, x - Math.cos(i * 2.4) * i * 3, y + Math.sin(i * 2.4) * i * 3, Math.atan2(b.ty - b.y, b.tx - b.x), 0.9, b.color);
      else { const k = (b.age - 0.45) / 0.55; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, r = 8 + k * 26, z = 8 * (1 - k * 0.7); g.fillStyle = INK; g.fillRect(b.tx + Math.cos(a) * r - z / 2, b.ty - 10 + Math.sin(a) * r * 0.75 - z / 2, z, z); g.fillStyle = i % 2 ? '#ffd43b' : '#fff'; g.fillRect(b.tx + Math.cos(a) * r - z / 2 + 1.5, b.ty - 10 + Math.sin(a) * r * 0.75 - z / 2 + 1.5, z - 3, z - 3); } }
    }
    this.pops = this.pops.filter((p) => (p.age += dt) < 1.3);
    for (const p of this.pops) { g.globalAlpha = Math.min(1, (1.3 - p.age) * 3); this.text(p.text, p.x, p.y - 52 - p.age * 22, (p.big ? 27 : 18) * small, p.color, INK, (p.big ? 6 : 5) * small); g.globalAlpha = 1; }
  }
}
