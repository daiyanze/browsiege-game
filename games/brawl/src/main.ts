// The page around the brawl: picking a hero, the clock, the keys and the end.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { beside, mods, ruled } from '../../../shared/mods';
import samples from 'mods:brawl';
import '../../../shared/content/saving';
import { Keys, Loop, Menu, Pad, Thumbs, keep, kept } from '../../../shared/engine';
import { Drops, EFFORTS, Pay, onScreen } from '../../../shared/content/pay';
import { FLOOR, HEROES, HZ, STATS, type HeroId } from './data';
import { Stage, figures } from './render';
import PICTURES from 'virtual:fighters';
import { Sim, idle, type Input } from './sim';
import { sound } from './sound';
import { LANG, T } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { LEVELS, online, type Opts } from './online';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
/** Which of the twelve the player is: the first one, but for a round with friends. */
let me = 0;
const stage = new Stage($<HTMLCanvasElement>('stage'));
const pay = new Pay(), drops = new Drops($('stage'), () => { const f = sim.s.fighters[me]; return f.out ? null : place(f.x, f.y - 70); });
const place = (x: number, y: number) => onScreen($<HTMLCanvasElement>('stage'), stage.eye, x, y);
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let hero: HeroId = 'badger';
let level = 1;
let sim: Sim;
let endIn = 0;
let tip = 0;
let tipIn = 0;
/** Friends at this table, when a lobby is around the page, and the round with them. */
const party = Party.here<HeroId, Opts>({ game: online, sides: () => 6, begin: together, back: () => show('title') });
let live: Live<Sim, Input> | null = null;
const last = kept('brawl');
if (HEROES.includes(last.hero as HeroId)) hero = last.hero as HeroId;
if (LEVELS[last.level as number]) level = last.level as number;

// ---- keys ----------------------------------------------------------------------------------------
type Way = 'left' | 'right' | 'up' | 'down';
type Button = 'jump' | 'hit' | 'trick' | 'guard';
const keys = new Keys<Way | Button>(
  { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'hit', KeyK: 'trick', KeyL: 'guard' },
  () => mode === 'play',
  () => { if (touch) setTouch(false); },
);
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake());
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
const pad = new Pad<Button>(
  { south: 'jump', west: 'hit', east: 'trick', north: 'trick', l1: 'guard', r1: 'guard', l2: 'guard', r2: 'guard' },
  () => mode === 'play',
  (lost) => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    pad.caps();
    if (mode === 'play') tipIn = 0;
    if (lost && mode === 'play') pause();
  },
);
const menu = new Menu(pad, () => party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (party?.back()) return; if (mode === 'pause') go(); else if (mode === 'done') show('title'); });
/** What the buttons mean outside of the fight. */
function command(dt: number): void {
  pad.read();
  if (pad.pressed('menu')) { if (mode === 'play') pause(); else if (mode === 'pause') go(); else if (!party?.sheet) start(); }
  else if (pad.pressed('view')) sound.muted = !sound.muted;
  else menu.read(dt);
}
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  stage.fit();
  document.body.classList.toggle('touch', on);
}
// On the body and not on the window: Safari on a phone sends no touches at all into a frame where only the window listens.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') go(); return; }
  // By what is printed on it, because it is somewhere else on a French keyboard.
  if (e.key.toLowerCase() === 'm') sound.muted = !sound.muted;
});
/** Whether the player is off the page with both jumps gone, and getting back is still to be had. */
const canRescue = () => { const f = sim.s.fighters[me]; return (f.x < FLOOR.x || f.x > FLOOR.x + FLOOR.w || f.y > FLOOR.y) && f.on < 0 && f.jumps >= 2 && !f.rescued && !f.out; };
let rescuing = false;
const pressed = (on: (b: Button) => boolean) => ({ jump: on('jump'), hit: on('hit'), trick: on('trick'), guard: on('guard') });
function readThumbs(): Input {
  const now = thumbs.take();
  const i: Input = { ...idle(), ...pressed((b) => now.has(b)) };
  const s = thumbs.pulled;
  if (s) {
    const { dx, dy } = s;
    if (Math.abs(dx) > 11 && Math.abs(dx) > Math.abs(dy) * 0.45) i.x = Math.sign(dx);
    if (dy < -20 && -dy > Math.abs(dx) * 0.75) i.y = 1;
    // Dropping through a platform by accident is worse than having to pull harder.
    if (dy > 24 && dy > Math.abs(dx) * 1.1) i.y = -1;
  }
  return wayBack(i);
}
/** With thumbs and on a gamepad a third press is the way back, but only off the page, so that nobody has to press two things while falling. */
function wayBack(i: Input): Input {
  if (!i.jump) rescuing = false;
  else if (!sim.s.fighters[me].was.jump && canRescue()) rescuing = true;
  return rescuing ? { ...i, jump: true, y: 1, trick: true } : i;
}
function readPad(): Input {
  const i: Input = { ...idle(), ...pressed((b) => pad.down(b)) };
  const x = pad.left.x + pad.pull('right') - pad.pull('left');
  const y = pad.left.y + pad.pull('down') - pad.pull('up');
  if (Math.abs(x) > 0.3 && Math.abs(x) > Math.abs(y) * 0.45) i.x = Math.sign(x);
  if (y < -0.5) i.y = 1;
  if (y > 0.6 && y > Math.abs(x)) i.y = -1;
  pad.flush();
  keys.flush();
  return wayBack(i);
}
function read(): Input {
  if (touch) return readThumbs();
  if (pad.active) return readPad();
  const i: Input = { x: keys.axis('left', 'right'), y: +keys.down('up') - +keys.down('down'), ...pressed((b) => keys.down(b)) };
  keys.flush();
  return i;
}

// ---- words ---------------------------------------------------------------------------------------
/** What is printed on the keys that walk. The browser only tells on pages with https, and not every one does. */
let caps: Record<string, string> = LANG === 'fr' ? { W: 'Z', A: 'Q' } : {};
const plain = (s: string) => s.replace(/\[(.+?)\]/g, (_, k: string) => caps[k] ?? k);
/** Puts the words of this language into the page, with the keys as keys. */
function say(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) {
    el.replaceChildren(...(T[el.dataset.t as 'title']).split(/(\[.+?\]|\{.+?\})/).map((s) => {
      if (s[0] !== '[' && s[0] !== '{') return s;
      const k = document.createElement('kbd');
      if (s[0] === '{') k.dataset.cap = s.slice(1, -1);
      else k.textContent = plain(s);
      return k;
    }));
  }
  pad.caps();
  $('hold').setAttribute('aria-label', T.paused);
}
async function readCaps(): Promise<void> {
  const map = await (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap();
  const found = map ? ['W', 'A', 'S', 'D'].map((k) => [k, (map.get(`Key${k}`) ?? '').toUpperCase()]) : [];
  if (found.length && found.every(([, c]) => /^[A-Z]$/.test(c))) { caps = Object.fromEntries(found); say(); }
}
/** Makes a word fit its round button. */
function fit(el: HTMLElement, most: number): void {
  const longest = Math.max(...el.textContent!.split(/[ -]/).map((w) => { ruler.font = `900 100px ${getComputedStyle(el).fontFamily}`; return ruler.measureText(w).width / 100; }));
  el.style.fontSize = `${Math.min(most, (el.clientWidth * 0.86) / longest).toFixed(1)}px`;
}
const ruler = document.createElement('canvas').getContext('2d')!;

// ---- screens -------------------------------------------------------------------------------------
function show(next: typeof mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  $('help').hidden = next !== 'play';
  document.body.classList.toggle('playing', next === 'play');
  keys.clear();
  pad.clear();
  thumbs.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); loop.rest(); }
function pause(): void { show('pause'); $('on').focus(); }
function start(): void {
  sound.wake();
  keep('brawl', { hero, level });
  if (party) return party.ready(hero, { level, versus: false });
  sim = new Sim((Math.random() * 2 ** 31) | 0, [me], { [me]: hero }, LEVELS[level][0], LEVELS[level][1]);
  pay.begin(EFFORTS[level]);
  fresh();
}
/** A round with friends begins on every device at once. */
function together(deal: Deal<HeroId, Opts>): void {
  live = party!.playLive(online, () => (mode === 'play' ? read() : idle()), (events) => { sim.events = events; happened(); });
  ({ sim, mine: me } = live);
  stage.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  pay.begin(EFFORTS[online.opts(deal.opts).level]);
  fresh();
}
function fresh(): void {
  drops.clear();
  stage.reset(sim.s.fighters[me].x);
  loop.reset();
  endIn = 0;
  tip = 0;
  tipIn = 9;
  $('tip').textContent = touch ? T.firstTouch : pad.active ? pad.fill(T.firstPad) : plain(T.first);
  // Four Chinese characters go on two lines.
  const trick = T.heroes[hero][1];
  $('b-trick').textContent = trick;
  $('b-trick').classList.toggle('long', LANG === 'zh' && trick.length > 2);
  go();
  if (LANG !== 'zh') { fit($('b-trick'), 19); fit($('b-hit'), 27); fit($('b-guard'), 19); }
}
function choose(h: HeroId): void {
  hero = h;
  for (const b of $('heroes').children) (b as HTMLElement).setAttribute('aria-pressed', String((b as HTMLElement).dataset.hero === h));
  const st = STATS[h];
  [$('name').textContent, $('trick').textContent, $('about').textContent] = T.heroes[h];
  $('more').textContent = T.more(st.size, st.rescue, st.cd);
}
function finish(): void {
  live = null;
  party?.done();
  const { team } = sim.s.fighters[me], won = sim.s.winner === team;
  scored({ g: 'brawl', r: won ? 'won' : sim.s.winner < 0 ? 'draw' : 'lost', u: 'score', n: [sim.s.lives[team], sim.s.lives[1 - team]], s: sim.s.tick / HZ, h: hero });
  const w = sim.s.winner;
  $('done').dataset.end = won ? 'won' : w < 0 ? 'draw' : 'lost';
  $('result').textContent = w === 0 ? T.won : w === 1 ? T.lost : T.draw;
  $('score').textContent = T.score(sim.s.lives[0], sim.s.lives[1]);
  $('table').replaceChildren(...[0, 1].map((team) => {
    const t = document.createElement('table');
    const row = (cells: string[], tag: 'th' | 'td', mine = false) => { const r = t.insertRow(); if (mine) r.className = 'mine'; for (const c of cells) { const d = document.createElement(tag); d.textContent = c; r.append(d); } };
    t.className = team ? 'orange' : 'blue';
    row(T.stats, 'th');
    for (const f of sim.s.fighters.filter((q) => q.team === team).sort((a, b) => b.kos - a.kos || b.dealt - a.dealt)) row([f.id === me ? T.me(T.heroes[f.hero][0]) : stage.names.get(f.id) ?? T.heroes[f.hero][0], `${f.kos}`, `${f.falls}`, `${Math.round(f.dealt)}`], 'td', f.id === me);
    return t;
  }));
  sound.play(won ? 'won' : 'lost');
  pay.prize(value.prize(sim.s, me));
  pay.show($('score'));
  show('done');
  $('again').focus();
}

// ---- sounds and words for what happened --------------------------------------------------------------
function tell(): void {
  for (const e of sim.events) {
    const mine = ('id' in e && e.id === me) || ('by' in e && e.by === me) ? 1 : 0.35;
    if (e.e === 'hit') sound.play(e.force > 900 ? 'heavy' : 'light', mine);
    else if (e.e === 'boom') sound.play(e.what === 'cry' ? 'cry' : 'boom', 0.6);
    else if (e.e === 'count') { stage.say(e.n ? `${e.n}` : T.go, e.n ? 0.8 : 0.9); sound.play(e.n ? 'count' : 'go'); }
    else if (e.e === 'extra') { stage.say(T.extra, 2.5, false); sound.play('go'); }
    else if (e.e === 'over') endIn = 1.4;
    else if (e.e === 'ko') sound.play('ko', Math.max(0.6, mine));
    else if (e.e === 'jump' || e.e === 'swing' || e.e === 'trick' || e.e === 'rescue' || e.e === 'block' || e.e === 'broken' || e.e === 'back' || e.e === 'dodge' || e.e === 'charged') { if (mine === 1 || e.e === 'trick' || e.e === 'broken') sound.play(e.e, mine); }
  }
}

/** What a phone shows around the picture instead of the bars on it. */
const shown: Record<string, string> = {};
function put(id: string, text: string): boolean { if (shown[id] === text) return false; $(id).textContent = shown[id] = text; return true; }
function around(): void {
  const s = sim.s;
  const f = s.fighters[me];
  const left = Math.max(0, Math.ceil((s.phase === 'count' ? 240 * HZ : s.left) / HZ));
  put('n-blue', `${s.lives[0]}`);
  put('n-orange', `${s.lives[1]}`);
  put('clock', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  if (put('b-jump', canRescue() ? T.back : T.jump) && LANG !== 'zh') fit($('b-jump'), 20);
  const k = `${Math.round((f.cd / STATS[f.hero].cd) * 100)}%`;
  if (shown.cd !== k) { shown.cd = k; $('b-trick').style.setProperty('--cd', k); }
}

/** After every step, of this device or of the one that runs the round. */
function happened(): void {
  stage.events(sim, me);
  tell();
  for (const e of sim.events) if (e.e === 'ko' && e.by === me) drops.fall(place(e.x, e.y));
}
function frame(dt: number): void {
  command(dt);
  // With friends the round goes on while one looks at the pause page.
  const on = mode === 'play' || (mode === 'pause' && !!live && !party!.alone);
  if (!on && mode !== 'done') return;
  let between = 1;
  if (on) {
    loop.steps(dt, () => {
      stage.remember(sim);
      if (live) live.step();
      else { sim.step({ [me]: read() }); happened(); }
      drops.owed += pay.made(value.made(sim.s, me));
    });
    between = live ? live.see(loop.between) : loop.between;
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    if ((tipIn -= dt) <= 0) {
      tipIn = 9;
      const tips = touch ? T.tipsTouch : pad.active ? T.tipsPad.map((t) => pad.fill(t)) : T.tips;
      // A phone has no room to spare: there every tip comes once.
      if (touch && tip >= tips.length) $('help').hidden = true;
      else $('tip').textContent = plain(tips[tip++ % tips.length]);
    }
    if (touch) around();
  }
  stage.draw(sim, me, sim.s.phase === 'over' ? 1 : between, dt);
}
const loop = new Loop(frame, HZ);

// ---- the start ------------------------------------------------------------------------------------------
void figures.load(PICTURES as Record<HeroId, string[]>).then(() => {
  $('heroes').replaceChildren(...HEROES.map((h) => {
    const b = document.createElement('button');
    b.dataset.hero = h;
    const i = figures.picture(h).cloneNode() as HTMLImageElement;
    i.alt = '';
    const n = document.createElement('b');
    n.textContent = T.heroes[h][0];
    b.setAttribute('aria-label', T.heroes[h][0]);
    b.append(i, n);
    b.addEventListener('click', () => { sound.wake(); sound.play('pick'); choose(h); });
    b.addEventListener('dblclick', start);
    return b;
  }));
  choose(hero);
  const levels = [...$('levels').children] as HTMLElement[];
  const pickLevel = (n: number) => { level = n; levels.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); };
  levels.forEach((b, i) => b.addEventListener('click', () => { sound.wake(); sound.play('pick'); pickLevel(i); }));
  pickLevel(level);
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('on').addEventListener('click', go);
  $('hold').addEventListener('click', pause);
  setTouch(touch);
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { live = null; party?.done(); show('title'); });
  addEventListener('resize', () => stage.fit());
  addEventListener('blur', () => { if (mode === 'play' && !touch && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
  say();
  void readCaps().catch(() => { /* not allowed here */ });
  // On the website, <html data-hall> says where the list of games is, and the page has a title of its own.
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
  document.body.classList.toggle('listed', !!hall);
  if (!hall) document.title = T.title;
  // For the tests, which look at the state and cannot wait for a whole round, and for filming, which turns the clock by hand.
  Object.assign(globalThis, { brawl: { stage, frame, party, get me() { return me; }, get live() { return live; }, byHand: () => loop.stop(), get sim() { return sim; }, get mode() { return mode; }, set sim(v: Sim) { sim = v; } } });
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'brawl', samples, mod, party, loop, sound, keys: ['brawl'], set: () => ({ brawl: { hero, level } }), put: beside('#start') });
  fitted('title');
  loop.start();
});
