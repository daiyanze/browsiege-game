// The picture of "占线", through the eyes of the player or from above at an angle. It only looks at
// the state of the rules. Everything of one sort is one piece for the graphics card, so sixty-four
// people cost hardly more pictures than eight.
import { picOf } from '../unpack/arsenal';
import { Atlas, Blocks, Cards, Reliefs, Shapes, Sheet, Side, Spot, Stage } from '../engine/solid';
import { BODY, GUNS, GunId, HAMMER, SMOKE, TALL, TOOL, isToss } from './data';
import { FLAGS, H, NAMES, PIECES, W } from './map';
import { FRAME, FREE, LOOKS, ROOFS, TEAM_COLOR, canvas, cloth, figure, front, furOf, glow, ground, letter, mark, reachRing, ring, roof, side } from './paint';
import type { Event, Person, Sim } from './sim';

export type Look = 'eyes' | 'above';
/** Cells for one pixel of a figure. */
const DOT = 0.0305;
/** From above, walls are drawn lower, so that they hide less, and figures are stretched against the slant. */
const LOW = 0.56, STRETCH = 1.5;
const PUFFS = 80, GREYS = ['#97a3bf', '#c9d2e6', '#7d88a3', '#eef2ff', '#b3bdd2'];
/** The dark over what cannot be seen from above: how many cells it covers, and pixels for each. */
const DARK = { cells: 72, px: 6 };
/** What does not hide anybody from a raised view. */
const OVER = 2.2;

interface Body { hit: number; hurt: number; fall: number; walk: number; x: number; y: number; z: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number; color: string }
interface Line { from: [number, number, number]; to: [number, number, number]; color: string; thick: number; t: number; life: number }

export class View {
  look: Look = 'eyes';
  /** Night mode: smoke is thin. */
  night = false;
  readonly stage: Stage;
  private folk = new Atlas(4096, 1088, true, 1);
  private signs = new Atlas(2048, 1024);
  private tall: Shapes;
  private low: Shapes;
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
  private wide = 70;
  private fov = 70;
  private lead = { x: 0, z: 0 };

  /** `small` is for a phone: pictures of the ground and the shadows take a part of the memory only. */
  constructor(canvasEl: HTMLCanvasElement, private sheet: HTMLImageElement, small = false) {
    const s = (this.stage = new Stage(canvasEl, [30, 21], small ? 2048 : 4096));
    s.light({ sky: '#ffffff', ground: '#c9cfdd', soft: 2.1, sun: '#fff3da', hard: 1.9, from: [-10, 34, 26], over: [W / 2, H / 2], reach: Math.hypot(W, H) / 2 + 2 });
    new Sheet(s, ground(small ? 20 : 32), W, H).at(W / 2, 0, H / 2);
    const world = new Atlas(4096, 2048, false, 3);
    this.tall = new Shapes(s, world);
    this.low = new Shapes(s, world);
    this.build(world);

    const sign = (k: string, c: HTMLCanvasElement): void => { this.spot[k] = this.signs.add(c); };
    const teams = [['0', TEAM_COLOR[0]], ['1', TEAM_COLOR[1]], ['null', FREE]] as const;
    // The large ones first, so that rows are filled well.
    for (const [n, color] of teams) sign(`reach${n}`, reachRing(color));
    for (const [n, color] of teams) NAMES.forEach((name, i) => sign(`cloth${i}${n}`, cloth(name, color)));
    for (const [n, color] of teams) NAMES.forEach((_, i) => sign(`letter${i}${n}`, letter(i, color)));
    sign('mark0', mark(0)); sign('mark1', mark(1)); sign('squad', mark(0, true));
    sign('ring0', ring(TEAM_COLOR[0])); sign('ring1', ring(TEAM_COLOR[1])); sign('mine', ring('#ffd21f', 14));
    sign('boom', glow('#ffb13d')); sign('white', glow('#ffffff'));
    this.reach = new Cards(s, this.signs, 5, 'lie');
    this.rings = new Cards(s, this.signs, 70, 'lie');
    this.people = new Cards(s, this.folk, 70, 'stand', true);
    this.flags = new Cards(s, this.signs, 5, 'stand');
    this.lights = new Cards(s, this.signs, 24, 'face');
    this.marks = new Cards(s, this.signs, 80, 'face', false, true);
    this.arms = new Reliefs(s, (g) => picOf(g as GunId).img, 64);
    this.solid = new Blocks(s, 40);
    this.bright = new Blocks(s, 900, false);
    this.smoke = new Blocks(s, PUFFS * 24);
    const c = canvas(DARK.cells * DARK.px, DARK.cells * DARK.px, () => {});
    this.darkness = c.getContext('2d')!;
    this.dark = new Sheet(s, c, DARK.cells, DARK.cells, false);
    this.setLook('eyes');
  }

  /** The page: its buildings, walls and what lies around, all in two pieces. */
  private build(world: Atlas): void {
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, spots = new Map<string, Spot>();
    const once = (key: string, make: () => HTMLCanvasElement): Spot => { let p = spots.get(key); if (!p) spots.set(key, (p = world.add(make()))); return p; };
    let n = 0;
    PIECES.forEach((c, k) => {
      const { x, z, w, d, h, kind } = c;
      if (kind === 'house') {
        // Three pictures for each size are enough, turned about so that none stands next to itself.
        const face = (len: number): Side => { const v = n++ % 3, look = LOOKS[(n * 5 + len) % LOOKS.length]; return once(`${len}/${h}/${v}`, () => front(len, h, look, rnd)); };
        this.tall.box(x, 0, z, w, h, d, face(w), face(d), face(w), face(d), once(`roof${w}/${d}/${k % 4}`, () => roof(w, d, ROOFS[k % 4])));
      } else {
        const face = (len: number): Side => once(`${kind}${len}`, () => side(kind, len, h));
        const top = { parcel: '#e3ad72', button: '#a585f5', wall: '#dfe4ee', banner: '#6f8a94' }[kind];
        (h > 1.5 ? this.tall : this.low).box(x, 0, z, w, h, d, face(w), face(d), face(w), face(d), top);
      }
    });
    // The rim of the window around everything.
    const rim = '#6b7690', lid = '#8c96ad';
    this.tall.box(0, 0, 0, W, 3, 1, rim, null, null, null, lid);
    this.tall.box(0, 0, H - 1, W, 3, 1, null, null, rim, null, lid);
    this.tall.box(0, 0, 1, 1, 3, H - 2, null, rim, null, null, lid);
    this.tall.box(W - 1, 0, 1, 1, 3, H - 2, null, null, null, rim, lid);
    this.tall.weld();
    this.low.weld();
    this.stage.ready(world);
  }

  /** New people, for a new match. */
  cast(sim: Sim): void {
    let fresh = false;
    for (const p of sim.s.people) {
      const k = `${p.hero}/${p.team}`;
      if (!this.strips.has(k)) { this.strips.set(k, this.folk.add(figure(this.sheet, p.hero, TEAM_COLOR[p.team]))); fresh = true; }
    }
    if (fresh) { this.folk.changed(); this.stage.ready(this.folk); }
    this.bodies = sim.s.people.map((p) => ({ hit: 0, hurt: 0, fall: 1, walk: 0, x: p.x, y: p.y, z: p.z }));
    this.bits = []; this.lines = []; this.balls = [];
    this.hand = '';
  }

  setLook(look: Look): void {
    this.look = look;
    const eyes = look === 'eyes';
    this.tall.stretch(eyes ? 1 : LOW);
    this.dark.visible = !eyes;
    if (eyes) this.stage.air('#a9dcf5', ['#cfe8f2', 38, 125]); else this.stage.air('#465069');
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
  /** Where on the map the mouse points, seen from above, at the height of a chest. */
  point(px: number, py: number): [number, number] { return this.stage.under(px, py, 0.75); }

  // ---- what happens ------------------------------------------------------------------------------

  /** What just happened, for the eye. */
  tell(events: Event[], sim: Sim, me: number): void {
    const eyes = this.look === 'eyes', { people } = sim.s, ear = this.bodies[me];
    const near = (x: number, z: number): boolean => Math.hypot(x - ear.x, z - ear.z) < (eyes ? 60 : 34);
    for (const e of events) {
      if (e.t === 'shot') {
        const p = people[e.id], g = GUNS[e.gun], mine = e.id === me && eyes;
        this.bodies[e.id].hit = 0.14;
        if (e.id === me) { this.jolt = g.kick >= 0.03 ? 1 : 0.45; if (e.gun === 'hammer') this.swing = 1; }
        const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw);
        // The line begins at the muzzle: for the player's own eyes at the lower right.
        const x = e.x + sx * 0.6 + (mine ? -sz * 0.16 : 0), z = e.z + sz * 0.6 + (mine ? sx * 0.16 : 0), y = mine ? e.y - 0.14 : p.y + (eyes ? 0.6 : 0.75);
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
        this.burst(e.x, e.y + 0.3, e.z, 40, '#ffb13d', 5, 0.1);
        this.balls.push({ x: e.x, y: e.y + 0.4, z: e.z, t: 0.3, what: 'boom', r: 2.6 });
        this.shake = Math.max(this.shake, 0.35 * Math.max(0, 1 - Math.hypot(ear.x - e.x, ear.z - e.z) / 10));
      } else if (e.t === 'white') this.balls.push({ x: e.x, y: e.y + 0.3, z: e.z, t: 0.3, what: 'white', r: 2.6 });
      else if (e.t === 'take' && e.id === me) this.raise = 1;
      else if (e.t === 'back') { const b = this.bodies[e.id], p = people[e.id]; Object.assign(b, { fall: 0, walk: 0, hurt: 0, x: p.x, y: p.y, z: p.z }); if (e.id === me) this.lead = { x: 0, z: 0 }; }
      else if (e.t === 'taken') { const f = FLAGS[e.at]; if (near(f.x, f.z)) this.burst(f.x, 4, f.z, 60, TEAM_COLOR[e.team], 5, 0.12); }
    }
  }
  private burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number): void {
    for (let i = 0; i < n && this.bits.length < 600; i++) {
      const a = Math.random() * 7, u = Math.random(), v = speed * (0.4 + Math.random() * 0.6);
      this.bits.push({ x, y, z, vx: Math.cos(a) * v * (1 - u * 0.5), vy: u * v, vz: Math.sin(a) * v * (1 - u * 0.5), t: 0.35 + Math.random() * 0.45, size, color });
    }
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
    this.bodies.forEach((b, i) => { const p = s.people[i], on = p.hp > 0 ? lag : 0; b.x = p.x + p.vx * on; b.z = p.z + p.vz * on; b.y += (p.y - b.y) * Math.min(1, dt * 30); });
    const mine = this.bodies[me];
    this.gap = dt;
    if (eyes) this.fromEyes(sim, who, mine, yaw, pitch, dt); else this.fromAbove(sim, who, mine, dt, aim);
    this.shake = Math.max(0, this.shake - dt);

    this.crowd(sim, me, eyes ? yaw : 0, dt);
    this.places(sim, mine);
    this.loose(sim, who, mine, yaw);
    this.clouds(sim);
    this.hold(who, eyes && who.hp > 0 && !(who.zoom && GUNS[who.hand].blind && this.fov < 40), dt);
    this.stage.render();
  }

  private fromEyes(sim: Sim, who: Person, mine: Body, yaw: number, pitch: number, dt: number): void {
    const shake = this.shake * 0.05, up = who.hp > 0, fov = up && who.zoom ? GUNS[who.hand].zoom! * (this.wide / 70) : this.wide + (up && who.run ? 6 : 0);
    this.fov += (fov - this.fov) * Math.min(1, dt * 18);
    this.stage.look({ x: mine.x, y: mine.y + (up ? sim.eye(who) - who.y : 0.35), z: mine.z, yaw: yaw + (Math.random() - 0.5) * shake, pitch: pitch + who.kick + (Math.random() - 0.5) * shake, fov: this.fov, roll: up ? 0 : 0.35 });
  }
  private fromAbove(sim: Sim, who: Person, mine: Body, dt: number, aim: [number, number] | null): void {
    // The camera moves ahead to where the mouse points, further through the scope.
    const far = who.zoom && GUNS[who.hand].blind, reach = far ? 0.62 : who.zoom ? 0.48 : 0.36, most = far ? 11 : who.zoom ? 8 : 6;
    let lx = aim ? (aim[0] - mine.x) * reach : 0, lz = aim ? (aim[1] - mine.z) * reach : 0;
    const l = Math.hypot(lx, lz), k = Math.min(1, dt * 5);
    if (l > most) { lx *= most / l; lz *= most / l; }
    this.lead.x += (lx - this.lead.x) * k;
    this.lead.z += (lz - this.lead.z) * k;
    this.stage.lookDown({ x: mine.x + this.lead.x + (Math.random() - 0.5) * this.shake * 0.5, z: mine.z + this.lead.z, tall: this.span });
    this.shroud(sim, who, mine);
  }

  private crowd(sim: Sim, me: number, camYaw: number, dt: number): void {
    const { s } = sim, who = s.people[me], eyes = this.look === 'eyes', mine = this.bodies[me], tall = eyes ? 1 : STRETCH;
    const { people, rings, marks, arms } = this;
    people.begin(); rings.begin(); marks.begin(); arms.begin();
    this.bodies.forEach((b, i) => {
      const p = s.people[i], friend = p.team === who.team, speed = Math.hypot(p.vx, p.vz), up = p.hp > 0;
      b.walk = speed > 0.4 && p.ground ? b.walk + dt * speed * 2.6 : 0;
      b.hit = Math.max(0, b.hit - dt);
      b.hurt = Math.max(0, b.hurt - dt);
      b.fall = up ? 0 : Math.min(1, b.fall + dt * 0.7);
      if ((i === me && eyes) || (!up && b.fall >= 1) || !(eyes || friend || this.seen.has(i))) return;
      const dx = b.x - mine.x, dz = b.z - mine.z, far = Math.hypot(dx, dz);
      // Behind the camera there is nothing to draw.
      if (eyes && far > 3 && dx * Math.sin(camYaw) - dz * Math.cos(camYaw) < -1) return;
      if (!eyes && (Math.abs(dx - this.lead.x) > 32 || Math.abs(dz - this.lead.z) > 20)) return;

      // Which side of the figure faces the camera.
      const off = p.yaw - (eyes ? Math.atan2(dx, -dz) : 0), ahead = Math.cos(off), right = Math.sin(off);
      const col = Math.abs(right) > Math.abs(ahead) * 1.1 ? 1 : ahead > 0 ? 2 : 0;
      const step = b.hit > 0.06 ? 3 : speed > 0.4 ? [1, 0, 2, 0][Math.floor(b.walk) % 4] : 0;
      const strip = this.strips.get(`${p.hero}/${p.team}`)!, one = (strip.r - strip.l) / 12, l = strip.l + one * (col * 4 + step);
      // The fallen tip over and sink away. Team-mates right in front would fill the picture, so one looks through them.
      const down = Math.min(1, b.fall * 4), squat = p.duck ? 0.72 : 1;
      people.put({
        x: b.x, y: b.y - (FRAME.h - FRAME.foot) * DOT + down * 0.35 - Math.max(0, b.fall - 0.6) * 2.4, z: b.z, w: FRAME.w * DOT, h: FRAME.h * DOT * squat * tall,
        spot: { l, t: strip.t, r: l + one, b: strip.b }, flip: col === 1 && right < 0, turn: -camYaw, tip: (down * Math.PI) / 2,
        fade: eyes && friend ? Math.max(0.22, Math.min(1, (far - 0.8) / 1.8)) : 1, flash: b.hurt > 0 ? 0.55 : p.safe > 0 ? 0.25 : 0,
      });
      if (!up) return;
      rings.put({ x: b.x, y: 0.03 + (p.ground ? b.y : 0), z: b.z, w: 1.05, h: 1.05, spot: this.spot[i === me ? 'mine' : `ring${p.team}`] });
      // The mark of an enemy shows no more than the head does, or it would betray who hides.
      const head = b.y + 1.05 * squat;
      if (i !== me && (!eyes || (friend ? far < 60 : far < 50 && sim.ground.clear(mine.x, sim.eye(who), mine.z, b.x, head, b.z) && (this.night || !sim.smoked(mine.x, mine.z, b.x, b.z))))) {
        const size = eyes ? 0.2 * Math.max(1, far / 8) : 0.36;
        marks.put({ x: b.x, y: b.y + 1.52 * tall * squat + size / 2 - 0.1, z: b.z, w: size, h: size, spot: this.spot[friend && p.team === 0 && p.squad === who.squad ? 'squad' : `mark${p.team}`], fade: eyes && friend ? Math.max(0.45, 1 - far / 60) : 1 });
      }
      // From far away nobody can tell what they hold.
      if (far > 55) return;
      const f = 0.36 - (b.hit > 0 ? 0.08 : 0), h = 0.52 * squat * tall, toss = isToss(p.hand);
      // From above, one that points away would be hidden by its owner.
      arms.put(p.hand, b.x + Math.sin(p.yaw) * f + Math.cos(p.yaw) * 0.1, b.y + h, b.z - Math.cos(p.yaw) * f + Math.sin(p.yaw) * 0.1 + (eyes ? 0 : 0.3), 0.026, p.yaw, toss ? 0 : p.reload > 0 ? -0.7 : p.hand === 'hammer' ? (b.hit > 0 ? -0.5 : 0.9) : p.run ? 0.6 : p.pitch);
    });
    people.end(); rings.end();
  }

  /** The points: their rings on the ground, their flags, and letters that can be seen from anywhere. */
  private places(sim: Sim, mine: Body): void {
    const { reach, flags, marks, solid } = this, eyes = this.look === 'eyes';
    reach.begin(); flags.begin(); solid.begin();
    sim.s.posts.forEach((q, i) => {
      const { x, z } = FLAGS[i], tall = eyes ? 5.2 : 3.4, y = 1 + (tall - 2.3) * Math.abs(q.own), k = String(q.team);
      reach.put({ x, y: 0.015, z, w: 10, h: 10, spot: this.spot[`reach${k}`] });
      solid.put(x, tall / 2, z, 0.13, tall, 0.13, '#39435c');
      solid.put(x, 0.12, z, 0.9, 0.24, 0.9, '#9aa3b8');
      // The cloth hangs beside its pole, on the right as the player sees it.
      const a = eyes ? Math.atan2(x - mine.x, -(z - mine.z)) : 0, out = 1.06;
      flags.put({ x: x + Math.cos(a) * out, y, z: z + Math.sin(a) * out, w: 2, h: 1.18, spot: this.spot[`cloth${i}${q.own > 0.02 ? 0 : q.own < -0.02 ? 1 : 'null'}`], turn: -a });
      const far = Math.hypot(x - mine.x, z - mine.z);
      if (eyes && far > 9) { const size = 0.034 * far; marks.put({ x, y: 6 + far * 0.03, z, w: size, h: size, spot: this.spot[`letter${i}${k}`], fade: 0.85 }); }
    });
    reach.end(); flags.end(); marks.end(); solid.end();
  }

  /** Pins, things in the air, tracers and bits. */
  private loose(sim: Sim, who: Person, mine: Body, yaw: number): void {
    const { s } = sim, { arms, bright, lights } = this, eyes = this.look === 'eyes';
    for (const q of s.pins) {
      const known = s.people[q.by].team === who.team || (who.gear === 'tool' && Math.hypot(q.x - who.x, q.z - who.z) < TOOL.r) || Math.hypot(q.x - who.x, q.z - who.z) < 9;
      if (known && (eyes || Math.hypot(q.x - mine.x, q.z - mine.z) < 34)) arms.put('pinMine', q.x, q.y + 0.24, q.z, 0.028, q.id);
    }
    for (const q of s.flying) arms.put(q.what, q.x, q.y + 0.1, q.z, eyes ? 0.028 : 0.045, q.t * 6, -q.t * 9);
    arms.end();
    bright.begin();
    this.lines = this.lines.filter((l) => (l.t -= this.gap) > 0);
    for (const l of this.lines) bright.beam(...l.from, ...l.to, l.thick * (0.35 + (0.65 * l.t) / l.life), l.color);
    this.bits = this.bits.filter((q) => (q.t -= this.gap) > 0);
    for (const q of this.bits) {
      q.vy -= 9 * this.gap;
      q.x += q.vx * this.gap; q.y = Math.max(0.03, q.y + q.vy * this.gap); q.z += q.vz * this.gap;
      const k = q.size * Math.min(1, q.t * 4);
      bright.put(q.x, q.y, q.z, k, k, k, q.color);
    }
    if (!eyes && who.hp > 0) {
      // A thin line along which the next shot goes.
      const dx = Math.sin(yaw), dz = -Math.cos(yaw), far = Math.min(18, sim.ground.cast(mine.x, 0.75, mine.z, dx, 0, dz, 18));
      if (far > 1) bright.beam(mine.x + dx * 0.9, 0.75, mine.z + dz * 0.9, mine.x + dx * far, 0.75, mine.z + dz * far, 0.03, '#e58a80');
    }
    bright.end();
    lights.begin();
    this.balls = this.balls.filter((q) => (q.t -= this.gap) > 0);
    for (const q of this.balls) { const size = q.r * (0.4 + (0.3 - q.t) * 4); lights.put({ x: q.x, y: q.y, z: q.z, w: size, h: size, spot: this.spot[q.what], fade: q.t / 0.3 }); }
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
        if (sim.ground.over(x, z) > h - 0.2) continue;
        const k = (0.66 + ((i * 5) % 7) * 0.05) * Math.min(1, r / SMOKE.r + 0.15);
        smoke.put(x, h * Math.min(1, r / SMOKE.r), z, k, k, k, GREYS[(i * 7 + (i >> 3)) % 5]);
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
    // It moves by whole pixels, or its edges would swim.
    const x0 = Math.round((mine.x + this.lead.x) * px) / px, z0 = Math.round((mine.z + this.lead.z) * px) / px, ox = x0 - cells / 2, oz = z0 - cells / 2;
    c.clearRect(0, 0, size, size);
    c.fillStyle = 'rgba(28,38,66,.5)';
    c.fillRect(0, 0, size, size);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    for (let i = 0; i < 360; i++) {
      const a = (i / 180) * Math.PI, dx = Math.cos(a), dz = Math.sin(a), d = g.cast(mine.x, 0.05, mine.z, dx, 0, dz, 32, OVER) + 0.06;
      c.lineTo((mine.x + dx * d - ox) * px, (mine.z + dz * d - oz) * px);
    }
    c.fill();
    c.globalCompositeOperation = 'source-over';
    this.dark.at(x0, 0.02, z0);
    this.dark.changed();
    this.seen.clear();
    for (const o of sim.s.people) {
      const dx = o.x - who.x, dz = o.z - who.z, d = Math.hypot(dx, dz) || 1;
      if (o.team === who.team || d > 32) continue;
      // Low things hide nobody from this height, walls do. Being half round a corner is enough.
      for (const w of [0, -0.3, 0.3]) {
        const tx = dx - (dz / d) * w, tz = dz + (dx / d) * w, e = Math.hypot(tx, tz);
        if (g.cast(who.x, 0.05, who.z, tx / e, 0, tz / e, e, OVER) >= e - 1e-3 && (this.night || !sim.smoked(who.x, who.z, o.x, o.z))) { this.seen.add(o.id); break; }
      }
    }
  }
}
