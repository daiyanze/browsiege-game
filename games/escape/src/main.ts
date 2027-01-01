// The page around a round: clock, keys, fingers, words. Everything a player does ends up as the
// Input of one person, which is all that a round knows of them.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:escape';
import '../../../shared/content/saving';
import SHEET_URL from 'virtual:team';
import { coins, earn, spend } from '../../../shared/content/coins';
import { Loop, Menu, Thumbs, keep, keepText, kept, keptText, onPress } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines as controlLines } from './guide';
import { Deep } from './deep';
import { CAST, HEROES, type HeroId } from './heroes';
import { Renderer, byteIcon, itemIcon } from './render';
import { PRICES, SHELVES, change, isItem, owns, type Goods } from './shop';
import { BOARDING, FUSE, GUNS, HZ, Sim, idle, type GameEvent, type Input, type Level } from './sim';
import { sound } from './sound';
import { T } from './words';
import { Along, counts, packed, taken } from '../../../shared/content/kit';
import { brought, wentOff } from '../../../shared/content/kit-words';
import { scored } from '../../../shared/content/scores';
import { boosts } from './boosts';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts, type Pick } from './online';
import { MAP_IDS, type MapId } from './map';
import { LENGTH, mapOf } from './maps';
import { drawMap } from './map-art';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $<HTMLCanvasElement>('stage');
const coarse = matchMedia('(pointer:coarse)').matches;

let art: Renderer;
let sim: Sim;
let mode: 'title' | 'pick' | 'maps' | 'play' | 'pause' | 'done' = 'title';
let touch = coarse;
/** Which of the twelve the player is: the first, but for a round with friends. */
let who = 0;
/** Friends at this table, when a lobby is around the page, and the round with them. */
const party = Party.here<Pick, Opts>({ game: online, begin: together, back: () => { over(); mode = 'title'; show('title'); if (sim.s.people.some((p) => p.live)) { sim = demo(); art.reset(sim); } } });
let live: Live<Sim, Input> | null = null;
/** With friends the round goes on while one looks at the pause page. */
const still = () => mode === 'pause' && !(live && !party!.alone);
/** Seconds until the next pulse under a hold. */
let pulse = 0;
let endIn = 0;
/** Where the player turned, and whether the crash did it. */
let turnedAt: [number, 'crash' | 'pit' | ''] | null = null;
let muted = false;
/** Whom the player has chosen, also the next time. */
let hero: HeroId = 'badger';
{ const h = keptText('exit404-hero') as HeroId; if (CAST.includes(h)) hero = h; }
/** Which map to play, also the next time. With friends it is the one of whoever gives out the round. */
let map: MapId = 'page';
{ const m = keptText('exit404-map') as MapId; if (MAP_IDS.includes(m)) map = m; }
/** How hard it is, kept and shared in the same way. */
let level: Level = 1;
{ const l = keptText('exit404-level'); if (l && '012'.includes(l)) level = +l as Level; }
/** A round that the bots play among themselves. */
const demo = () => new Sim((Math.random() * 1e9) | 0, [], {}, undefined, undefined, undefined, map, undefined, level);
/** Bytes saved up. What is spent before a round only counts once the door opens, so leaving before that costs nothing. */
let purse = coins();
const save = () => {
  const now = sim.s.people[who].bytes, more = now - purse;
  // Only the difference: another tab may have changed the purse meanwhile. It never goes below nothing.
  if (more > 0) earn(more); else if (more < 0) spend(Math.min(-more, coins()));
  purse = now;
};
const input: Input = idle();
/** From above, from behind the hero, or through their eyes. The last two are drawn by `deep`, which is made when it is first needed. */
type View = 'above' | 'behind' | 'eyes';
const VIEWS: View[] = ['above', 'behind', 'eyes'];
let view: View = 'above';
{ const v = keptText('exit404-view') as View; if (VIEWS.includes(v)) view = v; }
let deep: Deep | null = null;
const inside = () => view !== 'above' && !!deep;

// ---- keys and mouse -------------------------------------------------------------
type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'use' | 'reload';
// Made before anything else listens, so that it always hears of the keyboard and the mouse.
const io = inputs({
  id: 'escape', lines: () => controlLines,
  keys: {
    KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right', ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
    Space: 'jump', KeyE: 'use', KeyR: 'reload',
  },
  pad: { south: 'jump', east: 'use', l2: 'use', west: 'reload', r2: 'fire' },
  on: () => mode === 'play', padOn: () => !shopping,
  // Where one chooses an animal the upper button leads to the maps.
  round: () => mode !== 'title' && mode !== 'pause',
  change: (lost) => {
    if (pad.active) { sound.wake(); touch = false; mouse.left = mouse.right = false; thumbs.clear(); }
    labels();
    if (lost && mode === 'play') pause();
  },
  // P does nothing where one chooses an animal, Escape goes back from there.
  pause: (byPad, e) => { if (mode === 'play') pause(); else if (mode === 'pause') resume(); else if (mode === 'pick') { if (!byPad) { if (e) leavePick(); } else if (!party?.sheet) start(); } else if (mode === 'maps' && e?.code === 'Escape') toPick(); },
  runs: {
    shop: { keys: ['KeyB'], pad: ['north'], run: () => { if (mode === 'play' && sim.s.prep) shop(!shopping); } },
    ready: { keys: ['Enter'], pad: ['view'], run: () => { if (mode === 'play' && sim.s.prep) ready(); } },
    mute: { keys: ['KeyM'], run: () => mute() },
  },
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'pause') resume(); }; },
});
const { controls, keys, pad, guide } = io;
/** How far each key moves a choice in a grid this wide. */
const ARROWS = (cols: number): Record<string, number> => ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols, KeyA: -1, KeyD: 1, KeyW: -cols, KeyS: cols });
const mouse = { x: 0, y: 0, left: false, right: false };
onPress((e) => {
  if (guide.front) return;
  if (mode === 'play' && sim.s.prep) {
    if (shopping) {
      const by = ARROWS(getComputedStyle($('shelves')).gridTemplateColumns.split(' ').length)[e.code];
      const to = SHELVES[SHELVES.indexOf(shelf) + (by || 0)];
      if (by && to) look(to);
      if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); want = shelf; }
    }
  }
  if (mode === 'maps') {
    const by = ARROWS(getComputedStyle($('plans')).gridTemplateColumns.split(' ').length)[e.code];
    const to = MAP_IDS[MAP_IDS.indexOf(map) + (by || 0)];
    if (by && to) { e.preventDefault(); chart(to); $('plans').children[MAP_IDS.indexOf(to)].scrollIntoView({ block: 'nearest' }); }
    if (/^(Digit|Numpad)[123]$/.test(e.code)) grade((+e.code.slice(-1) - 1) as Level);
    if (e.code === 'Enter') { e.preventDefault(); toPick(); }
    return;
  }
  if (mode === 'pick') {
    if (e.code === 'Tab' && !e.shiftKey && document.activeElement === document.body) { e.preventDefault(); $('map').focus(); return; }
    if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement === $('map')) { e.preventDefault(); maps(); return; }
    if (e.code === 'KeyN') { maps(); return; }
    const cols = getComputedStyle($('grid')).gridTemplateColumns.split(' ').length;
    const by = ARROWS(cols)[e.code];
    const to = CAST.indexOf(hero) + (by || 0);
    if (by && CAST[to]) { e.preventDefault(); choose(CAST[to]); }
    if (e.code === 'Enter') { e.preventDefault(); start(); }
    return;
  }
  if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') mode === 'pause' ? resume() : mode === 'title' ? pick() : mode === 'done' && start();
});
stage.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  // Some browsers report one huge jump when the lock begins.
  if (mode === 'play' && !shopping && inside() && !touch && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) deep!.turn(e.movementX * 0.0026, e.movementY * 0.0022);
});
let locked = false;
/** Frames may forbid it. Then the mouse still turns the view, and at the edges of the window it keeps turning. */
function lock(): void {
  if (touch || pad.active || !inside() || document.pointerLockElement === stage || !stage.requestPointerLock) return;
  try { (stage.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* not here */ }
}
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === stage;
  // The Escape key takes the lock away without being heard here.
  if (locked && !now && mode === 'play') pause();
  locked = now;
});
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (touch) { touch = false; labels(); }
  sound.wake();
  if (mode === 'play') lock();
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (e.button === 2) mouse.right = true;
  else mouse.left = true;
});
addEventListener('pointerup', (e) => { if (e.button === 2) mouse.right = false; else mouse.left = false; });
const letGo = () => { keys.clear(); pad.clear(); mouse.left = mouse.right = false; using = false; thumbs.clear(); };
addEventListener('blur', () => { letGo(); if (mode === 'play' && !live) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });

// ---- fingers -------------------------------------------------------------------------
/** How far the stick goes. */
const REACH = 56;
const thumbs = new Thumbs<never>(stage, $('stick'), () => { sound.wake(); if (!touch) { touch = true; labels(); } }, REACH);
let using = false;
/** Whether they have been told how to jump, or have found out. */
let jumps = false;
/** Whether this player has been warned of holes. */
let warned = false;
/** Seconds of walking against a step. */
let against = 0;
$('use').addEventListener('touchstart', (e) => { e.preventDefault(); sound.wake(); using = true; }, { passive: false });
for (const type of ['touchend', 'touchcancel'] as const) $('use').addEventListener(type, (e) => { e.preventDefault(); using = false; }, { passive: false });
$('use').addEventListener('mousedown', () => (using = true));
addEventListener('mouseup', () => (using = false));

// ---- a gamepad ------------------------------------------------------------------------
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (mode === 'play' ? (shopping ? $('shop') : null) : $(mode === 'pick' ? 'cast' : mode === 'maps' ? 'maps' : mode === 'pause' ? 'paused' : mode)), () => {
  if (guide.close() || party?.back()) return;
  if (mode === 'play') shop(false); else if (mode === 'pause') resume(); else if (mode === 'pick') leavePick(); else if (mode === 'maps') toPick();
});
/** Where the right stick last pointed, for the view from above. */
let pointed: number | null = null;
/** Slow near the middle, for small corrections. */
const bend = (v: number) => Math.sign(v) * Math.abs(v) ** 1.7;
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** A stick is less exact than a mouse: a shot that nearly points at a zombie in range goes there. */
function help(me: Sim['s']['people'][0], aim: number, within: number): number {
  let best = aim, least = within;
  if (me.human) for (const z of sim.zombies()) {
    if (hyp(z.x - me.x, z.y - me.y) > GUNS[me.gun].range) continue;
    const a = Math.atan2(z.y - me.y, z.x - me.x), d = apart(a, aim);
    if (d < least && sim.sees(me, z)) { least = d; best = a; }
  }
  return best;
}
function command(dt: number): void {
  controls.read();
  if (!pad.active) return;
  if (mode === 'pick' && !party?.sheet && !guide.front && pad.pressed('north')) return maps();
  if (mode !== 'play' || shopping) return menu.read(dt);
  if (inside()) deep!.turn(bend(pad.right.x) * 3.4 * dt, bend(pad.right.y) * 1.9 * dt);
  pointed = hyp(pad.right.x, pad.right.y) > 0.3 ? Math.atan2(pad.right.y, pad.right.x) : null;
}

function read(): Input {
  const me = sim.s.people[who];
  if (shopping) {
    Object.assign(input, idle(), { aim: me.aim, buy: want, ready: done });
    want = null;
    return input;
  }
  input.buy = null;
  input.ready = done;
  input.mx = +keys.down('right') - +keys.down('left');
  input.my = +keys.down('down') - +keys.down('up');
  const stick = thumbs.pulled;
  if (stick) {
    const { dx, dy } = stick;
    const d = hyp(dx, dy);
    if (d > 8) { const v = Math.min(1, d / 34); input.mx = (dx / d) * v; input.my = (dy / d) * v; }
  }
  if (pad.active) { input.mx = pad.left.x; input.my = pad.left.y; }
  if (inside()) {
    // Keys and stick are meant as seen from where the player looks.
    const [f, r] = [-input.my, input.mx];
    const [c, s] = [Math.cos(deep!.yaw), Math.sin(deep!.yaw)];
    input.mx = c * f - s * r;
    input.my = s * f + c * r;
    // With one thumb alone, walking to the side also turns.
    if (touch && !thumbs.aimed && stick && f > -0.5) deep!.turn(r * 0.022, 0);
    if (!touch && !pad.active && !locked && mouse.x > 0) {
      const edge = innerWidth * 0.12;
      deep!.turn(0.045 * (Math.max(0, 1 - (innerWidth - mouse.x) / edge) - Math.max(0, 1 - mouse.x / edge)), 0);
    }
  }
  input.use = using || keys.down('use') || mouse.right || (!me.human && mouse.left);
  input.reload = keys.down('reload');
  // The other thumb looks around in depth, and jumps with a short touch. From above it only jumps.
  const [landed, poked] = [thumbs.landed(), thumbs.poked()];
  input.jump = keys.down('jump') || (inside() ? poked : landed);
  if (touch) {
    // With thumbs there is no key for it: walking on over an edge jumps, and so does walking against
    // a step for a moment. Only brushing past one does not.
    const leg = sim.ahead(me, input.mx, input.my);
    against = leg === 'up' ? against + 1 / HZ : 0;
    if (leg === 'gap' || against > 0.15) input.jump = true;
  }
  if (pad.active) {
    input.fire = pad.down('fire');
    input.use = pad.down('use') || (!me.human && input.fire);
    input.reload = pad.down('reload');
    input.jump = pad.down('jump');
    const foe = me.human && !inside() && pointed === null ? sim.target(me) : null;
    if (inside()) input.aim = help(me, deep!.aim(sim, me), 0.07);
    else if (pointed !== null) input.aim = help(me, pointed, 0.2);
    else if (foe) input.aim = Math.atan2(foe.y - me.y, foe.x - me.x);
    else if (input.mx || input.my) input.aim = Math.atan2(input.my, input.mx);
  } else if (touch) {
    // A thumb steers, the gun finds its own way.
    const foe = me.human ? sim.target(me) : null;
    if (foe) input.aim = Math.atan2(foe.y - me.y, foe.x - me.x);
    else if (inside()) input.aim = deep!.yaw;
    else if (input.mx || input.my) input.aim = Math.atan2(input.my, input.mx);
    input.fire = !!foe;
  } else if (inside()) {
    input.aim = deep!.aim(sim, me);
    input.fire = mouse.left;
  } else {
    const [x, y] = art.toMap(mouse.x, mouse.y);
    input.aim = Math.atan2(y + 14 - me.y, x - me.x);
    input.fire = mouse.left;
  }
  return input;
}

// ---- words ---------------------------------------------------------------------------------
const text = (id: string, s: string) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
let bannerFor = 0;
function banner(big: string, small: string, tone = '', secs = 3): void {
  text('big', big);
  text('small', small);
  $('banner').className = `on ${tone}`;
  bannerFor = secs;
}
/** A line such as "{a} infected {b}", with the names in their colours. */
function feed(line: string, a: [string, string], b?: [string, string]): void {
  const li = document.createElement('li');
  for (const bit of line.split(/(\{[ab]\})/)) {
    const who = bit === '{a}' ? a : bit === '{b}' ? b : null;
    if (!who) { li.append(bit); continue; }
    const name = document.createElement('span');
    [name.textContent, name.className] = who;
    li.append(name);
  }
  $('feed').append(li);
  while ($('feed').children.length > 4) $('feed').firstChild!.remove();
  setTimeout(() => li.remove(), 6000);
}
function labels(): void {
  document.body.classList.toggle('touch', touch);
  document.body.classList.toggle('gamepad', pad.active);
  Array.from(document.querySelectorAll('#how .pc b')).forEach((b, n) => (b.textContent = io.spelled(T.keys[n][0])));
  if (!pad.active) return;
  // Which button of the gamepad does the same as these.
  for (const [id, b] of [['walk', 'north'], ['reopen', 'north'], ['ready', 'view'], ['set', 'view'], ['buy', 'yes'], ['leave', 'menu'], ['map', 'north']] as const) $(id).dataset.with = b === 'yes' ? pad.cap(b) : io.button(b);
  Array.from(document.querySelectorAll('#how .gp b')).forEach((b, n) => (b.textContent = io.named(T.padKeys[n][0])));
}

function hear(events: GameEvent[]): void {
  const at = art.cam;
  const near = (x: number, y: number) => Math.max(0, 1 - hyp(x - at.x, y - at.y) / 760);
  for (const e of events) {
    if (e.t === 'shot') sound.play(e.gun, near(e.x, e.y) * (e.id === who ? 1 : 0.4));
    else if (e.t === 'hit' || e.t === 'pop' || e.t === 'floor') sound.play(e.t, near(e.x, e.y));
    else if (e.t === 'gift' || e.t === 'dart') {
      // Those that go off all the time would be nothing but noise.
      if (e.t === 'dart' ? e.look !== 'shot' : e.hero !== 'octopus') sound.play(e.t === 'dart' ? 'gift-dart' : `gift-${e.hero}`, near(e.x, e.y) * (e.id === who ? 1 : 0.4));
    } else if (e.t === 'used') { if (e.id === who) { along.used(e.what); sound.play('buy'); feed(wentOff(e.what, document.documentElement.lang), ['', '']); } }
    else if (e.t === 'bar') sound.play(e.broken ? 'broken' : 'bar', near(e.x, e.y));
    else if ('x' in e) sound.play(e.t, near(e.x, e.y) * (e.t === 'plate' || e.id === who ? 1 : e.t === 'reload' || e.t === 'pick' || e.t === 'buy' ? 0 : e.t === 'jump' || e.t === 'land' ? 0.3 : 0.7));
    if (mode !== 'play' && !(live && mode === 'pause')) continue;
    const s = sim.s;
    if (e.t === 'jump' && e.id === who) jumps = true;
    else if (e.t === 'byte' && e.id === who) save();
    else if (e.t === 'buy' && e.id === who) shelves();
    else if (e.t === 'chapter' || e.t === 'again') {
      sound.play(e.t === 'chapter' ? 'open' : 'lose');
      turnedAt = null;
      banner(e.t === 'chapter' ? T.maps.chapter(e.n + 1, sim.chapters.length) : T.maps.again, e.t === 'chapter' ? T.maps.rested : T.maps.tries(s.tries), e.t === 'chapter' ? 'good' : 'bad', 5);
      done = false;
      letGo();
    }
    else if (e.t === 'go') { save(); shop(false); sound.play('open'); const n = sim.firsts; banner(e.stage ? lines(e.stage)[0] : T.go, n > 1 ? T.maps.goSubs(n, FUSE) : T.goSub(FUSE), '', 4.5); }
    else if (e.t === 'turned') {
      const p = s.people[e.id];
      sound.play('turned', Math.max(0.35, near(p.x, p.y)));
      const name = art.called(p.id);
      if (e.how === 'first') { feed(T.fed.first, [name, 'z']); const n = sim.firsts; banner(n > 1 ? T.maps.firsts(n) : T.first(name), T.firstSub, 'bad'); }
      else if (e.how === 'crash' || e.how === 'pit') feed(T.fed[e.how], [name, 'z']);
      else feed(T.fed.bite, [e.by < 0 ? T.popup : art.called(e.by), 'z'], [name, 'h']);
      if (p.id === who) {
        turnedAt = [s.stage + 1, e.how === 'crash' || e.how === 'pit' ? e.how : ''];
        banner(T.youTurned, touch && !pad.active ? T.youTurnedTouch : io.named(pad.active ? T.padTurned : T.youTurnedKeys), 'bad', 4);
        navigator.vibrate?.(200);
      }
    } else if (e.t === 'hold') { sound.play('hold'); const [, big, small] = lines(e.stage); banner(big, small); }
    else if (e.t === 'barred') sound.play('broken');
    else if (e.t === 'open') { sound.play('open'); banner(lines(e.stage)[3], T.hurry, 'good'); }
    else if (e.t === 'board') { sound.play('open'); banner(T.board, T.boardSub(BOARDING), 'good', 4); }
    else if (e.t === 'pick' && e.id === who && e.what) {
      feed(T.fed.got, [isItem(e.what) ? T.items[e.what as 'wall'] : T.guns[e.what as 'smg'], 'y']);
    } else if (e.t === 'over') { sound.play('click'); endIn = 1.4; }
  }
}

/** What there is to say about a stage of this round. */
const lines = (n: number) => T.maps.say[sim.plan.stages[n].say];
let drawnItem = '';
function hud(): void {
  const s = sim.s;
  const me = s.people[who];
  const humans = sim.humans().length;
  text('count', T.alive(humans));
  art.strip(sim, $<HTMLCanvasElement>('strip'));
  const holding = s.phase === 'hold';
  const left = Math.ceil(s.fuse);
  const wait = Math.ceil(s.prep);
  document.body.classList.toggle('prep', wait > 0 && !shopping);
  text('purse-n', String(me.bytes));
  if (shopping) text('wait', T.shop.open(wait));
  let goal = '';
  let share = -1;
  if (!me.human && s.phase !== 'over') goal = T.hunt(humans);
  else if (wait) goal = T.shop.wait(wait);
  else if (!s.first) goal = sim.firsts > 1 ? T.maps.fuses(sim.firsts, left) : T.fuse(left);
  else if (holding) goal = lines(s.stage)[1];
  else if (s.phase === 'board') goal = T.boardLeft(Math.max(0, Math.ceil(s.board)));
  else goal = lines(s.stage)[0];
  if (holding) share = s.done;
  if (s.phase === 'board') share = Math.max(0, s.board / BOARDING);
  text('goal', goal);
  $('bar').hidden = share < 0;
  if (share >= 0) { $('fill').style.width = `${share * 100}%`; text('pct', s.phase === 'board' ? '' : `${Math.floor(share * 100)}%`); }
  $('gun').hidden = $('mine').hidden = !me.human;
  text('mine', `${T.heroes[me.hero][0]}  ${T.heroes[me.hero][1]}`);
  const leg = me.human && !wait && !(jumps && warned) ? sim.ahead(me, input.mx, input.my) : '';
  const press = io.named(pad.active ? T.padJump : T.jumpTip);
  if (leg === 'gap' && !warned) { warned = jumps = true; if (touch && !pad.active) banner(T.gapSub, '', 'bad', 3); else banner(press, T.gapSub, 'bad', 3); }
  else if (leg === 'up' && !jumps && !touch) { jumps = true; banner(press, T.jumpSub, 'good', 3); }
  if (me.human) text('gun', me.reload ? `${T.guns[me.gun]} ${T.reloading}` : GUNS[me.gun].mag ? `${T.guns[me.gun]} ${me.ammo} / ${GUNS[me.gun].mag}` : T.guns[me.gun]);
  const item = me.human ? me.item || '' : 'leap';
  if (item !== drawnItem) {
    drawnItem = item;
    const c = $<HTMLCanvasElement>('icon');
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 96, 96);
    if (item === 'leap') {
      // Three claw marks.
      g.strokeStyle = '#26380f'; g.lineWidth = 11; g.lineCap = 'round';
      for (const x of [26, 48, 70]) { g.beginPath(); g.moveTo(x + 9, 20); g.quadraticCurveTo(x + 5, 52, x - 9, 76); g.stroke(); }
    }
    else if (item) itemIcon(g, item, 48, 48, 84);
    $('use').className = item ? (item === 'leap' ? 'leap' : 'full') : '';
    text('what', item === 'leap' ? T.leap : item ? T.items[item as 'wall'] : T.noItem);
  }
  $('use').style.setProperty('--wait', me.human ? '0' : String(Math.min(1, me.leapCd / sim.hard.leap)));
}

// ---- rounds -----------------------------------------------------------------------------------
const show = (id: string | null) => {
  for (const p of ['title', 'cast', 'maps', 'paused', 'done']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === null || id === 'paused');
  $('shop').hidden = id !== null || !shopping;
  document.body.classList.toggle('shopping', shopping);
};

// ---- the shop, while everybody gets ready --------------------------------------------------------
let shopping = false;
let shelf: Goods = SHELVES[0];
/** What to buy in the next step, and whether the player waits for nothing more. */
let want: Goods | null = null;
let done = false;
const nameOf = (k: Goods) => (isItem(k) ? T.items[k] : T.guns[k]);
function goods(g: CanvasRenderingContext2D, k: Goods, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  g.imageSmoothingEnabled = false;
  if (isItem(k)) { itemIcon(g, k, w / 2, h / 2, h * 0.9); return; }
  const { img } = art.guns[k];
  const z = Math.min((w - 6) / img.width, (h - 6) / img.height, 6);
  g.drawImage(img, (w - img.width * z) / 2, (h - img.height * z) / 2, img.width * z, img.height * z);
}
function shop(on: boolean): void {
  if (on === shopping) return;
  shopping = on;
  letGo();
  if (on) {
    // Letting the mouse go here is no reason to pause.
    locked = false;
    document.exitPointerLock?.();
    shelves();
  } else lock();
  $('shop').hidden = !on;
  document.body.classList.toggle('shopping', on);
  stage.focus();
}
/** Back to the keys of the game. With a gamepad the focus stays where it is, because it shows what is chosen. */
const settle = () => { if (!pad.active) stage.focus(); };
function ready(): void { done = true; shop(false); }
/** Puts a finger on something, and says what it is. */
function look(k: Goods): void {
  shelf = k;
  shelves();
}
function shelves(): void {
  const me = sim.s.people[who];
  if (!$('shelves').children.length) for (const k of SHELVES) {
    const b = document.createElement('button');
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 80;
    goods(c.getContext('2d')!, k, 160, 80);
    const name = document.createElement('span');
    name.textContent = nameOf(k);
    const price = document.createElement('b');
    price.textContent = String(PRICES[k]);
    b.append(c, name, price);
    b.setAttribute('aria-label', `${nameOf(k)} ${PRICES[k]}`);
    // A second click on the same thing buys it.
    b.addEventListener('click', () => { if (shelf === k) want = k; else look(k); settle(); });
    b.addEventListener('focus', () => { if (pad.active) look(k); });
    $('shelves').append(b);
  }
  Array.from($('shelves').children).forEach((b, n) => {
    const k = SHELVES[n];
    b.setAttribute('aria-pressed', String(k === shelf));
    (b as HTMLElement).toggleAttribute('data-first', k === shelf);
    b.className = owns(me, k) ? 'own' : change(me, k) > me.bytes ? 'dear' : '';
  });
  goods($<HTMLCanvasElement>('thing').getContext('2d')!, shelf, 240, 120);
  text('thing-name', nameOf(shelf));
  text('thing-about', T.shop.about[shelf]);
  const cost = change(me, shelf);
  const mine = owns(me, shelf);
  text('buy', mine ? T.shop.owned : cost > me.bytes ? T.shop.dear(cost - me.bytes) : `${me.paid[isItem(shelf) ? 1 : 0] ? T.shop.swap : T.shop.buy} ${PRICES[shelf]}`);
  $<HTMLButtonElement>('buy').disabled = mine || cost > me.bytes;
  text('have', `${me.bytes} ${T.shop.bytes}`);
}
/** Fills in who is chosen. */
function choose(h: HeroId): void {
  hero = h;
  Array.from($('grid').children).forEach((b, n) => b.setAttribute('aria-pressed', String(CAST[n] === h)));
  const [name, tag, about] = T.heroes[h];
  text('name', name);
  text('tag', tag);
  text('gift', about);
  text('cost', T.traits(HEROES[h].speed, HEROES[h].dmg));
  const g = $<HTMLCanvasElement>('full').getContext('2d')!;
  g.clearRect(0, 0, 232, 272);
  art.face(g, h, 0, 0, 232, 272);
}
function pick(): void {
  sound.wake();
  if (!$('grid').children.length) for (const h of CAST) {
    const b = document.createElement('button');
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    art.face(c.getContext('2d')!, h, 4, 2, 120, 124);
    const name = document.createElement('span');
    name.textContent = T.heroes[h][0];
    b.setAttribute('aria-label', T.heroes[h][0]);
    b.append(c, name);
    // With a gamepad the one in focus is chosen already, so a press is the way out.
    b.addEventListener('click', () => { if (pad.active && hero === h) start(); else choose(h); });
    b.addEventListener('focus', () => { if (pad.active) choose(h); });
    $('grid').append(b);
  }
  mode = 'pick';
  setView(view);
  chart(map);
  choose(hero);
  show('cast');
  if (pad.active) ($('grid').children[CAST.indexOf(hero)] as HTMLElement).focus();
}
/** The maps to choose from, each with a picture of its way. All of them have the same scale, so a long one looks long. */
function maps(): void {
  if (!$('plans').children.length) for (const id of MAP_IDS) {
    const b = document.createElement('button');
    b.append(drawMap(mapOf(id), id === 'jump'));
    for (const [tag, s] of [['b', T.maps.maps[id][0]], ['i', far(id)], ['span', T.maps.maps[id][1]]]) { const el = document.createElement(tag); el.textContent = s; b.append(el); }
    b.className = LENGTH[id].long ? 'long' : '';
    b.addEventListener('click', () => { if (map === id) toPick(); else chart(id); });
    b.addEventListener('focus', () => { if (pad.active) chart(id); });
    $('plans').append(b);
  }
  if (!$('levels').children.length) T.maps.levels.forEach((name, n) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.dataset.with = String(n + 1);
    b.addEventListener('click', () => grade(n as Level));
    $('levels').append(b);
  });
  mode = 'maps';
  chart(map);
  grade(level);
  show('maps');
  if (pad.active) ($('plans').children[MAP_IDS.indexOf(map)] as HTMLElement).focus(); else (document.activeElement as HTMLElement | null)?.blur();
}
const far = (id: MapId) => T.maps[LENGTH[id].long ? 'long' : 'short'](String(LENGTH[id].mins));
function grade(l: Level): void {
  level = l;
  Array.from($('levels').children).forEach((b, n) => b.setAttribute('aria-pressed', String(n === l)));
  text('map-level', T.maps.levels[l]);
}
/** Marks the map that is chosen. */
function chart(id: MapId): void {
  map = id;
  Array.from($('plans').children).forEach((b, n) => { b.setAttribute('aria-pressed', String(MAP_IDS[n] === id)); b.toggleAttribute('data-first', MAP_IDS[n] === id); });
  text('map-name', T.maps.maps[id][0]);
  text('map-long', far(id));
  text('map-level', T.maps.levels[level]);
}
function toPick(): void {
  keepText('exit404-map', map);
  keepText('exit404-level', String(level));
  mode = 'pick';
  show('cast');
  if (pad.active) $('map').focus();
}
function setView(v: View): void {
  view = v;
  for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('#views button'))) b.setAttribute('aria-pressed', String(b.dataset.view === v));
}
/** Gets the third dimension ready, or goes without it where there is none. */
function enter(): void {
  if (view !== 'above' && !deep) {
    try {
      deep = new Deep($<HTMLCanvasElement>('deep'), $<HTMLCanvasElement>('over'), art);
      deep.size(innerWidth, innerHeight);
    } catch {
      deep = null;
      for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('#views button'))) b.disabled = b.dataset.view !== 'above';
      setView('above');
    }
  }
  if (deep) { deep.eyes = view === 'eyes'; deep.reset(); }
  document.body.classList.toggle('deep', inside());
  // In depth the right half looks around, from above all of the window steers.
  thumbs.side = inside() ? 0.5 : 1;
}
let back: 'title' | 'done' = 'title';
/** What one has brought along from the lobby into this round. */
let along: Along;
function leavePick(): void {
  mode = back;
  show(back);
}
function start(): void {
  keepText('exit404-hero', hero);
  keepText('exit404-view', view);
  keepText('exit404-map', map);
  keepText('exit404-level', String(level));
  sound.wake();
  if (party) { over(); return party.ready({ hero, purse: coins(), kit: taken().map((g) => g.id) }, { map, level, kit: counts() && !mod }); }
  along = new Along(boosts, { off: !!mod });
  sim = new Sim((Math.random() * 2 ** 31) | 0, [0], { 0: hero }, undefined, { 0: (purse = coins()) }, undefined, map, undefined, level, { 0: along.boosts });
  fresh();
}
/** Whatever round there was with friends is over for this player. */
function over(): void { live = null; party?.done(); art.me = who = 0; art.names.clear(); }
/** A round with friends begins on every device at once. */
function together(deal: Deal<Pick, Opts>): void {
  live = party!.playLive(online, () => (mode === 'play' ? read() : idle()), (events) => { sim.events = events; happened(); });
  ({ sim, mine: who } = live);
  art.me = who;
  art.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  purse = deal.who.find((w) => w.id === party!.table.me)!.pick.purse;
  const kitOf = (id: number) => packed(deal.who.find((w) => w.id === id)?.pick.kit), off = deal.opts.kit !== true;
  along = new Along(boosts, { off, all: kitOf(party!.table.me) });
  fresh();
  const some = off ? [] : deal.who.filter((w) => kitOf(w.id).some((g) => boosts.fits(g).length));
  if (some.length) feed(brought(some.map((w) => w.name), document.documentElement.lang), ['', '']);
}
function fresh(): void {
  art.reset(sim);
  enter();
  Object.assign(input, idle());
  letGo();
  $('feed').textContent = '';
  turnedAt = null;
  endIn = 0;
  loop.reset();
  drawnItem = '?';
  mode = 'play';
  want = null;
  done = shopping = false;
  $('banner').className = '';
  shop(true);
  show(null);
  stage.focus();
}
function pause(): void {
  mode = 'pause';
  document.exitPointerLock?.();
  show('paused');
  $('resume').focus();
}
function resume(): void {
  letGo();
  mode = 'play';
  show(null);
  stage.focus();
  if (!shopping) lock();
}
function mute(): void {
  muted = !muted;
  sound.mute(muted);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = muted ? T.soundOn : T.soundOff;
}
function record(won: boolean): string {
  const had = kept('exit404');
  const n = { plays: Number(had.plays) || 0, wins: Number(had.wins) || 0 };
  n.plays++;
  if (won) n.wins++;
  keep('exit404', n);
  return T.record(n.plays, n.wins);
}
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  scored({ g: 'escape', r: sim.s.people[who].escaped ? 'won' : 'lost', ...(sim.s.people[who].escaped ? {} : { u: 'level' as const, n: [sim.s.stage + 1] }), s: (sim.s.tick - sim.s.began) / HZ, h: hero, ...(along.any ? { k: true as const } : {}) });
  mode = 'done';
  document.exitPointerLock?.();
  const s = sim.s;
  const me = s.people[who];
  const won = me.escaped;
  sound.play(won ? 'win' : 'lose');
  $('done').className = `panel ${won ? 'won' : s.escaped ? 'some' : 'lost'}`;
  text('verdict', won ? T.won : s.escaped ? T.left : T.lost);
  const sec = Math.floor((s.tick - s.began) / HZ);
  const mine = turnedAt ? T.bitten(turnedAt[0], turnedAt[1], me.bites) : '';
  const gap = T.title === 'Exit 404' ? ' ' : '';
  text('story', won ? T.wonStory(s.escaped, T.time(Math.floor(sec / 60), sec % 60))
    : s.escaped ? T.leftStory(s.escaped) + gap + (mine || T.late)
      : T.lostStory(s.stage + 1, sim.map.last + 1) + gap + mine);
  const row = $('faces');
  row.textContent = '';
  for (const p of s.people) {
    const li = document.createElement('li');
    li.className = p.escaped ? 'out' : 'z';
    const name = document.createElement('b');
    name.textContent = art.called(p.id);
    const what = document.createElement('span');
    what.textContent = p.escaped ? T.out(p.kills) : p.human ? T.missed : T.zombie(p.bites);
    li.append(name, what);
    row.append(li);
  }
  text('earned', T.shop.earned(me.got, me.bytes));
  text('record', record(won));
  show('done');
  $('again').focus();
}

// ---- the clock ----------------------------------------------------------------------------------
const drift = { x: 600, y: 6200 };
const loop = new Loop((dt) => { command(dt); tickFrame(dt); }, HZ);
/** After every step, of this device or of the one that runs the round. */
function happened(): void { art.take(sim, sim.events); hear(sim.events); }
function tickFrame(dt: number): void {
  let between = loop.between;
  if (!still()) {
    // Once for each picture, however many steps it takes.
    const [dx, dy] = thumbs.turned();
    if (inside() && mode === 'play') deep!.turn(dx * 0.0075, dy * 0.005);
    loop.steps(dt, () => {
      if (live) live.step();
      else sim.step(mode === 'play' ? { 0: read() } : {});
      keys.flush();
      pad.flush();
      if (!live) happened();
    });
    between = live ? live.see(loop.between) : loop.between;
    if ((mode === 'play' || live) && sim.s.phase === 'over' && (endIn -= dt) <= 0) finish();
    pulse -= dt;
    // Faster towards the end of a hold.
    if (mode === 'play' && sim.s.phase === 'hold' && pulse <= 0 && !sound.muted) { pulse = 0.62 - 0.26 * sim.s.done; sound.play('beat'); }
    // Behind the title the bots play by themselves, round after round.
    if ((mode === 'title' || mode === 'pick' || mode === 'maps') && sim.s.phase === 'over') { over(); sim = demo(); art.reset(sim); }
    if (bannerFor > 0 && (bannerFor -= dt) <= 0) $('banner').className = '';
  }
  if (!loop.due(!still())) return;
  if (inside() && (mode === 'play' || mode === 'pause')) {
    deep!.draw(sim, still() ? 0 : dt, between);
    if (mode === 'play') hud();
    return;
  }
  let focus: { x: number; y: number } | null = null;
  if (mode === 'title' || mode === 'pick' || mode === 'maps') {
    const h = sim.humans().sort((a, b) => a.y - b.y);
    const p = h[h.length >> 1];
    if (p) { drift.x = p.x; drift.y = p.y; }
    focus = drift;
  }
  let look: [number, number] = [0, touch ? -20 : 0];
  if (mode === 'play' && pad.active) look = [pad.right.x * 70, pad.right.y * 70];
  else if (mode === 'play' && !touch) look = [(mouse.x - art.w / 2) / art.k * 0.14, (mouse.y - art.h / 2) / art.k * 0.14];
  art.draw(sim, still() ? 0 : dt, between, focus, look);
  if (mode === 'play') hud();
}

/** Puts the words of this language into the page. */
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'title'];
  for (const [list, device] of [[T.keys, 'pc'], [T.fingers, 'ph'], [T.padKeys, 'gp']] as const) for (const [key, does] of list) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    li.className = device;
    b.textContent = key;
    li.append(b, does);
    $('how').append(li);
  }
  $('views').setAttribute('aria-label', T.view);
  VIEWS.forEach((v, n) => { document.querySelector(`#views [data-view=${v}]`)!.textContent = T.views[n]; });
  for (const [id, s] of [['map-label', T.maps.map], ['choose', T.maps.choose], ['chosen', T.maps.done], ['level', T.maps.level]]) text(id, s);
  $('use').setAttribute('aria-label', T.useIt);
  for (const [id, s] of [['shop-title', T.shop.shop], ['ready', T.shop.ready], ['walk', T.shop.walk], ['tip', T.shop.tip], ['reopen', T.shop.tap], ['set', T.shop.ready]]) text(id, s);
  for (const c of Array.from(document.querySelectorAll<HTMLCanvasElement>('.byte'))) byteIcon(c.getContext('2d')!, 16, 16, 31);
  $('pause').setAttribute('aria-label', T.paused);
  stage.setAttribute('aria-label', T.title);
  // On the website, <html data-hall> says where the list of games is.
  const hall = document.documentElement.dataset.hall;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
}
say();

const img = new Image();
img.onload = () => {
  art = new Renderer(stage, img);
  sim = demo();
  // The title opens in the middle of things.
  for (let i = 0; i < HZ * 24; i++) sim.step({});
  const fit = () => { art.size(innerWidth, innerHeight); deep?.size(innerWidth, innerHeight); };
  fit();
  addEventListener('resize', fit);
  for (const ms of [100, 500, 1500]) setTimeout(fit, ms);
  art.reset(sim);
  labels();
  for (const [id, fn] of [['start', () => { back = 'title'; pick(); }], ['change', () => { back = 'done'; pick(); }], ['leave', start], ['map', maps], ['chosen', toPick], ['again', start], ['resume', resume], ['restart', start], ['pause', pause], ['ready', ready], ['set', ready], ['walk', () => shop(false)], ['reopen', () => shop(true)], ['buy', () => { want = shelf; settle(); }]] as const) $(id).addEventListener('click', fn);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.addEventListener('click', mute);
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('#views button'))) b.addEventListener('click', () => setView(b.dataset.view as View));
  // For the tests: a look inside, and a way to turn the clock by hand.
  (window as unknown as Record<string, unknown>).__escape = {
    guide, party, get live() { return live; }, get me() { return who; },
    get sim() { return sim; }, get mode() { return mode; }, get art() { return art; }, get deep() { return deep; }, get purse() { return purse; }, input, go: (m: MapId, v: View) => { map = m; view = v; start(); }, tick: tickFrame, get view() { return view; }, get shopping() { return shopping; },
  };
  ruled(mod, Sim, RULES);
  mods({ id: 'escape', samples, mod, party, loop, sound, mute, keys: ['escape-keys', 'exit404', 'exit404-hero', 'exit404-view', 'exit404-map', 'exit404-level'], set: () => ({ 'exit404-hero': hero, 'exit404-view': view, 'exit404-map': map, 'exit404-level': String(level) }) });
  guideButtons(io, '#restart');
  loop.start();
};
img.src = SHEET_URL;
