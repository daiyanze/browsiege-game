// The page around the patience: the table, how cards are moved, hints, the warning and what is kept.
import { Loop, Menu, Nudges, Pad, keep, kept, onPress } from '../engine';
import { cardFace, pip } from '../content/cards';
import FACES from 'virtual:faces';
import { COUNT, GOOD } from './pool';
import { apply, best, copy, deal, find, legal, most, rank, rest, run, safe, stuck, suit, taken, tidy, won, type Card, type Move, type State } from './rules';
import { Search } from './solve';
import { sound } from './sound';
import { T } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const SIGNS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SPARE = [4, 3, 2];
type To = Move['to'];
/** One thing the player did. `auto`: what was safe went home after it. */
type Step = [card: Card, to: To, cell: number, auto: boolean];

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept('freecell');
const num = (v: unknown, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const three = (v: unknown) => [0, 1, 2].map((i) => (Array.isArray(v) ? num(v[i]) : 0));
let level = SPARE[num(last.level, -1)] ? num(last.level) : 0;
let auto = last.auto !== false;
let warn = last.warn !== false;
sound.muted = last.muted === true;
const wins = three(last.wins);
/** The fewest steps at each level, 0 if none. */
const fewest = three(last.fewest);
let day = typeof last.day === 'string' ? last.day : '';
let streak = num(last.streak);

// ---- the game ------------------------------------------------------------------------------------
let no = 0;
let at = 0; // the level of this game
let daily = '';
let auto0 = true;
let steps: Step[] = [];
/** The table before every step and now. */
let states: State[] = [];
/** Whether each of them can still be won: null is that nobody knows. */
let can: (boolean | null | undefined)[] = [];
let time = 0;
let over = false;
const now = () => states[states.length - 1];
const save = () => keep('freecell', { level, auto, warn, muted: sound.muted, wins, fewest, day, streak, game: no && !over ? { no, at, daily, auto0, steps, time: Math.round(time) } : null });

/** Does one step on the table and what follows by itself. Gives the cards that went home by themselves, in order. */
function play(s: State, [card, to, cell, tidies]: Step): Card[] {
  apply(s, { card, to, n: 1 }, cell);
  const out = tidies ? tidy(s) : [];
  const all = rest(s);
  if (all) for (const c of all) { apply(s, { card: c, to: 'home', n: 1 }); out.push(c); }
  return out;
}
const good = (n: number, l: number) => n >= 1 && n <= COUNT && !!((parseInt(GOOD[SPARE[l]][(n - 1) >> 2], 16) >> ((n - 1) & 3)) & 1);
/** This deal, or the next one that is known to have a way to win. */
function sure(n: number, l: number): number { while (!good(n, l)) n = (n % COUNT) + 1; return n; }

function begin(n: number, l: number, d = ''): void {
  no = n; at = l; daily = d; auto0 = auto; steps = []; time = 0; over = false;
  const s = deal(n, SPARE[l]);
  if (auto0) tidy(s);
  states = [s]; can = [true];
  reset();
  sound.wake();
  sound.play('deal');
  show('game');
  slots();
  dealt();
  save();
}
/** The game that was left unfinished, move by move. False if what was kept makes no sense. */
function resume(): boolean {
  const g = last.game as { no: number; at: number; daily: string; auto0: boolean; steps: Step[]; time: number } | null;
  if (!g || !Array.isArray(g.steps) || !SPARE[g.at] || !good(g.no, g.at)) return false;
  const s = deal(g.no, SPARE[g.at]);
  if (g.auto0) tidy(s);
  const all = [s];
  for (const m of g.steps) {
    const t = copy(all[all.length - 1]);
    if (!Array.isArray(m) || !(m[0] >= 0 && m[0] < 52) || !(m[1] === 'home' || m[1] === 'cell' || (m[1] as number) in t.cols) || !legal(t, m[0], m[1])) return false;
    play(t, m);
    all.push(t);
  }
  if (won(all[all.length - 1])) return false;
  no = g.no; at = g.at; daily = typeof g.daily === 'string' ? g.daily : ''; auto0 = !!g.auto0; steps = g.steps; states = all; can = [true]; can.length = all.length; time = num(g.time); over = false;
  return true;
}
function reset(): void { plan.clear(); search = null; seek = -1; asked = false; told = false; carry = -1; before = null; mark(null); say(); }

// ---- looking ahead -------------------------------------------------------------------------------
/** From positions on a known way to win to the next move. */
const plan = new Map<string, Move>();
let search: Search | null = null;
/** Which position the search is about. */
let about = 0;
/** The player waits for a hint. */
let asked = false;
let told = false;
/** Going back to where it can be won: the position being looked at, or -1. */
let seek = -1;
const exact = (s: State) => `${s.cols.map((c) => c.join()).join('|')}/${s.cells.filter((c) => c >= 0).sort((a, b) => a - b).join()}`;
function next(): Move | null {
  const c = safe(now());
  return c >= 0 ? { card: c, to: 'home', n: 1 } : plan.get(exact(now())) ?? null;
}
/** Begins to find out about a position, unless it is known. */
function wonder(i: number): void {
  search = null;
  if (won(states[i])) return;
  if (i && can[i - 1] === false) { can[i] = false; return; }
  if (plan.has(exact(states[i]))) { can[i] = true; return; }
  if (can[i] === false || can[i] === null) return;
  about = i;
  search = new Search(states[i]);
}
function think(): void {
  if (over || !states.length) return;
  if (seek >= 0) {
    if (can[seek] === true) { const n = states.length - 1 - seek; seek = -1; cut(states.length - 1 - n); say(T.rewound(n)); return; }
    if (can[seek] !== undefined) { seek--; return; }
    if (!search || about !== seek) wonder(seek);
  }
  if (!search) return;
  if (!search.look(asked || seek >= 0 ? 12 : 5)) return;
  can[about] = search.can;
  for (const { from, move } of search.path) plan.set(exact(from), move);
  search = null;
  if (seek < 0 && about === states.length - 1) known();
}
/** What is known now about the table as it is. */
function known(): void {
  const i = states.length - 1;
  if (asked) { asked = false; hint(); return; }
  if (can[i] === false && ((warn && !told) || stuck(now()))) { told = true; dead(); }
}
function dead(): void { sound.play('dead'); say(T.dead, [[T.rewind, () => { seek = states.length - 1; say(T.rewinding, [], 0); }, true], [T.ignore, () => say()]], 0); }
function hint(): void {
  if (busy()) return;
  if (hinted) { const m = hinted; mark(null); say(); move(m.card, m.to); return; }
  drop();
  const m = next(), i = states.length - 1;
  if (m) { mark(m); say(T.hinted); sound.play('pick'); return; }
  if (can[i] === false) return dead();
  if (can[i] === null) return say(T.unknown);
  asked = true;
  say(T.thinking, [], 0);
  if (!search || about !== i) wonder(i);
  if (!search) known();
}
let hinted: Move | null = null;
function mark(m: Move | null): void { hinted = m; marks(); }

// ---- doing something -------------------------------------------------------------------------------
const busy = () => over || page !== 'game' || seek >= 0;
/** The steps before the game was begun again, for a change of mind. */
let before: { steps: Step[]; states: State[]; can: typeof can } | null = null;

function move(c: Card, to: To, cell = -1): boolean {
  const s = now();
  if (!legal(s, c, to)) return false;
  const n = taken(s, c), t = copy(s), m: Step = [c, to, cell, auto];
  const p = find(s, c), cards = p.at === 'col' ? s.cols[p.col].slice(p.i, p.i + n) : [c];
  const later = play(t, m);
  const known1 = plan.get(exact(s));
  steps.push(m); states.push(t);
  can.push(undefined);
  asked = false;
  mark(null);
  say();
  sound.play(to === 'home' ? 'home' : 'lay');
  place([...cards, ...later], later);
  save();
  if (won(t)) { finish(later.length); return true; }
  // On the way that is known there is nothing to find out.
  if (known1 && known1.card === c && known1.to === to && plan.has(exact(t))) { can[can.length - 1] = true; search = null; } else wonder(states.length - 1);
  if (!search) known();
  return true;
}
/** Pressed without being told where to go. */
function tap(c: Card): void {
  if (busy()) return;
  const s = now(), m = best(s, c);
  if (m && move(c, m.to)) return;
  const n = taken(s, c);
  if (find(s, c).at === 'home') return;
  mark(null);
  // It would fit somewhere if fewer cards hung on it.
  const cols = s.cols.filter((d) => (d.length ? rank(d[d.length - 1]) === rank(c) + 1 && (c < 26) !== (d[d.length - 1] < 26) : true));
  const max = Math.max(0, ...cols.map((d) => most(s, !d.length)));
  refuse(c, !n ? T.covered : cols.length && n > max ? T.tooMany(n, max) : T.nowhere);
}
function refuse(c: Card, why: string): void {
  sound.play('no');
  say(why);
  const e = els[c];
  e.classList.remove('no'); void e.offsetWidth; e.classList.add('no');
}
function cut(to: number): void {
  if (to >= states.length - 1) return;
  const was = states.length;
  steps.length = to; states.length = to + 1; can.length = to + 1;
  if (can[to] !== false) told = false;
  asked = false;
  mark(null);
  sound.play('back');
  place(moved(was));
  save();
  wonder(to);
}
/** Going back may move anything; those that do lie on top while they do. */
function moved(_: number): Card[] { const s = now(); return [...s.cells.filter((c) => c >= 0), ...s.cols.flatMap((c) => c.slice(-1))]; }
function undo(): void { if (busy()) return; if (carry >= 0) { drop(); return; } say(); cut(states.length - 2); }
function again(): void {
  if (busy() || !steps.length) return;
  drop();
  const kept1 = { steps: steps.slice(), states: states.slice(), can: can.slice() };
  cut(0);
  before = kept1;
  say(T.restarted, [[T.restore, () => { if (!before) return; ({ steps, states, can } = before); before = null; say(); place(); save(); wonder(states.length - 1); }]], 8);
}
function finish(n: number): void {
  over = true;
  wins[at]++;
  const count = steps.length, record = !fewest[at] || count < fewest[at];
  const first = !fewest[at];
  if (record) fewest[at] = count;
  if (daily && daily !== day) { streak = day === dayKey(-1, daily) ? streak + 1 : 1; day = daily; }
  save();
  $('how').textContent = T.wonAbout(count, clock());
  $('more').textContent = daily ? T.todayDone(streak) : record && !first ? T.record : `${T.best(fewest[at])}，${T.total(wins[at])}`;
  ending = 0.5 + n * 0.06;
}
/** Seconds until the last page. */
let ending = 0;

// ---- the day ---------------------------------------------------------------------------------------
function dayKey(off = 0, from = ''): string {
  const d = from ? new Date(`${from}T12:00`) : new Date();
  d.setDate(d.getDate() + off);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** The same deal for everybody whose calendar shows this day. */
const ofDay = (key: string) => sure((Math.imul(Math.round(Date.parse(`${key}T00:00Z`) / 864e5), 2654435761) >>> 0) % COUNT + 1, 0);

// ---- drawing -----------------------------------------------------------------------------------------
const table = $('table');
const els = [...Array(52).keys()].map((c) => {
  const e = cardFace(SIGNS[rank(c)], suit(c), T.card(SIGNS[rank(c)], suit(c)), (h) => FACES[h][0], true);
  e.tabIndex = -1;
  e.dataset.c = String(c);
  return e;
});
const slot = (cls: string) => { const e = document.createElement('div'); e.className = `slot ${cls}`; return e; };
let cells: HTMLElement[] = [];
const homes = [0, 1, 2, 3].map((s) => { const e = slot('home'); e.append(pip(s, 'ghost')); return e; });
const gaps = Array.from({ length: 8 }, () => slot('gap'));
function slots(): void {
  cells = now().cells.map(() => { const e = slot('cell'); e.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'; return e; });
  table.replaceChildren(...gaps, ...cells, ...homes, ...els);
  layout();
}

type Spot = [x: number, y: number];
let w = 80, h = 112, room = 400, fan = 34;
let cellAt: Spot[] = [], homeAt: Spot[] = [], colAt: Spot[] = [];
/** Where everything is on a window of this size. */
function layout(): void {
  const land = innerHeight <= 500 && innerWidth > innerHeight;
  $('game').classList.toggle('land', land);
  const W = table.clientWidth, H = table.clientHeight;
  if (!W || !H) return;
  const slim = W < 600;
  let tall = 0;
  const n = now()?.cells.length ?? 4;
  if (land) {
    w = Math.floor(Math.min((H - 12 - 3 * 5) / 4 / 1.4, (W - 40) / 10.7));
    h = w * 1.4;
    const g = Math.min(12, (W - 10 * w - 20) / 9), x0 = (W - 10 * w - 9 * g) / 2;
    cellAt = Array.from({ length: n }, (_, i) => [x0, 6 + i * (h + 5)]);
    homeAt = homes.map((_, i) => [x0 + 9 * (w + g), 6 + i * (h + 5)]);
    colAt = gaps.map((_, i) => [x0 + (i + 1) * (w + g), 6]);
    tall = w * 0.52;
  } else {
    const side = slim ? 5 : 16;
    w = Math.floor(Math.min(104, (W - 2 * side) / (slim ? 8.56 : 9.26), (H - 30) / 5.75));
    h = w * 1.4;
    const g = Math.min(w * 0.18, (W - 2 * side - 8 * w) / 7), x0 = (W - 8 * w - 7 * g) / 2, top = slim ? 20 : 26;
    cellAt = Array.from({ length: n }, (_, i) => [x0 + i * (w + g), top]);
    homeAt = homes.map((_, i) => [x0 + (i + 4) * (w + g), top]);
    colAt = gaps.map((_, i) => [x0 + i * (w + g), top + h + w * (slim ? 0.35 : 0.28)]);
    tall = w * (w < 62 ? 0.66 : 0.42);
  }
  room = H - colAt[0][1] - h - 4;
  // Where there is room for it, as on a tablet, more of each card shows.
  fan = Math.max(tall, Math.min(w * 0.62, room / 12));
  table.classList.toggle('big', w < 62);
  table.style.setProperty('--w', `${w}px`);
  const put = (e: HTMLElement, [x, y]: Spot) => { e.style.transform = `translate(${x}px,${y}px)`; };
  cells.forEach((e, i) => put(e, cellAt[i]));
  homes.forEach((e, i) => put(e, homeAt[i]));
  gaps.forEach((e, i) => put(e, colAt[i]));
}
const down = (n: number) => (n > 1 ? Math.min(fan, room / (n - 1)) : 0);
/** Where each card lies, and how high. */
function spots(s: State): [x: number, y: number, z: number][] {
  const out: [number, number, number][] = [];
  s.home.forEach((n, i) => { for (let r = 0; r < n; r++) out[i * 13 + r] = [...homeAt[i], r + 1]; });
  s.cells.forEach((c, i) => { if (c >= 0) out[c] = [...cellAt[i], 1]; });
  s.cols.forEach((col, j) => { const d = down(col.length); col.forEach((c, i) => { out[c] = [colAt[j][0], colAt[j][1] + i * d, i + 1]; }); });
  return out;
}
let settle = 0;
/** Puts all cards where they belong. `top` fly over the others, `later` one after the other. */
function place(top: Card[] = [], later: Card[] = []): void {
  clearTimeout(settle);
  const all = spots(now());
  els.forEach((e, c) => {
    const [x, y, z] = all[c], k = later.indexOf(c);
    e.style.setProperty('--wait', k < 0 ? '0ms' : `${110 + k * 60}ms`);
    e.style.transform = `translate(${x}px,${y}px)`;
    e.style.zIndex = String(top.includes(c) ? 100 + top.indexOf(c) + z : z);
    e.classList.remove('held');
  });
  settle = window.setTimeout(() => { all.forEach(([, , z], c) => { els[c].style.zIndex = String(z); els[c].style.setProperty('--wait', '0ms'); }); }, 260 + later.length * 60);
  words();
  marks();
}
/** The cards come out of the bottom of the table. */
function dealt(): void {
  for (const e of els) { e.style.transition = 'none'; e.style.transform = `translate(${table.clientWidth / 2 - w / 2}px,${table.clientHeight + 20}px)`; }
  void table.offsetWidth;
  for (const e of els) e.style.transition = '';
  place();
  now().cols.forEach((col, j) => col.forEach((c, i) => els[c].style.setProperty('--wait', `${(i * 8 + j) * 9}ms`)));
  clearTimeout(settle);
  settle = window.setTimeout(() => els.forEach((e) => e.style.setProperty('--wait', '0ms')), 800);
}
const clock = () => `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(Math.floor(time) % 60).padStart(2, '0')}`;
function words(): void {
  const d = daily.split('-');
  $('no').textContent = daily ? T.daily(+d[1], +d[2]) : T.no(no);
  $('lv').textContent = T.levels[at];
  $('steps').textContent = T.steps(steps.length);
  $('time').textContent = clock();
  $<HTMLButtonElement>('b-undo').disabled = $<HTMLButtonElement>('b-again').disabled = !steps.length;
}
/** The end of a place: its last card, or the empty place itself. */
function tip(to: To, s = now()): HTMLElement {
  if (to === 'cell') return cells[Math.max(0, s.cells.indexOf(-1))];
  if (typeof to === 'number') { const c = s.cols[to]; return c.length ? els[c[c.length - 1]] : gaps[to]; }
  return homes[0];
}
const homeTip = (i: number) => { const n = now().home[i]; return n ? els[i * 13 + n - 1] : homes[i]; };
const group = (c: Card): Card[] => { const s = now(), p = find(s, c); return p.at === 'col' ? s.cols[p.col].slice(p.i) : [c]; };
/** The frames: a hint, what is carried, and where the keys are. */
function marks(): void {
  for (const e of table.querySelectorAll('.lit,.to,.cur')) e.classList.remove('lit', 'to', 'cur');
  if (!states.length || !cells.length) return;
  if (hinted) { for (const c of group(hinted.card)) els[c].classList.add('lit'); (hinted.to === 'home' ? homeTip(suit(hinted.card)) : tip(hinted.to)).classList.add('to'); }
  if (carry >= 0) for (const c of group(carry)) els[c].classList.add('lit');
  if (keyed && !over) for (const e of here()) e.classList.add('cur');
}
let hush = 0;
/** One line above the buttons, for `secs` seconds or until something happens. */
function say(text = '', acts: [string, () => void, boolean?][] = [], secs = 3.5): void {
  hush = secs;
  if (!text) { $('say').replaceChildren(); return; }
  const d = document.createElement('div');
  d.append(text, ...acts.map(([t, go, main]) => { const b = document.createElement('button'); b.textContent = pad.active && main ? `${pad.cap('north')}　${t}` : t; b.className = main ? 'go' : ''; b.onclick = () => { b.blur(); go(); }; return b; }));
  $('say').replaceChildren(d);
}

// ---- mouse and finger ----------------------------------------------------------------------------------
let drag: { id: number; c: Card; x: number; y: number; cards: Card[]; from: Spot[]; on: boolean } | null = null;
table.addEventListener('pointerdown', (e) => {
  sound.wake();
  keyed = false;
  const c = Number((e.target as HTMLElement).closest<HTMLElement>('.card')?.dataset.c ?? -1);
  drop();
  if (drag || e.button || c < 0 || busy()) return;
  const n = taken(now(), c), all = spots(now());
  const cards = n ? group(c) : [];
  drag = { id: e.pointerId, c, x: e.clientX, y: e.clientY, cards, from: cards.map((k) => [all[k][0], all[k][1]]), on: false };
  table.setPointerCapture(e.pointerId);
});
table.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 5 : 10) || !drag.cards.length) return;
    drag.on = true;
    mark(null);
    sound.play('pick');
    drag.cards.forEach((c, i) => { els[c].classList.add('held'); els[c].style.zIndex = String(200 + i); });
  }
  drag.cards.forEach((c, i) => { els[c].style.transform = `translate(${drag!.from[i][0] + dx}px,${drag!.from[i][1] + dy}px)`; });
});
table.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 24) tap(d.c); return; }
  if (busy()) return place();
  const x = d.from[0][0] + e.clientX - d.x, y = d.from[0][1] + e.clientY - d.y;
  const s = now();
  // Of the places it may go to, the one it covers most.
  let most1 = w * h * 0.08, to: To | null = null, cell = -1;
  const over1 = ([px, py]: Spot, tall: number, t: To, k = -1) => {
    const area = Math.max(0, Math.min(x, px) + w - Math.max(x, px)) * Math.max(0, Math.min(y + h, py + tall) - Math.max(y, py));
    if (area > most1 && legal(s, d.c, t)) { most1 = area; to = t; cell = k; }
  };
  colAt.forEach((p, j) => over1(p, room + h, j));
  cellAt.forEach((p, i) => { if (s.cells[i] < 0) over1(p, h, 'cell', i); });
  homeAt.forEach((p) => over1(p, h, 'home'));
  if (to === null || !move(d.c, to, cell)) place(d.cards);
});
table.addEventListener('pointercancel', () => { if (drag) { drag = null; place(); } });
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
// Chrome gives no click for a tap that follows closely on a drag. The finger lifting counts instead.
$('foot').addEventListener('touchend', (e) => {
  const b = (e.target as HTMLElement).closest('button'), t = e.changedTouches[0];
  if (!b || b.disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
  e.preventDefault();
  b.click();
}, { passive: false });

// ---- keys and gamepad -----------------------------------------------------------------------------------
/** Where the keys are: 0 to 7 is a column, 8 to 11 a spare place, 12 to 15 home. `deep` counts cards from the end of a column. */
let cur = 0, deep = 0;
let keyed = false;
/** The card that was picked up with the keys, or -1. */
let carry: Card = -1;
function here(): HTMLElement[] {
  const s = now();
  if (cur >= 12) return [homeTip(cur - 12)];
  if (cur >= 8) { const c = s.cells[cur - 8]; return [c >= 0 ? els[c] : cells[cur - 8]]; }
  const col = s.cols[cur];
  return col.length ? [els[col[col.length - 1 - deep]]] : [gaps[cur]];
}
const under = (): Card => { const c = here()[0].dataset.c; return cur >= 12 || c === undefined ? -1 : +c; };
function drop(): void { if (carry < 0) return; carry = -1; marks(); }
function steer(x: number, y: number): void {
  if (busy()) return;
  const s = now(), spare = s.cells.length;
  if (!keyed) { keyed = true; deep = 0; marks(); return; }
  if (cur < 8) {
    if (x) { cur = (cur + x + 8) % 8; deep = 0; }
    else if (y < 0) { if (carry < 0 && deep < run(s.cols[cur]) - 1) deep++; else { cur = cur < 4 ? 8 + Math.min(cur, spare - 1) : cur + 8; deep = 0; } }
    else if (deep) deep--;
  } else if (y > 0) cur -= 8;
  else if (x) { const row = [...s.cells.map((_, i) => 8 + i), 12, 13, 14, 15]; cur = row[(row.indexOf(cur) + x + row.length) % row.length]; }
  mark(null);
}
/** After the table has changed under the keys. */
const shallow = () => { deep = Math.min(deep, cur < 8 ? Math.max(0, run(now().cols[cur]) - 1) : 0); };
function lay(): void {
  const c = carry;
  carry = -1;
  const to: To = cur >= 12 ? 'home' : cur >= 8 ? 'cell' : cur;
  if (c === under()) { marks(); return; }
  if (!move(c, to, cur >= 8 && cur < 12 ? cur - 8 : -1)) refuse(c, taken(now(), c) > 1 && typeof to === 'number' && taken(now(), c) > most(now(), !now().cols[to].length) ? T.tooMany(taken(now(), c), most(now(), !now().cols[to].length)) : T.nowhere);
  deep = 0;
  marks();
}
function press(): void {
  if (busy()) return;
  if (!keyed) return steer(0, 1);
  if (carry >= 0) return lay();
  const c = under();
  if (c >= 0) { tap(c); shallow(); marks(); }
}
function lift(): void {
  if (busy()) return;
  if (!keyed) return steer(0, 1);
  if (carry >= 0) return lay();
  const c = under();
  if (c < 0 || !taken(now(), c)) return;
  sound.play('pick');
  mark(null);
  carry = c; deep = 0;
  marks();
}
/** The first button of what is being said. */
const answer = () => $('say').querySelector<HTMLButtonElement>('button');
onPress((e) => {
  if (page !== 'game') { if (e.code === 'Escape') leave(); return; }
  const f = document.activeElement as HTMLElement | null;
  if ((e.code === 'Enter' || e.code === 'Space') && f?.matches('button:focus-visible')) return;
  const all: Record<string, () => void> = {
    Enter: press, NumpadEnter: press, Space: lift, KeyZ: undo, Backspace: undo, KeyH: hint,
    Escape: () => (carry >= 0 ? drop() : open('menu')),
  };
  if (all[e.code]) { e.preventDefault(); sound.wake(); all[e.code](); }
});
// Held arrows repeat, as in any list.
addEventListener('keydown', (e) => {
  const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
  if (!way || page !== 'game' || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  steer(...way);
});
const pad = new Pad({}, () => false, (lost) => {
  if (pad.active) sound.wake();
  document.body.classList.toggle('gamepad', pad.active);
  if (pad.active) keyed = true;
  caps();
  marks();
  if (lost && page === 'game') open('menu');
});
const menu = new Menu(pad, () => (page === 'game' ? null : $(page)), () => leave());
const nudges = new Nudges(pad);
function caps(): void {
  $('keys').textContent = pad.active ? pad.fill(T.padKeys) : T.keys;
  $('b-undo').querySelector('kbd')!.textContent = pad.active ? pad.cap('no') : 'Z';
  $('b-hint').querySelector('kbd')!.textContent = pad.active ? pad.cap('north') : 'H';
}
function command(dt: number): void {
  pad.read();
  if (!pad.active) return;
  if (pad.pressed('menu') && (page === 'game' || page === 'menu')) return page === 'game' ? open('menu') : leave();
  if (page !== 'game') return menu.read(dt);
  if (pad.pressed(pad.yes)) press();
  if (pad.pressed('west')) lift();
  if (pad.pressed(pad.no)) undo();
  if (pad.pressed('north')) { const b = answer(); if (b) b.click(); else hint(); }
  const way = nudges.read(dt);
  if (way) steer(...way);
}

// ---- pages ------------------------------------------------------------------------------------------------
type Page = 'title' | 'game' | 'menu' | 'done' | 'rules';
let page: Page = 'title';
/** Where the rules were opened from. */
let from: Page = 'title';
function show(p: Page): void {
  page = p;
  for (const x of ['title', 'menu', 'done', 'rules'] as Page[]) $(x).hidden = x !== p;
  $('game').hidden = p === 'title' || (p === 'rules' && from === 'title');
  if (p === 'title') title();
  if (p !== 'game') { $(p).scrollTop = 0; ([...$(p).querySelectorAll<HTMLElement>('[data-first],.main')].find((e) => !e.hidden))?.focus({ preventScroll: true }); }
}
function open(p: 'menu' | 'rules'): void { if (drag) { drag = null; place(); } drop(); if (p === 'rules') from = page; settings(); show(p); }
function leave(): void { if (page === 'menu') show('game'); else if (page === 'rules') show(from); else if (page === 'done') show('title'); }
function title(): void {
  const going = !!no && !over;
  $('resume').hidden = !going;
  const b = $('start');
  b.textContent = going ? T.fresh : T.start;
  b.className = going ? 'plain' : 'main';
  const t = dayKey();
  $('today').textContent = day === t ? T.todayDone(streak) : day === dayKey(-1) ? T.streak(streak) : T.today;
  $('levels').replaceChildren(...T.levels.map((name, i) => {
    const l = document.createElement('button'), s = document.createElement('small');
    s.textContent = T.levelAbout[i];
    l.className = 'plain';
    l.append(name, s);
    l.setAttribute('aria-pressed', String(i === level));
    l.onclick = () => { level = i; save(); [...$('levels').children].forEach((x, k) => x.setAttribute('aria-pressed', String(k === i))); };
    return l;
  }));
}
function settings(): void {
  for (const [id, on] of [['m-sound', !sound.muted], ['m-auto', auto], ['m-warn', warn]] as const) { $(id).setAttribute('aria-pressed', String(on)); $(id).querySelector('i')!.textContent = on ? T.on : T.off; }
}
const fresh = (l = level) => begin(sure(1 + Math.floor(Math.random() * COUNT), l), l);
$('start').onclick = () => fresh();
$('m-new').onclick = $('next').onclick = () => fresh(daily ? level : at);
$('resume').onclick = () => { sound.wake(); show('game'); slots(); place(); wonder(states.length - 1); };
$('today').onclick = () => {
  const t = dayKey();
  // Begun already today: go on with it.
  if (daily === t && !over && no) $('resume').click(); else begin(ofDay(t), 0, t);
};
$('pick').onsubmit = (e) => {
  e.preventDefault();
  const n = Number($<HTMLInputElement>('num').value);
  if (!Number.isInteger(n) || n < 1 || n > COUNT) { $<HTMLInputElement>('num').value = ''; $('num').focus(); return; }
  const m = sure(n, level);
  $('num').blur();
  begin(m, level);
  if (m !== n) say(T.swapped(n, m), [], 6);
};
$('d-again').onclick = () => begin(no, at, daily);
$('read').onclick = $('m-rules').onclick = () => open('rules');
$('close').onclick = $('m-back').onclick = leave;
$('m-quit').onclick = $('d-quit').onclick = () => { save(); show('title'); };
$('m-sound').onclick = () => { sound.muted = !sound.muted; settings(); save(); };
$('m-auto').onclick = () => { auto = !auto; settings(); save(); };
$('m-warn').onclick = () => { warn = !warn; settings(); save(); };
for (const [id, go] of [['b-undo', undo], ['b-hint', hint], ['b-again', again], ['b-menu', () => open('menu')]] as [string, () => void][]) $(id).onclick = (e) => { if (e.detail) $(id).blur(); go(); };
addEventListener('resize', () => { if (!$('game').hidden && states.length) { layout(); place(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && no) save(); });

for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
$('b-menu').setAttribute('aria-label', T.menu);
$('levels').setAttribute('aria-label', T.level);
$<HTMLInputElement>('num').placeholder = T.numberHint(COUNT);
$('list').replaceChildren(...T.list.map(([head, text]) => { const a = document.createElement('article'), b = document.createElement('h3'), p = document.createElement('p'); b.textContent = head; p.textContent = text; a.append(b, p); return a; }));
$('show').replaceChildren(...[10, 37, 25].map((c) => cardFace(SIGNS[rank(c)], suit(c), T.card(SIGNS[rank(c)], suit(c)), (h) => FACES[h][0])));
$('cheer').replaceChildren(...['raccoon', 'lion', 'flamingo'].map((id) => { const i = new Image(); i.src = FACES[id][0]; i.alt = ''; return i; }));
caps();
resume();
show('title');

const loop = new Loop((dt) => {
  command(dt);
  if (page !== 'game') return;
  if (ending > 0) { if ((ending -= dt) <= 0) { sound.play('won'); show('done'); } return; }
  const was = Math.floor(time);
  time += dt;
  if (Math.floor(time) !== was) { $('time').textContent = clock(); if (!(Math.floor(time) % 15)) save(); }
  if (hush > 0 && (hush -= dt) <= 0) say();
  think();
});
loop.start();
// For the tests.
Object.assign(window, { freecell: { begin, move, tap, hint, get s() { return now(); }, get can() { return can; }, get steps() { return steps; }, get page() { return page; }, get next() { return next(); }, get busy() { return !!search || seek >= 0; }, get card() { return under(); }, get carry() { return carry; }, set(s: State) { states = [s]; steps = []; can = [undefined]; reset(); slots(); place(); wonder(0); } } });
