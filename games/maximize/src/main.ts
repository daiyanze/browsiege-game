// The page around the card game: the table, my hand, the buttons for the kinds of five, the pace of the computer players, the end of a hand and of a match.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:maximize';
import '../../../shared/content/saving';
import { Loop, Menu, Nudges, keep, kept, type PadCap } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { MENU, lines } from './guide';
import FACES from 'virtual:faces';
import { layCarpet } from '../../../shared/content/carpet';
import { cardFace } from '../../../shared/content/cards';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { Hand, tappable } from '../../../shared/content/hand';
import { Seats, type MOTIONS } from '../../../shared/content/seats';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { LookPage, lookOf, type Style } from '../../../shared/content/table';
import { scored } from '../../../shared/content/scores';
import { SKILLS, decide, hints } from './bots';
import { FIVES, Game, HOUSE, RANKS, SUITS, fits, moves, pressed, rank, read, suit, view, winners, type Act, type Card, type Said, type State } from './rules';
import { music } from './music';
import { sound } from './sound';
import { Party, type Deal, type Turns } from '../../../shared/online';
import { online, type Opts, type Sight, type Table } from './online';
import { TONGUES, WORDS, type Lang } from './words';
import * as value from './coins';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0;
/** Seconds between what one player does and what the next does. */
const PACE = 0.95;

/** The sign of each suit in the shared pictures, which begin with hearts. */
const SIGN = [1, 3, 0, 2];

const last = kept('maximize');
const page = document.documentElement;
const LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
let level = SKILLS[last.level as number] ? (last.level as number) : 1;
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
/** The cloth, the wood, and whether the table is seen at a slant. */
const look = lookOf(last.look);
sound.muted = last.muted === true;
layCarpet();
let T = WORDS[lang];
let game: Game | null = null;
let who: HeroId[] = [];
/** Whether hands are played until somebody has paid HOUSE.goal, or only one. */
let long = last.long !== false;
let total = [0, 0, 0, 0];
let round = 1;
/** Who won the last hand and begins the next. */
let lead = -1;
/** Seconds until the next thing happens. While it runs, what was just laid stays to be seen. */
let wait = 0;
let resting = true;
let hint = -1;
/** A match that was left goes on next time. */
let left = last.match as { who: HeroId[]; total: number[]; round: number; lead: number; long: boolean; level: number; s: State } | null | undefined;
if (!left?.s?.hands || left.who?.length !== 4 || !left.who.every((h) => CAST.includes(h))) left = null;
const pay = new Pay();
/** Friends at this table, when a lobby is around the page, and the game with them. Only the one who gave it out knows all cards. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: leave, lang: () => lang });
let turns: Turns<Table, Act, Sight> | null = null;
/** Something was done and has not come back yet, so it must not be done again. */
let sent = false;
const save = () => keep('maximize', { lang, level, hero, look, long, muted: sound.muted, match: left });
const mark = () => { if (turns) return; left = game ? { who, total, round, lead, long, level, s: game.s } : null; save(); };

// ---- drawing ---------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId, slap = false): HTMLImageElement { const i = new Image(); i.src = FACES[h][+slap]; i.alt = ''; i.draggable = false; return i; }
const nameOf = (c: Card) => T.card(RANKS[rank(c)], SIGN[suit(c)]);
const card = (c: Card, button = false): HTMLElement => cardFace(RANKS[rank(c)], SIGN[suit(c)], nameOf(c), (h) => FACES[h][0], button);
/** From low to high. */
const sorted = (cards: readonly Card[]) => [...cards].sort((a, b) => a - b);
/** The four or the three come before what goes with them. */
function fan(cards: readonly Card[]): HTMLElement { const f = el('div', 'fan'), all = sorted(cards), many = (c: Card) => all.filter((x) => rank(x) === rank(c)).length; if (all.length === 5) all.sort((a, b) => many(b) - many(a) || a - b); f.append(...all.map((c) => card(c))); return f; }
const called = (cards: readonly Card[]) => T.kinds[read(cards)!.kind];

const scene = new Seats(look), quiet = matchMedia('(prefers-reduced-motion: reduce)');

/** What each seat last did in this round. While the round's last word is still to be seen, that is the round just won. */
function did(): (Said | null)[] {
  const log = game!.s.log, out: (Said | null)[] = [null, null, null, null];
  let from = log.length;
  if (!resting && log[from - 1]?.act === 'lead') from--;
  let a = from;
  while (a > 0 && log[a - 1].act !== 'lead') a--;
  for (const e of log.slice(a, from)) out[e.seat] = e;
  return out;
}
/** The last thing everybody saw. */
const latest = () => [...game!.s.log].reverse().find((e) => e.act !== 'lead');
const calledAt = (p: number) => turns?.names.get(p) ?? T.name(who[p]);
const nameOfSeat = (p: number) => (p === ME ? T.you : calledAt(p));

/** The last cards laid in this round. */
const highest = (all: (Said | null)[]) => { const log = game!.s.log; return all.filter((e) => !!e?.cards).sort((a, b) => log.indexOf(b!) - log.indexOf(a!))[0]; };
/** The cards to beat, large in the middle, with whose they are. Says whose they are, or -1. */
function drawPile(top: Said | null | undefined): number {
  const s = game!.s, log = s.log, pile = $('pile');
  pile.className = '';
  if (!top) { pile.replaceChildren(el('p', '', resting ? T.leads(s.ask === ME ? '' : calledAt(s.ask), s.opens) : '')); return -1; }
  const e = el('em'), won = !resting && log[log.length - 1].act === 'lead';
  e.append(el('b', '', nameOfSeat(top.seat)), won ? T.takes(top.seat === ME) : called(top.cards!));
  if (top === latest() && !resting && !won) pile.classList.add('new');
  pile.replaceChildren(fan(top.cards!), e);
  return top.seat;
}
/** Beside each seat: a pass, or the cards that somebody has beaten since. */
function drawDid(e: Said | null, inPile: boolean): HTMLElement {
  const box = el('div', 'did');
  if (!e || inPile) return box;
  if (e === latest() && !resting) box.classList.add('new');
  box.append(e.cards ? fan(e.cards) : el('em', '', T.pass));
  return box;
}

/** The plate of a seat: its name, how many cards it has left, and what it has paid so far. */
function badge(p: number): HTMLElement {
  const s = game!.s, n = s.hands[p].length, name = nameOfSeat(p), led = round > 1 && winners(total).includes(p);
  const e = el('div', `who${s.ask === p && !s.end && resting ? ' now' : ''}${led ? ' led' : ''}`), count = el('span', `count${n <= 3 ? ' few' : ''}`), line = el('div');
  // Small screens show a card and the number instead of the words.
  count.append(el('span', 'words', T.left(n)), el('span', 'num', String(n)));
  count.setAttribute('aria-label', T.left(n));
  line.append(count);
  if (long) line.append(el('span', 'side', T.points(total[p])));
  e.append(el('b', name.length > 8 ? 'long' : '', name), line);
  return e;
}

function draw(): void {
  const s = game!.s, all = did(), top = highest(all);
  for (const p of [1, 2, 3]) $(`s${p}`).replaceChildren(el('div', 'body'), badge(p), drawDid(all[p], all[p] === top));
  $('my').replaceChildren(badge(ME));
  $('match').textContent = long ? T.match(round, HOUSE.goal, innerWidth > 800) : T.single;
  drawHand();
  drawActs();
  const from = drawPile(top);
  scene.show(who.map((h, p) => ({ hero: h, cards: s.hands[p].length })), from);
}
const hand = new Hand($('hand'), { face: (c) => card(c, true), same: (a, b) => rank(a) === rank(b), changed: () => { sound.play('pick'); hint = -1; drawActs(); } });
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
tappable($('acts')); tappable($('sets'));
function drawHand(): void {
  const s = game!.s, v = view(game!, ME);
  // On my turn, what cannot be part of any answer steps back.
  const asked = s.ask === ME && resting && !s.end && (s.top || s.opens), useful = asked ? new Set(moves(v).flat().map(rank)) : null;
  hand.show([...s.hands[ME]].reverse(), (c) => !!useful && !useful.has(rank(c)));
}
function button(text: string, go: () => void, cls = '', off = false): HTMLButtonElement { const b = el('button', cls, text) as HTMLButtonElement; b.disabled = off; b.onclick = go; return b; }
/** With a gamepad every button says which of its buttons does the same. */
function capped(b: HTMLButtonElement, cap: PadCap | 'yes' | 'no'): HTMLButtonElement { if (pad.active) b.append(el('kbd', '', io.button(cap))); return b; }
/** Why these cards cannot be laid, or what they are. */
function verdict(cards: Card[]): string {
  const v = view(game!, ME), c = read(cards);
  if (!moves(v).length) return T.nothing;
  if (!cards.length) return pressed(v) ? T.pressed : v.top ? T.yourTurn : v.opens ? T.opens : T.yourLead;
  if (!c) return cards.length > 1 ? T.wrong : T.yourTurn;
  if (fits(v, cards)) return T.kinds[c.kind];
  if (v.opens && !cards.includes(0)) return T.opens;
  if (v.top && c.n !== v.top.cards.length) return T.count(v.top.cards.length);
  return c.kind === 'single' && pressed(v) && (!v.top || c.high > v.top.cards[0]) ? T.pressed : T.small;
}
function drawActs(): void {
  const g = game!, s = g.s, acts = $('acts'), mineNow = s.ask === ME && resting && !s.end && !sent, cards = [...hand.picked], v = view(g, ME), kind = cards.length === 5 && read(cards)?.kind;
  $('sets').replaceChildren(...FIVES.map((k, i) => {
    const b = button(T.sets[i], () => choose(k), kind === k ? 'on' : '', !mineNow || !hints(v, k).length);
    b.setAttribute('aria-pressed', String(kind === k));
    b.setAttribute('aria-label', T.kinds[k]);
    b.title = `${T.kinds[k]} (${i + 1})`;
    return b;
  }));
  acts.replaceChildren();
  if (!mineNow) { $('say').textContent = resting && !s.end && s.ask > 0 ? T.waiting(calledAt(s.ask)) : ''; }
  else $('say').textContent = verdict(cards);
  const can = mineNow && moves(v).length > 0;
  // They stay where they are while others play, so that the table never jumps.
  acts.append(capped(button(T.pass, pass, mineNow && s.top && !can ? 'go' : '', !mineNow || !s.top), 'no'), capped(button(T.hint, suggest, '', !can), 'west'), capped(button(T.play, play, 'go', !mineNow || !fits(v, cards)), 'north'));
}
/** With friends it only has happened when it comes back. */
function act(a: Act): void {
  if (!turns) { if (game!.act(ME, a)) after(); return; }
  if (!mine() || !new Game(structuredClone(game!.s)).act(ME, a)) return;
  sent = true;
  turns.act(a);
  drawActs();
}
const mine = () => !!game && !sent && resting && !game.s.end && game.s.ask === ME && !$('game').hidden && $('rules').hidden && $('look').hidden;
function play(): void { if (mine()) act({ do: 'play', cards: [...hand.picked] }); }
function pass(): void { if (mine()) act({ do: 'no' }); }
/** Picks these cards for me. */
function take(cards: Card[]): void { hand.picked = new Set(cards); sound.play('pick'); drawHand(); drawActs(); }
function suggest(): void {
  if (!mine()) return;
  const all = hints(view(game!, ME));
  if (!all.length) return;
  hint = (hint + 1) % all.length;
  take(all[hint]);
}
/** The best of this kind, and with every further press the next. */
function choose(kind: string): void {
  if (!mine()) return;
  const all = hints(view(game!, ME), kind), now = [...hand.picked].sort((a, b) => a - b).join(), at = all.findIndex((c) => c.join() === now);
  if (!all.length) return;
  hint = -1;
  const again = (document.activeElement as HTMLElement | null)?.parentElement === $('sets');
  take(all[(at + 1) % all.length]);
  if (again) ($('sets').children[FIVES.indexOf(kind as (typeof FIVES)[number])] as HTMLElement).focus();
}
/** The next kind I hold, to the left or to the right. */
function nextKind(way: number): void {
  const cards = [...hand.picked], now = FIVES.indexOf((cards.length === 5 ? read(cards)?.kind : '') as (typeof FIVES)[number]);
  if (!mine()) return;
  for (let i = 1; i <= FIVES.length; i++) { const k = FIVES[((now < 0 ? (way > 0 ? -1 : 0) : now) + way * i + FIVES.length * 2) % FIVES.length]; if (hints(view(game!, ME), k).length) return choose(k); }
}

// ---- the pace --------------------------------------------------------------------------------------
/** Something has just happened: show it, let it be heard, and give everybody a moment. */
function after(): void {
  const s = game!.s;
  let e = s.log[s.log.length - 1];
  if (e.act === 'lead') e = s.log[s.log.length - 2];
  hand.keep(s.hands[ME]);
  hint = -1;
  const kind = e.cards && read(e.cards)?.kind, strong = kind === 'four' || kind === 'royal';
  sound.play(!e.cards ? 'pass' : strong ? 'bomb' : 'lay');
  if (e.cards && s.hands[e.seat].length === 1) sound.play('show');
  wait = s.end ? 1.6 : e.cards ? PACE : PACE * 0.7;
  resting = false;
  mark();
  draw();
  const move: keyof typeof MOTIONS = !e.cards ? 'pass' : strong ? 'slam' : 'lay';
  if (!quiet.matches) scene.move(e.seat, move);
}
/** The next thing that happened at a table with friends. False if there is nothing new. */
function heard(): boolean {
  const d = turns?.take();
  if (!d) return false;
  game = new Game(d.v.s);
  who = d.v.who;
  if (d.seat < 0 || d.seat === ME) sent = false;
  if (d.seat === -1) {
    ({ total, round, lead, long } = d.v);
    table(true);
  } else if (d.seat < 0) { resting = game.s.ask !== ME; wait = 0; draw(); }
  else { if (d.late && d.seat === ME) party!.tooLate(party!.table.me); after(); }
  return true;
}
function step(): void {
  if (heard()) return;
  if (turns && game!.s.ask !== ME && !game!.s.end) return;
  const g = game!, p = g.s.ask;
  if (p !== ME && !g.s.end) { g.act(p, decide(view(g, p), SKILLS[level], (g.s.seed ^ (g.s.log.length * 7919 + p)) | 0)); after(); return; }
  resting = true;
  if (!g.s.end) sound.play('turn');
  draw();
}
const tick = (dt: number): void => {
  if (turns && !game) heard();
  if (game && !$('game').hidden && $('look').hidden) scene.tick(dt);
  // The others have seen enough of how the hand ended.
  if (turns?.waits && !$('done').hidden && $('rules').hidden && $('look').hidden) { heard(); return; }
  if (!game || $('game').hidden || !$('look').hidden || !$('rules').hidden || !$('done').hidden) return;
  if (resting && !game.s.end && game.s.ask === ME && !turns?.waits) return;
  // Somebody who is far behind the others hurries after them.
  wait = turns && turns.waits > 6 ? 0 : wait - dt;
  if (wait > 0) return;
  if (game.s.end) { finish(); return; }
  if (!resting) { resting = true; draw(); if (game.s.ask !== ME) { wait = 0.25; return; } }
  step();
};

// ---- a gamepad --------------------------------------------------------------------------------------
/** Whether the buttons in the bar are being chosen from, and where in the hand one was last. */
let bar = false;
/** The gamepad chooses from the bar first, where that is open. */
const plays = (byPad: boolean): boolean => mine() && !(byPad && bar);
const io = inputs({
  id: 'maximize', lines: () => lines(T), on: () => plays(false),
  round: () => !$('game').hidden && ['rules', 'look', 'done', 'title'].every((p) => $(p).hidden),
  change: () => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    bar &&= pad.active;
    io.caps();
    $('how').textContent = io.named(T.pad);
    if (game) draw();
  },
  pause: (byPad) => { if ((byPad && party?.sheet) || shut() || !byPad) return; if (!$('done').hidden) $('again').click(); else if (!$('title').hidden) begin(); else { bar = !bar; (document.activeElement as HTMLElement | null)?.blur(); } }, pauseKeys: [], menu: MENU,
  mute: () => $('b-mute').click(),
  runs: {
    hint: { keys: ['KeyH'], pad: ['west'], run: (byPad) => { if (plays(byPad)) suggest(); } },
    pass: { keys: ['KeyP'], run: () => { if (plays(false)) pass(); } },
    play: { pad: ['north'], run: (byPad) => { if (plays(byPad)) play(); } },
    before: { pad: ['l1'], run: (byPad) => { if (plays(byPad)) nextKind(-1); } },
    after: { pad: ['r1'], run: (byPad) => { if (plays(byPad)) nextKind(1); } },
  },
  when: () => !party?.sheet,
});
const { pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? ['rules', 'look', 'done', 'title'].map($).find((p) => !p.hidden) ?? (bar ? $('bar') : null), () => { if (guide.close() || party?.back() || folds.close() || shut()) return; if (bar) bar = false; });
const nudges = new Nudges(pad);
function command(dt: number): void {
  io.controls.read();
  if (!pad.active) return;
  if (pad.pressed('menu')) return;
  if (guide.front) return menu.read(dt);
  if (bar || !mine()) return menu.read(dt);
  menu.read(dt);
  if (hand.steer(nudges.read(dt), pad.pressed(pad.yes))) return;
  if (pad.pressed(pad.no)) pass();
}
const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); });

// ---- pages ----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void { bar = false; if (mod) document.body.classList.toggle('playing', id === 'game'); for (const p of ['title', 'game', 'done', 'rules', 'look']) $(p).hidden = p !== id; }
/** Shows the table with what is there now. */
function table(fresh: boolean): void {
  hint = -1;
  resting = true;
  scene.still();
  wait = 0.9;
  if (fresh) { sound.play('deal'); hand.dealt(); } else hand.picked.clear();
  show('game');
  draw();
  if (game!.s.end) { resting = false; wait = 0; } else if (game!.s.ask === ME) step();
}
function deal(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  game = Game.deal(seed, lead);
  mark();
  table(true);
}
/** A game with friends begins on every device at once. The cards come with the first thing that is heard. */
function together(_: Deal<HeroId, Opts>): void {
  turns = party!.playTurns(online);
  sound.wake();
  heard();
}
/** Away from the table. */
function leave(): void { turns = null; sent = false; party?.done(); game = null; talk(); show('title'); }
function begin(): void {
  if (party) { leave(); sound.wake(); save(); return party.ready(hero, { level, long }); }
  total = [0, 0, 0, 0];
  round = 1;
  lead = -1;
  const others = CAST.filter((h) => h !== hero);
  who = [hero];
  while (who.length < 4) who.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
  deal();
}
function resume(): void {
  if (!left) return;
  sound.wake();
  ({ who, total, round, lead, long, level } = left);
  game = new Game(left.s);
  table(false);
}
/** Whether the match is over, once this hand has been counted. */
let over = false;
function finish(): void {
  const { winner, points } = game!.s.end!;
  points.forEach((n, p) => (total[p] += n));
  lead = winner;
  over = !long || Math.max(...total) >= HOUSE.goal;
  const best = over && long ? winners(total) : [winner], won = best.includes(ME);
  $('result').textContent = over && long ? (won ? T.wonMatch : T.lostMatch(best.map((p) => calledAt(p)))) : won ? T.won : T.lost(calledAt(winner));
  $('why').textContent = over && long ? T.whyMatch(HOUSE.goal, round) : long ? T.why(HOUSE.goal) : T.whyOne;
  pay.begin(EFFORTS[party?.deal?.opts.level ?? level]);
  pay.made(value.made(game!, ME));
  pay.prize(value.prize(game!, ME));
  // A match counts as one round, when it is over.
  if (over) { const all = long ? total : points; scored({ g: 'maximize', r: won ? 'won' : 'lost', u: 'place', n: [1 + all.filter((n) => n < all[ME]).length, 4], m: long ? 'match' : 'hand', h: who[ME] }); }
  pay.show($('why'), lang);
  $('ends').replaceChildren(...[0, 1, 2, 3].sort((a, b) => (long ? total[a] - total[b] : points[a] - points[b]) || a - b).map((p) => {
    const e = el('div', `end${best.includes(p) ? ' win' : ''}`), n = el('b', '', nameOfSeat(p)), rest = game!.s.hands[p], more = el('i', '', points[p] ? `+${points[p]}` : '0'), sum = el('i', '', String(total[p]));
    if (points[p] > rest.length) n.append(el('small', 'lost', T.dear(rest.length, points[p] / rest.length)));
    more.prepend(el('small', '', `${T.hand} `));
    sum.prepend(el('small', '', `${T.total} `));
    e.append(pic(who[p]), n, rest.length ? fan(rest) : el('span', '', T.out), more, ...(long ? [sum] : [el('span')]));
    return e;
  }));
  $('again').textContent = over ? T.again : T.next;
  sound.play(won ? 'won' : 'lost');
  // What is kept is where the next hand begins, or nothing when it is over.
  if (turns) { $('done').hidden = false; ($('again') as HTMLButtonElement).disabled = false; $('again').focus({ preventScroll: true }); return; }
  left = null;
  if (!over) { round++; game = Game.deal((Math.random() * 2 ** 31) | 0, lead); mark(); }
  save();
  ($('again') as HTMLButtonElement).disabled = false;
  $('done').hidden = false;
  $('again').focus({ preventScroll: true });
  $('done').scrollTop = 0;
}
const parse = (t: string) => t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1) as (typeof RANKS)[number]) * 4 + SUITS.indexOf(x.slice(-1)));
function talk(): void {
  T = WORDS[lang];
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!page.dataset.hall;
  $('lang').textContent = TONGUES[next];
  $('lang').lang = next;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('how').textContent = io.named(T.pad);
  $('b-mute').lastElementChild!.textContent = sound.muted ? T.unmute : T.mute;
  $('b-mute').classList.toggle('off', sound.muted);
  $('levels').setAttribute('aria-label', T.level);
  $('levels').replaceChildren(...T.levels.map((t, i) => { const b = button(t, () => { level = i; talk(); }, 'plain'); b.setAttribute('aria-pressed', String(i === level)); return b; }));
  $('goal').setAttribute('aria-label', T.length);
  $('goal').replaceChildren(...[true, false].map((v, i) => { const b = button(T.lengths(HOUSE.goal)[i], () => { long = v; talk(); }, 'plain'); b.setAttribute('aria-pressed', String(v === long)); return b; }));
  $('resume').hidden = !left;
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; for (const x of $('heroes').children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }));
  $('list').replaceChildren(...T.tableRules.map((r) => {
    const a = el('article');
    a.append(el('h3', '', r.head), el('p', '', r.text));
    if (r.cards) { const d = el('div'); d.append(...r.cards.map((c) => fan(parse(c)))); a.append(d); }
    return a;
  }));
  looks.fill(T);
  $('show').replaceChildren(card(44), card(51));
}
const rules = () => { $('rules').hidden = false; $('rules').scrollTop = 0; $('close').focus({ preventScroll: true }); };
const looks = new LookPage(look, dress);
/** Puts on another cloth, frame or view, and keeps it. */
function dress(change: Partial<Style>): void { Object.assign(look, change); save(); $('game').classList.toggle('tilt', look.tilt); scene.dress(quiet.matches); looks.mark(); }
let from: HTMLElement | null = null;
const dressing = (e: Event) => { from = e.currentTarget as HTMLElement; $('look').hidden = false; $('look').scrollTop = 0; looks.mark(); $('l-close').focus({ preventScroll: true }); };
$('t-look').onclick = $('b-look').onclick = dressing;
$('l-close').onclick = () => { $('look').hidden = true; from?.focus({ preventScroll: true }); };
/** Closes what lies on top. False if there is nothing. */
function shut(): boolean { const id = !$('rules').hidden ? 'close' : !$('look').hidden ? 'l-close' : ''; if (id) $(id).click(); return !!id; }
$('start').onclick = begin;
$('again').onclick = () => { if (!turns || over) return again(); turns.next(); ($('again') as HTMLButtonElement).disabled = true; };
const again = () => { if (over) begin(); else { sound.wake(); table(true); } };
$('resume').onclick = resume;
$('home').onclick = $('b-quit').onclick = leave;
$('read').onclick = $('b-rules').onclick = rules;
$('close').onclick = () => { $('rules').hidden = true; };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
$('b-mute').onclick = () => { sound.muted = !sound.muted; save(); talk(); if (game) draw(); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || guide.front) return;
  if (!mine()) return;
  const go: Record<string, () => void> = { Enter: () => { if (hand.picked.size) play(); else (document.activeElement as HTMLElement | null)?.click(); } };
  const five = /^(Digit|Numpad)([1-5])$/.exec(e.code);
  if (five) choose(FIVES[+five[2] - 1]); else if (go[e.code]) go[e.code](); else if (!hand.key(e.code)) return;
  e.preventDefault();
});
talk();
dress({});
show('title');
ruled(mod, Game, RULES);
mods({ id: 'maximize', samples, mod, party, loop, sound, pauses: false, put: (b) => { b.style.minHeight = '42px'; document.querySelector('#title .hall')!.before(b); }, keys: ['maximize', 'maximize-keys'], set: () => ({ maximize: { lang, level, hero, look, long } }) });
guideButtons(io, '#close');
loop.start();
// For the tests and the film.
Object.assign(window, { maximize: { guide, scene, look, dress, deal, Game, party, get turns() { return turns; }, get mine() { return mine(); }, get game() { return game; }, get resting() { return resting; }, get total() { return total; }, get round() { return round; }, get over() { return over; },
  set(g: Game, names: HeroId[], sum = [0, 0, 0, 0], n = 1) { game = g; who = names; total = sum; round = n; table(false); }, film: () => loop.stop(), frame: tick, take, act(p: number, a: Act) { if (game!.act(p, a)) after(); } } });
/** The animals become a button where the title has no room for them. */
const folds = fitted('title', { heroes: 'hero' });
