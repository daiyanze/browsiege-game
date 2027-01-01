// Draws the brawl on one canvas: the page, whoever fights on it, what flies about, and the bar below.
import { but } from '../../../shared/content/paint';
import { Bits, Camera, Figures, FONT, fillWindow, words } from '../../../shared/engine';
import { H, HEROES, HZ, PLATS, SPOTS, STATS, SWINGS, TRICKS, W, type HeroId } from './data';
import { bodyOf, type Ev, type Fighter, type Sim, type Thing } from './sim';
import { T } from './words';
import { hyp } from '../../../shared/content/hyp';

export const TEAMS = ['#2f7bff', '#ff7a1a'];
const INK = '#141b4d';
const TAU = Math.PI * 2;
/** Room for the thumbs when a phone is held upright. */
const THUMBS = 216;

/** Four pictures of each, looking right: standing, two steps, and striking. */
export const figures = new Figures<HeroId>(58, 68, 29, 65);

export class Stage {
  private g: CanvasRenderingContext2D;
  private page: HTMLCanvasElement | null = null;
  /** The world as it was last put into place, for coins that fall on top of it. */
  eye: DOMMatrix | null = null;
  private cam = new Camera(W, H);
  private bits = new Bits(INK, {
    cone: (g, b, u) => { const r = b.r * (1.1 - u * 0.5); const way = b.a! > 0 ? 0 : Math.PI; g.beginPath(); g.arc(b.x, b.y, r, way - TRICKS.bat.half, way + TRICKS.bat.half); g.lineCap = 'round'; g.lineWidth = 16 * u + 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 16 * u; g.strokeStyle = b.color; g.stroke(); },
    // Windows that shut one after the other, from the edge inwards.
    closed: (g, b, u) => {
      for (let i = 3; i >= 0; i--) {
        const age = (1 - u) * 1.5 - i * 0.12;
        if (age < 0 || age > 1) continue;
        const k = age < 0.25 ? age * 4 : 1 - (age - 0.25) * 0.75;
        const [w, h] = [190 * k, 130 * k];
        const [x, y] = [b.x + Math.cos(b.a!) * (70 + i * 105), b.y + Math.sin(b.a!) * (70 + i * 105)];
        g.globalAlpha = Math.min(1, (1 - age) * 2);
        this.window(x - w / 2, y - h / 2, w, h, b.color, '#ffffff', true);
      }
    },
  });
  /** On a phone the picture is closer and goes along with the player, and the bars are left to the page around it. */
  phone = false;
  /** What friends are called, by their number. */
  names = new Map<number, string>();
  /** CSS pixels at the bottom kept free for thumbs. */
  private room = 0;
  /** World pixels for each CSS pixel. */
  private css = 1;
  private from: [number, number][] = [];
  private banner = { word: '', t: 0, big: false };

  constructor(private c: HTMLCanvasElement) {
    this.g = c.getContext('2d')!;
    this.fit();
  }
  fit(): void {
    const d = fillWindow(this.c);
    this.cam.scale = Math.min(this.c.width / W, this.c.height / H);
    this.room = this.phone && innerHeight > innerWidth ? THUMBS : 0;
    // Close enough to tell the animals apart, but as much of the page as possible.
    if (this.phone) this.cam.scale = Math.max(this.cam.scale, Math.max(0.42, Math.min(0.5, (innerHeight - this.room) / 900)) * d);
    this.css = d / this.cam.scale;
    this.page = null;
  }
  reset(x = SPOTS[0][0]): void { this.cam.x = x; this.cam.y = H; this.cam.calm(); this.bits.clear(); this.from = []; this.banner.t = 0; }
  say(word: string, secs = 1.2, big = true): void { this.banner = { word, t: secs, big }; }
  /** Call before every step, so that what is drawn can lie between two of them. */
  remember(sim: Sim): void { this.from = sim.s.fighters.map((f) => [f.x, f.y]); }

  /** Moves the picture after the player, never past the edges of the page. */
  private follow(f: Fighter, dt: number): void {
    const w = this.c.width / this.cam.scale;
    const h = this.c.height / this.cam.scale - this.room * this.css;
    if (!f.out) this.cam.glide(f.x + (W / 2 - f.x) * 0.22 + Math.max(-160, Math.min(160, f.vx * 0.2)), f.y - 60 - h * 0.12, dt);
    this.cam.frame(w, h);
  }

  // ---- the page behind it all, drawn once ----------------------------------------------------
  private drawPage(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * this.cam.scale);
    c.height = Math.ceil(H * this.cam.scale);
    const g = c.getContext('2d')!;
    g.scale(this.cam.scale, this.cam.scale);
    const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    g.fillStyle = '#e8ecf5';
    g.fillRect(0, 0, W, H);
    // What the page has in the background is paler than anything one can stand on.
    for (const [x, y, w, h] of [[60, 130, 420, 300], [1440, 130, 420, 300], [60, 470, 190, 330], [1670, 470, 190, 330], [860, 130, 200, 200]]) box(x, y, w, h, 14, '#dfe5f1');
    for (let i = 0; i < 5; i++) { box(90, 330 + i * 18, 300 - (i % 3) * 60, 8, 4, '#d2daea'); box(1470, 330 + i * 18, 320 - (i % 2) * 90, 8, 4, '#d2daea'); }
    box(0, 0, W, 64, 0, '#ffffff');
    g.fillStyle = '#ccd5e6';
    g.fillRect(0, 64, W, 3);
    for (const p of PLATS) {
      box(p.x, p.y + 9, p.w, p.h, p.look === 'button' ? p.h / 2 : 12, '#1a245526');
      const lines = (n: number, color: string) => { for (let i = 0; i < n; i++) box(p.x + 20, p.y + 26 + i * 26, (p.w - 40) * [0.92, 0.7, 0.82, 0.5][i % 4], 11, 5, color); };
      if (p.look === 'floor') {
        box(p.x, p.y, p.w, p.h, 12, '#2c3a63');
        box(p.x, p.y, p.w, 10, 5, '#4a5c92');
        for (let i = 0; i < 5; i++) box(p.x + 60 + i * 270, p.y + 32, 150 - (i % 2) * 40, 12, 6, '#475788');
      } else if (p.look === 'button') {
        box(p.x, p.y, p.w, p.h, p.h / 2, '#6d5cf0');
        g.fillStyle = '#fff'; g.font = `800 26px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(T.button, p.x + p.w / 2, p.y + p.h / 2 + 1);
      } else {
        box(p.x, p.y, p.w, p.h, 12, '#a9b6d0');
        box(p.x + 3, p.y + 3, p.w - 6, p.h - 6, 10, '#ffffff');
        if (p.look === 'picture') {
          g.save(); g.beginPath(); g.roundRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6, 10); g.clip();
          box(p.x, p.y, p.w, p.h, 0, '#8bdccb'); g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(p.x + 290, p.y + 52, 26, 0, TAU); g.fill();
          g.fillStyle = '#3fa8a5'; g.beginPath(); g.moveTo(p.x, p.y + 150); g.lineTo(p.x + 120, p.y + 50); g.lineTo(p.x + 220, p.y + 150); g.fill();
          g.fillStyle = '#2c8590'; g.beginPath(); g.moveTo(p.x + 130, p.y + 150); g.lineTo(p.x + 250, p.y + 78); g.lineTo(p.x + 380, p.y + 150); g.fill(); g.restore();
        } else lines(p.look === 'card' ? 4 : 1, '#c6cfdf');
      }
    }
    return c;
  }

  // ---- what happened ---------------------------------------------------------------------------
  events(sim: Sim, me: number): void {
    for (const e of sim.events) {
      switch (e.e) {
        case 'jump': case 'land': this.bits.puff(e.x, e.y, 4); break;
        case 'dodge': this.bits.add({ kind: 'ring', x: e.x, y: e.y - 44, r: 46, color: '#ffffff', t: 0.25 }); break;
        case 'rescue': this.bits.puff(e.x, e.y, 8, '#bfe3ff', 200); break;
        case 'charged': this.bits.add({ kind: 'ring', x: e.x, y: e.y - 44, r: 62, color: '#ffd43b' }); break;
        case 'copied': this.bits.add({ kind: 'ring', x: e.x, y: e.y - 44, r: 70, color: '#9d8bff' }); break;
        case 'back': this.bits.add({ kind: 'ring', x: e.x, y: e.y - 44, r: 90, color: TEAMS[sim.s.fighters[e.id].team], t: 0.45 }); break;
        case 'hit': {
          const big = Math.min(1, e.force / 1500);
          this.bits.add({ kind: 'star', x: e.x, y: e.y, r: 34 + big * 66, color: big > 0.6 ? '#ff5a3d' : '#ffd43b', t: 0.14 + big * 0.12, a: Math.random() * TAU });
          for (let i = 0; i < 4 + big * 8; i++) { const a = Math.atan2(e.vy, e.vx || 0.01) + (Math.random() - 0.5) * 1.6; const v = 260 + Math.random() * 500 * (0.5 + big); this.bits.add({ kind: 'line', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.22, r: 5, color: '#fff3b0' }); }
          if (e.id === me || e.by === me) { this.bits.add({ kind: 'word', x: e.x, y: e.y - 60, vy: -70, t: 0.6, r: 22 + big * 16, word: `${Math.round(e.dmg)}`, color: e.id === me ? '#ff4d5e' : '#ffffff' }); this.cam.shake(big * 11); }
          break;
        }
        case 'block': this.bits.add({ kind: 'ring', x: e.x, y: e.y, r: 34, color: '#ffffff', t: 0.18 }); break;
        case 'broken': this.bits.add({ kind: 'word', x: e.x, y: e.y - 120, vy: -40, t: 1, r: 26, word: T.broken, color: '#ff4d5e' }); this.bits.puff(e.x, e.y - 50, 12, TEAMS[sim.s.fighters[e.id].team], 380); break;
        case 'boom':
          if (e.what === 'slam') { this.bits.add({ kind: 'ring', x: e.x, y: e.y - 6, r: TRICKS.gorilla.r, color: '#ffffff', t: 0.32 }); this.bits.puff(e.x - 90, e.y, 7, '#c9b79a', 260); this.bits.puff(e.x + 90, e.y, 7, '#c9b79a', 260); this.cam.shake(7); }
          else if (e.what === 'cry') for (let i = 0; i < 3; i++) this.bits.add({ kind: 'cone', x: e.x, y: e.y - 56, r: TRICKS.bat.reach * (0.55 + i * 0.22), t: 0.26 + i * 0.07, a: e.face, color: '#8a5cff' });
          else if (e.what === 'burst') this.bits.add({ kind: 'ring', x: e.x, y: e.y - 44, r: TRICKS.rabbit.burst, color: '#2fd6a0', t: 0.36 });
          else if (e.what === 'blast') { for (let i = 0; i < 16; i++) this.bits.add({ kind: 'line', x: e.x + e.face * 50, y: e.y - 30 - Math.random() * 60, vx: e.face * (500 + Math.random() * 700), vy: (Math.random() - 0.5) * 200, t: 0.28, r: 7, color: '#ffffff' }); }
          else this.bits.puff(e.x, e.y, 6, '#ffffff', 200);
          break;
        case 'ko': {
          const color = TEAMS[sim.s.fighters[e.id].team];
          this.bits.add({ kind: 'closed', x: e.x, y: e.y, r: 120, t: 0.7, color, a: { left: 0, right: Math.PI, top: Math.PI / 2, bottom: -Math.PI / 2 }[e.side] });
          const word = T.out(T.heroes[sim.s.fighters[e.id].hero][0]);
          const half = Math.max(110, this.wide(word, 34) / 2 + 16);
          const [x, y] = [Math.max(half, Math.min(W - half, e.x)), Math.max(150, Math.min(H - 190, e.y))];
          this.bits.add({ kind: 'word', x, y, t: 1, r: 34, word, color });
          this.cam.shake(e.id === me ? 18 : 9);
          break;
        }
      }
    }
  }

  // ---- one picture -----------------------------------------------------------------------------
  draw(sim: Sim, me: number, between: number, dt: number): void {
    const g = this.g;
    const s = sim.s;
    this.page ??= this.drawPage();
    this.cam.settle(dt);
    if (this.phone) this.follow(s.fighters[me], dt);
    else this.cam.whole(this.c.width, this.c.height);
    const { ox, oy, scale } = this.cam;
    const [jx, jy] = this.cam.off(s.tick);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = INK;
    // The page covers the rest, as far as it reaches when it shakes.
    const [wx, wy] = [Math.max(0, jx), Math.max(0, jy)];
    but(g, 0, 0, this.c.width, this.c.height, ox + wx, oy + wy, W * scale - Math.abs(jx), H * scale - Math.abs(jy));
    g.save();
    g.beginPath();
    g.rect(ox, oy, W * scale, H * scale);
    g.clip();
    g.translate(ox + jx, oy + jy);
    g.drawImage(this.page, 0, 0);
    g.scale(scale, scale);
    this.eye = g.getTransform();
    for (const t of s.things) if (t.kind === 'puddle') this.puddle(t, s.tick);
    // The player's own last, so that nobody hides them.
    const order = [...s.fighters].sort((a, b) => +(a.id === me) - +(b.id === me));
    for (const f of order) if (!f.out) this.fighter(sim, f, f.id === me, between);
    for (const t of s.things) if (t.kind !== 'puddle') this.thing(sim, t);
    this.bits.draw(g, dt);
    let mid: [number, number] = [W / 2, 300];
    let big = [120, 46];
    if (this.phone) {
      const w = this.c.width / this.cam.scale;
      const h = this.c.height / this.cam.scale - this.room * this.css;
      const [l, t] = [-this.cam.ox / this.cam.scale, -this.cam.oy / this.cam.scale];
      mid = [l + w / 2, t + h * 0.36];
      big = [64 * this.css, 20 * this.css];
      const f = s.fighters[me];
      if (f.out && s.phase !== 'over') words(g, T.backIn(Math.ceil(f.out / HZ)), mid[0], mid[1], big[1], '#ffffff', INK);
      this.beyond(sim, me, l, t, w, h);
    } else { this.top(sim); this.bar(sim, me); }
    if (this.banner.t > 0) {
      this.banner.t -= dt;
      const size = big[+!this.banner.big];
      const room = (this.phone ? this.c.width / this.cam.scale : W) * 0.92;
      words(g, this.banner.word, ...mid, Math.min(size, (size * room) / this.wide(this.banner.word, size)), '#ffffff', INK);
    }
    g.restore();
  }
  /** Little arrows at the edge for foes who are not in the picture. */
  private beyond(sim: Sim, me: number, l: number, t: number, w: number, h: number): void {
    const g = this.g;
    const r = 7 * this.css;
    for (const f of sim.s.fighters) {
      if (f.out || f.team === sim.s.fighters[me].team || (f.x > l - 20 && f.x < l + w + 20)) continue;
      const right = f.x > l + w / 2;
      const x = right ? l + w - r * 0.6 : l + r * 0.6;
      const y = Math.max(t + r * 9, Math.min(t + h - r * 2, f.y - 40));
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (right ? -r : r) * 1.5, y - r); g.lineTo(x + (right ? -r : r) * 1.5, y + r); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = 3 * this.css; g.strokeStyle = '#ffffff'; g.stroke(); g.fillStyle = TEAMS[f.team]; g.fill();
    }
  }

  private fighter(sim: Sim, f: Fighter, mine: boolean, between: number): void {
    const g = this.g;
    const a = f.act;
    const tick = sim.s.tick;
    const old = this.from[f.id];
    const near = old && hyp(f.x - old[0], f.y - old[1]) < 120;
    let x = near ? old[0] + (f.x - old[0]) * between : f.x;
    const y = near ? old[1] + (f.y - old[1]) * between : f.y;
    const b = bodyOf(f);
    // How the one picture is bent into every pose.
    let n = 0;
    let turn = 0;
    let sx = 1;
    let sy = 1;
    let skew = 0;
    let middle = false;
    if (f.lag > 0 && f.stun > 0) x += (f.lag % 2 ? 3 : -3);
    if (f.stun > 0) {
      const v = hyp(f.vx, f.vy);
      if (v > 750) { turn = -(tick + between) * 0.42; middle = true; } else { turn = -0.4; sx = 1.08; sy = 0.92; }
    } else if (f.pin > 0 || a.do === 'held') { turn = Math.sin(tick * 0.9) * 0.1; sy = 0.94; }
    else if (a.do === 'dazed') turn = Math.sin(tick * 0.12) * 0.18;
    else if (a.do === 'charge') { n = 0; const k = Math.min(1, a.t / 45); turn = a.swing === 'side' ? -0.18 - k * 0.2 : 0; sy = 1 - 0.1 - k * 0.1; sx = 1.08 + k * 0.08; if (k >= 1) x += tick % 2 ? 2 : -2; }
    else if (a.do === 'swing') {
      n = 3;
      const w = SWINGS[a.swing].wait * slowness(f);
      const go = Math.min(1, a.t / w);
      if (a.swing === 'side') { skew = -0.25 * go; sx = 1 + 0.12 * go; } else if (a.swing === 'up') { turn = -1.05 * go; sy = 1.06; } else if (a.swing === 'dive') { turn = 1.2 * go; middle = true; } else { sy = 0.82; sx = 1.18; }
    } else if (a.do === 'trick') {
      n = 3;
      if (f.hero === 'badger') { n = a.t < 13 ? 0 : 3; turn = a.t < 13 ? -0.5 : 0.35; }
      else if (f.hero === 'gorilla') { n = a.n >= 2 ? 3 : 0; sy = a.n >= 2 ? 0.86 : 1.12; }
      else if (f.hero === 'frog') { turn = a.t * 0.3; middle = true; }
      else if (f.hero === 'shark' || f.hero === 'croc') { skew = -0.22; sx = 1.1; }
      else if (f.hero === 'elephant') { sx = a.t < 42 ? 1 + Math.sin(a.t * 0.8) * 0.04 : 1.14; }
    } else if (a.do === 'rescue') { const r = STATS[f.hero].rescue; if (r === 'dash') { sy = 1.2; sx = 0.86; } else if (r === 'fly') { turn = Math.sin(tick * 0.6) * 0.08; n = 1 + (Math.floor(tick / 4) % 2); } else turn = -0.2; }
    else if (a.do === 'dodge') turn = a.dx * f.face * 0.5;
    else if (a.do === 'guard') { sx = 1.06; sy = 0.9; }
    else if (f.on < 0) { n = 2; const v = Math.max(-1, Math.min(1, f.vy / 900)); sy = 1.08 + Math.abs(v) * 0.04; sx = 0.94; turn = v * 0.12; }
    else if (Math.abs(f.vx) > 60) { n = [1, 0, 2, 0][Math.floor(tick / 5) % 4]; turn = 0.05; }
    else sy = 1 + Math.sin((tick + f.id * 9) * 0.09) * 0.018;

    if (a.do === 'rescue' && a.hx) { g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 50); g.lineTo(a.hx, a.hy); g.stroke(); g.strokeStyle = '#ffd43b'; g.lineWidth = 4; g.stroke(); }
    if (f.stun > 0 && hyp(f.vx, f.vy) > 700 && tick % 2 === 0) this.bits.add({ kind: 'dot', x, y: y - 44, t: 0.4, r: 15, color: TEAMS[f.team] + '88' });

    let alpha = f.safe > 0 && tick % 8 < 4 ? 0.45 : 1;
    if (a.do === 'dodge' && a.t < 18) alpha = 0.4;
    if (f.hero === 'frog' && a.do === 'trick') alpha = 0.8;
    const white = f.lag > 0 && f.stun > 0 && f.lag % 4 > 1;
    figures.draw(g, f.hero, n, f.pin > 0 ? '#ff2d55' : TEAMS[f.team], { x, y, face: f.face, turn, wide: sx, tall: sy, lean: skew, middle: middle ? b.h / 2 : 0, alpha }, white ? '#ffffff' : '');

    if (a.do === 'swing') this.arc(f, a.swing, a.t, a.k, x, y);
    if (a.do === 'trick') this.tool(f, a.t, x, y);
    if (a.do === 'guard') this.shield(x, y - b.h / 2, Math.max(0, f.shield / 42), TEAMS[f.team], f.face);
    if (a.do === 'dazed') {
      // It hangs, like a page that does not answer.
      const cy = y - b.h - 26;
      g.beginPath(); g.arc(x, cy, 17, 0, TAU); g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#8fa0c8'; g.stroke();
      g.beginPath(); g.arc(x, cy, 17, tick * 0.16, tick * 0.16 + 1.7); g.strokeStyle = '#ffffff'; g.stroke();
    }
    if (f.pin > 0) { g.fillStyle = '#c4163c'; g.fillRect(x - 3, y - b.h - 12, 6, 34); g.beginPath(); g.arc(x, y - b.h - 18, 15, 0, TAU); g.fillStyle = '#ff2d55'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); }
    if (mine) {
      const ty = y - b.h - 34 - (f.pin > 0 ? 22 : 0);
      g.beginPath(); g.moveTo(x - 17, ty - 16); g.lineTo(x + 17, ty - 16); g.lineTo(x, ty + 6); g.closePath();
      g.lineWidth = 6; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.stroke(); g.fillStyle = TEAMS[f.team]; g.fill();
      words(g, this.phone ? `${T.you} ${Math.round(f.pct)}%` : T.you, x, ty - (this.phone ? 18 + 8 * this.css : 34), this.phone ? 16 * this.css : 24, this.phone ? heat(f.pct) : TEAMS[f.team], this.phone ? INK : '#ffffff');
    } else if (this.phone) words(g, `${Math.round(f.pct)}%`, x, y - b.h - 14 - 5 * this.css - (f.pin > 0 ? 26 : 0), 12 * this.css, heat(f.pct), INK);
  }

  /** The sweep of a blow, where it hits. */
  private arc(f: Fighter, swing: keyof typeof SWINGS, t: number, k: number, x: number, y: number): void {
    const g = this.g;
    const wait = Math.round(SWINGS[swing].wait * slowness(f));
    const u = (t - wait) / (SWINGS[swing].live + 4);
    if (u < 0 || u > 1) return;
    g.save();
    g.globalAlpha = 1 - u * 0.8;
    g.lineCap = 'round';
    const color = k > 0.5 ? '#ff5a3d' : '#ffd43b';
    const draw = () => { g.lineWidth = 24 * (1 - u * 0.6); g.strokeStyle = INK; g.stroke(); g.lineWidth = 15 * (1 - u * 0.6); g.strokeStyle = color; g.stroke(); };
    g.translate(x, y);
    g.scale(f.face, 1);
    g.beginPath();
    if (swing === 'side') { g.ellipse(24, -48, 78, 40, 0, -1.1 + u * 0.7, 0.5 + u * 0.7); draw(); }
    else if (swing === 'up') { g.ellipse(4, -78, 58, 76, 0, -2.6 + u * 0.7, -0.9 + u * 0.7); draw(); }
    else if (swing === 'dive') { g.ellipse(0, -14, 46, 50, 0, 2.6 - u * 0.6, 0.9 - u * 0.6, true); draw(); }
    else { g.moveTo(34, -10); g.lineTo(66 + u * 34, -14); draw(); g.beginPath(); g.moveTo(-34, -10); g.lineTo(-66 - u * 34, -14); draw(); }
    g.restore();
  }

  /** What a hero has in hand for its own trick. */
  private tool(f: Fighter, t: number, x: number, y: number): void {
    const g = this.g;
    g.save();
    g.translate(x, y - 46);
    if (f.hero === 'badger') {
      const m = TRICKS.badger;
      const a = t < m.wait ? -2.3 : t < m.wait + m.live ? -2.3 + ((t - m.wait) / m.live) * 2.6 : 0.3;
      g.rotate(a * f.face);
      g.translate(88 * f.face, 0);
      g.rotate(-a * f.face * 0.4);
      g.beginPath(); g.roundRect(-46, -36, 92, 72, 12); g.fillStyle = '#c7c3bb'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.roundRect(-36, -32, 72, 54, 9); g.fillStyle = '#fffaf0'; g.fill();
      words(g, 'DEL', 0, -4, 28, '#d3203f', '');
    } else if (f.hero === 'elephant' && t <= TRICKS.elephant.suck) {
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const u = 1 - ((t * 0.045 + i / 9) % 1); const d = 50 + u * (TRICKS.elephant.reach - 50); const h = (((i * 37) % 11) / 5.5 - 1) * 78 * u; g.globalAlpha = 1 - u * 0.7; g.beginPath(); g.moveTo(d * f.face, h); g.lineTo((d + 40 * u + 8) * f.face, h * 1.12); g.stroke(); }
    } else if (f.hero === 'shark') {
      g.fillStyle = '#6fd3ff'; g.strokeStyle = INK; g.lineWidth = 5;
      g.beginPath(); g.moveTo(70 * f.face, 46); g.quadraticCurveTo(-20 * f.face, 50, -92 * f.face, -4 + Math.sin(t) * 8); g.quadraticCurveTo(-60 * f.face, 46, -100 * f.face, 46); g.closePath(); g.stroke(); g.fill();
    } else if (f.hero === 'croc' && t <= TRICKS.croc.ticks) {
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round';
      for (const h of [-20, 6, 30]) { g.beginPath(); g.moveTo(-50 * f.face, h); g.lineTo(-110 * f.face, h); g.stroke(); }
    }
    g.restore();
  }

  private puddle(t: Extract<Thing, { kind: 'puddle' }>, tick: number): void {
    const g = this.g;
    g.globalAlpha = Math.min(1, t.t * 1.5);
    g.beginPath();
    g.roundRect(t.l, t.y - 6, t.r - t.l, 20, 10);
    g.fillStyle = '#b6e84a'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#4c7a12'; g.stroke();
    g.fillStyle = '#e9ffb0';
    for (let i = 0; i < 4; i++) { const r = 3 + ((tick / 20 + i) % 1) * 6; g.beginPath(); g.arc(t.l + ((i + 0.5) / 4) * (t.r - t.l), t.y - r, r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
  private thing(sim: Sim, t: Exclude<Thing, { kind: 'puddle' }>): void {
    const g = this.g;
    const tick = sim.s.tick;
    g.save();
    g.translate(t.x, t.y);
    g.lineWidth = 5;
    g.strokeStyle = INK;
    if (t.kind === 'copy') {
      const n = t.wait > 0.4 ? 3 : t.vx ? [1, 0, 2, 0][Math.floor(tick / 5) % 4] : 0;
      figures.draw(g, 'kangaroo', n, TEAMS[t.team], { x: 0, y: 0, face: t.face, size: 1.84, alpha: Math.min(0.72, t.t * 2) });
    } else if (t.kind === 'card') {
      g.rotate(tick * 0.5);
      g.beginPath(); g.roundRect(-27, -18, 54, 36, 6); g.stroke(); g.fillStyle = '#3f57e8'; g.fill();
      g.fillStyle = INK; g.fillRect(-27, -9, 54, 9); g.fillStyle = '#ffd43b'; g.fillRect(-19, 5, 14, 8);
    } else if (t.kind === 'pin') {
      g.scale(Math.sign(t.vx) || 1, 1);
      g.beginPath(); g.moveTo(-4, -3); g.lineTo(34, 0); g.lineTo(-4, 3); g.fillStyle = '#dfe5f1'; g.stroke(); g.fill();
      g.beginPath(); g.roundRect(-26, -15, 24, 30, 6); g.stroke(); g.fillStyle = '#ff2d55'; g.fill();
    } else { g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.stroke(); g.fillStyle = '#b6e84a'; g.fill(); g.beginPath(); g.arc(-5, -6, 5, 0, TAU); g.fillStyle = '#efffc4'; g.fill(); }
    g.restore();
  }
  /** A little browser window. */
  private window(x: number, y: number, w: number, h: number, bar: string, inside: string, cross: boolean): void {
    const g = this.g;
    const top = Math.min(24, h * 0.22);
    g.beginPath(); g.roundRect(x, y, w, h, 9); g.fillStyle = inside; g.fill();
    g.save(); g.clip(); g.fillStyle = bar; g.fillRect(x, y, w, top); g.restore();
    g.beginPath(); g.roundRect(x, y, w, h, 9); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
    if (cross) { const r = top * 0.26; const [cx, cy] = [x + w - top * 0.7, y + top / 2]; g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke(); }
  }
  /** The shield is a window held up in front. It cracks as it wears out, and its bar runs down. */
  private shield(x: number, y: number, k: number, color: string, face: number): void {
    const g = this.g;
    const [w, h] = [122, 124];
    const l = x - w / 2 + face * 8;
    const t = y - h / 2 - 4;
    this.window(l, t, w, h, '#8fa0c8', color + '38', false);
    g.fillStyle = k < 0.4 ? '#ff4d5e' : color;
    g.fillRect(l + 3, t + 3, (w - 6) * k, 19);
    if (k > 0.7) return;
    g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.lineJoin = 'round';
    const crack = (dots: [number, number][]) => { g.beginPath(); for (const [u, v] of dots) g.lineTo(l + u * w, t + v * h); g.stroke(); };
    crack([[0.98, 0.3], [0.78, 0.42], [0.84, 0.56], [0.62, 0.66]]);
    if (k < 0.4) { crack([[0.02, 0.8], [0.22, 0.7], [0.3, 0.5], [0.46, 0.46]]); crack([[0.78, 0.42], [0.6, 0.34], [0.5, 0.2]]); }
  }

  /** How wide a word gets at that size. */
  private wide(word: string, size: number): number { this.g.font = `900 ${size}px ${FONT}`; return this.g.measureText(word).width; }

  // ---- numbers ------------------------------------------------------------------------------------
  private top(sim: Sim): void {
    const g = this.g;
    const s = sim.s;
    words(g, `${T.blue}  ${T.lives(s.lives[0])}`, 40, 33, 32, '#1f62dd', '', 'left');
    words(g, `${T.orange}  ${T.lives(s.lives[1])}`, W - 40, 33, 32, '#c95200', '', 'right');
    const left = Math.max(0, Math.ceil((s.phase === 'count' ? 240 * HZ : s.left) / HZ));
    words(g, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, W / 2, 34, 38, s.phase === 'extra' || left <= 20 ? '#e0203f' : INK, '');
  }
  private bar(sim: Sim, me: number): void {
    const g = this.g;
    const w = 142;
    sim.s.fighters.forEach((f, i) => {
      const x = f.team ? W - 20 - (12 - i) * (w + 8) + 8 : 20 + i * (w + 8);
      const y = 974;
      const mine = f.id === me;
      g.beginPath(); g.roundRect(x, y, w, 92, 12); g.fillStyle = '#141b4df0'; g.fill();
      g.lineWidth = mine ? 6 : 3; g.strokeStyle = mine ? '#ffffff' : TEAMS[f.team]; g.stroke();
      if (mine) { g.lineWidth = 3; g.strokeStyle = TEAMS[f.team]; g.stroke(); }
      g.globalAlpha = f.out ? 0.35 : 1;
      g.drawImage(figures.look(f.hero, 0, INK), x - 3, y + 19, 58, 67);
      // A long name goes over the ears.
      const name = this.names.get(f.id) ?? T.heroes[f.hero][0];
      const long = this.wide(name, 20);
      words(g, name, x + w - 10, y + 21, Math.min(20, (20 * (w - 20)) / long), '#ffffff', long > 84 ? INK : '', 'right');
      const p = Math.round(f.pct);
      if (f.out) words(g, `${Math.ceil(f.out / HZ)}`, x + w - 12, y + 54, 34, '#aab6ff', '', 'right');
      else words(g, `${p}%`, x + w - 10, y + 54, p > 99 ? 29 : 34, heat(p), '', 'right');
      // How soon the own trick is ready again.
      g.globalAlpha = 1;
      const k = 1 - f.cd / STATS[f.hero].cd;
      g.fillStyle = '#ffffff30'; g.fillRect(x + 12, y + 79, w - 24, 6);
      g.fillStyle = k >= 1 ? '#2fd6a0' : '#8fa0ff'; g.fillRect(x + 12, y + 79, (w - 24) * k, 6);
    });
  }
}
/** The colour of somebody's percentage. */
const heat = (p: number) => (p < 40 ? '#ffffff' : p < 80 ? '#ffd43b' : p < 120 ? '#ff9a3d' : '#ff6473');
const slowness = (f: Fighter) => bodyOf(f).slow;
