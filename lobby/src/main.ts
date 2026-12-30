// The lobby: every game on one page that stays open. One walks through a hall as an animal and plays where one stands,
// or picks a game from the list. A game opens in a frame on top, so going from one to the next never leaves the page.
// That is what later keeps a room of friends together.
import { CAST, GAMES } from 'virtual:cast';
import { Keys, Menu, Pad, Thumbs, ahead, keep, kept } from '../../src/engine';
import { Hall, type Words as Said } from './hall/hall';
import type { Place } from './hall/plan';
import { choose, gamesOf } from './heroes';
import { LANGS, WORDS, type Lang } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
const KINDS = ['all', 'versus', 'adventure', 'table'] as const;
type Kind = (typeof KINDS)[number];
type Game = (typeof GAMES)[number];

// ---- what is kept ---------------------------------------------------------------------------------
const was = kept('lobby');
const known = (l: unknown): Lang | undefined => (Object.keys(LANGS) as Lang[]).find((k) => k === String(l).slice(0, 2).toLowerCase());
let lang: Lang = known(was.lang) ?? navigator.languages.map(known).find((l) => l) ?? 'en';
let hero = Object.hasOwn(CAST, String(was.hero)) ? String(was.hero) : 'badger';
let last = GAMES.find((g) => g.id === was.last) ?? null;
let kind: Kind = 'all';
/** Nobody has been here yet: first one says who one is. */
const first = !Object.hasOwn(CAST, String(was.hero));
const save = (): void => keep('lobby', { lang, hero, last: last?.id });

/** Shows somebody, from the sheet of all of them: 0 from the front, 3 from the side. */
const portrait = (e: HTMLElement, id: string, col = 0): void => { e.style.backgroundPosition = `${(col / 8) * 100}% ${(CAST[id].row / (Object.keys(CAST).length - 1)) * 100}%`; };

// ---- the cards ------------------------------------------------------------------------------------
const main = $('games'), me = $('me');
const make = (id: string, href: string, paint: string, ink: string): HTMLAnchorElement => {
  const a = document.createElement('a'), img = new Image(640, 386), name = document.createElement('b'), line = document.createElement('span');
  a.id = `go-${id}`; a.href = href; a.style.background = paint; a.style.color = ink;
  img.alt = ''; img.loading = 'lazy'; img.draggable = false;
  a.append(img, name, line);
  main.append(a);
  return a;
};
for (const g of GAMES) make(g.id, `#${g.id}`, g.paint, g.ink).dataset.kind = g.kind;
const city = make('city', '', '#16264a', '#fff');
city.target = '_blank'; city.rel = 'noopener'; city.dataset.kind = 'out';
const cards = Array.from(main.querySelectorAll('a'));
const seen = (): HTMLAnchorElement[] => cards.filter((c) => !c.hidden);
const card = (g: Game | null): HTMLAnchorElement | undefined => cards.find((c) => c.id === `go-${g?.id}`);

/** The card that the animal stands on: the one pointed at, else the one played last. */
let under = card(last) ?? cards[0];
const spot = (c: HTMLElement): [number, number] => [c.offsetLeft + c.offsetWidth - me.offsetWidth - 6, c.offsetTop - me.offsetHeight + 3];
let at = [0, 0];
function stand(c: HTMLAnchorElement, jump = true): void {
  const [x, y] = spot(c), [a, b] = at, moved = Math.hypot(x - a, y - b);
  under = c; at = [x, y];
  me.style.translate = `${x}px ${y}px`;
  for (const o of cards) o.classList.toggle('under', o === c);
  if (!jump || moved < 2 || calm.matches) return;
  if (Math.abs(x - a) > 2) me.style.scale = x < a ? '-1 1' : '1 1';
  me.getAnimations().forEach((m) => m.cancel());
  me.animate([{ translate: `${a}px ${b}px` }, { translate: `${(a + x) / 2}px ${Math.min(b, y) - 34}px`, easing: 'ease-in' }, { translate: `${x}px ${y}px` }], { duration: Math.min(420, 220 + moved / 4), easing: 'ease-out' });
}
main.addEventListener('focusin', (e) => { const c = (e.target as Element).closest('a'); if (c) stand(c); });
main.addEventListener('pointerover', (e) => { const c = e.pointerType === 'mouse' && (e.target as Element).closest('a'); if (c && c !== under) stand(c); });
new ResizeObserver(() => stand(under, false)).observe(main);

const tabs = KINDS.map((k) => {
  const b = document.createElement('button');
  b.onclick = () => sort(k);
  $('kinds').append(b);
  return b;
});
function sort(k: Kind): void {
  kind = k;
  KINDS.forEach((n, i) => tabs[i].setAttribute('aria-pressed', String(n === k)));
  for (const c of cards) c.hidden = k !== 'all' && c.dataset.kind !== k;
  main.scrollTop = 0;
  stand(under.hidden ? seen()[0] : under, false);
}

// ---- who one is -----------------------------------------------------------------------------------
const panel = $('cast'), list = $('list');
const faces = Object.keys(CAST).map((id) => {
  const b = document.createElement('button'), img = document.createElement('i'), name = document.createElement('span');
  img.className = 'who'; portrait(img, id);
  b.dataset.hero = id;
  b.append(img, name);
  b.onclick = () => { hero = id; choose(id); save(); show(); shut(); };
  const tell = (): void => { const n = gamesOf(id).length; $('takes').textContent = n ? WORDS[lang].takes(n) : WORDS[lang].only; };
  b.onfocus = tell; b.onpointerenter = tell;
  list.append(b);
  return b;
});
function pick(): void {
  panel.hidden = false;
  $('hall').inert = $('room').inert = true;
  const b = faces.find((f) => f.dataset.hero === hero)!;
  b.scrollIntoView({ block: 'center' });
  b.focus({ preventScroll: true });
}
function shut(): void { panel.hidden = true; $('hall').inert = $('room').inert = false; if (walking) return enter(); $('swap').focus({ preventScroll: true }); }
$('swap').onclick = $('self').onclick = pick;
$('shut').onclick = shut;

// ---- a game --------------------------------------------------------------------------------------
const wait = $('wait');
let game: Game | null = null, frame: HTMLIFrameElement | null = null, clock = 0;
/** Whether the step to this game is in the history, so that closing it takes that step back. */
let stepped = false;
const wanted = (): Game | null => GAMES.find((g) => g.id === location.hash.slice(1)) ?? null;

function open(g: Game): void {
  if (frame) remove();
  game = last = g;
  save();
  stand(card(g)!, false);
  const t = WORDS[lang], pic = wait.querySelector('img')!;
  pic.src = art(g.id);
  wait.style.background = g.paint; wait.style.color = g.ink;
  wait.querySelector('b')!.textContent = g.name[lang];
  $('news').textContent = t.loading;
  $('again').hidden = true;
  wait.hidden = false;
  panel.hidden = true;
  $('hall').inert = $('room').inert = true;
  document.body.classList.add('in');
  const f = frame = document.createElement('iframe');
  f.title = g.name[lang];
  f.allow = 'autoplay; gamepad; fullscreen';
  f.style.background = g.paint;
  f.onload = () => {
    if (f !== frame) return;
    // A page that is not one of ours, such as the server's own for an error.
    let ours = false;
    try { ours = !!f.contentWindow!.lobbyBack; } catch { /* It is not. */ }
    if (!ours) return sorry();
    clearTimeout(clock);
    wait.hidden = true;
    f.focus();
    f.contentWindow!.focus();
  };
  clock = window.setTimeout(sorry, 45000);
  f.src = `games/${g.id}.html`;
  $('stage').append(f);
  $('out').focus({ preventScroll: true });
}
function sorry(): void { clearTimeout(clock); $('news').textContent = WORDS[lang].failed; $('again').hidden = false; $('again').focus(); }
function remove(): void { clearTimeout(clock); frame?.remove(); frame = null; }
function close(): void {
  const c = card(game);
  remove();
  game = null;
  wait.hidden = true;
  $('hall').inert = $('room').inert = false;
  document.body.classList.remove('in');
  if (wanted()) { if (stepped) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
  stepped = false;
  show();
  if (walking) { hall?.stand(last!.id); return enter(); }
  if (c?.hidden) sort('all');
  c?.focus({ preventScroll: true });
  c?.scrollIntoView({ block: 'center' });
}
$('again').onclick = () => game && open(game);
$('out').onclick = close;
addEventListener('message', (e) => { if (frame && e.source === frame.contentWindow && (e.data as { lobby?: string } | null)?.lobby === 'back') close(); });
addEventListener('hashchange', () => {
  const g = wanted();
  if (g === game) return;
  if (g) { stepped = true; return open(g); }
  // The browser's own step back. A running game pauses first, and the next step leaves it.
  let free = true;
  try { free = frame?.contentWindow?.lobbyBack?.() ?? true; } catch { /* It cannot be asked. */ }
  if (free) close(); else location.hash = game!.id;
});
$('random').onclick = () => { const all = GAMES.filter((g) => g !== last && (kind === 'all' || g.kind === kind)); location.hash = all[Math.floor(Math.random() * all.length)].id; };
$('more').onclick = () => { if (last) location.hash = last.id; };

// ---- words ---------------------------------------------------------------------------------------
const art = (id: string): string => `art/${id}-${lang}.webp`;
const choice = $<HTMLSelectElement>('lang');
for (const [k, [, name]] of Object.entries(LANGS)) choice.add(new Option(name, k));
choice.onchange = () => { lang = choice.value as Lang; save(); show(); void said().then((w) => hall?.say(w)); if (walking) $('view').focus({ preventScroll: true }); };
function show(): void {
  const t = WORDS[lang];
  root.lang = LANGS[lang][0];
  choice.value = lang;
  document.title = `Browsiege | ${t.title}`;
  for (const e of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) e.textContent = t[e.dataset.t as 'title'];
  for (const e of Array.from(document.querySelectorAll<HTMLElement>('[data-label]'))) e.setAttribute('aria-label', t[e.dataset.label as 'title']);
  KINDS.forEach((k, i) => { tabs[i].textContent = t[k]; });
  for (const c of cards) {
    const g = GAMES.find((o) => c.id === `go-${o.id}`), [img, name, line] = Array.from(c.children) as [HTMLImageElement, HTMLElement, HTMLElement];
    img.src = art(g?.id ?? 'city');
    name.textContent = g ? g.name[lang] : t.city;
    line.textContent = g ? g.line[lang] : t.cityLine;
  }
  city.href = `https://daiyanze.github.io/browsiege/${lang === 'zh' ? '' : `${lang}/`}games.html#city`;
  for (const f of faces) { const id = f.dataset.hero!; f.querySelector('span')!.textContent = CAST[id].name[lang]; f.setAttribute('aria-pressed', String(id === hero)); }
  portrait(me, hero, 3);
  portrait($('face'), hero);
  portrait($('myface'), hero);
  $('name').textContent = CAST[hero].name[lang];
  $('self').setAttribute('aria-label', `${t.swap} (${CAST[hero].name[lang]})`);
  hall?.become(CAST[hero].row);
  sign(true);
  $('swap').setAttribute('aria-label', `${t.swap} (${CAST[hero].name[lang]})`);
  $('more').hidden = !last;
  document.body.classList.toggle('played', !!last);
  if (last) $('which').textContent = last.name[lang];
  hint();
  stand(under, false);
}

// ---- keys and the gamepad ------------------------------------------------------------------------
const touch = matchMedia('(hover: none) and (pointer: coarse)');
const pad = new Pad({}, () => true, () => hint());
function hint(): void {
  const t = WORDS[lang];
  $('hint').textContent = pad.active ? pad.fill(t.pad) : touch.matches ? '' : t.keys;
  $('tip').textContent = pad.active ? pad.fill(t.walkPad) : touch.matches ? t.walkTouch : t.walk;
  $('cap').textContent = pad.active ? pad.cap('yes') : touch.matches ? '' : 'E';
}
touch.addEventListener('change', hint);
const layer = (): HTMLElement | null => (game ? (wait.hidden ? null : wait) : panel.hidden ? (walking ? null : $('hall')) : panel);
const menu = new Menu(pad, layer, () => { if (!panel.hidden) shut(); else if (game) close(); else if (hall) enter(); });
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const on = layer(), way = WAYS[e.key], now = document.activeElement as HTMLElement;
  if (!on) return;
  if (e.key === 'Escape') { if (!panel.hidden) shut(); else if (game) close(); else if (hall) enter(); return; }
  if (e.code === 'KeyL' && !game && panel.hidden && hall) return enter();
  if (e.code === 'KeyC' && !game) { if (panel.hidden) pick(); else shut(); return; }
  if (!way || now.matches('select')) return;
  e.preventDefault();
  const all = Array.from(on.querySelectorAll<HTMLElement>('a, button, select')).filter((b) => b.getClientRects().length);
  const to = on.contains(now) && now.matches('a, button, select') ? ahead(all, now, way) : on === $('hall') ? under : all[0];
  to?.focus({ preventScroll: true });
  to?.scrollIntoView({ block: 'nearest' });
});
let then = performance.now(), away = false;
const step = (now: number): void => {
  requestAnimationFrame(step);
  const dt = Math.min(0.1, (now - then) / 1000);
  then = now;
  if (!layer() && !strolls()) { away = true; return; }
  pad.read();
  // The button that closed the game is still down.
  if (away) { away = false; return; }
  if (strolls()) return stroll(dt);
  if (pad.active && !game && panel.hidden) {
    const by = +pad.pressed('r1') - +pad.pressed('l1');
    if (by) { sort(KINDS[(KINDS.indexOf(kind) + by + KINDS.length) % KINDS.length]); seen()[0].focus({ preventScroll: true }); return; }
    if (pad.pressed('north')) return pick();
  }
  menu.read(dt);
};

// ---- the hall one walks through ------------------------------------------------------------------
type Do = 'left' | 'right' | 'up' | 'down' | 'play' | 'who' | 'list';
const view = $('view'), ways = $('ways'), signs = $('sign');
let hall: Hall | null = null, walking = true, making = false, thing: Place | null = null, drawn = 0;
const strolls = (): boolean => walking && !!hall && !game && !!panel.hidden;
const pressed = (): boolean => document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLSelectElement;
const keys = new Keys<Do>({ ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyE: 'play', Enter: 'play', Space: 'play', KeyC: 'who', KeyL: 'list' }, () => strolls() && !pressed());
// A key that walks takes the focus off a button first.
addEventListener('keydown', (e) => { if (strolls() && document.activeElement instanceof HTMLButtonElement && /^(Arrow|Key)/.test(e.code)) view.focus({ preventScroll: true }); }, true);
const thumbs = new Thumbs<never>(ways, $('stick'), () => {}, 46, 1);

/** What the signs in the hall say, with their pictures. */
async function said(): Promise<Said> {
  const now = lang, t = WORDS[now], out: Said['signs'] = {};
  const picture = async (id: string): Promise<HTMLImageElement | null> => { const i = new Image(); i.src = `art/${id}-${now}.webp`; try { await i.decode(); return i; } catch { return null; } };
  await Promise.all(GAMES.map(async (g) => { out[g.id] = { name: g.name[now], paint: g.paint, ink: g.ink, cover: await picture(g.id) }; }));
  const list = Object.fromEntries(GAMES.map((g) => [g.id, out[g.id]]));
  return { signs: { ...list, wheel: { name: t.wheel, paint: '#93424a', ink: '#ffe9c7', cover: null }, mirror: { name: t.mirror, paint: '#5b7f8a', ink: '#ffffff', cover: null } }, zones: { adventure: t.adventure, versus: t.versus } };
}
/** Makes the hall, once it is needed. Without WebGL there is only the list. */
async function build(): Promise<void> {
  if (hall || making) return;
  making = true;
  try {
    const sheet = new Image();
    sheet.src = 'art/cast.webp';
    const [w] = await Promise.all([said(), sheet.decode(), document.fonts.load('40px Poster', 'A大').catch(() => [])]);
    hall = new Hall(view as HTMLCanvasElement, sheet, CAST[hero].row, w, touch.matches, calm.matches);
    hall.size(innerWidth, innerHeight);
    if (last) hall.stand(last.id);
    (window as unknown as { __hall: Hall }).__hall = hall;
  } catch (e) { console.warn('The hall cannot be shown, so there is only the list.', e); walking = false; $('enter').hidden = true; }
  making = false;
  if (!game) { if (walking) enter(); else lineup(); }
}
function enter(): void {
  if (!hall && !making) { walking = true; void build(); return; }
  walking = true;
  $('hall').hidden = true; $('room').hidden = false;
  $('langs').append(choice);
  keys.clear(); thumbs.clear(); pad.clear(); hall?.halt();
  drawn = 0;
  view.focus({ preventScroll: true });
  sign(true);
}
function lineup(): void {
  walking = false;
  $('room').hidden = true; $('hall').hidden = false;
  document.querySelector('#hall header')!.append(choice);
  const c = card(GAMES.find((g) => g.id === hall?.here?.id) ?? last);
  if (c) { if (c.hidden) sort('all'); stand(c, false); c.scrollIntoView({ block: 'center' }); }
  under.focus({ preventScroll: true });
}
$('all').onclick = lineup;
$('enter').onclick = enter;
/** The card at the bottom: what one can do where one stands. */
function sign(anew = false): void {
  const p = hall?.here ?? null;
  if (p === thing && !anew) return;
  thing = p;
  signs.hidden = !p;
  $('tip').hidden = !!p;
  if (!p) return;
  const t = WORDS[lang], g = GAMES.find((o) => o.id === p.id);
  const [name, line, act] = g ? [g.name[lang], g.line[lang], t.play] : p.id === 'wheel' ? [t.wheel, t.wheelLine, t.spin] : p.id === 'mirror' ? [t.mirror, t.mirrorLine, t.swap] : [t.city, t.cityLine, t.visit];
  signs.querySelector('b')!.textContent = name;
  signs.querySelector('span')!.textContent = line;
  $('act').textContent = act;
}
let spinning = 0;
function play(): void {
  const p = thing;
  if (!p || spinning || !strolls()) return;
  if (p.id === 'mirror') return pick();
  if (p.id === 'city') { away_(city.href); return; }
  if (p.id !== 'wheel') { location.hash = p.id; return; }
  // The names run by, slower and slower.
  const all = GAMES.filter((g) => g !== last);
  let n = 0, g = all[0];
  const turn = (): void => {
    if (thing !== p || !strolls()) { spinning = 0; return; }
    g = all[(all.indexOf(g) + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length];
    signs.querySelector('b')!.textContent = g.name[lang];
    if (++n > 13) { spinning = window.setTimeout(() => { spinning = 0; if (thing === p && strolls()) location.hash = g.id; else sign(true); }, 650); return; }
    spinning = window.setTimeout(turn, 45 + n * n);
  };
  turn();
}
const away_ = (href: string): void => { window.open(href, '_blank', 'noopener'); };
$('play').onclick = play;
let down: { x: number; y: number; t: number } | null = null;
ways.addEventListener('pointerdown', (e) => { down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
ways.addEventListener('pointerup', (e) => {
  if (!down || !hall || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 || e.timeStamp - down.t > 450) return;
  const to = hall.under(e.clientX, e.clientY);
  view.focus({ preventScroll: true });
  if (!to) return;
  if (to.place && to.place === hall.here) return play();
  if (to.place) hall.go(...to.place.at, to.place.id); else hall.go(...to.at);
});
ways.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && hall) ways.style.cursor = hall.under(e.clientX, e.clientY)?.place ? 'pointer' : ''; });
addEventListener('resize', () => hall?.size(innerWidth, innerHeight));

/** A picture of the hall. */
function stroll(dt: number): void {
  const h = hall!, pull = thumbs.pulled, far = pull ? Math.hypot(pull.dx, pull.dy) : 0;
  let x = keys.axis('left', 'right') + pad.left.x + (pad.pull('right') > 0.5 ? 1 : 0) - (pad.pull('left') > 0.5 ? 1 : 0), z = keys.axis('up', 'down') + pad.left.y + (pad.pull('down') > 0.5 ? 1 : 0) - (pad.pull('up') > 0.5 ? 1 : 0);
  if (pull && far > 9) { x += pull.dx / 40; z += pull.dy / 40; }
  const act = keys.hit('play') || pad.pressed(pad.yes), who = keys.hit('who') || pad.pressed('north'), all = keys.hit('list') || pad.pressed('west') || pad.pressed('view');
  keys.flush(); pad.flush();
  if (spinning) x = z = 0;
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.02) h.walk(Math.min(0.02, left), x, z);
  if (!spinning) sign();
  if (who) return pick();
  if (all) return lineup();
  if (act) return play();
  h.draw(drawn++ ? dt : 0.016);
}

sort('all');
show();
{ const g = wanted(); if (g) open(g); else { void build(); if (first) pick(); } }
requestAnimationFrame(step);
document.fonts.ready.then(() => stand(under, false));
