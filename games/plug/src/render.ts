// Draws the field as seen from above and a little from the side. It only reads the state, and keeps for itself what is for the eye alone.
import { around } from '../../../shared/content/paint';
import { Camera, fillWindow, words } from '../../../shared/engine';
import { CAST as ALL } from '../../../shared/content/cast';
import { BELT, BOSS, CAMPS, CELL, CORES, FOLD, FOLDS, H, LANES, PLUGS, PULL, RECALL, SIGHT, TOWERS, W, WALLS, type HeroId, type Team } from './data';
import { BLOCK_H, INK, PAPER, SCREEN, SHEET, SIDE, TILE, blockArt, bossArt, canvas, chance, coreArt, floorArt, mobArt, paint, ruinArt, sign, towerArt, wildArt, type Ctx } from './art';
import { inFold, isHero, isMob, isStone, isWild, type Ev, type Sim, type Unit, type Zone } from './sim';
import { T } from './words';
import { hyp } from '../../../shared/content/hyp';

const TAU = Math.PI * 2;
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number; color: string }
interface Ring { x: number; y: number; r: number; t: number; of: number; color: string; fill: boolean }
interface Float { x: number; y: number; text: string; t: number; color: string; size: number }
interface Slash { id: number; a: number; t: number; r: number; color: string }
/** Where a skill would go while it is being aimed. */
export interface Aiming { slot: number; ax: number; ay: number }
/** Colours of what each animal throws and leaves behind. */
export const TINT: Record<HeroId, string> = { elephant: '#7cc4ff', turtle: '#a8e05a', badger: '#ff5a5f', croc: '#8fd04a', penguin: '#bfe8ff', flamingo: '#ff8fb8', octopus: '#c8a2ff', fox: '#ff9d4a', squirrel: '#e08a4a', capybara: '#ffb27a' };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Renderer {
  private g: Ctx;
  private cam = new Camera(W, H);
  private k = 1;
  private dpr = 1;
  private res = 1;
  private w = 0;
  private h = 0;
  private floor = new Map<string, HTMLCanvasElement>();
  private blocks: HTMLCanvasElement[] = [];
  private towers: HTMLCanvasElement[] = [];
  private ruins = [ruinArt(0), ruinArt(1)];
  private cores: HTMLCanvasElement[] = [];
  private mobs = [0, 1].map((t) => [false, true].map((far) => [false, true].map((s) => mobArt(t, far, s))));
  private wilds = { cookie: wildArt('cookie'), captcha: wildArt('captcha'), video: wildArt('video') };
  private boss = bossArt();
  private shade: HTMLCanvasElement | null = null;
  private fog = canvas(W / 16, H / 16);
  private hole: HTMLCanvasElement;
  private chart: HTMLCanvasElement | null = null;
  private bits: Bit[] = [];
  private rings: Ring[] = [];
  private floats: Float[] = [];
  private slashes: Slash[] = [];
  private stains: { x: number; y: number; r: number; n: number; color: string }[] = [];
  private beams: { x: number; y: number; a: number; len: number; t: number }[] = [];
  private pose = new Map<number, number>();
  private glow = new Map<number, number>();
  private t = 0;
  private n = 0;
  private beltAt = 0;
  me = 0;
  /** The own team. It is the blue one for whoever looks on, as all the words have it. */
  us: Team = 0;
  private side(t: number): number { return t < 2 ? t ^ this.us : t; }
  /** What the other people at the table are called. */
  names = new Map<number, string>();
  /** How much of the bottom and of the top belongs to thumbs and signs, CSS pixels. */
  low = 0;

  constructor(readonly el: HTMLCanvasElement, private sheet: HTMLImageElement) {
    this.g = el.getContext('2d', { alpha: false })!;
    const [c, g] = canvas(64, 64), v = g.createRadialGradient(32, 32, 18, 32, 32, 32);
    v.addColorStop(0, '#000'); v.addColorStop(1, '#0000');
    g.fillStyle = v; g.fillRect(0, 0, 64, 64);
    this.hole = c;
  }
  size(w: number, h: number): void {
    this.dpr = fillWindow(this.el); this.w = w; this.h = h;
    // Everybody sees about as much of the field, whatever they play on.
    this.k = w < h ? Math.max(w / 720, h / 1300) : Math.max(h / 830, w / 1560);
    const res = Math.min(2, Math.max(1, Math.ceil(this.k * this.dpr * 2) / 2));
    if (res !== this.res || !this.blocks.length) {
      this.res = res; this.floor.clear();
      this.blocks = WALLS.map((_, n) => blockArt(n, res, T.labels));
      this.towers = [towerArt(0, res), towerArt(1, res)]; this.cores = [coreArt(0, res), coreArt(1, res)];
    }
    const [c, g] = canvas(w / 4, h / 4), v = g.createRadialGradient(w / 8, h / 8, Math.min(w, h) / 12, w / 8, h / 8, hyp(w, h) / 7.4);
    v.addColorStop(0, '#1a0b2400'); v.addColorStop(1, '#1a0b2499');
    g.fillStyle = v; g.fillRect(0, 0, w / 4, h / 4);
    this.shade = c;
  }
  reset(sim: Sim, me: number): void {
    this.bits = []; this.rings = []; this.floats = []; this.slashes = []; this.stains = []; this.beams = [];
    this.pose.clear(); this.glow.clear();
    this.me = me;
    const u = sim.unit(me)!;
    if (this.us !== u.team) { this.us = u.team as Team; this.floor.clear(); }
    this.cam.x = u.x; this.cam.y = u.y;
  }
  /** A place on the screen, on the field. */
  toMap(x: number, y: number): [number, number] { return [(x - this.w / 2) / this.k + this.cam.x, (y - this.h / 2) / this.k + this.cam.y]; }
  /** The other way round: where a place is in the window. */
  toPage(x: number, y: number): [number, number] { return [(x - this.cam.x) * this.k + this.w / 2, (y - this.cam.y) * this.k + this.h / 2]; }
  get scale(): number { return this.k; }

  // ---- what happened ------------------------------------------------------------------------------
  private spill(x: number, y: number, n: number, colors: string[], force: number, size = 4, z = 14): void {
    if (still) n >>= 2;
    for (let i = 0; i < n && this.bits.length < 420; i++) {
      const a = Math.random() * TAU, v = force * (0.3 + Math.random());
      this.bits.push({ x, y, z: z + Math.random() * 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 60 + Math.random() * 150, t: 0.45 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.8), color: colors[i % colors.length] });
    }
  }
  private ring(x: number, y: number, r: number, color: string, t = 0.35, fill = false): void { this.rings.push({ x, y, r, t, of: t, color, fill }); }
  private say(x: number, y: number, text: string, color: string, size = 18): void { this.floats.push({ x: x + (Math.random() - 0.5) * 24, y, text, t: 0.9, color, size }); if (this.floats.length > 40) this.floats.shift(); }
  take(sim: Sim, events: Ev[]): void {
    const near = (x: number, y: number) => Math.max(0, 1 - hyp(x - this.cam.x, y - this.cam.y) / 900);
    for (const e of events) {
      if (e.e === 'hurt') {
        const u = sim.unit(e.id);
        if (!u?.seen[this.us] || !near(e.x, e.y)) continue;
        const up = isStone(u) ? 60 : u.kind === 'boss' ? 50 : 20;
        this.spill(e.x, e.y - up * 0.4, e.skill ? 4 : 2, isStone(u) ? [SIDE[this.side(u.team)].lit, SIDE[this.side(u.team)].main] : ['#fff', SIDE[this.side(u.team)].lit], 90, 3.5);
        if (e.by === this.me && e.n >= 1) this.say(e.x, e.y - up - 34, `${Math.round(e.n)}`, e.skill ? '#ffd447' : '#fff', e.skill ? 22 : 17);
        else if (e.id === this.me && e.n >= 1) { this.say(e.x, e.y - up - 40, `-${Math.round(e.n)}`, '#ff8a80', 17); this.cam.shake(Math.min(5, e.n / 30)); }
      } else if (e.e === 'heal') { const u = sim.unit(e.id); if (u && (e.id === this.me || u.seen[this.us])) this.say(u.x, u.y - 60, `+${Math.round(e.n)}`, '#a8e05a', 17); }
      else if (e.e === 'swing') { const u = sim.unit(e.id); this.pose.set(e.id, 0.17); if (u?.seen[this.us] && !isMob(u)) this.slashes.push({ id: e.id, a: u.look, t: 0.16, r: u.kind === 'hero' ? 62 : 44, color: u.hero ? TINT[u.hero.who] : '#fff' }); }
      else if (e.e === 'shoot') this.pose.set(e.id, 0.14);
      else if (e.e === 'cast') { this.pose.set(e.id, 0.3); const u = sim.unit(e.id)!; if (u.seen[this.us]) { this.ring(e.x, e.y, 46, TINT[u.hero!.who], 0.25); if (e.id === this.me) this.cam.shake(e.slot === 2 ? 5 : 2); } }
      else if (e.e === 'boom') {
        const c = this.tint(e.k);
        if (e.k === 'beam') { const z = 1500; this.beams.push({ x: e.x, y: e.y, a: e.r, len: z, t: 0.35 }); this.cam.shake(6 * near(e.x, e.y)); continue; }
        this.ring(e.x, e.y, e.r, c, 0.4, true);
        this.spill(e.x, e.y, e.k === 'load' || e.k === 'turtle2' ? 8 : 16, [c, '#fff', c], Math.max(120, e.r * 1.3), 5.5, 4);
        this.cam.shake((e.k.endsWith('2') || e.k === 'boss' ? 7 : 3) * near(e.x, e.y));
      } else if (e.e === 'die') {
        const c = SIDE[this.side(e.team)], big = e.kind === 'tower' || e.kind === 'boss';
        if (e.kind === 'decoy') { this.spill(e.x, e.y, 14, ['#fff', '#c8a2ff'], 120, 5); continue; }
        this.spill(e.x, e.y, big ? 60 : e.kind === 'hero' ? 30 : 9, [c.lit, c.main, c.dark, '#fff'], big ? 260 : 130, big ? 9 : 5);
        this.stains.push({ x: e.x, y: e.y, r: big ? 60 : e.kind === 'hero' ? 30 : 15, n: Math.floor(Math.random() * 1000), color: c.dark });
        if (this.stains.length > 60) this.stains.shift();
        if (big) { this.ring(e.x, e.y, 170, c.lit, 0.6, true); this.cam.shake(12 * near(e.x, e.y)); }
      } else if (e.e === 'bytes') { if (e.id === this.me) this.say(e.x, e.y - 20, `+${e.n}`, '#ffd447', 16); }
      else if (e.e === 'level' || e.e === 'home' || e.e === 'back' || e.e === 'put' || e.e === 'perk') { const u = sim.unit(e.id)!; if (u.seen[this.us]) { this.glow.set(e.id, 0.7); this.ring(u.x, u.y, 60, e.e === 'level' ? '#ffd447' : SIDE[this.side(u.team)].lit, 0.5); } }
      else if (e.e === 'plug') { const [x, y] = PLUGS[e.team][e.lane]; this.spill(x, y, 40, ['#fff3b0', '#ffd447', '#fff'], 260, 6); this.ring(x, y, 150, '#ffd447', 0.6); this.cam.shake(9 * near(x, y)); }
      else if (e.e === 'open') { const [x, y] = CORES[e.team]; this.spill(x, y - 60, 60, [SIDE[this.side(e.team)].lit, '#fff', '#ffd447'], 280, 8); this.cam.shake(12 * near(x, y)); }
      else if (e.e === 'over') { const [x, y] = CORES[1 - e.won]; this.spill(x, y - 40, 90, ['#ffd447', '#fff', SIDE[this.side(1 - e.won)].main], 340, 9); this.ring(x, y, 420, '#fff', 1.1, true); this.cam.shake(16); }
    }
  }
  private tint(k: string): string {
    const who = k.replace(/\d$/, '') as HeroId;
    return TINT[who] ?? ({ slide: TINT.turtle, bite: TINT.croc, mail: TINT.fox, mails: TINT.fox, load: '#a8e05a', boss: '#5fe0d0' } as Record<string, string>)[k] ?? '#fff';
  }

  // ---- a picture ------------------------------------------------------------------------------------
  draw(sim: Sim, dt: number, mix: number, aiming: Aiming | null, watch: { x: number; y: number } | null, lead: [number, number] = [0, 0]): void {
    const { g } = this, { s } = sim, me = sim.unit(this.me)!;
    this.t += dt; this.n++;
    this.beltAt += dt * s.belt * BELT.speed;
    this.age(dt);
    const at = (u: { x: number; y: number; px: number; py: number }): [number, number] => (Math.abs(u.x - u.px) + Math.abs(u.y - u.py) > 200 ? [u.x, u.y] : [u.px + (u.x - u.px) * mix, u.py + (u.y - u.py) * mix]);
    const [mx, my] = watch ? [watch.x, watch.y] : at(me), hw = this.w / 2 / this.k, hh = this.h / 2 / this.k;
    if (hyp(mx - this.cam.x, my - this.cam.y) > 1300 && !watch) { this.cam.x = mx; this.cam.y = my; }
    this.cam.glide(mx + lead[0], my + lead[1] + this.low / 2 / this.k, dt, watch ? 1.6 : 10);
    // A little of the frame shows at the edges, so that nobody plays under the signs.
    this.cam.x = hw * 2 > W + 240 ? W / 2 : Math.max(hw - 120, Math.min(W + 120 - hw, this.cam.x)); this.cam.y = Math.max(hh - 110, Math.min(H + 110 + this.low / this.k - hh, this.cam.y));
    const f = (this.cam.scale = this.dpr * this.k);
    this.cam.settle(dt, 0, 9);
    const [sx, sy] = this.cam.jitter(), x0 = this.cam.x - hw, y0 = this.cam.y - hh, x1 = this.cam.x + hw, y1 = this.cam.y + hh;
    const seen = (x: number, y: number, more = 90) => x > x0 - more && x < x1 + more && y > y0 - more && y < y1 + more;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.setTransform(f, 0, 0, f, Math.round((hw - this.cam.x) * f + sx), Math.round((hh - this.cam.y) * f + sy));
    g.fillStyle = '#241529'; around(g, 0, 0, W, H);
    g.imageSmoothingEnabled = true;
    for (let cy = Math.max(0, Math.floor(y0 / TILE)); cy * TILE < Math.min(H, y1); cy++) for (let cx = Math.max(0, Math.floor(x0 / TILE)); cx * TILE < Math.min(W, x1); cx++) {
      const key = `${cx},${cy}`;
      let img = this.floor.get(key);
      if (!img) img = floorArt(cx, cy, this.res, T.floor, this.us); else this.floor.delete(key);
      this.floor.set(key, img);
      const w = Math.min(TILE, W - cx * TILE), h = Math.min(TILE, H - cy * TILE);
      g.drawImage(img, 0, 0, w * this.res, h * this.res, cx * TILE, cy * TILE, w + 0.6, h + 0.6);
    }
    // The ones not looked at for the longest go.
    for (const key of this.floor.keys()) { if (this.floor.size <= 20) break; this.floor.delete(key); }
    this.edge(x0, y0, x1, y1);
    this.ground(sim, seen, me);

    const list: [number, () => void][] = [];
    g.imageSmoothingEnabled = true;
    WALLS.forEach(([x, y, w, d], n) => {
      const top = y * CELL - BLOCK_H, base = (y + d) * CELL;
      if (x * CELL > x1 || (x + w) * CELL < x0 || top > y1 || base < y0) return;
      const behind = !me.dead && me.y < y * CELL && me.y > top - 4 && me.x > x * CELL - 12 && me.x < (x + w) * CELL + 12;
      list.push([base, () => { if (behind) g.globalAlpha = 0.65; g.imageSmoothingEnabled = true; g.drawImage(this.blocks[n], x * CELL, top, w * CELL, d * CELL + BLOCK_H); g.globalAlpha = 1; }]);
    });
    for (const t of [0, 1] as Team[]) TOWERS[t].forEach((l, lane) => l.forEach(([x, y], n) => { if (seen(x, y, 160) && !s.units.some((u) => u.kind === 'tower' && u.team === t && u.lane === lane && u.at === n && !u.dead)) list.push([y - 20, () => g.drawImage(this.ruins[this.side(t)], x - 52, y - 44)]); }));
    for (const u of s.units) {
      if (u.dead || !u.seen[this.us]) continue;
      const [x, y] = at(u);
      if (!seen(x, y, isStone(u) ? 230 : 110)) continue;
      if (u.kind === 'tower') list.push([y + 20, () => this.tower(sim, u)]);
      else if (u.kind === 'core') list.push([y + 80, () => this.core(sim, u)]);
      else if (isMob(u)) list.push([y, () => this.mob(u, x, y)]);
      else if (isWild(u)) list.push([y, () => this.wild(u, x, y)]);
      else list.push([y, () => this.hero(sim, u, x, y)]);
    }
    for (const w of s.walls) if (seen(w.x, w.y, 200)) for (let i = -3; i <= 3; i++) { const x = w.x + Math.cos(w.a) * (i / 3) * (w.half - 14), y = w.y + Math.sin(w.a) * (i / 3) * (w.half - 14); list.push([y, () => this.post(x, y, Math.min(1, w.t * 4), i)]); }
    for (const z of s.zones) if (seen(z.x, z.y, z.r + 60) && (z.k === 'mail' || z.k === 'swarm')) list.push([z.y + (z.k === 'swarm' ? 60 : 0), () => (z.k === 'mail' ? this.mail(z) : this.swarm(z))]);
    FOLDS.forEach(([x, y], n) => { if (seen(x, y, 120)) for (let r = 0; r < 4; r++) { const base = y - FOLD.h + 22 + r * 24; list.push([base, () => this.tuft(x, base, n * 9 + r, inFold(me) === n)]); } });
    list.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of list) draw();
    this.air(sim, mix, seen);
    this.mist(sim, x0, y0, x1, y1);
    if (aiming && !me.dead) this.aim(sim, me, at(me), aiming);
    this.bars(sim, at, seen);
    for (const q of this.floats) { g.globalAlpha = Math.min(1, q.t * 2.5); words(g, q.text, q.x, q.y - (0.9 - q.t) * 46, q.size, q.color, INK, 'center', 5); }
    g.globalAlpha = 1;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.imageSmoothingEnabled = true;
    if (this.shade) g.drawImage(this.shade, 0, 0, this.w, this.h);
    if (me.dead && !watch) { g.fillStyle = '#1a0b2466'; g.fillRect(0, 0, this.w, this.h); }
  }
  private age(dt: number): void {
    const live = <Q extends { t: number }>(l: Q[]): Q[] => { for (const q of l) q.t -= dt; return l.filter((q) => q.t > 0); };
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 520 * dt; if (b.z < 0) { b.z = 0; b.vz *= -0.4; b.vx *= 0.6; b.vy *= 0.6; } }
    this.bits = live(this.bits); this.rings = live(this.rings); this.floats = live(this.floats); this.slashes = live(this.slashes); this.beams = live(this.beams);
    for (const m of [this.pose, this.glow]) for (const [k, v] of m) if (v - dt <= 0) m.delete(k); else m.set(k, v - dt);
  }
  /** Around the page: a wall with lit windows at the top, and the frame of the window. */
  private edge(x0: number, y0: number, x1: number, y1: number): void {
    const { g } = this;
    if (y0 < 50) {
      g.fillStyle = '#35203a'; g.fillRect(-140, -200, W + 280, 206); g.fillStyle = '#5b3b60'; g.fillRect(-140, 2, W + 280, 6); g.fillStyle = '#241529'; g.fillRect(-140, 8, W + 280, 40);
      for (let x = Math.max(0, Math.floor(x0 / 24)) * 24; x < Math.min(W, x1); x += 24) if (chance(x, 3) < 0.45) { g.fillStyle = '#f2a65a'; g.globalAlpha = 0.3 + 0.6 * chance(x, 4); g.fillRect(x + 6, 19, 9, 13); g.globalAlpha = 1; }
      g.fillStyle = '#1a0b2444'; g.fillRect(0, 48, W, 10);
    }
    g.fillStyle = '#35203a';
    if (x0 < 6) { g.fillRect(-160, 8, 166, H); g.fillStyle = '#5b3b60'; g.fillRect(2, 8, 6, H - 6); g.fillStyle = '#35203a'; }
    if (x1 > W - 6) { g.fillRect(W - 6, 8, 166, H); g.fillStyle = '#5b3b60'; g.fillRect(W - 8, 8, 6, H - 6); g.fillStyle = '#35203a'; }
    if (y1 > H - 8) { g.fillRect(-160, H - 6, W + 320, 700); g.fillStyle = '#5b3b60'; g.fillRect(2, H - 8, W - 4, 6); }
  }

  // ---- on the floor ------------------------------------------------------------------------------------
  private ground(sim: Sim, seen: (x: number, y: number, more?: number) => boolean, me: Unit): void {
    const { g } = this, { s } = sim;
    // The scrollbar runs.
    if (seen(BELT.x, this.cam.y, 80)) {
      const y0 = Math.max(BELT.top + 26, this.cam.y - this.h / 2 / this.k - 60), y1 = Math.min(BELT.end - 26, this.cam.y + this.h / 2 / this.k + 60), off = ((this.beltAt % 90) + 90) % 90;
      g.strokeStyle = '#ffffff30'; g.lineWidth = 9; g.lineJoin = g.lineCap = 'round';
      for (let y = Math.floor(y0 / 90) * 90 + off; y < y1; y += 90) { if (y < y0) continue; g.beginPath(); g.moveTo(BELT.x - 26, y - 13 * s.belt); g.lineTo(BELT.x, y + 13 * s.belt); g.lineTo(BELT.x + 26, y - 13 * s.belt); g.stroke(); }
    }
    // Cables: what everything is about. They carry light while they are plugged in.
    for (const t of [0, 1] as Team[]) PLUGS[t].forEach(([x, y], lane) => {
      const [cx, cy] = CORES[t], on = s.plugs[t][lane], k = SIDE[this.side(t)], l = LANES[lane], way = t ? [...l].reverse() : l, end = way[Math.floor(way.length * 0.36)];
      if (!seen(x, y, 900) && !seen(end[0], end[1], 600)) return;
      g.lineCap = g.lineJoin = 'round';
      const line = () => { g.beginPath(); g.moveTo(cx, cy + 60); g.quadraticCurveTo((cx + x) / 2 + 20, (cy + y) / 2 + 40, x, y); };
      g.strokeStyle = INK; g.lineWidth = 15; line(); g.stroke(); g.strokeStyle = on ? k.main : '#6d5a6b'; g.lineWidth = 9; line(); g.stroke();
      if (on) { g.strokeStyle = k.lit; g.lineWidth = 4; g.setLineDash([10, 26]); g.lineDashOffset = -this.t * 60; line(); g.stroke(); g.setLineDash([]); }
      // Out along the lane as far as the first firewall.
      if (on) { g.strokeStyle = `${k.main}55`; g.lineWidth = 8; g.beginPath(); way.slice(0, Math.floor(way.length * 0.36)).forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(x, y))); g.stroke(); g.strokeStyle = `${k.lit}88`; g.lineWidth = 3; g.setLineDash([8, 40]); g.lineDashOffset = this.t * 90; g.stroke(); g.setLineDash([]); }
      this.socket(x, y, on, k.main);
      const free = on && t !== this.us && !s.units.some((u) => u.kind === 'tower' && u.team === t && u.lane === lane && !u.dead);
      if (free) { g.strokeStyle = '#ffd447'; g.lineWidth = 5; g.setLineDash([16, 12]); g.lineDashOffset = -this.t * 30; g.beginPath(); g.arc(x, y, PULL.near, 0, TAU); g.stroke(); g.setLineDash([]); }
    });
    for (const q of this.stains) if (seen(q.x, q.y)) { g.fillStyle = q.color; g.globalAlpha = 0.45; for (let i = 0; i < 6; i++) { const a = chance(q.n, i) * TAU, d = chance(q.n, i, 1) * q.r, z = q.r * (0.25 + 0.4 * chance(q.n, i, 2)); g.fillRect(Math.round((q.x + Math.cos(a) * d) / 4) * 4, Math.round((q.y + Math.sin(a) * d * 0.7) / 4) * 4, Math.ceil(z / 4) * 4, Math.ceil(z / 7) * 4); } }
    g.globalAlpha = 1;
    CAMPS.forEach(({ at: [x, y] }, i) => { if (!seen(x, y)) return; g.strokeStyle = '#fff3'; g.lineWidth = 4; g.setLineDash([10, 12]); g.beginPath(); g.ellipse(x, y, 62, 40, 0, 0, TAU); g.stroke(); g.setLineDash([]); if (s.camps[i] > 0 && s.camps[i] < 20) words(g, `${Math.ceil(s.camps[i])}`, x, y, 20, '#fff9'); });
    BOSS.at.forEach(([x, y], i) => { if (!seen(x, y, 140) || i !== s.bossSide) return; g.strokeStyle = '#5fe0d0'; g.globalAlpha = s.boss > 0 ? 0.35 : 0.8; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y, 130, 86, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; if (s.boss > 0) words(g, `${Math.floor(s.boss / 60)}:${String(Math.floor(s.boss % 60)).padStart(2, '0')}`, x, y, 30, '#d6fff8cc'); });
    // How far a firewall reaches, once it matters.
    for (const u of s.units) if (isStone(u) && !u.dead && u.team === 1 - this.us && !me.dead && !(u.kind === 'core' && s.open[1 - this.us])) {
      const d = hyp(u.x - me.x, u.y - me.y);
      if (d > u.range + 170) continue;
      const hot = u.target === me.id, off = s.reboot[1 - this.us] > 0;
      g.strokeStyle = off ? '#fff5' : hot ? '#ff5a5f' : '#ffcf9a'; g.globalAlpha = off ? 0.3 : hot ? 0.9 : Math.min(0.6, (u.range + 170 - d) / 170); g.lineWidth = hot ? 6 : 4; g.setLineDash([22, 14]); g.beginPath(); g.arc(u.x, u.y, u.range, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    for (const z of s.zones) if (seen(z.x, z.y, Math.max(z.r, z.k === 'beam' ? 1500 : 0) + 40)) this.zone(z);
  }
  private socket(x: number, y: number, on: boolean, color: string): void {
    const { g } = this;
    g.fillStyle = '#1a0b2466'; g.beginPath(); g.ellipse(x, y + 16, 40, 14, 0, 0, TAU); g.fill();
    g.fillStyle = INK; g.beginPath(); g.roundRect(x - 34, y - 26, 68, 46, 9); g.fill();
    g.fillStyle = '#e6d8bd'; g.beginPath(); g.roundRect(x - 30, y - 22, 60, 33, 6); g.fill(); g.fillStyle = '#a8957c'; g.fillRect(x - 30, y + 8, 60, 8);
    if (on) { g.fillStyle = INK; g.fillRect(x - 17, y - 34, 34, 34); g.fillStyle = color; g.fillRect(x - 14, y - 31, 28, 27); g.fillStyle = '#fff8'; g.fillRect(x - 14, y - 31, 28, 4); g.fillStyle = INK; for (let i = 0; i < 4; i++) g.fillRect(x - 11 + i * 6, y - 22, 3, 12); }
    else { g.fillStyle = INK; g.fillRect(x - 15, y - 15, 30, 18); g.fillStyle = '#ffd447'; for (let i = 0; i < 4; i++) g.fillRect(x - 11 + i * 6, y - 13, 3, 7); }
  }
  private zone(z: Zone): void {
    const { g } = this, u = SIDE[this.side(z.team)], bad = z.team !== this.us, c = this.tint({ ink: 'octopus0', whirl: 'octopus2', ice: 'penguin2', resin: 'squirrel1', spa: 'capybara2', swarm: 'squirrel2' }[z.k] ?? z.k), waits = z.wait > 0;
    if (z.k === 'mail') { if (!bad) { g.strokeStyle = `${u.main}66`; g.lineWidth = 3; g.setLineDash([8, 8]); g.beginPath(); g.arc(z.x, z.y, 48, 0, TAU); g.stroke(); g.setLineDash([]); } return; }
    if (z.k === 'beam') {
      const a = z.a, w = z.r * (1 - Math.max(0, z.wait) / 0.7);
      g.save(); g.translate(z.x, z.y); g.rotate(a); g.fillStyle = bad ? '#ff5a5f44' : '#ff8fb844'; g.fillRect(30, -z.r, z.on, z.r * 2); g.fillStyle = bad ? '#ff5a5f55' : '#ff8fb855'; g.fillRect(30, -w, z.on, w * 2); g.restore(); return;
    }
    if (z.k === 'load') { g.strokeStyle = '#0004'; g.lineWidth = 10; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); g.strokeStyle = '#a8e05a'; g.lineCap = 'round'; g.beginPath(); g.arc(z.x, z.y, z.r, this.t * 5, this.t * 5 + 1.8); g.stroke(); return; }
    // Before it falls: a ring that fills, red when it is meant for one's own side.
    if (waits || z.k === 'mails') { g.fillStyle = bad ? '#ff5a5f33' : `${c}2c`; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill(); g.strokeStyle = bad ? '#ff5a5f' : c; g.lineWidth = 5; g.setLineDash([18, 10]); g.stroke(); g.setLineDash([]); if (z.k !== 'mails') return; }
    if (z.k === 'mails') { for (let i = 0; i < 4; i++) { const q = (this.t * 1.7 + i * 0.31) % 1, a = chance(z.id, Math.floor(this.t * 1.7 + i * 0.31), i) * TAU, d = Math.sqrt(chance(z.id, i, Math.floor(this.t * 1.7 + i * 0.31))) * z.r; sign(g, 'fox0', z.x + Math.cos(a) * d, z.y + Math.sin(a) * d - (1 - q) * 260, 30); } return; }
    if (z.k === 'elephant2' || z.k === 'croc2') return;
    const fade = Math.min(1, z.t * 3);
    g.save(); g.globalAlpha = fade;
    if (z.k === 'swarm') { g.strokeStyle = `${c}99`; g.lineWidth = 4; g.setLineDash([6, 12]); g.lineDashOffset = -this.t * 50; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); g.restore(); return; }
    // A puddle with an uneven edge.
    g.beginPath();
    for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU, r = z.r * (0.93 + 0.07 * Math.sin(a * 5 + z.id) + 0.02 * Math.sin(this.t * 3 + a * 7)); if (i) g.lineTo(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r); else g.moveTo(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r); }
    g.fillStyle = `${{ ink: '#4a2a80', whirl: '#3a2a80', ice: '#bfe8ff', resin: '#d9822b', spa: '#5fc4e0' }[z.k] ?? c}${z.k === 'ice' ? '88' : 'aa'}`; g.fill();
    g.strokeStyle = bad ? '#ff5a5f' : c; g.lineWidth = 5; g.stroke();
    if (z.k === 'whirl') { g.strokeStyle = '#c8a2ffcc'; g.lineWidth = 7; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i < 16; i++) { const r = z.r * 0.92 * (i / 15), a = this.t * 5 + (k / 3) * TAU - i * 0.26; if (i) g.lineTo(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r); else g.moveTo(z.x, z.y); } g.stroke(); } }
    else for (let i = 0; i < 7; i++) {
      const a = chance(z.id, i) * TAU, d = Math.sqrt(chance(z.id, i, 1)) * z.r * 0.85, x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d, q = (this.t * 0.7 + chance(z.id, i, 2)) % 1;
      if (z.k === 'ice') { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y - 6); g.moveTo(x, y + 6); g.lineTo(x + 3, y - 12); g.stroke(); }
      else if (z.k === 'spa') { g.fillStyle = `rgba(255,255,255,${0.7 * (1 - q)})`; g.beginPath(); g.arc(x, y - q * 46, 5 + q * 9, 0, TAU); g.fill(); }
      else { g.fillStyle = z.k === 'resin' ? '#ffd9a0' : '#8a62d0'; g.beginPath(); g.arc(x, y, 3 + 7 * Math.sin(q * Math.PI), 0, TAU); g.fill(); }
    }
    g.restore();
  }

  // ---- what stands ----------------------------------------------------------------------------------------
  private tower(sim: Sim, u: Unit): void {
    const { g } = this, off = sim.s.reboot[u.team as Team] > 0;
    g.imageSmoothingEnabled = true;
    if (!sim.bare(u)) g.globalAlpha = 1;
    g.drawImage(this.towers[this.side(u.team)], u.x - 52, u.y - 118, 104, 150);
    if (off) { g.fillStyle = '#0f3b4acc'; g.fillRect(u.x - 40, u.y - 86, 80, 78); this.spin(u.x, u.y - 50, 20); }
    else {
      // Fire on top.
      for (let i = 0; i < 6; i++) { const h = 12 + 10 * Math.sin(this.t * 9 + i * 2.1 + u.id) + 6 * Math.sin(this.t * 17 + i), x = u.x - 34 + i * 13; g.fillStyle = SIDE[this.side(u.team)].main; g.fillRect(x - 5, u.y - 104 - h, 11, h + 4); g.fillStyle = SIDE[this.side(u.team)].lit; g.fillRect(x - 2, u.y - 104 - h * 0.5, 5, h * 0.5 + 4); }
      const o = sim.unit(u.target);
      if (o && !o.dead && (o.seen[this.us] || u.team === this.us) && u.shot < 1.6) { g.strokeStyle = SIDE[this.side(u.team)].lit; g.globalAlpha = o.id === this.me ? 0.9 : 0.35; g.lineWidth = o.id === this.me ? 4 : 2; g.beginPath(); g.moveTo(u.x, u.y - 100); g.lineTo(o.x, o.y - 16); g.stroke(); g.globalAlpha = 1; }
    }
  }
  private spin(x: number, y: number, r: number): void { const { g } = this; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.fillStyle = '#fff'; g.globalAlpha = (((i / 8 - this.t * 1.1) % 1) + 1) % 1; g.fillRect(x + Math.cos(a) * r - 3, y + Math.sin(a) * r - 3, 7, 7); } g.globalAlpha = 1; }
  private core(sim: Sim, u: Unit): void {
    const { g } = this, t = u.team as Team, { s } = sim, x = u.x - 100, y = u.y - 134, sx = x + SCREEN.x, sy = y + SCREEN.y, k = SIDE[this.side(t)], open = s.open[t];
    g.imageSmoothingEnabled = true;
    g.drawImage(this.cores[this.side(t)], x, y, 200, 230);
    g.fillStyle = open ? '#1746b8' : k.deep; g.fillRect(sx, sy, SCREEN.w, SCREEN.h);
    if (s.reboot[t] > 0) this.spin(sx + 58, sy + 39, 22);
    else if (open) { words(g, ':(', sx + 30, sy + 26, 34, '#fff'); g.fillStyle = '#fff9'; g.fillRect(sx + 12, sy + 52, 90, 5); g.fillRect(sx + 12, sy + 62, 60, 5); }
    else {
      // A face that gets worse.
      const hp = u.hp / u.max, blink = Math.sin(this.t * 0.9 + t) > 0.97 || (u.hit < 0.15);
      g.fillStyle = k.lit;
      if (blink) { g.fillRect(sx + 28, sy + 30, 16, 5); g.fillRect(sx + 72, sy + 30, 16, 5); } else { g.fillRect(sx + 30, sy + 20, 12, 20); g.fillRect(sx + 74, sy + 20, 12, 20); }
      g.fillRect(sx + 40, sy + 54, 36, 6);
      if (hp > 0.5) { g.fillRect(sx + 34, sy + 48, 6, 8); g.fillRect(sx + 76, sy + 48, 6, 8); } else { g.fillRect(sx + 34, sy + 58, 6, 8); g.fillRect(sx + 76, sy + 58, 6, 8); }
      g.fillStyle = '#ffffff12'; for (let i = 0; i < 5; i++) g.fillRect(sx, sy + ((i * 18 + this.t * 14) % SCREEN.h), SCREEN.w, 4);
      if (!s.plugs[t].includes(false)) { // Nothing can happen to it as long as all three plugs are in.
        g.strokeStyle = `${k.lit}${this.n % 40 < 20 ? '66' : '55'}`; g.lineWidth = 5; g.beginPath(); g.ellipse(u.x, u.y - 10, 128, 124, 0, 0, TAU); g.stroke();
      }
    }
    if (open && t !== this.us) { g.strokeStyle = '#ffd447'; g.lineWidth = 6; g.setLineDash([18, 12]); g.lineDashOffset = -this.t * 40; g.beginPath(); g.arc(u.x, u.y, PULL.core, 0, TAU); g.stroke(); g.setLineDash([]); }
  }
  private shadow(x: number, y: number, r: number): void { const { g } = this; g.fillStyle = '#1a0b2455'; g.beginPath(); g.ellipse(x, y + 1, r, r * 0.42, 0, 0, TAU); g.fill(); }
  private mob(u: Unit, x: number, y: number): void {
    const { g } = this, far = u.kind === 'far', f = this.pose.has(u.id) || u.shot < 0.16 ? 2 : u.walk ? Math.floor(this.t * 7 + u.id) % 2 : 0, z = u.home === 1 ? 1.65 : 1.35;
    this.shadow(x, y, 20 * (z / 1.35));
    g.imageSmoothingEnabled = false;
    g.save(); g.translate(x, y + 3 - (f === 1 ? 2 : 0));
    if (Math.cos(u.look) < 0) g.scale(-1, 1);
    if (u.marks.stun) g.rotate(Math.sin(this.t * 30) * 0.08);
    g.drawImage(this.mobs[this.side(u.team)][+far][+(u.home === 1)][f], -20 * z, -40 * z, 42 * z, 42 * z);
    g.restore();
    if (u.marks.stun) this.stars(x, y - 48);
  }
  private wild(u: Unit, x: number, y: number): void {
    const { g } = this, boss = u.kind === 'boss', f = u.shot < 0.22 ? 2 : u.walk || boss ? Math.floor(this.t * (boss ? 2.5 : 6) + u.id) % 2 : 0;
    g.imageSmoothingEnabled = false;
    if (boss) {
      this.shadow(x, y + 24, 100);
      g.drawImage(this.boss[f], x - 105, y - 162 - (f === 1 ? 3 : 0), 210, 200);
      return;
    }
    this.shadow(x, y, 30);
    g.save(); g.translate(x, y + 4 - (f === 1 ? 2 : 0)); if (Math.cos(u.look) < 0) g.scale(-1, 1); if (u.marks.stun) g.rotate(Math.sin(this.t * 30) * 0.08);
    g.drawImage(this.wilds[u.kind as 'cookie'][f], -39, -76, 78, 78); g.restore();
    if (u.marks.stun) this.stars(x, y - 84);
  }
  private stars(x: number, y: number): void { const { g } = this; for (let i = 0; i < 3; i++) { const a = this.t * 5 + (i / 3) * TAU; g.fillStyle = i % 2 ? '#fff3b0' : '#ffd447'; g.fillRect(Math.round(x + Math.cos(a) * 17) - 3, Math.round(y + Math.sin(a) * 6) - 3, 7, 7); } }
  /** One picture of the sheet with its feet at 0, 0. Left is right in a mirror. */
  private body(who: HeroId, dir: number, step: number, z: number): void {
    const { g } = this;
    g.save(); if (dir === 2) g.scale(-1, 1);
    g.drawImage(this.sheet, ([0, 1, 1, 2][dir] * 4 + step) * SHEET.w, ALL.indexOf(who) * SHEET.h, SHEET.w, SHEET.h, -SHEET.ax * z, -SHEET.ay * z, SHEET.w * z, SHEET.h * z);
    g.restore();
  }
  private hero(sim: Sim, u: Unit, x: number, y: number): void {
    const { g } = this, p = u.hero ?? sim.unit(u.target)?.hero;
    if (!p) return;
    const mine = u.id === this.me, k = SIDE[this.side(u.team)], c = Math.cos(u.look), n = Math.sin(u.look), dir = Math.abs(c) > 0.66 ? (c > 0 ? 1 : 2) : n > 0 ? 0 : 3, m = u.marks, dash = p.dash && u.hero ? p.dash.k : '';
    if (dash === 'dig') { for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#8a5a38' : '#b87a4a'; const a = chance(this.n >> 2, i) * TAU; g.fillRect(x + Math.cos(a) * 20 - 7, y + Math.sin(a) * 9 - 10, 15, 12); } return; }
    this.shadow(x, y, 23);
    // Whose side, on the floor under the feet.
    g.strokeStyle = mine ? PAPER : k.main; g.lineWidth = mine ? 5 : 4; g.beginPath(); g.ellipse(x, y + 1, 28, 13, 0, 0, TAU); g.stroke();
    if (mine) { g.strokeStyle = k.main; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 1, 33, 16, 0, 0, TAU); g.stroke(); }
    if (m.guard) { g.fillStyle = '#a8e05a33'; g.strokeStyle = '#a8e05a'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - 22, 36, 42, 0, 0, TAU); g.fill(); g.stroke(); }
    const flash = this.glow.get(u.id);
    if (flash) { g.fillStyle = `rgba(255,232,150,${flash * 0.6})`; g.fillRect(x - 26, y - 150, 52, 154); }
    if (p.recall > 0 && u.hero) { const q = 1 - p.recall / RECALL; g.strokeStyle = '#7cc4ff'; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y, 46, 22, 0, -TAU / 4, -TAU / 4 + TAU * q); g.stroke(); g.fillStyle = `rgba(124,196,255,${0.12 + q * 0.25})`; g.fillRect(x - 38, y - 60 - q * 110, 76, 62 + q * 110); }
    const step = this.pose.has(u.id) ? 3 : u.walk && !p.recall ? [1, 0, 2, 0][Math.floor((this.t * 8.5 + u.id) % 4)] : 0;
    g.save(); g.translate(x, y + 3); g.imageSmoothingEnabled = false;
    if (m.hide) g.globalAlpha = 0.4;
    if (u.kind === 'decoy') g.globalAlpha = u.team === this.us ? 0.6 : 1;
    if (dash === 'fly') g.translate(0, -26); else if (dash === 'hop') g.translate(0, -26 * Math.sin(Math.min(1, p.dash!.t / 0.28) * Math.PI));
    if (dash === 'slide') { g.translate(0, -16); g.rotate(this.t * 26); g.translate(0, 26); }
    if (m.stun) g.rotate(Math.sin(this.t * 26) * 0.07);
    if (this.boost(u)) { g.globalAlpha *= 0.35; g.translate(-c * 15, -n * 15); this.body(p.who, dir, step, 1.24); g.translate(c * 15, n * 15); g.globalAlpha = m.hide ? 0.4 : 1; }
    if (u.hit < 0.09) g.filter = 'brightness(1.8)';
    this.body(p.who, dir, step, 1.24);
    g.filter = 'none';
    g.restore();
    if (m.shield) { g.strokeStyle = '#ffd447'; g.fillStyle = '#ffd44722'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - 24, 34, 40, 0, 0, TAU); g.fill(); g.stroke(); }
    if (m.shell) { g.strokeStyle = '#a8e05a88'; g.lineWidth = 4; g.setLineDash([12, 10]); g.beginPath(); g.arc(x, y, 280, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (m.stand && this.n % 5 === 0) this.spill(x, y - 40, 1, ['#ff8fb8'], 40, 6);
    if (m.slow) { g.fillStyle = '#9adfff'; for (let i = 0; i < 3; i++) g.fillRect(x - 18 + i * 14, y - 4 + ((this.t * 40 + i * 9) % 12), 6, 6); }
    if (m.stun) this.stars(x, y - 76);
  }
  private boost(u: Unit): boolean { return !still && (!!u.marks.haste || !!u.hero?.dash); }
  private post(x: number, y: number, a: number, i: number): void { const { g } = this, h = 56 * a; g.fillStyle = INK; g.fillRect(x - 19, y - h - 4, 38, h + 16); g.fillStyle = i % 2 ? '#7cc4ff' : '#4a9be8'; g.fillRect(x - 16, y - h - 1, 32, 14); g.fillStyle = i % 2 ? '#3f79b8' : '#2f629c'; g.fillRect(x - 16, y - h + 13, 32, h - 4); g.fillStyle = '#fff6'; g.fillRect(x - 12, y - h + 2, 10, 4); }
  /** One's own traps are plain to see, those of the others only when one looks closely. */
  private mail(z: Zone): void { const { g } = this; if (z.team !== this.us && z.wait <= 0) g.globalAlpha = 0.28; this.shadow(z.x, z.y + 6, 18); sign(g, 'fox0', z.x, z.y - 8 - Math.abs(Math.sin(this.t * 3 + z.id)) * 4, 36); g.globalAlpha = 1; }
  /** Small squirrels that glide round whoever they look after, each turned the way it goes. */
  private swarm(z: Zone): void {
    const { g } = this;
    for (let i = 0; i < 12; i++) {
      const a = this.t * (2 + chance(i, 1)) + i * 2.4, r = z.r * (0.25 + 0.7 * chance(i, 2));
      g.save(); g.translate(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.8 - 26); if (Math.sin(a) > 0) g.scale(-1, 1);
      paint(g, [[INK, -7, -4, 14, 7], [INK, -11, -7, 6, 8], [INK, 3, -7, 7, 7], ['#8a4520', -10, -6, 4, 6], ['#c9733a', -6, -3, 12, 3], ['#fff0d8', -5, 0, 10, 2], ['#c9733a', 4, -6, 5, 5], ['#fff0d8', 7, -3, 2, 2]]);
      g.restore();
    }
  }
  /** Rows of folded text, high as one's chest. */
  private tuft(x: number, y: number, n: number, inside: boolean): void {
    const { g } = this;
    if (inside) g.globalAlpha = 0.55;
    for (let q = -FOLD.w + 2, i = 0; q < FOLD.w - 8; i++) { const w = 14 + chance(n, i) * 22, h = 22 + chance(n, i, 1) * 12, lean = Math.sin(this.t * 1.6 + n + i) * 2, e = Math.min(w, FOLD.w - q - 2); g.fillStyle = '#3f2a6b'; g.fillRect(x + q + lean, y - h, e, h); g.fillStyle = i % 3 ? '#9a6ad8' : '#7d50bd'; g.fillRect(x + q + lean, y - h, e, h - 7); g.fillStyle = '#c8a2ff'; g.fillRect(x + q + lean + 3, y - h + 4, Math.max(2, e - 8), 4); g.fillRect(x + q + lean + 3, y - h + 12, Math.max(2, e * 0.5), 4); q += w + 2; }
    g.globalAlpha = 1;
  }

  // ---- in the air --------------------------------------------------------------------------------------------
  private air(sim: Sim, mix: number, seen: (x: number, y: number, more?: number) => boolean): void {
    const { g } = this, { s } = sim;
    for (const q of this.slashes) {
      const u = sim.unit(q.id); if (!u) continue;
      const a = q.a - 0.9 + (1 - q.t / 0.16) * 1.8; g.strokeStyle = q.color; g.lineWidth = 10; g.lineCap = 'round'; g.globalAlpha = 0.85; g.beginPath(); g.arc(u.x, u.y - 20, q.r, a - 0.7, a + 0.2); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1;
    }
    for (const b of s.shots) {
      const x = b.px + (b.x - b.px) * mix, y = b.py + (b.y - b.py) * mix - (b.to ? 8 : 18), o = b.to ? sim.unit(b.to) : null;
      if (!seen(x, y)) continue;
      const a = o ? Math.atan2(o.y - 28 - y, o.x - x) : Math.atan2(b.vy, b.vx), c = SIDE[this.side(b.team)];
      if (b.k === 'tower' || b.k === 'core') { g.fillStyle = `${c.main}66`; g.beginPath(); g.arc(x, y, 19, 0, TAU); g.fill(); g.fillStyle = c.main; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); g.fillStyle = '#fff3d0'; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); if (this.n % 2) this.bits.push({ x, y: y + 20, z: 20, vx: 0, vy: 0, vz: 20, t: 0.25, size: 7, color: c.lit }); continue; }
      if (b.k === 'arms') { const u = sim.unit(b.by)!; g.strokeStyle = '#7a4fc0'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(u.x, u.y - 24); g.quadraticCurveTo((u.x + x) / 2 + Math.sin(b.id) * 40, (u.y + y) / 2 - 30, x, y); g.stroke(); g.strokeStyle = '#c8a2ff'; g.lineWidth = 5; g.stroke(); continue; }
      g.save(); g.translate(x, y);
      if (b.k === 'near' || b.k === 'far' || b.k === 'video') { g.fillStyle = INK; g.fillRect(-7, -7, 14, 14); g.fillStyle = b.team === 2 ? '#ff3d4d' : c.lit; g.fillRect(-5, -5, 10, 10); g.fillStyle = b.team === 2 ? '#fff' : c.main; g.fillRect(-2, -3, 4, 6); }
      else if (b.k === 'penguin' || b.k === 'close') { const z = b.k === 'close' ? 20 : 11; g.rotate(this.t * 14); g.fillStyle = INK; g.fillRect(-z - 2, -z - 2, z * 2 + 4, z * 2 + 4); g.fillStyle = '#ff5a5f'; g.fillRect(-z, -z, z * 2, z * 2); g.strokeStyle = '#fff'; g.lineWidth = z * 0.36; g.beginPath(); g.moveTo(-z * 0.5, -z * 0.5); g.lineTo(z * 0.5, z * 0.5); g.moveTo(z * 0.5, -z * 0.5); g.lineTo(-z * 0.5, z * 0.5); g.stroke(); }
      else if (b.k === 'flamingo') { g.rotate(a + Math.PI / 2); g.fillStyle = INK; g.fillRect(-10, -9, 20, 14); g.fillStyle = '#ff8fb8'; g.fillRect(-8, -7, 7, 8); g.fillRect(1, -7, 7, 8); g.fillRect(-6, -2, 12, 6); g.fillRect(-3, 3, 6, 5); }
      else if (b.k === 'fox') { g.rotate(a); sign(g, 'fox0', 0, 0, 22); }
      else if (b.k === 'octopus') { g.rotate(a + Math.PI / 4 + Math.PI / 2); g.fillStyle = INK; g.beginPath(); g.moveTo(-12, -12); g.lineTo(13, -3); g.lineTo(-3, 13); g.fill(); g.fillStyle = '#c8a2ff'; g.beginPath(); g.moveTo(-8, -8); g.lineTo(8, -2); g.lineTo(-2, 8); g.fill(); }
      else if (b.k === 'squirrel') { g.rotate(this.t * 12); paint(g, [[INK, -7, -8, 14, 9], [INK, -5, 0, 10, 8], ['#6b3a1a', -5, -6, 10, 5], ['#e0a04a', -4, 0, 8, 4], ['#e0a04a', -2, 4, 4, 2]]); }
      else { g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); g.fillStyle = '#ffa63d'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.fillStyle = '#6fae3a'; g.fillRect(-2, -10, 6, 4); }
      g.restore();
    }
    for (const q of this.beams) { g.save(); g.translate(q.x, q.y - 14); g.rotate(q.a); const w = 52 * (q.t / 0.35); g.fillStyle = '#ff8fb8'; g.fillRect(20, -w, q.len, w * 2); g.fillStyle = '#fff'; g.fillRect(20, -w * 0.45, q.len, w * 0.9); g.restore(); }
    for (const q of this.rings) { const v = 1 - q.t / q.of, r = q.r * (0.35 + 0.65 * Math.sqrt(v)); g.globalAlpha = 1 - v; if (q.fill) { g.fillStyle = `${q.color.slice(0, 7)}44`; g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.fill(); } g.strokeStyle = q.color; g.lineWidth = 7 * (1 - v) + 1; g.beginPath(); g.arc(q.x, q.y, r, 0, TAU); g.stroke(); }
    for (const b of this.bits) { g.globalAlpha = Math.min(1, b.t * 4); g.fillStyle = b.color; g.fillRect(b.x - b.size / 2, b.y - b.z - b.size / 2, b.size, b.size); }
    g.globalAlpha = 1;
  }
  /** What nobody on one's own side can see lies in the dusk. */
  private mist(sim: Sim, x0: number, y0: number, x1: number, y1: number): void {
    const [c, m] = this.fog;
    if (this.n % 4 === 1) {
      m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, c.width, c.height); m.fillStyle = '#1a0b2494'; m.fillRect(0, 0, c.width, c.height);
      m.globalCompositeOperation = 'destination-out';
      for (const u of sim.s.units) if (u.team === this.us && !u.dead && u.kind !== 'decoy') { const r = ((isHero(u) ? SIGHT.hero : isMob(u) ? SIGHT.mob : SIGHT.tower) + 40) / 16; m.drawImage(this.hole, u.x / 16 - r, u.y / 16 - r, r * 2, r * 2); }
    }
    const { g } = this;
    const a = Math.max(0, x0), b = Math.max(0, y0), w = Math.min(W, x1) - a, h = Math.min(H, y1) - b;
    g.imageSmoothingEnabled = true;
    g.drawImage(c, a / 16, b / 16, w / 16, h / 16, a, b, w, h);
  }
  private aim(sim: Sim, me: Unit, [x, y]: [number, number], q: Aiming): void {
    const { g } = this, k = sim.skill(me.hero!, q.slot), a = Math.atan2(q.ay, q.ax), far = Math.min(1, hyp(q.ax, q.ay)) * k.range;
    g.strokeStyle = '#ffffff77'; g.lineWidth = 3; g.setLineDash([14, 10]); g.beginPath(); g.arc(x, y, k.aim === 'way' ? Math.min(k.range + (k.r > 60 ? k.r : 0), 900) : k.range, 0, TAU); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffd44744'; g.strokeStyle = '#ffd447'; g.lineWidth = 4;
    if (k.aim === 'way') {
      g.save(); g.translate(x, y); g.rotate(a);
      const wide = k.r > 90 || (k.r > 60 && k.range < 200);
      g.beginPath(); if (wide) g.arc(k.range, 0, k.r, 0, TAU); else g.rect(20, -Math.max(22, k.r), k.range, Math.max(22, k.r) * 2);
      g.fill(); g.stroke(); g.restore();
    } else { const r = Math.max(40, k.aim === 'mate' ? 40 : k.r); g.beginPath(); g.arc(x + (k.aim === 'self' ? 0 : Math.cos(a) * far), y + (k.aim === 'self' ? 0 : Math.sin(a) * far), r, 0, TAU); g.fill(); g.stroke(); }
  }
  /** Health over the heads, in one go so that nobody stands before it. */
  private bars(sim: Sim, at: (u: Unit) => [number, number], seen: (x: number, y: number, more?: number) => boolean): void {
    const { g } = this, { s } = sim;
    const bar = (x: number, y: number, w: number, h: number, v: number, c: string, shield = 0) => { x = Math.round(x); y = Math.round(y); g.fillStyle = INK; g.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4); g.fillStyle = '#4a3352'; g.fillRect(x - w / 2, y, w, h); g.fillStyle = c; g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, v)), h); g.fillStyle = '#fff4'; g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, v)), Math.max(1, h * 0.3)); if (shield) { g.fillStyle = PAPER; g.fillRect(x - w / 2, y - 1, w * Math.min(1, shield), Math.max(2, h * 0.35)); } };
    for (const u of s.units) {
      if (u.dead || !u.seen[this.us]) continue;
      const [x, y] = at(u); if (!seen(x, y, 150)) continue;
      const v = u.hp / u.max, c = SIDE[this.side(u.team)];
      if (isMob(u)) { if (v < 1) bar(x, y - (u.home === 1 ? 74 : 60), 34, 5, v, c.main); }
      else if (u.kind === 'tower') { bar(x, y - 146, 92, 9, v, sim.bare(u) ? c.main : '#8d7a96'); }
      else if (u.kind === 'core') { if (!s.open[u.team as Team]) bar(x, y - 152, 150, 11, v, sim.bare(u) ? c.main : '#8d7a96'); }
      else if (u.kind === 'boss') { bar(x, y - 186, 170, 12, v, '#5fe0d0'); words(g, T.boss, x, y - 204, 17, '#d6fff8', INK); }
      else if (isWild(u)) { if (v < 1) bar(x, y - 90, 48, 6, v, c.main); }
      else {
        const p = u.hero ?? sim.unit(u.target)?.hero; if (!p) continue;
        const top = y - 86, color = u.id === this.me ? '#a8e05a' : c.main;
        bar(x + 9, top, 60, 9, v, color, (u.marks.shield?.[0] ?? 0) / u.max);
        for (let q = 250; q < u.max; q += 250) { g.fillStyle = `${INK}88`; g.fillRect(x + 9 - 30 + (q / u.max) * 60, top, 1.5, 6); }
        g.fillStyle = INK; g.fillRect(x - 41, top - 6, 21, 21); g.fillStyle = c.dark; g.fillRect(x - 39, top - 4, 17, 17); words(g, `${p.level}`, x - 30.500, top + 5.500, 14, '#fff');
        if (u.id === this.me || this.names.has(u.id)) words(g, this.names.get(u.id) ?? T.you, x, top - 17, 15, u.id === this.me ? '#ffd447' : '#fff', INK, 'center', 4);
        if (p.pull > 0 && u.hero) { bar(x, top - 32, 84, 12, p.pull / PULL.secs, '#ffd447'); }
      }
    }
  }

  // ---- the small map -------------------------------------------------------------------------------------------
  private still(): HTMLCanvasElement {
    const z = 1 / 8, [c, g] = canvas(W * z, H * z);
    g.scale(z, z);
    const v = g.createLinearGradient(0, H, W, 0); v.addColorStop(0, '#3d3b70'); v.addColorStop(0.5, '#593a58'); v.addColorStop(1, '#7a4040');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.fillStyle = '#8a7a9444'; g.fillRect(BELT.x - BELT.half, BELT.top, BELT.half * 2, BELT.end - BELT.top);
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = 105; g.strokeStyle = '#a58aa0';
    for (const l of LANES) { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    g.fillStyle = '#2b1a30'; for (const [x, y, w, d] of WALLS) g.fillRect(x * CELL, y * CELL, w * CELL, d * CELL);
    g.fillStyle = '#9a6ad8'; for (const [x, y] of FOLDS) g.fillRect(x - FOLD.w, y - FOLD.h, FOLD.w * 2, FOLD.h * 2);
    return c;
  }
  map(sim: Sim, el: HTMLCanvasElement): void {
    const g = el.getContext('2d')!, z = el.width / W, { s } = sim;
    this.chart ??= this.still();
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    g.drawImage(this.chart, 0, 0, el.width, el.height); g.drawImage(this.fog[0], 0, 0, el.width, el.height);
    g.setTransform(z, 0, 0, z, 0, 0);
    const u1 = 1 / z;
    const box = (x: number, y: number, r: number, c: string) => { g.fillStyle = INK; g.fillRect(x - r - 1.5 * u1, y - r - 1.5 * u1, (r + 1.5 * u1) * 2, (r + 1.5 * u1) * 2); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); };
    CAMPS.forEach(({ at: [x, y] }, i) => { if (!s.camps[i]) { g.fillStyle = '#8fc93a'; g.beginPath(); g.arc(x, y, 34, 0, TAU); g.fill(); } });
    { const [x, y] = BOSS.at[s.bossSide]; g.fillStyle = s.boss > 0 ? '#5fe0d055' : '#5fe0d0'; g.beginPath(); g.arc(x, y, s.boss > 0 ? 60 : 92, 0, TAU); g.fill(); }
    for (const t of [0, 1] as Team[]) { PLUGS[t].forEach(([x, y], l) => { g.fillStyle = s.plugs[t][l] ? '#ffd447' : '#0008'; g.fillRect(x - 24, y - 24, 48, 48); }); box(...CORES[t] as [number, number], 88, SIDE[this.side(t)].main); }
    for (const u of s.units) if (!u.dead && u.seen[this.us]) { if (u.kind === 'tower') box(u.x, u.y, 52, SIDE[this.side(u.team)].main); else if (isMob(u)) { g.fillStyle = SIDE[this.side(u.team)].lit; g.fillRect(u.x - 22, u.y - 22, 44, 44); } }
    for (const u of sim.heroes) if (!u.dead && u.seen[this.us] && u.id !== this.me) this.head(g, u.hero!.who, u.x, u.y, 118, SIDE[this.side(u.team)].main);
    const me = sim.unit(this.me)!; if (!me.dead) this.head(g, me.hero!.who, me.x, me.y, 132, PAPER);
    g.strokeStyle = '#ffffff88'; g.lineWidth = 1.5 * u1; g.strokeRect(this.cam.x - this.w / 2 / this.k, this.cam.y - this.h / 2 / this.k, this.w / this.k, this.h / this.k);
  }
  private head(g: Ctx, who: HeroId, x: number, y: number, r: number, c: string): void {
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#3a2a44'; g.fill(); g.clip(); g.imageSmoothingEnabled = true;
    const [sx, sy, s] = HEAD; g.drawImage(this.sheet, sx, ALL.indexOf(who) * SHEET.h + sy, s, s, x - r, y - r, r * 2, r * 2); g.restore();
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = 34; g.strokeStyle = c; g.stroke();
  }
}
/** The head in a field of the sheet. */
export const HEAD = [7, 15, 44] as const;
/** Somebody from the sheet, for the pages around the game. */
export function portrait(sheet: HTMLImageElement, who: HeroId, head = false): HTMLCanvasElement {
  const [c, g] = canvas(head ? HEAD[2] : SHEET.w, head ? HEAD[2] : SHEET.h);
  g.drawImage(sheet, head ? -HEAD[0] : 0, -ALL.indexOf(who) * SHEET.h - (head ? HEAD[1] : 0));
  return c;
}

