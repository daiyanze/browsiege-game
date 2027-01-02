// The page around the patiences: the list, the table, how cards are moved, hints, the warning and what is kept.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods } from '../../../shared/mods';
import samples from 'mods:patience';
import '../../../shared/content/saving';
import { Loop, Menu, Nudges, ahead, keep, kept, onPress } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { gameSettings } from '../../../shared/content/settings';
import { lines } from './guide';
import { layCarpet } from '../../../shared/content/carpet';
import { cardFace, pip } from '../../../shared/content/cards';
import FACES from 'virtual:faces';
import { Pay } from '../../../shared/content/pay';
import { DAILY, REMEMBER, solved } from './coins';
import { GAMES } from './games';
import { copy, last as end, rank, suit, tidy, up, type Card, type Kind, type Move, type Rules, type State, type Table } from './kit';
import { Party, type Deal, type Race } from '../../../shared/online';
import { count, far, good, online, sure, type Opts } from './online';
import { Search } from './solve';
import { music } from './music';
import { sound } from './sound';
import { TONGUES, WORDS, type Lang } from './words';
import { scored } from '../../../shared/content/scores';
import { watching } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const SIGNS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
/** One thing the player did. `auto`: what was safe was done after it. */
type Step = [...Move, auto: boolean];
interface Play { no: number; mode: number; daily: string; auto0: boolean; steps: Step[]; time: number }
/** What is known about one game. `fewest` steps to win in each mode, 0 if never won. */
interface Record1 { mode: number; wins: number[]; fewest: number[]; day: string; streak: number; play: Play | null }

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept('patience');
const html = document.documentElement;
const LANGS = Object.keys(WORDS) as Lang[];
const tongue = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = html.dataset.hall ? tongue(html.lang) ?? 'en' : tongue(last.lang) ?? tongue(navigator.language) ?? 'en';
let T = WORDS[lang];
const num = (v: unknown, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const row = (v: unknown, n: number) => Array.from({ length: n }, (_, i) => (Array.isArray(v) ? num(v[i]) : 0));
let auto = last.auto !== false;
let warn = last.warn !== false;
const tuned = gameSettings('patience', [sound], () => { sound.wake(); sound.play('lay'); }, { muted: last.muted === true });
layCarpet();
const books: Record<string, Record1> = Object.fromEntries(GAMES.map((g) => {
  const b = obj(obj(last.games)[g.id]);
  return [g.id, { mode: num(b.mode) in T.games[g.id].modes ? num(b.mode) : 0, wins: row(b.wins, g.modes), fewest: row(b.fewest, g.modes), day: typeof b.day === 'string' ? b.day : '', streak: num(b.streak), play: (b.play ?? null) as Play | null }];
}));
// Before there were several games, the one with the spare places was kept by itself.
if (!last.games) {
  const old = kept('freecell');
  Object.assign(books.freecell, { mode: num(old.level) in T.games.freecell.modes ? num(old.level) : 0, wins: row(old.wins, 3), fewest: row(old.fewest, 3), day: typeof old.day === 'string' ? old.day : '', streak: num(old.streak) });
}
let game: Rules = GAMES.find((g) => g.id === last.last) ?? GAMES[0];
const book = () => books[game.id];

// ---- the game ------------------------------------------------------------------------------------
let no = 0;
let mode = 0;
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
const kinds = () => game.kinds(mode);
/** Those that lie where they have to go in the end. */
const put = () => { const s = now(); return kinds().reduce((n, k, p) => n + (k === 'home' || k === 'gone' ? s.p[p].length : 0), 0); };
const seen = watching(mod, { get id() { return game.id; }, get mode() { return mode; }, get steps() { return steps.length; }, get secs() { return Math.floor(time); }, get home() { return put(); } });
const save = () => {
  if (no && !race) book().play = over ? null : { no, mode, daily, auto0, steps, time: Math.round(time) };
  keep('patience', { lang, auto, warn, last: game.id, games: books });
};

/** Does one step on the table and what follows by itself. Gives the moves that followed. */
function play(s: State, [from, i, to, tidies]: Step): Move[] {
  game.run(s, [from, i, to], mode);
  // What the stock has just shown stays to be seen.
  const out = tidies && from !== to ? tidy(game, s, mode) : [];
  for (const m of (!game.won(s) && game.finish?.(s, mode)) || []) { game.run(s, m, mode); out.push(m); }
  return out;
}
/** Friends at this table, when a lobby is around the page, and the race on one deal with them. */
const party = Party.here<null, Opts>({ game: online, begin: together, back: () => { away(); show('title'); }, lang: () => lang });
let race: Race | null = null;
function begin(n: number, m: number, d = ''): void {
  if (party) { away(); return party.ready(null, { id: game.id, mode: m, no: n }); }
  lay(n, m, d);
}
/** Everybody begins with the same deal at once. */
function together({ opts }: Deal<null, Opts>): void {
  away();
  if (game.id !== opts.id) choose(GAMES.find((g) => g.id === opts.id)!); else save();
  race = party!.playRace(rivals);
  rivals();
  lay(opts.no, opts.mode);
}
/** The race is over for this device. What one had begun alone before is there again. */
function away(): void {
  if (!race) return;
  race = null; party!.done(); no = 0; rivals(); choose(game);
}
/** How far the others are. When one is through, it is over for everybody. */
function rivals(): void {
  $('game').classList.toggle('race', !!race);
  $('b-hint').hidden = !!race;
  $('rivals').hidden = !race;
  if (!race) return;
  $('rivals').replaceChildren(...race.order.map((r) => { const e = document.createElement('span'), n = document.createElement('i'); e.classList.toggle('me', r.me); e.classList.toggle('gone', r.gone); n.style.background = r.color; e.append(n, `${r.name} ${r.far}%`); return e; }));
  if (page === 'done') result();
  if (race.first && !over && states.length) {
    over = true;
    scored({ g: 'patience', r: 'lost', u: 'moves', n: [steps.length], m: `${game.id}${mode || ''}`, s: time });
    sound.play('dead'); say(); drag = null; drop();
    result();
    ending = 1;
  }
}
function result(): void {
  const { order, first } = race!;
  $('won').textContent = party!.first(first!.id);
  $('how').textContent = order.map((r, i) => `${i + 1}. ${r.name} ${r.done ? `${Math.floor(r.done / 60)}:${String(Math.floor(r.done) % 60).padStart(2, '0')}` : `${r.far}%`}`).join('　');
}
function lay(n: number, m: number, d = ''): void {
  no = n; mode = m; daily = d; auto0 = auto; steps = []; time = 0; over = false;
  const s = game.deal(n, m);
  if (auto0) tidy(game, s, m);
  states = [s]; can = [true];
  reset();
  sound.wake();
  sound.play('deal');
  show('game');
  build();
  dealt();
  save();
  seen.start();
}
/** Goes to another game, to where it was left. */
function choose(g: Rules): void {
  if (no) save();
  game = g;
  no = 0; steps = []; states = []; over = false;
  reset();
  if (book().play && !resume(book().play!)) book().play = null;
}
/** The game that was left unfinished, move by move. False if what was kept makes no sense. */
function resume(k: Play): boolean {
  if (!Array.isArray(k.steps) || !(k.mode in T.games[game.id].modes) || !good(game, k.no, k.mode)) return false;
  mode = k.mode;
  const s = game.deal(k.no, mode);
  if (k.auto0) tidy(game, s, mode);
  const all = [s];
  for (const m of k.steps) {
    const t = copy(end(all));
    if (!Array.isArray(m) || !t.p[m[0]] || !t.p[m[2]] || !game.legal(t, [m[0], m[1], m[2]], mode)) return false;
    play(t, m);
    all.push(t);
  }
  if (game.won(end(all))) return false;
  no = k.no; daily = typeof k.daily === 'string' ? k.daily : ''; auto0 = !!k.auto0; steps = k.steps; states = all; can = [true]; can.length = all.length; time = num(k.time); over = false;
  return true;
}
function reset(): void { ending = 0; plan.clear(); search = null; seek = -1; asked = false; told = false; carry = null; before = null; cur = null; hinted = null; say(); }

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
const exact = (s: State) => `${s.p.join('|')}/${s.n}`;
const next = (): Move | null => plan.get(exact(now())) ?? game.safe?.(now(), mode) ?? null;
/** Begins to find out about a position, unless it is known. */
function wonder(i: number): void {
  search = null;
  if (game.won(states[i])) return;
  if (i && can[i - 1] === false) { can[i] = false; return; }
  if (plan.has(exact(states[i]))) { can[i] = true; return; }
  if (can[i] === false || can[i] === null) return;
  about = i;
  search = new Search(game, states[i], mode);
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
  const t = copy(states[about]);
  tidy(game, t, mode);
  for (const all of search.path) { for (const m of all) { plan.set(exact(t), m); game.run(t, m, mode); } tidy(game, t, mode); }
  search = null;
  if (seek < 0 && about === states.length - 1) known();
}
/** What is known now about the table as it is. */
function known(): void {
  const i = states.length - 1;
  if (asked) { asked = false; hint(); return; }
  if (can[i] === false && ((warn && !told) || !game.tries(now(), mode).length)) { told = true; dead(); }
}
function dead(): void { sound.play('dead'); say(T.dead, [[T.rewind, () => { seek = states.length - 1; say(T.rewinding, [], 0); }, true], [T.ignore, () => say()]], 0); }
function hint(): void {
  if (busy() || race) return;
  if (hinted) { const m = hinted; mark(null); say(); move(m); return; }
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

/** In which pile every card lies. */
const where = (s: State) => new Map(s.p.flatMap((c, p) => c.map((x) => [up(x), p] as const)));
function move(m: Move): boolean {
  const s = now();
  if (!game.legal(s, m, mode)) return false;
  const known1 = plan.get(exact(s)), press1 = m[0] === m[2];
  const one: Step = [...m, auto], t = copy(s);
  // What moves at once, and what follows by itself.
  const first = copy(s);
  game.run(first, m, mode);
  const a = where(s), b = where(first);
  const at1 = [...b].filter(([c, p]) => a.get(c) !== p);
  const later = press1 ? (at1.length > 1 && at1.length <= 10 ? at1.map(([c]) => c) : []) : at1.filter(([, p]) => p !== m[2] && kinds()[p] === 'gone' && !game.pairs).map(([c]) => c).reverse();
  const moved = at1.map(([c]) => c);
  const u = first;
  for (const f of play(t, one)) { const c = up(end(u.p[f[0]])); game.run(u, f, mode); later.push(c); moved.push(c); }
  const had = put();
  steps.push(one); states.push(t);
  can.push(undefined);
  seen.tell(press1 ? 'stock' : 'move');
  if (put() > had) seen.tell('home', put() - had);
  if (game.won(t)) seen.tell('won');
  race?.tell(far(game, t, states[0], mode), game.won(t));
  asked = false;
  carry = null;
  mark(null);
  say();
  const to = kinds()[m[2]];
  sound.play(press1 ? 'lay' : to === 'home' || to === 'gone' || kinds()[m[0]] === 'peak' ? 'home' : 'lay');
  place(moved, later);
  save();
  if (game.won(t)) { finish(later.length); return true; }
  // On the way that is known there is nothing to find out.
  if (known1 && String(known1) === String(m) && (plan.has(exact(t)))) { can[can.length - 1] = true; search = null; } else wonder(states.length - 1);
  if (!search) known();
  return true;
}
const stock = () => kinds().indexOf('stock');
/** Pressed without being told where to go. */
function tap(p: number, i: number): void {
  if (busy()) return;
  const s = now(), held = carry;
  if (kinds()[p] === 'stock') { if (!move([p, 0, p])) { drop(); mark(null); sound.play('no'); say(word(game.why?.(s, p, i, mode) ?? ['noStock'])); } return; }
  if (held) { carry = null; if (held[0] === p) { marks(); return; } if (move([...held, p])) return; }
  const m = game.best(s, p, i, mode);
  if (m && move(m)) return;
  mark(null);
  if (kinds()[p] === 'home' || kinds()[p] === 'gone' || !s.p[p].length) return;
  // One of two that go together: now the other one.
  if (game.pairs && game.taken(s, p, i, mode)) { carry = [p, i]; sound.play('pick'); say(T.partner(SIGNS[11 - rank(s.p[p][i])])); marks(); return; }
  refuse(p, i);
}
const word = ([w, ...n]: [string, ...number[]]): string => { const x = (T as unknown as Record<string, string | ((...n: number[]) => string)>)[w]; return typeof x === 'string' ? x : x(...n); };
function refuse(p: number, i: number): void {
  const s = now();
  sound.play('no');
  say(word(game.why?.(s, p, i, mode) ?? [game.taken(s, p, i, mode) ? 'nowhere' : 'covered']));
  const e = els.get(up(s.p[p][i]))!;
  e.classList.remove('no'); void e.offsetWidth; e.classList.add('no');
}
function cut(to: number): void {
  if (to < 0 || to >= states.length - 1) return;
  const a = where(now());
  steps.length = to; states.length = to + 1; can.length = to + 1;
  if (can[to] !== false) told = false;
  asked = false;
  mark(null);
  sound.play('back');
  const b = where(now());
  place([...b].filter(([c, p]) => a.get(c) !== p).map(([c]) => c));
  cur = null;
  race?.tell(far(game, now(), states[0], mode));
  save();
  wonder(to);
}
function undo(): void { if (busy()) return; if (carry) { drop(); return; } say(); cut(states.length - 2); }
function again(): void {
  if (busy() || !steps.length) return;
  drop();
  const kept1 = { steps: steps.slice(), states: states.slice(), can: can.slice() };
  cut(0);
  before = kept1;
  say(T.restarted, [[T.restore, () => { if (!before) return; ({ steps, states, can } = before); before = null; say(); place(); save(); wonder(states.length - 1); }]], 8);
}
const pay = new Pay();
/** A deal pays once, or one could solve the same one over and over. */
function reward(first: boolean): void {
  const paid = kept('patience-paid') as Record<string, unknown>, key = `${game.id} ${mode}`, had = Array.isArray(paid[key]) ? (paid[key] as number[]) : [];
  pay.begin('normal');
  const fresh = had.includes(no) ? 0 : solved(game.id, mode);
  pay.made(fresh + (first ? DAILY : 0));
  if (fresh) keep('patience-paid', { ...paid, [key]: [...had, no].slice(-REMEMBER) });
}
function finish(n: number): void {
  scored({ g: 'patience', r: 'won', u: 'moves', n: [steps.length], m: `${game.id}${mode || ''}`, s: time });
  over = true;
  const b = book(), c = steps.length, first = !b.fewest[mode], record = first || c < b.fewest[mode];
  b.wins[mode]++;
  if (record) b.fewest[mode] = c;
  reward(!!daily && daily !== b.day);
  if (daily && daily !== b.day) { b.streak = b.day === dayKey(-1, daily) ? b.streak + 1 : 1; b.day = daily; }
  save();
  if (race) rivals();
  $('how').textContent = T.wonAbout(c, clock());
  $('more').textContent = daily ? T.todayDone(b.streak) : record && !first ? T.record : `${T.best(b.fewest[mode])}${T.and}${T.total(b.wins[mode])}`;
  $('won').textContent = T.won;
  if (race) result();
  pay.show($('more'), lang);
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
const ofDay = (key: string) => sure(game, (Math.imul(Math.round(Date.parse(`${key}T00:00Z`) / 864e5) + GAMES.indexOf(game) * 7919, 2654435761) >>> 0) % count(game, 0) + 1, 0);

// ---- drawing -----------------------------------------------------------------------------------------
const table = $('table');
const SVG = (d: string) => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
/** By the number of the card. */
let els = new Map<Card, HTMLElement>();
/** What marks each pile when it is empty. Nothing for those that never fill again. */
let slots: (HTMLElement | null)[] = [];
/** The table for this game, once it has been dealt. */
function build(): void {
  let homes = 0;
  slots = kinds().map((k: Kind, p) => {
    if (k === 'peak' || k === 'waste') return null;
    const e = document.createElement('div');
    e.className = `slot ${k}`;
    e.dataset.p = String(p);
    if (k === 'cell') e.innerHTML = SVG('M12 5v14M5 12h14');
    if (k === 'home') {
      e.append(pip(homes++ % 4, 'ghost'));
      // Where not the ace comes first, it says what does.
      const n = game.first?.(now());
      if (n !== undefined) { const b = document.createElement('b'); b.textContent = SIGNS[n]; e.append(b); }
    }
    if (k === 'stock') e.innerHTML = SVG('M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5');
    return e;
  });
  els = new Map(now().p.flat().map(up).sort((a, b) => a - b).map((c) => {
    const sign = SIGNS[rank(c)], e = cardFace(sign, suit(c), T.card(sign, suit(c)), (h) => FACES[h][0], true);
    e.tabIndex = -1;
    e.dataset.c = String(c);
    return [c, e];
  }));
  table.replaceChildren(...slots.filter((e) => !!e), ...els.values());
  layout();
}

type Spot = [x: number, y: number];
let w = 80, h = 112, fan = 34, low = 16;
let plot: Table = game.table(0, false);
let at: Spot[] = [];
/** Where everything is on a window of this size. */
function layout(): void {
  const land = innerHeight <= 500 && innerWidth > innerHeight;
  $('game').classList.toggle('land', land);
  const W = table.clientWidth, H = table.clientHeight;
  if (!W || !H || !states.length) return;
  const slim = W < 600, side = slim || land ? 5 : 16, top = land ? 6 : slim ? 20 : 26;
  plot = game.table(mode, land);
  const { wide, tall, spots } = plot, still = !spots.some((s) => s.fan === 'down');
  w = Math.floor(Math.min(104, (W - 2 * side) / (wide + (wide - 1) * (slim || land ? 0.08 : 0.18)), (H - top - 6) / tall / 1.4));
  h = w * 1.4;
  const g = Math.min(w * 0.18, (W - 2 * side - wide * w) / (wide - 1)), x0 = (W - wide * w - (wide - 1) * g) / 2;
  // Games without columns never grow, so they may use the whole height.
  const long = still ? Math.min(1.35, Math.max(1, (H - top - 6 - h) / ((tall - 1) * h))) : 1;
  const y0 = still ? top + Math.max(0, (H - top - 6 - h - (tall - 1) * h * long) * 0.4) : top;
  at = spots.map((s) => [x0 + s.x * (w + g), y0 + s.y * h * long]);
  // Where there is room for it, as on a tablet, more of each card shows.
  const room = H - Math.max(...at.filter((_, i) => spots[i].fan === 'down').map(([, y]) => y), 0) - h - 4;
  fan = Math.max(w * (w < 62 ? (land ? 0.52 : 0.66) : 0.42), Math.min(w * 0.62, room / 12));
  low = w * 0.2;
  table.classList.toggle('big', w < 62);
  table.style.setProperty('--w', `${w}px`);
  slots.forEach((e, p) => { if (e) e.style.transform = `translate(${at[p][0]}px,${at[p][1]}px)`; });
}
/** Where each card lies, how high, and whether its face is seen. */
function spots(s: State): Map<Card, [x: number, y: number, z: number, down: boolean]> {
  const out = new Map<Card, [number, number, number, boolean]>(), all = kinds(), H = table.clientHeight;
  s.p.forEach((pile, p) => {
    const [x, y] = at[p], how = plot.spots[p].fan;
    let dy = 0, dx = 0;
    const need = how === 'down' ? pile.slice(0, -1).reduce((n, c) => n + (c < 0 ? low : fan), 0) : 0;
    const k = need ? Math.min(1, (H - y - h - 4) / need) : 1;
    pile.forEach((c, i) => {
      if (how !== 'down') { const n = Math.max(0, i - Math.max(0, pile.length - 3)); dx = how === 'three' ? n * w * 0.36 : 0; dy = how === 'threeDown' ? n * w * 0.5 : 0; }
      if (all[p] === 'stock' && game.id === 'spider') { const n = ((i / 10) | 0) * w * 0.07; if (plot.wide > 10) dy = n; else dx = n; }
      out.set(up(c), [x + dx, y + dy, all[p] === 'peak' ? p + 1 : i + 1, c < 0]);
      if (how === 'down') dy += (c < 0 ? low : fan) * k;
    });
  });
  return out;
}
let settle = 0;
/** Puts all cards where they belong. `top` fly over the others, `later` one after the other. */
function place(top: Card[] = [], later: Card[] = []): void {
  clearTimeout(settle);
  const s = now(), all = spots(s), under1 = new Set(s.p.flatMap((c, p) => (kinds()[p] === 'peak' && c.length && !game.taken(s, p, 0, mode) ? [up(c[0])] : [])));
  for (const [c, e] of els) {
    const [x, y, z, back] = all.get(c)!, k = later.indexOf(c);
    e.style.setProperty('--wait', k < 0 ? '0ms' : `${(later.length < top.length ? 110 : 0) + k * 45}ms`);
    e.style.transform = `translate(${x}px,${y}px)`;
    e.style.zIndex = String(top.includes(c) ? 300 + z + top.indexOf(c) : z);
    e.classList.toggle('back', back);
    e.classList.toggle('under', under1.has(c));
    e.classList.remove('held');
  }
  settle = window.setTimeout(() => { for (const [c, e] of els) { e.style.zIndex = String(all.get(c)![2]); e.style.setProperty('--wait', '0ms'); } }, 260 + later.length * 45);
  words();
  marks();
}
/** The cards come out of the bottom of the table. */
function dealt(): void {
  for (const e of els.values()) { e.style.transition = 'none'; e.style.transform = `translate(${table.clientWidth / 2 - w / 2}px,${table.clientHeight + 20}px)`; }
  void table.offsetWidth;
  for (const e of els.values()) e.style.transition = '';
  place();
  const rows = now().p.filter((_, p) => kinds()[p] === 'col' || kinds()[p] === 'peak');
  let k = 0;
  for (let i = 0; rows.some((c) => c.length > i); i++) for (const c of rows) if (c.length > i) els.get(up(c[i]))!.style.setProperty('--wait', `${(k++ * 470) / rows.flat().length}ms`);
  clearTimeout(settle);
  settle = window.setTimeout(() => els.forEach((e) => e.style.setProperty('--wait', '0ms')), 800);
}
const clock = () => `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(Math.floor(time) % 60).padStart(2, '0')}`;
function words(): void {
  const d = daily.split('-');
  $('no').textContent = daily ? T.daily(+d[1], +d[2]) : T.no(no);
  $('lv').textContent = game.modes > 1 ? T.games[game.id].modes[mode][0] : '';
  $('name').textContent = T.games[game.id].name;
  $('steps').textContent = T.steps(steps.length);
  $('time').textContent = clock();
  $<HTMLButtonElement>('b-undo').disabled = $<HTMLButtonElement>('b-again').disabled = !steps.length;
}
/** The end of a pile: its last card, or its empty place. */
const tip = (p: number): HTMLElement | null => { const c = now().p[p]; return c.length ? els.get(up(end(c)))! : slots[p]; };
/** A card and those that hang on it. */
const group = (p: number, i: number): HTMLElement[] => now().p[p].slice(i).map((c) => els.get(up(c))!);
/** The frames: a hint, what is carried, and where the keys are. */
function marks(): void {
  for (const e of table.querySelectorAll('.lit,.to,.cur')) e.classList.remove('lit', 'to', 'cur');
  if (!states.length || !slots.length) return;
  if (hinted) {
    const [from, i, to] = hinted;
    if (from === to) tip(from)?.classList.add('lit');
    else { for (const e of group(from, i)) e.classList.add('lit'); tip(to)?.classList.add('to'); }
  }
  if (carry) for (const e of group(...carry)) e.classList.add('lit');
  if (keyed && !over) here()?.classList.add('cur');
  const s = stock();
  if (s >= 0) slots[s]!.classList.toggle('done', !game.legal(now(), [s, 0, s], mode));
}
let hush = 0;
/** One line above the buttons, for `secs` seconds or until something happens. */
function say(text = '', acts: [string, () => void, boolean?][] = [], secs = 3.5): void {
  hush = secs;
  if (!text) { $('say').replaceChildren(); return; }
  const d = document.createElement('div');
  d.append(text, ...acts.map(([t, go, main]) => { const b = document.createElement('button'); b.textContent = pad.active && main ? `${io.button('north')}　${t}` : t; b.className = main ? 'go' : ''; b.onclick = () => { b.blur(); go(); }; return b; }));
  $('say').replaceChildren(d);
}

// ---- mouse and finger ----------------------------------------------------------------------------------
let drag: { id: number; p: number; i: number; x: number; y: number; cards: HTMLElement[]; from: Spot; all: Spot[]; on: boolean } | null = null;
/** Pile and place of what is under the pointer. */
function under(t: EventTarget | null): [number, number] | null {
  const c = (t as HTMLElement).closest<HTMLElement>('.card')?.dataset.c, p = (t as HTMLElement).closest<HTMLElement>('.slot')?.dataset.p;
  if (c === undefined) return p === undefined ? null : [+p, 0];
  const pile = now().p.findIndex((x) => x.some((k) => up(k) === +c));
  return [pile, now().p[pile].findIndex((k) => up(k) === +c)];
}
table.addEventListener('pointerdown', (e) => {
  sound.wake();
  keyed = false;
  const u = states.length ? under(e.target) : null;
  if (!u || !game.pairs) drop();
  if (drag || e.button || !u || busy()) return;
  const [p, i] = u, n = game.taken(now(), p, i, mode), all = spots(now());
  const cards = n ? now().p[p].slice(i) : [];
  const from = cards.map((k): Spot => { const a = all.get(up(k))!; return [a[0], a[1]]; });
  drag = { id: e.pointerId, p, i, x: e.clientX, y: e.clientY, cards: cards.map((k) => els.get(up(k))!), from: from[0], all: from, on: false };
  table.setPointerCapture(e.pointerId);
});
table.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag, dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.on) {
    if (hyp(dx, dy) < (e.pointerType === 'mouse' ? 5 : 10) || !d.cards.length) return;
    d.on = true;
    drop();
    mark(null);
    sound.play('pick');
    d.cards.forEach((c, i) => { c.classList.add('held'); c.style.zIndex = String(500 + i); });
  }
  d.cards.forEach((c, i) => { c.style.transform = `translate(${d.all[i][0] + dx}px,${d.all[i][1] + dy}px)`; });
});
table.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (!d.on) { if (hyp(e.clientX - d.x, e.clientY - d.y) < 24) tap(d.p, d.i); return; }
  if (busy()) return place();
  const x = d.from[0] + e.clientX - d.x, y = d.from[1] + e.clientY - d.y;
  // Of the places it may go to, the one it covers most.
  let most = w * h * 0.08, to = -1;
  at.forEach(([px, py], p) => {
    const tall = plot.spots[p].fan === 'down' ? table.clientHeight - py : h;
    const area = Math.max(0, Math.min(x, px) + w - Math.max(x, px)) * Math.max(0, Math.min(y + h, py + tall) - Math.max(y, py));
    if (area > most && game.legal(now(), [d.p, d.i, p], mode)) { most = area; to = p; }
  });
  if (to < 0 || !move([d.p, d.i, to])) place(now().p[d.p].slice(d.i).map(up));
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
/** Where the keys are. */
let cur: [p: number, i: number] | null = null;
let keyed = false;
/** What was picked up with the keys, or the first of a pair. */
let carry: [p: number, i: number] | null = null;
/** Where the keys can go: everything that can be taken, and with something in hand only where it fits. */
function places(): [HTMLElement, number, number][] {
  const s = now(), out: [HTMLElement, number, number][] = [];
  s.p.forEach((c, p) => {
    const e = tip(p);
    if (!e) return;
    if (carry) { if (p === carry[0]) out.push([els.get(up(c[carry[1]]))!, ...carry]); else if (game.legal(s, [...carry, p], mode)) out.push([e, p, Math.max(0, c.length - 1)]); return; }
    if (p === stock()) { out.push([e, p, 0]); return; }
    c.forEach((k, i) => { if (game.taken(s, p, i, mode)) out.push([els.get(up(k))!, p, i]); });
  });
  return out;
}
function here(): HTMLElement | null {
  const all = places();
  if (!all.length) return null;
  const same = cur && (all.find(([, p, i]) => p === cur![0] && i === cur![1]) ?? all.filter(([, p]) => p === cur![0]).pop());
  let to = same;
  if (!to) {
    // The nearest to where it was.
    const [x, y] = cur ? at[cur[0]] : [0, 0];
    to = cur ? all.map((a) => ({ a, d: hyp(at[a[1]][0] - x, at[a[1]][1] - y) })).sort((a, b) => a.d - b.d)[0].a : all.find(([, p]) => kinds()[p] === 'col' || kinds()[p] === 'peak') ?? all[0];
    if (!cur && kinds()[to[1]] === 'col') to = all.filter(([, p]) => p === to![1]).pop()!;
  }
  cur = [to[1], to[2]];
  return to[0];
}
function drop(): void { if (!carry) return; carry = null; say(); marks(); }
function steer(x: number, y: number): void {
  if (busy()) return;
  if (!keyed) { keyed = true; marks(); return; }
  // Cards still on their way are measured where they will lie.
  table.classList.add('still');
  const all = places(), from = here();
  const col = cur && kinds()[cur[0]] === 'col', dy = (e: [HTMLElement, number, number]) => Math.abs(e[0].getBoundingClientRect().y - from!.getBoundingClientRect().y);
  // Columns end at different heights: sideways is always the next one.
  let to = col && x && from ? all.filter(([, p]) => kinds()[p] === 'col' && (at[p][0] - at[cur![0]][0]) * x > 1).sort((a, b) => Math.abs(at[a[1]][0] - at[cur![0]][0]) - Math.abs(at[b[1]][0] - at[cur![0]][0]) || dy(a) - dy(b))[0] : undefined;
  if (!to && from) { const e = ahead(all.map(([a]) => a), from, [x, y]); to = all.find(([a]) => a === e); }
  void table.offsetWidth;
  table.classList.remove('still');
  if (to) cur = [to[1], to[2]];
  mark(null);
}
/** Enter: the card finds its place, or what is in hand is laid down. */
function press(): void {
  if (busy()) return;
  if (!keyed) return steer(0, 1);
  if (!here() || !cur) return;
  if (carry) { const c = carry, to = cur[0]; if (to === c[0]) return drop(); carry = null; move([...c, to]); marks(); return; }
  tap(...cur);
  marks();
}
function lift(): void {
  if (busy()) return;
  if (!keyed) return steer(0, 1);
  if (carry || !here() || !cur || kinds()[cur[0]] === 'stock') return press();
  sound.play('pick');
  hinted = null;
  carry = [...cur];
  marks();
}
/** The first button of what is being said. */
const answer = () => $('say').querySelector<HTMLButtonElement>('button');
onPress((e) => {
  if (page !== 'game' || io.front) return;
  const f = document.activeElement as HTMLElement | null;
  if ((e.code === 'Enter' || e.code === 'Space') && f?.matches('button:focus-visible')) return;
  const all: Record<string, () => void> = { Enter: press, NumpadEnter: press, Space: lift };
  if (all[e.code]) { e.preventDefault(); sound.wake(); all[e.code](); }
});
// Held arrows repeat, as in any list.
addEventListener('keydown', (e) => {
  const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
  if (!way || page !== 'game' || io.front || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  steer(...way);
});
const io = inputs({
  id: 'patience', lines: () => lines(T), on: () => page === 'game',
  change: (lost) => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    if (pad.active) keyed = true;
    caps();
    marks();
    if (lost && page === 'game') open('paused');
  },
  // Escape first puts down what is carried, and goes back everywhere else.
  pause: (byPad, e) => {
    if (page === 'game') { if (e?.code === 'Escape' && carry) drop(); else open('paused'); } else if (page === 'paused' || e?.code === 'Escape') leave();
  },
  runs: {
    undo: { keys: ['KeyZ', 'Backspace'], run: () => { if (page === 'game') { sound.wake(); undo(); } } },
    hint: { keys: ['KeyH'], pad: ['north'], run: (byPad) => { if (page !== 'game') return; sound.wake(); const b = byPad ? answer() : null; if (b) b.click(); else hint(); } },
    lift: { pad: ['west'], run: () => { if (page === 'game') lift(); } },
    mute: { keys: ['KeyM'], run: () => { tuned.muted = !tuned.muted; } },
  },
  settings: tuned, party,
  stop: () => { if (page !== 'game') return; open('paused'); return () => { if (page === 'paused') leave(); }; },
});
const { pad } = io;
const menu = new Menu(pad, () => io.front ?? (page === 'game' ? null : $(page)), () => { if (!io.close()) leave(); });
const nudges = new Nudges(pad);
function caps(): void {
  $('keys').textContent = pad.active ? io.named(T.padKeys) : io.hinted(T.keys);
  $('b-undo').querySelector('kbd')!.textContent = pad.active ? pad.cap('no') : io.key('Z');
  $('b-hint').querySelector('kbd')!.textContent = pad.active ? io.button('north') : io.key('H');
}
function command(dt: number): void {
  io.controls.read();
  if (!pad.active) return;
  if (page !== 'game' || io.front) return menu.read(dt);
  if (pad.pressed('menu')) return;
  if (pad.pressed(pad.yes)) press();
  if (pad.pressed(pad.no)) undo();
  const way = nudges.read(dt);
  if (way) steer(...way);
}

// ---- pages ------------------------------------------------------------------------------------------------
type Page = 'list' | 'title' | 'game' | 'paused' | 'done' | 'rules';
let page: Page = 'list';
/** Where the rules were opened from. */
let from: Page = 'title';
function show(p: Page): void {
  const was = page;
  page = p;
  // The phone app goes by this, by #pause, #paused and #done.
  document.body.classList.toggle('playing', p === 'game');
  for (const x of ['list', 'title', 'paused', 'done', 'rules'] as Page[]) $(x).hidden = x !== p;
  $('game').hidden = p === 'title' || p === 'list' || (p === 'rules' && from === 'title');
  if (p === 'list') list();
  if (p === 'title') title();
  if (p !== 'game') { $(p).scrollTop = 0; ([...$(p).querySelectorAll<HTMLElement>('[data-first],.main')].find((e) => !e.hidden))?.focus({ preventScroll: true }); }
  // Back to the game that was open, which may be far down on a phone.
  if (p === 'list' && was !== 'list') $('games').querySelector('[data-first]')?.scrollIntoView({ block: 'nearest' });
}
function open(p: 'paused' | 'rules'): void {
  if (drag) { drag = null; place(); }
  drop();
  if (p === 'rules') { from = page; text('list1', [...T.games[game.id].rules, ...T.rulesAll]); }
  settings();
  show(p);
}
function leave(): void { if (party?.back()) return; if (page === 'paused') show('game'); else if (page === 'rules') show(from); else if (page === 'done') { away(); show('title'); } else if (page === 'title') show('list'); }
function text(id: string, all: [string, string][]): void {
  $(id).replaceChildren(...all.map(([head, t]) => { const a = document.createElement('article'), b = document.createElement('h3'), p = document.createElement('p'); b.textContent = head; p.textContent = t; a.append(b, p); return a; }));
}
/** A small picture of a table as it is dealt. */
function mini(g: Rules): string {
  const { wide, spots, tall } = g.table(0, false), s = g.deal(1, 0), out: string[] = [];
  const W = 15, H = 14, step = 3.4;
  s.p.forEach((c, p) => {
    const { x, y, fan: how } = spots[p], X = 1 + x * W, Y = 1 + y * H;
    if (!c.length) { if (g.kinds(0)[p] !== 'waste') out.push(`<rect x="${X}" y="${Y}" width="13" height="${H}" rx="2" class="e"/>`); return; }
    (how === 'down' ? c : c.slice(-1)).forEach((k, i) => out.push(`<rect x="${X}" y="${Y + i * step}" width="13" height="${H}" rx="2" class="${k < 0 ? 'b' : suit(k) < 2 ? 'r' : 'f'}"/>`));
  });
  const deep = Math.max(...s.p.map((c, p) => spots[p].y * H + (spots[p].fan === 'down' ? (c.length - 1) * step : 0) + H));
  void tall;
  return `<svg viewBox="0 0 ${wide * W} ${deep + 2}" aria-hidden="true">${out.join('')}</svg>`;
}
function list(): void {
  $('games').replaceChildren(...GAMES.map((g) => {
    const b = document.createElement('button'), n = document.createElement('b'), p = document.createElement('span'), d = document.createElement('div');
    d.innerHTML = mini(g);
    n.textContent = T.games[g.id].name;
    p.textContent = books[g.id].play ? T.going : T.games[g.id].line;
    p.classList.toggle('going', !!books[g.id].play);
    if (g === game) b.dataset.first = '';
    b.append(d, n, p);
    b.onclick = () => { if (g !== game || !no) choose(g); show('title'); };
    return b;
  }));
}
function title(): void {
  const going = !!no && !over, b = book(), w1 = T.games[game.id];
  $('t-name').textContent = w1.name;
  $('t-line').textContent = w1.line;
  $('t-pic').innerHTML = mini(game);
  $('resume').hidden = !going;
  const s = $('start');
  s.textContent = going ? T.fresh : T.start;
  s.className = going ? 'plain' : 'main';
  const t = dayKey();
  $('today').textContent = b.day === t ? T.todayDone(b.streak) : b.day === dayKey(-1) ? T.streak(b.streak) : T.today;
  $('levels').hidden = game.modes < 2;
  $('levels').replaceChildren(...w1.modes.map(([name, about], i) => {
    const l = document.createElement('button'), s = document.createElement('small');
    s.textContent = about;
    l.className = 'plain';
    l.append(name, s);
    l.setAttribute('aria-pressed', String(i === b.mode));
    l.onclick = () => { b.mode = i; save(); [...$('levels').children].forEach((x, k) => x.setAttribute('aria-pressed', String(k === i))); limit(); };
    return l;
  }));
  limit();
}
const limit = () => { $<HTMLInputElement>('num').placeholder = T.numberHint(count(game, book().mode)); };
function settings(): void {
  for (const [id, on] of [['m-auto', auto], ['m-warn', warn]] as const) { $(id).setAttribute('aria-pressed', String(on)); $(id).querySelector('i')!.textContent = on ? T.on : T.off; }
  $('m-auto').hidden = !game.safe;
}
const fresh = (m = book().mode) => begin(sure(game, 1 + Math.floor(Math.random() * count(game, m)), m), m);
$('start').onclick = () => fresh();
$('m-new').onclick = $('next').onclick = () => fresh(daily ? book().mode : mode);
$('resume').onclick = () => { sound.wake(); show('game'); build(); place(); wonder(states.length - 1); };
$('t-back').onclick = leave;
$('m-list').onclick = () => { away(); save(); show('list'); };
$('today').onclick = () => {
  const t = dayKey();
  // Begun already today: go on with it.
  if (daily === t && !over && no) $('resume').click(); else begin(ofDay(t), 0, t);
};
$('pick').onsubmit = (e) => {
  e.preventDefault();
  const n = Number($<HTMLInputElement>('num').value);
  if (!Number.isInteger(n) || n < 1 || n > count(game, book().mode)) { $<HTMLInputElement>('num').value = ''; $('num').focus(); return; }
  const l = book().mode, m = sure(game, n, l);
  $('num').blur();
  begin(m, l);
  if (m !== n) say(T.swapped(n, m), [], 6);
};
$('d-again').onclick = () => begin(no, mode, daily);
$('read').onclick = $('m-rules').onclick = () => open('rules');
$('close').onclick = $('m-back').onclick = leave;
$('m-quit').onclick = $('d-quit').onclick = () => { away(); save(); show('title'); };
$('m-auto').onclick = () => { auto = !auto; settings(); save(); };
$('m-warn').onclick = () => { warn = !warn; settings(); save(); };
for (const [id, go] of [['b-undo', undo], ['b-hint', hint], ['b-again', again], ['pause', () => open('paused')]] as [string, () => void][]) $(id).onclick = (e) => { if (e.detail) $(id).blur(); go(); };
addEventListener('resize', () => { if (!$('game').hidden && states.length) { layout(); place(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && no) save(); });

/** Everything on the page that is not written anew when it is shown. */
function talk(): void {
  T = WORDS[lang];
  if (!html.dataset.hall) html.lang = lang === 'zh' ? 'zh-CN' : lang;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !html.dataset.hall; if (html.dataset.hall) a.href = html.dataset.hall; }
  const after = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!html.dataset.hall;
  $('lang').textContent = TONGUES[after];
  $('lang').lang = after;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('pause').setAttribute('aria-label', T.menu);
  $('levels').setAttribute('aria-label', T.level);
}
talk();
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; talk(); caps(); save(); list(); };
$('cheer').replaceChildren(...['raccoon', 'lion', 'flamingo'].map((id) => { const i = new Image(); i.src = FACES[id][0]; i.alt = ''; return i; }));
caps();
choose(game);
show('list');

/** The second that the clock shows. */
let shown = 0;
const loop = new Loop((dt) => {
  command(dt);
  // The rules are read beside the round, not instead of it.
  music.scene(page === 'game' || page === 'paused' ? (ending > 0 ? null : 'slow') : null, page === 'paused');
  // In a race nobody's clock stands still.
  if (race && !over) { time = race.time; if (page === 'paused' && Math.floor(time) !== shown) { shown = Math.floor(time); $('time').textContent = clock(); } }
  if (page !== 'game' && !(race && over && ending > 0)) return;
  if (ending > 0) { if ((ending -= dt) <= 0) { sound.play('won'); show('done'); } return; }
  const was = race ? shown : Math.floor(time);
  if (!race) time += dt;
  shown = Math.floor(time);
  if (shown !== was) { $('time').textContent = clock(); if (!(Math.floor(time) % 15)) save(); }
  if (hush > 0 && (hush -= dt) <= 0) say();
  think();
});
mods({ id: 'patience', samples, mod, party, loop, sound: tuned, keys: ['patience', 'patience-keys', 'patience-settings'], set: () => ({ patience: { lang, auto, warn } }), title: '#list' });
guideButtons(io, '#m-back', '#list');
loop.start();
// For the tests.
Object.assign(window, { patience: { music, begin, move, party, get race() { return race; }, get over() { return over; }, tap, hint, get game() { return game; }, games: GAMES, choose(id: string) { choose(GAMES.find((g) => g.id === id)!); }, get s() { return now(); }, get can() { return can; }, get steps() { return steps; }, get mode() { return mode; }, get page() { return page; }, get next() { return next(); }, get busy() { return !!search || seek >= 0; }, get cur() { return cur; }, get carry() { return carry; }, set(s: State) { states = [s]; steps = []; can = [undefined]; reset(); build(); place(); wonder(0); } } });
fitted('list');
