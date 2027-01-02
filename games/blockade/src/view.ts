// The picture. It only looks at the state of the rules and at what happened in the last step.
import { Atlas, Blocks, Cards, Copies, Sea, Shapes, Stage, type Eye, type Spot } from '../../../shared/engine/solid';
import { BIG, GUARD, HULL, HZ, KINDS, PLANES, SMOKE, SQUAD, type Kind, type Plane } from './data';
import { FLAG, SIDE, coat, flag, type Dress } from './dress';
import { FUNNELS, PIVOT, STAFFS, buildBarrels, buildFlag, buildIslands, buildLoad, buildPlane, buildShip, buildSkin, buildTree, buildTubes, buildTurret } from './models';
import { bow, column, flash, foam, page, planks, puff, runway } from './paint';
import type { Event, Ship, Sim } from './sim';
import { wrap } from './sim';
import { hyp, hyp3 } from '../../../shared/content/hyp';
import { sift } from '../../../shared/content/sift';

interface Pose { x: number; z: number; yaw: number; y: number; pitch: number; roll: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; w: number; h: number; grow: number; t: number; life: number; fade: number; spot: Spot; /** Falls back again. */ heavy?: boolean }
interface Foam { x: number; z: number; w: number; h: number; grow: number; t: number; life: number; turn: number; fade: number; /** Seconds until all of it is there. */ rise: number }
/** Where something flies between two steps. */
export interface Flight { x: number; y: number; z: number; yaw: number; bank: number }
interface Smoke { id: number; x: number; y: number; z: number; w: number; t: number; dark: boolean; pace: number }
/** So many ships there are at most, and so long funnel smoke hangs in the air. */
const SHIPS = 24, HANGS = 7.5;
/** Paper planes would be specks from up here. */
const PAPER = 2.1;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Where the sun stands, seen from anywhere. */
const SUN: [number, number, number] = [-66, 74, -54];
const LOW = '#cfe6f7';
/** One looks down on the battle from the south, always at this angle. Nothing turns it. */
export const SLANT = -0.96, NARROW = 30;

export class View {
  readonly stage: Stage;
  private sea: Sea;
  private atlas = new Atlas(2048, 1024, false, 8);
  private land: Shapes | null = null;
  private trees: Copies;
  private hulls: Copies[][];
  private turrets: Record<Kind, Copies>;
  private barrels: Record<Kind, Copies>;
  private tubes: Partial<Record<Kind, Copies>> = {};
  private planes: Copies;
  private loads: Record<Plane, Copies>;
  private flown = new Map<number, Flight>();
  flights = new Map<number, Flight>();
  private air: Cards;
  private mist: Cards;
  private water: Cards;
  private tracers: Blocks;
  private fish: Blocks;
  private lanes: Blocks;
  private pics: { white: Spot; grey: Spot; black: Spot; flash: Spot; column: Spot; foam: Spot; bow: Spot; runway: Spot; pages: Spot[]; planks: Spot };
  private bits: Bit[] = [];
  private foams: Foam[] = [];
  /** The coats and flags of all ships, a place for each. */
  private wardrobe = new Atlas(2048, 2048, false, 8);
  private skins: { spot: Spot; m: Copies }[] = [];
  private flags: { spot: Spot; m: Copies }[] = [];
  private smokes: Smoke[] = [];
  private smoke: Cards;
  private puffIn: number[] = [];
  private was = new Map<number, { x: number; z: number; yaw: number; aims: number[] }>();
  poses: Pose[] = [];
  private wood: [number, number, number, number][] = [];
  private time = 0;
  private drop = 0;
  private odd = false;
  eye: Eye = { x: 0, y: 40, z: 0, yaw: 0, pitch: -0.3, fov: 50 };
  /** The place in the middle of the picture, which is also where one listens. */
  focus = { x: 0, z: 0 };
  shake = 0;
  /** Whose side one is on. That one is always blue. */
  us: 0 | 1 = 0;
  private side(team: 0 | 1): 0 | 1 { return team === this.us ? 0 : 1; }
  /** One is close to the water behind a ship or planes, and not high above. */
  near = false;
  /** From closer one's own ship is out of the way. */
  glass = false;

  constructor(canvas: HTMLCanvasElement) {
    // Safari, which is every browser on an iPhone, has had whole worlds in the dark with the engine's shadows. There it goes without.
    const safari = /^((?!chrome|chromium|android).)*safari/i.test(navigator.userAgent);
    const st = (this.stage = new Stage(canvas, [30, 21], safari ? 0 : 2048)), a = this.atlas;
    st.reach(4, 6000);
    st.air(LOW, [LOW, 2600, 4800]);
    this.sea = new Sea(st, { deep: '#125a97', shallow: '#1a70a5', mirror: '#9dd0f5', high: '#3885e6', low: LOW, sun: SUN, haze: [2600, 4800], rough: 0.45 });
    this.lit(false);
    this.pics = { planks: a.add(planks()), pages: [0, 1, 2, 3, 4].map((i) => a.add(page(i))), white: a.add(puff('255,255,255')), grey: a.add(puff('150,160,178')), black: a.add(puff('38,45,62')), flash: a.add(flash()), column: a.add(column()), foam: a.add(foam()), bow: a.add(bow()), runway: a.add(runway()) };
    this.trees = new Copies(st, null, 900);
    buildTree(this.trees); this.trees.weld();
    this.hulls = ([0, 1] as const).map((team) => KINDS.map((k) => { const m = new Copies(st, a, 14, true); buildShip(m, k, team, this.pics); m.weld(); return m; }));
    const each = (build: (m: Copies, k: Kind) => void, most: number): Record<Kind, Copies> => Object.fromEntries(KINDS.map((k) => { const m = new Copies(st, null, most, true); build(m, k); m.weld(); return [k, m]; })) as Record<Kind, Copies>;
    this.turrets = each(buildTurret, 80);
    this.barrels = each(buildBarrels, 80);
    for (const k of KINDS) { const t = HULL[k].tubes; if (t) { const m = (this.tubes[k] = new Copies(st, null, 60, true)); buildTubes(m, t.each); m.weld(); } }
    this.planes = new Copies(st, null, 220, true); buildPlane(this.planes); this.planes.weld();
    this.loads = Object.fromEntries(PLANES.map((p) => { const m = new Copies(st, null, 60, true); buildLoad(m, p); m.weld(); return [p, m]; })) as Record<Plane, Copies>;
    this.water = new Cards(st, a, 3600, 'lie');
    this.lanes = new Blocks(st, 240, false, 0.6);
    this.fish = new Blocks(st, 300, false);
    this.tracers = new Blocks(st, 900, false);
    this.air = new Cards(st, a, 1600, 'face');
    this.mist = new Cards(st, a, 900, 'face', false, false, 0.6, { hazy: false });
    this.smoke = new Cards(st, a, 3000, 'face', false, false, 0.6, { hide: false });
    const blank = ([w, h]: readonly [number, number]): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    for (let i = 0; i < SHIPS; i++) this.skins.push({ spot: this.wardrobe.add(blank(SIDE)), m: new Copies(st, this.wardrobe, 1, true) });
    for (let i = 0; i < SHIPS; i++) { const spot = this.wardrobe.add(blank(FLAG)), m = new Copies(st, this.wardrobe, 2, true); buildFlag(m, spot); m.weld(); this.flags.push({ spot, m }); }
    st.ready(a); st.ready(this.wardrobe);
  }
  /** Shadows over all that is in the picture during a battle, and finer ones for a single ship. */
  lit(battle: boolean, reach = 420, near = false): void {
    this.near = near;
    // From up there nothing is near, and with a near end far away what lies on the water stays clearly above it.
    this.stage.reach(near ? 1.5 : battle ? 60 : 4, 6000);
    this.sea.calm(near ? 0.85 : +battle);
    const k = battle ? Math.max(6, reach / 70) : 1; this.stage.light({ sky: '#dff0ff', ground: '#3d6f9e', soft: 1.7, sun: '#fff1d6', hard: 2.6, from: [SUN[0] * k, SUN[1] * k, SUN[2] * k], over: [0, 0], reach: battle ? reach : 56 });
  }
  /** Puts the camera so that this place is in the middle, from so far away. */
  over(x: number, z: number, far: number): void {
    Object.assign(this.focus, { x, z });
    Object.assign(this.eye, { x, y: -Math.sin(SLANT) * far, z: z + Math.cos(SLANT) * far, yaw: 0, pitch: SLANT, fov: NARROW });
  }
  /**
   * From behind and above this ship, whichever way one looks. It goes round along the hull, further away over the bow and
   * the stern than over the sides, so that the ship always fills the same part of the picture. `close` from 0 to 1 takes it
   * up over the masts, where nothing is in the way of what is far off.
   */
  behind(id: number, kind: Kind, yaw: number, pitch: number, fov: number, close: number, aspect: number): void {
    const p = this.poses[id], h = HULL[kind], top = h.above.reduce((m, a) => Math.max(m, a[3]), 0), l = h.long, a = yaw - p.yaw, slim = aspect < 1 ? 1.4 : 1;
    const far = (hyp(Math.cos(a) * l * 0.8, Math.sin(a) * l * 0.35) + 9 + l * 0.8) * slim, back = lerp(far, 2, close), up = lerp(top * 0.75 + far * 0.36, top + 7, close);
    Object.assign(this.focus, { x: p.x, z: p.z });
    Object.assign(this.eye, { x: p.x - Math.sin(yaw) * back, y: up, z: p.z + Math.cos(yaw) * back, yaw, pitch, fov });
  }
  /** From behind the planes, so that one sees all of them. */
  trail(at: { x: number; y: number; z: number; yaw: number }, yaw: number, pitch: number): void {
    Object.assign(this.focus, { x: at.x, z: at.z });
    Object.assign(this.eye, { x: at.x - Math.sin(yaw) * 34, y: at.y + 11, z: at.z + Math.cos(yaw) * 34, yaw, pitch, fov: 58 });
  }
  /** The place on the water under a point of the window, both from -1 to 1, to the right and up. */
  under(u: number, v: number, aspect: number): [x: number, z: number] {
    const t = Math.tan((NARROW * Math.PI) / 360), c = Math.cos(SLANT), n = Math.sin(SLANT), k = this.eye.y / -(v * t * c + n);
    return [this.eye.x + u * t * aspect * k, this.eye.z + (v * t * n - c) * k];
  }
  /** A new sea. */
  reset(sim: Sim, wears: (s: Ship) => Dress): void {
    for (const s of sim.ships) { const { m, spot } = this.skins[s.id]; buildSkin(m, s.kind, spot); m.weld(); this.dress(s, wears(s)); }
    this.smokes = []; this.puffIn = [];
    this.land?.dispose();
    this.land = new Shapes(this.stage, this.atlas, true);
    this.wood = buildIslands(this.land, sim.chart, this.pics);
    this.land.weld();
    this.trees.begin(); for (const [x, y, z, s] of this.wood) this.trees.put(x, y, z, x, 0, 0, s); this.trees.end();
    this.bits = []; this.foams = []; this.was.clear(); this.poses = []; this.shake = 0;
    this.remember(sim);
  }
  /** Another flag and another coat. */
  dress(s: Ship, d: Dress): void { this.wardrobe.swap(this.skins[s.id].spot, coat(d.paint)); this.wardrobe.swap(this.flags[s.id].spot, flag(d.flag, this.side(s.team))); }
  /** Before each step: where everything was. */
  remember(sim: Sim): void { for (const s of sim.ships) this.was.set(s.id, { x: s.x, z: s.z, yaw: s.yaw, aims: s.turrets.map((t) => t.yaw) }); this.flown.clear(); for (const q of sim.air.squads) this.flown.set(q.id, { x: q.x, y: q.y, z: q.z, yaw: q.yaw, bank: -q.turning * 0.65 }); }

  private bit(b: Partial<Bit> & { x: number; y: number; z: number; spot: Spot; w: number }): void {
    if (this.bits.length > 1300) this.bits.shift();
    this.bits.push({ vx: 0, vy: 0, vz: 0, h: b.w, grow: 0, t: 0, life: 1, fade: 1, ...b });
  }
  private foam(f: Partial<Foam> & { x: number; z: number; w: number }): void { if (this.foams.length > 3300) this.foams.shift(); this.foams.push({ h: f.w, grow: 0, t: 0, life: 5, turn: Math.random() * 6, fade: 0.8, rise: 0.2, ...f }); }
  events(sim: Sim, me: number, all = sim.events): void {
    const R = Math.random, p = this.pics;
    for (const e of all) switch (e.e) {
      case 'shot': {
        if (!this.shown(sim, sim.ships[e.id])) break;
        const n = Math.sin(e.yaw), c = -Math.cos(e.yaw), k = e.small ? 0.4 : { dd: 0.7, ca: 1.1, bb: 2, cv: 1 }[sim.ships[e.id].kind];
        this.bit({ x: e.x + n * k, y: e.y + 0.4, z: e.z + c * k, spot: p.flash, w: 2.6 * k, grow: 4 * k, life: 0.13 });
        if (!e.small) for (let i = 0; i < 5; i++) this.bit({ x: e.x + n * k * (0.6 + i * 0.7), y: e.y + 0.4, z: e.z + c * k * (0.6 + i * 0.7), vx: n * (3 + R() * 5) * k, vy: 0.8 + R(), vz: c * (3 + R() * 5) * k, spot: p.grey, w: 1.6 * k, grow: 2.4 * k, life: 1.1 + R() * 0.9, fade: 0.7 });
        if (e.id === me && !e.small) this.shake = Math.min(1, this.shake + k * 0.22);
        break;
      }
      case 'splash': {
        const h = e.small ? 2.4 : { dd: 4, ca: 6.5, bb: 11, cv: 5 }[e.kind];
        this.bit({ x: e.x, y: h * 0.42, z: e.z, spot: p.column, w: h * 0.5, h, grow: h * 0.12, life: 1.5, vy: h * 0.3, heavy: true });
        this.foam({ x: e.x, z: e.z, w: h * 0.5, grow: h * 0.35, life: 3 });
        break;
      }
      case 'dust': for (let i = 0; i < 4; i++) this.bit({ x: e.x + R() * 2 - 1, y: e.y + 0.5, z: e.z + R() * 2 - 1, vx: R() * 4 - 2, vy: 2 + R() * 3, vz: R() * 4 - 2, spot: p.grey, w: 2, grow: 3, life: 1.2 }); this.bit({ x: e.x, y: e.y, z: e.z, spot: p.flash, w: 3, life: 0.15 }); break;
      case 'hit': {
        if (!this.shown(sim, sim.ships[e.id])) break;
        const k = e.how === 'torp' ? 4 : e.how === 'deep' ? 2.6 : e.how === 'hit' ? 1.5 : 0.8;
        this.bit({ x: e.x, y: e.y + 0.4, z: e.z, spot: p.flash, w: k * 1.8, grow: k * 6, life: 0.2 });
        for (let i = 0; i < k * 3; i++) this.bit({ x: e.x, y: e.y + 0.3, z: e.z, vx: R() * 6 - 3, vy: 1.5 + R() * 5, vz: R() * 6 - 3, spot: i % 2 ? p.black : p.grey, w: 0.9 + k * 0.4, grow: 2, life: 0.8 + R() * 0.9, fade: 0.8 });
        if (e.how === 'torp') { this.bit({ x: e.x, y: 6, z: e.z, spot: p.column, w: 8, h: 14, grow: 3, life: 1.8, vy: 4, heavy: true }); this.foam({ x: e.x, z: e.z, w: 6, grow: 5, life: 4 }); }
        if (e.id === me) this.shake = Math.min(1.4, this.shake + k * 0.14);
        break;
      }
      case 'sunk': { const s = sim.ships[e.id], l = HULL[s.kind].long; for (let i = 0; i < 16; i++) { const [x, z] = sim.on(s, (R() - 0.5) * l * 0.7); this.bit({ x, y: 1.5 + R() * 2, z, vx: R() * 6 - 3, vy: 3 + R() * 7, vz: R() * 6 - 3, spot: i % 3 ? p.black : p.flash, w: 3 + R() * 3, grow: 4, life: i % 3 ? 2 + R() * 1.5 : 0.5 }); } break; }
      case 'flak': this.bit({ x: e.x, y: e.y, z: e.z, spot: p.flash, w: 2.2, grow: 3, life: 0.16 }); for (let i = 0; i < 3; i++) this.bit({ x: e.x + R() * 2 - 1, y: e.y + R() * 2 - 1, z: e.z + R() * 2 - 1, spot: p.black, w: 2, grow: 1.6, life: 1.5 + R(), fade: 0.75 }); break;
      case 'down': for (let i = 0; i < 7; i++) this.bit({ x: e.x + R() * 4 - 2, y: e.y + R(), z: e.z + R() * 4 - 2, vx: R() * 10 - 5, vy: -R() * 5, vz: R() * 10 - 5, spot: i ? (i % 2 ? p.white : p.black) : p.flash, w: i ? 1.1 : 3.4, grow: 0.8, life: i ? 1 + R() : 0.25, fade: 0.9 }); break;
      case 'launch': if (this.shown(sim, sim.ships[e.id])) this.foam({ x: e.x, z: e.z, w: 3, grow: 1.5, life: 2 }); break;
      default:
    }
  }
  /** The foe is only there while somebody sees it. A wreck stays until it is gone. */
  shown(sim: Sim, s: Ship): boolean { return s.team === this.us || s.seen > 0 || !s.alive || sim.over; }

  /** Works out where everything is between two steps. Call before the camera is placed. */
  place(sim: Sim, k: number, dt: number): void {
    this.time += dt;
    for (const s of sim.ships) {
      const w = this.was.get(s.id)!, t = s.sunk / HZ, big = HULL[s.kind].long;
      const p: Pose = { x: lerp(w.x, s.x, k), z: lerp(w.z, s.z, k), yaw: w.yaw + wrap(s.yaw - w.yaw) * k, y: Math.sin(this.time * 0.9 + s.id) * 0.05, pitch: Math.sin(this.time * 0.8 + s.id * 2) * (0.12 / big), roll: Math.sin(this.time * 0.6 + s.id) * 0.012 - Math.max(-0.13, Math.min(0.13, s.turning * 0.5)) };
      if (!s.alive) { p.y -= Math.min(12, t * t * 0.02 + t * 0.12); p.pitch += Math.min(0.5, t * 0.018) * (s.id % 2 ? 1 : -1); p.roll += Math.min(0.9, t * 0.035) * (s.id % 3 ? 1 : -1); }
      this.poses[s.id] = p;
    }
    this.flights.clear();
    for (const q of sim.air.squads) { const w = this.flown.get(q.id) ?? { ...q, bank: -q.turning * 0.65 }; this.flights.set(q.id, { x: lerp(w.x, q.x, k), y: lerp(w.y, q.y, k), z: lerp(w.z, q.z, k), yaw: w.yaw + wrap(q.yaw - w.yaw) * k, bank: lerp(w.bank, -q.turning * 0.65, k) }); }
  }
  draw(sim: Sim, me: number, k: number, dt: number, lanes: { yaw: number; range: number; wide: number; color: string }[] = [], drop: { x: number; z: number; yaw: number; wide: number; deep: number; color: string; lane?: number; live?: number }[] = []): void {
    const { stage: st, pics } = this, e = { ...this.eye };
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.shake) { const j = this.shake ** 2 * (this.near ? 0.004 * (e.fov / 50) : 0.0016); e.yaw += Math.sin(this.time * 61) * j; e.pitch += Math.sin(this.time * 47) * j; }
    st.look(e);
    this.sea.flow(dt);
    const own = this.poses[me] ?? { x: 0, z: 0 };
    st.follow(Math.round(this.focus.x), Math.round(this.focus.z));

    // The ships and all that turns on them.
    for (const row of this.hulls) for (const m of row) m.begin();
    for (const set of [this.turrets, this.barrels, this.tubes]) for (const m of Object.values(set)) m.begin();
    for (const { m } of this.skins) m.begin();
    for (const { m } of this.flags) m.begin();
    this.smoke.begin();
    this.water.begin(); this.air.begin(); this.mist.begin();
    for (const s of sim.ships) {
      const p = this.poses[s.id], h = HULL[s.kind], w = this.was.get(s.id)!;
      if (!this.shown(sim, s) || s.sunk > HZ * 24) continue;
      const tint = s.alive ? '#fff' : '#77706e', a = [p.x, p.y, p.z, p.yaw, p.pitch, p.roll] as const;
      if (this.glass && s.id === me) continue;
      const m = this.hulls[this.side(s.team)][KINDS.indexOf(s.kind)];
      m.put(...a, BIG, tint);
      this.skins[s.id].m.put(...a, BIG, tint);
      // Flags stream with the wind that the ship makes for itself, which is from ahead, or astern of it when it backs.
      const F = this.flags[s.id].m, lazy = 1 - Math.min(1, Math.abs(s.speed) / 4);
      F.frame(...a);
      STAFFS[s.kind].forEach((q, i) => F.put((q.side ?? 0) * BIG, q.up * BIG, -q.ahead * BIG, (s.speed < -0.5 ? Math.PI : 0) + Math.sin(this.time * (5 - lazy * 3) + s.id + i * 2) * (0.16 + lazy * 0.2) + s.turning * 2, lazy * 0.5 + Math.sin(this.time * 3.4 + i + s.id) * 0.05, 0, q.size * BIG, tint));
      const T = this.turrets[s.kind], B = this.barrels[s.kind], [ahead, up] = PIVOT(s.kind).map((v) => v * BIG);
      T.frame(...a); B.frame(...a);
      h.guns.at.forEach(([f, y, astern], i) => {
        const t = s.turrets[i], yaw = astern * Math.PI + lerp(w.aims[i], t.yaw, k), kick = Math.max(0, 1 - (sim.reload(s) - t.load / HZ) * 2) * 0.5 * (t.load > 0 ? 1 : 0), n = Math.sin(yaw), c = Math.cos(yaw), tone = t.out ? '#4a4240' : tint;
        T.put(0, y + 0.15, -f, yaw, 0, 0, BIG, tone);
        B.put(n * (ahead - kick), y + 0.15 + up, -f - c * (ahead - kick), yaw, t.out ? -0.12 : 0.16, 0, BIG, tone);
      });
      const Q = this.tubes[s.kind];
      if (Q) { Q.frame(...a); h.tubes!.at.forEach(([f, side], i) => Q.put(side * h.beam * 0.36, h.deck + 0.42 * BIG, -f, s.tubes[i] > 0 ? 0.2 : side ? side * 1.4 : 1.2, 0, 0, BIG, tint)); }
      // White water at the bow, and along what it has sailed.
      const pace = Math.min(1, Math.abs(s.speed) / 8.4);
      if (s.alive && pace > 0.12 && s.speed > 0) this.water.put({ x: p.x - Math.sin(p.yaw) * h.long * 0.22, y: 0.14, z: p.z + Math.cos(p.yaw) * h.long * 0.22, w: h.beam * 5.4, h: h.long * 1.56, turn: -p.yaw, spot: pics.bow, fade: pace });
      // What the screws throw up goes along with the ship.
      if (s.alive && pace > 0.05) { const f = h.long * 0.49 * Math.sign(s.speed); this.water.put({ x: p.x - Math.sin(p.yaw) * f, y: 0.12, z: p.z + Math.cos(p.yaw) * f, w: h.beam * 1.35, h: h.beam * 1.9, turn: -p.yaw, spot: pics.foam, fade: 0.6 * pace }); }
      if (s.fires.length || !s.alive) this.burn(sim, s, dt);
    }
    if ((this.drop -= dt) < 0) {
      // Often, and each comes up slowly under the last ones, or the water astern would blink.
      this.drop = 0.11; this.odd = !this.odd;
      for (const s of sim.ships) if (s.alive && Math.abs(s.speed) > 0.8 && this.shown(sim, s)) { const [x, z] = sim.on(s, -HULL[s.kind].long * 0.46 * Math.sign(s.speed)), b = HULL[s.kind].beam; this.foam({ x: x + Math.random() - 0.5, z: z + Math.random() - 0.5, w: b * 1.25, grow: b * 0.3, life: 9, rise: 1.3, fade: 0.4 * Math.min(1, Math.abs(s.speed) / 7) }); }
      if (this.odd) for (const t of sim.torps) if (t.team === this.us || t.seen) this.foam({ x: t.x - Math.sin(t.yaw), z: t.z + Math.cos(t.yaw), w: 1.1, grow: 0.25, life: 4, rise: 0.6, fade: 0.75 });
    }
    this.fumes(sim, dt);
    for (const { m } of this.skins) m.end();
    for (const { m } of this.flags) m.end();
    this.smoke.end();
    for (const row of this.hulls) for (const m of row) m.end();
    for (const set of [this.turrets, this.barrels, this.tubes]) for (const m of Object.values(set)) m.end();

    // Shells as streaks, a little thicker when they are far away.
    this.tracers.begin();
    for (const b of sim.shells) {
      if (b.t < (this.glass && b.by === me ? 12 : 2)) continue;
      const q = (k - 1) / HZ, x = b.x + b.vx * q, y = b.y + b.vy * q, z = b.z + b.vz * q, l = (b.small ? 1.2 : 2.6) / 90, d = hyp(x - e.x, z - e.z), thick = Math.max(b.small ? 0.07 : { dd: 0.12, ca: 0.17, bb: 0.28, cv: 0.2 }[b.kind], d * 0.0018 * (e.fov / 50));
      this.tracers.beam(x, y, z, x - b.vx * l, y - b.vy * l, z - b.vz * l, thick, this.side(b.team) ? '#ff8f6b' : b.ammo === 'ap' ? '#f4f8ff' : '#ffd43b');
    }
    // What ships throw up at planes, a few streaks for each that has some in reach.
    for (const s of sim.ships) {
      if (!s.alive || !this.shown(sim, s)) continue;
      const f = HULL[s.kind].flak, q = sim.air.squads.find((o) => o.team !== s.team && hyp(o.x - s.x, o.z - s.z) < f.range), p = this.poses[s.id];
      if (!q) continue;
      const w = this.flights.get(q.id)!;
      for (let i = 0; i < 4; i++) {
        const t = (this.time * 1.7 + i / 4 + s.id * 0.13) % 1, u = Math.min(1, t + 0.06), X = w.x + Math.sin(i * 9 + s.id) * 7, Y = w.y + Math.cos(i * 5) * 3, Z = w.z + Math.cos(i * 7 + s.id) * 7, y0 = HULL[s.kind].deck + 2;
        this.tracers.beam(lerp(p.x, X, t), lerp(y0, Y, t), lerp(p.z, Z, t), lerp(p.x, X, u), lerp(y0, Y, u), lerp(p.z, Z, u), Math.max(0.06, hyp(p.x - e.x, p.z - e.z) * 0.0015 * (e.fov / 50)), this.side(s.team) ? '#ffb09a' : '#ffe58a');
      }
    }
    this.tracers.end();
    this.squads(sim);
    this.fish.begin();
    for (const t of sim.torps) if (t.team === this.us || t.seen) { const q = ((k - 1) / HZ) * t.speed, x = t.x + Math.sin(t.yaw) * q, z = t.z - Math.cos(t.yaw) * q, d = hyp(x - e.x, z - e.z), big = Math.max(1.4, d * 0.006 * (e.fov / 50)); this.fish.put(x, 0.12, z, 0.3 * big, 0.16 * big, 1.7 * big, this.side(t.team) ? '#ff4d3d' : '#ff9a3d', -t.yaw); }
    this.fish.end();
    this.lanes.begin();
    // Never much thinner than two pixels, or they would break into pieces that come and go.
    const line = this.near ? 0.4 : e.y * 0.0014;
    for (const l of lanes) { const a = own as Pose; for (const side of l.wide ? [-1, 0, 1] : [0]) { const yaw = l.yaw + side * l.wide, x = Math.sin(yaw), z = -Math.cos(yaw), f = 9; this.lanes.put(a.x + x * (f + l.range / 2), 0.2, a.z + z * (f + l.range / 2), Math.max(line, side ? 0.5 : 0.8), 0.05, l.range, l.color, -yaw); } }
    for (const d of drop) {
      const n = Math.sin(d.yaw), c = -Math.cos(d.yaw), at = (f: number, r: number): [number, number] => [d.x + n * f - c * r, d.z + c * f + n * r];
      if (d.lane) for (const r of [-1, 0, 1]) {
        const yaw = d.yaw + r * d.wide, x = Math.sin(yaw), z = -Math.cos(yaw), [X, Z] = at(0, r * 5), live = d.live ?? 0;
        this.lanes.put(X + x * live / 2, 0.2, Z + z * live / 2, Math.max(line, 0.7), 0.05, live, '#ff8f6b', -yaw); this.lanes.put(X + x * (live + d.lane) / 2, 0.2, Z + z * (live + d.lane) / 2, Math.max(line, 0.7), 0.05, d.lane - live, d.color, -yaw);
      } else for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, [X, Z] = at(Math.cos(a) * d.deep, Math.sin(a) * d.wide), t = Math.atan2(Math.cos(a) * d.wide, -Math.sin(a) * d.deep); this.lanes.put(X, 0.25, Z, Math.max(line, 0.55), 0.08, (Math.PI * 2 * hyp(d.deep, d.wide)) / 26 / 1.6, d.color, -(d.yaw + t)); }
    }
    this.lanes.end();

    // What floats on the water and in the air.
    for (const f of this.foams) { f.t += dt; const g = f.t / f.life; if (g < 1) this.water.put({ x: f.x, y: 0.1, z: f.z, w: f.w + f.grow * f.t, h: f.h + f.grow * f.t, turn: f.turn, spot: pics.foam, fade: f.fade * (1 - g) * Math.min(1, f.t / f.rise) }); }
    sift(this.foams, (f) => f.t < f.life);
    for (const b of this.bits) {
      b.t += dt;
      const g = b.t / b.life;
      if (g >= 1 || this.blinds(b.x, b.y, b.z, 5)) continue;
      b.x += b.vx * dt; b.y += b.vy * dt * (b.heavy ? 1 - g * 2.4 : 1); b.z += b.vz * dt; b.vx *= 1 - dt; b.vz *= 1 - dt;
      this.air.put({ x: b.x, y: b.y, z: b.z, w: b.w + b.grow * b.t, h: b.h + b.grow * b.t, spot: b.spot, fade: b.fade * (1 - g * g) });
    }
    sift(this.bits, (b) => b.t < b.life);
    for (const p of sim.puffs) {
      const age = SMOKE.secs - p.left / HZ, fade = Math.min(1, age * 0.6, p.left / HZ / 6);
      for (let i = 0; i < 6; i++) { const a = i * 2.4 + p.x, d = i ? SMOKE.radius * 0.62 : 0; this.mist.put({ x: p.x + Math.cos(a) * d, y: 3.5 + (i % 3) * 1.8, z: p.z + Math.sin(a) * d, w: SMOKE.radius * 1.25, h: SMOKE.radius * 0.72, spot: i % 3 ? pics.white : pics.grey, fade: fade * (i % 3 ? 0.6 : 0.8) }); }
    }
    this.water.end(); this.air.end(); this.mist.end();
    st.render();
  }
  /** The ship one is behind. */
  stands = 0;
  /** Smoke right in front of the eyes would hide everything. */
  private blinds(x: number, y: number, z: number, d: number): boolean { return this.near && hyp3(x - this.eye.x, y - this.eye.y, z - this.eye.z) < d; }
  /** Paper planes in threes, the ones that attack in front and below. */
  private squads(sim: Sim): void {
    const P = this.planes, tone = ['#d8e8ff', '#ffb3a8'];
    P.begin(); for (const p of PLANES) this.loads[p].begin();
    for (const q of sim.air.squads) {
      if (this.side(q.team) && !q.seen && !sim.over) continue;
      const f = this.flights.get(q.id)!, n = Math.sin(f.yaw), c = -Math.cos(f.yaw);
      for (let i = 0; i < q.planes; i++) {
        const row = Math.floor(i / 3), r = [0, -1, 1][i % 3] * 5, back = row * 9 + (i % 3 ? 3.6 : 0) + (q.run && row ? 20 : 0), up = q.run && row ? Math.max(0, SQUAD.high - f.y) * 0.8 : row * 1.1, bob = Math.sin(this.time * 2.4 + i * 1.9 + q.id) * 0.25;
        const x = f.x - n * back - c * r, z = f.z - c * back + n * r, y = f.y + up + bob + r * -Math.sin(f.bank) * 0.6, pitch = q.run && !row && q.what === 'bomb' ? -0.25 : 0;
        P.put(x, y, z, f.yaw, pitch, f.bank + bob * 0.2, PAPER, tone[this.side(q.team)]); if (!q.home) this.loads[q.what].put(x, y, z, f.yaw, pitch, f.bank + bob * 0.2, PAPER);
      }
    }
    for (const g of sim.air.guards) for (let i = 0; i < g.planes; i++) {
      const a = this.time * 1.5 + (i / g.planes) * Math.PI * 2, d = GUARD.radius * 0.4;
      P.put(g.x + Math.sin(a) * d, 20 + (i % 2) * 2, g.z - Math.cos(a) * d, a + Math.PI / 2, 0, -0.5, PAPER * 0.9, tone[this.side(g.team)]);
    }
    P.end(); for (const p of PLANES) this.loads[p].end();
  }
  /**
   * Smoke from the funnels. It stays where it was let out and only rises, so the trail points back the way the ship
   * came, and the faster it goes the longer and flatter the trail is. A ship that lies still has a column straight up.
   */
  private fumes(sim: Sim, dt: number): void {
    const { smoke, pics } = this;
    // Right over the funnel there is always some, so that the trail never starts with a puff that comes from nowhere.
    for (const s of sim.ships) if (s.alive && this.shown(sim, s) && !(this.glass && s.id === this.stands)) for (const f of FUNNELS[s.kind]) { const p = this.poses[s.id], n = Math.sin(p.yaw), c = -Math.cos(p.yaw), r = f.side ?? 0, x = p.x + (n * f.ahead - c * r) * BIG, y = p.y + f.up * BIG, z = p.z + (c * f.ahead + n * r) * BIG, w = f.wide * BIG * 1.4, dark = s.bell >= 5 || s.engineOut > 0; if (!this.blinds(x, y, z, 16)) smoke.put({ x, y: y + w * 0.12, z, w, h: w * 0.9, spot: dark ? pics.black : pics.grey, fade: dark ? 0.6 : 0.5 }); }
    for (const s of sim.ships) {
      if (!s.alive || (this.puffIn[s.id] = (this.puffIn[s.id] ?? Math.random() * 0.2) - dt) > 0) continue;
      const p = this.poses[s.id], o = this.focus;
      // Close enough together to be one trail, and fewer where nobody can tell.
      this.puffIn[s.id] += hyp(p.x - o.x, p.z - o.z) > 500 ? 0.26 : 0.13;
      if (this.puffIn[s.id] < 0) this.puffIn[s.id] = 0;
      const pace = Math.abs(s.speed) / 8.4;
      for (const f of FUNNELS[s.kind]) { const n = Math.sin(p.yaw), c = -Math.cos(p.yaw), r = f.side ?? 0, x = p.x + (n * f.ahead - c * r) * BIG, y = p.y + f.up * BIG, z = p.z + (c * f.ahead + n * r) * BIG; this.smokes.push({ id: s.id, x, y, z, w: f.wide * BIG, t: 0, dark: s.bell >= 5 || s.engineOut > 0, pace: Math.min(1.2, pace) }); }
    }
    for (const q of this.smokes) {
      q.t += dt;
      // Past its end the power below has no answer, and a graphics card then shows the whole puff for one picture.
      if (q.t >= HANGS) continue;
      const s = sim.ships[q.id];
      if (!this.shown(sim, s)) continue;
      const k = q.t / HANGS, up = (1 - Math.exp(-q.t * 0.55)) * (4.6 - q.pace * 2.4);
      if ((this.glass && q.id === this.stands) || this.blinds(q.x, q.y + up, q.z, 16)) continue;
      const w = q.w * (1.35 + q.t * (1.05 - q.pace * 0.2)), sway = q.id + q.t;
      smoke.put({ x: q.x + Math.sin(sway) * 0.12 * q.t, y: q.y + up, z: q.z + Math.cos(sway * 1.3) * 0.12 * q.t, w, h: w * 0.9, spot: q.dark ? pics.black : pics.grey, fade: (q.dark ? 0.42 : 0.34) * (this.near && q.id === this.stands ? 0.6 : 1) * Math.min(1, q.t / 0.52) * (1 - k) ** 1.2 });
    }
    sift(this.smokes, (q) => q.t < HANGS);
  }
  private burn(sim: Sim, s: Ship, dt: number): void {
    const n = s.alive ? s.fires.length : s.sunk < HZ * 14 ? 2 : 0, h = HULL[s.kind];
    for (let i = 0; i < n; i++) {
      if (Math.random() > dt * 14) continue;
      const [x, z] = sim.on(s, [0.05, -0.24, 0.27][i] * h.long), y = Math.max(0.5, this.poses[s.id].y + h.deck + 0.8), k = { dd: 0.8, ca: 1.1, bb: 1.5, cv: 1.4 }[s.kind], R = Math.random;
      this.bit({ x: x + R() - 0.5, y, z: z + R() - 0.5, vy: 2.5 * k, spot: this.pics.flash, w: 1.4 * k, life: 0.45 });
      this.bit({ x: x + R() - 0.5, y: y + 1, z: z + R() - 0.5, vx: 1.2, vy: 2.6 + R(), vz: 0.8, spot: this.pics.black, w: 1.5 * k, grow: 1.5 * k, life: 3 + R(), fade: 0.7 });
    }
  }
}
