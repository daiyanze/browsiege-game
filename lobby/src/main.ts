// The lobby: every game on one page that stays open. A game opens in a frame on top of it, so going from
// one to the next never leaves the page. That is what later keeps a room of friends together.
import { CAST, GAMES } from 'virtual:cast';
import { Menu, Pad, ahead, keep, kept } from '../../src/engine';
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
const save = (): void => keep('lobby', { lang, hero, last: last?.id });

// ---- the cards ------------------------------------------------------------------------------------
const main = $('games'), me = $<HTMLImageElement>('me');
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
const faces = Object.entries(CAST).map(([id, { front }]) => {
  const b = document.createElement('button'), img = new Image(58, 68), name = document.createElement('span');
  img.src = front; img.alt = ''; img.draggable = false;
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
  $('hall').inert = true;
  const b = faces.find((f) => f.dataset.hero === hero)!;
  b.scrollIntoView({ block: 'center' });
  b.focus({ preventScroll: true });
}
function shut(): void { panel.hidden = true; $('hall').inert = false; $('swap').focus({ preventScroll: true }); }
$('swap').onclick = pick;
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
  $('hall').inert = true;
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
  $('hall').inert = false;
  document.body.classList.remove('in');
  if (wanted()) { if (stepped) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
  stepped = false;
  show();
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
choice.onchange = () => { lang = choice.value as Lang; save(); show(); };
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
  me.src = CAST[hero].side;
  $<HTMLImageElement>('face').src = CAST[hero].front;
  $('name').textContent = CAST[hero].name[lang];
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
function hint(): void { $('hint').textContent = pad.active ? pad.fill(WORDS[lang].pad) : touch.matches ? '' : WORDS[lang].keys; }
touch.addEventListener('change', hint);
const layer = (): HTMLElement | null => (game ? (wait.hidden ? null : wait) : panel.hidden ? $('hall') : panel);
const menu = new Menu(pad, layer, () => { if (!panel.hidden) shut(); else if (game) close(); });
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const on = layer(), way = WAYS[e.key], now = document.activeElement as HTMLElement;
  if (!on) return;
  if (e.key === 'Escape') { if (!panel.hidden) shut(); else if (game) close(); return; }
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
  if (!layer()) { away = true; return; }
  pad.read();
  // The button that closed the game is still down.
  if (away) { away = false; return; }
  if (pad.active && !game && panel.hidden) {
    const by = +pad.pressed('r1') - +pad.pressed('l1');
    if (by) { sort(KINDS[(KINDS.indexOf(kind) + by + KINDS.length) % KINDS.length]); seen()[0].focus({ preventScroll: true }); return; }
    if (pad.pressed('north')) return pick();
  }
  menu.read(dt);
};

sort('all');
show();
$('hall').hidden = false;
stand(under, false);
if (last) under.scrollIntoView({ block: 'center' });
{ const g = wanted(); if (g) open(g); }
requestAnimationFrame(step);
document.fonts.ready.then(() => stand(under, false));
