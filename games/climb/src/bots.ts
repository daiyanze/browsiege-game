// The computer's animals. They run, jump and climb like the player. Skill only changes three things:
// how soon they act, how often a leap goes wrong, and how well they know the way.
import type { Rng } from '../../../shared/engine';
import { DROP, HZ, W } from './data';
import type { Input, Racer, Sim } from './sim';
import { gapOf, leaps, type Edge, type Tower } from './tower';

export interface Mind {
  skill: number; seed: number;
  /** The way it is on: which piece it left, and which of the ways from there. */
  from: number; way: number;
  wait: number; aim: number; bad: boolean; stuck: number;
  /** Has been in the air since it chose. */
  flew: boolean;
}
export const newMind = (skill: number, rng: Rng): Mind => ({ skill, seed: rng.int(1e9), from: -1, way: -1, wait: rng.int(8 + Math.round((1 - skill) * 30)), aim: 0, bad: false, stuck: 0, flew: false });

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same number from 0 to 1 every time for the same two. */
function hash(a: number, b: number): number { let h = Math.imul(a ^ (b * 2654435761), 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }

/** What each of them takes the ways to cost. It follows from the tower and the mind, so it is no part of the state. */
const known = new WeakMap<Tower, Map<number, { seem: (e: Edge) => number; cost: number[] }>>();
function map(tower: Tower, m: Mind) {
  let all = known.get(tower);
  if (!all) known.set(tower, (all = new Map()));
  let one = all.get(m.seed);
  if (!one) {
    const off = mix(1.3, 0.06, m.skill);
    const seem = (e: Edge) => 1 + off * hash(m.seed, e.from * 1009 + e.to * 13 + e.rope);
    all.set(m.seed, (one = { seem, cost: tower.toTop(seem) }));
  }
  return one;
}

const sign = (d: number, near: number) => (Math.abs(d) <= near ? 0 : Math.sign(d));

export function think(sim: Sim, r: Racer, rng: Rng): Input {
  const m = r.mind!;
  const { tower, s } = sim;
  const out: Input = { x: 0, y: 0, jump: false };
  if (r.on < 0) m.flew = true;
  if (r.rope >= 0) { out.y = 1; m.stuck = 0; return out; }

  if (r.on >= 0) {
    if (m.from !== r.on || m.way < 0 || m.flew) choose(sim, r, rng);
    if (++m.stuck > 5 * HZ) { m.stuck = 0; m.way = rng.int(tower.edges[r.on].length); m.bad = false; m.aim = 0; }
  }
  const e = m.from >= 0 ? tower.edges[m.from][m.way] : undefined;
  if (!e) return out;
  const to = tower.pieces[e.to];

  // ---- in the air ----
  if (r.on < 0) {
    const b = tower.at(to, s.tick + 12);
    const line = e.how === 'rope' ? tower.ropes[e.rope] : null;
    const goal = line ? line.x : Math.max(b.x + 26, Math.min(b.x + b.w - 26, r.x + r.vx * 0.12)) + m.aim;
    const missed = line ? r.y - 70 > line.bottom && r.vy > 0 && r.jumps > 1 : r.y > b.y + 24 && r.vy > 0 && r.jumps > 1;
    if (!missed) {
      out.x = sign(goal - r.x, line ? 5 : 9);
      if (line && Math.abs(r.x - line.x) < 40) out.y = 1;
      const short = line ? r.y - 40 > line.bottom : r.y > b.y - 10 || Math.abs(goal - r.x) > 60;
      // The second jump at the highest point of the first, or, if it goes wrong, not quite there.
      if (r.jumps === 1 && short && r.vy > (m.bad ? 330 : -50) && !r.held) out.jump = true;
      return out;
    }
    // Lost: whatever is closest below will do.
    let best = 0, least = Infinity;
    for (const p of tower.near(r.y, r.y + 500)) {
      if (p.y < r.y + 10 || !sim.whole(p.id)) continue;
      const q = tower.at(p, s.tick + 15);
      const gap = gapOf({ x: r.x, w: 0 }, { x: q.x + 15, w: q.w - 30 });
      const c = gap * 1.6 + (p.y - r.y);
      if (c < least) { least = c; best = gap ? Math.sign(q.x + q.w / 2 - r.x) : 0; }
    }
    out.x = best;
    return out;
  }

  // ---- on the ground ----
  const a = tower.at(tower.pieces[r.on], s.tick);
  // Whoever is awake enough steps aside when a popup is on its way.
  for (const d of s.drops) if (d.y < r.y && r.y - d.y < 800 && Math.abs(d.x - r.x) < DROP.half + 32 && hash(m.seed, d.id) < m.skill * 1.1) {
    const side = r.x < d.x ? -1 : 1;
    const free = (v: number) => { const x = d.x + v * (DROP.half + 40); return x > Math.max(20, a.x) && x < Math.min(W - 20, a.x + a.w); };
    if (free(side)) { out.x = side; return out; }
    if (free(-side)) { out.x = -side; return out; }
  }
  if (m.wait > 0) { m.wait--; return out; }
  if (!sim.whole(e.to)) { m.way = -1; return out; }
  if (e.how === 'spring') { out.x = sign(tower.pieces[r.on].spring - r.x, 2); return out; }
  if (e.how === 'rope') {
    const line = tower.ropes[e.rope];
    const x = Math.max(a.x + 6, Math.min(a.x + a.w - 6, line.x));
    out.x = sign(x - r.x, 8);
    if (Math.abs(x - r.x) < 26) {
      if (Math.abs(line.x - r.x) < 26 && r.y - 60 < line.bottom) out.y = 1;
      else out.jump = !r.held;
    }
    return out;
  }
  // Leaps from the place closest to where it wants to land.
  const later = tower.at(to, s.tick + 45);
  const land = Math.max(later.x + 30, Math.min(later.x + later.w - 30, r.x));
  const x = Math.max(a.x + 8, Math.min(a.x + a.w - 8, land));
  out.x = sign(x - r.x, 7);
  if (Math.abs(x - r.x) < 22 && leaps(gapOf({ x, w: 0 }, later), a.y - later.y, false, 0.8)) { out.x = sign(land - r.x, 7); out.jump = !r.held; }
  return out;
}

function choose(sim: Sim, r: Racer, rng: Rng): void {
  const m = r.mind!;
  const { tower } = sim;
  const { seem, cost } = map(tower, m);
  let least = Infinity;
  if (m.from !== r.on) m.stuck = 0;
  m.from = r.on;
  m.flew = false;
  m.way = -1;
  tower.edges[r.on].forEach((e, n) => {
    if (!sim.whole(e.to)) return;
    const c = e.cost * seem(e) + cost[e.to];
    if (c < least) { least = c; m.way = n; }
  });
  m.wait = Math.round(rng.range(0.4, 1.6) * mix(0.7, 0.02, m.skill) * HZ);
  m.bad = rng.next() < mix(0.2, 0.01, m.skill);
  const wide = m.way < 0 ? 0 : tower.pieces[tower.edges[r.on][m.way].to].w;
  m.aim = m.bad ? (rng.next() < 0.5 ? -1 : 1) * rng.range(0.3, 0.75) * wide : rng.range(-1, 1) * mix(24, 6, m.skill);
}
