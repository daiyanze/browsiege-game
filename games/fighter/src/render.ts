// The ring on a canvas: a video meeting that watches, two animals and everything that flies between them.
// The rules know nothing of this. Here y goes down and the ground is 0, one unit is one unit of the ring.
import { around } from '../../../shared/content/paint';
import { CROWD, FACES } from 'virtual:ring';
import { FONT, Figures, picture as power, type Pose } from '../../../shared/engine';
import { door, need } from '../../../shared/mods';
import { PIXEL, RING, STATS, type HeroId } from './data';
import { BEATS, KITS, PICS, type Light, type Move } from './kits';
import { blade, cracks, focus, rnd, shield, spear, star } from './light';
import type { Body, Flying, Sim } from './sim';
import { PIECES, thing } from './things';
import { T } from './words';

type G = CanvasRenderingContext2D;
const INK = '#14122b';
export const HUE: Record<HeroId, string> = { badger: '#ffd43b', kangaroo: '#ff7a45', gorilla: '#a98bff', fox: '#ff9d3d', rabbit: '#ff8ec7', penguin: '#4fd8ff',
  croc: '#7ddc5a', raccoon: '#b9c4e8', goat: '#ffd9a0', puffer: '#ffe08a', octopus: '#b98bff', bat: '#22e0d0', flamingo: '#ff8ac6', armadillo: '#a5dc3c', beaver: '#e8a25c', opossum: '#ff6b78',
  capybara: '#ffb060', hamster: '#ffc078', sloth: '#ffe14d', rooster: '#ff5a4d', elephant: '#8fc3ff', chameleon: '#7cf0a0', crab: '#ff6a4a', shark: '#6fd3ff', squirrel: '#ffab5e', panda: '#dfe6ff',
  turtle: '#ff8a3d', frog: '#8be04a', owl: '#ffd27a', peacock: '#28c3e2', otter: '#8ff0ff', lemur: '#5ee08a', duck: '#ffe14d', llama: '#8fe3ff', pig: '#ff9db4', lion: '#ffb52e' };
export const SIDE = ['#3f9bff', '#ff8a3d'];
/** The pictures of those who are needed now. Each hero is a file of its own, asked for when somebody picks it. */
const sheets = new Map<HeroId, Figures<HeroId>>();
const asked = new Map<HeroId, Promise<void>>();
/** The pictures lie next to the script, wherever the page is: on the website the two are in different folders. */
const NEXT = document.currentScript ? new URL('.', (document.currentScript as HTMLScriptElement).src).href : '';
/** A small script and not a picture, so that it also works when the page is opened from a folder. */
function fetchHero(id: HeroId): Promise<void> {
  const had = asked.get(id);
  if (had) return had;
  const all = ((window as unknown as { fighterPictures?: Partial<Record<HeroId, string[]>> }).fighterPictures ??= {});
  // With a mod there is no way to any file, but the page around has them.
  const file = door ? need(id).then((got) => { all[id] = got as string[]; }) : new Promise<void>((done, fail) => { if (all[id]) return done(); const s = document.createElement('script'); s.src = `${NEXT}heroes/${id}.js`; s.onload = () => { s.remove(); done(); }; s.onerror = () => { s.remove(); fail(new Error(`no pictures of ${id}`)); }; document.head.append(s); });
  const p = file.then(async () => { const f = new Figures<HeroId>(104, 88, 44, 82, 3); await f.load({ [id]: all[id]! } as Record<HeroId, string[]>); sheets.set(id, f); });
  asked.set(id, p);
  // Whoever did not come can be asked again.
  p.catch(() => asked.delete(id));
  return p;
}
/** Resolves once all of them can be drawn. */
export async function summon(ids: HeroId[]): Promise<void> { await Promise.all(ids.map(fetchHero)); }
/** The pictures themselves, for the page's frame. */
export async function picturesOf(id: string): Promise<string[]> { if (!Object.hasOwn(STATS, id)) throw new Error('nobody'); await fetchHero(id as HeroId); return (window as unknown as { fighterPictures: Record<string, string[]> }).fighterPictures[id]; }
export const here = (ids: HeroId[]): boolean => ids.every((id) => sheets.has(id));
/** Lets go of everybody else: with their edges the pictures of one hero take more than ten megabytes. */
function dismiss(but: HeroId[]): void { for (const id of [...sheets.keys()]) if (!but.includes(id)) { sheets.delete(id); asked.delete(id); } }
const crowd: HTMLImageElement[][] = [];

const picture = (src: string): Promise<HTMLImageElement> => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error('no picture')); i.src = src; });
export async function load(): Promise<void> {
  await Promise.all([...CROWD.map(async (two, i) => { crowd[i] = await Promise.all(two.map(picture)); })]);
}
export function face(id: HeroId): HTMLImageElement { const i = new Image(); i.src = FACES[id]; i.alt = ''; return i; }

/** Each tab is another meeting: wall, floor, its edge, and the colours of the tiles. */
const TABS = [
  { wall: '#1b1838', floor: ['#4a3f8f', '#241f52'], edge: '#8f7dff', tiles: ['#2c4270', '#6b3247', '#413a78', '#6f4530', '#295a50', '#5a3866'] },
  { wall: '#10283a', floor: ['#1f6f7a', '#12394a'], edge: '#5fe6d6', tiles: ['#1f5a6b', '#2f4a86', '#3b6b4c', '#6a5a2c', '#274b5e', '#54407c'] },
  { wall: '#331a2c', floor: ['#8f3f58', '#4a1f3c'], edge: '#ff9db4', tiles: ['#7a3040', '#5b3a78', '#7a5030', '#3a4a80', '#6b2f5e', '#3f5f50'] },
  { wall: '#1c2a1e', floor: ['#4d7a3c', '#264226'], edge: '#b6f07c', tiles: ['#37603f', '#5e5a2a', '#2f5668', '#6b4030', '#48407a', '#2f6a58'] },
];
const [TW, TH, TG] = [250, 150, 12];
/** How far the crowd moves with the ring, which makes it look far away. */
const FAR = 0.55;

interface Bit { t: number; life: number; draw: (g: G, u: number) => void; under?: boolean }
interface Ghost { id: HeroId; n: number; pose: Pose; t: number }
/** How somebody looks at a moment. */
interface Look { pic: string; turn: number; wide: number; tall: number; lean: number; dx: number; dy: number; hot: boolean; light?: Light; at: number }

export class Stage {
  /** Room below the feet in units, and whether the picture is about as high as wide. */
  private below = 130;
  private W = 1; private H = 1;
  /** The world as it was last put into place, for coins that fall on top of it. */
  eye: DOMMatrix | null = null;
  private cam = { x: RING / 2, y: 0, w: 1500 };
  private was: { x: number; y: number }[] = [];
  private bits: Bit[] = [];
  private ghosts: Ghost[] = [];
  private jolt = 0;
  private cheer = 0;
  private clock = 0;
  private queue: [HeroId, number][] = [];
  private g: G;
  phone = false;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private c: HTMLCanvasElement) { this.g = c.getContext('2d', { alpha: false })!; }
  fit(): void {
    const d = power.scale(), r = this.c.getBoundingClientRect();
    const w = Math.max(1, Math.round((r.width || innerWidth) * d)), h = Math.max(1, Math.round((r.height || innerHeight) * d));
    if (w === this.W && h === this.H) return;
    this.c.width = this.W = w; this.c.height = this.H = h;
    this.below = this.phone ? (w > h * 1.2 ? 118 : 96) : 138;
  }
  reset(sim: Sim): void {
    this.bits = []; this.ghosts = []; this.jolt = 0; this.cheer = 0; this.was = [];
    this.aim(sim, 1, 99);
    dismiss(sim.s.teams.flatMap((t) => t.heroes));
    // Every picture gets its edge before it is needed, a few in each frame.
    this.queue = [...sim.s.teams[0].heroes, ...sim.s.teams[1].heroes].flatMap((h, k) => PICS[h].map((_, n): [HeroId, number] => [h, h === 'badger' && k >= sim.s.teams[0].heroes.length ? n + PICS[h].length : n]));
  }
  remember(sim: Sim): void { this.was = sim.s.bodies.map((b) => ({ x: b.x, y: b.y })); }
  private at(sim: Sim, side: number, k: number): { x: number; y: number } {
    const b = sim.s.bodies[side], w = this.was[side];
    if (!w || Math.abs(w.x - b.x) > 160 || Math.abs(w.y - b.y) > 160) return b;
    return { x: w.x + (b.x - w.x) * k, y: w.y + (b.y - w.y) * k };
  }

  // ---- what happened ------------------------------------------------------------------------------------
  private bit(life: number, draw: Bit['draw'], under = false): void { this.bits.push({ t: 0, life, draw, under }); }
  private pieces(x: number, y: number, n: number, color: string, speed: number, dir = 0): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = speed * (0.4 + Math.random()), vx = Math.cos(a) * v + dir * speed * 0.7, vy = Math.sin(a) * v - speed * 0.5, s = 7 + Math.random() * 12;
      this.bit(26 + Math.random() * 16, (g, u) => { const t = u * 34; g.fillStyle = color; const d = s * (1 - u * 0.7); g.fillRect(x + vx * t - d / 2, Math.min(-3, y + vy * t + 0.5 * t * t) - d / 2, d, d); });
    }
  }
  events(sim: Sim): void {
    for (const e of sim.events) switch (e.e) {
      case 'hit': {
        const { x, level, dir } = e, y = -e.y, seed = sim.s.tick, hue = HUE[sim.s.bodies[e.by].hero], r = 44 + Math.min(80, e.dmg * 0.62) + (level > 2 ? 14 : 0);
        this.bit(level > 1 ? 15 : 11, (g, u) => star(g, x, y, r, level > 2 ? hue : '#ff8a3d', seed, u));
        this.pieces(x, y, 3 + Math.floor(e.dmg / 16), level > 2 ? hue : '#ffe14d', 7 + e.dmg * 0.06, dir);
        this.jolt = Math.max(this.jolt, Math.min(30, e.dmg * 0.2 + (e.big ? 5 : 0)));
        this.cheer = Math.min(1.4, this.cheer + e.dmg * 0.004 + (e.hits > 3 ? 0.08 : 0));
        break;
      }
      case 'block': { const { x } = e, y = -e.y, { face: f } = sim.s.bodies[e.id]; this.bit(12, (g, u) => shield(g, x, y, 80, f, u)); break; }
      case 'jump': case 'floor': case 'roll': case 'up': {
        const { x } = sim.s.bodies[e.id], big = e.e === 'floor' ? 1.7 : 1;
        this.bit(20, (g, u) => { g.fillStyle = `rgba(235,230,255,${0.5 * (1 - u)})`; for (const k of [-1, -0.5, 0.5, 1]) { g.beginPath(); g.ellipse(x + k * (40 + u * 90) * big, -6 - u * 22 * Math.abs(k), 26 * (1 - u * 0.5) * big, 13 * (1 - u * 0.5) * big, 0, 0, 7); g.fill(); } }, true);
        if (e.e === 'floor') this.jolt = Math.max(this.jolt, 9);
        break;
      }
      case 'ex': case 'super': case 'finish': case 'slip': {
        const b = sim.s.bodies[e.id], hue = e.e === 'slip' ? '#bfe6ff' : HUE[b.hero], much = e.e === 'ex' || e.e === 'slip' ? 0.6 : 1;
        const { x } = b, y = -b.y - 130;
        this.bit(26, (g, u) => { g.globalAlpha = 1 - u; g.lineWidth = 26 * (1 - u) * much + 2; g.strokeStyle = hue; g.beginPath(); g.arc(x, y, 60 + 330 * much * Math.sqrt(u), 0, 7); g.stroke(); g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke(); });
        if (much === 1) this.cheer = 1;
        break;
      }
      case 'tech': { const x = (sim.s.bodies[0].x + sim.s.bodies[1].x) / 2; this.bit(16, (g, u) => star(g, x, -150, 70, '#bfe6ff', 5, u)); break; }
      case 'pop': this.pieces(e.x, -e.y, 9, e.kind === 'own' ? HUE[e.hero] : PIECES[e.kind], 7); break;
      case 'crack': { const x = e.side ? RING : 0; this.pieces(x, -190, 16, '#bfe6ff', 11, e.side ? -1 : 1); this.jolt = 24; this.cheer = 1.2; break; }
      case 'through': {
        const x = e.side ? RING : 0, way = e.side ? 1 : -1;
        for (let i = 0; i < 46; i++) { const y = -rnd(i) * 620, vx = way * (4 + rnd(i * 3) * 20) * (i % 4 ? 1 : -0.5), vy = -8 + rnd(i * 7) * 12, s = 18 + rnd(i * 5) * 46, spin = (rnd(i * 9) - 0.5) * 0.4; this.bit(34, (g, u) => { const t = u * 34; g.save(); g.translate(x + vx * t, y + vy * t + 0.3 * t * t); g.rotate(spin * t); g.fillStyle = i % 3 ? '#cfeaffcc' : '#ffffff'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.6, s * 0.5); g.lineTo(-s * 0.5, s * 0.3); g.fill(); g.restore(); }); }
        this.jolt = 40; this.cheer = 1.4;
        break;
      }
      case 'ko': this.cheer = 1.4; this.jolt = 30; break;
      default:
    }
  }

  // ---- where the camera looks -----------------------------------------------------------------------------
  private aim(sim: Sim, k: number, dt: number): void {
    const a = this.at(sim, 0, k), b = this.at(sim, 1, k), shape = this.W / this.H, tall = shape < 1.2;
    const want = tall ? Math.max(860, Math.min(1560, Math.abs(a.x - b.x) + 350)) : Math.max(1300, Math.min(1660, Math.abs(a.x - b.x) + 600), 700 * shape);
    const soft = 1 - Math.exp(-dt * 6), quick = 1 - Math.exp(-dt * 12);
    this.cam.w += (want - this.cam.w) * soft;
    const half = this.cam.w / 2, edge = 34;
    const x = Math.max(half - edge, Math.min(RING - half + edge, (a.x + b.x) / 2));
    this.cam.x += (x - this.cam.x) * quick;
    this.cam.x = Math.max(half - edge, Math.min(RING - half + edge, this.cam.x));
    // Goes up with whoever jumps higher than the picture.
    const top = Math.max(a.y + 330, b.y + 330), room = this.cam.w / shape - this.below - (tall ? 90 : 110);
    this.cam.y += (Math.max(0, top - room) - this.cam.y) * quick;
  }

  draw(sim: Sim, k: number, dt: number): void {
    const { g } = this, s = sim.s, steps = dt * 60;
    this.clock += dt;
    this.cheer = Math.max(0.05, this.cheer - dt * 0.55);
    this.jolt = Math.max(0, this.jolt * Math.exp(-dt * 7) - dt * 6);
    for (let i = 0; i < 3 && this.queue.length; i++) { const [h, n] = this.queue.shift()!; sheets.get(h)?.look(h, n, INK); }
    this.aim(sim, k, dt);
    const scale = this.W / this.cam.w, shake = this.calm ? 0 : this.jolt;
    let ox = -(this.cam.x - this.cam.w / 2) + Math.sin(this.clock * 95) * shake, oy = this.H / scale - this.below + this.cam.y + Math.cos(this.clock * 117) * shake * 0.7;
    // Through the edge: the picture runs after them, and the next tab comes in from the other side.
    const gone = s.phase === 'through';
    const loser = gone ? s.bodies.find((b) => b.act.do === 'thrown' || b.act.do === 'held' || b.act.do === 'flat') : undefined;
    const u = gone ? Math.min(1, (s.t + k) / 32) : 0, v = gone ? Math.max(0, (s.t + k - 32) / 32) : 0;
    if (gone && loser) this.way = v > 0 ? this.way : loser.x < RING / 2 ? -1 : 1;
    if (gone) ox += v > 0 ? this.way * this.cam.w * (1 - v) ** 3 : -this.way * this.cam.w * u ** 3;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const tab = TABS[s.tab % TABS.length];
    g.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
    this.eye = g.getTransform();
    const x0 = -ox, x1 = x0 + this.cam.w, y0 = -oy, y1 = y0 + this.H / scale;
    // The floor covers what is below the wall.
    g.fillStyle = gone ? INK : tab.wall; around(g, -20, -98, RING + 40, y1 + 98 + 4);
    this.room(sim, tab, x0, x1, y0, y1);
    const final = s.bodies.find((b) => b.act.do === 'final'), dim = this.dark(sim);
    if (dim > 0) { g.globalAlpha = dim; g.fillStyle = '#0a0820'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalAlpha = 1; }
    const calls = s.stop > 0 && s.phase === 'fight' ? s.bodies.find((b) => (b.act.m === 'super' || b.act.m === 'finish') && b.act.do === 'move' && b.act.t < 4) : undefined;
    if (calls && !this.calm) { g.globalAlpha = 0.35; focus(g, calls.x, -calls.y - 140, HUE[calls.hero], 2200, this.clock * 14); g.globalAlpha = 1; }
    this.bits = this.bits.filter((b) => (b.t += steps) < b.life);
    for (const b of this.bits) if (b.under) { b.draw(g, b.t / b.life); g.globalAlpha = 1; }
    this.shadows(sim, k);
    this.ghosts = this.ghosts.filter((h) => (h.t += steps) < 14);
    for (const h of this.ghosts) sheets.get(h.id)?.draw(g, h.id, h.n, INK, { ...h.pose, alpha: 0.34 * (1 - h.t / 14) });
    // Whoever strikes stands in front.
    const order = [...s.bodies].sort((a, b) => +['move', 'hold', 'final'].includes(a.act.do) - +['move', 'hold', 'final'].includes(b.act.do));
    if (final) this.dialog(sim, final, false);
    for (const b of order) this.body(sim, b, k, u * +!v);
    if (final) this.dialog(sim, final, true);
    for (const f of s.shots) if (f.kind === 'own') this.own(f, k); else thing(g, f.kind, f.x + f.vx * k, -(f.y + (f.lies ? 0 : f.vy * k)), f.t, Math.sign(f.vx) || 1, f.n);
    for (const b of this.bits) if (!b.under) { b.draw(g, b.t / b.life); g.globalAlpha = 1; }
    this.edges(sim, y0, y1);
  }
  private way = 1;
  /** What only one hero throws is a picture of its own. Its middle is not above the feet, hence the small way back. */
  private own(f: Flying, k: number): void {
    const { g } = this, h = KITS[f.hero][f.m].shots![f.n], size = PIXEL * (h.size ?? 1) * (f.ex ? 1.15 : 1), way = Math.sign(f.vx) || 1;
    g.save();
    g.translate(f.x + (f.lies ? 0 : f.vx * k), -(f.y + (f.lies ? 0 : f.vy * k)));
    g.scale(way, 1);
    if (h.turn && !f.lies) g.rotate(f.t * h.turn);
    // The light of a magnifier falls from above, all else goes thin when its time is over.
    g.globalAlpha = Math.min(1, (h.life - f.t) / 14 + 0.1);
    sheets.get(f.hero)!.draw(g, f.hero, PICS[f.hero].indexOf(h.pic ?? 'shot'), INK, { x: -8 * size, y: 38 * size, size, alpha: g.globalAlpha });
    g.restore();
  }
  private dark(sim: Sim): number {
    const s = sim.s;
    if (s.bodies.some((b) => b.act.do === 'final')) return 0.72;
    return s.stop > 0 && s.bodies.some((b) => (b.act.m === 'super' || b.act.m === 'finish') && b.act.do === 'move' && b.act.t < 4) ? 0.6 : 0;
  }

  // ---- the meeting ---------------------------------------------------------------------------------------------
  private room(sim: Sim, tab: (typeof TABS)[number], x0: number, x1: number, y0: number, y1: number): void {
    const { g } = this, TOP = -98;
    // Otherwise everything has this colour already.
    if (sim.s.phase === 'through') { g.fillStyle = tab.wall; g.fillRect(-20, y0, RING + 40, TOP - y0); }
    const shift = this.cam.x * FAR, w = TW + TG, h = TH + TG;
    const c0 = Math.floor((Math.max(x0, -20) - shift) / w), c1 = Math.floor((Math.min(x1, RING + 20) - shift) / w), rows = Math.ceil((TOP - y0) / h);
    const talks = Math.floor(this.clock / 2.3);
    g.save();
    g.beginPath(); g.rect(-20, y0, RING + 40, TOP - y0); g.clip();
    for (let r = 0; r < rows; r++) for (let c = c0; c <= c1; c++) {
      const i = Math.abs(c * 7 + r * 11 + s0(sim) * 5) % crowd.length, seed = Math.abs(c * 13 + r * 29), x = c * w + shift, y = TOP - 26 - (r + 1) * h + TG;
      g.fillStyle = tab.tiles[Math.abs(c * 5 + r * 2) % 6];
      g.beginPath(); g.roundRect(x, y, TW, TH, 13); g.fill();
      const speaks = (talks + c * 3 + r * 5) % 11 === 0;
      const joy = Math.min(1, this.cheer * (0.6 + rnd(seed) * 0.9)), up = Math.abs(Math.sin(this.clock * (7 + rnd(seed) * 5) + seed)) * joy * 26;
      const img = crowd[i][joy > 0.45 ? 1 : 0];
      g.save();
      g.beginPath(); g.rect(x, y, TW, TH); g.clip();
      g.imageSmoothingEnabled = false;
      // Everybody looks at the ring from where they are.
      if (c * w + shift + TW / 2 > this.cam.x) { g.translate(x + TW / 2, 0); g.scale(-1, 1); g.translate(-x - TW / 2, 0); }
      g.drawImage(img, x + TW / 2 - 64, y + TH - 134 + (1 - joy) * 8 - up, 128, 150);
      g.restore();
      g.fillStyle = '#00000055'; g.beginPath(); g.roundRect(x + 9, y + TH - 18, 50 + rnd(seed) * 40, 9, 5); g.fill();
      if (joy > 0.55 && seed % 3 === 0) { g.fillStyle = '#ffffffd0'; g.beginPath(); g.roundRect(x + TW - 48, y + 10, 38, 28, [12, 12, 2, 12]); g.fill(); g.fillStyle = '#e23a52'; g.font = `900 24px ${FONT}`; g.textAlign = 'center'; g.fillText(seed % 2 ? '!' : '+1', x + TW - 29, y + 33); }
      if (speaks) { g.lineWidth = 5; g.strokeStyle = '#7be09a'; g.beginPath(); g.roundRect(x, y, TW, TH, 13); g.stroke(); }
    }
    g.restore();
    // Dimmed, so that nobody takes them for somebody who fights.
    g.globalAlpha = 0.34; g.fillStyle = tab.wall; g.fillRect(-20, y0, RING + 40, TOP - y0); g.globalAlpha = 1;
    const f = g.createLinearGradient(0, TOP, 0, 150);
    f.addColorStop(0, tab.floor[0]); f.addColorStop(1, tab.floor[1]);
    g.fillStyle = f; g.fillRect(-20, TOP, RING + 40, y1 - TOP);
    // The floor runs towards one point behind the crowd.
    g.beginPath();
    for (let i = -16; i <= 16; i++) { const x = this.cam.x + i * 130 - ((this.cam.x * 0.45) % 130); g.moveTo(x, TOP); g.lineTo(x + (x - this.cam.x) * 0.9, 160); }
    g.save(); g.clip(new Path2D(`M-20 ${TOP}H${RING + 20}V${y1}H-20Z`)); g.lineWidth = 3; g.strokeStyle = '#ffffff12'; g.stroke(); g.restore();
    g.fillStyle = tab.edge; g.fillRect(-20, TOP, RING + 40, 8);
  }
  /** The edges of the window, with every crack that is in them. */
  private edges(sim: Sim, y0: number, y1: number): void {
    const { g } = this;
    for (const side of [0, 1]) {
      const x = side ? RING : -26, hurt = sim.s.cracks[side];
      g.fillStyle = INK; g.fillRect(x, y0, 26, y1 - y0);
      g.save(); g.beginPath(); g.rect(x, y0, 26, y1 - y0); g.clip();
      g.fillStyle = hurt ? '#ff4d5e' : '#ffd23f';
      for (let y = Math.floor(y0 / 60) * 60; y < y1; y += 60) { g.beginPath(); g.moveTo(x, y + 26); g.lineTo(x + 26, y); g.lineTo(x + 26, y + 30); g.lineTo(x, y + 56); g.fill(); }
      g.restore();
      if (hurt) cracks(g, side ? RING : 0, -190, side ? -1 : 1, 330, side * 40 + sim.s.round);
    }
  }
  private shadows(sim: Sim, k: number): void {
    const { g } = this;
    sim.s.bodies.forEach((b, i) => {
      const p = this.at(sim, i, k), s = Math.max(0.45, 1 - p.y / 700);
      g.fillStyle = '#00000059'; g.beginPath(); g.ellipse(p.x, 4, 118 * s, 17 * s, 0, 0, 7); g.fill();
      g.globalAlpha = 0.85 * s; g.lineWidth = 5; g.strokeStyle = SIDE[i]; g.beginPath(); g.ellipse(p.x, 4, 112 * s, 15 * s, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
      // What sticks to its feet.
      if (b.slow > 0) { g.fillStyle = `${HUE[sim.other(b).hero]}c0`; for (const [dx, w] of [[-70, 34], [-18, 52], [48, 42]]) { g.beginPath(); g.ellipse(p.x + dx, 6, w, 9 + Math.sin(this.clock * 6 + dx) * 2, 0, 0, 7); g.fill(); } }
    });
  }

  // ---- the two ------------------------------------------------------------------------------------------------------
  private look(sim: Sim, b: Body): Look {
    const a = b.act, t = a.t, now = this.clock;
    const l = (pic: string, m: Partial<Look> = {}): Look => ({ pic, turn: 0, wide: 1, tall: 1, lean: 0, dx: 0, dy: 0, hot: false, at: -1, ...m });
    switch (a.do) {
      case 'free': {
        if (b.low) return l('crouch');
        if (Math.abs(b.vx) > 1) { const run = Math.abs(b.vx) > 8.5, step = Math.floor((b.x * b.face) / (run ? 62 : 42)); return l(`stand${[1, 0, 2, 0][((step % 4) + 4) % 4]}`, { lean: run ? -0.24 : -0.05 * Math.sign(b.vx * b.face), dy: Math.abs(Math.sin((b.x / (run ? 62 : 42)) * Math.PI * 0.5)) * (run ? 16 : 8), hot: run }); }
        const breath = Math.sin(now * 5 + b.side * 2);
        return l('stand0', { tall: 1 + breath * 0.018, wide: 1 - breath * 0.012 });
      }
      case 'hop': return l('crouch', { wide: 1.08, tall: 0.92 });
      case 'jump': return l('jump', { tall: 1 + Math.min(0.08, Math.abs(b.vy) * 0.004), turn: -b.vy * 0.006 });
      case 'roll': return l('crouch', { turn: (t / 26) * Math.PI * 2 * (a.dir === b.face ? 1 : -1), wide: 0.9, hot: true });
      case 'guard': return l(b.low ? 'low' : 'block', { dx: sim.s.stop > 0 ? Math.sin(now * 90) * 5 : 0, lean: 0.06 });
      case 'hurt': return l(b.gut ? 'gut' : 'hurt', { dx: sim.s.stop > 0 ? Math.sin(now * 100) * 9 : 0, lean: 0.1 });
      case 'thrown': return l('thrown', { turn: Math.max(-1.5, Math.min(1.2, -b.vy * 0.035)), dx: sim.s.stop > 0 ? Math.sin(now * 100) * 9 : 0 });
      case 'flat': return l('flat', { tall: t < 5 ? 0.85 : 1 });
      case 'rise': return l('crouch');
      case 'held': {
        const o = sim.other(b);
        if (o.act.do === 'final') return l(o.act.n % 2 ? 'gut' : 'hurt', { dx: sim.s.stop > 0 || o.act.t % 11 < 4 ? Math.sin(now * 100) * 9 : 0 });
        return b.y > 60 ? l('thrown', { turn: -0.6 }) : l('hurt');
      }
      case 'win': return l('win', { dy: Math.abs(Math.sin(now * 6)) * 14 });
      case 'final': { const m = a.n ? KITS[b.hero][BEATS[Math.min(a.n, BEATS.length) - 1]] : null, on = a.t % 11 < 8 || a.n >= BEATS.length; return m ? l(on ? m.s[m.s.length - 1] : m.w, { hot: on, light: on ? m.light : undefined, at: Math.min(1, (a.t % 11) / 8), dx: on ? 24 : 0 }) : l('stand0'); }
      case 'hold': { const h = KITS[b.hero][a.m as 'throw'].hold!, i = Math.min(h.pics.length - 1, Math.floor((t / h.ticks) * h.pics.length)); return l(h.pics[i], { wide: 1 + Math.sin(t * 0.5) * 0.02 }); }
      default: {
        const m = KITS[b.hero][a.m as 'l'] as Move;
        if (t <= m.wait) return l(m.w, { wide: 1.03, lean: 0.05, hot: !!m.ready || a.m === 'finish', turn: m.hide === 'dig' ? t * 0.05 : 0, dy: m.hide === 'dig' ? -Math.min(150, t * 9) : 0 });
        const n = t - m.wait - 1;
        if (n < m.live) {
          const one = m.every ?? m.live, pic = m.s[Math.floor(n / (m.beat ?? m.live)) % m.s.length];
          return l(pic, { turn: (m.spin ?? 0) * n, hot: m.level > 2 || !!m.big, light: m.light, at: (n % one) / Math.max(1, one - 1) });
        }
        // Holds the last picture a moment, which makes it heavier, then finds its feet.
        const rest = n - m.live;
        return rest < m.rest * 0.55 || b.y > 0 ? l(b.y > 0 && m.level > 2 && rest > 5 ? 'jump' : m.s[m.s.length - 1], { light: rest < 4 && !m.every ? m.light : undefined, at: 1 + rest / 4 }) : l(m.low ? 'crouch' : 'stand0');
      }
    }
  }
  private body(sim: Sim, b: Body, k: number, out: number): void {
    const { g } = this, p = this.at(sim, b.side, k), l = this.look(sim, b), size = PIXEL * STATS[b.hero].big;
    // Whoever goes through the edge flies on into nowhere.
    const lost = out > 0 && ['thrown', 'held', 'flat', 'hurt'].includes(b.act.do);
    const x = p.x + l.dx + (lost ? this.way * out * 900 : 0), y = -p.y - l.dy - (lost ? 120 * Math.sin(out * 2.4) : 0);
    // Under the ground there is nothing to be seen but the ground that moves.
    const m = b.act.do === 'move' ? KITS[b.hero][b.act.m as 'l'] : null, hid = !!m && b.act.t > 9 && b.act.t <= m.wait ? m.hide : undefined;
    if (hid === 'dig') {
      const { t } = b.act;
      if (t % 3 === 0) this.pieces(x, -4, 1, '#b8a9ff', 5);
      g.fillStyle = '#8f7dff'; g.beginPath(); g.ellipse(x, 4, 96, 26 + Math.sin(t) * 6, 0, Math.PI, Math.PI * 2); g.fill();
      return;
    }
    const n = PICS[b.hero].indexOf(l.pic), left = b.hero === 'badger' && b.face < 0;
    const mid = l.turn ? 105 : 0;
    const pose = { x, y, size, middle: mid, wide: l.wide, tall: l.tall, ...(left ? { turn: -l.turn, lean: -l.lean } : { turn: l.turn, lean: l.lean, face: b.face }) };
    const shape = left ? n + PICS[b.hero].length : n;
    g.imageSmoothingEnabled = true;
    if (l.hot && !hid && sim.s.stop === 0 && !this.calm && Math.floor(sim.s.tick) % 3 === 0 && this.last[b.side] !== sim.s.tick) { this.last[b.side] = sim.s.tick; this.ghosts.push({ id: b.hero, n: shape, pose, t: 0 }); }
    const blink = hid === 'gone' ? 0.14 : b.act.do === 'roll' ? 0.75 : 1;
    const hit = ['hurt', 'thrown'].includes(b.act.do) && b.act.t < 1 && sim.s.stop > 0 && sim.s.stop % 4 > 1;
    const ahead = !!l.light && 'jab' in l.light;
    if (ahead) this.light(b, l, x, y);
    // Whoever is stronger just now has a bright edge.
    const strong = !!m && (b.act.ex || (b.armor > 0 && b.act.t <= m.wait)) && b.act.t % 6 < 4;
    sheets.get(b.hero)!.draw(g, b.hero, shape, strong ? '#ffffff' : INK, { ...pose, alpha: blink }, hit ? '#ffffff' : '');
    if (l.light && !ahead) this.light(b, l, x, y);
  }
  private last = [-1, -1];
  private light(b: Body, l: Look, x: number, y: number): void {
    const { g } = this, { light, at } = l, f = b.face, hue = HUE[b.hero];
    if (!light || at < 0) return;
    const fade = at > 1 ? Math.max(0, 2 - at) : 1, k = Math.min(1, at);
    g.globalAlpha = 0.9 * fade;
    g.save(); g.translate(x, y); g.scale(f, 1);
    if ('cut' in light) { const [cx, cy, rx, ry, from, to, thick] = light.cut, head = from + (to - from) * Math.min(1, 0.45 + k * 0.7), tail = from + (to - from) * Math.max(0, k * 0.8 - 0.35); blade(g, cx, cy, rx, ry, tail, head, thick, hue); } else if ('jab' in light) { const [cx, cy, long, thick, turn = 0] = light.jab; spear(g, cx - long * 0.55, cy, long * (0.8 + k * 0.35), thick, turn, hue); } else { const [cy, rx, ry, thick] = light.ring, a = this.clock * 22; for (const o of [0, Math.PI]) blade(g, 0, cy, rx, ry, a + o, a + o + 2.1, thick, hue); }
    g.restore();
    g.globalAlpha = 1;
  }
  /** The finish: whoever is hit has become a window that no longer answers, and somebody ends the task. */
  private dialog(sim: Sim, a: Body, front: boolean): void {
    const { g } = this, b = sim.other(a), t = a.act.t, end = BEATS.length * 11, shut = Math.max(0, Math.min(1, (t - end) / 9)), open = Math.min(1, t / 9);
    if (shut >= 1) return;
    const w = 430, h = 420, x = b.x, y = -165;
    g.save(); g.translate(x, y); g.scale(1 - shut * 0.2, open * (1 - shut) + 0.01);
    if (!front) { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 20); g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#f5f7ff'; g.fill(); g.fillStyle = '#ff4d5e'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, 56, [20, 20, 0, 0]); g.fill(); g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = `900 27px ${FONT}`; g.fillText(T.stuck(T.heroes[b.hero].name), -w / 2 + 20, -h / 2 + 38, w - 40); } else {
      const at = Math.min(1, t / (end - 8)), press = t > end - 6;
      g.fillStyle = INK; g.beginPath(); g.roundRect(-118, 148, 236, 58, 14); g.fill(); g.fillStyle = press ? '#a3122a' : '#e23a52'; g.beginPath(); g.roundRect(-112, 154, 224, 46, 10); g.fill();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `900 26px ${FONT}`; g.fillText(T.title, 0, 186, 210);
      const cx = 260 - at * 200, cy = 250 - at * 65;
      g.beginPath(); for (const [px, py] of [[0, 0], [0, 58], [14, 45], [25, 68], [37, 62], [26, 40], [45, 40]]) g.lineTo(cx + px, cy + py); g.closePath(); g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#ffffff'; g.fill();
    }
    g.restore();
  }
}
/** Another meeting has other people. */
const s0 = (sim: Sim): number => sim.s.tab;
