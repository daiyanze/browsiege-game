// The page around the shooter: picking a hero, the keys, the thumbs and the end.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:run';
import '../../../shared/content/saving';
import { Loop, Thumbs, keep, kept } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { gameSettings } from '../../../shared/content/settings';
import { lines } from './guide';
import { Drops, Pay, onScreen } from '../../../shared/content/pay';
import { HEROES, HZ, type HeroId, type Level } from './data';
import { Stage, figures, load } from './render';
import { Sim, idle, type Ev, type Input } from './sim';
import { music } from './music';
import { heard, sound } from './sound';
import { T, TIPS_AT, forPad, name } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { WIDE, online, type Opts } from './online';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const stage = new Stage($<HTMLCanvasElement>('stage'));
const pay = new Pay(), drops = new Drops($('stage'), () => { const p = mine(); return place(p.x, p.y - 110); });
const place = (x: number, y: number) => onScreen($<HTMLCanvasElement>('stage'), stage.eye, x, y);
const LEVELS: Level[] = ['easy', 'normal'];
let hero: HeroId = 'badger';
let level: Level = 'normal';
let sim: Sim;
let endIn = 0;
let tip = 0;
/** Friends at this table, when a lobby is around the page, and the run with them. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: () => { away(); shell.show('title'); } });
let live: Live<Sim, Input> | null = null;
let ME = 0;
const mine = () => sim.all[ME];
const last = kept('run');
if (HEROES.includes(last.hero as HeroId)) hero = last.hero as HeroId;
if (LEVELS.includes(last.level as Level)) level = last.level as Level;

// ---- keys and thumbs -------------------------------------------------------------------------------
type Way = 'left' | 'right' | 'up' | 'down';
type Button = 'fire' | 'jump' | 'bomb' | 'enter';
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake());
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
const io = inputs<Way | Button | 'hold', Button | 'hold'>({
  id: 'run', lines: () => lines,
  keys: { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'fire', KeyK: 'bomb', KeyE: 'enter', ShiftLeft: 'hold', ShiftRight: 'hold' },
  pad: { r2: 'fire', west: 'fire', south: 'jump', east: 'bomb', north: 'enter', l2: 'hold', l1: 'hold' },
  used: () => { if (touch) setTouch(false); },
  change: () => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    if (tip) put('help', helpful(tip - 1));
  },
  settings: gameSettings('run', [sound], () => { sound.wake(); sound.play('pick'); }), party,
  around: {
    screens: { title: $('title'), paused: $('pause'), done: $('done') },
    alone: () => !live,
    change(now) {
      document.body.classList.toggle('playing', now === 'play');
      thumbs.clear();
      if (now === 'play') loop.rest();
    },
    begin: () => { if (shell.now === 'done' && !party && sim.s.phase !== 'won') again(); else start(); },
  },
});
const { keys, pad, guide, shell } = io;
stage.keyed = (line) => io.named(pad.active ? forPad(line) : line);
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  document.body.classList.toggle('touch', on);
  fit();
}
function fit(): void {
  stage.fit();
  if (sim && !live) sim.s.view = stage.view;
}
/** A phone held upright shows too little of what comes. */
const upright = () => touch && innerHeight > innerWidth;
// On the body and not on the window: Safari on a phone sends no touches into a framed page that only listens on its window.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
/** Which ways a stick means. */
function ways(dx: number, dy: number): { x: number; y: number } {
  const a = Math.atan2(Math.abs(dy), Math.abs(dx)) * (180 / Math.PI);
  // Crouching by accident in the middle of a run is worse than having to pull straighter.
  return { x: a < 68 ? Math.sign(dx) : 0, y: (dy < 0 ? a > 24 : a > 48) ? Math.sign(dy) : 0 };
}
function readPad(): Input {
  const i: Input = { ...idle(), fire: pad.down('fire'), jump: pad.down('jump'), bomb: pad.down('bomb'), enter: pad.down('enter'), hold: pad.down('hold') };
  const [x, y] = [pad.left.x + pad.pull('right') - pad.pull('left'), pad.left.y + pad.pull('down') - pad.pull('up')];
  if (hyp(x, y) > 0.3) Object.assign(i, ways(x, y));
  pad.flush();
  return i;
}
function readThumbs(): Input {
  const now = thumbs.take();
  const i: Input = { ...idle(), fire: now.has('fire'), jump: now.has('jump'), bomb: now.has('bomb'), enter: now.has('enter') };
  const s = thumbs.pulled;
  const far = s ? hyp(s.dx, s.dy) : 0;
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
function start(): void {
  sound.wake();
  keep('run', { hero, level });
  away();
  if (party) return party.ready(hero, { level });
  stage.fit();
  sim = new Sim((Math.random() * 2 ** 31) | 0, hero, level, stage.view);
  pay.begin(level);
  fresh();
}
/** The run with friends is over for this device. */
function away(): void { live = null; party?.done(); ME = stage.me = stage.wide = 0; stage.names.clear(); }
/** What happened since the last picture, on whichever device runs the rules. */
let news: Ev[] = [];
/** A run with friends begins on every device at once. */
function together(deal: Deal<HeroId, Opts>): void {
  news = [];
  live = party!.playLive(online, () => (shell.now === 'play' ? read() : idle()), (events) => news.push(...events));
  ({ sim, mine: ME } = live);
  stage.me = ME;
  // Everybody sees the same stretch, however wide the window is.
  stage.wide = WIDE;
  stage.fit();
  stage.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  pay.begin(deal.opts.level);
  fresh();
}
function fresh(): void {
  drops.clear();
  stage.reset(sim);
  loop.reset();
  endIn = 0;
  tip = 0;
  $('help').hidden = true;
  stage.say(T.place, 2);
  shell.show('play');
}
function again(): void {
  sound.wake();
  sim.again();
  stage.reset(sim);
  loop.reset();
  endIn = 0;
  shell.show('play');
}
function choose(h: HeroId): void {
  hero = h;
  for (const b of $('heroes').children) (b as HTMLElement).setAttribute('aria-pressed', String((b as HTMLElement).dataset.hero === h));
  $('about').textContent = T.heroes[h].join(T.colon);
}
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  scored({ g: 'run', r: sim.s.phase === 'won' ? 'won' : 'lost', u: 'points', n: [sim.s.score], m: sim.s.level, s: sim.s.tick / HZ, h: hero });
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
  const anew = won || !!party;
  $('again').hidden = anew;
  $('new').className = anew ? 'big' : 'plain';
  guide.close();
  shell.show('done');
}

// ---- words -----------------------------------------------------------------------------------------------
/** Fills a line of keys, `[A]` as a key, `{south}` as a button and the rest as it is. */
function keyLine(el: HTMLElement, list: [string, string][]): void {
  el.replaceChildren(...list.map(([k, what]) => {
    const one = document.createElement('span');
    for (const bit of k.split(/(\[.+?\]|\{.+?\})/)) if (/^[[{]/.test(bit)) { const b = document.createElement('kbd'); if (bit[0] === '{') b.dataset.cap = bit.slice(1, -1); else b.dataset.key = bit.slice(1, -1); one.append(b); } else one.append(bit);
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
  io.caps();
  $('thumbs').replaceChildren(...T.moreThumbs.map((w) => { const one = document.createElement('span'); one.textContent = w; return one; }));
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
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
  const p = mine();
  put('n-bomb', `${p.bombs}`);
  const car = p.car ? T.leave : sim.nearCar(p) ? T.enter : '';
  if (car) put('b-enter', car);
  $('b-enter').classList.toggle('off', !car);
}
const helpful = (n: number): string => { const [keyed, thumbed] = T.tips[n]; return touch ? thumbed : io.named(pad.active ? forPad(keyed) : keyed); };
let out = false;
function tips(): void {
  const { x, lost } = mine();
  if (lost || out) { out = !!lost; $('help').hidden = !out; if (out) put('help', T.friendsGo); return; }
  while (tip < TIPS_AT.length && x >= TIPS_AT[tip]) { put('help', helpful(tip)); $('help').hidden = false; tip++; }
  if (tip === TIPS_AT.length && x > TIPS_AT[tip - 1] + 1100) $('help').hidden = true;
}

function turn(dt: number): void {
  music.page('game');
  io.look(dt);
  if (upright()) return;
  let between = loop.between;
  // With friends the run goes on while one looks at the pause page.
  if (shell.now === 'play' || (live && !party!.alone && shell.now === 'paused')) {
    // The end goes by slowly.
    loop.steps(!live && sim.s.phase === 'won' && sim.s.left > 3 ? dt * 0.4 : dt, () => {
      stage.remember(sim);
      if (live) return live.step();
      sim.step(read());
      happened();
    });
    if (live) { between = live.see(loop.between); sim.events = news.splice(0); happened(); }
    else between = loop.between;
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    tips();
    if (touch) around();
  } else if (shell.now !== 'done') return;
  stage.draw(sim, shell.now === 'done' ? 1 : between, dt);
}
function happened(): void {
  stage.events(sim.events);
  tell();
  drops.owed += pay.made(value.made(sim.s, mine()));
  for (const e of sim.events) if (e.e === 'dead') drops.fall(place(e.x, e.y));
}
const loop = new Loop(turn, HZ);

// ---- the start ------------------------------------------------------------------------------------------------
void load().then(() => {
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
  $('on').addEventListener('click', () => shell.resume());
  $('hold').addEventListener('click', () => shell.pause());
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { away(); stage.fit(); shell.show('title'); });
  setTouch(touch);
  addEventListener('resize', fit);
  // For the tests, which look at the state and cannot wait for a whole round, and for games/run/tools/film.mjs.
  Object.assign(globalThis, { run: { guide, get sim() { return sim; }, get mode() { return shell.now; }, get live() { return live; }, get mine() { return ME; }, party, set sim(v: Sim) { sim = v; }, turn, start, byHand(d: typeof driver) { loop.stop(); driver = d; } } });
  shell.show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'run', samples, mod, party, loop, sound: io.settings, keys: ['run', 'run-keys', 'run-settings'], set: () => ({ run: { hero, level } }), // The line of buttons is full on a small phone: in the corner it takes no room.
    put: (b) => { b.style.cssText = 'position:absolute;top:calc(8px + env(safe-area-inset-top));left:calc(8px + env(safe-area-inset-left))'; $('title').append(b); } });
  guideButtons(io, '#on');
  fitted('title');
  loop.start();
});
