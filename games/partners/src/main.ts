// The page around the card game: the table, my hand, the pace of the computer players and the end.
import { Loop, Menu, Nudges, Pad, keep, kept, type PadCap } from '../../../shared/engine';
import FACES from 'virtual:faces';
import { layCarpet } from '../../../shared/content/carpet';
import { cardFace } from '../../../shared/content/cards';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { LookPage, lookOf, type Style } from '../../../shared/content/table';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { SKILLS, decide, foe, hints } from './bots';
import { ACE, Game, RANKS, REDS, TEN, isPublic, isRed10, rank, read, suit, view, type Act, type Card, type Said } from './rules';
import { Scene, type Move } from './scene';
import { sound } from './sound';
import { TONGUES, WORDS, type Lang } from './words';
import * as value from './coins';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0;
/** Seconds between what one player does and what the next does. */
const PACE = 0.95;

const last = kept('partners');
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
let total = [0, 0, 0, 0];
let lead = -1;
/** Seconds until the next thing happens. While it runs, what was just laid stays to be seen. */
let wait = 0;
let resting = true;
let picked = new Set<Card>();
let hint = -1;
const pay = new Pay();
const save = () => keep('partners', { lang, level, hero, look, muted: sound.muted });

// ---- drawing ---------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId, slap = false): HTMLImageElement { const i = new Image(); i.src = FACES[h][+slap]; i.alt = ''; i.draggable = false; return i; }
const nameOf = (c: Card) => T.card(RANKS[rank(c)], suit(c));
function card(c: Card, button = false): HTMLElement {
  const e = cardFace(RANKS[rank(c)], suit(c), nameOf(c), (h) => FACES[h][0], button);
  e.classList.toggle('ten', isRed10(c));
  return e;
}
/** In the order they are read: by rank, and in 4 4 A the ace last. */
const sorted = (cards: readonly Card[]) => [...cards].sort((a, b) => a - b);
function fan(cards: readonly Card[]): HTMLElement { const f = el('div', 'fan'); f.append(...sorted(cards).map((c) => card(c))); return f; }
function called(cards: readonly Card[]): string {
  const c = read(cards)!;
  return c.blackTens ? T.blackTens : c.kind === 'bomb' && c.high > ACE + 1 ? T.topBomb : T.kinds[c.kind];
}

const scene = new Scene(look), quiet = matchMedia('(prefers-reduced-motion: reduce)');

/** What each seat last did in this round. While the round's last word is still to be seen, that is the round just won. */
function round(): (Said | null)[] {
  const log = game!.s.log;
  let from = log.length;
  if (!resting && log[from - 1]?.act === 'lead') from--;
  let a = from;
  while (a > 0 && log[a - 1].act !== 'lead') a--;
  const out: (Said | null)[] = [null, null, null, null];
  const early = log.slice(a, from).some((e) => e.act === 'play');
  for (const e of log.slice(a, from)) if (isPublic(e) && !(early && ['show', 'call', 'raise'].includes(e.act))) out[e.seat] = e;
  return out;
}
/** The last thing everybody saw. */
const latest = () => [...game!.s.log].reverse().find((e) => e.act !== 'lead' && isPublic(e));
const nameOfSeat = (p: number) => (p === ME ? T.you : T.name(who[p]));

/** The cards to beat, large in the middle, with whose they are. */
function drawPile(did: (Said | null)[]): void {
  const log = game!.s.log;
  const pile = $('pile');
  pile.className = '';
  const top = did.filter((e) => !!e?.cards).sort((a, b) => log.indexOf(b!) - log.indexOf(a!))[0];
  if (!top) { pile.replaceChildren(el('p', '', game!.s.phase === 'play' && resting ? T.leads(game!.s.ask === ME ? '' : T.name(who[game!.s.ask])) : '')); return; }
  const e = el('em');
  const won = !resting && log[log.length - 1].act === 'lead';
  const cut = top.act !== 'play';
  e.append(el('b', '', nameOfSeat(top.seat)), won ? T.takes(top.seat === ME) : cut ? T.does[top.act as keyof typeof T.does] : called(top.cards!));
  if (cut && !won) pile.classList.add('loud');
  if (top === latest() && !resting && !won) pile.classList.add('new');
  // They come out of the hand that holds them.
  const from = scene.home(top.seat), to = scene.middle();
  pile.style.setProperty('--x', `${Math.round(from.x - to.x)}px`);
  pile.style.setProperty('--y', `${Math.round(from.y - to.y)}px`);
  pile.style.setProperty('--turn', ['0deg', '14deg', '0deg', '-14deg'][top.seat]);
  const f = fan(top.cards!);
  f.classList.toggle('many', top.cards!.length > 6);
  pile.replaceChildren(f, e);
}
/** Beside each seat: a pass, a word, or the cards that somebody has beaten since. */
function drawDid(e: Said | null, inPile: boolean): HTMLElement {
  const box = el('div', 'did');
  if (!e || (inPile && e.cards)) return box;
  if (e === latest() && !resting) box.classList.add('new');
  if (e.cards) { box.append(fan(e.cards)); return box; }
  if (e.act !== 'no') box.classList.add('loud');
  box.append(el('em', '', e.act === 'no' ? T.pass : T.does[e.act as keyof typeof T.does]));
  return box;
}

/** The plate of a seat: its name, how many cards it has left, and whose side it is on. */
function badge(p: number): HTMLElement {
  const g = game!, s = g.s, f = p === ME ? 0.5 : foe(view(g, ME), p), n = s.hands[p].length, red = g.team(ME) === 1, name = nameOfSeat(p);
  const e = el('div', `who${s.ask === p && !s.end && resting ? ' now' : ''}${f === 1 ? ' foe' : f === 0 ? ' friend' : ''}`), count = el('span', `count${n && n <= 3 ? ' few' : ''}`, n ? '' : T.place(s.out.indexOf(p) + 1)), line = el('div');
  // Small screens show a card and the number instead of the words.
  if (n) { count.append(el('span', 'words', T.left(n)), el('span', 'num', String(n))); count.setAttribute('aria-label', T.left(n)); }
  line.append(count, p === ME ? el('span', `side${red ? ' tens' : ''}`, red ? T.red : T.plain) : el('span', 'side', f === 1 ? T.foe : f === 0 ? T.friend : T.unsure));
  e.append(el('b', name.length > 8 ? 'long' : '', name), line);
  return e;
}

function draw(): void {
  const g = game!;
  const s = g.s;
  const did = round();
  const last = did.filter((e) => !!e?.cards).sort((a, b) => s.log.indexOf(b!) - s.log.indexOf(a!))[0];
  for (const p of [1, 2, 3]) $(`s${p}`).replaceChildren(el('div', 'body'), badge(p), drawDid(did[p], did[p] === last));
  $('my').replaceChildren(badge(ME));
  $('times').hidden = s.times === 1;
  $('times').textContent = T.times(s.times);
  $('tens').replaceChildren(...view(g, ME).reds.map((p, i) => {
    const e = el('span');
    e.append(card(REDS[i]));
    if (p < 0) e.append('?'); else if (p === ME) e.append(T.you); else e.append(pic(who[p]));
    e.setAttribute('aria-label', `${nameOf(REDS[i])}: ${p < 0 ? T.unsure : nameOfSeat(p)}`);
    e.title = e.getAttribute('aria-label')!;
    return e;
  }));
  drawHand();
  drawActs();
  scene.show(who.map((h, p) => ({ hero: h, cards: s.hands[p].length })));
  drawPile(did);
}
function drawHand(): void {
  const g = game!;
  const focus = (document.activeElement as HTMLElement | null)?.dataset.c;
  // On my turn, what cannot be part of any answer steps back.
  const asked = g.s.ask === ME && g.s.phase === 'play' && resting && g.s.top;
  const useful = asked ? new Set(g.moves().flat().map(rank)) : null;
  const cards = sorted(g.s.hands[ME]).reverse();
  const buttons = cards.map((c, i) => {
    const b = card(c, true);
    b.dataset.c = String(c);
    b.style.setProperty('--i', String(i));
    b.classList.toggle('up', picked.has(c));
    b.classList.toggle('same', i > 0 && rank(cards[i - 1]) === rank(c));
    b.classList.toggle('dim', !!useful && !useful.has(rank(c)));
    b.setAttribute('aria-pressed', String(picked.has(c)));
    // A press is dealt with below, so that a finger can sweep over several. This is for the keyboard.
    b.onclick = (e) => { if (!e.detail) pick(c, !picked.has(c)); };
    if (focus === String(c)) queueMicrotask(() => b.focus());
    return b;
  });
  // Upright phones show the halves as two rows, everybody else as one.
  const half = cards.length > 7 ? Math.ceil(cards.length / 2) : cards.length;
  $('hand').replaceChildren(...[buttons.slice(0, half), buttons.slice(half)].filter((h) => h.length).map((h) => { const d = el('div'); d.append(...h); return d; }));
}
function pick(c: Card, on: boolean): void {
  if (picked.has(c) === on) return;
  sound.play('pick');
  if (on) picked.add(c); else picked.delete(c);
  hint = -1;
  const b = $('hand').querySelector(`[data-c="${c}"]`)!;
  b.classList.toggle('up', on);
  b.setAttribute('aria-pressed', String(on));
  drawActs();
}
/** While a sweep over the hand goes on: whether it picks cards or puts them back. */
let sweep: boolean | null = null;
const cardAt = (e: PointerEvent) => { const b = (document.elementFromPoint(e.clientX, e.clientY)?.closest('#hand .card') as HTMLElement | null); return b ? Number(b.dataset.c) : -1; };
$('hand').addEventListener('pointerdown', (e) => { const c = cardAt(e); if (c < 0 || e.button) return; $('hand').classList.remove('dealt'); sweep = !picked.has(c); pick(c, sweep); });
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
document.body.addEventListener('pointermove', (e) => { if (sweep === null) return; const c = cardAt(e); if (c >= 0) pick(c, sweep); });
for (const end of ['pointerup', 'pointercancel']) document.body.addEventListener(end, () => { sweep = null; });
// Chrome gives no click for a tap that follows closely on a drag, so Play would miss right after a sweep. The finger lifting counts instead.
$('acts').addEventListener('touchend', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  const t = e.changedTouches[0];
  if (!b || b.disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
  e.preventDefault();
  b.click();
}, { passive: false });
function button(text: string, go: () => void, cls = '', off = false): HTMLButtonElement { const b = el('button', cls, text) as HTMLButtonElement; b.disabled = off; b.onclick = go; return b; }
/** With a gamepad every button says which of its buttons does the same. */
function capped(b: HTMLButtonElement, cap: PadCap | 'yes' | 'no'): HTMLButtonElement { if (pad.active) b.append(el('kbd', '', pad.cap(cap))); return b; }
function drawActs(): void {
  const g = game!;
  const s = g.s;
  const acts = $('acts');
  acts.replaceChildren();
  $('say').textContent = '';
  if (s.end) return;
  if (s.ask !== ME || !resting) { if (s.phase === 'play' && resting) $('say').textContent = T.waiting(T.name(who[s.ask])); return; }
  const me = (a: Act) => { if (g.act(ME, a)) after(); };
  if (s.phase === 'play') {
    const cards = [...picked];
    const ok = g.fits(cards);
    const can = g.moves().length > 0;
    $('say').textContent = (!can ? T.nothing : cards.length && !read(cards) && cards.length > 1 ? T.wrong : cards.length && read(cards) && !ok ? T.small : s.top ? T.yourTurn : T.yourLead);
    if (s.top) acts.append(capped(button(T.pass, pass, can ? '' : 'go'), 'no'));
    acts.append(capped(button(T.hint, suggest, '', !can), 'west'), capped(button(T.play, play, 'go', !ok), 'north'));
    return;
  }
  const r = s.top ? RANKS[rank(s.top.cards[0])] : '';
  const ask = s.phase as 'show' | 'raise' | 'yield' | 'fork' | 'hook';
  const calling = ask === 'show' && !g.canShow(ME);
  $('say').textContent = calling ? T.asks.call : ask === 'show' ? (g.solo ? T.asks.showTwo : T.asks.show) : ask === 'fork' || ask === 'hook' ? T.asks[ask](r) : T.asks[ask];
  acts.append(
    button(T.doesNot, () => me({ do: 'no' })),
    button(T.does[calling ? 'call' : ask], () => me(calling ? { do: 'call', cards: g.bombs(ME).sort((a, b) => a.length - b.length || rank(a[0]) - rank(b[0]))[0] } : { do: ask } as Act), 'go'),
  );
}
const mine = () => !!game && resting && !game.s.end && game.s.ask === ME && !$('game').hidden && $('rules').hidden && $('look').hidden;
function play(): void { if (mine() && game!.s.phase === 'play' && game!.act(ME, { do: 'play', cards: [...picked] })) after(); }
function pass(): void { if (mine() && game!.s.phase === 'play' && game!.act(ME, { do: 'no' })) after(); }
function suggest(): void {
  if (!mine() || game!.s.phase !== 'play') return;
  const all = hints(view(game!, ME));
  if (!all.length) return;
  hint = (hint + 1) % all.length;
  picked = new Set(all[hint]);
  sound.play('pick');
  drawHand();
  drawActs();
}

// ---- the pace --------------------------------------------------------------------------------------
/** Something has just happened: show it, let it be heard, and give everybody a moment. */
function after(): void {
  const s = game!.s;
  let e = s.log[s.log.length - 1];
  if (e.act === 'lead') e = s.log[s.log.length - 2];
  // A quiet no takes no time, which could tell.
  if (!isPublic(e)) { resting = true; draw(); return; }
  picked = new Set([...picked].filter((c) => s.hands[ME].includes(c)));
  hint = -1;
  const kind = e.cards && read(e.cards)?.kind;
  sound.play(e.act === 'no' ? 'pass' : e.act === 'play' ? (kind === 'reds' ? 'reds' : kind === 'bomb' || kind === 'four' ? 'bomb' : 'lay') : e.act === 'fork' || e.act === 'hook' ? 'cut' : 'show');
  wait = s.end ? 1.6 : e.act === 'no' ? PACE * 0.7 : e.act === 'play' ? PACE : PACE * 1.7;
  resting = false;
  draw();
  const move: Move = e.act === 'no' ? 'pass' : e.act === 'play' && (kind === 'single' || kind === 'pair' || kind === 'run' || kind === 'runs') ? 'lay' : 'slam';
  if (!quiet.matches) scene.move(e.seat, move);
}
function step(): void {
  const g = game!;
  // Those who keep quiet do so at once, so that a pause never tells that somebody could have.
  for (let n = 0; n < 12 && !g.s.end && g.s.ask !== ME; n++) {
    const p = g.s.ask;
    g.act(p, decide(view(g, p), SKILLS[level], (g.s.seed ^ (g.s.log.length * 7919 + p)) | 0));
    const log = g.s.log;
    if (!isPublic(log[log.length - 1].act === 'lead' ? log[log.length - 2] : log[log.length - 1])) continue;
    after();
    return;
  }
  resting = true;
  if (g.s.ask === ME && !g.s.end) sound.play('turn');
  draw();
}
const tick = (dt: number): void => {
  if (game && !$('game').hidden && $('look').hidden) scene.tick(dt);
  if (!game || $('game').hidden || !$('look').hidden || !$('rules').hidden || !$('done').hidden) return;
  if (resting && !game.s.end && game.s.ask === ME) return;
  wait -= dt;
  if (wait > 0) return;
  if (game.s.end) { finish(); return; }
  if (!resting) { resting = true; draw(); if (game.s.ask !== ME) { wait = 0.25; return; } }
  step();
};

// ---- a gamepad --------------------------------------------------------------------------------------
/** Whether the buttons in the bar are being chosen from, and where in the hand one was last. */
let bar = false, stood = 0;
const pad = new Pad({}, () => false, () => {
  if (pad.active) sound.wake();
  document.body.classList.toggle('gamepad', pad.active);
  bar &&= pad.active;
  pad.caps();
  $('how').textContent = pad.fill(T.pad);
  if (game) draw();
});
const asked = () => mine() && game!.s.phase !== 'play';
const menu = new Menu(pad, () => ['rules', 'look', 'done', 'title'].map($).find((p) => !p.hidden) ?? (bar ? $('bar') : asked() ? $('acts') : null), () => { if (shut()) return; if (bar) bar = false; else if (asked()) $('acts').querySelector('button')!.click(); });
const nudges = new Nudges(pad);
function command(dt: number): void {
  pad.read();
  if (!pad.active) return;
  if (pad.pressed('view')) $('b-mute').click();
  if (pad.pressed('menu')) {
    if (shut()) return;
    if (!$('done').hidden) $('again').click(); else if (!$('title').hidden) begin(); else { bar = !bar; (document.activeElement as HTMLElement | null)?.blur(); }
    return;
  }
  if (bar || !mine() || asked()) return menu.read(dt);
  menu.read(dt);
  const cards = [...$('hand').querySelectorAll<HTMLElement>('.card')], at = cards.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return cards[Math.min(stood, cards.length - 1)].focus();
  stood = at;
  const way = nudges.read(dt), c = Number(cards[at].dataset.c);
  if (way?.[0]) cards[(at + way[0] + cards.length) % cards.length].focus(); else if (way) pick(c, way[1] < 0);
  if (pad.pressed(pad.yes)) pick(c, !picked.has(c)); else if (pad.pressed(pad.no)) pass(); else if (pad.pressed('west')) suggest(); else if (pad.pressed('north')) play();
}
const loop = new Loop((dt) => { command(dt); tick(dt); });

// ---- pages ----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void { bar = false; for (const p of ['title', 'game', 'done', 'rules', 'look']) $(p).hidden = p !== id; }
function deal(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  save();
  game = Game.deal(seed, lead);
  picked.clear();
  hint = -1;
  resting = true;
  scene.still();
  wait = 0.9;
  stood = 0;
  sound.play('deal');
  $('hand').classList.add('dealt');
  setTimeout(() => $('hand').classList.remove('dealt'), 750);
  show('game');
  draw();
  if (game.s.ask === ME) step();
}
function begin(): void {
  total = [0, 0, 0, 0];
  lead = -1;
  const others = CAST.filter((h) => h !== hero);
  who = [hero];
  while (who.length < 4) who.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
  deal();
}
function finish(): void {
  const g = game!;
  const end = g.s.end!;
  const won = end.won.includes(ME);
  const alone = g.solo && g.team(ME) === 1;
  end.points.forEach((n, p) => (total[p] += n));
  lead = end.gave ? g.s.first : g.s.out[0];
  $('result').textContent = won ? (alone ? T.wonAlone : T.won) : alone ? T.lostAlone : T.lost;
  $('why').textContent = end.gave ? T.gave : T.why(end.left, g.s.times);
  pay.begin(EFFORTS[level]);
  // Giving up at once is not a hand played.
  pay.made(end.gave ? 1 : value.made);
  pay.prize(value.prize(g, ME));
  pay.show($('why'), lang);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`.replace('-', '−'));
  $('ends').replaceChildren(...[0, 1, 2, 3].sort((a, b) => g.team(b) - g.team(a) || a - b).map((p) => {
    const e = el('div', `end${end.won.includes(p) ? ' win' : ''}`);
    const n = el('b', '', p === ME ? T.you : T.name(who[p]));
    n.append(el('small', '', g.team(p) ? T.red : T.plain));
    const place = g.s.out.indexOf(p);
    const cards = g.s.hands[p].length ? fan(g.s.hands[p]) : el('span', '', place >= 0 ? T.place(place + 1) : '');
    const points = el('i', '', sign(end.points[p]));
    points.prepend(el('small', '', `${T.hand} `));
    const sum = el('i', '', sign(total[p]));
    sum.prepend(el('small', '', `${T.total} `));
    e.append(pic(who[p]), n, cards, points, sum);
    return e;
  }));
  sound.play(won ? 'won' : 'lost');
  $('done').hidden = false;
  $('again').focus({ preventScroll: true });
  $('done').scrollTop = 0;
}
const parse = (t: string) => t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1) as (typeof RANKS)[number]) * 4 + 'hdsc'.indexOf(x.slice(-1)));
function talk(): void {
  T = WORDS[lang];
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!page.dataset.hall;
  $('lang').textContent = TONGUES[next];
  $('lang').lang = next;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('how').textContent = pad.fill(T.pad);
  $('b-mute').lastElementChild!.textContent = sound.muted ? T.unmute : T.mute;
  $('b-mute').classList.toggle('off', sound.muted);
  $('levels').setAttribute('aria-label', T.level);
  $('levels').replaceChildren(...T.levels.map((t, i) => { const b = button(t, () => { level = i; talk(); }, 'plain'); b.setAttribute('aria-pressed', String(i === level)); return b; }));
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; for (const x of $('heroes').children) x.setAttribute('aria-pressed', String(x === b)); }; return b; }));
  $('list').replaceChildren(...T.tableRules.map((r) => {
    const a = el('article');
    a.append(el('h3', '', r.head), el('p', '', r.text));
    if (r.cards) { const d = el('div'); d.append(...r.cards.map((c) => fan(parse(c)))); a.append(d); }
    return a;
  }));
  looks.fill(T);
  $('show').replaceChildren(card(REDS[0]), card(REDS[1]));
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
$('start').onclick = begin;
$('again').onclick = () => deal();
$('home').onclick = $('b-quit').onclick = () => { game = null; show('title'); };
$('read').onclick = $('b-rules').onclick = rules;
$('close').onclick = () => { $('rules').hidden = true; };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
$('b-mute').onclick = () => { sound.muted = !sound.muted; save(); talk(); if (game) draw(); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'Escape') { shut(); return; }
  if (!mine()) return;
  const cards = [...$('hand').querySelectorAll<HTMLElement>('.card')];
  const at = cards.indexOf(document.activeElement as HTMLElement);
  const moves: Record<string, () => void> = {
    ArrowLeft: () => cards[at < 0 ? cards.length - 1 : (at + cards.length - 1) % cards.length].focus(), ArrowRight: () => cards[(at + 1) % cards.length].focus(),
    ArrowUp: () => cards[at]?.click(), ArrowDown: () => cards[at]?.click(), KeyH: suggest, KeyP: pass,
    Enter: () => { if (picked.size) play(); else (document.activeElement as HTMLElement | null)?.click(); },
  };
  if (moves[e.code] && game!.s.phase === 'play') { e.preventDefault(); moves[e.code](); }
});
talk();
dress({});
show('title');
loop.start();
// For the tests and the film.
Object.assign(window, { partners: { scene, look, dress, deal, get game() { return game; }, get resting() { return resting; }, set(g: Game, names: HeroId[]) { game = g; who = names; resting = true; scene.still(); wait = 0.1; picked.clear(); show('game'); draw(); if (g.s.ask === ME) step(); }, Game,
  film: () => loop.stop(), frame: tick, choose(cards: Card[]) { picked = new Set(cards); drawHand(); drawActs(); }, act(p: number, a: Act) { if (game!.act(p, a)) after(); } } });
