// The page around the game: the table, my hand, the pace of the computer players, and the count after every round.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:hearts';
import '../../../shared/content/saving';
import FACES from 'virtual:faces';
import { cardFace, pip } from '../../../shared/content/cards';
import { layCarpet } from '../../../shared/content/carpet';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { tappable } from '../../../shared/content/hand';
import { Seats } from '../../../shared/content/seats';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { LookPage, lookOf, type Style } from '../../../shared/content/table';
import { scored } from '../../../shared/content/scores';
import { Loop, Menu, Nudges, keep, kept, type PadCap } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { MENU, lines } from './guide';
import { SKILLS, decide, hint } from './bots';
import * as value from './coins';
import { ALL, Game, HEARTS, HOUSE, QUEEN, SIGNS, best, likes, rank, suit, sum, took, view, type Card, type Act, type Play, type State } from './rules';
import { music } from './music';
import { sound } from './sound';
import { Party, type Deal, type Turns } from '../../../shared/online';
import { online, type Opts, type Sight, type Table } from './online';
import { TONGUES, WORDS, type Lang } from './words';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0;
/** Seconds that a card, a full trick, its way to the winner and the cards I was passed stay to be seen. */
const TIME = { think: 0.3, laid: 0.45, full: 1.05, sweep: 0.42, got: 2 };
/** Clubs, diamonds, spades and hearts, from left to right. */
const PLACE = [3, 1, 2, 0];

const last = kept('hearts'), page = document.documentElement, LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
let level = SKILLS[last.level as number] ? (last.level as number) : 1;
let limit = HOUSE.limits.includes(last.limit as number) ? (last.limit as number) : HOUSE.limits[0];
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
const look = lookOf(last.look);
sound.muted = last.muted === true;
layCarpet();
let T = WORDS[lang];
let game: Game | null = null, who: HeroId[] = [];
/** A game that was left before its end. */
let saved = (last.saved ?? null) as { s: State; who: HeroId[]; level: number } | null;
/** What is being shown: a card just laid, a full trick, its way to the winner, or the cards I was passed. */
let stage: 'idle' | 'laid' | 'full' | 'sweep' | 'got' = 'idle';
let wait = 0;
let picked = new Set<Card>();
/** What the hint or a wrong card has to say, until something changes. */
let word = '';
const save = () => keep('hearts', { lang, level, limit, hero, look, muted: sound.muted, saved });
const pay = new Pay();
/** Friends at this table, when a lobby is around the page, and the game with them. Only the one who gave it out knows all cards. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: leave, lang: () => lang });
let turns: Turns<Table, Act, Sight> | null = null;
/** Something was done and has not come back yet, so it must not be done again. */
let sent = false;
/** Remembers where the game stands, and pays for the rounds so far. */
function mark(): void { if (game) pay.made(value.made(game)); if (turns) return; saved = game && game.s.phase !== 'over' ? { s: game.s, who, level } : null; save(); }

// ---- drawing ---------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId, slap = false): HTMLImageElement { const i = new Image(); i.src = FACES[h][+slap]; i.alt = ''; i.draggable = false; return i; }
function card(c: Card, button = false): HTMLElement {
  const e = cardFace(SIGNS[rank(c)], suit(c), T.card(SIGNS[rank(c)], suit(c)), (h) => FACES[h][0], button);
  e.classList.toggle('queen', c === QUEEN);
  return e;
}
const nameOf = (p: number) => (p === ME ? T.you : turns?.names.get(p) ?? T.name(who[p]));
const sorted = (cards: readonly Card[]) => [...cards].sort((a, b) => PLACE[suit(b)] === PLACE[suit(a)] ? a - b : PLACE.indexOf(suit(a)) - PLACE.indexOf(suit(b)));
const scene = new Seats(look), quiet = matchMedia('(prefers-reduced-motion: reduce)');
/** The cards in the middle: those of a trick that is over, too, while it is still to be seen. */
const table = (): Play[] => { const s = game!.s; return stage === 'full' || stage === 'sweep' ? s.tricks[s.tricks.length - 1].plays : s.trick; };
/** The likes of this round, without those that are still on the table. */
function got(): number[] { const s = game!.s; return took(stage === 'full' ? s.tricks.slice(0, -1) : s.tricks); }

function plate(p: number): HTMLElement {
  const s = game!.s, n = got(), e = el('div', `who${s.ask === p && stage === 'idle' ? ' now' : ''}${n[p] > 12 && sum2(n) === n[p] ? ' hot' : ''}`), line = el('div', 'nums'), like = el('span', `like${n[p] ? ' some' : ''}`), name = nameOf(p);
  like.append(pip(HEARTS, 'heart'), String(n[p]));
  // While the last round is still to be seen, its likes are not in the total yet.
  const before = s.phase === 'scored' || s.phase === 'over' ? s.total[p] - s.rounds[s.rounds.length - 1].points[p] : s.total[p];
  line.append(like, el('span', 'sum', `${T.all} ${before}`));
  line.setAttribute('aria-label', `${T.now} ${T.likes(n[p])}, ${T.total} ${before}`);
  e.append(el('b', name.length > 8 ? 'long' : '', name), line);
  return e;
}
const sum2 = (n: number[]) => n.reduce((a, b) => a + b, 0);

/** What lies in the middle. Says which seat the last card comes from, or who all of them go to. */
function drawPile(): number {
  const s = game!.s, pile = $('pile'), plays = table();
  if (s.phase === 'pass' || stage === 'got') {
    const e = el('div', 'mid'), to = game!.to(ME), arrow = ['', '→', '↑', '←'];
    if (stage === 'got') { const from = [1, 2, 3].find((p) => game!.to(p) === ME)!; e.append(el('b', '', T.got(nameOf(from)))); const f = el('div', 'fan'); f.append(...sorted(s.got[ME]).map((c) => card(c))); e.append(f); }
    else e.append(el('b', '', to === 3 ? `${arrow[3]} ${T.passTo(nameOf(to))}` : `${T.passTo(nameOf(to))} ${arrow[to]}`), el('span', '', s.given[ME] ? T.waitPass : T.choose));
    pile.replaceChildren(e);
    return -1;
  }
  const t = el('div', 'trick'), top = plays.length ? plays[best(plays)].seat : -1;
  for (const p of [0, 1, 2, 3]) {
    const x = plays.find((y) => y.seat === p), e = x ? card(x.card) : el('span', p === ME && s.ask === ME && stage === 'idle' ? 'gap' : 'gap none');
    e.classList.add(`t${p}`);
    if (p === top) e.classList.add('top');
    if (x && x === plays[plays.length - 1] && (stage === 'laid' || stage === 'full')) e.classList.add('new');
    t.append(e);
  }
  if (stage === 'sweep') t.classList.add('sweep');
  pile.replaceChildren(t);
  if (!plays.length && !s.tricks.length && s.trick.length === 0 && game!.to(ME) === ME) t.append(el('em', 'note', T.keep));
  return stage === 'sweep' ? top : plays.length ? plays[plays.length - 1].seat : -1;
}
const mine = () => !!game && !sent && stage === 'idle' && !$('game').hidden && $('done').hidden && $('rules').hidden && $('look').hidden && (game.s.phase === 'pass' ? !game.s.given[ME] : game.s.phase === 'play' && game.s.ask === ME);

/** The cards that are in the hand on the page. */
let held = '';
function drawHand(): void {
  const s = game!.s, focus = (document.activeElement as HTMLElement | null)?.dataset.c, may = s.ask === ME && stage === 'idle' ? new Set(game!.moves(ME)) : null, cards = sorted(s.hands[ME]).filter((c) => !s.given[ME]?.includes(c) || s.phase !== 'pass');
  const key = cards.join();
  // The same cards stay the same elements: a finger that is on one goes on being heard, and the focus stays.
  if (key !== held || !$('hand').firstChild) {
    held = key;
    const buttons = cards.map((c, i) => {
      const b = card(c, true);
      b.dataset.c = String(c);
      b.style.setProperty('--i', String(i));
      // A finger or the mouse is dealt with below. This is for the keyboard and for screen readers.
      b.onclick = (e) => { if (!e.detail) toggle(c); };
      if (focus === String(c)) queueMicrotask(() => b.focus());
      return b;
    });
    // Upright phones show the halves as two rows, everybody else as one.
    const half = cards.length > 7 ? Math.ceil(cards.length / 2) : cards.length;
    $('hand').replaceChildren(...[buttons.slice(0, half), buttons.slice(half)].filter((h) => h.length).map((h) => { const d = el('div'); d.append(...h); return d; }));
  }
  for (const b of $('hand').querySelectorAll<HTMLElement>('.card')) {
    const c = Number(b.dataset.c), dark = !!may && !may.has(c);
    b.classList.toggle('up', picked.has(c));
    b.classList.toggle('dim', dark);
    b.classList.toggle('got', stage === 'got' && s.got[ME].includes(c));
    b.setAttribute('aria-pressed', String(picked.has(c)));
    if (dark) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    b.setAttribute('aria-label', T.card(SIGNS[rank(c)], suit(c)));
  }
}
/** Picks a card up. While cards are passed there may be three, else only one, and only one that may be played. */
function pick(c: Card): boolean {
  if (!mine() || picked.has(c)) return false;
  const passing = game!.s.phase === 'pass';
  if (passing ? picked.size >= HOUSE.pass : !game!.moves(ME).includes(c)) {
    if (!passing) { word = T.cannot; $('hand').querySelector(`[data-c="${c}"]`)?.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 180); drawActs(); }
    return false;
  }
  if (!passing) picked.clear();
  picked.add(c);
  changed();
  return true;
}
function toggle(c: Card): void { if (!mine()) return; if (picked.delete(c)) changed(); else pick(c); }
function changed(): void {
  word = '';
  sound.play('pick');
  for (const b of $('hand').querySelectorAll<HTMLElement>('.card')) { const on = picked.has(Number(b.dataset.c)); b.classList.toggle('up', on); b.setAttribute('aria-pressed', String(on)); }
  drawActs();
}
/** The card a finger went down on, whether it was up already, and whether the finger has been on others since. */
let press: { c: Card; was: boolean; moved: boolean } | null = null;
const cardAt = (e: PointerEvent) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#hand .card') as HTMLElement | null; return b ? Number(b.dataset.c) : -1; };
$('hand').addEventListener('pointerdown', (e) => { const c = cardAt(e); if (c < 0 || e.button || !mine()) return; $('hand').classList.remove('dealt'); press = { c, was: picked.has(c), moved: false }; if (!press.was) pick(c); });
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
document.body.addEventListener('pointermove', (e) => { if (!press) return; const c = cardAt(e); if (c < 0 || c === press.c) return; press.moved = true; if (game!.s.phase === 'pass' || game!.moves(ME).includes(c)) pick(c); });
document.body.addEventListener('pointerup', () => {
  const p = press;
  press = null;
  // A second tap puts a card back while cards are passed, and plays it otherwise.
  if (p?.was && !p.moved && mine() && picked.has(p.c)) { if (game!.s.phase === 'pass') { picked.delete(p.c); changed(); } else go(); }
});
document.body.addEventListener('pointercancel', () => { press = null; });
tappable($('acts'));
function button(text: string, act: () => void, cls = '', off = false): HTMLButtonElement { const b = el('button', cls, text) as HTMLButtonElement; b.disabled = off; b.onclick = act; return b; }
/** With a gamepad every button says which of its buttons does the same. */
function capped(b: HTMLButtonElement, cap: PadCap): HTMLButtonElement { if (pad.active) b.append(el('kbd', '', io.button(cap))); return b; }

/** What is asked of me, and who would get the trick as it is. */
function ask(): string {
  const s = game!.s;
  if (s.phase === 'pass') return s.given[ME] ? T.waitPass : picked.size === HOUSE.pass ? T.ready : T.more(HOUSE.pass - picked.size);
  if (s.ask !== ME) return s.ask >= 0 ? T.waiting(nameOf(s.ask)) : '';
  const hand = s.hands[ME];
  if (!s.trick.length) return !s.broken && s.tricks.length && hand.some((c) => suit(c) === HEARTS) && hand.some((c) => suit(c) !== HEARTS) ? T.closed : T.yourLead;
  const f = suit(s.trick[0].card), name = T.suits[f], some = hand.some((c) => suit(c) === f), top = s.trick[best(s.trick)].seat;
  return `${some ? T.follow(name) : !s.tricks.length && !HOUSE.firstTrick && hand.some((c) => !likes(c)) ? T.noLikes(name) : T.any(name)}${lang === 'zh' ? '，' : ', '}${T.taking(nameOf(top), top === ME)}`;
}
function drawActs(): void {
  const s = game!.s, on = mine(), pass = s.phase === 'pass';
  // The buttons stay the same elements, so that a press is not lost while others move.
  const key = [lang, pass, pad.active && io.button('west') + io.button('north')].join(), acts = $('acts');
  if (acts.dataset.key !== key) { acts.dataset.key = key; acts.replaceChildren(capped(button(T.hint, suggest), 'west'), capped(button(pass ? T.pass : T.play, go, 'go'), 'north')); }
  (acts.children[0] as HTMLButtonElement).disabled = !on;
  (acts.children[1] as HTMLButtonElement).disabled = !on || picked.size !== (pass ? HOUSE.pass : 1);
  const done = s.tricks[s.tricks.length - 1];
  $('say').textContent = stage === 'got' ? '' : stage === 'full' || stage === 'sweep' ? T.takes(nameOf(done.winner), done.winner === ME, sum(done.plays.map((x) => x.card))) : word || (stage === 'idle' ? ask() : '');
}
function draw(): void {
  const s = game!.s;
  $('round').textContent = T.round(s.round + 1);
  $('until').textContent = T.until(s.limit);
  for (const p of [1, 2, 3]) $(`s${p}`).replaceChildren(el('div', 'body'), plate(p));
  for (const id of ['my', 'mine']) $(id).replaceChildren(plate(ME));
  drawHand();
  drawActs();
  const from = drawPile();
  scene.show(who.map((h, p) => ({ hero: h, cards: s.hands[p].length - (s.phase === 'pass' && s.given[p] ? HOUSE.pass : 0) })), from);
}

// ---- the pace --------------------------------------------------------------------------------------
function go(): void {
  if (!mine()) return;
  const s = game!.s;
  if (turns) {
    if (picked.size !== (s.phase === 'pass' ? HOUSE.pass : 1)) return;
    turns.act(s.phase === 'pass' ? { do: 'pass', cards: [...picked] } : { do: 'play', card: [...picked][0] });
    sent = true;
    drawActs();
    return;
  }
  if (s.phase === 'pass') {
    if (!game!.act(ME, { do: 'pass', cards: [...picked] })) return;
    picked.clear(); word = '';
    sound.play('pass');
    if (!quiet.matches) scene.move(ME, 'lay');
    passed();
  } else if (picked.size === 1 && game!.act(ME, { do: 'play', card: [...picked][0] })) laid(ME);
}
function suggest(): void {
  if (!mine()) return;
  const h = hint(view(game!, ME), game!.s.seed + game!.s.tricks.length);
  picked = new Set(h.cards);
  changed();
  word = game!.s.phase === 'pass' ? '' : T.why[h.why];
  drawActs();
}
/** Somebody has chosen what to pass on. When all have, everybody gets theirs. */
function passed(): void {
  if (game!.s.phase === 'play') { stage = 'got'; wait = TIME.got; sound.play('deal'); } else wait = TIME.think;
  mark();
  draw();
}
function laid(p: number): void {
  const s = game!.s, full = !s.trick.length, c = full ? s.tricks[s.tricks.length - 1].plays[3].card : s.trick[s.trick.length - 1].card;
  picked.clear(); word = '';
  stage = full ? 'full' : 'laid';
  wait = full ? TIME.full : TIME.laid;
  sound.play(c === QUEEN ? 'queen' : 'lay');
  mark();
  draw();
  if (!quiet.matches) scene.move(p, c === QUEEN ? 'slam' : 'lay');
}
/** The next thing that happened at a table with friends. False if there is nothing new. */
function heard(): boolean {
  const d = turns?.take();
  if (!d) return false;
  game = new Game(d.v.s);
  who = d.v.who;
  sent = false;
  if (d.seat < 0) { mark(); sit(true); return true; }
  if (d.seat === ME) { picked.clear(); word = ''; if (d.late) party!.tooLate(party!.table.me); }
  if (d.a?.do !== 'pass') laid(d.seat);
  else { sound.play('pass'); if (!quiet.matches) scene.move(d.seat, 'lay'); passed(); }
  return true;
}
function step(): void {
  if (heard()) return;
  const s = game!.s, seed = (p: number) => (s.seed ^ (s.round * 65537 + s.tricks.length * 7919 + s.trick.length * 131 + p)) | 0;
  if (s.phase === 'scored' || s.phase === 'over') return finish();
  const p = s.phase === 'pass' ? [1, 2, 3].find((q) => !s.given[q]) ?? ME : s.ask;
  if (p === ME) { ready(); return; }
  if (turns) return;
  game!.act(p, decide(view(game!, p), SKILLS[level], seed(p)));
  if (s.phase === 'pass' || s.given[p] && !s.tricks.length && !s.trick.length) passed(); else laid(p);
}
/** It is my turn. */
let rung = -1;
function ready(): void {
  const s = game!.s, at = s.round * 100 + s.tricks.length;
  if (rung === at || !mine()) return;
  rung = at;
  if (s.phase === 'play') { sound.play('turn'); const may = game!.moves(ME); if (may.length === 1) picked = new Set(may); }
  draw();
}
const tick = (dt: number): void => {
  if (turns && !game) heard();
  if (!game || $('game').hidden || !$('look').hidden) return;
  scene.tick(dt);
  // The others have seen enough of how the round ended.
  if (turns?.waits && !$('done').hidden && $('rules').hidden) { heard(); return; }
  if (!$('rules').hidden || !$('done').hidden) return;
  if (stage === 'idle' && game.s.phase === 'play' && game.s.ask === ME && !turns?.waits) { ready(); return; }
  // Somebody who is far behind the others hurries after them.
  wait = turns && turns.waits > 6 ? 0 : wait - dt;
  if (wait > 0) return;
  if (stage === 'full') {
    const t = game.s.tricks[game.s.tricks.length - 1], n = sum(t.plays.map((x) => x.card));
    stage = 'sweep'; wait = TIME.sweep;
    sound.play(n ? 'like' : 'sweep');
    draw();
    if (!quiet.matches) scene.move(t.winner, 'lay');
    return;
  }
  if (stage !== 'idle') { stage = 'idle'; draw(); wait = TIME.think; return; }
  step();
};

// ---- a gamepad --------------------------------------------------------------------------------------
/** Whether the buttons in the bar are being chosen from, and where in the hand one was last. */
let bar = false, stood = 0;
/** The gamepad chooses from the bar first, where that is open. */
const plays = (byPad: boolean): boolean => mine() && !(byPad && bar);
const io = inputs({
  id: 'hearts', lines: () => lines(T), on: () => plays(false),
  round: () => !$('game').hidden && ['rules', 'look', 'done', 'title'].every((p) => $(p).hidden),
  change: () => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    bar &&= pad.active;
    io.caps();
    $('how').textContent = io.named(T.pad);
    if (game) draw();
  },
  pause: (byPad) => { if ((byPad && party?.sheet) || shut() || !byPad) return; if (!$('done').hidden) $('again').click(); else if (!$('title').hidden) ($('resume').hidden ? begin : resume)(); else { bar = !bar; (document.activeElement as HTMLElement | null)?.blur(); } }, pauseKeys: [], menu: MENU,
  mute: () => $('b-mute').click(),
  runs: {
    hint: { keys: ['KeyH'], pad: ['west'], run: (byPad) => { if (plays(byPad)) suggest(); } },
    play: { pad: ['north'], run: (byPad) => { if (plays(byPad)) go(); } },
  },
  when: () => !party?.sheet,
});
const { pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? ['rules', 'look', 'done', 'title'].map($).find((p) => !p.hidden) ?? (bar ? $('bar') : null), () => { if (!guide.close() && !party?.back() && !folds.close() && !shut()) bar = false; });
const nudges = new Nudges(pad);
function command(dt: number): void {
  io.controls.read();
  if (!pad.active) return;
  if (pad.pressed('menu')) return;
  if (guide.front) return menu.read(dt);
  menu.read(dt);
  if (bar || !mine()) return;
  const cards = [...$('hand').querySelectorAll<HTMLElement>('.card')], at = cards.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return cards[Math.min(stood, cards.length - 1)]?.focus();
  stood = at;
  const way = nudges.read(dt), c = Number(cards[at].dataset.c);
  if (way?.[0]) { stood = (at + way[0] + cards.length) % cards.length; cards[stood].focus(); } else if (way && way[1] < 0) pick(c); else if (way && picked.has(c)) toggle(c);
  if (pad.pressed(pad.yes)) toggle(c); else if (pad.pressed(pad.no)) { if (picked.size) { picked.clear(); changed(); } }
}
const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); });

// ---- pages ----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void { bar = false; if (mod) document.body.classList.toggle('playing', id === 'game'); for (const p of ['title', 'game', 'done', 'rules', 'look']) $(p).hidden = p !== id; $('resume').hidden = !saved; }
/** Shows a round that has just been dealt, or one that was left. */
function sit(fresh: boolean): void {
  sound.wake();
  picked.clear(); word = '';
  stage = 'idle'; wait = 0.9; rung = -1; stood = 0;
  scene.still();
  show('game');
  if (fresh) {
    sound.play('deal');
    $('hand').classList.add('dealt');
    setTimeout(() => $('hand').classList.remove('dealt'), 750);
  }
  draw();
}
/** A game with friends begins on every device at once. The cards come with the first thing that is heard. */
function together(deal: Deal<HeroId, Opts>): void {
  turns = party!.playTurns(online);
  pay.begin(EFFORTS[online.opts(deal.opts).level]);
  heard();
}
/** Away from the table. */
function leave(): void { turns = null; sent = false; party?.done(); game = null; show('title'); }
function begin(seed = (Math.random() * 2 ** 31) | 0): void {
  if (party) { leave(); sound.wake(); return party.ready(hero, { level, limit }); }
  const others = CAST.filter((h) => h !== hero);
  who = [hero];
  while (who.length < 4) who.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
  game = Game.start(seed, limit);
  pay.begin(EFFORTS[level]);
  mark();
  sit(true);
}
function resume(): void {
  if (!saved) return;
  ({ who, level } = saved);
  game = new Game(saved.s);
  pay.begin(EFFORTS[level], value.made(game));
  sit(false);
}
function finish(): void {
  const g = game!, s = g.s, r = s.rounds[s.rounds.length - 1], over = s.phase === 'over', win = over ? g.winners() : [], viral = r.viral;
  $('result').textContent = !over ? T.roundOver : !win.includes(ME) ? T.lost(nameOf(win[0])) : win.length > 1 ? T.tied : T.won;
  $('why').textContent = viral >= 0 ? T.viral(nameOf(viral), viral === ME) : '';
  $('why').hidden = viral < 0 && !over;
  mark();
  if (over) { pay.prize(value.prize(g)); pay.show($('why'), lang); }
  if (over) scored({ g: 'hearts', r: !win.includes(ME) ? 'lost' : win.length > 1 ? 'draw' : 'won', u: 'place', n: [1 + s.total.filter((n) => n < s.total[ME]).length, 4], m: String(s.limit), h: who[ME] });
  $('done').classList.toggle('viral', viral >= 0);
  $('scores').replaceChildren(...[0, 1, 2, 3].sort((a, b) => s.total[a] - s.total[b] || a - b).map((p) => {
    const e = el('div', `score${win.includes(p) ? ' win' : ''}${p === ME ? ' me' : ''}`), n = el('i', 'plus', `+${r.points[p]}`), all = el('i', 'all', String(s.total[p])), line = el('span', 'line'), full = el('span');
    n.prepend(pip(HEARTS, 'heart'));
    full.style.width = `${Math.min(100, (s.total[p] / s.limit) * 100)}%`;
    line.append(full);
    e.append(pic(who[p], p === viral), el('b', '', nameOf(p)), n, all, line);
    e.setAttribute('aria-label', `${nameOf(p)}: ${T.now} ${T.likes(r.points[p])}, ${T.total} ${s.total[p]}`);
    return e;
  }));
  ($('again') as HTMLButtonElement).disabled = false;
  $('again').textContent = over ? T.again : T.nextRound;
  $('end-until').textContent = T.until(s.limit);
  $('end-until').hidden = over;
  sound.play(viral >= 0 ? 'viral' : over ? (win.includes(ME) ? 'won' : 'lost') : 'turn');
  $('done').hidden = false;
  $('again').focus({ preventScroll: true });
  $('done').scrollTop = 0;
}
const parse = (t: string) => t.split(' ').map((x) => 'hdsc'.indexOf(x.slice(-1)) * 13 + SIGNS.indexOf(x.slice(0, -1) as (typeof SIGNS)[number]));
function choice(id: string, label: string, all: [string, () => void, boolean][]): void { $(id).setAttribute('aria-label', label); $(id).replaceChildren(...all.map(([t, act, on]) => { const b = button(t, act, 'plain'); b.setAttribute('aria-pressed', String(on)); return b; })); }
function options(): void {
  choice('levels', T.level, T.levels.map((t, i) => [t, () => { level = i; save(); options(); $('levels').querySelectorAll('button')[i].focus(); }, i === level]));
  choice('limits', T.ends, HOUSE.limits.map((n, i) => [T.until(n), () => { limit = n; save(); options(); $('limits').querySelectorAll('button')[i].focus(); }, n === limit]));
}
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
  options();
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; save(); for (const x of $('heroes').children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }));
  $('list').replaceChildren(...T.tableRules.map((r) => {
    const a = el('article');
    a.append(el('h3', '', r.head), el('p', '', r.text));
    if (r.cards) { const d = el('div'); d.append(...parse(r.cards).map((c) => card(c))); a.append(d); }
    return a;
  }));
  looks.fill(T);
  $('show').replaceChildren(...parse('Ah Qs').map((c) => card(c)));
}
const rules = () => { $('rules').hidden = false; $('rules').scrollTop = 0; $('close').focus({ preventScroll: true }); };
const looks = new LookPage(look, dress);
/** Puts on another cloth, frame or view, and keeps it. */
function dress(change: Partial<Style>): void { Object.assign(look, change); save(); $('game').classList.toggle('tilt', look.tilt); scene.dress(quiet.matches); looks.mark(); }
let from: HTMLElement | null = null;
const choose = (e: Event) => { from = e.currentTarget as HTMLElement; $('look').hidden = false; $('look').scrollTop = 0; looks.mark(); $('l-close').focus({ preventScroll: true }); };
$('t-look').onclick = $('b-look').onclick = choose;
$('l-close').onclick = () => { $('look').hidden = true; from?.focus({ preventScroll: true }); };
/** Closes what lies on top. False if there is nothing. */
function shut(): boolean { const id = !$('rules').hidden ? 'close' : !$('look').hidden ? 'l-close' : ''; if (id) $(id).click(); return !!id; }
$('start').onclick = () => begin();
$('resume').onclick = resume;
$('again').onclick = () => { if (turns && game!.s.phase === 'scored') { turns.next(); ($('again') as HTMLButtonElement).disabled = true; } else if (!turns && game!.deal()) { mark(); sit(true); } else begin(); };
$('home').onclick = $('b-quit').onclick = () => { mark(); leave(); };
$('read').onclick = $('b-rules').onclick = rules;
$('close').onclick = () => { $('rules').hidden = true; };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
$('b-mute').onclick = () => { sound.muted = !sound.muted; save(); talk(); if (game) draw(); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || guide.front) return;
  if (!mine()) return;
  const cards = [...$('hand').querySelectorAll<HTMLElement>('.card')], at = cards.indexOf(document.activeElement as HTMLElement), c = at < 0 ? -1 : Number(cards[at].dataset.c);
  const moves: Record<string, () => void> = {
    ArrowLeft: () => cards[at < 0 ? cards.length - 1 : (at + cards.length - 1) % cards.length].focus(), ArrowRight: () => cards[(at + 1) % cards.length].focus(),
    ArrowUp: () => { if (at >= 0) pick(c); }, ArrowDown: () => { if (picked.has(c)) toggle(c); },
    // On a card, or on nothing, it plays what is picked. On a button it presses that.
    Enter: () => { const b = document.activeElement as HTMLElement | null; if (at < 0 && b?.matches('button,a')) b.click(); else if (picked.size) go(); else if (at >= 0) toggle(c); },
  };
  if (moves[e.code]) { e.preventDefault(); moves[e.code](); }
});
talk();
dress({});
show('title');
ruled(mod, Game, RULES);
mods({ id: 'hearts', samples, mod, party, loop, sound, pauses: false, keys: ['hearts', 'hearts-keys'], set: () => ({ hearts: { lang, level, limit, hero, look } }) });
guideButtons(io, '#close');
loop.start();
// For the tests and the film.
Object.assign(window, { hearts: { guide, 
  scene, look, dress, begin, Game, ALL, party, get turns() { return turns; }, get game() { return game; }, get stage() { return stage; }, get mine() { return mine(); }, get picked() { return [...picked]; },
  set(g: Game, names: HeroId[]) { game = g; who = names; sit(false); wait = 0; }, film: () => loop.stop(), frame: (dt: number) => { command(dt); tick(dt); },
  play(p: number, c: Card) { if (game!.act(p, { do: 'play', card: c })) laid(p); },
} });
/** The animals become a button where the title has no room for them. */
const folds = fitted('title', { heroes: 'hero' });
