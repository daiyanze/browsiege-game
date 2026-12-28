// Draws a round as seen from above. It only reads the state and keeps for itself what is for the eye alone: sparks,
// stains, gates sinking into the floor.
import { CHUNK, FONT, LOOKS, PROP_CELLS, SHEET, WALL_H, bridgeColor, canvas, chance, groundArt, gunArt, lookAt, outline, popupArt, type GunPic, propArt, sicken } from './art';
import { fromShooter, shooterPic } from './arms';
import { FLASH, aura, dam, flash, mail, missile, puddle, signs } from './gift-art';
import { KINDS, NADE, ORBIT, orbit, type Bolt, type GunKind } from './guns';
import { CAST, HEROES, RAM, WINGS, type HeroId } from './heroes';
import { BRIDGE, CAPTCHA, CELL, COLS, GATES, HOLES, PAD, PROPS, ROWS, STAGES, STEP, WALL } from './map';
import { GUNS, POPUPS, SHOCK, type Body, type GameEvent, type Pal, type Person, type Popup, type Sim, type State } from './sim';
import { PREP, isItem } from './shop';
import { T } from './words';

const TAU = Math.PI * 2;
/** How far a gate is from opening. The one at the start waits for the clock. */
export const gateDone = (s: State, n: number): number => (n === STAGES.length ? 1 - s.prep / PREP : s.stage === n && s.phase === 'hold' ? s.done : s.stage > n ? 1 : 0);
/** How high a grenade is with this much of its time left. */
export const toss = (t: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, t / NADE.fuse))) * 46;
export const traceColor = (gun: string): string => ({ lagGun: '#c4b8ff', shotgun: '#ffe9a8', massMail: '#ffe9a8', cursor: '#3df5ff', firewall: '#ff9a7a', flooder: '#8ff0ff', copyPaste: '#8fb0ff' } as Record<string, string>)[gun] || '#fff7d0';
/** A byte: a yellow block with a one or a zero on it. Nothing else that lies about is yellow. */
export function byteIcon(g: CanvasRenderingContext2D, x: number, y: number, z: number, one: boolean): void {
  const q = z / 8;
  g.fillStyle = '#5b3a00'; g.fillRect(x - 4 * q, y - 4 * q, 8 * q, 8 * q);
  g.fillStyle = '#ffd447'; g.fillRect(x - 3 * q, y - 3 * q, 6 * q, 6 * q);
  g.fillStyle = '#fff3b0'; g.fillRect(x - 3 * q, y - 3 * q, 6 * q, q);
  g.fillStyle = '#7a4d00';
  if (one) g.fillRect(x - 0.6 * q, y - 1.6 * q, 1.3 * q, 4 * q);
  else { g.fillRect(x - 1.5 * q, y - 1.6 * q, 3 * q, 4 * q); g.fillStyle = '#ffd447'; g.fillRect(x - 0.5 * q, y - 0.6 * q, q, 2 * q); }
}

export interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number; color: string }
export interface Trace { x: number; y: number; to: [number, number][]; t: number; gun: string; up: number }

export class Renderer {
  g: CanvasRenderingContext2D;
  k = 1;
  w = 0;
  h = 0;
  cam = { x: 600, y: 6300 };
  me = 0;
  shake = 0;
  private dpr = 1;
  private res = 1;
  team!: CanvasImageSource;
  ill!: CanvasImageSource;
  popups = [0, 1, 2].map(popupArt);
  readonly guns = Object.fromEntries(KINDS.map((k) => [k, gunArt(k)])) as Record<GunKind, GunPic>;
  private ground = new Map<number, HTMLCanvasElement>();
  private blocks: { img: HTMLCanvasElement; h: number }[] = [];
  private shade: HTMLCanvasElement | null = null;
  bits: Bit[] = [];
  private stains: { x: number; y: number; r: number; n: number; a: number }[] = [];
  traces: Trace[] = [];
  rings: { x: number; y: number; r: number; t: number; max: number; color: string }[] = [];
  flash = new Map<number, number>();
  /** Gifts that just went off, things in the air, and who strikes the pose of a blow for how long. */
  gifts: { x: number; y: number; hero: HeroId; a: number; end: boolean; t: number; id: number }[] = [];
  darts: { x: number; y: number; to: [number, number]; look: string; t: number; of: number }[] = [];
  pose = new Map<number, number>();
  /** Who swings a hammer, and how long still. */
  swings = new Map<number, number>();
  sunk = GATES.map(() => 0);
  private tiles = new Float32Array(BRIDGE.h);
  click = 0;
  t = 0;

  /** Where in the sheet each hero stands, without the air around. */
  private boxes: [number, number, number, number][];

  constructor(readonly el: HTMLCanvasElement, sheet: HTMLImageElement) {
    this.g = el.getContext('2d', { alpha: false })!;
    this.team = sheet;
    this.ill = sicken(sheet);
    this.boxes = CAST.map((_, n) => outline(sheet, n));
  }

  size(w: number, h: number): void {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.el.width = Math.round(w * this.dpr);
    this.el.height = Math.round(h * this.dpr);
    // Everybody sees about as much of the way, whatever they play on.
    this.k = w < h ? Math.max(w / 560, h / 1250) : Math.max(h / 720, w / 1500);
    const res = Math.min(2, Math.max(1, Math.ceil(this.k * this.dpr * 2) / 2));
    if (res !== this.res || !this.blocks.length) {
      this.res = res;
      this.ground.clear();
      this.blocks = PROPS.map((p, n) => propArt(p, n, res));
    }
    const [c, g] = canvas(w / 4, h / 4);
    const v = g.createRadialGradient(w / 8, h / 8, Math.min(w, h) / 14, w / 8, h / 8, Math.hypot(w, h) / 7.4);
    v.addColorStop(0, '#1a0b2400');
    v.addColorStop(1, '#1a0b24a8');
    g.fillStyle = v;
    g.fillRect(0, 0, w / 4, h / 4);
    this.shade = c;
  }
  reset(sim: Sim): void {
    this.bits = []; this.stains = []; this.traces = []; this.rings = []; this.gifts = []; this.darts = [];
    this.pose.clear();
    this.swings.clear();
    this.flash.clear();
    this.sunk = GATES.map(() => 0);
    this.tiles.fill(0);
    this.click = 0;
    const p = sim.s.people[this.me];
    this.cam = { x: p.x, y: p.y - 60 };
  }
  /** A place on the screen, on the map. */
  toMap(x: number, y: number): [number, number] {
    return [(x - this.w / 2) / this.k + this.cam.x, (y - this.h / 2) / this.k + this.cam.y];
  }

  // ---- what happened -------------------------------------------------------------
  private spill(x: number, y: number, n: number, colors: string[], force: number, size = 4): void {
    for (let i = 0; i < n && this.bits.length < 500; i++) {
      const a = Math.random() * TAU;
      const v = force * (0.3 + Math.random());
      this.bits.push({ x, y, z: 10 + Math.random() * 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 60 + Math.random() * 140, t: 0.5 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.8), color: colors[i % colors.length] });
    }
  }
  private stain(x: number, y: number, r: number): void {
    this.stains.push({ x, y, r, n: Math.floor(Math.random() * 1000), a: 1 });
    if (this.stains.length > 130) this.stains.shift();
  }
  take(sim: Sim, events: GameEvent[]): void {
    for (const e of events) {
      if (e.t === 'shot') {
        const a = sim.s.people[e.id].aim;
        if (e.gun === 'wifiRouter') this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.4, max: GUNS.wifiRouter.range, color: '#3df5ff' });
        else if (e.gun === 'hammer') this.swings.set(e.id, 0.22);
        else if (e.gun === 'scrollSaw') this.spill(e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26, 1, ['#ffe14d', '#fff'], 110, 3);
        if (e.to.length) this.traces.push({ x: e.x, y: e.y - 14 - sim.s.people[e.id].up, up: sim.s.people[e.id].up, to: e.to, t: e.gun === 'loadBeam' ? 0.22 : 0.07, gun: e.gun });
        this.flash.set(e.id, e.gun === 'shield' ? 0.13 : 0.05);
        if (e.id === this.me) this.shake = Math.max(this.shake, ['shotgun', 'massMail', 'capsLock', 'cursor'].includes(e.gun) || e.gun === 'rocket' || e.gun === 'loadBeam' || e.gun === 'hammer' ? 5 : e.gun === 'shield' ? 0 : 1.6);
      } else if (e.t === 'boom') {
        this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.35, max: e.r, color: '#ffb21f' });
        this.spill(e.x, e.y, 26, ['#ffd447', '#ff9a3d', '#e8483f', '#fff3b0'], 230, 9);
        this.shake = Math.max(this.shake, 7 * Math.max(0, 1 - Math.hypot(e.x - this.cam.x, e.y - this.cam.y) / 500));
      } else if (e.t === 'hit') this.spill(e.x, e.y, 2, ['#a8dc3f', '#d4f57a'], 90, 3.5);
      else if (e.t === 'pop') {
        this.spill(e.x, e.y, e.kind === 2 ? 26 : 14, ['#b9e84d', '#587f22', '#ff3d4d', '#fff'], 150, 5.5);
        this.stain(e.x, e.y, e.kind === 2 ? 30 : 18);
      } else if (e.t === 'floor') { this.spill(e.x, e.y, 18, ['#a8dc3f', '#d4f57a', '#fff'], 130, 5); this.stain(e.x, e.y, 24); }
      else if (e.t === 'turned') {
        const p = sim.s.people[e.id];
        this.spill(p.x, p.y, 30, ['#c8ff4a', '#7fb832', '#fff'], 190, 6);
        this.stain(p.x, p.y, 34);
        if (e.how === 'claw') this.rings.push({ x: p.x, y: p.y, r: 0, t: 0.5, max: SHOCK, color: '#c8ff4a' });
        this.shake = Math.max(this.shake, e.id === this.me ? 16 : 5);
      } else if (e.t === 'freeze') this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.5, max: 210, color: '#bff4ff' });
      else if (e.t === 'gift') {
        this.gifts.push({ x: e.x, y: e.y, hero: e.hero, a: e.a, end: !!e.end, t: 0, id: e.id });
        if (e.hero !== 'octopus' && e.hero !== 'flamingo') this.pose.set(e.id, 0.3);
        if (e.id === this.me && !['octopus', 'flamingo', 'panda', 'owl'].includes(e.hero)) this.shake = Math.max(this.shake, 4);
      } else if (e.t === 'dart') for (const to of e.to) {
        const d = Math.hypot(to[0] - e.x, to[1] - e.y);
        this.darts.push({ x: e.x, y: e.y, to, look: e.look, t: 0, of: Math.max(0.07, d / (e.look === 'trash' ? 900 : 1500)) });
      }
      else if (e.t === 'land') this.spill(e.x, e.y, 4, ['#fff5dc', '#e9dcc8'], 60, 4);
      else if (e.t === 'fell') { this.spill(e.x, e.y, 12, ['#5a3a7a', '#fff5dc'], 110, 5); if (e.id === this.me) this.shake = Math.max(this.shake, 8); }
      else if (e.t === 'pick') this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.35, max: 40, color: '#fff5dc' });
      else if (e.t === 'open') this.shake = Math.max(this.shake, 9);
      else if (e.t === 'over' && sim.s.escaped) this.click = 0.001;
    }
  }

  // ---- a frame --------------------------------------------------------------------------
  /** `mix` is how far between the last two steps the clock stands. */
  draw(sim: Sim, dt: number, mix: number, focus: { x: number; y: number } | null, look: [number, number]): void {
    const { g } = this;
    const s = sim.s;
    this.age(sim, dt);
    const me = s.people[this.me];
    const aim = focus || { x: me.ox + (me.x - me.ox) * mix, y: me.oy + (me.y - me.oy) * mix };
    const ease = 1 - Math.exp(-dt * (focus ? 2.5 : 9));
    this.cam.x += (aim.x + look[0] - this.cam.x) * ease;
    this.cam.y += (aim.y - 30 + look[1] - this.cam.y) * ease;
    const hw = this.w / 2 / this.k;
    const hh = this.h / 2 / this.k;
    this.cam.x = hw * 2 > COLS * CELL ? (COLS * CELL) / 2 : Math.max(hw, Math.min(COLS * CELL - hw, this.cam.x));
    this.cam.y = Math.max(hh - 60, Math.min(ROWS * CELL - hh + 60, this.cam.y));
    this.shake *= Math.exp(-dt * 9);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    const f = this.dpr * this.k;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = LOOKS[lookAt(this.cam.y / CELL)].top;
    g.fillRect(0, 0, this.el.width, this.el.height);
    g.setTransform(f, 0, 0, f, Math.round((hw - this.cam.x + sx) * f), Math.round((hh - this.cam.y + sy) * f));
    const x0 = this.cam.x - hw;
    const y0 = this.cam.y - hh;
    const y1 = this.cam.y + hh;

    // Ground
    g.imageSmoothingEnabled = true;
    const span = CHUNK * CELL;
    const c0 = Math.max(0, Math.floor(y0 / span));
    const c1 = Math.min(ROWS / CHUNK - 1, Math.floor(y1 / span));
    for (let c = c0; c <= c1; c++) {
      let img = this.ground.get(c);
      if (!img) this.ground.set(c, (img = groundArt(c, this.res)));
      g.drawImage(img, 0, c * span, COLS * CELL, span + 0.5);
    }
    for (const c of this.ground.keys()) if (c < c0 - 1 || c > c1 + 1) this.ground.delete(c);
    this.floor(sim, dt, y0, y1);

    // Everything that stands, from the back to the front.
    const list: [number, () => void][] = [];
    const r0 = Math.max(0, Math.floor(y0 / CELL) - 1);
    const r1 = Math.min(ROWS - 1, Math.ceil(y1 / CELL) + 2);
    for (let r = r0; r <= r1; r++) list.push([(r + 1) * CELL, () => this.wallRow(sim, r)]);
    PROPS.forEach((p, n) => {
      const top = p.r * CELL - this.blocks[n].h;
      const base = (p.r + p.h) * CELL;
      if (base < y0 || top > y1) return;
      // Not to lose the player behind something high.
      const behind = !focus && me.y < p.r * CELL && me.y > top - 6 && me.x > p.c * CELL - 8 && me.x < (p.c + p.w) * CELL + 8;
      list.push([base, () => {
        if (behind) g.globalAlpha = 0.6;
        g.drawImage(this.blocks[n].img, p.c * CELL, top, p.w * CELL, p.h * CELL + this.blocks[n].h);
        g.globalAlpha = 1;
      }]);
    });
    GATES.forEach((q, n) => {
      if (!q || (q.r + 2) * CELL < y0 || q.r * CELL - 60 > y1) return;
      if (this.sunk[n] < 1) list.push([(q.r + q.h) * CELL, () => this.gate(n, gateDone(s, n))]);
    });
    for (const b of s.bytes) if (b.y > y0 - 30 && b.y < y1 + 30) list.push([b.y, () => this.byte(b, mix)]);
    for (const k of s.pickups) if (k.back <= s.tick && k.y > y0 - 40 && k.y < y1 + 40) list.push([k.y, () => this.pickup(k.kind, k.x, k.y, !focus && Math.hypot(k.x - me.x, k.y - me.y) < 190)]);
    for (const b of s.bolts) if (b.y > y0 - 60 && b.y < y1 + 60) list.push([b.kind === 'pin' ? b.y - 8 : b.y, () => this.bolt(b, mix)]);
    for (const w of s.walls) list.push([w.y, () => (w.dam ? dam(g, w) : this.fire(w))]);
    for (const q of s.pals) if (q.y > y0 - 60 && q.y < y1 + 60) list.push([q.kind === 'bee' ? q.y + 60 : q.y, () => this.pal(q, mix)]);
    for (const p of s.people) if (p.hero === 'snake' && p.human && !p.escaped) p.trail.slice(1).forEach(([x, y], n) => list.push([y - 1, () => this.link(p, x, y, n)]));
    for (const p of s.people) if (!p.escaped && p.y > y0 - 80 && p.y < y1 + 100) list.push([this.front(sim, p) + (p.human && sim.over(p.x, p.y) ? 200 : 0), () => this.person(sim, p, mix)]);
    for (const z of s.popups) if (z.y > y0 - 80 && z.y < y1 + 100) list.push([this.front(sim, z), () => this.popup(sim, z, mix)]);
    list.sort((a, b) => a[0] - b[0]);
    g.imageSmoothingEnabled = false;
    for (const [, fn] of list) fn();

    this.air();
    if (s.crash < y1 + 40) this.crash(s.crash, x0, y1);
    this.cursor(sim);
    this.guide(sim, me, !!focus);

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = true;
    if (this.shade) g.drawImage(this.shade, 0, 0, this.w, this.h);
    if (!focus && !me.human) { g.fillStyle = '#7fb83222'; g.fillRect(0, 0, this.w, this.h); }
    if (this.click > 0) {
      const a = Math.max(0, 1 - this.click / 0.9);
      g.fillStyle = `rgba(255,250,235,${a})`;
      g.fillRect(0, 0, this.w, this.h);
    }
  }

  /** Where in the order from back to front somebody comes: on top of what they stand on. */
  private front(sim: Sim, b: Body): number {
    let y = b.y;
    if (b.up > 1) for (const q of PROPS) if (q.up && b.x > q.c * CELL - 13 && b.x < (q.c + q.w) * CELL + 13 && b.y > q.r * CELL - 13 && b.y < (q.r + q.h) * CELL + 13 && b.up > q.up * STEP - 8) y = Math.max(y, (q.r + q.h) * CELL + 0.5);
    return y;
  }

  floor(sim: Sim, dt: number, y0: number, y1: number): void {
    const { g } = this;
    const s = sim.s;
    for (const q of this.stains) {
      if (q.y < y0 - 50 || q.y > y1 + 50) continue;
      g.fillStyle = '#8fc93a';
      g.globalAlpha = 0.5;
      for (let i = 0; i < 7; i++) {
        const a = chance(q.n, i) * TAU;
        const d = chance(q.n, i, 1) * q.r;
        const z = q.r * (0.25 + 0.4 * chance(q.n, i, 2));
        g.fillRect(Math.round((q.x + Math.cos(a) * d) / 4) * 4, Math.round((q.y + Math.sin(a) * d * 0.7) / 4) * 4, Math.ceil(z / 4) * 4, Math.ceil(z / 7) * 4);
      }
    }
    g.globalAlpha = 1;
    for (const q of s.slime) if (q.y > y0 - 80 && q.y < y1 + 80) puddle(g, q);
    // The bridge comes in tile by tile.
    for (let n = 0; n < BRIDGE.h; n++) {
      const r = BRIDGE.r + BRIDGE.h - 1 - n;
      if (n < s.bridge) this.tiles[n] = Math.min(1.6, this.tiles[n] + dt * 2.6);
      if (HOLES.some((q) => q.r === r && q.c === BRIDGE.c)) {
        // One row never loads. It shows once there are tiles on both sides.
        if (n < s.bridge) { g.fillStyle = '#ffd447'; g.fillRect(BRIDGE.c * CELL, r * CELL - 5, BRIDGE.w * CELL, 5); g.fillRect(BRIDGE.c * CELL, (r + 1) * CELL, BRIDGE.w * CELL, 5); }
        continue;
      }
      if (!this.tiles[n] || r * CELL > y1 || r * CELL < y0 - CELL) continue;
      for (let c = 0; c < BRIDGE.w; c++) for (let q = 0; q < 4; q++) {
        const a = Math.max(0, Math.min(1, this.tiles[n] - chance(c, r, q) * 0.6));
        if (!a) continue;
        const z = 20 * a;
        const x = (BRIDGE.c + c) * CELL + (q & 1) * 20 + (20 - z) / 2;
        const y = r * CELL + (q >> 1) * 20 + (20 - z) / 2 - (1 - a) * 60;
        g.fillStyle = bridgeColor(c, r, q);
        g.fillRect(x, y, z + 0.4, z + 0.4);
      }
      if (n === s.bridge - 1 && n < BRIDGE.h - 1) { g.fillStyle = '#fff5dc'; g.fillRect(BRIDGE.c * CELL, r * CELL, BRIDGE.w * CELL, 4); }
    }
    if (s.stage === 2 && s.bridge < BRIDGE.h && s.bridge === 0) {
      g.strokeStyle = '#fff5dc77'; g.lineWidth = 3; g.setLineDash([12, 10]);
      g.strokeRect(BRIDGE.c * CELL, BRIDGE.r * CELL, BRIDGE.w * CELL, BRIDGE.h * CELL);
      g.setLineDash([]);
    }
    // The captcha.
    if (CAPTCHA.y > y0 - 250 && CAPTCHA.y < y1 + 250) {
      const on = s.stage === 1 && s.phase === 'hold';
      const done = s.stage > 1 ? 1 : on ? s.done : 0;
      g.fillStyle = '#fff6e2'; g.globalAlpha = 0.28;
      g.beginPath(); g.arc(CAPTCHA.x, CAPTCHA.y, CAPTCHA.r, 0, TAU); g.fill();
      g.globalAlpha = 1;
      g.lineWidth = 7; g.strokeStyle = '#7a3329aa'; g.stroke();
      g.strokeStyle = done >= 1 ? '#fff6e2' : '#2f7de1'; g.lineWidth = 9;
      g.beginPath(); g.arc(CAPTCHA.x, CAPTCHA.y, CAPTCHA.r, -Math.PI / 2, -Math.PI / 2 + TAU * done); g.stroke();
      const sign = CAPTCHA.y + 118;
      g.fillStyle = '#fffdf5'; g.beginPath(); g.roundRect(CAPTCHA.x - 118, sign - 32, 236, 64, 6); g.fill();
      g.strokeStyle = '#c9a985'; g.lineWidth = 2; g.stroke();
      g.strokeStyle = '#43292c'; g.lineWidth = 3; g.strokeRect(CAPTCHA.x - 100, sign - 14, 28, 28);
      if (done >= 1) { g.strokeStyle = '#2f9e77'; g.lineWidth = 6; g.beginPath(); g.moveTo(CAPTCHA.x - 96, sign); g.lineTo(CAPTCHA.x - 87, sign + 9); g.lineTo(CAPTCHA.x - 70, sign - 14); g.stroke(); }
      g.font = `800 25px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#43292c';
      g.fillText(T.captcha, CAPTCHA.x - 58, sign + 1, 164);
    }
    // The way out: a new tab.
    if (PAD.y > y0 - 200 && PAD.y < y1 + 200) {
      const hot = s.phase === 'board' ? 0.5 + 0.5 * Math.sin(this.t * 9) : 0;
      g.fillStyle = '#98563a'; g.beginPath(); g.roundRect(PAD.x - PAD.r, PAD.y - PAD.r + 10, PAD.r * 2, PAD.r * 2, 38); g.fill();
      g.fillStyle = s.phase === 'board' ? `rgb(${47 + hot * 60},${125 + hot * 60},225)` : '#fffdf5';
      g.beginPath(); g.roundRect(PAD.x - PAD.r, PAD.y - PAD.r, PAD.r * 2, PAD.r * 2, 38); g.fill();
      g.strokeStyle = s.phase === 'board' ? '#fffdf5' : '#e9c684'; g.lineWidth = 6; g.beginPath(); g.roundRect(PAD.x - PAD.r + 12, PAD.y - PAD.r + 12, PAD.r * 2 - 24, PAD.r * 2 - 24, 28); g.stroke();
      g.fillStyle = s.phase === 'board' ? '#fffdf5' : '#c4744c';
      g.fillRect(PAD.x - 40, PAD.y - 34, 80, 16); g.fillRect(PAD.x - 8, PAD.y - 66, 16, 80);
      g.font = `900 27px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(T.tab, PAD.x, PAD.y + 62, 210);
    }
    for (const [c, r, from] of STAGES[s.stage].vents) {
      if (s.phase === 'run' || (s.phase === 'hold' && s.done < from)) continue;
      const x = c * CELL + 20;
      const y = r * CELL + 20;
      if (y > s.crash || y < y0 - 60 || y > y1 + 60) continue;
      for (let i = 3; i > 0; i--) {
        g.fillStyle = ['#1b2b10', '#4f7d1f', '#b9e84d'][3 - i] + (i === 3 ? '' : 'dd');
        const q = i * 11 + Math.sin(this.t * 5 + i) * 3;
        g.beginPath(); g.ellipse(x, y, q * 1.25, q * 0.8, 0, 0, TAU); g.fill();
      }
    }
  }

  private wallRow(sim: Sim, r: number): void {
    const { g } = this;
    const k = LOOKS[lookAt(r)];
    const wall = (c: number, q: number) => q < 0 || q >= ROWS || c < 0 || c >= COLS || (sim.grid[q * COLS + c] === WALL && !PROP_CELLS[q * COLS + c]);
    for (let c = 0; c < COLS; c++) {
      if (!wall(c, r)) continue;
      let e = c;
      while (e < COLS && wall(e, r)) e++;
      const x = c * CELL;
      const w = (e - c) * CELL;
      const y = r * CELL - WALL_H;
      g.fillStyle = k.top;
      g.fillRect(x, y, w, CELL + 0.5);
      for (let i = c; i < e; i++) {
        if (chance(i, r, 5) < 0.12) { g.fillStyle = k.rim; g.fillRect(i * CELL + 8, y + 12, 14 + chance(i, r, 6) * 16, 5); }
        if (!wall(i, r - 1)) { g.fillStyle = k.rim; g.fillRect(i * CELL, y, CELL, 5); }
        if (i === c && c > 0) { g.fillStyle = k.rim; g.fillRect(x, y, 5, CELL); }
        if (i === e - 1 && e < COLS) { g.fillStyle = k.rim; g.fillRect(e * CELL - 5, y, 5, CELL); }
        if (wall(i, r + 1)) continue;
        const fy = y + CELL;
        g.fillStyle = k.face;
        g.fillRect(i * CELL, fy, CELL + 0.5, WALL_H);
        g.fillStyle = k.rim;
        g.fillRect(i * CELL, fy - 5, CELL + 0.5, 5);
        for (let q = 0; q < 2; q++) if (chance(i, r, 8 + q) < 0.42) {
          g.fillStyle = k.lit;
          g.globalAlpha = 0.35 + 0.65 * chance(i, r, 10 + q);
          g.fillRect(i * CELL + 7 + q * 16, fy + 12, 9, 12);
          g.globalAlpha = 1;
        }
      }
      c = e;
    }
  }

  private gate(n: number, done: number): void {
    const { g } = this;
    const q = GATES[n]!;
    const x = q.c * CELL;
    const w = q.w * CELL;
    const h = 62 * (1 - this.sunk[n]);
    const y = q.r * CELL - h;
    const d = q.h * CELL;
    g.fillStyle = '#9fb0c9'; g.fillRect(x, y + d, w, h);
    g.fillStyle = '#e9eef7'; g.fillRect(x, y, w, d);
    g.fillStyle = '#2f7de1'; g.fillRect(x, y, w, 22);
    g.fillStyle = '#fff'; g.font = `800 14px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(T.gates[n] || T.shop.shop, x + 10, y + 12, w - 40);
    g.fillStyle = '#ff5a5f'; g.fillRect(x + w - 20, y + 5, 12, 12);
    g.fillStyle = '#b8c4d8'; g.fillRect(x + 14, y + 36, w - 28, 26);
    g.fillStyle = done >= 1 ? '#2f9e77' : '#f0a02f'; g.fillRect(x + 14, y + 36, (w - 28) * done, 26);
    g.fillStyle = '#22304a'; g.font = `900 19px ${FONT}`; g.textAlign = 'center';
    g.fillText(`${Math.floor(done * 100)}%`, x + w / 2, y + 50);
  }

  private bolt(b: Bolt, mix: number): void {
    const { g } = this;
    const x = b.ox + (b.x - b.ox) * mix;
    const y = b.oy + (b.y - b.oy) * mix;
    if (b.kind === 'nade') {
      g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 1, 9, 4, 0, 0, TAU); g.fill();
      itemIcon(g, 'nade', x, y - 12 - toss(b.t), 24);
      return;
    }
    const { img, w, h } = this.guns[({ rocket: 'rocket', dart: 'dart', pin: 'pinMine', crawler: 'webCrawler' } as const)[b.kind]];
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 1, 11, 5, 0, 0, TAU); g.fill();
    g.save();
    if (b.kind === 'pin') {
      g.translate(x, y + 2);
      g.drawImage(img, -w / 2, -h, w, h);
      if (b.t < 14 && Math.floor(this.t * 3) % 2) { g.fillStyle = '#fff'; g.fillRect(-3, -h + 3, 6, 5); }
    } else if (b.kind === 'crawler') {
      g.translate(x, y - Math.abs(Math.sin(this.t * 18 + b.id)) * 4);
      if (b.dx < 0) g.scale(-1, 1);
      g.drawImage(img, -w / 2, -h + 3, w, h);
    } else {
      g.translate(x, y - 16);
      g.rotate(b.kind === 'dart' ? this.t * 22 : Math.atan2(b.dy, b.dx));
      g.drawImage(img, -w / 2, -h / 2, w, h);
      if (b.kind === 'rocket') { g.fillStyle = '#ffd447'; g.fillRect(-w / 2 - 9 - Math.random() * 9, -4, 12, 8); }
    }
    g.restore();
  }

  private byte(b: State['bytes'][number], mix: number): void {
    const { g } = this;
    if (b.t < 3 && Math.floor(b.t * 8) % 2) return;
    const x = b.ox + (b.x - b.ox) * mix;
    const y = b.oy + (b.y - b.oy) * mix;
    const z = b.n > 10 ? 20 : 14;
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 2, z * 0.5, z * 0.22, 0, 0, TAU); g.fill();
    byteIcon(g, x, y - z * 0.6 - Math.abs(Math.sin(this.t * 4 + b.id)) * 4, z, b.id % 2 > 0);
  }

  private pickup(kind: string, x: number, y: number, near: boolean): void {
    const { g } = this;
    const b = Math.sin(this.t * 3 + x) * 3;
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(x, y + 4, 19, 8, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff5dc66'; g.beginPath(); g.ellipse(x, y + 2, 24, 11, 0, 0, TAU); g.fill();
    if (isItem(kind)) itemIcon(g, kind, x, y - 20 + b, 32);
    else {
      const { img, w, h } = this.guns[kind as GunKind];
      const z = Math.min(1.25, 46 / w);
      g.drawImage(img, x - (w * z) / 2, y - 16 + b - (h * z) / 2, w * z, h * z);
    }
    if (!near) return;
    // What it is, for whoever comes close: walking over it takes it.
    const name = isItem(kind) ? T.items[kind] : T.guns[kind as GunKind];
    g.font = `800 14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round';
    g.strokeStyle = '#1a0b24'; g.strokeText(name, x, y - 48); g.fillStyle = '#ffd447'; g.fillText(name, x, y - 48);
  }

  private fire(w: { x: number; y: number; dx: number; dy: number; t: number }): void {
    const { g } = this;
    for (let i = -10; i <= 10; i++) {
      const x = w.x - w.dy * i * 10;
      const y = w.y + w.dx * i * 10;
      const h = Math.min(1, w.t * 1.5) * (26 + 16 * Math.sin(this.t * 13 + i * 2.3) + 8 * Math.sin(this.t * 29 + i));
      g.fillStyle = '#e8483f'; g.fillRect(x - 6, y - h, 12, h + 4);
      g.fillStyle = '#ffb21f'; g.fillRect(x - 4, y - h * 0.66, 8, h * 0.66 + 3);
      g.fillStyle = '#fff3b0'; g.fillRect(x - 2, y - h * 0.3, 4, h * 0.3 + 2);
    }
  }

  private person(sim: Sim, p: Person, mix: number): void {
    const { g } = this;
    const x = p.ox + (p.x - p.ox) * mix;
    const y = p.oy + (p.y - p.oy) * mix;
    const mine = p.id === this.me && !!p.live;
    if (p.pit) {
      // Holding on by the edge they fell off.
      g.save(); g.translate(p.bx, p.by); g.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(p.pit * 9));
      const a = Math.atan2(y - p.by, x - p.bx);
      g.translate(Math.cos(a) * 20, Math.sin(a) * 20 + 12);
      g.beginPath(); g.rect(-30, -60, 60, 46); g.clip();
      this.body(p.human ? this.team : this.ill, CAST.indexOf(p.hero), 0, 0, 1.1);
      g.restore();
      return;
    }
    const base = sim.level(x, y);
    const moving = Math.hypot(p.mx, p.my) > 0.1 && !p.down && !p.turn;
    const a = p.human ? p.aim : moving ? Math.atan2(p.my, p.mx) : p.aim;
    const dir = Math.abs(Math.cos(a)) > 0.72 ? (Math.cos(a) > 0 ? 1 : 2) : Math.sin(a) > 0 ? 0 : 3;
    const posing = this.pose.has(p.id) && p.human;
    const step = posing ? 3 : moving ? [1, 0, 2, 0][Math.floor(p.walk * 9) % 4] : 0;
    const row = CAST.indexOf(p.hero);
    const z = 1.22 * (p.hero === 'pig' && p.human ? 1 + Math.min(0.2, p.kills * 0.005) : 1);
    const high = p.human && sim.over(x, y);
    // Shadow and rings lie on whatever is below, the rest goes up with the feet.
    g.save(); g.translate(0, -base);
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 1, 19, 8, 0, 0, TAU); g.fill();
    if (mine) { g.strokeStyle = p.human ? '#fffdf5' : '#c8ff4a'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 1, 24, 11, 0, 0, TAU); g.stroke(); }
    // The ring of a player fills up until the gift is back.
    if (mine && p.human) {
      const full = this.ready(p);
      g.strokeStyle = full < 1 ? '#ff9d2e' : '#ffd447'; g.lineWidth = 5;
      g.beginPath(); g.ellipse(x, y + 1, 28, 13, 0, -Math.PI / 2, -Math.PI / 2 + TAU * full); g.stroke();
    }
    g.restore();
    g.save(); g.translate(0, -p.up);
    if (p.human && p.busy) { g.save(); g.translate(x, y); aura(g, p.hero, p.hero === 'shark' ? Math.atan2(p.dy, p.dx) : a, this.t); g.restore(); }
    g.save();
    g.translate(x, y + 3);
    if (p.turn) g.translate((Math.random() - 0.5) * 5, 0);
    if (p.down) { g.translate(0, -8); g.rotate(p.id % 2 ? 1.45 : -1.45); g.translate(0, 20); g.globalAlpha = p.down < 1 ? 0.6 + 0.4 * Math.sin(p.down * 25) : 1; }
    if (high) g.translate(0, -34 + Math.sin(this.t * 14) * 3);
    if (p.human && p.busy && p.hero === 'opossum') { g.translate(0, -8); g.rotate(1.45); g.translate(0, 20); }
    if (p.human && p.busy && p.hero === 'frog') g.translate(0, -44 * Math.sin((p.busy / 0.4) * Math.PI));
    if (p.human && p.hid && !(p.busy && p.hero !== 'chameleon')) g.globalAlpha = mine ? 0.5 : 0.35;
    const gun = () => {
      if (!p.human) return;
      const kick = this.flash.has(p.id) ? 4 : 0;
      g.save();
      g.translate(Math.cos(a) * (8 - kick), -17 + Math.sin(a) * 5);
      g.rotate(a);
      if (Math.cos(a) < 0) g.scale(1, -1);
      if (p.reload) g.rotate(0.7);
      const { img, w, h } = this.guns[p.gun];
      const swing = this.swings.get(p.id);
      if (swing) g.rotate((swing / 0.22) * TAU);
      g.drawImage(img, p.gun === 'wifiRouter' || p.gun === 'shield' || p.gun === 'webCrawler' ? 4 : -8, -h / 2, w, h);
      if (this.flash.has(p.id) && this.barks(p.gun)) {
        g.fillStyle = '#fff3b0'; g.fillRect(30, -8, 13, 11); g.fillStyle = '#ffb21f'; g.fillRect(41, -5, 9, 5);
      }
      g.restore();
    };
    if (dir === 3 && !posing) gun();
    const sick = !p.human && (!p.turn || Math.floor(p.turn * 12) % 2 === 0);
    this.body(sick ? this.ill : this.team, row, dir, step, z);
    if (dir !== 3 && !posing) gun();
    if (p.human && p.gun === 'shield' && this.flash.has(p.id)) for (let n = 0; n < 2; n++) {
      const q = orbit(sim.s.tick + mix, n);
      const { img, w, h } = this.guns.shield;
      g.drawImage(img, Math.cos(q) * ORBIT - w / 2, Math.sin(q) * ORBIT - 16 - h / 2, w, h);
    }
    if (p.claw) {
      g.strokeStyle = '#fff'; g.lineWidth = 3;
      for (let i = -1; i < 2; i++) { g.beginPath(); g.arc(Math.cos(a) * 16 + i * 5, -24 + Math.sin(a) * 14, 13, -1.2, 0.8); g.stroke(); }
    }
    g.restore();
    if (p.ice) this.ice(x, y, 21);
    if (p.human && p.hero === 'panda') { g.fillStyle = p.mode ? '#2b2350' : '#ffd447'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x + 23, y - 56, 6, 0, TAU); g.fill(); g.stroke(); }
    if (!p.human) signs(g, x, y - 62, p.daze, p.mark, this.t);
    if (p.reload) {
      const q = 1 - p.reload / GUNS[p.gun].reload;
      g.fillStyle = '#1a0b24aa'; g.fillRect(x - 17, y - 58, 34, 6);
      g.fillStyle = '#ffd447'; g.fillRect(x - 16, y - 57, 32 * q, 4);
    }
    g.restore();
    // A name shows which zombie was whom. In a crowd of teammates they would only cover each other.
    if (p.down || (p.human && !mine && sim.s.people.some((q) => q !== p && !q.escaped && Math.abs(q.x - p.x) < 62 && Math.abs(q.y - p.y) < 46))) return;
    g.font = `700 12.5px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5; g.lineJoin = 'round';
    g.strokeStyle = '#1a0b24cc'; g.strokeText(T.names[p.id], x, y - p.up - 68);
    g.fillStyle = mine ? '#ffd447' : p.human ? '#fff' : '#c8ff4a'; g.fillText(T.names[p.id], x, y - p.up - 68);
  }
  /** Whether fire comes out of the front of it. */
  barks(k: GunKind): boolean {
    return k === 'rifle' || k === 'shotgun' || k === 'smg' || k === 'rocket' || k === 'lagGun' || fromShooter(k);
  }
  /** One picture of the sheet with its feet at 0, 0. Left is right in a mirror. */
  private body(sheet: CanvasImageSource, row: number, dir: number, step: number, z: number): void {
    const { g } = this;
    g.save();
    if (dir === 2) g.scale(-1, 1);
    g.drawImage(sheet, ([0, 1, 1, 2][dir] * 4 + step) * SHEET.w, row * SHEET.h, SHEET.w, SHEET.h, -SHEET.ax * z, -SHEET.ay * z, SHEET.w * z, SHEET.h * z);
    g.restore();
  }
  /** How much of a gift is back, from 0 to 1. */
  ready(p: Person): number {
    const h = HEROES[p.hero];
    if (p.hero === 'goat') return Math.min(1, p.run / RAM.after);
    if (h.flies && !h.cd) return p.air / WINGS;
    return p.busy ? 0 : h.cd > 1 ? 1 - Math.min(1, p.gift / (h.cd * p.lag)) : 1;
  }
  private pal(q: Pal, mix: number): void {
    const { g } = this;
    const x = q.ox + (q.x - q.ox) * mix;
    const y = q.oy + (q.y - q.oy) * mix;
    const small = q.kind === 'bee';
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 1, small ? 7 : 16, small ? 3 : 7, 0, 0, TAU); g.fill();
    g.save();
    g.translate(x, y);
    if (q.kind === 'mail') mail(g, q, this.t);
    else {
      if (small) g.translate(0, -14 + Math.sin(this.t * 11 + q.id) * 4);
      if (q.t < 1 && Math.floor(q.t * 14) % 2) g.globalAlpha = 0.45;
      if (q.kind === 'clone') g.globalAlpha *= 0.8;
      this.body(this.team, CAST.indexOf(small ? 'bee' : q.kind === 'duck' ? 'duck' : 'kangaroo'), q.kind === 'duck' ? 0 : q.face < 0 ? 2 : 1, q.kind === 'clone' && q.cd > 0.25 ? 3 : Math.floor(this.t * 8) % 2, small ? 0.52 : q.kind === 'duck' ? 0.85 + 0.1 * Math.sin(this.t * (q.t < 1 ? 40 : 10)) : 1.1);
    }
    g.restore();
  }
  /** One part of the snake's body. */
  private link(p: Person, x: number, y: number, n: number): void {
    const { g } = this;
    const r = 15 - n * 0.7;
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 2, r + 2, 6, 0, 0, TAU); g.fill();
    g.fillStyle = '#4a2410'; g.fillRect(x - r, y - r * 1.7, r * 2, r * 1.8);
    g.fillStyle = n % 2 ? '#e88a1c' : '#ffb52e'; g.fillRect(x - r + 3, y - r * 1.7 + 3, r * 2 - 6, r * 1.8 - 6);
    g.fillStyle = '#ffe39a'; g.fillRect(x - r + 5, y - r * 1.7 + 5, 5, 3);
  }
  private ice(x: number, y: number, r: number): void {
    const { g } = this;
    g.fillStyle = '#bff4ff99'; g.fillRect(x - r, y - r * 2.1, r * 2, r * 2.3);
    g.fillStyle = '#ffffffcc'; g.fillRect(x - r + 3, y - r * 2.1 + 3, 5, r); g.fillRect(x - r, y - r * 2.1, r * 2, 3);
  }

  private popup(sim: Sim, z: Popup, mix: number): void {
    const { g } = this;
    const x = z.ox + (z.x - z.ox) * mix;
    const base = z.oy + (z.y - z.oy) * mix;
    const y = base - z.up;
    // Getting ready to jump, they rock from side to side.
    const f = z.off ? 1 : z.climb ? Math.floor(z.climb * 12) % 2 : z.claw ? 2 : Math.floor(z.walk * (z.kind === 1 ? 9 : 6)) % 2;
    const q = z.kind === 2 ? 1.75 : 1.35;
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, base - sim.level(x, base) + 1, POPUPS[z.kind].r + 5, 7, 0, 0, TAU); g.fill();
    g.save();
    g.translate(x, y + 3 - (f === 1 && !z.ice ? 2 : 0));
    if (z.slow && !z.ice && !z.daze) g.rotate(Math.sin(this.t * 40) * 0.07);
    g.scale(z.face < 0 ? -q : q, q);
    g.drawImage(this.popups[z.kind][f], -19, -39);
    g.restore();
    signs(g, x, y - 39 * q - 4, z.daze, z.mark, this.t);
    if (z.ice) this.ice(x, y, POPUPS[z.kind].r + 7);
    else if (z.claw) { g.fillStyle = '#ff3d4d'; g.fillRect(x - 2.5, y - 39 * q - 12, 5, 9); g.fillRect(x - 2.5, y - 39 * q - 1, 5, 4); }
  }

  /** Time for everything that is only for the eye, whoever draws it. */
  age(sim: Sim, dt: number): void {
    this.t += dt;
    if (this.click > 0) this.click += dt;
    GATES.forEach((_, n) => { if (gateDone(sim.s, n) >= 1) this.sunk[n] = Math.min(1, this.sunk[n] + dt * 1.1); });
    const live = <T extends { t: number }>(list: T[]): T[] => { for (const q of list) q.t -= dt; return list.filter((q) => q.t > 0); };
    this.traces = live(this.traces);
    for (const q of this.gifts) q.t += dt / FLASH;
    this.gifts = this.gifts.filter((q) => q.t < 1);
    for (const q of this.darts) {
      q.t += dt / q.of;
      if (q.t >= 1 && q.look === 'trash') { this.gifts.push({ x: q.to[0], y: q.to[1], hero: 'duck', a: 0, end: true, t: 0, id: 0 }); this.spill(q.to[0], q.to[1], 14, ['#3f8fd6', '#fff', '#ffd447'], 170, 6); }
    }
    this.darts = this.darts.filter((q) => q.t < 1);
    for (const map of [this.swings, this.pose, this.flash]) for (const [id, t] of map) if (t - dt > 0) map.set(id, t - dt); else map.delete(id);
    for (const b of this.bits) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.vz -= 520 * dt; b.z += b.vz * dt;
      if (b.z < 0) { b.z = 0; b.vz *= -0.35; b.vx *= 0.6; b.vy *= 0.6; }
    }
    this.bits = live(this.bits);
    for (const r of this.rings) r.r += (r.max - r.r) * (1 - Math.exp(-dt * 9));
    this.rings = live(this.rings);
  }

  private air(): void {
    const { g } = this;
    for (const t of this.traces) {
      const beam = t.gun === 'loadBeam';
      g.strokeStyle = beam ? '#5dff8f' : traceColor(t.gun);
      g.lineWidth = beam ? 60 * t.t : t.gun === 'shotgun' ? 1.6 : 2.4;
      g.globalAlpha = Math.max(0, t.t / (beam ? 0.22 : 0.07));
      g.beginPath();
      for (const [x, y] of t.to) {
        // Only the far part of the way, so that shots look like they fly.
        const a = beam ? 0 : 0.75 * (1 - t.t / 0.07);
        g.moveTo(t.x + (x - t.x) * a, t.y + (y - 14 - t.y) * a);
        g.lineTo(x, y - 14);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const q of this.gifts) {
      g.save(); g.translate(q.x, q.y); flash(g, q.hero, q.a, Math.min(1, q.t), q.end); g.restore();
    }
    for (const q of this.darts) {
      const v = Math.min(1, q.t);
      g.save();
      g.translate(q.x + (q.to[0] - q.x) * v, q.y - 16 + (q.to[1] - q.y) * v - (q.look === 'trash' ? 50 * Math.sin(v * Math.PI) : 0));
      g.rotate(q.look === 'heart' ? 0 : q.look === 'close' || q.look === 'trash' ? this.t * 14 : Math.atan2(q.to[1] - q.y, q.to[0] - q.x));
      missile(g, q.look);
      g.restore();
    }
    for (const b of this.bits) {
      g.fillStyle = b.color;
      const q = b.size * Math.min(1, b.t * 4);
      g.fillRect(b.x - q / 2, b.y - b.z - q / 2, q, q);
    }
    for (const r of this.rings) {
      g.strokeStyle = r.color; g.globalAlpha = Math.max(0, Math.min(1, r.t * 2.2)); g.lineWidth = 9;
      g.beginPath(); g.ellipse(r.x, r.y - 8, r.r, r.r * 0.86, 0, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
  }

  /** The blue screen that eats the page from below. */
  private crash(y: number, x0: number, y1: number): void {
    const { g } = this;
    const beat = Math.floor(this.t * 10);
    g.fillStyle = '#0f5be0';
    g.fillRect(x0 - 20, y, 2 * (this.w / this.k), Math.max(0, y1 - y) + 40);
    for (let c = 0; c < COLS * 2; c++) {
      const h = 6 + chance(c, beat) * 26;
      g.fillStyle = '#0f5be0'; g.fillRect(c * 20, y - h, 20.5, h + 1);
      if (chance(c, beat, 1) < 0.24) { g.fillStyle = chance(c, beat, 2) < 0.5 ? '#fff' : '#7fc4ff'; g.fillRect(c * 20, y - h - 4 - chance(c, beat, 3) * 26, 20, 5); }
    }
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'top';
    g.font = `400 96px ${FONT}`; g.fillText(':(', 330, y + 40);
    g.font = `600 22px ${FONT}`; g.fillText(T.crash[0], 332, y + 160);
    g.fillText(T.crash[1], 332, y + 192);
  }

  /** The big pointer that comes to click the new tab. */
  private cursor(sim: Sim): void {
    const s = sim.s;
    if (s.stage !== 3 || (s.phase === 'run' && !this.click)) return;
    const { g } = this;
    const near = s.phase === 'hold' ? s.done : 1;
    let lift = 1000 * (1 - near) ** 1.6 + 130 + Math.sin(this.t * 2.4) * 7;
    if (s.phase === 'board' && s.board < 0.35) lift *= s.board / 0.35;
    if (s.phase === 'over') lift = s.escaped ? 0 : lift;
    g.fillStyle = '#1a0b2444';
    g.beginPath(); g.ellipse(PAD.x + 34, PAD.y + 14, 62 - lift * 0.02, 26 - lift * 0.01, 0, 0, TAU); g.fill();
    g.save();
    g.translate(PAD.x - 6, PAD.y - 14 - lift);
    g.scale(5.4, 5.4);
    g.beginPath();
    for (const [x, y] of [[0, 0], [0, 17], [4, 13.2], [7, 20], [10, 18.7], [7.1, 12.2], [12.4, 12.2]]) g.lineTo(x, y);
    g.closePath();
    g.lineJoin = 'round'; g.strokeStyle = '#2b1a30'; g.lineWidth = 2.2; g.stroke();
    g.fillStyle = '#fff'; g.fill();
    g.restore();
  }

  /** A small arrow next to the player: where to go, or whom to go after. */
  private guide(sim: Sim, me: Person, demo: boolean): void {
    if (demo || me.escaped || me.turn || me.down) return;
    const s = sim.s;
    let v: [number, number, unknown?];
    if (!me.human) v = sim.along(sim.scents, me.x, me.y);
    else if (s.phase === 'run') v = sim.along(sim.goal, me.x, me.y);
    else if (s.phase === 'board' && Math.hypot(PAD.x - me.x, PAD.y - me.y) > PAD.r) v = [PAD.x - me.x, PAD.y - me.y];
    else if (s.stage === 1 && s.phase === 'hold' && Math.hypot(CAPTCHA.x - me.x, CAPTCHA.y - me.y) > CAPTCHA.r) v = [CAPTCHA.x - me.x, CAPTCHA.y - me.y];
    else return;
    const { g } = this;
    const d = 64 + Math.sin(this.t * 6) * 4;
    const n = Math.hypot(v[0], v[1]);
    if (!n) return;
    this.turnTo(Math.atan2(v[1], v[0]));
    g.save();
    g.translate(me.x + Math.cos(this.way) * d, me.y - 14 + Math.sin(this.way) * d);
    g.rotate(this.way);
    g.fillStyle = me.human ? '#ffd447' : '#c8ff4a'; g.strokeStyle = '#2b1a30'; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(13, 0); g.lineTo(-8, -11); g.lineTo(-3, 0); g.lineTo(-8, 11); g.closePath(); g.stroke(); g.fill();
    g.restore();
  }
  way = 0;
  turnTo(a: number): void {
    const d = ((((a - this.way + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    this.way += d * 0.14;
  }

  /** The strip on top: everybody's head, and how far everybody is. */
  strip(sim: Sim, el: HTMLCanvasElement): void {
    const g = el.getContext('2d')!;
    const s = sim.s;
    const W = 480;
    const H = 66;
    if (el.width !== W * 2) { el.width = W * 2; el.height = H * 2; }
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    s.people.forEach((p, i) => {
      const x = i * 40;
      g.fillStyle = p.id === this.me && p.live ? '#ffd447' : '#fff3';
      g.beginPath(); g.roundRect(x + 2, 1, 36, 36, 8); g.fill();
      g.fillStyle = p.human ? '#4a2d48' : '#26380f';
      g.beginPath(); g.roundRect(x + 4, 3, 32, 32, 6); g.fill();
      this.face(g, p.hero, x + 3, 4, 34, 32, !p.human);
    });
    const at = (y: number) => 12 + (1 - Math.max(0, Math.min(1, (y - PAD.y) / (6400 - PAD.y)))) * (W - 24);
    g.fillStyle = '#1a0b24aa'; g.beginPath(); g.roundRect(6, 46, W - 12, 12, 6); g.fill();
    if (s.crash < 6400) { g.fillStyle = '#2f7de1'; g.beginPath(); g.roundRect(6, 46, Math.max(6, at(s.crash) - 6), 12, 6); g.fill(); }
    STAGES.forEach((st, n) => {
      const x = at(n === 3 ? PAD.y : (st.post.r + st.post.h / 2) * CELL);
      g.fillStyle = s.stage > n ? '#fff' : s.stage === n ? '#ffd447' : '#9b8297';
      g.strokeStyle = '#1a0b24'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(x - 7, 45, 14, 14, 4); g.fill(); g.stroke();
    });
    for (const p of [...s.people].sort((a, b) => +(a.id === this.me) - +(b.id === this.me))) {
      if (p.escaped) continue;
      g.fillStyle = p.id === this.me && p.live ? '#ff5a3c' : p.human ? '#fff' : '#a8dc3f';
      g.beginPath(); g.arc(at(p.y), 52, p.id === this.me && p.live ? 6 : 4, 0, TAU); g.fill();
      g.strokeStyle = '#1a0b24'; g.lineWidth = 1.5; g.stroke();
    }
  }
  /** A hero from the front, all of it, to fill a small box from its floor up. */
  face(g: CanvasRenderingContext2D, hero: HeroId, x: number, y: number, w: number, h: number, sick = false): void {
    const [sx, sy, sw, sh] = this.boxes[CAST.indexOf(hero)];
    const k = Math.min(w / sw, h / sh);
    g.imageSmoothingEnabled = false;
    g.drawImage(sick ? this.ill : this.team, sx, sy, sw, sh, x + (w - sw * k) / 2, y + h - sh * k, sw * k, sh * k);
  }
}

let nadeImg: HTMLCanvasElement | null = null;
export function itemIcon(g: CanvasRenderingContext2D, kind: string, x: number, y: number, z: number): void {
  g.save();
  g.translate(x, y);
  g.scale(z / 32, z / 32);
  g.lineJoin = 'round';
  if (kind === 'freeze') {
    g.fillStyle = '#e4fbff'; g.strokeStyle = '#1f6f93'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(-13, -13, 26, 26, 7); g.stroke(); g.fill();
    g.lineWidth = 2.6; g.strokeStyle = '#2a9ccb';
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; g.beginPath(); g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); g.lineTo(-Math.cos(a) * 9, -Math.sin(a) * 9); g.stroke(); }
  } else if (kind === 'nade') {
    nadeImg ??= shooterPic('nade');
    g.imageSmoothingEnabled = false;
    g.drawImage(nadeImg, -13, -15, 26, 30);
  } else {
    g.fillStyle = '#e8483f'; g.strokeStyle = '#5a1420'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(-13, -13, 26, 26, 7); g.stroke(); g.fill();
    g.fillStyle = '#ffd447'; g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(9, 0, 6, 7); g.quadraticCurveTo(0, 13, -6, 7); g.quadraticCurveTo(-9, 2, -3, -2); g.quadraticCurveTo(0, -4, 0, -10); g.fill();
    g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(0, 5, 3.4, 0, TAU); g.fill();
  }
  g.restore();
}
