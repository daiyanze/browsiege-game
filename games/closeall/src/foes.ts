// What the foes do. Each shows what is coming before it does it, and only a few at a time go for one hero.
import { apart } from './ground';
import { BOSS, COOKIE, DEPTH, FOE, HZ, POPUP, TIMER, VIDEO, WIDE, left, type FoeId } from './data';
import { stands, type Body, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

const DT = 1 / HZ;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Whom it goes for: somebody near, rather the player than friends. */
function target(sim: Sim, b: Body): Body | null {
  let best: Body | null = null;
  let least = Infinity;
  for (const o of sim.heroes()) {
    const d = apart(o, b) - (o.id === b.mind.foe ? 160 : 0) - (sim.led(o) ? 60 : 0) + (stands(o) ? 0 : 300);
    if (d < least) { least = d; best = o; }
  }
  b.mind.foe = best?.id ?? 0;
  return best;
}
function walk(b: Body, x: number, y: number, speed: number): void {
  const dx = x - b.x;
  const dy = y - b.y;
  const d = hyp(dx, dy);
  if (d < 6) { b.vx = b.vy = 0; return; }
  b.vx = (dx / d) * Math.min(speed, d * 8);
  b.vy = (dy / d) * Math.min(speed * 0.75, d * 8);
  b.x += b.vx * DT;
  b.y += b.vy * DT;
}
/** How many already go for the same hero. */
const busy = (sim: Sim, b: Body): number => sim.foes().filter((o) => o !== b && o.mind.foe === b.mind.foe && o.mind.go && o.act.do !== 'thrown').length;

export function foe(sim: Sim, b: Body): void {
  if (b.fuse > 0 && --b.fuse === 0) { explode(sim, b); return; }
  if (sim.suffer(b)) { b.mind.go = false; return; }
  const o = target(sim, b);
  const a = b.act;
  a.t++;
  if (!o) { b.vx = b.vy = 0; return; }
  if (b.kind === 'boss') { boss(sim, b, o); return; }
  const m = b.mind;
  const hard = sim.hard;
  if (a.do === 'rest') { b.vx = b.vy = 0; if (a.t >= a.n) { sim.begin(b, 'free'); m.go = false; m.wait = Math.round(sim.rng.range(50, 130) * hard.pause); } return; }
  if (a.do === 'wind') { b.vx = b.vy = 0; if (a.t >= a.n) { sim.begin(b, 'strike'); if (b.kind === 'cookie') sim.events.push({ e: 'rolled', id: b.id }); } return; }
  if (a.do === 'strike') { strike(sim, b); return; }

  if (m.wait > 0) m.wait--;
  if (--m.think <= 0) { m.think = 40 + sim.rng.int(50); m.side = Math.sign(b.x - o.x) || 1; m.off = sim.rng.range(-110, 110); }
  const { walk: speed } = FOE[b.kind as FoeId];
  const dx = o.x - b.x;
  const dy = o.y - b.y;
  if (Math.abs(dx) > 8) b.face = Math.sign(dx);
  if (!m.go && m.wait <= 0 && b.inside && busy(sim, b) < hard.at) m.go = true;
  const wind = (n: number) => { sim.begin(b, 'wind', Math.round(n * hard.wind)); sim.events.push({ e: 'wind', id: b.id }); };

  // First of all in: nobody waits outside, where they cannot be reached.
  if (!b.inside) { const [l, r] = sim.bounds(); walk(b, clamp(b.x, l + 130, r - 130), b.y, speed * 1.2); return; }
  if (b.kind === 'timer') {
    // It just comes, and once it is close it cannot be stopped any more, only be thrown at its friends.
    if (!b.fuse && b.inside && apart(o, b) < 150 && stands(o)) { b.fuse = Math.round(TIMER.fuse * hard.wind); sim.events.push({ e: 'lit', id: b.id }); }
    if (b.fuse && apart(o, b) < 80) { b.vx = b.vy = 0; return; }
    walk(b, o.x + m.side * 60, o.y + m.off * 0.2, b.fuse ? speed * 0.62 : speed);
    return;
  }
  if (!m.go) { walk(b, o.x + m.side * (b.kind === 'video' ? 470 : 270), clamp(o.y + m.off, 10, DEPTH), speed * 0.7); return; }
  if (!stands(o)) { walk(b, o.x + m.side * 210, o.y + m.off, speed * 0.7); return; }
  if (b.kind === 'popup') {
    if (Math.abs(dx) < 104 && Math.abs(dy) < 20) { wind(POPUP.wind); return; }
    walk(b, o.x + m.side * 86, o.y, speed);
  } else if (b.kind === 'cookie') {
    if (Math.abs(dy) < 14 && Math.abs(dx) > 150 && Math.abs(dx) < 560) { wind(COOKIE.wind); return; }
    walk(b, o.x + m.side * 330, o.y, speed);
  } else {
    if (Math.abs(dy) < 14 && Math.abs(dx) > 200 && Math.abs(dx) < 720) { wind(VIDEO.wind); return; }
    walk(b, o.x + m.side * 440, o.y, speed);
  }
}

function strike(sim: Sim, b: Body): void {
  const a = b.act;
  if (b.kind === 'popup') {
    b.x += b.face * 150 * DT;
    sim.sweep(b, POPUP.blow, a.hit);
    if (a.t >= POPUP.live) sim.begin(b, 'rest', POPUP.rest);
  } else if (b.kind === 'cookie') {
    b.vx = b.face * COOKIE.speed;
    b.x += b.vx * DT;
    sim.sweep(b, COOKIE.blow, a.hit);
    const [l, r] = sim.bounds();
    if (a.t >= COOKIE.live || a.hit.length || b.x < l + 50 || b.x > r - 50) { b.vx = 0; sim.begin(b, 'rest', COOKIE.rest); }
  } else {
    sim.s.things.push({ id: sim.s.nextId++, kind: 'note', x: b.x + b.face * 60, y: b.y, z: 52, vx: b.face * VIDEO.speed, t: VIDEO.life, by: b.id, hit: [] });
    sim.events.push({ e: 'note', id: b.id });
    sim.begin(b, 'rest', VIDEO.rest);
  }
}

function explode(sim: Sim, b: Body): void {
  sim.shock(b, b.x, b.y, TIMER.r, TIMER.blow, 'timer');
  // Its friends are not spared. Whoever hit it last gets the credit.
  const by = sim.find(b.lastBy) ?? sim.me;
  const lag = by.lag;
  for (const o of sim.foes()) if (o !== b && o.z < 130 && apart(o, b) < TIMER.r) sim.strike(by, o, { ...TIMER.blow, dmg: TIMER.foes }, Math.sign(o.x - b.x) || 1);
  by.lag = lag;
  b.hp = 0;
  sim.gone(b);
}

function boss(sim: Sim, b: Body, o: Body): void {
  const a = b.act;
  const m = b.mind;
  const s = sim.s;
  const angry = m.off === 1;
  const wind = (what: number, n: number, x = 0, y = 0) => { sim.begin(b, 'wind', what, x, y); m.think = Math.round(n * sim.hard.wind * (angry ? 0.82 : 1)); sim.events.push({ e: 'wind', id: b.id }); };
  if (a.do === 'dazed') { b.vx = b.vy = 0; if (a.t >= BOSS.dazed) sim.begin(b, 'free'); return; }
  if (a.do === 'rest') { b.vx = b.vy = 0; if (a.t >= a.n) { sim.begin(b, 'free'); m.wait = Math.round(sim.rng.range(30, 80) * sim.hard.pause * (angry ? 0.6 : 1)); } return; }
  if (a.do === 'restart') {
    if (a.t < BOSS.restart.wind) return;
    sim.begin(b, 'rest', BOSS.restart.rest);
    m.off = 1;
    sim.shock(b, b.x, b.y, BOSS.restart.r, BOSS.restart.blow, 'restart');
    return;
  }
  if (!m.off && b.hp < b.max * BOSS.restart.at && a.do !== 'strike') { b.guard = 0; sim.begin(b, 'restart'); sim.events.push({ e: 'restart', id: b.id }); return; }
  if (a.do === 'wind') {
    b.vx = b.vy = 0;
    if (a.t < m.think) return;
    if (a.n === 2) { sim.arrive('popup', angry ? 3 : 2, 'top'); if (angry) sim.arrive('cookie', 1, 'both'); sim.begin(b, 'rest', BOSS.call.rest); return; }
    sim.begin(b, 'strike', a.n, a.x, a.y);
    if (a.n === 0) { sim.events.push({ e: 'leap', id: b.id }); b.vx = (a.x - b.x) / (BOSS.leap.fly * DT); b.vy = (a.y - b.y) / (BOSS.leap.fly * DT); } else sim.events.push({ e: 'rolled', id: b.id });
    return;
  }
  if (a.do === 'strike') {
    if (a.n === 0) {
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.z = Math.sin((Math.min(a.t, BOSS.leap.fly) / BOSS.leap.fly) * Math.PI) * 330;
      if (a.t >= BOSS.leap.fly) { b.z = 0; b.vx = b.vy = 0; sim.begin(b, 'rest', BOSS.leap.rest); sim.shock(b, b.x, b.y, BOSS.leap.r, BOSS.leap.blow, 'boss'); }
      return;
    }
    b.vx = b.face * BOSS.charge.speed;
    b.x += b.vx * DT;
    sim.sweep(b, BOSS.charge.blow, a.hit);
    const l = left(s.at);
    if (a.t >= BOSS.charge.live || b.x < l + 110 || b.x > l + WIDE - 110) { b.x = clamp(b.x, l + 110, l + WIDE - 110); b.vx = 0; sim.begin(b, 'rest', BOSS.charge.rest); }
    return;
  }
  // Free: comes closer, then picks one of its three.
  b.face = Math.sign(o.x - b.x) || b.face;
  if (m.wait-- > 0) { walk(b, o.x - b.face * 260, o.y, FOE.boss.walk * (angry ? 1.4 : 1)); return; }
  const few = sim.foes().length < BOSS.call.most;
  const roll = sim.rng.next();
  if (few && roll < 0.24 && m.side !== 2) { m.side = 2; wind(2, BOSS.call.wind); return; }
  m.side = 0;
  if (roll < 0.62) wind(0, BOSS.leap.wind, clamp(o.x, left(s.at) + 120, left(s.at) + WIDE - 120), o.y);
  else if (Math.abs(o.y - b.y) > 40) { m.wait = 12; walk(b, b.x, o.y, 260); } else wind(1, BOSS.charge.wind);
}
