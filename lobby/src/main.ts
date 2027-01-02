// The lobby: a title, a hall one walks through as an animal, and every game on pages one leafs through. The page stays
// open all the time and a game opens in a frame on top, so going from one to the next never leaves it. That is what
// keeps a room of friends together.
import { CAST, GAMES, MODS } from 'virtual:cast';
import { Keys, Nudges, Pad, Thumbs, ahead, picture as pace, type PadButton, type PadCap } from '../../shared/engine';
import { coins, cookies } from '../../shared/content/coins';
import { COIN_SVG, COIN_WORDS, short } from '../../shared/content/coin-words';
import { Bank, COOKIE_SVG } from './bank';
import { Board, boardPicture } from './board';
import { Ask } from './ask';
import { MANY } from '../../shared/online/walks';
import { Company, canMeet, type House, type Self } from './company';
import { Seated } from './tables';
import { Talk, idlePads, within } from './talk';
import { Hall, TINTS, type Tune, type Words as Said } from './hall/hall';
import { D, PLACES, W, arrange, placeOf, push, type Chair, type Layout, type Place, type Zone } from './hall/plan';
import { seedOf } from './hall/seed';
import { Keeps, USUAL } from './keeps';
import { Own } from './own/own';
import { Books, fine, time as clockOf } from './own/page';
import { DAY, STAGES, ZONES, taken } from './own/sim';
import { own as tells } from './own/words';
import { HallMap } from './map';
import { Den, choice } from './den';
import { Near } from './near';
import { MAKE, Maker } from './maker';
import { maker } from './maker-words';
import { DRINKS, Drinks, picture } from './drinks';
import { Closet } from './closet';
import { controlsOf, howOf, known } from './facts';
import { collect, putOn, stuff, toolOf, useUp, wearOf, FIRST, type Tool } from './goods';
import { nameOf, say as words } from './goods-words';
import { choose, gamesOf } from './heroes';
import { Luck, called } from './luck';
import { Pack, along, type Goes } from './pack';
import { Shop } from './shop';
import { dress as dressed, icon, type Outfit } from './wear/dress';
import { randomName } from './names';
import { Pages, fit, still } from './pages';
import { Filling, painted } from './filling';
import { DOES, KEYS, PADS, capOf, prefs, save, tidyName, type Does, type PadDoes } from './prefs';
import { Settings } from './settings';
import { band, music, play as sing, rests, volumes } from './sound';
import { LANGS, WORDS, type Key } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const root = document.documentElement, all$ = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = document) => Array.from(from.querySelectorAll<T>(s));
const KINDS = ['all', 'versus', 'adventure', 'table', 'puzzle', 'sport'] as const;
type Kind = (typeof KINDS)[number];
/** What opens in the frame: a game, or the popup tide with a mod. */
interface Game { id: string; page: string; name: string; paint: string; ink: string; cover: string }
const t = () => WORDS[prefs.lang];
const put = (text: string, what: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k) => String(what[k] ?? all));
/** Shows somebody, from the sheet of all of them: 0 from the front, 3 from the side. */
const portrait = (e: HTMLElement, id: string, col = 0): void => { e.classList.remove('own'); e.style.backgroundPosition = `${(col / 8) * 100}% ${(CAST[id].row / (Object.keys(CAST).length - 1)) * 100}%`; };
/** The sheet of all animals. Until it is there, one is shown without what one wears. */
const sheet = new Image();
sheet.src = 'art/cast.webp';
let ownKey = '';
/** Oneself, with what one has on, or is only trying on. */
function mine(e: HTMLElement, col = 0): void {
  portrait(e, prefs.hero, col);
  if (!sheet.complete || !sheet.naturalWidth) return;
  const on = closet.on, key = JSON.stringify([prefs.hero, on]);
  if (key !== ownKey) { ownKey = key; root.style.setProperty('--own', `url(${dressed(sheet, CAST[prefs.hero].row, prefs.hero, on).toDataURL()})`); }
  e.classList.add('own'); e.style.backgroundPosition = `${(col / 8) * 100}% 0`;
}
/** One picture of oneself with just this on. What is worn behind is seen from behind. */
function alone(on: Outfit, col = 0): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 58; c.height = 68; c.className = 'pix';
  if (sheet.naturalWidth) c.getContext('2d')!.drawImage(dressed(sheet, CAST[prefs.hero].row, prefs.hero, on, col), -col * 58, 0);
  return c;
}
let toasted = 0;
function toast(text: string): void { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toasted); toasted = window.setTimeout(() => { $('toast').hidden = true; }, 3200); }

// ---- where one is ---------------------------------------------------------------------------------
type Screen = 'title' | 'modes' | 'party' | 'den' | 'hallway' | 'make' | 'shelf' | 'bye';
let now: Screen = 'title';
const OVERS = ['set', 'cast', 'bank', 'drinks', 'board', 'plan', 'luck', 'shop', 'pack', 'help', 'ask', 'talk', 'facts', 'keeps', 'books'] as const;
type Over = (typeof OVERS)[number];
/** What lies on top of it, the last one highest. */
let over: Over[] = [];
let game: Game | null = null;
/** Where one was before the list. */
let came: 'title' | 'hallway' = 'title';
/** Where the focus goes when what is on top closes. */
const before: (HTMLElement | null)[] = [];
/** The page of the chat also opens over a game. */
const talking = (): boolean => over[over.length - 1] === 'talk';
const top = (): HTMLElement => (game && !talking() ? $('wait') : $(over[over.length - 1] ?? now));
/** Whether this is the hall of the phone app: with fewer games, without mods. app/src/hall.ts runs it. */
declare const IN_APP: boolean;
interface Outside { /** A game opens, or none is open any more. */ game(id: string): void; quit(): void }
const outer = IN_APP ? (window as unknown as { lobbyApp: Outside }).lobbyApp : null;
const strolls = (): boolean => now === 'hallway' && !!hall && !game && !over.length;
function layers(): void {
  for (const s of all$('.screen')) { s.hidden = s.id !== now; s.inert = !!game || over.length > 0; }
  for (const o of OVERS) { $(o).hidden = !over.includes(o); $(o).inert = (!!game && o !== 'talk') || over[over.length - 1] !== o; }
  if (!over.includes('facts')) reel('');
  document.body.classList.toggle('pops', over.some((o) => THIN.includes(o)));
  queueMicrotask(marks);
  $('view').hidden = now === 'shelf' || now === 'bye' || now === 'modes' || now === 'den';
  document.body.classList.toggle('in', !!game);
  beside();
  if (hall) hall.tour = now !== 'hallway' && now !== 'make';
  music(!game && now !== 'bye');
  keys.clear(); thumbs.clear(); pad.clear(); nudges.clear();
  hint();
  // It was given up for a game.
  if (!hall && !broken && !game && !$('view').hidden) void build();
}
function go(to: Screen): void {
  // Whoever goes elsewhere leaves off arranging, but for a walk through what they have arranged.
  if (studio.active && to !== 'make' && !(to === 'hallway' && trying)) endMake();
  if (shopIn && (company || (to !== 'hallway' && to !== 'make'))) leaveShop();
  now = to; over = []; before.length = 0;
  if (to !== 'shelf') picking = false;
  if (to !== 'party') near.look(false);
  layers();
  // The others see who waits with them and who walks through the hall.
  if (company && dens() !== denned) { denned = dens(); company.be(self()); }
  if (to === 'den') den.show();
  $('trying').hidden = !trying;
  if (to === 'hallway') { hall?.halt(); drawn = 0; sign(true); (document.activeElement as HTMLElement | null)?.blur(); return; }
  const first = $(to).querySelector<HTMLElement>('[data-first]');
  first?.focus({ preventScroll: true });
}
function lay(what: Over): void {
  if (over.includes(what)) return;
  before.push(document.activeElement as HTMLElement | null);
  over.push(what);
  layers();
}
function lift(): void {
  if (over.pop() === 'cast') closet.drop();
  // What was bought in the meantime is there to choose.
  if (over.at(-1) === 'pack') pack.show();
  glass();
  layers();
  const to = before.pop();
  if (game) return goOn();
  if (over.length || now !== 'hallway') to?.focus({ preventScroll: true }); else sign(true);
}
/** One step back, for Escape and for the button of the gamepad that says no. */
function back(): void {
  sing('back');
  if (game && !talking()) return close();
  if (over[over.length - 1] === 'board' && board.back()) return;
  if (over.length) return lift();
  if (now === 'hallway' && trying) return arranging();
  if (now === 'hallway') return settings();
  if (now === 'make') return go(madeFrom);
  if (now === 'title') return $('quit').focus({ preventScroll: true });
  if (now === 'party') { if (busy) return; if (metFrom === 'hallway') return go('hallway'); if (metFrom === 'title') { go('title'); return $('together').focus({ preventScroll: true }); } arrive(); $('multi').focus(); return; }
  if (now === 'shelf' && picking) return go('den');
  if (now === 'den') { if (performance.now() - asked > 4000) { asked = performance.now(); return toast(t().leaveSure); } leaveAll(); $('toast').hidden = true; go('title'); return $('together').focus({ preventScroll: true }); }
  if (now === 'shelf' && came === 'hallway') return go('hallway');
  const from = now;
  if (from === 'modes') closet.drop();
  leaveAll();
  go('title');
  if (from === 'shelf') $(shelf === 'mods' ? 'mods' : 'all').focus();
}
for (const b of all$('.back')) b.onclick = back;
/** The rows of buttons at the bottom go by pointer. With keys and with a gamepad one presses what they show. */
const ASIDE = '.does .aside, .no, .turns, .leaf button';
/** What else the buttons below do: the key for each, what is printed on it, and the button of the gamepad. */
const DEEDS: Record<string, [code: string, cap: string, button: PadButton | null]> = {
  about: ['KeyI', 'I', 'west'], act: ['KeyF', 'F', 'west'], reset: ['KeyR', 'R', 'north'], title: ['KeyT', 'T', 'view'], file: ['KeyO', 'O', 'north'], guide: ['KeyG', 'G', 'view'], one: ['Digit1', '1', 'north'], two: ['Digit2', '2', 'view'], prev: ['KeyZ', 'Z', 'l2'], next: ['KeyX', 'X', 'r2'], drop: ['Delete', 'Del', 'l3'],
  // The same as in the menus of the games where they do the same, see shared/content/menu.ts.
  go: ['KeyF', 'F', 'menu'], set: ['KeyU', 'U', 'view'], mods: ['KeyY', 'Y', 'north'],
  meet: ['KeyT', 'T', 'l2'], make: ['KeyH', 'H', 'l1'], games: ['KeyL', 'L', 'west'], scores: ['KeyR', 'R', 'r1'], bank: ['KeyB', 'B', 'r2'], own: ['KeyO', 'O', 'l3'],
  // Where one types the code of a room only letters that are in none do anything else.
  serve: ['KeyU', 'U', 'west'], lock: ['KeyL', 'L', 'l2'], list: ['KeyI', 'I', null], code: ['KeyO', 'O', null],
  play: ['KeyG', 'G', 'menu'], pick: ['KeyP', 'P', 'l1'], left: ['Digit1', '1', 'l2'], right: ['Digit2', '2', 'r2'],
  dice: ['KeyV', 'V', 'l3'], tint: ['KeyB', 'B', 'r3'], line1: ['Digit1', '1', 'l2'], line2: ['Digit2', '2', 'r2'], line3: ['Digit3', '3', 'r3'],
};
/**
 * Most keys work without standing on their button, or there would be one on everything; the settings list them all. What has one is
 * where the arrows do not lead, the way back, the button that goes on, and what is done with the very thing one is at.
 */
const NAMED = '#cog,#self,#denGo', QUIET = '#askWay,#reset,#setList,#setTitle,#file,#guide,#packShop,#eats,#helpMake,#helpBank,#askMore,#talkDen,#talkLeave,#denHall,#denLock,#denChat,#denMic,#bookMake,#bookMore,#seedSave,#seedLoad,#seedPaste,#seedLook';
/** All of them, for the page of the settings that lists them. */
function menuKeys(): [what: string, caps: string[]][] {
  const by = pad.active, w = t();
  if (!by && touch.matches) return [];
  const cap = (d: string): string => { const [, key, button] = DEEDS[d]; return by ? (button ? pad.cap(button) : '') : key; };
  const all: [string, string[]][] = [
    [w.mn_tabs, by ? [pad.cap('l1'), pad.cap('r1')] : ['Q', 'E']], [w.mn_page, [cap('prev'), cap('next')]], [w.mn_lines, [cap('line1'), cap('line2'), cap('line3')]], [w.mn_more, ['act', 'reset', 'title', 'file', 'guide'].map(cap)],
    [w.enter, [cap('go')]], [w.together, [cap('meet')]], [tells('title'), [cap('own')]], [maker('title'), [cap('make')]], [w.list, [cap('games')]], ['Mod', [cap('mods')]], [w.scores, [cap('scores')]], [w.settings, [cap('set')]], [w.trade, [cap('bank')]],
    [w.ways, [cap('one'), cap('two')]], [w.dice, [cap('dice')]], [w.tint, [cap('tint')]], [w.facts, [cap('about')]], [w.flip, [cap('reset')]],
    ...(canMeet ? [[w.hostDo, [cap('one')]], [w.serve, [cap('serve')]], [w.lock, [cap('lock')]], [w.near, [cap('list')]], [w.byCode, [cap('code')]], [w.denPick, [cap('pick')]]] as [string, string[]][] : []),
  ];
  return all.map(([what, caps]) => [what, [...new Set(caps.filter((c) => c))]] as [string, string[]]).filter(([, caps]) => caps.length);
}
/** Presses the button below that has this key. */
function deed(is: (d: (typeof DEEDS)[string]) => boolean): boolean {
  for (const [k, d] of Object.entries(DEEDS)) {
    if (!is(d)) continue;
    // Several pages of one window may have one of their own, of which one is there.
    for (const e of all$(`[data-do=${k}],[data-deed=${k}]`, top())) { const b = e.closest('button') ?? e; if (b.getClientRects().length && !(b as HTMLButtonElement).disabled) { if (b === e && b.tagName !== 'BUTTON') onLine(b); else b.click(); return true; } }
  }
  return false;
}
/** What the key of a whole line does: the next of several, or its only button. */
function onLine(line: HTMLElement): void {
  const input = line.querySelector<HTMLInputElement>('input[type=text]');
  if (input && !pad.active) return input.select();
  const of = all$<HTMLButtonElement>('button', line).filter((b) => b.getClientRects().length && !b.disabled), at = of.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  const b = at >= 0 ? of[(at + 1) % of.length] : line.querySelector('.pick') ? of[of.length - 1] : of.find((e) => e.classList.contains('pad') === pad.active) ?? of[0];
  b?.focus({ preventScroll: true }); b?.click();
}
/** Another category, where there are any. */
function turnTab(by: number): boolean {
  const on = top().id;
  if (on === 'shelf') { if (shelf === 'mods') return false; byKind(by); } else if (on === 'set') set.turn(by); else if (on === 'cast' || on === 'modes') closet.by(by); else if (on === 'shop') shop.by(by); else if (on === 'board') { sing('move'); board.by(); } else if (on === 'talk') talk.by(by); else if (on === 'den') { if (!den.by(by)) return false; sing('move'); } else if (on === 'keeps') keeps.by(by); else if (on === 'books') books.by(by); else if (on === 'party' && !$('wayTabs').hidden) { sing('move'); byNear(by < 0); if (!top().contains(document.activeElement) || !document.activeElement!.getClientRects().length) $(by < 0 ? 'byList' : 'byCode').focus({ preventScroll: true }); } else return false;
  return true;
}
for (const b of all$('.turns')) b.onclick = () => turnTab(Number(b.dataset.by));

if (IN_APP) $('mods').hidden = true;
$('together').hidden = !canMeet;

// ---- the title ------------------------------------------------------------------------------------
const items = all$('#menu button');
$('arrange').onclick = () => toMake();
$('ownShop').onclick = () => toShop();
/** The animal stands on what is chosen. */
function stand(b: HTMLElement): void { for (const i of items) i.classList.toggle('under', i === b); $('stood').style.translate = `0 ${b.offsetTop + b.offsetHeight - 66}px`; }
for (const b of items) { b.onfocus = () => stand(b); b.onpointerenter = (e) => { if (e.pointerType === 'mouse' && now === 'title' && document.activeElement !== b) b.focus({ preventScroll: true }); }; }
new ResizeObserver(() => stand(items.find((b) => b.classList.contains('under')) ?? items[0])).observe($('menu'));
$('enter').onclick = () => arrive();
$('together').onclick = () => meet('title');
$('all').onclick = () => { came = 'title'; list('games'); };
$('mods').onclick = () => { came = 'title'; list('mods'); };
$('scores').onclick = () => tally();
$('settings').onclick = () => settings();
$('quit').onclick = () => {
  leaveAll();
  if (outer) return outer.quit();
  // In the program for the computer there is a page before this one.
  if (root.dataset.home) return void location.assign(root.dataset.home);
  go('bye');
  // Only a window that a program has opened can be closed by it, such as that of an app.
  window.close();
};
$('anew').onclick = () => go('title');

// ---- one's name, colour and animal ----------------------------------------------------------------
/** These are in several places, and each shows what was changed in another. */
const fresh = new Map<Element, () => void>();
const tintNow = (): number => company?.all.find((m) => m.id === company!.me)?.tint ?? prefs.tint;
const self = (): Self => ({ name: prefs.name, hero: prefs.hero, tint: prefs.tint, in: GAMES.some((g) => g.id === game?.id) ? game!.id : '', sat: 0, cup: (hall ?? kept)?.cup ?? 0, on: stuff().on, has: [...fx.keys()], den: dens(), wish });
function changed(): void { save(); company?.be(self()); looks(); }
function nameField(box: HTMLElement): HTMLElement {
  const n = document.createElement('i'), input = document.createElement('input'), dice = document.createElement('button');
  box.classList.add('name');
  input.type = 'text'; input.maxLength = 24; input.autocomplete = 'off'; input.spellcheck = false; input.enterKeyHint = 'done';
  dice.className = 'icon';
  dice.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="3.4"/></svg>';
  input.oninput = (e) => { if ((e as InputEvent).isComposing) return; prefs.name = tidyName(input.value).trim() || prefs.name; if (input.value !== tidyName(input.value)) input.value = tidyName(input.value); changed(); };
  input.addEventListener('compositionend', () => input.dispatchEvent(new InputEvent('input')));
  input.onblur = () => { input.value = prefs.name; };
  input.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) input.blur(); };
  dice.onclick = () => { prefs.name = randomName(prefs.lang, prefs.name); input.value = prefs.name; sing('tick'); changed(); };
  const show = (): void => { n.textContent = `P${(company?.me ?? 0) + 1}`; if (document.activeElement !== input) input.value = prefs.name; input.setAttribute('aria-label', t().name); dice.setAttribute('aria-label', t().dice); dice.title = t().dice; };
  box.append(n, input, dice);
  fresh.set(box, show); show();
  return box;
}
function tintRow(box: HTMLElement): HTMLElement {
  box.classList.add('tints');
  const all = TINTS.map((c, i) => { const b = document.createElement('button'); b.style.setProperty('--c', c); b.dataset.tint = String(i); b.onclick = () => { prefs.tint = i; sing('pick'); changed(); if (tintNow() !== i) toast(put(t().taken, { n: t()[`tint_${tintNow() as 0}`] })); }; box.append(b); return b; });
  const show = (): void => all.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === tintNow())); b.setAttribute('aria-label', t()[`tint_${i as 0}`]); });
  fresh.set(box, show); show();
  return box;
}
function beast(): HTMLElement {
  const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span');
  b.className = 'plate beast'; i.className = 'who'; b.append(i, s); b.id = 'beast';
  b.onclick = () => dress();
  const show = (): void => { mine(i); s.textContent = CAST[prefs.hero].name[prefs.lang]; b.setAttribute('aria-label', `${t().beast}: ${s.textContent}. ${t().change}`); };
  fresh.set(b, show); show();
  return b;
}
/** Everything that shows who one is. */
function looks(): void {
  root.style.setProperty('--tint', TINTS[tintNow()]);
  for (const [e, f] of fresh) if (e.isConnected) f(); else fresh.delete(e);
  for (const e of all$('.mine-face')) mine(e);
  for (const e of all$('.card .who')) mine(e); mine($('stood'), 3); mine(me, 3);
  for (const e of all$('.card b')) e.textContent = prefs.name;
  purse();
  for (const f of faces) f.setAttribute('aria-pressed', String(f.dataset.hero === prefs.hero));
  hall?.become(CAST[prefs.hero].row, stuff().on);
  if (hall) hall.tint = tintNow();
  tags();
}

// The animals to choose from.
const faces = Object.keys(CAST).map((id) => {
  const b = document.createElement('button'), img = document.createElement('i'), name = document.createElement('span');
  img.className = 'who'; portrait(img, id);
  b.dataset.hero = id;
  b.append(img, name);
  b.onclick = () => { prefs.hero = id; choose(id); sing('pick'); changed(); tell(); };
  const tell = (): void => { const n = gamesOf(id).length; $('takes').textContent = `${CAST[id].name[prefs.lang]}: ${n ? put(t().takes, { n }) : t().only}`; };
  b.onfocus = tell; b.onpointerenter = tell;
  $('list').append(b);
  return b;
});
const zoo = new Pages($('robe'), () => (closet.tab === 'who' ? { min: innerHeight < 480 ? 74 : 78, max: 124, tall: 0, foot: innerHeight < 480 ? 84 : innerHeight < 640 ? 100 : 106, gap: 4 } : innerHeight < 480 ? { min: 84, max: 130, tall: 0, foot: 104, gap: 4 } : { min: 98, max: 180, tall: 0, foot: innerWidth < 760 ? 124 : 158, gap: 8 }), (byHand) => { if (byHand) { sing('move'); land(zoo); } });
const closet = new Closet({
  say: toast, sing,
  hang(tiles, from) {
    zoo.set(tiles ?? faces, from);
    for (const f of faces) if (tiles) f.hidden = true;
    const b = tiles ? closet.first : faces.find((f) => f.dataset.hero === prefs.hero);
    if (!b) return;
    zoo.show(b);
    if (robed()) b.focus({ preventScroll: true });
  },
  looks(kept) { if (kept) company?.be(self()); looks(); },
  alone: (on, slot) => (slot === 'pal' ? palOf(on.pal) : alone(on, slot === 'back' ? 6 : 0)),
});
const palOf = (id?: string): HTMLCanvasElement => { if (id) { const c = icon(id); c.className = 'pix'; return c; } return alone({}); };
/** In the mirror one turns around, to see every side. */
let turned = 0;
setInterval(() => { if (!robed() || prefs.calm || document.hidden) return; turned = (turned + 1) % 4; mine(document.querySelector('#robe .mine-face')!, [0, 3, 6, 3][turned]); }, 1100);
function dress(): void {
  $('cast').append($('robe')); lay('cast'); turned = 0;
  closet.go(closet.tab, 0);
}
/** Before the hall: who one is, just as at the mirror, and whether one goes alone. */
function arrive(): void {
  $('modes').append($('robe')); turned = 0;
  go('modes');
  closet.go('who', 0);
  $('solo').focus({ preventScroll: true });
}
/** From the animals and the clothes back to that question. */
$('askWay').onclick = () => $('solo').focus({ preventScroll: true });
/** Whether the wardrobe is what one is at. */
const robed = (): boolean => !game && (top().id === 'cast' || top().id === 'modes');
$('shut').onclick = back;
for (const id of ['self', 'wealth']) $(id).onclick = () => { sing('pick'); money(); };

// ---- the settings ---------------------------------------------------------------------------------
const pad = new Pad({}, () => true, () => { document.body.classList.toggle('pads', pad.active); hint(); if (over.includes('set')) set.show(); });
const nudges = new Nudges(pad);
const KIN: Record<string, () => void> = {
  lang: () => { show(); set.show(); void said().then((w) => hall?.say(w)); },
  music: () => volumes(prefs.sound, prefs.music), sound: () => { volumes(prefs.sound, prefs.music); sing('pick'); },
  chat: () => talk.set(), voice: () => { talk.set(); talk.show(); }, friends: () => talk.set(),
  look: () => hall?.tune(tuned()), zoom: () => hall?.tune(tuned()), calm: () => { document.body.classList.toggle('still', prefs.calm); hall?.tune(tuned()); },
  shadows: () => hall?.tune(tuned()), fps: () => { $('fps').hidden = !prefs.fps; }, tags: () => tags(), map: () => hint(), keys: () => bind(), pads: () => hint(), games: () => {}, most: () => {}, fine: () => {}, doze: () => {}, buzz: () => { if (prefs.buzz) navigator.vibrate?.(60); },
};
const set = new Settings(pad, {
  changed(what) { if (what === 'all') { for (const k of ['calm', 'music', 'keys', 'pads', 'look', 'tags', 'map', 'fps', 'chat', 'voice']) KIN[k](); looks(); bank.show(); } else KIN[what]?.(); hint(); },
  name: () => nameField(document.createElement('span')), tints: () => tintRow(document.createElement('span')), beast, say: toast, meets: canMeet, menus: menuKeys,
});
function settings(): void {
  // What the rows were made of last time is not needed any more.
  lay('set');
  for (const id of ['setList', 'setTitle']) $(id).hidden = now !== 'hallway';
  set.open(set.tab, 0);
}
$('cog').onclick = settings;
$('done').onclick = () => { sing('back'); lift(); };
$('setTitle').onclick = () => { leaveAll(); go('title'); };
$('setList').onclick = () => { came = 'hallway'; list('games'); };
document.addEventListener('fullscreenchange', () => { if (over.includes('set')) set.show(); });
const tuned = (): Tune => ({ sharp: prefs.look === 'high' ? 1 : prefs.look === 'low' ? 0.55 : 0, shadows: prefs.shadows, zoom: { near: 0.78, mid: 1, far: 1.28 }[prefs.zoom], calm: prefs.calm });

// ---- the exchange, and how many coins there are -----------------------------------------------------
for (const e of all$('.bytes')) e.innerHTML = `<span>${COIN_SVG}<i></i></span><span>${COOKIE_SVG}<i></i></span>`;
const bank = new Bank({ say: toast, sing, shown: () => purse() });
/** Next to one's face. */
function purse(): void {
  const all = [coins(), cookies()], text = COIN_WORDS[prefs.lang].owned(all[0], all[1]);
  all$('.bytes i').forEach((e, i) => { e.textContent = short(all[i % 2]); });
  for (const e of all$('.card')) { e.setAttribute('aria-label', `${prefs.name}. ${text}. ${t().trade}`); e.title = text; }
}
function money(): void { lay('bank'); bank.open(); }

// ---- the scoreboard -------------------------------------------------------------------------------
const board = new Board({ portrait, knows: (id) => id in CAST, turned: (byHand) => { if (byHand) { sing('move'); land(board.pages); } } });
$('boardShut').onclick = () => { sing('back'); lift(); };
function tally(): void { lay('board'); board.open(); }
/** After a game, or when another tab was in front. */
function scored(): void { hall?.score(boardPicture()); if (over.includes('board')) board.show(); }

// ---- the bar --------------------------------------------------------------------------------------
/** How long the last drink still lasts. */
let quick = 0;
/** The gadgets that are still at work, and for how many seconds. */
const fx = new Map<Tool, number>();
function boost(): void { if (!hall) return; hall.fast = Math.min(2, (quick > 0 ? sped : 1) * (fx.has('board') ? 1.5 : 1)); hall.has = [...fx.keys()]; }
/** How much faster the last drink makes. */
let sped = 1;
const shop = new Shop({ say: toast, sing, land, looks() { company?.be(self()); looks(); }, alone: (on, slot) => (slot === 'pal' ? palOf(on.pal) : alone(on, slot === 'back' ? 6 : 0)) });
$('shopShut').onclick = () => { sing('back'); lift(); };
/** What one takes along into the game whose card is there. */
const pack = new Pack({ sing, looks() { company?.be(self()); looks(); }, leads: () => !!company });
/** The game of this place, if anything from the shop does something in it. */
const goes = (p: Place | null): Goes | null => { const g = GAMES.find((o) => o.id === p?.of); return g?.boosts ? { id: g.id, name: g.name[prefs.lang], boosts: g.boosts, shared: g.shared === true } : null; };
function packs(): void { const g = goes(thing); if (!g) return; sing('pick'); lay('pack'); pack.open(g); }
$('kit').onclick = packs;
$('packShut').onclick = () => { sing('back'); lift(); };
$('packShop').onclick = () => { lay('shop'); shop.open('food'); };
$('eats').onclick = () => { lift(); lay('shop'); shop.open('food'); };
/** Uses the gadget at hand. */
function gadget(): void {
  const id = stuff().held, t = toolOf(id);
  if (!hall) return;
  if (!t || !useUp(id)) { sing('back'); return toast(words('noTool')); }
  sing(id === 'confetti' ? 'pop' : id === 'rocket' ? 'rocket' : 'win');
  if (prefs.buzz) navigator.vibrate?.(30);
  if (!t.secs) { hall.burst(-1, id as 'confetti'); company?.show(id); return glass(); }
  if (id === 'big') fx.delete('small'); if (id === 'small') fx.delete('big');
  fx.set(t.id, t.secs); boost(); company?.be(self()); glass();
}
$('gadget').onclick = () => { gadget(); (document.activeElement as HTMLElement | null)?.blur(); };

// ---- the prize wheel ------------------------------------------------------------------------------
const luck = new Luck({ sing, wearing: (id) => { const w = wearOf(id)!; return w.slot === 'pal' ? palOf(id) : alone({ [w.slot]: id }, w.slot === 'back' ? 6 : 0); },
  putOn(id) { putOn(wearOf(id)!.slot, id); company?.be(self()); looks(); },
  won(w) { company?.show(w.kind === 'jackpot' ? 'jackpot' : w.kind === 'wear' && w.id ? w.id : w.instead ? 'coins' : w.kind, w.n); if (w.kind === 'jackpot') luckily = true; else if (!over.includes('luck')) toast(called(w.instead ? 'coins' : w.kind, w.n, w.id)); } });
/** Whoever has won the big one steps back into the hall under a rain of paper. */
let luckily = false;
$('luckShut').onclick = () => { sing('back'); lift(); };
/** The tickets that are due, and says so. */
function due(): void {
  const c = collect(), said = [...(c.first ? [words('first', { n: FIRST })] : []), ...(c.day ? [words('daily')] : []), ...(c.rounds ? [words('earned', { n: c.rounds })] : [])];
  if (said.length) { toast(said.join(' ')); if (!c.first) sing('come'); }
}
const drinks = new Drinks({ say: toast, sing, has: () => hall?.cup ?? 0, got(n) { if (hall) hall.cup = n; company?.be(self()); lift(); toast(t().served); glass(); } });
$('drinksShut').onclick = () => { sing('back'); lift(); };
/** The button for what is in one's hand, and how much longer one is fast. */
function glass(): void {
  const { held, bag } = stuff(), g = $('gadget');
  g.hidden = !held;
  if (held) { if (g.dataset.id !== held) { const c = icon(held); c.className = 'pix'; g.dataset.id = held; g.firstElementChild!.replaceWith(c); } g.querySelector('b')!.textContent = `×${bag[held]}`; g.setAttribute('aria-label', `${t().do_bag}: ${nameOf(held)} ×${bag[held]}`); g.title = nameOf(held); }
  const list = [...fx];
  $('works').hidden = !list.length;
  if ($('works').children.length !== list.length || list.some(([id], i) => ($('works').children[i] as HTMLElement).dataset.id !== id)) $('works').replaceChildren(...list.map(([id]) => { const d = document.createElement('div'), c = icon(id); d.dataset.id = id; d.title = nameOf(id); c.className = 'pix'; d.append(c, document.createElement('span')); return d; }));
  list.forEach(([, secs], i) => { $('works').children[i].lastChild!.textContent = String(Math.ceil(secs)); });
  const n = (hall ?? kept)?.cup ?? 0, left = Math.ceil(quick), e = $('glass');
  e.hidden = !n && !left;
  $('gulp').hidden = !n; $('quick').hidden = !left;
  if (n) e.querySelector('img')!.src = picture(n);
  $('quick').querySelector('span')!.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
function drink(): void {
  if (!hall?.cup) return;
  const d = DRINKS[hall.cup - 1];
  hall.drink(); quick = d.secs; sped = d.fast; boost();
  if (prefs.buzz) navigator.vibrate?.(30);
  sing('win'); company?.be(self()); glass();
}
$('gulp').onclick = () => { drink(); (document.activeElement as HTMLElement | null)?.blur(); };
$('bankShut').onclick = () => { sing('back'); lift(); };
// Whatever a browser does not tell, such as after it was put aside.
document.addEventListener('visibilitychange', () => { if (!document.hidden) { bank.show(); scored(); if (now === 'hallway' && !game) due(); } });

// ---- alone or together ----------------------------------------------------------------------------
/** What one would like to play with the others, whether one is choosing that in the list, and what the others were told of where one is. */
let wish = '', picking = false, denned = false;
/** When one was asked whether one really wants to leave. */
let asked = -Infinity;
/** One waits with the others for a game, or is in one that began there. */
const dens = (): boolean => !!company && (now === 'den' || (now === 'shelf' && picking));
/** The game into which one takes the others, until one is in it oneself. */
let calls = '';
const den = new Den({
  company: () => company, portrait: (e, id) => portrait(e, id), art: (id) => art(id), over: (id) => talk.over(id), talks: (id) => talk.talks(id), say: toast, dress: () => dress(),
  wish(id) { wish = id; company?.be(self()); },
  browse() { picking = true; came = 'title'; list('games', wish || prefs.last); },
  play(id, all) { calls = all ? id : ''; location.hash = id; },
});
$('denHall').onclick = () => enter();
$('denLock').onclick = () => { company?.lock(!company.locked); };
$('denChat').onclick = () => chat(); $('denMic').onclick = () => void talk.mic();
/** Somebody has pressed start. Whoever waits comes along, and whoever does something else only hears of it. */
function starts(from: number, id: string): void {
  const m = company?.all.find((o) => o.id === from), g = GAMES.find((o) => o.id === id);
  if (!m) return;
  if (!g) return toast(t().version);
  toast(put(t().denBegun, { name: `P${m.id + 1} ${m.name}`, game: g.name[prefs.lang] }));
  if (game || !dens()) return;
  if (over.length || now !== 'den') go('den');
  wish = id;
  location.hash = id;
}
let company: Company | null = null, busy = false;
nameField(document.querySelector('#robe .name')!).querySelector('button')!.dataset.deed = 'dice'; tintRow(document.querySelector('#robe .tints')!).dataset.deed = 'tint';
$('solo').onclick = () => { closet.drop(); leaveAll(); enter(); };
$('multi').onclick = () => { closet.drop(); meet('modes'); };
/** Where one was before one looked for friends. One can also do that when one is in the hall already. */
let metFrom: 'title' | 'modes' | 'hallway' = 'modes';
function meet(from: typeof metFrom): void { if (!canMeet) return toast(t().netOnly); metFrom = from; go('party'); typed = ''; code(); const sees = near.look(true); $('wayTabs').hidden = !sees; $('joinName').hidden = sees; byNear(sees); housed(); say(sees ? t().nearHow : t().sameNet); }
/** The rooms that are there, where they can be seen, or the letters of a code. */
function byNear(list: boolean): void { $('near').hidden = !list; $('typing').hidden = list; $('byList').setAttribute('aria-pressed', String(list)); $('byCode').setAttribute('aria-pressed', String(!list)); }
const near: Near = new Near((r, locked) => {
  if (busy) return;
  if (r.no) { say(t()[r.no]); return sing('back'); }
  if (!locked) return void meetUp(r.code);
  // One sees it, but has to have been told the code.
  byNear(false); typed = ''; code(); say(put(t().nearAsk, { name: r.name })); $('pads').querySelector('button')!.focus({ preventScroll: true });
});
$('byList').onclick = () => byNear(true); $('byCode').onclick = () => byNear(false);
$('multi').hidden = !canMeet;
if (!canMeet) { $('askWay').lastElementChild!.setAttribute('data-t', 'solo'); $('askWay').querySelector('[data-do=two]')!.remove(); }
const say = (text: string): void => { $('partySay').textContent = text; };
let typed = '';
const code = (): void => all$('#code i').forEach((e, i) => { e.textContent = typed[i] ?? ''; e.classList.toggle('at', i === typed.length); });
$('code').querySelector('button')!.onclick = () => type('⌫');
for (const c of 'BCDFGHJKMNPQRSTVWXZ23456789') { const b = document.createElement('button'); b.textContent = c; b.onclick = () => type(c); $('pads').append(b); }
function type(c: string): void {
  if (busy) return;
  sing('tick');
  byNear(false);
  typed = c === '⌫' ? typed.slice(0, -1) : (typed + c).slice(0, 4);
  code();
  if (typed.length === 4) void meetUp(typed);
}
$('host').onclick = () => void meetUp(house?.code ?? '');
/** The server on this computer. It is there without a window too, so it is asked for when the page opens. */
const server = window.lobbyServer ?? null;
let house: House | null = null;
function housed(): void {
  $('hostName').textContent = house ? put(t().servedAt, { code: house.code }) : t().host;
  $('hostLine').textContent = house ? put(t().servedLine, { n: house.people }) : t().hostLine;
  $('host').textContent = house ? t().goIn : t().hostDo;
  $('serve').textContent = house ? t().serveStop : t().serve;
  $('serveLine').textContent = t().serveLine;
  $('serveLock').hidden = !house || !near.sees; $('serveLock').textContent = house?.lock ? t().unlock : t().lock;
  $('serve').hidden = !server; $('serveLine').hidden = !server || !!house;
}
server?.on((now) => { house = now; housed(); });
void server?.now().then((now) => { house = now; housed(); });
$('serveLock').onclick = () => { if (busy || !house) return; const on = !house.lock; void server?.lock(on); say(on ? t().lockOn : t().lockOff); };
$('serve').onclick = async () => {
  if (busy || !server) return;
  busy = true; sing('tick');
  try {
    if (house) { await server.stop(); say(t().serveOff); }
    else {
      say(t().serving);
      const s = await server.start({ name: self().name, room: `Browsiege {code} (${put(t().people, { n: '{n}' })})`, open: t().openHall, stop: t().serveStop, quit: t().quit });
      if ('no' in s) { say(s.no === 'blocked' ? t().blocked : t().offline); sing('back'); } else { house = s; housed(); say(put(t().serveOn, { code: s.code })); }
    }
  } catch { say(t().offline); }
  busy = false;
};
/** Opens a room, or goes into the one with this code. */
async function meetUp(to: string): Promise<void> {
  if (busy) return;
  busy = true;
  say(to ? t().joining : t().opening);
  let last = new Map<number, string>(), room = '';
  try {
    const with_ = { mates() {
      if (!company) return;
      const names = new Map(company.all.filter((m) => m.id !== company!.me).map((m) => [m.id, m.name]));
      // Among many that would never stop.
      const few = names.size < MANY;
      if (few) for (const [id, name] of names) if (!last.has(id)) { sing('come'); toast(put(t().came, { name: `P${id + 1} ${name}` })); }
      if (few) for (const [id, name] of last) if (!names.has(id)) { sing('go'); toast(put(t().left, { name: `P${id + 1} ${name}` })); }
      last = names;
      // Whoever takes over opens the door at another address.
      if (room && company.code !== room) toast(put(company.served ? t().movedCode : t().newCode, { code: company.code }));
      room = company.code;
      looks(); talk.mates();
      table?.changed();
    }, at: (id: number, p: { x: number; z: number; y: number; way: number; moves: boolean }) => { spots.set(id, p); hall?.place(id, p.x, p.z, p.way, p.moves, p.y); }, did(id: number, what: string, n: number) {
      if (what === 'confetti' || what === 'rocket') { hall?.burst(id, what); if (strolls()) sing(what === 'rocket' ? 'rocket' : 'pop', 0.6); return; }
      const m = company?.all.find((o) => o.id === id);
      if (m && !game) toast(words('friend', { name: `P${id + 1} ${m.name}`, what: wearOf(what) ? nameOf(what) : called(what, n) }));
      if (what === 'jackpot') hall?.burst(id, 'confetti');
    }, starts, table(from: number, id: string, data: unknown) { table?.heard(from, id, data); },
    ended() { company = null; refit(); table?.over(); table = null; talk.join(null); if (talking()) lift(); looks(); if (!game && (now === 'den' || picking)) go('title'); toast(t().hostLeft); } };
    company = to ? await Company.join(to, self(), with_) : await Company.open(self(), with_);
    room = company.code;
    last = new Map(company.all.filter((m) => m.id !== company!.me).map((m) => [m.id, m.name]));
    busy = false;
    talk.join(company);
    if (keeps.mine) toast(maker('room'));
    refit();
    // Whoever is in the hall already stays where they are.
    wish = ''; denned = false;
    if (metFrom === 'hallway') { looks(); go('hallway'); } else if (metFrom === 'title') { looks(); go('den'); } else enter();
    if (!to && metFrom !== 'title') toast(put(t().opened, { code: company.code }));
  } catch (e) { const why = Company.why(e); say(why === 'solo' || why === 'game' ? t().offline : t()[why]); typed = ''; code(); busy = false; sing('back'); }
}
function leaveAll(): void { talk.join(null); company?.leave(); company = null; table?.over(); table = null; looks(); refit(); }
/** The friends who have the same game open, for the game in the frame. */
let table: Seated | null = null;
Object.defineProperty(window, 'lobbyTable', { get: () => table });
addEventListener('pagehide', () => { if (company) leaveAll(); });

/** Where the others said last that they are. The hall forgets it while a game has the machine to itself. */
const spots = new Map<number, { x: number; z: number; y: number; way: number; moves: boolean }>();
/** The names over the heads, the number and the colour of everybody. */
const heads = new Map<number, HTMLElement>();
/** As many names as are shown where there are more people than MANY. */
const NAMES = 10;
function tags(): void {
  const mates = company ? company.all : [{ ...self(), id: 0, tint: prefs.tint, away: false }], here = new Set<number>(), mine = company?.me ?? 0;
  for (const m of mates) {
    const id = m.id === mine ? -1 : m.id;
    here.add(id);
    let e = heads.get(id);
    if (!e) { e = document.createElement('span'); e.append(document.createElement('b'), document.createElement('i')); (e.lastChild as HTMLElement).style.fontStyle = 'normal'; $('heads').append(e); heads.set(id, e); }
    const g = GAMES.find((o) => o.id === m.in);
    e.style.setProperty('--c', TINTS[m.tint]);
    // Whoever waits outside is not in the hall.
    e.hidden = m.den && id >= 0;
    e.firstChild!.textContent = `P${m.id + 1}`;
    e.lastChild!.textContent = m.name + (g && id >= 0 ? ` (${put(t().playing, { game: g.name[prefs.lang] })})` : '');
    e.classList.toggle('away', m.away); e.classList.toggle('talks', talk.talks(m.id));
    const words = company ? talk.over(m.id) : '', b = e.querySelector('em');
    if (!words) b?.remove(); else { const at = b ?? document.createElement('em'); at.textContent = words; if (!b) e.firstChild!.after(at); }
    if (id >= 0 && m.den) { spots.delete(id); hall?.unfriend(id); } else if (id >= 0) hall?.friend(id, CAST[m.hero].row, m.tint, m.away, m.cup, m.on, m.has);
  }
  for (const [id, e] of heads) if (!here.has(id)) { e.remove(); heads.delete(id); spots.delete(id); hall?.unfriend(id); }
  $('heads').hidden = !prefs.tags;
  $('room').hidden = $('micBtn').hidden = !company; $('chatBtn').hidden = !company || !prefs.chat; $('meet').hidden = !!company || !canMeet;
  for (const b of ['micBtn', 'denMic']) $(b).setAttribute('aria-pressed', String(talk.live));
  $('denChat').hidden = !prefs.chat; $('denHall').hidden = broken;
  if (now === 'den' && !game) den.show();
  for (const e of all$('.count')) { e.hidden = !talk.unread; e.textContent = String(Math.min(99, talk.unread)); }
  beside();
  if (company) { $('room').querySelector('b')!.textContent = company.code; $('room').querySelector('span')!.textContent = put(t().people, { n: mates.length }); $('room').setAttribute('aria-label', `${t().room} ${company.code}`); }
}

// ---- what the people in a room write and say -------------------------------------------------------
const talk: Talk = new Talk({
  say: toast, sing: (n) => { if (!game) sing(n); }, portrait: (e, id) => portrait(e, id), shown: () => { tags(); if (!over.includes('talk')) return; const live = talk.live; if ($('talkMic').getAttribute('aria-pressed') !== String(live)) talk.show(); },
  rows: () => set.talk({ on: talk.live, set: (on) => void talk.mic(on) }), open: () => talking(),
  leave() { lift(); leaveAll(); if (now === 'den' && !game) go('title'); hint(); toast(t().leftRoom); }, gathers: () => !game && now === 'hallway',
});
$('talkDen').onclick = () => go('den');
const ask = new Ask({ sing, about(id) { choosing(games.find((g) => g.id === id)!); sing('pick'); about(); }, art: (id) => art(id) });
$('askShut').onclick = $('helpShut').onclick = $('talkShut').onclick = () => back();
$('helpAsk').onclick = () => { lift(); lay('ask'); ask.open(); };
$('helpBank').onclick = () => { lift(); money(); };
$('helpMeet').onclick = () => { if (!canMeet) return toast(t().netOnly); lift(); if (company) chat('room'); else meet('hallway'); };
$('meet').onclick = () => meet('hallway'); $('room').onclick = () => chat('room'); $('chatBtn').onclick = () => chat('chat');
$('micBtn').onclick = () => { void talk.mic(); $('micBtn').blur(); };
/** In the middle of a game too. A finger does not want its keyboard at once. */
function chat(tab: Talk['tab'] = prefs.chat ? 'chat' : 'voice'): void {
  if (!company || over.includes('talk')) return;
  lay('talk'); talk.go(tab);
  if (game) { quiets = within(frame?.contentWindow).map(idlePads); rouse(); }
  if (tab === 'chat' && prefs.chat) { if (pad.active) $('phrases').querySelector('button')!.focus({ preventScroll: true }); else if (!touch.matches) $('line').focus({ preventScroll: true }); }
}
let quiets: (() => void)[] = [];
/** Back into the game that one has written over. */
function goOn(): void { for (const f of quiets) f(); quiets = []; frame?.focus(); frame?.contentWindow?.focus(); }
/** The button at the edge of a game, which one can push out of the way. It is red while the microphone is open. */
const aside = $('aside');
function beside(): void { aside.hidden = !company || !game || over.includes('talk'); aside.classList.toggle('live', talk.live); }
{ let from: { x: number; y: number; moved: boolean } | null = null;
  aside.onpointerdown = (e) => { from = { x: e.clientX, y: e.clientY, moved: false }; aside.setPointerCapture(e.pointerId); };
  aside.onpointermove = (e) => {
    if (!from || (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 10)) return;
    from.moved = true;
    const right = e.clientX > innerWidth / 2, y = `${Math.round((Math.max(24, Math.min(innerHeight - 24, e.clientY)) / innerHeight) * 100 - 2200 / innerHeight)}%`;
    for (const o of [aside, $('feed')]) { o.classList.toggle('right', right); if (game) o.style.top = y; }
  };
  aside.onclick = () => { const moved = from?.moved; from = null; if (!moved) chat(); };
}
/** A game has the keys and the gamepad to itself, but for one key that no game uses and both sticks pressed at once. */
const heardBy = new WeakSet<Window>();
function listens(): void {
  if (!company || !game || !wait.hidden || over.includes('talk')) return;
  for (const w of within(frame?.contentWindow)) if (!heardBy.has(w)) { heardBy.add(w); w.addEventListener('keydown', (e) => { if (e.code !== 'Backquote' || e.repeat || !company) return; e.preventDefault(); e.stopImmediatePropagation(); chat(); }, true); }
  try { if (Array.from(navigator.getGamepads?.() ?? []).some((p) => p?.buttons[10]?.pressed && p.buttons[11]?.pressed)) chat(); } catch { /* Then there is none. */ }
}
/** The keyboard of a phone covers the lower part of the page without telling it. */
visualViewport?.addEventListener('resize', () => { const kb = Math.max(0, innerHeight - visualViewport!.height - visualViewport!.offsetTop); root.style.setProperty('--kb', `${kb > 80 ? kb : 0}px`); document.body.classList.toggle('typing', kb > 80); });
// A phone in a pocket does not listen.
if (IN_APP) document.addEventListener('visibilitychange', () => { if (document.hidden && talk.live) void talk.mic(false); });

// ---- all games, and the mods ----------------------------------------------------------------------
interface Tile { id: string; kind: string; e: HTMLElement; name(): string; line(): string; cover(): string; act(): string; run(): void }
const main = $('games'), me = document.createElement('i');
me.className = 'who';
function tile(id: string, paint: string, ink: string, href = ''): HTMLElement {
  const e = document.createElement(href ? 'a' : 'button'), img = new Image(640, 386);
  e.id = `go-${id}`; if (href) (e as HTMLAnchorElement).href = href;
  e.style.setProperty('--p', paint); e.style.setProperty('--i', ink);
  img.alt = ''; img.draggable = false; img.loading = 'lazy';
  e.append(img, document.createElement('b'));
  main.append(e);
  return e;
}
const art = (id: string): string => `art/${id}-${prefs.lang}.webp`;
const games: Tile[] = GAMES.map((g) => ({ id: g.id, kind: g.kind, e: tile(g.id, g.paint, g.ink, `#${g.id}`), name: () => g.name[prefs.lang], line: () => g.line[prefs.lang], cover: () => art(g.id), act: () => t().play, run: () => { location.hash = g.id; } }));
const cityAt = (): string => `https://daiyanze.github.io/browsiege/${prefs.lang === 'zh' ? '' : `${prefs.lang}/`}games.html#city`;
const outside = (href: string): void => { window.open(href, '_blank', 'noopener'); };
if (!IN_APP) games.push({ id: 'city', kind: 'out', e: tile('city', '#16264a', '#fff', cityAt()), name: () => t().city, line: () => t().cityLine, cover: () => art('city'), act: () => t().visit, run: () => outside(cityAt()) });
const PAINTS = ['#93424a', '#2f7de1', '#8a5bd0', '#2f9e77'];
const mods: Tile[] = (IN_APP ? [] : [{ id: 'plain', name: null, about: null }, ...MODS]).map((m, i) => ({ id: `mod-${m.id}`, kind: 'mod', e: tile(`mod-${m.id}`, PAINTS[i % PAINTS.length], '#fff', `#mod-${m.id}`), name: () => m.name?.[prefs.lang] ?? t().modPlain, line: () => m.about?.[prefs.lang] ?? t().modPlainLine, cover: () => `art/mod-${m.id}.jpg`, act: () => t().play, run: () => { location.hash = `mod-${m.id}`; } }));
let shelf: 'games' | 'mods' = 'games', kind: Kind = 'all', under: Tile = games[0];
const tiles = [...games, ...mods];
const book = new Pages($('shelf'), () => (innerHeight < 480 ? { min: 150, max: 260, tall: 0.603, foot: 0, gap: 14 } : innerWidth < 760 ? { min: 136, max: 340, tall: 0.603, foot: 0, gap: 14 } : { min: 230, max: 430, tall: 0.603, foot: 0, gap: 26 }), (byHand) => {
  if (byHand) sing('move');
  if (byHand || !book.shown.includes(under.e)) land(book);
});
/** After a page is turned: what was in the same corner of the page before. */
function land(p: Pages, side = 0): void {
  const all = p.shown, was = document.activeElement, old = p.has(was) ? was as HTMLElement : null;
  if (!all.length) return;
  const to = side < 0 ? all[Math.min(all.length, p.cols) - 1] : all[0];
  if (p === book) choosing(tiles.find((x) => x.e === to)!);
  // Whoever leafs with a button stays on it.
  if (old || was === document.body) to.focus({ preventScroll: true });
}
/** The tile that one is at: the animal stands on it, and its picture fills the room behind. */
function choosing(x: Tile): void {
  under = x;
  for (const o of tiles) o.e.classList.toggle('under', o === x);
  x.e.append(me);
  for (const e of all$<HTMLImageElement>('.haze')) { const src = x.cover(); if (e.getAttribute('src') !== src) e.src = src; }
  for (const id of ['start', 'factGo']) $(id).querySelector('span')!.textContent = picking ? t().denThis : x.act();
}
/** Opens it, or only says to the others in the room that one would like to play it. */
function runs(x: Tile): void { if (!picking) return x.run(); wish = x.id; company?.be(self()); go('den'); }
for (const x of tiles) {
  x.e.onfocus = () => { if (under !== x) { choosing(x); sing('move', 0.6); } };
  x.e.onpointerenter = (e) => { if (e.pointerType === 'mouse' && under !== x) choosing(x); };
  // A finger first gets to read what it is.
  let finger = false;
  x.e.onpointerdown = (e) => { finger = e.pointerType !== 'mouse'; };
  x.e.onclick = (e) => { e.preventDefault(); if (under !== x) choosing(x); sing('pick'); if (e.detail && (finger || touch.matches)) return about(); runs(x); };
}
$('start').onclick = () => { sing('pick'); runs(under); };
$('about').onclick = () => { sing('pick'); about(); };
$('factGo').onclick = () => { sing('pick'); const x = under; while (over.length) lift(); runs(x); };

/** Everything about the game one is at: a film of it, how it goes and with what one plays it. */
function about(): void { lay('facts'); facts(); $('factGo').focus({ preventScroll: true }); }
function facts(): void {
  const x = under, id = x.kind === 'mod' ? 'tide' : x.id, by = pad.active ? 'pad' : touch.matches ? 'touch' : 'keys', rows = controlsOf(id, by, pad);
  $('factName').textContent = x.name(); $('factLine').textContent = x.line(); $('factHow').textContent = howOf(id);
  $('factBest').textContent = GAMES.some((g) => g.id === x.id) ? board.told(x.id) : '';
  $('factHead').hidden = !rows.length;
  $('factKeys').replaceChildren(...rows.map((r) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = r.does; for (const w of r.with) { const i = document.createElement(r.plain ? 'span' : 'i'); if (!r.plain) i.className = 'cap'; i.textContent = w; b.append(i); } d.append(a, b); return d; }));
  reel(id === 'city' ? '' : id, x.cover());
}
/** Runs the film of a game, or none, so that nothing goes on behind a game. */
function reel(id: string, still = ''): void {
  const v = $<HTMLVideoElement>('reel'), src = id && `film/${id}-${prefs.lang === 'zh' ? 'zh' : 'en'}.mp4`;
  if (still) v.poster = still;
  if ((v.getAttribute('src') ?? '') === src) return;
  if (!src) { v.pause(); v.removeAttribute('src'); v.load(); return; }
  v.src = src;
  if (!prefs.calm) void v.play().catch(() => { /* Then its picture stays. */ });
}
const tabs = KINDS.map((k) => { const b = document.createElement('button'); b.onclick = () => { sing('move'); sort(k, null, Math.sign(KINDS.indexOf(k) - KINDS.indexOf(kind))); }; $('kinds').append(b); return b; });
function sort(k: Kind, at: Tile | null = null, from = 0): void {
  kind = k;
  KINDS.forEach((n, i) => tabs[i].setAttribute('aria-pressed', String(n === k)));
  const now = shelf === 'mods' ? mods : games.filter((g) => (k === 'all' || g.kind === k) && !(picking && g.kind === 'out'));
  book.set(now.map((x) => x.e), from);
  for (const x of tiles) if (!now.includes(x)) x.e.hidden = true;
  const to = at && now.includes(at) ? at : now[0];
  book.show(to.e);
  choosing(to);
}
function list(what: 'games' | 'mods', at = ''): void {
  shelf = what;
  time();
  go('shelf');
  $('shelf').setAttribute('aria-label', what === 'mods' ? t().modTitle : t().list);
  $('shelfName').textContent = what === 'mods' ? 'Mod' : t().list;
  $('cats').classList.toggle('none', what === 'mods');
  $('file').hidden = $('guide').hidden = what !== 'mods';
  hint();
  sort('all', tiles.find((x) => x.id === (at || (what === 'games' ? hall?.here?.of ?? prefs.last : ''))) ?? null);
  under.e.focus({ preventScroll: true });
}
$('guide').onclick = () => outside(`https://daiyanze.github.io/browsiege/${prefs.lang === 'zh' ? '' : `${prefs.lang}/`}mod-guide.html`);
const own = $<HTMLInputElement>('own');
$('file').onclick = () => own.click();
own.onchange = async () => {
  const f = own.files?.[0];
  own.value = '';
  if (!f) return;
  (window as unknown as { lobbyMod: object }).lobbyMod = { text: await f.text(), script: f.name.endsWith('.js'), key: `file:${f.name}` };
  location.hash = 'mod-own';
};

// ---- a game --------------------------------------------------------------------------------------
const wait = $('wait');
let frame: HTMLIFrameElement | null = null, clock = 0;
/** Whether the step to this game is in the history, so that closing it takes that step back. */
let stepped = false;
function wanted(): Game | null {
  const id = location.hash.slice(1), g = GAMES.find((o) => o.id === id), m = mods.find((o) => o.id === id);
  if (g) return { id, page: `${id}.html`, name: g.name[prefs.lang], paint: g.paint, ink: g.ink, cover: art(id) };
  if (m || (id === 'mod-own' && 'lobbyMod' in window)) return { id, page: `mod.html#${id.slice(4)}`, name: m?.name() ?? t().modOwn, paint: '#35203a', ink: '#ffe9c7', cover: `art/${m?.id ?? 'mod-plain'}.jpg` };
  return null;
}
function open(g: Game): void {
  if (frame) remove();
  game = g;
  if (GAMES.some((o) => o.id === g.id)) { prefs.last = g.id; save(); }
  company?.be(self());
  // Only now, so that whoever takes the others along also sits down first and leads at the table.
  if (calls === g.id) company?.start(g.id);
  calls = '';
  outer?.game(g.id);
  wait.querySelector('img')!.src = g.cover;
  wait.style.background = g.paint; wait.style.color = g.ink;
  wait.querySelector('b')!.textContent = g.name;
  // For the way back, where there is no time to fetch it.
  $('veil').querySelector('img')!.src = behind();
  $('news').textContent = `${t().loading}…`;
  $('again').hidden = true;
  $('load').hidden = $('slow').hidden = false;
  veiled++; $('veil').hidden = true;
  wait.hidden = false;
  fill();
  const id = ++opened, calm = still();
  if (calm) { layers(); giveUp(); return run(g); }
  // The colour of the game spreads from where one has pressed. Only then the hall is given up and the game may take all there is.
  const from = (now === 'shelf' && !over.length ? under.e : now === 'hallway' && !signs.hidden ? signs : document.documentElement).getBoundingClientRect(), x = from.left + from.width / 2, y = from.top + from.height / 2;
  document.body.classList.add('opening');
  layers();
  wait.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px at ${x}px ${y}px)`] }, { duration: 340, easing: 'ease-in' });
  wait.querySelector('img')!.animate({ scale: ['.55', '1'] }, { duration: 460, easing: 'cubic-bezier(.2,1.3,.4,1)' });
  setTimeout(() => { if (id !== opened || game !== g) return; document.body.classList.remove('opening'); giveUp(); run(g); }, 350);
}
/** Counts how often a game was opened, as another may have been asked for meanwhile. */
let opened = 0, filling = 0;
const bar = new Filling($('load')), home = new Filling($('homing'));
/** How much of the game has come: the page, and then everything that it asks for. When most is there it starts, and the page is busy. */
function fill(): void {
  clearInterval(filling);
  mine($('load').querySelector('.who')!);
  bar.begin(0.7);
  filling = window.setInterval(() => {
    try {
      const w = frame!.contentWindow!, d = w.document, all = d.location.href === 'about:blank' ? [] : Array.from(d.querySelectorAll<HTMLElement>('script[src], link[rel=stylesheet], img[src]')).map((e) => (e as HTMLScriptElement).src || (e as HTMLLinkElement).href);
      const here = new Set((w.performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((e) => e.responseEnd).map((e) => e.name));
      if (all.length && all.filter((u) => here.has(u)).length * 2 >= all.length) bar.toward(0.94);
    } catch { /* It is not there yet, or not ours to look into. */ }
    bar.tell();
  }, 90);
}
function run(g: Game): void {
  table = company && GAMES.some((o) => o.id === g.id) ? new Seated(company, g.id, (team) => talk.hush(team)) : null;
  const f = frame = document.createElement('iframe');
  f.title = g.name;
  f.allow = 'autoplay; gamepad; fullscreen';
  f.style.background = g.paint;
  f.onload = () => {
    if (f !== frame) return;
    // A page that is not one of ours, such as the server's own for an error.
    let ours = false;
    try { ours = !!f.contentWindow!.lobbyBack; } catch { /* It is not. */ }
    if (!ours) return sorry();
    clearTimeout(clock);
    clearInterval(filling); void bar.full().then(() => bar.tell());
    const id = opened, ready = (): void => {
      if (f !== frame || id !== opened) return;
      if (still()) { wait.hidden = true; return; }
      // The curtain goes up. This runs beside the game, which is busy with its first picture.
      wait.animate({ transform: ['translateY(0)', 'translateY(-101%)'] }, { duration: 380, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' }).finished.then((a) => { if (f === frame && id === opened) wait.hidden = true; a.cancel(); }, () => {});
    };
    if (still()) ready(); else setTimeout(ready, 240);
    rests(true);
    f.focus();
    f.contentWindow!.focus();
  };
  clock = window.setTimeout(sorry, 45000);
  f.src = `games/${g.page}`;
  $('stage').append(f);
}
function sorry(): void { clearTimeout(clock); clearInterval(filling); $('load').hidden = $('slow').hidden = true; $('news').textContent = t().failed; $('again').hidden = false; $('again').focus(); }
/** A frame that goes takes the focus of the whole page with it. Without it the hall would think that another window is in front, and rest. */
function remove(): void { opened++; clearTimeout(clock); clearInterval(filling); document.body.classList.remove('opening'); for (const a of wait.getAnimations()) a.cancel(); const front = document.hasFocus(); frame?.remove(); frame = null; if (front) window.focus(); table = null; talk.hush(''); wake(); }
function close(): void {
  const was = game;
  if (over.includes('talk')) { over = []; before.length = 0; quiets = []; }
  remove();
  // The bar is there before anything else, as what follows keeps the page busy.
  if (was) unveil();
  game = null;
  wait.hidden = true;
  if (wanted()) { if (stepped) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
  stepped = false;
  outer?.game('');
  company?.be(self());
  bank.show(); scored();
  if (now === 'hallway' && was) { if (trying) { go('hallway'); return; } due(); const at = shopIn ? lastAt : was.id; if (kept) kept.at = at; else hall?.stand(at); go('hallway'); return; }
  if (now === 'den') return go(company ? 'den' : 'title');
  // Whoever came by an address with a game in it sees the others next.
  if (now !== 'shelf') return list(was!.id.startsWith('mod-') ? 'mods' : 'games', was!.id);
  layers();
  under.e.focus({ preventScroll: true });
}
/** Counts how often one came back, as another game may have been opened meanwhile. */
let veiled = 0;
/** The picture of where one is going: the hall, or one's own shop. */
const behind = (): string => (shopIn ? 'art/own.webp' : `art/hall-${prefs.lang}.webp`);
/** Back from a game, or over to one's own shop: the same bar, until the hall is there again and has been drawn, as its first picture takes long too. */
function unveil(text = t().returning): void {
  const v = $('veil'), id = ++veiled, start = performance.now();
  for (const a of v.getAnimations()) a.cancel();
  mine($('homing').querySelector('.who')!);
  v.querySelector('img')!.src = behind();
  v.querySelector('p')!.textContent = `${text}…`;
  v.hidden = false;
  home.begin(0.94);
  let seen = 0;
  const see = (): void => {
    if (id !== veiled) return;
    const late = performance.now() - start;
    home.tell();
    // The list needs no hall, so there the bar only runs through.
    const waits = !$('view').hidden && !broken && (making || (!hall && late < 4000));
    if (waits) seen = 0; else seen++;
    if (waits || seen < 4 || late < 200) { requestAnimationFrame(see); return; }
    void home.full().then(() => {
      if (id !== veiled) return;
      home.tell();
      if (still()) { v.hidden = true; return; }
      v.animate({ clipPath: ['circle(75% at 50% 50%)', 'circle(0% at 50% 50%)'] }, { duration: 300, easing: 'ease-out' }).finished.then(() => { if (id === veiled) v.hidden = true; }, () => {});
    });
  };
  // Where it goes is known only now.
  queueMicrotask(() => { v.querySelector('b')!.textContent = now === 'shelf' ? t().list : shopIn ? tells(STAGES[arcade.stage].id) : t().title; });
  requestAnimationFrame(see);
}
$('again').onclick = () => game && open(game);
$('out').onclick = close;
addEventListener('message', (e) => { if (frame && e.source === frame.contentWindow && (e.data as { lobby?: string } | null)?.lobby === 'back') close(); });
addEventListener('hashchange', () => {
  const g = wanted();
  if (g?.id === game?.id) return;
  if (g) { stepped = true; return open(g); }
  // The browser's own step back. A running game pauses first, and the next step leaves it.
  let free = true;
  try { free = frame?.contentWindow?.lobbyBack?.() ?? true; } catch { /* It cannot be asked. */ }
  if (free) close(); else location.hash = game!.id;
});

// ---- words ---------------------------------------------------------------------------------------
function show(): void {
  root.lang = LANGS[prefs.lang][0];
  document.title = `Browsiege | ${t().title}`;
  for (const e of all$('[data-t]')) e.textContent = t()[e.dataset.t as Key];
  for (const e of all$('[data-label]')) e.setAttribute('aria-label', t()[e.dataset.label as Key]);
  $('view').setAttribute('aria-label', t().title);
  KINDS.forEach((k, i) => { tabs[i].textContent = t()[k]; });
  $('shelfName').textContent = shelf === 'mods' ? 'Mod' : t().list;
  for (const x of tiles) { x.e.querySelector('img')!.src = x.cover(); x.e.querySelector('b')!.textContent = x.name(); }
  if (!IN_APP) (games[games.length - 1].e as HTMLAnchorElement).href = cityAt();
  for (const f of faces) f.querySelector('span')!.textContent = CAST[f.dataset.hero!].name[prefs.lang];
  choosing(under); if (over.includes('facts')) facts();
  housed(); looks(); bank.show(); talk.show(); if (over.includes('ask')) ask.show();
  for (const e of all$('[data-m]')) { const text = maker(e.dataset.m as 'title'); if (e.matches('button:not(:has(span))') || !e.matches('button')) e.textContent = text; }
  for (const e of all$('[data-mlabel]')) e.setAttribute('aria-label', maker(e.dataset.mlabel as 'title'));
  $('ownShop').textContent = tells('title'); if (over.includes('books')) books.show(); hud();
  studio.show(); if (over.includes('keeps')) keeps.show(); if (keeps.editing >= 0) naming();
  $('helpName').textContent = COIN_WORDS[prefs.lang].desk; drinks.show(); board.show(); closet.show(); shop.show(); pack.show(); $('eats').lastElementChild!.textContent = words('eats'); luck.show(); glass();
  hint();
  sign(true);
}
const touch = matchMedia('(hover: none) and (pointer: coarse)');
const padFor = (d: PadDoes) => { const b = prefs.pads[d]; return b === 'yes' ? pad.yes : b === 'no' ? pad.no : b; };
/** A line of words in which `{key}` is shown as a key. */
function keyed(e: HTMLElement, text: string, caps: Record<string, string | string[]>): void {
  e.replaceChildren(...text.split(/\{(\w+)\}/).flatMap((s, i): (string | HTMLElement)[] => (i % 2 ? [caps[s] ?? pad.cap(s as PadCap)].flat().map((c) => { const k = document.createElement('i'); k.className = 'cap'; k.textContent = c; return k; }) : [s])));
}
/** The names of the keys, or of the buttons if there is a gamepad in somebody's hands. */
function hint(): void {
  const by = pad.active, k = prefs.keys, walk = [k.up, k.left, k.down, k.right].map(capOf);
  const caps = Object.fromEntries((Object.keys(PADS) as PadDoes[]).map((d) => [d, pad.cap(padFor(d))]));
  if (!hall && !broken) $('tip').textContent = `${t().loading}…`; else if (shopIn && (by || !touch.matches)) keyed($('tip'), tells('walk'), by ? { ...caps, walk: pad.cap('lstick'), doors: caps.chat, desk: caps.list, make: caps.mic } : { walk, doors: capOf(k.chat), desk: capOf(k.list), make: capOf(k.mic) }); else if (by) keyed($('tip'), t().walkPad, caps); else if (touch.matches) $('tip').textContent = t().walkTouch; else keyed($('tip'), t().walk, { walk, who: capOf(k.who), list: capOf(k.list), jump: capOf(k.jump) });
  $('mini').hidden = !prefs.map || !hall;
  if (!$('mini').hidden) small();
  for (const e of all$('[data-key]')) { const d = e.dataset.key as PadDoes; e.textContent = by ? caps[d] : touch.matches ? '' : capOf(k[d]); }
  // The rows at the bottom and beside the categories: what is in one's hands. A finger needs none of it.
  document.body.classList.toggle('finger', !by && touch.matches);
  for (const [k, key, button] of [['yes', '↵', 'yes'], ['no', 'Esc', 'no'], ['less', 'Q', 'l1'], ['more', 'E', 'r1'], ['cross', '↑↓←→', 'cross'], ...Object.entries(DEEDS).map(([d, [, cap, b]]) => [d, cap, b] as const)] as const) for (const e of all$(`[data-do=${k}]`)) e.textContent = e.closest(QUIET) ? '' : by ? (button ? pad.cap(button) : '') : key;
  for (const [k, [, cap, button]] of Object.entries(MAKE)) for (const e of all$(`[data-mk=${k}]`)) e.textContent = by ? pad.cap(button) : cap;
  keyed($('makeHelp'), maker(by ? 'help_pad' : touch.matches ? 'help_touch' : 'help_keys', Object.fromEntries(['move', 'yes', 'tray', 'zoom', 'lstick'].map((k) => [k, `{${k}}`]))), { move: '↑↓←→', yes: by ? pad.cap(pad.yes) : '↵', tray: by ? [pad.cap('l1'), pad.cap('r1')] : ['Q', 'E'], zoom: [pad.cap('l2'), pad.cap('r2')], lstick: pad.cap('lstick') });
  marks();
  if (over.includes('facts')) facts();
}
/** The same for what has no room for a key of its own in the page, and for what is made anew each time. */
function marks(): void {
  for (const [rows, on] of [['#rows', 'set'], ['#askRows', 'ask']]) if (over[over.length - 1] === on) all$(`${rows}>*`).forEach((e, i) => { if (i < 3) e.dataset.deed = `line${i + 1}`; });
  const by = pad.active, bare = !by && touch.matches, hallway = now === 'hallway';
  for (const e of all$('[data-deed]')) {
    const d = e.dataset.deed!, in2 = hallway && e.closest('#hallway');
    const [key, button]: [string, Parameters<typeof pad.cap>[0] | null] = d === 'no' ? ['Esc', 'no'] : d === 'menu' ? ['Esc', 'menu'] : in2 ? [moneyKey() ? capOf(moneyKey()) : '', 'view'] : [DEEDS[d][1], DEEDS[d][2]];
    const cap = bare || !e.matches(NAMED) ? '' : by ? (button ? pad.cap(button) : '') : key;
    if (!cap) delete e.dataset.cap; else if (e.dataset.cap !== cap) e.dataset.cap = cap;
  }
}
/** In the hall the keys are one's own, and this one is for the coins while it does nothing else. */
const moneyKey = (): string => (Object.values(prefs.keys).includes('KeyR') ? '' : 'KeyR');
touch.addEventListener('change', hint);
for (const rows of ['rows', 'askRows']) new MutationObserver(marks).observe($(rows), { childList: true });

// ---- keys and the gamepad ------------------------------------------------------------------------
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** Goes to the next button in that direction. At the edge of a page it turns. */
function move(way: [number, number]): void {
  if (over[over.length - 1] === 'plan') { if (map2.move(way)) { sing('move'); chosen(); } return; }
  const on = top(), at = document.activeElement as HTMLElement, all = all$('a, button, input:not([type=file]), textarea:not([readonly])', on).filter((b) => !b.hidden && !b.matches(ASIDE) && b.getClientRects().length && !(b as HTMLButtonElement).disabled);
  const inside = on.contains(at) && at !== on, pages = on === $('shelf') ? book : robed() ? zoo : on === $('board') ? board.pages : on === $('shop') ? shop.pages : null, tiled = !!pages?.has(at);
  // To the side one stays where one is: the tabs stand on the right above, and the row below begins on the left.
  const bar = (e: Element): Element | null => e.closest('.sorts, .deck'), beside = inside && way[0] ? all.filter((e) => !bar(e) || bar(e) === bar(at)) : all;
  let to = inside ? ahead(beside, at, way) : all.find((b) => 'first' in b.dataset) ?? (pages === book ? under.e : all[0]);
  // From the head of the scoreboard down to the games, which are not right below it.
  if (pages === board.pages && way[1] > 0 && at.closest('#board nav')) to = board.pages.shown.find((e) => e instanceof HTMLButtonElement) ?? to;
  if (pages && tiled && way[0] && !pages.has(to ?? null)) {
    const n = pages.shown.indexOf(at), row = Math.floor(n / pages.cols);
    if (pages.turn(way[0], false)) {
      const row2 = pages.shown.slice(row * pages.cols, (row + 1) * pages.cols), line = row2.length ? row2 : pages.shown.slice(-pages.cols);
      to = way[0] > 0 ? line[0] : line[line.length - 1];
      // Before the first page there is who one is, and before the hall whether one goes alone.
    } else if (way[0] < 0 && to?.closest('#mine')) { if (on.id === 'modes') to = $('solo'); } else return;
  }
  if (!to) return;
  to.focus({ preventScroll: true });
  if (!pages?.has(to)) sing('move', 0.6);
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  const at = document.activeElement as HTMLElement, writes = at instanceof HTMLInputElement || (at instanceof HTMLTextAreaElement && !at.readOnly);
  if (game && wait.hidden && !talking()) return;
  if (e.key === 'Escape') { if (writes) at.blur(); return back(); }
  if (at === $('amount')) { const way = WAYS[e.key]; if (way) { e.preventDefault(); if (way[0]) bank.slide(way[0]); else move(way); } return; }
  if (writes) { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); move(WAYS[e.key]); } return; }
  if (strolls()) { // A key that walks takes the focus off a button first.
    if (e.code !== 'Tab' && at instanceof HTMLButtonElement && e.code !== 'Enter') at.blur();
    if (e.code === moneyKey() && !e.repeat) $('self').click();
    return;
  }
  if (now === 'party' && !over.length && !game) { const c = e.key.toUpperCase(); if (e.key === 'Backspace') return type('⌫'); if (c.length === 1 && 'BCDFGHJKMNPQRSTVWXZ23456789'.includes(c)) return type(c); }
  if (!game || talking()) {
    if ((e.code === 'KeyQ' || e.code === 'KeyE') && turnTab(e.code === 'KeyE' ? 1 : -1)) return;
    if (deed(([code]) => code === e.code)) return;
    if (over[over.length - 1] === 'cast' && e.code === prefs.keys.who) return back();
    if (over[over.length - 1] === 'plan' && e.code === prefs.keys.map) return back();
    if ((now === 'shelf' || now === 'den') && !over.length && e.code === prefs.keys.who) return dress();
  }
  const pages = game ? null : top() === $('shelf') ? book : robed() ? zoo : top() === $('board') ? board.pages : top() === $('shop') ? shop.pages : null;
  if (pages && (e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); pages.turn(e.key === 'PageDown' ? 1 : -1); return; }
  const way = WAYS[e.key];
  if (!way) return;
  e.preventDefault();
  move(way);
});
function byKind(by: number): void { sing('move'); sort(KINDS[(KINDS.indexOf(kind) + by + KINDS.length) % KINDS.length], null, by); under.e.focus({ preventScroll: true }); }
// The buttons all make the same sound. The tiles and the keys have their own.
document.addEventListener('click', (e) => { const b = (e.target as Element).closest('button'); if (b && !b.closest('#books .sorts, #bookBody, #phrases, #talkTabs, #askRows, #askGames, #mateList, #games, #list, #slots, #shopList, #aisles, #pads, #code, .name, .tints, #kinds, .turns, .no, .leaf, #facts .does, #shelf .does') && !['shut', 'boardShut', 'done', 'play', 'bankShut', 'trade', 'drinksShut', 'gulp', 'mini', 'self', 'planShut', 'planGo', 'spin', 'luckShut', 'wearIt', 'shopShut', 'shopBuy', 'shopTake', 'gadget', 'fitDo', 'askMore', 'send', 'talkOld', 'talkNew', 'askShut', 'helpShut', 'talkShut', 'micBtn', 'talkMic', 'denMic', 'bookShut', 'bookAct', 'bookMore', 'bookLess', 'bookNext'].includes(b.id) && !b.classList.contains('back')) sing('pick'); }, true);

// Whoever presses here is here, wherever the focus went.
addEventListener('pointerdown', () => { if (!document.hasFocus()) window.focus(); }, { capture: true, passive: true });
let then = performance.now(), away = false, asleep = false, pulse = 0;
/** After a game, or when it could not be loaded. */
function wake(): void { clearInterval(pulse); clearInterval(ear); rests(false); rouse(); }
let ear = 0;
function rouse(): void { if (asleep) { asleep = false; then = performance.now(); requestAnimationFrame(step); } }
/** A gamepad also works in a window that is not in front. Whoever has just used it is still here. */
let touched = -Infinity;
function felt(time: number): boolean {
  try { if (Array.from(navigator.getGamepads?.() ?? []).some((p) => p?.connected && (p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.3)))) touched = time; } catch { /* Then there is none. */ }
  return time - touched < 10000;
}
const step = (time: number): void => {
  // A game has every picture to itself. Now and then the others in the room are told that one is still there.
  if (game && wait.hidden && !talking()) {
    away = asleep = true;
    clearInterval(pulse); clearInterval(ear);
    if (company) ear = window.setInterval(listens, 120);
    if (company) pulse = window.setInterval(() => { if (company && kept && !dens()) company.walk({ x: kept.me.x, z: kept.me.z, y: kept.me.y, way: kept.me.way, moves: false }); }, 1000);
    return;
  }
  requestAnimationFrame(step);
  // Nobody touches anything for long: the same as behind another window. A thumb that holds its stick still walks.
  pace.calm = !company;
  const dozes = prefs.doze && (!document.hasFocus() || (pace.dozing && !(strolls() && hall?.me.moves))) && !felt(time);
  if (dozes && time - then < 95) return;
  gap = time - then;
  const dt = Math.min(0.1, gap / 1000);
  counted(time);
  then = time;
  // These are few because they are meant to be.
  if (dozes) gap = Infinity;
  if (company && hall && !dens()) company.walk({ x: hall.me.x, z: hall.me.z, y: hall.me.y, way: hall.me.way, moves: hall.me.moves && strolls() });
  pad.read();
  // The button that closed the game is still down.
  if (away) { away = false; return; }
  if (set.waits) return set.read();
  if (studio.active && now === 'make' && !over.length && !game) { if (hall && !making) { studio.read(dt); if (hall && !making && now === 'make') { studio.draw(hall, dt); hall.pace(gap); } } return; }
  if (trying && strolls() && pad.pressed(pad.no)) return arranging();
  if (strolls()) return stroll(dt);
  if (over[over.length - 1] === 'plan' && !game) mapped(dt);
  if (over[over.length - 1] === 'books' && !game && (looked += dt) > 1) { looked = 0; if (arcade.founded) { arcade.real(); if (arcade.news) ends(); else books.tick(); } }
  if (hall && !game && (over.length ? now !== 'shelf' && over.every((o) => THIN.includes(o)) : ['title', 'party'].includes(now))) backdrop(dt);
  if (!pad.active) return;
  if (pad.pressed(pad.no)) return back();
  if (pad.pressed(pad.yes)) { const at = document.activeElement as HTMLElement; if (top().contains(at)) return at === $('amount') ? move([0, 1]) : at instanceof HTMLInputElement ? at.select() : at.click(); return move([0, 1]); }
  if (over[over.length - 1] === 'plan' && pad.pressed(padFor('map'))) return back();
  if (!game || talking()) {
    const by = +pad.pressed('r1') - +pad.pressed('l1');
    if (by && turnTab(by)) return;
    if (deed(([, , b]) => !!b && pad.pressed(b))) return;
    if (over[over.length - 1] === 'set' && pad.pressed('menu')) return back();
    if ((now === 'shelf' || now === 'den') && !over.length && pad.pressed('north')) return dress();
  }
  const way = nudges.read(dt);
  if (way && document.activeElement === $('amount') && way[0]) bank.slide(way[0]); else if (way) move(way);
};
/** Through these one sees the hall, so it goes on. */
const THIN: Over[] = ['bank', 'drinks', 'shop', 'pack', 'help', 'talk'];
/** The hall behind the title. With less motion it hardly needs a picture. */
let rest = 0;
function backdrop(dt: number): void { rest += dt; if (prefs.calm && rest < 0.6) return; hall!.draw(Math.min(0.1, rest)); rest = 0; hall!.pace(gap); }
/** How long the last picture was there, and how many came in the last second. */
let gap = 0, count = 0, since = 0;
function counted(time: number): void {
  count++;
  if (time - since < 1000) return;
  if (prefs.fps) $('fps').textContent = `${Math.round((count * 1000) / (time - since))} FPS`;
  count = 0; since = time;
}

// ---- the hall one walks through ------------------------------------------------------------------
type Do = Does | 'menu';
let view = $<HTMLCanvasElement>('view');
const ways = $('ways'), signs = $('sign');
let hall: Hall | null = null, making = false, broken = false, thing: Place | null = null, sat: Chair | null = null, drawn = 0;
/** What is still true of the hall when it is not there. `at` is where one stands next. */
let kept: { me: Hall['me']; cup: number; fast: number; eased: Hall['eased']; at?: string } | null = null;
/** Another canvas, as one keeps its context for good. */
function blank(): void { const other = view.cloneNode() as HTMLCanvasElement; hall!.close(); view.replaceWith(other); view = other; }
/** Gives up the hall with its pictures, which take some hundred megabytes, so that a game has them. `build` makes it again. */
function giveUp(): void {
  if (!hall) return;
  hall.free = null;
  kept = { me: { ...hall.me, moves: false }, cup: hall.cup, fast: hall.fast, eased: hall.eased };
  blank();
  hall = thing = sat = null;
  map2.set({});
  (window as unknown as { __hall: Hall | null }).__hall = null;
  document.body.classList.remove('made');
}
const map: Record<string, Do> = {};
/** The keys as they are set. The arrows and Enter always work too. */
function bind(): void {
  for (const k of Object.keys(map)) delete map[k];
  Object.assign(map, { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'play' });
  for (const d of DOES) map[prefs.keys[d] ?? KEYS[d]] = d;
}
bind();
const keys = new Keys<Do>(map, () => strolls() && !(document.activeElement instanceof HTMLButtonElement));
const thumbs = new Thumbs<never>(ways, $('stick'), () => {}, 46, 1);

/** What the signs in the hall say, with their pictures. */
async function said(): Promise<Said> {
  const now = prefs.lang, w = WORDS[now], out: Said['signs'] = {};
  const picture = async (id: string): Promise<HTMLImageElement | null> => { const i = new Image(); i.src = `art/${id}-${now}.webp`; try { await i.decode(); return i; } catch { return null; } };
  await Promise.all(GAMES.map(async (g) => { out[g.id] = { name: g.name[now], paint: g.paint, ink: g.ink, cover: await picture(g.id) }; }));
  const list = Object.fromEntries(GAMES.map((g) => [g.id, out[g.id]]));
  return { board: boardPicture(), zones: w, signs: { ...list, gifts: { name: w.gifts, paint: '#c2406f', ink: '#fff6e2', cover: null }, scores: { name: w.scores, paint: '#6b3f8f', ink: '#ffe9c7', cover: null }, wheel: { name: w.wheel, paint: '#93424a', ink: '#ffe9c7', cover: null }, mirror: { name: w.mirror, paint: '#5b7f8a', ink: '#ffffff', cover: null }, bank: { name: COIN_WORDS[now].desk, paint: '#1f7a5a', ink: '#ffe9c7', cover: null }, bar: { name: w.bar, paint: '#93424a', ink: '#ffe9c7', cover: null }, ...(shopIn ? { till: { name: tells('till'), paint: '#1f7a5a', ink: '#ffe9c7', cover: null }, snack: { name: tells('snack'), paint: '#c2406f', ink: '#fff6e2', cover: null }, spring: { name: tells('spring'), paint: '#2f6f8f', ink: '#ffffff', cover: null } } : {}), sofa: { name: w.sofa, paint: '#225a66', ink: '#fff', cover: null }, sofa2: { name: w.sofa, paint: '#5c3473', ink: '#fff', cover: null } } };
}
/** Makes the hall, or makes it `anew`. Without WebGL there is only the list. */
async function build(anew = false): Promise<void> {
  if (making || (hall && !anew)) return;
  making = true;
  try {
    const [w] = await Promise.all([said(), sheet.decode(), document.fonts.load('40px Poster', 'A大').catch(() => [])]);
    // The bar has to be on the screen first, as nothing is painted while the hall is made.
    if (!$('veil').hidden) await painted();
    // A game was quicker.
    if (game) { making = false; return; }
    const was: typeof kept = hall ? { me: hall.me, cup: hall.cup, fast: hall.fast, eased: hall.eased } : kept;
    if (hall) blank();
    // Everything else that reads plan.ts finds the hall there that is built now.
    const loose = studio.active; arrange(layoutNow()); stands = standing();
    hall = new Hall(view, sheet, CAST[prefs.hero].row, Object.keys(CAST).sort((a, b) => CAST[a].row - CAST[b].row), w, touch.matches, tuned(), loose);
    marked(w);
    hall.leapt = (off) => sing(off ? 'jump' : 'land');
    if (was) hall.eased = was.eased;
    hall.size(innerWidth, innerHeight);
    if (was) { hall.cup = was.cup; hall.fast = was.fast; if (!enters) { Object.assign(hall.me, was.me); push(hall.me); if (was.at) hall.stand(was.at); } }
    kept = null; enters = false; boost();
    hall.tour = now !== 'hallway' && now !== 'make';
    document.body.classList.add('made');
    (window as unknown as { __hall: Hall; __maker: Maker }).__hall = hall;
    (window as unknown as { __maker: Maker }).__maker = studio;
    (window as unknown as { __arcade: Own }).__arcade = arcade;
  } catch (e) { console.warn('The hall cannot be shown, so there is only the list.', e); hall = null; broken = true; if (now === 'hallway') nowhere(); }
  making = false;
  looks(); hint();
  // Meanwhile it may have become another one.
  if (hall && stands !== standing()) void build(true);
  for (const [id, p] of spots) hall?.place(id, p.x, p.z, p.way, p.moves, p.y);
  if (now === 'hallway' && hall) { drawn = 0; sign(true); }
  if (shopIn && hall && !making) opens(true);
}
// ---- an arcade of one's own ---------------------------------------------------------------------------
/** What there is to buy, those of a kind beside each other. */
const shopGames = [...GAMES].sort((a, b) => ZONES.indexOf(a.kind as Zone) - ZONES.indexOf(b.kind as Zone));
const arcade = new Own(Object.fromEntries(GAMES.map((g) => [g.id, g.kind as Zone])));
/** Whether one is in it, or arranges it. `pace` is how fast a fast day goes, 0 for not at all. */
let shopIn = false, pace1 = 1, looked = 0, downs = '', lastAt = '', stored = 0;
const books: Books = new Books(arcade, {
  say: toast, sing,
  founded() { over = []; before.length = 0; toShop(); toast(tells('founded')); },
  hall() { over = []; before.length = 0; layers(); enter(); },
  open() { lift(); paces(); }, arrange() { lift(); toShopMake(); },
  grown() { lift(); enters = true; unveil(t().loading); refit(); toast(tells('grown', { name: tells(STAGES[arcade.stage].id) })); hud(); },
  changed() { looked = 9; hud(); }, named: (of) => GAMES.find((g) => g.id === of)?.name[prefs.lang] ?? '',
});
function ledger(tab?: 'today' | 'bills' | 'shop' | 'money'): void { arcade.save(); lay('books'); books.open(tab); }
/** Goes to one's own shop, or to what it takes to have one. */
function toShop(): void {
  if (company) return toast(tells('alone'));
  if (!arcade.founded) { sing('pick'); return ledger(); }
  if (broken) return toast(t().noHall);
  shopIn = true; document.body.classList.add('shopkeeps'); enters = true; unveil(t().loading); go('hallway'); hud();
  if (hall && !making) refit(); else void build();
}
function leaveShop(): void { arcade.save(); shopIn = false; document.body.classList.remove('shopkeeps'); $('shopHud').hidden = $('shopDo').hidden = true; veiled++; $('veil').hidden = true; hall?.visit(null); enters = true; if (studio.active) endMake(); else refit(); }
/** The shop stands. What has happened while one was away is told once. */
function opens(atOnce = false): void {
  if (!hall || studio.active) return;
  const t = arcade.today, [n, m] = t ? [t.bill.guests, taken(t.bill)] : [0, 0];
  arcade.real(); const b = arcade.news ?? arcade.today?.bill;
  if (t && b && b.guests > n + 2) toast(tells('away', { n: b.guests - n, m: fine(taken(b) - m) }));
  seen(atOnce); hud(); if (arcade.news && strolls()) ends();
}
function seen(atOnce = false): void {
  const d = arcade.today, down = d ? Object.keys(d.down) : [];
  hall?.visit(d?.guests ?? [], arcade.clerk, down, arcade.how === 'real' ? 0.9 : Math.max(1, pace1) * 2, atOnce);
  if (down.join() !== downs) { downs = down.join(); sign(true); }
}
/** A day is over: here is its bill. */
function ends(): void { arcade.news = null; seen(); hud(); sing('win'); toast(tells('closedNow')); if (!over.includes('books')) lay('books'); books.open('bills'); }
/** The time in the shop goes on, while one walks about in it. */
function keepShop(dt: number): void {
  if (making || studio.active || stands !== standing()) return;
  const got = arcade.go(dt, pace1); looked += dt; stored += dt;
  if (arcade.how === 'real' && looked > 0.25) got.push(...arcade.real());
  if (got.length && got.length < 5) for (const [id, n] of got) plus(id, n);
  if (looked > 0.25) { looked = 0; seen(); hud(); }
  if (stored > 5) { stored = 0; arcade.save(); }
  if (arcade.news) ends();
}
/** Opens the doors, and then says how fast the day goes. */
function paces(): void {
  if (!arcade.today) { if (!arcade.start()) { sing('back'); toast(tells('noGame')); return; } pace1 = 1; sing('win'); toast(tells('opened')); }
  else if (arcade.how === 'fast') { pace1 = pace1 === 1 ? 2 : pace1 === 2 ? 4 : pace1 ? 0 : 1; sing('tick'); }
  looked = 9; hud();
}
function hud(): void {
  const on = shopIn && now === 'hallway' && arcade.founded; $('shopHud').hidden = $('shopDo').hidden = !on; if (!on) return;
  const d = arcade.today, put = (id: string, name: string, value: string): void => { const e = $(id); e.firstElementChild!.textContent = name; e.lastElementChild!.textContent = value; };
  put('shopDay', tells('day', { n: arcade.day }), d ? clockOf(arcade.hour) : tells('shut')); put('shopFund', tells('fund'), fine(arcade.fund)); put('shopFame', tells('fame'), String(Math.round(arcade.fame))); put('shopIn', tells('inside'), String(d?.guests.length ?? 0));
  ($('shopBar').firstElementChild as HTMLElement).style.width = `${((d?.t ?? 0) / DAY) * 100}%`;
  const b = $<HTMLButtonElement>('shopPace'); b.classList.toggle('calls', !d); b.lastElementChild!.textContent = !d ? tells('doors') : arcade.how === 'real' ? tells('live') : pace1 ? `${pace1}×` : tells('pause');
  $('shopDesk').lastElementChild!.textContent = tells('desk'); $('shopMake').lastElementChild!.textContent = tells('arrange');
}
/** What has just come in, over where it did. */
const pluses = Array.from({ length: 8 }, () => { const e = document.createElement('i'); e.className = 'bk-plus'; e.hidden = true; $('heads').after(e); return e; });
let plused = 0;
function plus(id: string, n: number): void {
  const p = PLACES.find((o) => o.id === id), at = p && !still() && hall?.spot(p.x, p.z, 2.4); if (!at) return;
  const e = pluses[plused++ % pluses.length]; e.textContent = `${n > 0 ? '+' : ''}${Math.round(n)}`; e.classList.toggle('less', n < 0); e.hidden = false;
  e.animate({ transform: [`translate(${at[0]}px,${at[1]}px) translate(-50%,0)`, `translate(${at[0]}px,${at[1] - 46}px) translate(-50%,0)`], opacity: [1, 1, 0] }, { duration: 1000, easing: 'ease-out' }).finished.then(() => { e.hidden = true; }, () => {});
}
/** Arranges the shop. Meanwhile its time stands still. */
function toShopMake(): void {
  if (studio.active || !shopIn || making) return;
  arcade.save(); madeFrom = 'hallway'; trying = false; studio.begin(arcade.layout, null, arcade); stands = ''; go('make');
  const from = ++began; void (async () => { while (making) await new Promise((r) => setTimeout(r, 40)); if (from === began && studio.active) await build(true); })();
}
$('shopPace').onclick = () => { paces(); $('shopPace').blur(); }; $('shopDesk').onclick = () => ledger(); $('shopMake').onclick = () => toShopMake(); $('bookShut').onclick = () => back();
addEventListener('pagehide', () => arcade.save());
// ---- a hall of one's own ---------------------------------------------------------------------------
/** What the hall is built from now, and whether one walks through what one is arranging. */
let stands = '', trying = false;
const plans = new HallMap();
const keeps: Keeps = new Keeps({
  say: toast, sing, padded: () => pad.active,
  paint(c, l, w, h) { arrange(l); plans.picture(c, w, h); arrange(layoutNow()); },
  seed(l) { arrange(l); const s = seedOf(); arrange(layoutNow()); return s; },
  arrange: (slot, wear) => toMake(slot, wear),
  worn: () => refit(),
});
const studio: Maker = new Maker({
  pad, nudges, say: toast, sing, named: (id) => GAMES.find((g) => g.id === id)?.name[prefs.lang] ?? told(id)[0],
  front: () => now === 'make' && !over.length && !game,
  games: shopGames.map((g) => g.id), cover: art,
  rebuild: () => void build(true), changed(seed) { keeps.changed(seed); naming(); },
  walk() { trying = true; enters = false; hall?.arrive(); if (hall) hall.free = null; go('hallway'); void said().then(marked); },
  seeds() { lay('keeps'); keeps.open('keeps'); },
  open: () => (studio.shop ? go('hallway') : doors()),
  leave() { go(madeFrom); },
});
/** What is to stand there: in a room with others the hall for all, as not everybody has the same. */
const layoutNow = (): Layout => (studio.active ? studio.layout : shopIn ? arcade.layout : company ? USUAL : keeps.layout(keeps.mine));
const standing = (): string => (studio.active ? 'make' : shopIn ? `shop ${arcade.stage}` : company ? '' : keeps.mine);
/** Builds the hall again if another one is wanted. */
function refit(): void { if (hall && !making && stands !== standing()) void build(true); }
let madeFrom: 'title' | 'hallway' = 'title';
/** Arranges the hall in this slot. With `wear` its doors open as soon as it stands and everybody gets everywhere. */
function toMake(slot = keeps.last, wear = false): void {
  if (company) return toast(maker('noRoomMake'));
  if (broken) return toast(t().noHall);
  if (now === 'title' || now === 'hallway') { if (!studio.active) madeFrom = now; }
  keeps.begin(slot); trying = false;
  studio.begin(keeps.of(slot), wear ? () => { if (studio.good) doors(); else toast(maker('mend')); } : null);
  // What is in a slot, or in none, is there before anything has changed.
  stands = ''; go('make'); naming();
  const from = ++began; void (async () => { while (making) await new Promise((r) => setTimeout(r, 40)); if (from === began && studio.active) await build(true); })();
}
let began = 0;
function naming(): void { $('makeSlot').querySelector('span')!.textContent = keeps.name(keeps.editing); }
/** From now on this is the hall. */
function doors(): void { keeps.changed((arrange(studio.layout), seedOf())); keeps.wear(keeps.editing); naming(); sing('win'); toast(maker('opened')); }
function endMake(): void {
  if (studio.shop) { studio.end(); trying = false; began++; if (hall) hall.free = null; enters = true; refit(); return; }
  const slot = keeps.editing, good = studio.good; studio.end(); trying = false; keeps.editing = -1; began++;
  // What came from here and is in order goes on being the hall. Otherwise one hears that it is only kept.
  if (keeps.came(slot) && good) keeps.wear(slot); else if (!keeps.isOpen(slot) && keeps.has(slot)) toast(maker('kept', { name: keeps.name(slot) }));
  if (hall) hall.free = null;
  refit();
}
/** Back from a walk. */
function arranging(): void { trying = false; go('make'); studio.show(); }
$('makeSlot').onclick = () => { lay('keeps'); keeps.open('keeps'); };
$('trying').onclick = () => arranging();
$('makeBack').onclick = () => { sing('back'); go(madeFrom); };
$('keepShut').onclick = () => { sing('back'); lift(); };
$('helpMake').onclick = () => { lift(); toMake(); };
// A page in an app cannot save a file.
if (IN_APP) $('seedSave').remove();

function nowhere(): void { leaveAll(); came = 'title'; toast(t().noHall); list('games'); }
let enters = false;
function enter(): void {
  if (broken) return nowhere();
  // One always comes in through the door.
  if (hall && !making) hall.arrive(); else { enters = true; void build(); }
  bank.show(); looks();
  go('hallway');
  due();
}
/** The card at the bottom: what one can do where one stands. */
function sign(anew = false): void {
  const p = hall?.here ?? null;
  if (p === thing && hall?.seat === sat && !anew) return;
  sat = hall?.seat ?? null;
  if (p && p !== thing && strolls()) sing('here', 0.7);
  thing = p;
  signs.hidden = !p;
  $('tip').hidden = !!p;
  if (!p) return;
  const w = t(), g = GAMES.find((o) => o.id === p.of);
  const broke = shopIn && arcade.today?.down[p.id];
  const [name, line, act] = broke ? [g!.name[prefs.lang], tells('broken'), tells('fix')] : p.of === 'till' ? [...told(p.of), tells('tillAct')] : p.of === 'snack' ? [...told(p.of), tells('snackAct')] : p.of === 'spring' ? [...told(p.of), tells('springAct')] : p.of === 'gifts' && shopIn ? [...told(p.of), tells('giftsAct')] : g ? [g.name[prefs.lang], g.line[prefs.lang], w.play] : [...told(p.of), p.of === 'wheel' ? w.spin : p.of === 'mirror' ? w.dress : p.of === 'bank' ? w.helpAct : p.of === 'scores' ? w.look_at : p.of === 'exit' ? w.toMenu : p.of === 'bar' ? w.order : p.of === 'gifts' ? w.browse : hall!.seat ? w.rise : w.sit];
  signs.querySelector('b')!.textContent = name;
  signs.querySelector('span')!.textContent = line;
  $('act').textContent = act;
  const takes = broke ? null : goes(p); $('kit').hidden = !takes;
  if (takes) { $('kitSay').textContent = words('pack'); along($('kitPics'), takes); }
}
/** Does what the card says. `by` is where one has pointed. */
function play(by?: [number, number]): void {
  const p = thing;
  if (!p || !strolls()) return;
  sing('pick');
  if (p.of === 'till') return ledger('today');
  if (p.of === 'snack') return toast(tells('yum'));
  if (p.of === 'spring') return toast(tells('springYes'));
  if (p.of === 'gifts' && shopIn) return toast(tells('giftsYes'));
  if (shopIn && arcade.fix(p.id)) { sing('land'); toast(tells('fixed')); looked = 9; return sign(true); }
  lastAt = p.id;
  if (p.of === 'mirror') return dress();
  if (p.of === 'bar') { if (!hall!.seat && !hall!.sit(by)) return toast(t().noSeat); lay('drinks'); return drinks.open(); }
  if (p.of.startsWith('sofa')) { if (hall!.seat) hall!.rise(); else if (!hall!.sit(by)) toast(t().noSeat); return sign(true); }
  if (p.of === 'scores') return tally();
  if (p.of === 'bank') { $('helpMeet').lastElementChild!.textContent = !canMeet ? t().netOnly : company ? put(t().togetherIn, { code: company.code, n: company.all.length }) : t().togetherLine; lay('help'); return $('helpAsk').focus({ preventScroll: true }); }
  if (p.of === 'exit') { sing('back'); leaveAll(); hall!.arrive(); return go('title'); }
  if (p.of === 'wheel') { lay('luck'); return luck.open(); }
  if (p.of === 'gifts') { lay('shop'); return shop.open(); }
  location.hash = p.of;
}
$('play').onclick = () => { play(); if (strolls()) $('play').blur(); };
let down: { x: number; y: number; t: number } | null = null;
ways.addEventListener('pointerdown', (e) => { down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
ways.addEventListener('pointerup', (e) => {
  if (!down || !hall || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 || e.timeStamp - down.t > 450) return;
  const to = hall.under(e.clientX, e.clientY);
  (document.activeElement as HTMLElement | null)?.blur();
  // A finger has no key to jump with: it taps where nothing is. A mouse has the space bar beside it, and walks there.
  if (e.pointerType !== 'mouse' && (!to || (to.bare && (!to.place || to.place === hall.here)))) return hall.leap();
  if (!to) return;
  if (to.place && to.place === hall.here) return play(to.at);
  if (to.place) hall.go(...to.place.at, to.place.id); else hall.go(...to.at);
});
ways.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && hall) ways.style.cursor = hall.under(e.clientX, e.clientY)?.place ? 'pointer' : ''; });
addEventListener('resize', () => { hall?.size(innerWidth, innerHeight); if (hall) small(); if (over.includes('plan')) sized(); });

// ---- the map ---------------------------------------------------------------------------------------
const map2 = new HallMap(), mini = $<HTMLCanvasElement>('miniMap'), chart = $<HTMLCanvasElement>('chart');
let blink = 0, late = 0;
/** What the places are, from the same words and pictures as the signs in the hall. */
function marked(w: Said): void { plans.set(w.signs); map2.set({ ...w.signs, exit: { name: t().exit, paint: '#a3223a', ink: '#fff', cover: null } }); }
function small(): void { const b = $('mini').getBoundingClientRect(); if (b.width) { map2.fit(mini, b.width - 8, b.height - 8, 1); if (hall) map2.draw(mini, hall.who(), false, 0); } late = 1; }
function sized(): void { const b = chart.parentElement!.getBoundingClientRect(); map2.fit(chart, b.width, b.height); late = 1; }
/** Ten times in a second is enough for dots. */
function mapped(dt: number): void {
  blink += prefs.calm ? 0 : dt; late += dt;
  if (late < 0.1 || !hall) return;
  late = 0;
  if (over.includes('plan')) map2.draw(chart, hall.who(), true, blink); else if (!$('mini').hidden) map2.draw(mini, hall.who(), false, blink);
}
/** Says what is chosen. */
function chosen(): void {
  const w = t(), id = placeOf(map2.at).of, g = GAMES.find((o) => o.id === id);
  const [name, line] = g ? [g.name[prefs.lang], g.line[prefs.lang]] : told(id);
  $('planName').textContent = name; $('planLine').textContent = line;
  $('planGo').lastElementChild!.textContent = w.goThere; late = 1;
}
function told(id: string): [string, string] { const w = t(); return id === 'till' ? [tells('till'), tells('tillLine')] : id === 'snack' ? [tells('snack'), tells('snackLine')] : id === 'spring' ? [tells('spring'), tells('springLine')] : id === 'gifts' && shopIn ? [w.gifts, tells('giftsLine')] : id === 'exit' && shopIn ? [w.exit, tells('exitLine')] : id === 'wheel' ? [w.wheel, `${words('tickets', { n: stuff().tickets })}. ${w.wheelLine}`] : id === 'mirror' ? [w.mirror, w.mirrorLine] : id === 'bank' ? [COIN_WORDS[prefs.lang].desk, w.helpLine] : id === 'scores' ? [w.scores, w.scoresLine] : id === 'bar' ? [w.bar, w.barLine] : id === 'gifts' ? [w.gifts, w.giftsLine] : id === 'exit' ? [w.exit, w.exitLine] : [w.sofa, w.sofaLine]; }
function large(): void {
  if (!hall) return;
  sing('pick');
  const { x, z } = hall.me;
  map2.at = hall.here?.id ?? map2.touch(x / W, z / D);
  lay('plan'); chosen(); sized();
  $('planGo').focus({ preventScroll: true });
}
function walkTo(): void { const id = map2.at; sing('pick'); lift(); hall!.go(...hall!.where(id), id); }
$('mini').onclick = large;
$('planShut').onclick = () => back();
$('planGo').onclick = walkTo;
chart.addEventListener('pointerdown', (e) => {
  const b = chart.getBoundingClientRect(), id = map2.touch((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
  e.preventDefault();
  if (id !== map2.at) { map2.at = id; sing('move'); chosen(); }
});
chart.addEventListener('dblclick', walkTo);

/** A picture of the hall. */
function stroll(dt: number): void {
  const h = hall!, pull = thumbs.pulled, far = pull ? Math.hypot(pull.dx, pull.dy) : 0;
  let x = keys.axis('left', 'right') + pad.left.x + (pad.pull('right') > 0.5 ? 1 : 0) - (pad.pull('left') > 0.5 ? 1 : 0), z = keys.axis('up', 'down') + pad.left.y + (pad.pull('down') > 0.5 ? 1 : 0) - (pad.pull('up') > 0.5 ? 1 : 0);
  if (pull && far > 9) { x += pull.dx / 40; z += pull.dy / 40; }
  const jump = keys.hit('jump') || pad.pressed(padFor('jump')) || thumbs.poked(), sip = keys.hit('drink') || pad.pressed(padFor('drink')), uses = keys.hit('bag') || pad.pressed(padFor('bag')), act = keys.hit('play') || pad.pressed(padFor('play')), plan = keys.hit('map') || pad.pressed(padFor('map')), who = keys.hit('who') || pad.pressed(padFor('who')), all = keys.hit('list') || pad.pressed(padFor('list')), coins = pad.pressed('view'), takes = keys.hit('kit') || pad.pressed(padFor('kit')), menu = pad.pressed('menu'), says = keys.hit('chat') || pad.pressed(padFor('chat')), mic = keys.hit('mic') || pad.pressed(padFor('mic'));
  keys.flush(); pad.flush();
  if (jump) h.leap();
  if (quick > 0) { quick = Math.max(0, quick - dt); if (!quick) boost(); glass(); }
  if (fx.size) { for (const [id, left] of fx) if (left > dt) fx.set(id, left - dt); else { fx.delete(id); boost(); company?.be(self()); } glass(); }
  if (luckily) { luckily = false; h.burst(-1, 'confetti'); sing('pop'); }
  if (sip) drink();
  if (uses) gadget();
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.02) h.walk(Math.min(0.02, left), x, z);
  if (shopIn) keepShop(dt);
  if (!strolls()) return;
  sign();
  if (menu) return settings();
  if (coins) return $('self').click();
  if (shopIn) { if (says) paces(); if (all) return ledger(); if (mic) return toShopMake(); if (act) return play(); if (who) return dress(); if (plan) return large(); }
  if (says && canMeet && !shopIn) return company ? chat() : meet('hallway');
  if (mic && company) void talk.mic();
  if (who) return dress();
  if (takes && goes(thing)) return packs();
  if (plan) return large();
  if (all && !shopIn) { came = 'hallway'; return list('games'); }
  if (act) return play();
  h.draw(drawn++ ? dt : 0.016);
  if (drawn > 20) h.pace(gap);
  mapped(dt);
  const tops = h.heads(), own = tops.find((at) => at.id < 0);
  // Among many the names would cover everybody, so only those close by have theirs, and whoever says something.
  const off = (at: { x: number; y: number }) => (own ? Math.hypot(at.x - own.x, at.y - own.y) : 0), last = tops.length > MANY ? tops.map(off).sort((a, b) => a - b)[NAMES] : Infinity;
  for (const at of tops) { const e = heads.get(at.id); e?.classList.toggle('far', off(at) > last && !e.classList.contains('talks') && !e.querySelector('em')); }
  for (const at of tops) { const e = heads.get(at.id); if (e) e.style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-100%)`; }
}

/** What time it is, as on any console. */
function time(): void { $('clock').textContent = new Date().toLocaleTimeString(LANGS[prefs.lang][0], { hour: '2-digit', minute: '2-digit' }); }
time(); setInterval(() => { if (now === 'shelf' && !game) time(); }, 5000);
volumes(prefs.sound, prefs.music);
document.body.classList.toggle('still', prefs.calm);
$('fps').hidden = !prefs.fps;
sort('all');
show();
go('title');
save();
void sheet.decode().then(() => { looks(); if (game) mine($('load').querySelector('.who')!); }, () => {});
void build();
{ const g = wanted(); if (g) open(g); }
requestAnimationFrame(step);
/** One step back in the phone app. False where there is nothing to go back to, so that it leaves the app. */
if (IN_APP) (window as unknown as { lobbyStep: () => boolean }).lobbyStep = () => {
  if (game) { let free = true; try { free = frame?.contentWindow?.lobbyBack?.() ?? true; } catch { /* It cannot be asked. */ } if (free) close(); return true; }
  if (over.length || now !== 'hallway' && now !== 'title') { back(); return true; }
  if (now === 'title') return false;
  sing('back'); hall?.arrive(); go('title');
  return true;
};
Object.assign(window, { __pace: pace, __band: band, __fit: fit, __book: book, __told: known, __choice: choice });
