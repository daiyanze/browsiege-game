// The page around the table of twenty-one: the seats, my cards and buttons, the pace of the others, and what is kept.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:blackjack';
import '../../../shared/content/saving';
import { Loop, Menu, Nudges, Rng, keep, kept, type PadCap } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import FACES from 'virtual:faces';
import { Scene, type Seat } from '../../../shared/content/betting';
import { layCarpet } from '../../../shared/content/carpet';
import { cardFace } from '../../../shared/content/cards';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { COIN_SVG, COIN_WORDS } from '../../../shared/content/coin-words';
import { LookPage, lookOf, type Style } from '../../../shared/content/table';
import { scored } from '../../../shared/content/scores';
import { SKILLS, STYLES, decide, risk, round, safest, table as wise, type StyleId } from './bots';
import { buyIn, cashOut, clear, coins as bytes, cookies, funds, holds, missing, remain, toCoins, watchCoins } from './purse';
import { Game, HOUSE, PLAYERS, RANKS, count, rank, suit, view, worth, type Act, type Card, type Hand, type State } from './rules';
import { music } from './music';
import { sound } from './sound';
import { Party, type Deal, type Turns } from '../../../shared/online';
import { online, type Opts, type Player, type Sight, type Table as Round } from './online';
import { TONGUES, WORDS, type Lang } from './words';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0, BANK = HOUSE.bank;
/** Seconds that a bet, a decision, the first cards, a card of the bank, and the end of a hand stay to be seen. */
const PACE = { bet: 0.5, act: 0.75, deal: 1.3, bank: 0.85, end: 3.4, cut: 4.6 };
/** Once I am done, the rest goes this much faster. */
const HURRY = 0.55;
/** Seconds to hold for everything, seconds that a button asks whether I am sure, and seconds between the first cards. */
const HOLD = 0.7, SURE = 3, GAP = 0.05;

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept('blackjack');
const page = document.documentElement;
const LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
let level = SKILLS[last.level as number] ? (last.level as number) : 1;
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
let helper = last.helper !== false;
const look = lookOf(last.look);
sound.muted = last.muted === true;
layCarpet();
let T = WORDS[lang];
/** `seat` is the number of the seat that was paid for, 0 at the practice table. */
interface Table { s: State; level: number; seat: number; who: Player[] }
/** A table left behind, if it is whole and I still sit at it. */
function left(t: unknown): Table | null {
  const { s, level: l, seat: id, who: w } = (t ?? {}) as Table, six = (a: unknown) => Array.isArray(a) && a.length === HOUSE.seats, whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  try {
    if (!SKILLS[l] || !whole(id) || !holds(id) || !six(w) || !w.every((x, i) => CAST.includes(x.hero) && (i && i !== BANK ? STYLES.includes(x.style as StyleId) : x.style === ''))) return null;
    if (![s.stacks, s.before, s.bets, s.hands].every(six) || !s.stacks.every(whole) || !s.bets.every(whole) || !Array.isArray(s.shoe) || !Array.isArray(s.bank) || !Array.isArray(s.log) || !['bet', 'play', 'bank', 'end'].includes(s.phase) || s.gone.includes(ME)) return null;
    // A hand takes from the shoe, so an empty one would never end.
    return s.shoe.length > 20 && s.shoe.every((c) => c >= 0 && c < 52) && s.gone.length < PLAYERS.length - 1 ? { s, level: l, seat: id, who: w } : null;
  } catch { return null; }
}
let table = left(last.table);
const save = () => keep('blackjack', { lang, level, hero, helper, look, muted: sound.muted, table });

// ---- the table now ---------------------------------------------------------------------------------
let game: Game | null = null;
let who: Table['who'] = [];
let skill = 1;
/** Friends at this table, when a lobby is around the page, and the game with them. They play for nothing, and only whoever gave it out knows the cards to come. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: away, free: true, lang: () => lang });
let turns: Turns<Round, Act, Sight> | null = null;
/** Something was done and has not come back yet, so it must not be done again. */
let sent = false;
/** Nobody plays on, and I have seen how the hand ended. */
let over = false, went = false;
let seat = 0;
/** Seconds until the next thing happens. */
let wait = 0;
let paused = false;
/** What I would bet. */
let to = 0;
/** What I bet last. */
let usual = 0;
let armed = '';
let sure = 0;
/** For how long the key or button for everything has been held. -1: it has to be let go first. */
let held = 0;
let thought = { key: '', act: '' as string, stays: 0 };

// ---- drawing --------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId): HTMLImageElement { const i = new Image(); i.src = FACES[h][0]; i.alt = ''; i.draggable = false; return i; }
const num = (n: number) => n.toLocaleString(page.lang || lang);
function coins(n: number): HTMLElement { const e = el('span', 'coins'); e.append(el('i', 'ck'), num(n)); return e; }
const sign = (c: Card) => RANKS[rank(c)];
const card = (c: Card) => cardFace(sign(c), suit(c), T.card(sign(c), suit(c)), (h) => FACES[h][0]);
const nameOf = (p: number) => (p === ME ? T.you : turns?.names.get(p) ?? T.name(who[p].hero));
const mineOver = () => { const h = game!.s.hands[ME]; return !!h.length && h.every((x) => x.how); };

/** How many cards of each set have been seen, so that only new ones come in. */
const seen = new Map<string, number>();
/** Cards side by side in so much room, in widths of a card. They move closer only when there are too many. */
function lay(key: string, cards: Card[], room: number, hidden = false, first?: (i: number) => number): HTMLElement {
  const e = el('div', 'set'), was = seen.get(key) ?? 0, step = Math.min(1.06, (room - 1) / Math.max(1, cards.length - 1));
  e.style.setProperty('--over', String(step - 1));
  cards.forEach((c, i) => {
    const back = hidden && i === 1, x = back ? el('span', 'card back') : card(c);
    if (i >= was) { x.classList.add('fresh'); x.style.setProperty('--i', String(first ? first(i) : i - was)); }
    if (!back && !hidden && key === 'bank' && i === 1 && seen.has('hidden')) { x.classList.add('turned'); seen.delete('hidden'); }
    if (back) seen.set('hidden', 1);
    e.append(x);
  });
  seen.set(key, cards.length);
  return e;
}
/** A phone, either way up. */
const small = () => Math.min(innerWidth, innerHeight) < 501;
/** When each of the first cards comes: twice around the table, the bank last. */
const turnOf = (p: number) => { const l = [...game!.order, BANK], k = l.indexOf(p); return game!.s.log.at(-1)?.act === 'deal' ? (i: number) => k + i * l.length : undefined; };
/** What a set of cards has come to. */
const said = (h: Hand) => (h.how === 'natural' ? T.did.natural : h.how === 'full' ? T.did.full : `${count(h.cards).n}${h.how === 'bust' ? ` ${T.did.bust}` : h.how === 'stand' || h.how === 'double' ? ` ${T.did[h.how]}` : ''}`);
/** What a hand has brought. */
const gain = (p: number) => game!.s.stacks[p] - game!.s.before[p];
function result(p: number): HTMLElement { const n = gain(p); return el('em', n > 0 ? 'plus' : n < 0 ? 'minus' : '', n > 0 ? T.won(num(n)) : n < 0 ? T.lost(num(-n)) : T.even); }
/** 1 for the one with the most, with what lies on the table. */
function ranks(): number[] { const g = game!, all = g.left.map((p) => g.whole(p)); return who.map((_, p) => (g.left.includes(p) ? 1 + all.filter((n) => n > g.whole(p)).length : 0)); }
function badge(p: number, at: number[]): HTMLElement { const g = game!, all = g.left.map((q) => g.whole(q)), low = Math.min(...all); return el('u', low < Math.max(...all) && g.whole(p) === low ? 'low' : '', String(at[p])); }

function drawSeats(): void {
  const g = game!, s = g.s, at = ranks(), newest = s.log.at(-1);
  for (let p = 1; p < HOUSE.seats; p++) {
    const box = $(`s${p}`), out = s.gone.includes(p) && !s.end?.out.includes(p), plate = el('div', 'who'), text = el('div'), name = nameOf(p);
    box.className = `seat${s.ask === p || (p === BANK && s.phase === 'bank') ? ' now' : ''}${out ? ' out' : ''}${s.end && !out && p !== BANK && gain(p) > 0 ? ' win' : ''}${s.end?.out.includes(p) ? ' leaves' : ''}`;
    text.append(el('b', name.length > 7 ? 'long' : '', name), p === BANK ? el('small', '', T.bank) : out ? el('span', 'coins', T.gone(g.place(p))) : coins(s.stacks[p]));
    plate.append(text);
    box.replaceChildren(el('div', 'body'), plate, el('div', 'spot'));
    if (p === BANK || out) continue;
    if (g.left.includes(p)) plate.append(badge(p, at));
    const hands = s.hands[p], label = (cls: string, words: string) => { const m = el('em', cls, words); if (newest?.seat === p && s.log.length !== popped) m.classList.add('new'); box.append(m); };
    if (hands.length) {
      const l = el('div', `lay${hands.length > 1 ? ' two' : ''}`);
      hands.forEach((h, k) => { const e = lay(`${p}.${k}`, h.cards, small() ? 2 : 2.5, false, turnOf(p)); if (h.how === 'bust') e.classList.add('bust'); l.append(e); });
      box.append(l);
    }
    if (s.end) box.append(s.end.out.includes(p) ? el('em', 'hot', T.gone(g.place(p))) : result(p));
    else if (s.phase === 'bet') { if (s.bets[p]) label(s.stacks[p] ? '' : 'all', s.stacks[p] ? `${T.did.bet} ${num(s.bets[p])}` : T.did.all); else if (s.ask === p) label('', T.thinking); } else if (hands.length) label(hands.every((h) => h.how === 'bust') ? 'hot' : hands.some((h) => h.how === 'natural' || h.how === 'full') ? 'all' : '', hands.length > 1 ? hands.map((h) => count(h.cards).n).join(' / ') : said(hands[0]));
  }
  popped = s.log.length;
}
/** How much was said when the newest label came up, so that it does so once. */
let popped = 0;
function drawMiddle(): void {
  const g = game!, s = g.s, bank = nameOf(BANK), { n } = count(s.bank), say = $('say');
  $('board').replaceChildren(s.bank.length ? lay('bank', s.bank, small() ? 2.2 : 3.4, !s.open, turnOf(BANK)) : el('div', 'set'));
  $('board').classList.toggle('bust', s.open && n > 21);
  const lines: string[] = [];
  if (s.phase === 'bet') {
    if (s.ask === ME) { const others = g.left.filter((p) => p !== ME), low = others.reduce((a, b) => (g.whole(b) < g.whole(a) ? b : a)), d = g.whole(ME) - g.whole(low); lines.push(g.order.at(-1) === ME ? T.last_bet : T.yourBet, d > 0 ? T.ahead(nameOf(low), num(d)) : d < 0 ? T.behind(num(-d)) : T.level_); } else if (s.ask > 0) lines.push(T.waiting(nameOf(s.ask)));
  } else if (s.open) lines.push(n === 21 && s.bank.length === 2 ? T.bankNatural(bank) : n > 21 ? T.bankBust(bank, n) : T.bankHas(bank, n));
  else if (s.bank.length) lines.push(T.draws(bank, worth(s.bank[0]) === 10 ? '10' : sign(s.bank[0])));
  if (s.end) { if (s.end.tie) lines.push(T.tie); for (const p of s.end.out) lines.push(p === ME ? T.outYou : T.out(nameOf(p))); }
  say.className = s.end && (s.end.tie || s.end.out.length) ? 'cut' : '';
  say.replaceChildren(...lines.slice(0, 3).map((t) => el('div', '', t)));
}
function drawMe(): void {
  const g = game!, s = g.s, hands = s.hands[ME], turn = s.phase === 'play' && s.ask === ME, box = $('hand'), out = s.gone.includes(ME);
  $('me').className = s.end && gain(ME) > 0 ? 'win' : '';
  // The set is made anew only when a card has come, so nothing twitches while the others play.
  const key = `${s.seed} ${s.dealt} ${hands.map((h) => h.cards.join()).join('/')} ${lang}`;
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.classList.toggle('two', hands.length > 1);
    box.replaceChildren(...(hands.length ? hands.map((h, k) => { const e = lay(`${ME}.${k}`, h.cards, hands.length > 1 ? 1.5 : 3.12, false, turnOf(ME)); e.append(el('s')); return e; }) : [el('div', 'set')]));
    // Where the next card would go.
    if (hands.length < 2) for (let i = hands[0]?.cards.length ?? 0; i < 3; i++) box.append(el('span', `none n${i}`));
  }
  hands.forEach((h, k) => { const e = box.children[k]; e.classList.toggle('bust', h.how === 'bust'); e.classList.toggle('lit', turn && hands.length > 1 && s.at === k); e.querySelector('s')!.textContent = hands.length > 1 ? String(count(h.cards).n) : ''; });
  const mine = coins(s.stacks[ME]);
  mine.id = 'stack';
  if (!out) mine.append(badge(ME, ranks()));
  $('mine').replaceChildren(mine);
  if (s.end) $('mine').append(result(ME)); else if (s.phase === 'bet' ? s.bets[ME] : hands.length) { const m = el('em'); m.append(el('span', 'w', T.did.bet), coins(s.phase === 'bet' ? s.bets[ME] : hands.reduce((n, h) => n + h.bet, 0))); $('mine').append(m); }
  drawHelp(turn);
}
/** The number as a bar that fills up to 21, and what is wise. */
function drawHelp(turn: boolean): void {
  const g = game!, s = g.s, help = $('help'), h = s.hands[ME][turn ? s.at : 0];
  // On a phone that lies on its side there is room above the buttons, and none on the table.
  const home = $(small() && innerWidth > innerHeight ? 'acts' : 'me');
  if (help.parentElement !== home) { if (home.id === 'acts') home.prepend(help); else home.append(help); }
  help.hidden = !h;
  if (!h) return;
  const { n } = count(h.cards), load = el('div', `load${n > 21 ? ' over' : n === 21 ? ' full' : ''}`), bar = el('i');
  bar.style.width = `${Math.min(1, n / 21) * 100}%`;
  load.append(bar, el('b', '', n > 21 ? `${n} ${T.did.bust}` : `${n} / 21`));
  const lines: HTMLElement[] = [load];
  if (turn && helper) {
    const v = view(g, ME), key = `${s.seed} ${s.dealt} ${s.log.length} ${s.at}`;
    // When somebody has to leave after this hand, what counts is to stay, and not what wins the most cookies.
    if (thought.key !== key) { const best = v.until === 1 ? safest(v, 80, new Rng(s.dealt * 97 + s.log.length)) : null; thought = { key, act: best?.act.do ?? wise(h.cards, worth(s.bank[0]), v.double, v.split), stays: best?.stays ?? -1 }; }
    const tip = el('div', 'tip', T.advice);
    tip.append(el('b', '', T[thought.act as 'hit']));
    lines.push(el('div', 'tip', T.risk(Math.round(risk(h.cards) * 100))), tip);
    if (thought.stays >= 0) lines.push(el('div', 'tip', (g.left.length === 2 ? T.wins : T.stays)(Math.round(thought.stays * 20) * 5)));
  }
  help.replaceChildren(...lines);
}
/** A button with a word, what it costs, and the key of the gamepad or the keyboard. */
function face(id: string, word: string, amount = 0, cap?: PadCap | 'yes' | 'no', key = ''): void {
  const b = $(id);
  b.replaceChildren(el('span', '', word));
  if (amount) b.append(coins(amount));
  const k = pad.active ? (cap ? io.button(cap) : '') : key && io.key(key);
  if (k) b.append(el('kbd', pad.active ? '' : 'key', k));
  b.classList.toggle('sure', armed === id);
}
function drawActs(): void {
  const g = game!, s = g.s, mine = s.ask === ME && !s.end && !sent, skip = !!s.end || (!mine && mineOver()), bets = !skip && s.phase === 'bet';
  $('acts').classList.toggle('wait', !mine);
  $('b-go').hidden = !skip; $('four').hidden = skip || bets; $('two').hidden = $('size').hidden = !bets;
  if (skip) { face('b-go', s.end ? T.next : T.skip, 0, 'yes'); return; }
  const off = (id: string, no: boolean) => { $<HTMLButtonElement>(id).disabled = no; };
  if (bets) {
    const { least, most } = g.range(ME), free = mine && least < most;
    if (mine) to = round(to, least, most);
    off('range', !free); off('b-min', !free); off('b-half', !free); off('b-bet', !mine); off('b-all', !mine);
    const range = $<HTMLInputElement>('range'), at = mine ? place(to) : 0;
    range.value = String(Math.round(at * 1000)); range.style.setProperty('--at', `${at * 100}%`); range.setAttribute('aria-valuetext', num(to));
    face('b-bet', T.bet, mine ? to : 0, 'yes');
    face('b-all', armed === 'b-all' ? T.sureAll : T.all, 0, 'north');
    return;
  }
  const can = mine ? g.can() : { double: false, split: false }, bet = mine ? s.hands[ME][s.at].bet : 0;
  off('b-hit', !mine); off('b-stand', !mine); off('b-double', !can.double); off('b-split', !can.split);
  face('b-hit', T.hit, 0, 'yes', '␣'); face('b-stand', T.stand, 0, 'no', 'S'); face('b-double', T.double, can.double ? bet : 0, 'west', 'D'); face('b-split', T.split, can.split ? bet : 0, 'north', 'P');
}
/** The slider is finer among the small amounts, which are chosen most. */
const place = (n: number) => { const { least, most } = game!.range(ME); return most > least ? Math.sqrt((n - least) / (most - least)) : 0; };
function size(n: number): void {
  const { least, most } = game!.range(ME);
  n = round(n, least, most);
  if (n === to) return;
  to = n;
  sound.play('tick');
  drawActs();
}
function draw(): void {
  const g = game!, s = g.s, end = HOUSE.every * (PLAYERS.length - 1), finale = g.left.length <= 2 && !s.end;
  $('no').textContent = s.extra ? T.extra : T.hand(s.hand);
  $('least').textContent = T.least(num(g.least));
  // With two left there is nobody to leave before the last hand of all.
  const n = finale ? (s.extra ? 1 : end - s.hand + 1) : s.extra ? 1 : g.until;
  $('cut').textContent = finale ? T.last(n) : T.cut(n);
  $('cut').classList.toggle('near', n === 1);
  drawSeats(); drawMiddle(); drawMe(); drawActs();
}

// ---- what I do ------------------------------------------------------------------------------------
const mine = () => !!game && !sent && !paused && !game.s.end && game.s.ask === ME && !$('game').hidden && $('done').hidden;
const betting = () => mine() && game!.s.phase === 'bet', playing = () => mine() && game!.s.phase === 'play';
function mineDo(a: Act): void {
  if (!mine()) return;
  armed = '';
  // With friends it only has happened when it comes back.
  if (turns) { if (!new Game(structuredClone(game!.s)).act(ME, a)) return; if (a.do === 'bet') usual = a.n; (document.activeElement as HTMLElement | null)?.blur(); sent = true; turns.act(a); drawActs(); return; }
  if (game!.act(ME, a)) { if (a.do === 'bet') usual = a.n; remain(seat, game!.s.stacks[ME]); (document.activeElement as HTMLElement | null)?.blur(); after(); save(); }
}
/** True on the second press. */
function twice(id: string): boolean { if (armed === id) { armed = ''; return true; } armed = id; sure = SURE; sound.play('tick'); drawActs(); return false; }
const bet = () => { if (betting()) mineDo({ do: 'bet', n: to }); }, everything = () => { if (betting()) mineDo({ do: 'bet', n: game!.range().most }); };
const play = (what: 'hit' | 'stand' | 'double' | 'split') => () => { if (playing()) mineDo({ do: what }); };
const hit = play('hit'), stand = play('stand'), double = play('double'), split = play('split');
/** On to the next hand, or past the rest of one that I am done with. */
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
  const a = decide(view(g, p), who[p].style as StyleId, SKILLS[skill], (Math.imul(s.seed, 31) ^ (s.dealt * 8191 + s.log.length * 131 + p)) | 0);
  // Never allowed to stand still, whatever a player comes up with.
  if (!g.act(p, a)) g.act(p, s.phase === 'bet' ? { do: 'bet', n: g.range().least } : { do: 'stand' });
}
let told = { hand: '', log: 0, end: false };
const scene = new Scene(look), quiet = matchMedia('(prefers-reduced-motion: reduce)');
/** What the seats look like now. The cards lie on the table, so nobody holds any. */
function seats(): Seat[] {
  const g = game!, s = g.s;
  return who.map((w, p) => {
    const here = p === BANK || !s.gone.includes(p) || !!s.end?.out.includes(p);
    return { hero: w.hero, here, cards: here && !s.end?.out.includes(p), open: true, bet: p === BANK || s.end ? 0 : s.phase === 'bet' ? s.bets[p] : s.hands[p].reduce((n, h) => n + h.bet, 0), now: s.ask === p, won: 0 };
  });
}
/** Has the animals do what has happened since the last time. */
function perform(): void {
  const s = game!.s, now = seats(), hand = `${s.seed} ${s.dealt}`, fresh = s.log.slice(told.log), was = told;
  told = { hand, log: s.log.length, end: !!s.end };
  scene.haste = mineOver() ? HURRY : 1;
  scene.gap = fresh.at(-1)?.act === 'deal' ? GAP : 0.16;
  if (quiet.matches || was.hand !== hand || fresh.length > 1) { scene.still(now, 0); return; }
  if (s.end) { if (!was.end) { scene.show(now); scene.bank(s.end.back); } return; }
  scene.show(now);
  for (const e of fresh) {
    if (e.act === 'bet' || e.act === 'double' || e.act === 'split') scene.move(e.seat, e.all ? 'all' : 'bet');
    if (e.act === 'hit') scene.move(e.seat, 'check');
    if (e.act === 'stand') scene.move(e.seat, 'fold');
    if (['deal', 'hit', 'double', 'split', 'draw'].includes(e.act)) scene.move(BANK, 'turn');
  }
}
/** Something has happened: show it, let it be heard, and leave it for a moment. */
function after(): void {
  const g = game!, s = g.s, e = s.log.at(-1), fast = mineOver() ? HURRY : 1;
  page.style.setProperty('--gap', `${e?.act === 'deal' ? GAP : 0.16}s`);
  if (s.end) { sound.play(s.end.out.includes(ME) ? 'gone' : gain(ME) > 0 ? 'won' : gain(ME) < 0 ? 'take' : 'chips'); wait = s.end.out.length || s.end.tie ? PACE.cut : PACE.end; } else if (e) {
    const h = e.act === 'bet' || e.seat === BANK ? null : s.hands[e.seat].find((x) => x.how === 'bust' || x.how === 'full');
    sound.play(e.all ? 'all' : e.act === 'bet' ? 'chips' : e.act === 'deal' ? 'deal' : e.act === 'stand' ? 'stand' : e.seat === ME && h ? (h.how === 'bust' ? 'bust' : 'full') : e.seat === BANK && e.n > 21 ? 'bust' : 'card');
    wait = (e.act === 'bet' ? PACE.bet : e.act === 'deal' ? PACE.deal : e.seat === BANK ? PACE.bank : PACE.act) * fast;
  }
  if (s.end) { remain(seat, s.stacks[ME]); save(); }
  if (s.ask === ME) { if (s.phase === 'bet') { const { least, most } = g.range(); to = round(usual || most * 0.1, least, most); } if (e?.seat !== ME) sound.play('turn'); }
  draw();
  perform();
}
/** The next thing that happened at a table with friends. False if there is nothing new. */
function heard(): boolean {
  const d = turns?.take();
  if (!d) return false;
  game = new Game(d.v.s);
  ({ who, over } = d.v);
  if (d.seat === -1 || d.seat === ME) sent = false;
  if (d.late && d.seat === ME) party!.tooLate(party!.table.me);
  if (d.seat === -1) { went = false; dealt(); } else after();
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
  one();
  after();
}
/** Everything, held long enough. `on` is whether it is held now. */
function holding(on: boolean, dt: number): void {
  if (!on || !betting()) { if (held) { held = on ? -1 : 0; $('b-all').style.removeProperty('--held'); } else if (on) held = -1; return; }
  if (held < 0) return;
  held += dt;
  $('b-all').style.setProperty('--held', `${Math.min(1, held / HOLD) * 100}%`);
  if (held >= HOLD) { held = -1; $('b-all').style.removeProperty('--held'); everything(); }
}

// ---- a gamepad -------------------------------------------------------------------------------------
/** Whether one is at the table with nothing over it. */
const atTable = (): boolean => !!(game && !paused && !$('game').hidden && $('done').hidden);
const io = inputs({
  id: 'blackjack', lines: () => lines(T), keys: { KeyA: 'all' }, on: atTable,
  change: (lost) => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    io.caps();
    hints();
    if (game) { drawActs(); if (lost && !$('game').hidden && $('done').hidden) pause(true); }
  },
  pause: (byPad) => { if (byPad && party?.sheet) return; if (!close() && (!byPad || atTable() || paused)) pause(!paused); }, pauseKeys: [],
  runs: {
    hit: { keys: ['KeyH'], run: () => { if (atTable()) hit(); } },
    stand: { keys: ['KeyS'], run: () => { if (atTable()) stand(); } },
    double: { keys: ['KeyD'], pad: ['west'], run: (byPad) => { if (byPad ? mine() && !betting() && atTable() : atTable()) double(); } },
    split: { keys: ['KeyP'], pad: ['north'], run: (byPad) => { if (byPad ? mine() && !betting() && atTable() : atTable()) split(); } },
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
  holding(!guide.front && (keys.down('all') || (pad.active && pad.pull('north') > 0.5)), dt);
  controls.flush(); keys.flush();
  if (!pad.active) return;
  if (pad.pressed('menu')) return;
  if (!atTable() || guide.front) return menu.read(dt);
  menu.read(dt);
  const way = nudges.read(dt);
  if (!mine()) { if (pad.pressed(pad.yes)) go(); return; }
  if (betting()) { if (way) nudge(way[0] || -way[1] * 4); if (pad.pressed(pad.yes)) bet(); return; }
  if (pad.pressed(pad.no)) stand(); else if (pad.pressed(pad.yes)) hit();
}
/** So many small steps up or down. They grow with the amount. */
function nudge(n: number): void { if (betting() && !$<HTMLInputElement>('range').disabled) size(to + n * HOUSE.step * Math.max(1, Math.round(to / HOUSE.step / 20))); }
const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); });

// ---- pages -----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void {
  paused = false;
  for (const p of ['title', 'game', 'done', 'rules', 'look', 'paused']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === 'game');
  if (id === 'title') { $('resume').hidden = !(table = left(table)); buttons(); }
}
/** With enough coins the real table comes first, else the practice table. */
function buttons(): void {
  const C = COIN_WORDS[lang], n = HOUSE.stack, more = missing(), poor = more === null, again = !!seat && !poor;
  if (party) { $('start').hidden = false; $('start').textContent = T.start; $('practice').hidden = true; $('coins').textContent = C.practiceHow; $('again').textContent = T.again; return; }
  const pay = (b: HTMLElement, word: string) => { b.replaceChildren(el('span', '', word), coins(n)); b.title = C.stake(n); };
  pay($('start'), T.start);
  $('start').hidden = poor;
  $('practice').textContent = C.practice;
  $('practice').title = C.practiceHow;
  $('practice').className = poor ? 'big' : 'plain';
  const own = el('span', 'pay');
  own.innerHTML = COIN_SVG;
  own.append(C.owned(bytes(), cookies()));
  $('coins').replaceChildren(own, ...(poor ? [el('span', '', C.poor(n - funds()))] : more ? [el('span', '', C.topUp(more))] : []));
  if (again) pay($('again'), T.again); else $('again').textContent = seat ? C.practice : T.again;
}
function pause(on: boolean): void {
  if (!game || $('game').hidden || !$('done').hidden) return;
  paused = on;
  $('paused').hidden = !on;
  if (on) { $('paused').scrollTop = 0; $('m-back').focus({ preventScroll: true }); } else (document.activeElement as HTMLElement | null)?.blur();
}
function deal(): void { game!.deal(); dealt(); }
function dealt(): void {
  seen.clear();
  told.hand = '';
  armed = '';
  $<HTMLButtonElement>('b-go').disabled = false;
  if (!turns) { table = { s: game!.s, level: skill, seat, who }; save(); }
  after();
  wait = 0.6;
}
function sit(g: Game, names: Table['who'], l: number, id: number): void { sound.wake(); game = g; who = names; skill = l; seat = id; usual = 0; show('game'); }
function shuffled<X>(all: X[]): X[] {
  const a = [...all];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** A game with friends begins on every device at once. The cards come with the first thing that is heard. */
function together(_: Deal<HeroId, Opts>): void { seat = usual = 0; thought.key = ''; game = null; turns = party!.playTurns(online); sound.wake(); show('game'); heard(); }
/** Away from the table. */
function away(): void { save(); turns = null; sent = false; party?.done(); game = null; show('title'); }
function begin(paid = false, seed = (Math.random() * 2 ** 31) | 0): void {
  if (party) { away(); sound.wake(); return party.ready(hero, { level }); }
  // A table that was left is over now, and what was left of it comes back.
  clear();
  table = null;
  const id = paid ? buyIn() : 0;
  if (paid && !id) { save(); show('title'); return; }
  // Anybody can come, each with one of the ways to bet, and nobody twice.
  const others = shuffled(CAST.filter((h) => h !== hero)), ways = shuffled(STYLES);
  sit(Game.start(seed), Array.from({ length: HOUSE.seats }, (_, p) => (p === ME ? { hero, style: '' as const } : { hero: others[p], style: p === BANK ? ('' as const) : ways[p % ways.length] })), level, id);
  dealt();
}
function resume(): void {
  if (!table) return;
  sit(new Game(table.s), table.who, table.level, table.seat);
  seen.clear();
  told.hand = '';
  after();
  wait = 0.9;
}
function finish(): void {
  const g = game!, s = g.s, won = g.place(ME) === 1;
  scored({ g: 'blackjack', r: won ? 'won' : 'lost', u: 'place', n: [g.place(ME), HOUSE.seats - 1], h: who[ME].hero });
  if (turns) { turns = null; pause(false); party!.done(); } else table = null;
  save();
  const back = cashOut(seat), C = COIN_WORDS[lang], say = (...lines: string[]) => $('back').replaceChildren(...lines.map((t) => el('div', '', t)));
  if (seat) say(C.back(back.paid), ...(back.over ? [C.over(back.over)] : [])); else say(C.free);
  $('swap').hidden = !back.paid;
  $('swap').textContent = C.swap(back.paid);
  $('swap').onclick = () => { $('swap').hidden = true; if (toCoins(back.paid)) { sound.play('chips'); say(C.got(back.paid), C.owned(bytes(), cookies())); } buttons(); $('again').focus({ preventScroll: true }); };
  buttons();
  document.body.classList.remove('playing');
  $('result').textContent = won ? T.victory : T.defeat(g.place(ME));
  $('why').textContent = T.about(s.dealt);
  $('ends').replaceChildren(...PLAYERS.map((p) => p).sort((a, b) => g.place(a) - g.place(b) || s.stacks[b] - s.stacks[a]).sort((a, b) => +!!g.place(a) - +!!g.place(b)).map((p) => {
    const e = el('div', `end${p === ME ? ' mine' : ''}`), at = g.place(p);
    e.append(el('i', '', at ? String(at) : '–'), pic(who[p].hero), el('b', '', nameOf(p)), coins(s.stacks[p]));
    return e;
  }));
  sound.play(won ? 'won' : 'lost');
  $('done').hidden = false;
  $('done').scrollTop = 0;
  $('again').focus({ preventScroll: true });
}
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
  buttons();
  set('m-sound', T.sound, !sound.muted);
  set('m-help', T.helper, helper);
  $('levels').setAttribute('aria-label', T.level);
  $('levels').replaceChildren(...T.levels.map((t, i) => { const b = el('button', 'plain', t); b.onclick = () => { level = i; save(); for (const x of $('levels').children) x.setAttribute('aria-pressed', String(x === b)); }; b.setAttribute('aria-pressed', String(i === level)); return b; }));
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; save(); for (const x of $('heroes').children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }));
  $('list').replaceChildren(...T.book.map((x) => { const a = el('article'); a.append(el('h3', '', x.head), el('p', '', x.text)); return a; }));
  const foes = el('article', 'all');
  // Who bets how is only known at the table. Before that, the ways alone.
  const foe = (st: StyleId | '', h?: HeroId, name = '') => { const d = el('div', 'foe'), p = el('p', '', st && T.styles[st]); if (h) { p.prepend(el('b', '', name), ' '); d.append(pic(h)); } d.append(p); return d; };
  if (paused) foes.append(el('h3', '', T.table), ...PLAYERS.slice(1).map((p) => foe(who[p].style, who[p].hero, nameOf(p))));
  else foes.append(el('h3', '', T.foes), el('p', '', T.anyone), ...STYLES.map((st) => foe(st)));
  $('list').append(foes);
  looksPage.fill(T);
  dress({});
  $('view').setAttribute('aria-label', T.view);
  $('show').replaceChildren(card(12 * 4 + 2), card(9 * 4), el('span', 'none'));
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
$('b-hit').onclick = hit;
$('b-stand').onclick = stand;
$('b-double').onclick = double;
$('b-split').onclick = split;
$('b-bet').onclick = bet;
$('b-all').onclick = () => { if (betting() && twice('b-all')) everything(); };
$('b-go').onclick = go;
$('b-min').onclick = () => { if (betting()) size(0); };
$('b-half').onclick = () => { if (betting()) size(game!.range().most / 2); };
$('range').addEventListener('input', () => { if (!betting()) return; const { least, most } = game!.range(), x = Number($<HTMLInputElement>('range').value) / 1000; size(least + (most - least) * x * x); });
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
// Chrome gives no click for a tap that follows closely on a drag, so Bet would miss right after the slider. The finger lifting counts instead.
$('acts').addEventListener('touchend', (e) => {
  const b = (e.target as HTMLElement).closest('button'), t = e.changedTouches[0];
  if (!b || b.disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
  e.preventDefault();
  b.click();
}, { passive: false });
$('start').onclick = () => begin(true);
$('practice').onclick = () => begin();
// Changed at the exchange of the lobby, or in another tab.
watchCoins(() => { if (!$('title').hidden || !$('done').hidden) buttons(); });
$('again').onclick = () => begin(!!seat && missing() !== null);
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
addEventListener('resize', () => { if (game && !$('game').hidden) draw(); });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (!atTable() || guide.front) return;
  sound.wake();
  // A button that was reached with Tab is pressed by the browser.
  const own = (document.activeElement as HTMLElement | null)?.closest('button');
  if (own && (e.code === 'Enter' || e.code === 'Space')) return;
  const on: Record<string, () => void> = { Space: () => (mine() ? hit() : go()), Enter: () => (mine() ? bet() : go()) };
  if (on[e.code]) { e.preventDefault(); on[e.code](); }
});
// The arrows repeat while they are held.
addEventListener('keydown', (e) => {
  const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 4, ArrowDown: -4 }[e.code];
  if (!n || guide.front || !betting() || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  nudge(n);
}, { capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
talk();
show('title');
ruled(mod, Game, RULES);
mods({ id: 'blackjack', samples, mod, party, loop, sound, keys: ['blackjack', 'blackjack-keys'], set: () => ({ blackjack: { lang, level, hero, helper, look } }) });
guideButtons(io, '#m-back');
loop.start();
// For the tests and the film.
Object.assign(window, { blackjack: { guide, begin, get party() { return party; }, get turns() { return turns; }, get mine() { return mine(); }, get game() { return game; }, get paused() { return paused; }, get to() { return to; }, get seat() { return seat; }, Game, HOUSE, sit(g: Game, names: Table['who'], l = 1, id = 0) { sit(g, names, l, id); dealt(); }, redraw: after, scene, look, dress, hurry() { wait = 0; }, film: () => loop.stop(), frame: tick } });
/** The animals become a button where the title has no room for them. */
const folds = fitted('title', { heroes: 'hero' });
