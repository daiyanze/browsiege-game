// What each hero can do besides shooting. All of it goes off by itself, is over with the bite, and
// lives in the state of the round like everything else: no closures, no clocks.
import { times, use } from '../../../shared/boosts';
import { HEROES, HZ, RAM, TAIL, type HeroId } from './heroes';
import type { Body, Person, Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

const DT = 1 / HZ;
interface Foe { z: Body; d: number }
const away = (from: { x: number; y: number }, z: Body): [number, number] => {
  const d = hyp(z.x - from.x, z.y - from.y) || 1;
  return [(z.x - from.x) / d, (z.y - from.y) / d];
};
const angle = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.atan2(b.y - a.y, b.x - a.x);
/** The part of a turn between two directions, without its sign. */
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Until the next gift. With a spare battery from the lobby, the first long wait is only half as long. */
function wait(sim: Sim, p: Person, secs: number): void {
  p.gift = secs * (2 - times(p.boosts, 'cooldown'));
  if (secs > 1 && use(p.boosts, 'again')) { p.gift /= 2; sim.events.push({ t: 'used', what: 'again', id: p.id, x: p.x, y: p.y }); }
}
/** Everybody in a circle, or in the part of it that lies ahead. */
function sweep(sim: Sim, p: Person, foes: Foe[], r: number, half: number, a: number, dmg: number, push: number, then?: (z: Body) => void): void {
  for (const { z, d } of foes) {
    if (d > r || (half < Math.PI && d > 20 && apart(a, angle(p, z)) > half)) continue;
    const [x, y] = away(p, z);
    sim.hurt(z, dmg, x * push, y * push, p);
    then?.(z);
  }
}
function dart(sim: Sim, p: Person, look: string, to: [number, number][], from: { x: number; y: number } = p): void {
  sim.events.push({ t: 'dart', look, x: from.x, y: from.y, to, id: p.id });
}

/** For gifts that wait for a zombie to come near. Returning false keeps it for later. */
const GIFTS: Partial<Record<HeroId, (sim: Sim, p: Person, foes: Foe[]) => boolean | void>> = {
  croc(sim, p, [{ z }]) {
    const [x, y] = away(p, z);
    sim.hurt(z, 95, x * 210, y * 210, p);
  },
  /** A phishing mail: whoever sees it goes for it first. */
  fox(sim, p, [{ z }]) {
    const [x, y] = away(p, z);
    const d = Math.max(0, Math.min(175, sim.ray(p.x, p.y, x, y, 185) - 20));
    sim.addPal('mail', p, p.x + x * d, p.y + y * d, 5.5, 8);
  },
  kangaroo(sim, p) { sim.addPal('clone', p, p.x, p.y, 6, 3); },
  /** Trash goes where most of them stand. */
  raccoon(sim, p, foes) {
    let best = foes[0].z;
    let most = 0;
    for (const { z, d } of foes) {
      if (d > HEROES.raccoon.range || !sim.sees(p, z)) continue;
      const n = foes.filter((f) => hyp(f.z.x - z.x, f.z.y - z.y) < 78).length;
      if (n > most) { most = n; best = z; }
    }
    const at = { x: best.x, y: best.y };
    dart(sim, p, 'trash', [[at.x, at.y]]);
    for (const { z } of foes) if (hyp(z.x - at.x, z.y - at.y) < 78) {
      const [x, y] = z === best ? away(p, z) : away(at, z);
      sim.hurt(z, 38, x * 300, y * 300, p);
    }
  },
  puffer(sim, p, foes) { sweep(sim, p, foes, 125, 4, 0, 26, 280); },
  /** A close button that hops on to the next one. */
  penguin(sim, p, foes) {
    const left = foes.map((f) => f.z);
    let at: { x: number; y: number } = p;
    for (let n = 0; n < 5; n++) {
      let next = -1;
      let d = n ? 170 : HEROES.penguin.range + 1;
      left.forEach((z, i) => { const e = hyp(z.x - at.x, z.y - at.y); if (z.hp > 0 && e < d) { d = e; next = i; } });
      if (next < 0) break;
      const [z] = left.splice(next, 1);
      const [x, y] = away(at, z);
      dart(sim, p, 'close', [[z.x, z.y]], { x: at.x, y: at.y });
      at = { x: z.x, y: z.y };
      sim.hurt(z, 26, x * 160, y * 160, p);
    }
  },
  /** One more gun, for somebody the first one is not pointed at. */
  octopus(sim, p, foes) {
    const seen = foes.filter((f) => f.d < HEROES.octopus.range).slice(0, 5).filter((f) => sim.sees(p, f.z));
    const { z } = seen[1] || seen[0];
    const [x, y] = away(p, z);
    dart(sim, p, 'shot', [[z.x, z.y]]);
    sim.hurt(z, 6, x * 50, y * 55, p);
  },
  bat(sim, p, foes) { sweep(sim, p, foes, 165, 0.8, angle(p, foes[0].z), 14, 360); },
  flamingo(sim, p, [{ z }]) {
    const [x, y] = away(p, z);
    dart(sim, p, 'heart', [[z.x, z.y]]);
    sim.hurt(z, 8, x * 60, y * 60, p);
    p.gift = (0.95 - 0.55 * Math.min(1, p.still / 2)) * p.lag;
  },
  beaver(sim, p, [{ z }]) {
    const [x, y] = away(p, z);
    sim.s.walls.push({ x: p.x + x * 52, y: p.y + y * 52, dx: x, dy: y, t: 4, half: 66, dam: true });
  },
  capybara(sim, p, foes) { sweep(sim, p, foes, 120, 4, 0, 10, 400); },
  hamster(_sim, p) { p.busy = 1.1; },
  sloth(sim, p, foes) { sweep(sim, p, foes, 170, 1.25, angle(p, foes[0].z), 16, 130, (z) => (z.mire = 4)); },
  rooster(_sim, p, foes) { for (const { z, d } of foes) if (d < 175) { z.daze = 1.7; z.claw = 0; } },
  elephant(_sim, p) { p.busy = 0.9; },
  chameleon(_sim, p) { p.hid = p.busy = 2.2; },
  crab(sim, p, foes) {
    let hit = false;
    for (const { z, d } of foes) if (d < 82 && Math.abs(z.y - p.y) < 44) {
      hit = true;
      sim.hurt(z, 46, (z.x < p.x ? -1 : 1) * 300, 0, p);
    }
    return hit;
  },
  shark(_sim, p, [{ z }]) {
    // Where it was going anyway; from a stand, at the one that came too near.
    const a = p.mx || p.my ? Math.atan2(p.my, p.mx) : angle(p, z);
    p.dx = Math.cos(a);
    p.dy = Math.sin(a);
    p.busy = p.hid = 0.32;
  },
  gorilla(sim, p, foes) { sweep(sim, p, foes, 135, 1.1, angle(p, foes[0].z), 30, 420, (z) => (z.daze = 0.8)); },
  turtle(_sim, p) { p.busy = 2.4; },
  frog(_sim, p, [{ z }]) {
    const a = p.mx || p.my ? Math.atan2(p.my, p.mx) : angle(z, p);
    p.dx = Math.cos(a);
    p.dy = Math.sin(a);
    p.busy = p.hid = 0.4;
  },
  /** Under the magnifier everybody hits the strongest one harder. */
  owl(sim, p, foes) {
    const seen = foes.filter((f) => f.d < HEROES.owl.range && !f.z.mark && sim.sees(p, f.z));
    if (!seen.length) return false;
    const { z } = seen.reduce((a, b) => (b.z.hp > a.z.hp ? b : a));
    z.mark = 5;
    dart(sim, p, 'lens', [[z.x, z.y]]);
  },
  peacock(sim, p, foes) {
    const a = angle(p, foes[0].z);
    const to: [number, number][] = [];
    for (let n = -4; n <= 4; n++) {
      const [x, y] = [Math.cos(a + n * 0.17), Math.sin(a + n * 0.17)];
      const d = sim.ray(p.x, p.y, x, y, 195);
      to.push([p.x + x * d, p.y + y * d]);
    }
    dart(sim, p, 'feather', to);
    sweep(sim, p, foes, 195, 0.75, a, 26, 230);
  },
  otter(sim, p, [{ z }]) {
    dart(sim, p, 'net', [[z.x, z.y]]);
    sim.s.slime.push({ x: z.x, y: z.y, t: 5, net: true });
  },
  duck(sim, p, [{ z }]) {
    const [x, y] = away(p, z);
    const d = Math.max(0, Math.min(70, sim.ray(p.x, p.y, x, y, 80) - 20));
    sim.addPal('duck', p, p.x + x * d, p.y + y * d, 2.6, 99);
  },
  lion(sim, p, [{ z }]) {
    const [x, y] = away(p, z);
    dart(sim, p, 'pin', [[z.x, z.y]]);
    sim.hurt(z, 60, x * 60, y * 60, p);
    z.daze = 2.6;
    z.claw = 0;
  },
};
/** The llama does as others do. */
const TRICKS: HeroId[] = ['puffer', 'penguin', 'bat', 'rooster', 'gorilla', 'peacock', 'raccoon', 'sloth'];

/** One step of a human's gift. */
export function gift(sim: Sim, p: Person): void {
  const h = HEROES[p.hero];
  const s = sim.s;
  p.gift = Math.max(0, p.gift - DT);
  p.hid = Math.max(0, p.hid - DT);
  const moving = hyp(p.mx, p.my) > 0.3 && !p.ice;
  p.run = moving ? p.run + DT : 0;
  p.still = moving ? 0 : p.still + DT;
  const list = () => sim.zombies().map((z) => ({ z, d: hyp(z.x - p.x, z.y - p.y) }));

  if (p.busy) {
    p.busy = Math.max(0, p.busy - DT);
    if (p.hero === 'hamster' && s.tick % 5 === 0) {
      const seen = list().filter((f) => f.d < 290 && sim.sees(p, f.z)).sort((a, b) => a.d - b.d)[0];
      if (seen) {
        const [x, y] = away(p, seen.z);
        dart(sim, p, 'cookie', [[seen.z.x, seen.z.y]]);
        sim.hurt(seen.z, 9, x * 75, y * 75, p);
      }
    } else if (p.hero === 'elephant') {
      const to = { x: p.x + Math.cos(p.aim) * 58, y: p.y + Math.sin(p.aim) * 58 };
      const foes = list();
      for (const { z, d } of foes) if (d < 195) {
        const [x, y] = away(to, z);
        z.kx = -x * 230;
        z.ky = -y * 230;
        z.daze = Math.max(z.daze, 0.12);
        z.claw = 0;
      }
      if (!p.busy) {
        sweep(sim, p, foes, 150, 4, 0, 24, 420);
        sim.events.push({ t: 'gift', id: p.id, hero: p.hero, x: p.x, y: p.y, a: p.aim, end: true });
      }
    } else if (p.hero === 'shark') {
      for (const { z, d } of list()) if (d < 42 && !z.daze) {
        const [x, y] = away(p, z);
        sim.hurt(z, 48, x * 300, y * 300, p);
        z.daze = 0.5;
      }
    } else if (p.hero === 'turtle') {
      for (const { z, d } of list()) if (d < 66) {
        const [x, y] = away(p, z);
        z.kx = x * 210;
        z.ky = y * 210;
        z.claw = 0;
        if (s.tick % 20 === 0) sim.hurt(z, 9, 0, 0, p);
      }
    } else if (p.hero === 'frog' && !p.busy) {
      sweep(sim, p, list(), 78, 4, 0, 34, 330, (z) => (z.daze = 0.7));
      sim.events.push({ t: 'gift', id: p.id, hero: p.hero, x: p.x, y: p.y, a: 0, end: true });
    } else if (p.hero === 'opossum' && !p.busy) {
      sweep(sim, p, list(), 170, 4, 0, 12, 340, (z) => (z.daze = 1.6));
      sim.events.push({ t: 'gift', id: p.id, hero: p.hero, x: p.x, y: p.y, a: 0, end: true });
    }
    return;
  }
  if (p.hero === 'goat') {
    if (p.run > RAM.after) for (const { z, d } of list()) if (d < 46 && !z.daze) {
      const [x, y] = away(p, z);
      sim.hurt(z, 30, x * 420, y * 420, p);
      z.daze = 0.6;
      sim.events.push({ t: 'gift', id: p.id, hero: p.hero, x: z.x, y: z.y, a: p.aim });
    }
  } else if (p.hero === 'armadillo') {
    const last = s.slime[s.slime.length - 1];
    if (moving && (s.tick + p.id) % 9 === 0 && (!last || hyp(last.x - p.x, last.y - p.y) > 8)) s.slime.push({ x: p.x, y: p.y, t: 5.5 });
  } else if (p.hero === 'panda' && !p.gift) {
    wait(sim, p, h.cd);
    p.mode = 1 - p.mode;
    sweep(sim, p, list(), 80, 4, 0, 6, 200);
    sim.events.push({ t: 'gift', id: p.id, hero: p.hero, x: p.x, y: p.y, a: 0 });
  } else if (p.hero === 'rabbit' && (s.tick + p.id) % 15 === 0) {
    p.trail.push([p.x, p.y]);
    if (p.trail.length > 12) p.trail.shift();
  } else if (p.hero === 'lemur') {
    const [last] = p.trail;
    if (!last || hyp(last[0] - p.x, last[1] - p.y) > TAIL.gap) p.trail.unshift([p.x, p.y]);
    p.trail.length = Math.min(p.trail.length, 1 + TAIL.links + Math.min(TAIL.most - TAIL.links, Math.floor(p.kills / TAIL.every)));
    for (const { z, d } of list()) if (d < 260) for (const [x, y] of p.trail.slice(1)) {
      if (Math.abs(z.x - x) > 24 || Math.abs(z.y - y) > 24 || z.daze) continue;
      const [u, v] = away({ x, y }, z);
      sim.hurt(z, 8, u * 190, v * 190, p);
      z.daze = 0.3;
      break;
    }
  }
  const trick = p.hero === 'llama' && !p.gift ? TRICKS[(s.tick + p.id * 5) % TRICKS.length] : p.hero;
  const act = GIFTS[trick];
  if (!act || p.gift || (s.tick + p.id) % 4) return;
  // Nobody asked for these, so they must not end in a hole: they wait until a jump is over.
  if (p.off && (p.hero === 'shark' || p.hero === 'frog')) return;
  const foes = list().filter((f) => f.d < Math.max(h.range, 300)).sort((a, b) => a.d - b.d);
  // The nearest in sight comes first: that is whom the gifts are aimed at.
  const n = foes.findIndex((f) => f.d < h.range && sim.sees(p, f.z));
  if (n < 0) return;
  if (n) foes.unshift(...foes.splice(n, 1));
  const a = angle(p, foes[0].z);
  if (act(sim, p, foes) === false) return;
  if (!p.gift) wait(sim, p, h.cd * p.lag);
  sim.events.push({ t: 'gift', id: p.id, hero: trick, x: p.x, y: p.y, a });
}

/** A bite that lands, or does not: the opossum drops dead before it does, and the rabbit reloads the
 * page and is back at the safest place of the last seconds. */
export function dodges(sim: Sim, p: Person): boolean {
  if (p.gift || p.busy) return false;
  if (p.hero === 'opossum') p.busy = p.hid = 1.3;
  else if (p.hero === 'rabbit') {
    const foes = sim.zombies();
    const gap = ([x, y]: [number, number]) => foes.reduce((m, z) => Math.min(m, hyp(z.x - x, z.y - y)), 1e4);
    const from = { x: p.x, y: p.y };
    const to = [...p.trail].filter(([x, y]) => sim.free(x, y, 13)).sort((a, b) => gap(b) - gap(a))[0];
    if (to) [p.x, p.y] = to;
    p.ox = p.x;
    p.oy = p.y;
    p.trail = [];
    p.hid = 1.4;
    for (const z of foes) if (hyp(z.x - p.x, z.y - p.y) < 130) { z.daze = 1.6; z.claw = 0; }
    dart(sim, p, 'reload', [[p.x, p.y]], from);
  } else return false;
  wait(sim, p, HEROES[p.hero].cd * p.lag);
  p.kx = p.ky = 0;
  sim.events.push({ t: 'gift', id: p.id, hero: p.hero, x: p.x, y: p.y, a: 0 });
  return true;
}

/** Copies, small squirrels and baits. */
export function pals(sim: Sim): void {
  const s = sim.s;
  for (const q of s.pals) {
    q.ox = q.x;
    q.oy = q.y;
    const p = s.people[q.owner];
    q.t -= DT;
    q.cd = Math.max(0, q.cd - DT);
    if (!p.human || p.escaped) { q.t = 0; continue; }
    if (q.kind === 'duck' && q.t <= 0) {
      for (const z of sim.zombies()) {
        const d = hyp(z.x - q.x, z.y - q.y);
        if (d > 95) continue;
        const [x, y] = away(q, z);
        sim.hurt(z, 48, x * 400, y * 400, p);
      }
      sim.events.push({ t: 'gift', id: p.id, hero: 'duck', x: q.x, y: q.y, a: 0, end: true });
    }
    if (q.kind === 'mail' || q.kind === 'duck') continue;
    // Goes for the nearest one around its owner, and otherwise keeps to them.
    let foe: Body | null = null;
    let best = q.kind === 'squirrel' ? 190 : 150;
    for (const z of sim.zombies()) {
      const d = hyp(z.x - q.x, z.y - q.y);
      if (d < best && hyp(z.x - p.x, z.y - p.y) < 210) { best = d; foe = z; }
    }
    const side = q.id % 2 ? 1 : -1;
    const to = foe || { x: p.x + side * 26, y: p.y + (q.kind === 'squirrel' ? -16 : 22) };
    const d = hyp(to.x - q.x, to.y - q.y);
    const v = q.kind === 'squirrel' ? 260 : 170;
    if (d > (foe ? 22 : 6)) {
      const [x, y] = [((to.x - q.x) / d) * Math.min(v * DT, d), ((to.y - q.y) / d) * Math.min(v * DT, d)];
      if (q.kind === 'squirrel' || sim.free(q.x + x, q.y, 10)) q.x += x;
      if (q.kind === 'squirrel' || sim.free(q.x, q.y + y, 10)) q.y += y;
      q.face = x < 0 ? -1 : 1;
    }
    if (foe && !q.cd && d < 34) {
      const [x, y] = away(p, foe);
      q.cd = q.kind === 'squirrel' ? 0.6 : 0.5;
      const f = q.kind === 'squirrel' ? 110 : 240;
      sim.hurt(foe, q.kind === 'squirrel' ? 9 : 26, x * f, y * f, p);
    }
  }
  s.pals = s.pals.filter((q) => q.t > 0 && q.hp > 0 && q.y < s.crash);
}
