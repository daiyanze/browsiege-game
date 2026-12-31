// The computer's animals. They see what their side sees and act through the same Input as anybody.
import * as D from './data';
import { HZ, MINDS, WISH, type Point, type Team } from './data';
import { idle, isHero, isMob, isStone, isWild, path, type Input, type Player, type Sim, type Unit } from './sim';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const at = (p: Point) => ({ x: p[0], y: p[1] });
/** Where each kind goes to begin with. */
const FIRST: Record<D.Role, number> = { front: 0, fight: 0, mage: 1, shoot: 2, help: 2 };
const strength = (u: Unit) => (0.35 + 0.65 * (u.hp / u.max)) * (1 + u.hero!.level * 0.13 + u.hero!.plugs.reduce((a, p) => a + p.level, 0) * 0.07);

/** How far along a lane somebody is, 0 at the own end, and how far away from it. */
function along(lane: number, team: number, u: { x: number; y: number }): [share: number, off: number] {
  const l = D.LANES[lane]; let best = 0, least = Infinity;
  l.forEach(([x, y], i) => { const d = Math.hypot(x - u.x, y - u.y); if (d < least) { least = d; best = i; } });
  const share = best / (l.length - 1);
  return [team ? 1 - share : share, least];
}
function laneOf(u: Unit): number { let best = -1, least = 260; for (let l = 0; l < 3; l++) { const d = along(l, u.team, u)[1]; if (d < least) { least = d; best = l; } } return best; }

export function think(sim: Sim, u: Unit, dt: number): Input {
  const p = u.hero!, m = p.mind, { s } = sim;
  // On easy the team is no better than the others: otherwise it wins without the player.
  const level = sim.set.bots ? sim.set.bots[u.team as Team] : u.team === 1 ? sim.set.level : p.human ? 1 : Math.min(1, sim.set.level);
  const w = MINDS[level];
  m.input.cast = -1; m.input.order = ''; m.input.home = false;
  m.since += dt;
  if ((m.next -= dt) <= 0) { m.next = w.think * (0.7 + sim.rng.next() * 0.6); m.input = plan(sim, u, p, w); }
  // Between two thoughts it goes on walking to where it wanted.
  const i = m.input;
  if (m.goal && !u.dead) {
    const far = Math.hypot(m.goal[0] - u.x, m.goal[1] - u.y);
    if (far < 14) i.mx = i.my = 0;
    else { const [x, y] = path(u, ...m.goal), d = Math.hypot(x - u.x, y - u.y) || 1; i.mx = (x - u.x) / d; i.my = (y - u.y) / d; }
    // Around what is about to hit.
    if (level && !p.pull) for (const z of s.zones) {
      if (z.team === u.team || z.k === 'mail' || Math.hypot(z.x - u.x, z.y - u.y) > z.r + 20 || z.k === 'swarm' || z.k === 'load' || z.k === 'spa' || z.k === 'beam' || (z.id * 7 + u.id) % 10 > w.wise * 8) continue;
      const d = Math.hypot(u.x - z.x, u.y - z.y) || 1; i.mx = (u.x - z.x) / d; i.my = (u.y - z.y) / d; break;
    }
  } else i.mx = i.my = 0;
  return i;
}

/** What to buy with what there is. */
function shop(sim: Sim, p: Player): string {
  const wish = WISH[D.HEROES[p.who].role];
  for (let l = 1; l <= 3; l++) for (const id of wish) {
    const have = (p.plugs.find((q) => q.id === id)?.level ?? 0) + p.wait.filter((q) => q === id).length;
    if (have < l) return p.bytes >= sim.price(p, id) ? `buy:${id}` : '';
  }
  return '';
}

function plan(sim: Sim, u: Unit, p: Player, w: (typeof MINDS)[number]): Input {
  const i = idle(), m = p.mind, { s, rng } = sim, team = u.team as Team, foe = (1 - team) as Team, role = D.HEROES[p.who].role;
  m.goal = null;
  if (sim.owed(p) >= 0) i.order = `perk:${rng.int(2)}`; else i.order = shop(sim, p);
  if (u.dead) return i;
  const heroes = sim.heroes.filter((h) => !h.dead), foes = heroes.filter((h) => h.team === foe && h.seen[team]), mates = heroes.filter((h) => h.team === team && h !== u);
  const near = foes.filter((h) => dist(h, u) < 720), friends = mates.filter((h) => dist(h, u) < 720);
  const hp = u.hp / u.max, home = D.SPAWNS[team];
  const stones = s.units.filter((q) => isStone(q) && q.team === foe && s.reboot[foe] <= 0 && !(q.kind === 'core' && s.open[foe]));
  const cover = (q: Unit) => s.units.filter((o) => isMob(o) && o.team === team && dist(o, q) < q.range - 20).length;
  /** The building that would shoot at a place. */
  const danger = (x: number, y: number, more = 40) => stones.find((q) => Math.hypot(q.x - x, q.y - y) < q.range + more);
  const mine = near.reduce((a, h) => a + strength(h) * (dist(h, u) < 520 ? 1 : 0.6), 0), ours = strength(u) + friends.reduce((a, h) => a + strength(h) * 0.9, 0);
  const guard = s.units.find((q) => q.kind === 'tower' && q.team === team && dist(q, u) < q.range) ? 0.8 : 0;
  // What the player calls is heard by those on the player's side.
  const call = team === s.call.team && s.call.t > 0 && !sim.set.bots ? s.call.what : '', boss = sim.unit(s.call.by) ?? u;
  const low = role === 'front' ? 0.24 : 0.32;

  // ---- away ----
  const finish = near.some((h) => h.hp < u.atk * 3 && dist(h, u) < u.range + 60);
  const tower = danger(u.x, u.y, 0), alone = tower && cover(tower) < 2 && tower.hp > 500;
  if (m.plan === 'home' && hp > 0.92) m.plan = '';
  const worse = near.length > 0 && mine > (ours + guard) * (1.28 + (1 - w.wise) * 1.2) && hp < 0.85;
  if ((hp < low * (0.6 + 0.4 * w.wise) && !finish) || m.plan === 'home' || worse || (call === 'back' && !sim.atHome(u) && near.length > 0) || (tower && tower.target === u.id && (alone || hp < 0.55) && !finish)) {
    if (hp < low || m.plan === 'home') m.plan = 'home';
    m.goal = home;
    const chased = near.filter((h) => dist(h, u) < 460);
    if (!near.length && !tower && m.plan === 'home') { if (!sim.atHome(u)) { m.goal = null; i.home = true; return i; } m.goal = hp < 0.95 ? home : null; return i; }
    if (chased.length) {
      const h = chased[0], [x, y] = path(u, ...home), d = Math.hypot(x - u.x, y - u.y) || 1;
      skills(sim, u, w, i, chased, mates, [(x - u.x) / d, (y - u.y) / d], true);
      if (dist(h, u) < u.range && u.range > 200 && rng.next() < 0.35) aimAt(i, u, h);
    }
    return i;
  }
  m.plan = '';

  // ---- pulling ----
  const plug = s.plugs[foe].findIndex((there, l) => there && !s.units.some((q) => q.kind === 'tower' && q.team === foe && q.lane === l));
  if (s.open[foe] && dist(u, at(D.CORES[foe])) < 1300) { const [x, y] = D.CORES[foe], a = Math.atan2(u.y - y, u.x - x); m.goal = dist(u, { x, y }) < D.PULL.core - 25 ? null : [x + Math.cos(a) * 130, y + Math.sin(a) * 130]; if (near.some((h) => dist(h, u) < 330) && friends.some((f) => f.hero!.pull > 0)) fight(); return i; }
  if (plug >= 0 && dist(u, at(D.PLUGS[foe][plug])) < 520 && !near.some((h) => dist(h, u) < 420)) {
    const c = s.units.find((q) => q.kind === 'core' && q.team === foe)!, q = at(D.PLUGS[foe][plug]);
    if (hp > 0.5 || c.target !== u.id) { m.goal = dist(u, q) < 60 ? null : [q.x, q.y]; return i; }
  }

  // ---- a fight ----
  function fight(): boolean {
    const reach = near.filter((h) => dist(h, u) < (u.range > 200 ? u.range + 190 : 430)).sort((a, b) => a.hp + dist(a, u) * 1.4 - b.hp - dist(b, u) * 1.4);
    const h = reach.find((q) => q.id === m.foe) && rng.next() < 0.7 ? reach.find((q) => q.id === m.foe)! : reach[0];
    if (!h) return false;
    const t = danger(h.x, h.y, u.range > 200 ? -120 : 0);
    if (t && cover(t) < 2 && !(h.hp < h.max * 0.25 && hp > 0.6)) return false;
    if (ours + guard < mine * (0.95 - (1 - w.wise) * 0.4) && h.hp > h.max * 0.3) return false;
    m.foe = h.id;
    const d = dist(h, u), a = Math.atan2(u.y - h.y, u.x - h.x), want = u.range > 200 ? u.range * 0.82 : 70;
    m.goal = d > u.range + h.r - 10 || (u.range > 200 && d < want - 90 && w.wise > 0.5) ? [h.x + Math.cos(a) * want, h.y + Math.sin(a) * want] : u.range > 200 ? null : [h.x + Math.cos(a) * 60, h.y + Math.sin(a) * 60];
    if (sim.has(u, 'stand')) m.goal = null;
    skills(sim, u, w, i, near, mates, [-Math.cos(a), -Math.sin(a)], false);
    if (d - h.r < u.range + 30) aimAt(i, u, h);
    return true;
  }
  if (near.length && fight()) return i;
  help(sim, u, w, i, mates);

  // ---- where to ----
  const group = sim.secs > 420 || s.units.filter((q) => q.kind === 'tower').length <= 8;
  const wild = s.units.find((q) => q.kind === 'boss');
  if (wild && (call === 'boss' || (!call && (s.boss === 0) && (team + Math.floor(sim.secs / 40)) % 2 === 0 && heroes.filter((h) => h.team === team).length >= heroes.filter((h) => h.team === foe).length && sim.secs > 330)) && (role !== 'mage' || group)) {
    if (friends.length >= 2 || dist(u, wild) > 500 || wild.hp < wild.max * 0.4) return hunt(wild);
    m.goal = [wild.x + (team ? 380 : -380), wild.y]; return i;
  }
  if (call === 'come' && !boss.dead) {
    const d = dist(boss, u);
    if (d > 330) { m.goal = [boss.x, boss.y]; return i; }
  }
  // Home when under attack there.
  const siege = s.units.find((q) => isStone(q) && q.team === team && q.hit < 2 && (q.kind === 'core' || group) && foes.some((h) => dist(h, q) < 700));
  if (siege && dist(siege, u) > 500 && ours > 0.6 && (siege.kind === 'core' || p.id % 2 === 0)) { m.goal = [siege.x + (team ? 60 : -60), siege.y + 50]; return i; }
  // Rich enough: fetch what was bought.
  if (p.wait.length >= 2 && !near.length && !s.units.some((q) => isMob(q) && q.team === foe && dist(q, u) < 350)) { i.home = true; return i; }

  if (m.lane < 0) m.lane = team ? 2 - FIRST[role] : FIRST[role];
  if (m.since > 14) { m.since = 0; m.lane = choose(sim, u, group); }
  const lane = m.lane, line = D.LANES[lane];
  const ownMobs = s.units.filter((q) => isMob(q) && q.team === team && q.lane === lane), foeMobs = s.units.filter((q) => isMob(q) && q.team === foe && q.seen[team] && dist(q, u) < 900);
  // Popups come first, then what they walk against.
  const mob = foeMobs.filter((q) => !danger(q.x, q.y, u.range > 200 ? -200 : -40) || cover(danger(q.x, q.y, 0) ?? q) >= 2).sort((a, b) => a.hp * 0.8 + dist(a, u) - b.hp * 0.8 - dist(b, u))[0];
  if (mob && dist(mob, u) < 620) return hunt(mob);
  const stone = stones.concat(s.reboot[foe] > 0 ? s.units.filter((q) => isStone(q) && q.team === foe) : []).filter((q) => sim.bare(q) && dist(q, u) < 900 && (cover(q) >= 1 || s.reboot[foe] > 0) && (q.target !== u.id || (hp > 0.6 && cover(q) > 0))).sort((a, b) => dist(a, u) - dist(b, u))[0];
  if (stone && !(near.length > friends.length + 1)) return hunt(stone);
  // The front of one's own popups, but never past it.
  let front = 0.2; for (const q of ownMobs) front = Math.max(front, along(lane, team, q)[0]);
  const last = s.units.filter((q) => q.kind === 'tower' && q.team === team && q.lane === lane).reduce((a, q) => Math.max(a, along(lane, team, q)[0]), 0.06);
  // Nothing to do here: the background.
  if (!group && !near.length && hp > 0.6 && role !== 'help' && (role === 'fight' || lane === 1) && ownMobs.length && front < 0.42) {
    const c = s.units.filter((q) => isWild(q) && q.kind !== 'boss' && dist(q, u) < 800 && (team === 0 ? q.home < 4 || q.home === 6 : q.home > 3 || q.home === 2)).sort((a, b) => dist(a, u) - dist(b, u))[0];
    if (c) return hunt(c);
  }
  const share = Math.max(last, front - (u.range > 200 ? 0.045 : 0.02)), n = (team ? 1 - share : share) * (line.length - 1), k = Math.floor(n), [ax, ay] = line[k], [bx, by] = line[Math.min(line.length - 1, k + 1)];
  const side = ((p.id % 5) - 2) * (team ? -26 : 26);
  m.goal = [ax + (bx - ax) * (n - k) + side, ay + (by - ay) * (n - k) + side * 0.7];
  return i;

  function hunt(o: Unit): Input {
    const d = dist(o, u), a = Math.atan2(u.y - o.y, u.x - o.x), want = (u.range > 200 ? u.range * 0.85 : 62) + (isStone(o) ? o.r : 0);
    m.goal = d - o.r > u.range - 8 ? [o.x + Math.cos(a) * want, o.y + Math.sin(a) * want] : null;
    if (d - o.r < u.range + 20) aimAt(i, u, o);
    // One skill for a whole crowd.
    if (!isStone(o) && d < 480 && rng.next() < w.use * 0.35) {
      const k = sim.skill(p, 0), crowd = s.units.filter((q) => q.team !== team && !q.dead && !isStone(q) && dist(q, o) < k.r + 20).length;
      if (sim.can(p, 0) && k.use === 'hurt' && (crowd >= 3 || isWild(o)) && d < k.range + k.r) point(i, u, 0, o, k.range, k.aim);
      else if (sim.can(p, 1) && sim.skill(p, 1).use === 'hurt' && (crowd >= 3 || isWild(o)) && d < sim.skill(p, 1).range) point(i, u, 1, o, sim.skill(p, 1).range, sim.skill(p, 1).aim);
    }
    return i;
  }
}
function aimAt(i: Input, u: Unit, o: Unit): void { i.hit = true; if (i.cast < 0) { const d = dist(o, u) || 1; i.ax = (o.x - u.x) / d; i.ay = (o.y - u.y) / d; } }
function point(i: Input, u: Unit, slot: number, o: { x: number; y: number }, range: number, aim: D.Aim): void {
  const x = o.x - u.x, y = o.y - u.y, d = Math.hypot(x, y) || 1, q = aim === 'spot' ? Math.min(1, d / range) : 1;
  i.cast = slot; i.ax = (x / d) * q; i.ay = (y / d) * q;
}

/** One lane for everybody later on, before that two, one and two. The player is counted wherever they are. */
function choose(sim: Sim, u: Unit, group: boolean): number {
  const { s } = sim, team = u.team, foe = 1 - team;
  if (group) {
    // The weakest one; the same for the whole side for a while.
    const worth = (l: number) => { const t = s.units.filter((q) => q.kind === 'tower' && q.team === foe && q.lane === l); return t.length * 3000 + t.reduce((a, q) => a + q.hp, 0) - (s.plugs[foe][l] ? 0 : 400) + ((Math.floor(sim.secs / 75) + (team ? 2 - l : l) * 2) % 3) * 900; };
    const best = (team ? [2, 1, 0] : [0, 1, 2]).sort((a, b) => worth(a) - worth(b));
    // Somebody looks after the others.
    return u.hero!.id % 5 === 2 && sim.secs < D.LATE ? best[1] : best[0];
  }
  const want = [2, 1, 2];
  for (const h of sim.heroes) if (h.team === team && h !== u) { const l = h.hero!.human ? laneOf(h) : h.hero!.mind.lane; if (l >= 0) want[l]--; }
  if (want[u.hero!.mind.lane] > 0) return u.hero!.mind.lane;
  return (team ? want.lastIndexOf : want.indexOf).call(want, Math.max(...want));
}

/** Good things for one's own, also outside of a fight. */
function help(sim: Sim, u: Unit, w: (typeof MINDS)[number], i: Input, mates: Unit[]): void {
  const p = u.hero!, k = sim.skill(p, 0);
  if (k.use === 'heal' && sim.can(p, 0) && sim.rng.next() < w.use && (u.hp < u.max * 0.75 || mates.some((h) => h.hp < h.max * 0.75 && dist(h, u) < k.r))) i.cast = 0;
}

function skills(sim: Sim, u: Unit, w: (typeof MINDS)[number], i: Input, near: Unit[], mates: Unit[], way: Point, fleeing: boolean): void {
  const p = u.hero!, { rng } = sim;
  if (p.busy || p.dash || p.hold > 0) { const h = near[0]; if (h) { const d = dist(h, u) || 1; i.ax = (h.x - u.x) / d; i.ay = (h.y - u.y) / d; } return; }
  for (const slot of [2, 0, 1]) {
    if (!sim.can(p, slot) || rng.next() > w.use) continue;
    const k = sim.skill(p, slot);
    const guess = (h: Unit) => { const late = w.lead * (k.range > 400 ? 0.35 : 0.12) * HZ, miss = (rng.next() - 0.5) * 2 * w.miss * Math.min(1, dist(h, u) / 400); return { x: h.x + (h.x - h.px) * late + miss, y: h.y + (h.y - h.py) * late + (rng.next() - 0.5) * w.miss }; };
    const inside = near.filter((h) => dist(h, u) < (k.aim === 'self' ? k.r - 20 : k.range + (k.aim === 'spot' ? k.r * 0.5 : 20)));
    const best = inside.sort((a, b) => a.hp - b.hp)[0];
    // The big one is for a fight that matters.
    const worth = slot < 2 || inside.length > 1 || (best && best.hp < best.max * 0.6 && best.hp > best.max * 0.08);
    if (k.use === 'hurt') { if (best && worth && !(fleeing && slot === 2 && inside.length < 2)) return point(i, u, slot, guess(best), k.range, k.aim); }
    else if (k.use === 'grab') { if (best && !(fleeing && p.who !== 'elephant')) { const h = guess(best); return point(i, u, slot, h, k.range, k.aim); } }
    else if (k.use === 'go') {
      if (fleeing) { i.cast = slot; [i.ax, i.ay] = way; return; }
      const h = near[0], d = dist(h, u);
      if (u.range < 200 && d > 230 && d < k.range + 130 && h.hp < h.max * 0.7) return point(i, u, slot, h, k.range, 'way');
      if (u.range > 200 && d < 190) { i.cast = slot; i.ax = (u.x - h.x) / d; i.ay = (u.y - h.y) / d; return; }
    } else if (k.use === 'stand') { if (near.some((h) => dist(h, u) < k.range - 60) && !fleeing && !near.some((h) => dist(h, u) < 160)) { i.cast = slot; return; } }
    else if (k.use === 'block') { const h = near[0], d = dist(h, u); if (fleeing || d > 160) { const a = Math.atan2(h.y - u.y, h.x - u.x), far = fleeing ? 90 : d + 80; if (far < k.range + 40) { i.cast = slot; i.ax = (Math.cos(a) * far) / k.range; i.ay = (Math.sin(a) * far) / k.range; return; } } }
    else if (k.use === 'guard') {
      if (k.aim === 'mate') { const h = mates.filter((q) => dist(q, u) < k.range).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (h && h.hit < 2 && !fleeing) return point(i, u, slot, h, k.range, 'spot'); if (u.hit < 1.5 && u.hp < u.max * 0.7) { i.cast = slot; i.ax = i.ay = 0; return; } }
      else if (u.hit < 1.5 && (slot < 2 || mates.filter((h) => dist(h, u) < k.r && h.hit < 2).length + +(u.hp < u.max * 0.5) >= 1)) { i.cast = slot; return; }
    } else if (k.use === 'heal') {
      const r = k.aim === 'spot' ? k.range : k.r, hurt = [u, ...mates].filter((h) => h.hp < h.max * (slot ? 0.55 : 0.8) && dist(h, u) < r);
      if (hurt.length > (slot ? 1 : 0) || u.hp < u.max * 0.4) { i.cast = slot; i.ax = i.ay = 0; if (k.aim === 'spot' && hurt[0]) { const h = hurt[0]; i.ax = (h.x - u.x) / k.range; i.ay = (h.y - u.y) / k.range; } return; }
    }
  }
}
export { isHero };
