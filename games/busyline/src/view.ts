// The picture of "占线", through the eyes of the player or from above at an angle. It only looks at
// the state of the rules. Everything of one sort is one piece for the graphics card, so sixty-four
// people cost hardly more pictures than eight.
import { Atlas, Blocks, Cards, Reliefs, Sheet, Spot, Stage } from '../../../shared/engine/solid';
import { Arm, BODY, BURSTS, CAR, CarKind, GUNS, HAMMER, ITEM, MARK, PACK, SMOKE, TALL, TOOL, isToss } from './data';
import type { Car } from './cars';
import { drawCar, drawMount } from './models';
import { FRAME, FREE, TEAM_COLOR, canvas, colorOf, hue, cloth, figure, furOf, glow, help, letter, mark, reachRing, ring } from './paint';
import { picOfArm } from './pics';
import { Scenery } from './scenery';
import { FLOOR, H, House, NAMES, W, MESH } from './world';
import type { Event, Person, Sim } from './sim';

export type Look = 'eyes' | 'above';
/** Cells for one pixel of a figure. */
const DOT = 0.0157;
/** From above, walls are drawn lower, so that they hide less, and figures are stretched against the slant. */
const LOW = 0.56, STRETCH = 1.5;
const PUFFS = 80, GREYS = ['#97a3bf', '#c9d2e6', '#7d88a3', '#eef2ff', '#b3bdd2'];
/** The dark over what cannot be seen from above: how many cells it covers, and pixels for each. */
const DARK = { cells: 72, px: 6 };
/** How far behind and above a car the eyes are that follow it. */
const CHASE: Record<CarKind, [back: number, up: number]> = { bike: [3.6, 1.5], jeep: [4.8, 2.1], apc: [5.8, 2.7], tank: [6.4, 2.7], heli: [8, 3], plane: [8.5, 2.6], base: [7, 3.1], truck: [6.4, 2.8], station: [7, 3] };
/** How a camera from above moves for something that is `y` high: this much further up the map. */
const LEAN = 21 / 30;
const DUST: Record<string, string> = { wall: '#d8d0c0', house: '#cfc7b6', parcel: '#d79a5a', cover: '#ffd21f', button: '#7b4fe0', banner: '#7fb0b8', rubble: '#b3aea3' };

interface Body { hit: number; hurt: number; fall: number; walk: number; x: number; y: number; z: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number; color: string; float?: boolean; age?: number }
interface Line { from: [number, number, number]; to: [number, number, number]; color: string; thick: number; t: number; life: number }

export class View {
  look: Look = 'eyes';
  /** Night mode: smoke is thin. */
  night = false;
  readonly stage: Stage;
  private folk = new Atlas(4096, 2600, true, 1);
  private signs = new Atlas(2048, 1024);
  private scenery: Scenery;
  private machines: Blocks;
  /** How high upright things are drawn, 1 through the eyes. */
  private k = 1;
  private clock = 0;
  /** Where the eyes are that follow a car, for whoever aims with them. */
  camera = { x: 0, y: 0, z: 0 };
  private rides: { x: number; y: number; z: number }[] = [];
  private people: Cards;
  private reach: Cards;
  private rings: Cards;
  private marks: Cards;
  private flags: Cards;
  private lights: Cards;
  private arms: Reliefs;
  private solid: Blocks;
  private bright: Blocks;
  private smoke: Blocks;
  private dark: Sheet;
  private darkness: CanvasRenderingContext2D;
  private spot: Record<string, Spot> = {};
  private strips = new Map<string, Spot>();
  private furs = new Map<number, string>();
  private bodies: Body[] = [];
  private bits: Bit[] = [];
  private lines: Line[] = [];
  private balls: { x: number; y: number; z: number; t: number; what: string; r: number }[] = [];
  private seen = new Set<number>();
  private raise = 0;
  private jolt = 0;
  private swing = 0;
  private bob = 0;
  private hand = '';
  private shake = 0;
  /** Seconds since the last picture. */
  private gap = 0;
  private span = TALL;
  private room = 1;
  private wide = 70;
  private fov = 70;
  private lead = { x: 0, z: 0 };

  /** `small` is for a phone: pictures of the ground and the shadows take a part of the memory only. */
  constructor(canvasEl: HTMLCanvasElement, private sheet: HTMLImageElement, small = false) {
    const s = (this.stage = new Stage(canvasEl, [30, 21], small ? 2048 : 4096));
    s.light({ sky: '#ffffff', ground: '#c9cfdd', soft: 2.1, sun: '#fff3da', hard: 1.9, from: [-22, 62, 40], over: [W / 2, H / 2], reach: Math.hypot(W, H) / 2 + 2 });
    this.scenery = new Scenery(s, small);
    this.machines = new Blocks(s, 1700);

    const sign = (k: string, c: HTMLCanvasElement): void => { this.spot[k] = this.signs.add(c); };
    const teams = [['0', TEAM_COLOR[0]], ['1', TEAM_COLOR[1]], ['null', FREE]] as const;
    // The large ones first, so that rows are filled well.
    for (const [n, color] of teams) sign(`reach${n}`, reachRing(color));
    for (const [n, color] of teams) NAMES.forEach((name, i) => sign(`cloth${i}${n}`, cloth(name, color)));
    for (const [n, color] of teams) NAMES.forEach((_, i) => sign(`letter${i}${n}`, letter(i, color)));
    sign('mark0', mark(0)); sign('mark1', mark(1)); sign('squad', mark(0, true)); sign('help', help());
    sign('ring0', ring(TEAM_COLOR[0])); sign('ring1', ring(TEAM_COLOR[1])); sign('mine', ring('#ffd21f', 14));
    sign('boom', glow('#ffb13d')); sign('white', glow('#ffffff')); sign('shade', canvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 6, 32, 32, 31); r.addColorStop(0, 'rgba(20,28,50,.6)'); r.addColorStop(1, 'rgba(20,28,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
    this.reach = new Cards(s, this.signs, 5, 'lie');
    this.rings = new Cards(s, this.signs, 110, 'lie');
    this.people = new Cards(s, this.folk, 70, 'stand', true);
    this.flags = new Cards(s, this.signs, 5, 'stand');
    this.lights = new Cards(s, this.signs, 40, 'face');
    this.marks = new Cards(s, this.signs, 80, 'face', false, true);
    this.arms = new Reliefs(s, (g) => picOfArm(g as Arm), 64);
    this.solid = new Blocks(s, 700);
    this.bright = new Blocks(s, 1100, false);
    this.smoke = new Blocks(s, PUFFS * 24);
    const c = canvas(DARK.cells * DARK.px, DARK.cells * DARK.px, () => {});
    this.darkness = c.getContext('2d')!;
    this.dark = new Sheet(s, c, DARK.cells, DARK.cells, false, [DARK.cells / MESH, DARK.cells / MESH]);
    this.setLook('eyes');
  }

  /** New people, for a new match. */
  cast(sim: Sim): void {
    this.scenery.load(sim.ground);
    let fresh = false;
    for (const p of sim.s.people) {
      const k = `${p.hero}/${hue(p.team)}`;
      if (!this.strips.has(k)) { this.strips.set(k, this.folk.add(figure(this.sheet, p.hero, colorOf(p.team)))); fresh = true; }
    }
    if (fresh) { this.folk.changed(); this.stage.ready(this.folk); }
    this.bodies = sim.s.people.map((p) => ({ hit: 0, hurt: 0, fall: 1, walk: 0, x: p.x, y: p.y, z: p.z }));
    this.bits = []; this.lines = []; this.balls = [];
    this.hand = '';
  }

  setLook(look: Look): void {
    this.look = look;
    const eyes = look === 'eyes';
    this.k = eyes ? 1 : LOW;
    this.scenery.stretch(this.k);
    this.dark.visible = !eyes;
    if (eyes) this.stage.air('#a9dcf5', ['#cfe8f2', 55, 185]); else this.stage.air('#465069');
    this.lead = { x: 0, z: 0 };
  }
  resize(w: number, h: number): void {
    this.stage.resize(w, h);
    // Whatever the shape of the window, about the same area is shown. A small one shows less, or nobody could be made out.
    const near = Math.min(w, h) < 500;
    this.span = Math.max(Math.min(near ? 7.6 : TALL, 20 * (h / w)), (near ? 7 : 9) * (h / w));
    // An upright window would be a slit to look through, so it sees further up and down.
    this.wide = Math.max(70, Math.min(96, (2 * Math.atan(Math.tan((27 * Math.PI) / 180) * (h / w)) * 180) / Math.PI));
  }
  /** Where on the map the mouse points, seen from above, at the height of a chest above ground that is `y` high. */
  point(px: number, py: number, y = 0): [number, number] { return this.stage.under(px, py, (y + 0.9) * this.k); }

  // ---- what happens ------------------------------------------------------------------------------

  /** What just happened, for the eye. */
  tell(events: Event[], sim: Sim, me: number): void {
    const eyes = this.look === 'eyes', { people } = sim.s, ear = this.bodies[me];
    const near = (x: number, z: number): boolean => Math.hypot(x - ear.x, z - ear.z) < (eyes ? 60 : 34);
    for (const e of events) {
      if (e.t === 'shot') {
        const p = people[e.id], g = GUNS[e.gun], built = p.car >= 0 && !!sim.cars.mount(p), mine = e.id === me && eyes && p.car < 0;
        this.bodies[e.id].hit = 0.14;
        if (e.id === me) { this.jolt = g.kick >= 0.03 ? 1 : 0.45; if (e.gun === 'hammer') this.swing = 1; }
        const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw);
        // The line begins at the muzzle: for the player's own eyes at the lower right.
        if (built) { if (near(e.x, e.z)) this.balls.push({ x: e.x, y: e.y, z: e.z, t: e.gun === 'cannon' ? 0.16 : 0.05, what: 'boom', r: e.gun === 'cannon' ? 1.8 : 0.5 }); if (e.gun === 'cannon' && e.id === me) this.shake = 0.12; }
        const x = built ? e.x : e.x + sx * 0.6 + (mine ? -sz * 0.16 : 0), z = built ? e.z : e.z + sz * 0.6 + (mine ? sx * 0.16 : 0), y = built ? e.y : mine ? e.y - 0.14 : p.y + (p.duck ? 0.45 : 0.7);
        for (const [ex, ey, ez, hit] of e.ends) {
          if (!near(e.x, e.z) && !near(ex, ez)) continue;
          const thick = g.charge ? 0.09 : sim.quiet(p) ? 0.012 : g.noise === 'snipe' ? 0.035 : 0.022, life = g.charge ? 0.35 : g.noise === 'snipe' ? 0.16 : 0.09;
          if (this.lines.length < 260) this.lines.push({ from: [x, y, z], to: [ex, ey, ez], color: g.color, thick: eyes ? thick : thick * 1.8, t: life, life });
          if (!hit && near(ex, ez)) this.burst(ex, ey, ez, 3, '#8b93a5', 1.4, 0.05);
        }
      } else if (e.t === 'hit') {
        const o = this.bodies[e.id];
        o.hurt = 0.1;
        if ((e.id !== me || !eyes) && near(o.x, o.z)) this.burst(o.x, o.y + (e.head ? 1.05 : 0.6), o.z, e.head ? 10 : 5, e.head ? '#ffe14d' : '#ff8a5a', 2.4, 0.06);
      } else if (e.t === 'boom') {
        const d = Math.hypot(ear.x - e.x, ear.z - e.z);
        this.shake = Math.max(this.shake, 0.14 * e.r * Math.max(0, 1 - d / (5 + e.r * 4)));
        if (d > 95) continue;
        this.burst(e.x, e.y + 0.3, e.z, d < 45 ? 36 : 12, '#ffb13d', 2 + e.r * 1.2, 0.05 + e.r * 0.02);
        this.balls.push({ x: e.x, y: e.y + 0.4, z: e.z, t: 0.3, what: 'boom', r: e.r * 0.95 });
        this.puff(e.x, e.y + 0.3, e.z, d < 45 ? 7 : 3, '#5d6880', e.r * 0.5);
      } else if (e.t === 'break') {
        if (!near(e.x, e.z)) continue;
        const house = e.what === 'house';
        this.burst(e.x, e.y, e.z, house ? 90 : 7, DUST[e.what] ?? DUST.wall, house ? 6 : 3, house ? 0.3 : 0.17);
        this.puff(e.x, e.y, e.z, house ? 34 : 2, '#cfc7b6', house ? e.size * 0.5 : 0.7);
        if (house) this.shake = Math.max(this.shake, 0.5 * Math.max(0, 1 - Math.hypot(ear.x - e.x, ear.z - e.z) / 26));
      } else if (e.t === 'burst') {
        if (near(e.x, e.z)) { this.burst(e.x, e.y + 0.8, e.z, 40, '#5d6880', 7, 0.24); this.puff(e.x, e.y + 0.8, e.z, 12, '#39435c', 1.6); }
      } else if (e.t === 'mend') { const b = this.bodies[e.id]; if (near(b.x, b.z)) this.burst(b.x + Math.sin(people[e.id].yaw) * 0.7, b.y + 0.7, b.z - Math.cos(people[e.id].yaw) * 0.7, 3, '#ffe14d', 1.6, 0.05);
      } else if (e.t === 'white') this.balls.push({ x: e.x, y: e.y + 0.3, z: e.z, t: 0.3, what: 'white', r: 2.6 });
      else if (e.t === 'up' || e.t === 'boost' || e.t === 'built' || e.t === 'box') {
        const b = this.bodies[e.id];
        if (e.t === 'up') { b.fall = 0; if (e.id === me) this.raise = 1; }
        if (near(b.x, b.z) && (e.id !== me || !eyes || e.t === 'built' || e.t === 'box')) this.burst(b.x + (e.t === 'up' || e.t === 'boost' ? 0 : Math.sin(people[e.id].yaw)), b.y + 0.5, b.z - (e.t === 'up' || e.t === 'boost' ? 0 : Math.cos(people[e.id].yaw)), 14, e.t === 'up' ? '#ffffff' : '#ffe14d', 3, 0.07);
      } else if ((e.t === 'take' || e.t === 'leave') && e.id === me) this.raise = 1;
      else if (e.t === 'back') { const b = this.bodies[e.id], p = people[e.id]; Object.assign(b, { fall: 0, walk: 0, hurt: 0, x: p.x, y: p.y, z: p.z }); if (e.id === me) this.lead = { x: 0, z: 0 }; }
      else if (e.t === 'taken') { const f = sim.ground.flags[e.at]; if (near(f.x, f.z)) this.burst(f.x, sim.ground.ground(f.x, f.z) + 4, f.z, 60, colorOf(e.team), 5, 0.12); }
    }
  }
  private burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number): void {
    for (let i = 0; i < n && this.bits.length < 600; i++) {
      const a = Math.random() * 7, u = Math.random(), v = speed * (0.4 + Math.random() * 0.6);
      this.bits.push({ x, y, z, vx: Math.cos(a) * v * (1 - u * 0.5), vy: u * v, vz: Math.sin(a) * v * (1 - u * 0.5), t: 0.35 + Math.random() * 0.45, size, color });
    }
  }
  /** Smoke and dust that rises and fades. */
  private puff(x: number, y: number, z: number, n: number, color: string, wide: number): void {
    for (let i = 0; i < n && this.bits.length < 700; i++) this.bits.push({ x: x + (Math.random() - 0.5) * wide * 2, y: y + Math.random() * wide, z: z + (Math.random() - 0.5) * wide * 2, vx: (Math.random() - 0.5) * 1.2, vy: 0.7 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.2, t: 0.6 + Math.random() * 1.1, size: 0.25 + Math.random() * 0.35 + wide * 0.06, color, float: true });
  }
  /** Whether the player, looking from above, sees that person. */
  visible(id: number): boolean { return this.look === 'eyes' || this.seen.has(id); }

  // ---- one picture -------------------------------------------------------------------------------

  /**
   * `me` is whose eyes are used, `yaw` and `pitch` where they look right now, `part` how far the
   * time is between the last step of the rules and the next, `aim` where the mouse is on the map.
   */
  draw(sim: Sim, me: number, yaw: number, pitch: number, part: number, dt: number, aim: [number, number] | null): void {
    const { s } = sim, who = s.people[me], eyes = this.look === 'eyes', lag = (part - 1) / 60;
    // The rules move in steps of a sixtieth; in between, along with the speed.
    this.bodies.forEach((b, i) => { const p = s.people[i], on = p.hp > 0 ? lag : 0; b.x = p.x + p.vx * on; b.z = p.z + p.vz * on; if (p.car >= 0 || Math.abs(p.y - b.y) > 2) b.y = p.y; else b.y += (p.y - b.y) * Math.min(1, dt * 30); });
    this.rides = s.cars.map((c) => ({ x: c.x + c.vx * lag, y: c.y + (c.ground ? 0 : c.vy * lag), z: c.z + c.vz * lag }));
    this.clock += dt;
    const mine = this.bodies[me];
    this.gap = dt;
    if (eyes) this.fromEyes(sim, who, mine, yaw, pitch, dt); else this.fromAbove(sim, who, mine, dt, aim);
    this.shake = Math.max(0, this.shake - dt);

    this.scenery.follow(eyes ? null : (h) => this.open(h, who), this.clock);
    this.garage(sim, mine, dt);
    this.crowd(sim, me, eyes ? yaw : 0, dt);
    this.places(sim, mine);
    this.loose(sim, who, mine, yaw);
    this.clouds(sim);
    this.hold(who, eyes && who.hp > 0 && who.car < 0 && !who.glass && !(who.zoom && GUNS[who.hand].blind && this.fov < 40), dt);
    this.stage.render();
  }

  /** From above: how many floors of a house may be seen, so that it hides neither the player nor what is around. */
  private open(h: House, who: Person): number {
    if (who.x > h.x && who.z > h.z && who.x < h.x + h.w && who.z < h.z + h.d) return who.y > h.base + h.floors * FLOOR - 0.5 ? 9 : Math.floor((who.y - h.base) / FLOOR + 0.2) + 1;
    // Behind it, or beside that.
    const behind = h.z - who.z, shade = h.floors * FLOOR * LOW * LEAN;
    return behind > -0.5 && behind < shade + 0.6 && who.x > h.x - 2 && who.x < h.x + h.w + 2 && who.y < h.base + h.floors * FLOOR ? 1 : 9;
  }
  /** Behind and above a car, as close as walls make it. */
  private fromBehind(sim: Sim, who: Person, c: Car, yaw: number, pitch: number, dt: number): void {
    const [back, up] = CHASE[c.kind], at = this.rides[c.id], g = sim.ground, shake = this.shake * 0.08, x = at.x, y = at.y + up, z = at.z;
    const dx = -Math.sin(yaw) * Math.cos(pitch), dy = -Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch), inMap = x > 1 && z > 1 && x < W - 1 && z < H - 1;
    const far = Math.max(1.2, inMap ? g.cast(x, y, z, dx, dy, dz, back + 0.4, true) - 0.4 : back);
    this.camera = { x: x + dx * far, y: Math.max(y + dy * far, g.ground(x + dx * far, z + dz * far) + 0.4), z: z + dz * far };
    const zoom = who.zoom && !sim.cars.mount(who) ? GUNS[who.hand].zoom! : 0, fov = zoom ? zoom * (this.wide / 70) : this.wide + Math.min(12, Math.hypot(c.vx, c.vz) * 0.5);
    this.fov += (fov - this.fov) * Math.min(1, dt * 8);
    this.stage.look({ ...this.camera, yaw: yaw + (Math.random() - 0.5) * shake, pitch: pitch + (Math.random() - 0.5) * shake, fov: this.fov, roll: c.kind === 'plane' ? -c.roll * 0.35 : 0 });
  }
  /** The cars, their guns, their shadows, and the smoke of those that will not last. */
  private garage(sim: Sim, mine: Body, dt: number): void {
    const { machines: b, rings, k } = this, eyes = this.look === 'eyes', { ground: g } = sim;
    b.begin(); rings.begin();
    for (const c of sim.s.cars) {
      const at = this.rides[c.id], far = Math.hypot(at.x - mine.x, at.z - mine.z);
      if (c.hp <= 0 || far > (eyes ? 170 : 46) || (!eyes && !this.sawCar.has(c.id) && hue(c.team) !== 0)) continue;
      const t = CAR[c.kind];
      drawCar(b, c, k, dt, { x: at.x, y: at.y * k, z: at.z });
      c.mounts.forEach((m, n) => { if (m && far < 90) { const [x, y, z] = sim.cars.at({ ...c, ...at }, t.seats[n].gun!.at); drawMount(b, c, n, m, x, y * k, z, k); } });
      const low = g.ground(at.x, at.z), size = t.long * 1.25;
      if (far < 90) rings.put({ x: at.x, y: (t.air ? g.floor(at.x, at.z, 0.5, at.y) : low) * k + 0.05, z: at.z, w: size, h: size, spot: this.spot.shade, fade: Math.max(0.35, 1 - (at.y - low) / 40) });
      if (c.hp < t.hp * 0.45 && far < 80 && Math.random() < dt * 14) this.puff(at.x, at.y + 1, at.z, 1, c.hp < t.hp * 0.2 ? '#39435c' : '#8b93a5', 0.5);
    }
    b.end();
  }
  private sawCar = new Set<number>();
  private fromEyes(sim: Sim, who: Person, mine: Body, yaw: number, pitch: number, dt: number): void {
    if (who.car >= 0) { this.fromBehind(sim, who, sim.s.cars[who.car], yaw, pitch, dt); return; }
    this.camera = { x: mine.x, y: mine.y + BODY.eye, z: mine.z };
    const shake = this.shake * 0.05, up = who.hp > 0, fov = up && who.glass ? ITEM.glass.zoom * (this.wide / 70) : up && who.zoom ? GUNS[who.hand].zoom! * (this.wide / 70) : this.wide + (up && who.run ? 6 : 0);
    this.fov += (fov - this.fov) * Math.min(1, dt * 18);
    this.stage.look({ x: mine.x, y: mine.y + (up ? sim.eye(who) - who.y : 0.35), z: mine.z, yaw: yaw + (Math.random() - 0.5) * shake, pitch: pitch + who.kick + (Math.random() - 0.5) * shake, fov: this.fov, roll: up ? 0 : 0.35 });
  }
  private fromAbove(sim: Sim, who: Person, mine: Body, dt: number, aim: [number, number] | null): void {
    // The camera moves ahead to where the mouse points, further through the scope.
    const car = who.car >= 0 ? sim.s.cars[who.car] : null, far = !car && (who.glass || (who.zoom && GUNS[who.hand].blind)), reach = far ? 0.62 : who.zoom ? 0.48 : 0.36, most = far ? 11 : who.zoom ? 8 : 6;
    let lx = aim ? (aim[0] - mine.x) * reach : 0, lz = aim ? (aim[1] - mine.z) * reach : 0;
    const l = Math.hypot(lx, lz), k = Math.min(1, dt * 5);
    if (l > most) { lx *= most / l; lz *= most / l; }
    this.lead.x += (lx - this.lead.x) * k;
    this.lead.z += (lz - this.lead.z) * k;
    // More of the map for whoever is fast or high up.
    this.room += ((car ? (CAR[car.kind].air ? 1.7 : 1.3) : 1) - this.room) * Math.min(1, dt * 2);
    this.stage.lookDown({ x: mine.x + this.lead.x + (Math.random() - 0.5) * this.shake * 0.5, z: mine.z + this.lead.z - mine.y * LOW * LEAN, tall: this.span * this.room });
    this.shroud(sim, who, mine);
  }

  private crowd(sim: Sim, me: number, camYaw: number, dt: number): void {
    const { s } = sim, who = s.people[me], eyes = this.look === 'eyes', mine = this.bodies[me], tall = eyes ? 1 : STRETCH;
    const { people, rings, marks, arms, k } = this;
    people.begin(); marks.begin(); arms.begin(); this.solid.begin();
    this.bodies.forEach((b, i) => {
      const p = s.people[i], friend = p.team === who.team, speed = Math.hypot(p.vx, p.vz), up = p.hp > 0;
      b.walk = speed > 0.4 && p.ground && p.car < 0 ? b.walk + dt * speed * 2.6 : 0;
      b.hit = Math.max(0, b.hit - dt);
      b.hurt = Math.max(0, b.hurt - dt);
      // Whoever can still be helped up stays where they fell.
      b.fall = up ? 0 : Math.min(p.down > 0 ? 0.55 : 1, b.fall + dt * 0.7);
      if (p.down > 0 && friend && i !== me) this.fallen(who, b);
      if (up && p.chute && i === me && eyes) this.silk(b, p);
      const car = p.car >= 0 ? s.cars[p.car] : null;
      if (car && !sim.cars.bare(p)) { if (up) this.tag(sim, who, p, i, b.x, b.y + 1.9, b.z); return; }
      if (up && !friend && !eyes && !this.seen.has(i) && p.marked > 0) this.tag(sim, who, p, i, b.x, b.y, b.z);
      if ((i === me && eyes && (!car || !up)) || (!up && b.fall >= 1) || !(eyes || friend || this.seen.has(i))) return;
      const dx = b.x - mine.x, dz = b.z - mine.z, far = Math.hypot(dx, dz);
      // Behind the camera there is nothing to draw.
      if (eyes && far > 3 && dx * Math.sin(camYaw) - dz * Math.cos(camYaw) < -1) return;
      if (!eyes && (Math.abs(dx - this.lead.x) > 32 * this.room || Math.abs(dz - this.lead.z) > 22 * this.room)) return;

      // Which side of the figure faces the camera.
      const off = p.yaw - (eyes ? Math.atan2(dx, -dz) : 0), ahead = Math.cos(off), right = Math.sin(off);
      // From the front is 0, from the back 4.
      const col = Math.round(4 - (Math.abs(Math.atan2(right, ahead)) / Math.PI) * 4);
      const step = b.hit > 0.06 ? 3 : speed > 0.4 && !car ? [1, 0, 2, 0][Math.floor(b.walk) % 4] : 0;
      const strip = this.strips.get(`${p.hero}/${hue(p.team)}`)!, one = (strip.r - strip.l) / (FRAME.views * FRAME.frames), l = strip.l + one * (col * FRAME.frames + step);
      // The fallen tip over and sink away. Team-mates right in front would fill the picture, so one looks through them.
      const down = Math.min(1, b.fall * 4), squat = p.duck ? 0.72 : 1;
      people.put({
        x: b.x, y: b.y * k - (FRAME.h - FRAME.foot) * DOT + down * 0.35 - Math.max(0, b.fall - 0.6) * 2.4, z: b.z, w: FRAME.w * DOT * (eyes ? 1 : 1.2), h: FRAME.h * DOT * squat * tall,
        spot: { l, t: strip.t, r: l + one, b: strip.b }, flip: col > 0 && col < 4 && right < 0, turn: -camYaw, tip: (down * Math.PI) / 2,
        fade: eyes && friend && !car ? Math.max(0.22, Math.min(1, (far - 0.8) / 1.8)) : 1, flash: b.hurt > 0 ? 0.55 : p.safe > 0 ? 0.25 : 0,
      });
      if (!up) return;
      if (p.chute) this.silk(b, p);
      if (p.rush > 0 && speed > 1 && Math.random() < dt * 22) this.burst(b.x, b.y + 0.15, b.z, 1, '#ffe14d', 0.8, 0.09);
      if (!car) rings.put({ x: b.x, y: 0.05 + (p.ground ? b.y : sim.ground.floor(b.x, b.z, 0.3, b.y)) * k + this.steep(sim, b.x, b.z, p.y), z: b.z, w: 1.05, h: 1.05, spot: this.spot[i === me ? 'mine' : `ring${hue(p.team)}`] });
      this.tag(sim, who, p, i, b.x, b.y, b.z);
      // From far away nobody can tell what they hold.
      if (far > 55 || (car && !sim.cars.bare(p)) || (car && (p.seat === 0 || !!sim.cars.mount(p)))) return;
      const f = 0.36 - (b.hit > 0 ? 0.08 : 0), h = 0.52 * squat * tall, toss = isToss(p.hand);
      // From above, one that points away would be hidden by its owner.
      arms.put(p.hand, b.x + Math.sin(p.yaw) * f + Math.cos(p.yaw) * 0.1, b.y * k + h, b.z - Math.cos(p.yaw) * f + Math.sin(p.yaw) * 0.1 + (eyes ? 0 : 0.3), 0.026, p.yaw, toss ? 0 : p.reload > 0 ? -0.7 : p.hand === 'hammer' ? (b.hit > 0 ? -0.5 : 0.9) : p.run ? 0.6 : p.pitch);
    });
    this.kits(sim, mine);
    people.end(); rings.end();
  }
  private silk(b: Body, p: Person): void { for (const [a, w, h] of [[2.9, 1.1, 0.16], [2.72, 1.8, 0.18], [2.5, 2.3, 0.2]]) this.solid.put(b.x, (b.y + a) * this.k, b.z, w, h, w, h < 0.17 ? colorOf(p.team) : '#f4f7ff'); }
  /** The mark over a team-mate who is down. Medics see it from further away. */
  private fallen(who: Person, b: Body): void {
    const mine = this.bodies[who.id], far = Math.hypot(b.x - mine.x, b.z - mine.z), eyes = this.look === 'eyes', medic = who.kit.job === 'medic';
    if (far > (medic ? 45 : 18) || who.hp <= 0) return;
    const size = eyes ? (medic ? 0.34 : 0.24) * Math.max(1, far / 8) : 0.6;
    this.marks.put({ x: b.x, y: b.y * this.k + 0.75 + size / 2, z: b.z, w: size, h: size, spot: this.spot.help, fade: medic ? 1 : 0.7 });
  }
  /** What supporters and engineers put down: boxes with a bar of what is left in them, and covers while they grow, and the packs of those who went down. */
  private kits(sim: Sim, mine: Body): void {
    const { solid: b, k } = this, reach = this.look === 'eyes' ? 80 : 34;
    for (const q of sim.s.boxes) {
      if (Math.hypot(q.x - mine.x, q.z - mine.z) > reach) continue;
      const y = q.y * k, put = (x: number, h: number, z: number, w: number, t: number, d: number, c: string): void => b.put(q.x + x, y + h * k, q.z + z, w, t * k, d, c), part = Math.max(0.04, q.left / ITEM.box.holds);
      put(0, 0.2, 0, 0.78, 0.4, 0.5, '#5f7a68'); put(0, 0.43, 0, 0.82, 0.07, 0.54, '#6f8f78'); put(0, 0.49, 0, 0.3, 0.06, 0.08, '#2a3145');
      // The zip of an archive runs down its lid and front.
      put(0, 0.475, 0, 0.09, 0.03, 0.55, '#ffe14d'); put(0, 0.24, 0.26, 0.09, 0.36, 0.03, '#ffe14d'); put(0, 0.24, -0.26, 0.09, 0.36, 0.03, '#ffe14d');
      for (const s of [-1, 1]) { put(s * 0.4, 0.22, 0, 0.03, 0.2, 0.36, colorOf(q.team)); put(0, 0.12, s * 0.265, 0.68, 0.08, 0.03, '#2a3145'); put(-0.34 + part * 0.34, 0.12, s * 0.275, 0.68 * part, 0.06, 0.03, '#5dff8f'); }
    }
    for (const q of sim.s.packs) {
      // Shortly before it is gone it comes and goes.
      if (Math.hypot(q.x - mine.x, q.z - mine.z) > reach || (q.t < PACK.blinks && q.t % 0.5 < 0.2)) continue;
      const y = q.y * k, put = (x: number, h: number, z: number, w: number, t: number, d: number, c: string): void => b.put(q.x + x, y + h * k, q.z + z, w, t * k, d, c);
      put(0, 0.17, 0, 0.56, 0.34, 0.4, '#a9793f'); put(0, 0.37, 0, 0.5, 0.08, 0.34, '#c4935a'); put(0, 0.46, 0, 0.62, 0.12, 0.14, '#7d8a5a');
      for (const s of [-1, 1]) { put(s * 0.16, 0.22, 0, 0.06, 0.42, 0.44, '#4a3726'); put(0, 0.13, s * 0.22, 0.26, 0.16, 0.05, '#c4935a'); put(s * 0.29, 0.14, 0, 0.05, 0.18, 0.24, '#c4935a'); }
    }
    for (const p of sim.s.people) {
      if (p.build <= 0 || p.hp <= 0 || p.kit.job !== 'engineer' || Math.hypot(p.x - mine.x, p.z - mine.z) > reach) continue;
      const r = sim.items.place(p);
      if (!r) continue;
      const h = Math.max(0.05, (p.build / ITEM.cover.secs) * 0.85), x = r.x + r.w / 2, z = r.z + r.d / 2;
      b.put(x, (sim.ground.base[r.z * W + r.x] + h / 2) * k, z, r.w - 0.06, h * k, r.d - 0.06, '#e0b71c');
    }
  }
  /** A ring on a slope would vanish in it on one side. */
  private steep(sim: Sim, x: number, z: number, y: number): number {
    const g = sim.ground;
    return y > g.ground(x, z) + 0.1 ? 0 : Math.min(0.3, (Math.abs(g.ground(x + 0.4, z) - g.ground(x - 0.4, z)) + Math.abs(g.ground(x, z + 0.4) - g.ground(x, z - 0.4))) * 0.6 * this.k);
  }
  /** The mark over somebody. That of an enemy shows no more than the head does, or it would betray who hides. */
  private tag(sim: Sim, who: Person, p: Person, i: number, x: number, y: number, z: number): void {
    const eyes = this.look === 'eyes', friend = p.team === who.team, mine = this.bodies[who.id], squat = p.duck ? 0.72 : 1, far = Math.hypot(x - mine.x, z - mine.z), car = p.car >= 0, known = !friend && (p.marked > 0 || (car && sim.s.cars[p.car].marked > 0));
    if (i === who.id || (car && p.car === who.car) || (car && p.seat > 0 && !sim.cars.bare(p)) || (!eyes && !friend && !this.seen.has(i) && !known)) return;
    const night = this.night || !sim.smoked(mine.x, mine.z, x, z, mine.y, y), ok = !eyes || known || (friend ? far < 60 : far < (car ? MARK.car : MARK.far) && night && sim.ground.clear(mine.x, sim.eye(who) + (who.car >= 0 ? 1.4 : 0), mine.z, x, y + 1.05 * squat, z));
    if (!ok) return;
    const size = (eyes ? 0.2 * Math.max(1, far / 8) : 0.36) * (known ? 1.5 : friend ? 1 : 0.75);
    this.marks.put({ x, y: y * this.k + 1.52 * (eyes ? 1 : STRETCH) * squat + size / 2 - 0.1, z, w: size, h: size, spot: this.spot[friend && p.squad === who.squad ? 'squad' : `mark${hue(p.team)}`], fade: friend ? (eyes ? Math.max(0.45, 1 - far / 60) : 1) : known ? 1 : 0.55 });
  }

  /** The points: their rings on the ground, their flags, and letters that can be seen from anywhere. */
  private places(sim: Sim, mine: Body): void {
    const { reach, flags, marks, solid } = this, eyes = this.look === 'eyes';
    reach.begin(); flags.begin();
    sim.s.posts.forEach((q, i) => {
      const { x, z } = sim.ground.flags[i], tall = eyes ? 5.2 : 3.4, b = sim.ground.ground(x, z) * this.k, y = b + 1 + (tall - 2.3) * Math.abs(q.own), k = String(q.team === null ? null : hue(q.team));
      reach.put({ x, y: b + 0.03, z, w: 10, h: 10, spot: this.spot[`reach${k}`] });
      solid.put(x, b + tall / 2, z, 0.13, tall, 0.13, '#39435c');
      solid.put(x, b + 0.12, z, 0.9, 0.24, 0.9, '#9aa3b8');
      // The cloth hangs beside its pole, on the right as the player sees it.
      const a = eyes ? Math.atan2(x - mine.x, -(z - mine.z)) : 0, out = 1.06;
      flags.put({ x: x + Math.cos(a) * out, y, z: z + Math.sin(a) * out, w: 2, h: 1.18, spot: this.spot[`cloth${i}${q.own > 0.02 ? hue(0) : q.own < -0.02 ? hue(1) : 'null'}`], turn: -a });
      const far = Math.hypot(x - mine.x, z - mine.z);
      if (eyes && far > 9) { const size = 0.034 * far; marks.put({ x, y: b + 6 + far * 0.03, z, w: size, h: size, spot: this.spot[`letter${i}${k}`], fade: 0.85 }); }
    });
    reach.end(); flags.end(); marks.end(); solid.end();
  }

  /** Pins, things in the air, tracers and bits. */
  private loose(sim: Sim, who: Person, mine: Body, yaw: number): void {
    const { s } = sim, { arms, bright, lights, k: up } = this, eyes = this.look === 'eyes';
    for (const q of s.pins) {
      const known = s.people[q.by].team === who.team || (who.gear === 'tool' && Math.hypot(q.x - who.x, q.z - who.z) < TOOL.r) || Math.hypot(q.x - who.x, q.z - who.z) < 9;
      if (known && (eyes || Math.hypot(q.x - mine.x, q.z - mine.z) < 34)) arms.put('pinMine', q.x, q.y * up + 0.24, q.z, 0.028, q.id);
    }
    for (const q of s.flying) arms.put(q.what, q.x, q.y * up + 0.1, q.z, eyes ? 0.028 : 0.045, q.t * 6, -q.t * 9);
    arms.end();
    bright.begin();
    this.lines = this.lines.filter((l) => (l.t -= this.gap) > 0);
    for (const l of this.lines) bright.beam(l.from[0], l.from[1] * up, l.from[2], l.to[0], l.to[1] * up, l.to[2], l.thick * (0.35 + (0.65 * l.t) / l.life), l.color);
    for (const q of s.shells) {
      const v = Math.hypot(q.vx, q.vy, q.vz) || 1, long = q.gun === 'bomb' ? 0.5 : 0.9, w = q.gun === 'missile' ? 0.14 : 0.22;
      bright.beam(q.x, q.y * up, q.z, q.x - (q.vx / v) * long, (q.y - (q.vy / v) * long) * up, q.z - (q.vz / v) * long, w, q.gun === 'bomb' ? '#39435c' : '#ffe9a8');
      if (q.gun !== 'bomb' && Math.random() < this.gap * 60) this.puff(q.x - (q.vx / v) * 1.2, q.y - 0.2, q.z - (q.vz / v) * 1.2, 1, '#dfe5f3', 0.12);
    }
    this.bits = this.bits.filter((q) => (q.t -= this.gap) > 0);
    for (const q of this.bits) {
      if (!q.float) q.vy -= 9 * this.gap;
      q.x += q.vx * this.gap; q.y += q.vy * this.gap; q.z += q.vz * this.gap;
      const low = q.float ? -9 : sim.ground.ground(q.x, q.z) + 0.03;
      if (q.y < low) { q.y = low; q.vx *= 0.8; q.vz *= 0.8; }
      // Smoke grows out of nothing: a cube that is there at once flashes behind whatever drives.
      if (q.float) q.age = (q.age ?? 0) + this.gap;
      const k = q.size * Math.min(1, q.t * (q.float ? 1.6 : 4), q.float ? q.age! / 0.25 : 1);
      bright.put(q.x, q.y * up, q.z, k, k, k, q.color, q.float ? q.t : 0);
    }
    if (!eyes && who.hp > 0 && (who.car < 0 || sim.cars.bare(who))) {
      // A thin line along which the next shot goes.
      const dx = Math.sin(yaw), dz = -Math.cos(yaw), t = Math.tan(who.pitch), h = mine.y + 0.8, far = Math.min(18, sim.ground.cast(mine.x, h, mine.z, dx * Math.cos(who.pitch), Math.sin(who.pitch), dz * Math.cos(who.pitch), 18));
      if (far > 1) bright.beam(mine.x + dx * 0.9, h * up, mine.z + dz * 0.9, mine.x + dx * far, (h + t * far) * up, mine.z + dz * far, 0.03, '#e58a80');
    }
    bright.end();
    lights.begin();
    this.balls = this.balls.filter((q) => (q.t -= this.gap) > 0);
    for (const q of this.balls) { const size = q.r * (0.4 + (0.3 - q.t) * 4); lights.put({ x: q.x, y: q.y * up, z: q.z, w: size, h: size, spot: this.spot[q.what], fade: Math.min(1, q.t / 0.3) }); }
    lights.end();
  }

  /** Clouds of grey cubes, like a picture that has been made unreadable. */
  private clouds(sim: Sim): void {
    const { smoke } = this, mine = sim.s.clouds;
    smoke.begin();
    smoke.opacity = this.night ? 0.08 : this.look === 'above' ? 0.8 : 1;
    for (const c of mine) {
      const r = sim.wide(c), age = SMOKE.secs - c.t;
      for (let i = 0; i < PUFFS; i++) {
        // Evenly over a disc by the golden angle, in four layers, each cube stirring a little.
        const a = i * 2.39996 + age * 0.12, d = Math.sqrt((i + 0.5) / PUFFS) * r * 0.92, h = 0.35 + (i % 4) * 0.52 + Math.sin(age * 1.3 + i) * 0.08, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
        // None within a wall or a cover, or it would stick out on the other side.
        const low = Math.max(c.y - 0.1, sim.ground.ground(x, z));
        if (sim.ground.solid(Math.floor(x), Math.floor(z), low + h - 0.2, low + h + 0.1)) continue;
        const k = (0.66 + ((i * 5) % 7) * 0.05) * Math.min(1, r / SMOKE.r + 0.15);
        smoke.put(x, (low + h * Math.min(1, r / SMOKE.r)) * this.k, z, k, k, k, GREYS[(i * 7 + (i >> 3)) % 5]);
      }
    }
    smoke.end();
  }

  /** What the player holds in front of the eyes. */
  private hold(p: Person, on: boolean, dt: number): void {
    if (!on) { this.arms.hold(null); this.hand = ''; return; }
    const { arms } = this, hammer = p.hand === 'hammer', toss = isToss(p.hand);
    if (this.hand !== p.hand) {
      this.hand = p.hand;
      this.raise = 1;
      if (!this.furs.has(p.hero)) this.furs.set(p.hero, furOf(this.sheet, p.hero));
      arms.hold(p.hand, this.furs.get(p.hero), hammer ? 0.9 : toss ? 0.3 : 0);
    }
    const fall = (v: number, k: number): number => Math.max(0, v - dt * k);
    this.raise = fall(this.raise, 3.4);
    this.jolt = fall(this.jolt, 6);
    this.swing = fall(this.swing, 1 / HAMMER.arc + 2.2);
    const v = Math.hypot(p.vx, p.vz), g = GUNS[p.hand];
    this.bob += dt * v * 2.7;
    const sway = Math.min(1.6, v / BODY.speed) * 0.012, dip = p.reload > 0 ? Math.sin(Math.min(1, (1 - p.reload / g.reload) * 1.02) * Math.PI) : p.run ? 0.55 : 0, blow = Math.sin(this.swing * Math.PI);
    const right = 0.3 + Math.cos(this.bob) * sway, up = -0.23 - Math.abs(Math.sin(this.bob)) * sway - this.raise * 0.3 - dip * 0.22, ahead = 0.78 - this.jolt * 0.09;
    if (hammer) arms.sway(right, up, ahead + blow * 0.15, -0.2 - blow * 1.1, blow * 0.7, 0.2); else arms.sway(right, up, ahead, this.jolt * 0.12 - this.raise * 0.5 - dip * 0.5);
    const lit = g.mag > 0 && !g.quiet && !(g.alt === 'quiet' && p.ammo[p.hand]?.alt) && this.jolt > (g.kick < 0.03 ? 0.28 : 0.75);
    arms.fire(lit ? g.color : null, Math.random() * 3);
  }

  /** Darkens the ground out of the player's sight and notes who stands in it. */
  private shroud(sim: Sim, who: Person, mine: Body): void {
    const c = this.darkness, { cells, px } = DARK, size = cells * px, g = sim.ground;
    // It moves by whole meshes of the ground: only then does it lie on it everywhere, and its edges do not swim.
    const x0 = Math.round((mine.x + this.lead.x) / MESH) * MESH, z0 = Math.round((mine.z + this.lead.z) / MESH) * MESH, ox = x0 - cells / 2, oz = z0 - cells / 2;
    c.clearRect(0, 0, size, size);
    c.fillStyle = 'rgba(28,38,66,.5)';
    c.fillRect(0, 0, size, size);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    // From a car or from the air one sees over what lies around, and far down.
    const high = who.car >= 0 || !who.ground ? 1.4 : 0.15, y = sim.eye(who) + (who.car >= 0 ? high : 0), home = who.car < 0 ? g.houseAt(who.x, who.z) : null, house = home && who.y > home.base + 1.5 ? home : null, flying = !house && y > g.ground(who.x, who.z) + 8;
    for (let i = 0; i < 300; i++) {
      const a = (i / 150) * Math.PI, dx = Math.cos(a), dz = Math.sin(a);
      // Along the ground: where the eye would lose it behind a wall. Hills hide little from above, so they do not count.
      let d = flying ? 34 : this.wall(sim, mine.x, y, mine.z, dx, dz) + 0.06;
      // From upstairs only the walls of one's own house are in the way: what is past a window lies open.
      if (house && d < 34 && g.houseAt(mine.x + dx * (d - 0.3), mine.z + dz * (d - 0.3)) !== house) d = 34;
      c.lineTo((mine.x + dx * d - ox) * px, (mine.z + dz * d - oz) * px);
    }
    c.fill();
    c.globalCompositeOperation = 'source-over';
    this.dark.at(x0, 0, z0);
    this.dark.drape((x, z) => g.ground(x, z) * LOW + 0.04);
    this.dark.changed();
    this.seen.clear();
    this.sawCar.clear();
    const reach = flying ? 44 : 34;
    for (const o of sim.s.cars) if (o.hp > 0 && Math.hypot(o.x - who.x, o.z - who.z) < reach && (o.team === who.team || o.y > g.ground(o.x, o.z) + 6 || g.clear(who.x, y, who.z, o.x, o.y + 1, o.z, true))) this.sawCar.add(o.id);
    for (const o of sim.s.people) {
      const dx = o.x - who.x, dz = o.z - who.z, d = Math.hypot(dx, dz) || 1;
      if (o.team === who.team || d > 32) continue;
      if (o.car >= 0) { if (this.sawCar.has(o.car)) this.seen.add(o.id); continue; }
      // Low things hide nobody from this height, walls do. Being half round a corner is enough.
      for (const w of [0, -0.3, 0.3]) if (g.clear(who.x, y, who.z, o.x - (dz / d) * w, o.y + 0.95, o.z + (dx / d) * w, true) && (this.night || !sim.smoked(who.x, who.z, o.x, o.z, y, o.y))) { this.seen.add(o.id); break; }
    }
  }
  /** How far it is to the next wall of a house, whatever else is in between. */
  private wall(sim: Sim, x: number, y: number, z: number, dx: number, dz: number): number {
    const g = sim.ground;
    let d = 0;
    // Hills in between are stepped over.
    for (let n = 0; n < 6 && d < 32; n++) {
      const h = Math.max(y, g.ground(x + dx * d, z + dz * d) + 1);
      d += g.cast(x + dx * d, h, z + dz * d, dx, 0, dz, 32 - d, true);
      if (g.struck?.what !== 'ground') return Math.min(32, d);
      d += 0.6;
    }
    return Math.min(32, d);
  }
}
