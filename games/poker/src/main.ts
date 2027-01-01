// The page around the poker table: the seats, my cards and buttons, the pace of the others, and what is kept.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:poker';
import '../../../shared/content/saving';
import { Loop, Menu, Nudges, keep, kept, type PadCap } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import FACES from 'virtual:faces';
import { Scene, type Seat } from '../../../shared/content/betting';
import { layCarpet } from '../../../shared/content/carpet';
import { cardFace } from '../../../shared/content/cards';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { LookPage, lookOf, type Style } from '../../../shared/content/table';
import { leave, seatAt, setLeft, sitDown, toCoins, topUp, watchCoins } from '../../../shared/content/coins';
import { COIN_SVG, COIN_WORDS } from '../../../shared/content/coin-words';
import { SKILLS, STYLES, better, blind, decide, type StyleId } from './bots';
import { RANKS, draws, made, rank, suit, type Card } from './hand';
import { Game, HOUSE, bigBlind, view, type Act, type Said, type State } from './rules';
import { music } from './music';
import { sound } from './sound';
import { Party, type Deal, type Turns } from '../../../shared/online';
import { online, type Opts, type Player, type Sight, type Table as Round } from './online';
import { SAMPLES, TONGUES, WORDS, type Lang } from './words';
import { scored } from '../../../shared/content/scores';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0;
/** Seconds that what somebody does stays to be seen, a new card, and the end of a hand. */
const PACE = { act: 0.8, fold: 0.5, street: 0.9, end: 2.6, shown: 6 };
/** After I have folded, the rest goes this much faster. */
const HURRY = 0.4;
/** Seconds to hold for everything, and seconds that a button asks whether I am sure. */
const HOLD = 0.7, SURE = 3;

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept('poker');
const page = document.documentElement;
const LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
let level = SKILLS[last.level as number] ? (last.level as number) : 1;
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
let helper = last.helper !== false;
/** The cloth, the wood, and whether the table is seen at a slant. */
const look = lookOf(last.look);
sound.muted = last.muted === true;
layCarpet();
let T = WORDS[lang];
/** `seat`: which seat of the purse the cookies are from. None at the practice table. */
interface Table { s: State; level: number; who: Player[]; seat?: number }
/** A table left behind, if it is whole and somebody can still be asked something. */
function left(t: unknown): Table | null {
  const { s, level: l, who: w, seat: own } = (t ?? {}) as Table, six = (a: unknown) => Array.isArray(a) && a.length === HOUSE.seats;
  try {
    // Its cookies went back to the player when another table was begun.
    if (own !== undefined && seatAt('poker')?.id !== own) return null;
    if (!SKILLS[l] || !six(w) || !w.every((x, i) => CAST.includes(x.hero) && (i ? x.style in STYLES : x.style === ''))) return null;
    if (![s.stacks, s.bets, s.put, s.hole, s.seen, s.folded, s.faced, s.before].every(six) || !Array.isArray(s.deck) || !Array.isArray(s.log) || s.gone.includes(ME)) return null;
    const all = s.stacks.reduce((a, b) => a + b) + (s.end ? 0 : s.put.reduce((a, b) => a + b));
    return all === HOUSE.seats * HOUSE.stack && s.gone.length < HOUSE.seats - 1 ? { s, level: l, who: w, seat: own } : null;
  } catch { return null; }
}
let table = left(last.table);
const save = () => keep('poker', { lang, level, hero, helper, look, muted: sound.muted, table });

// ---- the table now ---------------------------------------------------------------------------------
let game: Game | null = null;
let who: Table['who'] = [];
/** The seat of the purse, none at the practice table. */
let seat: number | undefined;
/** What is before me counts as soon as it changes, so that leaving in the middle of a hand saves no bet. */
const bank = () => { if (seat !== undefined && game) setLeft('poker', seat, game.s.stacks[ME]); };
let skill = 1;
/** Friends at this table, when a lobby is around the page, and the game with them. They play for nothing, and only whoever gave it out knows all cards. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: away, free: true, lang: () => lang });
let turns: Turns<Round, Act, Sight> | null = null;
/** Something was done and has not come back yet, so it must not be done again. */
let sent = false;
/** Nobody plays on, and I have seen how the hand ended. */
let over = false, went = false;
/** Seconds until the next thing happens. */
let wait = 0;
let paused = false;
/** What I would raise to. */
let to = 0;
/** Which button has been pressed once and waits for the second time, and how long it still does. */
let armed = '';
let sure = 0;
/** For how long the key or button for everything has been held. -1: it has to be let go first. */
let held = 0;
let odds = { key: '', value: 0 };

// ---- drawing --------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId, hit = false): HTMLImageElement { const i = new Image(); i.src = FACES[h][+hit]; i.alt = ''; i.draggable = false; return i; }
const num = (n: number) => n.toLocaleString(page.lang || lang);
function coins(n: number): HTMLElement { const e = el('span', 'coins'); e.append(el('i', 'ck'), num(n)); return e; }
const card = (c: Card, cls = '') => { const e = cardFace(RANKS[rank(c)], suit(c), T.card(RANKS[rank(c)], suit(c)), (h) => FACES[h][0]); if (cls) e.classList.add(...cls.split(' ')); return e; };
const nameOf = (p: number) => (p === ME ? T.you : turns?.names.get(p) ?? T.name(who[p].hero));
/** The blinds are half of twenty at the least, so every amount is whole. */
const potNow = () => game!.s.put.reduce((a, b) => a + b, 0);
/** Whether this button asks a second time. */
const isArmed = (id: string) => armed === id;

/** What each seat did last in this street. */
function lately(p: number): Said | undefined { const s = game!.s; return [...s.log].reverse().find((e) => e.seat === p && (e.street === s.street || e.act === 'fold' || e.all)); }
function drawSeats(): void {
  const g = game!, s = g.s, won = new Set(s.end?.pots.flatMap((p) => p.won)), newest = s.log[s.log.length - 1];
  for (let p = 1; p < HOUSE.seats; p++) {
    const box = $(`s${p}`), out = s.gone.includes(p) && !s.end?.out.includes(p), e = lately(p), folded = s.folded[p];
    box.className = `seat${s.ask === p ? ' now' : ''}${folded || out ? ' out' : ''}${won.has(p) ? ' win' : ''}`;
    const body = el('div', 'body'), badge = el('div', 'who'), text = el('div');
    const name = nameOf(p);
    text.append(el('b', name.length > 7 ? 'long' : '', name), out ? el('span', 'coins', T.gone(g.place(p))) : coins(s.stacks[p]));
    badge.append(text);
    const open = s.open && !folded && !out;
    if (s.button === p) { const d = el('u', '', 'D'); d.title = T.dealer; badge.append(d); }
    box.replaceChildren(body, badge, el('div', 'spot'));
    if (open) { const f = el('div', `fan${opened.has(p) ? '' : ' flip'}`); f.append(...s.hole[p].map((c) => card(c, best.has(c) ? 'lit' : ''))); body.append(f); opened.add(p); }
    if (out) continue;
    if (s.end && won.has(p)) { const m = el('em', 'plus'); m.append(coins(gain(p))); m.prepend('+'); box.append(m); continue; }
    if (open && s.end) { box.append(el('em', '', T.made(made([...s.hole[p], ...s.board])))); continue; }
    if (e && (!open || e.all)) { const m = el('em', e.all ? 'all' : e.act === 'bet' || e.act === 'raise' ? 'hot' : '', e.all ? T.all : T.did[e.act]); if (s.bets[p] && e.street === s.street && e.act !== 'fold') m.append(coins(s.bets[p])); if (e === newest && s.log.length !== popped) m.classList.add('new'); box.append(m); }
  }
  popped = s.log.length;
}
/** How much was said when the newest label came up, so that it does so once. */
let popped = 0;
/** Whose cards have been turned over in this hand. */
const opened = new Set<number>();
/** What a seat got out of the middle. */
const gain = (p: number) => game!.s.stacks[p] - game!.s.before[p] + game!.s.put[p];
/** The cards that win, once they are shown. */
let best = new Set<Card>();
let boardWas = 0;
function drawMiddle(): void {
  const s = game!.s;
  $('pot').replaceChildren(el('span', '', T.pot), coins(s.end ? s.end.pots.reduce((n, p) => n + p.amount, 0) : potNow()));
  if (s.board.length < boardWas) boardWas = 0;
  $('board').replaceChildren(...Array.from({ length: 5 }, (_, i) => {
    if (s.board[i] === undefined) return el('span', 'none');
    const c = card(s.board[i], best.size ? (best.has(s.board[i]) ? 'lit' : 'dim') : '');
    if (i >= boardWas) { c.classList.add('fresh'); c.style.setProperty('--i', String(i - boardWas)); }
    return c;
  }));
  boardWas = s.board.length;
  const say = $('say');
  say.classList.toggle('win', !!s.end);
  if (!s.end) { say.textContent = s.ask === ME ? T.turn : s.ask > 0 ? T.waiting(nameOf(s.ask)) : ''; return; }
  const winners = [...new Set(s.end.pots.flatMap((p) => p.won))].sort((a, b) => gain(b) - gain(a));
  say.replaceChildren(...winners.slice(0, 3).map((p) => el('div', '', T.wins(nameOf(p), num(gain(p)), s.end!.shown ? T.made(made([...s.hole[p], ...s.board])) : ''))));
}
function drawMe(): void {
  const g = game!, s = g.s, hole = s.hole[ME], folded = s.folded[ME], e = lately(ME);
  $('me').className = `${folded ? 'out' : ''}${s.end?.pots.some((p) => p.won.includes(ME)) ? ' win' : ''}`;
  // The same two cards stay where they are: new ones would come in from below again at every bet.
  const hand = $('hand'), key = `${s.seed} ${s.hand} ${hole}`;
  if (hand.dataset.key !== key) { hand.dataset.key = key; hand.replaceChildren(...hole.map((c) => card(c))); }
  hole.forEach((c, i) => hand.children[i].classList.toggle('lit', best.has(c)));
  const mine = coins(s.stacks[ME]);
  mine.id = 'stack';
  $('mine').replaceChildren(mine);
  if (s.button === ME) { const d = el('u', '', 'D'); d.title = T.dealer; $('mine').append(d); }
  if (e && !s.end) { const m = el('em', e.all ? 'all' : '', e.all ? T.all : T.did[e.act]); if (s.bets[ME] && e.street === s.street) m.append(coins(s.bets[ME])); $('mine').append(m); }
  const help = $('help');
  help.hidden = !helper || folded || (!!s.end && (!s.end.shown || s.end.pots.some((p) => p.won.includes(ME))));
  if (help.hidden) return;
  const lines: HTMLElement[] = [];
  if (!s.board.length) lines.push(el('span', '', T.best(Math.max(1, Math.round(better(hole[0], hole[1]) * 100)))));
  else {
    lines.push(el('span', '', T.made(made([...hole, ...s.board]))));
    const d = draws(hole, s.board);
    if (s.board.length < 5 && !s.end && (d.flush || d.straight)) lines.push(el('span', 'draw', d.flush ? T.flushDraw : T.straightDraw));
  }
  if (!s.end && !s.open) {
    const others = g.live.length - 1, key = `${s.seed} ${s.hand} ${s.board.length} ${others}`;
    if (odds.key !== key) odds = { key, value: blind(hole, s.board, others, s.hand * 97 + s.board.length) };
    const o = el('span', 'odds', `${T.odds} `);
    o.append(el('b', '', `${Math.round(odds.value * 100)}%`));
    lines.push(o);
  }
  help.replaceChildren(...lines);
}
/** A button with a word, what it costs, and the key of the gamepad. */
function face(id: string, word: string, amount = 0, cap?: PadCap | 'yes' | 'no'): void {
  const b = $(id);
  b.replaceChildren(el('span', '', word));
  if (amount) b.append(coins(amount));
  if (cap && pad.active) b.append(el('kbd', '', io.button(cap)));
  b.classList.toggle('sure', isArmed(id));
}
function drawActs(): void {
  const g = game!, s = g.s, mine = s.ask === ME && !s.end && !sent, foot = $('acts');
  const skip = !mine && (!!s.end || s.folded[ME]);
  foot.classList.toggle('wait', !mine);
  $('b-go').hidden = !skip;
  $('four').hidden = skip;
  if (skip) { face('b-go', s.end ? T.next : T.skip, 0, 'yes'); $('size').classList.add('off'); return; }
  const can = mine ? g.can(ME) : { call: 0, least: 0, most: 0 }, raises = can.most > 0 && can.least < can.most;
  to = Math.min(can.most, Math.max(can.least, to));
  $('size').classList.toggle('off', !raises);
  const range = $<HTMLInputElement>('range');
  range.disabled = $<HTMLButtonElement>('b-half').disabled = $<HTMLButtonElement>('b-full').disabled = !raises;
  range.setAttribute('aria-valuetext', num(to));
  if (raises) { range.value = String(Math.round(place(to) * 1000)); range.style.setProperty('--at', `${place(to) * 100}%`); }
  for (const [id, off] of [['b-fold', !mine], ['b-call', !mine], ['b-raise', !raises], ['b-all', !mine || (!can.most && can.call < s.stacks[ME])]] as const) $<HTMLButtonElement>(id).disabled = off;
  face('b-fold', isArmed('b-fold') ? T.sureFold : T.fold, 0, 'no');
  face('b-call', can.call || !mine ? T.call : T.check, can.call, 'yes');
  face('b-raise', s.street && !s.bets.some((b) => b) ? T.bet : T.raise, raises ? to : 0, 'west');
  face('b-all', isArmed('b-all') ? T.sureAll : T.allIn, 0, 'north');
}
/** The slider is finer among the small amounts, which are chosen most. */
const place = (n: number) => { const { least, most } = game!.can(ME); return most > least ? Math.sqrt((n - least) / (most - least)) : 0; };
function size(n: number): void {
  const { least, most } = game!.can(ME), unit = game!.s.big / 2;
  n = Math.max(least, Math.min(most, Math.round(n / unit) * unit));
  if (n === to) return;
  to = n;
  sound.play('tick');
  drawActs();
}
/** This part of the pot on top of what has to be paid. */
const part = (x: number) => { const g = game!, { call } = g.can(ME); size(g.high + (potNow() + call) * x); };
function draw(): void {
  const s = game!.s;
  best = new Set(s.end?.shown ? s.end.pots.flatMap((p) => p.won).flatMap((p) => made([...s.hole[p], ...s.board]).cards) : []);
  $('no').textContent = T.hand(s.hand);
  const step = HOUSE.every - ((s.hand - 1) % HOUSE.every);
  $('blinds').textContent = T.blinds(num(bigBlind(s.hand) / 2), num(bigBlind(s.hand)));
  $('up').textContent = T.up(step);
  drawSeats();
  drawMiddle();
  drawMe();
  drawActs();
}

// ---- what I do ------------------------------------------------------------------------------------
const mine = () => !!game && !sent && !paused && !game.s.end && game.s.ask === ME && !$('game').hidden && $('done').hidden;
function mineDo(a: Act): void {
  if (!mine()) return;
  armed = '';
  // With friends it only has happened when it comes back.
  if (turns) { if (!new Game(structuredClone(game!.s)).act(ME, a)) return; (document.activeElement as HTMLElement | null)?.blur(); sent = true; turns.act(a); drawActs(); return; }
  if (game!.act(ME, a)) { (document.activeElement as HTMLElement | null)?.blur(); after(); save(); }
}
/** True on the second press. */
function twice(id: string): boolean { if (armed === id) { armed = ''; return true; } armed = id; sure = SURE; sound.play('tick'); drawActs(); return false; }
function fold(): void { if (mine() && (game!.can(ME).call || twice('b-fold'))) mineDo({ do: 'fold' }); }
function meet(): void { mineDo({ do: 'call' }); }
function raise(): void { if (mine() && !$<HTMLButtonElement>('b-raise').disabled) mineDo({ do: 'raise', to }); }
function everything(): void { if (!mine()) return; const { most, call } = game!.can(ME); if (most) mineDo({ do: 'raise', to: most }); else if (call === game!.s.stacks[ME]) mineDo({ do: 'call' }); }
/** On to the next hand, or past the rest of one I am out of. */
function go(): void {
  const g = game;
  if (!g || paused || $('b-go').hidden || !$('done').hidden) return;
  if (turns) { if (g.s.end) goOn(); else while (turns.waits && !game!.s.end) heard(); return; }
  if (!g.s.end) { while (!g.s.end) one(); after(); } else wait = 0;
}

// ---- the pace -------------------------------------------------------------------------------------
/** One thing that is not mine to do. */
function one(): void {
  const g = game!, s = g.s, p = s.ask;
  if (p < 0) { g.next(); return; }
  const style = STYLES[who[p].style as StyleId], a = decide(view(g, p), style, SKILLS[skill], (Math.imul(s.seed, 31) ^ (s.hand * 8191 + s.log.length * 131 + p)) | 0);
  // Never allowed to stand still, whatever a player comes up with.
  if (!g.act(p, a)) g.act(p, { do: 'call' });
}
/** Something has happened: show it, let it be heard, and leave it for a moment. */
let told = { hand: '', log: 0, open: false, end: false, ask: -1 };
const scene = new Scene(look), quiet = matchMedia('(prefers-reduced-motion: reduce)');
/** What the seats look like now. */
function seats(): Seat[] {
  const g = game!, s = g.s, won = new Set(s.end?.pots.flatMap((p) => p.won));
  return who.map((w, p) => {
    const gone = s.gone.includes(p) && !s.end?.out.includes(p), cards = !gone && !s.folded[p];
    return { hero: w.hero, here: !gone, cards, open: s.open && cards && p !== ME, bet: s.end ? 0 : s.bets[p], now: s.ask === p, won: won.has(p) ? Math.max(0, gain(p)) : 0 };
  });
}
/** Has the animals do what has happened since the last time. */
function perform(streets: boolean): void {
  const s = game!.s, now = seats(), hand = `${s.seed} ${s.hand}`, fresh = s.log.slice(told.log), was = told, inPot = potNow() - s.bets.reduce((a, b) => a + b, 0);
  told = { hand, log: s.log.length, open: s.open, end: !!s.end, ask: s.ask };
  scene.haste = s.folded[ME] ? HURRY : 1;
  if (quiet.matches) { scene.still(now, s.end ? 0 : inPot); return; }
  if (was.hand !== hand && s.log.length > 2) { scene.still(now, s.end ? 0 : inPot); return; }
  if (was.hand !== hand) { scene.still(now.map((x) => ({ ...x, bet: 0 })), 0); scene.show(now); now.forEach((x, p) => { if (x.bet) scene.move(p, 'bet'); }); return; }
  if (s.end && !was.end) {
    // The rest was skipped, or it ends by itself.
    if (fresh.length > 1) scene.still(now, potNow()); else { scene.show(now); if (fresh.length) scene.move(fresh[0].seat, 'fold'); scene.gather(); }
    if (!was.open) now.forEach((x, p) => { if (x.open) scene.move(p, 'show'); });
    scene.pay();
    return;
  }
  if (fresh.length > 1) { scene.still(now, inPot); return; }
  scene.show(now);
  if (streets) { scene.gather(); scene.move(now[s.button]?.here ? s.button : now.findIndex((x) => x.here), 'turn'); }
  for (const e of fresh) scene.move(e.seat, e.all ? 'all' : e.act === 'fold' ? 'fold' : e.act === 'check' ? 'check' : 'bet');
  if (s.open && !was.open) now.forEach((x, p) => { if (x.open) scene.move(p, 'show'); });
  if (s.ask > 0 && s.ask !== was.ask && !fresh.some((e) => e.seat === s.ask)) scene.move(s.ask, 'peek');
}
function after(streets = false): void {
  bank();
  const s = game!.s, e = s.log[s.log.length - 1], fast = s.folded[ME] ? HURRY : 1;
  if (s.end) { sound.play(s.end.pots.some((p) => p.won.includes(ME)) ? 'won' : 'take'); wait = s.end.shown ? PACE.shown : PACE.end; } else if (streets) { sound.play('board'); wait = PACE.street * (s.open ? 1.6 : fast); } else {
    sound.play(e.all ? 'all' : e.act === 'fold' ? 'fold' : e.act === 'check' ? 'check' : e.act === 'raise' || e.act === 'bet' ? 'raise' : 'chips');
    wait = (e.act === 'fold' ? PACE.fold : PACE.act) * fast;
  }
  if (s.ask === ME) { to = 0; const { least, most } = game!.can(ME); if (most) to = Math.min(most, Math.max(least, Math.round((game!.high + (potNow() + game!.can(ME).call) * 0.5) / (s.big / 2)) * (s.big / 2))); if (e.seat !== ME) sound.play('turn'); }
  draw();
  perform(streets);
}
/** The next thing that happened at a table with friends. False if there is nothing new. */
function heard(): boolean {
  const d = turns?.take();
  if (!d) return false;
  const street = game?.s.street;
  game = new Game(d.v.s);
  ({ who, over } = d.v);
  if (d.seat === -1 || d.seat === ME) sent = false;
  if (d.late && d.seat === ME) party!.tooLate(party!.table.me);
  if (d.seat === -1) { went = false; dealt(); } else after(game.s.street !== street);
  return true;
}
/** I have seen how the hand ended. The next one comes when all have. */
function goOn(): void { if (over) return finish(); if (went) return; went = true; turns!.next(); $<HTMLButtonElement>('b-go').disabled = true; }
function tick(dt: number): void {
  if (turns && !game) heard();
  if (game && !$('game').hidden && $('look').hidden) scene.tick(dt);
  if (!game || (paused && !turns) || $('game').hidden || !$('done').hidden) return;
  const s = game.s;
  if (armed && (sure -= dt) <= 0) { armed = ''; drawActs(); }
  if (s.ask === ME && !s.end && !turns?.waits) return;
  // Somebody who is far behind hurries after the others.
  if ((wait -= dt) > 0 && !(turns && turns.waits > 6)) return;
  if (turns) { if (!heard() && s.end) goOn(); return; }
  if (s.end) { if (s.gone.includes(ME) || game.over) finish(); else deal(); return; }
  const was = s.street;
  one();
  after(s.street !== was);
}
/** Everything, held long enough. `on` is whether it is held now. */
function holding(on: boolean, dt: number): void {
  if (!on || !mine() || $<HTMLButtonElement>('b-all').disabled) { if (held) { held = on ? -1 : 0; $('b-all').style.removeProperty('--held'); } else if (on) held = -1; return; }
  if (held < 0) return;
  held += dt;
  $('b-all').style.setProperty('--held', `${Math.min(1, held / HOLD) * 100}%`);
  if (held >= HOLD) { held = -1; $('b-all').style.removeProperty('--held'); everything(); }
}

// ---- a gamepad -------------------------------------------------------------------------------------
/** Whether one is at the table with nothing over it. */
const atTable = (): boolean => !!(game && !paused && !$('game').hidden && $('done').hidden);
const io = inputs({
  id: 'poker', lines: () => lines(T), keys: { KeyA: 'all' }, pad: { north: 'all' }, on: atTable,
  change: (lost) => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    io.caps();
    hints();
    if (game) { drawActs(); if (lost && !$('game').hidden && $('done').hidden) pause(true); }
  },
  pause: (byPad) => { if (byPad && party?.sheet) return; if (!close() && (!byPad || atTable() || paused)) pause(!paused); },
  runs: {
    fold: { keys: ['KeyF'], run: () => { if (atTable() && mine()) fold(); } },
    call: { keys: ['KeyC'], run: () => { if (atTable() && mine()) meet(); } },
    raise: { keys: ['KeyR'], pad: ['west'], run: () => { if (atTable() && mine()) raise(); } },
    half: { keys: ['Digit1'], pad: ['l1'], run: () => { if (atTable() && mine()) part(0.5); } },
    whole: { keys: ['Digit2'], pad: ['r1'], run: () => { if (atTable() && mine()) part(1); } },
    view: { keys: ['KeyV'], pad: ['view'], run: () => { if (atTable()) turn(); } },
    mute: { keys: ['KeyM'], run: () => $('m-sound').click() },
  },
  when: () => !party?.sheet,
  stop: () => { if (!game || paused || $('game').hidden || !$('done').hidden) return; pause(true); return () => { if (paused) pause(false); }; },
});
const { controls, keys, pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? ['rules', 'look', 'paused', 'done', 'title'].map($).find((p) => !p.hidden) ?? null, () => { if (!guide.close() && !party?.back() && !folds.close() && !close() && paused) pause(false); });
const nudges = new Nudges(pad);
function command(dt: number): void {
  controls.read();
  holding(!guide.front && (keys.down('all') || pad.down('all')), dt);
  controls.flush(); keys.flush();
  if (!pad.active) return;
  if (pad.pressed('menu')) return;
  if (!atTable() || guide.front) return menu.read(dt);
  menu.read(dt);
  const way = nudges.read(dt);
  if (!mine()) { if (pad.pressed(pad.yes)) go(); return; }
  if (way) nudge(way[0] || -way[1] * 4);
  if (pad.pressed(pad.no)) fold(); else if (pad.pressed(pad.yes)) meet();
}
/** So many small steps up or down. They grow with the amount. */
function nudge(n: number): void { if ($<HTMLInputElement>('range').disabled) return; const unit = game!.s.big / 2; size(to + n * unit * Math.max(1, Math.round(to / unit / 20))); }
const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); });

// ---- pages -----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void {
  paused = false;
  for (const p of ['title', 'game', 'done', 'rules', 'look', 'paused']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === 'game');
  if (id === 'title') { $('resume').hidden = !(table = left(table)); stakes(); }
}
function pause(on: boolean): void {
  if (!game || $('game').hidden || !$('done').hidden) return;
  paused = on;
  $('paused').hidden = !on;
  if (on) { notes(); $('paused').scrollTop = 0; $('m-back').focus({ preventScroll: true }); } else (document.activeElement as HTMLElement | null)?.blur();
}
/** What has been seen of the others. */
function notes(): void {
  const s = game!.s, rate = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '–');
  $('notes').replaceChildren(...[T.notesHead, ...who.map((w, p) => { const x = s.seen[p]; return [w.hero, rate(x.came, x.hands), rate(x.raised, x.hands), rate(x.folds, x.folds + x.calls + x.bets)]; })].map((cells, i) => {
    const tr = el('tr');
    if (i && s.gone.includes(i - 1)) tr.className = 'out';
    tr.append(...cells.map((c, k) => { const td = el(i ? 'td' : 'th', '', i && !k ? nameOf(i - 1) : c); if (i && !k) td.prepend(pic(c as HeroId)); return td; }));
    return tr;
  }));
}
function deal(): void {
  game!.deal();
  dealt();
}
function dealt(): void {
  boardWas = 0;
  opened.clear();
  told.hand = '';
  armed = '';
  $<HTMLButtonElement>('b-go').disabled = false;
  if (!turns) { table = { s: game!.s, level: skill, who, seat }; save(); }
  after();
  sound.play('deal');
  $('hand').classList.remove('dealt');
  void $('hand').offsetWidth;
  $('hand').classList.add('dealt');
  wait = 0.9;
}
function sit(g: Game, names: Table['who'], l: number): void { sound.wake(); game = g; who = names; skill = l; show('game'); }
function shuffled<X>(all: X[]): X[] {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** A game with friends begins on every device at once. The cards come with the first thing that is heard. */
function together(_: Deal<HeroId, Opts>): void { seat = undefined; odds.key = ''; game = null; turns = party!.playTurns(online); sound.wake(); show('game'); heard(); }
/** Away from the table. */
function away(): void { save(); turns = null; sent = false; party?.done(); game = null; show('title'); }
/** At a cookie table the player brings the cookies, at the practice table they are for nothing. */
function begin(seed = (Math.random() * 2 ** 31) | 0, practice = false): void {
  if (party) { away(); sound.wake(); return party.ready(hero, { level }); }
  seat = practice ? undefined : sitDown('poker', HOUSE.stack)?.id;
  if (!practice && seat === undefined) { stakes(); return; }
  // Anybody can come, each with one of the ways to play, and nobody twice.
  const others = shuffled(CAST.filter((h) => h !== hero)), ways = shuffled(Object.keys(STYLES) as StyleId[]);
  sit(Game.start(seed), [{ hero, style: '' }, ...ways.map((style, i) => ({ hero: others[i], style }))], level);
  dealt();
}
function resume(): void {
  if (!table) return;
  seat = table.seat;
  sit(new Game(table.s), table.who, table.level);
  opened.clear();
  told.hand = '';
  after();
  wait = 0.9;
}
/** What the next table costs, on the first and on the last page. */
function stakes(): void {
  const w = COIN_WORDS[lang], more = topUp('poker', HOUSE.stack);
  if (party) { $('start').hidden = $('again').hidden = false; $('practice').hidden = $('free').hidden = true; $('stake').textContent = w.practiceHow; return; }
  $('start').hidden = $('again').hidden = more === null;
  $('stake').textContent = more === null ? w.poor(lacking()) : `${w.stake(HOUSE.stack)}${more ? ` (${w.topUp(more)})` : ''}`;
  for (const id of ['practice', 'free']) { $(id).textContent = w.practice; $(id).title = w.practiceHow; $(id).className = more === null ? 'big' : 'plain'; }
}
/** How many are missing, coins and cookies together. */
const lacking = () => { let [lo, hi] = [0, HOUSE.stack]; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (topUp('poker', m) === null) hi = m - 1; else lo = m; } return HOUSE.stack - lo; };
function finish(): void {
  scored({ g: 'poker', r: game!.place(ME) === 1 ? 'won' : 'lost', u: 'place', n: [game!.place(ME), HOUSE.seats], h: who[ME].hero });
  const g = game!, s = g.s, won = g.place(ME) === 1, w = COIN_WORDS[lang];
  bank();
  const back = seat === undefined ? null : leave('poker', seat);
  seat = undefined;
  if (turns) { turns = null; pause(false); party!.done(); } else table = null;
  save();
  document.body.classList.remove('playing');
  $('result').textContent = won ? T.won : T.lost(g.place(ME));
  const by = won ? -1 : (s.end!.pots.find((p) => p.seats.includes(ME))?.won[0] ?? -1);
  $('why').textContent = [by > 0 ? T.wonBy(nameOf(by)) : '', T.about(s.hand)].filter(Boolean).join(lang === 'zh' ? '，' : ' · ');
  $('ends').replaceChildren(...who.map((_, p) => p).sort((a, b) => (g.place(a) || 0) - (g.place(b) || 0) || s.stacks[b] - s.stacks[a]).map((p) => {
    const e = el('div', `end${p === ME ? ' mine' : ''}`), at = g.place(p);
    e.append(el('i', '', at ? String(at) : '–'), pic(who[p].hero), el('b', '', nameOf(p)), at > 1 ? el('span') : at ? coins(s.stacks[p]) : coins(s.stacks[p]));
    return e;
  }));
  $('paid').replaceChildren(...(back ? [w.back(back.paid), ...(back.over ? [w.over(back.over)] : [])] : [w.free]).map((t) => el('span', '', t)));
  const swap = $<HTMLButtonElement>('swap');
  swap.hidden = !back?.paid;
  swap.disabled = false;
  swap.innerHTML = COIN_SVG;
  swap.append(el('span', '', w.swap(back?.paid ?? 0)));
  swap.onclick = () => { if (toCoins(back!.paid)) { swap.disabled = true; stakes(); $($('again').hidden ? 'free' : 'again').focus({ preventScroll: true }); } };
  stakes();
  sound.play(won ? 'won' : 'lost');
  $('done').hidden = false;
  $('done').scrollTop = 0;
  $($('again').hidden ? 'free' : 'again').focus({ preventScroll: true });
}
const parse = (t: string) => t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1) as (typeof RANKS)[number]) * 4 + 'hdsc'.indexOf(x.slice(-1)));
function hints(): void { $('keys').textContent = pad.active ? io.named(T.pad) : io.hinted(T.keys); }
function set(id: string, word: string, on: boolean): void { $(id).replaceChildren(el('span', '', word), el('i', '', on ? T.on : T.off)); $(id).setAttribute('aria-pressed', String(on)); }
function talk(): void {
  T = WORDS[lang];
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!page.dataset.hall;
  $('lang').textContent = TONGUES[next];
  $('lang').lang = next;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('pause').setAttribute('aria-label', T.menu);
  $('range').setAttribute('aria-label', T.amount);
  hints();
  stakes();
  set('m-sound', T.sound, !sound.muted);
  set('m-help', T.helper, helper);
  $('levels').setAttribute('aria-label', T.level);
  $('levels').replaceChildren(...T.levels.map((t, i) => { const b = el('button', 'plain', t); b.onclick = () => { level = i; save(); for (const x of $('levels').children) x.setAttribute('aria-pressed', String(x === b)); }; b.setAttribute('aria-pressed', String(i === level)); return b; }));
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; save(); for (const x of $('heroes').children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }));
  $('list').replaceChildren(...T.book.map((x) => { const a = el('article'); a.append(el('h3', '', x.head), el('p', '', x.text)); return a; }));
  const order = $('list').lastElementChild!, grid = el('div', 'ranks');
  SAMPLES.forEach((t, i) => { const row = el('div'), f = el('div', 'fan'); f.append(...parse(t).map((c) => card(c))); row.append(f, el('b', '', T.ranks[i])); grid.append(row); });
  order.append(grid);
  order.classList.add('all');
  const foes = el('article', 'all');
  // Who plays how is only known at the table. Before that, the ways alone.
  const foe = (st: StyleId | '', h?: HeroId, name = '') => { const d = el('div', 'foe'), p = el('p', '', st && T.styles[st]); if (h) { p.prepend(el('b', '', name), ' '); d.append(pic(h)); } d.append(p); return d; };
  if (paused) foes.append(el('h3', '', T.table), ...who.slice(1).map((w, i) => foe(w.style, w.hero, nameOf(i + 1))));
  else foes.append(el('h3', '', T.foes), el('p', '', T.anyone), ...(Object.keys(STYLES) as StyleId[]).map((st) => foe(st)));
  $('list').append(foes);
  looksPage.fill(T);
  dress({});
  $('view').setAttribute('aria-label', T.view);
  $('show').replaceChildren(card(12 * 4 + 2), card(12 * 4));
}
// ---- how the table looks ----
function dress(change: Partial<Style>): void {
  Object.assign(look, change);
  save();
  scene.dress(look);
  $('game').classList.toggle('tilt', look.tilt);
  $('view').textContent = look.tilt ? '3D' : '2D';
  looksPage.mark();
}
const looksPage = new LookPage(look, dress, true);
const turn = () => { dress({ tilt: !look.tilt }); if (quiet.matches) scene.snap(); };
let from: HTMLElement | null = null;
const looks = (e: Event) => { from = e.currentTarget as HTMLElement; $('look').hidden = false; $('look').scrollTop = 0; looksPage.mark(); $('l-close').focus({ preventScroll: true }); };
/** Shuts what lies on top. False if there is nothing. */
function close(): boolean { const id = !$('rules').hidden ? 'close' : !$('look').hidden ? 'l-close' : ''; if (id) $(id).click(); return !!id; }
const rules = () => { talk(); $('rules').hidden = false; $('rules').scrollTop = 0; $('close').focus({ preventScroll: true }); };

// ---- buttons and keys -----------------------------------------------------------------------------
$('b-fold').onclick = fold;
$('b-call').onclick = meet;
$('b-raise').onclick = raise;
$('b-all').onclick = () => { if (mine() && twice('b-all')) everything(); };
$('b-go').onclick = go;
$('b-half').onclick = () => { if (mine()) part(0.5); };
$('b-full').onclick = () => { if (mine()) part(1); };
$('range').addEventListener('input', () => { if (!mine()) return; const { least, most } = game!.can(ME), x = Number($<HTMLInputElement>('range').value) / 1000; size(least + (most - least) * x * x); });
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
// Chrome gives no click for a tap that follows closely on a drag, so Raise would miss right after the slider. The finger lifting counts instead.
$('acts').addEventListener('touchend', (e) => {
  const b = (e.target as HTMLElement).closest('button'), t = e.changedTouches[0];
  if (!b || b.disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
  e.preventDefault();
  b.click();
}, { passive: false });
$('start').onclick = $('again').onclick = () => begin();
$('practice').onclick = $('free').onclick = () => begin(undefined, true);
// Changed at the exchange of the lobby, or in another tab.
watchCoins(() => { if (!$('title').hidden || !$('done').hidden) stakes(); });
$('resume').onclick = resume;
$('home').onclick = $('m-quit').onclick = away;
$('pause').onclick = () => pause(true);
$('m-back').onclick = () => pause(false);
$('read').onclick = $('m-rules').onclick = rules;
$('t-look').onclick = $('m-look').onclick = looks;
$('l-close').onclick = () => { $('look').hidden = true; from?.focus({ preventScroll: true }); };
$('view').onclick = turn;
$('close').onclick = () => { $('rules').hidden = true; if (paused) $('m-rules').focus({ preventScroll: true }); };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
$('m-sound').onclick = () => { sound.muted = !sound.muted; save(); set('m-sound', T.sound, !sound.muted); };
$('m-help').onclick = () => { helper = !helper; save(); set('m-help', T.helper, helper); draw(); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (!atTable() || guide.front) return;
  sound.wake();
  // A button that was reached with Tab is pressed by the browser.
  const own = (document.activeElement as HTMLElement | null)?.closest('button');
  if (own && (e.code === 'Enter' || e.code === 'Space')) return;
  const on: Record<string, () => void> = { Space: () => (mine() ? meet() : go()), Enter: () => (mine() ? raise() : go()) };
  if (on[e.code]) { e.preventDefault(); on[e.code](); }
});
// The arrows repeat while they are held.
addEventListener('keydown', (e) => {
  const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 4, ArrowDown: -4 }[e.code];
  if (!n || guide.front || !mine() || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  nudge(n);
}, { capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
talk();
show('title');
ruled(mod, Game, RULES);
mods({ id: 'poker', samples, mod, party, loop, sound, keys: ['poker', 'poker-keys'], set: () => ({ poker: { lang, level, hero, helper, look } }) });
guideButtons(io, '#m-back');
loop.start();
// For the tests and the film.
Object.assign(window, { poker: { guide, begin, get party() { return party; }, get turns() { return turns; }, get mine() { return mine(); }, get game() { return game; }, get paused() { return paused; }, get to() { return to; }, get held() { return held; }, Game, HOUSE, sit(g: Game, names: Table['who'], l = 1) { sit(g, names, l); dealt(); }, redraw: (streets = false) => { after(streets); }, scene, look, dress, hurry() { wait = 0; }, film: () => loop.stop(), frame: tick } });
/** The animals become a button where the title has no room for them. */
const folds = fitted('title', { heroes: 'hero' });
