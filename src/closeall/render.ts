// Draws the game on one canvas: the page behind the way, everybody on it, and what flies about.
// The bars, items and words around it are ordinary elements, see main.ts.
import PICTURES from 'virtual:fighters';
import { Bits, FONT, Figures, fillWindow, words, type Pose } from '../engine';
import { byDepth, shadow } from './ground';
import { View } from './view';
import { BACK, BOSS, BURST, CHAIN, DEPTH, DOWN, FOE, FORWARD, HZ, LENGTH, POSES, STATS, STRETCHES, TIMER, UP, WIDE, left, type FoeId, type HeroId, type ItemId, type PoseName } from './data';
import { INK, drawFoe, type FoePose } from './foe-art';
import { isHero, sizeOf, type Body, type Ev, type Sim, type Thing } from './sim';
import { T } from './words';

const PX = 2.4;
const TAU = Math.PI * 2;
const SUN = '#ffd43b';
const HOT = '#ff4d5e';

const figures = new Figures<HeroId>(58, 68, 29, 65);
export const load = (): Promise<void> => figures.load(PICTURES);
export const picture = (h: HeroId): HTMLImageElement => figures.picture(h);

type Mine = 'card' | 'wave' | 'word';
/** The game's own: scraps of a window that fall, a ring that lies on the ground, and words with a dark edge. */
const newBits = () => new Bits<Mine>(INK, {
  card: (g, b) => { const gone = b.of - b.t; g.save(); g.translate(b.x, b.y + 750 * gone * gone); g.rotate((b.a ?? 0) + b.t * 9); g.fillStyle = b.color; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.rect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); g.fill(); g.stroke(); g.restore(); },
  wave: (g, b, u) => { const r = b.r * (1 - u * u * 0.7); g.beginPath(); g.ellipse(b.x, b.y, r, r / 2, 0, 0, TAU); g.lineWidth = 12 * u + 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 11 * u; g.strokeStyle = b.color; g.stroke(); },
  word: (g, b) => words(g, b.word ?? '', b.x, b.y, b.r, b.color, INK),
});

/** The largest font up to `size` in which something is no wider than `most`. */
function fit(g: CanvasRenderingContext2D, word: string, size: number, most: number): void {
  g.font = `900 ${size}px ${FONT}`;
  const w = g.measureText(word).width;
  if (w > most) g.font = `900 ${Math.floor((size * most) / w)}px ${FONT}`;
}

export function itemIcon(g: CanvasRenderingContext2D, item: ItemId, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r / 22, r / 22);
  g.lineWidth = 3.4;
  g.strokeStyle = INK;
  g.lineJoin = g.lineCap = 'round';
  if (item === 'coffee') {
    g.beginPath(); g.arc(12, 0, 7, -1.4, 1.4); g.stroke();
    g.beginPath(); g.roundRect(-15, -9, 27, 26, [2, 2, 9, 9]); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
    g.fillStyle = '#8a4f2a'; g.fillRect(-12, -6, 21, 6);
    g.strokeStyle = '#8c98bd'; g.beginPath(); g.moveTo(-7, -13); g.quadraticCurveTo(-11, -17, -7, -21); g.moveTo(3, -13); g.quadraticCurveTo(-1, -17, 3, -21); g.stroke();
  } else if (item === 'lag') {
    g.beginPath(); g.moveTo(-13, -17); g.lineTo(13, -17); g.lineTo(-13, 17); g.lineTo(13, 17); g.closePath(); g.fillStyle = '#7fdcff'; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-16, -17); g.lineTo(16, -17); g.moveTo(-16, 17); g.lineTo(16, 17); g.lineWidth = 5; g.stroke();
  } else { g.beginPath(); g.moveTo(5, -20); g.lineTo(-13, 4); g.lineTo(-1, 4); g.lineTo(-5, 20); g.lineTo(13, -5); g.lineTo(1, -5); g.closePath(); g.fillStyle = SUN; g.fill(); g.stroke(); }
  g.restore();
}

export class Stage {
  private g: CanvasRenderingContext2D;
  private cam = new View();
  private bits = newBits();
  phone = false;
  private from = new Map<number, [number, number, number]>();
  private flash = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private c: HTMLCanvasElement) { this.g = c.getContext('2d')!; this.fit(); }
  fit(): void {
    fillWindow(this.c);
    // On a phone closer, with less of the page above and a little room below for the thumbs.
    this.cam.fit(this.c, this.phone ? 640 : 900, this.phone ? 896 : 900, 1900);
  }
  reset(sim: Sim): void { this.bits.clear(); this.from.clear(); this.flash = 0; this.cam.jump(sim.me.x, ...this.ends(sim)); }
  /** What the camera may show. */
  private ends(sim: Sim): [number, number] {
    const [l, r] = sim.bounds();
    // On a phone it may look past the ends, so that nobody fights behind the buttons.
    const [before, after] = this.phone ? [190, 290] : [30, 30];
    return sim.s.locked ? [l - before, r + after] : [Math.max(this.phone ? -190 : 0, l), Math.min(LENGTH, r) + (this.phone ? 290 : 0)];
  }
  /** Call before every step, so that what is drawn can lie between two of them. */
  remember(sim: Sim): void { this.from.clear(); for (const b of sim.s.bodies) this.from.set(b.id, [b.x, b.y, b.z]); }

  // ---- what happened ------------------------------------------------------------------------------
  events(sim: Sim): void {
    const bits = this.bits;
    const me = sim.me;
    for (const e of sim.events) {
      const b = 'id' in e ? sim.find(e.id) : undefined;
      const [x, y] = b ? [b.x, BACK + b.y - b.z] : [0, 0];
      switch (e.e) {
        case 'jump': case 'land': bits.puff(x, y, 4); break;
        case 'fell': bits.puff(x, y, 9, '#ffffff', 220); if (b?.kind === 'boss') this.cam.shake(18); break;
        case 'hit': {
          const [hx, hy] = [e.x, BACK + e.y - e.z];
          const mine = e.by === me.id || e.id === me.id;
          bits.add({ kind: 'star', x: hx, y: hy, r: e.big ? 64 : 40, color: e.id === me.id ? HOT : e.big ? '#ff8a3d' : SUN, t: e.big ? 0.2 : 0.13, a: Math.random() * TAU });
          for (let i = 0; i < (e.big ? 9 : 4); i++) { const a = Math.random() * TAU; const v = 260 + Math.random() * 480; bits.add({ kind: 'line', x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.2, r: 5, color: '#fff3b0' }); }
          if (mine) { bits.add({ kind: 'word', x: hx + (Math.random() - 0.5) * 40, y: hy - 40, vy: -90, t: 0.6, r: e.big ? 34 : 25, word: `${Math.max(1, Math.round(e.dmg))}`, color: e.id === me.id ? HOT : e.big ? SUN : '#ffffff' }); if (e.big) this.cam.shake(e.id === me.id ? 11 : 7); }
          break;
        }
        case 'gone': {
          const h = FOE[e.kind].h;
          for (let i = 0; i < (e.kind === 'boss' ? 40 : 9); i++) bits.add({ kind: 'card', x: e.x + (Math.random() - 0.5) * h, y: BACK + e.y - e.z - Math.random() * h, vx: (Math.random() - 0.5) * 620, vy: -160 - Math.random() * 420, t: 0.7, r: 5 + Math.random() * 8, a: Math.random() * TAU, color: ['#ffffff', '#5b8df0', '#ffd43b', '#ff6b7c'][i % 4] });
          if (e.kind === 'boss') this.cam.shake(24);
          break;
        }
        case 'boom': {
          const hue = e.what === 'slam' ? '#ffffff' : e.what === 'timer' ? '#ff8a3d' : HOT;
          bits.add({ kind: 'wave', x: e.x, y: BACK + e.y, r: e.r, color: hue, t: 0.36 });
          bits.puff(e.x - e.r * 0.5, BACK + e.y, 8, '#ffffff', 300);
          bits.puff(e.x + e.r * 0.5, BACK + e.y, 8, '#ffffff', 300);
          if (e.what === 'timer') bits.add({ kind: 'star', x: e.x, y: BACK + e.y - 50, r: 130, color: '#ff8a3d', t: 0.26, a: 0.2 });
          this.cam.shake(e.what === 'slam' ? 8 : 15);
          break;
        }
        case 'burst': bits.add({ kind: 'wave', x, y: y - 40, r: BURST.r, color: SUN, t: 0.3 }); break;
        case 'move': bits.add({ kind: 'word', x, y: y - 170, vy: -50, t: 0.9, r: 32, word: T.move(T.heroes[b!.kind as HeroId][e.trick]), color: SUN }); break;
        case 'empty': bits.add({ kind: 'word', x, y: y - 170, vy: -40, t: 0.7, r: 22, word: T.empty, color: '#d5dcff' }); break;
        case 'full': bits.add({ kind: 'word', x, y: y - 170, vy: -40, t: 1, r: 22, word: T.full, color: '#ffffff' }); break;
        case 'dazed': bits.add({ kind: 'word', x, y: y - 300, vy: -30, t: 1.5, r: 36, word: T.dazed, color: SUN }); this.cam.shake(10); break;
        case 'back': bits.add({ kind: 'ring', x, y: y - 50, r: 100, color: '#7fdcff', t: 0.45 }); break;
        case 'used': if (e.item === 'cut') { this.flash = 1; this.cam.shake(16); } else bits.add({ kind: 'ring', x, y: y - 50, r: 170, color: e.item === 'coffee' ? '#5be39a' : '#7fdcff', t: 0.5 }); break;
      }
    }
  }

  // ---- one picture ----------------------------------------------------------------------------------
  draw(sim: Sim, between: number, dt: number): void {
    const g = this.g;
    const cam = this.cam;
    const s = sim.s;
    cam.follow(sim.me.x + sim.me.face * 60, ...this.ends(sim), dt, s.locked ? 5 : 6);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#e9edf7';
    g.fillRect(0, 0, this.c.width, this.c.height);
    cam.settle(dt);
    cam.look(g, 0.5);
    this.far();
    cam.look(g);
    this.page();
    if (s.laggy) { g.fillStyle = `rgba(80,190,255,${Math.min(0.16, s.laggy / 300)})`; g.fillRect(cam.x - 40, cam.y - 40, cam.w + 80, cam.h + 80); }
    this.warnings(sim);
    const all = s.bodies.filter((b) => b.x > cam.x - 240 && b.x < cam.x + cam.w + 240 && !(b.team === 1 && b.act.do === 'out'));
    const at = new Map(all.map((b) => [b, this.place(b, between)]));
    for (const b of all) { const [x, y, z] = at.get(b)!; shadow(g, x, BACK + y, sizeOf(b).w * 1.15, z); }
    type Any = { y: number; b?: Body; t?: Thing };
    const list: Any[] = [...all.map((b) => ({ y: at.get(b)![1], b })), ...s.things.map((t) => ({ y: t.y, t }))];
    for (const o of byDepth(list, (q) => q.b === sim.me)) { if (o.b) { const [x, y, z] = at.get(o.b)!; if (isHero(o.b)) this.hero(sim, o.b, x, BACK + y - z); else this.foe(sim, o.b, x, BACK + y - z); } else this.thing(sim, o.t!); }
    this.bits.draw(g, dt);
    if (this.flash > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,255,255,${this.flash * (this.still ? 0.25 : 0.7)})`; g.fillRect(0, 0, this.c.width, this.c.height); this.flash = Math.max(0, this.flash - dt * 3.5); }
  }
  private place(b: Body, k: number): [number, number, number] {
    const f = this.from.get(b.id);
    return f && Math.abs(f[0] - b.x) < 90 ? [f[0] + (b.x - f[0]) * k, f[1] + (b.y - f[1]) * k, f[2] + (b.z - f[2]) * k] : [b.x, b.y, b.z];
  }

  // ---- the page -----------------------------------------------------------------------------------------
  private far(): void {
    const g = this.g;
    const x0 = this.cam.x * 0.5;
    for (let i = Math.floor((x0 - 300) / 420); i * 420 < x0 + this.cam.w + 100; i++) { const h = 180 + ((i * 97) % 5 + 5) % 5 * 38; g.fillStyle = '#dde4f2'; g.beginPath(); g.roundRect(i * 420 + 40, BACK - 90 - h, 300, h + 60, 16); g.fill(); g.fillStyle = '#d1daec'; for (let k = 0; k < 3; k++) g.fillRect(i * 420 + 66, BACK - 60 - h + k * 26, 220 - k * 44, 9); }
  }
  private page(): void {
    const g = this.g;
    const { x: cx, w: cw } = this.cam;
    const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const top = BACK - 62;
    const HUES = [['#2f49e0', '#8fb4ff', '#bfe5ff'], ['#e0457b', '#ffc4d2', '#ffd9a8'], ['#232a4f', '#9fd8ff', '#c9b8ff'], ['#16937f', '#bdeedd', '#fbe3a4'], ['#8a2438', '#ffb9b0', '#ffd8c9']];
    for (let i = Math.max(0, Math.floor((cx - 400) / 400)); i * 400 < Math.min(LENGTH, cx + cw + 60); i++) {
      const x = i * 400 + 16;
      const at = Math.max(0, Math.min(STRETCHES.length - 1, Math.floor((x - left(0) + 210) / (WIDE + 420))));
      const [main, one, two] = HUES[at];
      const kind = (i * 7 + at) % 4;
      const h = [318, 238, 278, 210][kind];
      const y = top - h;
      box(x, y, 368, h + 30, 14, '#b9c4db');
      box(x + 3, y + 3, 362, h + 30, 12, '#ffffff');
      if (kind === 0) {
        g.fillStyle = INK; fit(g, T.signs[at], 40, 316); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(T.signs[at], x + 26, y + 46);
        for (let k = 0; k < 2; k++) box(x + 26, y + 84 + k * 24, 300 - k * 70, 11, 5, '#c8d0df');
        for (let k = 0; k < 3; k++) box(x + 26 + k * 108, y + 144, 98, 120, 9, [one, two, '#d8e6c4'][k]);
      } else if (kind === 1) {
        box(x + 22, y + 22, 324, 104, 9, two);
        box(x + 22, y + 146, 250, 11, 5, '#c8d0df');
        box(x + 22, y + 174, 190, 42, 21, main);
        g.fillStyle = '#ffffff'; fit(g, T.buttons[at], 19, 166); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(T.buttons[at], x + 117, y + 196);
      } else if (kind === 2) {
        g.save(); g.beginPath(); g.roundRect(x + 22, y + 22, 324, 168, 9); g.clip();
        g.fillStyle = one; g.fillRect(x + 22, y + 22, 324, 168);
        g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(x + 280, y + 66, 26, 0, TAU); g.fill();
        g.fillStyle = main; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(x + 22, y + 190); g.lineTo(x + 130, y + 84); g.lineTo(x + 230, y + 190); g.fill(); g.beginPath(); g.moveTo(x + 150, y + 190); g.lineTo(x + 270, y + 112); g.lineTo(x + 390, y + 190); g.fill(); g.restore();
        for (let k = 0; k < 2; k++) box(x + 22, y + 210 + k * 24, 310 - k * 90, 11, 5, '#c8d0df');
      } else for (let k = 0; k < 3; k++) { g.fillStyle = [main, one, two][k]; g.beginPath(); g.arc(x + 48, y + 44 + k * 58, 19, 0, TAU); g.fill(); box(x + 80, y + 32 + k * 58, 240 - k * 30, 10, 5, '#aeb9d2'); box(x + 80, y + 50 + k * 58, 180 + k * 20, 9, 4, '#d3dae8'); }
    }
    // The way: a bar along the page, with depth.
    g.fillStyle = '#56628c'; g.fillRect(cx - 40, top, cw + 80, 13);
    const sky = g.createLinearGradient(0, top, 0, BACK + DEPTH + 60);
    sky.addColorStop(0, '#b9c3de'); sky.addColorStop(1, '#8d9ac2');
    g.fillStyle = sky; g.fillRect(cx - 40, top + 13, cw + 80, 600);
    g.strokeStyle = '#7f8db8'; g.lineWidth = 3; g.globalAlpha = 0.5;
    g.beginPath();
    for (const y of [BACK + 20, BACK + 110, BACK + 230]) { g.moveTo(cx - 40, y); g.lineTo(cx + cw + 40, y); }
    // Lines that run towards the viewer lean away from the middle of the picture.
    const mid = cx + cw / 2;
    for (let x = Math.floor((mid - 1700) / 170) * 170; x < mid + 1700; x += 170) { g.moveTo(x, top + 13); g.lineTo(mid + (x - mid) * 1.42, BACK + DEPTH + 60); }
    g.stroke();
    g.globalAlpha = 1;
  }
  /** Red on the ground where it will hurt. */
  private warnings(sim: Sim): void {
    const g = this.g;
    const ring = (x: number, y: number, r: number, k: number) => {
      g.beginPath(); g.ellipse(x, BACK + y, r, r / 1.6, 0, 0, TAU); g.fillStyle = 'rgba(255,60,80,.17)'; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(214,20,50,.85)'; g.stroke();
      g.beginPath(); g.ellipse(x, BACK + y, r * k, (r * k) / 1.6, 0, 0, TAU); g.fillStyle = 'rgba(255,60,80,.28)'; g.fill();
    };
    for (const b of sim.foes()) {
      const a = b.act;
      if (b.kind === 'timer' && b.fuse) ring(b.x, b.y, TIMER.r, 1 - b.fuse / (TIMER.fuse * sim.hard.wind));
      if (b.kind !== 'boss') continue;
      if (a.do === 'restart') ring(b.x, b.y, BOSS.restart.r, Math.min(1, a.t / BOSS.restart.wind));
      if (a.n === 0 && (a.do === 'wind' || a.do === 'strike')) ring(a.x, a.y, BOSS.leap.r, a.do === 'wind' ? 0.3 : 0.3 + 0.7 * Math.min(1, a.t / BOSS.leap.fly));
      if (a.n === 1 && a.do === 'wind') {
        const w = BOSS.charge.blow.box.y;
        const far = (BOSS.charge.live / HZ) * BOSS.charge.speed;
        g.fillStyle = 'rgba(255,60,80,.24)'; g.fillRect(b.face > 0 ? b.x : b.x - far, BACK + b.y - w, far, w * 2);
        g.strokeStyle = 'rgba(214,20,50,.85)'; g.lineWidth = 7; g.lineJoin = 'round';
        for (let i = 0; i < 5; i++) { const x = b.x + b.face * (170 + i * 150 + ((sim.s.tick * 5) % 150)); g.beginPath(); g.moveTo(x - b.face * 22, BACK + b.y - 32); g.lineTo(x, BACK + b.y); g.lineTo(x - b.face * 22, BACK + b.y + 32); g.stroke(); }
      }
    }
  }

  // ---- a hero ---------------------------------------------------------------------------------------------
  private hero(sim: Sim, b: Body, x: number, y: number): void {
    const g = this.g;
    const a = b.act;
    const tick = sim.s.tick;
    const kind = b.kind as HeroId;
    const st = STATS[kind];
    const mine = b === sim.me;
    const p: Required<Pick<Pose, 'turn' | 'wide' | 'tall' | 'lean'>> = { turn: 0, wide: 1, tall: 1, lean: 0 };
    let n: PoseName = '0';
    const slow = st.slow;
    if (b.lag > 0 && (a.do === 'hurt' || a.do === 'thrown')) x += b.lag % 2 ? 3 : -3;
    switch (a.do) {
      case 'free':
        if (Math.hypot(b.vx, b.vy) > 40) { n = (['1', '0', '2', '0'] as const)[Math.floor(tick / (b.running ? 3.5 : 5.5)) % 4]; if (b.running) { p.turn = 0.14; p.wide = 1.05; } } else p.tall = 1 + Math.sin((tick + b.id * 20) * 0.09) * 0.018;
        break;
      case 'chain': {
        const go = Math.min(1, a.t / Math.max(1, Math.round(CHAIN[a.n].wait * slow)));
        if (go < 1) { n = '0'; p.turn = -0.16 * (a.n === 3 ? 2 : 1); p.wide = 0.96; } else { n = (['hit', 'second', 'hit', 'trick'] as const)[a.n]; p.lean = -0.12 - a.n * 0.04; p.wide = 1.05 + a.n * 0.03; }
        break;
      }
      case 'rush': n = 'trick'; p.lean = -0.24; p.wide = 1.1; break;
      case 'air': if (a.n) { n = 'air'; p.turn = 0.12; } else { n = '2'; p.tall = 1.08; p.wide = 0.94; p.turn = b.vz > 0 ? -0.08 : 0.08; } break;
      case 'up': if (a.t < UP.wait * slow) { n = '0'; p.tall = 0.84; p.wide = 1.1; } else { n = 'up'; p.tall = 1.07; } break;
      case 'down': if (a.t < DOWN.wait * slow) { n = 'up'; p.tall = 1.08; } else { n = 'slam'; p.tall = 0.9; p.wide = 1.1; } break;
      case 'burst': n = 'second'; p.wide = a.t < BURST.live + 6 ? Math.cos(a.t * 0.9) || 0.1 : 1; break;
      case 'use': n = '0'; p.tall = 1.05; break;
      case 'forward':
        if (kind === 'badger') { const go = a.t >= FORWARD.badger.wait; n = go ? 'trick' : '0'; p.turn = go ? 0.1 : -0.42; p.wide = go ? 1.12 : 1; } else if (kind === 'kangaroo') { n = Math.floor(a.t / FORWARD.kangaroo.every) % 2 ? 'hit' : 'second'; p.lean = -0.14; } else if (kind === 'gorilla') n = a.t < FORWARD.gorilla.wait ? 'up' : 'trick';
        else { n = a.t < FORWARD.fox.wait ? 'up' : 'trick'; p.turn = a.t < FORWARD.fox.wait ? -0.2 : 0.05; }
        break;
      case 'hurt': n = '0'; p.turn = -0.3; p.wide = 1.06; p.tall = 0.94; break;
      case 'thrown': n = 'down'; p.turn = b.vz > 0 ? 0.35 : 0; break;
      case 'lie': case 'out': n = 'down'; break;
      case 'rise': n = '2'; p.tall = 0.82; p.wide = 1.12; break;
    }
    let alpha = 1;
    if (a.do === 'out') alpha = mine ? 1 : Math.max(0.3, 1 - a.t / 80);
    else if (b.safe > 0 && a.do === 'free' && tick % 8 < 4) alpha = 0.5;
    const white = b.lag > 2 && (a.do === 'hurt' || a.do === 'thrown');
    // The badger has pictures of its own for facing left, so there everything is bent the other way instead.
    const own = kind === 'badger' && b.face < 0;
    figures.draw(g, kind, POSES.indexOf(n) + (own ? POSES.length : 0), mine ? SUN : 'transparent', { ...p, x, y, alpha, size: PX, ...(own ? { turn: -p.turn, lean: -p.lean } : { face: b.face }) }, white ? '#ffffff' : '');
    g.globalAlpha = 1;
    this.arc(b, x, y);
    if (a.do === 'use') { const last = this.used; if (last) itemIcon(g, last, x, y - 170 - a.t, 30); }
    if (mine && a.do !== 'out') {
      const ty = y - (n === 'down' ? 90 : 158);
      g.beginPath(); g.moveTo(x - 15, ty - 14); g.lineTo(x + 15, ty - 14); g.lineTo(x, ty + 5); g.closePath();
      g.lineWidth = 6; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = SUN; g.fill();
    }
  }
  used: ItemId | null = null;

  /** The sweep of a blow, where it hits. */
  private arc(b: Body, x: number, y: number): void {
    const g = this.g;
    const a = b.act;
    const st = STATS[b.kind as HeroId];
    const w = a.do === 'chain' ? CHAIN[a.n] : a.do === 'up' ? UP : a.do === 'forward' && b.kind === 'badger' ? FORWARD.badger : null;
    if (!w && !(a.do === 'air' && a.n)) return;
    const from = w ? Math.round(w.wait * st.slow) : 6;
    const u = (a.t - from) / ((w?.live ?? 8) + 5);
    if (u < 0 || u > 1) return;
    g.save();
    g.translate(x, y);
    g.scale(b.face, 1);
    g.globalAlpha = 1 - u * 0.85;
    g.lineCap = 'round';
    const color = a.do === 'chain' && a.n < 3 ? '#ffffff' : SUN;
    const wide = a.do === 'forward' ? 40 : a.do === 'chain' && a.n < 3 ? 16 : 25;
    const r = (w ? w.box.x[1] * (a.do === 'chain' ? st.reach : 1) : 100) - 26;
    g.beginPath();
    if (a.do === 'up') g.ellipse(10, -80, 84, 118, 0, 1.1 - u * 1.4, -1.5 - u * 0.4, true);
    else if (a.do === 'air') g.ellipse(6, -40, r, 62, 0, -0.4 + u, 1.2 + u * 0.4);
    else if (a.do === 'forward') g.ellipse(0, -52, r, 60, 0, -2.4 + u * 2, 0.5 + u * 0.9);
    else if (a.n === 1) g.ellipse(14, -58, r - 14, 58, 0, 0.8 - u * 0.8, -1 - u * 0.5, true);
    else g.ellipse(14, -58, r - 14, 46, 0, -1.2 + u * 0.8, 0.4 + u * 0.8);
    g.lineWidth = (wide + 7) * (1 - u * 0.6); g.strokeStyle = INK; g.stroke();
    g.lineWidth = wide * (1 - u * 0.6); g.strokeStyle = color; g.stroke();
    g.restore();
  }

  // ---- foes and things ---------------------------------------------------------------------------------------
  private foe(sim: Sim, b: Body, x: number, y: number): void {
    const g = this.g;
    const a = b.act;
    const kind = b.kind as FoeId;
    const { h } = sizeOf(b);
    const tick = sim.s.tick;
    const wind = a.do === 'wind' ? Math.min(1, a.t / (kind === 'boss' ? b.mind.think : a.n || 1)) : a.do === 'restart' ? 1 : 0;
    const air = a.do === 'thrown' && !a.n;
    const pose: FoePose = {
      step: a.do === 'strike' && kind === 'cookie' ? a.t * 0.16 : tick * (kind === 'boss' ? 0.14 : 0.24) + b.id, walking: a.do === 'free' && Math.hypot(b.vx, b.vy) > 20, wind, act: a.do === 'strike' || (kind === 'boss' && a.do === 'thrown'), hurt: a.do === 'hurt' || air || a.do === 'dazed', dead: b.hp <= 0,
      turn: air ? -(b.act.t * 0.13) : a.do === 'lie' ? -1.5 : a.do === 'hurt' ? -0.22 : a.do === 'dazed' ? Math.sin(tick * 0.16) * 0.09 : a.do === 'strike' && kind === 'boss' && a.n === 0 ? 0 : 0,
      tint: b.id, label: kind === 'boss' ? T.bossTitle : `00:0${Math.ceil(b.fuse / HZ) || 9}`, done: 1 - b.hp / b.max, flash: (b.lag > 2 && tick % 2 === 0) || (b.fuse > 0 && tick % (b.fuse < 60 ? 8 : 22) < 4),
    };
    if (b.lag > 0) x += b.lag % 2 ? 4 : -4;
    if (wind && kind === 'cookie') x += tick % 2 ? 3 : -3;
    if (b.hp <= 0 && a.do === 'lie') g.globalAlpha = Math.max(0, 1 - a.t / 14);
    drawFoe(g, kind, x, y, b.face, pose, FONT, h);
    g.globalAlpha = 1;
    if (wind && kind !== 'boss') words(g, '!', x, y - h - 22, 38, HOT, INK);
    // How much is left, once it was hurt.
    if (kind !== 'boss' && kind !== 'box' && b.hp < b.max && b.hp > 0) { g.fillStyle = INK; g.fillRect(x - 34, y - h - 14, 68, 10); g.fillStyle = HOT; g.fillRect(x - 32, y - h - 12, 64 * (b.hp / b.max), 6); }
  }
  private thing(sim: Sim, t: Thing): void {
    const g = this.g;
    const [x, y] = [t.x, BACK + t.y - t.z];
    const tick = sim.s.tick;
    shadow(g, t.x, BACK + t.y, 44, t.z);
    if (t.kind === 'item') {
      if (t.t < 240 && t.t % 16 < 7) return;
      const up = Math.sin(tick * 0.09) * 5 + 30;
      g.beginPath(); g.arc(x, y - up, 29, 0, TAU); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 5; g.strokeStyle = SUN; g.stroke();
      itemIcon(g, t.item, x, y - up, 18);
    } else if (t.kind === 'note') {
      const d = Math.sign(t.vx);
      g.lineCap = 'round';
      for (const [r, w, c] of [[24, 14, INK], [24, 8, HOT]] as const) { g.lineWidth = w; g.strokeStyle = c; for (const k of [0, 15]) { g.beginPath(); g.arc(x - d * (24 + k), y, r, d > 0 ? -0.9 : Math.PI - 0.9, d > 0 ? 0.9 : Math.PI + 0.9); g.stroke(); } }
    } else if (t.kind === 'key') {
      g.save(); g.translate(x, y); g.rotate(tick * 0.5);
      g.beginPath(); g.moveTo(-42, -32); g.lineTo(42, -32); g.lineTo(42, 34); g.lineTo(2, 34); g.lineTo(2, 4); g.lineTo(-42, 4); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#fffaf2'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#b0a89e'; g.stroke();
      g.lineWidth = 6; g.strokeStyle = '#d3203f'; g.beginPath(); g.moveTo(26, -18); g.lineTo(26, 18); g.lineTo(10, 18); g.stroke();
      g.restore();
    } else {
      const by = sim.find(t.by);
      if (!by) return;
      const sx = by.x + by.face * 58;
      const sy = BACK + by.y - 92;
      for (const [w, c] of [[8, INK], [4, '#ffffff']] as const) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + x) / 2, Math.max(sy, y) + 18, x, y); g.stroke(); }
      g.beginPath(); g.roundRect(x - 23, y - 16, 46, 32, 5); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
      g.lineWidth = 4; g.strokeStyle = '#e5484d'; g.beginPath(); g.moveTo(x - 18, y - 10); g.lineTo(x, y + 4); g.lineTo(x + 18, y - 10); g.stroke();
    }
  }
}
