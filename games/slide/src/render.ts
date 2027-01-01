// Draws a round on one flat canvas, seen from above at a slant and without perspective, as 撤离 404 does. It knows the rules only by looking at them.
// To cost little, the road with its houses is one picture that only moves, and every figure is a picture already in the size and colour it is shown in.
import { FONT, fillWindow } from '../../../shared/engine';
import { DOT, HAZE, INK, ROAD, SHEET, barArt, bossArt, canvas, cardArt, filmArt, findArt, foeArt, folk, gateArt, gunPic, letterArt, roadArt, shotArt, tier, wallArt, type Figure } from './art';
import { AHEAD, ARMS, BAR, BOSS, CARD, FILM, FINDS, FOES, GATE, GUNS, HALF, HEROES, OWN, WALL, type FindId, type FoeKind, type GunId, type Hero } from './data';
import type { Shot, Sim } from './sim';
import { wentOff } from '../../../shared/content/kit-words';
import { T, heroName } from './words';

interface Bit { x: number; y: number; up: number; vx: number; vy: number; vu: number; t: number; size: number; color: string }
interface Line { x: number; y: number; up: number; text: string; color: string; t: number; big: number }
/** Something that stands on the road. What is farther up the road is drawn first. */
interface Standing { y: number; draw(): void }
type Tint = '' | 'hit' | 'ice';
/** After so many units the road looks the same again. */
const CHUNK = 26;
/** How high a unit upwards looks, as a share of one across. */
const TALL = 0.92;
/** Spare pixels of the road on both sides, for when the picture shakes. */
const SPARE = 16;
const DEAD: Record<FoeKind, string[]> = { popup: ['#3f7be0', '#eef2ff'], crumb: ['#a8672c', '#f0c98a'], cookie: ['#a8672c', '#f0c98a'], timer: ['#d43c2c', '#ffd9d2'], note: ['#5b6478', '#f7f8fb'], unread: ['#ff3b55', '#ffffff'] };
const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixed = (a: string, b: string, k: number): string => { const q = rgb(b); return rgb(a).map((p, i) => Math.round(p + (q[i] - p) * k)).join(); };

export class View {
  private g: CanvasRenderingContext2D;
  private pics: Record<string, Figure> = {};
  /** How many pictures the shots of each gun have. */
  private frames = {} as Record<GunId, number>;
  /** The same pictures in the size of this window, made when first needed. */
  private sized = new Map<string, HTMLCanvasElement>();
  private ground!: HTMLCanvasElement;
  private sky: { of: string; fill: CanvasGradient } | null = null;
  private bits: Bit[] = [];
  private lines: Line[] = [];
  private rings: { x: number; y: number; r: number; t: number; color: string }[] = [];
  private struck = { lanes: [] as number[], t: 0 };
  private shake = 0;
  private t = 0;
  private haze = 0;
  private dpr = 1;
  private w = 1;
  private h = 1;
  /** Canvas pixels for a unit across, and for a unit along the road. */
  private u = 1;
  private v = 1;
  /** The middle of the road and the feet of the first of the team on the canvas. */
  private cx = 0;
  private cy = 0;
  /** How far the road has come, in whole pixels, so that nothing that stands on it trembles against it. */
  private come = 0;
  private at = 0;
  /** Where the player is across the road. */
  private lead = 0;
  /** The last fight is on. */
  private last = false;
  /** No shaking for those who asked their system for less movement. */
  private still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  constructor(private el: HTMLCanvasElement, sheet: HTMLImageElement) {
    this.g = el.getContext('2d', { alpha: false })!;
    const team = folk(sheet), { pics } = this;
    HEROES.forEach((h, n) => { for (let i = 0; i < 4; i++) { const [img, g] = canvas(SHEET.w, SHEET.h); g.drawImage(team, -(8 + i) * SHEET.w, -n * SHEET.h); pics[`${h} ${i}`] = { img, w: SHEET.w / DOT, h: SHEET.h / DOT }; } });
    for (const k of Object.keys(FOES) as FoeKind[]) foeArt(k).forEach((p, i) => { pics[`${k} ${i}`] = p; });
    bossArt().forEach((p, i) => { pics[`boss ${i}`] = p; });
    pics.film = filmArt();
    for (const h of [...HEROES, null]) pics[`card ${h}`] = { img: cardArt(sheet, h), w: CARD.w, h: 1.9 };
    for (const k of Object.keys(FINDS) as FindId[]) pics[`find ${k}`] = { img: findArt(k), w: 1.35, h: 1.35 };
    for (const k of ARMS) { const all = shotArt(k); this.frames[k] = all.length; all.forEach((img, i) => { pics[`shot ${k} ${i}`] = { img, w: img.width / DOT, h: img.height / DOT }; }); }
    { const img = letterArt(); pics.letter = { img, w: img.width / DOT, h: img.height / DOT }; }
    pics.gate = { img: gateArt(), w: GATE.w, h: 2 };
    const bar = barArt();
    pics.bar = { img: bar, w: 4, h: BAR.deep };
    // From behind, a gun points up the road.
    for (const k of ARMS) { const a = gunPic(k), [img, g] = canvas(a.height, a.width); g.rotate(-Math.PI / 2); g.drawImage(a, -a.width, 0); pics[`arm ${k}`] = { img, w: a.height / DOT, h: a.width / DOT }; }
    const [shade, s] = canvas(64, 32), r = s.createRadialGradient(32, 32, 6, 32, 32, 31);
    r.addColorStop(0, '#0008'); r.addColorStop(1, '#0000');
    s.scale(1, 0.5); s.fillStyle = r; s.fillRect(0, 0, 64, 64);
    pics.shade = { img: shade, w: 1, h: 0.5 };
  }

  // ---- where things are ---------------------------------------------------------------
  /** For a new size of the window, or when the slider at the bottom comes or goes. */
  fit(last = this.last): void {
    this.last = last;
    const { el } = this, touch = document.body.classList.contains('touch'), W = innerWidth, H = innerHeight, tall = W < H * 0.8, slant = tall ? 0.62 : 0.5;
    this.dpr = fillWindow(el);
    this.w = el.width; this.h = el.height;
    // Below the team is room for those who walk behind, and for the slider. Above, the boss fits in with its head.
    // A phone on its side is so low that it comes closer until the boss is there.
    const below = touch ? (tall ? 90 : 50) : 66, above = tall ? 84 : 30, low = !tall && H < 480, need = low && !this.last ? 22 * slant : 2.4 * slant + BOSS.off * slant + 4.4;
    this.u = Math.max(8, Math.min(W / (HALF * 2 + 0.9), (H - below - above) / need)) * this.dpr;
    // A whole number of pixels for each unit along the road and an even picture of it.
    this.v = Math.round(CHUNK * this.u * slant) / CHUNK;
    this.cx = Math.round(this.w / 2);
    this.cy = Math.round(this.h - below * this.dpr - 2.4 * this.v);
    this.sized.clear();
    this.sky = null;
    this.pave();
  }
  reset(): void { this.bits = []; this.lines = []; this.rings = []; this.struck.t = 0; this.shake = 0; this.haze = 0; this.at = 0; this.come = 0; }
  private px(x: number): number { return this.cx + Math.round(x * this.u); }
  /** Of a place on the road that does not move with the team. */
  private py(y: number): number { return this.cy + this.come - Math.round(y * this.v); }
  /** Where a place on the road is in the window, `ahead` of the team. */
  spot(x: number, ahead: number, up = 0): [number, number] { return [(this.cx + x * this.u) / this.dpr, (this.cy - ahead * this.v - up * this.u * TALL) / this.dpr]; }
  /** Which place across the road lies under a point of the window. */
  across(px: number): number { return (px * this.dpr - this.cx) / this.u; }

  /** The road and the page to both sides of it, as one picture that fits onto itself. */
  private pave(): void {
    const { u, v, cx } = this, H = Math.round(CHUNK * v), W = this.w + SPARE * 2, mid = cx + SPARE, [c, g] = canvas(W, H);
    this.ground = c;
    g.fillStyle = ROAD.face; g.fillRect(0, 0, W, H);
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), edge = Math.round(HALF * u), curb = Math.round(0.45 * u);
    // Houses: a roof, and below it the wall that faces us with lit windows. The last ones show again at the top.
    const houses: { x: number; y: number; w: number; d: number; h: number; roof: string; lit: boolean[]; box: number }[] = [];
    for (const side of [-1, 1]) for (let col = 0, x = edge + curb; x < W / 2 + u; col++) {
      const w = Math.round((3.6 + (col ? 1.6 : 0)) * u);
      for (let i = 0; i < 4; i++) houses.push({ x: side < 0 ? mid - x - w : mid + x, y: Math.round(((i + 1) * H) / 4 - (col % 2) * (H / 8)), w: w - Math.round(0.3 * u), d: Math.round((H / 4) * (0.6 + rnd() * 0.24)), h: Math.round((0.8 + rnd() * 1.3) * u), roof: rnd() < 0.5 ? ROAD.top : '#7c3640', lit: Array.from({ length: 6 }, () => rnd() < 0.4), box: rnd() });
      x += w;
    }
    houses.sort((a, b) => a.y - b.y);
    for (const off of [-H, 0, H]) for (const q of houses) {
      const y = q.y + off, top = y - q.h - q.d, line = Math.max(1, Math.round(0.09 * u));
      g.fillStyle = '#35121d'; g.fillRect(q.x, y - q.h, q.w, q.h);
      g.fillStyle = q.roof; g.fillRect(q.x, top, q.w, q.d);
      g.fillStyle = ROAD.rim; g.fillRect(q.x, y - q.h - line, q.w, line); g.fillRect(q.x, top, q.w, line); g.fillRect(q.x, top, line, q.d); g.fillRect(q.x + q.w - line, top, line, q.d);
      const n = Math.max(2, Math.floor(q.w / (1.15 * u)));
      for (let i = 0; i < n; i++) { g.fillStyle = q.lit[i % 6] ? ROAD.lit : '#4b1c26'; g.fillRect(Math.round(q.x + ((i + 0.5) * q.w) / n - 0.27 * u), Math.round(y - q.h + 0.25 * u), Math.round(0.54 * u), Math.round(0.36 * u)); }
      const bx = Math.round(q.x + q.w * (0.15 + q.box * 0.45)), by = Math.round(top + q.d * 0.3), bw = Math.round(0.9 * u), bh = Math.round(0.4 * u);
      g.fillStyle = '#35121d'; g.fillRect(bx, by + bh, bw, Math.round(0.3 * u)); g.fillStyle = ROAD.rim; g.fillRect(bx, by, bw, bh);
    }
    g.imageSmoothingEnabled = true;
    g.drawImage(roadArt(), mid - edge, 0, edge * 2, H);
    g.fillStyle = '#0003'; g.fillRect(mid - edge, 0, Math.round(0.35 * u), H);
    for (const x of [mid - edge - curb, mid + edge]) { g.fillStyle = ROAD.rim; g.fillRect(x, 0, curb, H); g.fillStyle = ROAD.top; g.fillRect(x + Math.round(curb * 0.65), 0, Math.ceil(curb * 0.35), H); }
  }
  /** A picture in the size of this window. Growing keeps its dots sharp, shrinking keeps words readable. */
  private pic(name: string, size = 1, tint: Tint = ''): HTMLCanvasElement {
    const key = `${name}|${size}|${tint}`;
    let c = this.sized.get(key);
    if (c) return c;
    const p = (this.pics[name] ??= { img: wallArt(name.slice(5) as GunId), w: WALL.w, h: 2.7 }), w = Math.max(1, Math.round(p.w * size * this.u)), h = Math.max(1, Math.round(p.h * size * (name === 'bar' ? this.v : name === 'shade' ? this.u : this.u * TALL)));
    const [made, g] = canvas(w, h);
    c = made;
    g.imageSmoothingEnabled = w < p.img.width || /^(card|wall|bar|gate)/.test(name);
    g.imageSmoothingQuality = 'high';
    g.drawImage(p.img, 0, 0, w, h);
    if (tint) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.55; g.fillStyle = tint === 'hit' ? '#fff' : '#8fe0ff'; g.fillRect(0, 0, w, h); }
    this.sized.set(key, c);
    return c;
  }
  /** Puts a picture with its feet at a point of the canvas. */
  private stand(c: HTMLCanvasElement, x: number, y: number): void { this.g.drawImage(c, x - (c.width >> 1), y - c.height); }
  private shade(x: number, y: number, wide: number): void { const c = this.pic('shade', Math.round(wide * 13) / 10); this.g.drawImage(c, x - (c.width >> 1), y - (c.height >> 1)); }

  // ---- what happened ------------------------------------------------------------------
  private burst(x: number, y: number, up: number, colors: string[], n: number, force = 1): void {
    for (; n > 0 && this.bits.length < 260; n--) this.bits.push({ x, y, up, vx: (Math.random() - 0.5) * 6 * force, vy: (Math.random() - 0.3) * 5 * force, vu: 2 + Math.random() * 5 * force, t: 0.45 + Math.random() * 0.4, size: 0.11 + Math.random() * 0.14, color: colors[n % colors.length] });
  }
  private say(x: number, y: number, up: number, text: string, color: string, big = 1): void { this.lines.push({ x, y, up, text, color, t: 0, big }); if (this.lines.length > 14) this.lines.shift(); }
  events(sim: Sim): void {
    const { s } = sim, me = s.team[0];
    for (const e of sim.events) {
      if (e.e === 'hit') { if (Math.random() < 0.3) this.burst(e.x, e.y, 0.7, ['#fff5dc'], 1, 0.5); }
      else if (e.e === 'dead') this.burst(e.x, e.y, 0.5, DEAD[e.kind], 6);
      else if (e.e === 'bang') { this.rings.push({ x: e.x, y: e.y, r: e.r ?? 2, t: 0, color: '#ffb04d' }); this.burst(e.x, e.y, 0.4, ['#ffb04d', '#ff6a3d', '#fff0c0'], 12, 1.3); this.shake = Math.max(this.shake, 0.35); }
      else if (e.e === 'quack') this.burst(e.x, e.y, 1, ['#ffd447'], 10);
      else if (e.e === 'bite') this.burst(e.x, e.y, 0.8, ['#5dff8f', '#ffffff'], 7);
      else if (e.e === 'hook') this.burst(e.x, e.y, 1, ['#ff8a3d', '#ffffff'], 7);
      else if (e.e === 'ice') this.rings.push({ x: e.x, y: e.y, r: 9, t: 0, color: '#9fe8ff' });
      else if (e.e === 'joined') { this.say(e.x, e.y, 2.6, T.joined(heroName(e.hero)), '#8fd0ff', 1.3); this.burst(e.x, e.y, 1, ['#3f7be0', '#eef2ff'], 22, 1.3); }
      else if (e.e === 'gun') { this.say(e.x, e.y, 3.2, `${T.guns[e.gun][0]} · ${T.level(e.lv)}`, tier(e.lv), 1.4); this.burst(e.x, e.y, 1.4, ['#ffd447', '#7a3fc0', '#fff3c4'], 30, 1.6); this.shake = 0.4; }
      else if (e.e === 'armed') { this.say(e.x, e.y, 2.6, `${T.guns[e.gun][0]} · ${T.level(e.lv)}`, tier(e.lv), 1.2); this.burst(e.x, e.y, 1, ['#c98a4a', '#e8b674', tier(e.lv)], 18, 1.3); }
      else if (e.e === 'up') { this.say(e.x, e.y + 1, 2.8, T.ups[e.up][0], '#c4b8ff', 1.2); this.burst(e.x, e.y + 1, 1, ['#c98a4a', '#e8b674', '#c4b8ff'], 14); }
      else if (e.e === 'find') { this.say(e.x, e.y, 2.2, T.finds[e.kind], '#a8f0e4', 1.15); this.burst(e.x, e.y, 0.8, ['#ffffff', '#a8f0e4'], 12); }
      else if (e.e === 'level') { this.say(e.x, e.y, 2.5, `${heroName(e.hero)} · ${T.level(e.lv)}`, tier(e.lv), 1.25); this.burst(e.x, e.y, 0.8, [tier(e.lv), '#ffffff'], 20, 1.2); this.rings.push({ x: e.x, y: e.y, r: 2.4, t: 0, color: tier(e.lv) }); }
      else if (e.e === 'dodge') this.say(me.x, me.y, 2.3, T.dodged, '#8fd0ff');
      else if (e.e === 'saved') { this.say(me.x, me.y, 2.6, T.saved, '#5dff8f', 1.4); this.rings.push({ x: me.x, y: me.y, r: 5, t: 0, color: '#5dff8f' }); }
      else if (e.e === 'used' && e.what !== 'reroll') { this.say(me.x, me.y, 2.6, wentOff(e.what, document.documentElement.lang), '#5dff8f', 1.4); this.rings.push({ x: me.x, y: me.y, r: 3, t: 0, color: '#5dff8f' }); }
      else if (e.e === 'fell') { this.say(e.x, e.y, 2.2, T.fell(heroName(e.hero)), '#ff9a9a', 1.3); this.shake = 0.9; }
      else if (e.e === 'full') this.say(me.x, me.y, 2.3, T.full, '#5dff8f');
      else if (e.e === 'block') this.say(me.x, me.y, 2.3, T.blocked, '#8fd0ff');
      else if (e.e === 'hurt') this.shake = Math.max(this.shake, 0.55);
      else if (e.e === 'strike') { this.struck = { lanes: e.lanes, t: 0.35 }; this.shake = 0.9; }
      else if (e.e === 'won') { const at = s.boss?.x ?? 0; for (let i = 0; i < 6; i++) this.burst(at + (Math.random() - 0.5) * 6, s.at + BOSS.off, Math.random() * 4, ['#3f7be0', '#5dbb6a', '#ff9a3d', '#ffffff'], 40, 2.2); this.shake = 1.2; }
    }
  }

  // ---- a picture --------------------------------------------------------------------------
  draw(sim: Sim, dt: number, mix: number): void {
    if (!!sim.s.boss !== this.last) this.fit(!!sim.s.boss);
    const { s } = sim, { g, u, v, w, h } = this, all: Standing[] = [], between = (a: number, b: number) => a + (b - a) * mix;
    this.t += dt;
    this.lead = s.x;
    const at = (this.at = s.was + (s.at - s.was) * (s.phase === 'run' ? mix : 1)), up = (n: number) => Math.round(n * u * TALL);
    this.come = Math.round(at * v);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const k = this.still ? 0 : this.shake * 5 * this.dpr, jx = Math.round(Math.sin(this.t * 71) * k), jy = Math.round(Math.cos(this.t * 57) * k * 0.7);
    g.setTransform(1, 0, 0, 1, jx, jy);
    g.imageSmoothingEnabled = false;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const H = this.ground.height;
    for (let y = ((this.cy + this.come) % H) - H * (1 + Math.ceil(this.cy / H)); y < h + SPARE; y += H) if (y + H > -SPARE) g.drawImage(this.ground, -SPARE, y);

    // ---- flat on the ground
    const b = s.boss && s.phase !== 'won' ? s.boss : null, far = (y: number) => this.py(y) < -4 * u;
    const lane = (l: number, color: string, alpha: number) => { g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(this.px(-6 + l * 4), this.cy - Math.round(BOSS.off * v), Math.round(4 * u), h); g.globalAlpha = 1; };
    for (const t of s.things) {
      if (t.is === 'bar' && !far(t.y)) g.drawImage(this.pic('bar'), this.px(t.from), this.py(t.y) - Math.round((BAR.deep / 2) * v));
      if (t.is === 'film' && !far(t.y)) { g.fillStyle = '#ff2b2b'; g.fillRect(this.px(-HALF), this.py(t.y), Math.round(HALF * 2 * u), Math.max(2, Math.round(0.08 * u))); }
    }
    if (b && b.doing !== 'come') {
      const x = this.px(between(b.ox, b.x) + b.slot - BOSS.slot * 0.25);
      g.globalAlpha = 0.28; g.fillStyle = '#5dff8f'; g.fillRect(x, this.cy - Math.round(BOSS.off * v), Math.round(BOSS.slot * 0.5 * u), Math.round((BOSS.off - 1) * v)); g.globalAlpha = 1;
      if (b.lanes.length && Math.floor(b.t * 9) % 2 === 0) for (const l of b.lanes) lane(l, '#ff2b2b', 0.55);
    }
    if (this.struck.t > 0) { this.struck.t -= dt; for (const l of this.struck.lanes) lane(l, '#ffd9d2', Math.max(0, Math.min(0.8, this.struck.t * 2.4))); }
    for (const q of s.shots) if (q.now === 'lies') { const k = (this.t * 1.5 + q.x + HALF) % 1; g.globalAlpha = 1 - k; g.strokeStyle = '#a8f0e4'; g.lineWidth = Math.max(1, 0.06 * u); g.beginPath(); g.ellipse(this.px(q.x), this.py(q.y), (0.2 + k * 0.7) * u, (0.2 + k * 0.7) * v, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
    this.rings = this.rings.filter((r) => {
      r.t += dt;
      const k = r.t / 0.35;
      if (k < 1) { g.globalAlpha = 1 - k; g.strokeStyle = r.color; g.lineWidth = 0.16 * u; g.beginPath(); g.ellipse(this.px(r.x), this.py(r.y), r.r * k * u, r.r * k * v, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
      return k < 1;
    });

    // ---- what stands
    for (const t of s.things) {
      if (t.y > at + AHEAD + 8 || far(t.y)) continue;
      const y = this.py(t.y);
      if ((t.is === 'card' || t.is === 'wall') && !t.done) all.push({ y: t.y, draw: () => {
        const wall = t.is === 'wall', c = this.pic(wall ? `wall ${t.gun}` : `card ${t.hero}`, 1, t.hit > 0 ? 'hit' : ''), x = this.px(t.x), left = x - (c.width >> 1), top = y - c.height, deep = Math.round(0.45 * v);
        g.fillStyle = '#0004'; g.fillRect(left + Math.round(0.2 * u), y - deep, c.width, deep + Math.round(0.2 * v));
        g.fillStyle = wall ? '#fff0a8' : t.hero ? '#7fa9f2' : '#a98be0'; g.fillRect(left, top - deep, c.width, deep);
        g.drawImage(c, left, top);
        const n = String(Math.max(1, Math.ceil(t.hp)));
        if (wall) { this.text(n, x, top + c.height * 0.325, 0.85 * u, INK); g.fillStyle = '#e8483f'; g.fillRect(Math.round(x - c.width * 0.43), top + Math.round(c.height * 0.45), Math.round(c.width * 0.86 * (t.hp / t.max)), Math.max(2, Math.round(0.13 * u))); }
        else this.fitted(`${!t.hero ? '' : sim.has(t.hero) ? T.raise : T.follow} ${n}`.trim(), n, x + c.width * 0.176, top + c.height * 0.72, 0.62 * u, c.width * 0.53);
      } });
      else if (t.is === 'gate' && t.y > at - 0.5) all.push({ y: t.y, draw: () => { this.shade(this.px(t.x), y, GATE.w * 0.8); this.stand(this.pic('gate'), this.px(t.x), y); } });
      else if (t.is === 'film') all.push({ y: t.y, draw: () => { this.shade(this.px(t.x), y, FILM.w * 0.8); this.stand(this.pic('film'), this.px(t.x), y); } });
    }
    for (const f of s.finds) if (!far(f.y) && f.y > at - 4) all.push({ y: f.y, draw: () => { const x = this.px(f.x), y = this.py(f.y); this.shade(x, y, 1.1); this.stand(this.pic(`find ${f.kind}`), x, y - up(0.25 + Math.sin(this.t * 4 + f.id) * 0.12)); } });
    for (const q of s.shots) if (q.gun === 'pinMine') all.push({ y: between(q.oy, q.y), draw: () => { const high = q.now === 'lies' ? 0 : Math.max(0, Math.min(1.6, q.left * 0.4)); this.stand(this.pic('shot pinMine 0'), this.px(between(q.ox, q.x)), this.py(between(q.oy, q.y)) - up(high)); } });
    for (const f of s.foes) {
      const y = between(f.oy, f.y);
      if (far(y)) continue;
      all.push({ y, draw: () => {
        const c = this.pic(`${f.kind} ${f.ice > 0 ? 0 : 1 + (Math.floor(this.t * 6 + f.id) % 2)}`, 1, f.hit > 0 ? 'hit' : f.ice > 0 ? 'ice' : ''), x = this.px(between(f.ox, f.x)), gy = this.py(y);
        this.shade(x, gy, c.width / u * 0.75);
        this.stand(c, x, gy - (f.kind === 'note' ? up(0.35 + Math.sin(this.t * 7 + f.id) * 0.12) : 0));
        if (f.burn && f.burn > 0) this.stand(this.pic(`shot firewall ${Math.floor(this.t * 9 + f.id) % 2}`, 1.2), x, gy - (c.height >> 1));
        if (f.slow && f.slow > 0) this.stand(this.pic(`shot lagGun ${Math.floor(this.t * 8) % 4}`), x, gy - c.height + Math.round(0.1 * u));
        if (f.kind === 'unread' && f.hp < f.max) { const wide = Math.round(1.8 * u), hy = gy - c.height - Math.round(0.35 * u), t = Math.max(3, Math.round(0.14 * u)); g.fillStyle = INK; g.fillRect(x - (wide >> 1) - 2, hy - 2, wide + 4, t + 4); g.fillStyle = '#ff5a6e'; g.fillRect(x - (wide >> 1), hy, Math.round((wide * f.hp) / f.max), t); }
      } });
    }
    s.team.forEach((m, n) => {
      if (n === 0 && s.phase === 'lost') return;
      const y = between(m.oy, m.y), size = Math.round((n ? 0.92 : 1.12) * (1 + (m.lv - 1) * 0.045) * 100) / 100;
      all.push({ y, draw: () => {
        const walking = s.phase === 'run' || Math.abs(m.x - m.ox) > 0.01, x = this.px(between(m.ox, m.x)), gy = this.cy + Math.round((at - y) * v), blink = s.safe > 0.05 && Math.floor(this.t * 16) % 2;
        const ring = (r: number, color: string) => { g.strokeStyle = color; g.lineWidth = Math.max(2, 0.07 * u); g.beginPath(); g.ellipse(x, gy, r * u, r * v, 0, 0, 7); g.stroke(); };
        // From the second level on there is a ring under the feet in the colour of the level, and the number beside them.
        if (m.lv > 1) ring(0.72 * size, tier(m.lv));
        this.shade(x, gy, size);
        (n ? [OWN[m.hero]] : s.arms.map((a) => a.gun)).forEach((gun, i) => this.stand(this.pic(`arm ${gun}`, size), x + Math.round((i % 2 ? -0.55 : 0.5) * size * u), gy - up(0.42 * size)));
        this.stand(this.pic(`${m.hero} ${walking ? Math.floor(this.t * 8 + n) % 4 : 0}`, size, blink ? 'hit' : ''), x, gy + up(0.1 * size));
        if (m.lv > 1) this.text(String(m.lv), x + 0.62 * size * u, gy + 0.05 * u, 0.5 * u, tier(m.lv), INK);
        if (n) return;
        if (s.ups.twoFactor && s.shield <= 0) ring(1.05, '#8fd0ff');
        if (s.safe > 0.6) ring(1.25, '#c4b8ff');
        if (s.coffee > 0) ring(1.4, '#ff9a3d');
        if (s.copy > 0) ring(1.55, '#6f93ff');
      } });
    });
    if (b) {
      const come = b.doing === 'come' ? Math.max(0, 1 - b.t / 1.5) : 0, y = s.at + BOSS.off + come * 14, bx = between(b.ox, b.x);
      all.push({ y, draw: () => {
        const x = this.px(bx), gy = this.py(y), c = this.pic(`boss ${b.doing === 'come' ? 1 + (Math.floor(this.t * 5) % 2) : 0}`, 1, b.hit > 0 && Math.floor(this.t * 12) % 2 ? 'hit' : '');
        this.shade(x, gy, 6);
        this.stand(c, x, gy);
        if (b.doing === 'come') return;
        const k = this.px(bx + b.slot), wide = Math.round(BOSS.slot * u), high = up(1.5), rim = Math.max(2, Math.round(0.1 * u));
        g.fillStyle = INK; g.fillRect(k - (wide >> 1), gy - high, wide, high);
        g.fillStyle = '#5dff8f'; g.fillRect(k - (wide >> 1) + rim, gy - high + rim, wide - rim * 2, high - rim * 2);
        g.fillStyle = '#0b5b34'; for (const d of [-0.3, 0, 0.3]) g.fillRect(k + Math.round((d - 0.05) * u), gy - Math.round(high * 0.72), Math.max(2, Math.round(0.1 * u)), Math.round(high * 0.44));
        if (b.hp > b.max * 0.86) this.text(T.weak, k, gy - high - 0.35 * u, 0.5 * u, '#5dff8f', INK);
      } });
      for (const q of s.balls) { const y = between(q.oy, q.y); all.push({ y, draw: () => { const x = this.px(between(q.ox, q.x)), gy = this.py(y), r = Math.round(0.36 * u); this.shade(x, gy, 0.7); g.fillStyle = '#8c1f2b'; g.fillRect(x - r, gy - up(0.7) - r, r * 2, r * 2); g.fillStyle = '#ff4d4d'; g.fillRect(x - r + 2, gy - up(0.7) - r + 2, r * 2 - 4, r * 2 - 4); } }); }
    }
    all.sort((p, q) => q.y - p.y);
    for (const a of all) a.draw();
    this.shots(s.shots, between, up);
    for (const b of s.beams) {
      const x = this.px(b.x), y0 = this.cy + Math.round((at - b.y) * v) - up(0.6), y1 = Math.max(-20, this.py(b.to) - up(0.6)), k = (b.mate ? 0.55 : 1) * (1 + b.lv * 0.05) * (0.9 + Math.sin(this.t * 40) * 0.1), cell = Math.max(6, Math.round(0.5 * u));
      const bar = (wide: number, color: string): number => { const p = Math.max(1, Math.round(wide * k * u)); g.fillStyle = color; g.fillRect(x - (p >> 1), y1, p, y0 - y1); return p; };
      bar(0.62, '#0d3b2a'); const wide = bar(0.46, '#5dff8f'); bar(0.16, '#eafff0');
      // The cells of a loading bar run along it.
      g.fillStyle = '#0d3b2a'; for (let y = y0 - ((this.t * 26 * v) % cell); y > y1; y -= cell) g.fillRect(x - (wide >> 1), Math.round(y), wide, Math.max(1, Math.round(0.07 * u)));
    }
    this.bits = this.bits.filter((q) => {
      q.t -= dt; q.vu -= 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.up += q.vu * dt;
      if (q.up < 0.05) { q.up = 0.05; q.vu *= -0.4; q.vx *= 0.6; q.vy *= 0.6; }
      const e = Math.max(1, Math.round(q.size * Math.min(1, q.t * 4) * u));
      g.fillStyle = q.color; g.fillRect(this.px(q.x) - (e >> 1), this.py(q.y) - up(q.up) - (e >> 1), e, e);
      return q.t > 0;
    });

    // The far end lies in the light of the hour, from noon to night.
    const goal = s.boss ? HAZE.length - 1 : s.part;
    this.haze += Math.max(-dt * 0.5, Math.min(dt * 0.5, goal - this.haze));
    const n = Math.floor(this.haze), of = mixed(HAZE[n], HAZE[Math.min(HAZE.length - 1, n + 1)], Math.round((this.haze - n) * 20) / 20), deep = Math.round(h * 0.13);
    if (this.sky?.of !== of) { const fill = g.createLinearGradient(0, 0, 0, deep); fill.addColorStop(0, `rgb(${of})`); fill.addColorStop(0.3, `rgba(${of},.7)`); fill.addColorStop(1, `rgba(${of},0)`); this.sky = { of, fill }; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = this.sky.fill; g.fillRect(0, 0, w, deep);

    this.lines = this.lines.filter((l) => {
      l.t += dt;
      const x = this.px(l.x), y = this.py(Math.max(at - 1, l.y)) - up(l.up + l.t * 0.6), d = this.dpr;
      g.globalAlpha = Math.max(0, Math.min(1, (1.5 - l.t) * 3)); this.text(l.text, Math.max(90 * d, Math.min(w - 90 * d, x)), Math.max(120 * d, y), 17 * l.big * d, l.color, INK); g.globalAlpha = 1;
      return l.t < 1.5;
    });
  }
  /** Every gun has shots of its own. */
  private shots(all: Shot[], between: (a: number, b: number) => number, up: (n: number) => number): void {
    const { g, u, v } = this;
    for (const q of all) {
      const { gun } = q, x = this.px(between(q.ox, q.x)), y = this.py(between(q.oy, q.y)) - up(0.6);
      if (gun === 'pinMine' || y < -2 * u) continue;
      if (gun === 'wifiRouter') {
        // Three waves, one inside the other.
        for (let i = 0; i < 3; i++) { const r = q.r * (1 - i * 0.28); g.globalAlpha = 0.95 - i * 0.25; g.strokeStyle = i ? '#3df5ff' : '#c8fcff'; g.lineWidth = Math.max(2, 0.13 * u); g.beginPath(); g.ellipse(x, y + q.r * 0.5 * v, r * u, r * v, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
        g.globalAlpha = 1;
        continue;
      }
      const frame = gun === 'copyPaste' ? Number(q.x > this.lead) : Math.floor(q.t * (gun === 'dart' ? 12 : 10)) % this.frames[gun];
      const c = this.pic(gun === 'massMail' && q.now ? 'letter' : `shot ${gun} ${frame}`, Math.round((q.now ? 1 : q.big ? 1.6 : q.r / GUNS[gun].r) * (1 + Math.min(4, q.lv - 1) * 0.05) * 20) / 20);
      if (gun === 'rocket' && Math.random() < 0.5 && this.bits.length < 200) this.bits.push({ x: q.x, y: q.y - 0.6, up: 0.6, vx: 0, vy: 0, vu: 2, t: 0.3, size: 0.16, color: Math.random() < 0.5 ? '#eef2ff' : '#aab3c5' });
      g.drawImage(c, x - (c.width >> 1), y - (c.height >> 1));
    }
  }
  private text(text: string, x: number, y: number, px: number, color: string, edge = ''): void {
    const { g } = this;
    g.font = `900 ${Math.round(px)}px ${FONT}`;
    if (edge) { g.lineWidth = Math.max(3, px * 0.24); g.strokeStyle = edge; g.strokeText(text, x, y); }
    g.fillStyle = color; g.fillText(text, x, y);
  }
  /** With the word before the number where there is room to read both. */
  private fitted(long: string, short: string, x: number, y: number, px: number, room: number): void {
    const { g } = this;
    g.font = `900 ${Math.round(px)}px ${FONT}`;
    const k = room / g.measureText(long).width;
    if (k < 0.62 || px * Math.min(1, k) < 11 * this.dpr) this.text(short, x, y, px, '#fff'); else this.text(long, x, y, px * Math.min(1, k), '#fff');
  }
}
