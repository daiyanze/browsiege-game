// A player for tests and for setting the numbers. It gathers by day, fetches a part when it is ready, and stays by its fire at night.
import { BUILDS, DINOS, GEAR, TOP, upgrade, type BuildKind, type GearKind } from './data';
import { CAMP } from './land';
import { idle, type Input, type Sim } from './sim';

type At = { x: number; y: number };
const near = (a: At, b: At) => Math.hypot(a.x - b.x, a.y - b.y);
/** What it gets, in this order. `skill` 0 never builds, 1 does all of it. */
const LIST: (GearKind | BuildKind)[] = ['tool', 'fire', 'turret', 'bow', 'garden', 'turret', 'coat', 'mill', 'quarry', 'turret', 'spikes', 'catapult', 'spikes', 'fan', 'turret', 'mender', 'catapult', 'turret', 'spikes', 'turret'];

export class Bot {
  private done = 0;
  private stuck = 0;
  private was: At = { x: 0, y: 0 };
  private side = 1;
  constructor(readonly skill: 0 | 1 = 1) {}

  read(sim: Sim): Input {
    const i = idle();
    const { me, bag } = sim;
    const fire = sim.builds.find((b) => b.kind === 'fire');
    const home: At = fire ?? CAMP;
    i.eat = bag.food > 0 && (me.full < 65 || me.hp < 55) && (me.full < 95 || me.hp < 55);
    const walk = (to: At, stop = 0) => {
      const d = near(me, to);
      if (d <= stop) return;
      let a = Math.atan2(to.y - me.y, to.x - me.x);
      if (sim.tick % 30 === 0) { if (near(me, this.was) < 12) { this.stuck = 40; this.side = -this.side; } this.was = { x: me.x, y: me.y }; }
      if (this.stuck > 0) { this.stuck--; a += 1.3 * this.side; }
      i.x = Math.cos(a); i.y = Math.sin(a);
    };
    const foe = sim.beasts.filter((b) => b.mood === 'hunt').sort((a, b) => near(a, me) - near(b, me))[0];
    const far = foe ? near(foe, me) - DINOS[foe.kind].r : 999;
    if (foe && far < 200) {
      sim.choose(null);
      if (sim.gear.bow && bag.wood > 0 && far > 40) i.shoot = true;
      if (far < 34) i.hit = true;
      if (me.hp < 45 || foe.kind === 'cache') { if (near(me, home) > 90) walk(home); else walk({ x: me.x * 2 - foe.x + (home.y - me.y) * 0.6, y: me.y * 2 - foe.y - (home.x - me.x) * 0.6 }); } else if (sim.dark && near(me, home) > 100) walk(home); else if (!sim.gear.bow) walk(foe, 30);
      return i;
    }
    if (sim.parts.some((p) => p.at === 'hand')) { walk({ x: CAMP.x, y: CAMP.y - 20 }, 10); return i; }
    const want = this.skill ? LIST[this.done] : undefined;
    const cost = want && (want in GEAR ? GEAR[want as GearKind] : BUILDS[want as BuildKind]);
    if (want && cost && sim.can(cost)) {
      if (want in GEAR) { if (sim.choose(want)) this.done++; return i; }
      if (near(me, CAMP) > 75 && !sim.plan) { walk(CAMP, 40); return i; }
      sim.choose(want as BuildKind);
      const a = this.done * 2.1 + Math.floor(sim.tick / 20);
      const ahead = sim.ahead();
      if (sim.fits(ahead) && near(ahead, CAMP) < 125) { i.place = true; this.done++; } else { i.x = Math.cos(a) * 0.6; i.y = Math.sin(a) * 0.6; }
      return i;
    }
    // Everything on the list stands: make what shoots better, then the rest.
    if (this.skill && !want && !sim.dark) {
      const w = sim.builds.filter((b) => b.kind !== 'mast' && b.level < TOP).sort((a, b) => +(b.kind === 'turret') - +(a.kind === 'turret') || a.level - b.level)[0];
      if (w && sim.can(upgrade(w.kind as BuildKind, w.level))) { if (sim.facing() === w) i.up = true; else walk(w, 6); return i; }
    }
    sim.choose(null);
    if (sim.dark && sim.left > 4 && this.skill) {
      const broken = sim.builds.find((b) => b.hp < b.max - 25);
      if (broken && bag.wood) { walk(broken, 40); i.hit = near(me, broken) < 60; } else walk(home, 60);
      if (sim.call < 0) return i;
      return i;
    }
    const part = sim.parts.filter((p) => p.at === 'land').sort((a, b) => near(a, CAMP) - near(b, CAMP))[0];
    const fetched = sim.parts.length - sim.parts.filter((p) => p.at === 'land').length;
    if (part && (!this.skill || (this.done >= [4, 7, 11][fetched] && sim.left > 38)) && me.hp > 60) { walk(part); return i; }
    const kind = bag.food < 4 ? 'bush' : cost && bag.stone < cost.stone ? 'rock' : 'tree';
    const node = sim.nodes.filter((n) => n.kind === kind && n.left > 0).sort((a, b) => near(a, me) + near(a, CAMP) * 0.4 - near(b, me) - near(b, CAMP) * 0.4)[0];
    if (node) { walk(node, node.r + 22); if (near(me, node) < node.r + 34) i.hit = true; }
    return i;
  }
}
