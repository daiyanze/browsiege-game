// The page around the game: phones, keys, fingers and gamepads as blades, one or two players, and what is said before and after.
import '../../../shared/content/saving';
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { beside, mods, ruled } from '../../../shared/mods';
import samples from 'mods:slash';
import { Loop, Menu, Pad, ahead, keep, kept } from '../../../shared/engine';
import { LanError, Remotes, qr, type Remote } from '../../../shared/engine/lan';
import { Party, type Deal, type Race } from '../../../shared/online';
import { Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { HEALTH, HZ, LEVELS, TO, type Level, type Way } from './data';
import { RULES } from './mods';
import { online } from './online';
import { CAN, about, link, phone, reason, type Word } from './pair';
import { LOOKS, View, type Look } from './render';
import { Sim, type Cut } from './sim';
import { sound } from './sound';
import { T, cap, fill, lang, name, readCaps } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
type Mode = 'title' | 'phones' | 'play' | 'paused' | 'done';
let mode: Mode = 'title', look: Look = 'light', level: Level = 'normal', players = 1;
/** One for each player. */
let sims: Sim[] = [];
let view: View, endIn = 0, dirty = true;
const pay = new Pay();
let folds: ReturnType<typeof fitted> | null = null;
const last = kept('slash');
if (LEVELS.includes(last.level as Level)) level = last.level as Level;
if (last.players === 2) players = 2;
if (last.look === 'dark') look = 'dark';
const running = () => mode === 'play' && !endIn;

// ---- blades ------------------------------------------------------------------------------
/** Cuts that the rules have not seen yet, with the time they were made. */
const waiting: { x: number; y: number; at: number }[][] = [[], []];
function slash(side: number, x: number, y: number, at = performance.now()): void {
  if (!running()) return;
  const d = Math.hypot(x, y) || 1;
  waiting[side].push({ x: x / d, y: y / d, at });
}
let remotes: Remotes | null = null, opening = false;
const all = (): readonly Remote[] => remotes?.all ?? [];
/** Two phones have a side each. A single one has the left. */
const sideOf = (r: Remote): number => (players === 2 ? r.id : 0);
const taken = (side: number): boolean => players === 2 && all().some((r) => sideOf(r) === side);
/** The side for whoever has no phone: the one they would like, unless a phone has it. */
const free = (want: number): number => (players === 1 ? 0 : taken(want) && !taken(1 - want) ? 1 - want : want);

let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { touch = on; document.body.classList.toggle('touch', on); if (on && !all().length) setPlayers(1); }
const KEYS: Record<string, [Way, number]> = { KeyA: ['left', 0], KeyD: ['right', 0], KeyW: ['up', 0], KeyS: ['down', 0], ArrowLeft: ['left', 1], ArrowRight: ['right', 1], ArrowUp: ['up', 1], ArrowDown: ['down', 1] };
const pad = new Pad({}, () => mode === 'play', (lost) => {
  if (pad.active) { sound.wake(); if (touch) setTouch(false); }
  document.body.classList.toggle('gamepad', pad.active);
  pad.caps();
  if (lost && mode === 'play') pause();
});
const menu = new Menu(pad, () => party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (party?.back() || folds?.close()) return; if (mode === 'paused') go(); else if (mode !== 'title') show('title'); });
const flicked = { left: false, right: false };
function padCuts(): void {
  const side = free(1);
  for (const [b, w] of [['left', 'left'], ['right', 'right'], ['up', 'up'], ['down', 'down'], ['west', 'left'], ['east', 'right'], ['north', 'up'], ['south', 'down']] as const) if (pad.pressed(b)) slash(side, ...TO[w]);
  for (const s of ['left', 'right'] as const) {
    const { x, y } = pad[s], far = Math.hypot(x, y);
    if (far > 0.7 && !flicked[s]) { flicked[s] = true; slash(side, x, y); }
    if (far < 0.35) flicked[s] = false;
  }
}
/** A finger or the held mouse cuts as soon as it has gone far enough, and again when it turns. */
class Swipe {
  private x: number; private y: number; private way: [number, number] | null = null;
  constructor(private side: number, x: number, y: number) { this.x = x; this.y = y; }
  move(x: number, y: number): void {
    const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy);
    if (d < 34) return;
    this.x = x; this.y = y;
    if (this.way && (this.way[0] * dx + this.way[1] * dy) / d > 0.3) return;
    this.way = [dx / d, dy / d];
    slash(this.side, dx, dy);
  }
}
const swipes = new Map<number, Swipe>();
const half = (x: number): number => (players === 2 && x > innerWidth / 2 ? 1 : 0);
// On the body and not on the window: Safari on a phone sends no touches into a framed page that only listens on its window.
const area = document.body;
area.addEventListener('touchstart', (e) => {
  if (!touch) setTouch(true);
  sound.wake();
  if (mode === 'play') for (const f of Array.from(e.changedTouches)) if (!(f.target as HTMLElement).closest('button')) swipes.set(f.identifier, new Swipe(half(f.clientX), f.clientX, f.clientY));
}, { passive: true });
area.addEventListener('touchmove', (e) => {
  if (mode !== 'play') return;
  if (e.cancelable) e.preventDefault();
  for (const f of Array.from(e.changedTouches)) swipes.get(f.identifier)?.move(f.clientX, f.clientY);
}, { passive: false });
for (const type of ['touchend', 'touchcancel'] as const) area.addEventListener(type, (e) => { for (const f of Array.from(e.changedTouches)) swipes.delete(f.identifier); });
addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; sound.wake(); if (touch) setTouch(false); if (mode === 'play' && !(e.target as HTMLElement).closest('button')) swipes.set(-1, new Swipe(half(e.clientX), e.clientX, e.clientY)); });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && mode === 'play') swipes.get(-1)?.move(e.clientX, e.clientY); });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') swipes.delete(-1); });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('handset')) return;
  if (party?.sheet) return;
  sound.wake();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') go(); else if (mode !== 'title') show('title'); return; }
  if (e.code === 'KeyM') { mute(); return; }
  const k = KEYS[e.code];
  if (!k) return;
  e.preventDefault();
  if (touch) setTouch(false);
  if (mode === 'play') { if (!e.repeat) slash(free(k[1]), ...TO[k[0]]); return; }
  const list = Array.from($(mode).querySelectorAll<HTMLElement>('button,a[href]')).filter((b) => b.getClientRects().length && !(b as HTMLButtonElement).disabled), now = document.activeElement as HTMLElement;
  (list.includes(now) ? ahead(list, now, TO[k[0]]) : $(mode).querySelector<HTMLElement>('[data-first]') ?? list[0])?.focus();
});

// ---- phones ------------------------------------------------------------------------------------
const tell = (side: number, word: Word) => { for (const r of all()) if (sideOf(r) === side) r.say(word); };
/** How many there are, and which side each has. */
function phones(): void {
  const n = all().length;
  $('phone-n').textContent = n ? (n > 1 ? T.joinedTwo : T.joined) : T.waiting;
  $('second').textContent = n === 1 ? T.second : '';
  $('phone-on').textContent = n ? (n > 1 ? T.joinedTwo : T.joined) : '';
  $('other').hidden = !n;
  document.body.classList.toggle('phone', !!n);
  for (const r of all()) r.say({ side: players === 2 ? sideOf(r) : null } satisfies Word);
  keysLine();
  dirty = true;
}
function invite(): void {
  const { code } = remotes!, cells = qr(link(code)), n = cells.length + 8;
  $('code').textContent = code;
  $('qr').innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${cells.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('')}"/></svg>`;
}
async function openDoor(): Promise<void> {
  show('phones');
  if (remotes || opening) return;
  opening = true;
  $('door').textContent = '';
  try {
    remotes = await Remotes.open(about());
    invite();
    phones();
    remotes.on('come', (r) => {
      sound.play('joined');
      // A second one makes it two players, but not in the middle of a round.
      if (all().length === 2 && mode !== 'play' && mode !== 'paused') setPlayers(2);
      if (mode === 'phones' && all().length >= players) show('title');
      phones();
      void r;
    });
    remotes.on('gone', () => { if (mode === 'play') pause(T.lostPhone); phones(); });
    remotes.on('away', (r) => { if (r.away && mode === 'play') pause(T.away); else if (mode === 'paused') $('why').textContent = all().some((o) => o.away) ? T.away : ''; });
    remotes.on('missed', (why) => { $('door').textContent = why === 'blocked' ? T.why.hostblocked : T.why[why]; });
    remotes.on('door', (open) => { $('door').textContent = open ? '' : T.why.offline; if (open) invite(); });
  } catch (e) { $('door').textContent = reason(e); if (!(e instanceof LanError)) console.warn(e); }
  opening = false;
}
/** Phones start, hold and go on with their large button. */
function readPhones(): void {
  view.point(0, null);
  for (const r of all()) {
    const s = r.swung(), side = sideOf(r);
    if (s && !r.away) slash(side, s.x, s.y, performance.now() - s.ago);
    if (r.hit('go')) { if (mode === 'play') { if (!endIn) pause(); } else if (mode === 'paused') go(); else if (!party?.sheet && sims.length + players > 0) start(); }
    r.flush();
  }
}

// ---- screens -------------------------------------------------------------------------------------
function show(next: Mode): void {
  mode = next;
  for (const id of ['title', 'phones', 'paused', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  document.body.classList.toggle('ingame', next === 'play' || next === 'paused');
  swipes.clear(); pad.clear(); waiting.forEach((w) => (w.length = 0));
  dirty = true;
  if (next === 'title' || next === 'phones') { sims = []; view?.reset(1); if (!touch) $(next).querySelector<HTMLElement>('[data-first]')?.focus(); }
}
function go(): void { if (all().some((r) => r.away)) return; show('play'); (document.activeElement as HTMLElement | null)?.blur(); loop.rest(); }
function pause(why = ''): void { show('paused'); $('why').textContent = why; $('on').focus(); }
/** Friends at this table, when a lobby is around the page, and the race for points with them. */
const party = location.hash.length > 1 ? null : Party.here<'blade', { level: Level }>({ game: online, begin: together, back: () => { away(); show('title'); }, lang: () => lang });
let race: Race | null = null;
function together({ seed, opts }: Deal<'blade', { level: Level }>): void { race = party!.playRace(rivals); level = opts.level; begin(seed, 1); rivals(); }
function away(): void { if (!race) return; race = null; party!.done(); rivals(); }
/** How many points the others have, on top while one plays and in full at the end. */
function rivals(): void {
  $('rivals').hidden = $('stand').hidden = !race;
  if (!race) return;
  const { order, first } = race;
  $('rivals').replaceChildren(...order.map((r) => { const e = document.createElement('span'), n = document.createElement('i'); e.classList.toggle('me', r.me); e.classList.toggle('gone', r.gone || r.out); n.style.background = r.color; e.append(n, `${r.name} ${r.far}`); return e; }));
  $('stand').textContent = [first ? fill(T.winner, first.me ? party!.you : first.name) : '', order.map((r, i) => `${i + 1}. ${r.name} ${fill(T.points, r.far)}`).join(' · ')].filter(Boolean).join('\n');
}
function start(): void {
  sound.wake();
  store();
  if (party) { away(); if (mode !== 'title') show('title'); party.ready('blade', { level }); return; }
  begin((Math.random() * 2 ** 31) | 0, players);
}
function begin(seed: number, n: number): void {
  // Two play for points and nobody is out before the other. The same goes for a race.
  sims = Array.from({ length: n }, () => new Sim(seed, level, n === 1 && !race));
  pay.begin(level);
  view.reset(n);
  loop.reset();
  endIn = 0;
  $('huds').replaceChildren(...sims.map((_, i) => { const d = document.createElement('div'); d.className = 'hud'; d.innerHTML = '<div class="health"><i></i></div><svg class="shield" viewBox="0 0 20 22"><path d="M10 0q5 3 10 3 0 13-10 19Q0 16 0 3q5 0 10-3"/></svg><b class="score">0</b><span class="row"></span>'; d.style.left = `${(i * 100) / n}%`; d.style.width = `${100 / n}%`; return d; }));
  hudWas = [];
  phones();
  go();
}
function finish(): void {
  const [a, b] = sims.map((s) => s.s), secs = Math.round(a.tick / HZ);
  if (!b) {
    const won = a.phase === 'won';
    scored({ g: 'slash', r: race ? 'done' : won ? 'won' : 'lost', u: 'points', n: [a.score], m: level, s: secs });
    $('done').dataset.end = won ? 'won' : 'lost';
    $('result').textContent = won ? T.won : T.lost;
    if (!race) pay.prize(value.prize(a));
  } else {
    scored({ g: 'slash', r: 'done', m: `${level} 2`, s: secs });
    $('done').dataset.end = 'won';
    $('result').textContent = a.score === b.score ? T.tie : fill(T.winner, T.sides[a.score > b.score ? 0 : 1]);
  }
  const rows = sims.map(({ s }) => [s.score, s.cuts, s.perfect, s.best, s.missed, s.wrong]), t = $('facts');
  t.replaceChildren();
  const row = (cells: string[], head = false) => { const r = document.createElement('tr'); cells.forEach((c, i) => { const d = document.createElement(i && !head ? 'td' : 'th'); d.textContent = c; r.append(d); }); t.append(r); };
  if (b) row(['', ...T.sides], true);
  T.facts.forEach((f, i) => row([f, ...rows.map((r) => String(r[i]))]));
  pay.show($('coins'));
  show('done');
  $('again').focus();
}

// ---- words -----------------------------------------------------------------------------------------
function mute(off = !sound.muted): void { sound.muted = off; $('sound').textContent = off ? T.soundOn : T.soundOff; }
/** `[A]` is a key and `{menu}` a button of a gamepad. */
function line(el: Element, text: string): void {
  el.replaceChildren(...text.split(/(\[.+?\]|\{.+?\})/).map((bit) => {
    if (!/^[[{]/.test(bit)) return bit;
    const k = document.createElement('kbd');
    if (bit[0] === '{') k.dataset.cap = bit.slice(1, -1); else k.textContent = cap(bit.slice(1, -1));
    return k;
  }));
}
/** How to cut, with what there is at hand. */
function keysLine(): void { for (const el of Array.from(document.querySelectorAll('.how-pc'))) line(el, all().length && players <= all().length ? T.swing : players === 2 ? T.twoKeys : T.keys); }
function setPlayers(n: number): void { players = n; for (const b of Array.from($('players').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(+b.dataset.n! === n)); if (remotes) phones(); else keysLine(); }
const store = () => keep('slash', { level, players, look });
function setLook(l: Look): void {
  look = view.look = l; dirty = true;
  document.body.classList.toggle('dark', l === 'dark');
  for (const b of Array.from($('looks').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.look === l));
  $('look').textContent = l === 'dark' ? T.toLight : T.toDark;
}
function setLevel(l: Level): void { level = l; for (const b of Array.from($('levels').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.level === l)); }
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'intro'];
  for (const el of Array.from(document.querySelectorAll('.how-gp'))) line(el, T.pad);
  document.title = name;
  $('name').setAttribute('aria-label', name);
  $('name').innerHTML = '<span aria-hidden="true"></span><span aria-hidden="true"></span>';
  for (const s of Array.from($('name').children)) s.textContent = name;
  $('pause').setAttribute('aria-label', T.paused);
  keysLine();
  pad.caps();
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
  mute(sound.muted);
}

// ---- the round ----------------------------------------------------------------------------------------
let hudWas: string[] = [];
function hud(): void {
  sims.forEach((sim, i) => {
    const { s } = sim, now = `${s.hp} ${s.score} ${s.row} ${s.shield}`, el = $('huds').children[i] as HTMLElement;
    if (hudWas[i] === now || !el) return;
    hudWas[i] = now;
    (el.querySelector('.health i') as HTMLElement).style.width = `${(s.hp / HEALTH) * 100}%`;
    el.querySelector('.health')!.classList.toggle('low', s.hp <= 30);
    el.querySelector('.shield')!.classList.toggle('on', s.shield);
    el.querySelector('.score')!.textContent = String(s.score);
    el.querySelector('.row')!.textContent = s.row > 1 ? `${s.row}${sim.times > 1 ? ` ×${sim.times}` : ''}` : '';
  });
}
/** Plays instead of the players, for tests and films. */
let driver: ((sim: Sim, side: number) => Cut[]) | null = null;
function step(): void {
  const now = performance.now();
  let score = -1;
  sims.forEach((sim, i) => {
    const cuts = driver ? driver(sim, i) : waiting[i].splice(0).map(({ x, y, at }) => ({ x, y, ago: Math.round(((now - at) * HZ) / 1000) }));
    sim.step(cuts);
    view.events(i, sim);
    for (const e of sim.events) {
      const hear = e.e === 'cut' ? (e.note.kind === 'gift' || e.note.kind === 'shield' ? e.note.kind : e.perfect ? 'perfect' : 'cut') : e.e === 'hurt' ? e.why : e.e === 'blocked' ? 'blocked' : null;
      if (hear) { sound.play(hear); tell(i, { hear }); for (const r of all()) if (sideOf(r) === i) r.rumble(e.e === 'hurt' ? 0.18 : e.e === 'blocked' ? 0.1 : 0.04); if (e.e === 'hurt' && pad.active) pad.rumble(0.6, 0.15); }
      else if (e.e === 'beat') { if (!i) sound.play(e.strong ? 'strong' : 'beat'); }
      else if (e.e !== 'cut' && e.e !== 'hurt' && e.e !== 'blocked' && (!i || e.e === 'air' || e.e === 'row' || e.e === 'kept')) sound.play(e.e);
      if (e.e === 'cut' && e.last && e.note.kind === 'boss') sound.play('burst');
      if (e.e === 'won' || e.e === 'lost') { endIn = e.e === 'won' ? 1.5 : 1; if (!i && race) { race.tell(sim.s.score, false, { out: true }); rivals(); } }
      if (e.e === 'cut' || e.e === 'kept') score = i ? score : sim.s.score;
    }
  });
  if (race && score >= 0 && !endIn) { race.tell(score); rivals(); }
  if (sims[0]) pay.made(value.made(sims[0].s));
}
function turn(dt: number): void {
  pad.read();
  readPhones();
  if (party?.sheet) menu.read(dt);
  else if (pad.pressed('menu')) { if (mode === 'play') pause(); else if (mode === 'paused') go(); else start(); }
  else if (pad.pressed('view')) mute();
  else if (mode === 'play') padCuts();
  else menu.read(dt);
  pad.flush();
  if (mode === 'play') {
    loop.steps(dt, step);
    for (const r of all()) if (sideOf(r) < sims.length) view.point(sideOf(r), r.point);
    hud();
    view.draw(sims, dt, endIn ? 1 : loop.between);
    if (endIn > 0 && (endIn -= dt) <= 0) { endIn = 0; finish(); }
  } else if (dirty) { dirty = false; view.draw(sims, 0, 1, false); }
}
const loop = new Loop(turn, HZ);

// ---- the start -------------------------------------------------------------------------------------------
const code = decodeURIComponent(location.hash.slice(1));
if (code) phone(code);
else void readCaps().then(() => {
  say();
  view = new View($<HTMLCanvasElement>('stage'));
  $('levels').replaceChildren(...LEVELS.map((l, i) => { const b = document.createElement('button'); b.textContent = T.levels[i]; b.dataset.level = l; b.addEventListener('click', () => { sound.wake(); sound.play('pick'); setLevel(l); }); return b; }));
  $('players').replaceChildren(...[T.one, T.two].map((t, i) => { const b = document.createElement('button'); b.textContent = t; b.dataset.n = String(i + 1); b.addEventListener('click', () => { sound.wake(); sound.play('pick'); setPlayers(i + 1); }); return b; }));
  $('looks').replaceChildren(...(Object.keys(LOOKS) as Look[]).map((l) => { const b = document.createElement('button'); b.textContent = T[l]; b.dataset.look = l; b.addEventListener('click', () => { sound.wake(); sound.play('pick'); setLook(l); store(); }); return b; }));
  // In a room of the lobby one plays against the others there.
  $('players').hidden = !!party;
  if (party) players = 1;
  setLevel(level); setPlayers(players); setLook(look);
  $('phone-in').hidden = !CAN;
  for (const [id, fn] of [['start', start], ['again', start], ['on', go], ['pause', () => pause()], ['phone-in', () => void openDoor()], ['phone-ok', () => show('title')], ['other', () => { for (const r of [...all()]) remotes!.remove(r); }], ['look', () => { setLook(look === 'dark' ? 'light' : 'dark'); store(); }], ['sound', () => mute()]] as const) $(id).addEventListener('click', () => { sound.wake(); fn(); });
  for (const id of ['back', 'leave']) $(id).addEventListener('click', () => { away(); show('title'); });
  ruled(mod, Sim, RULES);
  mods({ id: 'slash', samples, mod, party, loop, sound, keys: ['slash'], set: () => ({ slash: { level, players, look } }), put: beside('#start') });
  folds = fitted('title', { looks: 'look' });
  setTouch(touch);
  addEventListener('resize', () => { view.fit(); dirty = true; });
  addEventListener('blur', () => { if (mode === 'play' && !touch) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); dirty = true; });
  // For the tests, which look at the state and cannot wait for a whole round.
  Object.assign(globalThis, { slash: { words: T, party, get race() { return race; }, get remotes() { return remotes; }, get sims() { return sims; }, get sim() { return sims[0]; }, get mode() { return mode; }, view, turn, start, cut: slash, byHand(d: typeof driver) { loop.stop(); driver = d; }, drive(d: typeof driver) { driver = d; } } });
  show('title');
  loop.start();
});
