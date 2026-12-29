// Draws the ground of one team, whoever fights there, and the small map of all lanes.
// Everything is in cells of the rules. On an upright screen a lane goes down instead of to the right.
import { Bits, Camera, FONT } from '../engine';
import { armPic } from '../content/arms';
import { foePic, windowPic } from '../content/popups';
import { ANIMALS, BOSSES, FOES, HALL_W, HOST, KINDS, LANES, LANE_H, LANE_L, PITCH, TEAM_H, YARD, type Attack, type Kind } from './data';
import { HALL, hallOf, hostMax, teamOf, top, zoneOf, type Body, type Ev, type Sim } from './sim';
import { T } from './words';

const INK = '#0b0f1a';
const FW = 58, FH = 68;
/** The columns of the sheet: front and side, each standing, stepping (the side only) and hitting. */
export const FRAMES = ['down-0', 'down-1', 'down-hit', 'right-0', 'right-1', 'right-hit'];
/** The pixels are enlarged once, so that they stay even at any size. */
const UP = 3;
export const SIDE = ['#3f7bff', '#ff8a1f'];
export const TINT: Record<Attack, string> = { stab: '#ffb300', hit: '#ff6b4a', zap: '#19c3e6', blast: '#b25cff', all: '#ff3d7f' };
/** What is written or has letters on it must not be mirrored: these are seen from the front instead. */
const FRONT = new Set<string>(['badger', 'duck']);

export type Place = { lane: number } | { hall: number };
export interface Look {
  place: Place; me: number;
  /** What would be placed here, or is being carried. */
  ghost: { kind: Kind; lv: 0 | 1; x: number; y: number; ok: boolean } | null;
  picked: number; drag: number; cell: [number, number] | null; grid: boolean;
}

export class View {
  c = 40;
  flip = false;
  /** What the picture looks at, in cells, and how far the player has moved it from there. */
  x = 14; y = 3.5;
  private off = { x: 0, y: 0 };
  private w = 100; private h = 100;
  private dpr = 1;
  private g: CanvasRenderingContext2D;
  private art = new Map<Kind, HTMLCanvasElement>();
  private under = new Bits(INK, {}, 160);
  private fx = new Bits(INK, {}, 220);
  private quake = new Camera(1, 1);
  private acts = new Map<number, number>();
  private flash = new Map<number, number>();
  /** Where everybody was a step ago. */
  private was = new Map<number, [number, number]>();
  private time = 0;
  private seen = -1;
  private hostHit = [0, 0];
  /** Which hosts were hit lately, for the small map. */
  alarm = [0, 0];

  constructor(private el: HTMLCanvasElement, private sheet: HTMLImageElement) { this.g = el.getContext('2d')!; }

  size(w: number, h: number, flip: boolean): void {
    const d = Math.min(2, devicePixelRatio || 1);
    if (w === this.w && h === this.h && flip === this.flip && d === this.dpr) return;
    this.dpr = d;
    [this.w, this.h, this.flip] = [w, h, flip];
    this.c = flip ? Math.max(28, Math.min(w / 7.5, h / 11.5)) : Math.max(24, Math.min(h / 7.7, w / (w > 900 ? 21 : 17)));
    this.el.width = w * this.dpr;
    this.el.height = h * this.dpr;
    this.seen = -1;
  }
  private at(x: number, y: number): [number, number] {
    const { c } = this;
    return this.flip ? [(y - this.y) * c + this.w / 2, (x - this.x) * c + this.h / 2] : [(x - this.x) * c + this.w / 2, (y - this.y) * c + this.h / 2];
  }
  /** A place on the screen in cells, and back. */
  toCell(px: number, py: number): [number, number] {
    const r = this.el.getBoundingClientRect(), u = (px - r.left - this.w / 2) / this.c, v = (py - r.top - this.h / 2) / this.c;
    return this.flip ? [v + this.x, u + this.y] : [u + this.x, v + this.y];
  }
  toScreen(x: number, y: number): [number, number] { const r = this.el.getBoundingClientRect(), [a, b] = this.at(x, y); return [r.left + a, r.top + b]; }
  pan(px: number, py: number): void { const [u, v] = [px / this.c, py / this.c]; this.off.x += this.flip ? v : u; this.off.y += this.flip ? u : v; }
  recentre(): void { this.off = { x: 0, y: 0 }; }
  get moved(): boolean { return Math.hypot(this.off.x, this.off.y) > 1; }

  private look(sim: Sim, l: Look, dt: number): void {
    const { s } = sim;
    let x: number, y: number;
    if ('hall' in l.place) { x = HOST.x - 1.4; y = TEAM_H / 2; } else {
      y = top(l.place.lane) + LANE_H / 2;
      const half = (this.flip ? this.h : this.w) / this.c / 2;
      if (s.phase === 'break') x = this.flip ? YARD.x + YARD.w + 0.4 - half : YARD.x + YARD.w / 2 - (half > 7 ? half - 6.5 : 0); // Upright, the small map lies over the upper end.
      else {
        const all = s.zones[zoneOf(l.place.lane)];
        // Between the first of both sides, and never past what matters.
        const foe = all.reduce((n, b) => (b.foe ? Math.max(n, b.x) : n), 0);
        x = Math.max(Math.min(half - 0.8, 12), Math.min(LANE_L - half + 2.5, foe + 1));
      }
    }
    const key = 'hall' in l.place ? 100 + l.place.hall : l.place.lane;
    // Never so far off that nothing is to be seen.
    this.off.x = Math.max(-x, Math.min(LANE_L + HALL_W - x, this.off.x));
    this.off.y = Math.max(-y, Math.min(TEAM_H - y, this.off.y));
    if (this.seen !== key) { this.seen = key; this.x = x + this.off.x; this.y = y + this.off.y; this.under.clear(); this.fx.clear(); return; }
    const k = this.moved ? 1 : 1 - Math.exp(-dt * 5);
    this.x += (x + this.off.x - this.x) * k;
    this.y += (y + this.off.y - this.y) * k;
  }

  /** Call before each step, for smooth ways between them. */
  before(sim: Sim, team: number): void {
    this.was.clear();
    for (let z = hallOf(team) - HALL; z <= hallOf(team); z++) for (const b of sim.s.zones[z]) this.was.set(b.id, [b.x, b.y]);
  }
  /** What happened in a step, as far as it is in sight. */
  take(events: Ev[], team: number, me: number): void {
    const first = hallOf(team) - HALL;
    for (const e of events) {
      if (e.t === 'host') this.alarm[e.team] = 1.2;
      if (e.t === 'over') this.quake.shake(0.35);
      if ('z' in e && (e.z < first || e.z > first + HALL)) continue;
      if ('team' in e && e.team !== team) continue;
      if (e.t === 'hit') {
        this.acts.set(e.from, 0.22);
        const color = TINT[e.attack];
        this.act(e.far ? 0.16 : 0.2, (g, k) => {
          const [ax, ay] = this.at(e.x, e.y), [bx, by] = this.at(e.tx, e.ty), { c } = this, up = c * 0.45;
          if (e.far) {
            const a = Math.max(0, k * 1.35 - 0.35), b = Math.min(1, k * 1.35);
            g.strokeStyle = color; g.lineWidth = c * (e.crit ? 0.2 : 0.11); g.lineCap = 'round';
            g.beginPath(); g.moveTo(ax + (bx - ax) * a, ay - up + (by - ay) * a); g.lineTo(ax + (bx - ax) * b, ay - up + (by - ay) * b); g.stroke();
          } else {
            const r = c * (e.crit ? 0.6 : 0.36) * (0.5 + k * 0.7);
            g.globalAlpha = 1 - k; g.strokeStyle = color; g.lineWidth = c * 0.1; g.lineCap = 'round';
            for (let i = 0; i < 4; i++) { const t = e.from + i * 1.57; g.beginPath(); g.moveTo(bx + Math.cos(t) * r * 0.4, by - up + Math.sin(t) * r * 0.4); g.lineTo(bx + Math.cos(t) * r, by - up + Math.sin(t) * r); g.stroke(); }
          }
        });
        if (e.splash) this.ring(e.tx, e.ty, 1.4, color, e.far ? 0.12 : 0);
      } else if (e.t === 'die') {
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + e.x; this.dot(e.x, e.y, Math.cos(a), Math.sin(a), e.foe ? '#eef2ff' : '#ffd43b'); }
        if (e.foe && e.own === me && e.pay >= 0.5) {
          const say = `+${Math.round(e.pay)}`;
          this.act(0.7, (g, k) => { const [x, y] = this.at(e.x, e.y); g.globalAlpha = 1 - k * k; this.words(g, say, x, y - this.c * (0.7 + k * 0.7), this.c * 0.34, '#ffd43b'); });
        }
      } else if (e.t === 'shot') {
        this.act(0.18, (g, k) => { const [ax, ay] = this.at(HOST.x, HOST.y), [bx, by] = this.at(e.x, e.y); g.globalAlpha = 1 - k; g.strokeStyle = '#8fdcff'; g.lineWidth = this.c * 0.26 * (1 - k); g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay - this.c); g.lineTo(bx, by - this.c * 0.3); g.stroke(); });
        this.ring(e.x, e.y, 1.3, '#8fdcff', 0);
      } else if (e.t === 'pulse') { this.ring(HOST.x, HOST.y, 4.5, '#ffffff', 0, 0.5); this.quake.shake(0.15); }
      else if (e.t === 'host') { this.hostHit[e.team] = 0.15; }
    }
  }
  private act(secs: number, fn: (g: CanvasRenderingContext2D, k: number) => void, wait = 0): void { this.fx.act(secs, fn, wait); }
  private ring(x: number, y: number, r: number, color: string, wait = 0, secs = 0.28): void {
    this.under.act(secs, (g, k) => { const [a, b] = this.at(x, y); g.globalAlpha = (1 - k) * 0.8; g.strokeStyle = color; g.lineWidth = this.c * 0.14 * (1 - k) + 1; g.beginPath(); g.ellipse(a, b, r * this.c * k, r * this.c * k * 0.8, 0, 0, 7); g.stroke(); }, wait);
  }
  private dot(x: number, y: number, vx: number, vy: number, color: string): void {
    this.act(0.32, (g, k) => { const [a, b] = this.at(x, y); g.fillStyle = color; g.strokeStyle = INK; g.lineWidth = 2; const s = this.c * 0.16 * (1 - k); g.beginPath(); g.rect(a + vx * k * this.c * 0.8 - s / 2, b + vy * k * this.c * 0.6 - this.c * 0.3 - s / 2, s, s); g.stroke(); g.fill(); });
  }
  private words(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, edge = INK): void {
    g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * 0.26; g.strokeStyle = edge; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
  }

  // ---- figures ------------------------------------------------------------------------------------------
  private frames(kind: Kind): HTMLCanvasElement {
    let el = this.art.get(kind);
    if (!el) {
      el = document.createElement('canvas');
      el.width = this.sheet.width * UP; el.height = FH * UP;
      const g = el.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(this.sheet, 0, KINDS.indexOf(kind) * FH, this.sheet.width, FH, 0, 0, el.width, el.height);
      this.art.set(kind, el);
    }
    return el;
  }
  /** A picture for a button. */
  face(kind: Kind): HTMLCanvasElement {
    const el = document.createElement('canvas');
    el.width = FW * 2; el.height = FH * 2;
    const g = el.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.sheet, 0, KINDS.indexOf(kind) * FH, FW, FH, 0, 0, el.width, el.height);
    return el;
  }
  /** An animal standing at (x, y) in pixels. One that is raised is bigger, stands on gold and carries something. */
  pet(g: CanvasRenderingContext2D, kind: Kind, lv: number, x: number, y: number, left: boolean, act: boolean, step: number, k = this.c): void {
    const front = left && FRONT.has(kind), w = k * (1.02 + Math.min(0.42, ANIMALS[kind].cost / 620) + lv * 0.2), h = (w * FH) / FW;
    const col = front ? (act ? 2 : step) : act ? 5 : 3 + step;
    g.fillStyle = '#0b0f1a2e';
    g.beginPath(); g.ellipse(x, y, w * 0.36, w * 0.13, 0, 0, 7); g.fill();
    if (lv) { g.strokeStyle = '#ffc400'; g.lineWidth = Math.max(2, k * 0.07); g.beginPath(); g.ellipse(x, y, w * 0.42, w * 0.17, 0, 0, 7); g.stroke(); }
    g.save();
    g.translate(x, y);
    if (left && !front) g.scale(-1, 1);
    if (act && !front) g.translate(k * 0.08, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
    g.drawImage(this.frames(kind), col * FW * UP, 0, FW * UP, FH * UP, -w / 2, -h + w * 0.08, w, h);
    if (lv && kind !== 'badger') {
      const p = armPic(ANIMALS[kind].arm), s = (w * 0.52) / Math.max(p.w, p.h * 1.2);
      g.imageSmoothingEnabled = false;
      g.translate((front ? -1 : 1) * w * 0.3, -h * 0.27);
      // The key of the hammer has letters on it.
      if (front || (left && ANIMALS[kind].arm === 'hammer')) g.scale(-1, 1);
      if (act) g.rotate(-0.35);
      g.drawImage(p.img, (-p.w * s) / 2, (-p.h * s) / 2, p.w * s, p.h * s);
    }
    g.restore();
  }
  /** A popup, `k` pixels for each cell of its width. Gives back its height. */
  foe(g: CanvasRenderingContext2D, kind: string, x: number, y: number, k: number, walk = 0): number {
    const f = FOES[kind], step = walk ? 1 + (Math.floor(walk) % 2) : 0;
    const p = f.face ? foePic(f.face, step, f.face === 'timer' ? '00:09' : '') : windowPicOf(kind, step);
    const s = k / Math.max(p.w, p.h * 1.1), [w, h] = [p.w * s, p.h * s];
    g.imageSmoothingEnabled = true;
    g.drawImage(p.img, x - w / 2, y - h, w, h);
    return h;
  }
  private wide(b: Body): number { return b.size * (BOSSES.includes(b.kind) ? 2.9 : 2.7) * this.c; }

  private body(g: CanvasRenderingContext2D, b: Body, at: number, me: number): void {
    const o = this.was.get(b.id) ?? [b.x, b.y];
    // Those that go over to the host are there at once.
    const far = Math.abs(o[0] - b.x) + Math.abs(o[1] - b.y) > 1;
    const [x, y] = this.at(far ? b.x : o[0] + (b.x - o[0]) * at, (far ? b.y : o[1] + (b.y - o[1]) * at) + (this.flip ? 0 : b.size * 0.5));
    if (x < -this.c * 2 || y < -this.c || x > this.w + this.c * 2 || y > this.h + this.c * 3) return;
    const { c } = this, act = (this.acts.get(b.id) ?? 0) > 0, step = b.moving ? Math.floor(this.time * 7 + b.id) % 2 : 0;
    let h: number;
    if (b.foe) {
      const w = this.wide(b);
      g.fillStyle = '#0b0f1a2e'; g.beginPath(); g.ellipse(x, y, w * 0.45, w * 0.13, 0, 0, 7); g.fill();
      h = this.foe(g, b.kind, x + (act ? b.dir * c * 0.08 : 0), y, w, b.moving ? this.time * 7 + b.id : 0);
      if (b.hired) { g.fillStyle = SIDE[1 - teamOf(b.own)]; g.beginPath(); g.moveTo(x - c * 0.16, y - h - c * 0.36); g.lineTo(x + c * 0.16, y - h - c * 0.36); g.lineTo(x, y - h - c * 0.18); g.fill(); }
    } else { this.pet(g, b.kind as Kind, b.lv, x, y, this.flip ? b.id % 2 > 0 : b.dir < 0, act, step); h = c * (1.15 + b.size * 0.8); }
    if (b.stun > 0) { for (let i = 0; i < 3; i++) { const a = this.time * 6 + i * 2.1; g.fillStyle = '#ffd43b'; g.fillRect(x + Math.cos(a) * c * 0.3 - 2, y - h + Math.sin(a) * c * 0.09 - 2, 4, 4); } }
    if (b.hp < b.max || b.kind === 'king') {
      const w = c * (BOSSES.includes(b.kind) ? 2.6 : 0.8), y0 = y - h - c * 0.12, t = Math.max(2, c * 0.075);
      g.fillStyle = INK; g.fillRect(x - w / 2 - 1.5, y0 - 1.5, w + 3, t + 3);
      g.fillStyle = b.foe ? '#ff5470' : b.own === me ? '#3ddc84' : '#7fb0ff'; g.fillRect(x - w / 2, y0, w * Math.max(0, b.hp / b.max), t);
      if (b.slow > 0 || b.sick > 0) { g.fillStyle = b.sick > 0 ? '#9be24a' : '#8fdcff'; g.fillRect(x - w / 2, y0 + t + 1.5, w, 2); }
    }
  }

  // ---- the ground -----------------------------------------------------------------------------------------
  private box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): [number, number, number, number] {
    const [a, b] = this.at(x, y), { c } = this;
    return this.flip ? [a, b, h * c, w * c] : [a, b, w * c, h * c];
  }
  private ground(g: CanvasRenderingContext2D, sim: Sim, team: number, l: Look): void {
    const { c } = this, side = SIDE[team];
    g.fillStyle = team ? '#4a2a12' : '#17236e';
    g.fillRect(-60, -60, this.w + 120, this.h + 120); // Past the edges, for when it shakes.
    const fill = (color: string, ...r: [number, number, number, number]) => { g.fillStyle = color; g.fillRect(...this.box(g, ...r)); };
    // The hall runs along the ends of all four lanes.
    fill(team ? '#ffe3c9' : '#d6e0ff', LANE_L, -0.4, HALL_W, TEAM_H + 0.8);
    for (let i = 0; i < LANES; i++) {
      const y = i * PITCH, p = team * LANES + i, mine = p === l.me;
      fill('#0b0f1a55', -9, y + LANE_H, LANE_L + 9, 0.35);
      fill('#f8faff', -9, y, LANE_L + 9.05, LANE_H);
      const [a, b, w, h] = this.box(g, -9, y, 11.2, LANE_H);
      g.save(); g.beginPath(); g.rect(a, b, w, h); g.clip(); g.strokeStyle = '#ffdbe4'; g.lineWidth = c * 0.42;
      g.beginPath(); for (let k = -h; k < w; k += c * 1.2) { g.moveTo(a + k, b + h); g.lineTo(a + k + h, b); } g.stroke(); g.restore();
      // The yard.
      fill(mine ? '#e6edff' : '#eff2fa', YARD.x, y, YARD.w, YARD.h);
      if (l.grid && mine) {
        g.strokeStyle = '#b4c4f5'; g.lineWidth = 1; g.beginPath();
        for (let k = 0; k <= YARD.w; k++) { const [x0, y0] = this.at(YARD.x + k, y), [x1, y1] = this.at(YARD.x + k, y + YARD.h); g.moveTo(x0, y0); g.lineTo(x1, y1); }
        for (let k = 0; k <= YARD.h; k++) { const [x0, y0] = this.at(YARD.x, y + k), [x1, y1] = this.at(YARD.x + YARD.w, y + k); g.moveTo(x0, y0); g.lineTo(x1, y1); }
        g.stroke();
      }
      fill(side, LANE_L - 0.12, y, 0.24, LANE_H);
      g.save();
      const [tx, ty] = this.at(LANE_L - 1.4, y + LANE_H / 2);
      g.translate(tx, ty); if (!this.flip) g.rotate(-Math.PI / 2);
      g.globalAlpha = 0.4; g.fillStyle = side; g.font = `900 ${c * 0.62}px ${FONT}`; g.textAlign = 'center'; g.fillText(T.laneOf(team === teamOf(l.me), i + 1, mine), 0, c * 0.2);
      g.restore();
      const [ex, ey] = this.at(this.flip ? 0.8 : 1, y + LANE_H / 2);
      g.save(); g.translate(ex, ey); if (!this.flip) g.rotate(-Math.PI / 2); g.fillStyle = '#e0457b66'; g.font = `900 ${c * 0.62}px ${FONT}`; g.textAlign = 'center'; g.fillText(T.entry, 0, 0); g.restore();
    }
    const [hx, hy] = this.at(HOST.x, HOST.y);
    g.strokeStyle = side + '55'; g.lineWidth = c * 0.12; g.beginPath(); g.arc(hx, hy, c * 2.5, 0, 7); g.stroke();
  }
  private host(g: CanvasRenderingContext2D, sim: Sim, team: number, us: boolean): void {
    const { c } = this, t = sim.s.teams[team], part = Math.max(0, t.hp / hostMax(t)), hit = this.hostHit[team] > 0;
    const [x, y0] = this.at(HOST.x, HOST.y), y = y0 + c * 1.1, w = c * 2.5, h = c * 3.3, X = x - w / 2 + (hit ? Math.sin(this.time * 90) * c * 0.05 : 0), Y = y - h;
    g.fillStyle = '#0b0f1a33'; g.beginPath(); g.ellipse(x, y, w * 0.62, c * 0.42, 0, 0, 7); g.fill();
    const box = (a: number, b: number, bw: number, bh: number, r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.roundRect(X + a * c, Y + b * c, bw * c, bh * c, r * c); g.fill(); };
    box(0, 0, 2.5, 3.3, 0.2, INK); box(0.1, 0.1, 2.3, 3.1, 0.14, SIDE[team]); box(0.1, 2.0, 2.3, 1.2, 0.14, team ? '#c25e08' : '#2450c4');
    box(0.28, 0.3, 1.94, 1.45, 0.1, INK); box(0.36, 0.38, 1.78, 1.29, 0.06, sim.s.phase === 'over' && part <= 0 ? '#20242f' : hit ? '#ffb3c4' : '#8fe3ff');
    // Its face tells how it is.
    g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = c * 0.1; g.lineCap = 'round';
    const eye = (u: number) => { if (part <= 0) { g.strokeStyle = '#ff5470'; g.beginPath(); g.moveTo(X + (u - 0.14) * c, Y + 0.7 * c); g.lineTo(X + (u + 0.14) * c, Y + 0.98 * c); g.moveTo(X + (u + 0.14) * c, Y + 0.7 * c); g.lineTo(X + (u - 0.14) * c, Y + 0.98 * c); g.stroke(); } else { g.beginPath(); g.ellipse(X + u * c, Y + 0.84 * c, c * 0.11, c * (Math.sin(this.time * 0.9) > 0.985 ? 0.02 : 0.16), 0, 0, 7); g.fill(); } };
    eye(0.85); eye(1.65);
    g.beginPath(); if (part > 0.55) g.arc(X + 1.25 * c, Y + 1.08 * c, c * 0.24, 0.3, 2.84); else g.arc(X + 1.25 * c, Y + 1.46 * c, c * 0.22, 3.6, 5.8); g.stroke();
    for (let i = 0; i < 3; i++) box(0.35, 2.2 + i * 0.26, 1.3, 0.12, 0.05, '#0b0f1a66');
    g.fillStyle = part > 0.55 ? '#3ddc84' : part > 0.25 ? '#ffd43b' : '#ff5470'; g.beginPath(); g.arc(X + c * 2.05, Y + c * 2.5, c * 0.13, 0, 7); g.fill();
    const bw = c * 3; g.fillStyle = INK; g.fillRect(x - bw / 2 - 2, Y - c * 0.42 - 2, bw + 4, c * 0.2 + 4); g.fillStyle = part > 0.55 ? '#3ddc84' : part > 0.25 ? '#ffd43b' : '#ff5470'; g.fillRect(x - bw / 2, Y - c * 0.42, bw * part, c * 0.2);
    this.words(g, `${T.hostOf(us)} ${Math.ceil(part * 100)}%`, x, Y - c * 0.62, c * 0.42, '#ffffff');
  }

  /** `at` is how far time is from the step before last to the last one. */
  draw(sim: Sim, dt: number, at: number, l: Look): void {
    const { g, c } = this, { s } = sim, team = 'hall' in l.place ? l.place.hall : teamOf(l.place.lane), first = hallOf(team) - HALL;
    this.time += dt;
    for (const m of [this.acts, this.flash]) for (const [id, t] of m) if (t <= dt) m.delete(id); else m.set(id, t - dt);
    for (const a of [this.hostHit, this.alarm]) for (const i of [0, 1]) a[i] = Math.max(0, a[i] - dt);
    this.quake.settle(dt, 0.6);
    this.look(sim, l, dt);
    this.quake.scale = c;
    const [jx, jy] = this.quake.off(this.time * 60);
    g.setTransform(this.dpr, 0, 0, this.dpr, jx, jy);
    this.ground(g, sim, team, l);
    this.under.draw(g, dt);
    const all: { y: number; draw: () => void }[] = [{ y: this.at(HOST.x, HOST.y)[1] + c, draw: () => this.host(g, sim, team, team === teamOf(l.me)) }];
    if (s.phase === 'break' || s.phase === 'over') for (let i = 0; i < LANES; i++) {
      const p = team * LANES + i;
      if (s.phase === 'break') for (const q of s.players[p].pets) if (q.id !== l.drag) {
        const [x, y] = this.stand(p, q.x, q.y);
        all.push({ y, draw: () => { if (q.id === l.picked) this.mark(g, x, y); this.pet(g, q.kind, q.lv, x, y, !this.flip || q.id % 2 > 0, false, Math.floor(this.time * 1.6 + q.id * 0.7) % 4 ? 0 : FRONT.has(q.kind) ? 1 : 0); } });
      }
    }
    for (let z = first; z <= first + HALL; z++) for (const b of s.zones[z]) all.push({ y: this.at(b.x, b.y)[1], draw: () => this.body(g, b, at, l.me) });
    all.sort((a, b) => a.y - b.y);
    for (const o of all) o.draw();
    this.fx.draw(g, dt);
    if (l.ghost) {
      const o = l.ghost, y = top(l.me), [a, b, w, h] = this.box(g, YARD.x + o.x, y + o.y, 1, 1), [px, py] = this.stand(l.me, o.x, o.y);
      g.fillStyle = o.ok ? '#3ddc8455' : '#ff547055'; g.fillRect(a, b, w, h); g.strokeStyle = o.ok ? '#12a150' : '#d4213d'; g.lineWidth = 2.5; g.strokeRect(a, b, w, h);
      const r = ANIMALS[o.kind].lv[o.lv].range;
      if (r > 2) { g.setLineDash([6, 6]); g.strokeStyle = '#2f49e0aa'; g.lineWidth = 2; g.beginPath(); g.arc(a + w / 2, b + h / 2, r * c, 0, 7); g.stroke(); g.setLineDash([]); }
      g.globalAlpha = 0.75; this.pet(g, o.kind, o.lv, px, py, !this.flip, false, 0); g.globalAlpha = 1;
    }
    if (l.cell) { const [a, b, w, h] = this.box(g, YARD.x + l.cell[0], top(l.me) + l.cell[1], 1, 1); g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(a, b, w, h); g.strokeStyle = '#ffd43b'; g.lineWidth = 3; g.strokeRect(a, b, w, h); }
  }
  /** Where the feet of an animal in a cell of the yard are. */
  stand(p: number, x: number, y: number): [number, number] { const [a, b] = this.at(YARD.x + x + 0.5, top(p) + y + 0.5); return [a, b + this.c * 0.34]; }
  private mark(g: CanvasRenderingContext2D, x: number, y: number): void {
    const { c } = this; g.fillStyle = '#ff3d7f44'; g.strokeStyle = '#ff3d7f'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - c * 0.04, c * 0.6, c * 0.28, 0, 0, 7); g.fill(); g.stroke();
  }

  // ---- all lanes at a glance ----------------------------------------------------------------------------------
  /** The small map: both teams, each lane a strip, the hosts at the ends. Gives the places for the pointer. */
  map(el: HTMLCanvasElement, sim: Sim, place: Place, me: number): void {
    const g = el.getContext('2d')!, w = el.clientWidth, h = el.clientHeight, d = this.dpr, { s } = sim;
    if (!w) return;
    if (el.width !== Math.round(w * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    for (const team of [0, 1]) {
      const [ox, tw] = [team ? w / 2 + 3 : 0, w / 2 - 3], lane = h / LANES, hw = tw * 0.24, lw = tw - hw - 2, t = s.teams[team], part = Math.max(0, t.hp / hostMax(t));
      const here = 'hall' in place && place.hall === team, warn = this.alarm[team] > 0 && Math.sin(this.time * 14) > 0;
      g.fillStyle = warn ? '#ff5470' : team ? '#5b3413' : '#1b2f7d'; g.beginPath(); g.roundRect(ox + lw + 2, 1, hw, h - 2, 4); g.fill();
      g.fillStyle = part > 0.55 ? SIDE[team] : part > 0.25 ? '#ffd43b' : '#ff5470'; g.beginPath(); g.roundRect(ox + lw + 2, 1 + (h - 2) * (1 - part), hw, (h - 2) * part, 4); g.fill();
      g.font = `900 ${Math.min(13, hw * 0.42)}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeText(`${Math.ceil(part * 100)}`, ox + lw + 2 + hw / 2, h / 2 + 4); g.fillText(`${Math.ceil(part * 100)}`, ox + lw + 2 + hw / 2, h / 2 + 4);
      if (here) { g.strokeStyle = '#ffd43b'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(ox + lw + 2, 1, hw, h - 2, 4); g.stroke(); }
      for (let i = 0; i < LANES; i++) {
        const p = team * LANES + i, y = i * lane + 1, lh = lane - 2;
        g.fillStyle = p === me ? '#ffffff' : team ? '#ffe3c9' : '#d6e0ff'; g.beginPath(); g.roundRect(ox, y, lw, lh, 3); g.fill();
        const dot = (x: number, yy: number, color: string, r = 1.4) => { g.fillStyle = color; g.fillRect(ox + Math.max(1, Math.min(lw - 3, (x / LANE_L) * lw)) - r, y + (yy / LANE_H) * lh - r, r * 2, r * 2); };
        if (s.phase === 'break') for (const q of s.players[p].pets) dot(YARD.x + q.x + 0.5, q.y + 0.5, SIDE[team]);
        else for (const b of s.zones[zoneOf(p)]) dot(b.x, b.y - top(p), b.foe ? '#e8123f' : SIDE[team], b.size > 1 ? 3 : 1.5);
        if ('lane' in place && place.lane === p) { g.strokeStyle = '#ffd43b'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(ox + 1, y + 0.5, lw - 1, lh - 1, 3); g.stroke(); }
      }
    }
  }
  static mapPlace(x: number, y: number, w: number, h: number): Place {
    const team = +(x > w / 2), u = x - (team ? w / 2 + 3 : 0);
    return u > (w / 2 - 3) * 0.75 ? { hall: team } : { lane: team * LANES + Math.max(0, Math.min(LANES - 1, Math.floor((y / h) * LANES))) };
  }
}

const made = new Map<string, ReturnType<typeof windowPic>>();
function windowPicOf(kind: string, step: number): ReturnType<typeof windowPic> {
  let p = made.get(kind + step);
  if (!p) made.set(kind + step, (p = windowPic('', FOES[kind].look, step, '')));
  return p;
}
