// Draws the shooter. It only looks at the state and at what happened, it changes neither.
import { but } from '../../../shared/content/paint';
import { Bits, Camera, FONT, Figures, fillWindow, words } from '../../../shared/engine';
import PICTURES from 'virtual:runners';
import { INK, POPUPS, key, loadArt, put, putAt, ruler, sizeArt, strip } from './art';
import { BOSS, CAR, HOLD, HZ, LEVELS, TIMER, type GunId, type HeroId } from './data';
import { LEVEL, type Piece } from './level';
import type { Ev, Foe, Sim, Thing, Player } from './sim';
import { T } from './words';

/** In the order the build puts them in. */
const POSES = ['stand', 'run-0', 'run-1', 'run-2', 'run-3', 'crouch', 'air', 'throw', 'down', 'hit'];
const POSE = Object.fromEntries(POSES.map((p, i) => [p, i]));
export const figures = new Figures<string>(58, 68, 29, 64);
const SIZE = 2.3;
const DT = 1 / HZ;
/** Paw and sleeve of the arm that holds the gun. */
const ARM: Record<HeroId, [string, string]> = { badger: ['#403c4c', '#403c4c'], fox: ['#25232d', '#c23f12'], kangaroo: ['#e5283b', '#c9603a'], gorilla: ['#33375a', '#4f557c'] };
const BLUE = '#3df5ff';
const RED = '#e0325a';
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export async function load(): Promise<void> {
  await Promise.all([figures.load({ ...PICTURES.heroes, ...Object.fromEntries(Object.entries(PICTURES.captives).map(([k, v]) => [k, [v]])) }), loadArt()]);
}

/** The size at which a word is at most `room` wide, or `size` if it fits anyway. */
function fits(g: CanvasRenderingContext2D, word: string, size: number, room: number): number {
  g.font = `900 ${size}px ${FONT}`;
  return Math.min(size, (size * room) / g.measureText(word).width);
}

export class Stage {
  private g: CanvasRenderingContext2D;
  /** The world as it was last put into place, for coins that fall on top of it. */
  eye: DOMMatrix | null = null;
  private cam = new Camera(LEVEL.width, 900);
  private bits = new Bits<'burst' | 'beam' | 'scrap'>(INK, {
    burst: (g, b, u) => putAt(g, 'burst', b.x, b.y, b.a ?? 0, b.r * (1.25 - u * 0.5)),
    beam: (g, b, u) => { g.save(); g.translate(b.x, b.y); g.rotate(b.a ?? 0); for (const [w, c] of [[26, INK], [19, BLUE], [8, '#ffffff']] as const) { g.fillStyle = c; g.fillRect(0, (-w / 2) * u, b.r, w * u); } g.restore(); },
    scrap: (g, b, u) => { g.save(); g.translate(b.x, b.y); g.rotate((b.a ?? 0) + u * 7); b.vy += 26; g.fillStyle = b.color; g.strokeStyle = INK; g.lineWidth = 3; g.fillRect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); g.strokeRect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); g.restore(); },
  });
  phone = false;
  /** Which of the players sits here, what the others are called, and how much of the world all of them see, or 0. */
  me = 0;
  names = new Map<number, string>();
  wide = 0;
  /** Puts the names of keys or buttons into a line. */
  keyed = (line: string): string => line;
  /** Canvas pixels for one of the world's, and for one of CSS. */
  private k = 1;
  private d = 1;
  private w = 1600;
  private h = 900;
  private top = 0;
  private old = { all: [] as { x: number; y: number }[], cx: 0, cy: 0, cam: 0, bx: 0, by: 0 };
  private banner = { word: '', t: 0, color: '#ffffff' };
  private note = { word: '', t: 0 };
  private red = 0;

  constructor(private c: HTMLCanvasElement) { this.g = c.getContext('2d', { alpha: false })!; }

  /** How much of the world is seen, for the rules. */
  get view(): { w: number; h: number } { return { w: this.w, h: this.h }; }
  fit(): void {
    this.d = fillWindow(this.c, Math.min(2, 2600 / Math.max(1, innerWidth)));
    const tall = this.phone ? 640 : 900;
    this.w = this.wide || Math.max(1050, Math.min(1900, (tall * innerWidth) / innerHeight));
    this.k = this.c.width / this.w;
    this.h = this.c.height / this.k;
    this.cam.scale = this.k;
    sizeArt(this.k);
  }
  reset(sim: Sim): void { this.bits.clear(); this.cam.calm(); this.banner.t = this.note.t = this.red = 0; this.remember(sim); this.top = this.wantTop(sim); }
  say(word: string, t: number, color = '#ffffff'): void { this.banner = { word, t, color }; }
  tell(word: string, t = 2): void { this.note = { word, t }; }
  /** Before every step, to draw between the last two. */
  remember(sim: Sim): void { const { car, cam, boss } = sim.s; this.old = { all: sim.all.map((p) => ({ x: p.x, y: p.y })), cx: car.x, cy: car.y, cam, bx: boss.x, by: boss.y }; }
  /** Whom the picture goes by: whoever is out watches the one in front. */
  private eyed(sim: Sim): Player { const p = sim.all[this.me]; return p.lost ? sim.lead : p; }
  private wantTop(sim: Sim): number {
    // A low picture goes up with the player; a high one shows it all.
    const low = 850 - this.h;
    return Math.min(low, Math.max(-140, this.eyed(sim).y - this.h * 0.66));
  }

  events(list: Ev[]): void {
    const b = this.bits;
    for (const e of list) switch (e.e) {
      case 'shot': break;
      case 'beam': b.add({ kind: 'beam', x: e.x, y: e.y, r: e.length, a: Math.atan2(e.ay, e.ax), t: 0.22 }); break;
      case 'spark': b.add({ kind: 'burst', x: e.x, y: e.y, r: 0.36, a: Math.random() * 6, t: 0.12 }); break;
      case 'block': b.add({ kind: 'star', x: e.x, y: e.y, r: 14, color: '#c9d2e6', a: Math.random(), t: 0.12 }); break;
      case 'jump': case 'land': b.puff(e.x, e.y, 5, '#ffffff', 110); break;
      case 'blow': b.add({ kind: 'burst', x: e.x + e.face * 70, y: e.y - 48, r: 0.9, a: Math.random() * 6, t: 0.16 }); this.cam.shake(4); break;
      case 'blast':
        b.add({ kind: 'burst', x: e.x, y: e.y, r: e.r / 52, a: Math.random() * 6, t: 0.26 });
        b.add({ kind: 'ring', x: e.x, y: e.y, r: e.r, color: e.good ? '#8ff0cf' : '#ff8b9d', t: 0.36 });
        b.puff(e.x, e.y, 10, '#ffffff', 420);
        this.cam.shake(12);
        break;
      case 'dead': {
        const color = e.kind === 'popup' ? POPUPS[(Math.random() * 4) | 0] : { wall: '#6d5cf0', timer: '#ff5a6a', bell: '#ff9f45', scrap: '#ffffff' }[e.kind];
        for (let i = 0; i < 9; i++) b.add({ kind: 'scrap', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 620, vy: -Math.random() * 520, r: 6 + Math.random() * 9, a: Math.random() * 6, color: i % 2 ? '#ffffff' : color, t: 0.5 + Math.random() * 0.3 });
        b.add({ kind: 'burst', x: e.x, y: e.y, r: 1, a: Math.random() * 6, t: 0.18 });
        b.add({ kind: 'word', x: e.x, y: e.y - 40, vy: -70, r: 24, color: '#ffffff', word: `+${e.score}`, t: 0.7 });
        break;
      }
      case 'broken':
        for (let i = 0; i < 7; i++) b.add({ kind: 'scrap', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 480, vy: -Math.random() * 460, r: 5 + Math.random() * 8, a: Math.random() * 6, color: e.kind === 'ink' ? RED : e.kind === 'cup' ? '#ffffff' : '#d8a26c', t: 0.5 });
        break;
      case 'freed': b.add({ kind: 'ring', x: e.x, y: e.y - 50, r: 110, color: '#8ff0cf', t: 0.45 }); this.tell(T.freed[e.who as 'panda'], 2.2); break;
      case 'got': b.add({ kind: 'word', x: e.x, y: e.y - 50, vy: -60, r: 26, color: '#ffffff', word: e.gift === 'bombs' ? T.bombs : e.gift === 'heart' ? T.heart : T.guns[e.gift as GunId] ?? '', t: 1 }); break;
      case 'hurt': if (e.who === this.me) { this.red = 0.4; this.cam.shake(e.car ? 8 : 11); } b.puff(e.x, e.y, 8, '#ff8b9d', 260); break;
      case 'down': this.cam.shake(16); break;
      case 'fell': b.puff(e.x, e.y - 130, 12, '#ffffff', 260); break;
      case 'lost': this.tell(T.lost); break;
      case 'empty': if (e.who === this.me) this.tell(T.empty); break;
      case 'go': this.say(T.go, 1.8); break;
      case 'boss': this.say(T.boss, 2.4, '#ffb3c0'); break;
      case 'jam': this.tell(T.jam, 3); this.cam.shake(8); break;
      case 'stomp': this.cam.shake(18); b.puff(e.x, e.y, 14, '#ffffff', 420); break;
      case 'won':
        this.cam.shake(24);
        for (let i = 0; i < 9; i++) b.add({ kind: 'burst', x: e.x + (Math.random() - 0.5) * 460, y: e.y - Math.random() * 460, r: 1 + Math.random() * 1.6, a: Math.random() * 6, t: 0.3 + i * 0.13 });
        for (let i = 0; i < 40; i++) b.add({ kind: 'scrap', x: e.x + (Math.random() - 0.5) * 300, y: e.y - 300, vx: (Math.random() - 0.5) * 1100, vy: -Math.random() * 900, r: 10 + Math.random() * 12, a: Math.random() * 6, color: '#ffffff', t: 1 + Math.random() });
        break;
      default: break;
    }
  }

  draw(sim: Sim, u: number, dt: number): void {
    const { g, k } = this;
    const s = sim.s;
    const o = this.old;
    const spots = sim.all.map((p, i) => { const q = o.all[i] ?? p; return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 120 ? p : { x: mix(q.x, p.x, u), y: mix(q.y, p.y, u) }; });
    const cam = mix(o.cam, s.cam, u);
    this.top += (this.wantTop(sim) - this.top) * (1 - Math.exp(-dt * 5));
    this.cam.settle(dt);
    const [jx, jy] = this.cam.off(s.tick);

    // The room behind.
    g.setTransform(k, 0, 0, k, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, this.h);
    sky.addColorStop(0, '#34567d');
    sky.addColorStop(0.62, '#6f9fae');
    sky.addColorStop(1, '#e8a66b');
    g.fillStyle = sky;
    const far = -this.top * 0.3 - (900 - this.h) * 0.35;
    // The desk covers the rest.
    but(g, 0, 0, this.w, this.h, -2, far + 644, this.w + 4, 250);
    strip(g, 'far', cam * 0.12, this.w, far);
    strip(g, 'near', cam * 0.35, this.w, -this.top * 0.7 - (900 - this.h) * 0.1);

    g.setTransform(k, 0, 0, k, -cam * k + jx, -this.top * k + jy);
    this.eye = g.getTransform();
    const seen = (x: number, w: number) => x + w > cam - 30 && x < cam + this.w + 30;
    for (const p of s.pieces) if (seen(p.x, p.w)) this.piece(p);
    this.signs(sim, seen);
    for (const t of s.things) if (seen(t.x - 80, 160)) this.thing(t);
    for (const f of s.freed) figures.draw(g, f.who, 0, '#ffffff', { x: f.x, y: f.y - Math.abs(Math.sin(f.t * 9)) * 16, size: 1.6, face: f.t > 0.9 ? -1 : 1 });
    if (s.boss.on) this.boss(sim, mix(o.bx, s.boss.x, u), mix(o.by, s.boss.y, u));
    for (const i of s.items) if (i.gift) this.item(i.gift, i.x, i.y, s.tick);
    for (const f of s.foes) this.foe(f, s.tick, f.x - f.vx * DT * (1 - u), f.kind === 'bell' ? f.y - f.vy * DT * (1 - u) : f.y);
    if (s.car.there) this.car(sim, mix(o.cx, s.car.x, u), mix(o.cy, s.car.y, u));
    // One's own on top of the others.
    for (const i of sim.all.map((_, n) => n).sort((a, b) => +(a === this.me) - +(b === this.me))) { const p = sim.all[i]; if (!p.gone && !p.lost) { if (!p.car) this.hero(p, s.tick, spots[i].x, spots[i].y); if (sim.s.more.length) this.tag(i, spots[i].x, spots[i].y - (p.car ? 170 : 112)); } }
    this.shots(sim, u);
    this.bits.draw(g, dt);
    this.hints(sim, spots[this.me].x, spots[this.me].y);

    if (this.red > 0) { this.red -= dt; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(224,50,90,${Math.max(0, this.red) * 0.5})`; g.fillRect(0, 0, this.c.width, this.c.height); }
    this.hud(sim, dt);
  }

  private piece(p: Piece): void {
    const g = this.g;
    if (p.look === 'key') key(g, p.text ?? '', !!p.tint, p.x, p.y, p.w);
    else if (p.look === 'ruler') ruler(g, p.x, p.y, p.w);
    else if (p.look === 'cable') putAt(g, 'cable', p.x, p.y);
    else putAt(g, `note${p.tint ?? 0}`, p.x, p.y, 0, p.w / 130, 1);
  }
  private sign(word: string, x: number, y: number, color: string): void {
    const g = this.g;
    g.font = `900 24px ${FONT}`;
    const w = g.measureText(word).width + 34;
    g.beginPath();
    g.roundRect(x - w / 2, y - 23, w, 46, 23);
    g.fillStyle = color;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#ffffff';
    g.stroke();
    words(g, word, x, y + 1, 24, '#ffffff');
  }
  private signs(sim: Sim, seen: (x: number, w: number) => boolean): void {
    const x = LEVEL.fork.x;
    if (seen(x - 200, 600)) {
      this.sign(T.high, x + 60, LEVEL.ground - 450, '#0b6b52');
      this.sign(T.low, x + 330, LEVEL.ground + 70, '#7d3410');
    }
    const end = sim.carEnd();
    if (sim.all[this.me].car && sim.s.car.x > end - 700 && seen(end - 200, 200)) this.sign(T.gap, end - 60, LEVEL.ground - 330, INK);
  }
  private thing(t: Thing): void {
    const g = this.g;
    const x = t.x + (t.shake > 0 ? Math.sin(t.shake * 90) * 5 : 0);
    if (t.kind !== 'folder') { putAt(g, t.kind, x, t.y); return; }
    putAt(g, 'folderBack', x, t.y);
    figures.draw(g, t.who, 0, '#ffffff', { x, y: t.y - 6, size: 1.5 });
    putAt(g, 'folderFront', x, t.y);
  }
  private item(gift: string, x: number, y: number, tick: number): void {
    const g = this.g;
    const b = y - 34 + Math.sin(tick * 0.08) * 4;
    g.beginPath();
    g.arc(x, b, 35, 0, Math.PI * 2);
    g.fillStyle = '#ffffffd0';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#2fb68c';
    g.stroke();
    if (gift === 'bombs') putAt(g, 'bomb', x, b, 0, 1.15);
    else if (gift === 'heart') putAt(g, 'heart', x, b + 3, 0, 0.95);
    else putAt(g, gift === 'rocket' ? 'rocketgun' : gift, x - 21, b, 0, 0.68);
  }

  private legs(x: number, y: number, wide: number, swing: number, high: number): void {
    const g = this.g;
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    for (const d of [-1, 1]) {
      const a = Math.sin(swing + (d > 0 ? Math.PI : 0));
      const lift = Math.max(0, a) * 7;
      const fx = x + d * wide + a * 9;
      g.moveTo(x + d * wide, y - high);
      g.lineTo(fx, y - 3 - lift);
      g.lineTo(fx + 9, y - 3 - lift);
    }
    g.stroke();
  }
  private foe(f: Foe, tick: number, x: number, y: number): void {
    const g = this.g;
    g.save();
    // Whoever is hit jerks back. (Safari knows no filters on a canvas.)
    g.translate(x - (f.flash > 0 ? f.face * 5 : 0), y);
    g.scale(f.face, 1);
    const go = Math.abs(f.vx) > 8 && f.on >= 0 ? tick * 0.28 : 0;
    const bob = go ? Math.abs(Math.sin(go)) * 3 : 0;
    if (f.kind === 'bell') {
      const flap = Math.sin(tick * 0.45) * 0.5;
      putAt(g, 'wing', -36, -38, flap);
      putAt(g, 'wing', 36, -38, -flap, -1, 1);
      putAt(g, 'bell', 0, 0, (f.vx / 190) * 0.12 * f.face);
    } else if (f.kind === 'timer') {
      const c = f.doing === 'count' ? f.t / TIMER.wait : 0;
      const grow = 1 + c * 0.22 + (c ? Math.sin(tick * 0.9) * 0.04 : 0);
      this.legs(0, 0, 16, go * 1.5, 22);
      g.scale(grow, grow);
      putAt(g, 'timer', 0, -bob);
      // Digits read the same way whichever way it runs.
      g.scale(f.face, 1);
      words(g, `00:0${c ? Math.max(0, Math.ceil((1 - c) * 3) - (c > 0.66 ? 1 : 0)) : 3}`, 0, -69 - bob, 21, '#ffffff');
    } else if (f.kind === 'scrap') {
      const lean = f.on < 0 ? 0.2 : 0;
      this.legs(0, 0, 13, go * 1.3, 14);
      putAt(g, 'scrap', 0, -bob, lean);
    } else {
      const slap = f.doing === 'slap' ? Math.min(1, f.t / 0.42) : 0;
      this.legs(0, 0, 20, go, 26);
      g.rotate(-slap * 0.3 + (f.doing === 'aim' && f.t > 0.45 ? -0.08 : 0));
      if (f.kind === 'wall') {
        const open = f.doing === 'open' ? Math.min(1, f.t / 0.35) * (f.t > 1.25 ? Math.max(0, (1.5 - f.t) / 0.25) : 1) : 0;
        putAt(g, 'wall', 0, -bob);
        putAt(g, 'blaster', 34, -58 - bob);
        // The shield falls over to the front while it shoots.
        putAt(g, 'shield', 70, -62 - bob + open * 58, open * 1.45);
      } else {
        putAt(g, `popup${f.id % 4}`, 0, -bob);
        const aim = f.doing === 'aim';
        putAt(g, 'blaster', 36 + (aim ? 6 : 0), -58 - bob);
        if (aim) { const r = 5 + f.t * 16; g.beginPath(); g.arc(90, -58, r, 0, Math.PI * 2); g.fillStyle = `rgba(224,50,90,${0.35 + f.t * 0.8})`; g.fill(); g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.stroke(); }
      }
    }
    g.restore();
  }

  private gun(id: GunId, ax: number, ay: number, x: number, y: number, face: number, since: number, arm: [string, string] | null): void {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.scale(face, 1);
    g.rotate(Math.atan2(ay, ax * face));
    g.translate(-Math.max(0, 1 - since * 11) * 8, 0);
    if (arm) for (const [w, c] of [[17, INK], [11, arm[1]]] as const) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, 3); g.lineTo(12, 9); g.stroke(); }
    put(g, id === 'rocket' ? 'rocketgun' : id);
    if (arm) { g.beginPath(); g.arc(17, 13, 8, 0, Math.PI * 2); g.fillStyle = arm[0]; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
    if (since < 0.05) putAt(g, 'flash', id === 'pistol' ? 56 : 68, 0, 0, id === 'spread' ? 1.5 : 1);
    g.restore();
  }
  /** Who is who, when friends play along. */
  private tag(i: number, x: number, y: number): void {
    const g = this.g;
    if (i !== this.me) { words(g, this.names.get(i) ?? '', x, y, 22, '#ffffff', INK); return; }
    g.beginPath(); g.moveTo(x - 12, y - 8); g.lineTo(x + 12, y - 8); g.lineTo(x, y + 8); g.closePath();
    g.fillStyle = '#ffd447'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  }
  private hero(p: Player, tick: number, x: number, y: number): void {
    const g = this.g;
    if (p.out > 0) { figures.draw(g, p.hero, POSE.down, '#ffffff', { x, y, face: p.face, size: SIZE, alpha: p.out < 0.5 && tick % 8 < 4 ? 0.3 : 1 }); return; }
    // Out of reach for a moment: it blinks, but is never gone.
    const alpha = p.safe > 0 && p.safe < 9 && tick % 10 < 5 ? 0.45 : 1;
    if (p.blow < 0.2) { figures.draw(g, p.hero, POSE.hit, '#ffffff', { x, y, face: p.face, size: SIZE, alpha }); return; }
    const air = p.on < 0;
    const run = !air && Math.abs(p.vx) > 25;
    const n = air ? POSE.air : p.low ? POSE.crouch : p.threw < 0.18 ? POSE.throw : run ? POSE['run-0'] + (Math.floor(p.steps / 34) % 4) : POSE.stand;
    const tall = run || air || p.low ? 1 : 1 + Math.sin(tick * 0.07) * 0.012;
    figures.draw(g, p.hero, n, '#ffffff', { x, y, face: p.face, size: SIZE, tall, alpha });
    g.globalAlpha = alpha;
    this.gun(p.gun, p.ax, p.ay, x + p.face * 2, y - (p.low ? HOLD.low : HOLD.up), p.face, p.shot, ARM[p.hero]);
    g.globalAlpha = 1;
  }
  private car(sim: Sim, x: number, y: number): void {
    const g = this.g;
    const { car: c, tick } = sim.s;
    const p = sim.driver();
    g.save();
    if ((c.fuse > 0 || c.safe > 0) && tick % 10 < 5) g.globalAlpha = 0.5;
    const hum = p ? Math.sin(tick * 0.7) * 1.2 : 0;
    g.translate(x, y + hum);
    // The one who drives looks out at the back.
    if (p) figures.draw(g, p.hero, POSE.stand, '#ffffff', { x: -c.face * 34, y: -88, face: c.face, size: 1.9 });
    g.save();
    g.translate(c.face * 26, -104);
    g.rotate(Math.atan2(c.ay, c.ax));
    g.translate(-Math.max(0, c.cd / CAR.cd) * 7, 0);
    put(g, 'barrel');
    if (c.cd > CAR.cd * 0.6) putAt(g, 'flash', 104, 0, 0, 1.2);
    g.restore();
    putAt(g, 'car', 0, 0, 0, c.face, 1);
    putAt(g, 'turret', c.face * 26, -104, x * 0.01);
    for (const w of [-86, -28, 30, 86]) putAt(g, 'wheel', w, -21 - hum, x / 21);
    g.restore();
  }

  private boss(sim: Sim, x: number, y: number): void {
    const g = this.g;
    const { boss: b, tick } = sim.s;
    if (b.doing === 'dead' && b.t > 1.1) return;
    g.save();
    if (b.doing === 'dead') g.globalAlpha = Math.max(0, 1 - b.t);
    const jam = b.doing === 'jam';
    const shake = jam || b.doing === 'dead' ? Math.sin(tick * 1.3) * 5 : b.flash > 0 ? 4 : 0;
    const crouch = b.doing === 'stomp' && b.t < 0.6 ? b.t * 40 : 0;
    g.translate(x + shake, y);
    const walk = b.doing === 'come' ? tick * 0.2 : 0;
    [-225, -115, 115, 225].forEach((lx, i) => putAt(g, 'leg', lx, walk ? -Math.max(0, Math.sin(walk + i * 1.7)) * 14 : 0));
    g.translate(0, crouch + Math.sin(tick * 0.05) * 3);
    put(g, 'printer');
    const line = jam ? T.jammed : T.ready;
    words(g, line, -127, -333, fits(g, line, 34, 190), jam ? '#ff8b9d' : '#7dff9a');
    g.save();
    g.translate(104, -334);
    put(g, 'eyes');
    const { x: ax, y: ay } = this.eyed(sim), d = Math.atan2(ay - 50 - (y - 334), ax - x - 104);
    for (const ex of [-56, 56]) { g.beginPath(); if (jam) { g.lineWidth = 8; g.strokeStyle = RED; g.moveTo(ex - 14, -14); g.lineTo(ex + 14, 14); g.moveTo(ex + 14, -14); g.lineTo(ex - 14, 14); g.stroke(); } else { g.arc(ex + Math.cos(d) * 17, Math.sin(d) * 17, 15, 0, Math.PI * 2); g.fillStyle = RED; g.fill(); } }
    g.lineWidth = 13;
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(-98, -52); g.lineTo(-26, -34); g.moveTo(98, -52); g.lineTo(26, -34);
    g.stroke();
    g.restore();
    const open = jam || (b.doing === 'scraps' && b.t < 2.2);
    putAt(g, open ? 'mouthOpen' : 'mouthShut', -105, -222);
    g.restore();
  }

  private shots(sim: Sim, u: number): void {
    const g = this.g;
    const tick = sim.s.tick;
    for (const q of sim.s.shots) {
      if (!q.live) continue;
      const x = q.x - q.vx * DT * (1 - u);
      const y = q.y - q.vy * DT * (1 - u);
      const a = Math.atan2(q.vy, q.vx);
      if (q.kind === 'ink') {
        // Where it comes down, so that one can stand elsewhere.
        const fall = LEVEL.ground - 20 - q.y;
        const T1 = (-q.vy + Math.sqrt(Math.max(0, q.vy * q.vy + 2 * q.g * fall))) / q.g;
        g.beginPath();
        g.ellipse(q.x + q.vx * T1, LEVEL.ground - 3, 46, 9, 0, 0, Math.PI * 2);
        g.lineWidth = 5;
        g.strokeStyle = RED;
        g.stroke();
        g.fillStyle = 'rgba(224,50,90,.35)';
        g.fill();
        putAt(g, 'ink', x, y, a - Math.PI / 2);
      } else if (q.kind === 'plane') putAt(g, 'plane', x, y, a, 1, Math.cos(a) < 0 ? -1 : 1);
      else if (q.kind === 'bomb') putAt(g, 'bomb', x, y, tick * 0.25);
      else if (q.kind === 'ball' || q.kind === 'badge') putAt(g, q.kind, x, y);
      else if (q.kind === 'wave') putAt(g, 'wave', x, y, 0, 1 + Math.sin(tick * 0.6) * 0.08);
      else { putAt(g, q.kind, x, y, a); if (q.kind === 'rocket' && tick % 2) this.bits.add({ kind: 'dot', x: x - q.vx * 0.03, y: y - q.vy * 0.03, r: 9, color: '#ffffff', t: 0.25 }); }
    }
  }
  private hints(sim: Sim, x: number, y: number): void {
    if (this.phone) return;
    const { car: c } = sim.s;
    const p = sim.all[this.me];
    if (sim.nearCar(p)) this.sign(this.keyed(T.enterKey), c.x, c.y - 190, INK);
    else if (p.car && c.x > sim.carEnd() - 130) this.sign(this.keyed(T.leaveKey), x, y - 190, INK);
  }

  // ---- what lies over it ---------------------------------------------------------------------------------------
  private box(x: number, y: number, w: number, h: number): void {
    const g = this.g;
    g.beginPath();
    g.roundRect(x, y, w, h, 14);
    g.fillStyle = 'rgba(20,27,77,.9)';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#ffffff';
    g.stroke();
  }
  private hud(sim: Sim, dt: number): void {
    const g = this.g;
    const s = sim.s;
    const p = sim.all[this.me];
    const css = this.phone ? 0.5 : Math.min(1, innerHeight / 860, innerWidth / 1300);
    const k = this.d * css;
    const w = this.c.width / k;
    const h = this.c.height / k;
    const inset = this.phone ? this.inset() / css : 0;
    g.setTransform(k, 0, 0, k, 0, 0);
    let x = 20 + inset;
    const most = LEVELS[s.level].hearts;
    const wide = 108 + most * 42;
    this.box(x, 16, Math.max(wide, 250), 84);
    g.imageSmoothingEnabled = false;
    g.drawImage(figures.picture(p.hero, POSE.stand), x + 10, 14, 70, 82);
    g.imageSmoothingEnabled = true;
    for (let i = 0; i < most; i++) putAt(g, i < p.hearts ? 'heart' : 'heartOff', x + 112 + i * 42, 44, 0, 0.72);
    words(g, T.lives(p.lives), x + 92, 80, fits(g, T.lives(p.lives), 18, Math.max(wide, 250) - 102), '#ffffff', '', 'left');
    x += Math.max(wide, 250) + 14;
    if (p.car) {
      this.box(x, 16, 220, 84);
      putAt(g, 'car', x + 62, 80, 0, 0.26);
      for (let i = 0; i < CAR.hp; i++) putAt(g, i < s.car.hp ? 'heart' : 'heartOff', x + 120 + i * 36, 60, 0, 0.6);
      x += 234;
    } else {
      this.box(x, 16, 220, 84);
      putAt(g, p.gun === 'rocket' ? 'rocketgun' : p.gun, x + 26, 54, 0, 0.95);
      words(g, T.guns[p.gun], x + 148, 40, fits(g, T.guns[p.gun], 18, 132), '#d5dcff');
      words(g, p.gun === 'pistol' ? '∞' : `${p.ammo}`, x + 154, 74, 30, BLUE);
      x += 234;
    }
    if (!this.phone) { this.box(x, 16, 130, 84); putAt(g, 'bomb', x + 40, 58, 0, 1.1); words(g, `×${p.bombs}`, x + 88, 60, 28, '#ffffff'); }
    const right = w - 20 - inset - (this.phone ? 110 : 0);
    this.box(right - 220, 16, 220, 84);
    words(g, T.saved(s.saved.length), right - 110, 42, fits(g, T.saved(s.saved.length), 22, 200), '#ffffff');
    words(g, `${s.score}`, right - 110, 76, 24, '#d5dcff');

    if (s.boss.on && s.boss.doing !== 'dead') {
      const bw = Math.min(760, w * 0.44);
      const by = this.phone ? h - 52 : h - 60;
      this.box((w - bw) / 2, by, bw, 38);
      g.fillStyle = s.boss.doing === 'jam' ? '#ff8b9d' : '#ff5a6a';
      g.beginPath();
      g.roundRect((w - bw) / 2 + 7, by + 7, Math.max(8, (bw - 14) * (s.boss.hp / BOSS.hp)), 24, 8);
      g.fill();
      words(g, T.boss, w / 2, by + 20, 20, '#ffffff', INK);
    }
    // On a phone the line with the tips reaches further down.
    const top = h * (this.phone ? 0.36 : 0.3);
    if ((this.banner.t -= dt) > 0) words(g, this.banner.word, w / 2, top, fits(g, this.banner.word, this.phone ? 60 : 76, w - 80), this.banner.color, INK);
    if ((this.note.t -= dt) > 0) words(g, this.note.word, w / 2, top + (this.banner.t > 0 ? 76 : 0), fits(g, this.note.word, 34, w - 80), '#ffffff', INK);
  }
  private inset(): number { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe')) || 0; }
}
