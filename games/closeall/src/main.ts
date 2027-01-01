// The page around the game: picking a hero, the clock, keys and thumbs, the bars and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:closeall';
import '../../../shared/content/saving';
import { FONT, Loop, Menu, Synth, Thumbs, keep, kept, type Hiss, type Note } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines as told } from './guide';
import { Drops, EFFORTS, Pay, onScreen } from '../../../shared/content/pay';
import { BACK, BAG, BOOST, ENERGY, HEROES, HZ, STATS, TRIES, type HeroId } from './data';
import { Stage, itemIcon, load, picture } from './render';
import { Sim, idle, type Ev, type Input } from './sim';
import { T, forPad } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts } from './online';
import { newMusic } from './music';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const NOTES = {
  swing: ['hiss', 2600, 900, 0.09, 0.09],
  // Three weights of a hit: a slap, a punch, and one with a body and a crack to it.
  hit: [['hiss', 3400, 700, 0.06, 0.16], ['triangle', 260, 110, 0.07, 0.11]], mid: [['hiss', 2600, 420, 0.09, 0.2], ['triangle', 210, 70, 0.11, 0.17]], big: [['hiss', 4200, 260, 0.2, 0.26], ['sine', 170, 38, 0.26, 0.34], ['square', 320, 60, 0.07, 0.06]], hurt: ['sawtooth', 150, 70, 0.14, 0.1], jump: ['sine', 280, 560, 0.12, 0.07],
  trick: ['sawtooth', 300, 760, 0.16, 0.07], move: ['square', 420, 1260, 0.2, 0.07], burst: ['sawtooth', 700, 120, 0.25, 0.09], boom: ['sawtooth', 110, 28, 0.45, 0.18], gone: ['square', 720, 180, 0.13, 0.05],
  took: ['sine', 620, 1240, 0.16, 0.09], used: ['triangle', 440, 990, 0.24, 0.1], no: ['square', 150, 110, 0.12, 0.05], warn: ['square', 520, 500, 0.09, 0.04], lit: ['square', 980, 940, 0.07, 0.045], go: ['triangle', 520, 1050, 0.3, 0.1], shut: ['sawtooth', 240, 150, 0.3, 0.08],
  // Bars that fill climb, and what they were saved for has the deepest sound of all.
  bar1: ['triangle', 392, 520, 0.16, 0.08], bar2: ['triangle', 523, 784, 0.2, 0.1], bar3: ['triangle', 659, 1047, 0.26, 0.11], charge: ['sine', 120, 190, 0.2, 0.045], cool: ['sine', 520, 180, 0.3, 0.07],
  over: [['sawtooth', 90, 760, 0.42, 0.15], ['hiss', 500, 5200, 0.4, 0.2], ['sine', 60, 36, 0.6, 0.34]], load: [['sawtooth', 60, 480, 0.75, 0.13], ['hiss', 260, 6200, 0.75, 0.16]], beat: [['hiss', 3600, 420, 0.1, 0.16], ['square', 240, 80, 0.08, 0.07]], crash: [['hiss', 5200, 120, 0.7, 0.34], ['sine', 140, 24, 0.9, 0.42], ['square', 220, 40, 0.2, 0.09]],
  slip: ['hiss', 1400, 3800, 0.12, 0.09], near: [['sine', 1320, 660, 0.4, 0.1], ['hiss', 5200, 900, 0.3, 0.08]], slash: [['hiss', 7000, 1200, 0.2, 0.24], ['sawtooth', 900, 180, 0.16, 0.07]],
  boss: ['sawtooth', 70, 190, 0.7, 0.13], won: ['triangle', 520, 1320, 0.8, 0.14], lost: ['sawtooth', 280, 60, 0.9, 0.12],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
const sound = new Synth<keyof typeof NOTES>(NOTES);
const music = newMusic(sound);
const stage = new Stage($<HTMLCanvasElement>('stage'));
const pay = new Pay(), drops = new Drops($('stage'), () => { const b = mine(); return place(b.x, b.y, b.z + 120); });
const place = (x: number, y: number, z: number) => onScreen($<HTMLCanvasElement>('stage'), stage.eye, x, BACK + y - z);
const thumbs = new Thumbs<Exclude<keyof Input, 'x' | 'y'>>($('pad'), $('stick'), () => sound.wake());

type Mode = 'title' | 'play' | 'pause' | 'done';
let mode: Mode = 'title';
let hero: HeroId = 'badger';
let level = 1;
let sim: Sim;
/** Friends at this table, when a lobby is around the page, and the round with them. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: () => { away(); show('title'); } });
let live: Live<Sim, Input> | null = null;
let ME = 0;
const mine = () => sim.s.bodies[ME];
const old = kept('closeall');
hero = HEROES.find((h) => h === old.hero) ?? hero;
level = [0, 1, 2].find((n) => n === old.level) ?? level;

// ---- keys and thumbs ---------------------------------------------------------------------------
type Action = 'left' | 'right' | 'up' | 'down' | Exclude<keyof Input, 'x' | 'y'>;
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
const upright = matchMedia('(orientation: portrait)');
const io = inputs<Action, Exclude<keyof Input, 'x' | 'y'>>({
  id: 'closeall', lines: () => told,
  keys: { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'hit', KeyK: 'trick', KeyL: 'item', KeyQ: 'swap', KeyI: 'over' },
  pad: { west: 'hit', south: 'jump', east: 'trick', north: 'item', r1: 'swap', l1: 'swap', r2: 'over', l2: 'over' },
  on: () => mode === 'play',
  used: () => { if (touch) setTouch(false); },
  change: (lost) => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    if (lost && mode === 'play') pause();
  },
  pause: (byPad) => { if (mode === 'play') pause(); else if (mode === 'pause') go(); else if (byPad && !party?.sheet) begin(); },
  mute: () => mute(),
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'pause') go(); }; },
});
const { controls, keys, pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (guide.close() || party?.back()) return; if (mode === 'pause') go(); else if (mode === 'done') show('title'); });
/** What the buttons of a gamepad mean outside of the fight. */
function command(dt: number): void { controls.read(); menu.read(dt); }
/** A line that is written for keys, for what the player holds. */
const held = (line: string): string => io.named(pad.active ? forPad(line) : line);
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  stage.fit();
  document.body.classList.toggle('touch', on);
}
addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
/** In eight directions, which is what fighting moves need: a thumb is never quite straight. */
function eight(pull: { dx: number; dy: number } | null): { x: number; y: number } {
  if (!pull || hyp(pull.dx, pull.dy) < 13) return { x: 0, y: 0 };
  const a = Math.round(Math.atan2(pull.dy, pull.dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: Math.sign(Math.round(Math.cos(a) * 2)), y: Math.sign(Math.round(Math.sin(a) * 2)) };
}
function read(): Input {
  if (touch) { const on = thumbs.take(); return { ...eight(thumbs.pulled), hit: on.has('hit'), jump: on.has('jump'), trick: on.has('trick'), item: on.has('item'), swap: on.has('swap'), over: on.has('over') }; }
  if (pad.active) {
    const [x, y] = [pad.left.x + pad.pull('right') - pad.pull('left'), pad.left.y + pad.pull('down') - pad.pull('up')];
    const i: Input = { ...eight({ dx: x * 32, dy: y * 32 }), hit: pad.down('hit'), jump: pad.down('jump'), trick: pad.down('trick'), item: pad.down('item'), swap: pad.down('swap'), over: pad.down('over') };
    pad.flush();
    return i;
  }
  const i: Input = { x: keys.axis('left', 'right'), y: keys.axis('up', 'down'), hit: keys.down('hit'), jump: keys.down('jump'), trick: keys.down('trick'), item: keys.down('item'), swap: keys.down('swap'), over: keys.down('over') };
  keys.flush();
  return i;
}
function mute(): void {
  sound.muted = !sound.muted;
  for (const b of document.querySelectorAll('.mute')) b.textContent = sound.muted ? T.soundOn : T.soundOff;
}

// ---- screens ---------------------------------------------------------------------------------------
const loop = new Loop((dt) => {
  music.page('game');
  command(dt);
  let between = loop.between;
  // With friends the round goes on while one looks at the pause page.
  const shared = !!live && (mode === 'play' || (mode === 'pause' && !party!.alone));
  if (shared) {
    loop.steps(dt, () => { stage.remember(sim); live!.step(); });
    between = live!.see(loop.between);
    sim.events = news.splice(0);
    happened();
  } else if (mode === 'play') { loop.steps(dt, () => { if (mode === 'play') tick(); }); between = loop.between; }
  if (loop.due(shared || mode === 'play')) draw(between, dt);
}, HZ);
function show(next: Mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  keys.clear();
  pad.clear();
  thumbs.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); loop.rest(); }
function pause(): void { show('pause'); $('on').focus(); }
function begin(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  keep('closeall', { hero, level });
  away();
  if (party) return party.ready(hero, { level });
  sim = new Sim(seed, [hero, ...HEROES.filter((h) => h !== hero).slice(0, 2)], level);
  pay.begin(EFFORTS[level]);
  fresh();
}
/** The round with friends is over for this device. */
function away(): void { live = null; party?.done(); ME = stage.me = 0; stage.names.clear(); }
/** What happened since the last picture, on whichever device runs the rules. */
let news: Ev[] = [];
/** A round with friends begins on every device at once. */
function together(deal: Deal<HeroId, Opts>): void {
  news = [];
  live = party!.playLive(online, () => (mode === 'play' ? read() : idle()), (events) => news.push(...events));
  ({ sim, mine: ME } = live);
  stage.me = ME;
  stage.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  pay.begin(EFFORTS[deal.opts.level]);
  fresh();
}
function fresh(): void {
  drops.clear();
  loop.reset();
  stage.reset(sim);
  shown.clear();
  line = '';
  lineIn = 0;
  combo = 0;
  tipFor = -1;
  $('combo').classList.remove('on');
  $('mates').replaceChildren(...sim.s.bodies.filter((b) => b.team === 0 && b.id !== mine().id).map((b) => { const el = document.createElement('div'); el.append(picture(b.kind as HeroId).cloneNode(), document.createElement('i')); return el; }));
  $('face').dataset.hero = hero;
  $('face').replaceChildren(picture(hero).cloneNode());
  $('who').textContent = T.heroes[hero].name;
  lines();
  go();
}
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  scored({ g: 'closeall', r: sim.s.over === 'won' ? 'won' : 'lost', u: 'time', n: [Math.round(sim.s.tick / HZ)], m: String(sim.s.level), s: sim.s.tick / HZ, h: hero });
  const s = sim.s;
  const { score } = mine();
  const won = s.over === 'won';
  const secs = Math.round(s.tick / HZ);
  // Fast, unhurt and with tries to spare is best.
  const points = won ? 100 - Math.max(0, secs - 240) / 6 - score.hurt / 10 - Math.max(0, TRIES - s.tries) * 12 + Math.min(12, score.best / 4) + Math.min(8, score.moves) : 0;
  $('done').dataset.end = s.over;
  $('result').textContent = won ? T.won : T.lost;
  $('grade').hidden = !won;
  $('grade').textContent = points >= 88 ? 'S' : points >= 70 ? 'A' : points >= 48 ? 'B' : 'C';
  const values = [`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, s.kills, score.best, Math.round(score.hurt), score.moves, s.tries];
  $('stats').replaceChildren(...T.stats.map((name, i) => { const el = document.createElement('div'); const b = document.createElement('b'); b.textContent = `${values[i]}`; el.append(b, name); return el; }));
  pay.prize(value.prize(s));
  pay.show($('stats'));
  guide.close();
  show('done');
  $('again').focus();
}

// ---- one tick -----------------------------------------------------------------------------------------
let line = '';
let lineIn = 0;
let tipFor = -1;
let tipFrom = 0;
let combo = 0;
/** From this many hits on, the next unit. */
const SPEED = ENERGY.row;
const say = (text: string, ticks = 150) => { line = text; lineIn = ticks; };
function tick(): void {
  stage.remember(sim);
  sim.step(read());
  happened();
}
function happened(): void {
  drops.owed += pay.made(value.made(mine()));
  const me = mine().id;
  for (const e of sim.events) {
    const loud = 'id' in e && e.id !== me ? 0.35 : 1;
    switch (e.e) {
      case 'swing': case 'jump': case 'trick': case 'move': case 'burst': sound.play(e.e, loud); break;
      case 'hit': sound.play(e.id === me ? 'hurt' : e.big && e.dmg >= 8.5 ? 'big' : e.dmg >= 6.5 ? 'mid' : 'hit', e.by === me || e.id === me ? 1 : 0.35); break;
      case 'boom': sound.play('boom', e.what === 'slam' ? 0.6 : 1); break;
      case 'wall': sound.play('big'); sound.play('boom', 0.7); break;
      case 'floor': sound.play('mid'); sound.play('boom', 0.4); break;
      case 'chase': sound.play('jump', loud); break;
      case 'dig': sound.play('boom', 0.3 * loud); break;
      case 'grab': sound.play('took', loud); break;
      case 'gone': sound.play('gone'); drops.fall(place(e.x, e.y, e.z + 50)); break;
      case 'wind': case 'restart': sound.play('warn'); if (e.e === 'restart') say(T.restarting, 100); break;
      case 'lit': sound.play('lit'); break;
      case 'empty': case 'packed': sound.play('no'); break;
      case 'bar': if (e.id === me) sound.play(`bar${e.n as 1}`); break;
      case 'over': case 'load': case 'slip': case 'near': case 'slash': sound.play(e.e, loud); break;
      case 'cool': if (e.id === me) sound.play('cool'); break;
      case 'beat': sound.play(e.big ? 'crash' : 'beat'); break;
      case 'took': sound.play('took'); say(T.took(T.items[e.item].name, T.items[e.item].about)); break;
      case 'used': stage.used = e.item; sound.play('used'); break;
      case 'locked': sound.play('shut'); if (sim.s.at < 4) say(T.fight, 70); break;
      case 'cleared': sound.play('go'); say(T.clear, 110); break;
      case 'boss': case 'won': case 'lost': sound.play(e.e); break;
    }
  }
  if (mine().act.do === 'charge' && sim.s.tick % 9 === 0) sound.play('charge');
  stage.events(sim);
  if (lineIn > 0) lineIn--;
  if (sim.s.over && sim.s.ending === 0) finish();
}

// ---- the bars -----------------------------------------------------------------------------------------------
/** What is on the page already, so that only changes are written. */
const shown = new Map<string, string>();
function put(key: string, value: string, write: (v: string) => void): void { if (shown.get(key) !== value) { shown.set(key, value); write(value); } }
const width = (id: string, share: number) => put(id, `${Math.max(0, Math.round(share * 200) / 2)}%`, (v) => { $(id).style.width = v; });
function bars(): void {
  const s = sim.s;
  const me = mine();
  width('hp', me.hp / me.max);
  // Three bars, or how long it still lasts.
  for (const i of [0, 1, 2]) width(`energy${i}`, me.boost ? (me.boost / BOOST.time) * 3 - i : me.energy / ENERGY.bar - i);
  put('power', me.boost ? 'hot' : me.energy >= BOOST.cost ? 'ready' : '', (v) => { document.body.dataset.power = v; });
  put('tries', `${s.tries}`, () => { $('tries').textContent = T.tries(s.tries); });
  s.bodies.filter((b) => b.team === 0 && b !== me).forEach((b, i) => put(`mate${i}`, `${Math.round((b.act.do === 'out' ? 0 : b.hp / b.max) * 100)}`, (v) => { const el = $('mates').children[i] as HTMLElement; (el.lastElementChild as HTMLElement).style.setProperty('--hp', `${v}%`); el.classList.toggle('out', v === '0'); }));
  put('bag', s.bag.join(), () => {
    const c = $<HTMLCanvasElement>('bag');
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    for (let i = 0; i < BAG; i++) { g.globalAlpha = i ? 0.75 : 1; g.beginPath(); g.roundRect(4 + i * 74, 4, 64, 64, 14); g.fillStyle = s.bag[i] ? '#fffaf0' : '#141b4d66'; g.fill(); g.lineWidth = i ? 3 : 6; g.strokeStyle = i ? '#141b4d' : '#ffd43b'; g.stroke(); if (s.bag[i]) itemIcon(g, s.bag[i], 36 + i * 74, 36, 22); }
    g.globalAlpha = 1;
    const now = $<HTMLCanvasElement>('b-item').getContext('2d')!;
    now.clearRect(0, 0, 128, 128);
    if (s.bag[0]) itemIcon(now, s.bag[0], 64, 64, 40);
    $('b-item').classList.toggle('none', !s.bag.length);
    $('b-swap').classList.toggle('none', s.bag.length < 2);
    $('item-name').textContent = s.bag[0] ? T.items[s.bag[0]].name : '';
  });
  if (me.score.combo !== combo) {
    combo = me.score.combo;
    const el = $('combo');
    el.classList.toggle('on', combo > 2);
    const fast = SPEED.filter((n) => combo >= n).length;
    if (combo > 2) { el.dataset.fast = `${fast}`; $('speed').textContent = `${T.speed} ${T.units[fast]}`; }
    if (combo > 2) { el.querySelector('b')!.textContent = `${combo}`; el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
  }
  const boss = s.bodies.find((b) => b.kind === 'boss' && b.hp > 0);
  put('boss', boss ? '1' : '', (v) => { $('boss').hidden = !v; });
  if (boss) width('boss-hp', boss.hp / boss.max);
  const free = !s.locked && !s.over;
  put('ahead', free && s.tick % 240 > 60 ? '1' : '', (v) => { $('ahead').hidden = !v; });
  // The tip of a stretch is there for its first ten seconds, unless something more pressing is to be said.
  if (tipFor !== s.at && s.locked) { tipFor = s.at; tipFrom = s.tick; }
  const text = lineIn > 0 ? line : s.locked && s.tick - tipFrom < 600 && boss?.act.do !== 'dazed' ? (touch ? T.tipsTouch[tipFor] : held(T.tips[tipFor])) : s.at === 0 && !s.locked ? (touch ? T.firstTouch : held(T.first)) : '';
  put('say', text, (v) => { $('say').textContent = v; $('say').hidden = !v; });
}
function draw(between: number, dt: number): void {
  if (!sim || mode === 'title') return;
  stage.draw(sim, between, mode === 'play' ? dt : 0);
  bars();
}

// ---- picking ----------------------------------------------------------------------------------------------------
function pick(): void {
  HEROES.forEach((h, i) => $('heroes').children[i].setAttribute('aria-pressed', `${h === hero}`));
  [...$('levels').children].forEach((b, i) => b.setAttribute('aria-pressed', `${i === level}`));
  const w = T.heroes[hero];
  const st = STATS[hero];
  $('about').textContent = T.about(w.name, w.about);
  $('trick').textContent = [w.forward, w.up, w.down].join(' · ');
  const share: [string, number][] = [[T.meters[0], st.hp / 160], [T.meters[1], st.dmg / 1.45], [T.meters[2], st.walk / 330], [T.meters[3], 0.82 / st.slow]];
  $('meters').replaceChildren(...share.map(([name, v]) => { const el = document.createElement('div'); el.append(name); const bar = document.createElement('i'); bar.style.setProperty('--v', `${Math.min(100, v * 100)}%`); el.append(bar); return el; }));
}
function turned(): void { if (touch && upright.matches && mode === 'play') pause(); }

/** Writes a line in which what stands in [ ] is a key, and in { } a button. */
function line$(text: string): HTMLElement {
  const el = document.createElement('span');
  for (const part of text.split(/(\[.+?\]|\{.+?\})/)) if (/^[[{]/.test(part)) { const k = document.createElement('kbd'); if (part[0] === '{') k.dataset.cap = part.slice(1, -1); else k.dataset.key = part.slice(1, -1); el.append(k); } else el.append(part);
  return el;
}
/** The keys, and what they do for the hero that was picked. */
function lines(): void {
  const { forward, up, down, load } = T.heroes[hero];
  for (const el of document.querySelectorAll<HTMLElement>('[data-lines]')) el.replaceChildren(...T[el.dataset.lines as 'keys'].map((l) => { const mine = l.replace(/%f/g, forward).replace(/%u/g, up).replace(/%d/g, down).replace(/%l/g, load); return line$(el.classList.contains('gp') ? forPad(mine) : mine); }));
  io.caps();
}
function write(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = T[el.dataset.t as 'title'];
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]')) el.setAttribute('aria-label', T[el.dataset.label as 'title']);
  lines();
  $('levels').replaceChildren(...T.levels.map((name) => { const b = document.createElement('button'); b.textContent = name; return b; }));
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
  // An iPhone sends no touch into a frame unless something on the page itself listens for it.
  document.body.addEventListener('touchstart', () => {}, { passive: false });
}

void load().then(() => {
  write();
  document.documentElement.style.setProperty('--font', FONT);
  setTouch(touch);
  $('heroes').append(...HEROES.map((h) => {
    const b = document.createElement('button');
    const name = document.createElement('b');
    name.textContent = T.heroes[h].name;
    b.append(picture(h).cloneNode(), name);
    b.onclick = () => { hero = h; pick(); };
    return b;
  }));
  [...$('levels').children].forEach((b, i) => { (b as HTMLElement).onclick = () => { level = i; pick(); }; });
  $('start').onclick = $('again').onclick = () => begin();
  $('on').onclick = () => { sound.wake(); go(); };
  $('leave').onclick = $('other').onclick = () => { away(); show('title'); };
  $('hold').onclick = pause;
  for (const b of document.querySelectorAll<HTMLElement>('.mute')) b.onclick = mute;
  addEventListener('resize', () => { stage.fit(); if (sim) stage.reset(sim); });
  upright.addEventListener('change', turned);
  addEventListener('blur', () => { if (mode === 'play' && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
  pick();
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'closeall', samples, mod, party, loop, sound, mute, keys: ['closeall', 'closeall-keys'], set: () => ({ closeall: { hero, level } }) });
  guideButtons(io, '#on');
  loop.start();
  // For the test and the film: look inside, turn the clock by hand, and start a round that is always the same.
  (window as unknown as { closeall: unknown }).closeall = { guide, get sim() { return sim; }, get mode() { return mode; }, get live() { return live; }, get mine() { return ME; }, party, begin, tick, stop: () => loop.stop(), go: () => loop.start(), frame: (dt: number) => { stage.byHand = true; loop.steps(dt, () => { if (mode === 'play') tick(); }); draw(loop.between, dt); } };
});
