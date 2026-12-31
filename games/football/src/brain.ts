// What everybody does who isn't steered by a person: where to stand, whom to pass to, when to shoot,
// and how the keepers keep. It only reads the match and calls the same kicks and tackles the player has.
import { clamp, type Ball } from '../../../shared/engine';
import { BOX, D, GH, GW, HZ, L, RING } from './data';
import type { Player, SetPiece, Sim } from './sim';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const MID = D / 2;

/** Where the formation wants a player right now, moving with the ball. */
function home(sim: Sim, p: Player, ours: boolean): { x: number; y: number } {
  const slot = sim.slots(p.team)[p.slot];
  const b = sim.s.ball;
  const up = clamp(sim.up(p.team, b.x) / L, 0, 1);
  const u = clamp(0.5 + (slot.u - 0.5) * 0.56 + (up - 0.5) * 0.56 + (ours ? 0.03 : -0.06) + sim.mind(p.team), p.role === 'df' ? 0.09 : 0.13, 0.94);
  const v = slot.v * (ours ? 0.88 : 0.64);
  const shift = ((b.y - MID) / MID) * (ours ? 0.12 : 0.3);
  // Left and right are seen looking forward, so they turn round with the direction.
  return { x: sim.px(p.team, u * L), y: MID + clamp(v * sim.s.dir[p.team] + shift, -0.95, 0.95) * MID };
}
const go = (p: Player, x: number, y: number, fast: number) => { p.tx = clamp(x, 0.5, L - 0.5); p.ty = clamp(y, 0.5, D - 0.5); p.go = fast; };

/** Whoever of a team is first at the ball, and second. The one the player steers counts too. */
function chasers(sim: Sim, team: 0 | 1): Player[] {
  const o = sim.owner();
  const goal = { x: sim.own(team), y: MID };
  const cost = (p: Player) => (o ? dist(p, sim.s.ball) + Math.max(0, dist(p, goal) - dist(sim.s.ball, goal)) * 0.7 : sim.reachBall(p).n);
  return sim.side(team).filter((p) => p.role !== 'gk' && p.move !== 'fall').map((p) => ({ p, c: cost(p) })).sort((a, b) => a.c - b.c).map((q) => q.p);
}
/** The same list serves the whole step: asking for it is the dearest thing here. */
const kept = new WeakMap<Sim, { t: number; list: [Player[], Player[]] }>();
function first(sim: Sim, team: 0 | 1): Player[] {
  let k = kept.get(sim);
  if (!k || k.t !== sim.s.t) kept.set(sim, (k = { t: sim.s.t, list: [chasers(sim, 0), chasers(sim, 1)] }));
  return k.list[team];
}

/** Moves a player who doesn't have the ball. */
export function steer(sim: Sim, p: Player): void {
  const s = sim.s;
  const b = s.ball;
  const o = sim.owner();
  if (s.set) {
    const h = s.set.since < 48 ? home(sim, p, s.set.team === p.team) : placeFor(sim, p, s.set);
    // Only a throw or a free kick far out is played without a cut, and there everybody walks.
    if (s.set.since < 48 || s.set.kind === 'throw' || s.set.kind === 'free') go(p, h.x, h.y, 0.55); else p.go = 0;
    if (s.set.team !== p.team && Math.hypot(p.tx - s.set.x, p.ty - s.set.y) < (s.set.kind === 'throw' ? 4 : RING)) p.go = 0;
    return;
  }
  const by = s.players[Math.max(0, s.last)];
  const ours = o ? o.team === p.team : by.team === p.team && s.aimed !== '';
  const h = home(sim, p, ours);
  const list = first(sim, p.team);
  const level = sim.level(p);
  if (!o) {
    if (s.offside.includes(p.id) && ours && p.id !== s.to) { go(p, h.x, h.y, 0.5); return; }
    // The one it is meant for goes to meet it, and the nearest in any case.
    if (p.id === s.to || list[0] === p || (list[1] === p && !ours && sim.reachBall(p).n < 70)) { const r = sim.reachBall(p); go(p, r.x, r.y, 1); return; }
  }
  if (ours) { attack(sim, p, h, o); return; }
  defend(sim, p, h, o, list, level);
}

function attack(sim: Sim, p: Player, h: { x: number; y: number }, o: Player | null): void {
  const s = sim.s;
  const team = p.team;
  const line = sim.line(team);
  let up = sim.up(team, h.x);
  let y = h.y;
  let fast = 0.62;
  const ball = sim.up(team, s.ball.x);
  if (p.run > 0 && p.role !== 'df' && o) { up = line - 0.6 + ((p.id * 7 + Math.floor(s.t / 90)) % 5) * 0.6; fast = 1; }
  else if (p.role !== 'df' && o && s.t % 40 === p.id % 40 && sim.rnd() < (p.role === 'fw' ? 0.3 : 0.12) && ball > L * 0.3) p.run = 90;
  else if (p.role === 'fw' && ball > L * 0.35) up = Math.max(up, line - 4);
  // Crosses want somebody to head them.
  if (ball > L - 24 && Math.abs(s.ball.y - MID) > 12 && p.role === 'fw') { up = Math.max(up, Math.min(line - 0.4, L - 7)); y = MID + (p.slot % 2 ? 4 : -4) + (s.ball.y > MID ? -2 : 2); fast = 0.95; }
  up = Math.min(up, line + (p.run > 0 ? 1.8 : -0.7));
  // The nearest two come close enough for a short pass, out of the shadow of the others.
  if (o && o !== p && p.role !== 'fw' && dist(p, o) < 24) {
    const near = sim.side(team).filter((q) => q !== o && q.role !== 'gk').sort((a, b) => dist(a, o) - dist(b, o)).slice(0, 2);
    if (near.includes(p)) {
      let best = -1e9;
      const cx = sim.px(team, up);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * Math.PI;
        const x = o.x + Math.cos(a) * 11;
        const q = o.y + Math.sin(a) * 11;
        if (x < 3 || x > L - 3 || q < 3 || q > D - 3) continue;
        let open = 12;
        for (const f of sim.side((1 - team) as 0 | 1)) open = Math.min(open, Math.hypot(f.x - x, f.y - q));
        const v = open * 1.4 - Math.hypot(x - cx, q - y) * 0.7 - dist(p, { x, y: q }) * 0.35;
        if (v > best) { best = v; h = { x, y: q }; }
      }
      go(p, sim.px(team, Math.min(sim.up(team, h.x), line - 0.7)), h.y, 0.75);
      return;
    }
  }
  go(p, sim.px(team, up), y, Math.abs(sim.up(team, p.x) - up) > 9 ? Math.max(fast, 0.85) : fast);
}

function defend(sim: Sim, p: Player, h: { x: number; y: number }, o: Player | null, list: Player[], level: number): void {
  const s = sim.s;
  const team = p.team;
  const own = { x: sim.own(team), y: MID };
  const people = s.people.filter((h) => h.team === team);
  const human = people.length > 0;
  const helpers = human ? list.filter((q) => !sim.hand(q.id)) : list;
  if (o && !(s.hands && o.role === 'gk')) {
    const deep = sim.up(team, s.ball.x);
    // Blue's helpers leave the ball to the player, unless called or when it gets dangerous.
    const press = !human || people.some((h) => h.was.shoot) || deep < 26 || people.every((h) => dist(s.players[h.me], s.ball) > 12);
    if (helpers[0] === p && press) {
      const d = dist(p, s.ball);
      // First it gets between the ball and the goal, then it goes in.
      const a = Math.atan2(own.y - s.ball.y, own.x - s.ball.x);
      const stand = d > 6 ? 2.2 : 0.4 + (1 - level) * 1.3;
      go(p, s.ball.x + o.vx * 0.2 + Math.cos(a) * stand, s.ball.y + o.vy * 0.2 + Math.sin(a) * stand, d > 5 ? 1 : 0.92);
      if (d < 1.75 && !p.tackle && sim.rnd() < 0.05 + level * 0.09) sim.tackle(p, o, 0.72 + level * 0.3);
      else if (d < 3 && d > 1.8 && !p.tackle && sim.rnd() < 0.0035 && !sim.inBox(team, p.x, p.y)) sim.slide(p, Math.atan2(s.ball.y + o.vy * 0.15 - p.y, s.ball.x + o.vx * 0.15 - p.x));
      return;
    }
    if (helpers[press ? 1 : 0] === p) { const a = Math.atan2(own.y - o.y, own.x - o.x); go(p, o.x + Math.cos(a) * 6.5, o.y + Math.sin(a) * 6.5, 0.9); return; }
  }
  // The others stay with whoever comes into their part of the pitch, on the side of their own goal.
  let mark: Player | null = null;
  let near = p.role === 'df' ? 13 : p.role === 'mf' ? 10 : 0;
  for (const q of sim.side((1 - team) as 0 | 1)) {
    if (q === o || q.role === 'gk') continue;
    const d = Math.hypot(q.x - h.x, q.y - h.y) + (sim.up(team, q.x) > sim.up(team, h.x) + 6 ? 5 : 0);
    if (d < near && !sim.side(team).some((m) => m !== p && m.role === p.role && dist(m, q) + 1.5 < dist(p, q))) [near, mark] = [d, q];
  }
  if (mark) {
    const a = Math.atan2(own.y - mark.y, own.x - mark.x);
    const k = sim.up(team, s.ball.x) < L * 0.45 ? 0.75 : 0.45;
    const x = mark.x + Math.cos(a) * 2.2;
    const y = mark.y + Math.sin(a) * 2.2;
    go(p, h.x + (x - h.x) * k, h.y + (y - h.y) * k, 0.85);
    return;
  }
  go(p, h.x, h.y, Math.hypot(h.x - p.x, h.y - p.y) > 8 ? 0.9 : 0.6);
}

// ---- with the ball -------------------------------------------------------------------------------------------
/** How long the other team would be late at a pass along the ground, in seconds. Below 0 they get it. */
function safety(sim: Sim, p: Player, x: number, y: number, speed = 25): number {
  const b = sim.s.ball;
  const d = Math.hypot(x - b.x, y - b.y);
  let least = 2;
  for (const f of sim.side((1 - p.team) as 0 | 1)) {
    if (f.move === 'fall') continue;
    const t = clamp(((f.x - b.x) * (x - b.x) + (f.y - b.y) * (y - b.y)) / (d * d || 1), 0.08, 1);
    const gap = Math.max(0, Math.hypot(b.x + (x - b.x) * t - f.x, b.y + (y - b.y) * t - f.y) - 1.4) / 12;
    least = Math.min(least, gap - (d * t) / speed);
  }
  return least;
}
function shotWorth(sim: Sim, p: Player): number {
  const gx = sim.goalX(p.team);
  const d = Math.hypot(gx - p.x, MID - p.y);
  if (d > 34) return -1;
  const wide = Math.abs(Math.atan2(MID + GW - p.y, Math.abs(gx - p.x)) - Math.atan2(MID - GW - p.y, Math.abs(gx - p.x)));
  let shut = 0;
  for (const f of sim.side((1 - p.team) as 0 | 1)) if (f.role !== 'gk' && dist(f, p) < d) { const t = ((f.x - p.x) * (gx - p.x) + (f.y - p.y) * (MID - p.y)) / (d * d); if (t > 0 && t < 1 && Math.hypot(p.x + (gx - p.x) * t - f.x, p.y + (MID - p.y) * t - f.y) < 1.5) shut += 0.22; }
  return wide * 1.5 + (sim.skill(p).shot - 0.5) * 0.3 - shut - Math.max(0, d - 20) * 0.02;
}
function aimShot(sim: Sim, p: Player): void {
  const k = sim.keeper((1 - p.team) as 0 | 1);
  const level = sim.level(p);
  const far = (k.y > MID ? -1 : 1) * (sim.rnd() < 0.22 ? -1 : 1);
  const head = sim.s.ball.z > 1.9;
  const y = MID + far * (GW - 1.9 + sim.rnd() * 0.9 * level);
  sim.shoot(p, y, head ? 1.3 : 0.7 + sim.rnd() * (1.2 + level * 1.5), 0.35 + sim.rnd() * 0.5, Math.abs(p.y - MID) > 7 ? -Math.sign(sim.goalX(p.team) - p.x) * far * 0.2 : 0, 1.9 - level * 0.6);
}

/** Decides for whoever has the ball. `once` is for a ball in the air that has to be played at the first touch. */
export function act(sim: Sim, p: Player, once = false): void {
  const s = sim.s;
  const level = sim.level(p);
  const set = s.set?.kind;
  const up = sim.up(p.team, p.x);
  const foe = sim.foe(p);
  const dir = s.dir[p.team];
  if (set === 'penalty') { const side = sim.rnd() < 0.5 ? -1 : 1; sim.shoot(p, MID + side * (GW - 1.1 - sim.rnd() * 1.6), 0.6 + sim.rnd() * 2, 0.6, 0, 1); return; }
  const mates = sim.side(p.team).filter((m) => m !== p);
  if (set === 'corner') { const box = mates.filter((m) => sim.inBox((1 - p.team) as 0 | 1, m.x, m.y)); const m = box[Math.floor(sim.rnd() * box.length)] || mates[1]; const to = -Math.sign(p.y - MID) * dir * 0.25; sim.loft(p, m.x + dir * 1, m.y - Math.sign(p.y - MID) * 0.5, m.id, 2.8, 0.75 + dist(p, m) / 46, -to); return; }
  if (set === 'free' && Math.hypot(sim.goalX(p.team) - p.x, MID - p.y) < 33) { const side = p.y > MID ? 1 : -1; sim.shoot(p, MID + (sim.rnd() < 0.6 ? side : -side) * (GW - 1.2), 2.4 + sim.rnd() * 1.1, 0.45, side * dir * 0.4, 1.1); return; }
  if (set === 'throw') { const m = mates.filter((q) => q.role !== 'gk' && dist(p, q) < 26 && dist(p, q) > 3).sort((a, b) => sim.foe(b).d - dist(p, b) * 0.2 - (sim.foe(a).d - dist(p, a) * 0.2))[0] || mates[1]; sim.loft(p, m.x + m.vx * 0.4, m.y + m.vy * 0.4, m.id, 1.2, 0.45 + dist(p, m) / 32); return; }

  // ---- shoot?
  const worth = shotWorth(sim, p);
  if (up > L - 36 && worth > (once ? 0.32 : 0.49) - (up > L - 12 ? 0.12 : 0) + (1 - level) * 0.12 + sim.err() * 0.12) { aimShot(sim, p); return; }

  // ---- pass?
  const hands = p.role === 'gk' && s.hands;
  if (hands && p.had < 60) { p.go = 0; p.think = 20; return; }
  const line = sim.line(p.team);
  let best: { m: Player; v: number; how: 'feed' | 'thread' | 'cross' } | null = null;
  for (const m of mates) {
    const d = dist(p, m);
    if (d < 4.5 || d > 48 || (m.role === 'gk' && (up > 34 || set))) continue;
    const mu = sim.up(p.team, m.x);
    if (mu > line + 0.3 && set !== 'goalkick' && sim.rnd() < 0.42 + level * 0.3) continue;
    const gain = clamp((mu - up) / 30, -0.7, 0.8);
    const open = Math.min(sim.foe(m).d, 9) / 9;
    const wide = Math.abs(m.y - MID) / MID;
    const base = gain * 0.62 + open * 0.42 + (mu > L * 0.68 ? 0.12 + (1 - wide) * 0.25 : 0) - (m.role === 'gk' ? 0.45 : 0) - (m.id === s.touched ? 0 : 0) + sim.err() * 0.16 * (1.3 - level);
    if (d < 32) {
      const safe = safety(sim, p, m.x + m.vx * 0.3, m.y + m.vy * 0.3);
      if (safe > -0.12) { const v = base + clamp(safe, -0.2, 0.4) * 1.3 - d * 0.004; if (!best || v > best.v) best = { m, v, how: 'feed' }; }
      if (m.run > 20 && mu > up - 4 && mu > L * 0.4 && L - mu > 9) {
        const safer = safety(sim, p, m.x + dir * 8, m.y, 22);
        const v = base + 0.42 + clamp(safer, -0.4, 0.5) * 0.9;
        if (safer > -0.25 && (!best || v > best.v)) best = { m, v, how: 'thread' };
      }
    }
    const cross = up > L - 26 && Math.abs(p.y - MID) > 11 && mu > L - 17 && wide < 0.5;
    if (d > 15) { const v = base + (cross ? 0.42 : -0.55 - Math.max(0, d - 26) * 0.012) - Math.max(0, 0.45 - open) * 0.8; if (!best || v > best.v) best = { m, v, how: 'cross' }; }
  }
  const pressed = foe.d < 3.4 && Math.cos(Math.atan2(foe.p.y - p.y, foe.p.x - p.x) - (dir > 0 ? 0 : Math.PI)) > -0.4;
  // Room ahead is worth keeping the ball for.
  const lane = laneFor(sim, p);
  const keep = set || hands || once ? -9 : 0.5 + lane.v * 0.5 - (pressed ? 0.4 : 0) - Math.min(0.35, p.had / 420) - (p.role === 'df' || p.role === 'gk' ? 0.22 : 0);
  if (best && best.v > keep) {
    if (best.how === 'feed') sim.feed(p, best.m); else if (best.how === 'thread') sim.thread(p, best.m); else sim.cross(p, best.m);
    return;
  }
  // ---- get rid of it?
  if (once || hands || set || (up < 22 && foe.d < 2.6 && sim.rnd() < 0.5) || p.role === 'gk') {
    if (once && up > L * 0.5) { const m = mates.sort((a, b) => dist(a, p) - dist(b, p))[0]; sim.loft(p, m.x, m.y, m.id, 0.6, 0.5 + dist(p, m) / 30); return; }
    const y = clamp(p.y + (p.y > MID ? 1 : -1) * 8 + sim.err() * 14, 5, D - 5);
    sim.kick(p, { vx: dir * (22 + sim.rnd() * 6), vy: (y - p.y) * 0.8, vz: 13 }, 'clear');
    return;
  }
  // ---- run with it
  go(p, p.x + Math.cos(lane.a) * 8, p.y + Math.sin(lane.a) * 8, foe.d < 7 || lane.v > 0.7 ? 1 : 0.75);
}
/** The best way to run with the ball, and how good it is from about -1 to 1. */
function laneFor(sim: Sim, p: Player): { a: number; v: number } {
  const goal = Math.atan2(MID - p.y, sim.goalX(p.team) - p.x);
  const ahead = sim.s.dir[p.team] > 0 ? 0 : Math.PI;
  const near = sim.up(p.team, p.x) > L * 0.66;
  let best = { a: goal, v: -9 };
  for (let i = -4; i <= 4; i++) {
    const a = (near ? goal : ahead) + i * 0.38;
    const x = p.x + Math.cos(a) * 7;
    const y = p.y + Math.sin(a) * 7;
    let v = 0.75 - Math.abs(i) * 0.12;
    if (y < 2.5 || y > D - 2.5 || x < 1.5 || x > L - 1.5) v -= 1;
    for (const f of sim.side((1 - p.team) as 0 | 1)) { const d = Math.min(Math.hypot(f.x - x, f.y - y), Math.hypot(f.x - (p.x + x) / 2, f.y - (p.y + y) / 2)); if (d < 5) v -= (5 - d) * 0.2; }
    if (v > best.v) best = { a, v };
  }
  return best;
}

// ---- keepers ------------------------------------------------------------------------------------------------
export function guard(sim: Sim, p: Player): void {
  const s = sim.s;
  const b = s.ball;
  const o = sim.owner();
  const gx = sim.own(p.team);
  const dir = s.dir[p.team];
  if (o === p) return;
  const level = sim.level(p);
  // ---- a ball that is on its way in
  const coming = !o && b.vx * dir < -9;
  if (coming) {
    const at = crossing(sim, gx + dir * Math.min(2.2, Math.max(0.6, sim.up(p.team, p.x))));
    if (at && Math.abs(at.y - MID) < GW + 1.6 && at.z < GH + 1) {
      // It takes a moment to see where a shot goes, and the guess is never perfect.
      const seen = s.t - p.think;
      if (p.tried !== -2 - s.kicks) { p.tried = -2 - s.kicks; p.think = s.t; const f = 1.5 - level * 0.8 - sim.skill(p).duel * 0.3; p.mx = sim.err() * f; p.mz = sim.err() * f * 0.5; }
      if (seen < 19 - level * 8) { p.go = 0; return; }
      const y = at.y + p.mx * clamp(at.n / 40, 0.15, 1);
      const away = y - p.y;
      const left = at.n / HZ;
      if (Math.abs(away) > 1.35 && Math.abs(away) / left > sim.top(p) * 0.62 && at.n < 34) {
        p.move = 'dive';
        p.since = 0;
        p.my = away;
        p.mz = at.z;
        const v = clamp(Math.abs(away) / Math.max(0.12, left), 6, 11.5 + level * 2.5);
        p.vy = Math.sign(away) * v;
        p.vx = 0;
        p.vz = clamp(at.z * 2.2, 1.5, 7.5);
        p.z = 0.01;
        return;
      }
      if (at.z > 2.6 && at.n < 12 && p.z === 0) { p.vz = 6; p.z = 0.01; }
      p.tx = gx + dir * 1.2;
      p.ty = clamp(y, MID - GW, MID + GW);
      p.go = 1;
      return;
    }
  }
  if (p.tried < -1) { p.tried = -1; p.think = 10; }
  // ---- come out for it?
  const mine = sim.reachBall(p);
  const theirs = o ? 0 : Math.min(...sim.side((1 - p.team) as 0 | 1).map((f) => sim.reachBall(f).n));
  if (!o && sim.inBox(p.team, mine.x, mine.y) && mine.n < theirs - 4 && !(sim.s.players[Math.max(0, s.last)].team === p.team && s.to >= 0)) { p.tx = mine.x; p.ty = mine.y; p.go = 1; return; }
  if (o && o.team !== p.team && sim.up(p.team, o.x) < 17 && Math.abs(o.y - MID) < 13) {
    const cover = sim.side(p.team).some((q) => q !== p && sim.up(p.team, q.x) < sim.up(p.team, o.x) - 0.5 && Math.abs(q.y - o.y) < 5);
    if (!cover || dist(p, b) < 3.5) {
      p.tx = b.x; p.ty = b.y; p.go = 0.9;
      // At the feet of the attacker it goes down for the ball.
      if (dist(p, b) < 1.9 && !p.tackle) { p.tackle = 40; if (sim.rnd() < 0.42 + level * 0.22) { o.wait = 40; s.last = p.id; s.aimed = ''; s.offside = []; sim.take(p, sim.inBox(p.team, p.x, p.y)); p.think = 60; sim.events.push({ e: 'save', id: p.id }); } }
      return;
    }
  }
  // ---- else stand between the ball and the middle of the goal, further out when the ball is far
  const up = sim.up(p.team, b.x);
  const out = clamp(1 + up * 0.12, 1.2, 9) * (up < 24 ? 0.55 : 1);
  const a = Math.atan2(b.y - MID, Math.max(3, up));
  p.tx = gx + dir * out;
  p.ty = clamp(MID + Math.sin(a) * out * 0.9 + (b.y - MID) * 0.05, MID - GW + 0.6, MID + GW - 0.6);
  p.go = Math.hypot(p.tx - p.x, p.ty - p.y) > 0.3 ? 0.62 : 0;
}
/** Where and when the ball comes to a line across the pitch. */
function crossing(sim: Sim, x: number): { y: number; z: number; n: number } | null {
  let a: Ball = sim.s.ball;
  for (let i = 0; i < sim.path.length && i < 28; i++) {
    const b = sim.path[i];
    if ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x) { const f = (x - a.x) / (b.x - a.x); return { y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, n: (i + f) * 4 }; }
    a = b;
  }
  return null;
}

// ---- set pieces -----------------------------------------------------------------------------------------------
/** Where a player stands for a set piece. */
export function placeFor(sim: Sim, p: Player, q: SetPiece): { x: number; y: number } {
  const ours = p.team === q.team;
  const team = p.team;
  const h = home(sim, p, ours);
  const i = p.slot;
  const at = (up: number, y: number) => ({ x: sim.px(q.team, up), y: MID + y });
  if (p.role === 'gk' && q.taker !== p.id) return q.kind === 'penalty' && !ours ? { x: sim.own(team), y: MID } : { x: sim.px(team, ours ? 6 : 1.2), y: MID };
  if (q.kind === 'kickoff') {
    const slot = sim.slots(team)[i];
    const up = Math.min(slot.u * 0.6 * L + 2, L / 2 - 1.2);
    const x = sim.px(team, up);
    let y = MID + slot.v * sim.s.dir[team] * MID * 0.85;
    if (ours && p.role !== 'df' && Math.abs(slot.v) < 0.35 && slot.u > 0.45) y += slot.v <= 0 ? -5 : 5;
    return { x, y };
  }
  if (q.kind === 'corner') {
    const s = Math.sign(q.y - MID);
    if (ours) return [at(0, 0), at(L * 0.55, -9), at(L - 12, -4), at(L - 11, 5), at(L * 0.55, 9), at(L - 20, 8), at(L - 22, -7), at(L - 15, s * 14), at(L - 6.5, -7 * s), at(L - 8, 0.5), at(L - 5, 5.5 * s)][i];
    return [at(0, 0), at(L - 3.5, -s * 5.5), at(L - 9.5, -3), at(L - 8.5, 5.5), at(L - 1, s * 4.6), at(L - 11.5, 1.5), at(L - 16, 3), at(L - 5, 1.5), at(L - 14, -7), at(L - 32, 0), at(L - 12, s * 11)][i];
  }
  if (q.kind === 'penalty') return ours || i > 6 ? at(L - BOX.deep - 2.5 - (i % 3) * 1.6, (i - 6) * 4) : at(L - BOX.deep - 1.4, (i - 3.5) * 5);
  if (q.kind === 'goalkick') return ours ? h : { x: sim.px(q.team, Math.max(BOX.deep + 3, sim.up(q.team, h.x))), y: h.y };
  if (q.kind === 'free' && sim.up(q.team, q.x) > L - 36) {
    const a = Math.atan2(MID - q.y, sim.goalX(q.team) - q.x);
    const wall = Math.hypot(sim.goalX(q.team) - q.x, MID - q.y) < 34 ? 4 : 0;
    if (!ours) {
      const w = i - 5;
      if (w >= 0 && w < wall) { const o = (w - (wall - 1) / 2) * 1.5; return { x: q.x + Math.cos(a) * (RING + 0.4) - Math.sin(a) * o, y: q.y + Math.sin(a) * (RING + 0.4) + Math.cos(a) * o }; }
      return i < 5 ? at(Math.max(L - 13, sim.up(q.team, q.x) + 3), (i - 2.5) * 6) : at(L - 26, (i - 9) * 9);
    }
    return i < 5 && i !== 2 ? at(L * 0.52, (i - 2.5) * 9) : at(Math.max(L - 14, sim.up(q.team, q.x) + 1), (i - 7) * 4.5);
  }
  return h;
}
