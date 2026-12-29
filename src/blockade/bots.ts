// The computer's captains. They know what their team sees and nothing else, and act through an
// `Order` like the player.
import { glide, type Fly, type Squad } from './air';
import { CLOSE, DROP, EDGE, FULL, GUARD, HULL, HZ, KM, LEVELS, PLANES, SQUAD, TORP_SEEN, WING, type Ammo, type Plane } from './data';
import { idle, wrap, type Order, type Ship, type Sim } from './sim';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** How far from the foe each likes to be, as a share of what its guns reach. */
const LIKES = { dd: 0.62, ca: 0.62, bb: 0.52, cv: 1 };

export class Mind {
  /** Which group it sails with, for those who do not know of us yet. */
  group = -1;
  awake = true;
  foe = -1;
  /** When it was hit last. */
  hurt = -9999;
  goal: [number, number];
  way: [number, number];
  order = idle();
  /** How far off it aims just now: along and across. */
  off = [0, 0];
  salvos = 0;
  next = 0;
  waited = 0;
  side: 1 | -1;
  round = 0;
  back = 0;
  /** Which way to turn because of torpedoes. */
  dodge: number | null = null;
  /** How far beside its way it steers because of a shore. */
  safe: number | null = null;
  still = 0;
  /** A carrier's planes: whom they go for, from where, and whether they are on their way in. */
  prey = -1; from: [number, number] = [0, 0]; inbound = false; err = [0, 0]; again = 0;
  constructor(sim: Sim, s: Ship) {
    this.side = sim.rng.next() < 0.5 ? 1 : -1;
    this.goal = this.way = [s.x, s.z];
    this.next = Math.floor(sim.rng.next() * 25);
    // The many do not know of the few at first.
    if (sim.few && s.team === 1) this.awake = false;
    this.order.bell = FULL;
  }
}

export function think(sim: Sim, s: Ship, m: Mind): Order {
  const o = m.order, lv = LEVELS[sim.few && !s.team ? Math.max(1, sim.set.level) : sim.set.level];
  o.fire = 0; o.torp = null; o.control = false; o.use = [false, false]; o.fly = null;
  if (m.next-- <= 0) { m.next = 20; plan(sim, s, m, lv); }
  steer(sim, s, m, lv);
  if (s.kind === 'cv') o.fly = lead(sim, s, m, lv);
  shoot(sim, s, m, lv);
  care(sim, s, m, o);
  return o;
}

function plan(sim: Sim, s: Ship, m: Mind, lv: (typeof LEVELS)[number]): void {
  const { rng } = sim, h = HULL[s.kind], g = h.guns;
  const foes = sim.ships.filter((f) => f.alive && f.team !== s.team && f.seen > 0);
  if (!m.awake) {
    const near = foes.length > 0 && foes.some((f) => Math.hypot(f.x - s.x, f.z - s.z) < sim.range(s) * 1.05);
    if (near || sim.tick - m.hurt < HZ * 4) for (const [id, n] of sim.minds) if (sim.ships[id].team === s.team && n.group === m.group && !n.awake) { n.awake = true; n.waited = 0; }
  }
  // Whom to shoot at: near, weak, and of the kind it is good against. It does not change its mind for little.
  let best = -Infinity, foe: Ship | null = null;
  for (const f of foes) {
    const d = Math.hypot(f.x - s.x, f.z - s.z);
    if (d > sim.range(s) * 1.25) continue;
    const v = (d > sim.range(s) ? -1 : 0) - d / g.range + (1 - f.hp / f.max) * 0.5 + (f.id === m.foe ? 0.35 : 0) + (s.kind === 'dd' && f.kind === 'dd' ? 0.35 : 0) + (s.kind === 'ca' && f.kind === 'dd' ? 0.3 : 0) + (s.kind === 'bb' && f.kind === 'ca' ? 0.25 : 0) - (s.kind === 'bb' && f.kind === 'dd' && d > 5 * KM ? 0.3 : 0) + (f.kind === 'cv' ? 0.3 : 0);
    if (v > best) { best = v; foe = f; }
  }
  if ((foe?.id ?? -1) !== m.foe) { m.foe = foe?.id ?? -1; m.salvos = 0; m.waited = lv.react * HZ * (0.7 + rng.next() * 0.6); m.off = [rng.range(-1, 1), rng.range(-1, 1)]; }

  if (s.kind === 'cv') { keep(sim, s, m, foes); return; }
  // Where to go.
  const near = foes.reduce<Ship | null>((a, f) => (!a || Math.hypot(f.x - s.x, f.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z) ? f : a), null);
  const late = sim.left < 420 ? 0.8 : 1, ring = sim.ring;
  if (!m.awake) {
    // Once around its own corner of the sea.
    if (Math.hypot(m.goal[0] - s.x, m.goal[1] - s.z) < 60 || !m.round) { m.round++; const a = m.group * 2.1 + m.round * 1.9, n = sim.few!.them.length, x = n > 1 ? (m.group / (n - 1) - 0.5) * 760 : 0; m.goal = spot(sim, x + Math.cos(a) * 120, -230 + Math.sin(a) * 150); }
  } else if (near) {
    const d = Math.hypot(near.x - s.x, near.z - s.z), weak = s.hp / s.max < 0.35 && !sim.few, crowd = foes.filter((f) => Math.hypot(f.x - s.x, f.z - s.z) < sim.range(f)).length, mates = sim.alive(s.team).filter((f) => Math.hypot(f.x - s.x, f.z - s.z) < 350).length;
    let like = g.range * LIKES[s.kind] * late * (weak ? 1.35 : 1) * (crowd > mates + 1 ? 1.2 : 1) / lv.bold;
    // A destroyer stays where it sees and is not seen, and goes in when its torpedoes are ready.
    if (s.kind === 'dd') { const ready = s.tubes.some((t) => t < HZ * 6); like = ready && near.kind !== 'dd' && !weak ? HULL.dd.tubes!.range * 0.66 : h.seen * 1.12; if (s.seen > 0 && sim.tick - m.hurt < HZ * 5) like *= 1.35; }
    const a = Math.atan2(s.x - near.x, s.z - near.z), turn = m.side * (d > like * 1.25 ? 0.3 : d < like * 0.75 ? 0.45 : 0.6), r = clamp(like, d * 0.5, d + 150);
    m.goal = spot(sim, near.x + Math.sin(a + turn) * r, near.z + Math.cos(a + turn) * r);
    if (rng.next() < 0.012) m.side = -m.side as 1 | -1;
  } else if (Math.hypot(m.goal[0] - s.x, m.goal[1] - s.z) < 70 || sim.tick < 40 || rng.next() < 0.02) {
    // Nobody in sight: ahead, each in its own lane, later to where the last ones must be.
    const k = s.team ? -1 : 1, t = sim.tick / HZ;
    if (t < 75) m.goal = spot(sim, s.x * 0.85 + rng.range(-40, 40), k * (s.kind === 'dd' ? 20 : s.kind === 'ca' ? 130 : 210) * (1 - t / 150));
    else {
      const rest = sim.alive(s.team === 0 ? 1 : 0), f = rest[rng.int(rest.length)];
      m.goal = f && rng.next() < 0.6 ? spot(sim, f.x + rng.range(-170, 170), f.z + rng.range(-170, 170)) : spot(sim, rng.range(-380, 380), rng.range(-380, 380));
    }
  }
  if (ring < 900 && Math.hypot(...m.goal) > ring * 0.8) { const k = (ring * 0.7) / Math.hypot(...m.goal); m.goal = spot(sim, m.goal[0] * k, m.goal[1] * k); }
  m.way = sim.ways.next(s.x, s.z, ...m.goal);
}
/** A place one can sail to. */
function spot(sim: Sim, x: number, z: number): [number, number] {
  const lim = EDGE - 50;
  x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
  for (let i = 0; i < 24 && !sim.ways.open(x, z); i++) { x += Math.cos(i * 2.4) * (12 + i * 5); z += Math.sin(i * 2.4) * (12 + i * 5); }
  return [clamp(x, -lim, lim), clamp(z, -lim, lim)];
}

function steer(sim: Sim, s: Ship, m: Mind, lv: (typeof LEVELS)[number]): void {
  const o = m.order, h = HULL[s.kind];
  let want = Math.atan2(m.way[0] - s.x, -(m.way[1] - s.z)), bell = FULL;
  // Out of the way of torpedoes: along them, whichever end is nearer.
  if ((sim.tick + s.id) % 4 === 0 || m.dodge !== null) {
    let near = TORP_SEEN * 1.15, yaw: number | null = null;
    if (((s.id * 7) % 10) / 10 < lv.dodge) for (const t of sim.torps) {
      if (t.team === s.team || !t.seen) continue;
      const dx = s.x - t.x, dz = s.z - t.z, d = Math.hypot(dx, dz), ahead = dx * Math.sin(t.yaw) - dz * Math.cos(t.yaw), off = Math.abs(dx * Math.cos(t.yaw) + dz * Math.sin(t.yaw));
      if (d < near && ahead > 0 && off < h.long + 14) { near = d; yaw = t.yaw; }
    }
    m.dodge = yaw === null ? null : Math.abs(wrap(yaw - s.yaw)) < Math.PI / 2 ? yaw : yaw + Math.PI;
  }
  if (m.dodge !== null) want = m.dodge;
  else {
    // Towards planes that come: then their torpedoes pass along the sides and bombs meet the narrow way.
    if (((s.id * 3) % 10) / 10 < lv.dodge) for (const q of sim.air.squads) if (q.team !== s.team && q.seen && !q.home) {
      const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz);
      if (d < 130 && Math.abs(wrap(Math.atan2(-dx, dz) - q.yaw)) < 0.5) { want = Math.atan2(dx, -dz); if (Math.abs(wrap(want - s.yaw)) > 1.9) want += Math.PI; break; }
    }
    // Not into one's own.
    for (const f of sim.ships) {
      if (f === s || !f.alive) continue;
      const dx = f.x - s.x, dz = f.z - s.z, d = Math.hypot(dx, dz), room = (h.long + HULL[f.kind].long) * 0.9 + 6;
      if (d > room) continue;
      const rel = wrap(Math.atan2(dx, -dz) - s.yaw);
      if (Math.abs(rel) < 1.5) { want = s.yaw - (Math.sign(rel) || 1) * 0.9; if (s.id > f.id && d < room * 0.6 && Math.abs(rel) < 0.7) bell = 2; }
    }
    // A little to and fro under fire, so that shells miss.
    if (s.seen > 0 && m.foe >= 0) want += Math.sin(sim.tick / (HZ * (s.kind === 'dd' ? 2.6 : 5)) + s.id) * (s.kind === 'dd' ? 0.55 : 0.3) * lv.dodge;
  }
  if (Math.hypot(m.goal[0] - s.x, m.goal[1] - s.z) < 40 && m.foe >= 0) bell = Math.min(bell, 3);
  sail(sim, s, m, want, bell);
}
/** Steers for a direction without running aground. For the player's autopilot too. */
export function sail(sim: Sim, s: Ship, m: Mind, want: number, bell: number): void {
  const o = m.order, h = HULL[s.kind];
  // Stuck: astern for a while.
  if (m.back > 0) { m.back--; o.bell = 0; o.helm = -Math.sign(wrap(want - s.yaw)); if (m.back % 30 === 0 && room(sim, s, s.yaw) > 0.7) m.back = 0; return; }
  // Of all ways ahead the one that has water under it for longest and leads least astray.
  if ((sim.tick + s.id) % 5 === 0 || m.safe === null) {
    let best = -Infinity;
    for (const a of ASIDE) { const v = room(sim, s, want + a) - Math.abs(a) * 0.22 - Math.abs(wrap(want + a - s.yaw)) * 0.08 - Math.abs(a - (m.safe ?? 0)) * 0.03; if (v > best) { best = v; m.safe = a; } }
  }
  want += m.safe!;
  const diff = wrap(want - s.yaw - s.turning * h.helm * 0.7);
  o.helm = clamp(diff * 2.2, -1, 1);
  o.bell = bell;
  // The shore is close ahead: slower, and astern if it cannot get round any more.
  const ahead = room(sim, s, s.yaw);
  if (ahead < 0.5) o.bell = Math.min(o.bell, 3);
  m.still = ahead < 0.2 && Math.abs(s.speed) < 1.2 ? m.still + 1 : 0;
  if (m.still > HZ * 2) { m.still = 0; m.back = HZ * (6 + h.gather * 0.4); }
}
const ASIDE = [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.15, -1.15, 1.6, -1.6, 2.2, -2.2];
/** How far there is deep water that way, as a share of what it takes to turn round. */
function room(sim: Sim, s: Ship, yaw: number): number {
  const n = Math.sin(yaw), c = -Math.cos(yaw), h = HULL[s.kind], lim = EDGE - 14, from = h.long * 0.5, all = h.circle * 1.3 + h.helm * 3;
  for (let d = 0; d < all; d += 9) { const x = s.x + n * (from + d), z = s.z + c * (from + d); if (Math.abs(x) > lim || Math.abs(z) > lim || sim.chart.height(x, z, false) > -3) return d / all; }
  return 1;
}

/** How high to aim: high explosive at what stands on the deck, armour piercing at the waterline. */
export const mark = (f: Ship, ammo: Ammo): number => (ammo === 'he' ? HULL[f.kind].deck + 0.9 : 0.7);

function shoot(sim: Sim, s: Ship, m: Mind, lv: (typeof LEVELS)[number]): void {
  const o = m.order, g = HULL[s.kind].guns, f = m.foe >= 0 ? sim.ships[m.foe] : null;
  if (!f || !f.alive || f.seen <= 0) return;
  const d = Math.hypot(f.x - s.x, f.z - s.z), to = sim.lead(s, f, g.speed), far = Math.hypot(to.x - s.x, to.z - s.z), yaw = Math.atan2(to.x - s.x, -(to.z - s.z));
  // Each salvo that fell beside it makes the next one better.
  const k = lv.off * (1 / (1 + m.salvos * 0.35)) * far, n = Math.sin(yaw), c = -Math.cos(yaw);
  o.aim = { x: to.x + n * m.off[0] * k * 1.2 - c * m.off[1] * k, z: to.z + c * m.off[0] * k * 1.2 + n * m.off[1] * k, y: 0.6 };
  o.ammo = pick(s, f, yaw, d);
  o.aim.y = mark(f, o.ammo);
  if (m.waited > 0) { m.waited--; return; }
  // Hidden destroyers do not give themselves away for a shot at somebody big.
  const sneak = s.kind === 'dd' && !s.seen && f.kind !== 'dd' && d < g.range * 1.1 && s.tubes.some((t) => t < HZ * 8) && sim.tick - m.hurt > HZ * 10 && !sim.few;
  if (far < sim.range(s) && !sneak && (sim.chart.clear(s.x, s.z, f.x, f.z, 3 + (far / 100) ** 2 * 0.8))) {
    const ready = s.turrets.filter((t, i) => t.load <= 0 && !t.out && Math.abs(sim.off(s, i, yaw) ?? 9) < 0.035).length, soon = s.turrets.filter((t, i) => t.load < HZ * 2 && !t.out && Math.abs(sim.off(s, i, yaw) ?? 9) < 0.3).length;
    if (ready && ready >= soon) { o.fire = 2; m.salvos++; m.off = [sim.rng.range(-1, 1), sim.rng.range(-1, 1)]; }
  }
  const t = HULL[s.kind].tubes;
  if (!t || (sim.tick + s.id) % 20) return;
  const at = sim.lead(s, f, t.speed), way = Math.hypot(at.x - s.x, at.z - s.z), aim = Math.atan2(at.x - s.x, -(at.z - s.z)) + sim.rng.range(-1, 1) * lv.off * 1.4;
  if (way > t.range * (s.kind === 'dd' ? 0.9 : 0.75) || !sim.chart.clear(s.x, s.z, at.x, at.z, 0)) return;
  // Not through one's own.
  if (sim.ships.some((q) => q !== s && q.alive && q.team === s.team && Math.hypot(q.x - s.x, q.z - s.z) < way && Math.abs(wrap(Math.atan2(q.x - s.x, -(q.z - s.z)) - aim)) < 0.12)) return;
  if (s.tubes.some((_, i) => sim.tube(s, i, aim))) o.torp = { yaw: aim, wide: way > t.range * 0.45 };
}
function pick(s: Ship, f: Ship, yaw: number, d: number): Ammo {
  if (f.kind === 'dd') return 'he';
  const square = Math.abs(Math.sin(wrap(yaw - f.yaw)));
  // Changing takes half a reload, so it takes some reason.
  const need = s.ammo === 'ap' ? 0.5 : 0.7;
  if (s.kind === 'bb') return square > need - 0.15 ? 'ap' : 'he';
  return f.kind === 'ca' && square > need && d < HULL[s.kind].guns.range * (s.kind === 'ca' ? 0.8 : 0) ? 'ap' : 'he';
}

function care(sim: Sim, s: Ship, m: Mind, o: Order): void {
  if ((sim.tick + s.id * 3) % 15) return;
  if (!s.control && (s.fires.length >= 2 || s.floods.length || (s.fires.length && s.hp / s.max < 0.3) || s.rudderOut > HZ * 6)) o.control = true;
  HULL[s.kind].skills.forEach(([k], i) => {
    const c = s.skills[i];
    if (!c.left || c.on || c.wait) return;
    if (k === 'guard') o.use[i] = sim.air.squads.some((q) => q.team !== s.team && q.seen && !q.home && sim.alive(s.team).some((f) => Math.hypot(q.x - f.x, q.z - f.z) < 170 && Math.hypot(f.x - s.x, f.z - s.z) < GUARD.radius));
    if (k === 'heal') o.use[i] = s.hp / s.max < 0.78 && (s.hp / s.max < 0.5 || !s.fires.length);
    if (k === 'smoke') o.use[i] = s.seen > 0 && sim.tick - m.hurt < HZ * 2 && s.hp / s.max < 0.75;
    if (k === 'boost') o.use[i] = s.seen > 0 || (m.foe >= 0 && s.tubes.some((t) => !t));
    if (k === 'radar') o.use[i] = sim.ships.some((f) => f.alive && f.team !== s.team && !f.seen && f.kind === 'dd' && Math.hypot(f.x - s.x, f.z - s.z) < 8.5 * KM && Math.hypot(f.x - s.x, f.z - s.z) > CLOSE && sim.torps.some((t) => t.by === f.id && t.seen));
    if (k === 'spotter') o.use[i] = m.foe < 0 ? false : Math.hypot(sim.ships[m.foe].x - s.x, sim.ships[m.foe].z - s.z) > HULL.bb.guns.range;
  });
}

// ---- carriers ------------------------------------------------------------------------------------------
/** A carrier stays behind the others, away from any foe, and near enough for its planes. */
function keep(sim: Sim, s: Ship, m: Mind, foes: Ship[]): void {
  const near = foes.reduce<Ship | null>((a, f) => (!a || Math.hypot(f.x - s.x, f.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z) ? f : a), null), ours = sim.alive(s.team).filter((f) => f !== s), k = s.team ? -1 : 1;
  if (near && Math.hypot(near.x - s.x, near.z - s.z) < 12 * KM) {
    // Away, but not into a corner: more along the edge the closer it is.
    const a = Math.atan2(s.x - near.x, s.z - near.z), edge = Math.max(Math.abs(s.x), Math.abs(s.z)) > EDGE - 110, turn = m.side * (edge ? 1.5 : 0.35);
    const lim = EDGE - 100; m.goal = spot(sim, clamp(s.x + Math.sin(a + turn) * 190, -lim, lim), clamp(s.z + Math.cos(a + turn) * 190, -lim, lim));
    if (edge && sim.rng.next() < 0.03) m.side = -m.side as 1 | -1;
  } else if (Math.hypot(m.goal[0] - s.x, m.goal[1] - s.z) < 70 || sim.tick < 40 || sim.rng.next() < 0.01) {
    const n = ours.length || 1, x = ours.reduce((q, f) => q + f.x, 0) / n, z = ours.length ? ours.reduce((q, f) => q + f.z, 0) / n : s.z;
    m.goal = spot(sim, x * 0.7 + sim.rng.range(-130, 130), clamp(z + k * 210, -EDGE + 60, EDGE - 60) + sim.rng.range(-40, 40));
  }
  if (sim.ring < 900 && Math.hypot(...m.goal) > sim.ring * 0.85) { const q = (sim.ring * 0.7) / Math.hypot(...m.goal); m.goal = spot(sim, m.goal[0] * q, m.goal[1] * q); }
  m.way = sim.ways.next(s.x, s.z, ...m.goal);
}
/** How good a target is for a squadron: near, by itself, and of the kind that sort is good against. */
const GOOD: Record<Plane, Record<Ship['kind'], number>> = { rocket: { dd: 1, ca: 0.3, bb: -0.4, cv: 0.2 }, torp: { dd: -0.6, ca: 0.4, bb: 0.9, cv: 1 }, bomb: { dd: 0, ca: 0.8, bb: 0.6, cv: 0.9 } };
function prey(sim: Sim, from: { x: number; z: number }, team: number, what: Plane, now: number): [Ship | null, number] {
  let best: Ship | null = null, most = -Infinity;
  const foes = sim.ships.filter((f) => f.alive && f.team !== team && f.seen > 0);
  for (const f of foes) {
    const flak = foes.reduce((n, o) => n + (Math.hypot(o.x - f.x, o.z - f.z) < HULL[o.kind].flak.range * 0.8 ? HULL[o.kind].flak.hit : 0), 0);
    const v = GOOD[what][f.kind] - Math.hypot(f.x - from.x, f.z - from.z) / 700 - flak / 320 + (1 - f.hp / f.max) * 0.7 + (f.id === now ? 0.35 : 0);
    if (v > most) { most = v; best = f; }
  }
  return [best, most];
}
/** What the captain tells the planes. */
function lead(sim: Sim, s: Ship, m: Mind, lv: (typeof LEVELS)[number]): Fly {
  const o = glide(), q = sim.air.of(s), h = sim.air.hangars.get(s.id)!;
  if (!m.awake) return o;
  if (!q) {
    m.prey = -1; m.inbound = false;
    if (sim.tick < m.again) return o;
    // The sort that has the best target, or whatever is ready to go and look for some.
    let best = -Infinity;
    for (const p of PLANES) { if (h.ready[p] < SQUAD.flight * 2) continue; const v = prey(sim, s, s.team, p, -1)[1], w = Math.max(v, -5) + h.ready[p] * 0.04 + sim.rng.next() * 0.3; if (w > best) { best = w; o.launch = p; } }
    m.again = sim.tick + HZ * 2 * (1 + lv.react);
    return o;
  }
  if (q.home) return o;
  const w = WING[q.what], [f] = prey(sim, q, s.team, q.what, m.prey);
  if (!f) {
    // Nobody in sight: to where they come from.
    m.prey = -1;
    if ((sim.tick + s.id) % (HZ * 6) === 0 || Math.hypot(m.from[0] - q.x, m.from[1] - q.z) < 60) m.from = [sim.rng.range(-420, 420), (s.team ? 1 : -1) * sim.rng.range(-80, 480)];
    o.turn = to(q, ...m.from);
    return o;
  }
  if (f.id !== m.prey || (!m.inbound && sim.tick % 30 === 0)) {
    if (f.id !== m.prey) m.inbound = false;
    m.prey = f.id;
    // Torpedoes from the side, bombs and rockets along the ship, from whichever end is nearer.
    const a = f.yaw + (q.what === 'torp' ? Math.PI / 2 : 0), n = Math.sin(a), c = -Math.cos(a), side = (q.x - f.x) * n + (q.z - f.z) * c > 0 ? 1 : -1, d = q.what === 'torp' ? 175 : 135;
    m.from = [f.x + n * side * d, f.z + c * side * d];
  }
  const far = Math.hypot(f.x - q.x, f.z - q.z);
  if (!m.inbound) {
    o.turn = to(q, ...m.from);
    const angle = Math.abs(wrap(Math.atan2(f.x - q.x, -(f.z - q.z)) - (q.what === 'torp' ? f.yaw + Math.PI / 2 : f.yaw)));
    // Near enough to that line to go in, or already there.
    if (!q.wait && (Math.hypot(m.from[0] - q.x, m.from[1] - q.z) < 45 || (far > 95 && far < 190 && Math.min(angle, Math.PI - angle) < 0.35))) { m.inbound = true; m.err = [sim.rng.range(-1, 1), sim.rng.range(-1, 1)]; }
    o.push = far > 260 ? 1 : 0;
    return o;
  }
  // In: at where it will be when it lands.
  const vx = Math.sin(f.yaw) * f.speed, vz = -Math.cos(f.yaw) * f.speed, air = Math.max(0, far - w.reach) / q.speed, water = q.what === 'torp' ? 46 / DROP.speed : 0.9, t = Math.min(air, 6) + water, x = f.x + vx * t + m.err[0] * lv.off * 170, z = f.z + vz * t + m.err[1] * lv.off * 170;
  const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, -dz) - q.yaw), stop = q.what === 'torp' ? w.reach + 44 : w.reach;
  o.turn = clamp(off * 3, -1, 1);
  if (!q.run) { if (d < stop + q.speed * (w.steady + 0.5) && Math.abs(off) < 0.35) o.strike = true; else if (far < stop || (Math.abs(off) > 1.3 && far < 90)) m.inbound = false; return o; }
  if (d < stop + q.speed * 0.05 || Math.abs(off) > 0.9) { if (q.run > HZ * 0.4) { o.strike = true; m.inbound = false; } }
  return o;
}
const to = (q: Squad, x: number, z: number): number => clamp(wrap(Math.atan2(x - q.x, -(z - q.z)) - q.yaw) * 2, -1, 1);
