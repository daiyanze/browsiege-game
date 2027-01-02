// Draws a round as seen from above. It only reads the state and keeps for itself what is for the eye alone: sparks,
// stains, gates sinking into the floor.
import { drawCoin } from '../../../shared/content/coin-words';
import { Camera, FONT, angDiff, fillWindow } from '../../../shared/engine';
import { CHUNK, LOOKS, SHEET, WALL_H, bridgeColor, canvas, carArt, chance, groundArt, gunArt, outline, popupArt, type GunPic, propArt, sameAs, sicken, variant } from './art';
import { fromShooter, shooterPic } from '../../../shared/content/shooter-arms';
import { FLASH, aura, dam, flash, mail, missile, puddle, signs } from './gift-art';
import { KINDS, NADE, ORBIT, orbit, type Bolt, type GunKind } from './guns';
import { CAST, HEROES, RAM, WINGS, type HeroId } from './heroes';
import { BARRED, CELL, COLS, GATE, STAND, STEP, TRAM, WALL, type GameMap, type Rect, type Ring, type Tram } from './map';
import { GUNS, POPUPS, REST, SHOCK, has, type Body, type GameEvent, type Pal, type Person, type Popup, type Sim, type State } from './sim';
import { PREP, isItem } from './shop';
import { T } from './words';
import { hyp } from '../../../shared/content/hyp';

const TAU = Math.PI * 2;
/** How far a gate is from opening. The one at the start waits for the clock. */
/** How much is left of a bar, from 0 to 1. */
export const barLeft = (sim: Sim, n: number): number => sim.s.bars[n] / (sim.map.stand ? STAND.hp : BARRED.hp);
export const gateDone = (sim: Sim, n: number, s = sim.s): number => (n > sim.map.last ? 1 - s.prep / PREP : s.prep && n === s.stage - 1 ? 1 - s.prep / REST : s.stage === n && s.phase === 'hold' ? s.done : s.stage > n ? 1 : 0);
/** How high a grenade is with this much of its time left. */
export const toss = (t: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, t / NADE.fuse))) * 46;
export const traceColor = (gun: string): string => ({ lagGun: '#c4b8ff', shotgun: '#ffe9a8', massMail: '#ffe9a8', cursor: '#3df5ff', firewall: '#ff9a7a', flooder: '#8ff0ff', copyPaste: '#8fb0ff' } as Record<string, string>)[gun] || '#fff7d0';
/** A byte coin, `z` across, on its way round where it lies in 2D. Nothing else that lies about is yellow. */
export const byteIcon = (g: CanvasRenderingContext2D, x: number, y: number, z: number, turn = 0): void => drawCoin(g, x, y, z / 2, turn);

export interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number; color: string }
export interface Trace { x: number; y: number; to: [number, number][]; t: number; gun: string; up: number }

export class Renderer {
  g: CanvasRenderingContext2D;
  k = 1;
  w = 0;
  h = 0;
  cam = new Camera(COLS * CELL, 9999, 600, 6300);
  /** The map that everything below was made for. */
  map: GameMap | null = null;
  me = 0;
  /** What friends are called, by their number. */
  names = new Map<number, string>();
  called(id: number): string { return id === this.me ? T.names[0] : this.names.get(id) ?? T.names[id]; }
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
  sunk: number[] = [];
  /** How far the tiles of each bridge have come in. */
  private tiles: Float32Array[] = [];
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
    this.dpr = fillWindow(this.el);
    this.w = w;
    this.h = h;
    // Everybody sees about as much of the way, whatever they play on.
    this.k = w < h ? Math.max(w / 560, h / 1250) : Math.max(h / 720, w / 1500);
    const res = Math.min(2, Math.max(1, Math.ceil(this.k * this.dpr * 2) / 2));
    if (res !== this.res || !this.blocks.length) {
      this.res = res;
      this.ground.clear();
      this.stock();
    }
    const [c, g] = canvas(w / 4, h / 4);
    const v = g.createRadialGradient(w / 8, h / 8, Math.min(w, h) / 14, w / 8, h / 8, hyp(w, h) / 7.4);
    v.addColorStop(0, '#1a0b2400');
    v.addColorStop(1, '#1a0b24a8');
    g.fillStyle = v;
    g.fillRect(0, 0, w / 4, h / 4);
    this.shade = c;
  }
  /** The blocks of this map in the size they are needed in. */
  private stock(): void {
    const made = new Map<string, { img: HTMLCanvasElement; h: number }>();
    this.blocks = this.map?.plan.props.map((p, n) => { const k = sameAs(p, n); let b = made.get(k); if (!b) made.set(k, (b = propArt(p, variant(p, n), this.res))); return b; }) ?? [];
    this.cars = { tram: carArt('tram', 2 * CELL, 46, this.res), metro: carArt('metro', 2 * CELL, 46, this.res) };
  }
  private cars!: Record<Tram['look'], HTMLCanvasElement>;
  /** Another map: what was painted for the last one is of no use any more. */
  private enter(map: GameMap): void {
    this.map = map;
    this.ground.clear();
    this.stock();
    const { x, y } = this.cam;
    this.cam = new Camera(COLS * CELL, map.rows * CELL, x, y);
    this.settle(map);
  }
  private settle(map: GameMap): void {
    this.sunk = map.gates.map(() => 0);
    this.tiles = map.plan.stages.map((st) => new Float32Array(st.bridge?.h ?? 0));
  }
  reset(sim: Sim): void {
    if (this.map !== sim.map) this.enter(sim.map);
    this.bits = []; this.stains = []; this.traces = []; this.rings = []; this.gifts = []; this.darts = [];
    this.pose.clear();
    this.swings.clear();
    this.flash.clear();
    this.settle(sim.map);
    this.click = 0;
    const p = sim.s.people[this.me];
    this.cam.x = p.x;
    this.cam.y = p.y - 60;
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
        if (e.id === this.me) this.cam.shake(['shotgun', 'massMail', 'capsLock', 'cursor'].includes(e.gun) || e.gun === 'rocket' || e.gun === 'loadBeam' || e.gun === 'hammer' ? 5 : e.gun === 'shield' ? 0 : 1.6);
      } else if (e.t === 'boom') {
        this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.35, max: e.r, color: '#ffb21f' });
        this.spill(e.x, e.y, 26, ['#ffd447', '#ff9a3d', '#e8483f', '#fff3b0'], 230, 9);
        this.cam.shake(7 * Math.max(0, 1 - hyp(e.x - this.cam.x, e.y - this.cam.y) / 500));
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
        this.cam.shake(e.id === this.me ? 16 : 5);
      } else if (e.t === 'freeze') this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.5, max: 210, color: '#bff4ff' });
      else if (e.t === 'gift') {
        this.gifts.push({ x: e.x, y: e.y, hero: e.hero, a: e.a, end: !!e.end, t: 0, id: e.id });
        if (e.hero !== 'octopus' && e.hero !== 'flamingo') this.pose.set(e.id, 0.3);
        if (e.id === this.me && !['octopus', 'flamingo', 'panda', 'owl'].includes(e.hero)) this.cam.shake(4);
      } else if (e.t === 'dart') for (const to of e.to) {
        const d = hyp(to[0] - e.x, to[1] - e.y);
        this.darts.push({ x: e.x, y: e.y, to, look: e.look, t: 0, of: Math.max(0.07, d / (e.look === 'trash' ? 900 : 1500)) });
      }
      else if (e.t === 'land') this.spill(e.x, e.y, 4, ['#fff5dc', '#e9dcc8'], 60, 4);
      else if (e.t === 'fell') { this.spill(e.x, e.y, 12, ['#5a3a7a', '#fff5dc'], 110, 5); if (e.id === this.me) this.cam.shake(8); }
      else if (e.t === 'pick') this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.35, max: 40, color: '#fff5dc' });
      else if (e.t === 'open') this.cam.shake(9);
      else if (e.t === 'again') { this.settle(sim.map); this.bits = []; this.rings = []; this.cam.shake(9); }
      else if (e.t === 'plate') { this.rings.push({ x: e.x, y: e.y, r: 0, t: 0.5, max: 120, color: '#ffd447' }); this.spill(e.x, e.y, 16, ['#ffd447', '#fff6e2'], 150, 5); }
      else if (e.t === 'ram') { this.spill(e.x, e.y, 14, ['#fff', '#ffd447'], 200, 5); this.cam.shake(e.id === this.me ? 14 : 2); }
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
    this.cam.glide(aim.x + look[0], aim.y - 30 + look[1], dt, focus ? 2.5 : 9);
    const hw = this.w / 2 / this.k;
    const hh = this.h / 2 / this.k;
    this.cam.x = hw * 2 > COLS * CELL ? (COLS * CELL) / 2 : Math.max(hw, Math.min(COLS * CELL - hw, this.cam.x));
    this.cam.y = Math.max(hh - 60, Math.min(sim.map.rows * CELL - hh + 60, this.cam.y));
    const f = (this.cam.scale = this.dpr * this.k);
    this.cam.settle(dt, 0, 9);
    const [sx, sy] = this.cam.jitter();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const { map } = sim, { props } = map.plan, ROWS = map.rows;
    g.fillStyle = LOOKS[map.look(this.cam.y / CELL)].top;
    g.fillRect(0, 0, this.el.width, this.el.height);
    g.setTransform(f, 0, 0, f, Math.round((hw - this.cam.x) * f + sx), Math.round((hh - this.cam.y) * f + sy));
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
      if (!img) this.ground.set(c, (img = groundArt(map, c, this.res)));
      g.drawImage(img, 0, c * span, COLS * CELL, span + 0.5);
    }
    for (const c of this.ground.keys()) if (c < c0 - 1 || c > c1 + 1) this.ground.delete(c);
    this.floor(sim, dt, y0, y1);
    this.shafts(sim, (x, y, a) => {
      g.fillStyle = `rgba(255,212,71,${0.75 * Math.sin(a * Math.PI)})`;
      g.fillRect(x - 30, y + a * sim.stage.zone.h * CELL - 5, 60, 10);
    });

    // Everything that stands, from the back to the front.
    const list: [number, () => void][] = [];
    const r0 = Math.max(0, Math.floor(y0 / CELL) - 1);
    const r1 = Math.min(ROWS - 1, Math.ceil(y1 / CELL) + 2);
    for (let r = r0; r <= r1; r++) list.push([(r + 1) * CELL, () => this.wallRow(sim, r)]);
    props.forEach((p, n) => {
      const top = p.r * CELL - this.blocks[n].h;
      const base = (p.r + p.h) * CELL;
      if (base < y0 || top > y1) return;
      // Not to lose the player behind something high.
      const behind = !focus && me.up < p.up * STEP + (p.up ? 0 : 1) && me.y < p.r * CELL && me.y > top - 6 && me.x > p.c * CELL - 8 && me.x < (p.c + p.w) * CELL + 8;
      list.push([base, () => {
        if (behind) g.globalAlpha = 0.6;
        g.drawImage(this.blocks[n].img, p.c * CELL, top, p.w * CELL, p.h * CELL + this.blocks[n].h);
        g.globalAlpha = 1;
      }]);
    });
    map.gates.forEach((q, n) => {
      if (!q || (q.r + 2) * CELL < y0 || q.r * CELL - 60 > y1) return;
      if (this.sunk[n] < 1) list.push([(q.r + q.h) * CELL, () => this.gate(sim, n, q)]);
    });
    for (const q of map.plan.trams ?? []) {
      const x = sim.tram(q), y = q.r * CELL;
      if (x === null || y > y1 + 60 || y + q.h * CELL < y0) continue;
      list.push([(q.r + q.h) * CELL + 0.6, () => g.drawImage(this.cars[q.look], x, y - 46, TRAM.long, q.h * CELL + 46)]);
    }
    this.bars(sim, (q, hp) => list.push([(q.r + q.h) * CELL - 1, () => this.bar(q, hp)]));
    for (const b of s.bytes) if (b.y > y0 - 30 && b.y < y1 + 30) list.push([b.y, () => this.byte(b, mix)]);
    for (const k of s.pickups) if (k.back <= s.tick && k.y > y0 - 40 && k.y < y1 + 40) list.push([k.y, () => this.pickup(k.kind, k.x, k.y, !focus && hyp(k.x - me.x, k.y - me.y) < 190)]);
    for (const b of s.bolts) if (b.y > y0 - 60 && b.y < y1 + 60) list.push([b.kind === 'pin' ? b.y - 8 : b.y, () => this.bolt(b, mix)]);
    for (const w of s.walls) list.push([w.y, () => (w.dam ? dam(g, w) : this.fire(w))]);
    for (const q of s.pals) if (q.y > y0 - 60 && q.y < y1 + 60) list.push([q.kind === 'squirrel' ? q.y + 60 : q.y, () => this.pal(q, mix)]);
    for (const p of s.people) if (p.hero === 'lemur' && p.human && !p.escaped) p.trail.slice(1).forEach(([x, y], n) => list.push([y - 1, () => this.link(p, x, y, n)]));
    for (const p of s.people) if (!p.escaped && p.y > y0 - 80 && p.y < y1 + 100) list.push([this.front(sim, p) + (p.human && sim.over(p.x, p.y) ? 200 : 0), () => this.person(sim, p, mix)]);
    for (const z of s.popups) if (z.y > y0 - 80 && z.y < y1 + 100) list.push([this.front(sim, z), () => this.popup(sim, z, mix)]);
    list.sort((a, b) => a[0] - b[0]);
    g.imageSmoothingEnabled = false;
    for (const [, fn] of list) fn();

    const dark = this.dark(sim);
    if (dark < y1) { g.fillStyle = '#0b0618b8'; g.fillRect(x0 - 20, dark, hw * 2 + 40, y1 - dark + 20); }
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
    if (b.up > 1) for (const q of sim.plan.props) if (q.up && b.x > q.c * CELL - 13 && b.x < (q.c + q.w) * CELL + 13 && b.y > q.r * CELL - 13 && b.y < (q.r + q.h) * CELL + 13 && b.up > q.up * STEP - 8) y = Math.max(y, (q.r + q.h) * CELL + 0.5);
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
    sim.plan.stages.forEach((st, n) => {
      if (st.bridge && st.bridge.r * CELL < y1 && (st.bridge.r + st.bridge.h) * CELL > y0) this.bridge(sim, dt, n, st.bridge);
      if (st.ring && st.ring.y > y0 - 250 && st.ring.y < y1 + 250) this.captcha(s, n, st.ring);
    });
    if (sim.stage.kind === 'plates') sim.stage.rooms!.forEach((q, n) => this.plate(q, s.plates[n] ?? 0, s.phase === 'hold'));
    for (const q of sim.plan.trams ?? []) if (q.r * CELL < y1 && (q.r + q.h) * CELL > y0) {
      // Lights along the rails before something comes.
      if (sim.tram(q) !== null || sim.tram(q, TRAM.warn) === null || Math.floor(this.t * 8) % 2) continue;
      g.fillStyle = '#ff3d4d';
      for (let x = 20; x < COLS * CELL; x += 80) for (const y of [q.r * CELL - 6, (q.r + q.h) * CELL - 6]) { g.beginPath(); g.arc(x, y + 6, 8, 0, TAU); g.fill(); }
    }
    const { pad } = sim.plan;
    if (pad && pad.y > y0 - 200 && pad.y < y1 + 200) this.exit(sim, pad);
    if (sim.map.stand) s.bars.forEach((_, n) => this.sill(sim, n));
    for (const [c, r, from] of sim.stage.vents) {
      if (sim.map.stand && (s.phase === 'run' || s.done < from)) {
        // Still shut, so that everybody can see where they will come from.
        const [x, y] = [c * CELL + 20, r * CELL + 20];
        if (y < y0 - 60 || y > y1 + 60) continue;
        g.fillStyle = '#1a0b2499'; g.beginPath(); g.ellipse(x, y, 30, 20, 0, 0, TAU); g.fill();
        // Soon it is not shut any more.
        g.strokeStyle = s.done > from - 0.06 && from && Math.floor(this.t * 5) % 2 ? '#ff5a3c' : '#a58aa6'; g.lineWidth = 4;
        g.beginPath(); g.ellipse(x, y, 30, 20, 0, 0, TAU); for (const i of [-15, 0, 15]) { g.moveTo(x + i, y - 15); g.lineTo(x + i, y + 15); } g.stroke();
        continue;
      }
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

  /** The bridge comes in tile by tile. */
  private bridge(sim: Sim, dt: number, at: number, q: Rect): void {
    const { g } = this;
    const { s } = sim;
    const tiles = this.tiles[at];
    const [x0, y0] = [q.c * CELL, q.r * CELL];
    const there = s.stage > at ? q.h : s.stage === at ? s.bridge : 0;
    for (let n = 0; n < q.h; n++) {
      const r = q.r + q.h - 1 - n;
      const y = r * CELL;
      if (n < there) tiles[n] = Math.min(1.6, tiles[n] + dt * 2.6);
      if (sim.plan.holes.some((o) => o.r === r && o.c === q.c)) {
        // One row never loads. It shows once there are tiles on both sides.
        if (n < there) { g.fillStyle = '#ffd447'; g.fillRect(x0, y - 5, q.w * CELL, 5); g.fillRect(x0, y + CELL, q.w * CELL, 5); }
        continue;
      }
      if (!tiles[n]) continue;
      for (let c = 0; c < q.w; c++) for (let i = 0; i < 4; i++) {
        const a = Math.max(0, Math.min(1, tiles[n] - chance(c, r, i) * 0.6));
        if (!a) continue;
        const z = 20 * a;
        g.fillStyle = bridgeColor(q, c, r, i);
        g.fillRect(x0 + c * CELL + (i & 1) * 20 + (20 - z) / 2, y + (i >> 1) * 20 + (20 - z) / 2 - (1 - a) * 60, z + 0.4, z + 0.4);
      }
      if (n === there - 1 && n < q.h - 1) { g.fillStyle = '#fff5dc'; g.fillRect(x0, y, q.w * CELL, 4); }
    }
    if (s.stage === at && !there) {
      g.strokeStyle = '#fff5dc77'; g.lineWidth = 3; g.setLineDash([12, 10]);
      g.strokeRect(x0, y0, q.w * CELL, q.h * CELL);
      g.setLineDash([]);
    }
  }
  /** A switch to stand on. It fills from the middle, and has a tick once it stays down. */
  private plate(q: Rect, full: number, on: boolean): void {
    const { g } = this, [x, y, w, h] = [q.c * CELL + 6, q.r * CELL + 6, q.w * CELL - 12, q.h * CELL - 12], done = full >= 1;
    g.fillStyle = '#2b1a30'; g.beginPath(); g.roundRect(x, y, w, h, 14); g.fill();
    g.fillStyle = done ? '#2f9e77' : '#5d4a5c'; g.beginPath(); g.roundRect(x + 7, y + 7, w - 14, h - 14, 9); g.fill();
    if (!done) { g.fillStyle = '#ffd447'; g.beginPath(); g.roundRect(x + 7, y + 7 + (h - 14) * (1 - full), w - 14, (h - 14) * full, 6); g.fill(); }
    g.strokeStyle = done ? '#fff6e2' : on && Math.floor(this.t * 4) % 2 ? '#fff' : '#ffd447'; g.lineWidth = 5; g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, 12); g.stroke();
    const [cx, cy] = [x + w / 2, y + h / 2];
    g.strokeStyle = '#fff6e2'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath();
    if (done) { g.moveTo(cx - 20, cy); g.lineTo(cx - 5, cy + 15); g.lineTo(cx + 22, cy - 17); } else { g.arc(cx, cy, 19, -0.9, Math.PI + 0.9); g.moveTo(cx, cy - 26); g.lineTo(cx, cy - 4); }
    g.stroke(); g.lineCap = 'butt';
  }
  private captcha(s: State, at: number, { x, y, r }: Ring): void {
    const { g } = this;
    const done = s.stage > at ? 1 : s.stage === at && s.phase === 'hold' ? s.done : 0;
    g.fillStyle = '#fff6e2'; g.globalAlpha = 0.28;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 7; g.strokeStyle = '#7a3329aa'; g.stroke();
    g.strokeStyle = done >= 1 ? '#fff6e2' : '#2f7de1'; g.lineWidth = 9;
    g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * done); g.stroke();
    const sign = y + 118;
    g.fillStyle = '#fffdf5'; g.beginPath(); g.roundRect(x - 118, sign - 32, 236, 64, 6); g.fill();
    g.strokeStyle = '#c9a985'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#43292c'; g.lineWidth = 3; g.strokeRect(x - 100, sign - 14, 28, 28);
    if (done >= 1) { g.strokeStyle = '#2f9e77'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 96, sign); g.lineTo(x - 87, sign + 9); g.lineTo(x - 70, sign - 14); g.stroke(); }
    g.font = `800 25px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#43292c';
    g.fillText(T.captcha, x - 58, sign + 1, 164);
  }
  /** The way out: a new tab, a file to open, or whatever else the pointer clicks in the end. */
  private exit(sim: Sim, { x, y, r }: Ring): void {
    const { g } = this;
    const board = sim.s.phase === 'board';
    const hot = board ? 0.5 + 0.5 * Math.sin(this.t * 9) : 0;
    g.fillStyle = '#98563a'; g.beginPath(); g.roundRect(x - r, y - r + 10, r * 2, r * 2, 38); g.fill();
    g.fillStyle = board ? `rgb(${47 + hot * 60},${125 + hot * 60},225)` : '#fffdf5';
    g.beginPath(); g.roundRect(x - r, y - r, r * 2, r * 2, 38); g.fill();
    g.strokeStyle = board ? '#fffdf5' : '#e9c684'; g.lineWidth = 6; g.beginPath(); g.roundRect(x - r + 12, y - r + 12, r * 2 - 24, r * 2 - 24, 28); g.stroke();
    g.fillStyle = board ? '#fffdf5' : '#c4744c';
    if (sim.plan.exit === 'heli') { g.lineWidth = 9; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(x, y - 22, 52, 0, TAU); g.stroke(); g.fillRect(x - 24, y - 50, 12, 56); g.fillRect(x + 12, y - 50, 12, 56); g.fillRect(x - 14, y - 28, 28, 12); }
    else if (sim.plan.exit === 'tab') { g.fillRect(x - 40, y - 34, 80, 16); g.fillRect(x - 8, y - 66, 16, 80); }
    else {
      // An arrow up and out of a box.
      g.beginPath(); g.moveTo(x, y - 74); g.lineTo(x + 34, y - 38); g.lineTo(x + 10, y - 38); g.lineTo(x + 10, y - 6); g.lineTo(x - 10, y - 6); g.lineTo(x - 10, y - 38); g.lineTo(x - 34, y - 38); g.fill();
      g.fillRect(x - 48, y - 18, 14, 34); g.fillRect(x + 34, y - 18, 14, 34); g.fillRect(x - 48, y + 8, 96, 14);
    }
    g.font = `900 27px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(T.maps.exits[sim.plan.exit], x, y + 62, 210);
  }
  /** The shafts beside a cabin that is on its way: calls `lamp` for every light that goes by, 0 at the top and 1 at the bottom of the shaft. */
  shafts(sim: Sim, lamp: (x: number, y: number, at: number) => void): void {
    const { s } = sim, { zone, kind, look } = sim.stage;
    if (kind !== 'ride' || s.phase !== 'hold') return;
    for (const c of look ? [zone.c + 4, zone.c + zone.w - 4] : [zone.c + 3, zone.c + zone.w - 3]) for (let n = 0; n < 4; n++) lamp(c * CELL, zone.r * CELL, (n / 4 + this.t * (look ? 1.15 : 0.55)) % 1);
  }
  /** From where on down the lights are out, on the map where every place goes dark once it has been held. */
  dark(sim: Sim): number {
    const gate = sim.plan.exit === 'full' ? sim.plan.stages[sim.s.stage - 1]?.gate : null;
    return gate ? (gate.r + gate.h) * CELL : Infinity;
  }
  private bars(sim: Sim, each: (q: Rect, hp: number) => void): void {
    sim.s.bars.forEach((hp, n) => { if (hp > 0) each(sim.stage.bars![n], barLeft(sim, n)); });
  }
  /** Two planks across a door. The more they are clawed at, the more they hang down. */
  private bar(q: Rect, hp: number): void {
    const { g } = this;
    const [x, y, w] = [q.c * CELL, (q.r + q.h) * CELL - 6, q.w * CELL];
    const lean = (1 - hp) * 0.09;
    if (q.h > q.w) { this.barAlong(q, hp); return; }
    g.fillStyle = '#0003'; g.fillRect(x, y - 3, w, 8);
    for (const e of [x, x + w - 9]) { g.fillStyle = '#6b3d22'; g.fillRect(e, y - 44, 9, 46); g.fillStyle = '#8d5630'; g.fillRect(e, y - 44, 4, 46); }
    for (const [up, tip] of [[31, lean], [14, -lean]]) {
      g.save(); g.translate(x + w / 2, y - up); g.rotate(tip);
      g.fillStyle = '#94582f'; g.fillRect(-w / 2 - 3, -6, w + 6, 14); g.fillStyle = '#e6b06f'; g.fillRect(-w / 2 - 3, -7, w + 6, 9);
      // Claw marks.
      g.strokeStyle = '#5a3018'; g.lineWidth = 2;
      for (let i = 0; i < (1 - hp) * 9; i++) { const c = (chance(i, up) - 0.5) * (w - 12); g.beginPath(); g.moveTo(c + 3, -7); g.lineTo(c - 3, 6); g.stroke(); }
      g.restore();
    }
    g.fillStyle = '#1a0b2499'; g.fillRect(x + w / 2 - 25, y - 56, 50, 7);
    g.fillStyle = hp > 0.4 ? '#ffd447' : '#ff5a3c'; g.fillRect(x + w / 2 - 24, y - 55, 48 * hp, 5);
  }

  /** The same across a door in a wall to the side, seen from above. */
  private barAlong(q: Rect, hp: number): void {
    const { g } = this, x = (q.c + q.w / 2) * CELL, y = q.r * CELL - 30, h = q.h * CELL;
    g.fillStyle = '#0003'; g.fillRect(x - 8, y + 34, 24, h - 6);
    for (const [side, tip] of [[-8, 1], [5, -1]]) {
      g.save(); g.translate(x + side, y + h / 2); g.rotate(tip * (1 - hp) * 0.07);
      g.fillStyle = '#94582f'; g.fillRect(-5, -h / 2, 11, h + 12); g.fillStyle = '#e6b06f'; g.fillRect(-5, -h / 2, 7, h + 12);
      g.strokeStyle = '#5a3018'; g.lineWidth = 2;
      for (let i = 0; i < (1 - hp) * 9; i++) { const c = (chance(i, side + 20) - 0.5) * (h - 12); g.beginPath(); g.moveTo(-5, c + 3); g.lineTo(6, c - 3); g.stroke(); }
      g.restore();
    }
    for (const e of [y, y + h - 9]) { g.fillStyle = '#6b3d22'; g.fillRect(x - 13, e + 14, 26, 18); g.fillStyle = '#8d5630'; g.fillRect(x - 13, e, 26, 15); }
    g.fillStyle = '#1a0b2499'; g.fillRect(x - 25, y - 12, 50, 7);
    g.fillStyle = hp > 0.4 ? '#ffd447' : '#ff5a3c'; g.fillRect(x - 24, y - 11, 48 * hp, 5);
  }
  /** Where a door can be barred: a dashed strip on the floor, which fills up while somebody is at it and is grey as long as it cannot be done again. */
  private sill(sim: Sim, n: number): void {
    const { g } = this, { s } = sim, q = sim.stage.bars![n];
    if (s.bars[n] > 0) return;
    const wait = s.rest[n] / STAND.rest, flat = q.w > q.h;
    const [x, y, w, h] = flat ? [q.c * CELL + 4, (q.r + q.h / 2) * CELL - 9, q.w * CELL - 8, 18] : [(q.c + q.w / 2) * CELL - 9, q.r * CELL + 4, 18, q.h * CELL - 8];
    g.fillStyle = wait > 0 ? '#1a0b2466' : '#58b7ff44'; g.fillRect(x, y, w, h);
    const full = wait > 0 ? 1 - wait : s.built[n] / STAND.build;
    g.fillStyle = wait > 0 ? '#9b8297' : '#ffd447';
    if (flat) g.fillRect(x, y, w * full, h); else g.fillRect(x, y + h * (1 - full), w, h * full);
    g.strokeStyle = wait > 0 ? '#9b8297' : '#8fd6ff'; g.lineWidth = 3; g.setLineDash([10, 7]); g.strokeRect(x, y, w, h); g.setLineDash([]);
  }

  private wallRow(sim: Sim, r: number): void {
    const { g } = this;
    const k = LOOKS[sim.map.look(r)], ROWS = sim.map.rows, { inner } = sim.map;
    const wall = (c: number, q: number) => q < 0 || q >= ROWS || c < 0 || c >= COLS || (sim.grid[q * COLS + c] === WALL && !inner[q * COLS + c]);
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

  private gate(sim: Sim, n: number, q: Rect): void {
    const { g } = this;
    const done = gateDone(sim, n);
    const x = q.c * CELL;
    const w = q.w * CELL;
    const h = 62 * (1 - this.sunk[n]);
    const y = q.r * CELL - h;
    const d = q.h * CELL;
    g.fillStyle = '#9fb0c9'; g.fillRect(x, y + d, w, h);
    g.fillStyle = '#e9eef7'; g.fillRect(x, y, w, d);
    g.fillStyle = '#2f7de1'; g.fillRect(x, y, w, 22);
    g.fillStyle = '#fff'; g.font = `800 14px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(sim.plan.stages[n] ? T.maps.say[sim.plan.stages[n].say][4] : T.shop.shop, x + 10, y + 12, w - 40);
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
    const z = b.n > 1 ? 20 : 14;
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 2, z * 0.5, z * 0.22, 0, 0, TAU); g.fill();
    byteIcon(g, x, y - z * 0.6 - Math.abs(Math.sin(this.t * 4 + b.id)) * 4, z, this.t * 0.6 + b.id * 0.37);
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
    const moving = hyp(p.mx, p.my) > 0.1 && !p.down && !p.turn;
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
    g.strokeStyle = '#1a0b24cc'; g.strokeText(this.called(p.id), x, y - p.up - 68);
    g.fillStyle = mine ? '#ffd447' : p.human ? '#fff' : '#c8ff4a'; g.fillText(this.called(p.id), x, y - p.up - 68);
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
    const small = q.kind === 'squirrel';
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y + 1, small ? 7 : 16, small ? 3 : 7, 0, 0, TAU); g.fill();
    g.save();
    g.translate(x, y);
    if (q.kind === 'mail') mail(g, q, this.t);
    else {
      if (small) g.translate(0, -14 + Math.sin(this.t * 11 + q.id) * 4);
      if (q.t < 1 && Math.floor(q.t * 14) % 2) g.globalAlpha = 0.45;
      if (q.kind === 'clone') g.globalAlpha *= 0.8;
      this.body(this.team, CAST.indexOf(small ? 'squirrel' : q.kind === 'duck' ? 'duck' : 'kangaroo'), q.kind === 'duck' || small ? 0 : q.face < 0 ? 2 : 1, small || (q.kind === 'clone' && q.cd > 0.25) ? 3 : Math.floor(this.t * 8) % 2, small ? 0.52 : q.kind === 'duck' ? 0.85 + 0.1 * Math.sin(this.t * (q.t < 1 ? 40 : 10)) : 1.1);
    }
    g.restore();
  }
  /** One part of the lemur's body. */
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
    if (this.map !== sim.map) this.enter(sim.map);
    this.t += dt;
    if (this.click > 0) this.click += dt;
    // A door that has shut again behind everybody comes up faster than it went.
    sim.map.gates.forEach((q, n) => {
      if (!q) return;
      const shut = sim.grid[q.r * COLS + q.c] === GATE;
      if (gateDone(sim, n) >= 1) this.sunk[n] = Math.max(0, Math.min(1, this.sunk[n] + dt * (shut && sim.s.stage > n ? -4 : 1.1)));
    });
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
    const PAD = sim.plan.pad;
    if (!PAD || s.stage !== sim.map.last || (s.phase === 'run' && !this.click)) return;
    const { g } = this;
    const near = s.phase === 'hold' ? s.done : 1;
    let lift = 1000 * (1 - near) ** 1.6 + 130 + Math.sin(this.t * 2.4) * 7;
    if (s.phase === 'board' && s.board < 0.35) lift *= s.board / 0.35;
    if (s.phase === 'over') lift = s.escaped ? 0 : lift;
    if (sim.plan.exit === 'heli') {
      // It comes down on its place, and takes off with everybody.
      const up = s.phase === 'hold' ? 900 * (1 - near) ** 1.3 + 90 : s.phase === 'board' ? 90 : s.escaped ? 90 + this.click * 420 : 90;
      g.fillStyle = '#1a0b2444'; g.beginPath(); g.ellipse(PAD.x, PAD.y + 14, Math.max(30, 120 - up * 0.05), Math.max(14, 50 - up * 0.02), 0, 0, TAU); g.fill();
      this.heli(PAD.x, PAD.y - up + Math.sin(this.t * 2.4) * 5);
      return;
    }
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

  /** Which way it is to the ring or the button that one has to stand on now, for whoever does not. */
  spotToBe(sim: Sim, me: Person): [number, number] | null {
    if (sim.s.phase === 'hold' && sim.stage.kind === 'plates') {
      // To the nearest switch that still needs somebody.
      if (sim.stage.rooms!.some((o, n) => !(sim.s.plates[n] >= 1) && has(o, me.x, me.y))) return null;
      const [x, y] = sim.along(sim.goal, me.x, me.y);
      return [x, y];
    }
    const q = sim.s.phase === 'board' ? sim.plan.pad : sim.s.phase === 'hold' ? sim.stage.ring : null;
    return q && hyp(q.x - me.x, q.y - me.y) > q.r ? [q.x - me.x, q.y - me.y] : null;
  }
  /** A small arrow next to the player: where to go, or whom to go after. */
  private guide(sim: Sim, me: Person, demo: boolean): void {
    if (demo || me.escaped || me.turn || me.down) return;
    const s = sim.s;
    let v: [number, number, unknown?];
    if (!me.human) v = sim.along(sim.scents, me.x, me.y);
    else if (sim.map.stand) return;
    else if (s.phase === 'run') v = sim.along(sim.goal, me.x, me.y);
    else { const to = this.spotToBe(sim, me); if (!to) return; v = to; }
    const { g } = this;
    const d = 64 + Math.sin(this.t * 6) * 4;
    const n = hyp(v[0], v[1]);
    if (!n) return;
    this.turnTo(Math.atan2(v[1], v[0]));
    g.save();
    g.translate(me.x + Math.cos(this.way) * d, me.y - 14 + Math.sin(this.way) * d);
    g.rotate(this.way);
    g.fillStyle = me.human ? '#ffd447' : '#c8ff4a'; g.strokeStyle = '#2b1a30'; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(13, 0); g.lineTo(-8, -11); g.lineTo(-3, 0); g.lineTo(-8, 11); g.closePath(); g.stroke(); g.fill();
    g.restore();
  }
  private heli(x: number, y: number): void {
    const { g } = this, box = (c: string, a: number, b: number, w: number, h: number, r = 8) => { g.fillStyle = c; g.beginPath(); g.roundRect(x + a, y + b, w, h, r); g.fill(); };
    box('#2b1a30', 55, -44, 128, 24); box('#e8483f', 55, -41, 124, 16); box('#2b1a30', 160, -78, 28, 48, 6); box('#ffd447', 164, -74, 20, 34, 4);
    box('#2b1a30', -92, -74, 172, 82, 34); box('#e8483f', -88, -70, 164, 74, 30); box('#9c2430', -88, -22, 164, 26, 13);
    box('#22304a', -82, -62, 62, 36, 16); box('#a9dcf5', -77, -57, 52, 26, 12); box('#22304a', -6, -60, 60, 62, 6); box('#ffe9a8', 0, -54, 48, 50, 4);
    for (const a of [-60, 34]) box('#2b1a30', a, 4, 8, 18, 0); box('#2b1a30', -92, 20, 170, 8, 4);
    box('#2b1a30', -12, -92, 12, 22, 2);
    const w = 150 * Math.abs(Math.cos(this.t * 26)) + 24;
    g.globalAlpha = 0.35; box('#fff6e2', -6 - 170, -98, 340, 9, 4); g.globalAlpha = 1; box('#2b1a30', -6 - w, -97, w * 2, 7, 3);
    g.save(); g.translate(x + 174, y - 56); g.rotate(this.t * 31); g.fillStyle = '#2b1a30'; g.fillRect(-26, -3, 52, 6); g.restore();
  }
  way = 0;
  turnTo(a: number): void {
    this.way += angDiff(a, this.way) * 0.14;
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
    if (sim.map.stand) {
      // Nobody gets anywhere here, so it is the time that goes by, minute after minute.
      const all = sim.stage.time / 60;
      g.fillStyle = '#1a0b24aa'; g.beginPath(); g.roundRect(6, 46, W - 12, 12, 6); g.fill();
      if (s.done) { g.fillStyle = s.done >= 1 - 1 / all ? '#ff5a3c' : '#ffd447'; g.beginPath(); g.roundRect(6, 46, Math.max(12, (W - 12) * s.done), 12, 6); g.fill(); }
      g.fillStyle = '#fff6e2';
      for (let n = 1; n < all; n++) g.fillRect(6 + ((W - 12) * n) / all - 1.5, 44, 3, 16);
      return;
    }
    // On a map in chapters the strip only shows this one.
    const { last } = sim.map, from = sim.chapters[sim.chapter], to = (sim.chapters[sim.chapter + 1] ?? last + 1) - 1, { stages } = sim.plan;
    const top = to === last ? sim.map.top : stages[to].post.r * CELL, foot = from ? (stages[from - 1].zone.r + 3) * CELL : sim.map.foot;
    const at = (y: number) => 12 + (1 - Math.max(0, Math.min(1, (y - top) / (foot - top)))) * (W - 24);
    g.fillStyle = '#1a0b24aa'; g.beginPath(); g.roundRect(6, 46, W - 12, 12, 6); g.fill();
    if (s.crash < foot) { g.fillStyle = '#2f7de1'; g.beginPath(); g.roundRect(6, 46, Math.max(6, at(s.crash) - 6), 12, 6); g.fill(); }
    sim.plan.stages.forEach((st, n) => {
      if (n < from || n > to) return;
      const x = at(n === to ? top : (st.post.r + st.post.h / 2) * CELL);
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
