// Draws a round with the engine's 3D layer, from behind and above the team. It knows the rules only by looking at them.
import { FONT, fillWindow } from '../../../shared/engine';
import { Atlas, Blocks, Cards, Reliefs, Shapes, Stage, type Spot } from '../../../shared/engine/solid';
import { armPic, type ArmId } from '../../../shared/content/arms';
import { DOT, HAZE, INK, ROAD, SHEET, barArt, bossArt, canvas, cardArt, filmArt, foeArt, folk, gateArt, roadArt, wallArt, type Figure } from './art';
import { AHEAD, BAR, BOSS, CARD, FILM, FOES, FOUND, GATE, HALF, HEROES, WALL, type FoeKind, type GunId } from './data';
import type { Ev, Sim } from './sim';
import { T, heroName } from './words';

interface Shown { spot: Spot; w: number; h: number }
interface Bit { x: number; y: number; up: number; vx: number; vy: number; vu: number; t: number; size: number; color: string }
interface Line { x: number; y: number; up: number; text: string; color: string; t: number; big: number }
const CHUNK = 26, HOUSES = 40;
const SHOT: Record<GunId, [color: string, w: number, long: number]> = { pistol: ['#ffe14d', 0.09, 0.55], spread: ['#ffb04d', 0.1, 0.32], dart: ['#ff6b8a', 0.13, 0.6], loadBeam: ['#5df0ff', 0.12, 0.95], rocket: ['#ff7a3d', 0.26, 0.6] };
const DEAD: Record<FoeKind, string[]> = { popup: ['#3f7be0', '#eef2ff'], crumb: ['#a8672c', '#f0c98a'], cookie: ['#a8672c', '#f0c98a'], timer: ['#d43c2c', '#ffd9d2'], note: ['#5b6478', '#f7f8fb'], unread: ['#ff3b55', '#ffffff'] };
const mixed = (a: string, b: string, k: number): string => '#' + [1, 3, 5].map((i) => { const p = parseInt(a.slice(i, i + 2), 16), q = parseInt(b.slice(i, i + 2), 16); return Math.round(p + (q - p) * k).toString(16).padStart(2, '0'); }).join('');

export class View {
  readonly stage: Stage;
  private over: CanvasRenderingContext2D;
  private road: Shapes;
  private houses: Shapes;
  private pics = {} as Record<FoeKind, Shown[]>;
  private bossPics: Shown[];
  private film: Shown;
  private folk: Spot;
  private signs = new Map<string, Spot>();
  private people: Cards;
  private boards: Cards;
  private glass: Cards;
  private flat: Cards;
  private shades: Cards;
  private arms: Reliefs;
  private cubes: Blocks;
  private light: Blocks;
  private bits: Bit[] = [];
  private lines: Line[] = [];
  private rings: { x: number; y: number; r: number; t: number; color: string }[] = [];
  private struck = { lanes: [] as number[], t: 0 };
  private shake = 0;
  private camX = 0;
  private w = 1;
  private h = 1;
  private t = 0;
  private haze = 0;
  private dpr = 1;
  /** No shaking for those who asked their system for less movement. */
  private still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  constructor(el: HTMLCanvasElement, private top: HTMLCanvasElement, sheet: HTMLImageElement) {
    const stage = (this.stage = new Stage(el, undefined, 0));
    this.over = top.getContext('2d')!;
    stage.light({ sky: '#ffffff', ground: '#b9a4c4', soft: 2.3, sun: '#fff1d6', hard: 1.5, from: [-5, 12, 8], over: [0, 0], reach: 1 });
    const ground = new Atlas(784, 1560, false, 4), g = ground.add(roadArt());
    this.road = new Shapes(stage, ground, false, { lit: false });
    for (let z = 14; z > -70; z -= CHUNK) this.road.face([-HALF, 0, z], [HALF, 0, z], [HALF, 0, z - CHUNK], [-HALF, 0, z - CHUNK], [0, 1, 0], g);
    this.road.weld();
    this.houses = new Shapes(stage, null, false);
    this.build();

    const figures = new Atlas(1024, 2048, true, 2);
    const put = (f: Figure): Shown => ({ spot: figures.add(f.img), w: f.w, h: f.h });
    this.folk = figures.add(folk(sheet));
    for (const k of Object.keys(FOES) as FoeKind[]) this.pics[k] = foeArt(k).map(put);
    this.bossPics = bossArt().map(put);
    this.film = put(filmArt());
    this.people = new Cards(stage, figures, 460, 'stand');
    const signs = new Atlas(1536, 2048, false, 8);
    for (const h of [...HEROES, null]) this.signs.set(`card ${h}`, signs.add(cardArt(sheet, h)));
    for (const k of FOUND) this.signs.set(`wall ${k}`, signs.add(wallArt(k)));
    this.signs.set('bar', signs.add(barArt()));
    const paint = (name: string, w: number, h: number, fn: (g: CanvasRenderingContext2D) => void) => { const [c, q] = canvas(w, h); fn(q); this.signs.set(name, signs.add(c)); };
    paint('shade', 64, 64, (q) => { const r = q.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, '#0009'); r.addColorStop(1, '#0000'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); });
    paint('ring', 128, 128, (q) => { q.strokeStyle = '#fff'; q.lineWidth = 10; q.beginPath(); q.arc(64, 64, 56, 0, 7); q.stroke(); });
    paint('red', 64, 64, (q) => { q.fillStyle = '#ff2b2b'; q.fillRect(0, 0, 64, 64); q.fillStyle = '#ffffff'; q.fillRect(0, 0, 3, 64); q.fillRect(61, 0, 3, 64); });
    paint('line', 64, 64, (q) => { q.fillStyle = '#5dff8f'; q.fillRect(0, 0, 64, 64); });
    const see = new Atlas(340, 240, false, 8);
    this.signs.set('gate', see.add(gateArt()));
    this.boards = new Cards(stage, signs, 60, 'stand');
    this.glass = new Cards(stage, see, 10, 'stand', false, false, 0, { hide: false });
    this.flat = new Cards(stage, signs, 80, 'lie');
    this.shades = new Cards(stage, signs, 460, 'lie');
    this.arms = new Reliefs(stage, (k) => armPic(k as ArmId).img, 20);
    this.arms.fire(null);
    this.cubes = new Blocks(stage, 1100, false);
    this.light = new Blocks(stage, 40, false, 1, { fading: true });
  }
  /** The page to both sides: blocks with lit windows, the same again every HOUSES units. */
  private build(): void {
    const s = this.houses;
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const rows: [number, number, number, number, string, boolean[]][] = [];
    for (const side of [-1, 1]) for (let z = 0; z < HOUSES; z += 5) rows.push([side, z, 0.6 + rnd() * 3.2, 3.2 + rnd() * 1.4, rnd() < 0.5 ? ROAD.top : ROAD.face, [0, 1, 2, 3].map(() => rnd() < 0.55)]);
    for (let n = 0; n < 3; n++) for (const [side, off, h, d, c, lit] of rows) {
      const z = 20 - n * HOUSES - off, x = side < 0 ? -HALF - 7.6 : HALF + 1.2;
      s.box(x, -2, z - d, 6.4, h + 2, d, c, c, null, c, ROAD.rim);
      lit.forEach((on, i) => { if (on) s.box(x + 0.5 + i * 1.4, h - 0.9, z, 0.7, 0.4, 0.02, ROAD.lit, null, null, null, null); });
    }
    for (const x of [-HALF - 0.5, HALF]) for (let n = 0; n < 3; n++) { s.box(x, 0, 20 - (n + 1) * HOUSES, 0.5, 0.9, HOUSES, ROAD.top, ROAD.top, null, ROAD.top, ROAD.rim); }
    s.face([-60, -2, 20], [60, -2, 20], [60, -2, -110], [-60, -2, -110], [0, 1, 0], ROAD.face);
    s.weld();
  }

  fit(): void {
    this.w = innerWidth; this.h = innerHeight;
    this.stage.resize(this.w, this.h);
    this.dpr = fillWindow(this.top);
  }
  reset(): void { this.bits = []; this.lines = []; this.rings = []; this.struck.t = 0; this.shake = 0; this.camX = 0; this.haze = 0; }
  private look(): void {
    const tall = this.w < this.h * 0.8, k = this.still ? 0 : this.shake, jx = Math.sin(this.t * 71) * k * 0.22, jy = Math.cos(this.t * 57) * k * 0.16;
    const low = !tall && this.h < 480;
    this.stage.look(tall ? { x: this.camX * 0.3 + jx, y: 9.8 + jy, z: 10.6, yaw: 0, pitch: -0.5, fov: Math.min(84, 66 + Math.max(0, this.h / this.w - 2.1) * 14) } : { x: this.camX * 0.45 + jx, y: 6.9 + jy, z: low ? 8 : 7.9, yaw: 0, pitch: low ? -0.56 : -0.43, fov: 56 });
  }
  /** Where a place on the road is in the window. */
  spot(x: number, ahead: number, up = 0): [number, number] | null { return this.stage.spot(x, up, -ahead); }
  /** Which place across the road lies under a point of the window, at the feet of the team. */
  across(px: number): number { const a = this.spot(-1, 0), b = this.spot(1, 0); return a && b ? -1 + (2 * (px - a[0])) / (b[0] - a[0]) : 0; }

  // ---- what happened ------------------------------------------------------------------
  private burst(x: number, y: number, up: number, colors: string[], n: number, force = 1): void {
    for (; n > 0 && this.bits.length < 420; n--) this.bits.push({ x, y, up, vx: (Math.random() - 0.5) * 6 * force, vy: (Math.random() - 0.3) * 5 * force, vu: 2 + Math.random() * 5 * force, t: 0.45 + Math.random() * 0.4, size: 0.09 + Math.random() * 0.13, color: colors[n % colors.length] });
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
      else if (e.e === 'gun') { this.say(e.x, e.y, 3.2, `${T.guns[e.gun]} · ${T.level(s.guns)}`, '#ffe14d', 1.4); this.burst(e.x, e.y, 1.4, ['#ffd447', '#7a3fc0', '#fff3c4'], 30, 1.6); this.shake = 0.4; }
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
    const { s } = sim, { people, boards, glass, flat, shades, arms, cubes, light, signs } = this;
    this.t += dt;
    const at = s.was + (s.at - s.was) * (s.phase === 'run' ? mix : 1), me = s.team[0];
    this.camX += (me.ox + (me.x - me.ox) * mix - this.camX) * Math.min(1, dt * 7);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.look();
    const goal = s.boss ? HAZE.length - 1 : s.part;
    this.haze += Math.max(-dt * 0.5, Math.min(dt * 0.5, goal - this.haze));
    const n = Math.floor(this.haze), sky = mixed(HAZE[n], HAZE[Math.min(HAZE.length - 1, n + 1)], this.haze - n);
    this.stage.air(sky, [sky, 25, 60]);
    this.road.at(0, 0, at % CHUNK);
    this.houses.at(0, 0, at % HOUSES);
    for (const c of [people, boards, glass, flat, shades, arms, cubes, light]) c.begin();
    const z = (y: number) => at - y;
    const shade = (x: number, y: number, w: number) => shades.put({ x, y: 0.03, z: z(y), w: w * 1.25, h: w * 0.7, spot: signs.get('shade')! });
    const g = this.over;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';

    // What stands on the road, the farthest first, for the numbers on top.
    for (let i = s.things.length - 1; i >= 0; i--) {
      const t = s.things[i], far = t.y - at;
      if (far > AHEAD + 22 || far < -7 || t.is === 'crowd') continue;
      if ((t.is === 'card' || t.is === 'wall') && !t.done) {
        const wall = t.is === 'wall', w = wall ? WALL.w : CARD.w, h = wall ? 2.7 : 1.9;
        boards.put({ x: t.x, y: 0, z: z(t.y), w, h, spot: signs.get(wall ? `wall ${t.gun}` : `card ${t.hero}`)!, flash: t.hit > 0 ? 0.35 : 0 });
        cubes.put(t.x, h / 2, z(t.y) - 0.2, w, h, 0.3, wall ? '#8a6d12' : t.hero ? '#2a5bb0' : '#157347');
        shade(t.x, t.y, w);
        this.number(String(Math.max(1, Math.ceil(t.hp))), wall ? t.x : t.x + 0.58, t.y - at, wall ? 1.83 : 0.53, wall ? 0.92 : 0.66, wall ? INK : '#fff', wall ? '' : `${T.follow} `);
        if (wall) { light.put(t.x - (w * 0.86 * (1 - t.hp / t.max)) / 2, 1.42, z(t.y) + 0.04, w * 0.86 * (t.hp / t.max), 0.14, 0.04, '#e8483f'); }
      } else if (t.is === 'gate' && far > -0.5) {
        glass.put({ x: t.x, y: 0, z: z(t.y), w: GATE.w, h: 2, spot: signs.get('gate')! });
        for (const d of [-1, 1]) cubes.put(t.x + (d * GATE.w) / 2, 1.05, z(t.y), 0.16, 2.1, 0.16, '#e9fbff');
      } else if (t.is === 'bar') flat.put({ x: (t.from + t.to) / 2, y: 0.05, z: z(t.y), w: t.to - t.from, h: BAR.deep, spot: signs.get('bar')! });
      else if (t.is === 'film') { people.put({ x: t.x, y: 0, z: z(t.y), w: this.film.w, h: this.film.h, spot: this.film.spot }); shade(t.x, t.y, FILM.w); flat.put({ x: 0, y: 0.04, z: z(t.y), w: HALF * 2, h: 0.14, spot: signs.get('red')! }); }
    }
    for (const f of s.foes) {
      const pics = this.pics[f.kind], p = pics[f.ice > 0 ? 0 : 1 + (Math.floor(this.t * 6 + f.id) % 2)], x = f.ox + (f.x - f.ox) * mix, y = f.oy + (f.y - f.oy) * mix;
      if (y - at > 60) continue;
      people.put({ x, y: f.kind === 'note' ? 0.35 + Math.sin(this.t * 7 + f.id) * 0.12 : 0, z: z(y), w: p.w, h: p.h, spot: p.spot, flash: f.hit > 0 ? 0.55 : 0 });
      shade(x, y, p.w * 0.9);
      if (f.ice > 0) light.put(x, p.h / 2, z(y), p.w * 1.1, p.h * 1.1, 0.5, '#9fe8ff', 0, 0.45);
      if (f.kind === 'unread' && f.hp < f.max) this.health(x, y - at, p.h + 0.25, f.hp / f.max);
    }
    s.team.forEach((m, n) => {
      const x = m.ox + (m.x - m.ox) * mix, y = m.oy + (m.y - m.oy) * mix, walking = s.phase === 'run' || Math.abs(m.x - m.ox) > 0.01;
      if (n === 0 && s.phase === 'lost') return;
      const size = n ? 0.92 : 1.12, w = (SHEET.w / DOT) * size, h = (SHEET.h / DOT) * size, col = 8 + (walking ? Math.floor(this.t * 8 + n) % 4 : 0), row = HEROES.indexOf(m.hero);
      const [u, v] = [(this.folk.r - this.folk.l) / 12, (this.folk.b - this.folk.t) / HEROES.length];
      people.put({ x, y: -0.1 * size, z: z(y), w, h, spot: { l: this.folk.l + col * u, r: this.folk.l + (col + 1) * u, t: this.folk.t + row * v, b: this.folk.t + (row + 1) * v }, flash: s.safe > 0.05 && Math.floor(this.t * 16) % 2 ? 0.6 : 0 });
      shade(x, y, w);
      arms.put(n ? 'pistol' : s.gun, x + 0.44 * size, 0.62 * size, z(y) - 0.3, 0.04 * size, 0.28);
    });
    if (s.ups.shield && s.shield <= 0) flat.put({ x: s.x, y: 0.07, z: z(s.at), w: 2.4, h: 1.7, spot: signs.get('ring')! });
    for (const q of s.shots) { const [c, w, l] = SHOT[q.gun]; cubes.put(q.ox + (q.x - q.ox) * mix, 0.62, z(q.oy + (q.y - q.oy) * mix), w, w, l, q.gate ? '#7fe6ff' : c, q.vx ? -q.vx / q.vy : 0); }

    const b = s.boss;
    if (b && s.phase !== 'won') {
      const come = b.doing === 'come' ? Math.max(0, 1 - b.t / 1.5) : 0, x = b.ox + (b.x - b.ox) * mix, y = s.at + BOSS.off + come * 22, p = this.bossPics[b.doing === 'come' ? 1 + (Math.floor(this.t * 5) % 2) : 0];
      people.put({ x, y: 0, z: z(y), w: p.w, h: p.h, spot: p.spot, flash: b.hit > 0 ? 0.25 : 0 });
      shade(x, y, p.w);
      if (b.doing !== 'come') {
        const k = x + b.slot;
        flat.put({ x: k, y: 0.045, z: -BOSS.off / 2, w: BOSS.slot * 0.5, h: BOSS.off - 2, spot: signs.get('line')!, fade: 0.3 });
        cubes.put(k, 0.75, z(y) + 0.35, BOSS.slot, 1.5, 0.4, '#0b0f1a'); cubes.put(k, 0.75, z(y) + 0.42, BOSS.slot - 0.2, 1.3, 0.4, '#5dff8f');
        for (const d of [-0.3, 0, 0.3]) cubes.put(k + d, 0.75, z(y) + 0.64, 0.1, 0.7, 0.04, '#0b5b34');
        if (b.hp > b.max * 0.86) this.number(T.weak, k, BOSS.off - 0.6, 1.95, 0.5, '#5dff8f', '', INK);
      }
      if (b.lanes.length && Math.floor(b.t * 9) % 2 === 0) for (const l of b.lanes) flat.put({ x: -4 + l * 4, y: 0.05, z: -5, w: 3.9, h: 19, spot: signs.get('red')!, fade: 0.5 });
      for (const q of s.balls) { const bx = q.ox + (q.x - q.ox) * mix, by = q.oy + (q.y - q.oy) * mix; cubes.put(bx, 0.7, z(by), 0.62, 0.62, 0.62, '#8c1f2b', this.t * 5); cubes.put(bx, 0.7, z(by), 0.5, 0.7, 0.5, '#ff4d4d', this.t * 5); shade(bx, by, 0.7); }
    }
    if (this.struck.t > 0) { this.struck.t -= dt; for (const l of this.struck.lanes) light.put(-4 + l * 4, 3, -5, 3.8, 6, 19, '#ff4d4d', 0, Math.min(0.6, this.struck.t * 2)); }

    this.rings = this.rings.filter((r) => { r.t += dt; const k = r.t / 0.35; if (k < 1) flat.put({ x: r.x, y: 0.08, z: z(r.y), w: r.r * 2 * k, h: r.r * 2 * k, spot: signs.get('ring')!, fade: 1 - k }); return k < 1; });
    this.bits = this.bits.filter((q) => {
      q.t -= dt; q.vu -= 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.up += q.vu * dt;
      if (q.up < 0.05) { q.up = 0.05; q.vu *= -0.4; q.vx *= 0.6; q.vy *= 0.6; }
      const e = q.size * Math.min(1, q.t * 4);
      cubes.put(q.x, q.up, z(q.y), e, e, e, q.color, q.t * 9);
      return q.t > 0;
    });
    for (const c of [people, boards, glass, flat, shades, arms, cubes, light]) c.end();
    this.stage.render();

    this.lines = this.lines.filter((l) => {
      l.t += dt;
      const p = this.spot(l.x, Math.max(-1, l.y - at), l.up + l.t * 0.6);
      if (p) { g.globalAlpha = Math.max(0, Math.min(1, (1.5 - l.t) * 3)); this.text(l.text, Math.max(90, Math.min(this.w - 90, p[0])), Math.max(120, p[1]), 17 * l.big, l.color, INK); g.globalAlpha = 1; }
      return l.t < 1.5;
    });
  }
  private text(text: string, x: number, y: number, px: number, color: string, edge = ''): void {
    const g = this.over;
    g.font = `900 ${px.toFixed(1)}px ${FONT}`;
    if (edge) { g.lineWidth = Math.max(3, px * 0.24); g.strokeStyle = edge; g.strokeText(text, x, y); }
    g.fillStyle = color; g.fillText(text, x, y);
  }
  /** A number that lies on something that stands on the road: `size` is its height in units. */
  private number(text: string, x: number, far: number, up: number, size: number, color: string, before = '', edge = ''): void {
    const a = this.spot(x, far, up), b = this.spot(x + 1, far, up);
    if (!a || !b || far < -3) return;
    const k = b[0] - a[0];
    if (k < 11) return;
    this.over.globalAlpha = Math.min(1, (k - 11) / 8);
    // The word before the number only where it can be read.
    let px = size * k, all = before && k > 24 ? before + text : text;
    if (before && k > 24) { this.over.font = `900 ${px}px ${FONT}`; const w = this.over.measureText(all).width, room = 1.72 * k; if (w > room) px *= Math.max(0.5, room / w); if (w > room * 2) { all = text; px = size * k; } }
    this.text(all, a[0], a[1], px, color, edge);
    this.over.globalAlpha = 1;
  }
  private health(x: number, far: number, up: number, share: number): void {
    const a = this.spot(x - 0.9, far, up), b = this.spot(x + 0.9, far, up), g = this.over;
    if (!a || !b) return;
    const w = b[0] - a[0], h = Math.max(3, w * 0.09);
    g.fillStyle = INK; g.fillRect(a[0] - 1.5, a[1] - 1.5, w + 3, h + 3); g.fillStyle = '#ff5a6e'; g.fillRect(a[0], a[1], w * share, h);
  }
}
