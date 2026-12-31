// The picture, for both ways to look at it: through the eyes of the player, or from above at an
// angle. Both show the same world, so that switching compares the view and nothing else. It only
// looks at the state of the rules. All that is of one sort is drawn at once by the engine.
import { Atlas, Blocks, Cards, Reliefs, Shapes, Sheet, Spot, Stage } from '../../../shared/engine/solid';
import { clear, coverAt, COVER, H, MapId, SITES, W, WALL_H, cast, isWall, map, mapId } from './map';
import { BODY, GUNS, RULES, SMOKE, isToss } from './data';
import type { Event, Person, Sim } from './sim';
import { FRAME, Panel, TEAM_COLOR, canvas, coverSide, figure, floor, furOf, letter, ownRing, panel, picture, teamMark, teamRing, zipFace } from './paint';

export type Look = 'eyes' | 'above';
/** Cells for one pixel of a figure. */
const DOT = 0.0305;
/** From above, walls are drawn lower, so that they hide less, and figures are stretched against the slant. */
const LOW = 0.56, TALL = 1.5;
/** Cubes of one cloud, and how many clouds can be drawn. */
const PUFFS = 90, CLOUDS = 14, GREYS = ['#97a3bf', '#c9d2e6', '#7d88a3', '#eef2ff', '#b3bdd2'];
/** How many tracers and bits there are at most. Past that the oldest make room. */
const LINES = 90, BITS = 400;
/** Pictures of the bomb, from empty to full. */
const STEPS = 40;

interface Body { hit: number; fall: number; walk: number; x: number; y: number; z: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number; color: string }
interface Line { from: [number, number, number]; to: [number, number, number]; color: string; thick: number; t: number; life: number }
/** Something that lies about or flies. */
interface Thing { gun: string; x: number; y: number; z: number; size: number; yaw: number; pitch: number; roll: number }

/** All that belongs to one map. */
interface Place { id: MapId; atlas: Atlas; ground: Sheet; dark: Sheet; darkness: CanvasRenderingContext2D; mass: Shapes; tall: Shapes; low: Shapes }

export class View {
  readonly stage: Stage;
  look: Look = 'eyes';
  /** Night mode: smoke is thin. */
  night = false;
  private place: Place | null = null;
  private folk = new Atlas(4096, 1088, true, 1);
  private signs = new Atlas(1024, 512, false, 32);
  private zips = new Atlas(1024, 512);
  private spot: Record<string, Spot> = {};
  private zipFaces: Spot[] = [];
  private strips = new Map<string, Spot>();
  private furs = new Map<number, string>();
  private people: Cards;
  private rings: Cards;
  private marks: Cards;
  private lights: Cards;
  private arms: Reliefs;
  private bright: Blocks;
  private tracers: Blocks;
  private glow: Blocks;
  private way: Blocks;
  private puffs: Blocks;
  private zip: Shapes;
  private zipStep = -1;
  private bodies: Body[] = [];
  private lines: Line[] = [];
  private bits: Bit[] = [];
  private bitAt = 0;
  private things = new Map<number, Thing>();
  private flare = { x: 0, y: 0, z: 0, t: 0, color: '' };
  private raise = 0;
  private bob = 0;
  private jolt = 0;
  private swing = 0;
  private handGun = '';
  private seen = new Set<number>();
  private shakeT = 0;
  private lead = { x: 0, z: 0 };
  /** Whether the camera is up there already. */
  private above = false;
  private fov = 70;
  private span = 7.6;
  private sheet!: CanvasImageSource;

  /** Throws where the browser has no WebGL. */
  constructor(el: HTMLCanvasElement) {
    const s = (this.stage = new Stage(el, [30, 21])), sign = (k: string, c: HTMLCanvasElement): void => { this.spot[k] = this.signs.add(c); };
    sign('own', ownRing());
    for (const n of ['A', 'B']) sign(n, letter(n, '#c98500'));
    for (const t of [0, 1] as const) { sign(`ring${t}`, teamRing(t)); sign(`mark${t}`, teamMark(t)); }
    for (let i = 0; i <= STEPS; i++) this.zipFaces.push(this.zips.add(zipFace(i / STEPS)));
    this.people = new Cards(s, this.folk, 32, 'stand', true, false, 0);
    this.rings = new Cards(s, this.signs, 33, 'lie');
    this.lights = new Cards(s, this.signs, 2, 'face');
    this.marks = new Cards(s, this.signs, 32, 'face', false, true);
    this.arms = new Reliefs(s, picture, 64);
    this.bright = new Blocks(s, BITS, false);
    this.tracers = new Blocks(s, LINES, false, 1, { fading: true });
    this.glow = new Blocks(s, 1, false, 1, { fading: true, round: true });
    this.way = new Blocks(s, 1, false, 0.4);
    this.puffs = new Blocks(s, PUFFS * CLOUDS);
    this.zip = new Shapes(s, this.zips, false);
  }
  get cost(): { calls: number; triangles: number } { return this.stage.cost; }

  /** Makes the ground, the walls and the covers of the loaded map, in place of what was there. */
  private build(): Place {
    const s = this.stage, old = this.place;
    if (old) for (const o of [old.ground, old.dark, old.mass, old.tall, old.low, old.atlas]) o.dispose();
    // The light comes from the same side everywhere and reaches over the whole map.
    s.light({ sky: '#ffffff', ground: '#c9cfdd', soft: 2.1, sun: '#fff3da', hard: 1.9, from: [-8, 30, 24], over: [W / 2, H / 2], reach: Math.hypot(W, H) / 2 + 3 });
    // What the player cannot see from above lies in the dark.
    const c = canvas(W * 10, H * 10, () => {}), dark = new Sheet(s, c, W, H, false), ground = new Sheet(s, floor(), W, H);
    dark.at(W / 2, 0.02, H / 2);
    ground.at(W / 2, 0, H / 2);
    const atlas = new Atlas(4096, 2048, false, 8), mass = new Shapes(s, null), tall = new Shapes(s, atlas), low = new Shapes(s, atlas);

    // Solid parts are plain, and pictures hang in front of the sides that can be seen.
    let seed = 7, n = 0;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const KINDS: Panel[] = ['picture', 'text', 'sale', 'talk', 'picture', 'talk', 'text'], LENS = [3, 4, 2, 3], e = 0.012;
    /** From x, z along a side: 0 looks south, 1 east, 2 north, 3 west. */
    const row = (x: number, z: number, len: number, turn: number): void => {
      for (let o = 0; o < len;) {
        const l = Math.min(len - o, LENS[n % 4]), spot = atlas.add(panel(l, WALL_H, l < 2 ? 'text' : KINDS[n % 7], rnd));
        n++;
        const flat = turn % 2 ? x + (turn === 1 ? e : -e) : z + (turn ? -e : e), from = (turn % 2 ? z : x) + o;
        // East and north begin at the far end, as seen by who stands in front.
        const [a, b] = turn === 1 || turn === 2 ? [from + l, from] : [from, from + l];
        const at = (along: number, y: number): number[] => (turn % 2 ? [flat, y, along] : [along, y, flat]);
        tall.face(at(a, 0), at(b, 0), at(b, WALL_H), at(a, WALL_H), [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][turn], spot);
        o += l;
      }
    };
    const edge = (long: number, wide: number, side: (a: number, b: number) => boolean, put: (a: number, b: number, len: number) => void): void => {
      for (let b = 0; b < wide; b++) for (let a = 0; a < long; a++) { let len = 0; while (a + len < long && side(a + len, b)) len++; if (len) { put(a, b, len); a += len; } }
    };
    edge(W, H, (x, z) => isWall(x, z) && !isWall(x, z + 1), (x, z, l) => row(x, z + 1, l, 0));
    edge(W, H, (x, z) => isWall(x, z) && !isWall(x, z - 1), (x, z, l) => row(x, z, l, 2));
    edge(H, W, (z, x) => isWall(x, z) && !isWall(x + 1, z), (z, x, l) => row(x + 1, z, l, 1));
    edge(H, W, (z, x) => isWall(x, z) && !isWall(x - 1, z), (z, x, l) => row(x, z, l, 3));

    const sides = new Map<string, Spot>();
    for (const c of COVER) {
      const side = (len: number): Spot => {
        const k = c.kind + len;
        if (!sides.has(k)) sides.set(k, atlas.add(coverSide(len, c.h, c.kind)));
        return sides.get(k)!;
      };
      const d = side(c.d), w = side(c.w), top = { parcel: '#e3ad72', button: '#a585f5', banner: map.theme.foot[1] }[c.kind];
      // From above the high ones are drawn as low as the walls.
      (c.h > 1.5 ? tall : low).box(c.x, 0, c.z, c.w, c.h, c.d, w, d, w, d, top);
    }
    tall.weld();
    low.weld();
    s.ready(atlas);
    return { id: mapId, atlas, ground, dark, darkness: c.getContext('2d')!, mass, tall, low };
  }

  /** Has to be called once before the first person is drawn. */
  dress(sheet: CanvasImageSource): void { this.sheet = sheet; }

  /** New people, for a new match. `setLook` has to follow. */
  /** The team of who looks on: its colour is the same for everybody. */
  us: 0 | 1 = 0;
  private side(p: Person): 0 | 1 { return p.team === this.us ? 0 : 1; }
  cast(sim: Sim): void {
    if (this.place?.id !== mapId) this.place = this.build();
    let fresh = false;
    for (const p of sim.s.people) {
      const k = `${p.hero}/${this.side(p)}`;
      if (this.strips.has(k)) continue;
      const c = figure(this.sheet, p.hero, TEAM_COLOR[this.side(p)]);
      if (!this.furs.has(p.hero)) this.furs.set(p.hero, furOf(c));
      this.strips.set(k, this.folk.add(c));
      fresh = true;
    }
    if (fresh) { this.folk.changed(); this.stage.ready(this.folk); }
    this.bodies = sim.s.people.map((p) => ({ hit: 0, fall: 0, walk: 0, x: p.x, y: p.y, z: p.z }));
    this.handGun = '';
  }

  setLook(look: Look): void {
    this.look = look;
    this.above = false;
    this.lead = { x: 0, z: 0 };
    if (!this.place) return;
    const above = look === 'above', { mass, tall, dark } = this.place, { theme } = map;
    // From above one looks at the tops of the walls most of all, so they are quiet and dark.
    const c = above ? theme.top : theme.mass;
    mass.clear();
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (isWall(x, z)) { let n = 1; while (x + n < W && isWall(x + n, z)) n++; mass.box(x, -0.01, z, n, WALL_H, 1, c, c, c, c, c); x += n; }
    mass.weld();
    for (const g of [mass, tall]) g.stretch(above ? LOW : 1);
    dark.visible = above;
    if (above) this.stage.air('#465069'); else this.stage.air(theme.sky, [theme.haze, 24, 75]);
  }
  resize(w: number, h: number): void {
    this.stage.resize(w, h);
    // Whatever the window's shape, about the same area is shown.
    this.span = Math.min(7.6, 13.4 * (h / w));
  }
  /** Where on the map the mouse points, seen from above, at the height of a chest. Null before the first picture from there. */
  point(px: number, py: number): [number, number] | null { return this.above ? this.stage.under(px, py, 0.75) : null; }

  /** Which picture of the figure to show, seen by a camera that looks along `yaw`. */
  private frameOf(b: Body, p: Person, yaw: number, dt: number): { n: number; flip: boolean } {
    const speed = Math.hypot(p.vx, p.vz);
    b.walk = speed > 0.4 && p.ground ? b.walk + dt * speed * 2.6 : 0;
    b.hit = Math.max(0, b.hit - dt);
    const off = p.yaw - yaw, ahead = Math.cos(off), right = Math.sin(off);
    const col = Math.abs(right) > Math.abs(ahead) * 1.1 ? 1 : ahead > 0 ? 2 : 0;
    const step = b.hit > 0.06 ? 3 : speed > 0.4 ? [1, 0, 2, 0][Math.floor(b.walk) % 4] : 0;
    return { n: col * 4 + step, flip: col === 1 && right < 0 };
  }

  /** What just happened, for the eye. */
  tell(events: Event[], sim: Sim, me: number): void {
    for (const e of events) {
      if (e.t === 'shot') {
        const p = sim.s.people[e.id];
        this.bodies[e.id].hit = 0.14;
        if (e.id === me) { this.jolt = GUNS[e.gun].kick >= 0.03 ? 1 : 0.45; if (e.gun === 'hammer') this.swing = 1; }
        const mine = e.id === me && this.look === 'eyes';
        const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw);
        // The line begins at the muzzle: for the player's own eyes at the lower right.
        const x = e.x + sx * 0.6 + (mine ? -sz * 0.16 : 0), z = e.z + sz * 0.6 + (mine ? sx * 0.16 : 0), y = mine ? e.y - 0.14 : p.y + (this.look === 'above' ? 0.75 : 0.6);
        for (const [ex, ey, ez, hit] of e.ends) {
          const g = GUNS[e.gun], thick = g.charge ? 0.09 : sim.quiet(p) ? 0.012 : g.noise === 'snipe' ? 0.035 : 0.022;
          this.line(x, y, z, ex, ey, ez, g.color, this.look === 'above' ? thick * 1.8 : thick, g.charge ? 0.35 : g.noise === 'snipe' ? 0.16 : 0.09);
          if (!hit) this.burst(ex, ey, ez, 4, '#8b93a5', 1.4, 0.05);
        }
      } else if (e.t === 'hit') {
        const o = sim.s.people[e.id];
        if (e.id !== me || this.look === 'above') this.burst(o.x, o.y + (e.head ? 1.05 : 0.6), o.z, e.head ? 12 : 6, e.head ? '#ffe14d' : '#ff5a4d', 2.4, 0.06);
      } else if (e.t === 'boom') {
        this.burst(e.x, e.y + 0.3, e.z, e.big ? 160 : 46, e.big ? '#ffcf4d' : '#ff5a4d', e.big ? 9 : 5, e.big ? 0.2 : 0.1);
        if (!e.big) this.ball(e.x, e.y + 0.3, e.z, '#ffb13d');
        const me_ = sim.s.people[me];
        this.shakeT = Math.max(this.shakeT, (e.big ? 0.9 : 0.35) * Math.max(0, 1 - Math.hypot(me_.x - e.x, me_.z - e.z) / (e.big ? 40 : 10)));
      } else if (e.t === 'white') this.ball(e.x, e.y + 0.2, e.z, '#ffffff');
      else if (e.t === 'take' && e.id === me) this.raise = 1;
      else if (e.t === 'round') { this.bits = []; this.bitAt = 0; for (const [i, b] of this.bodies.entries()) { const p = sim.s.people[i]; b.fall = 0; b.x = p.x; b.y = p.y; b.z = p.z; } }
    }
  }
  /** A ball of light that grows and is gone. */
  private ball(x: number, y: number, z: number, color: string): void { this.flare = { x, y, z, t: 0.3, color }; }
  private line(x: number, y: number, z: number, x2: number, y2: number, z2: number, color: string, thick: number, life: number): void {
    if (this.lines.length >= LINES) this.lines.splice(this.lines.reduce((a, l, i, all) => (l.t < all[a].t ? i : a), 0), 1);
    this.lines.push({ from: [x, y, z], to: [x2, y2, z2], color, thick, t: life, life });
  }
  private burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, u = Math.random(), v = speed * (0.4 + Math.random() * 0.6);
      this.bits[this.bitAt] = { x, y, z, vx: Math.cos(a) * v * (1 - u * 0.5), vy: u * v, vz: Math.sin(a) * v * (1 - u * 0.5), t: 0.35 + Math.random() * 0.45, size, color };
      this.bitAt = (this.bitAt + 1) % BITS;
    }
  }

  /** Whether the player, looking from above, sees that person. */
  visible(id: number): boolean { return this.look === 'eyes' || this.seen.has(id); }

  /**
   * Draws one picture. `me` is whose eyes are used, `yaw` and `pitch` where they look right now,
   * `part` how far the time is between the last step of the rules and the next.
   */
  draw(sim: Sim, me: number, yaw: number, pitch: number, part: number, dt: number, aim: [number, number] | null): void {
    const { s } = sim, who = s.people[me], eyes = this.look === 'eyes', lag = (part - 1) / 60;
    // The rules move in steps of a sixtieth; in between, along with the speed.
    this.bodies.forEach((b, i) => { const p = s.people[i]; b.x = p.x + p.vx * lag; b.z = p.z + p.vz * lag; b.y += (p.y - b.y) * Math.min(1, dt * 30); });
    const mine = this.bodies[me];
    if (eyes) this.fromEyes(sim, who, mine, yaw, pitch, dt); else this.fromAbove(who, mine, dt, aim);
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (!eyes) this.shroud(sim, who, mine);

    this.arms.begin();
    this.crowd(sim, me, eyes ? yaw : 0, yaw, dt);
    this.loose(sim);
    this.arms.end();
    this.smoke(sim);
    this.passing(dt);
    const on = eyes && who.hp > 0 && !(who.zoom && GUNS[who.hand].blind && this.fov < 40);
    if (on) this.hold(who, dt); else this.arms.hold(null);
    this.stage.render();
  }

  private fromEyes(sim: Sim, who: Person, mine: Body, yaw: number, pitch: number, dt: number): void {
    const shake = this.shakeT > 0 ? this.shakeT * 0.05 : 0, up = who.hp > 0, fov = who.zoom ? GUNS[who.hand].zoom! : 70;
    this.fov += (fov - this.fov) * Math.min(1, dt * 18);
    this.stage.look({ x: mine.x, y: mine.y + (up ? sim.eye(who) - who.y : 0.35), z: mine.z, pitch: pitch + who.kick + (Math.random() - 0.5) * shake, yaw: yaw - (Math.random() - 0.5) * shake, fov: this.fov });
  }
  private fromAbove(who: Person, mine: Body, dt: number, aim: [number, number] | null): void {
    // The camera moves ahead to where the mouse points, further through the scope.
    const far = who.zoom && GUNS[who.hand].blind, reach = far ? 0.62 : who.zoom ? 0.48 : 0.36, most = far ? 9 : who.zoom ? 7 : 5;
    let lx = aim ? (aim[0] - mine.x) * reach : 0, lz = aim ? (aim[1] - mine.z) * reach : 0;
    const l = Math.hypot(lx, lz);
    if (l > most) { lx *= most / l; lz *= most / l; }
    this.lead.x += (lx - this.lead.x) * Math.min(1, dt * 5);
    this.lead.z += (lz - this.lead.z) * Math.min(1, dt * 5);
    this.stage.lookDown({ x: mine.x + this.lead.x + (Math.random() - 0.5) * this.shakeT * 0.5, z: mine.z + this.lead.z, tall: this.span });
    this.above = true;
  }

  /** Everybody, what they hold, the rings below them and the marks over them. */
  private crowd(sim: Sim, me: number, camYaw: number, yaw: number, dt: number): void {
    const { s } = sim, who = s.people[me], eyes = this.look === 'eyes', mine = this.bodies[me], tall = eyes ? 1 : TALL, { people, rings, marks, way } = this;
    people.begin(); rings.begin(); marks.begin(); way.begin();
    this.bodies.forEach((b, i) => {
      const p = s.people[i], friend = p.team === who.team, up = p.hp > 0;
      if ((i === me && eyes) || (!up && b.fall >= 1) || !(eyes || friend || this.seen.has(i))) return;
      const dx = b.x - mine.x, dz = b.z - mine.z, far = Math.hypot(dx, dz);
      const { n, flip } = this.frameOf(b, p, eyes ? Math.atan2(dx, -dz) : 0, dt), strip = this.strips.get(`${p.hero}/${this.side(p)}`)!, one = (strip.r - strip.l) / 12, l = strip.l + one * n;
      b.fall = up ? 0 : Math.min(1, b.fall + dt * 0.9);
      // The fallen tip over, around their feet, and sink away. Team-mates right in front would fill the picture, so one looks through them.
      const down = Math.min(1, b.fall * 4), tip = (down * Math.PI) / 2, squat = p.duck ? 0.72 : 1, sole = (FRAME.h - FRAME.foot) * DOT * squat * tall, out = Math.sin(tip) * sole;
      people.put({
        x: b.x + Math.cos(camYaw) * out, y: b.y + down * 0.35 - Math.max(0, b.fall - 0.6) * 2 - Math.cos(tip) * sole, z: b.z + Math.sin(camYaw) * out,
        w: FRAME.w * DOT, h: FRAME.h * DOT * squat * tall, spot: { l, t: strip.t, r: l + one, b: strip.b }, flip, turn: -camYaw, tip,
        fade: eyes && friend ? Math.max(0.22, Math.min(1, (far - 0.8) / 1.8)) : 1,
      });
      if (!up) return;
      rings.put({ x: b.x, y: b.y + 0.03, z: b.z, w: 1.05, h: 1.05, spot: this.spot[`ring${this.side(p)}`] });
      // The mark of an enemy shows no more than the head does, or it would betray who hides.
      if (i !== me && (friend || !eyes || (clear(mine.x, sim.eye(who), mine.z, b.x, b.y + 1.05 * squat, b.z) && (this.night || !sim.smoked(mine.x, mine.z, b.x, b.z))))) {
        const size = eyes ? 0.2 * Math.max(1, far / 7) : 0.34;
        marks.put({ x: b.x, y: b.y + 1.5 * tall * squat, z: b.z, w: size, h: size, spot: this.spot[`mark${this.side(p)}`] });
      }
      const f = 0.36 - (b.hit > 0 ? 0.08 : 0), sx = Math.sin(p.yaw), cz = Math.cos(p.yaw);
      // From above, one that points away would be hidden by its owner.
      this.arms.put(p.hand, b.x + sx * f + cz * 0.1, b.y + 0.52 * squat * tall, b.z - cz * f + sx * 0.1 + (eyes ? 0 : 0.3), 0.026, p.yaw, isToss(p.hand) ? 0 : p.reload > 0 ? -0.7 : p.hand === 'hammer' ? (b.hit > 0 ? -0.5 : 0.9) : p.pitch);
    });
    if (!eyes && who.hp > 0) {
      // A ring around the player, and a thin line along which the next shot goes.
      rings.put({ x: mine.x, y: 0.04, z: mine.z, w: 1.1, h: 1.1, spot: this.spot.own, fade: 0.9 });
      const dx = Math.sin(yaw), dz = -Math.cos(yaw), far = Math.min(16, cast(mine.x, 0.75, mine.z, dx, 0, dz, 16)), from = Math.min(0.8, far), mid = (far + from) / 2;
      way.put(mine.x + dx * mid, 0.75, mine.z + dz * mid, 0.035, 0.01, Math.max(0.01, far - from), '#e0413a', -yaw);
    }
    people.end(); rings.end(); marks.end(); way.end();
  }

  /** The bomb, pins and dropped weapons. */
  private loose(sim: Sim): void {
    const { s } = sim, b = s.bomb, { zip, things } = this;
    zip.visible = b.state === 'down' || b.state === 'set' || b.state === 'safe';
    const step = b.state === 'set' ? Math.floor((1 - b.t / RULES.bomb) * STEPS) : 0;
    if (step !== this.zipStep) {
      const f = this.zipFaces[Math.min(STEPS, Math.max(0, step))];
      this.zipStep = step;
      zip.clear();
      zip.box(-0.25, -0.18, -0.11, 0.5, 0.36, 0.22, f, f, f, f, f);
      zip.weld();
    }
    const beat = b.state === 'set' ? Math.max(0, Math.sin(b.t * (b.t < 10 ? 14 : 6))) : 0;
    zip.glow('#ff0000', beat * 0.5);
    zip.at(b.x, 0.19, b.z, (this.look === 'above' ? 1.5 : 1) * (1 + beat * 0.06));

    const alive = new Set<number>(), east = Math.PI / 2;
    const thing = (id: number, gun: string, x: number, y: number, z: number): Thing => {
      alive.add(id);
      let t = things.get(id);
      // What does not stand by itself lies on its side, each another way round.
      if (!t) things.set(id, (t = isToss(gun) ? { gun, x, y: y + 0.24, z, size: 0.028, yaw: east, pitch: 0, roll: 0 } : { gun, x, y: y + 0.09, z, size: 0.028, yaw: east, pitch: id * 1.7, roll: -east }));
      return t;
    };
    for (const p of s.pins) thing(p.id, 'pinMine', p.x, p.y, p.z);
    for (const f of s.flying) {
      const t = thing(f.id, f.what, f.x, f.y, f.z), v = Math.hypot(f.vx, f.vy, f.vz);
      t.x = f.x; t.y = f.y + 0.1; t.z = f.z;
      t.pitch -= v * 0.02;
      t.yaw -= v * 0.012;
      if (this.look === 'above') t.size = 0.045;
    }
    for (const d of s.drops) thing(d.id, d.gun, d.x, 0, d.z);
    for (const [id, t] of things) if (alive.has(id)) this.arms.put(t.gun, t.x, t.y, t.z, t.size, t.yaw, t.pitch, t.roll); else things.delete(id);
  }

  /** Clouds of grey cubes, like a picture that has been made unreadable. */
  private smoke(sim: Sim): void {
    const { puffs } = this;
    puffs.veil(this.night ? 0.06 : this.look === 'above' ? 0.8 : 1, !this.night);
    puffs.begin();
    sim.s.clouds.slice(0, CLOUDS).forEach((c, n) => {
      const r = sim.wide(c), age = SMOKE.secs - c.t;
      for (let i = 0; i < PUFFS; i++) {
        // Evenly over a disc by the golden angle, in four layers, each cube stirring a little.
        const a = i * 2.39996 + age * 0.12, d = Math.sqrt((i + 0.5) / PUFFS) * r * 0.92, h = 0.35 + (i % 4) * 0.52 + Math.sin(age * 1.3 + i) * 0.08;
        const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
        // None within a wall or a cover, or it would stick out on the other side.
        if (coverAt(Math.floor(x), Math.floor(z)) > h - 0.2) continue;
        const k = (0.62 + ((i * 5) % 7) * 0.05) * Math.min(1, r / SMOKE.r + 0.15), g = n * PUFFS + i;
        puffs.put(x, h * Math.min(1, r / SMOKE.r), z, k, k, k, GREYS[(g * 7 + (g >> 3)) % 5]);
      }
    });
    puffs.end();
  }

  /** What is there for a moment: tracers, bits and a ball of light. The letters of the sites stand by. */
  private passing(dt: number): void {
    const { tracers, bright, lights, glow, flare } = this;
    tracers.begin();
    this.lines = this.lines.filter((l) => (l.t -= dt) > 0);
    for (const l of this.lines) tracers.beam(...l.from, ...l.to, l.thick, l.color, (l.t / l.life) * 0.9);
    tracers.end();
    bright.begin();
    for (const q of this.bits) {
      if (q.t <= 0 || (q.t -= dt) <= 0) continue;
      q.vy -= 9 * dt;
      q.x += q.vx * dt; q.y = Math.max(0.03, q.y + q.vy * dt); q.z += q.vz * dt;
      const k = q.size * Math.min(1, q.t * 4);
      bright.put(q.x, q.y, q.z, k, k, k, q.color);
    }
    bright.end();
    lights.begin();
    for (const [name, r] of Object.entries(SITES)) lights.put({ x: r.x + r.w / 2, y: 2.35, z: r.z + r.d / 2, w: 0.55, h: 0.55, spot: this.spot[name], fade: 0.85 });
    lights.end();
    glow.begin();
    if ((flare.t = Math.max(0, flare.t - dt)) > 0) { const wide = 2 * (0.4 + (0.3 - flare.t) * 7); glow.put(flare.x, flare.y, flare.z, wide, wide, wide, flare.color, 0, flare.t / 0.3); }
    glow.end();
  }

  /** What the player holds in front of the eyes. */
  private hold(p: Person, dt: number): void {
    const { arms } = this, hammer = p.hand === 'hammer';
    if (this.handGun !== p.hand) { this.handGun = p.hand; this.raise = 1; }
    arms.hold(p.hand, this.furs.get(p.hero), hammer ? 0.9 : isToss(p.hand) ? 0.3 : 0);
    const fall = (v: number, k: number): number => Math.max(0, v - dt * k);
    this.raise = fall(this.raise, 3.4);
    this.jolt = fall(this.jolt, 6);
    this.swing = fall(this.swing, 3.6);
    const v = Math.hypot(p.vx, p.vz), g = GUNS[p.hand];
    this.bob += dt * v * 2.7;
    const sway = Math.min(1, v / BODY.speed) * 0.012, dip = p.reload > 0 ? Math.sin(Math.min(1, (1 - p.reload / g.reload) * 1.02) * Math.PI) : 0, blow = Math.sin(this.swing * Math.PI);
    const right = 0.3 + Math.cos(this.bob) * sway, up = -0.23 - Math.abs(Math.sin(this.bob)) * sway - this.raise * 0.3 - dip * 0.22, ahead = 0.78 - this.jolt * 0.09;
    if (hammer) arms.sway(right, up, ahead + blow * 0.15, -0.2 - blow * 1.1, blow * 0.7, 0.2); else arms.sway(right, up, ahead, this.jolt * 0.12 - this.raise * 0.5 - dip * 0.5);
    const lit = g.mag > 0 && !g.quiet && !(g.alt === 'quiet' && p.ammo[p.hand]?.alt) && this.jolt > (g.kick < 0.03 ? 0.28 : 0.75);
    if (lit) arms.fire(g.color, Math.random() * 3); else arms.fire(null);
  }

  /** Darkens the ground out of the player's sight and notes who stands in it. */
  private shroud(sim: Sim, who: Person, mine: Body): void {
    const { dark, darkness: c } = this.place!, k = 10, y = sim.eye(who);
    c.clearRect(0, 0, W * k, H * k);
    c.fillStyle = 'rgba(28,38,66,.5)';
    c.fillRect(0, 0, W * k, H * k);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    for (let i = 0; i < 360; i++) {
      const a = (i / 180) * Math.PI, dx = Math.cos(a), dz = Math.sin(a), d = cast(mine.x, 0.05, mine.z, dx, 0, dz, 26, true) + 0.06;
      c.lineTo((mine.x + dx * d) * k, (mine.z + dz * d) * k);
    }
    c.fill();
    c.globalCompositeOperation = 'source-over';
    dark.changed();
    this.seen.clear();
    for (const o of sim.s.people) {
      if (o.team === who.team) continue;
      const dx = o.x - who.x, dz = o.z - who.z, d = Math.hypot(dx, dz) || 1;
      // A cover hides nobody from this height, walls do. Being half round a corner is enough.
      for (const w of [0, -0.3, 0.3]) {
        const tx = dx - (dz / d) * w, tz = dz + (dx / d) * w, e = Math.hypot(tx, tz);
        if (cast(who.x, y, who.z, tx / e, 0, tz / e, e, true) >= e - 1e-3 && (this.night || !sim.smoked(who.x, who.z, o.x, o.z))) { this.seen.add(o.id); break; }
      }
    }
  }
}
