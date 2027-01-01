// Draws the boards, the animal and the big popup into the places that the page keeps free for them. It knows the rules only by
// their state: what moves is worked out from how long it still takes, so that on every device it looks the same.
import { FONT, picture } from '../../../shared/engine';
import { PORTRAITS } from '../../../shared/content/bigfoes';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { INK, STONES, floor, gleam, glint, look as colours, pic, room, sheet } from './art';
import { ALL, COL, H, LOCK, N, POP, ROW, W, WALL, LEVELS, kind, locked } from './data';
import type { Ev, Person, Sim } from './sim';

type Ctx = CanvasRenderingContext2D;
export interface Box { x: number; y: number; w: number; h: number }
/** What the player points at. */
export interface Look { at: number; held: number; marks: readonly number[]; hint: readonly number[]; aims: boolean }
/** A splinter of a stone. */
interface Bit { x: number; y: number; vx: number; vy: number; t: number; c: string; s: number; a: number; va: number; light: boolean }
interface Ray { p: number; i: number; k: number; t: number }
interface Word { x: number; y: number; t: number; text: string; big: boolean; c: string }
const FIGURE = { w: 58, h: 68 };
const ease = (t: number): number => t * t * (3 - 2 * t);

export class View {
  private g: Ctx;
  private k = 1;
  private back: HTMLCanvasElement;
  private was = '';
  private zone = 0;
  /** Where each board is, by person, in pixels of the page: its upper left corner and one cell. */
  boards = new Map<number, { x: number; y: number; c: number }>();
  private hero: Box | null = null;
  private foe: Box | null = null;
  private bits: Bit[] = [];
  private rays: Ray[] = [];
  private words: Word[] = [];
  private foes = new Map<string, HTMLCanvasElement>();
  private time = 0;
  /** Seconds that the animal still jumps, and the popup shakes or acts. */
  private hop = 0;
  private shake = 0;
  private acts = 0;
  /** Less to move for whoever wants that. */
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private el: HTMLCanvasElement, private wallpaper: HTMLCanvasElement, private team: HTMLImageElement, private apps: string[]) { this.g = el.getContext('2d')!; this.back = wallpaper; }
  reset(): void { this.bits = []; this.rays = []; this.words = []; this.hop = this.shake = this.acts = 0; }

  /** The places that are free, and behind everything the room of a zone. */
  fit(slots: { board: [number, Box][]; hero: Box | null; foe: Box | null }, zone: number): void {
    const k = picture.scale(2), w = innerWidth, h = innerHeight, now = `${w} ${h} ${k} ${zone}`;
    this.k = k; this.zone = zone;
    if (now !== this.was) {
      this.was = now;
      for (const c of [this.el, this.back]) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
      room(this.back.getContext('2d')!, this.back.width, this.back.height, Math.max(1, Math.round((Math.min(w, h) < 600 ? 2 : 3) * k)), zone);
    }
    this.hero = slots.hero; this.foe = slots.foe;
    this.boards.clear();
    for (const [id, b] of slots.board) {
      const about = Math.min(b.w / W, b.h / H), edge = this.edge(about), front = this.front(about), c = Math.floor(Math.min((b.w - 2 * edge) / W, (b.h - 2 * edge - front) / H) * k) / k;
      if (c > 2) this.boards.set(id, { x: Math.round((b.x + (b.w - W * c) / 2) * k) / k, y: Math.round((b.y + (b.h - H * c + front) / 2) * k) / k, c });
    }
  }
  /** How wide the rim of the wall is around a board, and how much of its front is to be seen above. */
  private edge(c: number): number { return c > 60 ? 6 : c > 30 ? 4 : 3; }
  private front(c: number): number { return c > 60 ? 24 : c > 48 ? 12 : 0; }
  private floors = new Map<string, HTMLCanvasElement>();
  /** Which stones have just come down on each board, and when. */
  private fell = new Map<number, { on: boolean[]; at: number }>();
  /** Which cell of somebody's board is there, or -1. */
  cell(id: number, x: number, y: number): number {
    const b = this.boards.get(id);
    if (!b) return -1;
    const i = Math.floor((x - b.x) / b.c), j = Math.floor((y - b.y) / b.c);
    return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
  }
  spot(id: number, i: number): [number, number, number] { const b = this.boards.get(id) ?? { x: 0, y: 0, c: 0 }; return [b.x + ((i % W) + 0.5) * b.c, b.y + (Math.floor(i / W) + 0.5) * b.c, b.c]; }
  say(id: number, text: string, big = false, c = '#ffd447', i = 3 * W + 3): void {
    const [x, y] = this.spot(id, i);
    this.words.push({ x, y: y - this.words.filter((w) => w.big === big && w.t > 0.6).length * (big ? 46 : 20), t: big ? 1.25 : 0.9, text, big, c });
  }

  events(sim: Sim, me: number, events: readonly Ev[], told: { chain: (n: number) => string }): void {
    for (const e of events) {
      if (e.e === 'clear') {
        const own = e.p === me, b = this.boards.get(e.p);
        if (!b) continue;
        if (own) { const mid = e.at[Math.floor(e.at.length / 2)]; if (mid && e.points) this.say(me, `+${e.points}`, false, '#fff', mid[0]); if (e.chain > 1) { this.say(me, told.chain(e.chain), true); this.hop = 0.4; } }
        if (!this.calm) for (const [i, k] of e.at) for (let n = own ? 7 : 2; n--;) { const [x, y, c] = this.spot(e.p, i), t = Math.random() * 7, v = (1 + Math.random() * 3) * c; this.bits.push({ x: x + Math.cos(t) * c * 0.25, y: y + Math.sin(t) * c * 0.25, vx: Math.cos(t) * v, vy: Math.sin(t) * v - c * 2.4, t: 0.4 + Math.random() * 0.35, c: (STONES[k] ?? STONES[1]).c[1 + (n % 4)], s: c * (0.08 + Math.random() * 0.12), a: t, va: (Math.random() - 0.5) * 22, light: n % 3 === 0 }); }
        if (this.bits.length > 420) this.bits.splice(0, this.bits.length - 420);
      } else if (e.e === 'ray') this.rays.push({ p: e.p, i: e.i, k: e.k, t: 0.32 });
      else if (e.e === 'skill' && e.p === me) this.hop = 0.5;
      else if (e.e === 'hit') this.shake = 0.25;
      else if (e.e === 'foe') this.acts = 0.5;
    }
  }

  draw(sim: Sim, me: number, look: Look, between: number, dt: number): void {
    const { g, k } = this, { s } = sim;
    this.time += dt;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.el.width, this.el.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    if (this.foe && s.foe) this.popup(sim, this.foe, dt);
    if (this.hero && s.people[me]) this.figure(s.people[me].hero, this.hero, dt);
    for (const p of s.people) if (this.boards.has(p.id)) this.board(sim, p, p.id === me ? look : null, between);
    this.light(dt);
  }
  private figure(h: HeroId, b: Box, dt: number): void {
    const { g, k } = this, z = Math.min(b.w / FIGURE.w, b.h / (FIGURE.h + 6)), w = FIGURE.w * z, tall = FIGURE.h * z;
    this.hop = Math.max(0, this.hop - dt);
    const up = this.calm ? 0 : this.hop ? Math.abs(Math.sin(this.hop * 12)) * 6 * z : 0, breath = this.calm ? 0 : Math.round(Math.sin(this.time * 3)) * z * 0.5;
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(b.x + b.w / 2, b.y + b.h - 3 * z, w * 0.34, 3.4 * z, 0, 0, 7); g.fill();
    g.imageSmoothingEnabled = z * k < 1;
    g.drawImage(this.team, 0, CAST.indexOf(h) * FIGURE.h, FIGURE.w, FIGURE.h, Math.round(b.x + (b.w - w) / 2), Math.round(b.y + b.h - tall - 3 * z - up), w, tall + breath);
  }
  private popup(sim: Sim, b: Box, dt: number): void {
    const { g } = this, kindOf = LEVELS[sim.s.level].foe!.kind, p = PORTRAITS[kindOf], { foe } = sim.s, step = this.calm ? 0 : Math.floor(this.time * 2.5) % 3, key = `${kindOf} ${step}`;
    this.shake = Math.max(0, this.shake - dt); this.acts = Math.max(0, this.acts - dt);
    let c = this.foes.get(key);
    if (!c) { const [big, q] = sheet(p.w * 3, (p.h + 4) * 3); q.scale(3, 3); p.draw(q, (x, y, w, h, color) => { q.fillStyle = color; q.fillRect(x, y, w, h); }, step, 2, this.apps); this.foes.set(key, (c = big)); }
    const z = Math.min(b.w / p.w, b.h / (p.h + 4), 2.6), w = p.w * z, h = (p.h + 4) * z, dead = foe!.hp <= 0, dx = this.shake && !this.calm ? Math.sin(this.time * 70) * 4 : 0, big = this.acts ? 1 + Math.sin(this.acts * 6) * 0.08 : 1;
    g.save();
    g.translate(b.x + b.w / 2 + dx, b.y + b.h - 2);
    if (dead) { g.globalAlpha = 0.35; g.rotate(0.12); }
    g.scale(big, big);
    g.imageSmoothingEnabled = true;
    g.drawImage(c, -w / 2, -h, w, h);
    g.restore();
  }

  private board(sim: Sim, p: Person, look: Look | null, between: number): void {
    const { g, k } = this, b = this.boards.get(p.id)!, { x, y, c } = b, e = this.edge(c), s = Math.round(c * k), duel = sim.s.mode === 'duel', put = (what: number | 'dust' | 'thick' | 'wall', a: number, d: number, off = false): void => { g.drawImage(pic(what, s, off), Math.round(a * k) / k, Math.round(d * k) / k, c, c); };
    const t = colours(this.zone), front = this.front(c), on = duel && look ? '#ffd447' : t.rim, key = `${s} ${this.zone}`;
    let ground = this.floors.get(key);
    if (!ground) { if (this.floors.size > 12) this.floors.clear(); this.floors.set(key, (ground = floor(W, H, s, this.zone))); }
    // The board is a room in the wall: its rim, the front of the wall behind it with windows, and its floor.
    g.fillStyle = '#1a0b2466'; g.fillRect(x - e + 5, y - e - front + 8, W * c + 2 * e, H * c + 2 * e + front);
    g.fillStyle = INK; g.fillRect(x - e - 2, y - e - front - 2, W * c + 2 * e + 4, H * c + 2 * e + front + 4);
    g.fillStyle = on; g.fillRect(x - e, y - e - front, W * c + 2 * e, H * c + 2 * e + front);
    // A frame of metal: light from the upper left, a groove along the middle, and a bolt in each corner.
    const L = x - e, T = y - e - front, A = W * c + 2 * e, B = H * c + 2 * e + front, q = Math.max(1, e * 0.3);
    g.fillStyle = '#ffffff66'; g.fillRect(L, T, A, q); g.fillRect(L, T, q, B); g.fillStyle = '#12041f88'; g.fillRect(L, T + B - q, A, q); g.fillRect(L + A - q, T, q, B);
    g.fillStyle = '#12041f'; g.fillRect(x - 1, y - front - 1, W * c + 2, H * c + front + 2);
    if (c > 30) for (const [a, d] of [[L + e / 2, T + e / 2], [L + A - e / 2, T + e / 2], [L + e / 2, T + B - e / 2], [L + A - e / 2, T + B - e / 2]]) { const z = e * 1.15; g.fillStyle = INK; g.fillRect(a - z - 1, d - z - 1, 2 * z + 2, 2 * z + 2); g.fillStyle = t.lit; g.fillRect(a - z, d - z, 2 * z, 2 * z); g.fillStyle = '#fff9'; g.fillRect(a - z, d - z, 2 * z, z * 0.4); g.fillRect(a - z, d - z, z * 0.4, 2 * z); g.fillStyle = '#0005'; g.fillRect(a - z * 0.45, d - z * 0.45, z * 0.9, z * 0.9); }
    if (front) {
      g.fillStyle = t.face; g.fillRect(x, y - front, W * c, front);
      for (let i = 0; i < W * 2; i++) { const q = (i * 7 + this.zone * 3) % 5; if (q < 3) { g.fillStyle = t.lit; g.globalAlpha = q === 1 ? 0.45 : 1; const a = x + (i + 0.5) * (c / 2), d = y - front * 0.5; g.fillRect(a - front * 0.18, d - front * 0.25, front * 0.36, front * 0.5); if (q !== 1) { const glow = g.createRadialGradient(a, d, 1, a, d, front * 1.1); glow.addColorStop(0, `${t.lit}88`); glow.addColorStop(1, `${t.lit}00`); g.fillStyle = glow; g.fillRect(a - front, y - front, front * 2, front); } } }
      g.globalAlpha = 1;
    }
    g.imageSmoothingEnabled = true;
    g.drawImage(ground, x, y, W * c, H * c);
    for (let i = 0; i < N; i++) if (p.dust[i] > 0) put(p.dust[i] > 1 ? 'thick' : 'dust', x + (i % W) * c, y + Math.floor(i / W) * c);
    if (look) {
      if (look.hint.length) { g.fillStyle = `rgba(255,212,71,${0.3 + 0.2 * Math.sin(this.time * 6)})`; for (const i of look.hint) g.fillRect(x + (i % W) * c, y + Math.floor(i / W) * c, c, c); }
      if (look.marks.length) { g.fillStyle = '#ffffff55'; for (const i of look.marks) g.fillRect(x + (i % W) * c, y + Math.floor(i / W) * c, c, c); }
    }
    const left = Math.max(0, p.wait - Math.min(1, between)), part = 1 - left / Math.max(1, p.total), run = p.total - left;
    const far = p.phase === 'fall' ? p.from.reduce((m, v) => Math.max(m, v), 0) : 0, pull = far ? (2 * far) / Math.max(1, p.total - 5) ** 2 : 0;
    g.save();
    g.beginPath(); g.rect(x, y, W * c, H * c); g.clip();
    if (far) this.fell.set(p.id, { on: p.from.map((v) => v > 0), at: this.time });
    const landed = this.calm || far || !look ? undefined : this.fell.get(p.id), since = landed ? (this.time - landed.at) / 0.2 : 1, squash = since < 1 ? Math.sin(since * Math.PI) * 0.13 * (1 - since * 0.4) : 0;
    const gone = p.phase === 'burst' ? new Set(p.gone) : null;
    for (let i = 0; i < N; i++) {
      const v = p.cells[i];
      if (v === WALL) { put('wall', x + (i % W) * c, y + Math.floor(i / W) * c); continue; }
      if (v < 0) continue;
      let a = i % W, d = Math.floor(i / W), z = 1;
      if (far && p.from[i]) {
        d -= Math.max(0, p.from[i] - (pull * run * run) / 2);
        // What comes in from under a wall is not seen before.
        let top = Math.floor(i / W);
        while (top > 0 && p.cells[(top - 1) * W + a] !== WALL) top--;
        if (d < top - (top ? 0.5 : 1)) continue;
      } else if ((p.phase === 'swap' || p.phase === 'back') && (i === p.a || i === p.b)) {
        const o = i === p.a ? p.b : p.a, t = p.phase === 'swap' ? 1 - ease(part) : ease(1 - Math.abs(part * 2 - 1)) * 0.5;
        a += ((o % W) - a) * t; d += (Math.floor(o / W) - d) * t;
        if (i === p.b && Math.abs((o % W) - (i % W)) + Math.abs(o - i) > W) z = 1 + Math.sin(part * 3.1) * 0.3;
      } else if (gone?.has(i)) z = part < 0.3 ? 1 + part * 0.5 : Math.max(0, 1.15 * (1 - (part - 0.3) / 0.7));
      else if (p.phase === 'mix' && !locked(v)) z = Math.abs(part * 2 - 1);
      if (look && look.held === i) z = 1.1 + Math.sin(this.time * 9) * 0.05;
      const off = duel && (v & LOCK) > 0;
      if (squash && z === 1 && landed!.on[i] && !(v & LOCK)) g.drawImage(pic(v, s, off), x + (a - squash / 2) * c, y + (d + squash) * c, c * (1 + squash), c * (1 - squash));
      else if (z === 1) put(v, x + a * c, y + d * c, off);
      else if (z > 0.03) g.drawImage(pic(v, s, off), x + (a + 0.5 - z / 2) * c, y + (d + 0.5 - z / 2) * c, c * z, c * z);
      if (gone?.has(i) && part < 0.5) { g.globalAlpha = 1 - part * 1.6; glint(g, x + (a + 0.5) * c, y + (d + 0.45) * c, c * (0.35 + part * 1.3)); g.globalAlpha = 1; }
    }
    // Every few seconds light runs across the stones, from the upper left to the lower right.
    if (look && !this.calm && p.phase === 'idle') { const front = (this.time % 5.5) * 13 - 2; for (let i = 0; i < N; i++) { const t = (front - (i % W) - Math.floor(i / W)) / 5; if (t > 0 && t < 1 && p.cells[i] >= 0 && !(p.cells[i] & LOCK)) gleam(g, p.cells[i], x + (i % W) * c, y + Math.floor(i / W) * c, c, t); } }
    for (const r of this.rays) if (r.p === p.id) this.ray(r, x, y, c);
    // Nothing goes here for a moment.
    if (p.ice > 0) { g.fillStyle = '#9fd4ff66'; g.fillRect(x, y, W * c, H * c); g.fillStyle = '#fff'; for (const q of [-1, 1]) g.fillRect(x + (3.5 + q * 0.55 - 0.3) * c, y + 3 * c, c * 0.6, c * 2); }
    g.restore();
    // Rows on their way in: a mark at the side for each.
    for (let n = 0; n < p.owe; n++) { const on = Math.sin(this.time * 12) > -0.2; g.fillStyle = INK; g.fillRect(x - e, y + (H - 1 - n) * c + 2, e, c - 4); g.fillStyle = on ? '#e8483f' : '#8f2430'; g.fillRect(x - e + 1, y + (H - 1 - n) * c + 3, e - 2, c - 6); }
    if (look && look.at >= 0) this.frame(x + (look.at % W) * c, y + Math.floor(look.at / W) * c, c, look.aims ? '#ffd447' : '#fff');
  }
  private ray(r: Ray, x: number, y: number, c: number): void {
    const { g } = this, t = r.t / 0.32, a = x + ((r.i % W) + 0.5) * c, d = y + (Math.floor(r.i / W) + 0.5) * c, w = c * 0.7 * t;
    g.globalAlpha = t;
    for (const [q, z] of [['#ffc46b', w], ['#fff', w * 0.5]] as const) {
      g.fillStyle = q; g.strokeStyle = q;
      if (r.k === ROW) g.fillRect(x, d - z / 2, W * c, z);
      else if (r.k === COL) g.fillRect(a - z / 2, y, z, H * c);
      else if (r.k === POP) { const o = c * (0.6 + (1 - t) * 1.1); g.lineWidth = z * 0.4; g.strokeRect(a - o, d - o, o * 2, o * 2); }
      else if (r.k === ALL) { g.lineWidth = z * 0.4; g.beginPath(); g.arc(a, d, c * (0.5 + (1 - t) * 6), 0, 7); g.stroke(); }
    }
    g.globalAlpha = 1;
  }
  private frame(x: number, y: number, c: number, color: string): void {
    const { g } = this, q = c * 0.3, t = Math.max(2.5, c * 0.07);
    for (const [s, w] of [[INK, t + 3], [color, t]] as const) { g.strokeStyle = s; g.lineWidth = w; g.lineCap = 'square'; g.beginPath(); for (const [a, b, u, v] of [[0, 0, 1, 1], [c, 0, -1, 1], [0, c, 1, -1], [c, c, -1, -1]]) { g.moveTo(x + a, y + b + v * q); g.lineTo(x + a, y + b); g.lineTo(x + a + u * q, y + b); } g.stroke(); }
  }
  /** Sparks, and words that rise. */
  private light(dt: number): void {
    const { g } = this;
    for (const r of this.rays) r.t -= dt;
    this.rays = this.rays.filter((r) => r.t > 0);
    for (const b of this.bits) { b.t -= dt; b.vy += dt * 900; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      // A three-cornered splinter that turns, with one side in the light.
      const at = (q: number, f: number): [number, number] => [b.x + Math.cos(b.a + q) * b.s * f, b.y + Math.sin(b.a + q) * b.s * f], o = at(0, 1.25), u = at(2.3, 0.9), v = at(4.1, 0.75);
      g.globalAlpha = Math.min(1, b.t * 5); g.fillStyle = b.c; g.beginPath(); g.moveTo(...o); g.lineTo(...u); g.lineTo(...v); g.fill();
      if (b.light) { g.fillStyle = '#ffffffcc'; g.beginPath(); g.moveTo(...o); g.lineTo(...u); g.lineTo(b.x, b.y); g.fill(); }
    }
    g.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.t > 0);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const w of this.words) {
      w.t -= dt; w.y -= dt * (w.big ? 18 : 34);
      const c = this.boards.get(0)?.c ?? 40, size = (w.big ? 0.72 : 0.42) * Math.max(28, Math.min(c, 72)), wide = W * c;
      g.globalAlpha = Math.max(0, Math.min(1, w.t * 3));
      g.font = `900 ${size}px ${FONT}`;
      const fits = Math.min(1, (wide * 0.95) / g.measureText(w.text).width);
      if (fits < 1) g.font = `900 ${size * fits}px ${FONT}`;
      g.lineWidth = size * 0.22; g.strokeStyle = INK; g.strokeText(w.text, w.x, w.y); g.fillStyle = w.c; g.fillText(w.text, w.x, w.y);
    }
    g.globalAlpha = 1;
    this.words = this.words.filter((w) => w.t > 0);
  }
  /** One cell as a picture for the page, and somebody's head. */
  icon(what: Parameters<typeof pic>[0], size: number): HTMLCanvasElement { const s = Math.round(size * picture.scale(2)), [c, g] = sheet(s, s); g.drawImage(pic(what, s), 0, 0); c.style.width = c.style.height = `${size}px`; return c; }
  head(h: HeroId): HTMLCanvasElement { const [c, g] = sheet(FIGURE.w, FIGURE.h); g.drawImage(this.team, 0, CAST.indexOf(h) * FIGURE.h, FIGURE.w, FIGURE.h, 0, 0, FIGURE.w, FIGURE.h); return c; }
}
export { kind };
