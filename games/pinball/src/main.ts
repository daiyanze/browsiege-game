// The page around the tables: choosing one, both flippers with keys, thumbs or a gamepad, the numbers beside it, and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:pinball';
import '../../../shared/content/saving';
import { Loop, Shell, keep, kept } from '../../../shared/engine';
import { guideButtons, shellGuide } from '../../../shared/content/inputs';
import { lines } from './guide';
import { Party, type Deal, type Race } from '../../../shared/online';
import { image } from '../../../shared/content/image';
import { Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import { SETTING_WORDS, gameSettings } from '../../../shared/content/settings';
import team from 'virtual:team';
import * as value from './coins';
import { HZ, LEVELS, TABLES, type Level, type TableId } from './data';
import { RULES } from './mods';
import { online, type Opts } from './online';
import { Sim, idle, type Input } from './sim';
import { music } from './music';
import { heard, sound } from './sound';
import { table } from './tables';
import { PAINT, View } from './view';
import { T, count, lang, name, short } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
let id: TableId = 'home', level: Level = 'normal', sim: Sim, view: View, endIn = 0, helpIn = 0;
const pay = new Pay(), last = kept('pinball');
/** The most points on each table, for each difficulty. */
const best: Record<string, number> = last.best && typeof last.best === 'object' ? { ...(last.best as Record<string, number>) } : {};
if (TABLES.includes(last.table as TableId)) id = last.table as TableId;
if (LEVELS.includes(last.level as Level)) level = last.level as Level;
const save = (): void => keep('pinball', { table: id, level, best, whole: view.whole });

// ---- both hands ----------------------------------------------------------------------
/** Which fingers are down, and on which half. */
const fingers = new Map<number, 'left' | 'right'>();
/** What was only touched for a moment still counts for one step. */
let taps = { left: false, right: false }, shove: Input['push'] = null;
const party = Party.here<number, Opts>({ game: online, begin: together, back: () => { away(); shell.show('title'); }, lang: () => lang });
const settings = gameSettings('pinball', [sound], () => { sound.wake(); sound.play('bump'); });
const shell = new Shell({ title: $('title'), paused: $('paused'), done: $('done') }, {
  up: {}, down: {},
  left: { keys: ['ArrowLeft', 'KeyZ', 'KeyA', 'ShiftLeft'], pad: ['l1', 'l2', 'left'] },
  right: { keys: ['ArrowRight', 'Slash', 'KeyD', 'ShiftRight'], pad: ['r1', 'r2', 'east'] },
  plunge: { keys: ['Space', 'ArrowDown', 'KeyS'], pad: ['south', 'down'] },
  push: { keys: ['ArrowUp', 'KeyW'], pad: ['west', 'up'] },
  pushL: { keys: ['KeyQ'] }, pushR: { keys: ['KeyE'] },
  eye: { keys: ['KeyV'], pad: ['north'], run: () => { if (shell.playing || controls.device !== 'pad') whole(); } },
  mute: { keys: ['KeyM'], pad: ['view'], run: () => { settings.muted = !settings.muted; } },
}, {
  save: 'pinball-keys',
  front: () => guide.front ?? settings.front ?? party?.sheet ?? null,
  back: () => { if (guide.close()) return; if (settings.front) settings.close(); else party?.back(); },
  change(now) {
    document.body.classList.toggle('playing', now === 'play');
    document.body.classList.toggle('ingame', now !== 'title');
    fingers.clear(); taps = { left: false, right: false }; shove = null;
    if (now === 'title' && view) { paint(id); chosen(); }
  },
  hints: device,
});
const { controls } = shell;
const help = shellGuide(shell, () => lines(T), () => !settings.front && !party?.sheet), { guide } = help;
function device(): void {
  document.body.classList.toggle('touch', shell.device === 'touch');
  document.body.classList.toggle('gamepad', shell.device === 'pad');
  if (shell.device === 'pad') sound.wake();
  hints();
  if (view && sim) room();
}
const area = document.body;
// On the body and not on the window: Safari on a phone sends no touches into a framed page that only listens on its window.
area.addEventListener('touchstart', (e) => {
  if (!shell.playing || (e.target as HTMLElement).closest('button')) return;
  sound.wake();
  for (const f of Array.from(e.changedTouches)) { const side = f.clientX < innerWidth / 2 ? 'left' : 'right'; fingers.set(f.identifier, side); taps[side] = true; }
}, { passive: true });
area.addEventListener('touchmove', (e) => { if (shell.playing && e.cancelable) e.preventDefault(); }, { passive: false });
const lift = (e: TouchEvent): void => { for (const f of Array.from(e.changedTouches)) fingers.delete(f.identifier); };
area.addEventListener('touchend', lift);
area.addEventListener('touchcancel', lift);
/** Plays instead of the player, for tests and films. */
let driver: ((sim: Sim) => Input) | null = null;
function read(): Input {
  if (driver) return driver(sim);
  const held = Array.from(fingers.values()), i = idle(), side = controls.pad.active ? Math.sign(Math.round(controls.pad.left.x)) as -1 | 0 | 1 : 0;
  i.left = controls.down('left') || taps.left || held.includes('left');
  i.right = controls.down('right') || taps.right || held.includes('right');
  i.pull = controls.down('plunge') || held.includes('right');
  i.push = shove ?? (controls.hit('push') ? side : controls.hit('pushL') ? -1 : controls.hit('pushR') ? 1 : null);
  taps = { left: false, right: false }; shove = null;
  controls.flush();
  return i;
}
/** Towards the middle, away from where the lowest ball is about to go out. */
function nudge(): void { if (!shell.playing) return; const b = [...sim.s.balls].sort((p, q) => q.y - p.y)[0]; shove = !b ? 0 : b.x < 20 ? 1 : b.x > 73 ? -1 : 0; }
function whole(): void { if (!sim || shell.now === 'title') return; view.whole = !view.whole; room(); save(); }

// ---- a game ------------------------------------------------------------------------------
let race: Race | null = null, told = 0, tellIn = 0;
function together({ seed, opts }: Deal<number, Opts>): void { race = party!.playRace(rivals); told = 0; id = opts.table; level = opts.level; begin(seed); rivals(); }
function away(): void { if (!race) return; race = null; party!.done(); rivals(); }
/** What the others have, beside the table while one plays and in full at the end. */
function rivals(): void {
  $('rivals').hidden = $('stand').hidden = !race;
  if (!race) return;
  const { order, first } = race;
  $('rivals').replaceChildren(...order.map((r) => { const e = document.createElement('span'), n = document.createElement('i'); e.classList.toggle('me', r.me); e.classList.toggle('gone', r.gone || r.out); n.style.background = r.color; e.append(n, `${r.name} ${count(r.far)}`); return e; }));
  $('stand').textContent = [first ? T.first(first.name) : '', order.map((r, i) => `${i + 1}. ${r.name} ${count(r.far)}`).join(' · ')].filter(Boolean).join('\n');
}
function start(): void {
  sound.wake(); save();
  if (party) { away(); party.ready(0, { table: id, level }); return; }
  begin((Math.random() * 2 ** 31) | 0);
}
function begin(seed: number): void {
  sim = new Sim(seed, id, level);
  pay.begin(level); view.reset(); loop.reset();
  endIn = 0; helpIn = 0;
  for (const k of Object.keys(shown)) delete shown[k];
  paint(id);
  $('aims').replaceChildren(...sim.t.tasks.map(() => { const d = document.createElement('div'); d.className = 'aim'; d.append(document.createElement('span'), document.createElement('b')); return d; }));
  shell.show('play');
  hud(); room();
  view.cam = Math.max(0, sim.t.h - (innerHeight - view.room.top - view.room.bottom) / view.k);
}
/** Where the table may be: under the numbers where the window is upright, else beside them. */
function room(): void {
  const r = $('side').getBoundingClientRect(), up = innerWidth < innerHeight && innerWidth <= 820, touch = shell.device === 'touch', b = $('btns').getBoundingClientRect();
  const beside = up ? 0 : Math.max(r.right + 10, 0), other = up ? 0 : Math.max(innerWidth - b.left + 6, touch ? innerWidth - $('push').getBoundingClientRect().left + 8 : 0, race ? innerWidth - $('rivals').getBoundingClientRect().left + 8 : 0);
  view.room = up ? { left: 0, right: 0, top: r.bottom + 6, bottom: 0 } : { left: beside, right: Math.min(other, innerWidth * 0.3), top: 0, bottom: 0 };
  // In the middle of the window where there is space for that.
  if (!up && innerWidth - 2 * beside > innerHeight * 0.6) view.room.right = Math.max(view.room.right, beside);
  view.fit(sim.t);
  const was = view.whole; view.whole = false; view.fit(sim.t); const more = view.follows(sim.t); view.whole = was; view.fit(sim.t);
  $('eye').hidden = !more;
  $('help').style.setProperty('--mid', `${view.spot(46.5, 0)[0]}px`);
}
function finish(): void {
  const { s } = sim, secs = Math.round(s.tick / HZ), key = `${id} ${level}`, top = s.score > (best[key] ?? 0);
  if (top) best[key] = s.score;
  save();
  scored({ g: 'pinball', r: s.clears ? 'won' : 'lost', u: 'points', n: [s.score], m: key, s: secs });
  $('done').dataset.end = s.clears ? 'won' : 'lost';
  $('result').textContent = s.clears ? T.clear : T.over;
  $('sum').textContent = count(s.score);
  $('record').hidden = !top || !s.score;
  pay.prize(value.prize(s));
  const facts: [string, string][] = [[T.best, count(best[key] ?? 0)], [T.done, `${s.tasks}`], [T.time, T.took(Math.floor(secs / 60), secs % 60)]];
  $('facts').replaceChildren(...facts.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  pay.show($('coins'));
  shell.show('done');
}

// ---- words and numbers ---------------------------------------------------------------------
/** `{left}` is the key or button that an action has now. */
function line(el: Element, text: string): void {
  el.replaceChildren(...text.split(/(\{.+?\})/).map((bit) => {
    if (bit[0] !== '{') return bit;
    const k = document.createElement('kbd');
    k.dataset.act = { pull: 'plunge' }[bit.slice(1, -1)] ?? bit.slice(1, -1);
    return k;
  }));
}
function hints(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-line]'))) line(el, T[el.dataset.line as 'keys']);
  controls.caps();
  helpIn = -1;
}
const shown: Record<string, string> = {};
/** Only what is new goes into the page. */
function put(key: string, text: string, write: () => void): void { if (shown[key] !== text) { shown[key] = text; write(); } }
function hud(): void {
  const { s } = sim;
  put('score', count(s.score), () => { $('score').textContent = shown.score; });
  put('left', `${s.left}`, () => { $('left').setAttribute('aria-label', `${T.balls}: ${s.left}`); $('left').replaceChildren(...Array.from({ length: Math.min(8, Math.max(s.left, 1)) }, (_, i) => { const e = document.createElement('i'); e.classList.toggle('gone', i >= s.left); return e; })); });
  put('times', s.mult > 1 ? T.mult(s.mult) : '', () => { $('times').hidden = !shown.times; $('times').textContent = shown.times; });
  put('keep', s.save > 0 && !sim.ready ? `↺ ${Math.ceil(s.save)}` : '', () => { $('keep').hidden = !shown.keep; $('keep').textContent = shown.keep; });
  sim.t.tasks.forEach((k, i) => { const n = sim.need(i), d = Math.min(n, s.done[i]); put(`aim${i}`, `${d}/${n}`, () => { const e = $('aims').children[i] as HTMLElement; e.classList.toggle('ok', d >= n); e.style.setProperty('--done', String(d / n)); e.children[0].textContent = short(k.tag, n); e.children[1].textContent = `${d}/${n}`; }); });
  // How to shoot, for as long as the ball waits and nobody has pulled yet.
  const wait = sim.ready && !s.pull && shell.playing;
  if (helpIn < 0 || (wait === $('help').hidden)) { helpIn = 0; $('help').hidden = !wait; if (wait) { line($('help'), shell.device === 'touch' ? T.pullTouch : T.pull); controls.caps($('help')); } }
}
/** The page takes the colours of the table. */
function paint(t: TableId): void { const p = PAINT[t], { style } = document.documentElement; for (const k of ['floor', 'side', 'top', 'glow', 'pop'] as const) style.setProperty(`--${k}`, p[k]); style.setProperty('--on', ['firewall', 'servers', 'loading', 'feed', 'router', 'scroll'].includes(t) ? '#0b0f1a' : '#fff'); }
function chosen(): void {
  for (const b of Array.from($('tables').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.table === id));
  for (const b of Array.from($('levels').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.level === level));
  const top = best[`${id} ${level}`];
  $('about').textContent = T.tables[id][1];
  $('goals').replaceChildren(...[...table(id).tasks.map((k) => T.tasks[k.tag]!(k.n)), ...(top ? [`${T.best} ${count(top)}`] : [])].map((t) => { const i = document.createElement('i'); i.textContent = t; return i; }));
}
function cards(): void { for (const b of Array.from($('tables').children) as HTMLElement[]) { const c = b.querySelector('canvas')!, w = c.clientWidth; if (w) view.card(b.dataset.table as TableId, c, w, w * 1.8); } }
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'intro'];
  hints();
  $('name').textContent = document.title = name;
  $('push').textContent = T.push;
  $('pause').setAttribute('aria-label', T.paused); $('eye').setAttribute('aria-label', T.eye);
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
  $('sound').textContent = SETTING_WORDS[lang].title;
}

// ---- the clock ---------------------------------------------------------------------------------
const said = { task: T.task, clear: T.clear, tilt: T.tilt, saved: T.saved, multi: T.multi };
function step(): void {
  sim.step(read());
  view.events(sim, said);
  for (const e of sim.events) {
    const n = e.e === 'hit' ? e.tag : e.e;
    if (heard(n)) sound.play(n, e.e === 'knock' ? 0.25 + e.hard * 0.75 : 1);
    if (e.e === 'hit' && (e.tag === 'bump' || e.tag === 'sling' || e.tag === 'core')) controls.rumble(0.25, 0.04);
    if (e.e === 'tilt' || e.e === 'lost') controls.rumble(0.7, 0.25);
    if (e.e === 'over') { endIn = 1.2; race?.tell(sim.s.score, false, { more: sim.s.tasks, out: true }); rivals(); }
  }
  pay.made(value.made(sim.s));
  // Not at every point: a few times a second is enough for the others.
  if (race && (tellIn -= 1 / HZ) <= 0 && sim.s.score !== told) { tellIn = 0.4; race.tell((told = sim.s.score), false, { more: sim.s.tasks }); rivals(); }
}
function turn(dt: number): void {
  music.page('game');
  const waits = (shell.now === 'title' || shell.now === 'done') && !guide.front && !settings.front && !party?.sheet;
  shell.read(dt);
  if (waits && controls.pad.pressed('menu')) start();
  if (shell.now === 'title' || !sim) return;
  if (shell.going) {
    loop.steps(dt, step);
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    hud();
  }
  if (loop.due(shell.going)) view.draw(sim, shell.going ? dt : 0, shell.going ? loop.between : 1);
}
const loop = new Loop(turn, HZ);

// ---- the start ---------------------------------------------------------------------------------------
void image(team).then((sheet) => {
  view = new View($<HTMLCanvasElement>('stage'), sheet);
  view.whole = last.whole === true;
  say();
  $('tables').replaceChildren(...TABLES.map((t) => {
    const b = document.createElement('button'), n = document.createElement('b');
    b.dataset.table = t; n.textContent = T.tables[t][0];
    b.append(document.createElement('canvas'), n);
    b.addEventListener('click', () => { sound.wake(); sound.play('pick'); id = t; paint(t); chosen(); });
    b.addEventListener('dblclick', start);
    return b;
  }));
  $('levels').replaceChildren(...LEVELS.map((l) => { const b = document.createElement('button'); b.textContent = T.levels[l]; b.dataset.level = l; b.addEventListener('click', () => { sound.wake(); sound.play('pick'); level = l; chosen(); }); return b; }));
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('on').addEventListener('click', () => shell.resume());
  $('pause').addEventListener('click', () => shell.pause());
  $('eye').addEventListener('click', () => whole());
  $('push').addEventListener('pointerdown', nudge);
  $('sound').addEventListener('click', () => settings.open());
  settings.page(controls, { left: T.left, right: T.right, plunge: T.plunge, push: T.push, pushL: T.pushL, pushR: T.pushR, eye: T.eye }, true);
  for (const b of ['other', 'leave']) $(b).addEventListener('click', () => { away(); shell.show('title'); cards(); });
  device();
  addEventListener('resize', () => { if (shell.now === 'title') cards(); if (sim) room(); });
  // For the tests, which look at the state and cannot wait for a whole game.
  Object.assign(globalThis, { pinball: { words: T, party, settings, controls, sound, view, turn, start, get race() { return race; }, get sim() { return sim; }, set sim(v: Sim) { sim = v; }, get mode() { return shell.now; }, byHand(d: typeof driver) { loop.stop(); driver = d; }, set driver(d: typeof driver) { driver = d; } } });
  shell.show('title');
  cards();
  ruled(mod, Sim, RULES);
  mods({ id: 'pinball', samples, mod, party, loop, sound, keys: ['pinball', 'pinball-keys'], set: () => ({ pinball: { table: id, level } }) });
  guideButtons(help, '#on');
  loop.start();
});
