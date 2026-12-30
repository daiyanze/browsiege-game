// The page around the island: settings, clock, keys, gamepad and thumbs, what to build, and the end.
import { Keys, Loop, Menu, Pad, Thumbs, keep, kept, onPress } from '../engine';
import { image } from '../content/image';
import PICTURES from 'virtual:badger';
import * as A from './art';
import { BUILDS, BUILD_LIST, GEAR, GEAR_LIST, HZ, TOP, upgrade, type BuildKind, type GearKind, type Mode } from './data';
import { Stage } from './render';
import { Sim, idle, type Input } from './sim';
import { sound } from './sound';
import { T, clock } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
type Screen = 'title' | 'play' | 'shop' | 'paused' | 'done';
let screen: Screen = 'title';
let sim: Sim;
let stage: Stage;
let endIn = 0;
let tip = 0;
let tipIn = 0;
let newsIn = 0;
/** The button that chose a building must be let go before it puts it down. */
let fresh = false;
let mouse = false;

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
const keys = new Keys<Act>(
  { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'hit', KeyJ: 'hit', KeyK: 'shoot', KeyE: 'eat', KeyB: 'build', KeyX: 'stop', KeyF: 'raise' },
  () => screen === 'play', () => { if (touch) setTouch(false); },
);
const thumbs = new Thumbs<Act>($('pad'), $('stick'), () => sound.wake(), 46, 0.5);
const pad = new Pad<Act>({ south: 'hit', west: 'raise', r2: 'shoot', r1: 'shoot', east: 'stop', l1: 'eat', l2: 'eat', north: 'build', left: 'left', right: 'right', up: 'up', down: 'down' }, () => screen === 'play', (lost) => {
  if (pad.active) { sound.wake(); if (touch) setTouch(false); }
  document.body.classList.toggle('gamepad', pad.active);
  pad.caps();
  if (lost && (screen === 'play' || screen === 'shop')) pause();
});
const menu = new Menu(pad, () => (screen === 'play' ? null : $(screen)), () => { if (screen === 'paused' || screen === 'shop') go(); else if (screen === 'done') show('title'); });
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { touch = on; document.body.classList.toggle('touch', on); }
// On the body and not on the window: an iPhone sends no touches into a frame in which only the window listens.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
$('stage').addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) { mouse = true; sound.wake(); } });
addEventListener('pointerup', () => { mouse = false; });
onPress((e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'play') { if (e.code === 'Escape' && sim.plan) sim.choose(null); else pause(); } else if (screen === 'paused' || screen === 'shop') go(); }
  else if (e.code === 'KeyM') sound.muted = !sound.muted;
  else if (screen === 'shop' && e.code === 'KeyB') go();
  else if (screen === 'play' || screen === 'shop') { const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (n) pick(BUILD_LIST[(+n[1] + 9) % 10]); }
  else if (screen === 'title' && e.code === 'Enter' && document.activeElement === document.body) start();
});
/** The arrow keys go from button to button in every panel, like the cross of a gamepad. */
addEventListener('keydown', (e) => {
  const way = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[e.code];
  if (!way || screen === 'play') return;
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
  if (p) { const d = Math.hypot(p.dx, p.dy); if (d > 7) { const k = Math.min(1, d / 30) / d; i.x = p.dx * k; i.y = p.dy * k; } }
  const act = down('hit') || mouse;
  if (!act) fresh = false;
  i.hit = act && !fresh;
  i.place = !fresh && act && (hit('hit') || !acting);
  acting = act;
  i.shoot = down('shoot') && !sim.plan;
  // While something is in hand, the button for eating puts it away on a phone.
  if (sim.plan && (hit('stop') || (held.has('eat') && !before.has('eat')))) { sim.choose(null); sound.play('pick'); } else i.eat = hit('eat');
  i.up = hit('raise');
  if (hit('build')) openShop = true;
  before = held;
  keys.flush(); pad.flush();
  return i;
}
let before = new Set<Act>();
let acting = false;
let openShop = false;

// ---- what can be made ----------------------------------------------------------------------------------
const THINGS: (BuildKind | GearKind)[] = [...BUILD_LIST, ...GEAR_LIST];
const cost = (k: BuildKind | GearKind) => (k in GEAR ? GEAR[k as GearKind] : BUILDS[k as BuildKind]);
function pick(k: BuildKind | GearKind): void {
  if (!k || (k in GEAR && sim.gear[k as GearKind])) return;
  if (!sim.choose(k)) { sound.play('no'); news(T.say.poor); return; }
  fresh = true;
  if (k in GEAR) { stage.events(sim.events.splice(0), sim); sound.play('built'); news(T.things[k][0]); } else sound.play('pick');
  if (screen === 'shop') go();
}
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
  keys.clear(); thumbs.clear(); pad.clear(); mouse = false; before = new Set(); openShop = false;
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); fresh = true; loop.rest(); }
function pause(): void { show('paused'); $('on').focus(); }
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake(); save();
  sim = new Sim({ seed, mode, level });
  stage.reset(sim); loop.reset();
  endIn = 0; tip = 0; tipIn = 1.5; newsIn = 0;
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
  const secs = sim.tick / HZ, through = sim.day - 1, won = sim.phase === 'won';
  $('result').textContent = won ? T.won : sim.me.hp > 0 ? T.fell : sim.me.full > 0 ? T.bitten : T.starved;
  $('story').textContent = T.story(sim.day, sim.kills, clock(secs));
  let line = '';
  if (won) { if (!fastest || secs < fastest) { fastest = secs; line = T.record; } else line = T.fastest(clock(fastest)); }
  if (mode === 'endless') { if (through > nights) { nights = through; line = `${T.record} ${T.best(nights)}`; } else if (nights) line = T.best(nights); }
  $('mark').textContent = line;
  $('done').classList.toggle('won', won);
  save(); show('done'); $('again').focus();
}

// ---- what happened, for the ears and in words ------------------------------------------------------------
function news(text: string, secs = 2.4): void { $('news').textContent = text; newsIn = secs; }
function tell(): void {
  for (const e of sim.events) switch (e.e) {
    case 'swing': break;
    case 'none': sound.play('no'); news(e.n ? T.say.noWood : T.say.noFood); break;
    case 'full': news(T.say.full); break;
    case 'top': sound.play('no'); news(T.topLevel); break;
    case 'poor': sound.play('no'); news(e.what === 'upgrade' ? T.say.poor : sim.plan && !sim.can(BUILDS[sim.plan]) ? T.say.poor : T.say.noRoom); break;
    case 'starve': sound.play('no'); news(T.say.hungry); break;
    case 'night': sound.play('night'); news(T.say.night, 3.5); break;
    case 'day': sound.play('day'); news(T.say.day); break;
    case 'howl': sound.play('howl'); break;
    case 'part': sound.play('part'); news(T.say.part(e.n!), 3); break;
    case 'fix': sound.play('fix'); news(T.say.fix(e.n!), 3); break;
    case 'call': sound.play('call'); news(T.say.call, 4.5); break;
    case 'boss': sound.play('boss'); news(T.say.boss, 4); break;
    case 'won': case 'lost': sound.play(e.e); endIn = 1.3; break;
    default: sound.play(e.e, 'x' in e ? Math.max(0.15, 1 - Math.hypot(e.x - sim.me.x, e.y - sim.me.y) / 600) : 1);
  }
}
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function width(id: string, k: number): void { const w = `${Math.round(Math.max(0, k) * 100)}%`; if (shown[id] !== w) $(id).style.width = shown[id] = w; }
const hand = (key: string, button: 'south' | 'l1' | 'north' | 'west', word: string) => (touch ? `“${word}”` : pad.active ? pad.cap(button) : key);
function hud(dt: number): void {
  const { me, bag } = sim;
  width('hp', me.hp / 100); width('full', me.full / 100);
  $('b-full').classList.toggle('low', me.full < 20);
  put('wood', `${bag.wood}`); put('stone', `${bag.stone}`); put('food', `${bag.food}`);
  const mast = sim.builds.find((b) => b.kind === 'mast');
  put('when', sim.call >= 0 ? T.call(clock(sim.call)) : sim.dark ? T.night(sim.day, clock(sim.left)) : T.day(sim.day, clock(sim.left)));
  put('goal', sim.set.mode === 'endless' ? '' : sim.call >= 0 ? `${T.mast} ${Math.max(0, Math.ceil((mast!.hp / mast!.max) * 100))}%` : sim.parts.some((p) => p.at === 'hand') ? T.bring : T.parts(sim.parts.filter((p) => p.at === 'mast').length));
  document.body.classList.toggle('planning', !!sim.plan);
  document.body.classList.toggle('archer', sim.gear.bow);
  const w = sim.plan ? undefined : sim.facing(), more = !!w && w.level < TOP;
  document.body.classList.toggle('raising', more);
  $('b-raise').classList.toggle('dear', more && !sim.can(upgrade(w!.kind as BuildKind, w!.level)));
  stage.hint = touch ? '↑' : pad.active ? pad.cap('west') : 'F';
  put('l-hit', sim.plan ? T.put : ''); put('l-eat', sim.plan ? '✕' : '');
  put('p-what', sim.plan ? T.things[sim.plan][0] : '');
  if ((newsIn -= dt) <= 0) $('news').textContent = '';
  if (sim.plan) $('tip').hidden = true;
  if ((tipIn -= dt) <= 0) {
    const more = tip < T.tips.length && !(tip === 1 && sim.set.mode === 'endless');
    $('tip').hidden = !more || !!sim.plan;
    if (more) $('tip').textContent = T.tips[tip].replace('{hit}', touch ? `“${T.chop}”` : pad.active ? pad.cap('south') : T.space).replace('{eat}', hand('E', 'l1', T.eat)).replace('{build}', hand('B', 'north', T.build)).replace('{raise}', hand('F', 'west', T.raise));
    tip++;
    tipIn = more ? 7 : tip > T.tips.length ? 1e9 : 0;
  }
}

function frame(dt: number): void {
  pad.read();
  if (pad.active && pad.pressed('menu')) { if (screen === 'play') return pause(); if (screen === 'paused') return go(); }
  if (screen === 'shop' && pad.active && pad.pressed('north')) return go();
  menu.read(dt);
  if (screen !== 'play') return;
  loop.steps(dt, () => {
    if (sim.phase !== 'play') return;
    stage.remember(sim);
    sim.step(read());
    stage.events(sim.events, sim);
    tell();
  });
  if (endIn > 0 && (endIn -= dt) <= 0) return finish();
  hud(dt);
  stage.draw(sim, sim.phase === 'play' ? loop.between : 1, dt);
  if (openShop && sim.phase === 'play') { openShop = false; sim.choose(null); sound.play('pick'); shop(); }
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
  $('things').replaceChildren(...THINGS.map((k, n) => {
    const b = document.createElement('button');
    b.dataset.kind = k;
    const text = (tag: string, cls: string, s: string) => { const e = document.createElement(tag); e.className = cls; e.textContent = s; return e; };
    const c = document.createElement('span'); c.className = 'cost';
    for (const g of ['wood', 'stone'] as const) if (cost(k)[g]) c.append(icon(A.good(g)), text('i', '', `${cost(k)[g]}`));
    const words = document.createElement('span'); words.className = 'what'; words.append(text('b', '', T.things[k][0]), text('small', '', T.things[k][1]));
    const pic = document.createElement('span'); pic.className = 'pic'; pic.append(icon(k in GEAR ? A.gear(k as GearKind) : A.house(k as BuildKind, 1)));
    b.append(pic, words, c, text('span', 'has', T.owned), ...(n < 10 ? [text('kbd', 'pc', `${(n + 1) % 10}`)] : []));
    b.addEventListener('click', () => { sound.wake(); pick(k); });
    return b;
  }));
  const click = (el: Element, fn: () => void) => el.addEventListener('click', () => { sound.wake(); sound.play('pick'); fn(); });
  [...$('modes').children].forEach((b, n) => click(b, () => { mode = n ? 'endless' : 'rescue'; settings(); }));
  [...$('levels').children].forEach((b, n) => click(b, () => { level = n; settings(); }));
  for (const id of ['start', 'again', 'anew']) $(id).addEventListener('click', () => start());
  for (const id of ['on', 'shut']) $(id).addEventListener('click', go);
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => show('title'));
  $('pause').addEventListener('click', () => { if (screen === 'play') pause(); });
  setTouch(touch);
  addEventListener('resize', () => { stage.fit(); if (screen !== 'play' && screen !== 'title') stage.draw(sim, 1, 0); });
  addEventListener('blur', () => { if (screen === 'play' && !touch) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') pause(); });
  // For the tests, which look at the state and cannot wait for a whole round.
  Object.assign(globalThis, { island: { get sim() { return sim; }, get screen() { return screen; }, get stage() { return stage; }, frame, start, hold() { loop.stop(); } } });
  show('title');
  loop.start();
});
