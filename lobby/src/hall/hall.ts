// The hall one walks through: the camera, the animal one is, the guests, and all that moves. main.ts says which way
// to go and what the words are; everything about where things stand is in plan.ts.
import { Atlas, Blocks, Cards, Shapes, Stage, type Spot } from '../../../shared/engine/solid';
import * as art from './art';
import { GLOWS, OWN, UNIT } from './made';
import { Room, SUN, WHEEL, onFloor, type Sign } from './build';
import { Fx } from './fx';
import type { Tool } from '../goods';
import { CELL, dress, extras, type Outfit } from '../wear/dress';
import { free, ATRIUM, CHAIRS, D, DOOR, LEVELS, LOOK, MID, MIDZ, PLACES, ROOM, W, chairAt, clear, ground, lift, near, placeOf, sheets, push, route, spun, survey, type Chair, type Place } from './plan';

export interface Words { board: HTMLCanvasElement; signs: Record<string, Sign>; zones: art.Zones }
/** An animal is this high. The camera looks down, so what stands is drawn that much taller. */
export const TALL = 1.75, LEAN = 1.24;
const USUAL = 8.6;
/** A jump takes one 2.3 high: over everything one can sit at or on, and over the rail up to the gallery. */
const LEAP = 10.4, FALL = 23.5;
/** How finely a slanting picture is read. One looks down steeply, so twice is as sharp as eight times, and half the work for a weak graphics card. */
const SLANT = 2;
export const TILT = 0.68;
/** More of them than this no eye can tell apart here, but every graphics card has to paint them: about one and a half to a point of a laptop. */
const PIXELS = 3.2e6;
/** Which way one looks: to the camera, to the right, away, to the left. */
type Way = 0 | 1 | 2 | 3;
interface Body { x: number; z: number; /** How high the feet are, where that is not just the floor. */ y?: number; way: Way; step: number; moves: boolean }
/** Somebody else who plays along: `x` and `z` go after `to`, where they said they are. */
interface Friend extends Body { row: number; face: number; tint: number; y: number; to: { x: number; z: number; y: number }; away: boolean; cup: number; on: Outfit; has: readonly Tool[] }
/** The colours of the players, which tell them apart. */
export const TINTS = ['#ff6257', '#4fa3ff', '#ffd23f', '#5fd068', '#b993ff', '#ff9a3c', '#ff8fc7', '#45d9d9'];
/** So many can be here besides oneself. */
/** As many others as a server lets in, and how many different looks they can have at once besides those of the guests. */
const FRIENDS = 63;
const LOOKS = 31;
/** How high what stands at a place is, for whoever points at it, and how high the arrow over it is. */
const HIGH: Record<string, [high: number, arrow: number]> = {
  spring: [3, 4.2], till: [3.4, 4.1], snack: [3.4, 4.1],
  slots: [2.6, 3.4], gifts: [4.5, 5.1], bank: [1.9, 2.9], scores: [4.7, 5.6], bar: [3.3, 4], sofa: [1.2, 2.2], sofa2: [1.2, 2.2], wheel: [10, 2.4], mirror: [3.6, 4.2],
  climb: [5.6, 7.4], siege: [3, 3.8], escape: [2.5, 3.3], history: [2.7, 3.5], pairs: [2.4, 3.2], cache: [2.9, 3.7], busyline: [2.9, 3.7], hoops: [3, 3.8], admin: [2.2, 3],
};
const USUAL_HIGH: [number, number] = [1.6, 2.7];
const sizeOf = (has: readonly Tool[]): number => (has.includes('big') ? 1.6 : has.includes('small') ? 0.55 : 1);
export interface Tune { /** 0 goes by how fast the pictures come, else how sharp they are. */ sharp: number; shadows: boolean; /** Less than 1 is closer. */ zoom: number; calm: boolean }
/** Somebody in a shop of one's own, as its rules have them (own/sim.ts): who it is and what they are doing where. */
export interface Visitor { id: number; look: number; act: 'come' | 'play' | 'wait' | 'sit' | 'buy'; at: string }
/** The same on their feet. `seat` is the number in SEATS of where they play, `h` how high they sit, `does` what they were sent to do. */
interface Mob extends Body { id: number; look: number; does: string; at: string; path: [number, number][]; to: { way: Way; h: number; seat: number; x: number; z: number } | null; seat: number; h: number; gone: boolean }
/** So many of them are shown. The others are in there somewhere. */
const MOB = 60;
interface Guest extends Body { look: number; path: [number, number][]; wait: number; speed: number }
/** The chandeliers: one over the water and one over the tables on each side. Where, from the fountain, how high, how wide. */
const CRYSTAL: [x: number, z: number, y: number, r: number][] = [[0, 0.5, 11, 4.6], [-26, 4, 9, 3], [26, 4, 9, 3]];
/** Those who sit or play: where, how high, which way, and what they do. */
const SEATS: [place: string, x: number, h: number, z: number, way: Way, does?: 'hop' | 'climb' | 'run'][] = [
  ['partners', 0, 0.45, -1.3, 0], ['partners', -1.55, 0.45, -0.1, 1], ['partners', 1.55, 0.45, -0.1, 3],
  ['poker', -0.75, 0.45, -1.25, 0], ['poker', 0.75, 0.45, -1.25, 0], ['poker', 2.1, 0.45, -0.1, 3],
  ['fighter', -1, 0.6, -0.4, 1, 'hop'], ['fighter', 1, 0.6, -0.4, 3, 'hop'],
  ['hoops', 1.6, 0, 0.5, 3, 'hop'], ['football', -2.3, 0, 0.5, 1, 'run'], ['football', 2.3, 0, 0.8, 3, 'run'],
  ['climb', 2.5, 0, -1, 2, 'climb'], ['tide', 0, 0.45, 0, 0], ['pool', 2.4, 0, -0.2, 3], ['run', 0, 0.36, -0.1, 1, 'run'], ['brawl', -1.5, 1.5, -0.6, 1, 'hop'], ['brawl', 1.4, 0.55, -0.2, 3, 'hop'],
  ['admin', 0, 0.55, -1.6, 0], ['admin', -1.55, 0.45, -0.1, 1], ['blackjack', 0, 0.1, -1.6, 0], ['blackjack', -1.5, 0.55, 1.05, 2],
  ['hearts', 0, 0.45, -1.4, 0], ['hearts', 1.55, 0.45, -0.1, 3], ['maximize', 0, 0.45, -1.4, 0], ['maximize', -1.55, 0.45, -0.1, 1],
  ['slots', -4.2, 0.55, -0.25, 2], ['plug', -0.9, 0, 0.7, 1, 'hop'], ['history', -0.5, 0.12, 0.5, 1], ['patch', 0.3, 0.3, -0.7, 0, 'hop'], ['slide', 0, 0.2, 0.45, 2, 'run'],
  ['pinball', -2.75, 0, 1.55, 2],
  ['pairs', 0.1, 0, 0.8, 2],
  ['cache', 0, 0, 0.55, 2],
  ['xiangqi', -2.35, 0.52, -0.1, 1], ['xiangqi', 2.35, 0.52, -0.1, 3],
  ['chess', -2.2, 0.52, -0.1, 1], ['chess', 2.2, 0.52, -0.1, 3],
  ['gomoku', -2.2, 0.52, -0.1, 1], ['gomoku', 2.2, 0.52, -0.1, 3],
  ['mahjong', 0, 0.45, -1.45, 0], ['mahjong', -1.65, 0.45, -0.1, 1], ['mahjong', 1.65, 0.45, -0.1, 3],
  // Who keeps the books, and who sells what one nibbles.
  ['till', 0, 0.1, -1.5, 0], ['snack', 0.3, 0.1, -1.35, 0],
  // Who changes the cookies.
  ['bank', 0, 0.5, -1.2, 0],
  // Who sells the gifts.
  ['gifts', 3.05, 0.5, -2.95, 0],
  // Behind the bar, and at it.
  ['bar', 0.6, 0.4, -1.7, 0], ['bar', -3.5, 0.6, 0.8, 2], ['bar', 3.5, 0.6, 0.8, 2],
];

/** Those of them who work there. */
const works = ([id, , , z]: (typeof SEATS)[number]): boolean => ['bank', 'gifts', 'till', 'snack'].includes(id) || (id === 'bar' && z < -1);
/** The light one can choose from. The first is that of the house. */
export const LIGHTS: { air: string; sky: string; ground: string; soft: number; sun: string; hard: number }[] = [
  { air: '#1d0f22', sky: '#fff6ea', ground: '#b58aa8', soft: 2.2, sun: '#ffe9c4', hard: 1.75 },
  { air: '#8fc7e8', sky: '#ffffff', ground: '#c9d3dc', soft: 2.75, sun: '#fffaf0', hard: 2.1 },
  { air: '#3a1a2c', sky: '#ffd7a8', ground: '#a8607a', soft: 1.9, sun: '#ff9f5a', hard: 2.2 },
  { air: '#070a1c', sky: '#a9bcff', ground: '#3b4488', soft: 1.45, sun: '#c7d4ff', hard: 1 },
  { air: '#1a0630', sky: '#e39bff', ground: '#3a5cff', soft: 1.9, sun: '#ff8ad8', hard: 1.5 },
];
/** The one with this number, also out of a mod. */
export function lights(n: number): (typeof LIGHTS)[number] { const g = GLOWS[n - OWN]; return g ? { air: g.air, sky: g.sky, ground: g.ground, soft: g.soft / UNIT, sun: g.sun, hard: g.hard / UNIT } : LIGHTS[n] ?? LIGHTS[0]; }
export class Hall {
  readonly me: Body & { y: number } = { ...DOOR, y: 0, way: 2, step: 0, moves: false };
  /** The place one stands in. */
  here: Place | null = null;
  readonly stage: Stage;
  private room: Room;
  /** The floor. The edit version has it in pieces, to paint only those again where something has changed. */
  private tiles: { atlas: Atlas; at: Spot; area: art.Area }[] = [];
  private stale = new Set<number>();
  private folk: Atlas;
  private faces: Spot[] = [];
  /** Where an animal without anything on is already, and what the places for others show. */
  private plain = new Map<number, number>();
  private looks: string[] = [];
  private people: Cards;
  private behind: Cards;
  private marks: Atlas;
  private m = {} as Record<string, Spot>;
  private flat: Cards;
  private glows: Cards;
  private things: Cards;
  private icons: Cards;
  private names: Cards;
  private lights: Blocks;
  private bits: Blocks;
  private fx!: Fx;
  /** What one wears, and what one has out of the bag just now. */
  private on: Outfit = {};
  has: readonly Tool[] = [];
  private guests: Guest[] = [];
  private friends = new Map<number, Friend>();
  /** Which colour one has. */
  tint = 0;
  /** The hall as a picture behind the title: the camera goes round by itself, and one is not there. */
  tour = false;
  private toured = 0;
  /** The camera of the edit version: over which spot, and how far away. Then nobody is there. */
  free: { x: number; z: number; d: number } | null = null;
  /** Where one sits. */
  seat: Chair | null = null;
  /** Those of the house who sit or play somewhere, as their number in SEATS. */
  private sitters: [seat: number, at: Place][] = [];
  private sat(): void { this.sitters = PLACES.flatMap((p) => SEATS.flatMap((s, i): [number, Place][] => (s[0] === p.of && (!ROOM || (works(s) && (p.of !== 'till' || this.clerk))) ? [[i, p]] : []))); }
  /** Who is in a shop of one's own, instead of those who stroll about. */
  private mob: Mob[] | null = null;
  private clerk = false;
  private down: string[] = [];
  private haste = 1;
  /** Those who are there now, or null for the hall for all. Whoever is new comes in by the door, and who is not there any more leaves by it. `haste` is how much faster than usual they walk. With `at once` all of them are where they want to be. */
  visit(list: readonly Visitor[] | null, clerk = false, down: string[] = [], haste = 1, atOnce = false): void {
    if (!list) { this.mob = null; return; }
    const mob = (this.mob ??= []); this.down = down; this.haste = haste;
    if (clerk !== this.clerk) { this.clerk = clerk; this.sat(); }
    for (const m of mob) if (!m.gone && !list.some((g) => g.id === m.id)) { m.gone = true; m.does = ''; this.send(m, DOOR.x + (m.id % 3 - 1) * 1.1, D - 1.4, { way: 0, h: 0, seat: -1 }); }
    for (const g of list) {
      let m = mob.find((o) => o.id === g.id && !o.gone);
      if (!m) { if (mob.length >= MOB) continue; m = { id: g.id, look: 1 + (g.look % 30), x: DOOR.x + (g.id % 3 - 1) * 1.1, z: D - 1.4, way: 2, step: 0, moves: false, does: '', at: '', path: [], to: null, seat: -1, h: 0, gone: false }; mob.push(m); }
      const act = g.act === 'come' ? 'wait' : g.act, does = `${act} ${g.at}`; if (m.does === does) continue;
      m.does = does; m.at = g.at; this.aim(m, act);
      if (atOnce) this.settle(m);
    }
  }
  /** Where somebody has to be to do this, and how they are once they are there. */
  private aim(m: Mob, act: string): void {
    const p = PLACES.find((o) => o.id === m.at), others = this.mob!.filter((o) => o !== m && !o.gone);
    const chair = (of: (p: Place) => boolean): boolean => { const all = CHAIRS.filter((c) => !c.taken && of(placeOf(c.place)) && !others.some((o) => o.to && o.to.h > 0 && o.to.x === c.x && o.to.z === c.z) && c !== this.seat), c = all[m.id % (all.length || 1)]; if (!c) return false; this.send(m, ...c.out, { way: c.way, h: c.h, seat: -1, x: c.x, z: c.z }); return true; };
    if (act === 'play' && p) {
      const mine = SEATS.flatMap((s, i) => (s[0] === p.of ? [i] : [])), seat = mine.find((i) => !others.some((o) => o.at === m.at && o.to?.seat === i)) ?? -1, side = [-1.5, 1.5, 0, -2.6, 2.6, -0.8, 0.8][others.filter((o) => o.at === m.at && o.does.startsWith('play')).length % 7];
      const [x, z] = spun(p, side, (p.turn & 1 ? p.w : p.d) / 2 - 0.4); return this.send(m, x, z, { way: ((2 + p.turn) % 4) as Way, h: 0, seat });
    }
    if (act === 'buy' && p) { if (p.of === 'bar' && chair((o) => o === p)) return; const [x, z] = spun(p, (m.id % 3 - 1) * 1.2, 1.3); return this.send(m, x, z, { way: ((2 + p.turn) % 4) as Way, h: 0, seat: -1 }); }
    if (act === 'sit' && chair((o) => o.of.startsWith('sofa'))) return;
    // Looks about, near some game.
    for (let i = 0; i < 12; i++) { const a = art.chance(m.id, i, m.step | 0), b = art.chance(m.id, i, 99), x = 1.5 + a * (W - 3), z = 2 + b * (D - 6); if (free(x, z) && !near(x, z)) return this.send(m, x, z, { way: (m.id % 4) as Way, h: 0, seat: -1 }); }
    this.send(m, DOOR.x, DOOR.z - 2, { way: 2, h: 0, seat: -1 });
  }
  private send(m: Mob, x: number, z: number, to: { way: Way; h: number; seat: number; x?: number; z?: number }): void {
    if (m.seat >= 0 || m.h) { const o = m.to; if (m.seat >= 0) { /* They were drawn at the game itself. */ } else if (o) { const c = CHAIRS.find((e) => e.x === o.x && e.z === o.z); if (c) [m.x, m.z] = c.out; } }
    m.seat = -1; m.h = 0; m.to = { x, z, ...to } as Mob['to']; m.path = route(m.x, m.z, x, z); if (!m.path.length) this.settle(m);
  }
  private settle(m: Mob): void {
    const { to } = m; m.path = []; m.moves = false; if (!to) return;
    if (to.h) { m.x = to.x; m.z = to.z; } m.way = to.way; m.h = to.h; m.seat = to.seat;
  }
  private crowd(dt: number): void {
    const mob = this.mob!;
    for (const m of mob) {
      let go = 3.1 * this.haste * dt; m.moves = m.path.length > 0;
      while (go > 0 && m.path.length) { const [a, b] = m.path[0], far = Math.hypot(a - m.x, b - m.z), k = Math.min(1, go / (far || 1)); if (far > 0.01) m.way = facing(a - m.x, b - m.z, m.way); m.x += (a - m.x) * k; m.z += (b - m.z) * k; m.step += Math.min(go, far); if (k < 1) break; go -= far; m.path.shift(); }
      if (m.moves && !m.path.length) this.settle(m);
    }
    for (let i = mob.length; i--;) if (mob[i].gone && !mob[i].path.length) mob.splice(i, 1);
  }
  /** What one has in one's hand, 0 for nothing, and how much faster than usual one is. */
  cup = 0;
  fast = 1;
  private sip = 0;
  private sipped = 0;
  private rises = 0;
  /** Gives the graphics memory back. Nothing can be drawn on this canvas any more. */
  close(): void { (this.el.getContext('webgl2') as WebGL2RenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext(); this.el.width = this.el.height = 1; }
  /** Whether one is in the air, and how long a jump asked for a little too early still counts. */
  up = false;
  private leaps = 0;
  private path: [number, number][] = [];
  private goal: string | null = null;
  private cam = { x: MID, y: 0, z: MIDZ, d: 20 };
  private far = 20;
  private fov = 30;
  private w = 1;
  private h = 1;
  private t = 0;
  private spin = 0;
  private bump = 0;
  private stuck = 0;
  private readonly px: number;

  /** `cast` is the sheet of all animals, `row` that of the player. Throws where there is no WebGL. */
  constructor(private el: HTMLCanvasElement, private cast: HTMLImageElement, private row: number, private ids: string[], private words: Words, small: boolean, private how: Tune, loose = false) {
    const stage = (this.stage = new Stage(el, undefined, 0));
    // Nothing is ever nearer than this. The closer the nearest may be, the worse a phone tells apart what lies on top of each other.
    stage.reach(2, 400);
    this.shine();
    clear();
    this.room = new Room(stage, words.signs, words.board, loose);
    this.room.signs.map.anisotropy = SLANT;
    survey();
    // Four thousand to a side is what every phone can take. A computer has the floor in four pieces, so that it is sharp there too.
    const n = loose ? 4 : small ? 1 : 2, [tw, td] = n > 1 ? [Math.ceil(W / n), Math.ceil(D / n)] : [W, D];
    this.px = Math.min(small ? 32 : 44, 4070 / Math.max(tw, td));
    if (n > 1) this.px = Math.floor(this.px);
    const flats = sheets();
    for (let i = 0; i < n * n; i++) {
      const X = (i % n) * tw, Z = Math.floor(i / n) * td, area: art.Area = [X, Z, Math.min(tw, W - X), Math.min(td, D - Z)];
      if (area[2] <= 0 || area[3] <= 0) continue;
      const atlas = new Atlas(area[2] * this.px + 16, area[3] * this.px + 24, false, 4), spot = atlas.add(this.paint(area)), lay = new Shapes(stage, atlas, false);
      atlas.map.anisotropy = SLANT;
      const { l, r, t, b } = spot, [X1, Z1] = [X + area[2], Z + area[3]], u = (x: number) => l + ((r - l) * (x - X)) / area[2], v = (z: number) => t + ((b - t) * (z - Z)) / area[3];
      for (const [a, c, e, f, k] of flats) {
        // They overlap a little, so that nothing shows between them.
        const [x0, x1, z0, z1] = [Math.max(a - 0.004, X), Math.min(c + 0.004, X1), Math.max(e - 0.004, Z), Math.min(f + 0.004, Z1)], y = LEVELS[k];
        if (x1 - x0 > 1e-6 && z1 - z0 > 1e-6) lay.face([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], { l: u(x0), r: u(x1), t: v(z0), b: v(z1) });
      }
      lay.weld(); this.tiles.push({ atlas, at: spot, area });
    }

    this.sat();
    const guests = 30, room = this.sitters.length + (loose ? 400 : ROOM ? MOB - 20 : 0), all = Math.round(cast.height / CELL.h);
    // Two columns, so that it stays far below what any phone can take.
    this.folk = new Atlas((CELL.w * 9 + 4) * 2 + 8, (CELL.h + 4) * Math.ceil((guests + SEATS.length + 2 + LOOKS) / 2) + 8, true, 2);
    const rest = Array.from({ length: all }, (_, i) => i).filter((i) => i !== row).sort((a, b) => art.chance(a, 5) - art.chance(b, 5));
    // There are more of them than animals, so some come twice.
    for (let i = 0; i <= guests + SEATS.length + LOOKS; i++) this.faces.push(this.folk.add(this.strip(i ? rest[(i - 1) % rest.length] : row)));
    for (let i = 1; i <= guests + SEATS.length; i++) this.plain.set(rest[(i - 1) % rest.length], i);
    const extra = this.folk.add(extras());
    this.people = new Cards(stage, this.folk, guests + 12 + room + (FRIENDS + 1) * 4, 'stand');
    this.behind = new Cards(stage, this.folk, 1 + FRIENDS, 'stand', false, true, 0, { hide: false });
    for (let i = 0; i < guests; i++) {
      const p = PLACES[(i * 5 + 2) % (PLACES.length - 1)], g: Guest = { x: p.at[0] + art.chance(i, 1) * 2 - 1, z: p.at[1] + 0.8, way: 2, step: 0, moves: false, look: i + 1, path: [], wait: art.chance(i, 2) * 6, speed: 2.4 + art.chance(i, 3) * 1.6 };
      push(g);
      this.guests.push(g);
    }

    const a = (this.marks = new Atlas(1024, 1536, false, 8)), add = (n: string, c: HTMLCanvasElement) => { this.m[n] = a.add(c); };
    for (let i = 0; i < 5; i++) add(`gem${i}`, art.gem(i));
    add('wheel', art.wheel(512)); add('soap', art.soap());
    add('shade', art.glow('#1b0d22b0')); TINTS.forEach((c, i) => add(`ring${i}`, art.ring(c))); add('arrow', art.arrow()); add('bubble', art.bubble()); add('hoop', art.ball('hoop')); add('foot', art.ball('foot'));
    add('warm', art.glow('#ffd9a066')); add('letter', art.letter()); for (let i = 1; i <= 3; i++) add(`cup${i}`, art.cup(i)); for (let i = 0; i < 4; i++) add(`popup${i}`, art.popup(i));
    this.names = new Cards(stage, this.room.signs, PLACES.length + (loose ? 200 : 4), 'lie');
    this.glows = new Cards(stage, a, 92 + FRIENDS + room, 'lie');
    this.flat = new Cards(stage, a, 80 + FRIENDS * 2 + room, 'lie');
    this.things = new Cards(stage, a, 200 + FRIENDS + room, 'stand');
    this.icons = new Cards(stage, a, 4, 'face', false, true);
    this.lights = new Blocks(stage, Math.max(3200, this.room.bulbs.length + 900) + (loose ? 6000 : 0), false);
    this.bits = new Blocks(stage, 540 + room * 4);
    this.fx = new Fx(this.bits, this.lights, this.things, this.people, extra, this.m.soap);
  }
  get calm(): boolean { return this.how.calm; }
  tune(how: Tune): void {
    const other = how.shadows !== this.how.shadows;
    this.how = how; this.share = 1; this.slow = []; this.tried = 0;
    if (other) this.lay();
    this.size(this.w, this.h);
  }
  /** How sharp it is by itself, as a share of what it could be, and how long the last pictures took. */
  private share = 1;
  private slow: number[] = [];
  private tried = 0;
  /** What `pace` has found out, for the hall that is made anew after a game. Otherwise it would be slow again until it knows. It begins one step sharper, in case the phone was only hot. */
  get eased(): readonly [share: number, tried: number] { return [this.share, this.tried]; }
  set eased([share, tried]) { this.share = Math.min(1, share / 0.86); this.tried = tried; }
  /** Rather less sharp than slow. If that does not help, it is not the graphics card, such as when a phone saves its battery. */
  pace(ms: number): void {
    if (this.how.sharp || this.tried < 0 || ms > 200) return;
    this.slow.push(ms);
    if (this.slow.length < 50) return;
    // The middle one: a single hitch is no reason.
    const now = this.slow.sort((a, b) => a - b)[30];
    this.slow = [];
    if (this.tried && now > this.tried * 0.96 && this.share < 0.8) { this.tried = -1; this.share = 1; this.refit(); return; }
    if (now < 18.5) { this.tried = 0; return; }
    if (this.share <= 0.45) { this.tried = -1; return; }
    if (!this.tried) this.tried = now;
    this.share *= 0.86; this.refit();
  }

  /** Another size empties the picture, so it is drawn again at once. Otherwise it would be black for a moment. */
  private refit(): void { this.size(this.w, this.h); this.stage.render(); }

  /** Somebody else has come, or looks different now. */
  friend(id: number, row: number, tint: number, away = false, cup = 0, on: Outfit = {}, has: readonly Tool[] = []): void {
    let f = this.friends.get(id);
    const fresh = !f;
    if (!f) {
      if (this.friends.size >= FRIENDS) return;
      f = { ...DOOR, y: 0, way: 2, step: 0, moves: false, row, face: 0, tint, away, cup, on, has, to: { ...DOOR, y: 0 } };
      this.friends.set(id, f);
    }
    const other = JSON.stringify(on) !== JSON.stringify(f.on);
    f.tint = tint; f.away = away; f.cup = cup; f.on = on; f.has = has;
    if (fresh || other || row !== f.row) { f.face = 0; f.face = this.faceOf(row, on); }
    f.row = row;
  }
  /** Those who look the same share one picture. With too many different ones somebody is seen without what they have on. */
  private faceOf(row: number, on: Outfit): number {
    const look = JSON.stringify([row, on]), first = this.guests.length + SEATS.length + 1, used = new Set([...this.friends.values()].map((o) => o.face));
    let i = this.looks.indexOf(look);
    if (i >= 0) return first + i;
    if (this.friends.size >= 8 && !Object.keys(on).length && this.plain.has(row)) return this.plain.get(row)!;
    i = Array.from({ length: LOOKS }, (_, n) => n).findIndex((n) => !used.has(first + n));
    if (i < 0) return this.plain.get(row) ?? 1;
    this.looks[i] = look;
    this.folk.swap(this.faces[first + i], this.strip(row, on));
    return first + i;
  }
  unfriend(id: number): void { this.friends.delete(id); this.fx.forget(id); }
  /** Something that somebody has just let off. Oneself has the number -1. */
  burst(id: number, what: string): void { const b = id < 0 ? this.me : this.friends.get(id); if (b) this.fx.burst(what, { ...b, y: b.y!, size: 1 }, this.calm); }
  /** Where somebody else is now. Whoever is far from there jumps. */
  place(id: number, x: number, z: number, way: number, moves: boolean, y = NaN): void {
    const f = this.friends.get(id);
    if (!f || ![x, z].every(Number.isFinite)) return;
    f.to = { x: Math.max(0, Math.min(W, x)), z: Math.max(0, Math.min(D, z)), y: 0 };
    f.to.y = Number.isFinite(y) ? Math.max(0, Math.min(12, y)) : lift(f.to.x, f.to.z);
    if (!moves) f.way = ([0, 1, 2, 3].includes(way) ? way : 0) as Way;
    if (Math.hypot(f.to.x - f.x, f.to.z - f.z) > 5) Object.assign(f, f.to);
  }
  /** Where the names go, on the screen. Oneself has the number -1. */
  heads(): { id: number; x: number; y: number }[] {
    if (this.tour) return [];
    return [[-1, this.me, this.row, this.on, this.has] as const, ...[...this.friends].map(([id, f]) => [id, f, f.row, f.on, f.has] as const)].flatMap(([id, b, row, on, has]) => { const at = this.stage.spot(b.x, b.y + TALL * LEAN * (this.height(row, on) - 0.055) * sizeOf(has) + 0.1 + (has.includes('balloon') ? 1 : has.includes('board') ? 0.3 : 0) + this.sits(b), b.z); return at ? [{ id, x: at[0], y: at[1] }] : []; });
  }
  private lay(): void { for (const t of this.tiles) t.atlas.swap(t.at, this.paint(t.area)); this.stale.clear(); }
  private paint(area: art.Area): HTMLCanvasElement {
    const c = art.floor(this.px, this.words.signs, this.words.zones, area);
    if (this.how.shadows) { const g = c.getContext('2d')!; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.imageSmoothingQuality = 'high'; g.drawImage(this.room.shadow(Math.min(20, this.px / 2), area), 0, 0, c.width, c.height); g.restore(); }
    return c;
  }
  /** How much of its picture an animal fills, from the feet up, so that a name sits right over its ears. */
  private tall = new Map<string, number>();
  private height(row: number, on: Outfit): number {
    const key = `${row} ${on.hat ?? ''}`;
    let k = this.tall.get(key);
    if (k === undefined) {
      const d = this.strip(row, { hat: on.hat }).getContext('2d')!.getImageData(0, 0, CELL.w, CELL.h).data;
      let y = 0;
      while (y < CELL.h - 8 && !d.subarray(y * CELL.w * 4, (y + 1) * CELL.w * 4).some((v, i) => i % 4 === 3 && v > 128)) y++;
      this.tall.set(key, (k = 1 - y / CELL.h));
    }
    return k;
  }
  private strip(row: number, on: Outfit = {}): HTMLCanvasElement { return dress(this.cast, row, this.ids[row], on); }
  /** Another animal, or the same in other clothes. */
  become(row: number, on: Outfit): void { if (row === this.row && JSON.stringify(on) === JSON.stringify(this.on)) return; this.row = row; this.on = { ...on }; this.folk.swap(this.faces[0], this.strip(row, on)); this.bump = 1; }
  score(pic: HTMLCanvasElement): void { this.room.score(pic); }
  say(w: Words): void { this.words = w; this.room.say(w.signs); this.room.score(w.board); this.lay(); }
  size(w: number, h: number): void {
    this.w = w; this.h = h;
    const all = w * h * Math.min(devicePixelRatio || 1, 2) ** 2;
    this.stage.sharp = this.how.sharp || Math.min(1, Math.sqrt(PIXELS / all)) * this.share;
    this.stage.resize(w, h);
    // At least so much to the sides, and so much from top to bottom.
    const k = 2 * Math.tan((this.fov * Math.PI) / 360);
    this.far = Math.max(18 / k, 13 / ((k * w) / h)) * this.how.zoom;
    this.cam.d = this.far;
  }
  /** Everybody, for the map. */
  who(): { x: number; z: number; tint: string; me?: boolean }[] { return [{ x: this.me.x, z: this.me.z, tint: TINTS[this.tint], me: true }, ...[...this.friends.values()].map((f) => ({ x: f.x, z: f.z, tint: TINTS[f.tint] }))]; }
  /** Puts one inside of the door, as whoever has just come in. */
  arrive(): void { this.stand('exit'); Object.assign(this.me, DOOR); this.fresh = true; this.here = null; }
  /** Whoever has just come in stands at the way out, which is not offered before they have been elsewhere. */
  private fresh = true;
  private find(): Place | null { const p = near(this.me.x, this.me.z); if (p?.of !== 'exit') this.fresh = false; return this.fresh ? null : p; }
  /** Puts one in front of a place. */
  stand(id: string): void {
    const [x, z] = placeOf(id).at;
    Object.assign(this.me, { x, z, y: lift(x, z), way: 2, moves: false });
    this.rises = this.leaps = 0; this.up = false;
    this.path = []; this.goal = null; this.seat = null;
    this.cam.x = x; this.cam.z = z; this.cam.y = lift(x, z);
    this.fresh = false; this.here = near(x, z);
  }
  go(x: number, z: number, goal: string | null = null): void { this.rise(); this.path = route(this.me.x, this.me.z, x, z); this.goal = goal; this.stuck = 0; }
  /** Sits down on the free chair of this place that is nearest to `by`. */
  sit([x, z]: [number, number] = [this.me.x, this.me.z]): boolean {
    const all = CHAIRS.filter((c) => c.place === this.here?.id && !c.taken && ![...this.friends.values()].some((f) => Math.hypot(f.to.x - c.x, f.to.z - c.z) < 0.5));
    const c = all.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!c) return false;
    this.halt();
    this.seat = c; this.bump = 1;
    Object.assign(this.me, { x: c.x, z: c.z, y: lift(c.x, c.z), way: c.way });
    this.rises = 0; this.up = false;
    return true;
  }
  rise(): void { if (!this.seat) return; [this.me.x, this.me.z] = this.seat.out; this.me.y = lift(...this.seat.out); this.seat = null; this.here = this.find(); }
  /** Jumps, as soon as there is something under one's feet. */
  leap(): void { this.rise(); this.leaps = 0.14; }
  /** How high somebody sits. */
  private sits(b: Body): number { return b.moves ? 0 : chairAt(b.x, b.z)?.h ?? 0; }
  /** Empties what one has in one's hand. */
  drink(): void { this.sipped = this.cup; this.sip = 0.8; this.cup = 0; }
  halt(): void { this.path = []; this.goal = null; this.me.moves = false; }

  /** What is under a finger: a place, by what stands there or its rug, or a spot on the floor. */
  under(px: number, py: number): { place: Place | null; at: [number, number]; bare?: boolean } | null {
    const k = Math.tan((this.fov * Math.PI) / 360), u = ((px / this.w) * 2 - 1) * k * (this.w / this.h), v = (1 - (py / this.h) * 2) * k;
    const s = Math.sin(TILT), c = Math.cos(TILT), eye = this.eye(), dy = v * c - s, dz = -c - v * s;
    // Along the line of sight down to the floor that it meets first: a gallery hides what is behind it.
    let hit: [number, number] | null = null;
    if (dy < -0.02) for (let y = LEVELS[2] + 0.1; y >= -0.001 && !hit; y -= 0.1) { const t = (y - eye.y) / dy, x = eye.x + u * t, z = eye.z + dz * t; if (lift(x, z) >= y - 0.05) hit = [x, z]; }
    for (const p of PLACES) {
      // What is nearer than it is in front of it.
      if (p.turn || p.id === 'exit' || (hit && hit[1] > p.z + p.d / 2)) continue;
      const y = lift(p.x, p.z), back = p.z - p.d / 2 + 1.2, a = this.stage.spot(p.x - Math.min(2.2, p.w / 2), y + (HIGH[p.of] ?? USUAL_HIGH)[0], back), b = this.stage.spot(p.x + Math.min(2.2, p.w / 2), y + 0.2, back);
      if (a && b && px > a[0] && px < b[0] && py > a[1] && py < b[1]) return { place: p, at: p.at };
    }
    if (!hit || hit[0] < -1 || hit[1] < -1 || hit[0] > W + 1 || hit[1] > D + 1) return null;
    const [x, z] = hit;
    return { place: PLACES.find((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2) ?? null, at: hit, bare: free(x, z) };
  }
  /** The spot under a point of the window at this height. */
  floor(px: number, py: number, y: number): [number, number] {
    // The camera may have gone on since the last picture.
    if (this.free) Object.assign(this.cam, this.free, { y: 0 });
    const k = Math.tan((this.fov * Math.PI) / 360), u = ((px / this.w) * 2 - 1) * k * (this.w / this.h), v = (1 - (py / this.h) * 2) * k, eye = this.eye();
    const t = (y - eye.y) / Math.min(-0.02, v * Math.cos(TILT) - Math.sin(TILT));
    return [eye.x + u * t, eye.z - (Math.cos(TILT) + v * Math.sin(TILT)) * t];
  }
  /** Shows a part of the hall this far from where it was built, until `again`. */
  drag(id: string, x: number, y: number, z: number): void { this.room.drag(id, x, y, z); }
  /** The light as plan.ts has it, and what there is outside. */
  private shone = -1;
  private laid = LOOK.carpet;
  private shine(): void {
    if (this.shone === LOOK.light) return;
    const { air, ...how } = lights(LOOK.light); this.shone = LOOK.light;
    this.stage.air(air); this.stage.light({ ...how, from: SUN, over: [W / 2, D / 2], reach: Math.hypot(W, D) / 2 + 1 });
  }
  /** Builds everything again, where plan.ts says now. */
  again(): void {
    clear(); const areas = this.room.raise(); survey(); this.sat();
    for (const [x, z, w, d] of areas) this.tiles.forEach(({ area: [X, Z, tw, td] }, i) => { if (x < X + tw && x + w > X && z < Z + td && z + d > Z) this.stale.add(i); });
    this.shine(); if (this.laid !== LOOK.carpet) { this.laid = LOOK.carpet; this.tiles.forEach((_, i) => this.stale.add(i)); }
    push(this.me); this.here = this.find();
    for (const g of this.guests) { push(g); g.path = []; g.wait = Math.max(g.wait, 0.5); }
    for (const m of this.mob ?? []) m.does = '';
  }
  /** Where one stands at a place. */
  where(id: string): [number, number] { return placeOf(id).at; }
  /** Where a spot of the floor is on the screen, for tests and for whatever is drawn on top. */
  spot(x: number, z: number, up = 0): [number, number] | null { return this.stage.spot(x, lift(x, z) + up, z); }

  /** One goes on for `dt` seconds. `x` and `z` are the way, at most 1 long. Gives the place that a walk by itself has just led to. */
  walk(dt: number, x: number, z: number): string | null {
    const { me } = this, long = Math.hypot(x, z), SPEED = USUAL * this.fast;
    if (this.seat) { if (long > 0.05) this.rise(); else { me.moves = false; this.here = placeOf(this.seat.place); return null; } }
    let came: string | null = null;
    if (long > 0.05) { this.path = []; this.goal = null; if (long > 1) { x /= long; z /= long; } }
    else if (this.path.length) {
      const [a, b] = this.path[0], far = Math.hypot(a - me.x, b - me.z);
      if (far < SPEED * dt + 0.05) { this.path.shift(); if (!this.path.length) { came = this.goal; this.goal = null; } }
      if (far > 1e-3) { const k = Math.min(1, far / (SPEED * dt)); x = ((a - me.x) / far) * k; z = ((b - me.z) / far) * k; }
    }
    const [ox, oz] = [me.x, me.z];
    me.x += x * SPEED * dt; me.z += z * SPEED * dt;
    push(me);
    const gone = Math.hypot(me.x - ox, me.z - oz);
    me.moves = Math.hypot(x, z) > 0.05;
    if (me.moves) { me.way = facing(x, z, me.way); me.step += Math.max(gone, SPEED * dt * 0.3); }
    this.air(dt);
    // Whoever goes by themselves jumps over what is in the way, and gives up if that does not help.
    if (this.path.length && gone < SPEED * dt * 0.2) { this.stuck += dt; if (this.stuck > 0.15 && this.stuck - dt <= 0.15) this.leap(); if (this.stuck > 0.9) this.halt(); } else if (!this.up) this.stuck = 0;
    if (came) me.way = 2;
    this.here = this.find();
    return came;
  }
  /** Up and down again, onto whatever is there. */
  private air(dt: number): void {
    const { me } = this;
    if (this.leaps > 0) { this.leaps -= dt; if (!this.up) { this.rises = LEAP * (this.has.includes('balloon') ? 1.15 : 1); this.up = true; this.leaps = 0; this.leapt?.(true); } }
    const floor = ground(me.x, me.z, me.y);
    // Down the stairs one stays on one's feet.
    if (!this.up && me.y - floor < 0.3) { me.y = floor; return; }
    this.up = true;
    this.rises -= FALL * dt * (!this.has.includes('balloon') ? 1 : this.rises > 0 ? 0.7 : 0.22); me.y += this.rises * dt;
    if (me.y > floor || this.rises > 0) { me.y = Math.max(me.y, floor); return; }
    if (this.rises < -5) { this.bump = 0.6; this.leapt?.(false); }
    me.y = floor; this.rises = 0; this.up = false;
  }
  /** Told when one takes off, and when one lands. */
  leapt: ((off: boolean) => void) | null = null;
  /** The others go on to where they said they are. */
  private follow(dt: number): void {
    for (const f of this.friends.values()) {
      const dx = f.to.x - f.x, dz = f.to.z - f.z, far = Math.hypot(dx, dz);
      f.moves = far > 0.06;
      f.y += (f.to.y - f.y) * Math.min(1, dt * 16);
      if (!f.moves) continue;
      const go = Math.min(far, Math.max(USUAL * dt, far * dt * 6));
      f.x += (dx / far) * go; f.z += (dz / far) * go; f.step += go;
      f.way = facing(dx, dz, f.way);
    }
  }
  private stroll(dt: number): void {
    this.guests.forEach((g, i) => {
      // Whoever stands makes room for the player and for each other.
      if (g.wait > 0) for (const o of this.tour ? this.guests : [this.me, ...this.friends.values(), ...this.guests]) {
        const far = Math.hypot(g.x - o.x, g.z - o.z);
        if (o === g || far > 1.35) continue;
        const a = far > 0.05 ? Math.atan2(g.z - o.z, g.x - o.x) : i;
        g.x += Math.cos(a) * dt * 2; g.z += Math.sin(a) * dt * 0.8; push(g);
      }
      if (g.wait > 0) {
        g.wait -= dt; g.moves = false;
        if (g.wait <= 0) {
          const p = PLACES[Math.floor(Math.random() * (PLACES.length - 1))];
          g.path = route(g.x, g.z, p.at[0] + (Math.random() - 0.5) * (p.w - 2), p.at[1] + 0.3 + Math.random());
          if (!g.path.length) g.wait = 2 + i * 0.1;
        }
        return;
      }
      const to = g.path[0], far = Math.hypot(to[0] - g.x, to[1] - g.z), go = g.speed * dt;
      g.moves = true; g.step += go; g.way = facing(to[0] - g.x, to[1] - g.z, g.way);
      if (far <= go) { g.path.shift(); if (!g.path.length) { g.wait = 4 + Math.random() * 9; g.way = 2; } } else { g.x += ((to[0] - g.x) / far) * go; g.z += ((to[1] - g.z) / far) * go; }
    });
  }

  private eye(): { x: number; y: number; z: number } { const { x, y, z, d } = this.cam; return { x, y: y + 0.6 + Math.sin(TILT) * d, z: z + Math.cos(TILT) * d }; }
  private body(cards: Cards, face: number, way: Way, frame: number, x: number, y: number, z: number, fade = 1, k = 1, size = 1): void {
    const s = this.faces[face], u = (s.r - s.l) / 9, col = (way === 0 ? 0 : way === 2 ? 6 : 3) + frame, h = TALL * LEAN * k * size;
    // The feet are a little above the lower edge of the picture.
    cards.put({ x, y: y - h * 0.055, z: z + 0.1, w: ((TALL * CELL.w) / CELL.h) * 1.12 * (2 - k) * size, h, spot: { l: s.l + col * u, r: s.l + (col + 1) * u, t: s.t, b: s.b }, flip: way === 3, fade });
  }
  private stepOf(b: Body): number { return b.moves ? [1, 0, 2, 0][Math.floor(b.step * 2.1) % 4] : 0; }

  /** A picture. The hall lives on by itself, without `calm` people having to see it jump. */
  draw(dt: number): void {
    // A piece of the floor in every picture, so that none takes long.
    for (const i of this.stale) { const t = this.tiles[i]; t.atlas.swap(t.at, this.paint(t.area)); this.stale.delete(i); break; }
    const { me, room, cam } = this;
    if (!this.calm) this.t += dt;
    const t = this.t;
    if (this.mob) this.crowd(dt); else if (!this.calm && !this.free && !ROOM) this.stroll(dt);
    this.follow(dt);
    this.spin += dt * (this.here?.of === 'wheel' ? 3 : 0.35) * (this.calm ? 0 : 1);
    this.sip = Math.max(0, this.sip - dt);
    this.bump = Math.max(0, this.bump - dt * 2.5);

    // The camera goes along, a little towards the place one is at, and further away in the open. It stays in the house.
    const wide = (this.w / this.h) * Math.tan((this.fov * Math.PI) / 360) * cam.d, high = Math.tan((this.fov * Math.PI) / 360) * cam.d;
    const inside = (v: number, half: number, least: number, most: number) => (most - least < half * 2 ? (least + most) / 2 : Math.max(least + half, Math.min(most - half, v)));
    const p = this.tour || this.free ? null : this.here, up = lift(me.x, me.z), great = p?.of === 'wheel', tx = inside(p ? me.x * 0.6 + p.x * 0.4 : me.x, wide * 0.92, -2, W + 2), tz = Math.max(3, Math.min(D - high * 0.8, (p ? me.z * 0.7 + p.z * 0.3 : me.z) - (this.w < this.h ? -0.6 : 0.6)));
    const part = (v: number) => Math.max(0, Math.min(1, v)), open = ROOM ? 0 : part((36 - Math.hypot(me.x - MID, (me.z - MIDZ) * 0.8)) / 10);
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 5);
    if (this.free) Object.assign(cam, this.free, { y: 0 });
    else if (this.tour) { // Once around the fountain and back in about two minutes, over the heads of everybody.
      if (!this.calm) this.toured += dt;
      const a = this.toured * 0.055 + 0.9;
      cam.x = MID + Math.sin(a) * (ROOM ? W * 0.16 : 24); cam.z = MIDZ - 3 + Math.cos(a) * (ROOM ? 2 : 11); cam.y = 1; cam.d = this.far * 1.35;
    } else {
      cam.x += (tx - cam.x) * k; cam.z += (tz - cam.z) * k; cam.y += (up + (great ? 3.4 : 0) - cam.y) * k;
      cam.d += ((great ? 1.3 : p ? 0.94 : 1) * (1 + 0.28 * open) * this.far - cam.d) * (this.calm ? 1 : 1 - Math.exp(-dt * 2.5));
    }
    this.stage.look({ ...this.eye(), yaw: 0, pitch: -TILT, fov: this.fov });

    const sets = [this.people, this.behind, this.names, this.glows, this.flat, this.things, this.icons, this.lights, this.bits];
    for (const s of sets) s.begin();
    const seen = (x: number, z: number, r = 3) => Math.abs(x - cam.x) < wide * 1.5 + r && z - cam.z > -high * 3.2 - r && z - cam.z < high * 2 + r;
    const dark = (x: number, y: number, z: number, r = 0.62) => this.glows.put({ x, y: y + 0.03, z, w: r * 2, h: r * 1.5, spot: this.m.shade });

    // The players, oneself also through whatever stands in front.
    const flies = (b: Body) => b.y! > ground(b.x, b.z, b.y!) + 0.15;
    const puff = 1 + Math.sin(this.bump * Math.PI) * 0.25, hop = (b: Body) => (b.moves && !flies(b) ? Math.abs(Math.sin(b.step * 3.3)) * 0.07 : 0);
    const player = (b: Body, face: number, tint: number, k: number, fade: number, ring: boolean, cup: number, id: number, on: Outfit, has: readonly Tool[]) => {
      const y = ground(b.x, b.z, b.y!), size = sizeOf(has), rides = has.includes('board') && !this.sits(b), up = b.y! + this.sits(b) + (rides ? 0.36 : 0), frame = rides ? 0 : flies(b) ? 1 : this.stepOf(b);
      this.fx.with(id, { x: b.x, y: up, z: b.z, way: b.way, moves: b.moves, size }, on.pal, rides ? has : has.filter((h) => h !== 'board'), performance.now() / 1000, dt);
      this.body(this.people, face, b.way, frame, b.x, up + (rides ? 0 : hop(b)), b.z, 1, k, size);
      this.body(this.behind, face, b.way, frame, b.x, up + (rides ? 0 : hop(b)), b.z, fade, k, size);
      if (cup) this.things.put({ x: b.x + [0.46, 0.5, 0.62, -0.5][b.way] * size, y: up + 0.42 * size + hop(b), z: b.z + 0.2, w: 0.42, h: 0.72, spot: this.m[`cup${cup}`] });
      dark(b.x, y, b.z, 0.7 * size);
      if (ring) this.flat.put({ x: b.x, y: y + 0.045, z: b.z, w: 1.5, h: 1.15, spot: this.m[`ring${tint}`], fade: 0.95 });
    };
    if (!this.tour && !this.free) {
      player(me, 0, this.tint, puff, 0.32, !p, this.cup, -1, this.on, this.has);
      const [sx, sz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][me.way], y = me.y;
      // The last sip, with the head back, and the dust of somebody in a hurry.
      if (this.sip > 0) this.things.put({ x: me.x + sx * 0.3, y: y + this.sits(me) + 0.85 + Math.sin(this.sip * 9) * 0.05, z: me.z + 0.25, w: 0.42, h: 0.72, spot: this.m[`cup${this.sipped}`], tip: me.way === 3 ? -0.9 : 0.9 });
      if (this.fast > 1 && me.moves && !this.up && !this.calm) for (let i = 0; i < 4; i++) { const c = (t * 3 + i / 4) % 1; this.bits.put(me.x - sx * (0.4 + c * 1.1) + Math.sin(i * 5) * 0.22 * (sz ? 1 : 0.2), y + 0.12 + c * 0.35, me.z - sz * (0.4 + c * 1.1) + Math.cos(i * 5) * 0.16, 0.2 * (1 - c), 0.2 * (1 - c), 0.2 * (1 - c), i % 2 ? '#fff6d0' : '#ffd23f'); }
      for (const [id, f] of this.friends) player(f, f.face, f.tint, 1, 0.2, true, f.cup, id, f.on, f.has);
    }
    if (!this.free && !ROOM) for (const g of this.guests) if (seen(g.x, g.z)) { const h = lift(g.x, g.z); this.body(this.people, g.look, g.way, this.stepOf(g), g.x, h + (g.moves ? Math.abs(Math.sin(g.step * 3.3)) * 0.06 : 0), g.z); dark(g.x, h, g.z); }
    const sitter = (i: number, q: Place, face: number): void => {
      const [id, dx, h, dz, way, does] = SEATS[i];
      if (!seen(q.x, q.z, 6)) return;
      let [x, up, z, w, frame] = [dx, lift(q.x, q.z) + h, dz, way as number, 0];
      if (does === 'hop') { const s = Math.max(0, Math.sin(t * 3 + i * 1.9)); up += s * 0.35; x += Math.sin(t * 0.9 + i) * 0.25; frame = s > 0.1 ? 1 : 0; }
      if (does === 'climb') { const c = (t * 0.22) % 1; up += c < 0.86 ? (c / 0.86) * 5 : 5 * (1 - (c - 0.86) / 0.14); x += Math.sin(t * 2) * 0.35; frame = 1 + (Math.floor(t * 5) % 2); }
      if (does === 'run' && id === 'run') frame = [1, 0, 2, 0][Math.floor(t * 9) % 4];
      if (does === 'run' && id === 'football') { const s = Math.sin(t * 1.3 + (dx > 0 ? 0.4 : 0)); x = s * 1.9 + dx * 0.55; z += Math.cos(t * 0.8 + i) * 0.7; w = Math.cos(t * 1.3 + (dx > 0 ? 0.4 : 0)) > 0 ? 1 : 3; frame = [1, 0, 2, 0][Math.floor(t * 9) % 4]; }
      [x, z] = spun(q, x, z);
      this.body(this.people, face, ((w + q.turn) % 4) as Way, frame, x, up, z);
      if (h < 0.1 && does !== 'climb') dark(x, lift(x, z), z);
    };
    for (const [i, q] of this.sitters) sitter(i, q, this.guests.length + 1 + i);
    if (!this.free) for (const g of this.mob ?? []) {
      const q = g.seat >= 0 && PLACES.find((o) => o.id === g.at); if (q) { sitter(g.seat, q, g.look); continue; }
      if (seen(g.x, g.z)) { this.body(this.people, g.look, g.way, this.stepOf(g), g.x, g.h + (g.moves ? Math.abs(Math.sin(g.step * 3.3)) * 0.06 : 0), g.z); if (!g.h) dark(g.x, 0, g.z); }
    }
    // Out of order.
    if (ROOM && this.mob) for (const id of this.down) { const q = PLACES.find((o) => o.id === id); if (q && seen(q.x, q.z)) this.things.put({ x: q.x, y: 1.5 + Math.abs(Math.sin(t * 3)) * 0.25, z: q.z + 1.2, w: 1.5, h: 1.15, spot: this.m.popup1, tip: Math.sin(t * 9) * 0.05 }); }

    // Lights that run along the signs.
    room.bulbs.forEach(([x, y, z, of], i) => { if (room.moved?.id === of) { const { by } = room.moved; x += by[0]; y += by[1]; z += by[2]; } if (seen(x, z)) this.lights.put(x, y, z, 0.13, 0.13, 0.13, (i + Math.floor(t * 5)) % 3 ? '#c97a3a' : '#fff6d0'); });
    for (const q of PLACES) {
      if (!seen(q.x, q.z, 5)) continue;
      const [x, z] = [q.x, q.z], up = lift(x, z), on = q === p;
      // Where one stands, the card says it, and one would stand on the letters.
      if (onFloor(q.of) && !on) { const s = this.room.names[q.of], w = Math.min(q.w - 1.2, 6.2); if (s) this.names.put({ x, y: up + 0.045, z: z + q.d / 2 - 1.1, w, h: w * 0.2, spot: s }); }
      if (on && !this.seat) {
        const s = 1 + Math.sin(t * 5) * 0.06;
        this.flat.put({ x: q.at[0], y: lift(...q.at) + 0.05, z: q.at[1] - (q.turn ? 0 : 0.1), w: 2.5 * s, h: 1.7 * s, spot: this.m[`ring${this.tint}`], fade: 0.95 });
        if (q.id !== 'exit') this.icons.put({ x: spun(q, 0, 0.6 - (q.turn & 1 ? q.w : q.d) / 2)[0], y: up + (HIGH[q.of] ?? USUAL_HIGH)[1] + Math.sin(t * 4) * 0.14, z: spun(q, 0, 0.6 - (q.turn & 1 ? q.w : q.d) / 2)[1], w: 0.85, h: 0.85, spot: this.m.arrow });
      }
      this.moving(q, x, up, z, t);
    }
    if (!this.free && (!ROOM || W > 100)) this.chandeliers(t, seen);
    // Water.
    for (const f of ROOM ? PLACES.filter((p) => p.of === 'spring') : [ATRIUM]) if (seen(f.x, f.z, 5)) for (let i = 0; i < 96; i++) {
      // From the top into the middle bowl, and from that one into the basin.
      const low = i % 2, a = i * 2.39996, c = (t * 0.55 + i / 96 * 7) % 1, far = low ? 1.9 + c * 1 : 0.3 + c * 1.35, y = low ? 1.5 + Math.sin(c * Math.PI) * 0.25 - c * 0.9 : 2.75 + Math.sin(c * Math.PI) * 1.15 - c * 1.2;
      this.bits.put(f.x + Math.cos(a) * far, y, f.z + Math.sin(a) * far, 0.13, 0.2, 0.13, i % 3 ? '#a9e6f8' : '#ffffff', a);
    }
    this.fx.draw(dt);
    for (const s of sets) s.end();
    this.stage.render();
  }
  /** Rings of crystal. The one that would be in front of the player goes out of the way. */
  private chandeliers(t: number, seen: (x: number, z: number, r: number) => boolean): void {
    for (const [dx, dz, y, r] of CRYSTAL) {
      const [x, z] = [MID + dx, MIDZ + dz]; if (!seen(x, z, 12)) continue;
      // What hangs is drawn as far up the screen as it hangs high.
      const { me } = this, near = this.tour ? 9 : Math.hypot((me.x - x) * 0.8, me.z - lift(me.x, me.z) * 1.24 - (z - y * 1.24)), k = Math.max(0, Math.min(1, (near - r - 2.6) / 3));
      if (k <= 0) continue;
      const put = (r: number, y: number, n: number, high: number, slow: number) => { for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, on = Math.sin(t * 1.7 + i * 2.4 + r * 3) > slow;
        this.lights.put(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.16 * k, high * k, 0.16 * k, on ? '#fffdf0' : i % 2 ? '#ffdf9a' : '#f3c873', a);
      } };
      const n = Math.round(r * 13); put(r, y, n, 0.66, 0.55); put(r * 0.66, y - 0.55, Math.round(n * 0.65), 0.74, 0.55); put(r * 0.32, y - 1.15, Math.round(n * 0.33), 0.84, 0.5);
    }
  }
  /** What moves at a place. */
  private moving(q: Place, x: number, y: number, z: number, t: number): void {
    const { m } = this, id = q.of;
    let things: Pick<Cards, 'put'> = this.things, bits: Pick<Blocks, 'put'> = this.bits;
    if (q.turn) { // The same around the middle of the place.
      const by = (a: number, b: number) => spun(q, a - x, b - z), odd = q.turn & 1;
      things = { put: (c) => { const [a, b] = by(c.x, c.z); this.things.put({ ...c, x: a, z: b }); } };
      bits = { put: (a, h, b, w, t, d, c, r) => { const [u, v] = by(a, b); this.bits.put(u, h, v, odd ? d : w, t, odd ? w : d, c, r); } };
    }
    if (id === 'wheel') {
      if (q.turn) return; // It turns around its middle, but a card stands on its edge.
      const { r } = WHEEL, a = -this.spin, cy = y + WHEEL.y, cz = z + WHEEL.z + 0.12;
      things.put({ x: x + Math.sin(a) * r, y: cy - Math.cos(a) * r, z: cz, w: r * 2, h: r * 2, spot: m.wheel, tip: a });
      bits.put(x, cy + r - 0.5, cz + 0.2, 0.6, 1.3, 0.3, '#ffd447');
    } else if (id === 'tide') for (let i = 0; i < 7; i++) {
      const a = t * 0.55 + i * 0.9, r = 1.6 + (i % 2) * 0.5;
      things.put({ x: x + Math.cos(a) * r, y: y + 0.5 + (i % 3) * 0.5 + Math.sin(t * 2.4 + i) * 0.14, z: z + Math.sin(a) * 0.9, w: 0.72, h: 0.56, spot: i % 3 ? m[`popup${i % 4}`] : m.letter, tip: Math.sin(t * 3 + i) * 0.1 });
    } else if (id === 'bubbles') for (let i = 0; i < 5; i++) {
      const s = 0.5 + ((t * 0.45 + i * 0.21) % 1) * 0.35;
      things.put({ x: x - 1.93 + ((i * 3) % 8) * 0.55, y: y + 0.56, z: z - 1.5 + ((i * 2) % 5) * 0.56, w: s, h: s * 1.25, spot: m.bubble });
    } else if (id === 'hoops') {
      const c = (t * 0.55) % 1, u = Math.min(1, c / 0.6), v = Math.max(0, (c - 0.6) / 0.4);
      const [bx, by] = v ? [x - 3.42 + v * 4.6, Math.abs(Math.cos(v * Math.PI * 2.5)) * 1.9 * (1 - v * 0.7)] : [x + 1.2 - u * 4.62, 1.3 + u * 1 + Math.sin(u * Math.PI) * 1.8];
      things.put({ x: bx, y: y + by, z: z + 0.42, w: 0.46, h: 0.58, spot: m.hoop, tip: t * 4 % 0.6 });
    } else if (id === 'football') {
      things.put({ x: x + Math.sin(t * 1.3 + 0.22) * 2.2, y: y + 0.03 + Math.abs(Math.sin(t * 5)) * 0.18, z: z + 0.75 + Math.cos(t * 0.8) * 0.6, w: 0.4, h: 0.5, spot: m.foot });
    } else if (id === 'unpack') for (let i = 0; i < 3; i++) things.put({ x: x - 1.3 + i * 1.3 + Math.sin(t * (1 + i * 0.3) + i) * 0.5, y: y + 0.55 + (i % 2) * 0.35, z: z - 1.6, w: 0.85, h: 0.7, spot: m[`popup${i + 1}`] });
    else if (id === 'legion') for (let i = 0; i < 12; i++) { const c = (t * 0.13 + i / 12) % 1, l = (i % 3) - 1; bits.put(x + l * 1.65 + ((i * 7) % 5 - 2) * 0.16, y + 0.75 + Math.abs(Math.sin(t * 8 + i)) * 0.07, z + 0.75 - c * 1.9, 0.18, 0.2, 0.18, ['#ffb21f', '#e8483f', '#4f9cff'][Math.floor(i / 3) % 3]); }
    else if (id === 'plug') for (let i = 0; i < 6; i++) { const c = (t * 1.6 + i / 6) % 1, a = i * 2.4; bits.put(x + Math.cos(a) * c * 0.5, y + 0.2 + c * 0.6, z + 0.62 + Math.sin(a) * c * 0.3, 0.1 * (1 - c), 0.1 * (1 - c), 0.1 * (1 - c), i % 2 ? '#fff6d0' : '#ffd23f'); }
    else if (id === 'history') for (let i = 0; i < 6; i++) { const c = (t * 0.9 + i / 6) % 1; bits.put(x - 1.4 + Math.sin(i * 2.4 + t) * 0.12, y + 0.22 + c * 0.6, z + 0.55, 0.26 * (1 - c), 0.26 * (1 - c), 0.26 * (1 - c), ['#ffd23f', '#f0822c', '#e8483f'][i % 3]); }
    else if (id === 'blockade') for (let i = 0; i < 5; i++) { const c = (t * 0.4 + i / 5) % 1; bits.put(x - 1.95 - c * 0.6, y + 0.37, z - 0.5 + (i % 2 ? 1 : -1) * c * 0.4, 0.2 * (1 - c), 0.04, 0.12, '#ffffff'); }
    else if (id === 'maximize') { const c = (t * 0.35) % 1, s = c < 0.5 ? 0.6 : 0.6 + Math.min(1, (c - 0.5) * 5) * 0.8; things.put({ x: x - 2.75, y: y + 0.6, z: z + 0.6, w: s, h: s * 0.77, spot: m.popup0 }); }
    else if (id === 'hearts') for (let i = 0; i < 3; i++) { const c = (t * 0.3 + i / 3) % 1; bits.put(x + 2.75 + Math.sin(c * 6 + i * 2) * 0.25, y + 1.7 + c * 1, z + 0.6, 0.16 * (1 - c), 0.16 * (1 - c), 0.1, '#ff6a7a'); }
    else if (id === 'combo') { const n = Math.floor(t * 2.4) % 4; bits.put(x + [-2, -0.4, 0.95, 2.3][n], y + [1.15, 0.8, 1.1, 0.7][n] + 0.35 + Math.abs(Math.sin(t * 2.4 * Math.PI)) * 0.5, z - 0.8, 0.26, 0.26, 0.26, '#7fe0c8', t * 3); }
    else if (id === 'run') { const c = (t * 0.3) % 1; bits.put(x + 2.4 - c * 4.8, y + 0.48, z + 0.15, 0.5, 0.2, 0.3, '#fffdf5'); }
    else if (id === 'pinball') {
      // Up from the flippers, off a bumper and to the other side; the flipper under it goes up when it comes.
      const n = Math.floor(t * 0.9), c = (t * 0.9) % 1, s = n % 2 ? 1 : -1, near = Math.min(c, 1 - c), up = Math.sin(c * Math.PI), at = (v: number) => y + 0.93 - v * 0.14;
      const bz = 1.05 - up * 2.1, bx = s * (0.42 - c * 0.84) + Math.sin(c * Math.PI * 2) * 0.35 * s;
      bits.put(x + bx, at(bz) + 0.12, z + bz, 0.15, 0.15, 0.15, '#ffffff', t * 6);
      for (const e of [-1, 1]) bits.put(x + e * 0.36, at(1.2) + 0.08, z + 1.2, 0.46, 0.1, 0.12, '#e8483f', e * ((e === (c < 0.5 ? s : -s) && near < 0.1) ? 0.45 : -0.4));
    }
    else if (id === 'pairs') { const n = Math.floor(((t * 0.5) % 1.5) * 6); for (let i = 0; i < Math.min(5, n); i++) bits.put(x + (i - 2) * 0.5, y + 1.22, z - 0.7, 0.42, 0.09, 0.05, '#ffd447'); }
    else if (id === 'cache') {
      // It drops into the gap, stays a while, bursts into splinters, and the next one comes.
      const c = (t * 0.45) % 1, n = Math.floor(t * 0.45) % 5, gx = x + 1.065, gy = y + 0.61, k = c < 0.25 ? 1 - (c / 0.25) ** 2 : 0;
      if (c < 0.7) things.put({ x: gx, y: gy + k * 1.9, z: z - 0.78, w: 0.69, h: 0.69, spot: m[`gem${n}`] });
      else for (let i = 0; i < 7; i++) { const u = (c - 0.7) / 0.3, a = i * 0.9; bits.put(gx + Math.cos(a) * u * 0.9, gy + 0.3 + Math.sin(a) * u * 0.7 - u * u * 0.5, z - 0.7 + u * 0.3, 0.15 * (1 - u), 0.15 * (1 - u), 0.1, ['#ff5a70', '#ffc800', '#1fd878', '#4aa6ff', '#b55cff'][n], a + u * 6); }
    }
    else if (id === 'gomoku') { const c = (t * 0.35) % 1, h = c < 0.3 ? 1.1 - c * 3.6 : 0.02; if (c < 0.9) bits.put(x + 0.2325, y + 0.67 + h, z - 0.565, 0.18, 0.2, 0.18, '#17211f'); }
    else if (id === 'closeall') { const n = Math.floor(t * 1.6) % 3; things.put({ x: x - 1.9 + n * 1.9, y: y + [1, 1.3, 1][n] + ((t * 1.6) % 1) * 0.7, z: z - 0.7, w: 0.8 * (1 - ((t * 1.6) % 1) * 0.7), h: 0.7 * (1 - ((t * 1.6) % 1) * 0.7), spot: m[`popup${n}`] }); }
  }
}
function facing(x: number, z: number, was: Way): Way {
  // Going at a slant, one goes on looking the way one did.
  const side = was === 1 || was === 3;
  return Math.abs(x) > Math.abs(z) * (side ? 0.75 : 1.3) ? (x > 0 ? 1 : 3) : z > 0 ? 0 : 2;
}
