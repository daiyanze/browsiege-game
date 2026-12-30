// Draws the game on one canvas: the page behind the way, everybody on it, and what flies about.
// The bars, items and words around it are ordinary elements, see main.ts.
import PICTURES, { BLOWS } from 'virtual:fighters';
import { Bits, FONT, Figures, fillWindow, words, type Pose } from '../../../shared/engine';
import { byDepth, shadow } from './ground';
import { blade, burst, cracks, focus, halo, spear } from './light';
import { KITS, OWN, type Move } from './kits';
import { FIGHT, LOOKS, PICS, type Look } from './looks';
import { Night, glow } from './night';
import { View } from './view';
import { BACK, BOSS, BURST, FOE, FORWARD, HZ, LENGTH, POSES, TIMER, type FoeId, type HeroId, type ItemId, type PoseName } from './data';
import { INK, drawFoe, type FoePose } from './foe-art';
import { isHero, sizeOf, type Body, type Ev, type Sim, type Thing } from './sim';
import { T } from './words';

const PX = 2.4;
const TAU = Math.PI * 2;
const SUN = '#ffd43b';
const HOT = '#ff4d5e';
const PALE = '#a9c4ff';
/** The light of a hero's blows, and the edge that sets a teammate off from the night. */
const HUE: Record<HeroId, string> = { badger: '#ffc02e', kangaroo: '#ff8a3d', gorilla: '#b18cff', fox: '#ff6f91' };

const figures = new Figures<HeroId>(58, 68, 29, 65);
/** The same heroes in the middle of a blow. */
const fighting = new Figures<HeroId>(FIGHT.w, FIGHT.h, FIGHT.x, FIGHT.y, 3);
export const load = (): Promise<unknown> => Promise.all([figures.load(PICTURES), fighting.load(BLOWS)]);
export const picture = (h: HeroId): HTMLImageElement => figures.picture(h);

type Mine = 'card' | 'wave' | 'word';
/** The game's own: scraps of a window that fall, a ring that lies on the ground, and words with a dark edge. */
const newBits = () => new Bits<Mine>(INK, {
  card: (g, b) => { const gone = b.of - b.t; g.save(); g.translate(b.x, b.y + 750 * gone * gone); g.rotate((b.a ?? 0) + b.t * 9); g.fillStyle = b.color; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.rect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); g.fill(); g.stroke(); g.restore(); },
  wave: (g, b, u) => { const r = b.r * (1 - u * u * 0.7); g.beginPath(); g.ellipse(b.x, b.y, r, r / 2, 0, 0, TAU); g.lineWidth = 12 * u + 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 11 * u; g.strokeStyle = b.color; g.stroke(); },
  word: (g, b) => words(g, b.word ?? '', b.x, b.y, b.r, b.color, INK),
}, 420);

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
  /** The world as it was last put into place, for coins that fall on top of it. */
  eye: DOMMatrix | null = null;
  private cam = new View();
  private bits = newBits();
  /** The same behind everybody: what lies on the ground, and what they leave behind. */
  private under = newBits();
  private night = new Night();
  /** Drawn last, so that no light can hide what is coming. */
  private marks: (() => void)[] = [];
  private ghosts = new Map<number, number>();
  phone = false;
  /** Set while something else turns the clock: then slow frames mean nothing. */
  byHand = false;
  private late = 0;
  private from = new Map<number, [number, number, number]>();
  private flash = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private c: HTMLCanvasElement) { this.g = c.getContext('2d')!; this.fit(); }
  fit(): void {
    fillWindow(this.c);
    // On a phone closer, with less of the page above and a little room below for the thumbs.
    this.cam.fit(this.c, this.phone ? 640 : 820, this.phone ? 896 : 900, 1900);
    this.night.fit(this.cam.scale);
  }
  reset(sim: Sim): void { this.bits.clear(); this.under.clear(); this.ghosts.clear(); this.from.clear(); this.flash = 0; this.cam.jump(sim.me.x, ...this.ends(sim)); }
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
    let first = true;
    for (const e of sim.events) {
      const b = 'id' in e ? sim.find(e.id) : undefined;
      const [x, y] = b ? [b.x, BACK + b.y - b.z] : [0, 0];
      switch (e.e) {
        case 'jump': case 'land': bits.puff(x, y, 4); break;
        case 'fell': bits.puff(x, y, 9, '#ffffff', 220); if (b?.kind === 'boss') this.cam.shake(18); break;
        case 'hit': {
          const [hx, hy] = [e.x, BACK + e.y - e.z];
          const by = sim.find(e.by);
          const ours = by?.team === 0;
          const mine = e.by === me.id || e.id === me.id;
          // Teammates' blows are paler, so that one's own stand out.
          const loud = mine ? 1 : 0.45;
          const color = !ours ? HOT : HUE[by.kind as HeroId];
          // Of many hits at one moment only the first is large.
          const less = first ? 1 : 0.6;
          first = false;
          // Blows that only keep somebody in the air are light ones too: the light must not hide who strikes.
          const heavy = e.big && e.dmg >= 8.5;
          const r = less * (heavy ? 70 : e.dmg >= 6.5 ? 44 : 34);
          const dir = by && e.x < by.x ? Math.PI : 0;
          const seed = Math.random() * 100;
          this.bits.act(heavy ? 0.26 : 0.17, (g, k) => { g.globalAlpha = loud; burst(g, hx, hy, r, color, dir + (dir ? 0.35 : -0.35) * (heavy ? 1 : 0.3), seed, 1 - k, ours && heavy ? '#ff6a2e' : color); });
          this.under.act(0.24, (g, k) => glow(g, hx, BACK + e.y, r * 4, color, 0.42 * less * loud * (1 - k), 0.42));
          const foe = b && b.team === 1 && b.kind !== 'boss';
          for (let i = 0; i < (heavy ? 8 : foe ? 2 : 0) * loud; i++) bits.add({ kind: 'card', x: hx, y: hy, vx: (dir ? -1 : 1) * (80 + Math.random() * 520), vy: -120 - Math.random() * 380, t: 0.5, r: 3 + Math.random() * 6, a: Math.random() * TAU, color: ['#ffffff', '#5b8df0', SUN, '#ff6b7c'][i % 4] });
          if (mine) {
            bits.add({ kind: 'word', x: hx + (Math.random() - 0.5) * 40, y: hy - 40, vx: dir ? -50 : 50, vy: -90, t: 0.6, r: heavy ? 38 : 26, word: `${Math.max(1, Math.round(e.dmg))}`, color: e.id === me.id ? HOT : heavy ? SUN : '#ffffff' });
            if (heavy) { this.cam.shake(e.id === me.id ? 11 : 7); this.cam.punch(0.03); }
          }
          break;
        }
        case 'gone': {
          const h = FOE[e.kind].h;
          for (let i = 0; i < (e.kind === 'boss' ? 40 : 9); i++) bits.add({ kind: 'card', x: e.x + (Math.random() - 0.5) * h, y: BACK + e.y - e.z - Math.random() * h, vx: (Math.random() - 0.5) * 620, vy: -160 - Math.random() * 420, t: 0.7, r: 5 + Math.random() * 8, a: Math.random() * TAU, color: ['#ffffff', '#5b8df0', '#ffd43b', '#ff6b7c'][i % 4] });
          this.under.act(0.3, (g, k) => glow(g, e.x, BACK + e.y - e.z - h / 2, h * 1.6, PALE, 0.7 * (1 - k)));
          if (e.kind === 'boss') { this.cam.shake(24); this.cam.punch(0.12); const [fx, fy] = [e.x, BACK + e.y - h / 2]; this.under.act(0.9, (g, k) => focus(g, fx, fy, '#ff9ab0', 1 - k, this.cam)); }
          break;
        }
        case 'boom': {
          const hue = e.what === 'slam' ? '#ffffff' : e.what === 'timer' ? '#ff8a3d' : e.what === 'mail' ? HUE.fox : HOT;
          bits.add({ kind: 'wave', x: e.x, y: BACK + e.y, r: e.r, color: hue, t: 0.36 });
          bits.puff(e.x - e.r * 0.5, BACK + e.y, 8, '#ffffff', 300);
          bits.puff(e.x + e.r * 0.5, BACK + e.y, 8, '#ffffff', 300);
          if (e.what !== 'slam') { const burnt = Math.random() * 100; bits.act(0.32, (g, k) => burst(g, e.x, BACK + e.y - 50, e.r * 0.8, SUN, -Math.PI / 2, burnt, 1 - k, '#ff6a2e')); }
          const seed = Math.random() * 100;
          this.under.act(0.9, (g, k) => { glow(g, e.x, BACK + e.y, e.r * 1.7, hue === '#ffffff' ? PALE : hue, 0.8 * (1 - k), 0.5); g.globalAlpha = Math.min(1, (1 - k) * 1.6); cracks(g, e.x, BACK + e.y, e.r * 1.05, hue === '#ffffff' ? '#7fdcff' : hue, seed); });
          this.cam.shake(e.what === 'slam' ? 8 : 15);
          this.cam.punch(0.035);
          break;
        }
        case 'wall': {
          // Back from the edge: the light stands upright where it hit.
          const seed = Math.random() * 100;
          const dir = b && b.vx > 0 ? 0 : Math.PI;
          bits.act(0.3, (g, k) => burst(g, x, y - 60, 88, '#7fdcff', dir, seed, 1 - k, '#5b8df0'));
          this.cam.shake(13); this.cam.punch(0.03); bits.puff(x, y - 40, 10, '#ffffff', 340);
          break;
        }
        case 'floor': { const seed = Math.random() * 100; const at = BACK + (b?.y ?? 0); this.under.act(0.6, (g, k) => { g.globalAlpha = Math.min(1, (1 - k) * 1.6); cracks(g, x, at, 92, '#7fdcff', seed); }); bits.puff(x, at, 8, '#ffffff', 300); this.cam.shake(9); break; }
        case 'chase': { const hue = b ? HUE[b.kind as HeroId] : SUN; bits.puff(x, y, 8); this.under.act(0.26, (g, k) => { g.globalAlpha = 1 - k; spear(g, x, y + 10, 210, 60 * (1 - k), -Math.PI / 2, hue); }); break; }
        case 'dig': bits.puff(x + (b?.face ?? 1) * 40, y, 12, '#c9d4ff', 260); break;
        case 'grab': bits.add({ kind: 'ring', x: x + (b?.face ?? 1) * 60, y: y - 60, r: 70, color: HUE.gorilla, t: 0.25 }); break;
        case 'burst': bits.add({ kind: 'wave', x, y: y - 40, r: BURST.r, color: SUN, t: 0.3 }); break;
        case 'move': case 'trick': if (b === me || e.e === 'move') bits.add({ kind: 'word', x, y: y - 196, vy: -50, t: 0.9, r: e.e === 'move' ? 32 : 25, word: T.move(T.heroes[b!.kind as HeroId][e.trick]), color: e.e === 'move' ? SUN : '#ffffff' }); break;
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
    // Two seconds of fewer than 42 pictures a second, and the page behind becomes simpler.
    if (dt > 0 && !this.byHand) { this.late = Math.max(0, this.late + (dt > 1 / 42 ? dt : -dt * 2)); if (this.late > 2) this.night.plain = true; }
    cam.settle(dt);
    this.night.draw(g, cam);
    this.eye = g.getTransform();
    this.night.ahead(s.locked ? s.at + 1 : s.at);
    if (s.laggy) { g.fillStyle = `rgba(80,190,255,${Math.min(0.16, s.laggy / 300)})`; g.fillRect(cam.x - 40, cam.y - 40, cam.w + 80, cam.h + 80); }
    const all = s.bodies.filter((b) => b.x > cam.x - 240 && b.x < cam.x + cam.w + 240 && !(b.team === 1 && b.act.do === 'out'));
    const at = new Map(all.map((b) => [b, this.place(b, between)]));
    // White windows light the floor under them.
    for (const b of all) if (b.team === 1) { const [x, y] = at.get(b)!; glow(g, x, BACK + y, sizeOf(b).w * 1.3, PALE, 0.4, 0.4); }
    this.under.draw(g, dt);
    this.warnings(sim);
    for (const b of all) { const [x, y, z] = at.get(b)!; shadow(g, x, BACK + y, sizeOf(b).w * 1.15, z); }
    // Whoever strikes is seen in front of whom they strike.
    type Any = { y: number; b?: Body; t?: Thing };
    const list: Any[] = [...all.map((b) => ({ y: at.get(b)![1] + (isHero(b) && b.act.t && ['chain', 'lift', 'rush', 'air', 'dive', 'up', 'down', 'forward'].includes(b.act.do) ? 46 : 0), b })), ...s.things.map((t) => ({ y: t.y, t }))];
    for (const o of byDepth(list, (q) => q.b === sim.me)) { if (o.b) { const [x, y, z] = at.get(o.b)!; if (isHero(o.b)) this.hero(sim, o.b, x, BACK + y - z); else this.foe(sim, o.b, x, BACK + y - z); } else this.thing(sim, o.t!); }
    this.bits.draw(g, dt);
    g.globalAlpha = 1;
    for (const m of this.marks) m();
    this.marks = [];
    if (this.flash > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,255,255,${this.flash * (this.still ? 0.15 : 0.6)})`; g.fillRect(0, 0, this.c.width, this.c.height); this.flash = Math.max(0, this.flash - dt * 3.5); }
  }
  private place(b: Body, k: number): [number, number, number] {
    const f = this.from.get(b.id);
    return f && Math.abs(f[0] - b.x) < 90 ? [f[0] + (b.x - f[0]) * k, f[1] + (b.y - f[1]) * k, f[2] + (b.z - f[2]) * k] : [b.x, b.y, b.z];
  }

  /** Red on the ground where it will hurt. */
  private warnings(sim: Sim): void {
    const g = this.g;
    const ring = (x: number, y: number, r: number, k: number) => {
      g.beginPath(); g.ellipse(x, BACK + y, r, r / 1.6, 0, 0, TAU); g.fillStyle = 'rgba(255,40,70,.24)'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#ff4d6a'; g.stroke();
      g.beginPath(); g.ellipse(x, BACK + y, r * k, (r * k) / 1.6, 0, 0, TAU); g.fillStyle = 'rgba(255,60,90,.4)'; g.fill();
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
        g.fillStyle = 'rgba(255,40,70,.3)'; g.fillRect(b.face > 0 ? b.x : b.x - far, BACK + b.y - w, far, w * 2);
        g.strokeStyle = '#ff4d6a'; g.lineWidth = 7; g.lineJoin = 'round';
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
    const mine = b === sim.me;
    const p: Required<Pick<Pose, 'turn' | 'wide' | 'tall' | 'lean'>> = { turn: 0, wide: 1, tall: 1, lean: 0 };
    let n: PoseName = '0';
    if (b.lag > 0 && (a.do === 'hurt' || a.do === 'thrown')) x += b.lag % 2 ? 3 : -3;
    switch (a.do) {
      case 'free':
        if (Math.hypot(b.vx, b.vy) > 40) { n = (['1', '0', '2', '0'] as const)[Math.floor(tick / (b.running ? 3.5 : 5.5)) % 4]; if (b.running) { p.turn = 0.14; p.wide = 1.05; } } else p.tall = 1 + Math.sin((tick + b.id * 20) * 0.09) * 0.018;
        break;
      case 'air': if (!a.n) { n = '2'; p.tall = 1.08; p.wide = 0.94; p.turn = b.vz > 0 ? -0.08 : 0.08; } break;
      case 'burst': n = 'second'; p.wide = a.t < BURST.live + 6 ? Math.cos(a.t * 0.9) || 0.1 : 1; break;
      case 'use': n = '0'; p.tall = 1.05; break;
      case 'hurt': n = '0'; p.turn = -0.3; p.wide = 1.06; p.tall = 0.94; break;
      case 'thrown': n = 'down'; p.turn = b.vz > 0 ? 0.35 : 0; break;
      case 'lie': case 'out': n = 'down'; break;
      case 'rise': n = '2'; p.tall = 0.82; p.wide = 1.12; break;
    }
    let alpha = 1;
    if (a.do === 'out') alpha = mine ? 1 : Math.max(0.3, 1 - a.t / 80);
    else if (b.safe > 0 && a.do === 'free' && tick % 8 < 4) alpha = 0.5;
    const white = b.lag > 2 && (a.do === 'hurt' || a.do === 'thrown');
    const now = this.blow(sim, b);
    if (now?.pic === '') { this.mound(x, y, tick); return; }
    let set = figures;
    let middle = 0;
    let shape = POSES.indexOf(n);
    let half: number = POSES.length;
    let face = b.face;
    if (now) {
      set = fighting;
      shape = PICS[kind].indexOf(now.pic);
      half = PICS[kind].length;
      p.turn = now.turn; p.wide = now.wide; p.tall = 2 - now.wide; p.lean = 0;
      middle = now.turn || b.z > 0 ? 50 : 0;
      face *= now.back ? -1 : 1;
    }
    // The badger has pictures of its own for facing left, so there everything is bent the other way instead.
    const own = kind === 'badger' && face < 0;
    if (own) shape += half;
    const pose: Pose = { ...p, x, y, alpha, size: PX, middle, ...(own ? { turn: -p.turn, lean: -p.lean } : { face }) };
    // Whatever is quick leaves pictures of itself behind.
    if ((now?.hot || (a.do === 'free' && b.running)) && tick >= (this.ghosts.get(b.id) ?? 0)) {
      this.ghosts.set(b.id, tick + 3);
      const seen = a.do === 'free' ? 0.16 : mine ? 0.42 : 0.2;
      this.under.act(0.18, (g, k) => { g.globalCompositeOperation = 'lighter'; set.draw(g, kind, shape, 'transparent', { ...pose, alpha: seen * (1 - k) }, HUE[kind]); });
    }
    // What goes straight ahead starts behind the hero, so that fist or teeth can be seen in it.
    const ahead = !!now?.look?.light && 'jab' in now.look.light;
    if (ahead) { this.light(b, now!.look!, now!.at, x, y, mine); g.globalAlpha = 1; }
    set.draw(g, kind, shape, mine ? '#fff0a8' : HUE[kind], pose, white ? '#ffffff' : '');
    g.globalAlpha = 1;
    if (now?.look && !ahead) this.light(b, now.look, now.at, x, y, mine);
    if (a.do === 'use') { const last = this.used; if (last) itemIcon(g, last, x, y - 170 - a.t, 30); }
    if (mine && a.do !== 'out') {
      const ty = y - (n === 'down' ? 90 : 158);
      g.beginPath(); g.moveTo(x - 15, ty - 14); g.lineTo(x + 15, ty - 14); g.lineTo(x, ty + 5); g.closePath();
      g.lineWidth = 6; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = SUN; g.fill();
    }
  }
  used: ItemId | null = null;

  /** What a hero in the middle of a blow looks like, or null. `at` is how far the hitting part has come, below 0 before it. */
  private blow(sim: Sim, b: Body): { pic: string; turn: number; wide: number; back: boolean; hot: boolean; look?: Look; at: number } | null {
    const a = b.act;
    const kind = b.kind as HeroId;
    const kit = KITS[kind];
    const just = (pic: string, hot = false, more: { turn?: number; back?: boolean; wide?: number } = {}) => ({ pic, turn: 0, wide: 1, back: false, at: -1, hot, ...more });
    let name = a.do as string;
    let w: Move | undefined;
    switch (a.do) {
      case 'chain': w = kit.chain[a.n]; name += a.n; break;
      case 'lift': w = kit.lift; break;
      case 'rush': w = kit.rush; break;
      case 'air': if (!a.n) return null; w = kit.air[a.n - 1]; name += a.n; break;
      case 'dive': if (a.n) return just(LOOKS[kind].dive.s[0], false, { wide: 1.12 - Math.min(0.12, a.t * 0.02) }); w = kit.dive; break;
      case 'up':
        if (kind !== 'gorilla') { w = kit.up!; break; }
        if (!a.n) return just('grab', a.t > OWN.gorilla.grab.wait);
        return a.n < 0 ? just('over1', false, { wide: 1.1 }) : just(b.vz < 0 ? 'over1' : 'lift', a.t > OWN.gorilla.grab.hold);
      case 'down': {
        if (kind === 'kangaroo') { w = kit.down!; break; }
        if (kind === 'badger') return a.n === 0 ? just('dig', false, { turn: a.t * 0.03 }) : a.n === 1 ? just('') : just(LOOKS.badger.up.s[Math.floor(a.t / 2) % 4], true, { back: Math.floor(a.t / 4) % 2 === 1 });
        if (kind === 'fox') return just('hop', true);
        const { at } = OWN.gorilla.pound;
        return a.t < at[0] ? just('over0') : a.t < at[1] ? just('pound1') : a.t < at[2] ? just('pound2') : a.t < at[2] + 6 ? just('over1', true, { wide: 1.12 }) : just('roar', false, { wide: 1 + Math.sin(a.t * 1.3) * 0.03 });
      }
      case 'forward': {
        const f = FORWARD;
        if (kind === 'badger') { w = f.badger; break; }
        if (kind === 'kangaroo') {
          const k = Math.floor((a.t - f.kangaroo.wait) / f.kangaroo.every);
          const last = k >= f.kangaroo.punches - 1;
          const look = LOOKS.kangaroo[last ? 'mega' : 'forward'];
          return { ...just(k < 0 ? 'guard' : last ? 'mega' : look.s[k % 3], k >= 0), look, at: k < 0 ? -1 : last ? (a.t - f.kangaroo.wait - k * f.kangaroo.every) / 10 : ((a.t - f.kangaroo.wait) % f.kangaroo.every) / f.kangaroo.every };
        }
        if (kind === 'gorilla') return just(a.t < f.gorilla.wait ? 'throw0' : 'throw1');
        const line = sim.s.things.find((t) => t.kind === 'hook' && t.by === b.id);
        return just(a.t < f.fox.wait ? 'cast0' : line && line.t > 40 ? 'cast1' : 'lash1');
      }
      default: return null;
    }
    const look = LOOKS[kind][name];
    const t = a.t - w.wait;
    if (t <= 0) return { ...just(look.w), wide: 0.95 };
    const hot = t <= w.live + 2;
    const i = Math.floor(t / (look.each ?? 1)) % look.s.length;
    return { pic: look.s[hot ? i : 0], turn: look.spin && hot ? t * look.spin : 0, back: false, hot, look, at: t / (Math.min(w.live, w.every && !look.each && !look.spin ? w.every : w.live) + 5), wide: 1 + 0.13 * Math.max(0, 1 - t / 5) };
  }
  /** Somebody comes along below the page. */
  private mound(x: number, y: number, tick: number): void {
    const g = this.g;
    g.save();
    g.translate(x, y);
    for (let i = 0; i < 5; i++) { const k = i - 2; const h = 26 - Math.abs(k) * 8 + ((tick + i * 3) % 6); g.save(); g.translate(k * 25, 2); g.rotate(k * 0.24); g.fillStyle = i % 2 ? '#c9d4ff' : '#ffffff'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(-17, 0); g.lineTo(-6, -h); g.lineTo(12, -h + 6); g.lineTo(18, 0); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    g.restore();
  }

  /** The light of a blow, where it hits. `u` is how far it has come. */
  private light(b: Body, look: Look, u: number, x: number, y: number, mine: boolean): void {
    const l = look.light;
    if (!l || u < 0 || u > 1) return;
    const g = this.g;
    const color = HUE[b.kind as HeroId];
    const thin = 1 - u * 0.7;
    g.save();
    g.translate(x, y);
    g.scale(b.face, 1);
    g.globalAlpha = (1 - u * u * u) * (mine ? 1 : 0.5);
    if ('cut' in l) { const [cx, cy, rx, ry, from, to, thick] = l.cut; const way = to - from; blade(g, cx, cy, rx, ry, from + way * Math.min(0.8, u), from + way * Math.min(1.15, 0.8 + u), thick * thin, color); }
    else if ('jab' in l) { const [cx, cy, long, thick, turn = 0] = l.jab; spear(g, cx + Math.cos(turn) * u * 26, cy + Math.sin(turn) * u * 26, long * (0.75 + u * 0.35), thick * thin, turn, color); }
    else { const [cy, rx, ry, thick] = l.ring; halo(g, 0, cy, rx, ry, b.act.t * 0.75, thick * (0.6 + 0.4 * thin), color); }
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
      turn: air ? -(b.act.t * 0.13) : a.do === 'lie' ? -1.5 : a.do === 'hurt' ? (a.n === 99 ? -1.4 : -0.22) : a.do === 'dazed' ? Math.sin(tick * 0.16) * 0.09 : a.do === 'strike' && kind === 'boss' && a.n === 0 ? 0 : 0,
      tint: b.id, label: kind === 'boss' ? T.bossTitle : `00:0${Math.ceil(b.fuse / HZ) || 9}`, done: 1 - b.hp / b.max, flash: (b.lag > 2 && tick % 2 === 0) || (b.fuse > 0 && tick % (b.fuse < 60 ? 8 : 22) < 4),
    };
    if (b.lag > 0) x += b.lag % 2 ? 4 : -4;
    if (wind && kind === 'cookie') x += tick % 2 ? 3 : -3;
    if (b.hp <= 0 && a.do === 'lie') g.globalAlpha = Math.max(0, 1 - a.t / 14);
    drawFoe(g, kind, x, y, b.face, pose, FONT, h);
    g.globalAlpha = 1;
    if (wind && kind !== 'boss') this.marks.push(() => words(g, '!', x, y - h - 24, 42, HOT, '#ffffff'));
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
    } else if (t.kind === 'mail') {
      // It hops before it goes off, and shows how far that will reach.
      const k = 1 - t.t / OWN.fox.fuse;
      g.beginPath(); g.ellipse(x, BACK + t.y, OWN.fox.r * k, (OWN.fox.r * k) / 2, 0, 0, TAU); g.lineWidth = 4; g.strokeStyle = HUE.fox; g.globalAlpha = 0.7; g.stroke(); g.globalAlpha = 1;
      g.save(); g.translate(x, y - 22 - Math.abs(Math.sin(t.t * 0.4)) * 14 * k); g.rotate(Math.sin(t.t * 0.9) * 0.2 * k);
      g.beginPath(); g.roundRect(-34, -22, 68, 44, 6); g.fillStyle = t.t % 8 < 4 && t.t < 24 ? '#ffd9df' : '#ffffff'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
      g.lineWidth = 5; g.strokeStyle = '#e5484d'; g.beginPath(); g.moveTo(-26, -13); g.lineTo(0, 7); g.lineTo(26, -13); g.stroke();
      g.beginPath(); g.arc(32, -22, 11, 0, TAU); g.fillStyle = HOT; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      g.restore();
    } else {
      const by = sim.find(t.by);
      if (!by) return;
      // From the tip of the rod, which goes up again while the line comes in.
      const sx = by.x + by.face * (t.t > 40 ? 112 : 96);
      const sy = BACK + by.y - (t.t > 40 ? 66 : 118);
      for (const [w, c] of [[8, INK], [4, '#ffffff']] as const) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + x) / 2, Math.max(sy, y) + 18, x, y); g.stroke(); }
      g.beginPath(); g.roundRect(x - 23, y - 16, 46, 32, 5); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
      g.lineWidth = 4; g.strokeStyle = '#e5484d'; g.beginPath(); g.moveTo(x - 18, y - 10); g.lineTo(x, y + 4); g.lineTo(x + 18, y - 10); g.stroke();
    }
  }
}
