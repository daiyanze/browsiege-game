// The page around the game: the table with its four rivers, my hand, the pace of the computer players, and the count after every hand.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:mahjong';
import '../../../shared/content/saving';
import FACES from 'virtual:faces';
import { layCarpet } from '../../../shared/content/carpet';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { tappable } from '../../../shared/content/hand';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { Seats } from '../../../shared/content/seats';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { LookPage, lookOf, type Style } from '../../../shared/content/table';
import { scored } from '../../../shared/content/scores';
import { Loop, Menu, Nudges, keep, kept, type PadCap } from '../../../shared/engine';
import { Board } from './board';
import { SKILLS, hint } from './bots';
import * as value from './coins';
import { drawFaces, tile } from './face';
import { fanName } from './fans';
import { FANS, type Fan } from './gb';
import { LOTS, type Lot } from './sc';
import { MENU, lines } from './guide';
import { Game, HOUSE, RULES_OF, kindsOf, sight, type Act, type Meld, type News, type Rule, type State, type Win } from './rules';
import { music } from './music';
import { sound } from './sound';
import { Party, type Deal, type Turns } from '../../../shared/online';
import { online, type Opts, type Sight, type Table } from './online';
import { kindOf, parse, suitOf, tilesOf, type Kind, type Tile } from './tiles';
import { TONGUES, WORDS, type Call, type Lang } from './words';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0, SEATS = [0, 1, 2, 3];
/** Seconds that everything stays to be seen before the next thing happens. */
const TIME: Partial<Record<News['do'], number>> = { deal: 1, swap: 1.1, void: 0.7, draw: 0.3, drop: 0.45, flower: 0.12, chow: 0.8, pung: 0.8, kong: 0.9, win: 1.7, wall: 1.4 };
/** How long a call stands over the table, and how much faster the others play on when I have won. */
const SHOUT = 1.1, HURRY = 0.4;
/** What a suit is called on the small sign of who does without it. */
const SUITS = ['萬', '●', 'Ⅲ'];

const last = kept('mahjong'), page = document.documentElement, LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
let level = SKILLS[last.level as number] ? (last.level as number) : 1;
let rule: Rule = RULES_OF.includes(last.rule as Rule) ? (last.rule as Rule) : 'gb';
let length = HOUSE.lengths.includes(last.length as number) ? (last.length as number) : HOUSE.lengths[0];
let swaps = last.swaps !== false;
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
const look = lookOf(last.look);
sound.muted = last.muted === true;
layCarpet();
let T = WORDS[lang];
let game: Game | null = null, who: HeroId[] = [];
/** A game that was left before its end. */
let saved = (last.saved ?? null) as { s: State; who: HeroId[]; level: number } | null;
/** Seconds until the next thing happens, and how much of what happened has been shown. */
let wait = 0, told = 0;
let picked = new Set<Tile>();
/** What the hint or a wrong tile has to say, until something changes, and the button that the hint means. */
let word = '', meant = '';
/** Which of several rows to take is being asked. */
let rows = false;
/** The tile that was thrown last, and tiles that have just come into my hand. */
let thrown: Tile = -1, fresh: Tile[] = [];
let shouts: { p: number; text: string; loud: boolean; t: number }[] = [];
const save = () => keep('mahjong', { lang, level, rule, length, swaps, hero, look, muted: sound.muted, saved });
const pay = new Pay();
/** Friends at this table, when a lobby is around the page, and the game with them. Only the one who gave it out knows all tiles. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: leave, lang: () => lang });
let turns: Turns<Table, Act, Sight> | null = null;
/** Something was done and has not come back yet, so it must not be done again. */
let sent = false;
/** Remembers where the game stands, and pays for the hands so far. */
function mark(): void { if (game) pay.made(value.made(game)); if (turns) return; saved = game && game.s.phase !== 'over' ? { s: game.s, who, level } : null; save(); }

// ---- drawing ---------------------------------------------------------------------------------------
function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function pic(h: HeroId, hit = false): HTMLImageElement { const i = new Image(); i.src = FACES[h][+hit]; i.alt = ''; i.draggable = false; return i; }
const face = (c: Tile, button = false) => tile(c, c < 0 ? '' : T.tile(kindOf(c)), button);
/** A tile of a kind, where it does not matter which. */
const kind = (k: Kind) => face(k < 34 ? k * 4 : k + 102);
const nameOf = (p: number) => (p === ME ? T.you : turns?.names.get(p) ?? T.name(who[p]));
const scene = new Seats(look), board = new Board(scene), quiet = matchMedia('(prefers-reduced-motion: reduce)');
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const shut = (g = game!) => g.s.phase !== 'scored' && g.s.phase !== 'over';
/** Only makes an element's inside anew when something in it has changed. A finger on a tile goes on being heard, and phones have less to do. */
const keys = new WeakMap<HTMLElement, string>();
function fill(e: HTMLElement, key: string, make: () => Node[]): void { if (keys.get(e) === key) return; keys.set(e, key); e.replaceChildren(...make()); }

/** My tiles from left to right: by suit, the suit I do without last, and the one just drawn apart. */
function mineSorted(): Tile[] {
  const s = game!.s, apart = s.phase === 'turn' && s.turn === ME ? s.drawn : -1, off = (c: Tile) => +(suitOf(kindOf(c)) === s.without[ME]) * 1000 + (c === apart ? 2000 : 0) + c;
  return [...s.hands[ME]].sort((a, b) => off(a) - off(b));
}
const order = (t: readonly Tile[]) => [...t].sort((a, b) => a - b);
function melds(l: readonly Meld[]): HTMLElement[] {
  return l.map((m) => {
    const e = el('span', `meld ${m.t}`);
    // Of a hidden kong two are seen, by whoever may see them.
    e.append(...order(m.tiles).map((c, i) => face(m.hidden && shut() && (i === 0 || i === 3) ? -1 : c)));
    if (m.k >= 0) e.setAttribute('aria-label', `${T.calls[m.t]}: ${T.tile(m.k)}`);
    return e;
  });
}
function plate(p: number): HTMLElement {
  const g = game!, s = g.s, win = s.wins.find((w) => w.p === p), e = el('div', `who${g.turns().includes(p) && s.phase === 'turn' ? ' now' : ''}${win ? ' won' : ''}`), line = el('div', 'nums'), name = nameOf(p);
  const wind = g.windOf(p), sum = s.total[p] + (shut() ? s.now[p] : 0), chip = (cls: string, text: string, full: string) => { const c = el('span', `chip ${cls}`, text); c.title = full; c.setAttribute('aria-label', full); line.append(c); };
  if (s.rule === 'gb') chip(wind ? 'wind' : 'wind deal', T.winds[wind], wind ? T.windsFull[wind] : `${T.windsFull[0]}, ${T.dealerFull}`); else if (!wind) chip('deal', T.dealer, T.dealerFull);
  if (s.without[p] >= 0) chip(`off s${s.without[p]}`, SUITS[s.without[p]], T.without(T.suits[s.without[p]]));
  if (s.flowers[p].length) chip('bloom', `✿${s.flowers[p].length}`, `${T.flower} ${s.flowers[p].length}`);
  const n = el('span', 'sum', String(sum).replace('-', '−'));
  n.setAttribute('aria-label', `${T.total} ${sum}`);
  line.append(n);
  e.append(el('b', name.length > 11 ? 'long vast' : name.length > 8 ? 'long' : '', name), line);
  return e;
}
const plateKey = (p: number) => { const g = game!, s = g.s; return [lang, nameOf(p), s.turn === p && s.phase, g.out(p), s.dealer, s.rule, s.without[p], s.flowers[p].length, s.total[p], s.now[p], shut()].join(); };
function drawTable(): void {
  const s = game!.s, shown = (m: Meld) => order(m.tiles).map((c, i) => (m.hidden && shut() && (i === 0 || i === 3) ? -1 : c));
  board.show({ lang, wall: s.wall.length, last: thrown, places: SEATS.map((p) => ({ river: s.rivers[p], open: !shut(), hand: p === ME ? [] : order(shut() ? s.hands[p].map(() => -1) : s.hands[p]), melds: p === ME ? [] : s.melds[p].map((m) => ({ t: m.t, tiles: shown(m) })) })) });
  for (const p of SEATS) {
    const spot = $(`spot${p}`), names = (l: readonly Tile[]) => l.filter((c) => c >= 0).map((c) => T.tile(kindOf(c))).join(', ');
    // The tiles are a picture. This is what it says to those who cannot see it.
    spot.setAttribute('aria-label', [nameOf(p), names(s.rivers[p]), ...(p === ME ? [] : s.melds[p].map((m) => `${T.calls[m.t]} ${names(shown(m))}`))].filter(Boolean).join('. '));
    fill(spot, shouts.filter((x) => x.p === p).map((x) => x.text + x.t).join(), () => shouts.filter((x) => x.p === p).slice(-1).map((x) => el('em', x.loud ? 'loud' : '', x.text)));
    if (p !== ME) { $(`s${p}`).firstElementChild ?? $(`s${p}`).append(el('div', 'body'), el('div')); const seat = $(`s${p}`), key = plateKey(p); if (keys.get(seat) !== key) { keys.set(seat, key); seat.lastElementChild!.replaceWith(plate(p)); } }
  }
  for (const id of ['my', 'mine']) fill($(id), plateKey(ME), () => [plate(ME)]);
  fill($('laid'), [lang, shut(), s.melds[ME].map((m) => [m.t, m.k, m.tiles])].join(), () => melds(s.melds[ME]));
  $('laid').dataset.n = String(s.melds[ME].length);
  $('core').dataset.turn = String(s.phase === 'turn' ? s.turn : s.last?.p ?? -1);
  fill($('left'), [lang, s.wall.length].join(), () => [el('b', '', String(s.wall.length)), el('span', '', T.left)]);
}

/** Whether something is asked of me. */
const mine = () => !!game && !sent && !$('game').hidden && $('done').hidden && $('rules').hidden && $('look').hidden && game.turns().includes(ME);
const choosing = () => mine() && (game!.s.phase === 'turn' || game!.s.phase === 'swap');
function drawHand(): void {
  const s = game!.s, focus = (document.activeElement as HTMLElement | null)?.dataset.c, tiles = mineSorted(), may = choosing() && s.phase === 'turn' ? new Set(game!.may(ME).drops) : null, apart = s.phase === 'turn' && s.turn === ME ? s.drawn : -1;
  // The same tiles stay the same elements: a finger that is on one goes on being heard, and the focus stays.
  fill($('hand'), [lang, s.melds[ME].length === 2, tiles].join(), () => {
    const buttons = tiles.map((c, i) => {
      const b = face(c, true);
      b.dataset.c = String(c);
      b.style.setProperty('--i', String(i));
      // A finger or the mouse is dealt with below. This is for the keyboard and for screen readers.
      b.onclick = (e) => { if (!e.detail) press(c); };
      if (focus === String(c)) queueMicrotask(() => b.focus());
      return b;
    });
    // Upright phones show the halves as two rows, everybody else as one.
    const half = tiles.length > 7 || s.melds[ME].length === 2 ? Math.ceil(tiles.length / 2) : tiles.length;
    return [buttons.slice(0, half), buttons.slice(half)].filter((h) => h.length).map((h) => { const d = el('div'); d.append(...h); return d; });
  });
  for (const b of $('hand').querySelectorAll<HTMLElement>('.card')) {
    const c = Number(b.dataset.c), dark = !!may && !may.has(c);
    b.classList.toggle('up', picked.has(c));
    b.classList.toggle('dim', dark || (s.phase !== 'turn' && s.given[ME]?.includes(c) === true && s.phase === 'swap'));
    b.classList.toggle('drawn', c === apart);
    b.classList.toggle('got', fresh.includes(c));
    b.setAttribute('aria-pressed', String(picked.has(c)));
    if (dark) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  }
}

// ---- picking ---------------------------------------------------------------------------------------
/** Picks a tile up. For a swap there may be several of one suit, else only one, and only one that may be thrown. */
function pick(c: Tile): boolean {
  if (!choosing() || picked.has(c)) return false;
  const swap = game!.s.phase === 'swap';
  if (!swap && !game!.may(ME).drops.includes(c)) {
    word = T.cannot;
    $('hand').querySelector(`[data-c="${c}"]`)?.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 180);
    drawActs();
    return false;
  }
  if (!swap || [...picked].some((x) => suitOf(kindOf(x)) !== suitOf(kindOf(c)))) picked.clear();
  if (picked.size >= HOUSE.sc.swap) return false;
  picked.add(c);
  changed();
  return true;
}
function changed(): void { word = meant = ''; sound.play('pick'); drawHand(); drawActs(); }
/** A second press puts a tile back during a swap, and throws it otherwise. */
function press(c: Tile): void { if (!choosing()) return; if (!picked.has(c)) pick(c); else if (game!.s.phase === 'swap') { picked.delete(c); changed(); } else go(); }
/** The tile a finger went down on, whether it was up already, and whether the finger has been on others since. */
let down: { c: Tile; was: boolean; moved: boolean } | null = null;
const tileAt = (e: PointerEvent) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#hand .card') as HTMLElement | null; return b ? Number(b.dataset.c) : -1; };
$('hand').addEventListener('pointerdown', (e) => { const c = tileAt(e); if (c < 0 || e.button || !choosing()) return; $('hand').classList.remove('dealt'); down = { c, was: picked.has(c), moved: false }; if (!down.was) pick(c); });
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
document.body.addEventListener('pointermove', (e) => { if (!down) return; const c = tileAt(e); if (c < 0 || c === down.c) return; down.moved = true; if (game?.s.phase === 'swap' ? !picked.size || [...picked].some((x) => suitOf(kindOf(x)) === suitOf(kindOf(c))) : game?.may(ME).drops.includes(c)) pick(c); });
document.body.addEventListener('pointerup', () => { const p = down; down = null; if (p?.was && !p.moved && picked.has(p.c)) press(p.c); });
document.body.addEventListener('pointercancel', () => { down = null; });
tappable($('acts'));

// ---- what can be done ------------------------------------------------------------------------------
interface Choice { id: string; text: string; tiles?: Kind[]; act(): void; go?: boolean; off?: boolean; cap?: PadCap }
function choices(): Choice[] {
  const s = game!.s, on = mine(), help: Choice = { id: 'hint', text: T.hint, act: suggest, off: !on, cap: 'west' };
  if (s.phase === 'swap') return [help, { id: 'go', text: T.swap, act: go, go: true, off: !on || picked.size !== HOUSE.sc.swap, cap: 'north' }];
  if (s.phase === 'void' && on) return T.suits.map((n, i) => ({ id: `void${i}`, text: lang === 'zh' ? T.without(n) : n, tiles: [i * 9 + 4], act: () => act({ do: 'void', suit: i }) }));
  const may = on ? game!.may(ME) : null, call = (c: Call, a: Act, tiles?: Kind[]): Choice => ({ id: c + (tiles ?? ''), text: T.calls[c], tiles, act: () => act(a), go: c === 'win' });
  if (may && s.phase === 'claim') {
    const taken = kindOf(s.last!.c), chow = (k: Kind) => call('chow', { do: 'chow', k }, [k, k + 1, k + 2].filter((x) => x !== taken));
    if (rows) return [{ id: 'back', text: T.back, act: () => { rows = false; drawActs(true); } }, ...may.chows.map(chow)];
    return [...(may.win ? [] : [help]), { id: 'pass', text: T.pass, act: () => act({ do: 'pass' }), cap: 'east' as const },
      ...(may.chows.length > 1 ? [{ id: 'chow', text: T.calls.chow, act: () => { rows = true; drawActs(true); } }] : may.chows.map((k) => ({ ...chow(k), id: 'chow', tiles: undefined }))),
      ...(may.pung ? [call('pung', { do: 'pung' })] : []), ...may.kongs.map((k) => ({ ...call('kong', { do: 'kong', k }), id: `kong${k}` })), ...(may.win ? [call('win', { do: 'win' })] : [])];
  }
  return [help, ...(may?.kongs ?? []).map((k) => ({ ...call('kong', { do: 'kong', k }, [k]), id: `kong${k}` })), ...(may?.win ? [call('win', { do: 'win' })] : []), { id: 'go', text: T.drop, act: go, go: !may?.win, off: !on || picked.size !== 1, cap: 'north' }];
}
let now: Choice[] = [];
/** What a hand waits for, kept until the hand is another one. */
let waits: { key: string; list: { k: Kind; points: number }[] } = { key: '', list: [] };
function ready(hand: Tile[]): { k: Kind; points: number }[] {
  const s = game!.s, key = [s.hand, hand, s.melds[ME].length, s.without].join();
  if (waits.key !== key) waits = { key, list: hand.length % 3 === 1 ? game!.ready(ME, hand) : [] };
  return waits.list;
}
/** How many of a kind I cannot see, so that they may still come. */
function hiding(k: Kind): number { const s = game!.s; return 4 - [...s.hands[ME], ...s.rivers.flat(), ...s.melds.flat().flatMap((m) => m.tiles), ...s.wins.map((w) => w.tile)].filter((c) => kindOf(c) === k).length; }
/** What is asked of me. */
function ask(): string {
  const s = game!.s, on = game!.turns().includes(ME);
  if (s.phase === 'swap') return !on ? T.waitSwap : picked.size < HOUSE.sc.swap ? `${T.pickSwap(HOUSE.sc.swap)}${lang === 'zh' ? '，' : '. '}${T.swapWay(nameOf(s.way))}` : T.swapWay(nameOf(s.way));
  if (s.phase === 'void') return !on ? T.waitVoid : fresh.length ? `${T.got}${lang === 'zh' ? '。' : '. '}${T.pickVoid}` : T.pickVoid;
  if (s.phase === 'turn' && on) return s.hands[ME].some((c) => suitOf(kindOf(c)) === s.without[ME]) ? T.clear(T.suits[s.without[ME]]) : T.yourTurn;
  if (s.phase === 'claim' && on) return (s.last!.rob ? T.rob : T.take)(nameOf(s.last!.p), T.tile(kindOf(s.last!.c)));
  if (game!.out(ME)) return T.out;
  return s.phase === 'turn' ? T.waiting(nameOf(s.turn)) : '';
}
function drawSay(): void {
  const s = game!.s, on = mine(), hand = s.hands[ME].filter((c) => !picked.has(c)), one = on && s.phase === 'turn' && picked.size === 1;
  // While nothing is asked, what I wait for is worth more than whose turn it is.
  const list = shut() && !game!.out(ME) && s.phase !== 'swap' && s.phase !== 'void' && (one || (!on && s.hands[ME].length % 3 === 1)) ? ready(hand) : [];
  const text = word || (list.length ? (one ? T.would : T.ready) : shut() ? ask() : '');
  fill($('say'), [lang, text, list.map((x) => [x.k, x.points, hiding(x.k)])].join(), () => {
    if (!list.length) return [document.createTextNode(text)];
    const row = el('span', 'waits');
    for (const x of list.slice(0, 9)) { const e = el('span', `wait${x.points && hiding(x.k) > 0 ? '' : ' none'}`); e.append(kind(x.k), el('small', '', x.points ? String(x.points) : '–')); e.setAttribute('aria-label', `${T.tile(x.k)}, ${T.points(x.points, s.rule === 'gb')}`); row.append(e); }
    if (list.length > 9) row.append(el('small', '', '…'));
    return [el('span', 'lead', text), row, ...(s.rule === 'gb' && list.some((x) => !x.points) ? [el('span', 'few', T.few(HOUSE.gb.least))] : [])];
  });
}
/** `anew` puts the focus on the first button, where one had it before. */
function drawActs(anew = false): void {
  const had = (document.activeElement as HTMLElement | null)?.closest('#acts');
  now = choices();
  // The buttons stay the same elements, so that a press is not lost while others move.
  fill($('acts'), [lang, pad.active && io.button('west') + io.button('north'), now.map((c) => [c.id, c.text])].join(), () => now.map((c, i) => {
    const b = el('button', '', c.text);
    b.dataset.id = c.id;
    if (c.tiles) { const t = el('span', 'some'); t.append(...c.tiles.map(kind)); b.append(t); }
    b.onclick = () => { if (mine()) now[i]?.act(); };
    if (pad.active && c.cap) b.append(el('kbd', '', io.button(c.cap)));
    return b;
  }));
  now.forEach((c, i) => { const b = $('acts').children[i] as HTMLButtonElement; b.disabled = !!c.off; b.classList.toggle('go', !!c.go); b.classList.toggle('meant', !!meant && c.id.startsWith(meant)); });
  $('acts').dataset.n = String(now.length);
  if ((anew && had) || (anew && pad.active)) stand();
  drawSay();
}
/** Puts the focus on the button that is most likely wanted. */
function stand(): void { ($('acts').querySelector<HTMLElement>('.meant') ?? $('acts').querySelector<HTMLElement>('[data-id^=win]') ?? $('acts').querySelector<HTMLElement>('[data-id=pass],[data-id=back],[data-id^=void]'))?.focus(); }
function draw(): void {
  const s = game!.s;
  fill($('round'), [lang, s.hand, s.length].join(), () => [document.createTextNode(T.round(s.hand + 1, s.length))]);
  fill($('wind'), [lang, s.rule, game!.round].join(), () => [document.createTextNode(s.rule === 'gb' ? T.roundWind(T.windsFull[game!.round]) : T.kinds.sc)]);
  drawTable();
  drawHand();
  drawActs();
  scene.show(who.map((h, p) => ({ hero: h, cards: s.hands[p].length, bare: true })));
}

// ---- the pace --------------------------------------------------------------------------------------
function act(a: Act): void {
  if (!mine()) return;
  if (turns) { turns.act(a); sent = true; rows = false; drawHand(); drawActs(); return; }
  if (game!.act(ME, a)) happened();
}
function go(): void {
  if (!choosing()) return;
  if (game!.s.phase === 'swap') { if (picked.size === HOUSE.sc.swap) act({ do: 'swap', tiles: [...picked] }); } else if (picked.size === 1) act({ do: 'drop', tile: [...picked][0] });
}
function suggest(): void {
  if (!mine()) return;
  const a = hint(sight(game!, ME));
  picked.clear();
  rows = false;
  if (a.do === 'swap') picked = new Set(a.tiles);
  if (a.do === 'drop') picked.add(a.tile);
  changed();
  if (a.do === 'drop') word = T.hintDrop(T.tile(kindOf(a.tile)));
  else if (a.do === 'void') { word = T.without(T.suits[a.suit]); meant = `void${a.suit}`; }
  else if (a.do !== 'swap') { word = T.hintDo[a.do]; meant = a.do === 'kong' ? `kong${a.k}` : a.do; if (a.do === 'chow' && game!.may(ME).chows.length > 1) { rows = true; meant = `chow${[a.k, a.k + 1, a.k + 2].filter((x) => x !== kindOf(game!.s.last!.c))}`; } }
  drawActs(a.do !== 'drop' && a.do !== 'swap');
}
/** Shows and sounds what is new, and says how long it takes. */
function happened(late = false): void {
  const s = game!.s, n = s.told > told ? s.news.slice(told - s.told) : [];
  told = s.told;
  picked.clear(); word = meant = ''; rows = false;
  wait = 0;
  let flowers = false;
  for (const x of n) {
    wait += TIME[x.do] ?? 0;
    const shout = (text: string, loud = false) => shouts.push({ p: x.p, text, loud, t: SHOUT * (loud ? 1.5 : 1) });
    if (x.do === 'drop') { thrown = x.c!; fresh = []; sound.play('drop'); if (!quiet.matches) { scene.move(x.p, 'lay'); board.throw(x.p, x.c!); } }
    else if (x.do === 'chow' || x.do === 'pung' || x.do === 'kong') { thrown = -1; shout(T.calls[x.do]); sound.play(x.do === 'kong' ? 'kong' : 'call'); if (!quiet.matches) scene.move(x.p, 'slam'); }
    else if (x.do === 'win') { shout(T.calls.win, true); sound.play('win'); if (!quiet.matches) scene.move(x.p, 'slam'); }
    else if (x.do === 'flower') { shout(T.flower); if (!flowers) sound.play('flower'); flowers = true; }
    else if (x.do === 'swap') { fresh = [...s.got[ME]]; sound.play('deal'); } else if (x.do === 'void') fresh = [];
    else if (x.do === 'draw' && x.p === ME && !late) sound.play('draw');
    else if (x.do === 'wall') sound.play('dry');
  }
  if (game!.out(ME) && shut()) wait *= HURRY;
  mark();
  draw();
  if (mine() && s.phase !== 'turn') { if (s.phase === 'claim') sound.play('ask'); if (pad.active) stand(); }
}
/** The next thing that happened at a table with friends. False if there is nothing new. */
function heard(): boolean {
  const d = turns?.take();
  if (!d) return false;
  game = new Game(d.v.s);
  who = d.v.who;
  sent = false;
  if (d.seat < 0) { mark(); sit(true); return true; }
  if (d.seat === ME && d.late) party!.tooLate(party!.table.me);
  happened();
  return true;
}
function step(): void {
  if (heard()) return;
  if (!shut()) return finish();
  if (turns) return;
  // Nobody has to wait for those who only let a tile go by.
  for (let i = 0; i < 8; i++) {
    const p = game!.turns().find((q) => q !== ME), before = game!.s.told;
    if (p === undefined) return;
    const g = game!, a = online.bot({ g, who, level }, p);
    if (!g.act(p, a)) throw new Error(`${p} cannot ${JSON.stringify(a)}`);
    if (g.s.told !== before || g.s.phase === 'turn' || g.s.phase === 'void') return happened();
  }
}
const tick = (dt: number): void => {
  if (turns && !game) heard();
  if (!game || $('game').hidden || !$('look').hidden) return;
  scene.tick(dt);
  board.tick(dt);
  if (shouts.length) { for (const x of shouts) x.t -= dt; if (shouts.some((x) => x.t <= 0)) { shouts = shouts.filter((x) => x.t > 0); drawTable(); } }
  // The others have seen enough of how the hand ended.
  if (turns?.waits && !$('done').hidden && $('rules').hidden) { heard(); return; }
  if (!$('rules').hidden || !$('done').hidden) return;
  // Somebody who is far behind the others hurries after them.
  wait = turns && turns.waits > 6 ? 0 : wait - dt;
  if (wait <= 0) step();
};

// ---- a gamepad and the keyboard -----------------------------------------------------------------------
/** Whether the buttons in the bar are being chosen from, and where in the hand one was last. */
let bar = false, stood = 99;
const plays = (byPad: boolean): boolean => mine() && !(byPad && bar);
const io = inputs({
  id: 'mahjong', lines: () => lines(T), on: () => plays(false),
  round: () => !$('game').hidden && ['rules', 'look', 'done', 'title'].every((p) => $(p).hidden),
  change: () => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    bar &&= pad.active;
    io.caps();
    $('how').textContent = io.named(T.pad);
    if (game) draw();
  },
  pause: (byPad) => {
    if ((byPad && party?.sheet) || close()) return;
    if (!byPad) { if (rows) { rows = false; drawActs(true); } return; }
    if (!$('done').hidden) $('again').click(); else if (!$('title').hidden) ($('resume').hidden ? begin : resume)(); else { bar = !bar; (document.activeElement as HTMLElement | null)?.blur(); }
  }, pauseKeys: [], menu: MENU,
  mute: () => $('b-mute').click(),
  runs: {
    hint: { keys: ['KeyH'], pad: ['west'], run: (byPad) => { if (plays(byPad)) suggest(); } },
    play: { pad: ['north'], run: (byPad) => { if (plays(byPad)) go(); } },
  },
  when: () => !party?.sheet,
});
const { pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? ['rules', 'look', 'done', 'title'].map($).find((p) => !p.hidden) ?? (bar ? $('bar') : null), () => { if (!guide.close() && !party?.back() && !folds.close() && !close()) bar = false; });
const nudges = new Nudges(pad);
const handTiles = () => [...$('hand').querySelectorAll<HTMLElement>('.card')], buttons = () => [...$('acts').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
/** Moves among my tiles or among the buttons, whichever are asked for now. Up and down goes from one to the other. */
function steer(x: number, y: number): void {
  const here = document.activeElement as HTMLElement, tiles = choosing() ? handTiles() : [], acts = buttons(), low = acts.indexOf(here as HTMLButtonElement);
  if (!tiles.length || (low >= 0 && !y)) { if (acts.length) { if (low < 0) stand(); if (low < 0 && document.activeElement !== here) return; acts[(Math.max(0, low) + (low < 0 ? 0 : x || y) + acts.length) % acts.length].focus(); } return; }
  if (low >= 0) { tiles[Math.min(stood, tiles.length - 1)].focus(); return; }
  const at = tiles.indexOf(here);
  if (at < 0) { tiles[Math.min(stood, tiles.length - 1)].focus(); return; }
  stood = at;
  // Two rows on an upright phone.
  const half = tiles.findIndex((e) => e.offsetTop > tiles[0].offsetTop + 9), row = half > 0 ? half : 0;
  if (x) { stood = (at + x + tiles.length) % tiles.length; tiles[stood].focus(); } else if (row && y > 0 && at < row) tiles[(stood = Math.min(tiles.length - 1, at + row))].focus(); else if (row && y < 0 && at >= row) tiles[(stood = at - row)].focus(); else if (y > 0) acts[0]?.focus();
}
function command(dt: number): void {
  io.controls.read();
  if (!pad.active || pad.pressed('menu')) return;
  if (guide.front) return menu.read(dt);
  menu.read(dt);
  if (bar || !mine()) return;
  const here = document.activeElement as HTMLElement | null, way = nudges.read(dt), c = here?.closest('#hand') ? Number(here.dataset.c) : -1;
  if (!here?.closest('#hand,#acts') || (!choosing() && c >= 0)) { if (choosing()) { const t = handTiles(); t[Math.min(stood, t.length - 1)]?.focus(); } else stand(); }
  if (way) steer(way[0], way[1]);
  else if (pad.pressed(pad.yes)) { if (c >= 0) press(c); else if (here?.closest('#acts')) here.click(); }
  else if (pad.pressed(pad.no)) { if (picked.size) { picked.clear(); changed(); } else now.find((x) => x.id === 'back' || x.id === 'pass')?.act(); }
}
const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); });

// ---- pages ----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void { bar = false; if (mod) document.body.classList.toggle('playing', id === 'game'); for (const p of ['title', 'game', 'done', 'rules', 'look']) $(p).hidden = p !== id; $('resume').hidden = !saved; }
/** Shows a hand that has just been dealt, or one that was left. */
function sit(dealt: boolean): void {
  sound.wake();
  const s = game!.s;
  picked.clear(); word = meant = ''; rows = false; shouts = []; fresh = []; stood = 99;
  thrown = [...s.news].reverse().find((n) => n.do === 'drop')?.c ?? -1;
  if (dealt) thrown = -1;
  told = s.told; wait = 0.9;
  scene.still();
  board.still();
  show('game');
  if (dealt) {
    sound.play('deal');
    $('hand').classList.add('dealt');
    setTimeout(() => $('hand').classList.remove('dealt'), 750);
  }
  draw();
}
/** A game with friends begins on every device at once. The tiles come with the first thing that is heard. */
function together(deal: Deal<HeroId, Opts>): void {
  turns = party!.playTurns(online);
  pay.begin(EFFORTS[online.opts(deal.opts).level]);
  heard();
}
/** Away from the table. */
function leave(): void { turns = null; sent = false; party?.done(); game = null; show('title'); }
function begin(seed = (Math.random() * 2 ** 31) | 0): void {
  if (party) { leave(); sound.wake(); return party.ready(hero, { level, rule, length, swaps }); }
  const others = CAST.filter((h) => h !== hero);
  who = [hero];
  while (who.length < 4) who.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
  game = Game.start(seed, rule, length, swaps);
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

// ---- the end of a hand -------------------------------------------------------------------------------
function winner(w: Win): HTMLElement {
  const s = game!.s, gb = s.rule === 'gb', e = el('article', `win${w.p === ME ? ' me' : ''}`), head = el('header'), hand = el('div', 'tiles'), list = el('ul');
  head.append(pic(who[w.p], true), el('b', '', nameOf(w.p)), el('span', '', w.from < 0 ? T.self : T.from(nameOf(w.from))), el('i', '', T.points(w.points, gb)));
  const rest = el('span', 'meld'), lastly = el('span', 'meld'), hit = face(w.tile);
  hit.classList.add('last');
  rest.append(...order(s.hands[w.p]).map((c) => face(c)));
  lastly.append(hit);
  hand.append(...melds(s.melds[w.p]), rest, lastly);
  list.append(...w.fans.map(([f, n]) => { const li = el('li', '', `${fanName(f, lang)}${n > 1 ? ` ×${n}` : ''}`), basic = ['plain', 'pungs', 'pairs', 'flush'].includes(f); li.append(el('b', '', gb ? String(FANS[f as Fan] * n) : `${basic ? '' : '×'}${LOTS[f as Lot] ** n}`)); return li; }));
  e.append(head, hand, list);
  return e;
}
function finish(): void {
  const g = game!, s = g.s, over = s.phase === 'over', win = over ? g.winners() : [];
  $('result').textContent = over ? (!win.includes(ME) ? T.lost(nameOf(win[0])) : win.length > 1 ? T.tied : T.won) : !s.wins.length ? T.dry : s.wins.length > 1 ? T.half : T.won1(nameOf(s.wins[0].p), s.wins[0].p === ME);
  mark();
  $('why').hidden = !over;
  $('why').textContent = '';
  if (over) { pay.prize(value.prize(g)); pay.show($('why'), lang); }
  if (over) scored({ g: 'mahjong', r: !win.includes(ME) ? 'lost' : win.length > 1 ? 'draw' : 'won', u: 'place', n: [1 + s.total.filter((n) => n > s.total[ME]).length, 4], m: `${s.rule} ${s.length}`, h: who[ME] });
  $('wins').replaceChildren(...s.wins.map(winner));
  $('wins').hidden = !s.wins.length;
  $('wins').dataset.n = String(s.wins.length);
  $('scores').replaceChildren(...SEATS.map((p) => {
    const e = el('div', `score${win.includes(p) ? ' first' : ''}${p === ME ? ' me' : ''}`), n = el('i', `plus${s.now[p] > 0 ? ' up' : s.now[p] < 0 ? ' down' : ''}`, signed(s.now[p])), notes = el('small');
    // What the points came from beside a win.
    const sum = (why: string, back = false) => s.pays.filter((x) => x.why === why && !(back && x.back)).reduce((a, x) => a + (x.to === p ? x.n : 0) - (x.from === p ? x.n : 0), 0), kongs = sum('kong', true), late = sum('ready');
    notes.textContent = [kongs && `${T.kongs} ${signed(kongs)}`, late && `${T.notReady} ${signed(late)}`].filter(Boolean).join(' · ');
    e.append(pic(who[p]), el('b', '', nameOf(p)), n, el('i', 'all', String(s.total[p]).replace('-', '−')), notes);
    e.setAttribute('aria-label', `${nameOf(p)}: ${signed(s.now[p])}, ${T.total} ${s.total[p]}`);
    return e;
  }));
  ($('again') as HTMLButtonElement).disabled = false;
  $('again').textContent = over ? T.again : T.next;
  if (over) sound.play(win.includes(ME) ? 'won' : 'lost');
  $('done').hidden = false;
  $('again').focus({ preventScroll: true });
  $('done').scrollTop = 0;
}

function button(text: string, run: () => void, cls = ''): HTMLButtonElement { const b = el('button', cls, text) as HTMLButtonElement; b.onclick = run; return b; }
function choice(id: string, label: string, all: [string, () => void, boolean][]): void { $(id).setAttribute('aria-label', label); $(id).replaceChildren(...all.map(([t, run, on], i) => { const b = button(t, () => { run(); save(); options(); ($(id).children[i] as HTMLElement).focus(); }, 'plain'); b.setAttribute('aria-pressed', String(on)); return b; })); }
function options(): void {
  choice('kind', T.rule, RULES_OF.map((r) => [T.kinds[r], () => { rule = r; }, r === rule]));
  choice('levels', T.level, T.levels.map((t, i) => [t, () => { level = i; }, i === level]));
  choice('lengths', T.length, HOUSE.lengths.map((n) => [T.hands(n), () => { length = n; }, n === length]));
  choice('swaps', T.swaps, [[T.swaps, () => { swaps = !swaps; }, swaps]]);
  $('swaps').hidden = rule !== 'sc';
}
const SHOW = '3m 5z 7p 1s 6z 5m';
function talk(): void {
  T = WORDS[lang];
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  drawFaces(lang);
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
    if (r.cards) { const d = el('div'); d.append(...r.cards.split(' ').map((t) => { const m = el('span', 'meld'); m.append(...tilesOf(parse(t)).map((c) => face(c))); return m; })); a.append(d); }
    return a;
  }));
  looks.fill(T);
  $('show').replaceChildren(...parse(SHOW).map(kind));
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
function close(): boolean { const id = !$('rules').hidden ? 'close' : !$('look').hidden ? 'l-close' : ''; if (id) $(id).click(); return !!id; }
$('start').onclick = () => begin();
$('resume').onclick = resume;
$('again').onclick = () => { if (turns && game!.s.phase === 'scored') { turns.next(); ($('again') as HTMLButtonElement).disabled = true; } else if (!turns && game!.deal()) { mark(); sit(true); } else begin(); };
$('home').onclick = $('b-quit').onclick = () => { mark(); leave(); };
$('read').onclick = $('b-rules').onclick = rules;
$('close').onclick = () => { $('rules').hidden = true; };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
$('b-mute').onclick = () => { sound.muted = !sound.muted; save(); talk(); if (game) draw(); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat && e.code === 'Enter' || guide.front) return;
  if (!mine()) return;
  const here = document.activeElement as HTMLElement | null, c = here?.closest('#hand') ? Number(here.dataset.c) : -1;
  const moves: Record<string, () => void> = {
    ArrowLeft: () => steer(-1, 0), ArrowRight: () => steer(1, 0), ArrowUp: () => steer(0, -1), ArrowDown: () => steer(0, 1),
    // On a tile, or on nothing, it throws what is picked. On a button it presses that.
    Enter: () => { if (c >= 0) press(c); else if (here?.matches('button,a')) here.click(); else go(); },
  };
  if (moves[e.code]) { e.preventDefault(); moves[e.code](); }
});
talk();
dress({});
show('title');
ruled(mod, Game, RULES);
mods({ id: 'mahjong', samples, mod, party, loop, sound, pauses: false, keys: ['mahjong', 'mahjong-keys'], set: () => ({ mahjong: { lang, level, rule, length, swaps, hero, look } }) });
guideButtons(io, '#close');
loop.start();
// For the tests and the film.
Object.assign(window, { mahjong: { guide,
  scene, board, look, dress, begin, Game, kindsOf, parse, tilesOf, party, get turns() { return turns; }, get game() { return game; }, get mine() { return mine(); }, get picked() { return [...picked]; }, get now() { return now; }, act, suggest,
  set(g: Game, names: HeroId[]) { game = g; who = names; sit(false); wait = 0; }, film: () => loop.stop(), frame: (dt: number) => { command(dt); tick(dt); },
  options(o: { rule?: Rule; length?: number; swaps?: boolean; level?: number }) { rule = o.rule ?? rule; length = o.length ?? length; swaps = o.swaps ?? swaps; level = o.level ?? level; options(); },
} });
/** The animals, then what is played, become buttons where the title has no room for them. */
const folds = fitted('title', { match: 'match', heroes: 'hero' });
