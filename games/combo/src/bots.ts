// The minds of teammates. They get the state of the round, as a player does, and give back an
// Input. They are slower than a good player on purpose, and leave the keycaps near one alone.
import type { Rng } from '../../../shared/engine';
import { BOSS, H, HP, HZ, KEYS, MAX_LEVEL, NEAR, SHOT, SKILLS, SLOTS, W, comboOf, type Combo, type Key } from './data';
import { levelOf, trapAt, within } from './maps';
import { gapAt, idle, inBar, inGap, inLane, oddTile, type Input, type Person, type Sim, type Skill } from './sim';
import { hyp } from '../../../shared/content/hyp';

const PLANS: Record<Key, Combo[]> = {
  H: ['HHF', 'HHH', 'HHE', 'HFE', 'HHW', 'HEE', 'HHR', 'HEW'],
  F: ['HFF', 'FFE', 'FEE', 'FFF', 'FFR', 'FEW', 'FFW', 'HFE'],
  R: ['HRR', 'RRR', 'RRW', 'RRE', 'RWW', 'FRR', 'HFR', 'REW'],
  E: ['HEE', 'EEE', 'FEE', 'HHE', 'EEW', 'HFE', 'REE', 'HRE'],
  W: ['HWW', 'WWW', 'EWW', 'RWW', 'FWW', 'HRW', 'RRW', 'HFW'],
};
export interface Mind { skill: number; plan: Combo[]; wait: number; dx: number; dy: number; warned: number; off: number; side: number; hold: number }
export const newMind = (rng: Rng, key: Key): Mind => ({ skill: rng.range(0.25, 0.8), plan: PLANS[key], wait: rng.int(12), dx: 0, dy: 0, warned: 0, off: rng.range(-1, 1), side: rng.next() < 0.5 ? -1 : 1, hold: rng.range(0.6, 2) });

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => hyp(a.x - b.x, a.y - b.y);

/** Whether this key gets them any closer to a skill they want. */
function wants(p: Person, key: Key): number {
  const have = [...p.keys, key];
  let best = 0;
  p.mind.plan.forEach((c, n) => {
    const left = [...c] as Key[];
    for (const k of have) { const at = left.indexOf(k); if (at < 0) return; left.splice(at, 1); }
    const own = p.skills.find((k) => k.id === c);
    if (own ? own.level >= MAX_LEVEL : p.skills.length >= SLOTS) return;
    best = Math.max(best, 8 - n);
  });
  return best;
}

export function think(sim: Sim, p: Person): Input {
  const m = p.mind;
  const s = sim.s;
  const out = idle();
  if (p.down || p.lock > 0) return out;
  const boss = sim.bossFoe();
  const b = s.boss;
  // Danger is seen at once and answered a little later.
  const danger = !!b?.spin || (!!b && (b.pull > 0 || (!!b.rush && inLane(b.rush, p, 20)) || (!!b.tiles && oddTile(p) === b.tiles.odd) || b.marks.some((k) => dist(k, p) < k.r + 8))) || s.bars.some((r) => r.t > 0 && inBar(r, p));
  m.warned = danger ? m.warned + 1 / HZ : 0;
  if (--m.wait <= 0) {
    m.wait = 6;
    [m.dx, m.dy] = move(sim, p, m.warned > 1.45 - m.skill * 1.1);
  }
  out.mx = m.dx;
  out.my = m.dy;
  // Keys that lead nowhere go back on the floor for others.
  if (p.keys.length === 2 && !KEYS.some((k) => wants(p, k)) && s.tick % 60 === p.id) out.drop = true;
  if ((m.hold -= 1 / HZ) <= 0) {
    const n = p.skills.findIndex((k) => k.cd <= 0 && useful(sim, p, k, boss));
    if (n >= 0) { out.cast = n; m.hold = (2.6 - m.skill * 1.6) / p.part; } else m.hold = 0.25;
  }
  return out;
}

function useful(sim: Sim, p: Person, k: Skill, boss: { x: number; y: number; r: number } | undefined): boolean {
  const s = sim.s;
  const up = sim.up();
  const { r } = SKILLS[k.id];
  const close = s.foes.filter((f) => dist(f, p) - f.r < r).length;
  switch (k.id) {
    case 'HHH': case 'HHF': case 'HFF': {
      const f = sim.crowd(p, r);
      return !!f && (!!boss || s.foes.filter((o) => dist(o, f) - o.r < Math.max(60, r)).length >= (k.id === 'HFF' ? 1 : 2));
    }
    case 'HHR': return close >= 2 || (!!boss && dist(boss, p) - boss.r < r);
    case 'FFF': return boss ? !!s.boss?.spin || s.foes.length > 3 : s.foes.length >= 7;
    case 'FFR': return close >= 3 || (!!boss && close >= 1);
    case 'RRR': return s.people.some((o) => o.down) || up.reduce((n, o) => n + HP - o.hp, 0) > 130;
    case 'HRR': return up.some((o) => o.hp < 62 || o.lock > 0);
    case 'FRR': return (!!s.boss?.spin && s.boss.spin.t > 1.8) || (!!s.boss?.stuck && s.boss.stuck < 3.5) || (!boss && close >= 4);
    case 'HHE': case 'HEE': case 'FEE': case 'FFE': case 'FFW': case 'HHW': case 'EEE': return !!sim.crowd(p, 100) && (!!boss || s.foes.length >= 3);
    case 'HFE': return s.foes.some((f) => f.max > 150);
    case 'EEW': return close >= 2 || (!!boss && close >= 1);
    case 'HEW': case 'HRW': return !!sim.nearestFoe(p, 230) && (!!boss || s.foes.length >= 3);
    case 'EWW': return !!sim.nearestFoe(p, 260) && p.hp > 45 && !s.boss?.spin;
    case 'HWW': case 'FWW': return p.hp > 35 && (close >= 1 || !!sim.nearestFoe(p, 150));
    case 'WWW': return (!!s.boss?.spin && s.boss.spin.t > 1.5) || (!!s.boss?.stuck && s.boss.stuck < 4) || up.filter((o) => o.hp < 70).length >= 2;
    case 'RWW': return up.some((o) => o.hp < 65 || o.lock > 0);
    case 'RRE': return s.people.some((o) => o.down) || up.some((o) => o.hp < 50);
    case 'RRW': return up.filter((o) => dist(o, p) < r && o.hp < 75).length >= 1;
    case 'FRW': return (!!s.boss?.spin && s.boss.spin.of - s.boss.spin.t < 1.2) || (!!s.boss?.stuck && s.boss.stuck < 1.4) || up.some((o) => o.hp < 30);
    case 'HFW': case 'FRE': return close >= 3 || (!!boss && p.hp < 50);
    case 'FEW': return close >= 3 || (!!boss && close >= 1);
    case 'REE': case 'HRE': return s.foes.length >= 5 || !!boss;
    case 'REW': return up.some((o) => o.hp < 70) && s.foes.length > 0;
    case 'HFR': return up.some((o) => o.lock > 0) || s.shots.filter((o) => dist(o, p) < 200).length > 6 || (!boss && close >= 4);
  }
}

function move(sim: Sim, p: Person, awake: boolean): [number, number] {
  const m = p.mind;
  const s = sim.s;
  const go = (x: number, y: number, stop = 8): [number, number] => {
    const d = hyp(x - p.x, y - p.y);
    return d < stop ? [0, 0] : sim.ways.to(p, { x, y });
  };
  const boss = sim.bossFoe();
  if (boss && s.boss?.spin && awake) {
    // Where the gap will stop, give or take what a worse player gets wrong.
    const sp = s.boss.spin;
    const end = sp.from + sp.turn + m.off * (1 - m.skill) * 0.75;
    const now = gapAt(sp);
    const a = sp.t / sp.of > 0.72 && !inGap(boss, sp.from + sp.turn, p) ? now + m.off * (1 - m.skill) * 0.3 : end;
    const here = Math.atan2(p.y - boss.y, p.x - boss.x);
    const far = Math.max(boss.r + 45, Math.min(190, dist(boss, p)));
    // Round the boss, not through it.
    let d = ((a - here + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    const next = here + Math.max(-0.7, Math.min(0.7, d));
    return go(boss.x + Math.cos(next) * far, boss.y + Math.sin(next) * far);
  }
  const bar = awake && s.bars.find((r) => r.t > 0 && inBar(r, p));
  if (bar) {
    const at = bar.flat ? p.y - bar.y : p.x - bar.x;
    const way = Math.sign(at) || m.side;
    return bar.flat ? [0, p.y < 90 ? 1 : p.y > H - 70 ? -1 : way] : [p.x < 70 ? 1 : p.x > W - 70 ? -1 : way, 0];
  }
  const b = s.boss;
  if (awake && boss && b) {
    if (b.rush && inLane(b.rush, p, 20)) {
      // Out of the lane at the nearer side.
      const [c, n] = [Math.cos(b.rush.a), Math.sin(b.rush.a)];
      const side = Math.sign((p.x - b.rush.x) * n - (p.y - b.rush.y) * c) || m.side;
      return [n * side, -c * side];
    }
    if (b.pull > 0 && dist(p, boss) < BOSS.pull.r + 45) { const d = dist(p, boss) || 1; return go(p.x + ((p.x - boss.x) / d) * 90, p.y + ((p.y - boss.y) / d) * 90); }
    const mark = b.marks.find((k) => dist(k, p) < k.r + 8);
    if (mark) { const d = dist(mark, p); return d < 3 ? [Math.cos(p.id * 1.7), Math.sin(p.id * 1.7)] : [(p.x - mark.x) / d, (p.y - mark.y) / d]; }
    if (b.tiles && oddTile(p) === b.tiles.odd) {
      // Over the nearest side of the square.
      const { w, h } = BOSS.tiles;
      const [ix, iy] = [p.x % w, p.y % h];
      const ways: [number, number, number][] = [[ix, -1, 0], [w - ix, 1, 0], [iy, 0, -1], [h - iy, 0, 1]];
      const [, dx, dy] = ways.filter(([d, x, y]) => p.x + x * (d + 14) > 18 && p.x + x * (d + 14) < W - 18 && p.y + y * (d + 14) > 34 && p.y + y * (d + 14) < H - 12).sort((x, y) => x[0] - y[0])[0] || ways[0];
      return [dx, dy];
    }
  }
  // Off a floor that is about to burn, by the shortest way.
  const hot = levelOf(s.level).traps.find((t) => within(t, p, 6) && trapAt(t, s.tick).warn > 0.75 - m.skill * 0.6);
  if (hot) {
    const [dx, dy] = [p.x - hot.x - hot.w / 2, p.y - hot.y - hot.h / 2];
    return Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
  }
  // Teammates in need, but only the nearest helper goes. The player is somebody one can count on, too.
  for (const o of s.people) {
    if (o === p || !(o.down || o.lock > 0)) continue;
    const first = sim.up().filter((q) => q !== o && !q.live && q.lock <= 0).sort((a, c) => dist(a, o) - dist(c, o))[0];
    if (first === p && (o.lock > 0 || p.hp > 30)) return go(o.x, o.y, NEAR * 0.6);
  }
  let vx = 0;
  let vy = 0;
  const push = (x: number, y: number, r: number, w: number) => {
    const d = hyp(p.x - x, p.y - y) || 1;
    if (d < r) { vx += ((p.x - x) / d) * w * (1 - d / r); vy += ((p.y - y) / d) * w * (1 - d / r); }
  };
  for (const f of s.foes) push(f.x, f.y, f.r + (f.kind === 'boss' ? 130 : 115), f.kind === 'boss' ? 4 : 3);
  for (const o of s.shots) if (dist(o, p) < 90 * (0.5 + m.skill)) {
    const v = hyp(o.vx, o.vy) || 1;
    const side = Math.sign((p.x - o.x) * o.vy - (p.y - o.y) * o.vx) || 1;
    vx += (side * o.vy) / v; vy -= (side * o.vx) / v;
  }
  for (const o of s.people) if (o !== p) push(o.x, o.y, 55, 1);
  push(0, p.y, 90, 2); push(W, p.y, 90, 2); push(p.x, 20, 90, 2); push(p.x, H, 90, 2);
  for (const w of s.walls) push(Math.max(w.x, Math.min(w.x + w.w, p.x)), Math.max(w.y, Math.min(w.y + w.h, p.y)), 40, 1.6);
  for (const t of levelOf(s.level).traps) if (trapAt(t, s.tick).warn > 0) push(t.x + t.w / 2, t.y + t.h / 2, 110, 2);
  // Keys they want, unless a player is about to have them, or has had fewer.
  const live = s.people.filter((o) => o.live);
  let cap = null;
  let most = 0;
  for (const c of s.caps) {
    if (c.t < 1.6 || c.not === p.id || live.some((o) => !o.down && (dist(o, c) < Math.max(170, dist(p, c)) || o.took < p.took - 1) && c.t < 9)) continue;
    const w = wants(p, c.key);
    const v = w ? (w + 5) / (90 + dist(p, c)) : 0;
    if (v > most) { most = v; cap = c; }
  }
  if (cap && !(s.phase === 'prep' && live.length && s.tick < HZ * 4)) { const [x, y] = go(cap.x, cap.y, 2); return norm(vx * 0.7 + x * 1.6, vy * 0.7 + y * 1.6); }
  // And not over those they do not want.
  for (const c of s.caps) if (!wants(p, c.key)) push(c.x, c.y, 45, 1.5);
  const foe = sim.nearestFoe(p, 2000);
  if (foe) {
    const d = dist(foe, p) - foe.r;
    if (d > SHOT.range * 0.75 || !sim.sees(p, foe)) { const [x, y] = go(foe.x, foe.y); vx += x; vy += y; }
  } else if (dist(p, { x: W / 2, y: H / 2 }) > 170) { const [x, y] = go(W / 2, H / 2); vx += x * 0.6; vy += y * 0.6; }
  return hyp(vx, vy) < 0.25 ? [0, 0] : norm(vx, vy);
}
function norm(x: number, y: number): [number, number] { const d = hyp(x, y); return d > 1 ? [x / d, y / d] : [x, y]; }
