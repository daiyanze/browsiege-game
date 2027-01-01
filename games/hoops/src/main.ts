// The page around the court: picking an animal, the keys, the clocks and the end.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { beside, mods, ruled } from '../../../shared/mods';
import samples from 'mods:hoops';
import '../../../shared/content/saving';
import { Loop, Menu, Rng, Thumbs, keep, kept } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { HEROES, HERO_OF, HZ, ROLES, type HeroId } from './data';
import { Stage, TEAMS, load, picture } from './render';
import { Sim, beyond, idle, lineup, type Input } from './sim';
import { sound } from './sound';
import { STATS, T, type Now } from './words';
import { scored } from '../../../shared/content/scores';
import * as wage from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { LEVELS, online, type Opts } from './online';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const stage = new Stage($<HTMLCanvasElement>('stage'));
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let hero: HeroId = 'badger';
let level = 1;
const pay = new Pay();
let sim: Sim;
let me = 0;
let endIn = 0;
let last: Input = idle();
/** Friends at this table, when a lobby is around the page, and the round with them. */
const party = Party.here<HeroId, Opts>({ game: online, sides: () => 3, begin: together, back: () => show('title') });
let live: Live<Sim, Input> | null = null;
const own = () => sim.s.players[me].team;

// ---- keys ----------------------------------------------------------------------------------------
type Button = 'shoot' | 'pass' | 'move' | 'guard';
/** The page of controls says `move` for the four ways, so what is `move` in the rules is `drive` there. */
type Act = Exclude<Button, 'move'> | 'drive';
type Key = 'left' | 'right' | 'up' | 'down' | Act;
const act = (b: Button): Act => (b === 'move' ? 'drive' : b);
/** The keys of the original, and a set for those who steer with the left hand. */
const SETS: Record<Key, string>[] = [
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', shoot: 'KeyD', pass: 'KeyS', drive: 'KeyA', guard: 'KeyW' },
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', shoot: 'KeyJ', pass: 'KeyK', drive: 'KeyL', guard: 'KeyI' },
];
let set = 0;
const old = kept('hoops');
if (HEROES.includes(old.hero as HeroId)) hero = old.hero as HeroId;
if (LEVELS[old.level as number]) level = old.level as number;
if (SETS[old.set as number]) set = old.set as number;
/** The buttons lie as the keys of the original do. */
const FACES = { shoot: 'east', pass: 'south', move: 'west', guard: 'north' } as const;
const io = inputs<Key, Act>({
  id: 'hoops', lines: () => lines,
  keys: Object.fromEntries(Object.entries(SETS[0]).map(([a, code]) => [code, a as Key])),
  first: () => (set ? SETS[set] : {}),
  pad: { east: 'shoot', south: 'pass', west: 'drive', north: 'guard', r2: 'drive', l2: 'guard' },
  on: () => mode === 'play',
  used: () => { if (touch) setTouch(false); },
  change: (lost) => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    nameKeys();
    if (lost && mode === 'play') pause();
  },
  pause: (byPad) => { if (mode === 'play') pause(); else if (mode === 'pause') go(); else if (byPad && !party?.sheet) start(); },
  mute: () => hush(),
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'pause') go(); }; },
});
const { controls, keys, pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (guide.close() || party?.back()) return; if (mode === 'pause') go(); else if (mode === 'done') show('title'); });
/** What the buttons of a gamepad mean outside of the game. */
function command(dt: number): void { controls.read(); menu.read(dt); }
const save = () => keep('hoops', { hero, level, set });

const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake());
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  stage.fit();
  document.body.classList.toggle('touch', on);
}
addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
const pressed = (on: (b: Button) => boolean) => ({ shoot: on('shoot'), pass: on('pass'), move: on('move'), guard: on('guard') });
function read(): Input {
  if (touch) {
    const now = thumbs.take();
    const i: Input = { ...idle(), ...pressed((b) => now.has(b)) };
    const s = thumbs.pulled;
    const d = s ? Math.hypot(s.dx, s.dy) : 0;
    // Any way at all, and soon at full speed: nobody wants to walk slowly here.
    if (s && d > 9) { const k = Math.min(1, d / 26) / d; i.x = s.dx * k; i.y = s.dy * k; }
    return i;
  }
  if (pad.active) {
    const [x, y] = [pad.left.x + pad.pull('right') - pad.pull('left'), pad.left.y + pad.pull('down') - pad.pull('up')];
    const d = Math.max(1, Math.hypot(x, y));
    const i = { x: x / d, y: y / d, ...pressed((b) => pad.down(act(b))) };
    pad.flush();
    return i;
  }
  const [x, y] = [keys.axis('left', 'right'), keys.axis('up', 'down')];
  const f = x && y ? Math.SQRT1_2 : 1;
  const i = { x: x * f, y: y * f, ...pressed((b) => keys.down(act(b))) };
  keys.flush();
  return i;
}

// ---- screens -------------------------------------------------------------------------------------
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
/** A round with friends begins on every device at once. */
function together(deal: Deal<HeroId, Opts>): void {
  live = party!.playLive(online, () => (last = mode === 'play' ? read() : idle()), (events) => { sim.events = events; tell(); });
  ({ sim, mine: me } = live);
  pay.begin(EFFORTS[online.opts(deal.opts).level]);
  stage.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  fresh();
}
function start(): void {
  sound.wake();
  save();
  if (party) return party.ready(hero, { level, versus: false });
  const seed = (Math.random() * 2 ** 31) | 0;
  const teams = lineup(hero, new Rng(seed));
  me = teams[0].indexOf(hero);
  sim = new Sim(seed, teams, [me], LEVELS[level]);
  pay.begin(EFFORTS[level]);
  fresh();
}
function fresh(): void {
  stage.reset();
  loop.reset();
  endIn = 0;
  go();
}
function choose(h: HeroId): void {
  hero = h;
  for (const b of document.querySelectorAll<HTMLElement>('#heroes button')) b.setAttribute('aria-pressed', String(b.dataset.hero === h));
  const { role, stats } = HERO_OF[h];
  $('name').textContent = T.heroes[h][0];
  $('role').textContent = `${T.roles[role][0]} ${role}`;
  $('about').textContent = T.heroes[h][1];
  $('job').textContent = T.roles[role][1];
  $('stats').replaceChildren(...STATS.map((k) => {
    const d = document.createElement('div');
    const n = document.createElement('span');
    const bar = document.createElement('i');
    n.textContent = T.stats[k];
    bar.style.setProperty('--v', `${stats[k] * 10}%`);
    d.append(n, bar);
    return d;
  }));
}
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  const team = own();
  scored({ g: 'hoops', r: sim.s.winner === team ? 'won' : 'lost', u: 'score', n: [sim.s.score[team], sim.s.score[1 - team]], s: sim.s.tick / HZ, h: hero });
  const s = sim.s;
  const won = s.winner === team;
  $('done').dataset.end = won ? 'won' : 'lost';
  $('result').textContent = won ? T.win : T.lose;
  $('final').textContent = `${s.score[0]} : ${s.score[1]}`;
  const value = (p: (typeof s.players)[number]) => p.pts + p.reb * 0.8 + p.ast * 1.2 + p.stl * 1.5 + p.blk * 1.5 - (p.tried - p.made) * 0.4;
  const best = s.players.filter((p) => p.team === s.winner).sort((a, b) => value(b) - value(a))[0];
  const name = (p: (typeof s.players)[number]) => (p.id === me ? T.you(T.heroes[p.hero][0]) : stage.names.get(p.id) ?? T.heroes[p.hero][0]);
  $('best').textContent = T.best(name(best));
  pay.prize(wage.prize(s, me));
  pay.show($('best'));
  const t = document.createElement('table');
  const row = (cells: string[], tag: 'th' | 'td', cls = '') => { const r = t.insertRow(); r.className = cls; for (const c of cells) { const d = document.createElement(tag); d.textContent = c; r.append(d); } };
  row(T.table, 'th');
  for (const p of s.players) row([`${name(p)} ${p.role}`, `${p.pts}`, `${p.reb}`, `${p.ast}`, `${p.stl}`, `${p.blk}`, `${p.made}/${p.tried}`], 'td', `${p.team ? 'red' : 'blue'}${p.id === me ? ' mine' : ''}`);
  $('table').replaceChildren(t);
  sound.play(won ? 'won' : 'lost');
  show('done');
  $('again').focus();
}

// ---- sounds and words for what happened --------------------------------------------------------------
function tell(): void {
  const s = sim.s;
  for (const e of sim.events) {
    const p = 'id' in e ? s.players[e.id] : null;
    const mine = p?.id === me;
    const loud = mine ? 1 : 0.5;
    switch (e.e) {
      case 'shot': {
        sound.play('shot', loud);
        if (mine && p) stage.word(p, `${T.kinds[e.kind]} ${Math.round(e.pct * 100)}%`, e.pct >= 0.45 ? '#8df0a5' : e.pct >= 0.28 ? '#ffe08a' : '#ff9c9c');
        break;
      }
      case 'score': {
        sound.play('net');
        sound.play(e.kind === 'dunk' ? 'dunk' : p!.team === own() ? 'point' : 'against', e.kind === 'dunk' ? 1 : 0.8);
        stage.scored(p!.team, e.kind === 'dunk');
        stage.say(e.kind === 'dunk' ? T.dunk : e.pts === 3 ? T.three : `+${e.pts}`, 1.1, p!.team ? '#ffc2c7' : '#cfe3ff');
        if (e.helper >= 0) stage.word(s.players[e.helper], T.assist, '#ffffff');
        break;
      }
      case 'rim': sound.play('rim', Math.min(1, e.speed / 5)); break;
      case 'board': sound.play('board', Math.min(1, e.speed / 5)); break;
      case 'bounce': sound.play('bounce', Math.min(1, e.speed / 6)); break;
      case 'block': sound.play('block'); stage.word(p!, T.blocked, p!.team ? '#ffc2c7' : '#cfe3ff'); stage.dust(s.ball.x, s.ball.y, s.ball.z, 10, TEAMS[p!.team], 2.2); break;
      case 'steal': sound.play('steal'); stage.word(p!, T.stolen, p!.team ? '#ffc2c7' : '#cfe3ff'); break;
      case 'rebound': case 'grab': case 'catch': sound.play('catch', loud); break;
      case 'pass': sound.play('pass', loud); break;
      case 'leap': if (mine) sound.play('leap'); break;
      case 'drive': sound.play('drive', loud); stage.dust(p!.x, p!.y, 0.05, 6, '#cbb98f', 1.2); break;
      case 'bump': sound.play('bump', 0.7); stage.dust(p!.x, p!.y, 1, 5, '#ffffff', 1); break;
      case 'fooled': stage.word(p!, T.huh, '#ffe08a'); break;
      case 'call': if (mine) { sound.play('call'); stage.word(p!, T.call); } break;
      case 'uncleared': if (mine) { sound.play('no'); stage.word(p!, T.uncleared, '#ffe08a'); } break;
      case 'stuck': if (mine) { sound.play('no'); stage.word(p!, T.stuck, '#ffe08a'); } break;
      case 'cleared': if (p!.team === own()) stage.word(p!, T.cleared, '#8df0a5'); break;
      case 'late': sound.play('horn'); stage.say(T.late); break;
      case 'out': sound.play('no'); stage.say(T.out); break;
      case 'whistle': sound.play('horn'); break;
      case 'extra': stage.say(T.extra, 2); break;
      case 'start': sound.play('go', 0.7); break;
      case 'over': endIn = 1.4; break;
    }
  }
}

/** What is around the picture: the score, the clocks and what the buttons do right now. */
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function now(): Now {
  const s = sim.s;
  if (s.ball.held === me) return s.clear ? 'ball' : 'out';
  if (s.ball.held < 0 && s.fly.kind !== 'pass') return 'air';
  return s.side === own() ? 'mate' : 'foe';
}
const PARTS: Button[] = ['shoot', 'pass', 'move', 'guard'];
/** What is printed on the key or the button for one of them. */
const cap = (i: number): string => (pad.active ? io.button(FACES[PARTS[i]]) : controls.cap(act(PARTS[i]), 'keys'));
function nameKeys(): void {
  const steer = controls.keys('left').includes('ArrowLeft') && controls.keys('up').includes('ArrowUp') ? T.arrows : (['up', 'left', 'down', 'right'] as const).map((w) => controls.cap(w, 'keys')).join('');
  for (const b of document.querySelectorAll('.keyset')) b.textContent = T.keys(`${steer} + ${(set ? [0, 1, 2, 3] : [2, 1, 0, 3]).map((i) => controls.cap(act(PARTS[i]), 'keys')).join('')}`);
  PARTS.forEach((b, i) => { for (const k of document.querySelectorAll(`[data-k=${b}]`)) k.textContent = cap(i); });
  for (const k of document.querySelectorAll('[data-k=steer]')) k.textContent = steer;
}
function around(): void {
  const s = sim.s;
  const left = Math.ceil(s.left / HZ);
  put('n-blue', `${s.score[0]}`);
  put('n-red', `${s.score[1]}`);
  put('clock', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const c = Math.ceil(s.clock / HZ);
  put('shot', s.phase === 'tip' ? '20' : `${c}`);
  $('shot').classList.toggle('hot', c <= 5 && s.phase === 'live');
  const n = now();
  const box = n !== 'air' || ['PF', 'C'].includes(s.players[me].role);
  PARTS.forEach((b, i) => {
    const does = i === 3 && !box ? '' : T.does[n][i];
    put(`k-${b}`, does || '—');
    put(`b-${b}`, T.short[n][i]);
    const off = does ? '' : '1';
    if (shown[`o-${b}`] !== off) { shown[`o-${b}`] = off; $(`k-${b}`).parentElement!.classList.toggle('off', !!off); $(`b-${b}`).classList.toggle('off', !!off); $(`b-${b}`).classList.toggle('long', T.short[n][i].length > 1); }
    else if (shown[`l-${b}`] !== T.short[n][i]) { shown[`l-${b}`] = T.short[n][i]; $(`b-${b}`).classList.toggle('long', T.short[n][i].length > 1); }
  });
  const p = s.players[me];
  const t = T.tips;
  put('tip', n === 'out' ? t.out : n === 'ball' ? (p.dribble === 2 ? t.stopped : beyond(p) ? t.open(touch ? $('b-shoot').textContent! : cap(0)) : t.near) : n === 'mate' ? t.mate : n === 'foe' ? t.foe : s.phase === 'tip' ? t.tip : t.air);
}

/** Set while the game is filmed: then the computer plays for the player too. */
let filmed = false;
function frame(dt: number): void {
  command(dt);
  if (mode !== 'play' && mode !== 'done' && !live) return;
  let between = 1;
  // With friends the game goes on while one looks at the pause page.
  if (live && (mode === 'play' || (mode === 'pause' && !party!.alone))) {
    loop.steps(dt, () => { stage.remember(sim); live?.step(); });
    between = live.see(loop.between);
    pay.made(wage.made(sim.s, me));
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    around();
    if (mode === 'pause') stage.draw(sim, me, between, dt, last);
  } else if (mode === 'play') {
    loop.steps(dt, () => {
      stage.remember(sim);
      last = read();
      sim.step(filmed ? {} : { [me]: last });
      tell();
      if (!filmed) pay.made(wage.made(sim.s, me));
    });
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    between = loop.between;
    around();
  }
  if (mode !== 'pause') stage.draw(sim, me, sim.s.phase === 'over' ? 1 : between, dt, last);
}
const loop = new Loop(frame, HZ);

/** Puts the words of this language into the page. */
function speak(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = T[el.dataset.t as 'title'];
  $('hold').setAttribute('aria-label', T.paused);
  for (const b of document.querySelectorAll('.mute')) b.textContent = sound.muted ? T.soundOn : T.soundOff;
  [...$('levels').children].forEach((b, i) => { b.textContent = T.levels[i]; });
  const cell = (tag: string, text: string, cls = '') => { const d = document.createElement(tag); d.textContent = text; d.className = cls; return d; };
  $('how').replaceChildren(cell('span', ''), ...T.when.map((w) => cell('b', w)), ...PARTS.flatMap((b, i) => {
    const key = cell('kbd', '', 'kb');
    key.dataset.k = b;
    const at = document.createElement('span');
    at.append(key, cell('b', T.short.ball[i], 'ph'));
    return [at, ...T.how[i].map((w) => cell('span', w))];
  }));
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
}
function hush(): void { sound.muted = !sound.muted; for (const b of document.querySelectorAll('.mute')) b.textContent = sound.muted ? T.soundOn : T.soundOff; }

// ---- the start ------------------------------------------------------------------------------------------
// An iPhone sends no touch into a framed page unless something inside the page's body listens for it.
document.body.addEventListener('touchstart', () => {}, { passive: false });
speak();
void load().then(() => {
  $('heroes').replaceChildren(...ROLES.map((r) => {
    const d = document.createElement('div');
    const n = document.createElement('p');
    n.textContent = T.roles[r][0];
    const small = document.createElement('small');
    small.textContent = r;
    n.append(small);
    d.append(n, ...HEROES.filter((h) => HERO_OF[h].role === r).map((h) => {
      const b = document.createElement('button');
      b.dataset.hero = h;
      const i = picture(h).cloneNode() as HTMLImageElement;
      i.alt = '';
      const w = document.createElement('b');
      w.textContent = T.heroes[h][0];
      b.append(i, w);
      b.addEventListener('click', () => { sound.wake(); sound.play('pick'); choose(h); });
      b.addEventListener('dblclick', start);
      return b;
    }));
    return d;
  }));
  choose(hero);
  const levels = [...$('levels').children] as HTMLElement[];
  const pickLevel = (n: number) => { level = n; levels.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); };
  levels.forEach((b, i) => b.addEventListener('click', () => { sound.wake(); sound.play('pick'); pickLevel(i); }));
  pickLevel(level);
  for (const b of document.querySelectorAll('.keyset')) b.addEventListener('click', () => { set = 1 - set; save(); io.begin(); nameKeys(); });
  nameKeys();
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('on').addEventListener('click', go);
  $('hold').addEventListener('click', pause);
  for (const b of document.querySelectorAll('.mute')) b.addEventListener('click', () => { sound.wake(); hush(); });
  setTouch(touch);
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { live = null; party?.done(); show('title'); });
  addEventListener('resize', () => stage.fit());
  addEventListener('blur', () => { if (mode === 'play' && !touch && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
  // For the tests, which look at the state and cannot wait for a whole game, and for the film.
  Object.assign(globalThis, { hoops: { get sim() { return sim; }, get mode() { return mode; }, get me() { return me; }, get live() { return live; }, party, stage, film() { filmed = true; loop.stop(); }, frame } });
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'hoops', samples, mod, party, loop, sound, keys: ['hoops', 'hoops-keys'], set: () => ({ hoops: { hero, level, set } }), put: beside('#start', 'flex-basis:100%') });
  guideButtons(io, '#on');
  fitted('title');
  loop.start();
});
