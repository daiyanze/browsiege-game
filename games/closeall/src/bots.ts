// The minds of those the computer plays: the player's friends, and in trials the player too.
// They press the same keys as a player, a moment late.
import { apart } from './ground';
import { BOOST, BOSS, DEPTH, ENERGY, STATS, TIMER, type HeroId } from './data';
import { idle, stands, type Body, type Input, type Sim } from './sim';

/** Foes keep their plans in here as well. */
export interface Mind {
  skill: number; leads: boolean;
  foe: number; wait: number; think: number; go: boolean; side: number; off: number;
  press: string; held: number; x: number; y: number;
}
export const newMind = (): Mind => ({ skill: 0.5, leads: false, foe: 0, wait: 40, think: 0, go: false, side: 1, off: 0, press: '', held: 0, x: 0, y: 0 });

export function friend(sim: Sim, b: Body): Input {
  const m = b.mind;
  if (--m.think <= 0) { m.think = Math.round(3 + (1 - m.skill) * 9); decide(sim, b); }
  const out: Input = { ...idle(), x: m.x, y: m.y };
  if (m.held > 0) { m.held--; if (m.press) out[m.press as 'hit'] = true; } else m.press = '';
  return out;
}

function decide(sim: Sim, b: Body): void {
  const s = sim.s;
  const m = b.mind;
  const st = STATS[b.kind as HeroId];
  const go = (x: number, y: number, near = 12) => { const [dx, dy] = [x - b.x, y - b.y]; m.x = Math.abs(dx) > near ? Math.sign(dx) : 0; m.y = Math.abs(dy) > 8 ? Math.sign(dy) : 0; };
  const press = (key: string) => { m.press = key; m.held = 2; };
  const luck = sim.rng.next();
  m.x = m.y = 0;
  if (!stands(b)) return;
  const foes = sim.foes();
  // Away from what is about to go off, if it was noticed.
  for (const o of foes) {
    const [x, y, r] = o.kind === 'timer' && o.fuse > 0 && o.fuse < 70 ? [o.x, o.y, TIMER.r]
      : o.kind === 'boss' && o.act.do === 'restart' ? [o.x, o.y, BOSS.restart.r]
        : o.kind === 'boss' && (o.act.do === 'wind' || o.act.do === 'strike') && o.act.n === 0 ? [o.act.x, o.act.y, BOSS.leap.r] : [0, 0, 0];
    if (r && apart(b, { x, y }) < r + 40 && luck < 0.35 + m.skill * 0.6) {
      const [l, right] = sim.bounds();
      const dir = b.x < l + 140 ? 1 : b.x > right - 140 ? -1 : Math.sign(b.x - x) || 1;
      m.x = dir;
      m.y = b.y > DEPTH / 2 ? 1 : -1;
      return;
    }
    if (o.kind === 'boss' && (o.act.do === 'wind' || o.act.do === 'strike') && o.act.n === 1 && Math.abs(o.y - b.y) < 80 && luck < 0.3 + m.skill * 0.6) { m.y = b.y > o.y ? (b.y > DEPTH - 30 ? -1 : 1) : b.y < 30 ? 1 : -1; return; }
  }
  if (m.leads) {
    if (s.bag.length && ((s.bag[0] === 'coffee' && b.hp < b.max * 0.45) || (s.bag[0] !== 'coffee' && foes.length >= 4)) && luck < 0.5) { press('item'); return; }
    if (s.bag.length > 1 && b.hp < b.max * 0.4 && s.bag.includes('coffee') && s.bag[0] !== 'coffee') { press('swap'); return; }
    const item = s.things.find((t) => t.kind === 'item' && Math.abs(t.x - b.x) < 600);
    if (item && s.bag.length < 3 && foes.length < 2) { go(item.x, item.y); return; }
  }
  let o: Body | null = null;
  let least = Infinity;
  for (const f of foes) {
    if (!f.inside || (!stands(f) && f.act.do !== 'thrown')) continue;
    // Friends spread out over the foes.
    const taken = sim.heroes().filter((q) => q !== b && q.mind.foe === f.id).length;
    const d = apart(f, b) + (m.leads || f.kind === 'boss' ? 0 : taken * 190) - (f.id === m.foe ? 60 : 0) + (f.act.do === 'thrown' ? 120 : 0);
    if (d < least) { least = d; o = f; }
  }
  m.foe = o?.id ?? 0;
  if (!o) {
    if (m.leads) {
      if (!s.locked) m.x = 1;
      // Nobody there yet: time to gather strength.
      else if (b.energy < BOOST.cost) { m.press = 'hit'; m.held = 40; }
      return;
    }
    const n = s.bodies.indexOf(b);
    const o = sim.chief(b);
    go(o.x - 90 - n * 30, Math.max(10, Math.min(DEPTH - 10, o.y + (n % 2 ? -80 : 80))), 50);
    return;
  }
  // Two bars are for a crowd or the boss, and the rest of it all at once before it has run out.
  const crowd = foes.filter((f) => f.inside && Math.abs(f.x - b.x) < 700).length;
  if (m.leads && luck < 0.2 + m.skill * 0.3) {
    if (!b.boost && b.energy >= BOOST.cost && (crowd >= 3 || o.kind === 'boss') && Math.abs(o.x - b.x) < 260) { press('over'); return; }
    if (b.boost && b.boost < 170 && crowd && (o.kind !== 'boss' || o.act.do !== 'restart')) { press('over'); return; }
  }
  // Out of the way of a blow that is just coming.
  if (b.act.do === 'free' && luck < m.skill * 0.35 && foes.some((f) => f.kind !== 'boss' && f.act.do === 'wind' && f.act.t > f.act.n - 8 && Math.abs(f.x - b.x) < 150 && Math.abs(f.y - b.y) < 40)) { m.y = b.y > DEPTH / 2 ? -1 : 1; press('jump'); return; }
  const dx = o.x - b.x;
  const dy = o.y - b.y;
  const near = 78 + st.reach * 18 + (o.kind === 'boss' ? 60 : 0);
  if (b.act.do === 'free' && Math.abs(dx) < near && Math.abs(dy) < 26) {
    m.x = Math.sign(dx) || b.face;
    const around = foes.filter((f) => stands(f) && apart(f, b) < st.slam).length;
    const big = o.kind === 'boss' && b.energy > 60;
    if ((b.boost || b.energy >= ENERGY.cost.down) && around >= (b.boost ? 1 : 3) && luck < 0.5) { m.x = 0; m.y = 1; press('trick'); return; }
    if ((b.boost || b.energy >= ENERGY.cost.forward) && (around >= 2 || big || b.boost) && luck < 0.3) { press('trick'); return; }
    if (b.hurts >= 2 && b.hp > 40 && around >= 3 && luck < m.skill * 0.3) { press('hit'); sim.s.bodies[0] === b && (m.press = 'hit'); return; }
    if (luck < 0.45 + m.skill * 0.5) press('hit');
    return;
  }
  // After somebody it threw up, blow after blow, and now and then down on the ground with them.
  if (b.act.do === 'lift' || b.act.do === 'up' || (b.act.do === 'air' && (b.act.x || b.act.n))) { m.y = b.act.do === 'air' && b.act.n > 1 && luck < 0.12 ? 1 : 0; if (luck < 0.4 + m.skill * 0.55) press('hit'); return; }
  if (b.act.do === 'chain' && b.act.n >= 1 && b.act.ok) {
    // Now and then up, and now and then straight into a special.
    const plan = (b.id * 7 + Math.floor(s.tick / 90)) % 5;
    if (o.kind !== 'boss' && plan < 2 && luck < 0.3 + m.skill * 0.6) { m.y = -1; press('hit'); return; }
    if (b.act.n >= 2 && plan === 2 && (b.boost || b.energy >= ENERGY.cost.forward + 10) && luck < 0.35) { m.y = Math.floor(s.tick / 90) % 3 - 1; press('trick'); return; }
  }
  if (b.act.do === 'chain') { m.x = Math.abs(dx) > 20 ? Math.sign(dx) : 0; if (luck < 0.4 + m.skill * 0.55) press('hit'); return; }
  // From the side where it already is, and past others in depth.
  const side = Math.sign(b.x - o.x) || 1;
  go(o.x + side * near * 0.82, o.y);
}
