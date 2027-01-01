// A battle on the screen. It shows what has been, blow after blow, while the rules are already further.
import { FOE, INK, ME, SUN, drawHero, drawUnit, fieldPic, stonePic, wallPic } from './art';
import type { Battle, Event, Fx, Stack } from './battle';
import { CAPS, UNITS, type KeyId, type UnitId } from './data';
import { CELLS, COLS, cell, near, qOf, rOf, real } from './hex';
import { hyp } from '../../../shared/content/hyp';

interface Seen { at: number; from: number; to: number; t: number; walking: boolean; n: number; hp: number; gone: number; hit: number; lunge: number; dx: number; dy: number; wide: boolean; fx: Partial<Record<Fx, number>> }
interface Float { text: string; x: number; y: number; t: number; color: string; big: boolean }
const FXS: Record<Fx, [string, string]> = { zoom: ['+', '#ff9f2e'], shrink: ['−', '#8b95a5'], save: ['S', '#2f7bff'], find: ['?', '#e0457b'], lock: ['L', '#5b6478'], hang: ['…', '#5b6478'], stuck: ['#', '#7a3fc0'], slow: ['↓', '#3d7ea6'] };
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';

export class Arena {
  /** Upright screens have the two sides below and above each other. */
  tall = false;
  s = 40;
  private x0 = 0; private y0 = 0;
  private back: HTMLCanvasElement | null = null;
  private size = '';
  private queue: Event[] = [];
  private wait = 0;
  private views = new Map<number, Seen>();
  private floats: Float[] = [];
  private shot: { a: number; b: number; t: number } | null = null;
  private cap: { key: KeyId; at: number; t: number } | null = null;
  private walls: Record<number, number>;
  private clock = 0;
  round = 1;
  constructor(public b: Battle, private human: 0 | 1, private hear: (e: Event) => void, private word: (e: Event) => string) {
    for (const x of b.s.stacks) this.meet(x);
    this.walls = { ...b.s.walls };
    this.take();
  }
  private meet(x: Stack): void { this.views.set(x.id, { at: x.at, from: x.at, to: x.at, t: 1, walking: false, n: x.n, hp: x.hp, gone: x.n ? 0 : 1, hit: 0, lunge: 0, dx: 0, dy: 0, wide: false, fx: { ...x.fx } }); }
  /** New events of the rules, to be shown one after the other. */
  take(): void { this.queue.push(...this.b.events); this.b.events = []; }
  get busy(): boolean { return this.queue.length > 0 || this.wait > 0; }
  /** Shows everything as it is now. */
  rush(): void { this.take(); this.queue = []; this.wait = 0; this.views.clear(); for (const x of this.b.s.stacks) this.meet(x); this.walls = { ...this.b.s.walls }; this.shot = this.cap = null; this.round = this.b.s.round; }

  // ---- where things are --------------------------------------------------------------------------
  /** What is covered and what is not: left, top, right, bottom in page pixels. */
  fit([l, t, r, b]: number[]): void {
    const w = r - l, h = b - t;
    const up = Math.min((w - 8) / 12.6, (h - 34) / (13.3 * 1.732 * 0.86)), flat = Math.min((w - 20) / 23, (h - 34) / (8 * 1.2 + 1.7));
    this.tall = up > flat;
    // Cells across and along, with room for the big ones at the far edge.
    if (this.tall) { this.s = up; this.x0 = l + (w - 12.5 * this.s) / 2 + this.s; this.y0 = b - 8 - this.s * 0.75 - Math.max(0, (h - 34 - 13.3 * this.s * 1.732 * 0.86) / 2); } else { this.s = flat; this.x0 = l + (w - 22.5 * this.s) / 2 + this.s * 0.866; this.y0 = b - 6 - this.s * 0.9 - 7 * this.s * 1.2 - Math.max(0, (h - 34 - this.s * 11.3) / 3); }
    const size = `${Math.round(r)}x${Math.round(b)}${this.tall}`;
    if (size !== this.size) { this.size = size; const top = this.tall ? this.y0 - 13.3 * this.s * 1.732 * 0.86 : this.y0 - this.s * 1.2; this.back = fieldPic(innerWidth / 3, innerHeight / 3, top / 3, this.b.s.land === 'dark'); }
  }
  /** The human is always on the left or below. */
  private turn(c: number): number { return this.human === 0 ? c : cell(COLS - 1 - (rOf(c) & 1) - qOf(c), rOf(c)); }
  pos(c: number): { x: number; y: number } { const k = this.turn(c), q = qOf(k) + (rOf(k) & 1) / 2, r = rOf(k); return this.tall ? { x: this.x0 + r * 1.5 * this.s, y: this.y0 - q * 1.732 * this.s * 0.86 } : { x: this.x0 + q * 1.732 * this.s, y: this.y0 + r * 1.2 * this.s }; }
  pick(x: number, y: number): number { let best = -1, least = this.s * 1.05; for (let c = 0; c < CELLS; c++) if (real(c)) { const p = this.pos(c), d = hyp(p.x - x, (p.y - y) / 0.85); if (d < least) { least = d; best = c; } } return best; }
  /** The cell beside, in a direction on the screen. */
  beside(c: number, [dx, dy]: [number, number]): number { const a = this.pos(c); let best = c, most = 0.3; for (const n of near(c)) { const b = this.pos(n), d = hyp(b.x - a.x, b.y - a.y), v = ((b.x - a.x) * dx + (b.y - a.y) * dy) / d + (n % 2 === rOf(c) % 2 ? 0.01 : 0); if (v > most) { most = v; best = n; } } return best; }

  // ---- time ---------------------------------------------------------------------------------------
  update(dt: number, pace = 1): void {
    this.clock += dt;
    dt *= pace;
    for (const f of this.floats) f.t += dt;
    this.floats = this.floats.filter((f) => f.t < 1);
    if (this.shot && (this.shot.t += dt / 0.22) >= 1) this.shot = null;
    if (this.cap && (this.cap.t += dt / 0.6) >= 1) this.cap = null;
    for (const v of this.views.values()) { v.hit = Math.max(0, v.hit - dt * 4); v.lunge = Math.max(0, v.lunge - dt * 4.5); if (v.gone > 0 && v.gone < 1) v.gone = Math.min(1, v.gone + dt * 3); if (v.t < 1) v.t = Math.min(1, v.t + dt / (v.wide ? 0.3 : 0.085)); }
    this.wait -= dt;
    while (this.wait <= 0 && this.queue.length) this.next(this.queue[0]);
    if (this.wait < 0) this.wait = 0;
  }
  private next(e: Event): void {
    const v = 'id' in e ? this.views.get(e.id) : undefined;
    if (e.k === 'go' && v) {
      // Cell after cell; the event stays until the last.
      const i = v.walking ? e.path.indexOf(v.at) + 1 : e.path.length > 1 ? 1 : 0, to = e.path[i];
      if (to === undefined) { v.walking = false; this.queue.shift(); return; }
      if (!v.walking) this.hear(e);
      v.walking = true; v.from = v.at; v.at = to; v.t = 0; v.wide = e.fly;
      this.wait = e.fly ? 0.3 : 0.09;
      if (i >= e.path.length - 1) { v.walking = false; this.queue.shift(); this.wait += 0.04; }
      return;
    }
    this.queue.shift();
    const up = (id: number, text: string, color: string, big = false) => { const w = this.views.get(id); if (!w || !text) return; const p = this.pos(w.at); this.floats.push({ text, x: p.x, y: p.y - this.s * (1.2 + this.floats.filter((f) => f.t < 0.3).length * 0.3), t: 0, color, big }); };
    switch (e.k) {
      case 'hit': {
        const a = this.views.get(e.by), b = this.views.get(e.to);
        if (!b) return;
        const far = e.how === 'shot' || e.how === 'tower';
        if (a && (far || e.how === 'melee' || e.how === 'reply')) { const p = this.pos(a.at), q = this.pos(b.at), d = hyp(q.x - p.x, q.y - p.y) || 1; a.lunge = 1; a.dx = (q.x - p.x) / d; a.dy = (q.y - p.y) / d; if (far) this.shot = { a: a.at, b: b.at, t: 0 }; }
        b.hit = 1; b.n = e.left; if (!e.left) b.gone = 0.01;
        up(e.to, e.dead ? `-${e.dead}` : `${e.dmg}`, e.luck ? SUN : '#fff', e.dead > 0 || e.luck);
        this.hear(e);
        this.wait = e.how === 'spread' || e.how === 'boom' ? 0.12 : 0.42;
        break;
      }
      case 'cast': this.cap = { key: e.key, at: e.at, t: 0 }; this.hear(e); this.wait = 0.5; break;
      case 'add': { const x = this.b.get(e.id); if (x && !this.views.has(e.id)) { this.meet(x); const w = this.views.get(e.id)!; w.n = Math.max(1, x.n0); w.gone = 0; } this.hear(e); this.wait = 0.25; break; }
      case 'fx': if (v) { v.fx[e.fx] = 1; up(e.id, this.word(e), '#ffd9f0'); } this.wait = 0.12; break;
      case 'heal': if (v) { v.n = e.left; v.gone = 0; up(e.id, `+${e.n || ''}`, '#8dff9d', true); } this.hear(e); this.wait = 0.35; break;
      case 'miss': up(e.id, this.word(e), '#dfe4ea'); if (v) delete v.fx[e.why]; this.wait = 0.4; break;
      case 'mood': case 'last': up(e.id, this.word(e), SUN); this.wait = 0.3; break;
      case 'wall': this.walls[e.at] = e.left; this.hear(e); this.wait = 0.25; break;
      case 'round': this.round = e.n; for (const x of this.b.s.stacks) { const w = this.views.get(x.id); if (w) w.fx = { ...x.fx }; } this.hear(e); break;
    }
  }

  // ---- the picture ----------------------------------------------------------------------------------
  private hex(c: CanvasRenderingContext2D, at: number, k = 0.96): void { const p = this.pos(at), o = this.tall ? 0 : Math.PI / 6, sy = this.tall ? 0.86 : 0.8; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i + o, x = p.x + Math.cos(a) * this.s * k, y = p.y + Math.sin(a) * this.s * sy * k; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); }
  draw(c: CanvasRenderingContext2D, o: { reach: Set<number>; cursor: number; from: number; aim: number; area: number[]; good: Set<number> }): void {
    const { s } = this, dark = this.b.s.land === 'dark', now = this.busy ? undefined : this.b.s.over < 0 ? this.b.now : undefined;
    c.imageSmoothingEnabled = false;
    if (this.back) c.drawImage(this.back, 0, 0, this.back.width * 3, this.back.height * 3);
    c.lineJoin = 'round';
    for (let at = 0; at < CELLS; at++) if (real(at)) { this.hex(c, at); if (o.reach.has(at)) { c.fillStyle = dark ? '#ffffff30' : '#ffffff52'; c.fill(); } c.lineWidth = 1.5; c.strokeStyle = dark ? '#a99cf055' : '#1c5a3a66'; c.stroke(); }
    const mark = (at: number, fill: string, line: string, w = 3) => { if (at < 0) return; this.hex(c, at); c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = line; c.stroke(); };
    if (now) mark(now.at, now.side === this.human ? '#ffcf33bb' : '#ff475777', INK);
    for (const a of o.good) mark(a, '#ffcf3355', SUN, 2);
    for (const a of o.area) mark(a, '#ff475766', '#8d1220', 2);
    if (o.from >= 0) mark(o.from, '#5dff7aaa', '#14532d');
    if (o.aim >= 0) mark(o.aim, '#ff475799', '#8d1220');
    if (o.cursor >= 0) { this.hex(c, o.cursor, 0.9); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    const list: { y: number; go: () => void }[] = [], k = s / 13;
    const thing = (at: number, p: HTMLCanvasElement) => { const q = this.pos(at); list.push({ y: q.y, go: () => { c.imageSmoothingEnabled = false; c.drawImage(p, q.x - (p.width / 2) * k, q.y + s * 0.42 - (p.height - 4) * k, p.width * k, p.height * k); } }); };
    for (const r of this.b.s.rocks) thing(r, stonePic(r, dark));
    for (const r of Object.keys(this.walls).map(Number)) if (real(r) && this.walls[r] > 0) thing(r, wallPic(this.walls[r]));
    for (const x of this.b.s.stacks) {
      const v = this.views.get(x.id);
      if (!v || v.gone >= 1) continue;
      const a = this.pos(v.from), b = this.pos(v.at), t = v.t, X = a.x + (b.x - a.x) * t + v.dx * Math.sin(v.lunge * Math.PI) * s * 0.5 + (v.hit > 0 ? Math.sin(v.hit * 25) * 3 : 0), hop = v.wide ? Math.sin(t * Math.PI) * s * 0.7 : t < 1 ? Math.sin(t * Math.PI) * s * 0.18 : 0, Y = a.y + (b.y - a.y) * t + v.dy * Math.sin(v.lunge * Math.PI) * s * 0.4;
      list.push({ y: Y + 0.1, go: () => this.one(c, x, v, X, Y, hop) });
    }
    list.sort((a, b) => a.y - b.y).forEach((e) => e.go());
    if (this.shot) { const a = this.pos(this.shot.a), b = this.pos(this.shot.b), t = this.shot.t, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t - s * 0.5 - Math.sin(t * Math.PI) * s * 0.7; c.fillStyle = INK; c.fillRect(x - 8, y - 8, 16, 16); c.fillStyle = SUN; c.fillRect(x - 5, y - 5, 10, 10); }
    if (this.cap) { const p = this.pos(this.cap.at), t = this.cap.t, y = p.y - s * 1.6 + Math.min(1, t * 3) * s * 0.7; c.globalAlpha = Math.min(1, (1 - t) * 3); this.key(c, CAPS[this.cap.key], p.x, y, s * 0.6); c.globalAlpha = 1; }
    for (const f of this.floats) { const px = (f.big ? 0.72 : 0.5) * Math.max(30, s); c.globalAlpha = Math.min(1, (1 - f.t) * 3); c.font = `900 ${px}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = px * 0.24; c.strokeStyle = INK; const y = f.y - f.t * s * 0.6; c.strokeText(f.text, f.x, y); c.fillStyle = f.color; c.fillText(f.text, f.x, y); c.globalAlpha = 1; }
  }
  private key(c: CanvasRenderingContext2D, t: string, x: number, y: number, px: number): void { c.font = `900 ${px}px ${FONT}`; const w = c.measureText(t).width + px, h = px * 1.7; c.fillStyle = INK; c.fillRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 9); c.fillStyle = '#b7ab8c'; c.fillRect(x - w / 2, y - h / 2, w, h + 3); c.fillStyle = '#fff8e6'; c.fillRect(x - w / 2, y - h / 2, w, h - 2); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y); }
  private one(c: CanvasRenderingContext2D, x: Stack, v: Seen, X: number, Y: number, hop: number): void {
    const { s } = this, own = x.side === this.human, color = own ? ME : FOE, foot = Y + s * 0.42;
    c.globalAlpha = (1 - v.gone) * (x.copy ? 0.72 : 1);
    c.fillStyle = '#0003'; c.beginPath(); c.ellipse(X, foot, s * 0.62, s * 0.16, 0, 0, 7); c.fill();
    const step = v.t < 1 ? 1 + (Math.floor(this.clock * 12) % 2) : 0;
    if (x.kind === 'hero') { const k = (s / 36) * 1.02; drawHero(c, x.hero!, X, foot - hop, k, v.hit > 0.3 ? 'right-hit' : (['right-0', 'right-1', 'right-2'] as const)[step], !own); } else { const u = UNITS[x.kind as UnitId], m = [0.95, 1.05, 1.16, 1.34][u.tier - 1]; drawUnit(c, x.kind as UnitId, X, foot - hop - (u.flies ? s * 0.16 : 0), s * 1.8 * m, s * 1.5 * m, step || (Math.floor(this.clock * 1.5 + x.id) % 5 === 0 ? 1 : 0), !own && !['stuckBar', 'setupWizard', 'payWall', 'captcha', 'timer'].includes(x.kind), s / 22); }
    c.globalAlpha = 1 - v.gone;
    const px = Math.max(12, s * 0.4), tx = X + (own ? 1 : -1) * s * 0.5, ty = Y + s * 0.5;
    if (x.kind === 'hero') { const w = s * 1.2, now = this.busy ? v.hp : x.hp; v.hp += (now - v.hp) * 0.5; c.fillStyle = INK; c.fillRect(X - w / 2 - 2, ty - 1, w + 4, 9); c.fillStyle = '#4b5a55'; c.fillRect(X - w / 2, ty + 1, w, 5); c.fillStyle = color; c.fillRect(X - w / 2, ty + 1, w * Math.max(0, x.hp / x.max), 5); } else {
      c.font = `800 ${px}px ${FONT}`; const w = c.measureText(String(v.n)).width + px * 0.7;
      c.fillStyle = INK; c.fillRect(tx - w / 2 - 2, ty - px * 0.65 - 2, w + 4, px * 1.3 + 4); c.fillStyle = color; c.fillRect(tx - w / 2, ty - px * 0.65, w, px * 1.3); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(v.n), tx, ty + 0.5);
      if (x.up) { c.fillStyle = INK; c.fillRect(tx - w / 2 - 2, ty - px * 0.65 - 7, 9, 7); c.fillStyle = SUN; c.fillRect(tx - w / 2, ty - px * 0.65 - 5, 5, 5); }
    }
    (Object.keys(v.fx) as Fx[]).forEach((f, i) => { const [t, col] = FXS[f], q = Math.max(13, s * 0.36), fx = X - s * 0.6 + i * (q + 2), fy = Y - s * 1.05; c.fillStyle = INK; c.fillRect(fx - 1, fy - 1, q + 2, q + 2); c.fillStyle = col; c.fillRect(fx, fy, q, q); c.fillStyle = '#fff'; c.font = `900 ${q * 0.8}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, fx + q / 2, fy + q / 2 + 0.5); });
    c.globalAlpha = 1;
  }
}
