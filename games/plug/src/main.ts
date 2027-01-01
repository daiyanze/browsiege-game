// The page around the field: choosing an animal, keys, gamepad and thumbs, the shop, what is said meanwhile, and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:plug';
import '../../../shared/content/saving';
import { Loop, Menu, Thumbs, ahead, keep, kept } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import { image } from '../../../shared/content/image';
import { Drops, EFFORTS, Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import { Party, type Deal, type Live } from '../../../shared/online';
import { SIDE, online, type Opts } from './online';
import TEAM from 'virtual:team';
import { byteIcon, sign, signOf } from './art';
import { CAST, CHANGE, CORES, HEROES, HZ, PERKS_AT, PLACES, PLUGINS, PLUGIN_IDS, PLUGS, PULL, WISH, need, TOP, ULT, type HeroId, type PluginId, type Team } from './data';
import * as value from './coins';
import { Renderer, TINT, portrait, type Aiming } from './render';
import { Sim, idle, inFold, isMob, type Ev, type Input, type Player, type Unit } from './sim';
import { music } from './music';
import { sound } from './sound';
import { T, clock } from './words';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
type Mode = 'title' | 'cast' | 'play' | 'shop' | 'paused' | 'done';
let mode: Mode = 'title';
let sim: Sim;
let art: Renderer;
let sheet: HTMLImageElement;
/** A match among computers behind the title. */
let demo = true;
let warm = 0;
let endIn = 0;
/** Whom the player beat or helped to beat, as far as coins fell for it. */
let beaten = 0;
let ME = 0;
/** Everybody else at the table, where there are others. */
const party = Party.here<HeroId, Opts>({ game: online, sides: () => SIDE, begin: together, back: pickAgain });
let live: Live<Sim, Input> | null = null;
/** What the other people are called, and what has happened since the last picture. */
let names = new Map<number, string>(), news: Ev[] = [];
const us = (): Team => me().team as Team;
const them = (): Team => (1 - me().team) as Team;
/** Nobody can hold up the others. */
const runs = () => mode === 'play' || ((mode === 'paused' || mode === 'shop') && !!live && !party!.alone);
const me = (): Unit => sim.unit(ME)!;
/** Coins for the purse of all games. The bytes of the shop are something else. */
const pay = new Pay(), drops = new Drops($('stage'), () => { const u = me(); return u.dead ? null : art.toPage(u.x, u.y - 60); });

// ---- what is kept ------------------------------------------------------------------------------------
const last = kept('plug');
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
let level = [0, 1, 2].includes(last.level as number) ? (last.level as number) : 0;
let played = Number.isInteger(last.played) ? (last.played as number) : 0;
const save = () => keep('plug', { hero, level, played });

// ---- what the player does --------------------------------------------------------------------------------
type Act = 'left' | 'right' | 'up' | 'down' | 'hit' | 's0' | 's1' | 's2' | 'm0' | 'm1' | 'm2' | 'home' | 'shop' | 'one' | 'two' | 'come' | 'back' | 'boss';
const thumbs = new Thumbs<'s0' | 's1' | 's2' | 'hit'>($('pad'), $('stick'), () => sound.wake(), 46, 0.5);
const io = inputs<Act, Act>({
  id: 'plug', lines: () => lines,
  keys: {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyJ: 'hit', Space: 'hit',
    KeyK: 's0', KeyL: 's1', KeyI: 's2', KeyQ: 'm0', KeyE: 'm1', KeyR: 'm2', KeyT: 'home', KeyB: 'shop', Digit1: 'one', Digit2: 'two', KeyZ: 'come', KeyX: 'back', KeyC: 'boss',
  },
  pad: { r2: 'hit', south: 'hit', west: 's0', north: 's1', r1: 's2', up: 'shop', down: 'home', left: 'one', right: 'two', l1: 'boss' },
  on: () => mode === 'play',
  used: () => { if (touch) setTouch(false); },
  change: (lost) => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    if (lost && mode === 'play') pause();
  },
  pause: (byPad) => { if (mode === 'play') { if (!byPad || !party?.sheet) pause(); } else if (!byPad) goBack(); else if (!party?.sheet && (mode === 'paused' || mode === 'shop')) go(); },
  mute: () => mute(),
  when: () => !party?.sheet && mode !== 'shop',
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'paused') go(); }; },
});
const { controls, keys, pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (!guide.close()) goBack(); });
/** The name of a key and of a button on the page, which change when the player chooses another one. */
const keyed = (usual: string): HTMLElement => { const k = el('kbd', io.key(usual), 'pc'); k.dataset.key = usual; return k; }, padded = (usual: string): HTMLElement => { const k = el('kbd', io.button(usual), 'gp'); k.dataset.cap = usual; return k; };
function goBack(): void { if (party?.back()) return; if (mode === 'paused' || mode === 'shop') go(); else if (mode === 'cast') toTitle(); else if (mode === 'done') pickAgain(); }
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { touch = on; document.body.classList.toggle('touch', on); fit(); }
function fit(): void { if (!art) return; art.size(innerWidth, innerHeight); art.low = touch && innerWidth < innerHeight ? 190 : 0; }
// On the body and not on the window: an iPhone sends no touches into a frame in which only the window listens.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });

const mouse = { x: 0, y: 0, down: false, used: false };
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; if (hyp(e.clientX - mouse.x, e.clientY - mouse.y) > 2) mouse.used = true; mouse.x = e.clientX; mouse.y = e.clientY; });
$('stage').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; if (touch) setTouch(false); sound.wake(); mouse.down = mouse.used = true; mouse.x = e.clientX; mouse.y = e.clientY; });
addEventListener('pointerup', () => { mouse.down = false; });
addEventListener('contextmenu', (e) => e.preventDefault());

const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode !== 'play' && WAYS[e.code] && !guide.front) {
    // Panels are used with the arrows, too.
    const root = $(mode), all = Array.from(root.querySelectorAll<HTMLElement>('button,a[href]')).filter((b) => !(b as HTMLButtonElement).disabled && b.getClientRects().length > 0), now = document.activeElement as HTMLElement;
    e.preventDefault();
    const next = root.contains(now) && now !== root ? ahead(all, now, WAYS[e.code]) : root.querySelector<HTMLElement>('[data-first]') ?? all[0];
    next?.focus({ preventScroll: true }); next?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (e.repeat) return;
  if (mode === 'shop' && controls.keys('shop').includes(e.code)) go();
});

/** A skill that waits to be used, for a moment, should it not be possible at once. */
let wish: { slot: number; ax: number; ay: number; t: number } | null = null;
/** A skill whose button is held on a gamepad or a phone, and where it would go. */
let held: { slot: number; ax: number; ay: number; aimed: boolean } | null = null;
let aiming: Aiming | null = null;
const orders: string[] = [];
const say = (what: 'come' | 'back' | 'boss') => { orders.push(`say:${what}`); document.body.classList.remove('calling'); };
function perk(n: number): void { if (sim.owed(me().hero!) >= 0) orders.push(`perk:${n}`); }
/** From the animal to the mouse, 1 for as far as the skill reaches. */
function atMouse(range: number): [number, number] { const [x, y] = art.toMap(mouse.x, mouse.y), u = me(), dx = x - u.x, dy = y - u.y, d = hyp(dx, dy) || 1, k = Math.min(1, d / range) / d; return [dx * k, dy * k]; }
function read(): Input {
  const i = idle(), u = me(), p = u.hero!, taken = thumbs.take(), s = thumbs.pulled, a = thumbs.aimed;
  i.mx = keys.axis('left', 'right'); i.my = keys.axis('up', 'down');
  if (!i.mx && !i.my) { if (s && hyp(s.dx, s.dy) > 9) { i.mx = s.dx / 40; i.my = s.dy / 40; } else if (pad.active) { i.mx = pad.left.x; i.my = pad.left.y; } }
  const d = hyp(i.mx, i.my); if (d > 1) { i.mx /= d; i.my /= d; }
  i.hit = keys.down('hit') || mouse.down || pad.down('hit') || taken.has('hit');
  if (mouse.down) [i.ax, i.ay] = atMouse(60); else if (pad.active && hyp(pad.right.x, pad.right.y) > 0.3) { i.ax = pad.right.x; i.ay = pad.right.y; }
  if (keys.hit('s0') || keys.hit('s1') || keys.hit('s2') || keys.hit('hit')) mouse.used = false;
  for (let n = 0; n < 3; n++) {
    if (keys.hit(`s${n}` as Act)) wish = { slot: n, ax: 0, ay: 0, t: 0.35 };
    if (keys.hit(`m${n}` as Act)) { const [ax, ay] = mouse.used ? atMouse(sim.skill(p, n).range) : [0, 0]; wish = { slot: n, ax, ay, t: 0.35 }; }
  }
  // Thumbs and gamepads show where it goes as long as the button is down, and let go to use it.
  const now = [0, 1, 2].find((n) => taken.has(`s${n}` as 's0') || pad.down(`s${n}` as Act));
  if (held && held.slot !== now) { wish = { slot: held.slot, ax: held.aimed ? held.ax : 0, ay: held.aimed ? held.ay : 0, t: 0.35 }; held = null; }
  if (now !== undefined) {
    held ??= { slot: now, ax: 0, ay: 0, aimed: false };
    const [x, y] = a ? [a.dx / 44, a.dy / 44] : pad.active ? [pad.right.x, pad.right.y] : [0, 0], q = hyp(x, y);
    if (q > 0.28) { held.aimed = true; held.ax = x / Math.max(1, q); held.ay = y / Math.max(1, q); }
    else if (a) held.aimed = false;
  }
  aiming = held && sim.can(p, held.slot) && !u.dead ? (held.aimed ? held : (([ax, ay]) => ({ slot: held!.slot, ax, ay }))(sim.aim(u, held.slot, i.mx, i.my))) : null;
  if (wish) {
    if (sim.can(p, wish.slot) && !u.dead) { i.cast = wish.slot; i.ax = wish.ax; i.ay = wish.ay; if (!p.dash && p.hold <= 0 && !p.busy && !u.marks.stun) wish = null; }
    else if (wish.t > 0.33) sound.play('no', 0.6);
    if (wish && (wish.t -= 1 / HZ) <= 0) wish = null;
  }
  i.home = keys.hit('home') || pad.hit('home') || goHome; goHome = false;
  const owed = sim.owed(p) >= 0;
  if (keys.hit('one')) perk(0); if (keys.hit('two')) perk(1);
  if (pad.hit('one')) owed ? perk(0) : say('come'); if (pad.hit('two')) owed ? perk(1) : say('back');
  for (const k of ['come', 'back', 'boss'] as const) if (keys.hit(k) || (k === 'boss' && pad.hit(k))) say(k);
  if (keys.hit('shop') || pad.hit('shop')) wantShop = true;
  i.order = orders.shift() ?? '';
  keys.flush(); pad.flush();
  return i;
}
let goHome = false;
let wantShop = false;

// ---- screens --------------------------------------------------------------------------------------------
function show(next: Mode): void {
  mode = next;
  for (const id of ['title', 'cast', 'shop', 'paused', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  document.body.classList.remove('calling');
  keys.clear(); thumbs.clear(); pad.clear(); mouse.down = false; held = null; aiming = null; wish = null;
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); loop.rest(); }
function pause(): void { board('board'); show('paused'); $('resume').focus({ preventScroll: true }); }
function toTitle(): void { away(); if (!demo) begin(true); show('title'); $('start').focus({ preventScroll: true }); }
function pickAgain(): void { away(); show('cast'); choose(); ($('grid').children[CAST.indexOf(hero)] as HTMLElement).focus({ preventScroll: true }); }
function mute(): void { sound.muted = !sound.muted; for (const b of document.querySelectorAll('.mute')) b.textContent = sound.muted ? T.soundOn : T.soundOff; }
function begin(show: boolean, seed = (Math.random() * 2 ** 31) | 0): void {
  demo = show;
  sim = new Sim(show ? { seed, hero, level: 1, bots: [1, 1] } : { seed, hero, level });
  ME = show ? sim.s.players[2].id : sim.s.players[0].id;
  fresh(show, EFFORTS[level]);
}
/** The match as it goes on every device at the table. */
function together(deal: Deal<HeroId, Opts>): void {
  news = [];
  live = party!.playLive(online, () => (mode === 'play' ? read() : { ...idle(), order: orders.shift() ?? '' }), (events) => { news.push(...(events as Ev[])); });
  ({ sim, mine: ME } = live);
  demo = false;
  names = art.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  fresh(false, party!.alone ? EFFORTS[deal.opts.level] : 'normal');
  go();
}
/** Leaves the others, if there are any. */
function away(): void { live = null; party?.done(); names.clear(); }
function fresh(show: boolean, effort: (typeof EFFORTS)[number]): void {
  warm = show ? 1300 : 0;
  loop.reset(); art.reset(sim, ME);
  drops.clear();
  if (!show) pay.begin(effort);
  endIn = beaten = 0; orders.length = 0; feed.length = 0; $('feed').replaceChildren(); $('banner').className = ''; bigIn = 0; wantShop = goHome = false; seenPerk = -2; tipped = false;
  if (!show) hudStart();
}
function start(seed?: number): void { sound.wake(); save(); if (party) { away(); return party.ready(hero, { level, versus: false }); } begin(false, seed); go(); }
const el = (tag: string, text = '', name = ''): HTMLElement => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; };
const press = (id: string, n: number) => [...$(id).children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));

// ---- choosing ----
function choose(): void {
  press('grid', CAST.indexOf(hero)); press('levels', level);
  const g = $<HTMLCanvasElement>('full').getContext('2d')!; g.clearRect(0, 0, 58, 68); g.drawImage(portrait(sheet, hero), 0, 0);
  $('name').textContent = T.names[hero]; $('role').textContent = T.roles[HEROES[hero].role];
  const [always, ...three] = T.skills[hero];
  $('kit').replaceChildren(...[[T.always, always, ''], ...three.map(([n, about], i) => [n, about, `${hero}${i}`])].map(([n, about, id], i) => {
    const li = el('li'), head = el('div'), b = el('b', n), caps = [null, ['Q', 's0', 'west'], ['E', 's1', 'north'], ['R', 's2', 'r1']][i];
    if (id) li.append(signOf(id, 34)); else { const c = portrait(sheet, hero, true); li.append(c); }
    head.append(b);
    if (caps) { const s = el('small'), k = keyed(caps[0]!), q = padded(caps[2]!); s.append(k, q, ` ${Math.round(HEROES[hero].skills[i - 1].cd)} s${i === 3 ? ` · ${T.from}` : ''}`); head.append(s); }
    li.append(head, el('p', about));
    return li;
  }));
}

// ---- the shop ----
let picked: PluginId = 'double';
/** What a plug-in gives at each of its three levels, in words. */
function gives(id: PluginId, at = -1): string {
  const v = PLUGINS[id] as readonly number[], share = v[2] < 1 || (v[0] < 1), text = (n: number) => (share ? `${Math.round(n * 100)}%` : `${n}`);
  return T.plugins[id][1].replace('{}', at < 0 ? v.map(text).join(' / ') : text(v[at]));
}
function shop(): void {
  const p = me().hero!, wishes = WISH[HEROES[p.who].role];
  picked = wishes.find((id) => sim.price(p, id) && sim.room(p, id) && sim.price(p, id) <= p.bytes) ?? wishes.find((id) => sim.price(p, id) && sim.room(p, id)) ?? picked;
  show('shop'); stock();
  ($('shelves').children[PLUGIN_IDS.indexOf(picked)] as HTMLElement).focus({ preventScroll: true });
}
const owns = (p: Player, id: PluginId) => (p.plugs.find((q) => q.id === id)?.level ?? 0) + p.wait.filter((q) => q === id).length;
function stock(): void {
  const p = me().hero!, wishes = WISH[HEROES[p.who].role];
  $('have').textContent = `${Math.floor(p.bytes)} ${T.bytes}`;
  PLUGIN_IDS.forEach((id, i) => {
    const b = $('shelves').children[i] as HTMLElement, price = sim.price(p, id), have = owns(p, id), free = sim.room(p, id);
    b.className = `${have ? 'own ' : ''}${!price || !free || price > p.bytes ? 'dear ' : ''}${wishes.includes(id) ? 'wish' : ''}`;
    b.querySelector('b')!.textContent = price ? `${price}` : '✓'; b.querySelector('em')!.textContent = '●'.repeat(have);
  });
  press('shelves', PLUGIN_IDS.indexOf(picked));
  const price = sim.price(p, picked), free = sim.room(p, picked), have = owns(p, picked), buy = $<HTMLButtonElement>('buy');
  $('thing').textContent = T.plugins[picked][0]; $('fit').textContent = wishes.includes(picked) ? T.good : ''; $('about').textContent = gives(picked);
  buy.disabled = !price || !free || price > p.bytes;
  buy.textContent = !price ? T.most : !free ? T.full : price > p.bytes ? T.dear(Math.ceil(price - p.bytes)) : `${have ? T.better : T.buy} ${price}`;
  $('sell').hidden = !p.plugs.some((q) => q.id === picked); $('sell').textContent = T.sell;
  $('rack').replaceChildren(el('span', `${T.have} ${new Set([...p.plugs.map((q) => q.id), ...p.wait]).size}/${PLACES}`), ...p.plugs.map((q) => { const li = el('li', '', ''); li.append(signOf(q.id, 28), '●'.repeat(q.level)); return li; }), ...p.wait.map((id) => { const li = el('li', '', 'wait'); li.append(signOf(id, 28), T.wait); return li; }));
}
/** Time stands still in the shop, so an order is carried out on its own. */
function trade(what: string): void {
  const p = me().hero!, before = p.bytes, had = document.activeElement as HTMLElement | null;
  if (live) {
    // The others go on meanwhile, so it is asked for like anything else.
    const [k, id] = what.split(':') as ['buy' | 'sell', PluginId], price = sim.price(p, id), can = k === 'sell' || (price > 0 && p.bytes >= price && sim.room(p, id));
    if (can) orders.push(what);
    return sound.play(can ? 'buy' : 'no');
  }
  sim.deal(ME, what);
  sound.play(p.bytes !== before ? 'buy' : 'no');
  stock();
  if (had && (had as HTMLButtonElement).disabled) ($('shelves').children[PLUGIN_IDS.indexOf(picked)] as HTMLElement).focus({ preventScroll: true });
}

// ---- over the field ------------------------------------------------------------------------------------------
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function name(e: HTMLElement, now: string): void { if (e.className !== now) e.className = now; }
let bigIn = 0;
const feed: { li: HTMLElement; t: number }[] = [];
function big(text: string, small = '', tone = '', secs = 2.4): void { put('big', text); put('small', small); $('banner').className = `on ${tone}`; bigIn = secs; }
function faces(): void {
  for (const t of [us(), them()]) $(t !== us() ? 'theirs' : 'ours').replaceChildren(...sim.s.players.filter((p) => sim.teamOf(p) === t).map((p) => { const li = el('li', '', p.id === ME ? 'me' : ''); li.dataset.id = `${p.id}`; li.style.setProperty('--c', t !== us() ? 'var(--orange)' : 'var(--blue)'); li.append(portrait(sheet, p.who, true), el('b'), el('i')); li.title = names.get(p.id) ?? T.names[p.who]; return li; }));
}
let acts: HTMLElement[][] = [];
function hudStart(): void {
  for (const k in shown) delete shown[k];
  faces();
  const caps = [['Q', 'west'], ['E', 'north'], ['R', 'r1']];
  $('keys').replaceChildren(...[0, 1, 2].map((n) => { const d = el('div', '', `act${n === 2 ? ' big' : ''}`), k = keyed(caps[n][0]), q = padded(caps[n][1]); d.append(signOf(`${hero}${n}`, 42), el('i', '', 'cool'), k, q); d.title = T.skills[hero][n + 1][0]; return d; }));
  for (let n = 0; n < 3; n++) { const b = $(`b-s${n}`); b.querySelector('canvas')?.remove(); b.prepend(signOf(`${hero}${n}`, 42)); }
  acts = [0, 1, 2].map((n) => [$('keys').children[n] as HTMLElement, $(`b-s${n}`)]);
  document.documentElement.style.setProperty('--mine', TINT[hero]);
}
/** What matters most just now, in one line. */
let tipped = false;
function line(): [string, string] {
  const { s } = sim, u = me(), p = u.hero!;
  if (s.won >= 0) return ['', ''];
  if (u.dead) return [T.back(Math.ceil(p.gone)), 'bad'];
  if (p.pull > 0) return [T.line.pulling, 'good'];
  if (s.open[us()]) return [T.line.ours, 'bad'];
  if (s.open[them()]) return [T.line.open, 'good'];
  if (p.recall > 0) return [T.line.homing, ''];
  if (s.units.some((q) => q.team === them() && (q.kind === 'tower' || q.kind === 'core') && !q.dead && q.target === ME)) return [T.line.shot, 'bad'];
  if (u.hp < u.max * 0.3 && !sim.atHome(u)) return [T.line.low, 'bad'];
  const near = PLUGS[them()].findIndex(([x, y], l) => s.plugs[them()][l] && hyp(x - u.x, y - u.y) < 700 && !s.units.some((q) => q.kind === 'tower' && q.team === them() && q.lane === l));
  if (near >= 0) return [T.line.free, 'good'];
  if (hyp(CORES[them()][0] - u.x, CORES[them()][1] - u.y) < 620 && !s.plugs[them()].includes(false)) return [T.line.shield, ''];
  if (p.wait.length) return [T.line.bought, ''];
  if (played < 5) {
    if (inFold(u) >= 0) return [T.line.fold, ''];
    const wall = s.units.find((q) => q.kind === 'tower' && q.team === them() && hyp(q.x - u.x, q.y - u.y) < 640);
    if (wall && !s.units.some((q) => isMob(q) && q.team === us() && hyp(q.x - wall.x, q.y - wall.y) < wall.range)) return [T.line.cover, ''];
    if (!tipped) { if (s.units.filter((q) => q.kind === 'tower' && q.team === them()).length < 6) tipped = true; return [T.line.first, '']; }
  }
  return ['', ''];
}
let seenPerk = -2;
let pullAt = 0;
function hud(dt: number): void {
  const { s } = sim, u = me(), p = u.hero!;
  put('time', clock(sim.secs)); put('a', `${s.kills[us()]}`); put('z', `${s.kills[them()]}`);
  for (const t of [0, 1]) s.plugs[t ? them() : us()].forEach((on, l) => name($(`p${t}`).children[l] as HTMLElement, on ? '' : 'no'));
  for (const li of document.querySelectorAll<HTMLElement>('#strip li')) { const q = sim.unit(+li.dataset.id!)!, h = q.hero!; name(li, `${q.id === ME ? 'me' : ''}${q.dead ? ' out' : ''}`); const [, b, i] = [...li.children] as HTMLElement[], n = q.dead ? `${Math.ceil(h.gone)}` : ''; if (b.textContent !== n) b.textContent = n; const w = q.dead ? 0 : q.seen[us()] ? Math.ceil((q.hp / q.max) * 20) * 5 : 100; i.style.width = `${w}%`; }
  const [text, tone] = line(); put('line', text); name($('line'), tone);
  if (bigIn > 0 && (bigIn -= dt) <= 0) $('banner').className = '';
  for (const q of feed) if ((q.t -= dt) <= 0) q.li.remove();
  while (feed.length && feed[0].t <= 0) feed.shift();
  $('hp').style.transform = `scaleX(${Math.max(0, u.hp / u.max)})`; put('hp-n', `${Math.max(0, Math.ceil(u.hp))} / ${u.max}`); name($('life'), u.hp < u.max * 0.3 ? 'low' : '');
  $('xp').style.transform = `scaleX(${p.level >= TOP ? 1 : p.xp / need(p.level)})`;
  for (let n = 0; n < 3; n++) {
    const cd = p.cds[n], full = sim.skill(p, n).cd, locked = n === 2 && p.level < ULT;
    for (const b of acts[n]) { b.classList.toggle('ready', !cd && !locked); b.classList.toggle('off', cd > 0 || locked); const c = b.querySelector<HTMLElement>('.cool')!, v = locked ? `${ULT}` : cd > 0 ? `${Math.ceil(cd)}` : ''; c.style.setProperty('--v', cd > 0 ? (1 - cd / full).toFixed(3) : locked ? '0' : '1'); if (c.textContent !== v) c.textContent = v; }
  }
  put('purse', `${Math.floor(p.bytes)}`);
  $('shop-b').classList.toggle('can', WISH[HEROES[p.who].role].some((id) => sim.price(p, id) && sim.room(p, id) && sim.price(p, id) <= p.bytes));
  $('home-b').classList.toggle('on', p.recall > 0);
  const sum = p.plugs.map((q) => q.id + q.level).join() + '|' + p.wait.join();
  if (shown.mine !== sum) { shown.mine = sum; $('mine').replaceChildren(...[...p.plugs.map((q) => [q.id, `${q.level}`]), ...[...new Set(p.wait)].filter((id) => !p.plugs.some((q) => q.id === id)).map((id) => [id, '…'])].map(([id, n]) => { const i = el('i', '', n === '…' ? 'wait' : ''); i.append(signOf(id, 27), el('b', n)); i.title = T.plugins[id as PluginId][0]; return i; })); }
  const owed = sim.owed(p);
  if (owed !== seenPerk) {
    seenPerk = owed; $('perk').hidden = owed < 0;
    if (owed >= 0) $('perk').lastElementChild!.replaceChildren(...HEROES[p.who].perks[owed].map((c, n) => { const b = el('button'), d = el('span'), k = keyed(`${n + 1}`), q = padded(n ? 'right' : 'left'); d.append(el('b', T.skills[p.who][owed + 1][0]), T.changes[c]); b.append(signOf(`${p.who}${owed}`, 38), d, k, q); b.addEventListener('click', () => perk(n)); return b; }));
  }
  if (p.pull > 0 && (pullAt -= dt) <= 0) { sound.play('pull'); pullAt = 0.4; }
}
/** Coins fall where somebody the player beat, or helped to beat, was. */
function earned(events: Ev[]): void {
  drops.owed += pay.made(value.made(sim.s, ME));
  const { kills, helps } = me().hero!;
  if (kills + helps === beaten) return;
  beaten = kills + helps;
  const e = events.find((q) => q.e === 'kill' && sim.unit(q.id)?.team === them()), b = e && 'id' in e ? sim.unit(e.id) : null;
  if (b) drops.fall(art.toPage(b.x, b.y - 30));
}
function tell(events: Ev[]): void {
  const u = me();
  for (const e of events) {
    const loud = (x: number, y: number) => Math.max(0, 1 - hyp(x - u.x, y - u.y) / 1000), of = (id: number) => { const q = sim.unit(id); return q ? (id === ME ? 1 : q.seen[us()] ? loud(q.x, q.y) * 0.5 : 0) : 0; };
    switch (e.e) {
      case 'hurt': if (e.id === ME) sound.play('hurt', 0.8); else if (e.by === ME) sound.play('hit', 0.8); break;
      case 'swing': case 'shoot': { const v = of(e.id); if (v > 0.05) sound.play(e.e, e.id === ME ? 0.8 : v * 0.5); break; }
      case 'cast': { const v = of(e.id); if (v > 0.05) sound.play(`cast${e.slot}` as 'cast0', v); break; }
      case 'boom': { const v = loud(e.x, e.y); if (v > 0.05) sound.play('boom', v * 0.8); break; }
      case 'heal': if (e.id === ME && e.n > 30) sound.play('heal'); break;
      case 'bytes': if (e.id === ME) sound.play('last', 0.7); break;
      case 'level': if (e.id === ME) { sound.play('level'); if (u.hero!.level === ULT) big(T.big.ult, T.skills[hero][3][0], 'good'); } break;
      case 'home': case 'back': if (e.id === ME) sound.play(e.e); break;
      case 'put': if (e.id === ME) sound.play('buy'); break;
      case 'kill': {
        const a = sim.unit(e.by), b = sim.unit(e.id)!, li = el('li', '', e.by === ME || e.id === ME ? 'mine' : ''), head = (q: Unit) => { const c = portrait(sheet, q.hero!.who, true); c.style.setProperty('--c', q.team !== us() ? 'var(--orange)' : 'var(--blue)'); return c; };
        if (a?.hero) li.append(head(a)); else li.append(b.team !== us() ? T.blue : T.orange);
        li.append('✕', head(b)); $('feed').append(li); feed.push({ li, t: 6 }); if (feed.length > 4) feed.shift()!.li.remove();
        sound.play(e.id === ME ? 'out' : e.by === ME ? 'kill' : 'mate', e.id === ME || e.by === ME ? 1 : 0.5);
        if (a?.hero && e.streak >= 3) big(T.streak(names.get(a.id) ?? T.names[a.hero.who], e.streak), '', a.team !== us() ? 'bad' : 'good', 1.8);
        break;
      }
      case 'tower': big(T.tower(e.team === us()), T.lanes[e.lane], e.team !== us() ? 'good' : 'bad'); sound.play('fall'); break;
      case 'plug': big(T.pulled(e.team === us()), e.team !== us() ? T.small.plugged : T.lanes[e.lane], e.team !== us() ? 'good' : 'bad', 3); sound.play(e.team !== us() ? 'plug' : 'bad'); break;
      case 'open': big(e.team !== us() ? T.big.opened : T.big.oursOpen, e.team !== us() ? T.small.opened : T.small.oursOpen, e.team !== us() ? 'good' : 'bad', 3.4); sound.play('fall'); break;
      case 'shut': big(e.team !== us() ? T.big.shut : T.big.oursShut, '', e.team !== us() ? 'bad' : 'good'); sound.play('reboot'); break;
      case 'soon': if (e.what === 'boss') big(T.big.soon); break;
      case 'boss': big(T.big.boss, T.small.boss, '', 3); sound.play('boss'); break;
      case 'reboot': big(e.team !== us() ? T.big.bossWon : T.big.bossLost, e.team !== us() ? T.small.bossWon : T.small.bossLost, e.team !== us() ? 'good' : 'bad', 3.2); sound.play('reboot'); break;
      case 'turn': big(T.big.turn, '', '', 1.5); sound.play('turn', 0.7); break;
      case 'late': case 'final': big(T.big[e.e], T.small[e.e], 'bad', 3.4); sound.play('bad'); break;
      case 'wave': if (sim.secs < 20) { big(T.big.wave, T.small.wave); sound.play('wave'); } break;
      case 'said': if (sim.unit(e.id)?.team === us()) { big(T.said[e.what as 'come'], '', '', 1.5); sound.play('call'); } break;
      case 'over': endIn = 2.8; sound.play(e.won === us() ? 'won' : 'lost'); break;
    }
  }
}
/** Everybody and what they did. */
function board(id: string): void {
  const rows: HTMLElement[] = [], { s } = sim;
  for (const t of [us(), them()]) {
    const head = el('li', '', 'head'); head.append(el('i'), el('span', t !== us() ? T.orange : T.blue), ...T.table.map((v) => { const i = el('i'); i.title = v; i.append(el('b', v), el('b', v.length > 4 ? `${v.slice(0, 3)}.` : v, 'short')); return i; }), el('i')); rows.push(head);
    for (const p of s.players) if (sim.teamOf(p) === t) {
      const li = el('li', '', p.id === ME ? 'me' : ''), f = portrait(sheet, p.who, true), d = el('div'); f.className = 'f'; li.style.setProperty('--c', t !== us() ? 'var(--orange)' : 'var(--blue)');
      d.append(...p.plugs.map((q) => signOf(q.id, 26)));
      li.append(f, el('span', names.get(p.id) ?? T.names[p.who]), ...[p.kills, p.deaths, p.helps].map((v) => el('i', `${v}`)), el('i', p.dealt > 999 ? `${(p.dealt / 1000).toFixed(1)}k` : `${Math.round(p.dealt)}`), d); rows.push(li);
    }
  }
  $(id).replaceChildren(...rows);
}
function finish(): void {
  guide.close();
  const own = us(), won = sim.s.won === own, score = [sim.s.kills[own], sim.s.kills[1 - own]] as const;
  live = null; party?.done();
  $('verdict').textContent = won ? T.won : T.lost;
  $('story').textContent = T.story(won, clock(sim.secs), ...score);
  pay.made(value.made(sim.s, ME)); pay.prize(value.prize(sim.s, own)); pay.show($('story'));
  scored({ g: 'plug', r: won ? 'won' : 'lost', u: 'score', n: [...score], s: sim.secs, h: me().hero!.who });
  $('done').className = `panel ${won ? 'won' : 'lost'}`;
  board('last'); played++; save(); show('done');
  $('done').scrollTop = 0; $('again').focus({ preventScroll: true });
}

function frame(dt: number): void {
  music.page('game');
  controls.read();
  menu.read(dt);
  if (mode === 'title' && demo) {
    // The match behind the title begins in the middle of things.
    for (let n = 0; n < 60 && warm > 0; n++, warm--) { sim.step(); if (warm === 1) art.reset(sim, ME); }
    loop.steps(dt, () => { sim.step(); art.take(sim, sim.events); });
    if (sim.s.won >= 0) begin(true);
    const u = me(); art.draw(sim, dt, loop.between, null, u.dead ? { x: 1480, y: 1280 } : u);
    return;
  }
  if (!runs()) return;
  const happened = (events: Ev[]) => { art.take(sim, events); tell(events); earned(events); };
  loop.steps(dt, () => { if (live) return live.step(); if (sim.s.won >= 0) return; sim.step({ [ME]: read() }); happened(sim.events); });
  let between = loop.between;
  if (live) { between = live.see(between); happened(news.splice(0)); }
  if (mode === 'shop' && ticks % 6 === 0) stock();
  if (wantShop) { wantShop = false; if (sim.s.won < 0) return shop(); }
  hud(dt);
  const lead: [number, number] = mouse.used && !touch && !pad.active ? [((mouse.x - innerWidth / 2) / art.scale) * 0.16, ((mouse.y - innerHeight / 2) / art.scale) * 0.16] : pad.active ? [pad.right.x * 110, pad.right.y * 90] : [0, 0];
  const end = sim.s.won >= 0 ? CORES[1 - sim.s.won] : null;
  art.draw(sim, dt, sim.s.won >= 0 ? 1 : Math.min(1, between), aiming, end ? { x: end[0], y: end[1] } : null, lead);
  if (++ticks % 5 === 0) art.map(sim, $<HTMLCanvasElement>('map'));
  if (endIn > 0 && (endIn -= dt) <= 0) finish();
}
let ticks = 0;
const loop = new Loop(frame, HZ);

// ---- the words of this language ---
for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
for (const e of document.querySelectorAll<HTMLElement>('[data-l]')) e.setAttribute('aria-label', T[e.dataset.l as 'title']);
for (const b of document.querySelectorAll('.mute')) b.textContent = T.soundOff;
document.title = T.title;
$('how').replaceChildren(...T.how.map((v) => el('li', v)));
// On the website, <html data-hall> says where the list of games is.
{ const { hall } = document.documentElement.dataset; for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; } }
/** The keys of each kind of input, for the pause. */
{
  const group = (kind: string, list: [string[], string][]) => list.map(([caps, what]) => { const s = el('span', '', kind); for (const c of caps) { const k = el('kbd'); k.dataset[kind === 'gp' ? 'cap' : 'key'] = c; s.append(k, ' '); } s.append(what); return s; });
  $('keys-p').replaceChildren(
    ...group('pc', [[['W', 'A', 'S', 'D'], T.move], [['J'], T.hit], [['Q', 'E'], T.skill], [['K', 'L'], T.skill], [['R', 'I'], T.ult], [['B'], T.shop], [['T'], T.home], [['Z', 'X', 'C'], T.call]]),
    ...group('gp', [[['lstick'], T.move], [['r2'], T.hit], [['west', 'north'], T.skill], [['r1'], T.ult], [['rstick'], T.aim], [['up'], T.shop], [['down'], T.home], [['left', 'right', 'l1'], T.call]]), el('span', T.touch, 'ph'));
}

// ---- the start ------------------------------------------------------------------------------------------------
void image(TEAM).then((img) => {
  sheet = img;
  art = new Renderer($<HTMLCanvasElement>('stage'), img);
  const click = (e: Element, fn: () => void, note: 'pick' | '' = 'pick') => e.addEventListener('click', () => { sound.wake(); if (note) sound.play(note); fn(); });
  $('grid').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(portrait(sheet, h), el('span', T.names[h]), el('small', T.roles[HEROES[h].role])); click(b, () => { hero = h; choose(); }); return b; }));
  $('levels').replaceChildren(...T.levels.map((v, n) => { const b = el('button', v); click(b, () => { level = n; choose(); }); return b; }));
  $('shelves').replaceChildren(...PLUGIN_IDS.map((id) => { const b = el('button'); b.append(el('em'), signOf(id, 46), el('span', T.plugins[id][0]), el('b')); click(b, () => { if (picked === id && (pad.active || document.body.classList.contains('keyed'))) return trade(`buy:${id}`); picked = id; stock(); }); b.addEventListener('focus', () => { if (picked !== id) { picked = id; stock(); } }); return b; }));
  $('calls').replaceChildren(...(['come', 'back', 'boss'] as const).map((k, n) => { const b = el('button', T.calls[k]); b.append(' '); b.append(keyed('ZXC'[n]), padded(['left', 'right', 'l1'][n])); click(b, () => say(k), ''); return b; }));
  $('home-b').prepend(signOf('home', 27)); $('shop-b').prepend(signOf('shop', 27)); $('call-b').append(signOf('call', 27)); $('b-hit').append(signOf('hit', 60));
  byteIcon($<HTMLCanvasElement>('coin').getContext('2d')!, 16, 16, 30, true);
  click($('start'), pickAgain);
  click($('leave'), () => start()); click($('again'), () => start()); click($('anew'), () => start());
  click($('change'), pickAgain); click($('other'), pickAgain); click($('resume'), go); click($('shut'), go); click($('pause'), pause);
  click($('buy'), () => trade(`buy:${picked}`), ''); click($('sell'), () => trade(`sell:${picked}`), '');
  click($('shop-b'), () => { wantShop = true; }); click($('home-b'), () => { goHome = true; ($('home-b') as HTMLButtonElement).blur(); }); click($('call-b'), () => document.body.classList.toggle('calling'));
  for (const b of document.querySelectorAll('.mute')) b.addEventListener('click', mute);
  // Whether keys are in use, so that Enter on a chosen thing in the shop buys it.
  addEventListener('keydown', () => document.body.classList.add('keyed'), true); addEventListener('pointerdown', () => document.body.classList.remove('keyed'), true);
  setTouch(touch); io.caps();
  addEventListener('resize', fit);
  addEventListener('blur', () => { if (mode === 'play' && !touch && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
  begin(true); show('title');
  // For the tests, which look at the state and cannot wait for a whole match.
  Object.assign(globalThis, { plug: { party, get live() { return live; }, get sim() { return sim; }, get mode() { return mode; }, get me() { return me(); }, get aiming() { return aiming; }, art, frame, hud, start, end: finish, stop() { loop.stop(); }, sign, CHANGE, PERKS_AT, PULL } });
  ruled(mod, Sim, RULES);
  mods({ id: 'plug', samples, mod, party, loop, sound, keys: ['plug', 'plug-keys'], set: () => ({ plug: { hero, level, played } }) });
  guideButtons(io, '#resume');
  loop.start();
});
