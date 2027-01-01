// The page around the island: settings, clock, keys, gamepad and thumbs, what to build, and the end.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:history';
import '../../../shared/content/saving';
import { Loop, Menu, Thumbs, keep, kept, onPress } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import { image } from '../../../shared/content/image';
import { Drops, EFFORTS, Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import PICTURES from 'virtual:badger';
import * as A from './art';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts } from './online';
import { ARM, BUILDS, BUILD_LIST, GEAR, GEAR_LIST, HZ, TOP, upgrade, type BuildKind, type GearKind, type Mode } from './data';
import { Stage } from './render';
import { Sim, idle, type Input, type Said } from './sim';
import { music } from './music';
import { sound } from './sound';
import { T, clock } from './words';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
type Screen = 'title' | 'play' | 'shop' | 'paused' | 'done';
let screen: Screen = 'title';
let sim: Sim;
let stage: Stage;
const pay = new Pay(), drops = new Drops($('stage'), () => stage.onPage(sim.me.x, sim.me.y - 30));
let endIn = 0;
/** Friends at this table, when a lobby is around the page, and the round with them. */
const party = Party.here<null, Opts>({ game: online, begin: together, back: () => { away(); show('title'); } });
let live: Live<Sim, Input> | null = null;
/** What happened since the last picture, on whichever device runs the rules. */
let gossip: Said[] = [];
/** With friends, what one takes in hand goes along with the next step. */
let want: Input['want'];
function take(what: BuildKind | GearKind | null): boolean {
  if (!live) return sim.choose(what);
  if (what && !sim.can(cost(what))) return false;
  want = what;
  return true;
}
let tip = 0;
let tipIn = 0;
let newsIn = 0;
/** The button that chose a building must be let go before it puts it down. */
let fresh = false;
let mouse = false;
/** Pressed since the last step, however short. */
let clicked = false;
let second = false;
/** Where the mouse is on the page, once it has moved. A gamepad or a finger puts it out of use. */
let point: { x: number; y: number } | null = null;
/** For how many steps the button has been held. */
let holding = 0;
/** For how many steps the button for upgrading has been held: a short press upgrades, a long one takes down. */
let raising = 0;
let secondDown = false;
const LONG = 45;
/** Longer than this and let go too early: nothing happens. */
const SHORT = 18;
/** Where a finger tapped while something is in hand. */
let tapped: { x: number; y: number } | null = null;

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept('history');
let mode: Mode = last.mode === 'endless' ? 'endless' : 'rescue';
let level = [0, 1, 2].includes(last.level as number) ? (last.level as number) : 1;
const number = (v: unknown) => (typeof v === 'number' && v > 0 ? v : 0);
let nights = number(last.nights);
let fastest = number(last.fastest);
const save = () => keep('history', { mode, level, nights, fastest });

// ---- what the player does ---------------------------------------------------------------------------
type Act = 'left' | 'right' | 'up' | 'down' | 'hit' | 'shoot' | 'eat' | 'build' | 'stop' | 'raise';
const thumbs = new Thumbs<Act>($('pad'), $('stick'), () => sound.wake(), 46, 0.5);
const io = inputs<Act, Act>({
  id: 'history', lines: () => lines,
  keys: { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'hit', KeyJ: 'hit', KeyK: 'shoot', KeyE: 'eat', KeyB: 'build', KeyX: 'stop', KeyF: 'raise' },
  pad: { south: 'hit', west: 'raise', r2: 'shoot', r1: 'shoot', east: 'stop', l1: 'eat', l2: 'eat', north: 'build', left: 'left', right: 'right', up: 'up', down: 'down' },
  on: () => screen === 'play',
  used: () => { if (touch) setTouch(false); },
  change: (lost) => {
    if (pad.active) { point = null; sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    if (lost && (screen === 'play' || screen === 'shop')) pause();
  },
  // Escape first puts away what one is about to build.
  pause: (byPad, e) => { if (screen === 'play') { if (e && sim.plan) { take(null); fresh = true; } else pause(); } else if (screen === 'paused' || (screen === 'shop' && !byPad)) go(); },
  mute: () => { sound.muted = !sound.muted; },
  when: () => !party?.sheet && screen !== 'shop',
  stop: () => { if (screen !== 'play') return; pause(); return () => { if (screen === 'paused') go(); }; },
});
const { controls, keys, pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (screen === 'play' ? null : $(screen)), () => { if (guide.close() || party?.back()) return; if (screen === 'paused' || screen === 'shop') go(); else if (screen === 'done') show('title'); });
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { touch = on; if (on) point = null; document.body.classList.toggle('touch', on); }
// On the body and not on the window: an iPhone sends no touches into a frame in which only the window listens.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
// Not pointer events: they say nothing of a second button while the first is held. After a touch there are mouse events as well.
$('stage').addEventListener('mousedown', (e) => {
  if (touch || screen !== 'play') return;
  point = { x: e.clientX, y: e.clientY }; sound.wake();
  if (e.button === 0) { mouse = clicked = true; } else if (e.button === 2) second = secondDown = true;
});
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) point = { x: e.clientX, y: e.clientY }; });
document.addEventListener('contextmenu', (e) => { if (screen === 'play') e.preventDefault(); });
{
  // A short tap on the ground, beside the buttons and the stick.
  let down: { id: number; x: number; y: number; t: number } | null = null;
  document.body.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0], on = e.target as Element;
    const beside = (on.id === 'stage' || on.id === 'pad') && [...document.querySelectorAll<HTMLElement>('#pad>div')].every((el) => { const r = el.getBoundingClientRect(); return !r.width || hyp(t.clientX - r.left - r.width / 2, t.clientY - r.top - r.height / 2) > r.width * 0.63; });
    down = beside ? { id: t.identifier, x: t.clientX, y: t.clientY, t: e.timeStamp } : null;
  }, { passive: true, capture: true });
  document.body.addEventListener('touchend', (e) => {
    const t = [...e.changedTouches].find((q) => q.identifier === down?.id);
    if (t && down && e.timeStamp - down.t < 300 && hyp(t.clientX - down.x, t.clientY - down.y) < 14) tapped = { x: t.clientX, y: t.clientY };
    if (t) down = null;
  }, { passive: true });
}
addEventListener('mouseup', (e) => { if (e.button === 0) mouse = false; if (e.button === 2) secondDown = false; });
onPress((e) => {
  if (guide.front) return;
  if (screen === 'shop' && controls.keys('build').includes(e.code)) go();
  else if (screen === 'play' || screen === 'shop') { const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (n) pick(BUILD_LIST[(+n[1] + 9) % 10]); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') pick(BUILD_LIST[10]); }
  else if (screen === 'title' && !party?.sheet && e.code === 'Enter' && document.activeElement === document.body) start();
});
/** The arrow keys go from button to button in every panel, like the cross of a gamepad. */
addEventListener('keydown', (e) => {
  const way = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[e.code];
  if (!way || screen === 'play' || party?.sheet || guide.front) return;
  e.preventDefault();
  const all = [...$(screen).querySelectorAll<HTMLElement>('button,a[href]')].filter((b) => b.offsetParent && !(b as HTMLButtonElement).disabled);
  const at = all.indexOf(document.activeElement as HTMLElement);
  all[(at + way + all.length) % all.length]?.focus();
});
function read(): Input {
  const i = idle();
  const held = thumbs.take();
  const down = (a: Act) => keys.down(a) || pad.down(a) || held.has(a);
  const hit = (a: Act) => keys.hit(a) || pad.hit(a) || (held.has(a) && !before.has(a));
  i.x = keys.axis('left', 'right') || +pad.down('right') - +pad.down('left') || pad.left.x;
  i.y = keys.axis('up', 'down') || +pad.down('down') - +pad.down('up') || pad.left.y;
  const p = thumbs.pulled;
  if (p) { const d = hyp(p.dx, p.dy); if (d > 7) { const k = Math.min(1, d / 30) / d; i.x = p.dx * k; i.y = p.dy * k; } }
  // What is pointed at: a finger that tapped, the right stick, or the mouse.
  const { right } = pad, far = hyp(right.x, right.y);
  if (tapped && sim.plan) { i.at = stage.world(tapped.x, tapped.y); i.place = true; } else if (pad.active) { if (far > 0.25) i.at = { x: sim.me.x + right.x * ARM, y: sim.me.y + right.y * ARM }; } else if (point && !touch) i.at = stage.world(point.x, point.y);
  tapped = null;
  const act = down('hit') || mouse || clicked;
  if (!act) fresh = false;
  i.hit = act && !fresh;
  // Pointing somewhere, holding draws a row and letting go puts it up. A click too short for that puts up one.
  i.drag = !fresh && act && !!sim.plan && !i.place && (!!i.at || !!sim.row) && !(clicked && !mouse);
  i.place ||= !fresh && act && !i.drag && (hit('hit') || clicked || !acting);
  holding = act && !fresh ? holding + 1 : 0;
  // Without pointing, a press that stays goes on building on the way.
  i.lay = holding > 15 && !i.at;
  acting = act;
  clicked = false;
  i.shoot = down('shoot') && !sim.plan;
  // While something is in hand, the button for eating puts it away on a phone.
  const putAway = !!sim.plan;
  if (sim.row && (hit('stop') || second)) { if (live) i.undo = true; else sim.row = null; i.drag = false; fresh = true; second = false; sound.play('pick'); }
  else if (sim.plan && (hit('stop') || second || (held.has('eat') && !before.has('eat')))) { take(null); sound.play('pick'); } else i.eat = hit('eat');
  const lift = !sim.plan && (down('raise') || (second && !putAway) || (secondDown && raising > 0));
  if (lift && raising >= 0) { if (++raising === LONG) { i.raze = true; raising = -1; } }
  else if (!lift) { if (raising > 0 && raising <= SHORT) i.up = true; raising = 0; }
  stage.raze = raising > SHORT && sim.facing() ? raising / LONG : 0;
  second = false;
  if (hit('build')) openShop = true;
  before = held;
  keys.flush(); pad.flush();
  if (want !== undefined) i.want = want;
  want = undefined;
  return i;
}
let before = new Set<Act>();
let acting = false;
let openShop = false;

// ---- what can be made ----------------------------------------------------------------------------------
const KEY = (n: number) => (n < 10 ? `${(n + 1) % 10}` : '-');
const THINGS: (BuildKind | GearKind)[] = [...BUILD_LIST, ...GEAR_LIST];
const cost = (k: BuildKind | GearKind) => (k in GEAR ? GEAR[k as GearKind] : BUILDS[k as BuildKind]);
function pick(k: BuildKind | GearKind): void {
  if (!k || (k in GEAR && sim.gear[k as GearKind])) return;
  if (!take(k)) { sound.play('no'); news(T.say.poor); return; }
  fresh = true;
  if (k in GEAR && !live) { stage.events(sim.events.splice(0), sim); sound.play('built'); news(T.things[k][0]); } else sound.play('pick');
  if (screen === 'shop') go();
}
/** The row of buildings at the lower edge, for a mouse. */
function bar(): void { for (const b of $('bar').children as HTMLCollectionOf<HTMLElement>) { const k = b.dataset.kind as BuildKind; b.classList.toggle('dear', !sim.can(BUILDS[k])); b.classList.toggle('on', sim.plan === k); } }
function shop(): void {
  show('shop');
  $('s-wood').textContent = `${sim.bag.wood}`; $('s-stone').textContent = `${sim.bag.stone}`;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#things button')) {
    const k = b.dataset.kind as BuildKind, own = k in GEAR && sim.gear[k as unknown as GearKind];
    b.classList.toggle('dear', !own && !sim.can(cost(k)));
    b.classList.toggle('own', own);
    b.querySelector<HTMLElement>('.cost')!.hidden = own;
    b.querySelector<HTMLElement>('.has')!.hidden = !own;
  }
  if (!touch) $('things').querySelector('button')!.focus();
}

// ---- screens ------------------------------------------------------------------------------------------
function show(next: Screen): void {
  screen = next;
  for (const id of ['title', 'shop', 'paused', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  document.body.classList.toggle('inside', next !== 'title');
  if (next === 'title') settings();
  keys.clear(); thumbs.clear(); pad.clear(); mouse = clicked = second = false; secondDown = false; raising = 0; if (sim && !live) sim.row = null; tapped = null; before = new Set(); openShop = false;
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); fresh = true; loop.rest(); }
function pause(): void { show('paused'); $('on').focus(); }
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake(); save();
  away();
  if (party) return party.ready(null, { mode, level });
  sim = new Sim({ seed, mode, level });
  land();
}
/** The round with friends is over for this device. */
function away(): void { live = null; want = undefined; party?.done(); stage.names.clear(); }
/** A round with friends begins on every device at once. */
function together({ who, opts }: Deal<null, Opts>): void {
  gossip = [];
  want = undefined;
  // Whoever looks at a page stands still and lets go of the row.
  live = party!.playLive(online, () => (screen === 'play' ? read() : { ...idle(), undo: true }), (events) => gossip.push(...events));
  ({ sim } = live);
  sim.who = sim.mine = live.mine;
  stage.names = new Map(who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  land();
}
function land(): void {
  stage.reset(sim); loop.reset();
  pay.begin(EFFORTS[sim.set.level]); drops.clear();
  endIn = 0; tip = 0; tipIn = 1.5; newsIn = 0;
  point = null;
  $('news').textContent = ''; $('tip').hidden = true;
  go();
}
const press = (box: HTMLElement, n: number) => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
function settings(): void {
  press($('modes'), mode === 'rescue' ? 0 : 1);
  press($('levels'), level);
  $('about').textContent = mode === 'rescue' ? T.rescueAbout : T.endlessAbout;
  $('best').textContent = mode === 'rescue' ? (fastest ? T.fastest(clock(fastest)) : '') : nights ? T.best(nights) : '';
}
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  const secs = sim.tick / HZ, through = sim.day - 1, won = sim.phase === 'won';
  $('result').textContent = won ? T.won : sim.me.hp > 0 ? T.fell : sim.me.full > 0 ? T.bitten : T.starved;
  $('story').textContent = T.story(sim.day, sim.kills, clock(secs));
  let line = '';
  if (won) { if (!fastest || secs < fastest) { fastest = secs; line = T.record; } else line = T.fastest(clock(fastest)); }
  if (sim.set.mode === 'endless') { if (through > nights) { nights = through; line = `${T.record} ${T.best(nights)}`; } else if (nights) line = T.best(nights); }
  $('mark').textContent = line;
  $('done').classList.toggle('won', won);
  pay.prize(value.prize(sim)); pay.show($('story'));
  // To be rescued is a matter of time. Without a rescue the days count.
  scored({ g: 'history', r: won ? 'won' : 'lost', ...(won ? { u: 'time' as const, n: [Math.round(secs)] } : { u: 'day' as const, n: [sim.day] }), m: `${sim.set.mode}-${sim.set.level}`, s: secs, h: 'badger' });
  save(); show('done'); $('again').focus();
}

// ---- what happened, for the ears and in words ------------------------------------------------------------
function news(text: string, secs = 2.4): void { $('news').textContent = text; newsIn = secs; }
function tell(): void {
  for (const e of sim.events) {
    // What only concerns the one it happened to.
    if (e.by !== sim.who && ['none', 'full', 'top', 'poor', 'starve', 'hurt', 'eat', 'miss'].includes(e.e)) continue;
    switch (e.e) {
    case 'down': sound.play('hurt'); if (e.by !== sim.who) news(T.say.friendDown(stage.names.get(e.by) ?? '')); break;
    case 'built': sound.play('built', Math.max(0.15, 1 - hyp(e.x - sim.me.x, e.y - sim.me.y) / 600)); if (e.what! in GEAR) news(T.things[e.what as GearKind][0]); break;
    case 'swing': break;
    case 'none': sound.play('no'); news(e.n ? T.say.noWood : T.say.noFood); break;
    case 'full': news(T.say.full); break;
    case 'top': sound.play('no'); news(T.topLevel); break;
    case 'poor': sound.play('no'); news(e.what === 'upgrade' ? T.say.poor : sim.plan && !sim.can(BUILDS[sim.plan]) ? T.say.poor : T.say.noRoom); break;
    case 'starve': sound.play('no'); news(T.say.hungry); break;
    case 'night': sound.play('night'); news(T.say.night, 3.5); break;
    case 'day': drops.fall(null); sound.play('day'); news(T.say.day); break;
    case 'howl': sound.play('howl'); news(T.say.howl, 1.4); break;
    case 'part': sound.play('part'); news(T.say.part(e.n!), 3); break;
    case 'fix': drops.fall(stage.onPage(sim.me.x, sim.me.y - 60)); sound.play('fix'); news(T.say.fix(e.n!), 3); break;
    case 'call': sound.play('call'); news(T.say.call, 4.5); break;
    case 'boss': sound.play('boss'); news(T.say.boss, 4); break;
    case 'dead': drops.fall(stage.onPage(e.x, e.y - 20)); sound.play('dead', Math.max(0.15, 1 - hyp(e.x - sim.me.x, e.y - sim.me.y) / 600)); break;
    case 'won': case 'lost': sound.play(e.e); endIn = 1.3; break;
    default: sound.play(e.e, 'x' in e ? Math.max(0.15, 1 - hyp(e.x - sim.me.x, e.y - sim.me.y) / 600) : 1);
    }
  }
}
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function width(id: string, k: number): void { const w = `${Math.round(Math.max(0, k) * 100)}%`; if (shown[id] !== w) $(id).style.width = shown[id] = w; }
const hand = (key: string, button: 'south' | 'l1' | 'north' | 'west', word: string) => (touch ? `“${word}”` : pad.active ? io.button(button) : io.key(key));
function hud(dt: number): void {
  const { me, bag } = sim;
  width('hp', me.hp / 100); width('full', me.full / 100);
  $('b-full').classList.toggle('low', me.full < 20);
  put('wood', `${bag.wood}`); put('stone', `${bag.stone}`); put('food', `${bag.food}`);
  const mast = sim.builds.find((b) => b.kind === 'mast');
  put('when', sim.call >= 0 ? T.call(clock(sim.call)) : sim.dark ? T.night(sim.day, clock(sim.left)) : T.day(sim.day, clock(sim.left)));
  put('goal', sim.set.mode === 'endless' ? '' : sim.call >= 0 ? `${T.mast} ${Math.max(0, Math.ceil((mast!.hp / mast!.max) * 100))}%` : sim.parts.some((p) => p.at === 'hand' && (p.by ?? sim.who) === sim.who) ? T.bring : T.parts(sim.parts.filter((p) => p.at === 'mast').length));
  document.body.classList.toggle('planning', !!sim.plan);
  document.body.classList.toggle('archer', sim.gear.bow);
  const w = sim.plan ? undefined : sim.facing(), more = !!w && w.level < TOP;
  document.body.classList.toggle('raising', !!w);
  put('b-raise', w && !more ? '✕' : '↑');
  $('b-raise').classList.toggle('dear', more && !sim.can(upgrade(w!.kind as BuildKind, w!.level)));
  stage.hint = touch ? '↑' : pad.active ? io.button('west') : io.key('F');
  bar();
  put('l-hit', sim.plan ? T.put : ''); put('l-eat', sim.plan ? '✕' : '');
  put('p-what', sim.plan ? T.things[sim.plan][0] : '');
  if (me.down > 0) news(T.say.down(Math.ceil(me.down)), 0.3);
  if ((newsIn -= dt) <= 0) $('news').textContent = '';
  if (sim.plan) $('tip').hidden = true;
  if ((tipIn -= dt) <= 0) {
    const more = tip < T.tips.length && !(tip === 2 && sim.set.mode === 'endless');
    $('tip').hidden = !more || !!sim.plan;
    if (more) $('tip').textContent = T.tips[tip].replace('{hit}', touch ? `“${T.chop}”` : pad.active ? io.button('south') : io.key('Space')).replace('{eat}', hand('E', 'l1', T.eat)).replace('{build}', hand('B', 'north', T.build)).replace('{raise}', hand('F', 'west', T.raise));
    tip++;
    tipIn = more ? 7 : tip > T.tips.length ? 1e9 : 0;
  }
}

function frame(dt: number): void {
  music.page('game');
  controls.read();
  if (screen === 'shop' && pad.active && pad.pressed('north')) return go();
  menu.read(dt);
  // With friends the round goes on while one looks at a page.
  if (screen !== 'play' && !(live && !party!.alone)) return;
  let between = loop.between;
  const happened = () => {
    stage.events(sim.events, sim);
    drops.owed += pay.made(value.made(sim));
    tell();
  };
  if (live) {
    loop.steps(dt, () => { stage.remember(sim); live!.step(); });
    between = live.see(loop.between);
    sim.events = gossip.splice(0);
    happened();
  } else loop.steps(dt, () => {
    if (sim.phase !== 'play') return;
    stage.remember(sim);
    sim.step(read());
    happened();
  });
  if (endIn > 0 && (endIn -= dt) <= 0) return finish();
  hud(dt);
  stage.draw(sim, sim.phase === 'play' ? (live ? between : loop.between) : 1, dt);
  if (openShop && sim.phase === 'play') { openShop = false; take(null); sound.play('pick'); shop(); }
}
const loop = new Loop(frame, HZ);

// ---- the words of this language ---
for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = T[el.dataset.t as 'title'];
for (const el of document.querySelectorAll<HTMLElement>('[data-l]')) el.setAttribute('aria-label', T[el.dataset.l as 'title']);
// On the website, <html data-hall> says where the list of games is.
{
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
}

// ---- the start -----------------------------------------------------------------------------------------------
void Promise.all(Object.entries(PICTURES).map(async ([k, src]) => [k, await image(src)] as const)).then((all) => {
  stage = new Stage($<HTMLCanvasElement>('stage'), Object.fromEntries(all));
  const icon = (p: A.Pic) => { const c = document.createElement('canvas'); c.width = p.w; c.height = p.h; c.getContext('2d')!.drawImage(p.img, 0, 0); return c; };
  for (const el of document.querySelectorAll<HTMLElement>('[data-i]')) el.prepend(icon(el.dataset.i === 'tool' || el.dataset.i === 'bow' ? A.gear(el.dataset.i) : A.good(el.dataset.i as A.Good)));
  for (const k of ['crumb', 'quick', 'spit', 'cache', 'plate', 'scroll'] as A.Dino[]) $('show').append(icon(A.dino(k)[0]));
  $('bar').replaceChildren(...BUILD_LIST.map((k, n) => {
    const b = document.createElement('button'), key = document.createElement('kbd');
    b.dataset.kind = k; b.tabIndex = -1; b.title = `${T.things[k][0]}: ${T.things[k][1]}`; b.setAttribute('aria-label', T.things[k][0]);
    key.textContent = KEY(n);
    const c = document.createElement('small');
    for (const g of ['wood', 'stone'] as const) if (BUILDS[k][g]) { const e = document.createElement('i'); e.className = g; e.textContent = `${BUILDS[k][g]}`; c.append(e); }
    b.append(icon(A.house(k, 1)), key, c);
    // Without the focus, so that Space goes on putting down and does not press this again.
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => { sound.wake(); if (sim.plan === k) take(null); else pick(k); });
    return b;
  }));
  $('things').replaceChildren(...THINGS.map((k, n) => {
    const b = document.createElement('button');
    b.dataset.kind = k;
    const text = (tag: string, cls: string, s: string) => { const e = document.createElement(tag); e.className = cls; e.textContent = s; return e; };
    const c = document.createElement('span'); c.className = 'cost';
    for (const g of ['wood', 'stone'] as const) if (cost(k)[g]) c.append(icon(A.good(g)), text('i', '', `${cost(k)[g]}`));
    const words = document.createElement('span'); words.className = 'what'; words.append(text('b', '', T.things[k][0]), text('small', '', T.things[k][1]));
    const pic = document.createElement('span'); pic.className = 'pic'; pic.append(icon(k in GEAR ? A.gear(k as GearKind) : A.house(k as BuildKind, 1)));
    b.append(pic, words, c, text('span', 'has', T.owned), ...(n < BUILD_LIST.length ? [text('kbd', 'pc', KEY(n))] : []));
    b.addEventListener('click', () => { sound.wake(); pick(k); });
    return b;
  }));
  const click = (el: Element, fn: () => void) => el.addEventListener('click', () => { sound.wake(); sound.play('pick'); fn(); });
  [...$('modes').children].forEach((b, n) => click(b, () => { mode = n ? 'endless' : 'rescue'; settings(); }));
  [...$('levels').children].forEach((b, n) => click(b, () => { level = n; settings(); }));
  for (const id of ['start', 'again', 'anew']) $(id).addEventListener('click', () => start());
  for (const id of ['on', 'shut']) $(id).addEventListener('click', go);
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { away(); show('title'); });
  $('pause').addEventListener('click', () => { if (screen === 'play') pause(); });
  setTouch(touch);
  addEventListener('resize', () => { stage.fit(); if (screen !== 'play' && screen !== 'title' && !live) stage.draw(sim, 1, 0); });
  addEventListener('blur', () => { if (screen === 'play' && !touch && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play' && !live) pause(); });
  // For the tests, which look at the state and cannot wait for a whole round.
  Object.assign(globalThis, { island: { get sim() { return sim; }, get screen() { return screen; }, get stage() { return stage; }, frame, start, party, get live() { return live; }, hold() { loop.stop(); } } });
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'history', samples, mod, party, loop, sound, keys: ['history', 'history-keys'], set: () => ({ history: { mode, level } }) });
  guideButtons(io, '#on');
  fitted('title');
  loop.start();
});
