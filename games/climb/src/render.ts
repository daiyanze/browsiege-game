// Draws the climb on one canvas: the endless page, whoever is on it, and how far everybody is.
import { around } from '../../../shared/content/paint';
import { Bits, Camera, Figures, FONT, fillWindow, words } from '../../../shared/engine';
import type { HeroId } from '../../../shared/content/cast';
import { BODY, CRUMBLE, DROP, HZ, MOVE, W } from './data';
import type { Drop, Racer, Sim } from './sim';
import type { Piece, Rope, Tower } from './tower';
import { T } from './words';

const INK = '#1b2440';
const HOT = '#ff5a36';
const SUN = '#ffd43b';
const SKY = '#f3f5f9';
/** Size of one pixel of an animal, and on a phone, where everything is smaller. */
const SIZE = 1.3;
const SIZE_PHONE = 1.55;
/** CSS pixels for the thumbs at the bottom of an upright phone, and for the bar on the right. */
const THUMBS = 150;
const BAR = 14;

export const figures = new Figures<HeroId>(58, 68, 29, 65, 3);

export class Stage {
  private g: CanvasRenderingContext2D;
  private cam = new Camera(W, 1000);
  private bits = new Bits(INK);
  phone = false;
  private css = 1;
  private room = 0;
  private from: [number, number][] = [];
  private banner = { word: '', t: 0 };
  private wide = 0;

  constructor(private c: HTMLCanvasElement) { this.g = c.getContext('2d')!; this.fit(); }
  fit(): void {
    const d = fillWindow(this.c);
    const upright = innerHeight > innerWidth;
    this.room = this.phone && upright ? THUMBS : 0;
    this.wide = innerWidth - (innerWidth < 900 ? BAR : 0);
    // About three floors at once; on something narrow, most of the width instead.
    this.cam.scale = Math.max(Math.min(this.wide / W, innerHeight / 980), Math.min(this.wide / 690, (innerHeight - this.room) / (this.phone ? 660 : 780))) * d;
    this.css = d / this.cam.scale;
  }
  /** Where the tower ends on the left, in CSS pixels, for what the page puts beside it. */
  get left(): number { return Math.max(0, this.ox(0) / (this.css * this.cam.scale)); }
  private ox(x: number): number { return this.cam.ox + x * this.cam.scale; }
  reset(sim: Sim): void { this.bits.clear(); this.cam.calm(); this.cam.x = W / 2; this.cam.y = sim.tower.y(0) - 260; this.from = []; this.banner.t = 0; }
  say(word: string, secs = 1): void { this.banner = { word, t: secs }; }
  /** What friends are called, by their number. */
  names = new Map<number, string>();
  remember(sim: Sim): void { this.from = sim.s.racers.map((r) => [r.x, r.y]); }

  events(sim: Sim, me: number): void {
    const seen = (y: number) => Math.abs(y - this.cam.y) < 1000;
    for (const e of sim.events) {
      if ('y' in e && !seen(e.y)) continue;
      if (e.e === 'jump' || e.e === 'again' || e.e === 'land') this.bits.puff(e.x, e.y, e.e === 'land' ? 2 : 3, '#c9d2e4', 90);
      else if (e.e === 'fell') this.bits.puff(e.x, e.y, 7, '#b7c2d8', 200);
      else if (e.e === 'spring') { this.bits.puff(e.x, e.y, 9, SUN, 240); }
      else if (e.e === 'stomp') { this.bits.add({ kind: 'star', x: e.x, y: e.y, r: 30, color: SUN, t: 0.2, a: 0.4 }); if (e.id === me) this.cam.shake(8); }
      else if (e.e === 'hit') { this.bits.add({ kind: 'star', x: e.x, y: e.y, r: 44, color: HOT, t: 0.26, a: 0.2 }); if (e.id === me) this.cam.shake(14); }
      else if (e.e === 'shut') this.bits.puff(e.x, e.y - 20, 14, '#ff9d86', 340);
      else if (e.e === 'done') { for (let i = 0; i < 26; i++) this.bits.add({ kind: 'dot', x: e.x, y: e.y - 60, vx: (Math.random() - 0.5) * 700, vy: -250 - Math.random() * 500, fall: 1100, t: 0.9 + Math.random() * 0.5, r: 7, color: [SUN, HOT, '#2f6df6', '#2fbf8f'][i % 4] }); }
      else if (e.e === 'broke') { const p = sim.tower.pieces[e.piece]; if (seen(p.y)) for (let i = 0; i < 9; i++) this.bits.add({ kind: 'dot', x: p.x + (p.w * (i + 0.5)) / 9, y: p.y + 14, vx: (Math.random() - 0.5) * 120, vy: -60, fall: 1300, t: 0.6, r: 10, color: '#b9c2d3' }); }
    }
  }

  draw(sim: Sim, me: number, between: number, dt: number): void {
    const { g, cam } = this;
    const { s, tower } = sim;
    const at = (r: Racer): [number, number] => { const f = this.from[r.id]; return f ? [f[0] + (r.x - f[0]) * between, f[1] + (r.y - f[1]) * between] : [r.x, r.y]; };
    const [mx, my] = at(s.racers[me]);
    const d = this.css * cam.scale;
    const [w, h] = [(this.wide * d) / cam.scale, this.c.height / cam.scale];
    cam.settle(dt);
    // The player stays below the middle: what matters lies above. In a fall it hurries after them.
    const fall = s.racers[me].vy > 700 ? 14 : 7;
    // On a phone the sides are cut off: it looks ahead to where the player runs.
    cam.glide(mx + (w < W ? s.racers[me].vx * 0.18 : 0), my - h * 0.1 + (this.room * this.css) / 2, dt, fall);
    cam.y = Math.min(cam.y, tower.height - h / 2 + this.room * this.css);
    const half = Math.min(w, W) / 2;
    cam.x = Math.max(half, Math.min(W - half, cam.x));
    cam.ox = (w / 2 - cam.x) * cam.scale;
    cam.oy = (h / 2 - cam.y) * cam.scale;
    const [jx, jy] = cam.off(s.tick);
    const [y0, y1] = [cam.y - h / 2 - 40, cam.y + h / 2 + 40];
    const tick = s.tick - 1 + between;

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.setTransform(cam.scale, 0, 0, cam.scale, cam.ox + jx, cam.oy + jy);
    g.fillStyle = '#dde3ee';
    around(g, 0, y0, W, y1 - y0);
    g.fillStyle = SKY;
    g.fillRect(0, y0, W, y1 - y0);
    g.fillStyle = '#c6cedd';
    g.fillRect(-3, y0, 3, y1 - y0);
    g.fillRect(W, y0, 3, y1 - y0);
    this.page(tower, y0, y1);
    for (const p of s.drops) if (p.wait > 0) this.warn(p, tick);
    for (const r of tower.ropesNear(y0, y1)) this.rope(r);
    for (const p of tower.near(y0, y1)) this.piece(sim, p, tick);
    for (const r of [...s.racers].sort((a, b) => +(a.id === me) - +(b.id === me))) {
      const [x, y] = at(r);
      if (y > y0 - 100 && y < y1 + 200) this.racer(r, x, y, r.id === me, s.tick);
    }
    for (const p of s.drops) if (p.wait <= 0) this.popup(p, between);
    this.bits.draw(g, dt);

    g.setTransform(d, 0, 0, d, 0, 0);
    this.bar(sim, me);
    if ((this.banner.t -= dt) > 0) words(g, this.banner.word, this.wide / 2, innerHeight * 0.32, Math.min(92, innerWidth * 0.17, innerHeight * 0.15), SUN, INK);
  }

  // ---- the page ----------------------------------------------------------------------------------
  private box(x: number, y: number, w: number, h: number, r: number, fill: string, edge = '', line = 3): void {
    const { g } = this;
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill();
    if (edge) { g.lineWidth = line; g.strokeStyle = edge; g.stroke(); }
  }
  /** What the page has in the background is so pale that nobody takes it for ground. */
  private page(tower: Tower, y0: number, y1: number): void {
    const { g } = this;
    for (let f = Math.max(0, Math.floor(tower.floorAt(y1)) - 1); f <= Math.min(tower.floors - 1, Math.ceil(tower.floorAt(y0))); f++) {
      const y = tower.y(f + 1);
      const n = (f * 7919 + tower.seed) % 5;
      const x = 60 + n * 130;
      if (n % 2) this.box(x, y + 60, 250, 150, 12, '#eaeef5'); else for (let i = 0; i < 5; i++) this.box(x, y + 60 + i * 28, 300 - (i % 3) * 60, 10, 5, '#e6eaf2');
      if (n > 1) for (let i = 0; i < 3; i++) this.box(40 + ((n * 190) % 500), y + 226 + i * 24, 220 - i * 50, 9, 5, '#e9edf4');
      if (f) { g.fillStyle = '#8b96ae'; g.font = `700 21px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; if ((f % 5)) g.fillText(T.floor(f), 10, tower.y(f) - 6); }
    }
  }
  private label(text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', bold = 700, room?: number): void {
    const { g } = this;
    g.font = `${bold} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, x, y, room);
  }
  private piece(sim: Sim, p: Piece, tick: number): void {
    const { g } = this;
    const { x, y, w } = sim.tower.at(p, tick);
    if (p.look === 'rest') {
      const top = p.floor === sim.tower.floors;
      this.box(x, y, w, top ? 60 : 46, 0, top ? '#1f8f68' : INK);
      g.fillStyle = top ? '#7ff0c4' : '#4b5b8c';
      g.fillRect(x, y, w, 7);
      this.label(p.floor ? (top ? `${T.top} · ${T.floor(p.floor)}` : T.floor(p.floor)) : T.bottom, x + 26, y + (top ? 35 : 28), 22, '#fff', 'left');
      if (top) for (let i = 0; i < 2; i++) { const fx = i ? W - 90 : 90; g.fillStyle = INK; g.fillRect(fx, y - 170, 7, 170); for (let c = 0; c < 12; c++) { g.fillStyle = (c + (c >> 2)) % 2 ? '#fff' : INK; g.fillRect(fx + 7 + (c % 4) * 18, y - 168 + (c >> 2) * 18, 18, 18); } }
      return;
    }
    const worn = sim.s.worn[p.id] ?? 0;
    if (worn < 0) {
      // Where it will be again, and more of it the sooner that is.
      g.globalAlpha = 0.18 + 0.3 * (1 + worn / (CRUMBLE.gone * HZ));
      g.setLineDash([8, 8]); g.lineWidth = 3; g.strokeStyle = '#7b879f'; g.beginPath(); g.roundRect(x, y, w, 34, 8); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 1;
      return;
    }
    if (p.kind === 'crumble') {
      const shake = worn ? Math.sin(tick * 1.7) * 3 * (1.2 - worn / (CRUMBLE.hold * HZ)) : 0;
      g.save(); g.translate(shake, 0);
      this.box(x, y, w, 34, 8, '#d3d9e4');
      g.save(); g.beginPath(); g.roundRect(x, y, w, 34, 8); g.clip(); g.fillStyle = '#eef1f6';
      for (let i = -40 + ((tick * 1.2) % 48); i < w; i += 48) { g.beginPath(); g.moveTo(x + i, y + 34); g.lineTo(x + i + 20, y + 34); g.lineTo(x + i + 34, y); g.lineTo(x + i + 14, y); g.fill(); }
      g.restore();
      g.setLineDash([11, 6]); g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.roundRect(x, y, w, 34, 8); g.stroke(); g.setLineDash([]);
      if (worn) { g.lineWidth = 3; g.beginPath(); const m = x + w * 0.5; g.moveTo(m - 14, y); g.lineTo(m + 2, y + 12); g.lineTo(m - 6, y + 22); g.lineTo(m + 12, y + 34); g.stroke(); }
      g.restore();
      return;
    }
    if (p.look === 'button') { this.box(x, y, w, 40, 20, SUN, INK); this.label(T.buttons[p.label % T.buttons.length], x + w / 2, y + 21, 20, INK, 'center', 700, w - 20); return; }
    if (p.look === 'picture') {
      this.box(x, y, w, 58, 10, '#a9d8ff', INK);
      g.save(); g.beginPath(); g.roundRect(x + 2, y + 2, w - 4, 54, 8); g.clip();
      g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(x + w * 0.76, y + 20, 10, 0, 7); g.fill();
      g.fillStyle = '#4fae8b'; g.beginPath(); g.moveTo(x, y + 58); g.lineTo(x + w * 0.3, y + 18); g.lineTo(x + w * 0.62, y + 58); g.fill();
      g.fillStyle = '#2f8f78'; g.beginPath(); g.moveTo(x + w * 0.38, y + 58); g.lineTo(x + w * 0.66, y + 30); g.lineTo(x + w, y + 58); g.fill();
      g.restore();
      if (p.secs) {
        // A row of dots, as under pictures that change by themselves, and which way this one goes.
        const cy = y + 72;
        for (let i = 0; i < 3; i++) this.box(x + w / 2 - 26 + i * 20, cy - 4, 10, 10, 5, i === Math.floor(tick / 40) % 3 ? HOT : '#9aa6bd');
        for (const v of [-1, 1]) { const [ax, ay] = p.kind === 'slide' ? [x + w / 2 + v * (w / 2 - 14), y + 29] : [x + w / 2, y + 29 + v * 17]; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); if (p.kind === 'slide') { g.moveTo(ax + v * 7, ay); g.lineTo(ax - v * 5, ay - 8); g.lineTo(ax - v * 5, ay + 8); } else { g.moveTo(ax, ay + v * 7); g.lineTo(ax - 9, ay - v * 4); g.lineTo(ax + 9, ay - v * 4); } g.closePath(); g.stroke(); g.fill(); }
      }
      return;
    }
    this.box(x, y, w, 40, 9, '#fff', INK);
    if (p.spring < 0 || p.spring - x > 150) this.label(T.cards[p.label % T.cards.length], x + 14, y + 21, 18, INK, 'left', 600, (p.spring < 0 ? w : p.spring - x - 36) - 26);
    if (p.spring >= 0) {
      this.box(p.spring - 30, y - 9, 60, 17, 8, HOT, INK);
      this.label(`${T.expand} ⌃`, p.spring, y + 23, 16, '#c93414');
    }
  }
  private rope(r: Rope): void {
    const { g } = this;
    const h = r.bottom - r.top;
    if (r.look === 0) {
      this.box(r.x - 12, r.top, 24, h, 12, '#e3e8f1', '#8d99b1', 2.5);
      this.box(r.x - 7, r.top + h * 0.3, 14, Math.max(40, h * 0.3), 7, '#7b879f');
    } else if (r.look === 1) {
      for (let y = r.top + 2; y < r.bottom - 8; y += 27) { g.lineWidth = 9; g.strokeStyle = INK; g.beginPath(); g.roundRect(r.x - 7, y, 14, Math.min(24, r.bottom - y - 4), 7); g.stroke(); g.lineWidth = 4.5; g.strokeStyle = '#4d86ff'; g.stroke(); }
    } else {
      this.box(r.x - 6, r.top, 12, h - 24, 4, '#2fbf8f', INK);
      g.strokeStyle = '#1b7a5b'; g.lineWidth = 2.5; for (let y = r.top + 16; y < r.bottom - 34; y += 20) { g.beginPath(); g.moveTo(r.x - 5, y); g.lineTo(r.x + 5, y + 7); g.stroke(); }
      this.box(r.x - 12, r.bottom - 28, 24, 26, 4, '#eef1f6', INK);
      g.fillStyle = SUN; for (let i = 0; i < 4; i++) g.fillRect(r.x - 8 + i * 4.5, r.bottom - 11, 2.5, 8);
    }
  }
  private warn(p: Drop, tick: number): void {
    const { g } = this;
    const on = Math.floor(tick / 8) % 2;
    g.save();
    g.globalAlpha = on ? 0.3 : 0.17;
    g.beginPath(); g.rect(p.x - DROP.half, p.y, DROP.half * 2, p.end - p.y); g.clip();
    g.strokeStyle = HOT; g.lineWidth = 15;
    for (let y = p.y - 100; y < p.end; y += 42) { g.beginPath(); g.moveTo(p.x - DROP.half - 8, y + 96); g.lineTo(p.x + DROP.half + 8, y); g.stroke(); }
    g.restore();
  }
  private popup(p: Drop, between: number): void {
    const y = p.y - (1 - between) * (DROP.speed / HZ);
    const [w, h] = [DROP.half * 2 + 14, DROP.tall];
    this.box(p.x - w / 2, y - h, w, h, 8, '#fff', INK, 4);
    this.box(p.x - w / 2 + 2, y - h + 2, w - 4, 20, 5, HOT);
    this.label('×', p.x + w / 2 - 14, y - h + 13, 20, '#fff');
    this.label(T.popup, p.x, y - 24, 17, '#c93414', 'center', 700, w - 14);
  }

  private racer(r: Racer, x: number, y: number, mine: boolean, tick: number): void {
    const { g } = this;
    const pose = { x, y, face: r.face, size: this.phone ? SIZE_PHONE : SIZE, wide: 1, tall: 1, turn: 0, middle: 0, alpha: 1 };
    let n = 0;
    if (r.rope >= 0) { n = 4 + (Math.floor(r.steps / 26) % 2); pose.face = 1; if (r.vy) pose.turn = Math.sin(r.steps / 13) * 0.07; }
    else if (r.on < 0) { n = 2; if (r.vy < 0) { pose.wide = 0.93; pose.tall = 1.08; pose.turn = -0.12; } else { pose.wide = 0.97; pose.tall = 1.04; pose.turn = 0.08; } if (r.jumps === 2 && r.vy < -200) { pose.turn = (-(r.vy + MOVE.again) / (MOVE.again - 200)) * Math.PI * 2 * -1; pose.middle = 42; } }
    else if (Math.abs(r.vx) > 40) n = [1, 0, 2, 0][Math.floor(r.steps / 24) % 4];
    if (r.stun) { pose.tall = 0.62; pose.wide = 1.2; pose.turn = 0; n = r.rope >= 0 ? n : 0; }
    else if (r.done && r.on >= 0) { pose.y -= Math.abs(Math.sin((tick + r.id * 9) * 0.13)) * 26; n = 3; }
    if (r.safe && !r.stun && tick % 10 < 4 && tick > 200) pose.alpha = 0.55;
    figures.draw(g, r.hero, n, mine ? HOT : INK, pose);
    if (r.stun) for (let i = 0; i < 3; i++) { const a = tick * 0.12 + (i * Math.PI * 2) / 3; this.box(x + Math.cos(a) * 26 - 4, y - 62 + Math.sin(a) * 7 - 4, 9, 9, 2, SUN, INK, 2); }
    const name = this.names.get(r.id);
    if (name && !mine) words(g, name, x, y - BODY.tall - (this.phone ? 56 : 40), this.phone ? 30 : 22, '#ffffff', INK);
    if (mine) {
      const top = y - BODY.tall - (this.phone ? 56 : 40) - Math.sin(tick * 0.1) * 4;
      g.beginPath(); g.moveTo(x - 14, top); g.lineTo(x + 14, top); g.lineTo(x, top + 18); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.fillStyle = HOT; g.fill();
    }
  }

  // ---- how far everybody is ------------------------------------------------------------------------
  private bar(sim: Sim, me: number): void {
    const { g } = this;
    const { tower, s } = sim;
    const big = innerWidth >= 900;
    const right = big ? Math.min(innerWidth - 60, (this.cam.ox + W * this.cam.scale) / (this.css * this.cam.scale) + Math.max(60, (innerWidth - (this.cam.ox + W * this.cam.scale) / (this.css * this.cam.scale)) / 2)) : innerWidth - BAR / 2;
    const top = big ? 116 : 78;
    const end = innerHeight - (this.phone ? (this.room ? 226 : 200) : big ? 40 : 24) - 12;
    const y = (floor: number) => end - ((end - top) * floor) / tower.floors;
    if (!big) { g.fillStyle = '#dde3ee'; g.fillRect(innerWidth - BAR, 0, BAR, innerHeight); }
    this.box(right - 4, top, 8, end - top, 4, '#b4bfd2');
    for (let f = 0; f <= tower.floors; f += 5) this.box(right - (big ? 8 : 5), y(f) - 1.5, big ? 16 : 10, 3, 1, f === tower.floors ? '#1f8f68' : '#7b879f');
    if (big) this.label(`${T.top} ${T.floor(tower.floors)}`, right, top - 22, 16, INK);
    // The player always, and on something narrow only a few of the others, or nobody could tell them apart.
    const order = sim.ranking();
    const list = big ? order : order.filter((r, i) => !i || i === order.length - 1 || i === Math.floor(order.length / 2));
    const rows: number[][] = [[], []];
    for (const r of [...list.filter((q) => q.id !== me), s.racers[me]].reverse().sort((a, b) => +(b.id === me) - +(a.id === me))) {
      const mine = r.id === me;
      const at = y(tower.floorAt(r.y));
      const k = big ? (mine ? 0.72 : 0.46) : mine ? 0.5 : 0.36;
      const [w, h] = [58 * k, 68 * k];
      let x = right - w - 8;
      if (big && !mine) {
        // Side by side where they would lie on top of each other.
        const row = r.id % 2;
        const crowd = rows[row].filter((v) => Math.abs(v - at) < h * 0.7).length;
        if (crowd > 2) { rows[row].push(at); this.box(right - 3, at - 3, 6, 6, 3, INK); continue; }
        rows[row].push(at);
        x = row ? right + 10 + crowd * w * 0.8 : right - w - 8 - crowd * w * 0.8 - (Math.abs(at - y(tower.floorAt(s.racers[me].y))) < 34 ? 42 : 0);
      }
      const pic = figures.look(r.hero, 0, mine ? HOT : INK);
      g.imageSmoothingEnabled = true;
      g.drawImage(pic, x, at - h * 0.6, w, h);
      if (mine) this.box(right - 6, at - 6, 12, 12, 6, HOT, INK, 2);
    }
  }
}
