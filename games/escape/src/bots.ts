// The minds of teammates and of those of them who have turned. They get what a player gets, the
// state of the round, and give back what a player gives, an Input.
import { CELL, STAND, STEP, type Rect } from './map';
import { PRICES, SHELVES, isItem, type Goods } from './shop';
import { CLIMB_TURNED, GUNS, HZ, has, idle, type Body, type Field, type Input, type Person, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

const TAU = Math.PI * 2;
const turnTo = (a: number, b: number, by: number) => {
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return a + Math.max(-by, Math.min(by, d));
};

/** Before the door opens: one look at the shelves, and the best thing the bytes are enough for, but nothing for close up. */
function prepare(sim: Sim, p: Person): Input {
  let pick: Goods | null = null;
  if (sim.s.tick === 10 + p.id * 5) {
    const can = SHELVES.filter((k) => !isItem(k) && !GUNS[k].near && PRICES[k] <= p.bytes).sort((a, b) => PRICES[b] - PRICES[a]);
    if (can.length) pick = can[sim.rng.int(Math.min(3, can.length))];
  }
  return { ...idle(), aim: p.aim, buy: pick };
}

export function think(sim: Sim, p: Person): Input {
  const m = p.mind;
  if (sim.s.prep) return prepare(sim, p);
  if (p.human) {
    if (--m.wait <= 0) {
      m.wait = 7;
      decide(sim, p);
    }
    // In the air there is no second thought. Otherwise they jump where their way leads up or over.
    if (p.off) [m.dx, m.dy] = [p.hx, p.hy];
    const wait = !!sim.plan.trams && !p.off && sim.risky(p, m.dy);
    const leg = sim.ahead(p, m.dx, m.dy);
    const jump = leg === 'gap' ? m.leg === 'gap' : leg === 'up' && (m.leg === 'up' || m.hop);
    // Hands are slower than thoughts.
    p.aim = turnTo(p.aim, m.aim, (4 + 6 * m.skill) / HZ);
    const off = Math.abs(turnTo(0, m.aim - p.aim, Math.PI));
    return { ...idle(), mx: wait ? 0 : m.dx, my: wait ? 0 : m.dy, aim: p.aim, fire: m.fire && off < 0.22, use: m.use, reload: !m.fire && p.ammo < GUNS[p.gun].mag * 0.4, jump };
  }
  if (p.turn || p.down) return { ...idle(), aim: p.aim };
  const [dx, dy] = p.off ? [p.hx, p.hy] : sim.hunt(p);
  if (--m.wait <= 0) {
    m.wait = 12;
    m.use = false;
    if (!p.leapCd) for (const h of sim.prey()) {
      const d = hyp(h.x - p.x, h.y - p.y);
      if (d > 70 && d < 150 && sim.plain(p, h, sim.hard.dare > 0.3 ? STEP : 0) && sim.rng.next() < sim.hard.dare) m.use = true;
    }
  }
  return { ...idle(), mx: dx, my: dy, aim: Math.atan2(dy, dx), use: m.use, jump: sim.toClimb(p, dx, dy, CLIMB_TURNED) };
}

/** On a map to hold out in everybody looks for a place, and sooner for one with few others in it. Some go where a player is. */
function place(sim: Sim, p: Person): Field {
  const { rooms } = sim, m = p.mind, at = sim.stage.rooms!;
  if (p.id % 2 && !m.joined && sim.s.fuse < STAND.fuse - 9) {
    // Once, when players have had time to find one.
    m.joined = true;
    const players = sim.s.people.filter((q) => q.live && q.human).map((q) => rooms.findIndex((f) => f.at(q.x, q.y) < 50)).filter((n) => n >= 0);
    if (players.length) { m.room = sim.rng.pick(players); m.post = -1; }
  }
  if (m.room < 0 || m.room >= at.length) {
    let least = Infinity;
    for (let n = 0; n < at.length; n++) {
      const v = sim.s.people.filter((q) => q.human && q.mind.room === n).length + rooms[n].at(p.x, p.y) / 260 + sim.rng.next() * 2.2;
      if (v < least) { least = v; m.room = n; }
    }
  }
  return rooms[m.room];
}
/** A door of this place that stands open and can be barred, for whoever of the people there is nearest to it. */
function openDoor(sim: Sim, p: Person, q: Rect): [number, number] | null {
  const bars = sim.stage.bars!, { s } = sim;
  for (let n = 0; n < bars.length; n++) {
    if (s.bars[n] > 0 || s.rest[n] > 0) continue;
    const b = bars[n];
    if (b.c > q.c + q.w + 1 || b.c + b.w < q.c - 1 || b.r > q.r + q.h + 1 || b.r + b.h < q.r - 1) continue;
    const x = (b.c + b.w / 2) * CELL, y = (b.r + b.h / 2) * CELL, d = hyp(x - p.x, y - p.y);
    if (d > 420 || s.people.some((o) => o !== p && o.human && !o.live && o.mind.room === p.mind.room && hyp(x - o.x, y - o.y) < d)) continue;
    // From the inside.
    const [ix, iy] = b.w > b.h ? [x, y + (y < (q.r + q.h / 2) * CELL ? 38 : -38)] : [x + (x < (q.c + q.w / 2) * CELL ? 38 : -38), y];
    return [ix, iy];
  }
  return null;
}

/** The way to where this one wants to be. With several rooms everybody picks one, and half of them follow a player who is in one. */
function room(sim: Sim, p: Person): Field {
  const { rooms } = sim, m = p.mind;
  if (!rooms.length) { m.room = -1; return sim.goal; }
  if (sim.map.stand) return place(sim, p);
  if (sim.stage.kind === 'plates') {
    // Every plate gets its share of the team; once one is full they help with the others.
    const { plates } = sim.s, full = (n: number) => plates[n] >= 1;
    if (m.room < 0 || m.room >= rooms.length || full(m.room)) {
      const open = rooms.map((_, n) => n).filter((n) => !full(n));
      m.room = m.room < 0 && !plates.length ? p.id % rooms.length : open.length ? open[p.id % open.length] : 0;
      m.post = -1;
    }
    return rooms[m.room];
  }
  if (m.room < 0 || m.room >= rooms.length) m.room = sim.rng.int(rooms.length);
  if (p.id % 2 && !sim.s.bars.length) {
    const near = (q: Person) => rooms.findIndex((f) => f.at(q.x, q.y) < 90);
    const to = sim.s.people.filter((q) => q.live && q.human).map(near).find((n) => n >= 0);
    if (to !== undefined && to !== m.room) { m.room = to; m.post = -1; }
  }
  return rooms[m.room];
}

function decide(sim: Sim, p: Person): void {
  const s = sim.s;
  const m = p.mind;
  const st = sim.stage;
  // Shoots in bursts, longer ones the better they are.
  const pause = (s.tick + p.id * 37) % 150 > 60 + 70 * m.skill;
  const near: { z: Body; d: number; fear: number }[] = [];
  const fear = 75 + 65 * m.skill;
  for (const z of [...sim.zombies(), ...s.people.filter((q) => q.turn)]) {
    const d = hyp(z.x - p.x, z.y - p.y);
    // One that still has to climb up is less of a worry.
    if (d < 460) near.push({ z, d, fear: p.up > z.up + STEP / 2 ? fear * 0.5 : fear });
  }
  const foe = sim.target(p);
  m.fire = !!foe && !pause;
  if (foe) m.aim = Math.atan2(foe.y - p.y, foe.x - p.x) + sim.rng.range(-0.4, 0.4) * (1.15 - m.skill);
  else if (m.dx || m.dy) m.aim = Math.atan2(m.dy, m.dx);
  const close = near.filter((n) => n.d < 150).length;
  m.use = p.item === 'nade' ? !!foe && near.filter((n) => n.d > 110 && n.d < 280).length >= 3 : p.item === 'freeze' ? close >= 3 || near.some((n) => n.d < 60) : p.item === 'wall' ? !!foe && near.filter((n) => n.d < 230).length >= 3 : false;

  // Where to be. On the run that is wherever the way leads, in a hold a spot of one's own.
  const goal = room(sim, p);
  const stand = sim.map.stand, mine = stand ? st.rooms![m.room] : null;
  // Places up on something one has to get up to first.
  const top = mine ? sim.level((mine.c + (mine.w >> 1)) * CELL + 20, (mine.r + (mine.h >> 1)) * CELL + 20) : 0;
  const holding = mine ? goal.at(p.x, p.y) < (top ? 25 : 90) && Math.abs(p.up - top) < 8 : (s.phase !== 'run' ? goal.at(p.x, p.y) < (st.kind === 'plates' ? 45 : 260) : st.kind === 'ride' && has(st.zone, p.x, p.y));
  const stay = holding || s.phase === 'board';
  const key = s.stage * 2 + (s.phase === 'board' ? 1 : 0);
  if (stay && m.post !== key) {
    m.post = key;
    const post = st.rooms?.[m.room] ?? st.post;
    for (let n = 0; n < 20; n++) {
      const ring = s.phase === 'board' ? sim.plan.pad : st.ring ?? null;
      if (ring) {
        const a = sim.rng.range(0, TAU);
        const r = Math.sqrt(sim.rng.next()) * ring.r * 0.75;
        m.sx = ring.x + Math.cos(a) * r;
        m.sy = ring.y + Math.sin(a) * r;
      } else {
        m.sx = (post.c + sim.rng.next() * post.w) * CELL;
        m.sy = (post.r + sim.rng.next() * post.h) * CELL;
      }
      if (top ? sim.level(m.sx, m.sy) === top : sim.free(m.sx, m.sy, 14)) break;
    }
    // Some would rather stand on something.
    const spots = sim.plan.props.filter((q) => q.up === 1 && q.c >= post.c - 2 && q.c + q.w <= post.c + post.w + 2 && q.r >= post.r - 1 && q.r < post.r + post.h + 3);
    m.perch = !stand && s.phase === 'hold' && !!spots.length && (st.kind === 'perch' || (st.kind !== 'plates' && sim.rng.next() < 0.2));
    if (m.perch) {
      const q = sim.rng.pick(spots);
      m.sx = (q.c + 0.5 + sim.rng.next() * (q.w - 1)) * CELL;
      m.sy = (q.r + 0.5 + sim.rng.next() * (q.h - 1)) * CELL;
    }
  }
  if (!stay) m.perch = false;
  const danger = near.some((n) => n.d < n.fear);
  let [wx, wy] = [m.sx, m.sy];
  const door = stand && stay && !danger ? openDoor(sim, p, mine!) : null;
  if (door) {
    [wx, wy] = door;
    if (sim.door(p) >= 0 && hyp(wx - p.x, wy - p.y) < 40) { m.use = true; m.dx = m.dy = 0; return; }
  }
  const away = hyp(wx - p.x, wy - p.y);
  if (stay && away < 24 && !danger) {
    m.dx = m.dy = 0;
    return;
  }
  // Tries sixteen ways to go and takes the one that gets on best and keeps the most distance.
  m.leg = '';
  m.hop = false;
  if (!stay) {
    // Over a hole or up some stairs there is only one way to go.
    const [gx, gy, leg] = sim.along(goal, p.x, p.y);
    if (leg) { m.dx = gx; m.dy = gy; m.leg = leg; return; }
  }
  const up = p.up + (stay && (m.perch || danger) ? STEP : 0);
  const free = (x: number, y: number) => sim.clear(x, y, 14, up, false);
  m.hop = up > p.up;
  let best = -Infinity;
  const now = goal.at(p.x, p.y);
  const line = stay && sim.sees(p, { x: wx, y: wy });
  for (let n = -1; n < 16; n++) {
    const dx = n < 0 ? 0 : Math.cos((n / 16) * TAU);
    const dy = n < 0 ? 0 : Math.sin((n / 16) * TAU);
    if (n >= 0 && (!free(p.x + dx * 16, p.y + dy * 16) || !free(p.x + dx * 34, p.y + dy * 34))) continue;
    let v = 0;
    if (line) v = (away - hyp(wx - p.x - dx * 40, wy - p.y - dy * 40)) / 40;
    else {
      const [gx, gy] = sim.along(goal, p.x, p.y);
      v = dx * gx + dy * gy + Math.max(-1, Math.min(1, (now - goal.at(p.x + dx * 44, p.y + dy * 44)) / 14)) * 0.3;
    }
    for (const { z, d, fear } of near) {
      if (d > fear) continue;
      const e = hyp(z.x - p.x - dx * 40, z.y - p.y - dy * 40);
      v += ((e - d) / 40) * (1 - d / fear) * (z.ice || z.daze ? 0.6 : 3.2);
    }
    if (n >= 0) v += (dx * m.dx + dy * m.dy) * 0.15;
    if (v > best) { best = v; m.dx = dx; m.dy = dy; }
  }
}
