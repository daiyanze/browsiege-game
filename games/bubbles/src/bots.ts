// The computer's players. They see what a person sees: bubbles and how long these still take, not who hides in folded text.
import type { Rng } from '../../../shared/engine';
import { BOX, CLOSE, COLS, COOL, DIRECT, FLAME, FUSE, HANG, HZ, LEFT, LINK1, LINK2, POP, RIGHT, ROUND, ROWS, SPIRAL, hard, soft } from './data';
import { HOMES, WAYS, cellOf, idle, type Input, type Person, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

export interface Mind { level: number; wait: number; path: number[]; goal: string; act: '' | 'drop' | 'use'; /** Which way to face for it. */ aim?: number }
/** By level: steps between two thoughts, how often a danger is not seen, how often they drop without a way out, seconds to spare, how keen they are on people. */
const SKILL = [
  { every: 26, blind: 0.2, rash: 0.05, spare: 0.1, keen: 0.45, near: 0.3 },
  { every: 14, blind: 0.05, rash: 0.012, spare: 0.16, keen: 0.8, near: 0.65 },
  { every: 7, blind: 0, rash: 0, spare: 0.2, keen: 1.25, near: 1 },
];
const NEVER = 1e9;

/** For every field, in how many seconds a message comes by, or NEVER. The same for all, so it is worked out once a step. */
interface Danger { tick: number; sim: Sim; at: Float64Array; end: Float64Array }
let last: Danger | null = null;
export function danger(sim: Sim, more?: { cell: number; far: number; t: number; only?: number }): Danger {
  const { s } = sim;
  if (!more && last && last.sim === sim && last.tick === s.tick) return last;
  const at = new Float64Array(COLS * ROWS).fill(NEVER), end = new Float64Array(COLS * ROWS);
  const list: { cell: number; t: number; far: number; only?: number }[] = s.bubbles.map((b) => ({ cell: cellOf(b.x, b.y), t: b.held ? 0.3 : Math.max(0, b.t), far: b.far, only: b.only }));
  if (more) list.push(more);
  const reach = list.map((b) => sim.reach(b.cell, b.far, b.only));
  // One sets off the next: the earlier one counts, until nothing changes.
  for (let again = true; again;) {
    again = false;
    list.forEach((a, i) => list.forEach((b, k) => { if (i !== k && a.t < b.t - 1e-9 && reach[i].includes(b.cell)) { b.t = a.t; again = true; } }));
  }
  list.forEach((b, i) => { for (const c of reach[i]) { at[c] = Math.min(at[c], b.t); end[c] = Math.max(end[c], b.t + FLAME); } });
  for (const f of s.flames) { at[f.cell] = 0; end[f.cell] = Math.max(end[f.cell], f.t); }
  if (sim.set.mode === 'clear' && s.clock > (ROUND - 4) * HZ) {
    const now = s.clock / HZ - ROUND;
    for (let n = s.shut; n < Math.min(SPIRAL.length, s.shut + 45); n++) { const t = Math.max(0, n * CLOSE - now); at[SPIRAL[n]] = Math.min(at[SPIRAL[n]], t); end[SPIRAL[n]] = NEVER; }
  }
  const d = { tick: s.tick, sim, at, end };
  if (!more) last = d;
  return d;
}

interface Map { far: Float64Array; from: Int16Array; order: number[] }
/** All one can get to without being hit on the way, in seconds. */
function walk(sim: Sim, p: Person, d: Danger | null, spare: number, start = cellOf(p.x, p.y), pass = -1): Map {
  const far = new Float64Array(COLS * ROWS).fill(NEVER), from = new Int16Array(COLS * ROWS).fill(-1);
  const each = 1 / sim.speed(p), order = [start];
  const shut = new Uint8Array(COLS * ROWS);
  sim.s.grid.forEach((v, i) => { if (hard(v) || soft(v)) shut[i] = 1; });
  for (const b of sim.s.bubbles) shut[cellOf(b.x, b.y)] = 1;
  if (pass >= 0) shut[pass] = 1;
  far[start] = 0;
  for (let n = 0; n < order.length; n++) {
    const i = order[n], c = i % COLS, r = (i / COLS) | 0;
    for (const [dx, dy] of WAYS) {
      const x = c + dx, y = r + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const k = y * COLS + x;
      if (shut[k] || far[k] < NEVER) continue;
      const v = sim.s.grid[k];
      const t = far[i] + each * (v === LEFT ? (dx > 0 ? 1.6 : 0.8) : v === RIGHT ? (dx < 0 ? 1.6 : 0.8) : 1);
      // Through before it comes, or after it has gone.
      if (d && !p.mute && !(p.safe > t + each) && d.at[k] < NEVER && t + each + spare > d.at[k] && t - each * 0.4 < d.end[k] + 0.05) continue;
      far[k] = t; from[k] = i;
      // A link leads on from its other end, which is too much to plan with.
      if (v !== LINK1 && v !== LINK2) order.push(k);
    }
  }
  return { far, from, order };
}
function path(m: Map, to: number): number[] {
  const out: number[] = [];
  for (let i = to; i >= 0 && m.far[i] > 0; i = m.from[i]) out.unshift(i);
  return out;
}

export function think(sim: Sim, p: Person, rng: Rng): Input {
  const m = p.mind!, k = SKILL[m.level], i = idle(), { s } = sim;
  if (p.hang) {
    // Out by oneself, once nobody is close to help.
    if (sim.again(p) && p.hang < HANG - 0.5 - (2 - m.level) * 0.6) i.use = !p.held.use;
    return i;
  }
  const here = cellOf(p.x, p.y);
  if (--m.wait <= 0) { m.wait = k.every + rng.int(5); plan(sim, p, rng); }
  if (m.act === 'use') { i.use = !p.held.use; m.act = ''; if (m.aim !== undefined) { [i.x, i.y] = WAYS[m.aim]; m.aim = undefined; m.path = []; return i; } } else if (m.act === 'drop' && !m.path.length) { i.drop = !p.held.drop; m.act = ''; m.wait = Math.min(m.wait, 2); }
  while (m.path.length && m.path[0] === here && (m.path.length > 1 || centred(p, here))) m.path.shift();
  const next = m.path[0];
  if (next === undefined) return i;
  const dx = (next % COLS) - (here % COLS), dy = ((next / COLS) | 0) - ((here / COLS) | 0);
  if (Math.abs(dx) + Math.abs(dy) > 1) { m.path = []; m.wait = 0; return i; }
  // Not into messages that have come in the meantime.
  if (next !== here && !p.mute && !p.safe) { const d = danger(sim); if (d.at[next] < 0.12 && rng.next() > k.blind && !(d.at[here] < 0.4)) { m.wait = Math.min(m.wait, 3); return i; } }
  if (dx || dy) { i.x = dx; i.y = dy; } else { const x = (here % COLS) + 0.5 - p.x, y = ((here / COLS) | 0) + 0.5 - p.y; if (Math.abs(x) > Math.abs(y)) i.x = Math.sign(x); else i.y = Math.sign(y); }
  return i;
}
const centred = (p: Person, cell: number) => Math.abs(p.x - (cell % COLS) - 0.5) < 0.12 && Math.abs(p.y - ((cell / COLS) | 0) - 0.5) < 0.12;

function plan(sim: Sim, p: Person, rng: Rng): void {
  const m = p.mind!, k = SKILL[m.level], { s } = sim;
  const here = cellOf(p.x, p.y);
  const d = danger(sim);
  const blind = rng.next() < k.blind;
  const ways = walk(sim, p, blind ? null : d, k.spare);
  m.act = '';
  const calm = (c: number) => d.at[c] >= NEVER;
  const foes = s.people.filter((q) => q.team !== p.team && !q.out && !sim.hidden(q, p));
  // In the way of a message: out of it, and nothing else.
  if (!blind && !calm(here) && !p.mute) {
    const mine = s.bubbles.find((b) => b.by === p.id && b.held);
    let best = -1, least = NEVER;
    for (const c of ways.order) {
      if (!calm(c)) continue;
      const cost = ways.far[c] + room(sim, c) * 0.12 + crowd(sim, p, c) * 0.3;
      if (cost < least) { least = cost; best = c; }
    }
    if (best >= 0) { m.path = path(ways, best); m.goal = 'flee'; return; }
    if (p.tool === 'mute' && d.at[here] < 0.45) { m.act = 'use'; return; }
    if (rescue(sim, p, d)) return;
    if (mine && mine.t > 0.5 && !m.path.length) { m.wait = 3; return; }
    // Nowhere that is safe: at least to where it comes last.
    const bare = walk(sim, p, null, 0);
    let late = here;
    for (const c of bare.order) if (bare.far[c] < d.at[c] - 0.1 && d.at[c] > d.at[late] + 0.3) late = c;
    m.path = path(bare, late); m.goal = 'flee';
    return;
  }
  const waits = s.bubbles.find((b) => b.by === p.id && b.held);
  if (waits) {
    const hit = sim.reach(cellOf(waits.x, waits.y), waits.far, waits.only);
    if (!hit.includes(here) && (foes.some((q) => !q.hang && hit.includes(cellOf(q.x, q.y))) || waits.t < 5)) { m.act = 'use'; return; }
  }
  if (strike(sim, p, foes, d, rng)) return;
  let best = -Infinity, to = here, act: Mind['act'] = '', goal = '';
  const want = (c: number, worth: number, what: string, then: Mind['act'] = '', dull = 1.1) => {
    if (ways.far[c] >= NEVER || !calm(c)) return;
    const v = worth - ways.far[c] * dull + (m.goal === what ? 0.25 : 0) + rng.next() * 0.3;
    if (v > best) { best = v; to = c; act = then; goal = what; }
  };
  const beside = (q: Person, worth: number, what: string) => {
    const c = cellOf(q.x, q.y);
    if (ways.far[c] < q.hang - 0.1) want(c, worth, what);
  };
  for (const q of s.people) if (q.hang && !q.out) { if (q.team !== p.team) beside(q, p.load ? 3 : 8 * k.near + 1, 'finish'); else if (!p.load || ways.far[cellOf(q.x, q.y)] < 1.2) beside(q, 9 * k.near + 1.5, 'help'); }
  for (const t of s.things) {
    const worth = { more: 5, far: 4.4, fast: 4.6, push: 3, redo: p.tool ? 0 : 5, mute: p.tool ? 0 : 3.6, timer: p.tool ? 0 : 3 }[t.kind];
    want(t.cell, worth * (p.load ? 0.4 : 1), 'item');
  }
  const haul = sim.set.mode === 'haul';
  if (haul) {
    s.grid.forEach((v, i) => { if (v === HOMES[p.team] && p.load) want(i, 16, 'home', '', 0.4); else if (v === HOMES[1 - p.team] && !p.load && p.id % 4 < 2) want(i, 7.5, 'fetch', '', 0.55); });
    for (const q of s.packs) want(q.cell, q.team === p.team ? 9 : p.load ? 0 : 9, 'pack');
  }
  const own = s.bubbles.filter((b) => b.by === p.id).length;
  if (own < p.more && !p.load) {
    // Where a bubble is worth it, and one gets away from it.
    const boxes = s.grid.some(soft);
    const spots = ways.order.filter((c) => ways.far[c] < 3.2 && calm(c)).map((c) => {
      let worth = 0;
      for (const i of sim.reach(c, p.far)) {
        const v = s.grid[i];
        if (soft(v) && v !== POP) worth += v === BOX ? 1.5 : 1.45;
        for (const q of foes) if (!q.hang && cellOf(q.x, q.y) === i && !q.safe && !q.mute) worth += (q.load ? 6 : 3.4) * k.keen;
        if (s.things.some((t) => t.cell === i)) worth -= 2;
        for (const q of s.people) if (q.team === p.team && q !== p && !q.out && cellOf(q.x, q.y) === i) worth -= 1.2 * k.near;
      }
      // Close to somebody it shuts a way, even if it does not hit yet.
      for (const q of foes) if (!q.hang) { const e = Math.abs((c % COLS) + 0.5 - q.x) + Math.abs(((c / COLS) | 0) + 0.5 - q.y); if (e < 4.5) worth += (boxes ? 0.9 : 1.6) * k.keen; }
      return [c, worth] as const;
    }).filter(([, w]) => w > 1);
    spots.sort((a, b) => b[1] - ways.far[b[0]] * 1.1 - (a[1] - ways.far[a[0]] * 1.1));
    let left = 6;
    for (const [c, worth] of spots) {
      if (worth - ways.far[c] * 1.1 <= best) break;
      if (!left--) break;
      if (rng.next() > k.rash && !escape(sim, p, c, k.spare)) continue;
      let v = worth;
      if (m.level === 2) for (const q of foes) if (!q.hang && Math.abs((c % COLS) + 0.5 - q.x) + Math.abs(((c / COLS) | 0) + 0.5 - q.y) < 5) v += trapped(sim, q, c, p.far) ? 4 : 0;
      want(c, v, 'drop', 'drop');
    }
  }
  if (p.tool === 'timer' && own < p.more && !p.load && foes.some((q) => hyp(q.x - p.x, q.y - p.y) < 4) && escape(sim, p, here, k.spare) && rng.next() < 0.3) { m.act = 'use'; m.path = []; m.wait = 2; return; }
  // One without the other's folder in mind stays about their own.
  if (haul && best < 0.6) for (const c of ways.order) { const x = (c % COLS) + 0.5, y = ((c / COLS) | 0) + 0.5, e = hyp(x - (p.team ? COLS - 3 : 3), y - 5.5); if (e < 3) want(c, 1.2 - e * 0.1, 'guard', '', 0.1); }
  // Nothing at hand: towards somebody.
  if (best < 0.6) for (const q of foes) {
    if (haul && !q.load && Math.abs(q.x - (p.team ? COLS : 0)) > 8) continue;
    const c = cellOf(q.x, q.y);
    let near = -1, least = NEVER;
    for (const i of ways.order) { const e = Math.abs((i % COLS) - (c % COLS)) + Math.abs(((i / COLS) | 0) - ((c / COLS) | 0)); if (calm(i) && e + ways.far[i] * 0.1 < least && e > 1) { least = e + ways.far[i] * 0.1; near = i; } }
    if (near >= 0) want(near, 1.5 - least * 0.12, 'chase', '', 0.02);
  }
  m.goal = goal;
  m.path = best > -Infinity ? path(ways, to) : [];
  m.act = act;
}
const ready = (p: Person) => !!COOL[p.skill] && !p.cool && p.tool !== 'mute' && p.tool !== 'timer';
/** Out of the way of a message with the skill, when walking is too late. */
function rescue(sim: Sim, p: Person, d: Danger): boolean {
  const m = p.mind!, { s } = sim, here = cellOf(p.x, p.y);
  if (!ready(p) || p.load) return false;
  const use = (aim?: number) => { m.act = 'use'; m.aim = aim; m.path = []; m.wait = 4; return true; };
  const hit = (but?: unknown) => s.flames.some((f) => f.cell === here) || s.bubbles.some((b) => b !== but && sim.reach(cellOf(b.x, b.y), b.far, b.only).includes(here));
  if (p.skill === 'mute') return d.at[here] < 0.45 && use();
  if (p.skill === 'undo') { const b = sim.latest(p); return !!b && !hit(b) && use(); }
  if (p.skill === 'step') { const i = sim.past(p); return i >= 0 && d.at[i] >= NEVER && use(); }
  if (p.skill === 'jump') return WAYS.some((_, w) => { const i = sim.over(p, w); return i >= 0 && d.at[i] >= NEVER && use(w); });
  if (p.skill === 'popup') return WAYS.some((_, w) => { const i = sim.front(p, w); if (i < 0) return false; s.grid[i] = POP; const safe = !hit(); s.grid[i] = 0; return safe && use(w); });
  return false;
}
/** The skill against somebody. */
function strike(sim: Sim, p: Person, foes: Person[], d: Danger, rng: Rng): boolean {
  const m = p.mind!, { s } = sim, here = cellOf(p.x, p.y);
  if (!ready(p) || p.load || rng.next() > SKILL[m.level].near) return false;
  const use = (aim?: number) => { m.act = 'use'; m.aim = aim; m.path = []; m.wait = 2; return true; };
  const near = foes.filter((q) => !q.hang && hyp(q.x - p.x, q.y - p.y) < 6);
  if (!near.length) return false;
  if (p.skill === 'ghost') return use();
  if (p.skill === 'direct' && s.bubbles.filter((b) => b.by === p.id).length < p.more) return WAYS.some((_, w) => { const far = p.far + DIRECT; return near.some((q) => sim.reach(here, far, w).includes(cellOf(q.x, q.y))) && escape(sim, p, here, SKILL[m.level].spare, far, w) && use(w); });
  if (p.skill === 'popup') return WAYS.some((_, w) => {
    const i = sim.front(p, w);
    if (i < 0) return false;
    // Only when it shuts in somebody who has to get away.
    return near.some((q) => { const at = cellOf(q.x, q.y); if (d.at[at] >= NEVER || !walk(sim, q, d, 0).order.some((c) => d.at[c] >= NEVER)) return false; return !walk(sim, q, d, 0, undefined, i).order.some((c) => d.at[c] >= NEVER); }) && use(w);
  });
  return false;
}
/** Whether there is a safe field in time after a bubble at `c`. */
function escape(sim: Sim, p: Person, c: number, spare: number, far = p.far, only = -1): boolean {
  const d = danger(sim, { cell: c, far, t: FUSE, only });
  const w = walk(sim, p, d, spare + 0.12, c);
  return w.order.some((i) => i !== c && d.at[i] >= NEVER && w.far[i] < FUSE - 0.4);
}
/** Whether somebody could not get away from it any more. */
function trapped(sim: Sim, q: Person, c: number, far: number): boolean {
  const d = danger(sim, { cell: c, far, t: FUSE });
  const w = walk(sim, q, d, 0, undefined, c);
  return !w.order.some((i) => d.at[i] >= NEVER);
}
/** How tight a field is: ways out that are shut. */
const room = (sim: Sim, c: number) => WAYS.reduce((n, [dx, dy]) => n + +sim.blocked((c % COLS) + dx, ((c / COLS) | 0) + dy), 0);
const crowd = (sim: Sim, p: Person, c: number) => sim.s.people.reduce((n, q) => n + +(q !== p && !q.out && cellOf(q.x, q.y) === c), 0);
