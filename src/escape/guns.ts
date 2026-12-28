// What people shoot with. The first three are the escape's own, the next ten come from the popup tide
// and the last eight from the shooter "拆包",
// with their numbers made for a crowd that must be kept away rather than shot down.
import { GATE, WALL } from './map';
import type { Body, Person, Popup, Sim } from './sim';

export type GunKind = 'rifle' | 'shotgun' | 'smg' | 'hammer' | 'shield' | 'rocket' | 'dart' | 'loadBeam' | 'pinMine' | 'webCrawler' | 'wifiRouter' | 'scrollSaw' | 'lagGun'
  | 'capsLock' | 'copyPaste' | 'massMail' | 'endless' | 'magnifier' | 'cursor' | 'firewall' | 'flooder';
export interface Gun {
  dmg: number;
  /** Shots a second, and how many before reloading; 0 for one that never has to. */
  rate: number; mag: number; reload: number;
  push: number; range: number; spread: number; pellets: number;
  /** Share of the usual walking speed. */
  pace: number;
  /** Works only up close. Teammates leave these alone. */
  near?: boolean;
}
const gun = (dmg: number, rate: number, mag: number, reload: number, push: number, range: number, more: Partial<Gun> = {}): Gun => ({ dmg, rate, mag, reload, push, range, spread: 0, pellets: 1, pace: 1, ...more });
export const GUNS: Record<GunKind, Gun> = {
  rifle: gun(11, 7.5, 30, 1.6, 95, 430, { spread: 0.05 }),
  shotgun: gun(10, 1.5, 7, 1.9, 75, 270, { spread: 0.2, pellets: 7 }),
  smg: gun(9, 13, 70, 2.6, 62, 380, { spread: 0.09, pace: 0.93 }),
  /** Hits everything around. */
  hammer: gun(42, 1.45, 0, 0, 300, 76, { near: true, pace: 1.06 }),
  /** Two shields go round for as long as it is held. `dmg` is for each tenth of a second. */
  shield: gun(9, 10, 100, 2.4, 260, 84, { near: true, pace: 1.03 }),
  rocket: gun(78, 1.15, 5, 2.1, 350, 380),
  /** Out and back, through everybody. */
  dart: gun(21, 1.6, 8, 1.5, 120, 270),
  /** Through everybody in a line. */
  loadBeam: gun(52, 1.3, 6, 2, 150, 470),
  /** Lies in wait. */
  pinMine: gun(80, 1.5, 6, 2.2, 320, 150),
  webCrawler: gun(13, 1.2, 3, 3.6, 90, 330),
  wifiRouter: gun(30, 1.35, 10, 1.8, 390, 128, { near: true }),
  scrollSaw: gun(11, 9, 110, 2.2, 60, 78, { near: true, pace: 1.03 }),
  lagGun: gun(12, 6.5, 28, 1.5, 60, 400, { spread: 0.04 }),
  capsLock: gun(38, 2.9, 7, 1.4, 190, 430, { spread: 0.03, pace: 1.03 }),
  copyPaste: gun(12, 10.5, 40, 2.1, 80, 340, { spread: 0.09, pace: 1.03 }),
  massMail: gun(11, 3.4, 9, 2, 78, 270, { spread: 0.22, pellets: 7, pace: 0.97 }),
  endless: gun(8, 16, 90, 2.3, 60, 380, { spread: 0.08 }),
  magnifier: gun(15, 7.5, 30, 1.7, 105, 560, { spread: 0.02, pace: 0.97 }),
  /** One bullet, a long way. */
  cursor: gun(95, 1.25, 8, 1.6, 330, 640, { spread: 0.008, pace: 1.05 }),
  firewall: gun(42, 4.4, 26, 2.2, 170, 560, { spread: 0.02, pace: 0.92 }),
  flooder: gun(12, 11.5, 150, 3.4, 85, 430, { spread: 0.08, pace: 0.86 }),
};
export const KINDS = Object.keys(GUNS) as GunKind[];
/** What lies about. Everybody starts with the rifle. */
export const FOUND = KINDS.filter((k) => k !== 'rifle');

/** Reach of explosions, seconds a pin and a crawler last, and how many of each one person can have out. */
export const BLAST = 80;
export const PIN = { reach: 68, secs: 16, arm: 0.4, most: 8 };
export const CRAWLER = { speed: 235, secs: 9, bite: 0.4, most: 3, sight: 300 };
/** The grenade: how far it flies, seconds until it goes off, reach, damage and push. */
export const NADE = { far: 190, fuse: 0.75, reach: 125, dmg: 120, push: 380 };
const LAGGED = 1.8;
const SPEED = { rocket: 640, dart: 560 };
/** Where the shields are at a given step. */
export const ORBIT = 50;
export const orbit = (tick: number, n: number): number => tick * 0.12 + n * Math.PI;

/** Something on its way, or lying in wait. */
export interface Bolt { id: number; kind: 'rocket' | 'dart' | 'pin' | 'crawler' | 'nade'; owner: number; x: number; y: number; ox: number; oy: number; dx: number; dy: number; t: number; cd: number; back: boolean; hit: number[] }

const reach = (z: Body) => ('kind' in z ? [14, 12, 19][(z as Popup).kind] : 14);

export function launch(sim: Sim, p: Person, kind: Bolt['kind'], t: number, most = 99): void {
  const { s } = sim;
  const mine = s.bolts.filter((b) => b.kind === kind && b.owner === p.id);
  if (mine.length >= most) s.bolts.splice(s.bolts.indexOf(mine[0]), 1);
  const [dx, dy] = [Math.cos(p.aim), Math.sin(p.aim)];
  const d = Math.min(kind === 'pin' ? 34 : 18, Math.max(0, sim.ray(p.x, p.y, dx, dy, 40) - 8));
  const [x, y] = [p.x + dx * d, p.y + dy * d];
  s.bolts.push({ id: s.next++, kind, owner: p.id, x, y, ox: x, oy: y, dx, dy, t, cd: 0, back: false, hit: [] });
}

/** Everybody around a place gets hurt and thrown away from it. */
function blast(sim: Sim, x: number, y: number, r: number, dmg: number, push: number, by: Person): void {
  for (const z of sim.zombies()) {
    const d = Math.hypot(z.x - x, z.y - y);
    if (d > r + reach(z) || !sim.sees({ x, y }, z)) continue;
    const v = push * (1 - 0.4 * (d / r));
    sim.hurt(z, dmg * (1 - 0.35 * Math.min(1, d / r)), ((z.x - x) / (d || 1)) * v, ((z.y - y) / (d || 1)) * v, by);
  }
}

/** The kinds that do not shoot bullets. False for the others. */
export function special(sim: Sim, p: Person, g: Gun, dmg: number): boolean {
  const k = p.gun;
  const from = { x: p.x, y: p.y };
  const at = (z: Body) => { const d = Math.hypot(z.x - p.x, z.y - p.y) || 1; return { d, x: (z.x - p.x) / d, y: (z.y - p.y) / d }; };
  let to: [number, number][] = [];
  if (k === 'rocket' || k === 'dart') launch(sim, p, k, k === 'rocket' ? g.range / SPEED.rocket + 0.1 : g.range / SPEED.dart);
  else if (k === 'pinMine') launch(sim, p, 'pin', PIN.secs, PIN.most);
  else if (k === 'webCrawler') launch(sim, p, 'crawler', CRAWLER.secs, CRAWLER.most);
  else if (k === 'loadBeam') {
    const [dx, dy] = [Math.cos(p.aim), Math.sin(p.aim)];
    const far = sim.ray(p.x, p.y, dx, dy, g.range);
    to = [[p.x + dx * far, p.y + dy * far]];
    for (const z of sim.zombies()) {
      const along = (z.x - p.x) * dx + (z.y - p.y) * dy;
      if (along > 0 && along < far + 10 && Math.abs((z.x - p.x) * dy - (z.y - p.y) * dx) < reach(z) + 13) sim.hurt(z, dmg, dx * g.push, dy * g.push, p);
    }
  } else if (k === 'hammer' || k === 'wifiRouter' || k === 'scrollSaw') {
    for (const z of sim.zombies()) {
      const { d, x, y } = at(z);
      if (d > g.range + reach(z) * 0.5 || !sim.sees(from, z)) continue;
      if (k === 'scrollSaw' && x * Math.cos(p.aim) + y * Math.sin(p.aim) < 0.7) continue;
      sim.hurt(z, dmg, x * g.push, y * g.push, p);
    }
  } else if (k === 'shield') {
    for (let n = 0; n < 2; n++) {
      const a = orbit(sim.s.tick, n);
      const [sx, sy] = [p.x + Math.cos(a) * ORBIT, p.y + Math.sin(a) * ORBIT];
      for (const z of sim.zombies()) if (Math.hypot(z.x - sx, z.y - sy) < 24 + reach(z)) { const { x, y } = at(z); sim.hurt(z, dmg, x * g.push, y * g.push, p); }
    }
  } else return false;
  sim.events.push({ t: 'shot', x: p.x + Math.cos(p.aim) * 22, y: p.y + Math.sin(p.aim) * 22, to, gun: k, id: p.id });
  return true;
}
/** What a bullet of this gun does besides. */
export function after(p: Person, z: Body): void {
  if (p.gun === 'lagGun') z.mire = Math.max(z.mire, LAGGED);
}

/** One step of everything on its way. */
export function bolts(sim: Sim, dt: number): void {
  const { s } = sim;
  if (!s.bolts.length) return;
  for (const b of s.bolts) {
    const p = s.people[b.owner];
    const power = (k: GunKind) => GUNS[k].dmg * sim.power(p);
    [b.ox, b.oy] = [b.x, b.y];
    b.t -= dt;
    b.cd = Math.max(0, b.cd - dt);
    if (!p.human || p.escaped || b.y > s.crash) { b.t = 0; continue; }
    if (b.kind === 'nade') {
      const v = (NADE.far / NADE.fuse) * dt;
      const ok = (x: number, y: number) => ![WALL, GATE].includes(sim.cell(x, y));
      if (ok(b.x + b.dx * v, b.y + b.dy * v)) { b.x += b.dx * v; b.y += b.dy * v; }
      if (b.t > 0) continue;
      blast(sim, b.x, b.y, NADE.reach, NADE.dmg * sim.power(p), NADE.push, p);
      sim.events.push({ t: 'boom', x: b.x, y: b.y, r: NADE.reach, id: p.id });
    } else if (b.kind === 'rocket') {
      b.x += b.dx * SPEED.rocket * dt;
      b.y += b.dy * SPEED.rocket * dt;
      const v = sim.cell(b.x, b.y);
      if (b.t > 0 && v !== WALL && v !== GATE && !sim.zombies().some((z) => Math.hypot(z.x - b.x, z.y - b.y) < reach(z) + 10)) continue;
      b.t = 0;
      // Not inside the wall it hit, or nobody would be in sight of it.
      const [x, y] = [b.x - b.dx * 14, b.y - b.dy * 14];
      blast(sim, x, y, BLAST, power('rocket'), GUNS.rocket.push, p);
      sim.events.push({ t: 'boom', x, y, r: BLAST, id: p.id });
    } else if (b.kind === 'dart') {
      if (!b.back && (b.t <= 0 || [WALL, GATE].includes(sim.cell(b.x + b.dx * 12, b.y + b.dy * 12)))) { b.back = true; b.hit = []; }
      if (b.back) {
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d < 20) { b.t = 0; continue; }
        [b.dx, b.dy] = [(p.x - b.x) / d, (p.y - b.y) / d];
        b.t = 1;
      }
      b.x += b.dx * SPEED.dart * dt;
      b.y += b.dy * SPEED.dart * dt;
      for (const z of sim.zombies()) if (!b.hit.includes(z.id) && Math.hypot(z.x - b.x, z.y - b.y) < reach(z) + 12) {
        b.hit.push(z.id);
        const d = Math.hypot(z.x - p.x, z.y - p.y) || 1;
        sim.hurt(z, power('dart'), ((z.x - p.x) / d) * GUNS.dart.push, ((z.y - p.y) / d) * GUNS.dart.push, p);
      }
    } else if (b.kind === 'pin') {
      if (b.t > PIN.secs - PIN.arm || !sim.zombies().some((z) => Math.hypot(z.x - b.x, z.y - b.y) < reach(z) + 14)) continue;
      b.t = 0;
      blast(sim, b.x, b.y, PIN.reach, power('pinMine'), GUNS.pinMine.push, p);
      sim.events.push({ t: 'boom', x: b.x, y: b.y, r: PIN.reach, id: p.id });
    } else {
      let foe: Body | null = null;
      let best = CRAWLER.sight;
      for (const z of sim.zombies()) { const d = Math.hypot(z.x - b.x, z.y - b.y); if (d < best && sim.sees(b, z)) { best = d; foe = z; } }
      const to = foe || { x: p.x - Math.cos(p.aim) * 30, y: p.y - Math.sin(p.aim) * 30 };
      const d = Math.hypot(to.x - b.x, to.y - b.y) || 1;
      [b.dx, b.dy] = [(to.x - b.x) / d, (to.y - b.y) / d];
      if (d > (foe ? reach(foe) + 6 : 16)) {
        const v = CRAWLER.speed * dt;
        const ok = (x: number, y: number) => ![WALL, GATE].includes(sim.cell(x, y));
        if (ok(b.x + b.dx * v, b.y)) b.x += b.dx * v;
        if (ok(b.x, b.y + b.dy * v)) b.y += b.dy * v;
      } else if (foe && !b.cd) {
        b.cd = CRAWLER.bite;
        sim.hurt(foe, power('webCrawler'), b.dx * GUNS.webCrawler.push, b.dy * GUNS.webCrawler.push, p);
      }
    }
  }
  s.bolts = s.bolts.filter((b) => b.t > 0 || (b.kind === 'dart' && !b.back));
}
