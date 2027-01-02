// The players nobody holds the keys for. They see the same state and press the same buttons as a person.
// `skill` of their team, 0 to 1, sets how soon they notice things and how often they choose well.
// They think of every basket as if it stood at y = 0; `out` turns what they want back into the real court.
import { foresee, type Ball } from '../../../shared/engine';
import { ARC, BEAT, CAN, HZ, QUICK, CLOCK, RIM, reachOf, riseOf, type Role } from './data';
import { RULES, SOLIDS, apart, beyond, canDo, has, idle, statsOf, toRim, type Input, type Player, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

interface P2 { x: number; y: number }
export interface Mind {
  x: number; y: number;
  /** Ticks until it thinks again, and how long it keeps holding the shoot button. */
  think: number; hold: number;
  /** When it will react to somebody else's shot, and how: 0 not yet, 1 hands up, 2 jump. */
  react: number; how: 0 | 1 | 2;
  drive: number; lob: number; screen: number; error: number;
  /** Sides to push to before a move, and by how many ticks it will miss the best moment to let go of a shot. */
  plan: (1 | -1)[]; slip: number;
  /** Ticks it still backs somebody down, or below 0 until it may do so again. */
  post: number;
}
export const freshMind = (): Mind => ({ x: 0, y: 0, think: 0, hold: 0, react: 0, how: 0, drive: 0, lob: -1, screen: 0, error: 0, plan: [], slip: 0, post: 0 });

const SPOTS: Record<Role, [number, number][]> = {
  PG: [[0, 10], [4.1, 9], [-4.1, 9]],
  SG: [[5.8, 7.6], [7.7, 2.5], [-6, 7.4], [2.9, 9.4]],
  SF: [[-5.8, 6.7], [-7.7, 2.7], [-4.2, 5.2], [5.2, 5.4]],
  // Out at the elbows, with a run at the rim: there is only room for one right under it.
  PF: [[3.8, 5.6], [-3.8, 5.6], [5, 3.4], [-5, 3.4]],
  C: [[-2.4, 2.6], [2.4, 2.6], [-2.3, 4.7]],
};

/** Runs to a real place. */
const to = (p: Player, x: number, y: number, near = 0.25): Input => {
  const d = hyp(x - p.x, y - p.y), i = idle();
  if (d > near) { const k = Math.min(1, d / 0.7) / d; i.x = (x - p.x) * k; i.y = (y - p.y) * k; }
  return i;
};
/** Runs to a place given as seen from the basket that `team` throws at. */
const out = (sim: Sim, team: number, p: Player, x: number, y: number, near = 0.25): Input => { const q = sim.local(team, { x, y }); return to(p, q.x, q.y, near); };
const nearest = (list: Player[], at: P2): number => Math.min(...list.map((q) => apart(q, at)));
/** How free somebody is: the distance to the closest foe who is not behind them. */
const room = (sim: Sim, p: Player): number => {
  const rim = sim.rim(p.team), far = apart(p, rim);
  return Math.min(6, ...sim.foes(p).map((q) => {
    const d = apart(p, q), ahead = ((q.x - p.x) * (rim.x - p.x) + (q.y - p.y) * (rim.y - p.y)) / (d * far || 1);
    return q.act.do === 'fall' ? 6 : ahead < -0.3 ? d + 1.5 : d;
  }));
};
/** Whether a foe stands in the way of a pass. */
const cut = (sim: Sim, p: Player, q: Player, wide = 0.75): boolean => sim.foes(p).some((f) => {
  const d = apart(p, q) || 1;
  const along = ((f.x - p.x) * (q.x - p.x) + (f.y - p.y) * (q.y - p.y)) / d;
  if (along < (wide > 0.75 ? 0.1 : 0.7) || along > d - 0.3) return false;
  return Math.abs((f.x - p.x) * (q.y - p.y) - (f.y - p.y) * (q.x - p.x)) / d < wide;
});
/** Above 0 for somebody who has thrown more than their share: a team that shares the ball is harder to guard. */
const greed = (sim: Sim, p: Player): number => { const all = [p, ...sim.mates(p)], sum = all.reduce((n, q) => n + q.tried, 0); return Math.max(-0.1, Math.min(0.16, (p.tried - (sum + 2) / all.length) * 0.02)); };
/** What a shot from here is worth on average. */
const worth = (sim: Sim, p: Player, i: Input): number => sim.odds(p, sim.shotFor(p, i)) * (beyond(sim.local(p.team, p)) ? 3 : 2);

/** Ticks until an attack has to end: its own clock, or what is left of the game. */
const ending = (sim: Sim): number => (sim.s.left > 0 ? Math.min(sim.s.clock, sim.s.left) : sim.s.clock);
const ahead = (sim: Sim, team: number): number => sim.s.score[team] - sim.s.score[1 - team];
/** The last attack of the game: the ball is kept until nobody else gets another try, and then thrown from far out. Not for a team that one basket does not help. */
const closing = (sim: Sim, team: number): boolean => { const s = sim.s; return !s.drill && s.phase === 'live' && s.left > 0 && s.left < CLOCK[s.ground] + 5 * HZ && ahead(sim, team) >= -3; };
/** Too far behind for one basket, and not long to go: threes, and soon. */
const chasing = (sim: Sim, team: number): boolean => { const s = sim.s; return !s.drill && s.left > 0 && s.left < 40 * HZ && ahead(sim, team) < -3; };

/** Only a three helps. Else whoever is free throws, from wherever that is. */
const needsThree = (sim: Sim, team: number): boolean => ahead(sim, team) === -3;
/** No time is left to look for anything better: the best there is from here, at once. */
function throwNow(sim: Sim, p: Player): Input {
  const m = p.mind, rim = sim.rim(p.team), d = sim.far(p, p.team), ux = (rim.x - p.x) / (d || 1), uy = (rim.y - p.y) / (d || 1);
  const turn = sim.foes(p).reduce((a, b) => (apart(p, a) < apart(p, b) ? a : b)), side = ux * (turn.y - p.y) - uy * (turn.x - p.x) > 0 ? -1 : 1, ways: Input[] = [idle()];
  if (room(sim, p) < 1.9) ways.push({ ...idle(), x: -ux, y: -uy }, { ...idle(), x: -uy * side, y: ux * side });
  if (d < 4 && p.dribble !== 2) ways.push({ ...idle(), x: ux, y: uy });
  Object.assign(m, { hold: 14, drive: 0, plan: [], post: Math.min(0, m.post) });
  return { ...ways.reduce((a, b) => (worth(sim, p, b) > worth(sim, p, a) ? b : a)), shoot: true };
}

/** What the one with the ball does while the last attack is not to end yet. Null when the usual is better: too close to the rim for what time there is. */
function lastShot(sim: Sim, p: Player): Input | null {
  const s = sim.s, m = p.mind, at = sim.local(p.team, p), rim = sim.rim(p.team), d = toRim(at), time = ending(sim), near = room(sim, p), three = statsOf(p).three;
  if (d < 5 && time < 3.5 * HZ) return null;
  const ux = (rim.x - p.x) / (d || 1), uy = (rim.y - p.y) / (d || 1), away: Input = { ...idle(), x: -ux, y: -uy };
  m.drive = 0; m.plan = []; m.post = Math.min(0, m.post);
  if (p.act.do === 'drive') return idle();
  // To the one who is best at it, while there is time for that.
  if (m.think <= 0) {
    m.think = 9;
    const call = sim.mates(p).find((q) => q.call > 0 && !cut(sim, p, q));
    if (call) return passTo(p, call);
    const good = (q: Player) => statsOf(q).three + Math.min(3, room(sim, q)) * 1.5 + (beyond(sim.local(q.team, q)) ? 0 : -4);
    const best = time < 5 * HZ && time > 1.5 * HZ ? sim.mates(p).filter((q) => !cut(sim, p, q) && room(sim, q) > (time < 2.6 * HZ ? 1.8 : 1.1) && sim.far(q, q.team) < 10.6).sort((a, b) => good(b) - good(a))[0] : null;
    // Round it goes before whoever guards it gets a paw on it.
    const other = time > 5 * HZ && near < 1.5 && (p.has > 60 || p.dribble === 2) ? sim.mates(p).filter((q) => !CAN[q.role].box && !cut(sim, p, q) && room(sim, q) > 1.3 && sim.far(q, q.team) > 6.7).sort((a, b) => room(sim, b) - room(sim, a))[0] : null;
    if (other) return passTo(p, other);
    if (best && good(best) > good(p) + (three > 5 ? 2 : 0.5)) return passTo(p, best);
  }
  if (p.dribble === 2) return idle();
  // A step back from somebody close, just before.
  if (time < 2.6 * HZ && time > 1.9 * HZ && near < 1.7 && p.wait <= 0 && d < 8.4 && three > 7 && sim.chance() < 0.12) return { ...away, move: true };
  // Until then to and fro, so far out that nobody comes close.
  const a = Math.max(0.45, Math.min(Math.PI - 0.45, Math.atan2(at.y - RIM.y, at.x) + Math.sin(s.tick / 45 + p.id) * 0.22)), r = ARC.r + (time > 3.6 * HZ ? 2.7 : 0.35), i = out(sim, p.team, p, Math.cos(a) * r, RIM.y + Math.sin(a) * r, 0.3);
  const k = time > 3.6 * HZ && near > 1.3 ? 0.6 : 0.85;
  return { ...i, x: i.x * k, y: i.y * k };
}

export function bot(sim: Sim, p: Player): Input {
  const i = thinks(sim, p);
  // Flat out to the rim, up the court, after a loose ball and back to whoever has got away, with some breath left to begin with.
  if (hyp(i.x, i.y) > 0.85 && !i.guard && !p.spent && (p.run || p.wind > 70)) {
    const s = sim.s, h = sim.holder, rim = sim.rim(1 - p.team);
    i.run = h === p ? p.mind.drive > 0 || sim.far(p, p.team) > 12.3 : h && h.team !== p.team ? (sim.man(p) === h ? apart(p, h) > 2.2 || h.act.do === 'drive' || h.run : apart(p, rim) > 10) : h ? sim.far(p, p.team) > 12.3 : s.fly.kind !== 'pass' && apart(p, s.ball) < 4;
  }
  return i;
}
function thinks(sim: Sim, p: Player): Input {
  const s = sim.s, m = p.mind;
  if (m.think > 0) m.think--;
  if (m.drive > 0) m.drive--;
  if (m.screen > 0) m.screen--;
  if (m.post < 0) m.post++;
  const h = sim.holder;
  if (h === p) return withBall(sim, p);
  m.hold = 0;
  if (m.post > 0) m.post = 0;
  if (!h && s.fly.kind !== 'pass') return forBall(sim, p);
  m.lob = -1;
  return s.side === p.team ? attack(sim, p, h) : defend(sim, p, h);
}

function withBall(sim: Sim, p: Player): Input {
  const s = sim.s, m = p.mind, skill = s.skill[p.team], at = sim.local(p.team, p), rim = sim.rim(p.team), d = toRim(at);
  if (p.act.do === 'rush') m.hold = 0;
  // Let go about when it should be, the better they are the closer to it.
  if (p.act.do === 'aim') m.slip = Math.round((sim.chance() + sim.chance() - 1) * (11 - skill * 8));
  // A shot, once begun, is held down.
  if (p.act.do === 'aim' || m.hold > 0) { if (m.hold > 0) m.hold--; return { ...idle(), shoot: p.act.do !== 'aim' || m.hold > 0, guard: p.pose === 'post' }; }
  if (p.act.do === 'rush') {
    // In the air: round the one who has gone up, or out to somebody who is alone.
    const up: Input = { ...idle(), shoot: !p.act.best || p.act.t < p.act.best + m.slip };
    if (p.act.t === 1) m.slip = Math.round((sim.chance() + sim.chance() - 1) * (11 - skill * 8));
    if (p.act.t !== (p.act.pre ? p.act.pre + 5 : 9) || nearest(sim.foes(p), p) > 1.2) return up;
    if ((p.act.kind === 'layup' && sim.chance() < 0.25 + skill * 0.35) || (p.act.kind === 'dunk' && sim.foes(p).some((f) => f.act.do === 'leap' && apart(f, p) < 1.3) && sim.chance() < 0.1 + skill * 0.3)) return { ...up, move: !p.was.move };
    const alone = sim.mates(p).find((q) => room(sim, q) > 2.6 && !cut(sim, p, q));
    return alone && sim.chance() < skill * 0.4 ? passTo(p, alone) : up;
  }
  if (p.act.do === 'dive') { const q = sim.mates(p).find((o) => !cut(sim, p, o)); return q && p.act.t % 9 === 0 ? passTo(p, q) : idle(); }
  // Somebody is up already: down with it to a friend instead, for those who can.
  if (p.act.do === 'shot' && has(p, 'undo') && p.act.t > 7 && p.act.t < p.act.go && sim.foes(p).some((f) => f.act.do === 'leap' && apart(f, p) < 1.5)) {
    const q = sim.mates(p).find((o) => room(sim, o) > 1.6 && !cut(sim, p, o));
    if (q) return passTo(p, q);
  }
  if (p.act.do === 'shot') return { ...idle(), shoot: p.act.t < p.act.best + m.slip };
  if (p.act.do !== 'free' && p.act.do !== 'drive') { m.plan = []; return idle(); }
  const inward: Input = { ...idle(), x: (rim.x - p.x) / (d || 1), y: (rim.y - p.y) / (d || 1) };
  // In practice the ball belongs to the player.
  if (s.drill) { const q = sim.mates(p).find((o) => s.humans.includes(o.id)); if (q) return m.think > 0 ? idle() : passTo(p, q); }
  if (!s.clear) {
    // The big ones do not carry it out themselves: they hold it up high and look for a small one who runs out. Only when nobody gets free for long they go.
    if (CAN[p.role].box && sim.mates(p).some((q) => !CAN[q.role].box)) {
      if (m.think <= 0) {
        m.think = 5;
        const waits = p.has > 40, free = (q: Player) => toRim(sim.local(q.team, q)) + Math.min(3, room(sim, q)) * 1.5 + (q.call > 0 ? 2 : 0);
        const list = sim.mates(p).filter((q) => !CAN[q.role].box && p.has > 4 && toRim(sim.local(q.team, q)) > (waits ? 4.2 : 4.6) && room(sim, q) > (waits ? 1 : 1.3) && !cut(sim, p, q, waits ? 0.9 : 1.1));
        if (list.length) return passTo(p, list.reduce((a, b) => (free(a) > free(b) ? a : b)));
      }
      if (p.has < 80 && ending(sim) > 7 * HZ) return idle();
    }
    // Out behind the arc, or to somebody who is there already.
    if (m.think <= 0) {
      m.think = 14;
      const far = sim.mates(p).filter((q) => beyond(sim.local(q.team, q)) && !cut(sim, p, q) && room(sim, q) > 1.4)[0];
      if (far && sim.chance() < 0.4 + skill * 0.3) return passTo(p, far);
    }
    const a = Math.atan2(Math.max(at.y - RIM.y, 1.5), at.x);
    return out(sim, p.team, p, Math.cos(a) * (ARC.r + 0.8), RIM.y + Math.sin(a) * (ARC.r + 0.8));
  }
  // The clock is about to run out: up with it, from wherever that is.
  const rest = ending(sim);
  if (rest < 62 + ((p.id * 7 + s.score[0]) % 16)) { if (p.act.do !== 'drive' || p.act.t > p.act.next) return throwNow(sim, p); return idle(); }
  // Little time, or nothing left but to throw: they think faster.
  if (rest < 4 * HZ || p.dribble === 2) m.think = Math.min(m.think, 6);
  // Up the whole court first: to somebody who is ahead and alone, or on foot.
  if (d > 11.7) {
    if (m.think <= 0) {
      m.think = 18 + Math.floor(sim.chance() * 14);
      const ahead = sim.mates(p).filter((q) => sim.far(q, q.team) < d - 4 && room(sim, q) > 2 && !cut(sim, p, q)).sort((a, b) => sim.far(a, a.team) - sim.far(b, b.team))[0];
      if (ahead && sim.chance() < 0.3 + skill * 0.35) return passTo(p, ahead);
      if (p.wait <= 0 && room(sim, p) < 1.8 && sim.chance() < 0.4) return { ...inward, x: inward.x + (sim.chance() - 0.5) * 1.6, move: true };
    }
    return p.dribble === 2 ? idle() : out(sim, p.team, p, p.id % 2 ? 1.8 : -1.8, 9.6, 0.5);
  }
  // With six seconds to go they look for somebody who is free; only who needs a three stays out there.
  if (closing(sim, p.team) && (needsThree(sim, p.team) || ending(sim) > 6 * HZ)) { const i = lastShot(sim, p); if (i) return i; }
  // Somebody on the way to the rim finishes there.
  if (m.drive > 0 && p.dribble !== 2 && s.clock > 0 && d < Math.max(2.7, canDo(p).dunk && sim.slams(p) ? sim.dunks(p) : 0, canDo(p).float && m.drive < 50 && room(sim, p) < 1.3 ? 4.1 : 0)) {
    m.drive = 0;
    if (worth(sim, p, inward) > 0.72 - skill * 0.05) { m.hold = 12; return { ...inward, shoot: true }; }
  }
  // To one side, to the other, and then off: what the stick did before says which move it is.
  if (m.plan.length && p.act.do === 'free' && p.dribble !== 2) {
    const a = Math.atan2(inward.y, inward.x) + m.plan[0] * 1.3, now = { ...idle(), x: Math.cos(a), y: Math.sin(a) };
    if (p.side === m.plan[0]) { m.plan.shift(); if (!m.plan.length) return { ...now, move: true }; if (m.plan[0] === p.side) return { ...idle(), x: inward.x * 0.3, y: inward.y * 0.3 }; }
    return m.plan[0] === p.side ? { ...idle(), x: inward.x * 0.3, y: inward.y * 0.3 } : now;
  }
  // One move after another, or up right after it.
  if (p.act.do === 'drive') {
    if (p.act.t === p.act.next + 1 && p.wait <= 0 && room(sim, p) < 1.9 && sim.chance() < 0.3 + statsOf(p).dribble * 0.03 + skill * 0.2) {
      const a = Math.atan2(inward.y, inward.x) + (sim.chance() < 0.5 ? 1 : -1) * 0.95;
      return { ...idle(), x: Math.cos(a), y: Math.sin(a), move: true };
    }
    if (p.act.t === p.act.next + 3 && m.drive > 0 && room(sim, p) > 1.7 && worth(sim, p, inward) > 1.02 - skill * 0.05) { m.hold = 14; return { ...(p.act.how === 'back' ? idle() : inward), shoot: true }; }
    return m.drive > 0 ? inward : idle();
  }
  // The big ones turn their back to the one who guards them close to the rim, push, and then decide: down with it, a hook, or round them.
  const big = canDo(p).hook && CAN[p.role].box && p.dribble !== 2 && d < 4.8;
  if (big && m.post === 0 && m.drive <= 0 && d > 1.6 && nearest(sim.foes(p), p) < 1.7) m.post = 45 + Math.floor(sim.chance() * 50);
  if (m.post > 0) {
    m.post--;
    if (!big) m.post = -40;
    else if (m.post > 0 && d > 1.75) return { ...inward, guard: true };
    else {
      m.post = -70;
      const r = sim.chance(), turn = Math.atan2(inward.y, inward.x) + (sim.chance() < 0.5 ? 0.75 : -0.75);
      if (d < 2) { if (worth(sim, p, inward) > 0.7) { m.hold = 14; return { ...inward, shoot: true, guard: true }; } } else if (r < 0.55 && p.wait <= 0) { m.drive = 60; return { ...idle(), x: Math.cos(turn), y: Math.sin(turn), guard: true, move: true }; } else if (r < 0.85 && d < 3.4 && worth(sim, p, idle()) > 0.7 + skill * 0.12) { m.hold = 14; return { ...idle(), shoot: true, guard: true }; }
    }
  }
  if (m.think <= 0) {
    m.think = Math.round(38 - skill * 30 + sim.chance() * 8);
    const last = closing(sim, p.team) && !needsThree(sim, p.team), late = Math.max(0, 1 - rest / ((last ? 3.2 : 7) * HZ)), stuck = p.dribble === 2 ? Math.min(0.45, p.has / 260) : 0, here = worth(sim, p, idle()), away: Input = { ...idle(), x: -inward.x, y: -inward.y }, near = room(sim, p);
    // Good players wait for a good shot; everybody takes what there is when time runs out.
    // Early in an attack nobody throws from far out, unless the ball has found somebody who is alone; the attack is there to find something better.
    const gone = (CLOCK[s.ground] - s.clock) / HZ - (s.ground === 'full' ? 2.5 : 0), alone = near > 1.6 && p.has < 60 && p.dribble === 0 && gone > 1.5, far = beyond(at) ? (alone ? -0.3 : -0.12 + 1.5 * Math.max(0, 1 - gone / 3.4)) : 0;
    // Who dunks well and has their feet free goes at the rim sooner than they throw from where they are.
    const slam = canDo(p).dunk && statsOf(p).dunk > 7.4 && p.dribble !== 2 && d > 2.2 && d < 8.5, bar = 1.27 + (slam ? 0.12 : 0) + (chasing(sim, p.team) ? (beyond(at) ? -0.45 : 0.1) : last && beyond(at) && near < 1.8 ? 0.35 : far) - (1 - skill) * 0.3 - late * 0.95 - stuck - (p.has > 150 ? 0.06 : 0) + greed(sim, p);
    // Leaning back over somebody close, if that is what this one is good at.
    const back = near < 1.6 && d > 2 && (CAN[p.role].fade || CAN[p.role].hook) ? worth(sim, p, away) : 0;
    if (back > bar - (beyond(at) ? 0 : CAN[p.role].fade ? 0.16 : 0.02) && back > here) { m.hold = 14; return { ...away, shoot: true }; }
    // Or up to the side that is away from them.
    const turn = near < 1.9 && d > 2 ? sim.foes(p).reduce((a, b) => (apart(p, a) < apart(p, b) ? a : b)) : null, s2 = turn && inward.x * (turn.y - p.y) - inward.y * (turn.x - p.x) > 0 ? -1 : 1, aside: Input = { ...idle(), x: -inward.y * s2, y: inward.x * s2 };
    const sideways = turn ? worth(sim, p, aside) : 0;
    if (sideways > here && sideways > bar - (beyond(at) ? 0 : CAN[p.role].fade ? 0.24 : 0.14)) { m.hold = 14; return { ...aside, shoot: true }; }
    if (here > bar) {
      // A fake first, now and then, if somebody is close.
      m.hold = near < 1.7 && rest > 120 && p.dribble !== 1 && sim.chance() < 0.12 + skill * 0.14 ? 4 : 14;
      return { ...idle(), shoot: true, guard: p.pose === 'post' };
    }
    // Up to somebody who is flying at the rim.
    const flier = sim.mates(p).find((q) => sim.flies(q) && apart(p, q) > 1.5 && room(sim, q) > 1.3);
    if (flier && sim.chance() < 0.1 + skill * 0.3) return passTo(p, flier);
    // Whoever asks for the ball mostly gets it.
    const call = sim.mates(p).find((q) => q.call > 0 && !cut(sim, p, q));
    if (call && sim.chance() < 0.85) return passTo(p, call);
    let best: Player | null = null, most = here + 0.06 - late * 0.1;
    for (const q of sim.mates(p)) {
      if (cut(sim, p, q) || sim.flies(q) || sim.far(q, q.team) > 11.2) continue;
      const v = worth(sim, q, idle()) + (s.humans.includes(q.id) ? 0.12 : 0) + (q.pose === 'post' ? 0.06 : 0) + (canDo(q).dunk && statsOf(q).dunk > 7.9 && room(sim, q) > 1.2 ? 0.14 : 0) + (statsOf(q).three > 5 && room(sim, q) > 1.6 && beyond(sim.local(q.team, q)) ? 0.34 : 0) - greed(sim, q) * 2 + (sim.chance() - 0.5) * (0.5 - skill * 0.35);
      if (v > most) { most = v; best = q; }
    }
    if (best && (p.has > 26 || most > 1.1) && sim.chance() < 0.55 + skill * 0.2) return passTo(p, best);
    // Past the one in front, back from them, or into the space beside them.
    if (p.dribble !== 2 && p.wait <= 0 && d > 2.2 && sim.chance() < (near < 2.4 ? 0.62 : 0.36) + statsOf(p).dribble * 0.035 + late * 0.3 + (slam ? 0.3 : 0)) {
      const side = sim.chance() < 0.5 ? 1 : -1, r = sim.chance(), a = Math.atan2(inward.y, inward.x);
      if (near < 1.7 && r < (has(p, 'back') ? 0.4 : statsOf(p).three > 6 ? 0.2 : 0.06)) { m.think = 13; return { ...away, move: true }; }
      m.drive = 90;
      if (near < 1.7 && r > 0.88) return { ...idle(), move: true };
      // Round somebody with the back turned to them.
      if (near < 1.4 && d < 6 && r > 0.45 && (has(p, 'spin') || CAN[p.role].box)) return { ...idle(), x: Math.cos(a + side * 0.7), y: Math.sin(a + side * 0.7), guard: true, move: true };
      // A row of sides, for those who can: behind the back, round, or between the legs.
      if (near < 1.9 && r > 0.2 && sim.chance() < statsOf(p).dribble * 0.07) { const t = sim.chance(), o = -side as 1 | -1, q = side as 1 | -1; m.plan = t < 0.45 ? [o, q] : t < 0.7 ? [q, o, q] : [q, q]; return inward; }
      const b = a + side * (near < 1.8 ? (r < 0.6 ? 0.95 : 0.6) : 0.15);
      return { ...idle(), x: Math.cos(b), y: Math.sin(b), move: true };
    }
    const spots = SPOTS[p.role];
    [m.x, m.y] = spots[Math.floor(sim.chance() * spots.length)];
  }
  if (p.dribble === 2) return idle();
  if (m.drive > 0) return inward;
  const i = out(sim, p.team, p, m.x, m.y, 0.5);
  return { ...i, x: i.x * 0.7, y: i.y * 0.7 };
}
function passTo(p: Player, q: Player): Input {
  const d = apart(p, q) || 1;
  return { ...idle(), x: (q.x - p.x) / d, y: (q.y - p.y) / d, pass: !p.was.pass };
}

function attack(sim: Sim, p: Player, h: Player | null): Input {
  const s = sim.s, m = p.mind, at = sim.local(p.team, p);
  if (!s.clear && h) {
    // One runs out to be found, the others make room.
    let a = Math.atan2(6, p.id % s.size === 0 ? 0.5 : at.x < 0 ? -5 : 5);
    // Along the arc, out of the shadow of whoever stands in between.
    if (!CAN[p.role].box && CAN[h.role].box && cut(sim, h, p)) a += Math.sin(s.tick / 30 + p.id * 2) * 0.6;
    if (!CAN[p.role].box) return out(sim, p.team, p, Math.cos(a) * (ARC.r + 0.9), RIM.y + Math.sin(a) * (ARC.r + 0.9), 0.4);
  }
  // Somebody is on the way to the rim: whoever waits under it steps aside and takes the foe along.
  if (h && CAN[p.role].box && toRim(at) < 4.2 && (h.mind.drive > 0 || h.act.do === 'drive' || h.run) && sim.far(h, h.team) < 8 && sim.far(h, h.team) > 1.5) return out(sim, p.team, p, at.x < 0 ? -4.8 : 4.8, 2.2, 0.3);
  // The big ones come and stand in the way of whoever guards the ball.
  if (m.screen > 0 && h) {
    const guard = sim.foes(p).reduce((a, b) => (apart(a, h) < apart(b, h) ? a : b)), side = p.x < h.x ? -1 : 1, spot = { x: guard.x + side * 0.72, y: guard.y + (sim.rim(p.team).y > h.y ? -0.1 : 0.1) };
    if (apart(p, spot) < 0.4 || p.pose === 'screen') {
      if (m.screen > 60) m.screen = 60;
      // And then to the rim, where the way is often open.
      if (m.screen === 1) { m.x = 0.6; m.y = RIM.y + 0.6; m.think = 60; }
      return { ...idle(), guard: true };
    }
    return to(p, spot.x, spot.y, 0.2);
  }
  const last = closing(sim, p.team);
  if (m.think <= 0) {
    m.think = (last ? 30 : 60) + Math.floor(sim.chance() * 70);
    if (h && !(last && ending(sim) > 6 * HZ) && CAN[p.role].box && sim.far(h, h.team) > 4.5 && sim.far(h, h.team) < 11 && h.has > 20 && sim.chance() < 0.42) { m.screen = 150; m.think = 170; return idle(); }
    const spots = SPOTS[p.role], free = (q: [number, number]) => { const w = sim.local(p.team, { x: q[0], y: q[1] }); return Math.min(3, nearest(sim.foes(p), w)) + Math.min(3.5, nearest(sim.mates(p), w)) * 1.3 + sim.chance() * 2; };
    let most = -1;
    // Who can throw from far out waits out there when that is what is needed.
    const wide = ((last && needsThree(sim, p.team)) || chasing(sim, p.team)) && statsOf(p).three > 4;
    for (const q of wide ? [...SPOTS.SG, ...SPOTS.PG] : spots) { const v = free(q) + (wide && !beyond({ x: q[0], y: q[1] }) ? -9 : 0); if (v > most) { most = v; [m.x, m.y] = q; } }
    // Cutting to the rim when the way is open.
    if (!wide && toRim(at) > 3.5 && toRim(at) < 10 && room(sim, p) > 1.6 && sim.chance() < 0.3) { m.x = at.x > 0 ? 0.6 : -0.6; m.y = RIM.y + 0.6; m.think = 60; }
  }
  return out(sim, p.team, p, m.x, m.y, 0.35);
}

function defend(sim: Sim, p: Player, h: Player | null): Input {
  const s = sim.s, m = p.mind, skill = s.skill[p.team], n = s.size, them = 1 - p.team, rim = sim.rim(them);
  let man = sim.man(p);
  if (h) {
    // Whoever is closest to the rim helps when somebody comes through alone.
    const far = apart(h, rim), way = (q: Player) => apart(q, h) + apart(q, rim) - far;
    const guarded = sim.mates(p).concat(p).some((q) => q.id % n === h.id % n && way(q) < 0.9 && q.slow <= 0 && q.act.do !== 'fall');
    const helper = [p, ...sim.mates(p)].filter((q) => q.id % n !== h.id % n).sort((a, b) => apart(a, rim) + way(a) - apart(b, rim) - way(b))[0];
    if (!guarded && helper === p && far < 5 && sim.chance() < 0.3 + skill * 0.7) man = h;
    // On a whole court whoever is back first stops the ball.
    if (!guarded && s.ground === 'full' && helper === p && far < 10) man = h;
  }
  const ball = man === h, shooting = ball && h && (h.act.do === 'aim' || h.act.do === 'shot' || (h.act.do === 'fake' && h.act.kind !== 'pass'));
  if (shooting || (h && h.act.do === 'rush' && h.act.t > 0 && apart(p, h) < 2.4)) {
    if (m.how === 0) {
      const near = apart(p, h!) < (h!.act.do === 'rush' ? 1.8 : 1.5);
      // Up so that the paw is highest when the ball is about to leave, the better the closer to it.
      m.react = Math.round(h!.act.do === 'rush' ? Math.max(3, h!.act.go - 15 - h!.act.t + (sim.chance() - 0.5) * (46 - skill * 36)) : 15 + (1 - skill) * 22 * sim.chance() + sim.chance() * 8);
      m.how = near && sim.chance() < 0.24 + skill * 0.22 + statsOf(p).block * 0.04 ? 2 : 1;
    }
    if (m.react > 0) { m.react--; if (m.how === 2 && h!.act.do === 'rush' && p.act.do === 'free') return to(p, (h!.x + h!.act.tx) / 2, (h!.y + h!.act.ty) / 2, 0.15); }
    else if (m.how === 2 && p.act.do === 'free') { m.how = 1; return { ...idle(), shoot: !p.was.shoot }; }
    else return { ...to(p, h!.x, h!.y, 0.8), move: true };
  } else m.how = 0;
  const at = sim.local(them, man), d = toRim(at) || 1, shooter = statsOf(man).three > 6 && d < 10 ? 1 : 0, safe = ball ? (d > 8.5 && !shooter ? 1.3 : 0.95) + (1 - skill) * 0.4 : Math.min(2.5 - shooter * 0.8, 1.1 + (h ? apart(man, h) : 4) * 0.16 - shooter * 0.3);
  // Between the man and the rim, a little off, as nobody guards perfectly.
  if (m.think <= 0) { m.think = 26; m.error = (sim.chance() - 0.5) * (2.6 - skill * 2.3); }
  // While the ball is far away they fall back to their own half of a whole court.
  const k = d > 13.4 ? 9.5 / d : Math.max(0.2, (d - safe) / d), ux = (man.x - rim.x) / d, uy = (man.y - rim.y) / d, lead = 0.1 + skill * 0.16;
  const gx = rim.x + (man.x + man.vx * lead - rim.x) * k - uy * m.error, gy = rim.y + (man.y + man.vy * lead - rim.y) * k + ux * m.error;
  const i = to(p, gx, gy, 0.12);
  if (ball && h) {
    const off = apart(p, { x: gx, y: gy });
    if (apart(p, h) < 1.15 && h.act.do !== 'drive' && sim.chance() < (0.003 + statsOf(p).steal * 0.0009) * (0.6 + skill)) return { ...i, pass: !p.was.pass };
    if (off < 0.9 && apart(p, h) < 2 && s.tick % 120 < 50 + skill * 60) i.guard = true;
  }
  return i;
}

/** Nobody has the ball. It is thought through once in a while where it will come down. */
function forBall(sim: Sim, p: Player): Input {
  const s = sim.s, m = p.mind, b = s.ball, st = statsOf(p), skill = s.skill[p.team];
  if (s.phase === 'tip') {
    // The one jump of the beginning: up when the ball is coming down.
    if (m.think <= 0 && b.vz < 1.4 - sim.chance() * 2.4) return { ...idle(), shoot: !p.was.shoot };
    return idle();
  }
  // Tapping it back in while up there.
  if (p.act.do === 'leap') return { ...idle(), shoot: s.side === p.team };
  if (p.act.do !== 'free') return idle();
  const end = s.fly.by >= 0 ? s.players[s.fly.by].team : 0, near = sim.local(end, p), low = b.z < 0.75 && s.fly.kind === 'loose', flat = hyp(b.x - p.x, b.y - p.y);
  // A ball on the ground that somebody else would get first is worth a dive.
  if (low && s.phase === 'live' && flat > 0.9 && flat < 2.5 && nearest(sim.foes(p), b) < flat + 0.8 && nearest(sim.mates(p), b) > flat && sim.chance() < 0.06 + skill * 0.14 + (has(p, 'scroll') ? 0.08 : 0)) return { ...idle(), pass: !p.was.pass };
  if (m.think <= 0 || m.lob < 0) {
    m.think = 10 + Math.floor((1 - skill) * 12);
    const [x, y, secs] = landing(sim, b, end, s.fly.kind === 'shot' && s.fly.good), wrong = (1 - skill) * 1.1, c = sim.court;
    m.x = Math.max(-c.half, Math.min(c.half, x + (sim.chance() - 0.5) * wrong));
    m.y = Math.max(0.4, Math.min(c.deep - 0.4, y + (sim.chance() - 0.5) * wrong));
    m.lob = secs;
  }
  const big = canDo(p).box, mates = sim.mates(p), first = mates.every((q) => apart(q, m) >= apart(p, m) - 0.01), rise = riseOf(st);
  // Up, if the ball will be within reach at the top of the jump.
  if (s.fly.touched && flat < 1.3 && b.vz < 1 && b.z > 1.9) {
    const z = b.z + b.vz * rise * 0.7 - 4.9 * (rise * 0.7) ** 2;
    if (z < reachOf(p.hero) + rise * QUICK.leap * 2.6 && sim.chance() < 0.1 + skill * 0.16 + st.board * 0.012) return { ...to(p, b.x, b.y, 0.1), shoot: !p.was.shoot };
  }
  if (first || (big && toRim(near) < 4.5) || flat < 1.6) {
    const i = to(p, m.x, m.y, 0.15);
    // Holding the place against somebody behind.
    if (big && s.fly.kind === 'shot' && apart(p, m) < 1.1 && nearest(sim.foes(p), p) < 1.2) i.guard = true;
    return i;
  }
  // The others get ready for what comes next.
  if (s.side === p.team) { const [x, y] = SPOTS[p.role][0]; return out(sim, p.team, p, x, y, 0.5); }
  const man = sim.man(p), rim = sim.rim(1 - p.team);
  return to(p, man.x * 0.75, rim.y + (man.y - rim.y) * 0.75, 0.4);
}
function landing(sim: Sim, b: Ball, team: number, good: boolean): [number, number, number] {
  const rim = sim.rim(team);
  if (good) return [rim.x, rim.y + (rim.y > 12 ? -0.5 : 0.5), 1];
  const path = foresee(b, RULES, SOLIDS[sim.s.ground], 1 / BEAT, 50, 3);
  const at = path.findIndex((q, i) => i > 0 && q.vz < 0 && q.z < 2.6 && hyp(q.x, q.y - rim.y) > 0.2);
  const q = path[at < 0 ? path.length - 1 : at];
  return [q.x, q.y, (at * 3) / BEAT];
}
