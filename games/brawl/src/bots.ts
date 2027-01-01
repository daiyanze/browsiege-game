// The minds of those nobody plays. They see what a player sees, a moment late, and press the same keys.
import { FLOOR, PLATS, STATS, W, type HeroId } from './data';
import { bodyOf, type Fighter, type Input, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

export interface Mind {
  /** 0 to 1: how fast it sees, how often it does the right thing. */
  skill: number;
  foe: number; wait: number; x: number; y: number; jump: number; hit: number; trick: number; guard: number;
  /** Which side of its foe it likes, so that not all stand in one place. */
  side: number; calm: number;
}
export const newMind = (skill: number): Mind => ({ skill, foe: -1, wait: 0, x: 0, y: 0, jump: 0, hit: 0, trick: 0, guard: 0, side: 0, calm: 0 });

const overFloor = (x: number) => x > FLOOR.x + 6 && x < FLOOR.x + FLOOR.w - 6;

/** Whether the hero's own trick is worth it right now. */
const WORTH: Record<HeroId, (dx: number, dy: number, f: Fighter, o: Fighter) => boolean> = {
  badger: (dx, dy, _f, o) => dx < 125 && Math.abs(dy) < 80 && o.pct > 35,
  croc: (dx, dy) => dx < 210 && Math.abs(dy) < 60,
  kangaroo: (dx, dy) => dx < 420 && Math.abs(dy) < 110,
  gorilla: (dx, dy, f) => dx < 175 && dy > -40 && (f.on >= 0 ? dy < 40 : dy < 260 && overFloor(f.x)),
  bat: (dx, dy) => dx < 230 && Math.abs(dy) < dx * 0.45 + 15,
  frog: (dx, dy) => hyp(dx, dy) < 380,
  shark: (dx, dy) => dx < 360 && dx > 60 && Math.abs(dy) < 60,
  pig: (dx, dy) => dx < 430 && dx > 70 && Math.abs(dy) < 45,
  rabbit: (_dx, _dy, f) => f.past.length > 10 && f.pct - f.past[0][2] > 22,
  armadillo: (dx, dy) => dx < 420 && dx > 110 && Math.abs(dy) < 60,
  elephant: (dx, dy) => dx < 290 && Math.abs(dy) < 80,
  lion: (dx, dy) => dx < 480 && dx > 70 && Math.abs(dy) < 40,
};

export function think(sim: Sim, f: Fighter): Input {
  const m = f.mind;
  if (--m.wait <= 0) {
    m.wait = Math.round(4 + (1 - m.skill) * 11);
    decide(sim, f);
  }
  // Keys go down for a moment and up again.
  const out: Input = { x: m.x, y: m.y, jump: m.jump > 0, hit: m.hit > 0, trick: m.trick > 0, guard: m.guard > 0 };
  m.jump--; m.hit--; m.trick--; m.guard--;
  return out;
}

function pickFoe(sim: Sim, f: Fighter): Fighter | null {
  let best: Fighter | null = null;
  let least = Infinity;
  for (const o of sim.foes(f.team)) {
    if (o.safe > 0.6) continue;
    // Five friends on one foe is no fun for anybody, least of all for a person.
    const busy = sim.s.fighters.filter((q) => q !== f && q.team === f.team && !q.out && q.mind.foe === o.id && !q.human).length;
    const c = hyp(o.x - f.x, (o.y - f.y) * 1.3) + busy * 260 + (busy >= 2 ? 500 : 0) - (o.id === f.mind.foe ? 120 : 0) - o.pct * 0.8 + (overFloor(o.x) ? 0 : 400);
    if (c < least) { least = c; best = o; }
  }
  return best;
}

function decide(sim: Sim, f: Fighter): void {
  const m = f.mind;
  const luck = () => sim.chance();
  m.x = 0;
  m.y = 0;
  if (f.stun > 0) { m.x = f.x < W / 2 ? 1 : -1; m.hit = 0; return; }

  // Off the page: nothing else matters.
  const lost = !overFloor(f.x) && f.on !== 0;
  if (lost || (f.on < 0 && f.y > FLOOR.y + 10)) {
    m.hit = m.guard = 0;
    m.x = f.x < W / 2 ? 1 : -1;
    const deep = f.y - FLOOR.y;
    if (f.act.do === 'rescue') return;
    // Going up already, or still high: just steer.
    if (f.vy < -150 || deep < -140) return;
    if (f.jumps < 2 && f.vy > 0) { m.jump = 3; m.wait = 5; return; }
    if (!f.rescued && deep > (STATS[f.hero].rescue === 'hook' ? -40 : 30 - (1 - m.skill) * 60) && f.act.do === 'free') { m.y = 1; m.trick = 3; m.wait = 5; return; }
    if (f.rescued && f.hero === 'shark' && f.cd <= 0) { m.trick = 3; return; }
    if (f.rescued && !f.dodged && deep > -20) { m.y = 1; m.guard = 2; }
    return;
  }

  if (f.act.do === 'charge') return;
  const o = pickFoe(sim, f);
  m.foe = o ? o.id : -1;
  if (!o) { m.x = Math.abs(f.x - W / 2) > 200 ? Math.sign(W / 2 - f.x) : 0; return; }
  // In simple terms: where the foe will be when the blow lands.
  const ahead = 0.1 * m.skill;
  const ox = o.x + o.vx * ahead;
  const oy = o.y + o.vy * ahead;
  const dx = ox - f.x;
  const far = Math.abs(dx);
  const dy = oy - f.y;
  const dir = Math.sign(dx) || 1;

  // A blow is coming: the shield, or a hop away.
  const danger = sim.foes(f.team).some((q) => {
    const near = Math.abs(q.x - f.x) < 135 && Math.abs(q.y - f.y) < 100;
    return near && ((q.act.do === 'charge' && q.act.t > 12) || (q.act.do === 'swing' && q.act.t < 5) || (q.act.do === 'trick' && q.act.t < 12)) && (q.face === Math.sign(f.x - q.x) || q.act.do === 'trick');
  });
  if (danger && f.act.do === 'free' && luck() < 0.12 + m.skill * 0.42) {
    if (f.on >= 0 && f.shield > 14) { m.guard = 12 + Math.round(luck() * 10); m.wait = 9; m.hit = 0; return; }
    if (f.on < 0 && !f.dodged) { m.x = -dir; m.guard = 2; return; }
  }
  if (m.guard > 0) return;
  // Sometimes it takes a breath, the clumsy ones more often.
  if (m.calm > 0) { m.calm--; m.x = far < 160 ? -dir : 0; if (!safeStep(f, m.x)) m.x = 0; return; }
  if (luck() < 0.05 + (1 - m.skill) * 0.12) { m.calm = 1 + Math.round(luck() * (3 + (1 - m.skill) * 4)); return; }
  if (luck() < 0.08) m.side = luck() < 0.5 ? -1 : 1;

  // The own trick.
  const facing = dir;
  if (f.cd <= 0 && f.act.do === 'free' && WORTH[f.hero](far, dy, f, o) && luck() < 0.18 + m.skill * 0.4) {
    m.x = facing;
    m.trick = 3;
    m.wait = f.hero === 'elephant' ? 20 : 10;
    return;
  }

  // A blow.
  const ow = bodyOf(o).w / 2;
  if (f.act.do === 'free' && luck() < 0.35 + m.skill * 0.6) {
    const strong = o.pct > 70 && luck() < 0.35 + m.skill * 0.35;
    const hold = strong ? Math.round(12 + luck() * 26) : 2;
    const go = (x: number, y: number) => { m.x = x; m.y = y; m.hit = hold; m.wait = Math.max(m.wait, hold + 4); };
    if (dy < -55 && dy > -165 && far < 62 + ow) return go(0, 1);
    if (f.on < 0 && dy > 30 && dy < 120 && far < 45 + ow && (overFloor(f.x) || f.jumps < 2)) return go(0, -1);
    if (Math.abs(dy) < 66 && far < 88 + ow) {
      // From a crowd one gets out with the low sweep.
      const around = sim.foes(f.team).filter((q) => Math.abs(q.x - f.x) < 110 && Math.abs(q.y - f.y) < 50).length;
      return f.on >= 0 && around > 1 && luck() < 0.6 ? go(0, -1) : go(dir, 0);
    }
  }

  // On the way there.
  const want = ox - dir * 55 + m.side * 18;
  m.x = Math.abs(want - f.x) > 22 ? Math.sign(want - f.x) : 0;
  if (!m.x && far > 20) m.x = far > 70 ? dir : 0;
  if (dy < -75 && f.act.do === 'free') {
    // Up: from under a platform, or straight at whoever flies there.
    const step = PLATS.find((p) => !p.solid && p.y < f.y - 40 && p.y > f.y - 260 && f.x > p.x - 30 && f.x < p.x + p.w + 30);
    const reach = far < 190 || !!step;
    if (reach && (f.on >= 0 || (f.vy > -80 && f.jumps < 2 && dy < -60))) { m.jump = 4; m.wait = Math.max(m.wait, 7); }
    else if (!reach && f.on >= 0) {
      const p = PLATS[o.on >= 0 ? o.on : 0];
      if (!p.solid) m.x = Math.sign(p.x + p.w / 2 - f.x) || dir;
    }
  } else if (dy > 75 && f.on > 0) { m.y = -1; m.wait = 3; }
  else if (f.on >= 0 && far > 260 && luck() < 0.04) m.jump = 4;
  if (!safeStep(f, m.x)) m.x = 0;
}

/** Nobody walks off the page on their own. */
function safeStep(f: Fighter, x: number): boolean {
  if (!x) return true;
  const slide = f.x + x * (30 + Math.abs(f.vx) * 0.12);
  return overFloor(slide) || (x > 0 ? slide < W / 2 : slide > W / 2);
}
