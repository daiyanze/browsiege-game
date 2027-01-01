// The page around the card game: the table for three, the bidding, my hand, the pace of the computer players and the end.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:admin';
import '../../../shared/content/saving';
import { Loop, Menu, Nudges, keep, kept, type PadCap } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import FACES from 'virtual:faces';
import { layCarpet } from '../../../shared/content/carpet';
import { cardFace, jokerFace } from '../../../shared/content/cards';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { Hand, tappable } from '../../../shared/content/hand';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { Seats, THREE_SEATS, type MOTIONS } from '../../../shared/content/seats';
import { LookPage, lookOf, type Style } from '../../../shared/content/table';
import { scored } from '../../../shared/content/scores';
import { SKILLS, decide, hints } from './bots';
import { COLOUR, Game, RANKS, SEATS, rank, readings, suit, view, type Act, type Card, type Said } from './rules';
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
const PAGES = ['title', 'game', 'done', 'rules', 'look', 'paused'] as const;

const last = kept('admin');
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
let total = [0, 0, 0];
/** Who bids first in the next hand. */
let first = -1;
/** Seconds until the next thing happens. While it runs, what was just done stays to be seen. */
let wait = 0;
let resting = true;
let paused = false;
let hint = -1;
const pay = new Pay();
/** Friends at this table, when a lobby is around the page, and the game with them. Only the one who gave it out knows all cards. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: leave, lang: () => lang });
let turns: Turns<Table, Act, Sight> | null = null;
/** Something was done and has not come back yet, so it must not be done again. */
let sent = false;
const save = () => keep('admin', { lang, level, hero, look, muted: sound.muted });

// ---- drawing ---------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId): HTMLImageElement { const i = new Image(); i.src = FACES[h][0]; i.alt = ''; i.draggable = false; return i; }
const face = (h: HeroId) => FACES[h][0];
const nameOf = (c: Card) => (c >= 52 ? T.jokers[c - 52] : T.card(RANKS[rank(c)], suit(c)));
const card = (c: Card, button = false): HTMLElement => (c >= 52 ? jokerFace(rank(c) === COLOUR, nameOf(c), face, button) : cardFace(RANKS[rank(c)], suit(c), nameOf(c), face, button));
/** In the order they are read: what there is most of comes first, then by rank. */
function sorted(cards: readonly Card[]): Card[] { const n = (c: Card) => { const k = cards.filter((x) => rank(x) === rank(c)).length; return k > 2 ? k : 0; }; return [...cards].sort((a, b) => n(b) - n(a) || a - b); }
function fan(cards: readonly Card[]): HTMLElement { const f = el('div', `fan${cards.length > 8 ? ' many' : ''}`); f.append(...cards.map((c) => card(c))); return f; }

const scene = new Seats(look, THREE_SEATS), quiet = matchMedia('(prefers-reduced-motion: reduce)');
const DIVIDES = ['lead', 'admin', 'again'];

/** What each seat last did in this round. While the round's last word is still to be seen, that is the round just over. */
function round(): (Said | null)[] {
  const log = game!.s.log, out: (Said | null)[] = [null, null, null];
  let to = log.length;
  if (!resting && to && DIVIDES.includes(log[to - 1].act)) to--;
  let a = to;
  while (a > 0 && !DIVIDES.includes(log[a - 1].act)) a--;
  for (const e of log.slice(a, to)) out[e.seat] = e;
  return out;
}
/** The last thing somebody did. */
const latest = () => [...game!.s.log].reverse().find((e) => !DIVIDES.includes(e.act));
const calledAt = (p: number) => turns?.names.get(p) ?? T.name(who[p]);
const nameOfSeat = (p: number) => (p === ME ? T.you : calledAt(p));

/** The cards to beat, large in the middle, with whose they are. Before play, how the bidding stands. Says whose they are, or -1. */
function drawPile(did: (Said | null)[]): number {
  const s = game!.s, log = s.log, end = resting ? null : log[log.length - 1]?.act, pile = $('pile');
  pile.className = '';
  if (s.phase === 'bid' || end === 'admin') {
    const text = end === 'admin' ? T.becomes(nameOfSeat(s.admin), s.admin === ME) : end === 'again' ? T.again : s.bid ? T.best(nameOfSeat(s.admin), s.bid) : T.open;
    pile.replaceChildren(el('p', end === 'admin' ? 'crown' : '', text));
    return -1;
  }
  const top = did.filter((e) => !!e?.cards).sort((a, b) => log.indexOf(b!) - log.indexOf(a!))[0];
  if (!top) { pile.replaceChildren(el('p', '', resting ? T.leads(s.ask === ME ? '' : calledAt(s.ask)) : '')); return -1; }
  const e = el('em'), won = end === 'lead', kind = s.top?.as.kind ?? readings(top.cards!)[0].kind;
  e.append(el('b', '', nameOfSeat(top.seat)), won ? T.takes(top.seat === ME) : T.kinds[kind]);
  if (!won && (kind === 'bomb' || kind === 'rocket')) pile.classList.add('loud');
  if (top === latest() && !resting && !won) pile.classList.add('new');
  const n = top.cards!.length, f = fan(sorted(top.cards!));
  f.classList.toggle('many', n > 5);
  f.style.setProperty('--n', String(n));
  pile.replaceChildren(f, e);
  return top.seat;
}
/** Beside each seat: a bid, a pass, or the cards that somebody has beaten since. */
function drawDid(e: Said | null, inPile: boolean): HTMLElement {
  const box = el('div', 'did');
  if (!e || (inPile && e.cards)) return box;
  if (e === latest() && !resting) box.classList.add('new');
  if (e.cards) { const f = fan(sorted(e.cards)); f.classList.toggle('many', e.cards.length > 5); box.append(f); return box; }
  if (e.act === 'bid') box.classList.add('loud');
  box.append(el('em', '', e.act === 'bid' ? T.bid(e.n!) : e.phase === 'bid' ? T.noBid : T.pass));
  return box;
}
const SHIELD = '<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M10 1 19 4v7c0 5-4 8.500-9 10-5-1.500-9-5-9-10V4z" fill="#ffd43b" stroke="#141b4d" stroke-width="1.800"/><path d="M6 11l3 3 5.500-6" fill="none" stroke="#141b4d" stroke-width="2.400"/></svg>';
/** The plate of a seat: its name, how many cards it has left, and whether it is the admin. */
function badge(p: number): HTMLElement {
  const s = game!.s, n = s.hands[p].length, name = nameOfSeat(p), known = s.phase !== 'bid', admin = known && s.admin === p;
  const e = el('div', `who${s.ask === p && !s.end && resting ? ' now' : ''}${admin ? ' admin' : known && s.admin !== ME ? ' friend' : ''}`), count = el('span', `count${n && n <= 2 ? ' few' : ''}`), line = el('div');
  // Small screens show a card and the number instead of the words.
  count.append(el('span', 'words', T.left(n)), el('span', 'num', String(n)));
  count.setAttribute('aria-label', T.left(n));
  line.append(count);
  if (known) line.append(el('span', 'side', admin ? T.admin : T.guest));
  e.append(el('b', name.length > 8 ? 'long' : '', name), line);
  if (admin) { const i = el('i', 'shield'); i.innerHTML = SHIELD; e.append(i); }
  return e;
}
function drawKitty(): void {
  const s = game!.s, open = s.phase !== 'bid', box = $('kitty'), key = open ? s.kitty.join() : 'down';
  if (box.dataset.key === key + lang) return;
  box.dataset.key = key + lang;
  const row = el('div');
  row.append(...[...s.kitty].sort((a, b) => b - a).map((c) => (open ? card(c) : el('span', 'card back'))));
  box.classList.toggle('open', open);
  box.replaceChildren(row, el('small', '', open ? T.kitty : T.hidden));
}

function draw(): void {
  const s = game!.s, did = round(), top = did.filter((e) => !!e?.cards).sort((a, b) => s.log.indexOf(b!) - s.log.indexOf(a!))[0];
  for (const p of [1, 2]) $(`s${p}`).replaceChildren(el('div', 'body'), badge(p), drawDid(did[p], did[p] === top));
  $('my').replaceChildren(badge(ME));
  $('times').textContent = s.phase === 'bid' ? T.bidding : T.worth(s.bid, s.times);
  // Small screens have no plate of mine, so the bar says whose side I am on.
  $('role').className = s.phase === 'bid' ? '' : s.admin === ME ? 'admin' : 'friend';
  $('role').textContent = s.phase === 'bid' ? '' : `${T.you}${lang === 'zh' ? '：' : ': '}${s.admin === ME ? T.admin : T.guest}`;
  drawKitty();
  drawHand();
  drawActs();
  const from = drawPile(did);
  scene.show(who.map((h, p) => ({ hero: h, cards: s.hands[p].length })), from);
}
const hand = new Hand($('hand'), { face: (c) => card(c, true), same: (a, b) => rank(a) === rank(b), changed: () => { sound.play('pick'); hint = -1; drawActs(); } });
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
tappable($('acts'));
function drawHand(): void {
  const g = game!, s = g.s, asked = s.ask === ME && s.phase === 'play' && resting && s.top;
  // On my turn, what cannot be part of any answer steps back. Whatever goes along with a three or a four can be anything.
  const moves = asked ? g.moves() : [], useful = asked && !(moves.length && /[12]$/.test(s.top!.as.kind)) ? new Set(moves.flat().map(rank)) : null;
  $('hand').classList.toggle('full', s.hands[ME].length > 17);
  hand.show([...s.hands[ME]].sort((a, b) => b - a), (c) => !!useful && !useful.has(rank(c)));
}
function button(text: string, go: () => void, cls = '', off = false): HTMLButtonElement { const b = el('button', cls, text) as HTMLButtonElement; b.disabled = off; b.onclick = go; return b; }
/** With a gamepad every button says which of its buttons does the same. */
function capped(b: HTMLButtonElement, cap: PadCap | 'yes' | 'no'): HTMLButtonElement { if (pad.active) b.append(el('kbd', '', io.button(cap))); return b; }
function drawActs(): void {
  const g = game!, s = g.s, acts = $('acts'), at = [...acts.children].indexOf(document.activeElement!);
  acts.replaceChildren();
  acts.classList.toggle('bids', s.phase === 'bid');
  $('say').textContent = '';
  if (s.end) return;
  if (s.ask !== ME || !resting || sent) { if (resting && s.ask > 0) $('say').textContent = T.waiting(calledAt(s.ask)); return; }
  if (s.phase === 'bid') {
    $('say').textContent = T.askBid;
    acts.append(capped(button(T.noBid, () => bid(0)), 'no'), ...g.bids().map((n) => button(T.bid(n), () => bid(n), 'go')));
    if (at >= 0) (acts.children[Math.min(at, acts.children.length - 1)] as HTMLElement).focus();
    return;
  }
  const cards = [...hand.picked], ok = !!g.fits(cards), can = g.moves().length > 0, is = readings(cards).length > 0;
  $('say').textContent = !can ? T.nothing : cards.length > 1 && !is ? T.wrong : is && !ok ? T.small : s.top && s.top.seat !== s.admin && s.admin !== ME ? T.mate(calledAt(s.top.seat)) : T.yourTurn;
  if (s.top) acts.append(capped(button(T.pass, pass, can ? '' : 'go'), 'no'));
  acts.append(capped(button(T.hint, suggest, '', !can), 'west'), capped(button(T.play, play, 'go', !ok), 'north'));
}
const mine = () => !!game && !sent && resting && !paused && !game.s.end && game.s.ask === ME && !$('game').hidden && $('done').hidden;
const playing = () => mine() && game!.s.phase === 'play', bidding = () => mine() && game!.s.phase === 'bid';
/** With friends it only has happened when it comes back. */
function act(a: Act): void {
  if (!turns) { if (game!.act(ME, a)) after(); return; }
  if (!mine() || !new Game(structuredClone(game!.s)).act(ME, a)) return;
  sent = true;
  turns.act(a);
  drawActs();
}
function bid(n: number): void { if (bidding()) act(n ? { do: 'bid', n } : { do: 'no' }); }
function play(): void { if (playing()) act({ do: 'play', cards: [...hand.picked] }); }
function pass(): void { if (playing()) act({ do: 'no' }); }
function suggest(): void {
  if (!playing()) return;
  const all = hints(view(game!, ME));
  if (!all.length) return;
  hint = (hint + 1) % all.length;
  hand.picked = new Set(all[hint]);
  sound.play('pick');
  drawHand();
  drawActs();
}

// ---- the pace --------------------------------------------------------------------------------------
/** Something has just happened: show it, let it be heard, and give everybody a moment. */
function after(): void {
  const s = game!.s, end = s.log[s.log.length - 1].act, e = latest()!, kind = e.cards && s.top?.as.kind;
  const strong = kind === 'bomb' || kind === 'rocket';
  hand.keep(s.hands[ME]);
  hint = -1;
  sound.play(end === 'admin' ? 'admin' : end === 'again' ? 'deal' : e.act === 'bid' ? 'bid' : e.act === 'no' ? 'pass' : kind === 'rocket' ? 'rocket' : kind === 'bomb' ? 'bomb' : 'lay');
  wait = s.end ? 1.6 : end === 'admin' ? PACE * 2 : end === 'again' ? PACE * 1.8 : e.act === 'no' ? PACE * 0.7 : strong ? PACE * 1.5 : PACE;
  resting = false;
  if (end === 'again') hand.dealt();
  draw();
  const move: keyof typeof MOTIONS = e.act === 'no' ? 'pass' : strong ? 'slam' : 'lay';
  if (!quiet.matches && e.act !== 'bid') scene.move(e.seat, move);
}
/** The next thing that happened at a table with friends. False if there is nothing new. */
function heard(): boolean {
  const d = turns?.take();
  if (!d) return false;
  game = new Game(d.v.s);
  who = d.v.who;
  if (d.seat < 0 || d.seat === ME) sent = false;
  if (d.seat === -1) {
    dealt();
  } else if (d.seat < 0) { resting = game.s.ask !== ME; wait = 0; draw(); }
  else { if (d.late && d.seat === ME) party!.tooLate(party!.table.me); after(); }
  return true;
}
function step(): void {
  if (heard()) return;
  if (turns && game!.s.ask !== ME && !game!.s.end) return;
  const g = game!, p = g.s.ask;
  if (p !== ME) { g.act(p, decide(view(g, p), SKILLS[level], (g.s.seed ^ (g.s.log.length * 7919 + p)) | 0)); after(); return; }
  sound.play('turn');
  draw();
}
const tick = (dt: number): void => {
  if (turns && !game) heard();
  if (!game || $('game').hidden || paused) return;
  scene.tick(dt);
  // The others have seen enough of how the hand ended.
  if (turns?.waits && !$('done').hidden) { heard(); return; }
  if (!$('done').hidden || (resting && game.s.ask === ME && !turns?.waits)) return;
  // Somebody who is far behind the others hurries after them.
  wait = turns && turns.waits > 6 ? 0 : wait - dt;
  if (wait > 0) return;
  if (game.s.end) { if (!resting) { resting = true; finish(); } return; }
  if (!resting) { resting = true; draw(); if (game.s.ask !== ME) { wait = 0.25; return; } }
  step();
};

// ---- a gamepad --------------------------------------------------------------------------------------
const plays = (byPad: boolean): boolean => playing();
const io = inputs({
  id: 'admin', lines: () => lines(T), on: () => plays(false),
  round: () => !$('game').hidden && ['rules', 'look', 'paused', 'done', 'title'].every((p) => $(p).hidden),
  change: (lost) => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    io.caps();
    $('how').textContent = io.named(T.pad); $('keys').textContent = io.hinted(T.keys);
    if (game) { draw(); if (lost) pause(true); }
  },
  pause: (byPad) => { if (byPad && party?.sheet) return; if (shut()) return; if (!byPad) pause(!paused); else if (!$('done').hidden) $('again').click(); else if (!$('title').hidden) begin(); else pause(!paused); }, pauseKeys: [],
  mute: () => $('m-mute').click(),
  runs: {
    hint: { keys: ['KeyH'], pad: ['west'], run: (byPad) => { if (plays(byPad)) suggest(); } },
    pass: { keys: ['KeyP'], run: () => { if (playing()) pass(); else if (bidding()) bid(0); } },
    play: { pad: ['north'], run: (byPad) => { if (plays(byPad)) play(); } },
  },
  when: () => !party?.sheet,
  stop: () => { if (!game || paused || $('game').hidden || !$('done').hidden) return; pause(true); return () => { if (paused) pause(false); }; },
});
const { pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? ['rules', 'look', 'paused', 'done', 'title'].map($).find((p) => !p.hidden) ?? (bidding() ? $('acts') : null), () => { if (guide.close() || party?.back() || folds.close() || shut()) return; if (paused) pause(false); else if (bidding()) bid(0); });
const nudges = new Nudges(pad);
function command(dt: number): void {
  io.controls.read();
  if (!pad.active) return;
  if (pad.pressed('menu')) return;
  if (guide.front) return menu.read(dt);
  if (playing()) {
    if (hand.steer(nudges.read(dt), pad.pressed(pad.yes))) return;
    if (pad.pressed(pad.no)) pass();
  } else menu.read(dt);
}
const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); });

// ---- pages ----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void {
  paused = false;
  for (const p of PAGES) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === 'game');
}
/** Nothing goes on while the page is open. */
function pause(on: boolean): void {
  if (!game || $('game').hidden || !$('done').hidden || on === paused) return;
  paused = on;
  $('paused').hidden = !on;
  if (on) $('back').focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur();
}
function deal(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  save();
  game = Game.deal(seed, first);
  dealt();
}
/** Shows the hand that has just been dealt. */
function dealt(): void {
  hint = -1;
  resting = true;
  scene.still();
  wait = 1.1;
  hand.dealt();
  sound.play('deal');
  show('game');
  draw();
}
/** A game with friends begins on every device at once. The cards come with the first thing that is heard. */
function together(_: Deal<HeroId, Opts>): void {
  turns = party!.playTurns(online);
  sound.wake();
  total = total.map(() => 0);
  heard();
}
/** Away from the table. */
function leave(): void { turns = null; sent = false; party?.done(); game = null; show('title'); }
function begin(): void {
  if (party) { leave(); sound.wake(); save(); return party.ready(hero, { level }); }
  total = [0, 0, 0];
  first = -1;
  const others = CAST.filter((h) => h !== hero);
  who = [hero];
  while (who.length < 3) who.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
  deal();
}
function finish(): void {
  const g = game!, s = g.s, end = s.end!, alone = s.admin === ME, won = end.points[ME] > 0;
  end.points.forEach((n, p) => (total[p] += n));
  first = (s.first + 1) % 3;
  $('result').textContent = won ? (alone ? T.wonAlone : T.won) : alone ? T.lostAlone : T.lost;
  $('why').textContent = `${T.why(nameOfSeat(end.winner), end.winner === ME)}${lang === 'zh' ? '。' : '. '}${T.worth(s.bid, s.times)}${end.spring ? `${lang === 'zh' ? '，' : '. '}${T.spring}` : ''}`;
  pay.begin(EFFORTS[party?.deal?.opts.level ?? level]);
  pay.made(value.made(g, ME));
  pay.prize(value.prize(g, ME));
  scored({ g: 'admin', r: won ? 'won' : 'lost', u: 'points', n: [end.points[ME]], h: hero });
  pay.show($('why'), lang);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`.replace('-', '−'));
  $('ends').replaceChildren(...[...SEATS].sort((a, b) => +(b === s.admin) - +(a === s.admin) || a - b).map((p) => {
    const e = el('div', `end${end.points[p] > 0 ? ' win' : ''}`), n = el('b', '', nameOfSeat(p)), points = el('i', '', sign(end.points[p])), sum = el('i', '', sign(total[p]));
    n.append(el('small', '', p === s.admin ? T.admin : T.guest));
    points.prepend(el('small', '', `${T.hand} `));
    sum.prepend(el('small', '', `${T.total} `));
    e.append(pic(who[p]), n, s.hands[p].length ? fan(s.hands[p]) : el('span'), points, sum);
    return e;
  }));
  sound.play(won ? 'won' : 'lost');
  ($('again') as HTMLButtonElement).disabled = false;
  $('done').hidden = false;
  document.body.classList.remove('playing');
  $('again').focus({ preventScroll: true });
  $('done').scrollTop = 0;
}
const parse = (t: string): Card[] => t.split(' ').map((x) => (x === 'GJ' ? 52 : x === 'CJ' ? 53 : RANKS.indexOf(x.slice(0, -1) as (typeof RANKS)[number]) * 4 + 'hdsc'.indexOf(x.slice(-1))));
function talk(): void {
  T = WORDS[lang];
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  document.title = T.title;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!page.dataset.hall;
  $('lang').textContent = TONGUES[next];
  $('lang').lang = next;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('pause').setAttribute('aria-label', T.paused);
  $('how').textContent = io.named(T.pad);
  $('keys').textContent = io.hinted(T.keys);
  $('m-mute').textContent = sound.muted ? T.unmute : T.mute;
  $('levels').setAttribute('aria-label', T.level);
  $('levels').replaceChildren(...T.levels.map((t, i) => { const b = button(t, () => { level = i; save(); for (const [k, x] of [...$('levels').children].entries()) x.setAttribute('aria-pressed', String(k === i)); }, 'plain'); b.setAttribute('aria-pressed', String(i === level)); return b; }));
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; for (const x of $('heroes').children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }));
  $('list').replaceChildren(...T.tableRules.map((r) => {
    const a = el('article');
    a.append(el('h3', '', r.head), el('p', '', r.text));
    if (r.cards) { const d = el('div'); d.append(...r.cards.map((c) => fan(parse(c)))); a.append(d); }
    return a;
  }));
  looks.fill(T);
  $('show').replaceChildren(card(52), card(53));
}
/** What had the focus before a page was opened over it. */
let from: HTMLElement | null = null;
function open(id: 'rules' | 'look', e: Event): void { from = e.currentTarget as HTMLElement; $(id).hidden = false; $(id).scrollTop = 0; if (id === 'look') looks.mark(); $(id === 'rules' ? 'close' : 'l-close').focus({ preventScroll: true }); }
/** Closes what lies on top. False if there is nothing. */
function shut(): boolean { const p = ['rules', 'look'].map($).find((x) => !x.hidden); if (p) { p.hidden = true; from?.focus({ preventScroll: true }); } return !!p; }
const looks = new LookPage(look, dress);
/** Puts on another cloth, frame or view, and keeps it. */
function dress(change: Partial<Style>): void { Object.assign(look, change); save(); $('game').classList.toggle('tilt', look.tilt); scene.dress(true); if (game) scene.tick(0); looks.mark(); }
$('start').onclick = begin;
$('again').onclick = () => { if (!turns || !game!.s.end) return again(); turns.next(); ($('again') as HTMLButtonElement).disabled = true; };
const again = () => deal();
$('home').onclick = $('m-quit').onclick = leave;
$('read').onclick = $('m-rules').onclick = (e) => open('rules', e);
$('t-look').onclick = $('m-look').onclick = (e) => open('look', e);
$('close').onclick = $('l-close').onclick = shut;
$('pause').onclick = () => pause(true);
$('back').onclick = () => pause(false);
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
$('m-mute').onclick = () => { sound.muted = !sound.muted; save(); $('m-mute').textContent = sound.muted ? T.unmute : T.mute; };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || guide.front) return;
  if (bidding()) {
    const acts = [...$('acts').children] as HTMLElement[], at = acts.indexOf(document.activeElement as HTMLElement), way = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0, n = /^(?:Digit|Numpad)([0-3])$/.exec(e.code);
    if (way) { e.preventDefault(); acts[at < 0 ? (way > 0 ? 0 : acts.length - 1) : (at + way + acts.length) % acts.length].focus(); } else if (n && (+n[1] === 0 || game!.bids().includes(+n[1]))) bid(+n[1]);;
    return;
  }
  if (!playing()) return;
  const moves: Record<string, () => void> = { Enter: () => { if (hand.picked.size) play(); else (document.activeElement as HTMLElement | null)?.click(); } };
  if (hand.key(e.code)) e.preventDefault(); else if (moves[e.code]) { e.preventDefault(); moves[e.code](); }
});
talk();
dress({});
show('title');
ruled(mod, Game, RULES);
mods({ id: 'admin', samples, mod, party, loop, sound, keys: ['admin', 'admin-keys'], set: () => ({ admin: { lang, level, hero, look } }) });
guideButtons(io, '#m-rules');
loop.start();
// For the tests and the film.
Object.assign(window, { admin: { guide, scene, look, dress, deal, Game, party, get turns() { return turns; }, get mine() { return mine(); }, get game() { return game; }, get resting() { return resting; }, get paused() { return paused; },
  set(g: Game, names: HeroId[]) { game = g; who = names; resting = !g.s.end; scene.still(); wait = 0.1; hand.picked.clear(); show('game'); draw(); },
  film: () => loop.stop(), frame: tick, choose(cards: Card[]) { hand.picked = new Set(cards); drawHand(); drawActs(); }, act(p: number, a: Act) { if (game!.act(p, a)) after(); } } });
/** The animals become a button where the title has no room for them. */
const folds = fitted('title', { heroes: 'hero' });
