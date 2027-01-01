// The page of the sea battle: the bridge, what one points at, the panels and the clock.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:blockade';
import '../../../shared/content/saving';
import { Loop, Menu, Thumbs, keep, kept, onPress, picture } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { Drops, EFFORTS, Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import { Mind, mark, sail } from './bots';
import * as value from './coins';
import { CHARTS, type ChartId } from './chart';
import { glide, type Squad } from './air';
import { DROP, DUELS, EDGE, FEWS, FULL, GUARD, HULL, HZ, KINDS, KM, KNOT, PLANES, SKILL, SMOKE, SQUAD, STOP, TEAM, WING, type Ammo, type Kind, type Mode, type Plane } from './data';
import { Sim, half, idle, wrap, type Order, type Event, type Setup, type Ship } from './sim';
import { PAINTS, coat, loadAnimals, portrait, wears, type Dress, type Paint } from './dress';
import { across, sound, type Sound } from './sound';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts, type Pick } from './online';
import { NARROW, SLANT, View, type Flight } from './view';
import { SIGNS, T, heroName, stars as score, type Said } from './words';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string): E => document.getElementById(id) as E;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
let ME = 0;
/** Everybody else at the table, where there are others: what they are called, what they wear, and what has happened since the last picture. */
const party = Party.here<Pick, Opts>({ game: online, sides: (o) => (o.mode === 'duel' ? o.size : FEWS[FEWS.length - 1].us), begin: together, back: () => home() });
let live: Live<Sim, Order> | null = null, told: Event[] = [];
let names = new Map<number, string>(), coats = new Map<number, Dress>();
const us = (): 0 | 1 => sim.ships[ME].team;
const foe = (s: { team: 0 | 1 }): boolean => s.team !== us();
/** Nobody can hold up the others. */
const runs = (): boolean => mode === 'play' || (mode === 'pause' && started && !!live && !party!.alone);
const canvas = $<HTMLCanvasElement>('stage'), over = $<HTMLCanvasElement>('marks'), g = over.getContext('2d')!;
let view: View;
try { view = new View(canvas); } catch (e) { $('title').innerHTML = `<h1>${T.title}</h1><p>${T.no3d}</p>`; throw e; }

let mode: 'title' | 'dress' | 'play' | 'pause' | 'done' = 'title';
let sim: Sim;
let endIn = 0;
/** Coins fly to the player's ship, or to the lower middle where one stands on it. */
const pay = new Pay(), drops = new Drops(canvas, () => { const p = view.poses[ME], at = p && !view.glass && view.stage.spot(p.x, 4, p.z); return at && at[1] < innerHeight * 0.8 ? [at[0], at[1]] : [innerWidth / 2, innerHeight * 0.66]; });

// ---- what is in the player's hands: keys and mouse, a gamepad or two thumbs --------------------------
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
/** The same thing said for whatever is in use just now. */
const say = ([keys, pads, thumb]: Said): string => (touch && !pad.active ? thumb : io.named(pad.active ? pads : keys));
function setTouch(on: boolean): void { if (touch === on) return; touch = on; hints(); }
type Button = 'fire' | 'home' | 'zoom' | 'eyes' | 'lock' | 'more' | 'less' | 'map' | 'pause' | 'k0' | 'k1' | 'k2' | 'k3' | 'k4' | 'k5';
const REACH = 46;
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => { sound.wake(); setTouch(true); }, REACH, 0.42);
document.body.addEventListener('touchstart', () => setTouch(true), { passive: true, capture: true });
/** A finger that comes and goes at once and not on a button: it picks a ship or a place on the sea. */
let poked: { x: number; y: number } | null = null, poking: { id: number; x: number; y: number; at: number } | null = null;
$('pad').addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; poking = (e.target as HTMLElement).closest('[data-b],#stick') ? null : { id: t.identifier, x: t.clientX, y: t.clientY, at: e.timeStamp }; });
$('pad').addEventListener('touchend', (e) => { const t = e.changedTouches[0], p = poking; if (p && p.id === t.identifier && e.timeStamp - p.at < 280 && Math.hypot(t.clientX - p.x, t.clientY - p.y) < 12) poked = { x: t.clientX, y: t.clientY }; });
/** Whether a command counts now. The gamepad has the chart to itself while that is open. */
const sails = (byPad: boolean): boolean => playing() && !(byPad && !$('chart').hidden);
/** Another plane, or shells of both kinds, torpedoes close together and spread out. */
function other(step: number): void {
  if (me().kind === 'cv') hand.plane = (hand.plane + step + 3) % 3;
  else {
    const n = me().tubes.length ? 4 : 2, at = ((want.torp ? 2 + +want.wide : +(want.ammo === 'ap')) + step + n) % n;
    want.torp = at > 1; if (at < 2) want.ammo = at ? 'ap' : 'he'; else { want.wide = at === 3; }
  }
  sound.play('pick');
}
const helm = (by: number): void => { if (playing()) { want.helm = clamp(want.helm + by, -1, 1); pilot = null; } };
const io = inputs({
  id: 'blockade', lines: () => lines,
  keys: { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Tab: 'score' },
  pad: { r2: 'fire', l1: 'score', up: 'up', down: 'down' },
  on: () => mode === 'play', padOn: () => !!$('chart').hidden,
  change: (lost) => {
    if (pad.active) { sound.wake(); mouse.down = false; touch = false; }
    hints();
    if (lost && mode === 'play') pause();
  },
  pause: (byPad) => {
    if (byPad) { if (mode === 'play') pause(); return; }
    if (!$('chart').hidden) chart(false); else if (mode === 'dress') $('dressed').click(); else if (mode === 'play') pause(); else if (mode === 'pause') go();
  },
  runs: {
    port: { keys: ['KeyQ'], run: () => helm(-0.5) },
    starboard: { keys: ['KeyE'], run: () => helm(0.5) },
    one: { keys: ['Digit1'], run: () => { if (playing()) arm(0); } },
    two: { keys: ['Digit2'], run: () => { if (playing()) arm(1); } },
    three: { keys: ['Digit3'], run: () => { if (playing()) arm(2); } },
    before: { pad: ['left'], run: (byPad) => { if (sails(byPad)) other(-1); } },
    after: { pad: ['right'], run: (byPad) => { if (sails(byPad)) other(1); } },
    lock: { keys: ['KeyX'], pad: ['south', 'r1'], run: (byPad) => { if (sails(byPad) && me().kind !== 'cv') locks(); } },
    refresh: { keys: ['KeyR'], pad: ['west'], run: (byPad) => { if (sails(byPad)) want.control = true; } },
    first: { keys: ['KeyT'], pad: ['north'], run: (byPad) => { if (sails(byPad)) want.use[0] = true; } },
    second: { keys: ['KeyY'], pad: ['east'], run: (byPad) => { if (sails(byPad)) { if (byPad && wing()) recall(); else want.use[1] = true; } } },
    recall: { keys: ['KeyF'], run: () => { if (playing() && me().kind === 'cv') recall(); } },
    zoom: { keys: ['KeyZ'], pad: ['l2'], run: (byPad) => { if (sails(byPad)) magnify(); } },
    eyes: { keys: ['KeyV'], pad: ['r3'], run: (byPad) => { if (mode === 'play' && !(byPad && !$('chart').hidden)) eyes(); } },
    chart: { keys: ['KeyM'], pad: ['view'], run: (byPad) => { if (mode !== 'play') return; const open = !!$('chart').hidden; if (open && byPad) Object.assign(hand, { x: me().x, z: me().z }); chart(open); } },
    mute: { keys: ['KeyN'], run: () => { sound.mute(!sound.muted); } },
  },
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'pause') go(); }; },
});
const { controls, keys, pad, guide } = io;
/** The parts of the title that become buttons where there is no room. */
let folds: ReturnType<typeof fitted> | null = null;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (mode === 'play' ? null : $({ title: 'title', dress: 'outfit', pause: 'paused', done: 'done' }[mode])), () => { if (guide.close() || party?.back() || folds?.close()) return; if (mode === 'dress') $('dressed').click(); else if (mode === 'pause') $('on').click(); });

// ---- what is kept ------------------------------------------------------------------------------
const last = kept('blockade');
const one = <V>(v: unknown, of: readonly V[], or: V): V => (of.includes(v as V) ? (v as V) : or);
const set = { kind: one<Kind>(last.kind, KINDS, 'ca'), mode: one<Mode>(last.mode, ['duel', 'few'], 'duel'), duel: one<number>(last.duel, DUELS, 9), few: one<number>(last.few, [0, 1, 2], 1), chart: one<ChartId>(last.chart, CHARTS, 'strip'), level: one<number>(last.level, [0, 1, 2], 1), flag: one<HeroId>(last.flag, CAST, 'badger'), paint: one<Paint>(last.paint, PAINTS, 'badger'), eyes: one<Eyes>(last.eyes === 'first' ? 'behind' : last.eyes, ['high', 'behind'], 'high') };
/** From high above, always to the north, or close behind the ship and its planes, all the way round. It was 'first' while one stood on the bridge. */
type Eyes = 'high' | 'behind';
const behind = (): boolean => set.eyes === 'behind';
/** The player wears what was picked, everybody else what suits them. */
const suit = (s: Ship): Dress => coats.get(s.id) ?? (s.id === ME ? { flag: set.flag, paint: set.paint } : wears(s.hero, s.id));
const best = (last.best && typeof last.best === 'object' ? last.best : {}) as Record<string, number>;
const save = (): void => keep('blockade', { ...set, best });
const setup = (seed: number, watch = false): Setup => ({ seed, mode: set.mode, size: set.mode === 'duel' ? set.duel : set.few, chart: set.chart, kind: set.kind, hero: set.flag, level: set.level, watch });

// ---- what the player does ------------------------------------------------------------

/** Where in the window one points, from -1 to 1 to the right and up. The picture leans that way, so that one sees as far as the guns reach. */
const cam = { u: 0, v: 0.3, zoom: 1, far: 0, x: 0, z: 0, /** From behind: where one looks, and how much closer. */ yaw: 0, pitch: -0.04, glass: 0, fov: 60 };
const GLASS = [60, 28, 14, 7];
/** How far up the camera is for each ship, how much one can change that, and how far the picture leans, as a share of what it shows. */
const HIGH: Record<Kind, number> = { dd: 460, ca: 540, bb: 660, cv: 620 }, ZOOMS = [0.7, 1, 1.4, 1.9], LEAN = 0.75;
const want = { bell: FULL, helm: 0, ammo: 'he' as Ammo, torp: false, wide: false, fire: 0 as 0 | 1 | 2, control: false, use: [false, false] as [boolean, boolean], launch: null as Plane | null, strike: false, home: false };
/** The player's planes, while they are out. Then the view goes with them and the ship keeps its course. */
/** What the stick, the left thumb and the buttons ask for: which way to go on the map, and faster. */
const hand = { head: null as number | null, side: 0, push: 0, down: new Set<Button>(), next: 0, plane: 0, x: 0, z: 0 };
const wing = (): Squad | null => (mode !== 'title' && mode !== 'dress' && me()?.alive && me().kind === 'cv' ? sim.air.of(me()) : null);
/** After the last ones have let go one still sees what comes of it. */
let after = { x: 0, z: 0, left: 0 };
/** They were called back: then there is nothing more to watch. */
let recalled = false;
let lock = -1;
let pilot: Mind | null = null;
let watching = -1;
let mouse = { down: false, at: 0, last: -1e9, next: 0, x: 0, y: 0, inside: false };
/** Where the guns are meant to hit just now, and at what distance. */
let aim: { x: number; z: number; y: number; far: number; secs: number; foe: Ship | null; /** Where that one will be when they get there. */ lead: { x: number; z: number } | null; auto: boolean } | null = null;

const me = (): Ship => sim.ships[ME];
const playing = (): boolean => mode === 'play' && me().alive && !sim.over;
addEventListener('mousemove', (e) => {
  if (touch) return;
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
  if (mode === 'play' && $('chart').hidden && behind()) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) turn(e.movementX * 0.0019, -e.movementY * 0.0015); } else if (mode === 'play' && $('chart').hidden) { cam.u = clamp((mouse.x / W) * 2 - 1, -1, 1); cam.v = clamp(1 - (mouse.y / H) * 2, -1, 1); }
});
document.documentElement.addEventListener('mouseleave', () => { mouse.inside = false; });
/** Half of what the picture shows of the sea, to the side and up the map. */
const shows = (): [number, number] => { const t = cam.far * Math.tan((NARROW * Math.PI) / 360); return [t * (W / H), t / -Math.sin(SLANT)]; };
/** Moves what one points at, as a stick or a thumb does. Over a place where shells would meet a foe it goes slower. */
function push(du: number, dv: number): void { const k = aim?.auto && lock < 0 ? 0.4 : 1; if (behind()) { turn(du * k * 1.3, dv * k * 0.6); return; } cam.u = clamp(cam.u + du * k, -1, 1); cam.v = clamp(cam.v + dv * k, -1, 1); }
/** Points at a place on the sea. */
function point(x: number, z: number, k = 1): void { if (behind()) { const [yaw, pitch] = towards(x, z); cam.yaw = wrap(cam.yaw + wrap(yaw - cam.yaw) * k); cam.pitch += (pitch - cam.pitch) * k; return; } const [a, b] = shows(), s = me(); cam.u += (clamp((x - s.x) / (a * (1 + LEAN)), -1, 1) - cam.u) * k; cam.v += (clamp((s.z - z) / (b * (1 + LEAN)), -1, 1) - cam.v) * k; }
/** Turns the view round the ship, slower from closer. */
function turn(yaw: number, pitch: number): void { const k = cam.fov / 50; cam.yaw = wrap(cam.yaw + yaw * k); cam.pitch = clamp(cam.pitch + pitch * k, -0.6, 0.3); }
/** Which way to look to have a place on the sea in the middle. The camera goes round the ship, so it is always right behind it, seen from there. */
const towards = (x: number, z: number): [yaw: number, pitch: number] => { const e = view.eye, o = view.focus; return [Math.atan2(x - o.x, -(z - o.z)), -Math.atan2(e.y, Math.hypot(x - o.x, z - o.z) + Math.hypot(e.x - o.x, e.z - o.z))]; };
/** The place on the sea one points at. From behind that is in the middle, and the horizon is as far as it goes. */
function pointed(): [x: number, z: number] {
  if (!behind()) return view.under(cam.u, cam.v, W / H);
  const e = view.eye, far = Math.min(cam.pitch < -0.001 ? e.y / Math.tan(-cam.pitch) : 1e9, 22 * KM);
  return [e.x + Math.sin(cam.yaw) * far, e.z - Math.cos(cam.yaw) * far];
}
/** From one way of looking to the other, still at the same place. */
function eyes(to: Eyes = behind() ? 'high' : 'behind'): void {
  if (to === set.eyes) return;
  const at = aim && { x: aim.x, z: aim.z }, q = wing();
  set.eyes = to; save(); choices(); subject = ''; lit = 0; cam.glass = 0; cam.fov = GLASS[0];
  if (mode !== 'play' && mode !== 'pause') return;
  look(0);
  if (q) { cam.yaw = q.yaw; cam.pitch = -0.16; } else if (at) point(at.x, at.z);
  look(0);
  if (behind()) grab(); else release();
  if (mode === 'play') { tell(T[to], 1.5); sound.play('pick', 0.6); }
}
/** From behind the mouse is held, so that one can turn all the way round. */
let locked = false, freed = false;
function release(): void { if (document.pointerLockElement === canvas) { freed = true; document.exitPointerLock(); } }
function grab(): void {
  if (!behind() || mode !== 'play' || touch || pad.active || !$('chart').hidden) return;
  if ((document.pointerLockElement === canvas && !freed) || !canvas.requestPointerLock) return;
  try { (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* Frames may forbid it. Then the edges of the window turn the view. */ }
}
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === canvas;
  // Escape takes the mouse back without telling us about the key.
  if (locked && !now && !freed && mode === 'play') pause();
  if (!now) freed = false;
  locked = now;
});
canvas.addEventListener('mousedown', (e) => {
  setTouch(false);
  if (mode !== 'play') return;
  grab();
  if (e.button === 2) { if (playing() && me().kind !== 'cv') locks(); return; }
  if (e.button) return;
  mouse.down = true;
  trigger();
});
/** Fires all that is ready and points there, or tells the planes to begin or to let go. */
function trigger(): void {
  if (!me().alive) { next(); return; }
  if (me().kind === 'cv') {
    if (wing()) want.strike = true;
    else if (after.left > 0) after.left = 0;
    else if (pad.active) takeOff(PLANES[hand.plane]);
    else { tell(say(T.fly.take), 2.5); sound.play('dry', 0.7); }
    return;
  }
  want.fire = 2;
  if (playing()) tryFire();
}
/** Picks what is fired, or sends the planes of that place. Torpedoes once more: close together or spread out. */
function arm(i: number): void {
  if (me().kind === 'cv') { takeOff(PLANES[i]); return; }
  if (i < 2) { want.torp = false; want.ammo = i ? 'ap' : 'he'; } else {
    if (!me().tubes.length) return;
    if (want.torp) want.wide = !want.wide;
    want.torp = true;
  }
  sound.play('pick');
}
function telegraph(by: number): void { const n = clamp(want.bell + by, 0, FULL); if (n !== want.bell) { want.bell = n; sound.play('bell', 0.6); } }
function locks(): void { const f = near(130); lock = f && f.id !== lock ? f.id : -1; if (lock >= 0) sound.play('pick'); }
function recall(): void { if (wing()) want.home = recalled = true; after.left = 0; }
function magnify(): void { if (behind()) { if (!wing()) cam.glass = (cam.glass + 1) % GLASS.length; } else cam.zoom = (cam.zoom + 1) % ZOOMS.length; sound.play('pick', 0.6); }
/** The left stick or thumb, the buttons, and what the right one turns. Once for every picture, before the steps. */
function hands(dt: number): void {
  controls.read(); menu.read(dt);
  document.body.classList.toggle('flying', mode === 'play' && !!wing());
  if (mode !== 'play') { hand.head = null; hand.push = 0; hand.down = thumbs.take(); poked = null; return; }
  const now = thumbs.take(), was = hand.down, hit = (b: Button): boolean => now.has(b) && !was.has(b), flies = !!wing(), look = thumbs.turned(), P = pad;
  if (hit('pause')) { hand.down = now; pause(); return; }
  if (!$('chart').hidden) {
    // The cross on the chart goes where the stick pushes it.
    hand.down = now; hand.head = null; hand.push = 0;
    hand.x = clamp(hand.x + P.left.x * dt * 620, -EDGE, EDGE); hand.z = clamp(hand.z + P.left.y * dt * 620, -EDGE, EDGE);
    if (P.pressed('south')) { course(hand.x, hand.z); chart(false); } else if (P.pressed('east')) chart(false);
    return;
  }
  const s = thumbs.pulled, [sx, sy] = s ? [s.dx / REACH, s.dy / REACH] : [P.left.x, P.left.y];
  // Up is up the map, or where one looks.
  hand.head = Math.hypot(sx, sy) > 0.35 ? wrap(Math.atan2(sx, -sy) + (behind() ? cam.yaw : 0)) : null;
  hand.side = Math.abs(sx) > 0.15 ? clamp(sx, -1, 1) : 0;
  hand.push = flies ? +(now.has('more') || P.down('up')) - +(now.has('less') || P.down('down')) : 0;
  if (look[0] || look[1]) { if (Math.hypot(...look) > 6) lock = -1; push((look[0] / W) * 3, (-look[1] / H) * 3); }
  if (P.right.x || P.right.y) { const k = 1.7 * dt, n = Math.hypot(P.right.x, P.right.y); if (n > 0.6) lock = -1; push(P.right.x * n * k * Math.min(1, H / W * 1.4), -P.right.y * n * k); }
  if (hit('map')) { Object.assign(hand, { x: me().x, z: me().z }); chart(true); }
  if (poked && behind()) { const f = tapped(poked.x, poked.y); poked = null; if (!me().alive) next(); else if (f && me().kind !== 'cv') { lock = f.id; sound.play('pick'); } }
  if (poked) {
    const p = poked, [x, z] = view.under((p.x / W) * 2 - 1, 1 - (p.y / H) * 2, W / H);
    poked = null;
    if (!me().alive) next();
    else if (me().kind !== 'cv') { const f = near(34, [x, z]); lock = f ? f.id : -1; if (f) sound.play('pick'); else point(x, z); }
  }
  if (hit('fire') || P.hit('fire')) trigger();
  // Held on, it goes on firing.
  else if ((now.has('fire') || P.down('fire')) && playing() && me().kind !== 'cv' && !want.torp) want.fire = 2;
  const bell = +(hit('more') || P.hit('up')) - +(hit('less') || P.hit('down'));
  P.flush();
  hand.down = now;
  if (!playing()) return;
  if (!flies && bell) telegraph(bell);
  for (const i of [0, 1, 2]) if (hit(`k${i}` as Button)) arm(i);
  if (hit('k3')) want.control = true;
  if (hit('k4')) want.use[0] = true;
  if (hit('k5')) want.use[1] = true;
  if (hit('home') && flies) recall();
  if (hit('zoom')) magnify();
  if (hit('eyes')) eyes();
  if (me().kind !== 'cv' && hit('lock')) locks();
}
/** A sound for a gun that is not ready, so that a click never does nothing. */
function tryFire(): void {
  const s = me();
  if (want.torp ? !aim || !s.tubes.some((_, i) => sim.tube(s, i, bearing())) : s.turrets.every((t) => t.load > 0 || t.out)) sound.play('dry', 0.7);
}
addEventListener('mouseup', (e) => { if (!e.button) mouse.down = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (mode === 'play' && $('chart').hidden && e.deltaY && behind()) { if (!wing()) cam.glass = clamp(cam.glass - Math.sign(e.deltaY), 0, GLASS.length - 1); } else if (mode === 'play' && $('chart').hidden && e.deltaY) cam.zoom = clamp(cam.zoom + Math.sign(e.deltaY), 0, ZOOMS.length - 1); }, { passive: true });
onPress((e) => {
  setTouch(false);
  // The bells of the ship are left alone while one flies.
  if (mode !== 'play' || guide.front || !playing() || wing()) return;
  if (controls.keys('up').includes(e.code)) telegraph(1); else if (controls.keys('down').includes(e.code)) telegraph(-1); else return;
  e.preventDefault();
});
function takeOff(what: Plane): void {
  if (wing()) { sound.play('dry', 0.6); return; }
  if (sim.air.hangars.get(ME)!.ready[what] < SQUAD.flight) { tell(T.fly.none, 2); sound.play('dry', 0.7); return; }
  want.launch = what; after.left = 0; recalled = false;
}
function next(): void { const all = sim.alive(us()).length ? sim.alive(us()) : sim.alive(1 - us() as 0 | 1).filter((s) => s.seen > 0); watching = (all.find((s) => s.id > watching) ?? all[0])?.id ?? -1; }

// ---- where one looks and aims ----------------------------------------------------------------------
/** Whom the picture is about: the player's ship, its planes, or whoever is watched after that. */
let lit = 0;
let subject = '', from = { x: 0, z: 0 };
function stand(id: number, w: Flight | null, dt: number): void {
  const flown = id === ME && (!!w || after.left > 0), name = flown ? 'planes' : `${id}`, k = Math.min(1, dt * 12);
  if (mode === 'play' && lit !== -1) { lit = -1; view.lit(true, 130, true); }
  if (subject !== name) {
    // Whoever takes off looks where the planes go, and is back behind the ship afterwards.
    if (flown && w) { cam.yaw = w.yaw; cam.pitch = -0.16; cam.glass = 0; } else if (subject === 'planes') cam.pitch = -0.04;
    subject = name;
  }
  if (flown && w) seat = { x: w.x, y: w.y, z: w.z, yaw: w.yaw };
  cam.fov += ((flown ? GLASS[0] : GLASS[cam.glass]) - cam.fov) * k;
  if (Math.abs(cam.fov - GLASS[cam.glass]) < 0.05) cam.fov = GLASS[cam.glass];
  const close = clamp((GLASS[0] - cam.fov) / (GLASS[0] - GLASS[1]), 0, 1);
  if (flown) view.trail(seat, cam.yaw, cam.pitch); else view.behind(id, sim.ships[id].kind, cam.yaw, cam.pitch, cam.fov, close, W / H);
  // Over an island, and not through it.
  const e = view.eye, o = view.focus;
  let floor = 0;
  for (const q of [0, 0.25, 0.5]) floor = Math.max(floor, sim.chart.height(e.x + (o.x - e.x) * q, e.z + (o.z - e.z) * q) + 3);
  lift += (Math.max(0, floor - e.y) - lift) * (floor - e.y > lift ? Math.min(1, dt * 20 || 1) : Math.min(1, dt * 3));
  e.y += lift;
  view.stands = id; view.glass = !flown && close > 0.9;
}
/** Where the first plane is, or was when the last ones had let go. */
let lift = 0, seat = { x: 0, y: 0, z: 0, yaw: 0 };
/** How far off the middle of the picture a place on the sea is, in radians. Up and down counts less, since there the range finder helps. */
const off = (x: number, z: number): number => { const [yaw, pitch] = towards(x, z); return Math.hypot(wrap(yaw - cam.yaw), (pitch - cam.pitch) * 0.6); };
/** The foe nearest to the middle of the picture, or whose meeting place is. */
function ahead(within: number): Ship | null {
  let best: Ship | null = null, least = within;
  for (const f of sim.ships) {
    if (!foe(f) || !f.alive || !f.seen) continue;
    const p = view.poses[f.id], to = sim.lead(me(), f, pace()), d = Math.min(off(p.x, p.z), off(to.x, to.z));
    if (d < least) { least = d; best = f; }
  }
  return best;
}
/** The foe under a finger. */
function tapped(x: number, y: number): Ship | null {
  let best: Ship | null = null, least = 70;
  for (const f of sim.ships) { const p = view.poses[f.id], at = foe(f) && f.alive && f.seen ? view.stage.spot(p.x, HULL[f.kind].deck, p.z) : null, d = at ? Math.hypot(at[0] - x, at[1] - y) : 1e9; if (d < least) { least = d; best = f; } }
  return best;
}
function look(dt: number): void {
  const id = me().alive || mode !== 'play' ? ME : watching >= 0 ? watching : ME, p = view.poses[id], q = wing(), w = q ? view.flights.get(q.id) : null;
  if (q && w) after = { x: w.x, z: w.z, left: recalled ? 0 : 2.6 };
  if (behind()) { stand(id, w ?? null, dt); return; }
  view.glass = false;
  const flown = id === ME && (!!w || after.left > 0), at = flown ? after : p, name = flown ? 'planes' : `${id}`;
  // From one to the other the picture glides.
  if (subject && name !== subject) { cam.x += from.x - at.x; cam.z += from.z - at.z; }
  subject = name; from = { x: at.x, z: at.z };
  // Upright a phone shows little to the sides, so there one looks from higher up.
  const wide = W / H, far = HIGH[me().kind] * ZOOMS[cam.zoom] * (wide < 1.25 ? Math.min(2, 1.25 / wide) : 1) * (H < 500 ? 0.84 : 1), k = Math.min(1, dt * 5);
  // Shadows over all one sees, however far up one is.
  if (mode === 'play' && lit !== far) view.lit(true, (lit = far) * 0.66);
  cam.far = cam.far ? cam.far + (far - cam.far) * k : far;
  const [a, b] = shows();
  let x = cam.u * LEAN * a, z = -cam.v * LEAN * b;
  if (id !== ME) x = z = 0;
  // Planes are seen from behind their way, whoever steers them with a stick has nothing else to point with.
  if (flown) { const yaw = w?.yaw ?? 0, n = w ? b * 0.45 : 0; x = Math.sin(yaw) * n; z = -Math.cos(yaw) * n; }
  cam.x += (x - cam.x) * k; cam.z += (z - cam.z) * k;
  view.over(at.x + cam.x, at.z + cam.z, cam.far);
}
/** The foe nearest to what one points at, or to where shells would meet it. `within` is for the usual height of the camera. */
function near(within: number, at = pointed()): Ship | null {
  if (behind()) return ahead((within / 130) * 0.5 * (cam.fov / 50));
  const s = me();
  let best: Ship | null = null, least = within * (cam.far / 540);
  for (const f of sim.ships) {
    if (!foe(f) || !f.alive || !f.seen) continue;
    const p = view.poses[f.id], to = sim.lead(s, f, pace()), d = Math.min(Math.hypot(p.x - at[0], p.z - at[1]), Math.hypot(to.x - at[0], to.z - at[1]));
    if (d < least) { least = d; best = f; }
  }
  return best;
}
/** How fast what is fired next goes. */
const pace = (): number => { const h = HULL[me().kind]; return want.torp && h.tubes ? h.tubes.speed : h.guns.speed; };
function range(): void {
  const s = me(), at = pointed();
  if (lock >= 0 && (!sim.ships[lock].alive || !sim.ships[lock].seen)) lock = -1;
  const prey = lock >= 0 ? sim.ships[lock] : near(48, at), to = prey && sim.lead(s, prey, pace());
  // Close to where shells would meet a foe the guns take exactly that. A thumb and a stick need more of that than a mouse.
  const auto = !!to && (lock >= 0 || (behind() ? off(to.x, to.z) < (touch || pad.active ? 0.055 : 0.032) * (cam.fov / 50) + 0.005 : Math.hypot(to.x - at[0], to.z - at[1]) < (touch || pad.active ? 20 : 9) * (cam.far / 540)));
  const [x, z] = auto ? [to!.x, to!.z] : at, far = Math.hypot(x - s.x, z - s.z);
  // Without a mouse the picture goes along with a ship that is locked.
  if (lock >= 0 && (touch || pad.active)) point(x, z, 0.12);
  const over = prey && Math.hypot(prey.x - x, prey.z - z) < HULL[prey.kind].long * 0.6;
  aim = { x, z, y: prey && (auto || over) ? mark(prey, want.ammo) : 0, far, secs: far / pace(), foe: prey, lead: to, auto };
}
const bearing = (): number => { const s = me(); return aim ? Math.atan2(aim.x - s.x, -(aim.z - s.z)) : s.yaw; };

function order(): Order {
  const o = idle(), s = me();
  o.bell = want.bell; o.ammo = want.ammo; o.aim = aim && { x: aim.x, z: aim.z, y: aim.y }; o.control = want.control; o.use = want.use;
  if (want.fire) { if (want.torp) o.torp = want.fire ? { yaw: bearing(), wide: want.wide } : null; else o.fire = want.fire; }
  let a = keys.axis('left', 'right');
  const q = wing();
  if (s.kind === 'cv') {
    const f = (o.fly = glide());
    Object.assign(f, { launch: want.launch, strike: want.strike, home: want.home });
    want.launch = null; want.strike = want.home = false;
    if (q && behind()) {
      // They fly to where one looks. A and D turn that, a stick turns them and the view follows.
      if (touch || pad.active) { f.turn = a || hand.side; cam.yaw = wrap(cam.yaw + wrap(q.yaw - cam.yaw) * 0.2); } else { if (a) cam.yaw = wrap(q.yaw + clamp(wrap(cam.yaw - q.yaw) + a * 0.12, -0.8, 0.8)); f.turn = clamp(wrap(cam.yaw - q.yaw) * 2.6, -1, 1); }
      f.push = keys.axis('down', 'up') || hand.push;
      a = 0;
    } else if (q) {
      // They fly to where the mouse is or the stick points, and A and D turn them.
      const at = view.under(cam.u, cam.v, W / H), dx = at[0] - q.x, dz = at[1] - q.z, to = hand.head ?? (touch || pad.active || !mouse.inside || Math.hypot(dx, dz) < 14 ? q.yaw : Math.atan2(dx, -dz));
      f.turn = a || clamp(wrap(to - q.yaw) * 2.6, -1, 1); f.push = keys.axis('down', 'up') || hand.push;
      a = 0;
    }
  }
  if (a) { pilot = null; want.helm = 0; o.helm = a; } else if (hand.head !== null && !q) {
    // The stick says where to, and the helmsman does the rest, also astern.
    pilot = null; want.helm = 0;
    o.helm = clamp(wrap(hand.head - s.yaw - s.turning * HULL[s.kind].helm * 0.7) * 2.2, -1, 1) * (s.speed < 0 ? -1 : 1);
  } else o.helm = want.helm;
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
  if (next !== 'play') { chart(false); mouse.down = false; release(); }
  view.lit(next === 'play' || next === 'pause'); lit = 0;
  keys.clear(); pad.clear(); thumbs.clear();
  if (next !== 'play') Object.assign(hand, { head: null, push: 0 });
}
function go(): void { if (!started) { show('title'); return; } show('play'); (document.activeElement as HTMLElement | null)?.blur(); grab(); loop.rest(); }
let started = false;
function pause(): void { $('p-title').textContent = T.paused; $('on').textContent = T.resume; $('quit').hidden = false; $('so-far').innerHTML = table(); $('so-far').hidden = false; show('pause'); $('on').focus(); }
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake(); save();
  if (party) { away(); return party.ready({ kind: set.kind, hero: set.flag, paint: set.paint }, { mode: set.mode, size: set.mode === 'duel' ? set.duel : set.few, chart: set.chart, level: set.level, versus: false }); }
  sim = new Sim(setup(seed));
  battle(EFFORTS[sim.set.level]);
}
/** The battle as it goes on every device at the table. */
function together(deal: Deal<Pick, Opts>): void {
  told = [];
  live = party!.playLive(online, () => (me().alive ? order() : idle()), (events) => { told.push(...(events as Event[])); });
  ({ sim, mine: ME } = live);
  names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  coats = new Map(deal.who.map((w) => [live!.seat.get(w.id)!, { flag: w.pick.hero, paint: w.pick.paint }]));
  battle(party!.alone ? EFFORTS[deal.opts.level] : 'normal');
}
/** Leaves the others, if there are any. */
function away(): void { live = null; party?.done(); }
function battle(effort: (typeof EFFORTS)[number]): void {
  view.us = us();
  pay.begin(effort); drops.clear();
  view.reset(sim, suit); loop.reset(); started = true;
  Object.assign(cam, { u: 0, v: us() ? -0.3 : 0.3, zoom: 1, far: 0, x: 0, z: 0, yaw: me().yaw, pitch: -0.04, glass: 0, fov: GLASS[0] }); subject = '';
  Object.assign(want, { bell: FULL, helm: 0, ammo: 'he', torp: false, wide: false, fire: 0, control: false, use: [false, false], launch: null, strike: false, home: false });
  after.left = 0;
  lastHeard.clear(); others = []; lock = -1; pilot = null; watching = -1; endIn = 0; aim = null; dealt.length = 0; warned = 0;
  for (const id of ['feed', 'ribbons']) $(id).replaceChildren();
  belt(); fleet(); sea();
  view.place(sim, 1, 0); look(0);
  // All that takes long is done here and not when the first shell hits.
  view.stage.warm();
  tell(T.begin[sim.set.mode], 5);
  go();
}
/** A battle by itself behind the title. */
function demo(): void { ME = view.us = 0; names.clear(); coats.clear(); sim = new Sim({ ...setup((Math.random() * 1e6) | 0, true), mode: 'duel', size: 9, level: 1 }); view.reset(sim, suit); loop.reset(); for (let i = 0; i < HZ * 26; i++) { view.remember(sim); sim.step({}); } }
function chart(on: boolean): void {
  if (on === !$('chart').hidden) return;
  $('chart').hidden = !on;
  if (on) release(); else grab();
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
const label = (s: Ship): string => (s.id === ME && (started || party) ? T.you : names.get(s.id) ?? heroName(s.hero));
function table(): string {
  const all = [...sim.ships].sort((a, b) => +foe(a) - +foe(b) || b.did.damage - a.did.damage);
  return `<table><tr>${T.table.map((h) => `<th>${h}</th>`).join('')}</tr>${all.map((s) => `<tr class="${s.id === ME ? 'mine' : ''} ${s.alive ? '' : 'dead'}"><td class="${foe(s) ? 'them' : 'us'}">${label(s)}</td><td>${T.kinds[s.kind]}</td><td>${Math.round(s.did.damage)}</td><td>${s.did.sunk}</td><td>${s.did.hits}</td><td>${s.did.fires}</td><td>${s.did.floods}</td></tr>`).join('')}</table>`;
}
function finish(): void {
  guide.close();
  const { winner } = sim, own = us(), w = winner === own, st = sim.stars, t = sim.left <= 0;
  live = null; party?.done();
  $('stars').hidden = !sim.few || own > 0; $('stars').textContent = score(st);
  $('result').textContent = winner < 0 ? T.even : w ? T.won : T.defeat;
  $('story').textContent = `${t ? (sim.few && !own ? T.story.timeFew : w ? T.story.timeUs : T.story.timeThem) : w ? T.story.sunkAll : T.story.allLost} · ${T.took(clock(sim.tick / HZ))}`;
  pay.prize(value.prize(sim, own)); pay.show($('story'));
  // Ships still afloat, ours and theirs.
  scored({ g: 'blockade', r: winner < 0 ? 'draw' : w ? 'won' : 'lost', u: 'score', n: [sim.alive(own).length, sim.alive(1 - own as 0 | 1).length], m: `${sim.set.mode}-${sim.set.size}`, s: sim.tick / HZ, h: me().hero });
  $('list').innerHTML = table();
  if (sim.few && !party) { const k = `${set.few}-${set.level}`; if (st > (best[k] ?? 0)) { best[k] = st; save(); } }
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
  const rows: [string, string][] = [...(s.kind === 'cv' ? PLANES.map((p): [string, string] => [DART[p], T.planes[p]]) : [[SHELL('#ffb020'), T.he], [SHELL('#eef3fb'), T.ap], [FISH, T.torp]] as [string, string][]), ['↻', T.control], ...sk.map(([k]): [string, string] => [SIGNS[k], T.skills[k]])];
  cells.forEach((c, i) => { c.el.querySelector('u')!.innerHTML = rows[i][0]; c.el.querySelector('span')!.textContent = rows[i][1]; c.el.hidden = i === 2 && s.kind !== 'cv' && !s.tubes.length; });
  $('bells').innerHTML = T.bells.map((b) => `<span>${b}</span>`).join('');
  document.body.classList.toggle('carrier', s.kind === 'cv');
  hints();
}
/** Everything on the page that says which key, button or finger does what. */
function hints(): void {
  document.body.classList.toggle('touch', touch); document.body.classList.toggle('gamepad', pad.active);
  const on = pad.active ? [io.button('left'), '', io.button('right'), io.button('west'), io.button('north'), io.button('east')] : ['1', '2', '3', 'R', 'T', 'Y'].map(io.key);
  cells.forEach((c, i) => { c.key.textContent = on[i]; });
  $('keys').replaceChildren(...(pad.active ? T.pad.map(([b, what]) => [io.named(b), what]) : touch ? T.hands : T.keys.map(([k, what]) => [io.spelled(k), what])).map(([k, what]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = k; d.append(b, what); return d; }));
  $('how').textContent = say(T.chart);
}
const SHIP = (kind: Kind, c: string): string => `<svg width="${{ dd: 15, ca: 20, bb: 25, cv: 25 }[kind]}" height="13" viewBox="0 0 26 13" preserveAspectRatio="none"><path d="${kind === 'cv' ? 'M0 5H26V7L23 12H4L0 7Z M15 5V1H20V5Z' : 'M1 7H25L22 12H4Z M8 7V3H12V0H14V3H18V7Z'}" fill="${c}"/></svg>`;
function fleet(): void { for (const [id, t] of [['r-us', 0], ['r-them', 1]] as const) $(id).innerHTML = sim.ships.filter((s) => +foe(s) === t).map((s) => `<span data-s="${s.id}">${SHIP(s.kind, t ? '#ff5a5a' : '#5aa0ff')}</span>`).join(''); }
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
/** To which side of the picture a sound is, -1 to 1. */
const aside = (x: number, z: number): number => behind() ? Math.sin(Math.atan2(x - view.eye.x, -(z - view.eye.z)) - cam.yaw) : clamp((x - view.focus.x) / 320, -1, 1);
function hear(name: Sound, x: number, z: number, loud = 1, tune = 1, wait = 0): void {
  const own = wing() ? view.focus : view.poses[ME];
  across(name, Math.hypot(x - own.x, z - own.z), aside(x, z), loud, tune, wait);
}
/** Heard from where one looks, which may be far from the ship when one flies. */
function close(name: Sound, at: { x: number; z: number }, loud: number, tune = 1): void { const e = view.focus, d = Math.hypot(at.x - e.x, at.z - e.z); if (d < 500) across(name, d, aside(at.x, at.z), loud, tune); }
/**
 * What the player does and what happens to them is always heard. All the rest of the battle has to share: of each
 * sort only one in so many seconds, and never more than three in one, so that it stays a battle in the distance.
 */
const lastHeard = new Map<string, number>();
let others: number[] = [];
function room(sort: string, gap: number, own = false): boolean {
  const now = sim.tick / HZ;
  if (now - (lastHeard.get(sort) ?? -99) < gap) return false;
  if (!own) { others = others.filter((t) => now - t < 1); if (others.length >= 3) return false; others.push(now); }
  lastHeard.set(sort, now);
  return true;
}
/** Each gun has its own voice, and the turrets of a salvo do not fire in the same instant. */
function boom(e: { id: number; turret: number; x: number; z: number }): void {
  const s = sim.ships[e.id], own = wing() ? view.focus : view.poses[ME], far = Math.hypot(e.x - own.x, e.z - own.z) / KM, tune = 0.95 + Math.random() * 0.1;
  if (e.id === ME) { hear(s.kind, e.x, e.z, 1, tune, e.turret * 0.055); return; }
  // Of others one hears the salvo and not each turret, and the guns near by rather than those far off.
  if (far < 5 && room('gun', 0.7)) hear(s.kind, e.x, e.z, 0.5, tune);
  // From afar only the roll over the water is left.
  if (far >= 5 && e.turret === 0 && room('far', 2.5)) hear('far', e.x, e.z, { dd: 0.5, ca: 0.9, bb: 1.5, cv: 0.5 }[s.kind] * Math.min(1, (far - 4) / 4), tune * { dd: 1.2, ca: 1, bb: 0.8, cv: 1.2 }[s.kind]);
}
/** Shells that come in are heard before they are there. */
function whistles(dt: number): void {
  const s = me();
  if (!s.alive || (overIn -= dt) > 0) return;
  for (const b of sim.shells) {
    if (b.team === s.team || b.small || whistled.has(b.id)) continue;
    const x = s.x - b.x, z = s.z - b.z, d = Math.hypot(x, z), v = Math.hypot(b.vx, b.vz);
    if (d > v * 1.1 || (x * b.vx + z * b.vz) / (d * v || 1) < 0.96) continue;
    whistled.add(b.id); overIn = 1.4;
    sound.hear('over', { loud: 0.4, side: behind() ? Math.sin(Math.atan2(-x, z) - cam.yaw) : -x / d, tune: { dd: 1.25, ca: 1, bb: 0.8, cv: 1.1 }[b.kind] + Math.random() * 0.06 });
    return;
  }
  if (whistled.size > 2000) whistled.clear();
}
function news(all: Event[]): void {
  for (const e of all) switch (e.e) {
    case 'shot': if (!e.small) boom(e); else if (e.id === ME && room('small', 0.8, true)) hear('small', e.x, e.z, 0.3); break;
    // Of a salvo one splash: the player's own, or one close to the ship.
    case 'splash': if (!e.small && (e.by === ME || Math.hypot(e.x - me().x, e.z - me().z) < 1.6 * KM) && room('splash', 0.6, e.by === ME)) hear('splash', e.x, e.z, { dd: 0.3, ca: 0.45, bb: 0.65, cv: 0.4 }[e.kind], { dd: 1.3, ca: 1.05, bb: 0.75, cv: 1.1 }[e.kind] + Math.random() * 0.08); break;
    case 'hit': {
      const own = e.id === ME;
      if (e.small ? own && room('sting', 1, true) : own || e.by === ME ? room(own ? 'hurt' : 'hit', 0.25, true) : view.shown(sim, sim.ships[e.id]) && room('hits', 1.2)) hear(e.how === 'deep' || e.how === 'torp' ? 'deep' : e.how === 'bounce' || e.how === 'stop' ? 'clang' : 'hit', e.x, e.z, own ? (e.small ? 0.4 : 0.9) : e.by === ME ? 0.5 : 0.3, 0.92 + Math.random() * 0.16);
      if (e.by === ME && !e.small) { ribbon(e.how, e.damage); if (e.how === 'deep' || e.how === 'torp' ? room('crit', 0.3, true) : room('mark', 0.2, true)) sound.play(e.how === 'deep' || e.how === 'torp' ? 'crit' : 'mark', e.damage ? 1 : 0.4); }
      break;
    }
    case 'fire': if (e.by === ME) ribbon('fire'); if (e.id === ME) sound.play('fire'); break;
    case 'flood': if (e.by === ME) ribbon('flood'); if (e.id === ME) sound.play('fire'); break;
    case 'broke': if (e.id === ME) tell(T.broke[e.what], 2.5); break;
    case 'control': case 'use': if (e.id === ME) sound.play('use'); break;
    case 'launch': if (e.id === ME ? room('launch', 0.3, true) : view.shown(sim, sim.ships[e.id]) && room('launches', 2)) hear('launch', e.x, e.z, e.id === ME ? 0.8 : 0.4); break;
    case 'takeoff': if (e.id === ME) hear('whoosh', e.x, e.z, 1); break;
    case 'drop': if (e.id === ME || (Math.hypot(e.x - me().x, e.z - me().z) < 150 && room('drop', 1.5))) close(e.what === 'torp' ? 'launch' : e.what === 'bomb' ? 'over' : 'whoosh', e, 0.8); break;
    case 'flak': if (Math.hypot(e.x - view.focus.x, e.z - view.focus.z) < 160 && room('flak', 1.1)) close('flak', e, 0.2, 1.7 + Math.random() * 0.3); break;
    case 'down': if (e.id === ME || e.by === ME ? room('tear', 0.25, true) : room('tears', 2)) close('tear', e, e.id === ME || e.by === ME ? 0.6 : 0.3); if (e.by === ME && foe(sim.ships[e.id])) { ribbon('plane'); sound.play('mark', 0.6); } if (e.id === ME && !sim.air.squads.some((q) => q.by === ME && q.planes > 0)) tell(T.fly.lost, 2.5); break;
    case 'spotted': if (e.id === ME) sound.play('seen'); break;
    case 'sunk': {
      const s = sim.ships[e.id], k = e.by >= 0 ? sim.ships[e.by] : null, c = (q: Ship): string => `<span class="${foe(q) ? 'them' : 'us'}">${T.ship(label(q), T.kinds[q.kind])}</span>`;
      hear('deep', s.x, s.z, e.id === ME || e.by === ME ? 1 : 0.6);
      line('feed', k ? T.sank(c(k), c(s)) : T.lost(c(s)), '', 8, 5);
      if (e.by === ME) { ribbon('sunk'); tell(T.kill(names.get(s.id) ?? heroName(s.hero)), 3); sound.play('sunk'); const at = view.stage.spot(s.x, 4, s.z); drops.fall(at ? [at[0], at[1]] : null); }
      if (e.id === ME) { lock = -1; watching = -1; next(); }
      else if (e.id === watching) next();
      break;
    }
    case 'ring': tell(T.ring, 5); sound.play('torp'); break;
    case 'over': endIn = 4; tell(e.winner < 0 ? T.even : e.winner === us() ? T.won : T.defeat, 9); break;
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
  put('n-us', `${sim.alive(us()).length}`); put('n-them', `${sim.alive(1 - us() as 0 | 1).length}`); put('clock', clock(sim.left));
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
  put('warn', !near && raid ? T.raid : near ? T.torpWarn : !s.alive ? (watching >= 0 ? say(T.watch(names.get(watching) ?? heroName(sim.ships[watching].hero))) : '') : Math.hypot(s.x, s.z) > sim.ring ? T.outside : s.aground && Math.abs(s.speed) < 1 ? T.aground : pilot ? say(T.auto) : '');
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
    if (!q.alive || (q.id === ME && s.alive) || (foe(q) && !q.seen)) continue;
    const p = view.poses[q.id], at = view.stage.spot(p.x, HULL[q.kind].above.reduce((m, a) => Math.max(m, a[3]), 0) + 2.4, p.z);
    if (!at || at[0] < -60 || at[0] > W + 60 || at[1] < -30 || at[1] > H) continue;
    const x = at[0];
    let y = Math.max(34, at[1]);
    for (let n = 0; n < 6 && full.some(([a, b]) => Math.abs(a - x) < 78 && Math.abs(b - y) < 40); n++) y -= 41;
    if (y < 24) continue;
    full.push([x, y]);
    const c = foe(q) ? '#ff5a5a' : '#5aa0ff', from = view.flights.get(wing()?.id ?? -1) ?? s, d = Math.hypot(p.x - from.x, p.z - from.z), hot = q === aim?.foe, w = hot ? 96 : 58;
    if (foe(q) || d < 9 * KM || hot || names.has(q.id)) text(hot || names.has(q.id) ? `${names.get(q.id) ?? heroName(q.hero)} · ${T.kinds[q.kind]}` : T.kinds[q.kind], x, y - 10, '#fff', hot ? 14 : 12);
    g.fillStyle = '#0b1034c0'; g.fillRect(x - w / 2 - 1, y - 6, w + 2, 7); g.fillStyle = c; g.fillRect(x - w / 2, y - 5, (w * q.hp) / q.max, 5);
    if (foe(q)) text(`${T.km(d / KM)}${hot ? `  ${Math.abs(q.speed / KNOT).toFixed(0)} ${T.knots}` : ''}`, x, y + 15, '#ffd7d7', 12);
    if (q.id === lock) { g.strokeStyle = '#ffd43b'; g.lineWidth = 2; g.strokeRect(x - w / 2 - 5, y - 27, w + 10, 48); }
    if (q.fires.length) text('▲', x + w / 2 + 9, y + 1, '#ff9a3d', 11);
  }
  for (const q of sim.air.squads) {
    const f = view.flights.get(q.id);
    if (!f || (foe(q) && !q.seen) || q === wing()) continue;
    const at = view.stage.spot(f.x, f.y + 3.5, f.z);
    if (at && at[0] > 0 && at[0] < W && at[1] > 50 && at[1] < H) text(`${T.planes[q.what]} ×${q.planes}`, at[0], at[1], foe(q) ? '#ffb0a8' : '#b8d4ff', 12);
  }
  if (!s.alive || sim.over) return;
  const flying = wing();
  if (flying) { pilots(flying); if (!touch && !pad.active && !behind()) mousePoint(-99, -99); return; }
  if (after.left > 0) return;
  // How far one is seen, and how far the guns reach.
  if (!behind()) { ring(s, sim.shows(s), '#ffd43b80'); if (s.kind !== 'cv') ring(s, sim.range(s), '#ffffff70'); }
  const own = view.poses[ME], up = view.stage.spot(own.x, HULL[s.kind].above.reduce((m, a) => Math.max(m, a[3]), 0) + 4, own.z), cx = W / 2;
  if (up && !behind()) { g.fillStyle = '#fff'; g.strokeStyle = '#0b1034'; g.lineWidth = 3; g.beginPath(); g.moveTo(up[0], up[1]); g.lineTo(up[0] - 7, up[1] - 11); g.lineTo(up[0] + 7, up[1] - 11); g.closePath(); g.stroke(); g.fill(); }
  if (s.kind === 'cv') { text(say(T.fly.take), cx, high(), '#fff', 15); return; }
  if (behind() && !touch && !pad.active) lens(aim?.auto ? '#7dff9a' : '#fff'); else if (behind()) lens(aim?.auto ? '#7dff9a' : '#ffffffb0');
  if (!aim) return;
  const far = aim.far > (want.torp ? HULL[s.kind].tubes!.range : sim.range(s)), at = view.stage.spot(aim.x, 0, aim.z), G = HULL[s.kind].guns;
  if (!at) return;
  const [x, y] = at, color = far ? '#ff9a8a' : aim.auto ? '#7dff9a' : '#fff';
  if (aim.foe && aim.lead) {
    // From the foe to where it will be. That is where to point.
    const p = view.stage.spot(view.poses[aim.foe.id].x, 0, view.poses[aim.foe.id].z), t = view.stage.spot(aim.lead.x, 0, aim.lead.z);
    if (p && t) { g.setLineDash([4, 5]); g.strokeStyle = '#ffd43b'; g.lineWidth = 2; g.beginPath(); g.moveTo(...p); g.lineTo(...t); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(t[0], t[1] - 8); g.lineTo(t[0] + 8, t[1]); g.lineTo(t[0], t[1] + 8); g.lineTo(t[0] - 8, t[1]); g.closePath(); g.lineWidth = 4; g.strokeStyle = '#0b1034a0'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#ffd43b'; g.stroke(); }
  }
  if (!want.torp) {
    // Where the shells will fall, as wide and as deep as they scatter there.
    const yaw = bearing(), n = Math.sin(yaw), c = -Math.cos(yaw), k = 0.12 + 0.88 * Math.min(1, aim.far / G.range);
    g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, f = Math.cos(a) * G.deep * k * 0.7, r = Math.sin(a) * G.wide * k * 0.7, p = view.stage.spot(aim.x + n * f - c * r, 0, aim.z + c * f + n * r); if (p) g.lineTo(...p); }
    g.fillStyle = far ? '#ff9a8a22' : '#ffffff22'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = color; g.stroke();
    // Round it a piece for each turret: it fills while that one loads, and is green when it is loaded and points there.
    const all = s.turrets.length, part = (Math.PI * 2) / all;
    s.turrets.forEach((t, i) => {
      const [gx, gz] = sim.on(s, G.at[i][0]), off = sim.off(s, i, Math.atan2(aim!.x - gx, -(aim!.z - gz))), there = off !== null && Math.abs(off) < 0.035, k = t.out ? 1 : clamp(1 - t.load / (sim.reload(s) * HZ), 0, 1), a = -Math.PI / 2 + i * part + 0.12, b = part - 0.24;
      g.lineWidth = 5; g.strokeStyle = '#0b1034a0'; g.beginPath(); g.arc(x, y, 27, a, a + b); g.stroke();
      g.lineWidth = 3; g.strokeStyle = t.out ? '#ff5a5a' : off === null ? '#8791c4' : k >= 1 ? (there ? '#4ade80' : '#ffd43b') : '#fff'; g.beginPath(); g.arc(x, y, 27, a, a + b * k); g.stroke();
    });
  }
  g.fillStyle = color; g.strokeStyle = '#0b1034a0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 3, 0, 7); g.stroke(); g.fill();
  text(far ? T.far : `${T.km(aim.far / KM)}   ${T.secs(aim.secs)}`, x, y + 46, color, 13);
  // The mouse itself, when the guns point elsewhere.
  if (!touch && !pad.active && !behind()) mousePoint(x, y);
}
/** The middle of the picture, and round it the corners of a window that says how much it enlarges. */
function lens(color: string): void {
  const cx = W / 2, cy = H / 2, L = (w: number, c: string): void => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.moveTo(cx + a * 6, cy + b * 6); g.lineTo(cx + a * 13, cy + b * 13); } g.stroke(); };
  L(4.5, '#0b1034a0'); L(2, color);
  if (cam.fov > 40) return;
  const h = Math.min(H * 0.27, 190), w = Math.min(h * 1.6, W * 0.4), r = 26;
  for (const [t, c] of [[5, '#0b103490'], [2.5, '#fff']] as const) { g.lineWidth = t; g.strokeStyle = c; g.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.moveTo(cx + a * w, cy + b * (h - r)); g.lineTo(cx + a * w, cy + b * h); g.lineTo(cx + a * (w - r), cy + b * h); } g.stroke(); }
  text(`${Math.round((Math.tan((GLASS[0] * Math.PI) / 360) / Math.tan((cam.fov * Math.PI) / 360)) * 100)}%`, cx + w - 8, cy - h + 22, '#fff', 13, 'right');
}
function mousePoint(x: number, y: number): void { if (!mouse.inside || Math.hypot(mouse.x - x, mouse.y - y) < 4) return; g.fillStyle = '#fff'; g.strokeStyle = '#0b1034'; g.lineWidth = 3; g.beginPath(); g.arc(mouse.x, mouse.y, 3.5, 0, 7); g.stroke(); g.fill(); }
/** A dashed circle on the water. */
function ring(at: { x: number; z: number }, r: number, color: string): void {
  const n = 120, p = (i: number): [number, number] | null => view.stage.spot(at.x + Math.cos((i / n) * Math.PI * 2) * r, 0, at.z + Math.sin((i / n) * Math.PI * 2) * r);
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < n; i++) { const a = p(i), b = p(i + 0.5); if (a && b) { g.moveTo(...a); g.lineTo(...b); } }
  g.stroke();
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
  text(`${pad.active || touch ? '' : `${io.key('W')} `}${T.fast}`, cx - 58, y + 61, '#fff', 12, 'right'); text(`${pad.active ? `${io.button('east')} ` : touch ? '' : `${io.key('F')} `}${T.home}`, cx + 58, y + 61, '#fff', 12, 'left');
}
/** Where it would land just now, and where the one it is meant for will be by then. */
function dropping(q: Squad): NonNullable<Parameters<View['draw']>[5]> {
  const f = view.flights.get(q.id), w = WING[q.what];
  if (!f) return [];
  const at = { x: f.x + Math.sin(f.yaw) * w.reach, z: f.z - Math.cos(f.yaw) * w.reach, yaw: f.yaw }, color = q.run ? (q.loose < 0.35 ? '#5dff8a' : '#ffe58a') : '#ffffff';
  const all: NonNullable<Parameters<View['draw']>[5]> = [q.what === 'torp' ? { ...at, wide: w.wide * ((q.run ? q.loose : 1) - 0.25), deep: 0, color, lane: DROP.range, live: DROP.live } : { ...at, wide: w.wide * (q.run ? q.loose : 1) + 1.5, deep: w.deep * (q.run ? q.loose : 1) + 1, color }];
  const at2 = prey(f);
  if (at2) {
    const p = view.poses[at2.id], d = Math.hypot(p.x - f.x, p.z - f.z), swim = q.what === 'torp' ? Math.min(d, 60) : 0, t = Math.max(0, d - w.reach - swim) / q.speed + (q.what === 'torp' ? swim / DROP.speed : q.what === 'bomb' ? w.reach / 27 : w.reach / 95);
    all.push({ x: p.x + Math.sin(p.yaw) * at2.speed * t, z: p.z - Math.cos(p.yaw) * at2.speed * t, yaw: p.yaw, wide: 2.2, deep: 2.2, color: '#ffd43b' });
  }
  return all;
}
let preyed = -1;
/** The foe ahead of the planes. */
function prey(f: { x: number; z: number; yaw: number }): Ship | null {
  // The one it was stays it unless another is clearly better, or the mark would leap to and fro.
  let best: Ship | null = null, least = 0.7;
  for (const s of sim.ships) { if (!foe(s) || !s.alive || !s.seen) continue; const d = Math.hypot(s.x - f.x, s.z - f.z), a = Math.abs(wrap(Math.atan2(s.x - f.x, -(s.z - f.z)) - f.yaw)) + d / 900 - (s.id === preyed ? 0.12 : 0); if (d < 420 && a < least) { least = a; best = s; } }
  preyed = best?.id ?? -1;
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
  // What the picture shows.
  c.fillStyle = '#ffffff22'; c.strokeStyle = '#ffffff90'; c.beginPath();
  if (behind()) { const e = view.eye, a = Math.atan(Math.tan((e.fov * Math.PI) / 360) * (W / H)), r = 11 * KM * k; c.moveTo(at(e.x), at(e.z)); c.arc(at(e.x), at(e.z), r, e.yaw - Math.PI / 2 - a, e.yaw - Math.PI / 2 + a); } else for (const [i, j] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) { const [x, z] = view.under(i, j, W / H); c.lineTo(at(x), at(z)); } c.closePath(); c.fill(); c.stroke();
  if (s.alive) {
    c.setLineDash([6 * u, 6 * u]); c.strokeStyle = '#ffffffb0'; c.beginPath(); c.arc(at(s.x), at(s.z), sim.range(s) * k, 0, 7); c.stroke();
    c.strokeStyle = '#ffd43bb0'; c.beginPath(); c.arc(at(s.x), at(s.z), sim.shows(s) * k, 0, 7); c.stroke(); c.setLineDash([]);
    if (pilot) { c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(at(s.x), at(s.z)); c.lineTo(at(pilot.way[0]), at(pilot.way[1])); c.lineTo(at(pilot.goal[0]), at(pilot.goal[1])); c.stroke(); }
  }
  for (const t of sim.torps) if (!foe(t) || t.seen) { c.fillStyle = foe(t) ? '#ff5a5a' : '#ffb13d'; c.fillRect(at(t.x) - 1.5 * u, at(t.z) - 1.5 * u, 3 * u, 3 * u); }
  if (big && pad.active) { const x = at(hand.x), z = at(hand.z), d = 16 * u; c.lineWidth = 4 * u; for (const [col, w] of [['#0b1034', 5], ['#ffd43b', 2.5]] as const) { c.strokeStyle = col; c.lineWidth = w * u; c.beginPath(); c.moveTo(x - d, z); c.lineTo(x + d, z); c.moveTo(x, z - d); c.lineTo(x, z + d); c.stroke(); } c.lineWidth = 2 * u; }
  for (const f of sim.air.guards) { c.strokeStyle = foe(f) ? '#ff5a5a' : '#6fb0ff'; c.beginPath(); c.arc(at(f.x), at(f.z), GUARD.radius * k, 0, 7); c.stroke(); }
  for (const f of sim.air.squads) if (!foe(f) || f.seen) { const z = 7 * u * (big ? 0.8 : 1); c.save(); c.translate(at(f.x), at(f.z)); c.rotate(f.yaw); c.beginPath(); c.moveTo(0, -z); c.lineTo(z, z * 0.8); c.lineTo(0, z * 0.2); c.lineTo(-z, z * 0.8); c.closePath(); c.fillStyle = f.by === ME ? '#ffd43b' : foe(f) ? '#ff9a90' : '#b8d4ff'; c.fill(); c.strokeStyle = '#0b1034'; c.lineWidth = 1.5 * u; c.stroke(); c.restore(); }
  for (const q of sim.ships) {
    if (!q.alive || (foe(q) && !q.seen)) continue;
    const z = ({ dd: 6, ca: 8, bb: 10, cv: 10 }[q.kind] + (q.id === ME ? 2 : 0)) * u * (big ? 0.8 : 1);
    c.save(); c.translate(at(q.x), at(q.z)); c.rotate(q.yaw); c.beginPath(); c.moveTo(0, -z * 1.4); c.lineTo(z * 0.75, z); c.lineTo(-z * 0.75, z); c.closePath(); c.fillStyle = q.id === ME ? '#fff' : TEAM[+foe(q)]; c.fill(); c.strokeStyle = q === aim?.foe ? '#ffd43b' : '#0b1034'; c.lineWidth = 2 * u; c.stroke(); c.restore();
  }
}

// ---- the clock --------------------------------------------------------------------------------------------------
let plotIn = 0, spin = 0.7, shownShip = -1;
function frame(dt: number): void {
  hands(dt);
  if (mode === 'pause' && !runs()) return;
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
    view.draw(sim, s.id, runs ? loop.between : 1, dt);
    g.setTransform(R, 0, 0, R, 0, 0); g.clearRect(0, 0, W, H);
    return;
  }
  if (mouse.down && playing() && !want.torp && me().kind !== 'cv') want.fire = 2;
  loop.steps(dt, () => { view.remember(sim); if (live) { live.step(); keys.flush(); return; } sim.step(me().alive ? { [ME]: order() } : {}); keys.flush(); view.events(sim, ME); drops.owed += pay.made(value.made(sim)); news(sim.events); whistles(1 / HZ); breech(); });
  let k = loop.between;
  if (live) { k = live.see(k); const all = told.splice(0); view.events(sim, ME, all); drops.owed += pay.made(value.made(sim, ME)); news(all); whistles(dt); breech(); }
  const s = me();
  view.place(sim, k, dt);
  if (!s.alive && watching < 0) next();
  if (!wing()) after.left -= dt;
  if (behind()) {
    // Without the mouse held the edges of the window go on turning the view.
    if (!locked && !touch && !pad.active && mouse.inside && $('chart').hidden) { const m = Math.min(110, W * 0.12), x = mouse.x < m ? mouse.x / m - 1 : mouse.x > W - m ? 1 - (W - mouse.x) / m : 0; if (x) turn(x * 1.7 * dt, 0); }
    // In the run one looks down to where it will land.
    const q = wing(); if (q?.run) cam.pitch += ({ rocket: -0.3, torp: -0.2, bomb: -0.52 }[q.what] - cam.pitch) * Math.min(1, dt * 2.5);
  }
  look(dt);
  if (s.alive) range(); else aim = null;
  const flying = wing();
  const lanes: Parameters<View['draw']>[4] = [];
  if (want.torp && s.alive) {
    const t = HULL[s.kind].tubes!, yaw = bearing(), able = s.tubes.some((_, i) => sim.tube(s, i, yaw));
    lanes.push({ yaw, range: t.range, wide: ((t.each - 1) / 2) * (want.wide ? 0.07 : 0.025), color: able ? '#7dff9a' : '#ff8f8f' });
  }
  view.draw(sim, s.alive ? ME : watching >= 0 ? watching : ME, k, dt, lanes, flying ? dropping(flying) : []);
  view.stage.ease(dt * 1000);
  marks(); hud(dt);
  if ((plotIn -= dt) <= 0) { plotIn = 1 / 30; plot($('mini').querySelector('canvas')!, false); if (!$('chart').hidden) plot($('chart').querySelector('canvas')!, true); }
  if (endIn > 0 && (endIn -= dt) <= 0) finish();
}
const loop = new Loop(frame, HZ);
function fit(): void { W = innerWidth; H = innerHeight; R = picture.scale(); over.width = W * R; over.height = H * R; view.stage.resize(W, H); }

// ---- the title ----------------------------------------------------------------------------------------------------
const press = (el: HTMLElement, on: boolean): void => el.setAttribute('aria-pressed', String(on));
/** The ship behind the title: one of the picked kind, and it wears what was picked. */
function model(): Ship { return sim.ships.find((q) => !foe(q) && q.alive && q.kind === set.kind) ?? sim.ships.find((q) => q.alive) ?? sim.ships[0]; }
function wear(): void {
  const m = model();
  for (const s of sim.ships) view.dress(s, s === m ? { flag: set.flag, paint: set.paint } : wears(s.hero, s.id));
  $('worn').textContent = T.worn(heroName(set.flag), set.paint === 'plain' ? T.plain : heroName(set.paint));
}
function choices(): void { for (const b of document.querySelectorAll<HTMLElement>('[data-eyes]')) press(b, b.dataset.eyes === set.eyes); }
function settings(): void {
  choices();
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
for (const b of document.querySelectorAll<HTMLElement>('[data-eyes]')) b.onclick = () => { sound.wake(); sound.play('pick'); eyes(b.dataset.eyes as Eyes); };
$('start').onclick = () => start();
$('again').onclick = () => start();
$('on').onclick = go;
const home = (): void => { away(); started = false; show('title'); settings(); demo(); wear(); };
$('quit').onclick = home;
$('other').onclick = home;
{ const { hall } = document.documentElement.dataset; for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; } }
$('pause').onclick = () => { if (mode === 'play') pause(); };
$('shut').onclick = (e) => { e.stopPropagation(); chart(false); };
const voice = (): void => { $('voice').textContent = `${T.sound} ${sound.muted ? T.off : T.on}`; };
$('voice').onclick = () => { sound.mute(!sound.muted); voice(); };
voice();
addEventListener('resize', fit);
addEventListener('blur', () => { if (mode === 'play' && (!live || party!.alone)) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && (!live || party!.alone)) pause(); });
// For the tests and for pictures.
Object.assign(globalThis, { blockade: { guide, party, look, get live() { return live; }, thumbs, hand, sound, wear, show, get sim() { return sim; }, get mode() { return mode; }, get aim() { return aim; }, view, cam, want, frame, start, eyes, pointed, towards, stop() { loop.stop(); }, set, half, speed: { dd: HULL.dd.guns.speed, ca: HULL.ca.guns.speed, bb: HULL.bb.guns.speed, cv: 90 } } });
fit(); settings(); hints();
if (touch) view.stage.sharp = 0.8;
// Without the animals the flags are only blank, so a picture that fails stops nothing.
void loadAnimals().catch(() => {}).then(() => {
  // Somebody may have been quicker than the pictures.
  if (started) for (const s of sim.ships) view.dress(s, suit(s)); else { demo(); wear(); show('title'); }
  ruled(mod, Sim, RULES);
  mods({ id: 'blockade', samples, mod, party, loop, sound: { get muted() { return sound.muted; }, set muted(v) { sound.mute(v); voice(); } }, keys: ['blockade', 'blockade-keys'], set: () => ({ blockade: set }) });
  guideButtons(io, '#on');
  folds = fitted('title', { match: 'match' });
  loop.start(); Object.assign(globalThis, { ready: true });
});
