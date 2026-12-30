// The page around the shooter: picking a hero, the keys, the thumbs and the end.
import { Keys, Loop, Menu, Pad, Thumbs, keep, kept } from '../../../shared/engine';
import { Drops, Pay, onScreen } from '../../../shared/content/pay';
import { HEROES, HZ, type HeroId, type Level } from './data';
import { Stage, figures, load } from './render';
import { Sim, idle, type Input } from './sim';
import { heard, sound } from './sound';
import { T, TIPS_AT, cap, caps, forPad, name, readCaps } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const stage = new Stage($<HTMLCanvasElement>('stage'));
const pay = new Pay(), drops = new Drops($('stage'), () => { const { p } = sim.s; return place(p.x, p.y - 110); });
const place = (x: number, y: number) => onScreen($<HTMLCanvasElement>('stage'), stage.eye, x, y);
const LEVELS: Level[] = ['easy', 'normal'];
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let hero: HeroId = 'badger';
let level: Level = 'normal';
let sim: Sim;
let endIn = 0;
let tip = 0;
const last = kept('run');
if (HEROES.includes(last.hero as HeroId)) hero = last.hero as HeroId;
if (LEVELS.includes(last.level as Level)) level = last.level as Level;

// ---- keys and thumbs -------------------------------------------------------------------------------
type Way = 'left' | 'right' | 'up' | 'down';
type Button = 'fire' | 'jump' | 'bomb' | 'enter';
const keys = new Keys<Way | Button | 'hold'>(
  { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'fire', KeyK: 'bomb', KeyE: 'enter', ShiftLeft: 'hold', ShiftRight: 'hold' },
  () => mode === 'play',
  () => { if (touch) setTouch(false); },
);
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake());
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
const pad = new Pad<Button | 'hold'>({ r2: 'fire', west: 'fire', south: 'jump', east: 'bomb', north: 'enter', l2: 'hold', l1: 'hold' }, () => mode === 'play', (lost) => {
  if (pad.active) { sound.wake(); if (touch) setTouch(false); }
  document.body.classList.toggle('gamepad', pad.active);
  pad.caps();
  if (tip) put('help', helpful(tip - 1));
  if (lost && mode === 'play') pause();
});
stage.keyed = (line) => (pad.active ? pad.fill(forPad(line)) : caps(line));
const menu = new Menu(pad, () => (mode === 'play' ? null : $(mode)), () => { if (mode === 'pause') go(); else if (mode === 'done') show('title'); });
/** What the buttons of a gamepad mean outside of the fight. */
function command(dt: number): void {
  pad.read();
  if (pad.pressed('menu')) { if (mode === 'play') pause(); else if (mode === 'pause') go(); else if (mode === 'done' && sim.s.phase !== 'won') again(); else start(); }
  else if (pad.pressed('view')) mute();
  else menu.read(dt);
}
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  document.body.classList.toggle('touch', on);
  fit();
}
function fit(): void {
  stage.fit();
  if (sim) sim.s.view = stage.view;
}
/** A phone held upright shows too little of what comes. */
const upright = () => touch && innerHeight > innerWidth;
// On the body and not on the window: Safari on a phone sends no touches into a framed page that only listens on its window.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') go(); return; }
  if (e.code === 'KeyM') mute();
});
/** Which ways a stick means. */
function ways(dx: number, dy: number): { x: number; y: number } {
  const a = Math.atan2(Math.abs(dy), Math.abs(dx)) * (180 / Math.PI);
  // Crouching by accident in the middle of a run is worse than having to pull straighter.
  return { x: a < 68 ? Math.sign(dx) : 0, y: (dy < 0 ? a > 24 : a > 48) ? Math.sign(dy) : 0 };
}
function readPad(): Input {
  const i: Input = { ...idle(), fire: pad.down('fire'), jump: pad.down('jump'), bomb: pad.down('bomb'), enter: pad.down('enter'), hold: pad.down('hold') };
  const [x, y] = [pad.left.x + pad.pull('right') - pad.pull('left'), pad.left.y + pad.pull('down') - pad.pull('up')];
  if (Math.hypot(x, y) > 0.3) Object.assign(i, ways(x, y));
  pad.flush();
  return i;
}
function readThumbs(): Input {
  const now = thumbs.take();
  const i: Input = { ...idle(), fire: now.has('fire'), jump: now.has('jump'), bomb: now.has('bomb'), enter: now.has('enter') };
  const s = thumbs.pulled;
  const far = s ? Math.hypot(s.dx, s.dy) : 0;
  if (!s || far < 11) return i;
  Object.assign(i, ways(s.dx, s.dy));
  // A light push only aims.
  i.hold = far < 25;
  return i;
}
/** Plays instead of the keys, for the film on the website. */
let driver: ((sim: Sim) => Input) | null = null;
function read(): Input {
  if (driver) return driver(sim);
  if (touch) return readThumbs();
  if (pad.active) return readPad();
  const i: Input = { x: keys.axis('left', 'right'), y: +keys.down('down') - +keys.down('up'), fire: keys.down('fire'), jump: keys.down('jump'), bomb: keys.down('bomb'), enter: keys.down('enter'), hold: keys.down('hold') };
  keys.flush();
  return i;
}

// ---- screens -------------------------------------------------------------------------------------------
function show(next: typeof mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  keys.clear();
  pad.clear();
  thumbs.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); loop.rest(); }
function pause(): void { show('pause'); $('on').focus(); }
function start(): void {
  sound.wake();
  keep('run', { hero, level });
  stage.fit();
  sim = new Sim((Math.random() * 2 ** 31) | 0, hero, level, stage.view);
  pay.begin(level);
  drops.clear();
  stage.reset(sim);
  loop.reset();
  endIn = 0;
  tip = 0;
  $('help').hidden = true;
  stage.say(T.place, 2);
  go();
}
function again(): void {
  sound.wake();
  sim.again();
  stage.reset(sim);
  loop.reset();
  endIn = 0;
  go();
}
function choose(h: HeroId): void {
  hero = h;
  for (const b of $('heroes').children) (b as HTMLElement).setAttribute('aria-pressed', String((b as HTMLElement).dataset.hero === h));
  $('about').textContent = T.heroes[h].join(T.colon);
}
function finish(): void {
  scored({ g: 'run', r: sim.s.phase === 'won' ? 'won' : 'lost', u: 'points', n: [sim.s.score], m: level, s: sim.s.tick / HZ, h: hero });
  const s = sim.s;
  const won = s.phase === 'won';
  const secs = Math.round(s.tick / HZ);
  $('done').dataset.end = won ? 'won' : 'over';
  $('result').textContent = won ? T.won : T.over;
  $('score').textContent = T.score(s.score);
  pay.prize(value.prize(s));
  pay.show($('score'));
  $('facts').replaceChildren(...[
    [T.time, T.took(Math.floor(secs / 60), secs % 60)], [T.beaten, T.foes(s.kills)], [T.fell, T.times(s.falls)], [T.rescued, s.saved.length ? s.saved.map((w) => T.friends[w as 'panda']).join(T.comma) : T.nobody],
  ].flatMap(([a, b]) => { const t = document.createElement('dt'); const d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  $('again').hidden = won;
  $('new').className = won ? 'big' : 'plain';
  show('done');
  $(won ? 'new' : 'again').focus();
}

// ---- words -----------------------------------------------------------------------------------------------
function mute(off = !sound.muted): void { sound.muted = off; $('sound').textContent = off ? T.soundOn : T.soundOff; }
/** Fills a line of keys, `[A]` as a key, `{south}` as a button and the rest as it is. */
function keyLine(el: HTMLElement, list: [string, string][]): void {
  el.replaceChildren(...list.map(([k, what]) => {
    const one = document.createElement('span');
    for (const bit of k.split(/(\[.+?\]|\{.+?\})/)) if (/^[[{]/.test(bit)) { const b = document.createElement('kbd'); if (bit[0] === '{') b.dataset.cap = bit.slice(1, -1); else b.textContent = cap(bit.slice(1, -1)); one.append(b); } else one.append(bit);
    one.append(` ${what}`);
    return one;
  }));
}
/** Puts the words of this language into the page. */
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'intro'];
  $('name').textContent = name;
  $('hold').setAttribute('aria-label', T.paused);
  keyLine($('keys'), T.keys);
  keyLine($('more'), [...T.keys, ...T.more]);
  const buttons = (list: [string, string][]) => list.map(([k, what]): [string, string] => [forPad(k), what]);
  keyLine($('buttons'), buttons(T.keys));
  keyLine($('more-buttons'), buttons([...T.keys, ...T.more]));
  pad.caps();
  $('thumbs').replaceChildren(...T.moreThumbs.map((w) => { const one = document.createElement('span'); one.textContent = w; return one; }));
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
  mute(sound.muted);
}

// ---- what happened, for the ears --------------------------------------------------------------------------
function tell(): void {
  for (const e of sim.events) {
    if (e.e === 'shot') sound.play(e.gun === 'beam' ? 'beam' : e.gun);
    else if (heard(e.e)) sound.play(e.e, e.e === 'land' ? 0.5 : 1);
    if (e.e === 'won') endIn = 3.4;
    if (e.e === 'over') endIn = 0.6;
  }
}
/** What a phone shows on its buttons, and the tips. */
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function around(): void {
  const s = sim.s;
  put('n-bomb', `${s.p.bombs}`);
  const car = s.p.car ? T.leave : sim.nearCar() ? T.enter : '';
  if (car) put('b-enter', car);
  $('b-enter').classList.toggle('off', !car);
}
const helpful = (n: number): string => { const [keyed, thumbed] = T.tips[n]; return touch ? thumbed : pad.active ? pad.fill(forPad(keyed)) : caps(keyed); };
function tips(): void {
  const x = sim.s.p.x;
  while (tip < TIPS_AT.length && x >= TIPS_AT[tip]) { put('help', helpful(tip)); $('help').hidden = false; tip++; }
  if (tip === TIPS_AT.length && x > TIPS_AT[tip - 1] + 1100) $('help').hidden = true;
}

function turn(dt: number): void {
  command(dt);
  if (upright()) return;
  if (mode === 'play') {
    // The end goes by slowly.
    loop.steps(sim.s.phase === 'won' && sim.s.left > 3 ? dt * 0.4 : dt, () => {
      stage.remember(sim);
      sim.step(read());
      stage.events(sim.events);
      tell();
      drops.owed += pay.made(value.made(sim.s));
      for (const e of sim.events) if (e.e === 'dead') drops.fall(place(e.x, e.y));
    });
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    tips();
    if (touch) around();
  } else if (mode !== 'done') return;
  stage.draw(sim, mode === 'done' ? 1 : loop.between, dt);
}
const loop = new Loop(turn, HZ);

// ---- the start ------------------------------------------------------------------------------------------------
void Promise.all([load(), readCaps()]).then(() => {
  say();
  $('heroes').replaceChildren(...HEROES.map((h) => {
    const b = document.createElement('button');
    b.dataset.hero = h;
    const i = figures.picture(h).cloneNode() as HTMLImageElement;
    i.alt = '';
    const n = document.createElement('b');
    n.textContent = T.heroes[h][0];
    b.append(i, n);
    b.addEventListener('click', () => { sound.wake(); sound.play('pick'); choose(h); });
    b.addEventListener('dblclick', start);
    return b;
  }));
  choose(hero);
  const levels = [...$('levels').children] as HTMLElement[];
  const pick = (n: number) => { level = LEVELS[n]; levels.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); };
  levels.forEach((b, i) => b.addEventListener('click', () => { sound.wake(); sound.play('pick'); pick(i); }));
  pick(LEVELS.indexOf(level));
  $('start').addEventListener('click', start);
  $('new').addEventListener('click', start);
  $('again').addEventListener('click', again);
  $('on').addEventListener('click', go);
  $('hold').addEventListener('click', pause);
  $('sound').addEventListener('click', () => { sound.wake(); mute(); });
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => show('title'));
  setTouch(touch);
  addEventListener('resize', fit);
  addEventListener('blur', () => { if (mode === 'play' && !touch) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
  // For the tests, which look at the state and cannot wait for a whole round, and for games/run/tools/film.mjs.
  Object.assign(globalThis, { run: { get sim() { return sim; }, get mode() { return mode; }, set sim(v: Sim) { sim = v; }, turn, start, byHand(d: typeof driver) { loop.stop(); driver = d; } } });
  show('title');
  loop.start();
});
