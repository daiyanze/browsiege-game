// The computer at the table. It has the same cue as the player: it looks for balls that can go in, tries a
// few ways to play them in its mind with the real rules, takes the best and then does not hit it quite right.
import { Rng } from '../../../shared/engine';
import { LEVELS, type Level } from './data';
import { Physics, type Ball, type Shot } from './physics';
import { Match, worth, type Option } from './rules';
import { hyp } from '../../../shared/content/hyp';

export interface Plan { shot: Shot; /** Which colour is meant. */ call: number; push: boolean; /** Where the white one goes first, if it is in hand. */ at: [number, number] | null }
/** One ball for one pocket. */
interface Chance { id: number; hole: number; angle: number; /** How likely somebody with a steady hand makes it. */ sure: number; far: number; cut: number; at: [number, number] | null }

const TAU = Math.PI * 2;
/** Where to send a ball so that it falls: the middle of the way in, not of the hole. */
function mouth(m: Match, hole: number): [number, number] {
  const { w, h, holes } = m.table, o = holes[hole];
  return o.x ? [Math.sign(o.x) * (w / 2 - 0.004), Math.sign(o.y) * (h / 2 - 0.004)] : [0, Math.sign(o.y) * (h / 2 + 0.012)];
}
/** Whether a ball can roll from one place to another without touching any but those two. */
function open(m: Match, ax: number, ay: number, bx: number, by: number, but: number, too = 0): boolean {
  const r2 = (2 * m.table.r * 0.99) ** 2, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
  return !m.s.balls.some((b) => {
    if (!b.on || b.id === but || b.id === too) return false;
    const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / l2));
    return (b.x - ax - dx * t) ** 2 + (b.y - ay - dy * t) ** 2 < r2;
  });
}
const erf = (x: number) => { const t = 1 / (1 + 0.3275911 * x); return 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); };

function chance(m: Match, id: number, hole: number, x: number, y: number, off: number): Chance | null {
  const { table: t } = m, o = m.get(id)!, [px, py] = mouth(m, hole), far = hyp(px - o.x, py - o.y) || 1e-6, ux = (px - o.x) / far, uy = (py - o.y) / far;
  const gx = o.x - ux * 2 * t.r, gy = o.y - uy * 2 * t.r, d = hyp(gx - x, gy - y) || 1e-6, cut = Math.acos(Math.max(-1, Math.min(1, ((gx - x) * ux + (gy - y) * uy) / d)));
  if (cut > 1.32 || Math.abs(gx) > t.w / 2 - t.r || Math.abs(gy) > t.h / 2 - t.r) return null;
  // A side pocket is hardly open from the side.
  const isSide = !t.holes[hole].x, slant = isSide ? Math.abs(uy) : Math.max(Math.abs(ux), Math.abs(uy)) > 0.985 ? 0.8 : 1;
  if (isSide && slant < 0.55) return null;
  if (!open(m, o.x, o.y, px, py, id) || !open(m, x, y, gx, gy, 0, id)) return null;
  const room = ((isSide ? t.side.gap : t.corner.gap) / 2 - t.r + 0.008) * (isSide ? slant : slant);
  const wrong = (off * d) / (2 * t.r * Math.max(0.12, Math.cos(cut))) + off * 0.5;
  return { id, hole, angle: Math.atan2(gy - y, gx - x), sure: erf(Math.atan2(room, far) / (Math.SQRT2 * wrong)), far, cut, at: null };
}
/** Everything that could go in from here, the surest first. */
export function chances(m: Match, off = 0.004): Chance[] {
  const { s, cue, table: t } = m, all: Chance[] = [], on = m.legal();
  for (const id of on) for (let hole = 0; hole < 6; hole++) {
    if (!s.hand || s.isBreak) { const c = chance(m, id, hole, cue.x, cue.y, off); if (c) all.push(c); continue; }
    // In hand: from behind the ball, nearly straight, so that the white one can still go somewhere.
    const o = m.get(id)!, [px, py] = mouth(m, hole), a = Math.atan2(o.y - py, o.x - px);
    let best: Chance | null = null;
    for (const d of [0.2, 0.4, 0.8]) for (const turn of [0, 0.3, -0.3, 0.7, -0.7]) {
      const x = o.x + Math.cos(a + turn) * d, y = o.y + Math.sin(a + turn) * d;
      if (!m.allows(x, y)) continue;
      const c = chance(m, id, hole, x, y, off);
      if (c && (!best || c.sure > best.sure)) { best = c; c.at = [x, y]; }
    }
    if (s.hand === 'd') for (let k = -5; k <= 5; k++) { const x = t.line - 0.03, y = k * 0.055; if (!m.allows(x, y)) continue; const c = chance(m, id, hole, x, y, off); if (c && (!best || c.sure > best.sure)) { best = c; c.at = [x, y]; } }
    if (best) all.push(best);
  }
  // In snooker a black is worth more trouble than a yellow.
  const weight = (c: Chance) => c.sure * (s.kind === 'snooker' && s.stage === 'colour' ? 1 + worth(c.id) * 0.07 : 1);
  return all.sort((a, b) => weight(b) - weight(a));
}
/** How good it is to be at the table now, 0 to 1. */
export const ease = (m: Match, off = 0.004): number => (m.s.hand && m.s.hand !== 'd' ? 0.95 : chances(m, off)[0]?.sure ?? 0);

const copyOf = (m: Match, only: Ball[] = m.s.balls) => new Physics(m.table, only.map((b) => ({ ...b })));
/** Spin and friction send a ball a little off its line. Finds how to aim so that it goes there anyway. */
function trueAim(m: Match, c: Chance, shot: Shot): number {
  const o = m.get(c.id)!, [px, py] = mouth(m, c.hole), want = Math.atan2(py - o.y, px - o.x), r2 = 2 * m.table.r;
  let toward = want, angle = c.angle;
  for (let n = 0; n < 2; n++) {
    const p = copyOf(m, [m.cue, o]);
    p.shoot(p.balls[0], { ...shot, angle });
    p.run(() => p.knocks.length > 0, 6);
    if (p.knocks[0]?.e !== 'hit') return c.angle;
    let e = want - Math.atan2(p.balls[1].vy, p.balls[1].vx);
    e -= Math.round(e / TAU) * TAU;
    if (Math.abs(e) > 0.5) return c.angle;
    toward += e;
    angle = Math.atan2(o.y - Math.sin(toward) * r2 - m.cue.y, o.x - Math.cos(toward) * r2 - m.cue.x);
  }
  return angle;
}

/** What a position after a shot is worth to `me`. */
function value(m: Match, me: number, was: Match, level: Level): number {
  const { s } = m;
  if (s.phase === 'frame' || s.phase === 'match') return s.winner === me ? 1000 : -1000;
  const points = s.kind === 'snooker' ? (s.score[me] - was.s.score[me] - (s.score[1 - me] - was.s.score[1 - me])) * 7 : 0;
  if (s.turn === me) return 100 + points + (level.plans ? level.plans * 60 * ease(m) : 0);
  const foul = m.news.some((n) => n.n === 'foul');
  return points - (foul ? 130 : 0) - 70 * ease(m);
}

/** Thinks about the next shot. It stops now and then, so that a page can go on drawing: call `next` until it is done. */
export function* think(m: Match, level: number, rng: Rng): Generator<undefined, Plan> {
  const L = LEVELS[level], { s } = m, me = s.turn;
  let best: Plan | null = null, most = -Infinity;
  const take = (v: number, p: Plan) => { if (v > most) { most = v; best = p; } };
  const shaky = (p: Plan): Plan => {
    const g = () => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(TAU * rng.next());
    // The break is practised.
    const k = s.isBreak ? 0.4 : 1;
    return { ...p, shot: { ...p.shot, angle: p.shot.angle + g() * L.aim * k, force: Math.max(0.05, Math.min(1, p.shot.force * (1 + g() * L.force * k))) } };
  };
  const attempt = (at: Plan['at'], shot: Shot, call: number, push = false): [number, Match] => {
    const c = m.copy();
    if (at) c.place(...at);
    if (call) c.call(call);
    c.play(shot, push);
    return [value(c, me, m, L), c];
  };

  if (s.isBreak && s.kind !== 'snooker') {
    const y = (rng.int(2) ? 1 : -1) * rng.range(0.05, 0.22), x = m.table.line - 0.03, front = s.balls.slice(1).reduce((a, b) => (b.x < a.x ? b : a));
    return shaky({ shot: { angle: Math.atan2(front.y - y, front.x - x), force: 1, side: 0, high: 0.12 }, call: 0, push: false, at: [x, y] });
  }

  // ---- what could go in ---------------------------------------------------------------------------
  const all = s.isBreak ? [] : chances(m, L.aim);
  let tries = L.tries;
  const forces = [0.48, 0.65, 0.37, 0.85], spins: [number, number][] = [[0, 0], [0, -0.7], [0, 0.7], [0.5, 0], [-0.5, 0]];
  for (const [n, c] of all.slice(0, 5).entries()) {
    if (c.sure < 0.04 || (n && c.sure < all[0].sure * 0.35)) break;
    const from = c.at ? m.copy() : m;
    if (c.at) from.place(...c.at);
    // Enough for the ball to arrive, whatever else.
    const least = Math.min(0.85, 0.32 + 0.11 * (c.far + 0.35) / Math.max(0.25, Math.cos(c.cut)));
    const ways = level === 0 ? 2 : n === 0 ? 16 : 7;
    for (let w = 0; w < ways && tries > 0; w++) {
      const [side, high] = spins[(w % 5) % (level === 2 ? 5 : 3)], force = Math.min(0.95, Math.max(least, forces[Math.floor(w / 3) % 4]));
      const shot = { angle: c.angle, force, side, high };
      shot.angle = trueAim(from, c, shot);
      const [v] = attempt(c.at, shot, c.id);
      tries--;
      take(v > 0 ? c.sure * v - (1 - c.sure) * 45 : v, { shot, call: c.id, push: false, at: c.at });
      yield;
    }
  }
  const good = most;

  // ---- otherwise leave the other one as little as possible -----------------------------------------
  if (good < (L.safe ? 42 : 12)) {
    const { cue, table: t } = m;
    if (s.canPush && L.safe && good < 15) {
      for (let n = 0; n < 8; n++) {
        const c = m.copy(), shot = { angle: rng.next() * TAU, force: rng.range(0.2, 0.45), side: 0, high: 0 };
        c.play(shot, true);
        // Neither too easy nor hopeless: the other one chooses who plays it.
        if (c.s.phase === 'choose' && !c.news.some((q) => q.n === 'foul')) take(20 - Math.abs(ease(c) - 0.45) * 40, { shot, call: 0, push: true, at: null });
        yield;
      }
    }
    const on = m.legal(), ideas: { shot: Shot; call: number }[] = [];
    const seen = on.filter((id) => m.sees(cue.x, cue.y, id)).sort((a, b) => dist(m, a) - dist(m, b)).slice(0, s.isBreak ? 15 : 4);
    for (const id of seen) {
      const o = m.get(id)!, a = Math.atan2(o.y - cue.y, o.x - cue.x), edge = Math.asin(Math.min(1, (2 * t.r) / Math.max(2 * t.r, hyp(o.x - cue.x, o.y - cue.y))));
      for (const thin of s.isBreak ? [-0.8, 0.8, -0.6, 0.6] : [0, 0.5, -0.5, 0.8, -0.8]) for (const force of s.isBreak ? [0.55, 0.64] : [0.27, 0.43, 0.6]) ideas.push({ shot: { angle: a + edge * thin, force, side: 0, high: 0 }, call: id });
    }
    if (!seen.length) {
      // Nothing in sight: off the cushions.
      const start = rng.next() * TAU;
      for (let n = 0; n < 240; n++) {
        const angle = start + (n / 240) * TAU, p = copyOf(m);
        const force = 0.6;
        p.shoot(p.balls[0], { angle, force, side: 0, high: 0 });
        let first = 0;
        p.run(() => { const k = p.knocks.at(-1); if (k?.e === 'hit') first = k.a || k.b; return !!k && k.e !== 'rail'; }, 5);
        if (on.includes(first)) ideas.push({ shot: { angle, force, side: 0, high: 0 }, call: first });
        if (n % 12 === 11) yield;
      }
    }
    rng.shuffle(ideas);
    let left = s.isBreak ? L.tries * 2 : Math.max(10, L.tries);
    for (const i of ideas) {
      if (left-- <= 0) break;
      const [v] = attempt(null, i.shot, i.call);
      // What falls by chance here is not counted on.
      take(Math.min(v, 30), { shot: i.shot, call: i.call, push: false, at: null });
      yield;
    }
  }
  if (!best) {
    const on = m.legal()[0], o = m.get(on)!;
    best = { shot: { angle: Math.atan2(o.y - m.cue.y, o.x - m.cue.x), force: 0.55, side: 0, high: 0 }, call: on, push: false, at: null };
  }
  return shaky(best);
}
const dist = (m: Match, id: number) => { const o = m.get(id)!; return hyp(o.x - m.cue.x, o.y - m.cue.y); };

/** Which of the offers the computer takes. */
export function pick(m: Match, level: number): Option {
  const { options } = m.s, has = (o: Option) => options.includes(o);
  if (has('spot')) return 'spot';
  if (has('place')) return 'place';
  const e = ease(m, LEVELS[level].aim);
  if (has('play')) {
    if (m.s.hand || m.s.free || e > 0.45) return 'play';
    if (has('replay')) return level ? 'replay' : 'play';
    return has('back') ? 'back' : level === 2 && e < 0.12 ? 'again' : 'play';
  }
  if (e > 0.4) return 'accept';
  return has('mine') ? 'mine' : 'back';
}
