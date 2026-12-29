// The page of the sea battle: the bridge, the spyglass, the panels and the clock.
import { Keys, Loop, Menu, Pad, Thumbs, keep, kept, onPress } from '../engine';
import { CAST, type HeroId } from '../content/cast';
import { Mind, mark, sail } from './bots';
import { CHARTS, type ChartId } from './chart';
import { glide, type Squad } from './air';
import { DROP, DUELS, EDGE, FEWS, FULL, GUARD, HULL, HZ, KINDS, KM, KNOT, PLANES, SKILL, SMOKE, SQUAD, STOP, TEAM, WING, type Ammo, type Kind, type Mode, type Plane } from './data';
import { Sim, half, idle, wrap, type Order, type Setup, type Ship } from './sim';
import { PAINTS, coat, loadAnimals, portrait, wears, type Dress, type Paint } from './dress';
import { across, sound, type Sound } from './sound';
import { View } from './view';
import { SIGNS, T, heroName, stars as score, type Said } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string): E => document.getElementById(id) as E;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ME = 0;
const canvas = $<HTMLCanvasElement>('stage'), over = $<HTMLCanvasElement>('marks'), g = over.getContext('2d')!;
let view: View;
try { view = new View(canvas); } catch (e) { $('title').innerHTML = `<h1>${T.title}</h1><p>${T.no3d}</p>`; throw e; }

let mode: 'title' | 'dress' | 'play' | 'pause' | 'done' = 'title';
let sim: Sim;
let endIn = 0;

// ---- what is in the player's hands: keys and mouse, a gamepad or two thumbs --------------------------
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
/** The same thing said for whatever is in use just now. */
const say = ([keys, pads, thumb]: Said): string => (pad.active ? pad.fill(pads) : touch ? thumb : keys);
function setTouch(on: boolean): void { if (touch === on) return; touch = on; hints(); }
type Act = 'port' | 'starboard' | 'fast' | 'slow' | 'score';
type Button = 'fire' | 'scope' | 'zoom' | 'lock' | 'more' | 'less' | 'map' | 'pause' | 'k0' | 'k1' | 'k2' | 'k3' | 'k4' | 'k5';
const REACH = 46;
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => { sound.wake(); setTouch(true); }, REACH, 0.42);
document.body.addEventListener('touchstart', () => setTouch(true), { passive: true, capture: true });
const pad = new Pad<'fire' | 'score'>({ r2: 'fire', l1: 'score' }, () => mode === 'play' && !!$('chart').hidden, (lost) => {
  if (pad.active) { sound.wake(); mouse.down = false; touch = false; }
  hints();
  if (lost && mode === 'play') pause();
});
const menu = new Menu(pad, () => (mode === 'play' ? null : $({ title: 'title', dress: 'outfit', pause: 'paused', done: 'done' }[mode])), () => { if (mode === 'dress') $('dressed').click(); else if (mode === 'pause') $('on').click(); });

// ---- what is kept ------------------------------------------------------------------------------
const last = kept('blockade');
const one = <V>(v: unknown, of: readonly V[], or: V): V => (of.includes(v as V) ? (v as V) : or);
const set = { kind: one<Kind>(last.kind, KINDS, 'ca'), mode: one<Mode>(last.mode, ['duel', 'few'], 'duel'), duel: one<number>(last.duel, DUELS, 9), few: one<number>(last.few, [0, 1, 2], 1), chart: one<ChartId>(last.chart, CHARTS, 'strip'), level: one<number>(last.level, [0, 1, 2], 1), flag: one<HeroId>(last.flag, CAST, 'badger'), paint: one<Paint>(last.paint, PAINTS, 'badger') };
/** The player wears what was picked, everybody else what suits them. */
const suit = (s: Ship): Dress => (s.id === ME ? { flag: set.flag, paint: set.paint } : wears(s.hero, s.id));
const best = (last.best && typeof last.best === 'object' ? last.best : {}) as Record<string, number>;
const save = (): void => keep('blockade', { ...set, best });
const setup = (seed: number, watch = false): Setup => ({ seed, mode: set.mode, size: set.mode === 'duel' ? set.duel : set.few, chart: set.chart, kind: set.kind, hero: set.flag, level: set.level, watch });

// ---- the bridge: what the player does ------------------------------------------------------------
const keys = new Keys<Act>({ KeyA: 'port', ArrowLeft: 'port', KeyD: 'starboard', ArrowRight: 'starboard', KeyW: 'fast', ArrowUp: 'fast', KeyS: 'slow', ArrowDown: 'slow', Tab: 'score' }, () => mode === 'play');
const cam = { yaw: 0, pitch: -0.12, off: 0, tip: 0, free: false, scope: false, zoom: 1 };
const ZOOMS = [14, 8, 4.8, 3];
const want = { bell: FULL, helm: 0, ammo: 'he' as Ammo, torp: false, wide: false, fire: 0 as 0 | 1 | 2, control: false, use: [false, false] as [boolean, boolean], launch: null as Plane | null, strike: false, home: false };
/** The player's planes, while they are out. Then the view goes with them and the ship keeps its course. */
/** What the stick, the left thumb and the buttons ask for: to the side, and faster. */
const hand = { side: 0, push: 0, down: new Set<Button>(), next: 0, plane: 0, x: 0, z: 0 };
const wing = (): Squad | null => (mode !== 'title' && mode !== 'dress' && me()?.alive && me().kind === 'cv' ? sim.air.of(me()) : null);
/** After the last ones have let go one still sees what comes of it. */
let after = { x: 0, y: 0, z: 0, yaw: 0, left: 0 };
/** They were called back: then there is nothing more to watch. */
let recalled = false;
let lock = -1;
let pilot: Mind | null = null;
let watching = -1;
let mouse = { down: false, at: 0, last: -1e9, next: 0, x: 0, y: 0, inside: false };
let locked = false;
/** We gave the mouse back ourselves, for the large chart or a panel. */
let freed = false;
function release(): void { if (document.pointerLockElement === canvas) { freed = true; document.exitPointerLock(); } }
/** Where the guns are meant to hit just now, and at what distance. */
let aim: { x: number; z: number; y: number; far: number; secs: number; foe: Ship | null; auto: boolean } | null = null;

const me = (): Ship => sim.ships[ME];
const playing = (): boolean => mode === 'play' && me().alive && !sim.over;
function grab(): void {
  if (touch || pad.active) return;
  if ((document.pointerLockElement === canvas && !freed) || !canvas.requestPointerLock) return;
  try { (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* Frames may forbid it. Then the mouse turns the view as it is, and the edges keep turning it. */ }
}
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === canvas;
  // Escape takes the lock away without telling us about the key.
  if (locked && !now && !freed && mode === 'play') pause();
  if (!now) freed = false;
  locked = now;
});
addEventListener('mousemove', (e) => {
  if (touch) return;
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
  if (mode !== 'play' || !$('chart').hidden || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
  turn(e.movementX, e.movementY);
});
document.documentElement.addEventListener('mouseleave', () => { mouse.inside = false; });
function turn(dx: number, dy: number): void {
  const k = 0.0019 * (cam.scope ? (ZOOMS[cam.zoom] / 50) * 1.15 : 1);
  if (cam.free) { cam.off += dx * k; cam.tip = clamp(cam.tip - dy * k, -0.7, 0.5); return; }
  cam.yaw = wrap(cam.yaw + dx * k);
  cam.pitch = clamp(cam.pitch - dy * k * (cam.scope ? 0.7 : 1), cam.scope ? -0.2 : -0.9, 0.22);
}
canvas.addEventListener('mousedown', (e) => {
  setTouch(false);
  if (mode !== 'play') return;
  grab();
  if (e.button === 2) { cam.free = true; return; }
  if (e.button) return;
  const now = performance.now(), all = now - mouse.last < 300;
  mouse.last = all ? -1e9 : now;
  mouse.down = true; mouse.next = 0.35;
  trigger(all);
});
/** Fires one turret or all, or tells the planes to begin or to let go. */
function trigger(all: boolean): void {
  if (!me().alive) { next(); return; }
  if (me().kind === 'cv') {
    if (wing()) want.strike = true;
    else if (after.left > 0) after.left = 0;
    else if (pad.active) takeOff(PLANES[hand.plane]);
    else { tell(say(T.fly.take), 2.5); sound.play('dry', 0.7); }
    return;
  }
  want.fire = all ? 2 : 1;
  if (playing()) tryFire();
}
/** Picks what is fired, or sends the planes of that place. Torpedoes once more: close together or spread out. */
function arm(i: number): void {
  if (me().kind === 'cv') { takeOff(PLANES[i]); return; }
  if (i < 2) { want.torp = false; want.ammo = i ? 'ap' : 'he'; } else {
    if (!me().tubes.length) return;
    if (want.torp) want.wide = !want.wide;
    want.torp = true; if (cam.scope) scope(false);
  }
  sound.play('pick');
}
function ring(by: number): void { const n = clamp(want.bell + by, 0, FULL); if (n !== want.bell) { want.bell = n; sound.play('bell', 0.6); } }
function locks(): void { const f = aimed(0.5); lock = f && f.id !== lock ? f.id : -1; if (lock >= 0) sound.play('pick'); }
function recall(): void { if (wing()) want.home = recalled = true; after.left = 0; }
function magnify(): void { cam.zoom = (cam.zoom + 1) % ZOOMS.length; }
/** Looking round with a stick or a thumb goes slower over a foe. */
function sweep(dx: number, dy: number): void { const k = aimed(cam.scope ? 0.022 : 0.05) ? 0.55 : 1; turn(dx * k, dy * k); }
/** The left stick or thumb, the buttons, and what the right one turns. Once for every picture, before the steps. */
function hands(dt: number): void {
  pad.read(); menu.read(dt);
  document.body.classList.toggle('flying', mode === 'play' && !!wing());
  if (mode !== 'play') { hand.side = hand.push = 0; hand.down = thumbs.take(); return; }
  const now = thumbs.take(), was = hand.down, hit = (b: Button): boolean => now.has(b) && !was.has(b), flies = !!wing(), look = thumbs.turned(), P = pad;
  if (P.pressed('menu') || hit('pause')) { hand.down = now; pause(); return; }
  if (!$('chart').hidden) {
    // The cross on the chart goes where the stick pushes it.
    hand.down = now; hand.side = hand.push = 0;
    hand.x = clamp(hand.x + P.left.x * dt * 620, -EDGE, EDGE); hand.z = clamp(hand.z + P.left.y * dt * 620, -EDGE, EDGE);
    if (P.pressed('south')) { course(hand.x, hand.z); chart(false); } else if (P.pressed('east') || P.pressed('view')) chart(false);
    return;
  }
  const s = thumbs.pulled, dx = s ? clamp(s.dx / REACH, -1, 1) : 0;
  hand.side = Math.abs(dx) > 0.2 ? dx : P.left.x;
  hand.push = flies ? +now.has('more') - +now.has('less') || -P.left.y : 0;
  if (look[0] || look[1]) sweep(look[0] * 2.4, look[1] * 2.4);
  if (P.right.x || P.right.y) { const k = 1150 * dt; sweep(P.right.x * Math.abs(P.right.x) * k, P.right.y * Math.abs(P.right.y) * k); }
  if (hit('map') || P.pressed('view')) { Object.assign(hand, { x: me().x, z: me().z }); chart(true); }
  if (thumbs.poked() && !me().alive) next();
  const fired = hit('fire'), shot = P.hit('fire');
  if (fired) { trigger(true); hand.next = 0.3; } else if (shot) { trigger(false); hand.next = 0.35; }
  // Held on, it goes on firing.
  else if ((now.has('fire') || P.down('fire')) && playing() && me().kind !== 'cv' && !want.torp && (hand.next -= dt) <= 0) { want.fire = now.has('fire') ? 2 : 1; hand.next = 0.22; }
  P.flush();
  hand.down = now;
  if (!playing()) return;
  if (P.pressed('r1')) trigger(true);
  if (!flies) { if (hit('more') || P.pressed('up')) ring(1); if (hit('less') || P.pressed('down')) ring(-1); }
  for (const i of [0, 1, 2]) if (hit(`k${i}` as Button)) arm(i);
  const step = +P.pressed('right') - +P.pressed('left');
  if (step && me().kind === 'cv') { hand.plane = (hand.plane + step + 3) % 3; sound.play('pick'); } else if (step) {
    // Shells of both kinds, torpedoes close together and spread out.
    const n = me().tubes.length ? 4 : 2, at = ((want.torp ? 2 + +want.wide : +(want.ammo === 'ap')) + step + n) % n;
    want.torp = at > 1; if (at < 2) want.ammo = at ? 'ap' : 'he'; else { want.wide = at === 3; if (cam.scope) scope(false); }
    sound.play('pick');
  }
  if (hit('k3') || P.pressed('west')) want.control = true;
  if (hit('k4') || P.pressed('north')) want.use[0] = true;
  if (hit('k5') || (P.pressed('east') && !flies)) want.use[1] = true;
  if (P.pressed('east') && flies) recall();
  if (hit('scope') || P.pressed('l2')) { if (me().kind === 'cv') { if (!P.pressed('l2')) recall(); } else scope(!cam.scope); }
  if ((hit('zoom') || P.pressed('r3')) && cam.scope) magnify();
  if (hit('lock') || P.pressed('south')) locks();
}
/** A sound for a gun that is not ready, so that a click never does nothing. */
function tryFire(): void {
  const s = me();
  if (want.torp ? !aim || !s.tubes.some((_, i) => sim.tube(s, i, bearing())) : s.turrets.every((t) => t.load > 0 || t.out)) sound.play('dry', 0.7);
}
addEventListener('mouseup', (e) => { if (e.button === 2) { cam.free = false; cam.off = cam.tip = 0; } else if (!e.button) mouse.down = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (mode !== 'play') return; if (!cam.scope) { if (e.deltaY < 0) scope(true); return; } if (e.deltaY < 0) cam.zoom = Math.min(ZOOMS.length - 1, cam.zoom + 1); else if (cam.zoom) cam.zoom--; else scope(false); }, { passive: true });
onPress((e) => {
  setTouch(false);
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('chart').hidden) chart(false); else if (mode === 'dress') $('dressed').click(); else if (mode === 'play') pause(); else if (mode === 'pause') go(); return; }
  if (e.code === 'KeyN') { sound.mute(!sound.muted); return; }
  if (mode !== 'play') return;
  if (e.code === 'KeyM') return chart(!!$('chart').hidden);
  if (!playing()) return;
  const q = wing();
  if (me().kind === 'cv') {
    if (e.code === 'KeyF') { recall(); return; }
    // The bells and the rudder of the ship are left alone while one flies.
    if (q && ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(e.code)) { e.preventDefault(); return; }
    if (e.code.startsWith('Shift')) return;
  }
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': ring(1); break;
    case 'KeyS': case 'ArrowDown': ring(-1); break;
    case 'KeyQ': want.helm = clamp(want.helm - 0.5, -1, 1); pilot = null; break;
    case 'KeyE': want.helm = clamp(want.helm + 0.5, -1, 1); pilot = null; break;
    case 'Digit1': arm(0); break;
    case 'Digit2': arm(1); break;
    case 'Digit3': arm(2); break;
    case 'KeyX': locks(); break;
    case 'KeyR': want.control = true; break;
    case 'KeyT': want.use[0] = true; break;
    case 'KeyY': want.use[1] = true; break;
    case 'ShiftLeft': case 'ShiftRight': scope(!cam.scope); break;
    default: return;
  }
  e.preventDefault();
});
function takeOff(what: Plane): void {
  if (wing()) { sound.play('dry', 0.6); return; }
  if (sim.air.hangars.get(ME)!.ready[what] < SQUAD.flight) { tell(T.fly.none, 2); sound.play('dry', 0.7); return; }
  want.launch = what; after.left = 0; recalled = false; cam.yaw = me().yaw; cam.pitch = -0.16;
}
/** Into the spyglass or out of it, still looking at the same place. */
function scope(on: boolean): void {
  if (on === cam.scope || !me().alive) return;
  const at = aim;
  if (on && want.torp) want.torp = false;
  cam.scope = on; if (on) cam.zoom = at && at.far > 9 * KM ? 2 : 1;
  if (at) { look(); const e = view.eye, d = Math.hypot(at.x - e.x, at.z - e.z); cam.yaw = Math.atan2(at.x - e.x, -(at.z - e.z)); cam.pitch = Math.atan2(at.y - e.y, d); }
  document.body.classList.toggle('scope', on);
}
function next(): void { const all = sim.alive(0).length ? sim.alive(0) : sim.alive(1).filter((s) => s.seen > 0); watching = (all.find((s) => s.id > watching) ?? all[0])?.id ?? -1; }

// ---- where one looks and aims ----------------------------------------------------------------------
function look(): void {
  const id = me().alive || mode !== 'play' ? ME : watching >= 0 ? watching : ME, s = sim.ships[id], p = view.poses[id], h = HULL[s.kind], yaw = cam.yaw + cam.off, pitch = cam.pitch + cam.tip, e = view.eye;
  const q = wing(), w = q ? view.flights.get(q.id) : after.left > 0 ? after : null;
  if (w && id === ME) {
    if (q) after = { x: w.x, y: w.y, z: w.z, yaw: cam.yaw, left: recalled ? 0 : 2.6 };
    const c = Math.cos(pitch), far = 21;
    Object.assign(e, { x: w.x - Math.sin(yaw) * c * far, y: Math.max(2.5, w.y + 4.5 - Math.sin(pitch) * far), z: w.z + Math.cos(yaw) * c * far, yaw, pitch, fov: 56 });
    e.y = Math.max(e.y, sim.chart.height(e.x, e.z) + 2);
    return;
  }
  if (cam.scope) { Object.assign(e, { x: p.x, y: h.eye, z: p.z, yaw, pitch, fov: ZOOMS[cam.zoom] }); return; }
  const far = h.long * 1.35 + 9, up = h.long * 0.27 + 3.2, c = Math.cos(pitch);
  Object.assign(e, { x: p.x - Math.sin(yaw) * c * far, y: Math.max(1.6, up - Math.sin(pitch) * far), z: p.z + Math.cos(yaw) * c * far, yaw, pitch, fov: 50 });
  // Not into a hill.
  e.y = Math.max(e.y, sim.chart.height(e.x, e.z) + 2);
}
/** The foe nearest to the crosshair, within so many radians. */
function aimed(within: number): Ship | null {
  const e = view.eye;
  let best: Ship | null = null, least = within;
  for (const s of sim.ships) {
    if (s.team === 0 || !s.alive || !s.seen) continue;
    const p = view.poses[s.id], d = Math.hypot(p.x - e.x, p.z - e.z), a = Math.hypot(wrap(Math.atan2(p.x - e.x, -(p.z - e.z)) - cam.yaw), (Math.atan2(1 - e.y, d) - cam.pitch) * 0.6);
    if (a < least) { least = a; best = s; }
  }
  return best;
}
function range(): void {
  const s = me(), e = view.eye, gun = HULL[s.kind].guns, n = Math.sin(cam.yaw), c = -Math.cos(cam.yaw), wide = cam.scope ? ((ZOOMS[cam.zoom] * Math.PI) / 180) * 0.75 : 0.11;
  if (lock >= 0 && (!sim.ships[lock].alive || !sim.ships[lock].seen)) lock = -1;
  const foe = lock >= 0 ? sim.ships[lock] : aimed(wide);
  // Where the line of sight meets the sea, but no farther than the guns reach.
  let far = cam.pitch < -0.0005 ? e.y / Math.tan(-cam.pitch) : 9999, auto = false;
  if (foe) {
    const p = view.poses[foe.id], d = Math.hypot(p.x - e.x, p.z - e.z), side = Math.abs(wrap(Math.atan2(p.x - e.x, -(p.z - e.z)) - cam.yaw));
    // The rangefinder knows how far away a foe near the crosshair will be when the shells arrive.
    if (side < Math.max(wide, 0.16) && Math.abs(Math.atan2(1 - e.y, d) - cam.pitch) < Math.max(0.03, wide * 0.6)) { const to = sim.lead(s, foe, gun.speed); far = (to.x - e.x) * n + (to.z - e.z) * c; auto = true; }
  }
  let x = e.x + n * far, z = e.z + c * far;
  const d = Math.hypot(x - s.x, z - s.z), most = sim.range(s) * 1.6;
  if (d > most) { far = most; x = s.x + n * most; z = s.z + c * most; }
  const real = Math.hypot(x - s.x, z - s.z);
  aim = { x, z, y: auto && foe ? mark(foe, want.ammo) : 0, far: real, secs: real / gun.speed, foe, auto };
}
const bearing = (): number => { const s = me(); return aim ? Math.atan2(aim.x - s.x, -(aim.z - s.z)) : cam.yaw; };

function order(): Order {
  const o = idle(), s = me();
  o.bell = want.bell; o.ammo = want.ammo; o.aim = aim; o.control = want.control; o.use = want.use;
  if (want.fire) { if (want.torp) o.torp = want.fire ? { yaw: bearing(), wide: want.wide } : null; else o.fire = want.fire; }
  let a = keys.axis('port', 'starboard') || hand.side;
  const q = wing();
  if (s.kind === 'cv') {
    const f = (o.fly = glide());
    Object.assign(f, { launch: want.launch, strike: want.strike, home: want.home });
    want.launch = null; want.strike = want.home = false;
    if (q) {
      // They fly to where one looks, and A and D turn that.
      if (a) cam.yaw = wrap(q.yaw + clamp(wrap(cam.yaw - q.yaw) + a * 0.12, -0.8, 0.8));
      f.turn = clamp(wrap(cam.yaw - q.yaw) * 2.6, -1, 1); f.push = keys.axis('slow', 'fast') || clamp(hand.push, -1, 1);
      a = 0;
    }
  }
  if (a) { pilot = null; want.helm = 0; o.helm = a; } else o.helm = want.helm;
  if (pilot) {
    if (Math.hypot(pilot.goal[0] - s.x, pilot.goal[1] - s.z) < 32) { pilot = null; want.bell = STOP; } else {
      if (sim.tick % 15 === 0) pilot.way = sim.ways.next(s.x, s.z, ...pilot.goal);
      sail(sim, s, pilot, Math.atan2(pilot.way[0] - s.x, -(pilot.way[1] - s.z)), Math.max(2, want.bell));
      o.helm = pilot.order.helm; o.bell = pilot.order.bell;
    }
  }
  want.fire = 0; want.control = false; want.use = [false, false];
  return o;
}

// ---- screens -----------------------------------------------------------------------------------------
function show(next: typeof mode): void {
  mode = next;
  for (const [id, of] of [['title', 'title'], ['outfit', 'dress'], ['paused', 'pause'], ['done', 'done']] as const) $(id).hidden = of !== next;
  document.body.classList.toggle('playing', next === 'play'); document.body.classList.toggle('battle', next === 'play' || (next === 'pause' && started));
  if (next !== 'play') { chart(false); mouse.down = false; cam.free = false; cam.off = cam.tip = 0; release(); }
  keys.clear(); pad.clear(); thumbs.clear();
  if (next !== 'play') Object.assign(hand, { side: 0, push: 0 });
}
function go(): void { if (!started) { show('title'); return; } show('play'); (document.activeElement as HTMLElement | null)?.blur(); grab(); loop.rest(); }
let started = false;
function pause(): void { $('p-title').textContent = T.paused; $('on').textContent = T.resume; $('quit').hidden = false; $('so-far').innerHTML = table(); $('so-far').hidden = false; show('pause'); $('on').focus(); }
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake(); save();
  sim = new Sim(setup(seed));
  view.reset(sim, suit); loop.reset(); started = true;
  Object.assign(cam, { yaw: 0, pitch: -0.1, off: 0, tip: 0, free: false, scope: false, zoom: 1 });
  Object.assign(want, { bell: FULL, helm: 0, ammo: 'he', torp: false, wide: false, fire: 0, control: false, use: [false, false], launch: null, strike: false, home: false });
  after.left = 0;
  document.body.classList.remove('scope');
  lock = -1; pilot = null; watching = -1; endIn = 0; aim = null; dealt.length = 0; warned = 0;
  for (const id of ['feed', 'ribbons']) $(id).replaceChildren();
  belt(); fleet(); sea();
  view.place(sim, 1, 0); look();
  tell(T.begin[set.mode], 5);
  go();
}
/** A battle by itself behind the title. */
function demo(): void { sim = new Sim({ ...setup((Math.random() * 1e6) | 0, true), mode: 'duel', size: 9, level: 1 }); view.reset(sim, suit); loop.reset(); cam.scope = false; document.body.classList.remove('scope'); for (let i = 0; i < HZ * 26; i++) { view.remember(sim); sim.step({}); } }
function chart(on: boolean): void {
  if (on === !$('chart').hidden) return;
  $('chart').hidden = !on;
  if (on) release(); else if (mode === 'play') grab();
}
/** Sets a course, and the ship sails there by itself. */
function course(x: number, z: number): void {
  if (!playing()) return;
  pilot = new Mind(sim, me());
  pilot.goal = [clamp(x, -EDGE + 30, EDGE - 30), clamp(z, -EDGE + 30, EDGE - 30)];
  pilot.way = sim.ways.next(me().x, me().z, ...pilot.goal);
  if (want.bell < 2) want.bell = FULL;
  want.helm = 0;
  sound.play('bell', 0.6);
}
$('chart').addEventListener('click', (e) => {
  const c = $('chart').querySelector('canvas')!, r = c.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - 0.5) * 2 * EDGE, z = ((e.clientY - r.top) / r.height - 0.5) * 2 * EDGE;
  if (Math.abs(x) > EDGE || Math.abs(z) > EDGE || !playing()) return chart(false);
  course(x, z);
  if (touch) chart(false);
});
const clock = (secs: number): string => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
const label = (s: Ship): string => (s.id === ME && started ? T.you : heroName(s.hero));
function table(): string {
  const all = [...sim.ships].sort((a, b) => a.team - b.team || b.did.damage - a.did.damage);
  return `<table><tr>${T.table.map((h) => `<th>${h}</th>`).join('')}</tr>${all.map((s) => `<tr class="${s.id === ME ? 'mine' : ''} ${s.alive ? '' : 'dead'}"><td class="${s.team ? 'them' : 'us'}">${label(s)}</td><td>${T.kinds[s.kind]}</td><td>${Math.round(s.did.damage)}</td><td>${s.did.sunk}</td><td>${s.did.hits}</td><td>${s.did.fires}</td><td>${s.did.floods}</td></tr>`).join('')}</table>`;
}
function finish(): void {
  const { winner } = sim, w = winner === 0, st = sim.stars, t = sim.left <= 0;
  $('stars').hidden = !sim.few; $('stars').textContent = score(st);
  $('result').textContent = winner < 0 ? T.even : w ? T.won : T.defeat;
  $('story').textContent = `${t ? (sim.few ? T.story.timeFew : w ? T.story.timeUs : T.story.timeThem) : w ? T.story.sunkAll : T.story.allLost} · ${T.took(clock(sim.tick / HZ))}`;
  $('list').innerHTML = table();
  if (sim.few) { const k = `${set.few}-${set.level}`; if (st > (best[k] ?? 0)) { best[k] = st; save(); } }
  sound.play(w ? 'won' : 'lost');
  started = false;
  show('done'); $('again').focus();
}

// ---- the things on the screen ----------------------------------------------------------------------------
const shown: Record<string, string> = {};
const put = (id: string, text: string): void => { if (shown[id] !== text) $(id).textContent = shown[id] = text; };
const css = (id: string, k: string, v: string): void => { const n = `${id}|${k}`; if (shown[n] !== v) { shown[n] = v; $(id).style.setProperty(k, v); } };
const SHELL = (c: string): string => `<svg width="26" height="26" viewBox="0 0 30 30"><path d="M15 2C20 7 21 12 21 17V27H9V17C9 12 10 7 15 2Z" fill="${c}"/><path d="M9 20H21V23H9Z" fill="#141b4d"/></svg>`;
const FISH = '<svg width="34" height="26" viewBox="0 0 34 26"><path d="M2 7V19L8 16H26C31 16 33 14 33 13S31 10 26 10H8Z" fill="#ff8f2e"/></svg>';
const DART = Object.fromEntries(([['rocket', '#4ade80'], ['torp', '#ff8f2e'], ['bomb', '#ffd43b']] as const).map(([p, c]) => [p, `<svg width="34" height="26" viewBox="0 0 34 26"><path d="M32 4L2 12L12 15Z" fill="#fff"/><path d="M32 4L12 15L15 23Z" fill="#b9c6dc"/><path d="M32 4L16 17L24 21Z" fill="#eef3fb"/><circle cx="27" cy="20" r="5" fill="${c}"/></svg>`])) as Record<Plane, string>;
const cells = [...$('belt').querySelectorAll<HTMLElement>('.cell')].map((el) => ({ el, bar: el.querySelector('i')!, count: el.querySelector('em')!, key: el.querySelector('b')! }));
/** Three things to fire, damage control and two abilities. A ship without torpedoes has no third. */
function belt(): void {
  const s = me(), sk = HULL[s.kind].skills;
  const rows: [string, string][] = [...(s.kind === 'cv' ? PLANES.map((p): [string, string] => [DART[p], T.planes[p]]) : [[SHELL('#ffb020'), T.he], [SHELL('#eef3fb'), T.ap], [FISH, T.torp]] as [string, string][]), ['⚒', T.control], ...sk.map(([k]): [string, string] => [SIGNS[k], T.skills[k]])];
  cells.forEach((c, i) => { c.el.querySelector('u')!.innerHTML = rows[i][0]; c.el.querySelector('span')!.textContent = rows[i][1]; c.el.hidden = i === 2 && s.kind !== 'cv' && !s.tubes.length; });
  $('bells').innerHTML = T.bells.map((b) => `<span>${b}</span>`).join('');
  document.body.classList.toggle('carrier', s.kind === 'cv');
  hints();
}
/** Everything on the page that says which key, button or finger does what. */
function hints(): void {
  document.body.classList.toggle('touch', touch); document.body.classList.toggle('gamepad', pad.active);
  const on = pad.active ? ['←', '', '→', pad.cap('west'), pad.cap('north'), pad.cap('east')] : ['1', '2', '3', 'R', 'T', 'Y'];
  cells.forEach((c, i) => { c.key.textContent = on[i]; });
  $('keys').replaceChildren(...(pad.active ? T.pad.map(([b, what]) => [pad.fill(b), what]) : touch ? T.hands : T.keys).map(([k, what]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = k; d.append(b, what); return d; }));
  $('how').textContent = say(T.chart);
}
const SHIP = (kind: Kind, c: string): string => `<svg width="${{ dd: 15, ca: 20, bb: 25, cv: 25 }[kind]}" height="13" viewBox="0 0 26 13" preserveAspectRatio="none"><path d="${kind === 'cv' ? 'M0 5H26V7L23 12H4L0 7Z M15 5V1H20V5Z' : 'M1 7H25L22 12H4Z M8 7V3H12V0H14V3H18V7Z'}" fill="${c}"/></svg>`;
function fleet(): void { for (const [id, t] of [['r-us', 0], ['r-them', 1]] as const) $(id).innerHTML = sim.ships.filter((s) => s.team === t).map((s) => `<span data-s="${s.id}">${SHIP(s.kind, t ? '#ff5a5a' : '#5aa0ff')}</span>`).join(''); }
let newsIn = 0;
function tell(text: string, secs = 3): void { put('news', text); newsIn = secs; }
function line(box: string, html: string, cls: string, secs: number, most: number): HTMLElement { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; $(box).append(d); while ($(box).children.length > most) $(box).firstChild!.remove(); setTimeout(() => d.remove(), secs * 1000); return d; }
/** Hits of the last seconds, counted together. */
const dealt: { how: string; n: number; damage: number; el: HTMLElement; until: number }[] = [];
function ribbon(how: keyof typeof T.hits, damage = 0): void {
  const now = performance.now();
  let r = dealt.find((d) => d.how === how && d.until > now && d.el.isConnected);
  if (!r) { r = { how, n: 0, damage: 0, el: line('ribbons', '', how, 6, 6), until: now + 3500 }; dealt.push(r); if (dealt.length > 12) dealt.shift(); }
  r.n++; r.damage += damage;
  r.el.textContent = `${T.hits[how]}${r.n > 1 ? ` ×${r.n}` : ''}${r.damage ? `  ${Math.round(r.damage)}` : ''}`;
}
let warned = 0;
const whistled = new Set<number>();
let overIn = 0;
function hear(name: Sound, x: number, z: number, loud = 1, tune = 1, wait = 0): void {
  const e = view.eye, own = wing() ? e : view.poses[ME];
  across(name, Math.hypot(x - own.x, z - own.z), Math.sin(Math.atan2(x - e.x, -(z - e.z)) - e.yaw), loud, tune, wait);
}
/** Heard from where one looks, which may be far from the ship when one flies. */
function close(name: Sound, at: { x: number; z: number }, loud: number, tune = 1): void { const e = view.eye, d = Math.hypot(at.x - e.x, at.z - e.z); if (d < 500) across(name, d, Math.sin(Math.atan2(at.x - e.x, -(at.z - e.z)) - e.yaw), loud, tune); }
/** Each gun has its own voice, and the turrets of a salvo do not fire in the same instant. */
function boom(e: { id: number; turret: number; x: number; z: number }): void {
  const s = sim.ships[e.id], own = wing() ? view.eye : view.poses[ME], far = Math.hypot(e.x - own.x, e.z - own.z) / KM, tune = 0.95 + Math.random() * 0.1;
  if (far < 9) hear(s.kind, e.x, e.z, e.id === ME ? 1 : 0.9, tune, e.turret * 0.055);
  // From afar only the roll over the water is left.
  if (far > 5 && e.turret === 0) hear('far', e.x, e.z, { dd: 0.7, ca: 1.3, bb: 2.2, cv: 0.7 }[s.kind] * Math.min(1, (far - 4) / 4), tune * { dd: 1.2, ca: 1, bb: 0.8, cv: 1.2 }[s.kind]);
}
/** Shells that come in are heard before they are there. */
function whistles(dt: number): void {
  const s = me();
  if (!s.alive || (overIn -= dt) > 0) return;
  for (const b of sim.shells) {
    if (b.team === s.team || b.small || whistled.has(b.id)) continue;
    const x = s.x - b.x, z = s.z - b.z, d = Math.hypot(x, z), v = Math.hypot(b.vx, b.vz);
    if (d > v * 1.1 || (x * b.vx + z * b.vz) / (d * v || 1) < 0.96) continue;
    whistled.add(b.id); overIn = 0.35;
    sound.hear('over', { loud: 0.55, side: Math.sin(Math.atan2(-x, z) - view.eye.yaw), tune: { dd: 1.25, ca: 1, bb: 0.8, cv: 1.1 }[b.kind] + Math.random() * 0.06 });
    return;
  }
  if (whistled.size > 2000) whistled.clear();
}
function news(): void {
  for (const e of sim.events) switch (e.e) {
    case 'shot': if (!e.small) boom(e); else if (view.shown(sim, sim.ships[e.id])) hear('small', e.x, e.z, 0.5); break;
    case 'splash': if (!e.small) hear('splash', e.x, e.z, { dd: 0.4, ca: 0.6, bb: 0.9, cv: 0.5 }[e.kind], { dd: 1.3, ca: 1.05, bb: 0.75, cv: 1.1 }[e.kind] + Math.random() * 0.08); break;
    case 'hit': {
      const own = e.id === ME;
      if (own || view.shown(sim, sim.ships[e.id])) hear(e.how === 'deep' || e.how === 'torp' ? 'deep' : e.how === 'bounce' || e.how === 'stop' ? 'clang' : 'hit', e.x, e.z, own ? 0.9 : 0.6, 0.92 + Math.random() * 0.16);
      if (e.by === ME && !e.small) { ribbon(e.how, e.damage); sound.play(e.how === 'deep' || e.how === 'torp' ? 'crit' : 'mark', e.damage ? 1 : 0.4); }
      break;
    }
    case 'fire': if (e.by === ME) ribbon('fire'); if (e.id === ME) sound.play('fire'); break;
    case 'flood': if (e.by === ME) ribbon('flood'); if (e.id === ME) sound.play('fire'); break;
    case 'broke': if (e.id === ME) tell(T.broke[e.what], 2.5); break;
    case 'control': case 'use': if (e.id === ME) sound.play('use'); break;
    case 'launch': if (view.shown(sim, sim.ships[e.id])) hear('launch', e.x, e.z, 0.8); break;
    case 'takeoff': if (e.id === ME) hear('whoosh', e.x, e.z, 1); break;
    case 'drop': if (e.id === ME || sim.ships[e.id].team === 0 || Math.hypot(e.x - view.eye.x, e.z - view.eye.z) < 150) close(e.what === 'torp' ? 'launch' : e.what === 'bomb' ? 'over' : 'whoosh', e, 0.8); break;
    case 'flak': close('flak', e, 0.3, 1.7 + Math.random() * 0.3); break;
    case 'down': close('tear', e, 0.7); if (e.by === ME && sim.ships[e.id].team) { ribbon('plane'); sound.play('mark', 0.6); } if (e.id === ME && !sim.air.squads.some((q) => q.by === ME && q.planes > 0)) tell(T.fly.lost, 2.5); break;
    case 'spotted': if (e.id === ME) sound.play('seen'); break;
    case 'sunk': {
      const s = sim.ships[e.id], k = e.by >= 0 ? sim.ships[e.by] : null, c = (q: Ship): string => `<span class="${q.team ? 'them' : 'us'}">${T.ship(label(q), T.kinds[q.kind])}</span>`;
      hear('deep', s.x, s.z);
      line('feed', k ? T.sank(c(k), c(s)) : T.lost(c(s)), '', 8, 5);
      if (e.by === ME) { ribbon('sunk'); tell(T.kill(heroName(s.hero)), 3); sound.play('sunk'); }
      if (e.id === ME) { cam.scope = false; document.body.classList.remove('scope'); watching = -1; next(); }
      else if (e.id === watching) next();
      break;
    }
    case 'ring': tell(T.ring, 5); sound.play('torp'); break;
    case 'over': endIn = 4; tell(e.winner < 0 ? T.even : e.winner === 0 ? T.won : T.defeat, 9); break;
    default:
  }
}
let loading = 0;
/** One hears the breech of the last turret close. */
function breech(): void { const s = me(), n = s.turrets.filter((t) => t.load > 0).length; if (s.alive && loading && !n && s.kind !== 'dd') sound.play('load', 0.8); loading = n; }
const cd = (i: number, left: number, all: number, on: boolean, run: boolean, off: boolean, count: string): void => {
  const c = cells[i];
  if (!c) return;
  c.el.classList.toggle('on', on); c.el.classList.toggle('run', run); c.el.classList.toggle('off', off);
  const h = `${all ? Math.round((clamp(left / all, 0, 1)) * 100) : 0}%`;
  if (c.bar.style.height !== h) c.bar.style.height = h;
  if (c.count.textContent !== count) c.count.textContent = count;
};
const secs = (t: number): string => (t > 0 ? `${Math.ceil(t / HZ)}` : '');
function hud(dt: number): void {
  const s = me(), h = HULL[s.kind];
  if ((newsIn -= dt) <= 0) put('news', '');
  put('n-us', `${sim.alive(0).length}`); put('n-them', `${sim.alive(1).length}`); put('clock', clock(sim.left));
  for (const q of sim.ships) if (!q.alive) { const el = document.querySelector<HTMLElement>(`[data-s="${q.id}"]`); if (el && !el.style.opacity) el.style.opacity = '.25'; }
  $('seen').hidden = !s.seen || !s.alive; put('seen', T.seen);
  [...$('bells').children].forEach((b, i) => b.classList.toggle('on', i === want.bell));
  put('speed', ''); $('speed').innerHTML = `${Math.abs(s.speed / KNOT).toFixed(0)}<small> ${T.knots}</small>`;
  $('rudder').querySelector('b')!.style.left = `${50 + s.rudder * 48}%`;
  put('who', T.kinds[s.kind]); css('hpbar', 'width', `${(s.hp / s.max) * 100}%`); css('hpbar', 'background', s.hp / s.max > 0.5 ? '#4ade80' : s.hp / s.max > 0.25 ? '#ffd43b' : '#ff5a5a'); put('hp', `${Math.round(s.hp)} / ${Math.round(s.max)}`);
  const harm = [s.fires.length ? `<span>${T.fires(s.fires.length)}</span>` : '', s.floods.length ? `<span class="wet">${T.floods(s.floods.length)}</span>` : '', s.rudderOut ? `<span class="bad">${T.broke.rudder}</span>` : '', s.engineOut ? `<span class="bad">${T.broke.engine}</span>` : ''].join('');
  if (shown.harm !== harm) $('harm').innerHTML = shown.harm = harm;
  // The belt.
  const all = sim.reload(s) * HZ, load = Math.min(...s.turrets.map((t) => t.load + t.out)), t = s.tubes.length ? Math.min(...s.tubes) : 0;
  let i = 0;
  if (s.kind === 'cv') { const h = sim.air.hangars.get(ME)!, q = wing(); for (const p of PLANES) { const n = h.ready[p]; cd(i++, n < SQUAD.flight ? WING[p].build * HZ - h.made[p] : 0, WING[p].build * HZ, q ? q.what === p : pad.active && PLANES[hand.plane] === p, false, n < SQUAD.flight && q?.what !== p, `×${q?.what === p ? q.planes : n}`); } } else for (const a of ['he', 'ap'] as const) { const on = !want.torp && want.ammo === a; cd(i++, on ? load : 0, all, on, false, false, on ? secs(load) : ''); }
  if (s.tubes.length) cd(i++, t, h.tubes!.reload * HZ, want.torp, false, false, t ? secs(t) : `×${s.tubes.filter((q) => !q).length}`);
  i = 3;
  cd(i++, s.control, h.control * HZ, false, s.safe > 0, false, secs(s.control));
  s.skills.forEach((k, n) => { const w = SKILL[h.skills[n][0]]; cd(i++, k.on ? 0 : k.wait, w.wait * HZ, false, k.on > 0, !k.left && !k.on, k.on ? secs(k.on) : k.wait ? secs(k.wait) : `×${k.left}`); });
  $('did').innerHTML = `${T.damage} <b>${Math.round(s.did.damage)}</b>`;
  // Torpedoes that come this way.
  const near = s.alive && sim.torps.some((q) => q.team !== s.team && q.seen && Math.hypot(q.x - s.x, q.z - s.z) < 110 && (s.x - q.x) * Math.sin(q.yaw) - (s.z - q.z) * Math.cos(q.yaw) > -5);
  if (near && (warned -= dt) <= 0) { sound.play('torp'); warned = 1.6; } else if (!near) warned = 0;
  // Planes that come for the player's ship.
  const raid = s.alive && sim.air.squads.some((q) => q.team !== s.team && q.seen && !q.home && Math.hypot(q.x - s.x, q.z - s.z) < 190 && (s.x - q.x) * Math.sin(q.yaw) - (s.z - q.z) * Math.cos(q.yaw) > Math.hypot(q.x - s.x, q.z - s.z) * 0.9);
  put('warn', !near && raid ? T.raid : near ? T.torpWarn : !s.alive ? (watching >= 0 ? say(T.watch(heroName(sim.ships[watching].hero))) : '') : Math.hypot(s.x, s.z) > sim.ring ? T.outside : s.aground && Math.abs(s.speed) < 1 ? T.aground : pilot ? say(T.auto) : '');
  css('warn', 'font-size', near || raid ? '26px' : '17px'); css('warn', 'color', near || raid ? '#ff8f7a' : '#fff');
  const shows = keys.down('score') || pad.down('score'); $('table').hidden = !shows; if (shows) $('table').innerHTML = table();
}

// ---- marks over the picture: names, the crosshair -----------------------------------------------------------
let W = 1, H = 1, R = 1;
function text(s: string, x: number, y: number, color = '#fff', size = 13, align: CanvasTextAlign = 'center'): void { g.font = `700 ${size}px "PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif`; g.textAlign = align; g.lineWidth = 3; g.strokeStyle = '#0b1034b0'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); }
function marks(): void {
  g.setTransform(R, 0, 0, R, 0, 0); g.clearRect(0, 0, W, H);
  const s = me(), full: [number, number][] = [];
  // The one that is aimed at comes first and keeps its place; the others move up out of its way.
  for (const q of [...sim.ships].sort((a, b) => Number(b === aim?.foe) - Number(a === aim?.foe))) {
    if (!q.alive || (q.id === ME && s.alive) || (q.team && !q.seen) || (cam.scope && !q.team)) continue;
    const p = view.poses[q.id], at = view.stage.spot(p.x, HULL[q.kind].above.reduce((m, a) => Math.max(m, a[3]), 0) + 2.4, p.z);
    if (!at || at[0] < -60 || at[0] > W + 60 || at[1] < -30 || at[1] > H) continue;
    const x = at[0];
    let y = Math.max(60, at[1]);
    for (let n = 0; n < 6 && full.some(([a, b]) => Math.abs(a - x) < 78 && Math.abs(b - y) < 40); n++) y -= 41;
    if (y < 50) continue;
    full.push([x, y]);
    const c = q.team ? '#ff5a5a' : '#5aa0ff', from = view.flights.get(wing()?.id ?? -1) ?? s, d = Math.hypot(p.x - from.x, p.z - from.z), hot = q === aim?.foe, w = hot ? 96 : 58;
    if (q.team || d < 9 * KM || hot) text(hot ? `${heroName(q.hero)} · ${T.kinds[q.kind]}` : T.kinds[q.kind], x, y - 10, '#fff', hot ? 14 : 12);
    g.fillStyle = '#0b1034c0'; g.fillRect(x - w / 2 - 1, y - 6, w + 2, 7); g.fillStyle = c; g.fillRect(x - w / 2, y - 5, (w * q.hp) / q.max, 5);
    if (q.team) text(`${T.km(d / KM)}${hot ? `  ${Math.abs(q.speed / KNOT).toFixed(0)} ${T.knots}` : ''}`, x, y + 15, '#ffd7d7', 12);
    if (q.id === lock) { g.strokeStyle = '#ffd43b'; g.lineWidth = 2; g.strokeRect(x - w / 2 - 5, y - 27, w + 10, 48); }
    if (q.fires.length) text('▲', x + w / 2 + 9, y + 1, '#ff9a3d', 11);
  }
  for (const q of sim.air.squads) {
    const f = view.flights.get(q.id);
    if (!f || (q.team && !q.seen) || q === wing()) continue;
    const at = view.stage.spot(f.x, f.y + 3.5, f.z);
    if (at && at[0] > 0 && at[0] < W && at[1] > 50 && at[1] < H) text(`${T.planes[q.what]} ×${q.planes}`, at[0], at[1], q.team ? '#ffb0a8' : '#b8d4ff', 12);
  }
  if (!s.alive || sim.over) return;
  const flying = wing();
  if (flying) { pilots(flying); return; }
  if (after.left > 0) return;
  const cx = W / 2, cy = H / 2, tall = Math.tan((view.eye.fov * Math.PI) / 360), px = (a: number): number => (Math.tan(a) / tall) * (H / 2);
  g.save(); g.shadowColor = '#0b1034'; g.shadowBlur = 4; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 1.6;
  const L = (x1: number, y1: number, x2: number, y2: number): void => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); const w = g.lineWidth, c = g.strokeStyle; g.lineWidth = w + 2.4; g.strokeStyle = '#0b1034a0'; g.stroke(); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
  if (cam.free) { g.restore(); return; }
  if (cam.scope) {
    // How far a ship gets while the shell flies is always the same angle, whatever the distance.
    const k = KNOT / HULL[s.kind].guns.speed;
    L(cx - px(k * 40), cy, cx - 14, cy); L(cx + 14, cy, cx + px(k * 40), cy); L(cx, cy + 14, cx, cy + H * 0.18);
    for (let n = 5; n <= 40; n += 5) for (const d of [-1, 1]) { const x = cx + d * px(k * n); if (x < 20 || x > W - 20) continue; L(x, cy - (n % 10 ? 5 : 10), x, cy + (n % 10 ? 5 : 10)); if (n % 10 === 0) { g.shadowBlur = 0; text(`${n}`, x, cy + 26, '#fff', 12); g.shadowBlur = 3; } }
  } else if (s.kind !== 'cv') { for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) L(cx + a * 9, cy + b * 9, cx + a * 22, cy + b * 22); }
  g.beginPath(); g.arc(cx, cy, 2, 0, 7); g.fill(); g.restore();
  // One ring for each turret: where it points, and whether it is loaded.
  if (!want.torp) s.turrets.forEach((t, i) => {
    const x0 = cx + (i - (s.turrets.length - 1) / 2) * 20, y = cy + 44, off = aim ? sim.off(s, i, Math.atan2(aim.x - sim.on(s, HULL[s.kind].guns.at[i][0])[0], -(aim.z - sim.on(s, HULL[s.kind].guns.at[i][0])[1]))) : null, there = off !== null && Math.abs(off) < 0.035, k = clamp(1 - t.load / (sim.reload(s) * HZ), 0, 1);
    g.lineWidth = 3; g.strokeStyle = '#0b103490'; g.beginPath(); g.arc(x0, y, 7, 0, 7); g.stroke();
    g.strokeStyle = t.out ? '#ff5a5a' : off === null ? '#8791c4' : k >= 1 ? (there ? '#4ade80' : '#ffd43b') : '#fff'; g.beginPath(); g.arc(x0, y, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (t.out ? 1 : k)); g.stroke();
    if (off === null) { g.lineWidth = 2; L(x0 - 4, y - 4, x0 + 4, y + 4); }
  });
  if (s.kind === 'cv') { if (!sim.air.squads.some((q) => q.by === ME) || sim.tick % 240 < 120) text(say(T.fly.take), cx, high(), '#fff', 15); return; }
  if (aim) {
    const far = aim.far > sim.range(s);
    text(want.torp ? `${T.torp}  ${T.km(HULL[s.kind].tubes!.range / KM)}` : far ? T.far : `${T.km(aim.far / KM)}   ${T.secs(aim.secs)}`, cx, cy + 74, far && !want.torp ? '#ff9a8a' : aim.auto ? '#9dffb0' : '#fff', 14);
  }
}

/** What a pilot needs to know: how many are left, whether the next three are ready, and how much is left for flying faster. */
const high = (): number => (touch && H > W ? 296 : Math.max(150, H * 0.22));
function pilots(q: Squad): void {
  const cx = W / 2, y = high(), tight = q.run && q.loose < 0.35;
  text(q.run ? say(T.fly.drop) : q.wait ? T.fly.wait(q.wait / HZ) : say(T.fly.start), cx, y, tight ? '#7dff9a' : q.wait && !q.run ? '#c3cdf6' : '#fff', 17);
  if (q.run && q.what === 'torp') text(T.fly.live, cx, y + 21, '#ffb59a', 13);
  const n = q.planes, w = 15;
  for (let i = 0; i < n; i++) { const x = cx + (i - (n - 1) / 2) * w + Math.floor(i / 3) * 5 - 5, Y = y + 38; g.beginPath(); g.moveTo(x, Y - 7); g.lineTo(x + 5.5, Y + 6); g.lineTo(x, Y + 3); g.lineTo(x - 5.5, Y + 6); g.closePath(); g.fillStyle = i < SQUAD.flight ? '#ffd43b' : '#fff'; g.strokeStyle = '#0b1034b0'; g.lineWidth = 3; g.stroke(); g.fill(); }
  g.fillStyle = '#0b1034c0'; g.fillRect(cx - 51, y + 52, 102, 8); g.fillStyle = '#6fb0ff'; g.fillRect(cx - 50, y + 53, q.fuel * 100, 6);
  text(`${pad.active || touch ? '' : 'W '}${T.fast}`, cx - 58, y + 61, '#fff', 12, 'right'); text(`${pad.active ? `${pad.cap('east')} ` : touch ? '' : 'F '}${T.home}`, cx + 58, y + 61, '#fff', 12, 'left');
}
/** Where it would land just now, and where the one it is meant for will be by then. */
function dropping(q: Squad): NonNullable<Parameters<View['draw']>[6]> {
  const f = view.flights.get(q.id), w = WING[q.what];
  if (!f) return [];
  const at = { x: f.x + Math.sin(f.yaw) * w.reach, z: f.z - Math.cos(f.yaw) * w.reach, yaw: f.yaw }, color = q.run ? (q.loose < 0.35 ? '#5dff8a' : '#ffe58a') : '#ffffff';
  const all: NonNullable<Parameters<View['draw']>[6]> = [q.what === 'torp' ? { ...at, wide: w.wide * ((q.run ? q.loose : 1) - 0.25), deep: 0, color, lane: DROP.range, live: DROP.live } : { ...at, wide: w.wide * (q.run ? q.loose : 1) + 1.5, deep: w.deep * (q.run ? q.loose : 1) + 1, color }];
  const foe = prey(f);
  if (foe) {
    const p = view.poses[foe.id], d = Math.hypot(p.x - f.x, p.z - f.z), swim = q.what === 'torp' ? Math.min(d, 60) : 0, t = Math.max(0, d - w.reach - swim) / q.speed + (q.what === 'torp' ? swim / DROP.speed : q.what === 'bomb' ? w.reach / 27 : w.reach / 95);
    all.push({ x: p.x + Math.sin(p.yaw) * foe.speed * t, z: p.z - Math.cos(p.yaw) * foe.speed * t, yaw: p.yaw, wide: 2.2, deep: 2.2, color: '#ffd43b' });
  }
  return all;
}
/** The foe ahead of the planes. */
function prey(f: { x: number; z: number; yaw: number }): Ship | null {
  let best: Ship | null = null, least = 0.7;
  for (const s of sim.ships) { if (!s.team || !s.alive || !s.seen) continue; const d = Math.hypot(s.x - f.x, s.z - f.z), a = Math.abs(wrap(Math.atan2(s.x - f.x, -(s.z - f.z)) - f.yaw)) + d / 900; if (d < 420 && a < least) { least = a; best = s; } }
  return best;
}

// ---- the small chart and the large one ------------------------------------------------------------------------
let ground: HTMLCanvasElement;
function sea(): void {
  const n = 600; ground = document.createElement('canvas'); ground.width = ground.height = n;
  const c = ground.getContext('2d')!, im = c.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = sim.chart.height(((i + 0.5) / n - 0.5) * 2 * EDGE, ((j + 0.5) / n - 0.5) * 2 * EDGE, false), [r, q, b] = h > 1.6 ? [124, 195, 106] : h > 0 ? [241, 221, 166] : h > -3 ? [74, 160, 214] : [42, 118, 178], k = (j * n + i) * 4; im.data[k] = r; im.data[k + 1] = q; im.data[k + 2] = b; im.data[k + 3] = 255; }
  c.putImageData(im, 0, 0);
  c.strokeStyle = '#ffffff26'; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo((i * n) / 6, 0); c.lineTo((i * n) / 6, n); c.moveTo(0, (i * n) / 6); c.lineTo(n, (i * n) / 6); c.stroke(); }
}
function plot(el: HTMLCanvasElement, big: boolean): void {
  const c = el.getContext('2d')!, n = el.width, k = n / (EDGE * 2), at = (v: number): number => (v + EDGE) * k, s = me(), u = n / 424;
  c.drawImage(ground, 0, 0, n, n);
  c.lineWidth = 2 * u;
  for (const p of sim.puffs) { c.fillStyle = '#ffffff70'; c.beginPath(); c.arc(at(p.x), at(p.z), SMOKE.radius * k, 0, 7); c.fill(); }
  if (sim.ring < 900) { c.strokeStyle = '#ff5a5a'; c.beginPath(); c.arc(at(0), at(0), sim.ring * k, 0, 7); c.stroke(); }
  if (s.alive) {
    const w = cam.scope ? 0.1 : 0.42, yaw = cam.yaw + cam.off - Math.PI / 2;
    c.fillStyle = '#ffffff38'; c.beginPath(); c.moveTo(at(s.x), at(s.z)); c.arc(at(s.x), at(s.z), (sim.range(s) || 200) * k, yaw - w, yaw + w); c.fill();
    c.setLineDash([6 * u, 6 * u]); c.strokeStyle = '#ffffffb0'; c.beginPath(); c.arc(at(s.x), at(s.z), sim.range(s) * k, 0, 7); c.stroke();
    c.strokeStyle = '#ffd43bb0'; c.beginPath(); c.arc(at(s.x), at(s.z), sim.shows(s) * k, 0, 7); c.stroke(); c.setLineDash([]);
    if (pilot) { c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(at(s.x), at(s.z)); c.lineTo(at(pilot.way[0]), at(pilot.way[1])); c.lineTo(at(pilot.goal[0]), at(pilot.goal[1])); c.stroke(); }
  }
  for (const t of sim.torps) if (t.team === 0 || t.seen) { c.fillStyle = t.team ? '#ff5a5a' : '#ffb13d'; c.fillRect(at(t.x) - 1.5 * u, at(t.z) - 1.5 * u, 3 * u, 3 * u); }
  if (big && pad.active) { const x = at(hand.x), z = at(hand.z), d = 16 * u; c.lineWidth = 4 * u; for (const [col, w] of [['#0b1034', 5], ['#ffd43b', 2.5]] as const) { c.strokeStyle = col; c.lineWidth = w * u; c.beginPath(); c.moveTo(x - d, z); c.lineTo(x + d, z); c.moveTo(x, z - d); c.lineTo(x, z + d); c.stroke(); } c.lineWidth = 2 * u; }
  for (const f of sim.air.guards) { c.strokeStyle = f.team ? '#ff5a5a' : '#6fb0ff'; c.beginPath(); c.arc(at(f.x), at(f.z), GUARD.radius * k, 0, 7); c.stroke(); }
  for (const f of sim.air.squads) if (!f.team || f.seen) { const z = 7 * u * (big ? 0.8 : 1); c.save(); c.translate(at(f.x), at(f.z)); c.rotate(f.yaw); c.beginPath(); c.moveTo(0, -z); c.lineTo(z, z * 0.8); c.lineTo(0, z * 0.2); c.lineTo(-z, z * 0.8); c.closePath(); c.fillStyle = f.by === ME ? '#ffd43b' : f.team ? '#ff9a90' : '#b8d4ff'; c.fill(); c.strokeStyle = '#0b1034'; c.lineWidth = 1.5 * u; c.stroke(); c.restore(); }
  for (const q of sim.ships) {
    if (!q.alive || (q.team && !q.seen)) continue;
    const z = ({ dd: 6, ca: 8, bb: 10, cv: 10 }[q.kind] + (q.id === ME ? 2 : 0)) * u * (big ? 0.8 : 1);
    c.save(); c.translate(at(q.x), at(q.z)); c.rotate(q.yaw); c.beginPath(); c.moveTo(0, -z * 1.4); c.lineTo(z * 0.75, z); c.lineTo(-z * 0.75, z); c.closePath(); c.fillStyle = q.id === ME ? '#fff' : TEAM[q.team]; c.fill(); c.strokeStyle = q === aim?.foe ? '#ffd43b' : '#0b1034'; c.lineWidth = 2 * u; c.stroke(); c.restore();
  }
}

// ---- the clock --------------------------------------------------------------------------------------------------
let plotIn = 0, spin = 0.7, shownShip = -1;
function frame(dt: number): void {
  hands(dt);
  if (mode === 'pause') return;
  if (mode === 'title' || mode === 'dress' || mode === 'done') {
    const runs = mode !== 'done';
    if (runs) loop.steps(dt, () => { view.remember(sim); sim.step({}); view.events(sim, -1); });
    if (sim.over && runs) { demo(); wear(); }
    view.place(sim, runs ? loop.between : 1, dt);
    // Around the ship that is picked. When one dresses it, it is seen from the side and from near.
    const s = model(), p = view.poses[s.id], l = HULL[s.kind].long, near = mode === 'dress';
    spin += dt * (near ? 0.16 : 0.09);
    if (s.id !== shownShip) { shownShip = s.id; if (runs) wear(); }
    const yaw = near ? p.yaw - Math.PI / 2 + Math.sin(spin) * 0.75 : p.yaw + spin, far = near ? l * 1.3 + 4 : l * 1.05 + 9, slide = near ? Math.tan(0.4) * far * Math.min(0.62, (W / H) * 0.34) : 0;
    Object.assign(view.eye, { x: p.x - Math.sin(yaw) * far + Math.cos(yaw) * slide, y: near ? l * 0.13 + 2 : l * 0.3 + 3, z: p.z + Math.cos(yaw) * far + Math.sin(yaw) * slide, yaw, pitch: near ? -0.1 : -0.36, fov: 46 });
    view.eye.y = Math.max(view.eye.y, sim.chart.height(view.eye.x, view.eye.z) + 3);
    view.draw(sim, s.id, runs ? loop.between : 1, dt, false);
    g.setTransform(R, 0, 0, R, 0, 0); g.clearRect(0, 0, W, H);
    return;
  }
  if (!locked && !touch && !pad.active && $('chart').hidden && mouse.inside && !cam.free) {
    // No lock here: near the edge of the window the view keeps turning.
    const m = Math.min(110, W * 0.12), x = mouse.x < m ? mouse.x / m - 1 : mouse.x > W - m ? 1 - (W - mouse.x) / m : 0;
    if (x) turn(x * 900 * dt, 0);
  }
  if (mouse.down && playing() && !want.torp && (mouse.next -= dt) <= 0) { want.fire = 1; mouse.next = 0.22; }
  loop.steps(dt, () => { view.remember(sim); sim.step(me().alive ? { [ME]: order() } : {}); keys.flush(); view.events(sim, ME); news(); whistles(1 / HZ); breech(); });
  const k = loop.between, s = me();
  view.place(sim, k, dt);
  if (!s.alive && watching < 0) next();
  look();
  if (!wing()) after.left -= dt;
  // In the run one looks down at where it will land.
  else if (wing()!.run) cam.pitch += ({ rocket: -0.3, torp: -0.16, bomb: -0.52 }[wing()!.what] - cam.pitch) * Math.min(1, dt * 2.5);
  if (s.alive) range(); else aim = null;
  const flying = wing();
  const lanes: Parameters<View['draw']>[5] = [];
  if (want.torp && s.alive) {
    const t = HULL[s.kind].tubes!, yaw = bearing(), able = s.tubes.some((_, i) => sim.tube(s, i, yaw));
    lanes.push({ yaw, range: t.range, wide: ((t.each - 1) / 2) * (want.wide ? 0.07 : 0.025), color: able ? '#7dff9a' : '#ff8f8f' });
    if (aim?.foe) { const to = sim.lead(s, aim.foe, t.speed); lanes.push({ yaw: Math.atan2(to.x - s.x, -(to.z - s.z)), range: Math.min(t.range, Math.hypot(to.x - s.x, to.z - s.z)), wide: 0, color: '#ffffff' }); }
  }
  view.draw(sim, s.alive ? ME : watching >= 0 ? watching : ME, k, dt, cam.scope, lanes, flying ? dropping(flying) : []);
  view.stage.ease(dt * 1000);
  marks(); hud(dt);
  if ((plotIn -= dt) <= 0) { plotIn = 0.1; plot($('mini').querySelector('canvas')!, false); if (!$('chart').hidden) plot($('chart').querySelector('canvas')!, true); }
  if (endIn > 0 && (endIn -= dt) <= 0) finish();
}
const loop = new Loop(frame, HZ);
function fit(): void { W = innerWidth; H = innerHeight; R = Math.min(2, devicePixelRatio || 1); over.width = W * R; over.height = H * R; view.stage.resize(W, H); }

// ---- the title ----------------------------------------------------------------------------------------------------
const press = (el: HTMLElement, on: boolean): void => el.setAttribute('aria-pressed', String(on));
/** The ship behind the title: one of the picked kind, and it wears what was picked. */
function model(): Ship { return sim.ships.find((q) => !q.team && q.alive && q.kind === set.kind) ?? sim.ships.find((q) => q.alive) ?? sim.ships[0]; }
function wear(): void {
  const m = model();
  for (const s of sim.ships) view.dress(s, s === m ? { flag: set.flag, paint: set.paint } : wears(s.hero, s.id));
  $('worn').textContent = T.worn(heroName(set.flag), set.paint === 'plain' ? T.plain : heroName(set.paint));
}
function settings(): void {
  [...$('kinds').children].forEach((b, i) => press(b as HTMLElement, KINDS[i] === set.kind));
  for (const b of document.querySelectorAll<HTMLElement>('[data-mode]')) press(b, b.dataset.mode === set.mode);
  const duel = set.mode === 'duel';
  $('sizes').replaceChildren(...(duel ? DUELS.map((n) => [n, T.versus(n, n)] as const) : FEWS.map((f, i) => [i, T.versus(f.us, f.them.flat().length)] as const)).map(([v, t]) => { const b = document.createElement('button'); b.textContent = t; press(b, v === (duel ? set.duel : set.few)); b.onclick = () => { if (duel) set.duel = v; else set.few = v; sound.wake(); sound.play('pick'); settings(); }; return b; }));
  [...$('charts').querySelectorAll('button')].forEach((b, i) => press(b, CHARTS[i] === set.chart));
  [...$('levels').querySelectorAll('button')].forEach((b, i) => press(b, i === set.level));
  const stars = best[`${set.few}-${set.level}`] ?? 0;
  $('pick').textContent = T.about[set.kind];
  $('about').textContent = duel ? T.aboutDuel : `${T.aboutFew}${stars ? ` ${T.bestFew(score(stars))}` : ''}`;
}
for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) { const [k, i] = e.dataset.t!.split('.'), v = (T as unknown as Record<string, string | string[]>)[k]; e.textContent = i ? v[+i] : (v as string); }
$('kinds').innerHTML = KINDS.map((k) => { const h = HULL[k], bar = (n: string, v: number): string => `<em style="font-style:normal">${n}</em><i style="--v:${Math.round(v * 100)}%"></i>`; return `<button><b>${T.kinds[k]}</b><span>${T.about[k]}</span><div class="stat">${bar(T.stats[0], h.hp / 62000)}${bar(T.stats[1], h.knots / 38)}${bar(T.stats[2], k === 'cv' ? 1 : h.guns.range / (19 * KM))}${bar(T.stats[3], 1.12 - h.seen / (17 * KM))}</div></button>`; }).join('');
[...$('kinds').children].forEach((b, i) => b.addEventListener('click', () => { set.kind = KINDS[i]; sound.wake(); sound.play('pick'); settings(); wear(); }));
for (const c of CHARTS) { const b = document.createElement('button'); b.textContent = T.charts[c]; b.onclick = () => { set.chart = c; sound.wake(); sound.play('pick'); settings(); demo(); wear(); }; $('charts').append(b); }
[...$('levels').querySelectorAll('button')].forEach((b, i) => { b.onclick = () => { set.level = i; sound.wake(); sound.play('pick'); settings(); }; });
for (const b of document.querySelectorAll<HTMLElement>('[data-mode]')) b.onclick = () => { set.mode = b.dataset.mode as Mode; sound.wake(); sound.play('pick'); settings(); };
{
  // Each flag and coat is a button, so a mouse, a finger and the keyboard can all pick.
  const pick = <V extends string>(box: string, all: readonly V[], name: (v: V) => string, art: (v: V) => HTMLElement, now: () => V, take: (v: V) => void): (() => void) => {
    const mark = (): void => [...$(box).children].forEach((b, i) => press(b as HTMLElement, all[i] === now()));
    $(box).replaceChildren(...all.map((v) => { const b = document.createElement('button'), t = document.createElement('span'); t.textContent = name(v); b.append(art(v), t); b.onclick = () => { take(v); sound.wake(); sound.play('pick'); mark(); wear(); save(); }; return b; }));
    return mark;
  };
  const marks = [
    pick<HeroId>('flags', CAST, (h) => heroName(h), (h) => { const i = new Image(); i.src = portrait(h); i.alt = ''; return i; }, () => set.flag, (h) => { set.flag = h; }),
    pick<Paint>('paints', PAINTS, (p) => (p === 'plain' ? T.plain : heroName(p)), (p) => { const c = document.createElement('canvas'), from = coat(p); c.width = 200; c.height = 44; c.getContext('2d')!.drawImage(from, from.width - 291, 0, 291, 64, 0, 0, 200, 44); return c; }, () => set.paint, (p) => { set.paint = p; }),
  ];
  for (const m of marks) m();
  $('dress').onclick = () => { wear(); show('dress'); $('flags').querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); };
  $('dressed').onclick = () => { show('title'); wear(); settings(); $('dress').focus(); };
}
$('start').onclick = () => start();
$('again').onclick = () => start();
$('help').onclick = () => { $('p-title').textContent = T.controls; $('on').textContent = T.back; $('quit').hidden = $('so-far').hidden = true; show('pause'); $('on').focus(); };
$('on').onclick = go;
const home = (): void => { started = false; show('title'); settings(); demo(); wear(); };
$('quit').onclick = home;
$('other').onclick = home;
{ const { hall } = document.documentElement.dataset; for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; } }
$('pause').onclick = () => { if (mode === 'play') pause(); };
$('shut').onclick = (e) => { e.stopPropagation(); chart(false); };
const voice = (): void => { $('voice').textContent = `${T.sound} ${sound.muted ? T.off : T.on}`; };
$('voice').onclick = () => { sound.mute(!sound.muted); voice(); };
voice();
addEventListener('resize', fit);
addEventListener('blur', () => { if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
// For the tests and for pictures.
Object.assign(globalThis, { blockade: { thumbs, hand, sound, wear, show, get sim() { return sim; }, get mode() { return mode; }, get aim() { return aim; }, view, cam, want, frame, start, stop() { loop.stop(); }, set, half, speed: { dd: HULL.dd.guns.speed, ca: HULL.ca.guns.speed, bb: HULL.bb.guns.speed, cv: 90 } } });
fit(); settings(); hints();
if (touch) view.stage.sharp = 0.8;
// Without the animals the flags are only blank, so a picture that fails stops nothing.
void loadAnimals().catch(() => {}).then(() => {
  // Somebody may have been quicker than the pictures.
  if (started) for (const s of sim.ships) view.dress(s, suit(s)); else { demo(); wear(); show('title'); }
  loop.start(); Object.assign(globalThis, { ready: true });
});
