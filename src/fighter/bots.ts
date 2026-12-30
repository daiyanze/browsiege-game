// The computer. It presses the same buttons as a player and sees everything a moment late.
import { HALF, RING, WALL, type HeroId } from './data';
import { KITS, type Move, type MoveId } from './kits';
import { idle, type Input } from './pad';
import type { Body, Sim } from './sim';

export interface Mind {
  /** What is to be pressed, one after the other, each for so many ticks. */
  plan: [ticks: number, press: Partial<Input>][];
  wait: number;
  /** The move of the other one that it has seen, and what it makes of it. */
  seen: string; block: boolean; low: boolean;
  /** Which way it walks when there is nothing better, and for how long. */
  walk: number; steps: number;
  /** Whether it has made up its mind about going on after a hit. */
  asked: string;
}
/** Who wants something else than its blows say. */
const PARTICULAR: Partial<Record<HeroId, Partial<Taste>>> = {
  kangaroo: { near: 180, far: [] },
  gorilla: { near: 180, far: ['f'], next: ['f', 'd'] },
  fox: { far: ['d'], next: ['f', 'd'] },
  penguin: { near: 260, far: ['d'], mid: ['d', 'f'] },
};
export const newMind = (): Mind => ({ plan: [], wait: 20, seen: '', block: false, low: false, walk: 0, steps: 0, asked: '' });

interface Taste { /** Where it likes to be. */ near: number; /** Specials from far away, from the middle, and after a heavy blow. */ far: MoveId[]; mid: MoveId[]; next: [MoveId, MoveId]; /** A special that holds, which blocking does not help against. */ hold?: MoveId; /** One for the air. */ sky: boolean }
/** How far a special gets by the time it strikes last. */
function reach(m: Move): number {
  const [f] = m.shots ?? [];
  return f ? (f.rain ? 900 : f.lies ? 380 : f.vx * f.life) : m.box[1] + (m.go ?? 0) * m.live + (m.ready ?? 0) * m.wait;
}
/** What each likes to do follows from its blows, so that nobody has to be taught. The first are a little particular. */
const TASTE = Object.fromEntries((Object.keys(KITS) as HeroId[]).map((h): [HeroId, Taste] => {
  const k = KITS[h], both: MoveId[] = ['f', 'd'], hold = (['u', 'd'] as MoveId[]).find((m) => k[m].hold), free = both.filter((m) => !k[m].hold);
  const quick = [...free].sort((a, b) => +(k[a].wait > 16 || !!k[a].shots?.[0].lies) - +(k[b].wait > 16 || !!k[b].shots?.[0].lies));
  const far = free.filter((m) => reach(k[m]) > 470);
  return [h, { near: Math.max(180, Math.min(330, k.l.box[1])), far, mid: free, next: [quick[0], quick[1] ?? quick[0]], hold, sky: both.some((m) => k[m].sky), ...PARTICULAR[h] }];
})) as Record<HeroId, Taste>;

export function think(sim: Sim, b: Body): Input {
  const m = b.mind, o = sim.other(b), k = sim.skill(b), { rng } = sim;
  const out = idle();
  const ahead = Math.sign(o.x - b.x) || b.face;
  const press = (d: Partial<Input>, ticks = 3) => m.plan.push([ticks, d], [1, {}]);
  const special = (id: MoveId, long = false) => press(id === 'f' ? { trick: true } : id === 'u' ? { trick: true, y: -1 } : id === 'd' ? { trick: true, y: 1 } : { super: true }, !long ? 3 : id === 'super' ? 40 : 16);
  const gap = Math.abs(o.x - b.x), power = sim.team(b).power;
  const them = sim.move(o);

  // ---- somebody comes: block, get out of the way, or strike first ----
  const danger = o.act.do === 'move' && them && o.act.t <= them.wait + them.live && gap < them.box[1] + HALF + 120 + (them.go ?? 0) * 6;
  const shot = sim.s.shots.find((f) => f.by !== b.side && Math.abs(f.x - b.x) < 330 && (f.lies ? Math.abs(f.x - b.x) < 150 : (b.x - f.x) * f.vx > 0 || !!KITS[f.hero][f.m].shots![f.n].rain));
  const name = danger ? `${sim.s.tick - o.act.t} ${o.act.m}` : shot ? `shot ${shot.id}` : '';
  if (name && name !== m.seen) {
    m.seen = name;
    m.block = rng.next() < k.block;
    // Low or high is a guess, a better one the better it plays.
    const low = !!them && them.at === 'low', over = !!them && them.at === 'over';
    m.low = rng.next() < 0.45 + k.block * 0.5 ? low : over ? rng.next() < 0.3 : rng.next() < 0.5;
    if (danger && o.y > 60 && gap < 260 && b.act.do === 'free' && rng.next() < k.air) { m.plan = []; special('u'); }
    else if (shot && !danger && b.act.do === 'free' && rng.next() < k.block * 0.6) { m.plan = []; if (rng.next() < 0.6 && !shot.lies) press({ y: -1, x: ahead }, 8); else press({ roll: true, x: ahead }); }
  }
  if (name && m.block && !m.plan.length && (b.act.do === 'free' || b.act.do === 'guard')) {
    const late = danger ? o.act.t >= Math.min(k.see, them!.wait) : true;
    if (late) {
      out.x = -ahead; out.y = m.low ? 1 : 0;
      if (b.act.do === 'guard' && power >= 60 && rng.next() < 0.012 * k.block) out.roll = true;
      return out;
    }
  }
  if (b.act.do === 'held' && b.act.t < 8 && rng.next() < k.tech * 0.16) { out.heavy = true; return out; }
  if (b.act.do === 'flat' && b.act.t < 6 && rng.next() < k.tech * 0.12) { out.roll = true; return out; }

  // ---- go on with what has hit ----
  if (b.act.do === 'move' && b.act.touch) {
    const id = `${b.act.m} ${sim.s.tick - b.act.t}`;
    if (m.asked !== id) {
      m.asked = id;
      m.plan = [];
      const hit = b.act.touch === 2, luck = rng.next();
      const level = sim.move(b)!.level;
      if (luck < (hit ? k.combo : k.combo * 0.55)) {
        const last = o.hp < 330 || power >= 100;
        if (b.act.m === 'l' || b.act.m === 'cl') press(rng.next() < 0.7 ? { light: true } : { heavy: true, y: b.act.m === 'cl' ? 1 : 0 });
        else if (level === 1 && b.y <= 0) press({ heavy: true });
        else if (level === 2 && b.y <= 0) { if (hit && power >= 50 && (last || rng.next() < (power < 80 ? 0.3 : 0.12))) special('super', power >= 100); else special(o.y > 0 && TASTE[b.hero].hold !== 'u' ? 'u' : TASTE[b.hero].next[rng.next() < 0.75 ? 0 : 1], power >= (o.hp < 400 ? 25 : 60) && rng.next() < 0.5); }
        else if (level === 3 && hit && power >= 50 && b.y <= 0 && rng.next() < 0.5) special('super', power >= 100);
      }
    }
  }

  // ---- what was planned ----
  if (m.plan.length) {
    const [now] = m.plan;
    Object.assign(out, now[1]);
    if (--now[0] <= 0) m.plan.shift();
    return out;
  }
  // ---- something new ----
  if (b.act.do !== 'free' && b.act.do !== 'jump') return out;
  if (b.act.do === 'jump') { if (b.vy < 6 && gap < 230 && o.act.do !== 'flat' && rng.next() < 0.1 + k.combo * 0.12) press(TASTE[b.hero].sky && rng.next() < 0.35 ? { trick: true } : rng.next() < 0.6 ? { heavy: true } : { light: true }); return out; }
  if (--m.wait <= 0) {
    m.wait = Math.round(6 + (1 - k.push) * 34 + rng.next() * 16);
    const w = TASTE[b.hero], luck = rng.next(), open = !sim.safe(o);
    const cornered = b.x < WALL + 160 || b.x > RING - WALL - 160;
    if (!open) { m.walk = luck < 0.5 ? 0 : gap > 260 ? ahead : -ahead; m.steps = 14; }
    else if (gap < w.near) {
      // Close: blows high and low, a hold against those who block, and now and then a step away.
      if (luck < 0.3) press({ light: true, y: rng.next() < 0.45 ? 1 : 0 });
      else if (luck < 0.44) press({ heavy: true, y: 1 });
      else if (luck < 0.58) press({ heavy: true });
      else if (luck < (o.act.do === 'guard' || o.pad.now.x === ahead ? 0.8 : 0.68)) { if (gap < 170) { if (w.hold && rng.next() < 0.5) special(w.hold); else press({ x: ahead, heavy: true }); } else { m.walk = ahead; m.steps = 8; m.wait = 8; } }
      else if (luck < 0.86) press({ y: -1, x: ahead }, rng.next() < 0.5 ? 2 : 8);
      else if (cornered) press({ roll: true, x: ahead });
      else { m.walk = -ahead; m.steps = 16; }
      if (power >= 50 && rng.next() < 0.04 + (o.hp < 260 ? 0.2 : 0)) { m.plan = []; special('super', power >= 100 && rng.next() < 0.5); }
    } else if (gap < 560) {
      if (luck < 0.3) { m.walk = ahead; m.steps = 20; }
      else if (luck < 0.5) press({ y: -1, x: ahead }, rng.next() < 0.4 ? 2 : 8);
      else if (luck < 0.66) special(rng.pick(w.mid), power >= 60 && rng.next() < 0.4);
      else if (luck < 0.76) press({ roll: true, x: ahead });
      else if (luck < 0.86) { m.plan.push([2, { x: ahead }], [2, {}], [14, { x: ahead }]); }
      else { m.walk = -ahead; m.steps = 18; }
    } else if (w.far.length && luck < 0.45) special(rng.pick(w.far));
    else if (luck < 0.7) m.plan.push([2, { x: ahead }], [2, {}], [22, { x: ahead }]);
    else { m.walk = ahead; m.steps = 30; }
  }
  if (m.steps > 0) { m.steps--; out.x = m.walk; }
  return out;
}
