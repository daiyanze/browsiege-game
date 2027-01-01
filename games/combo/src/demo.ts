// Little films for the list of skills. Each is a tiny round of the real game, played over and over,
// so what it shows is always what the skill does. Only those that can be seen are running.
import { Loop } from '../../../shared/engine';
import type { HeroId } from '../../../shared/content/cast';
import { COMBOS, H, HP, HZ, SKILLS, W, mainKey, type Combo, type FoeKind } from './data';
import { Renderer } from './render';
import { Sim, idle, type Person } from './sim';

/** Seconds before the skill is used, and until it starts again. */
const WAIT = 0.7;
const LONG = 4.2;
/** How much of the floor is to be seen, and where its middle is. */
const VIEW = 430;
const MID = { x: W / 2, y: H / 2 };
const ACTOR: Record<string, HeroId> = { H: 'badger', F: 'penguin', R: 'capybara', E: 'squirrel', W: 'turtle', mix: 'fox' };

type Spot = [kind: FoeKind, x: number, y: number];
interface Scene {
  /** Where the one with the skill stands, and the teammates, from the middle. */
  me?: [number, number]; mates?: [number, number][]; foes?: Spot[];
  /** Foes stay where they are, unless they have to walk into something. */
  walk?: boolean;
  /** Everybody's own shots, which are left out where they say nothing. */
  shoots?: boolean;
  /** Bullets fly at the team: all the time, or only until the skill clears them away. */
  shots?: boolean | 'before';
  /** Health of the foes, where they would die too soon or too late to show it. */
  hp?: number;
  set?: (sim: Sim, me: Person) => void;
  /** Called every step, with the seconds since the start. */
  then?: (sim: Sim, t: number) => void;
  long?: number;
  /** The same skill, or the one next to it, whenever it is ready again. */
  again?: Combo;
}
const NEAR: Spot[] = [['popup', -60, -34], ['popup', 0, -62], ['popup', 40, 0], ['popup', -20, 52], ['popup', 84, -46]];
const FAR: Spot[] = [['popup', 50, -44], ['popup', 104, -22], ['popup', 64, 22], ['popup', 122, 40], ['popup', 152, -14]];
const COMING: Spot[] = [['popup', 190, -60], ['popup', 215, -20], ['popup', 200, 24], ['popup', 240, 60], ['popup', 255, 0]];
const TRIO: [number, number][] = [[-20, -46], [40, 34], [92, -28]];
const hurt = (...hp: number[]) => (sim: Sim) => sim.s.people.forEach((p, i) => { p.hp = hp[i] ?? HP; });
const fallen = (sim: Sim) => { hurt(70, 0, 35, 45)(sim); sim.s.people[1].down = true; };
const L: [number, number] = [-140, 14];

const SCENES: Partial<Record<Combo, Scene>> = {
  HHF: { set: (sim) => { sim.s.foes.forEach((f, i) => { if (i % 2) f.chill = 9; }); } },
  HHR: { me: [0, 14], foes: NEAR, set: hurt(35) },
  HHW: { foes: COMING, walk: true, hp: 20 },
  FFE: { hp: 400, again: 'HHF' },
  FFR: { me: [-20, 14], mates: [[-120, -20]], foes: NEAR, set: (sim) => { sim.s.people[1].skills = [{ id: 'HHH', level: 1, cd: 2.6 }]; }, then: (sim) => { mateCasts = sim.s.people[1].skills[0]?.cd === 0; } },
  FFW: { foes: COMING, walk: true, shots: true },
  RRR: { me: [-90, 20], mates: TRIO, foes: [], set: fallen },
  RRE: { me: L, mates: [[110, 10]], foes: [], set: (sim) => { hurt(100, 0)(sim); sim.s.people[1].down = true; } },
  HRR: { me: [-130, 24], mates: [[-20, 14]], foes: [['banner', 130, 30]], shoots: true, set: hurt(100, 20) },
  FRR: { me: [-60, 20], mates: TRIO.slice(0, 2), foes: [], then: (sim, t) => { if (at(t, 2)) for (const p of sim.up()) sim.hit(p, 65); }, long: 6.6 },
  RRW: { me: [0, 20], mates: TRIO.slice(0, 2), foes: [], shots: true, set: hurt(40, 30, 45), long: 5 },
  REE: { me: [-130, 30], mates: [[-90, -40], [-60, 50]], foes: [['banner', 120, 30]], shoots: true },
  EEW: { me: [0, 14], foes: COMING, walk: true, long: 5 },
  WWW: { me: [-90, 20], mates: TRIO, foes: [], shots: true },
  RWW: { me: [-120, 20], mates: [[50, 14]], foes: [], shots: true, set: hurt(100, 25) },
  HWW: { me: [-30, 20], foes: COMING.slice(0, 4), walk: true, long: 5 },
  FWW: { me: [-30, 20], foes: COMING.slice(0, 4), walk: true, long: 5.4, then: (sim, t) => { if (at(t, 3.6)) { const p = sim.s.people[0]; if (p.shield > 0) sim.hit(p, p.shield); } } },
  HFR: { me: [0, 14], mates: [[-70, -30]], foes: NEAR.slice(1), hp: 90, long: 3, shots: 'before', set: (sim) => { sim.s.people[1].lock = 9; } },
  HFE: { foes: [['banner', 110, 34], ['popup', 30, -40], ['popup', 40, 60]] },
  HFW: { me: [0, 14], foes: NEAR, long: 2.8 },
  HRE: { me: [-120, 20], foes: [['banner', 90, 30]], shoots: true, again: 'HHF', long: 6 },
  HRW: { me: [-90, 20], foes: COMING.slice(0, 3), hp: 40, walk: true, long: 5 },
  HEW: { me: [-40, 20], foes: COMING, walk: true, long: 5 },
  FRE: { me: [0, 14], foes: NEAR, long: 2.8 },
  FRW: { me: [-90, 20], mates: TRIO, foes: [], shots: true },
  FEW: { me: [-40, 14], foes: NEAR.slice(1), shots: 'before' },
  REW: { me: [-120, 30], mates: [[-80, -40], [-40, 50]], foes: [['banner', 120, 30]], shoots: true, again: 'HHE', set: hurt(40, 25, 30), long: 5 },
};
let mateCasts = false;
const at = (t: number, when: number) => t >= when && t < when + 1 / HZ - 1e-9;

export class Demo {
  readonly art: Renderer;
  sim!: Sim;
  private steps = 0;
  /** Steps since the last foe was gone. */
  private empty = 0;
  private clock = new Loop(undefined, HZ);

  constructor(readonly id: Combo, canvas: HTMLCanvasElement, sheet: HTMLImageElement, floor: HTMLCanvasElement) {
    this.art = new Renderer(canvas, sheet, floor);
    this.fit();
    this.again();
  }
  fit(): void { this.art.small(this.art.el.clientWidth, this.art.el.clientHeight, VIEW); }

  /** From the top. */
  again(): void {
    const { id } = this;
    const scene = SCENES[id] || {};
    const sim = (this.sim = new Sim(COMBOS.indexOf(id) + 1, [0, 1, 2, 3], { 0: ACTOR[mainKey(id) || 'mix'] }, 1));
    const s = sim.s;
    s.phase = 'wave';
    // One is always still to come, so the wave does not end.
    s.queue = ['popup'];
    s.gap = Infinity;
    s.caps = [];
    const spots = [scene.me || L, ...(scene.mates || [])];
    s.people.length = spots.length;
    s.people.forEach((p, i) => {
      p.x = p.ox = MID.x + spots[i][0];
      p.y = p.oy = MID.y + spots[i][1];
      p.cool = scene.shoots ? 0.2 : Infinity;
      p.face = scene.foes?.length === 0 ? 'down' : 'right';
    });
    s.people[0].skills = [{ id, level: 1, cd: 0 }];
    if (scene.again) s.people[0].skills.push({ id: scene.again, level: 1, cd: 0 });
    for (const [kind, x, y] of scene.foes || FAR) {
      const f = sim.addFoe(kind, MID.x + x, MID.y + y);
      if (scene.hp) { f.hp = scene.hp; f.max = Math.max(f.max, f.hp); }
      if (!scene.walk) f.act = Infinity;
    }
    scene.set?.(sim, s.people[0]);
    this.steps = this.empty = 0;
    this.clock.reset();
    this.art.reset();
    this.art.look(MID);
  }

  step(): void {
    const { sim, id } = this;
    const scene = SCENES[id] || {};
    const t = this.steps++ / HZ;
    const me = sim.s.people[0];
    const inputs = sim.s.people.map(() => idle());
    if (at(t, WAIT)) inputs[0].cast = 0;
    else if (scene.again && t > WAIT + 0.3 && me.skills[1].cd === 0) inputs[0].cast = 1;
    mateCasts = false;
    scene.then?.(sim, t);
    if (mateCasts && t > WAIT) inputs[1].cast = 0;
    const early = scene.shots === 'before';
    if (scene.shots && (early ? t < WAIT && this.steps % 9 === 1 : this.steps % 26 === 10)) {
      const to = sim.s.people[Math.floor(this.steps / (early ? 9 : 26)) % sim.s.people.length];
      const x = MID.x + VIEW / 2 + 10;
      const y = to.y - 30 + ((this.steps * 7) % 40);
      const a = Math.atan2(to.y - 16 - y, to.x - x);
      sim.s.shots.push({ x, y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, dmg: 9, t: 5 });
    }
    // Those who only stand there to be hit do not walk off.
    const stay = !scene.walk ? sim.s.foes.map((f) => ({ f, x: f.x, y: f.y })) : [];
    const shoved = inputs[0].cast >= 0;
    sim.step(inputs);
    if (!shoved) for (const o of stay) { o.f.x = o.f.ox = o.x; o.f.y = o.f.oy = o.y; }
    if (scene.foes?.length !== 0 && !sim.s.foes.length) this.empty++;
    this.art.take(sim, sim.events);
    this.art.cam.calm();
  }
  /** Lets time pass and shows where it has got to. */
  play(dt: number): void {
    this.clock.steps(dt, () => {
      this.step();
      if (this.steps >= (SCENES[this.id]?.long || LONG) * HZ || this.empty > 1.3 * HZ) this.again();
    });
    this.art.draw(this.sim, dt, 1, MID);
  }
  /** One picture that says the most, for those who do not want things to move. */
  still(): void {
    this.again();
    const secs = WAIT + (SCENES[this.id]?.walk ? 1.3 : 0.2);
    for (let i = 0; i < secs * HZ; i++) { this.step(); if (i > (secs - 0.4) * HZ) this.art.draw(this.sim, 1 / HZ, 1, MID); }
  }
}

/** All the little films on the page: starts them when they come into sight, and lets go of them after. */
export class Demos {
  readonly on = new Map<HTMLCanvasElement, Demo>();
  private ids = new Map<HTMLCanvasElement, Combo>();
  private calm = matchMedia('(prefers-reduced-motion:reduce)');
  private eye = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      const c = target as HTMLCanvasElement;
      if (!isIntersecting) { this.on.delete(c); c.width = c.height = 1; continue; }
      if (this.on.has(c)) continue;
      const d = new Demo(this.ids.get(c)!, c, this.sheet, this.floor);
      this.on.set(c, d);
      if (this.calm.matches) d.still(); else d.play(0);
    }
  });
  private owed = 0;
  private floor: HTMLCanvasElement;

  constructor(private sheet: HTMLImageElement) { this.floor = Renderer.floorOf(1); }
  add(c: HTMLCanvasElement, id: Combo): void { this.ids.set(c, id); this.eye.observe(c); }
  /** Thirty pictures a second will do. */
  tick(dt: number): void {
    if (!this.on.size || this.calm.matches) return;
    this.owed += dt;
    if (this.owed < 1 / 31) return;
    for (const d of this.on.values()) d.play(this.owed);
    this.owed = 0;
  }
  fit(): void { for (const d of this.on.values()) { d.fit(); if (this.calm.matches) d.still(); } }
}
