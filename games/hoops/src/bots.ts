// The players nobody holds the keys for. They see the same state and press the same buttons as a person.
// `skill` of their team, 0 to 1, sets how soon they notice things and how often they choose well.
import { foresee, type Ball } from '../../../shared/engine';
import { ARC, CAN, COURT, HZ, REACH, RIM, leapOf, type Role } from './data';
import { RULES, SOLIDS, apart, beyond, idle, statsOf, toRim, type Input, type Player, type Sim } from './sim';

export interface Mind {
  x: number; y: number;
  /** Ticks until it thinks again, and how long it keeps holding the shoot button. */
  think: number; hold: number;
  /** When it will react to somebody else's shot, and how: 0 not yet, 1 hands up, 2 jump. */
  react: number; how: 0 | 1 | 2;
  drive: number; lob: number; screen: number; error: number;
}
export const freshMind = (): Mind => ({ x: 0, y: 0, think: 0, hold: 0, react: 0, how: 0, drive: 0, lob: -1, screen: 0, error: 0 });

const SPOTS: Record<Role, [number, number][]> = {
  PG: [[0, 9], [3.6, 8.1], [-3.6, 8.1]],
  SG: [[5.2, 6.8], [6.9, 2.2], [-5.4, 6.6], [2.6, 8.4]],
  SF: [[-5.2, 6], [-6.9, 2.4], [-3.4, 4.6], [4.6, 4.8]],
  PF: [[2.8, 3.4], [2.6, 5.6], [-2.8, 4.6]],
  C: [[-2, 2.6], [2, 2.6], [-1.9, 4.2]],
};

const to = (p: Player, x: number, y: number, near = 0.25): Input => {
  const d = Math.hypot(x - p.x, y - p.y);
  const i = idle();
  if (d > near) { const k = Math.min(1, d / 0.7) / d; i.x = (x - p.x) * k; i.y = (y - p.y) * k; }
  return i;
};
const nearest = (list: Player[], at: { x: number; y: number }): number => Math.min(...list.map((q) => apart(q, at)));
/** How free somebody is: the distance to the closest foe who is not behind them. */
const room = (sim: Sim, p: Player): number => Math.min(6, ...sim.foes(p).map((q) => {
  const d = apart(p, q);
  const ahead = ((q.x - p.x) * (RIM.x - p.x) + (q.y - p.y) * (RIM.y - p.y)) / (d * toRim(p) || 1);
  return ahead < -0.3 ? d + 1.5 : d;
}));
/** Whether a foe stands in the way of a pass. */
const cut = (sim: Sim, p: Player, q: Player): boolean => sim.foes(p).some((f) => {
  const d = apart(p, q) || 1;
  const along = ((f.x - p.x) * (q.x - p.x) + (f.y - p.y) * (q.y - p.y)) / d;
  if (along < 0.7 || along > d - 0.3) return false;
  return Math.abs((f.x - p.x) * (q.y - p.y) - (f.y - p.y) * (q.x - p.x)) / d < 0.75;
});
/** What a shot from here is worth on average. */
const worth = (sim: Sim, p: Player, i: Input): number => sim.odds(p, sim.shotFor(p, i)) * (beyond(p) ? 3 : 2);

export function bot(sim: Sim, p: Player): Input {
  const s = sim.s;
  const m = p.mind;
  if (m.think > 0) m.think--;
  if (m.drive > 0) m.drive--;
  if (m.screen > 0) m.screen--;
  const h = sim.holder;
  if (h === p) return withBall(sim, p);
  m.hold = 0;
  if (!h && s.fly.kind !== 'pass') return forBall(sim, p);
  m.lob = -1;
  return s.side === p.team ? attack(sim, p, h) : defend(sim, p, h);
}

function withBall(sim: Sim, p: Player): Input {
  const s = sim.s;
  const m = p.mind;
  const skill = s.skill[p.team];
  // A shot, once begun, is held down.
  if (p.act.do === 'aim' || m.hold > 0) { if (m.hold > 0) m.hold--; return { ...idle(), shoot: p.act.do !== 'aim' || m.hold > 0, guard: p.pose === 'post' }; }
  if (p.act.do !== 'free' && p.act.do !== 'drive') return idle();
  const d = toRim(p);
  const inward: Input = { ...idle(), x: (RIM.x - p.x) / (d || 1), y: (RIM.y - p.y) / (d || 1) };
  if (!s.clear) {
    // Out behind the arc, or to somebody who is there already.
    if (m.think <= 0) {
      m.think = 14;
      const out = sim.mates(p).filter((q) => beyond(q) && !cut(sim, p, q) && room(sim, q) > 1.4)[0];
      if (out && sim.chance() < 0.4 + skill * 0.3) return passTo(p, out);
    }
    const a = Math.atan2(Math.max(p.y - RIM.y, 1.5), p.x);
    return to(p, Math.cos(a) * (ARC.r + 0.8), RIM.y + Math.sin(a) * (ARC.r + 0.8));
  }
  // Somebody on the way to the rim finishes there.
  if (m.drive > 0 && d < 2.9 && p.dribble !== 2 && s.clock > 0) {
    m.drive = 0;
    if (worth(sim, p, inward) > 0.72 - skill * 0.05) { m.hold = 12; return { ...inward, shoot: true }; }
  }
  if (m.think <= 0) {
    m.think = Math.round(42 - skill * 32 + sim.chance() * 8);
    const late = Math.max(0, 1 - s.clock / (9 * HZ));
    const here = worth(sim, p, idle());
    // Good players wait for a good shot; everybody takes what there is when time runs out.
    const bar = 1.24 - (1 - skill) * 0.3 - late * 0.85 - (p.has > 150 ? 0.08 : 0);
    if (here > bar || (s.clock < 55 && d < 8.5)) {
      // A fake first, now and then, if somebody is close.
      const close = room(sim, p) < 1.7;
      m.hold = close && s.clock > 120 && p.dribble !== 1 && sim.chance() < 0.12 + skill * 0.14 ? 4 : 14;
      return { ...idle(), shoot: true, guard: p.pose === 'post' };
    }
    // Whoever asks for the ball mostly gets it.
    const call = sim.mates(p).find((q) => q.call > 0 && !cut(sim, p, q));
    if (call && sim.chance() < 0.85) return passTo(p, call);
    let best: Player | null = null;
    let most = here + 0.06 - late * 0.1;
    for (const q of sim.mates(p)) {
      if (cut(sim, p, q)) continue;
      const v = worth(sim, q, idle()) + (s.humans.includes(q.id) ? 0.12 : 0) + (q.pose === 'post' ? 0.1 : 0) + (sim.chance() - 0.5) * (0.5 - skill * 0.35);
      if (v > most) { most = v; best = q; }
    }
    if (best && (p.has > 26 || most > 1.1) && sim.chance() < 0.55 + skill * 0.2) return passTo(p, best);
    // Somewhere to go: past the one in front, or into the space beside them.
    if (p.dribble !== 2 && p.wait <= 0 && d > 2.2 && sim.chance() < 0.42 + statsOf(p).dribble * 0.035 + late * 0.3) {
      const side = sim.chance() < 0.5 ? 1 : -1;
      const a = Math.atan2(inward.y, inward.x) + side * (room(sim, p) < 1.8 ? 0.62 : 0.15);
      m.drive = 75;
      m.x = RIM.x;
      m.y = RIM.y;
      return { ...idle(), x: Math.cos(a), y: Math.sin(a), move: true };
    }
    if (CAN[p.role].hook && d < 4 && p.dribble !== 2) { m.x = RIM.x; m.y = RIM.y + 0.6; return { ...inward, guard: true }; }
    const spots = SPOTS[p.role];
    [m.x, m.y] = spots[Math.floor(sim.chance() * spots.length)];
  }
  if (p.dribble === 2) return idle();
  if (m.drive > 0) return inward;
  if (CAN[p.role].hook && d < 3.6 && nearest(sim.foes(p), p) < 1.3) return { ...inward, guard: true };
  const i = to(p, m.x, m.y, 0.5);
  return { ...i, x: i.x * 0.7, y: i.y * 0.7 };
}
function passTo(p: Player, q: Player): Input {
  const d = apart(p, q) || 1;
  return { ...idle(), x: (q.x - p.x) / d, y: (q.y - p.y) / d, pass: !p.was.pass };
}

function attack(sim: Sim, p: Player, h: Player | null): Input {
  const s = sim.s;
  const m = p.mind;
  if (!s.clear && h) {
    // One runs out to be found, the others make room.
    const a = Math.atan2(6, p.id % 3 === 0 ? 0.5 : p.x < 0 ? -5 : 5);
    if (CAN[p.role].box === false) return to(p, Math.cos(a) * (ARC.r + 0.9), RIM.y + Math.sin(a) * (ARC.r + 0.9), 0.4);
  }
  // The big ones come and stand in the way of whoever guards the ball.
  if (m.screen > 0 && h) {
    const guard = sim.foes(p).reduce((a, b) => (apart(a, h) < apart(b, h) ? a : b));
    const side = p.x < h.x ? -1 : 1;
    const [gx, gy] = [guard.x + side * 0.85, guard.y + 0.1];
    if (apart(p, { x: gx, y: gy }) < 0.45 || p.pose === 'screen') { if (m.screen > 60) m.screen = 60; return { ...idle(), guard: true }; }
    return to(p, gx, gy, 0.2);
  }
  if (m.think <= 0) {
    m.think = 70 + Math.floor(sim.chance() * 80);
    if (h && CAN[p.role].box && toRim(h) > 4.5 && h.has > 20 && sim.chance() < 0.42) { m.screen = 150; m.think = 170; return idle(); }
    const spots = SPOTS[p.role];
    const free = (q: [number, number]) => Math.min(3, nearest(sim.foes(p), { x: q[0], y: q[1] })) + Math.min(3.5, nearest(sim.mates(p), { x: q[0], y: q[1] })) * 1.3 + sim.chance() * 2;
    let most = -1;
    for (const q of spots) { const v = free(q); if (v > most) { most = v; [m.x, m.y] = q; } }
    // Cutting to the rim when the way is open.
    if (toRim(p) > 3.5 && room(sim, p) > 1.8 && sim.chance() < 0.3) { m.x = p.x > 0 ? 1.4 : -1.4; m.y = RIM.y + 1; m.think = 60; }
  }
  return to(p, m.x, m.y, 0.35);
}

function defend(sim: Sim, p: Player, h: Player | null): Input {
  const s = sim.s;
  const m = p.mind;
  const skill = s.skill[p.team];
  let man = s.players[(p.team ? 0 : 3) + (p.id % 3)];
  if (h) {
    // Whoever is closest to the rim helps when somebody comes through alone.
    const way = (q: Player) => apart(q, h) + apart(q, RIM) - toRim(h);
    const guarded = sim.mates(p).concat(p).some((q) => q.id % 3 === h.id % 3 && way(q) < 0.9 && q.slow <= 0);
    const helper = [p, ...sim.mates(p)].filter((q) => q.id % 3 !== h.id % 3).sort((a, b) => toRim(a) + way(a) - toRim(b) - way(b))[0];
    if (!guarded && helper === p && toRim(h) < 5 && sim.chance() < 0.3 + skill * 0.7) man = h;
  }
  const ball = man === h;
  const shooting = ball && h && (h.act.do === 'aim' || h.act.do === 'shot' || h.act.do === 'fake');
  if (shooting || (h && h.act.do === 'rush' && apart(p, h) < 2.4)) {
    if (m.how === 0) {
      const near = apart(p, h!) < 1.55;
      m.react = (h!.act.do === 'rush' ? 3 : 10) + Math.floor((1 - skill) * 30 + sim.chance() * 10);
      m.how = near && sim.chance() < 0.2 + skill * 0.2 + statsOf(p).block * 0.035 ? 2 : 1;
    }
    if (m.react > 0) m.react--;
    else if (m.how === 2 && p.act.do === 'free') { m.how = 1; return { ...idle(), shoot: !p.was.shoot }; }
    else return { ...to(p, h!.x, h!.y, 0.9), move: true };
  } else m.how = 0;
  const d = toRim(man) || 1;
  const safe = ball ? (d > 7.6 ? 1.35 : 1.0) + (1 - skill) * 0.4 : Math.min(3.2, 1.2 + (h ? apart(man, h) : 4) * 0.22);
  // Between the man and the rim, a little off, as nobody guards perfectly.
  if (m.think <= 0) { m.think = 26; m.error = (sim.chance() - 0.5) * (2.6 - skill * 2.3); }
  const k = Math.max(0.2, (d - safe) / d);
  const ux = (man.x - RIM.x) / d;
  const uy = (man.y - RIM.y) / d;
  const lead = 0.1 + skill * 0.16;
  const gx = RIM.x + (man.x + man.vx * lead - RIM.x) * k - uy * m.error;
  const gy = RIM.y + (man.y + man.vy * lead - RIM.y) * k + ux * m.error;
  const i = to(p, gx, gy, 0.12);
  if (ball && h) {
    const far = apart(p, { x: gx, y: gy });
    if (apart(p, h) < 1.25 && h.act.do !== 'drive' && sim.chance() < (0.003 + statsOf(p).steal * 0.0009) * (0.6 + skill)) return { ...i, pass: !p.was.pass };
    if (far < 0.9 && apart(p, h) < 2 && s.tick % 120 < 50 + skill * 60) i.guard = true;
  }
  return i;
}

/** Nobody has the ball. It is thought through once in a while where it will come down. */
function forBall(sim: Sim, p: Player): Input {
  const s = sim.s;
  const m = p.mind;
  const b = s.ball;
  const st = statsOf(p);
  const skill = s.skill[p.team];
  if (s.phase === 'tip') {
    // The one jump of the beginning: up when the ball is coming down.
    if (m.think <= 0 && b.vz < 1.4 - sim.chance() * 2.4) return { ...idle(), shoot: !p.was.shoot };
    return idle();
  }
  if (p.act.do !== 'free') return idle();
  if (m.think <= 0 || m.lob < 0) {
    m.think = 10 + Math.floor((1 - skill) * 12);
    const [x, y, secs] = landing(b, s.fly.kind === 'shot' && s.fly.good);
    const wrong = (1 - skill) * 1.1;
    m.x = Math.max(-COURT.half, Math.min(COURT.half, x + (sim.chance() - 0.5) * wrong));
    m.y = Math.max(0.4, Math.min(COURT.deep, y + (sim.chance() - 0.5) * wrong));
    m.lob = secs;
  }
  const big = CAN[p.role].box;
  const mates = sim.mates(p);
  const first = mates.every((q) => apart(q, m) >= apart(p, m) - 0.01);
  const flat = Math.hypot(b.x - p.x, b.y - p.y);
  const rise = leapOf(st) / 9.8;
  // Up, if the ball will be within reach at the top of the jump.
  if (s.fly.touched && flat < 1.35 && b.vz < 1 && b.z > 1.9) {
    const z = b.z + b.vz * rise * 0.7 - 4.9 * (rise * 0.7) ** 2;
    if (z < REACH + rise * 2.2 && sim.chance() < 0.1 + skill * 0.16 + st.board * 0.012) return { ...to(p, b.x, b.y, 0.1), shoot: !p.was.shoot };
  }
  if (first || (big && toRim(p) < 4.5) || flat < 1.6) {
    const i = to(p, m.x, m.y, 0.15);
    // Holding the place against somebody behind.
    if (big && s.fly.kind === 'shot' && apart(p, m) < 1.1 && nearest(sim.foes(p), p) < 1.3) i.guard = true;
    return i;
  }
  // The others get ready for what comes next.
  if (s.side === p.team) { const [x, y] = SPOTS[p.role][0]; return to(p, x, y, 0.5); }
  const man = s.players[(p.team ? 0 : 3) + (p.id % 3)];
  return to(p, man.x * 0.75, RIM.y + (man.y - RIM.y) * 0.75, 0.4);
}
function landing(b: Ball, good: boolean): [number, number, number] {
  if (good) return [RIM.x, RIM.y + 0.5, 1];
  const path = foresee(b, RULES, SOLIDS, 1 / HZ, 50, 3);
  const at = path.findIndex((q, i) => i > 0 && q.vz < 0 && q.z < 2.6 && Math.hypot(q.x, q.y - RIM.y) > 0.2);
  const q = path[at < 0 ? path.length - 1 : at];
  return [q.x, q.y, (at * 3) / HZ];
}
