// The picture: a page one would like to read, the banners that fly over it, and what is left of them. Rules know nothing of it.
import { fillWindow } from '../../../shared/engine';
import { Art, COOKIE, HUE, INK, SHIELD, font, write } from './art';
import { SHOWN, type Way } from './data';
import { Sim, anyWay, seen, type Event, type Note } from './sim';
import { T, fill } from './words';

interface Piece { pic: HTMLCanvasElement; /** The line it was cut along, and which side of that this is. */ x: number; y: number; side: 1 | -1; w: number; h: number; t: number; spin: number }
interface Scrap { x: number; y: number; vx: number; vy: number; t: number; turn: number; color: string; r: number }
interface Trail { x: number; y: number; t: number; good: boolean }
type Tone = 'ink' | 'good' | 'bad' | 'info';
interface Word { text: string; small: string; color: Tone; t: number; long: number }
/** What one player sees: a part of the window and what flies about in it. */
class Side {
  box = { x: 0, y: 0, w: 1, h: 1 };
  pieces: Piece[] = []; scraps: Scrap[] = []; trails: Trail[] = []; word: Word | null = null;
  pulse = 0; hurt = 0; jolt = 0;
  /** Where the phone has pointed lately, in degrees. */
  path: { x: number; y: number }[] = [];
}
/** The colours of everything but the banners, by day and by night. */
export const LOOKS = {
  light: { sky: '#cfe3ee', town: '#bcd4e2', town2: '#aac6d7', ground: '#e6ddc8', paper: '#fbf7ee', head: '#8b8798', line: '#d8d1c3', thing: '#cdc09f', shade: '#1b1a2e26', halo: '#fbf7ee', ink: INK, good: '#0b7a50', bad: '#c81e35', info: '#1741b8', art: ['#b9d3c4', '#93b8c4', '#d5e4ea'] },
  dark: { sky: '#0e0d1c', town: '#1d1b36', town2: '#2a2850', ground: '#17162a', paper: '#26253d', head: '#77739f', line: '#3d3b5c', thing: '#3a3863', shade: '#00000066', halo: '#17162a', ink: '#f1eeff', good: '#5fe0a5', bad: '#ff8292', info: '#93b7ff', art: ['#35505a', '#33486b', '#2d3157'] },
};
export type Look = keyof typeof LOOKS;
/** What stands beside the page, 1 high and in the middle: a heart, a bell, a film, talk, a glass and a pointer. */
const THINGS: ((g: CanvasRenderingContext2D) => void)[] = [
  (g) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-0.75, -0.5, -0.45, -1.15, 0, -0.75); g.bezierCurveTo(0.45, -1.15, 0.75, -0.5, 0, 0); g.fill(); },
  (g) => { g.beginPath(); g.moveTo(-0.42, -0.16); g.bezierCurveTo(-0.26, -0.3, -0.36, -0.9, 0, -0.92); g.bezierCurveTo(0.36, -0.9, 0.26, -0.3, 0.42, -0.16); g.fill(); g.beginPath(); g.arc(0, -0.1, 0.11, 0, 7); g.fill(); },
  (g) => { g.beginPath(); g.roundRect(-0.6, -0.9, 1.2, 0.86, 0.16); g.moveTo(-0.16, -0.7); g.lineTo(-0.16, -0.24); g.lineTo(0.26, -0.47); g.fill('evenodd'); },
  (g) => { g.beginPath(); g.roundRect(-0.58, -0.96, 1.16, 0.7, 0.2); g.fill(); g.beginPath(); g.moveTo(-0.3, -0.3); g.lineTo(-0.34, 0); g.lineTo(0.02, -0.3); g.fill(); },
  (g) => { g.lineWidth = 0.13; g.beginPath(); g.arc(-0.08, -0.62, 0.28, 0, 7); g.stroke(); g.lineWidth = 0.18; g.beginPath(); g.moveTo(0.14, -0.38); g.lineTo(0.42, -0.08); g.stroke(); },
  (g) => { g.beginPath(); for (const [x, y] of [[-0.3, -1], [-0.3, -0.18], [-0.1, -0.36], [0.05, -0.02], [0.2, -0.09], [0.05, -0.42], [0.32, -0.44]]) g.lineTo(x, y); g.fill(); },
];
const FAR = 3.4;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class View {
  private g: CanvasRenderingContext2D;
  private k = 1;
  private art = new Art();
  private sides: Side[] = [new Side()];
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  look: Look = 'light';
  private get p() { return LOOKS[this.look]; }
  /** How far the page has gone by, so that it also moves behind the first page. */
  private gone = 0;
  constructor(private el: HTMLCanvasElement) { this.g = el.getContext('2d')!; this.fit(); }

  fit(): void { this.k = fillWindow(this.el); this.lay(); }
  /** A new round for one or two. */
  reset(n: number): void { this.sides = Array.from({ length: n }, () => new Side()); this.lay(); }
  private lay(): void { const n = this.sides.length, w = innerWidth / n; this.sides.forEach((s, i) => { s.box = { x: i * w, y: 0, w, h: innerHeight }; }); }
  /** The frame in which a banner has to be cut, in pixels of the window. */
  frame(i: number): { x: number; y: number; w: number; h: number } {
    const b = this.sides[i].box, h = Math.min(b.h * 0.46, (b.w * 0.8) / 1.5), w = h * 1.5;
    return { x: b.x + b.w / 2, y: b.y + b.h * (b.h > b.w ? 0.52 : 0.56), w, h };
  }
  /** Where a banner is, `z` from 1, far away, over 0, in the frame, to less than that, past it. */
  private spot(i: number, n: Note, z: number): { x: number; y: number; s: number } {
    const f = this.frame(i), b = this.sides[i].box, s = 1 / Math.max(0.35, 1 + z * FAR), up = Math.max(0, z);
    return { x: f.x + n.lane * b.w * 0.3 * Math.pow(up, 0.75) * (1 - up * 0.45), y: f.y - (f.y - b.h * 0.2) * Math.pow(up, 0.6), s };
  }
  /** What the last step did. */
  events(i: number, sim: Sim, events: readonly Event[] = sim.events): void {
    const s = this.sides[i];
    for (const e of events) {
      if (e.e === 'beat') s.pulse = e.strong ? 1 : 0.6;
      if (e.e === 'air') s.trails.push({ x: e.x, y: e.y, t: 0, good: false });
      if (e.e === 'cut') {
        s.trails.push({ x: e.x, y: e.y, t: 0, good: true });
        const n = e.note, big = n.kind === 'boss' ? 1.5 : 1, step = n.done - 1;
        if (n.kind !== 'boss' || e.last) this.split(i, n, step, e.x, e.y, big);
        this.burst(i, n.kind === 'gift' ? COOKIE : n.kind === 'shield' ? SHIELD : HUE[n.ways[step]][0], e.last && n.kind === 'boss' ? 90 : 12, e.x, e.y);
        if (n.kind === 'boss') s.jolt = e.last ? 1 : 0.4;
        this.say(i, n.kind === 'gift' ? T.gift : n.kind === 'shield' ? T.shield : e.perfect ? T.perfect : T.good, '', anyWay(n.kind) || e.perfect ? 'good' : 'ink', 0.5);
      }
      if (e.e === 'blocked') {
        s.jolt = 0.6;
        if (e.why === 'letter') this.split(i, e.note, 0, 1, 0, 1);
        this.burst(i, SHIELD, 40, 0, -0.6);
        this.say(i, T.blocked, '', 'info', 0.9);
      }
      if (e.e === 'hurt') {
        s.hurt = 1; s.jolt = 1;
        if (e.why === 'letter') this.split(i, e.note, 0, 1, 0, 1);
        this.say(i, e.why === 'missed' ? T.missed : e.why === 'wrong' ? T.wrong : T.cutLetter, '', 'bad', 0.8);
      }
      if (e.e === 'kept') this.say(i, T.kept, '', 'good', 0.8);
      if (e.e === 'row') this.say(i, fill(T.row, e.n), `×${sim.times}`, 'info', 1);
      if (e.e === 'wave') this.say(i, fill(T.wave, e.n + 1), T.waves[e.n], 'ink', 1.7);
      if (e.e === 'boss') this.say(i, T.boss, '', 'bad', 1.7);
    }
  }
  private say(i: number, text: string, small: string, color: Tone, long: number): void { this.sides[i].word = { text, small, color, t: 0, long }; }
  private split(i: number, n: Note, step: number, x: number, y: number, big: number): void {
    const f = this.frame(i), pic = this.art.of(seen(n, 0, 1), step, f.w * big * this.k, f.h * big * this.k);
    for (const side of [1, -1] as const) this.sides[i].pieces.push({ pic, x, y, side, w: f.w * big, h: f.h * big, t: 0, spin: rand(0.5, 1.3) * side });
  }
  private burst(i: number, color: string, n: number, x: number, y: number): void {
    const f = this.frame(i);
    if (this.still) return;
    for (let k = 0; k < n; k++) { const a = rand(-0.5, 0.5) * f.w; this.sides[i].scraps.push({ x: f.x + x * a - y * rand(-9, 9), y: f.y + y * a + x * rand(-9, 9), vx: x * 260 + rand(-260, 260), vy: y * 200 + rand(-330, 90), t: rand(-0.1, 0.1), turn: rand(-9, 9), color: k % 3 ? color : '#fff', r: rand(3, 9) }); }
  }
  /** The phone of a player points there. */
  point(i: number, at: { x: number; y: number } | null): void { const p = this.sides[i].path; if (!at) { p.length = 0; return; } p.push({ x: at.x, y: at.y }); if (p.length > 9) p.shift(); }

  draw(sims: readonly (Sim | null)[], dt: number, between = 1, moving = true): void {
    const { g, k } = this;
    if (moving && !this.still) this.gone += dt;
    this.sides.forEach((s, i) => {
      const b = s.box, sim = sims[i] ?? null;
      s.pulse *= Math.exp(-dt * 7); s.hurt *= Math.exp(-dt * 4); s.jolt *= Math.exp(-dt * 9);
      const j = this.still ? 0 : s.jolt * 9;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.save();
      g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
      g.translate(Math.sin(this.gone * 91) * j, Math.cos(this.gone * 77) * j);
      this.page(b);
      if (sim) {
        this.goal(i, s, sim.s.shield);
        const now = sim.s.tick - 1 + between;
        for (const n of [...sim.s.notes].reverse()) this.banner(i, n, now, sim);
      }
      this.rest(i, s, dt);
      if (s.hurt > 0.02) { const r = g.createRadialGradient(b.x + b.w / 2, b.h / 2, b.h * 0.35, b.x + b.w / 2, b.h / 2, Math.max(b.w, b.h) * 0.72); r.addColorStop(0, '#e0374a00'); r.addColorStop(1, '#e0374a'); g.globalAlpha = Math.min(0.8, s.hurt); g.fillStyle = r; g.fillRect(b.x - 20, -20, b.w + 40, b.h + 40); g.globalAlpha = 1; }
      g.restore();
      if (i) { g.fillStyle = this.p.ink; g.fillRect(b.x - 3, 0, 6, b.h); }
    });
  }
  /** The article, lying on the ground and going by. */
  private page(b: Side['box']): void {
    const { g, p } = this, far = b.h * 0.2, mid = b.x + b.w / 2, deep = b.h - far, wide = Math.max(b.w * 0.62, 260);
    g.fillStyle = p.sky; g.fillRect(b.x - 20, -20, b.w + 40, far + 22);
    // A town of windows on the horizon.
    const tall = far * 0.62, count = Math.ceil(b.w / (tall * 1.05)) + 1;
    for (let i = 0; i < count; i++) {
      const q = ((i * 7919 + 31) % 97) / 97, h = tall * (0.35 + q * 0.65), w = tall * (0.7 + ((q * 13) % 1) * 0.5), x = b.x + i * tall * 1.05 - tall * 0.3;
      g.fillStyle = p.town; g.fillRect(x, far - h, w, h + 2);
      g.fillStyle = p.town2; g.fillRect(x, far - h, w, tall * 0.13);
      if (i % 2) g.fillRect(x + w * 0.14, far - h * 0.62, w * 0.72, h * 0.12);
    }
    g.fillStyle = p.ground; g.fillRect(b.x - 20, far, b.w + 40, deep + 20);
    const at = (z: number): [number, number] => { const s = 1 / (1 + z * 7); return [far + deep * 1.12 * s, wide * 1.25 * s]; };
    g.fillStyle = p.paper; g.beginPath();
    const [y0, w0] = at(0), [y1, w1] = at(8);
    g.moveTo(mid - w0, y0); g.lineTo(mid - w1, y1); g.lineTo(mid + w1, y1); g.lineTo(mid + w0, y0); g.fill();
    // Lines of text as bars, every ninth one is a heading.
    const step = 0.052, off = (this.gone * 0.16) % step, first = Math.floor((this.gone * 0.16) / step);
    for (let i = 52; i >= 0; i--) {
      const z = i * step - off, [a, wa] = at(Math.max(-0.02, z)), [c] = at(z + step * 0.42), row = first + i, q = ((row * 7919) % 97) / 97;
      // Something stands beside it now and then.
      if (row % 5 === 2 && z > 0) {
        const no = (row - 2) / 5, big = (wa / (wide * 1.25)) * b.h * 0.3;
        g.save(); g.globalAlpha = Math.min(1, (2.7 - z) * 1.4); g.translate(mid + (no % 2 ? 1 : -1) * (wa * 1.08 + big * 0.75), a); g.fillStyle = p.shade; g.beginPath(); g.ellipse(0, 0, big * 0.5, big * 0.07, 0, 0, 7); g.fill();
        g.translate(0, -big * 0.08); g.scale(big, big); g.fillStyle = g.strokeStyle = p.thing; THINGS[no % THINGS.length](g); g.restore();
      }
      // A picture instead of three lines in every other part.
      if (row % 18 >= 12 && row % 18 <= 14) { const [d] = at(z + step); g.globalAlpha = Math.min(1, 1.5 - z * 0.5); g.fillStyle = p.art[(row % 18) - 12]; g.fillRect(mid - wa * 0.84, d, wa * 1.68, a - d + 0.6); continue; }
      if (row % 9 === 8) continue;
      const head = row % 9 === 0, len = head ? 0.9 : row % 9 === 7 ? 0.5 + q * 0.6 : 1.55 + q * 0.12;
      g.fillStyle = head ? p.head : p.line;
      g.globalAlpha = Math.min(1, 1.5 - z * 0.5);
      g.fillRect(mid - wa * 0.84, c, wa * len, Math.max(0.6, a - c));
    }
    g.globalAlpha = 1;
  }
  private goal(i: number, s: Side, shield: boolean): void {
    const { g } = this, f = this.frame(i), grow = 1 + s.pulse * 0.035, w = f.w * 1.05 * grow, h = f.h * 1.08 * grow, c = f.h * 0.16;
    if (shield) { g.strokeStyle = SHIELD; g.lineWidth = 4; g.globalAlpha = 0.75; g.beginPath(); g.roundRect(f.x - w / 2 - 13, f.y - h / 2 - 13, w + 26, h + 26, 16); g.stroke(); g.globalAlpha = 1; }
    g.strokeStyle = this.p.ink; g.lineWidth = 5 + s.pulse * 3; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = f.x + (x * w) / 2, py = f.y + (y * h) / 2; g.beginPath(); g.moveTo(px - x * c, py); g.lineTo(px, py); g.lineTo(px, py - y * c); g.stroke(); }
  }
  private banner(i: number, n: Note, now: number, sim: Sim): void {
    const { g } = this, f = this.frame(i), left = Sim.due(n) - now, flight = sim.rules.flight, stays = n.done > 0;
    // One that takes several cuts waits in the frame for the next.
    const z = stays ? 0 : left / flight, boss = n.kind === 'boss', { x, y, s } = this.spot(i, n, boss ? Math.max(0, z) : z), big = boss ? 1.5 : 1;
    const past = stays || boss ? 0 : Math.max(0, -left / (sim.rules.good + 9)), show = boss ? n : seen(n, left, flight), pic = this.art.of(show, n.done, f.w * big * this.k, f.h * big * this.k), h = f.h * big * s;
    // One that turns goes round like a card.
    const w = f.w * big * s * (n.kind === 'turn' ? Math.max(0.06, Math.min(1, Math.abs(left - flight * SHOWN) / 6)) : 1);
    g.globalAlpha = Math.min(1, (1 - z) * 9) * (1 - past * 0.55);
    // Its shadow on the page says how near it is.
    if (z > 0) { g.fillStyle = this.p.shade; g.beginPath(); g.ellipse(x, Math.min(this.sides[i].box.h, y + h * 0.5 + 60 * s), w * 0.46, h * 0.07, 0, 0, 7); g.fill(); }
    g.drawImage(pic, x - w / 2, y - h / 2, w, h);
    if (n.kind === 'load' && show.kind === 'load') { g.strokeStyle = '#6a6880'; g.lineWidth = h * 0.06; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + h * 0.12, h * 0.17, now * 0.13, now * 0.13 + 4.4); g.stroke(); }
    else if (n.kind !== 'letter') {
      // A ring closes in on the arrow and touches it when it is time.
      const near = Math.max(0, Math.min(1, left / (stays ? n.gap : flight * 0.5)));
      if (near < 1 && left > -4) { const r = h * (anyWay(n.kind) ? 0.27 : 0.3); g.strokeStyle = near < 0.1 ? INK : '#fff'; g.lineWidth = Math.max(2, h * 0.022); g.globalAlpha *= 1 - near * 0.75; g.beginPath(); g.arc(x, y + (anyWay(n.kind) ? -h * 0.05 : h * 0.12), r * (1 + near * 1.1), 0, 7); g.stroke(); }
    }
    g.globalAlpha = 1;
  }
  private rest(i: number, s: Side, dt: number): void {
    const { g } = this, f = this.frame(i), size = Math.min(s.box.w, s.box.h);
    for (const p of s.pieces) {
      p.t += dt;
      const t = p.t, out = (30 + 620 * t) * p.side, ang = Math.atan2(p.y, p.x), far = Math.hypot(p.w, p.h);
      g.save();
      g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.08) / 0.42);
      g.translate(f.x - p.y * out + p.x * 160 * t, f.y + p.x * out + p.y * 160 * t + 900 * t * t);
      g.rotate(p.spin * t * 1.6);
      g.rotate(ang); g.beginPath(); g.rect(-far, p.side > 0 ? 0 : -far, far * 2, far); g.clip(); g.rotate(-ang);
      g.drawImage(p.pic, -p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }
    s.pieces = s.pieces.filter((p) => p.t < 0.5);
    for (const p of s.scraps) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; g.save(); g.globalAlpha = Math.max(0, Math.min(1, (0.9 - p.t) * 3)); g.translate(p.x, p.y); g.rotate(p.turn * p.t); g.fillStyle = p.color; g.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.7); g.restore(); }
    s.scraps = s.scraps.filter((p) => p.t < 0.9);
    // The cut itself: a sharp sliver across the frame.
    for (const t of s.trails) {
      t.t += dt;
      const a = Math.min(1, t.t / 0.07), fade = Math.max(0, 1 - t.t / 0.2), len = f.w * (t.good ? 0.95 : 0.6), wide = (t.good ? size * 0.026 : size * 0.012) * fade;
      const x0 = f.x - t.x * len, y0 = f.y - t.y * len, x1 = x0 + t.x * len * 2 * a, y1 = y0 + t.y * len * 2 * a, mx = (x0 + x1 * 2) / 3, my = (y0 + y1 * 2) / 3;
      for (const [c, w] of [[INK, wide + 3 * fade], [t.good ? '#fff' : '#ffffffaa', wide]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0); g.lineTo(mx - t.y * w, my + t.x * w); g.lineTo(x1, y1); g.lineTo(mx + t.y * w, my - t.x * w); g.fill(); }
    }
    s.trails = s.trails.filter((t) => t.t < 0.2);
    if (s.path.length > 1) {
      const far = (s.box.w * 0.42) / 50, at = s.path.map((p): [number, number] => [f.x + Math.max(-0.47 * s.box.w, Math.min(0.47 * s.box.w, p.x * far)), Math.max(12, Math.min(s.box.h - 12, f.y + p.y * far))]);
      g.lineCap = 'round';
      for (let n = 1; n < at.length; n++) { g.strokeStyle = this.p.ink; g.globalAlpha = (n / at.length) * 0.55; g.lineWidth = (n / at.length) * 11; g.beginPath(); g.moveTo(...at[n - 1]); g.lineTo(...at[n]); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(...at[at.length - 1], 8, 0, 7); g.fill(); g.stroke();
    }
    if (s.word) {
      const w = s.word, b = s.box;
      w.t += dt;
      const big = Math.min(54, b.w * 0.09, b.h * 0.1) * (1 + Math.max(0, 0.12 - w.t) * 2.4), y = Math.max(b.h * 0.13, f.y - f.h * 0.5 - big * (w.small ? 1.25 : 0.72));
      g.globalAlpha = Math.max(0, Math.min(1, (w.long - w.t) * 6)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const line = (text: string, at: number, size: number) => { g.font = font(size); const wide = g.measureText(text).width, fit = Math.min(1, (b.w * 0.92) / wide); g.font = font(size * fit); g.strokeStyle = this.p.halo; g.lineWidth = size * 0.3; g.strokeText(text, f.x, at); g.fillStyle = this.p[w.color]; write(g, text, f.x, at, b.w * 0.92, size); };
      line(w.text, y, big);
      if (w.small) line(w.small, y + big * 0.86, big * 0.5);
      g.globalAlpha = 1;
      if (w.t > w.long) s.word = null;
    }
  }
}
export const wayOf = (x: number, y: number): Way => (Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up');
