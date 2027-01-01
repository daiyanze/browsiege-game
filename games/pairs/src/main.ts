// The page around the tabs: choosing a level, joining them with a finger, the mouse, keys or a gamepad, and the end.
import { mod } from './mod';
import { beside, mods, ruled } from '../../../shared/mods';
import samples from 'mods:pairs';
import '../../../shared/content/saving';
import { Loop, Notice, Shell, keep, kept } from '../../../shared/engine';
import { Party, type Deal, type Race } from '../../../shared/online';
import { fitted } from '../../../shared/content/fit';
import { keyNames } from '../../../shared/content/guide';
import { guideButtons, shellGuide } from '../../../shared/content/inputs';
import { Pay } from '../../../shared/content/pay';
import { bestKey, scored, scores } from '../../../shared/content/scores';
import { SETTING_WORDS, gameSettings } from '../../../shared/content/settings';
import * as value from './coins';
import { lines } from './guide';
import { HARDS, HZ, LEVELS, PAGE, ROW, keeps, type Hard } from './data';
import { FACES, drawIcon } from './icons';
import { far, online, type Opts } from './online';
import { Sim, type Input } from './sim';
import { music } from './music';
import { heard, sound } from './sound';
import { View, type Seen } from './view';
import { T, lang, name, type Look } from './words';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
let sim: Sim, level = 1, hard: Hard = 'normal', endIn = 0, look: Look = 'auto', page = 0;
const LOOKS: Look[] = ['auto', 'light', 'dark'];
const pay = new Pay();
/** The most stars of each level, by its number. */
const stars: number[] = Array(LEVELS.length + 1).fill(0);
{
  const last = kept('pairs');
  if (HARDS.includes(last.hard as Hard)) hard = last.hard as Hard;
  if (LOOKS.includes(last.look as Look)) look = last.look as Look;
  if (Array.isArray(last.stars)) last.stars.slice(0, stars.length).forEach((n, i) => { if ([1, 2, 3].includes(n)) stars[i] = n; });
  if (Number.isInteger(last.level)) level = Math.max(1, Math.min(open(), last.level as number));
}
function save(): void { keep('pairs', { level, hard, stars, look }); }
/** The highest level one may play: the one after those that are done. */
function open(): number { let n = 1; while (n < LEVELS.length && stars[n]) n++; return n; }

/** Friends at this table, when a lobby is around the page, and the race through one level with them. */
const party = Party.here<null, Opts>({ game: online, begin: together, back: () => { away(); shell.show('title'); }, lang: () => lang });
const settings = gameSettings('pairs', [sound], () => { sound.wake(); sound.play('pick'); });
const view = new View($<HTMLCanvasElement>('stage'), $('room'));
const shell = new Shell({ title: $('title'), paused: $('paused'), done: $('done') }, {
  take: { keys: ['Enter', 'Space', 'NumpadEnter'], pad: ['south'] },
  drop: { keys: ['Backspace'], pad: ['east'] },
  hint: { keys: ['KeyH'], pad: ['west'], run: () => ask('hint') },
  shuffle: { keys: ['KeyR'], pad: ['north'], run: () => ask('shuffle') },
  mute: { keys: ['KeyM'], pad: ['view'], run: () => { settings.muted = !settings.muted; } },
}, {
  save: 'pairs-keys', names: keyNames(),
  front: () => guide.front ?? settings.front ?? party?.sheet ?? null,
  back: () => { if (guide.close()) return; if (settings.front) settings.close(); else party?.back(); },
  change(now) {
    document.body.classList.toggle('playing', now === 'play');
    document.body.classList.toggle('ingame', now === 'play');
    todo = {}; held = null;
    if (now === 'paused') $('about').textContent = about();
    $('stage').hidden = now !== 'play';
    // The window or the look may have changed on another page, where the board has no size.
    if (now === 'play') again();
  },
  hints: device,
});
const { controls } = shell;
const help = shellGuide(shell, () => lines, () => !settings.front && !party?.sheet), { guide } = help;
function device(): void {
  if (shell.device === 'pad') sound.wake();
  if (shell.device === 'touch') view.cursor = null;
  hints();
}

// ---- joining ------------------------------------------------------------------------------
/** What the player wants of the next step. */
let todo: Input = {};
function ask(what: 'hint' | 'shuffle'): void { if (waits) tell(''); if (shell.playing && sim.s.phase === 'play' && sim.s[`${what}s`] > 0) todo = { [what]: true }; }
function pick(id: number | null): void {
  if (waits) tell('');
  if (id === null || sim.s.phase !== 'play') { if (view.picked !== null) sound.play('drop'); view.picked = null; return; }
  const p = sim.find(id), t = sim.s.at[p], q = view.picked === null ? -1 : sim.find(view.picked);
  if (!t) return;
  if (t.cover) { view.shake(id); sound.play('wrong'); return; }
  if (p === q) { view.picked = null; sound.play('drop'); return; }
  if (q >= 0 && sim.goes(q, p)) { todo = { pair: [view.picked!, id] }; return; }
  // Another picture is just another choice. The same one with no way to it is worth a word.
  if (q >= 0 && sim.s.at[q]!.k === t.k) { view.shake(view.picked!, id); sound.play('wrong'); say(T.far, 1.6); } else sound.play('pick');
  view.picked = id;
}
// By the pointer and not by click: a phone tells of that later. The body hears it, or an iPhone sends nothing into a frame.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
$('stage').addEventListener('pointerdown', (e) => {
  if (!shell.playing || e.button) return;
  sound.wake();
  view.cursor = null;
  pick(view.tile(e.clientX, e.clientY));
});
/** The direction that is held, and when it goes on by itself. */
let held: { side: string; t: number } | null = null;
const SIDES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
function steer(dt: number): void {
  if (!shell.playing) return;
  const side = (Object.keys(SIDES) as (keyof typeof SIDES)[]).find((d) => controls.hit(d)) ?? (held && controls.down(held.side as 'up') ? held.side as 'up' : null);
  if (!side) held = null;
  else if (!held || held.side !== side || controls.hit(side) || (held.t -= dt) <= 0) { held = { side, t: held?.side === side && !controls.hit(side) ? 0.09 : 0.3 }; const [x, y] = SIDES[side]; view.go(sim, x, y); sound.play('step'); }
  if (controls.hit('take')) { sound.wake(); if (view.cursor === null) view.go(sim, 0, 0); else pick(sim.s.at[view.cursor]?.id ?? null); }
  if (controls.hit('drop')) pick(null);
  controls.flush();
}
/** Plays instead of the player, for tests and films. */
let driver: ((sim: Sim) => Input) | null = null;

// ---- rounds ---------------------------------------------------------------------------------
let race: Race | null = null, told = 0;
function together({ seed, opts }: Deal<null, Opts>): void { race = party!.playRace(rivals); told = 0; level = opts.level; hard = opts.hard; begin(seed); rivals(); }
function away(): void { if (!race) return; race = null; party!.done(); rivals(); }
/** Where the others are, on top while one plays and in full at the end. */
function rivals(): void {
  $('rivals').hidden = $('stand').hidden = !race;
  document.body.classList.toggle('race', !!race);
  if (!race) return;
  const { order, first } = race;
  $('rivals').replaceChildren(...order.map((r) => { const e = document.createElement('span'), n = document.createElement('i'); e.classList.toggle('me', r.me); e.classList.toggle('gone', r.gone || r.out); n.style.background = r.color; e.append(n, `${r.name} ${r.far}%`); return e; }));
  $('stand').textContent = [first ? (first.done ? party!.first(first.id) : party!.longest(first.id)) : '', order.map((r, i) => `${i + 1}. ${r.name} ${r.done ? T.secs(Math.round(r.done)) : `${r.far}%`}`).join(' · ')].filter(Boolean).join('\n');
}
function start(): void {
  sound.wake();
  save();
  if (party) { away(); party.ready(null, { level, hard }); return; }
  begin((Math.random() * 2 ** 31) | 0);
}
function begin(seed: number): void {
  sim = new Sim(seed, level, hard);
  pay.begin(hard);
  loop.reset();
  endIn = 0; todo = {};
  for (const k of Object.keys(shown)) delete shown[k];
  $('level').textContent = T.level(level);
  shell.show('play');
  notice.clear();
  if (race) rivals();
  view.reset(sim);
  rule();
  tell(about());
}
/** What is new in a level stands in front of the tabs before the clock runs, until one begins. */
let waits = 0;
function tell(text: string): void { waits = text ? 5 : 0; $('tell').hidden = !text; $('tell').textContent = text; }
/** What is special about this level. */
function about(): string {
  const { move, cover, pins, walls } = LEVELS[level - 1];
  return [keeps(move) ? T.turns : T.moves[view.seen(move)], cover ? T.cover : '', pins ? T.pin : '', walls ? T.wall : ''].filter(Boolean).join('\n');
}
function finish(): void {
  const s = sim.s, won = s.phase === 'won', secs = Math.round(s.tick / HZ), m = `${level} ${hard}`, last = scores().totals.pairs?.best[bestKey({ u: 'time', m })];
  scored({ g: 'pairs', r: won ? 'won' : 'lost', ...(won ? { u: 'time' as const, n: [secs] } : {}), m, s: secs });
  $('done').dataset.end = s.phase;
  $('result').textContent = !won ? T.lost : level === LEVELS.length ? T.all : T.won;
  $('stars').hidden = !won;
  $('stars').setAttribute('aria-label', T.stars(sim.stars));
  $('stars').innerHTML = [1, 2, 3].map((n) => `<svg viewBox="0 0 24 24"${sim.stars >= n ? ' class="on"' : ''}><path d="M12 1.500l3.200 6.900 7.500.9-5.500 5.200 1.400 7.400L12 18.200l-6.600 3.700 1.400-7.400L1.300 9.300l7.500-.9z"/></svg>`).join('');
  pay.prize(value.prize(s));
  const facts: [string, string][] = won ? [[T.facts.time, T.secs(secs)], [T.facts.rest, T.secs(Math.floor(s.rest / HZ))]] : [[T.facts.pairs, `${s.all - s.left} / ${s.all}`]];
  facts.push([T.facts.score, String(s.score)], [T.facts.row, String(s.best)]);
  if (won && last && !mod) facts.push([T.facts.best, T.secs(Math.min(last, secs))]);
  $('facts').replaceChildren(...facts.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  pay.show($('coins'));
  if (won && sim.stars > stars[level]) { stars[level] = sim.stars; save(); }
  // What comes first is what one most likely wants now.
  const on = won && level < LEVELS.length;
  $('next').hidden = !on;
  $('again').className = on ? 'plain' : 'big';
  for (const [id, first] of [['next', on], ['again', !on]] as const) $(id).toggleAttribute('data-first', first);
  shell.show('done');
}

// ---- words ------------------------------------------------------------------------------------
/** `[x]` is an action or a key and `{x}` a button of a gamepad. */
function line(el: Element, text: string): void {
  // Once a side has another key its arrow is gone, so the hint must not name the arrows any more.
  if (!(['Up', 'Down', 'Left', 'Right'] as const).every((d) => controls.keys(d.toLowerCase() as 'up').includes(`Arrow${d}`, 1))) text = text.replace(/\] ?(或方向键|or arrows|ou flèches|oder Pfeile|ou setas)/, ']');
  el.replaceChildren(...text.split(/(\[.+?\]|\{.+?\})/).map((bit) => {
    if (!/^[[{]/.test(bit)) return bit;
    const k = document.createElement('kbd'), is = bit.slice(1, -1);
    if (bit[0] === '{') k.dataset.cap = is; else if (is === 'Esc') k.textContent = is; else if (is === 'move') k.textContent = controls.cap('move', 'keys'); else k.dataset.act = is;
    return k;
  }));
}
function hints(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-line]'))) line(el, T[el.dataset.line as 'keys']);
  controls.caps();
}
const notice = new Notice((text) => { $('say').textContent = text; });
function say(text: string, secs = 2.2): void { notice.say(text, secs); }
const ARROWS: Record<Seen, string> = {
  none: '', down: 'M12 3v17M5 13l7 7 7-7', up: 'M12 21V4M5 11l7-7 7 7', left: 'M21 12H4M11 5l-7 7 7 7', right: 'M3 12h17M13 5l7 7-7 7',
  apartX: 'M10 12H2M6 8l-4 4 4 4M14 12h8M18 8l4 4-4 4', apartY: 'M12 10V2M8 6l4-4 4 4M12 14v8M8 18l4 4 4-4', inX: 'M1.500 12h8M6 8l4 4-4 4M22.500 12h-8M18 8l-4 4 4 4', inY: 'M12 1.500v8M8 6l4 4 4-4M12 22.500v-8M8 18l4-4 4 4',
};
/** Where the rest goes, beside the buttons. */
function rule(): void {
  const turns = keeps(LEVELS[level - 1].move), now = view.seen(sim.move);
  $('rule').hidden = now === 'none';
  $('rule').querySelector('path')!.setAttribute('d', ARROWS[now]);
  // On a phone there is only room for the arrows.
  $('rule').title = $('rule').querySelector('span')!.textContent = turns ? T.turns : T.moves[now];
}
function levels(): void {
  const most = party ? LEVELS.length : open();
  for (const b of Array.from($('levels').children) as HTMLButtonElement[]) {
    const n = +b.dataset.level!, i = b.querySelector('i')!, got = document.createElement('b');
    b.disabled = n > most;
    b.hidden = Math.floor((n - 1) / PAGE) !== page;
    b.setAttribute('aria-pressed', String(n === level));
    b.setAttribute('aria-label', `${T.level(n)}, ${b.disabled ? T.locked : T.stars(stars[n])}`);
    got.textContent = '★'.repeat(stars[n]);
    i.replaceChildren(...(b.disabled ? [] : [got, '☆'.repeat(3 - stars[n])]));
  }
  const from = page * PAGE + 1, to = Math.min(LEVELS.length, from + PAGE - 1);
  $('part').textContent = `${from}–${to}  ★ ${stars.slice(from, to + 1).reduce((a, b) => a + b, 0)}/${(to - from + 1) * 3}`;
  ($('before') as HTMLButtonElement).disabled = !page; ($('after') as HTMLButtonElement).disabled = to === LEVELS.length;
  for (const b of Array.from($('hards').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.hard === hard));
}
/** Turns to the page with the level that is chosen. */
function turnTo(n = Math.floor((level - 1) / PAGE)): void { page = Math.max(0, Math.min(Math.ceil(LEVELS.length / PAGE) - 1, n)); levels(); }

// ---- light and dark ---------------------------------------------------------------------------
const night = matchMedia('(prefers-color-scheme:dark)');
const SIGNS: Record<Look, string> = { auto: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6a6 6 0 0 1 0 12z', light: 'M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.600 4.6l2.100 2.100M17.300 17.3l2.100 2.100M19.400 4.6l-2.100 2.100M6.700 17.3l-2.100 2.100M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', dark: 'M14 3a9.5 9.5 0 1 0 7 12.5A8 8 0 0 1 14 3z' };
function dress(): void {
  const dark = look === 'dark' || (look === 'auto' && night.matches), day = FACES[dark ? 'dark' : 'light'];
  document.documentElement.dataset.look = dark ? 'dark' : 'light';
  view.dark = dark;
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('.look'))) { b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${SIGNS[look]}"/></svg><span>${T.looks[look]}</span>`; b.setAttribute('aria-label', `${T.look}: ${T.looks[look]}`); b.dataset.is = look; }
  for (const c of Array.from(document.querySelectorAll<HTMLCanvasElement>('h1 canvas'))) {
    const g = c.getContext('2d')!;
    c.width = c.height = 192;
    g.fillStyle = day.line; g.beginPath(); g.roundRect(4, 4, 184, 184, 36); g.fill();
    g.fillStyle = day.edge; g.beginPath(); g.roundRect(8, 8, 176, 176, 32); g.fill();
    g.fillStyle = day.face; g.beginPath(); g.roundRect(8, 8, 176, 160, 32); g.fill();
    g.translate(96, 88); drawIcon(g, 0, 124, day);
  }
  again();
}
/** Measures and draws the board anew. */
function again(): void { if (!sim || shell.now !== 'play') return; view.fit(sim); rule(); view.draw(sim, 0); }
night.addEventListener('change', dress);
function words(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'intro'];
  hints();
  $('name').textContent = document.title = name;
  $('pause').setAttribute('aria-label', T.paused);
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
  $('sound').textContent = SETTING_WORDS[lang].title;
}

// ---- around the board ---------------------------------------------------------------------------
const shown: Record<string, string | number> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function hud(dt: number): void {
  const { s } = sim, share = Math.round((s.rest / s.time) * 500) / 5;
  put('secs', T.secs(Math.ceil(s.rest / HZ)));
  if (shown.fill !== share) { shown.fill = share; $('fill').style.width = `${share}%`; }
  $('clock').classList.toggle('late', s.rest < 10 * HZ);
  put('score', String(s.score)); put('hints', String(s.hints)); put('shuffles', String(s.shuffles));
  ($('hint') as HTMLButtonElement).disabled = !s.hints; ($('shuffle') as HTMLButtonElement).disabled = !s.shuffles;
  notice.step(dt);
}
function step(): void {
  sim.step(driver ? driver(sim) : todo);
  todo = {};
  if (!sim.events.length) return;
  view.events(sim);
  for (const e of sim.events) {
    if (e.e === 'pair') { sound.play(`pair${Math.min(5, e.row)}` as 'pair1'); if (e.row >= ROW.from) say(`${T.row(e.row)} ${T.plus(ROW.gives)}`, 1.2); } else if (heard(e.e)) sound.play(e.e);
    if (e.e === 'shuffled' && e.free) say(T.free, 2.6);
    if (e.e === 'late') say(T.late, 1.6);
    if (e.e === 'won' || e.e === 'lost') { race?.tell(far(sim.s), e.e === 'won', { more: sim.s.score, out: e.e === 'lost' }); rivals(); endIn = e.e === 'won' ? 0.9 : 0.6; }
  }
  if (sim.events.some((e) => e.e === 'pair')) rule();
  if (race && far(sim.s) !== told) { race.tell((told = far(sim.s)), false, { more: sim.s.score }); rivals(); }
  pay.made(value.made(sim.s));
}
function turn(dt: number): void {
  music.page('game');
  const idle = (shell.now === 'title' || shell.now === 'done') && !guide.front && !settings.front && !party?.sheet;
  shell.read(dt);
  if (idle && controls.pad.pressed('menu')) (shell.now === 'done' && !$('next').hidden ? next : start)();
  if (!sim || shell.now !== 'play') return;
  steer(dt);
  if (waits && ((waits -= dt) <= 0 || driver)) tell('');
  if (!waits) loop.steps(dt, step);
  hud(dt);
  if (loop.due(view.busy)) view.draw(sim, dt);
  if (endIn > 0 && (endIn -= dt) <= 0) finish();
}
const loop = new Loop(turn, HZ);
function next(): void { level = Math.min(LEVELS.length, level + 1); start(); }

// ---- the start ---------------------------------------------------------------------------------------
words();
dress();
for (const b of Array.from(document.querySelectorAll<HTMLElement>('.look'))) b.addEventListener('click', () => { sound.wake(); sound.play('pick'); look = LOOKS[(LOOKS.indexOf(look) + 1) % 3]; save(); dress(); });
$('levels').append(...LEVELS.map((_, i) => {
  const b = document.createElement('button'), n = document.createElement('span'), s = document.createElement('i');
  b.dataset.level = String(i + 1); n.textContent = String(i + 1); b.append(n, s);
  b.addEventListener('click', () => { sound.wake(); sound.play('pick'); level = i + 1; levels(); });
  b.addEventListener('dblclick', start);
  return b;
}));
$('hards').append(...HARDS.map((h) => { const b = document.createElement('button'); b.textContent = T.hards[h]; b.dataset.hard = h; b.addEventListener('click', () => { sound.wake(); sound.play('pick'); hard = h; levels(); }); return b; }));
turnTo();
for (const [id, by] of [['before', -1], ['after', 1]] as const) { $(id).setAttribute('aria-label', T[id]); $(id).addEventListener('click', () => { sound.wake(); sound.play('pick'); turnTo(page + by); }); }
$('start').addEventListener('click', start);
$('again').addEventListener('click', start);
$('retry').addEventListener('click', start);
$('next').addEventListener('click', next);
$('on').addEventListener('click', () => shell.resume());
$('pause').addEventListener('click', () => shell.pause());
$('hint').addEventListener('click', () => ask('hint'));
$('shuffle').addEventListener('click', () => ask('shuffle'));
// Or Enter would press them again while one picks with it.
for (const id of ['hint', 'shuffle', 'pause']) { $(id).tabIndex = -1; $(id).addEventListener('pointerdown', (e) => e.preventDefault()); $(id).addEventListener('click', () => $(id).blur()); }
$('sound').addEventListener('click', () => settings.open());
settings.page(controls, { up: T.up, down: T.down, left: T.left, right: T.right, take: T.take, hint: T.hint, shuffle: T.shuffle });
for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { away(); turnTo(); shell.show('title'); });
device();
addEventListener('resize', again);
// For the tests, which look at the state and cannot wait for a whole round.
Object.assign(globalThis, { pairs: { LEVELS, guide, words: T, party, settings, controls, sound, view, stars, begin, levels, get race() { return race; }, get sim() { return sim; }, get mode() { return shell.now; }, play(n: number, h: Hard = 'normal', seed = 5) { level = n; hard = h; begin(seed); }, byHand(d: typeof driver) { driver = d; } } });
guideButtons(help, '#on');
fitted('title', { map: 'map', how: 'keys' });
shell.show('title');
ruled(mod, Sim, RULES);
mods({ id: 'pairs', samples, mod, party, put: beside('#start'), loop, sound, keys: ['pairs', 'pairs-keys'], set: () => ({ pairs: { level, hard, stars, look } }) });
loop.start();
