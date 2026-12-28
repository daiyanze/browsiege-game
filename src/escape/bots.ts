// The minds of teammates and of those of them who have turned. They get what a player gets, the
// state of the round, and give back what a player gives, an Input.
import { CAPTCHA, CELL, PAD, STAGES } from './map';
import { GUNS, HZ, type Body, type Input, type Person, type Sim } from './sim';

const TAU = Math.PI * 2;
const turnTo = (a: number, b: number, by: number) => {
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return a + Math.max(-by, Math.min(by, d));
};

export function think(sim: Sim, p: Person): Input {
  const m = p.mind;
  if (p.human) {
    if (--m.wait <= 0) {
      m.wait = 7;
      decide(sim, p);
    }
    // Hands are slower than thoughts.
    p.aim = turnTo(p.aim, m.aim, (4 + 6 * m.skill) / HZ);
    const off = Math.abs(turnTo(0, m.aim - p.aim, Math.PI));
    return { mx: m.dx, my: m.dy, aim: p.aim, fire: m.fire && off < 0.22, use: m.use, reload: !m.fire && p.ammo < GUNS[p.gun].mag * 0.4 };
  }
  if (p.turn || p.down) return { mx: 0, my: 0, aim: p.aim, fire: false, use: false, reload: false };
  const [dx, dy] = sim.hunt(p);
  if (--m.wait <= 0) {
    m.wait = 12;
    m.use = false;
    if (!p.leapCd) for (const h of sim.prey()) {
      const d = Math.hypot(h.x - p.x, h.y - p.y);
      if (d > 70 && d < 150 && sim.sees(p, h) && sim.rng.next() < 0.3) m.use = true;
    }
  }
  return { mx: dx, my: dy, aim: Math.atan2(dy, dx), fire: false, use: m.use, reload: false };
}

function decide(sim: Sim, p: Person): void {
  const s = sim.s;
  const m = p.mind;
  const st = STAGES[s.stage];
  // Shoots in bursts, longer ones the better they are.
  const pause = (s.tick + p.id * 37) % 150 > 60 + 70 * m.skill;
  const near: { z: Body; d: number }[] = [];
  for (const z of [...sim.zombies(), ...s.people.filter((q) => q.turn)]) {
    const d = Math.hypot(z.x - p.x, z.y - p.y);
    if (d < 460) near.push({ z, d });
  }
  const foe = sim.target(p);
  m.fire = !!foe && !pause;
  if (foe) m.aim = Math.atan2(foe.y - p.y, foe.x - p.x) + sim.rng.range(-0.4, 0.4) * (1.15 - m.skill);
  else if (m.dx || m.dy) m.aim = Math.atan2(m.dy, m.dx);
  const close = near.filter((n) => n.d < 150).length;
  m.use = p.item === 'freeze' ? close >= 3 || near.some((n) => n.d < 60) : p.item === 'wall' ? !!foe && near.filter((n) => n.d < 230).length >= 3 : false;

  // Where to be. On the run that is wherever the way leads, in a hold a spot of one's own.
  const holding = s.phase !== 'run' && sim.goal.at(p.x, p.y) < 260;
  const stay = holding || s.phase === 'board';
  const key = s.stage * 2 + (s.phase === 'board' ? 1 : 0);
  if (stay && m.post !== key) {
    m.post = key;
    for (let n = 0; n < 20; n++) {
      const ring = s.phase === 'board' ? PAD : st.kind === 'captcha' ? CAPTCHA : null;
      if (ring) {
        const a = sim.rng.range(0, TAU);
        const r = Math.sqrt(sim.rng.next()) * ring.r * 0.75;
        m.sx = ring.x + Math.cos(a) * r;
        m.sy = ring.y + Math.sin(a) * r;
      } else {
        m.sx = (st.post.c + sim.rng.next() * st.post.w) * CELL;
        m.sy = (st.post.r + sim.rng.next() * st.post.h) * CELL;
      }
      if (sim.free(m.sx, m.sy, 14)) break;
    }
  }
  const away = Math.hypot(m.sx - p.x, m.sy - p.y);
  const fear = 75 + 65 * m.skill;
  const danger = near.some((n) => n.d < fear);
  if (stay && away < 24 && !danger) {
    m.dx = m.dy = 0;
    return;
  }
  // Tries sixteen ways to go and takes the one that gets on best and keeps the most distance.
  let best = -Infinity;
  const now = sim.goal.at(p.x, p.y);
  const line = stay && sim.sees(p, { x: m.sx, y: m.sy });
  for (let n = -1; n < 16; n++) {
    const dx = n < 0 ? 0 : Math.cos((n / 16) * TAU);
    const dy = n < 0 ? 0 : Math.sin((n / 16) * TAU);
    if (n >= 0 && (!sim.free(p.x + dx * 16, p.y + dy * 16, 14) || !sim.free(p.x + dx * 34, p.y + dy * 34, 14))) continue;
    let v = 0;
    if (line) v = (away - Math.hypot(m.sx - p.x - dx * 40, m.sy - p.y - dy * 40)) / 40;
    else {
      const [gx, gy] = sim.along(sim.goal, p.x, p.y);
      v = dx * gx + dy * gy + Math.max(-1, Math.min(1, (now - sim.goal.at(p.x + dx * 44, p.y + dy * 44)) / 14)) * 0.3;
    }
    for (const { z, d } of near) {
      if (d > fear) continue;
      const e = Math.hypot(z.x - p.x - dx * 40, z.y - p.y - dy * 40);
      v += ((e - d) / 40) * (1 - d / fear) * (z.ice || z.daze ? 0.6 : 3.2);
    }
    if (n >= 0) v += (dx * m.dx + dy * m.dy) * 0.15;
    if (v > best) { best = v; m.dx = dx; m.dy = dy; }
  }
}
