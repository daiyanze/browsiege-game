// The page around the siege: the clock, the pointer, the shop and the words.
import '../../../shared/content/saving';
import SHEET from 'virtual:animals';
import { Fit, Loop, Menu, Nudges, Pad, keep, kept, onPress } from '../../../shared/engine';
import { Drops, Pay } from '../../../shared/content/pay';
import { Bot, STYLES } from './bots';
import { ANIMALS, EARLY, KINDS, LEVELS, LIVES, TEAM, type Kind } from './data';
import { Board, HEAD, RANK, type Ghost } from './draw';
import { HZ, Sim, cells, type Block, type Ev, type Order, type Pet } from './sim';
import { newSound } from './sound';
import { T } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Input, type Opts } from './online';
import { enter, textIn } from '../../../shared/engine/mods';
import { ModPage, type Given, type Said } from './modpage';
import { ModRules, SIEGE, apply } from './mods';

/** With a mod this same script runs once more, in a frame of its own: then this is the way out to the page around it. */
const door = enter<Given>();
const mod = door?.load(SIEGE)[0];
const tell = (m: Said) => door?.say(m);
if (mod) {
  apply(mod, T, document.documentElement.lang);
  // What is kept in the frame is gone with it, so the page tells it and is told.
  keep('siege_levels', door!.data.best);
  keep('siege_team', door!.data.team);
}

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const sound = newSound();
const board$ = $<HTMLCanvasElement>('board');
let board: Board;
let level = 0;
/** What the player defends: there the coins of a wave fall. */
const home = (up: number): [number, number] => { const r = board$.getBoundingClientRect(), [x, y] = board.toPicture(...sim.map.home); return [r.left + x, r.top + y - up]; };
const pay = new Pay(), drops = new Drops(board$, () => home(30));
let sim = new Sim();
let bot: Bot | null = null;
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let fast = false;
let endIn = 0;
/** Friends at this table, when a lobby is around the page, and the round with them. */
/** Not with a mod, which the others do not have. */
const party = door ? null : Party.here<null, Opts>({ game: online, begin: together, back: () => { away(); levels(); } });
let live: Live<Sim, Input> | null = null;
/** What one would like to do, one for each step, and what has happened since the last picture. */
let wishes: Order[] = [];
let news: Ev[] = [];
/** With friends an order takes a moment. Else it is done at once. */
function order(o: Order): boolean {
  if (!live) return sim.order(o);
  wishes.push(o);
  return true;
}
/** Where one has just placed somebody who can be turned. */
let placed: [number, number] | null = null;

/** The kinds taken along, in the order of the bar. */
let team: Kind[] = KINDS.slice(0, TEAM);
{
  const was = kept('siege_team');
  const good = Array.isArray(was) ? (was as Kind[]).filter((k, i, all) => KINDS.includes(k) && all.indexOf(k) === i).slice(0, TEAM) : [];
  if (good.length) team = good;
}

// ---- what is picked and what is being dragged -----------------------------------------------
let shop: Kind | null = null;
let picked = 0;
/** `lift`: a finger hides what is under it, so what it drags floats above. */
let drag: { what: 'new' | 'pet' | 'block' | 'tap'; kind?: Kind; thing?: Pet | Block; dx: number; dy: number; x: number; y: number; sx: number; sy: number; moved: boolean; lift: number; was: boolean } | null = null;
let hover: [number, number] | null = null;
const petNow = () => sim.s.pets.find((p) => p.id === picked);

function ghost(): Ghost | null {
  let kind: Kind | undefined;
  let block: Block | undefined;
  let at: [number, number] | null = null;
  if (drag?.moved && drag.what !== 'tap') {
    const [x, y] = board.toCell(drag.x, drag.y - drag.lift);
    at = [x - drag.dx, y - drag.dy];
    if (drag.what === 'block') block = drag.thing as Block;
    else kind = drag.kind;
  } else if (shop && hover && !drag) { kind = shop; at = board.toCell(...hover); }
  if (!at || (!kind && !block)) return null;
  const { cols, rows } = sim.map;
  const [w, h] = [block?.w ?? 1, block?.h ?? 1];
  let [x, y] = [Math.round(at[0]), Math.round(at[1])];
  if (y < -1 || y > rows || x < -1 || x > cols) return null;
  x = Math.max(0, Math.min(cols - w, x));
  y = Math.max(0, Math.min(rows - h, y));
  // A mouse that only hovers over something that stands there wants to pick that.
  if (!drag && (sim.petAt(x, y) || sim.blockAt(x, y))) return null;
  const skip = drag?.thing?.id ?? 0;
  const d = sim.fits(cells(x, y, w, h), skip);
  const ok = typeof d !== 'string';
  return { kind, block, x, y, px: drag ? at[0] : x, py: drag ? at[1] : y, ok, roads: ok ? sim.paths(d) : [], dir: kind && ANIMALS[kind].turns && ok ? sim.facing(x, y, kind) : 0 };
}
function deny(why: string): void { toast(why); sound.play('no'); }
function why(x: number, y: number, w = 1, h = 1, skip = 0): string {
  return sim.fits(cells(x, y, w, h), skip) === 'closed' ? T.closed : T.taken;
}
function put(kind: Kind, x: number, y: number): boolean {
  if (sim.s.money < ANIMALS[kind].cost) { deny(T.poor); return false; }
  if (typeof sim.fits([[x, y]]) === 'string' || !order({ do: 'place', kind, x, y })) { deny(why(x, y)); return false; }
  sound.play('place');
  // Whoever works along a line shows at once which way it looks, and can be turned.
  if (ANIMALS[kind].turns) { placed = [x, y]; shop = null; here(); }
  if (sim.s.money < ANIMALS[kind].cost * (live ? 2 : 1)) shop = null;
  used = true;
  return true;
}
/** Picks whoever was placed, as soon as they are there. */
function here(): void { const p = placed && sim.petAt(...placed); if (p) { picked = p.id; placed = null; } }
let used = false;
/** Whether the map has been scrolled yet. */
let looked = false;

function down(x: number, y: number, finger: boolean, card: Kind | null): void {
  if (mode !== 'play' || drag) return;
  sound.wake();
  const base = { dx: 0, dy: 0, x, y, sx: x, sy: y, moved: false, lift: finger ? board.c * 1.1 : 0, was: false };
  if (card) {
    drag = { ...base, what: 'new', kind: card, was: shop === card };
    shop = card;
    picked = 0;
    sound.play('pick');
    return;
  }
  const [cx, cy] = board.toCell(x, y).map(Math.round);
  const pet = sim.petAt(cx, cy);
  const block = sim.blockAt(cx, cy);
  if (pet) drag = { ...base, what: 'pet', kind: pet.kind, thing: pet };
  else if (block) drag = { ...base, what: 'block', thing: block, dx: board.toCell(x, y)[0] - block.x, dy: board.toCell(x, y)[1] - block.y };
  else drag = { ...base, what: 'tap' };
}
function shift(x: number, y: number): void {
  if (!drag) return;
  // Empty ground is for looking about.
  if (drag.what === 'tap' && drag.moved) { board.scroll(drag.y - y); looked = true; }
  drag.x = x;
  drag.y = y;
  if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 9) {
    drag.moved = true;
    if (drag.thing && sim.locked) { deny(T.locked); drag = null; }
  }
}
function up(finger: boolean): void {
  if (!drag) return;
  const g = ghost();
  const d = drag;
  drag = null;
  if (mode !== 'play') return;
  if (d.what === 'new') {
    if (d.moved) { if (g) { if (put(d.kind!, g.x, g.y)) shop = null; } } else if (d.was) shop = null;
  } else if (d.what === 'tap') {
    if (d.moved) return;
    const [x, y] = board.toCell(d.x, d.y).map(Math.round);
    if (shop && sim.inside(x, y)) { if (put(shop, x, y) && finger) shop = null; } else picked = 0;
  } else if (!d.moved) {
    shop = null;
    if (d.what === 'pet') { picked = picked === d.thing!.id ? 0 : d.thing!.id; sound.play('pick'); } else picked = 0;
  } else if (g) {
    const o = d.thing!;
    if (!sim.locked && typeof sim.fits(cells(g.x, g.y, 'w' in o ? o.w : 1, 'h' in o ? o.h : 1), o.id) !== 'string' && order({ do: 'move', id: o.id, x: g.x, y: g.y })) { sound.play('place'); used = true; } else if (g.x !== o.x || g.y !== o.y) deny(why(g.x, g.y, 'w' in o ? o.w : 1, 'h' in o ? o.h : 1, o.id));
  }
}
const cardOf = (t: EventTarget | null) => ((t as HTMLElement | null)?.closest?.('[data-kind]') as HTMLElement | null)?.dataset.kind as Kind | undefined;
// Fingers through touch events and the mouse through pointer events, as in the other games: phones agree on these.
let finger = -1;
for (const el of [board$, $('shop')]) {
  el.addEventListener('touchstart', (e) => {
    const card = cardOf(e.target);
    if (el !== board$ && !card) return;
    e.preventDefault();
    if (drag && Array.from(e.touches).some((t) => t.identifier === finger)) return;
    byKeys(false);
    drag = null;
    const t = e.changedTouches[0];
    finger = t.identifier;
    hover = null;
    down(t.clientX, t.clientY, true, card ?? null);
  }, { passive: false });
  el.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of Array.from(e.changedTouches)) if (t.identifier === finger) shift(t.clientX, t.clientY); }, { passive: false });
  el.addEventListener('touchend', (e) => { e.preventDefault(); for (const t of Array.from(e.changedTouches)) if (t.identifier === finger) up(true); }, { passive: false });
  el.addEventListener('touchcancel', () => { drag = null; });
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.button) return; const card = cardOf(e.target); if (el === board$ || card) down(e.clientX, e.clientY, false, card ?? null); });
}
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; if (e.movementX || e.movementY) byKeys(false); hover = [e.clientX, e.clientY]; shift(e.clientX, e.clientY); });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') up(false); });
board$.addEventListener('wheel', (e) => { if (board.slack) { e.preventDefault(); board.scroll(e.deltaY); } }, { passive: false });
board$.addEventListener('contextmenu', (e) => { e.preventDefault(); shop = null; picked = 0; });

// ---- a gamepad, and the keyboard on its own ----------------------------------------------------
// It has a frame that goes from cell to cell. What it does there goes the same way as with the mouse.
const pad = new Pad({}, () => false, (lost) => {
  if (pad.active) sound.wake();
  document.body.classList.toggle('gamepad', pad.active);
  if (!pad.active) { drag = null; hover = null; }
  text('keys', pad.active ? pad.fill(T.padKeys) : T.keys);
  if (lost) pause();
});
const menu = new Menu(pad, () => party?.sheet ?? (mode === 'play' ? null : (['title', 'paused', 'done', 'team', 'mods'].map($).find((el) => el && !el.hidden) ?? null)), () => {
  if (party?.back()) return;
  if (mode === 'pause') resume(); else if (!$('team').hidden) ready(); else if (mods && !$('mods').hidden) show('title'); else if (mode === 'done') levels();
});
const nudges = new Nudges(pad);
/** The cell under the frame, on the map. */
let cell: [number, number] = [0, 0];
/** The middle of that cell on the screen. */
function spot(): [number, number] {
  const r = board$.getBoundingClientRect();
  const [x, y] = board.toPicture(...cell);
  return [r.left + x, r.top + y];
}
/** The arrow keys move the frame too, until the mouse or a finger does something. */
let walking = false;
function byKeys(on: boolean): void {
  if (walking === on) return;
  walking = on;
  drag = null;
  hover = null;
}
/** One cell further, as it looks on the screen, and the map comes along. */
function go(way: readonly [number, number]): void {
  const [x, y] = board.flip ? [way[1], way[0]] : way;
  cell = [Math.max(0, Math.min(sim.map.cols - 1, cell[0] + x)), Math.max(0, Math.min(sim.map.rows - 1, cell[1] + y))];
  if (!board.slack) return;
  const [, at] = board.toPicture(...cell), h = board$.getBoundingClientRect().height;
  if (at < board.c * 1.6) board.scroll(at - board.c * 1.6); else if (at > h - board.c) board.scroll(at - h + board.c);
}
/** Places, picks, takes along or puts down what is in the frame. */
function act(): void {
  if (drag) return up(false);
  const pet = sim.petAt(...cell), block = sim.blockAt(...cell);
  down(...spot(), false, null);
  // An animal is picked first, and taken along when it is pressed again. Blocks can only be taken along.
  if ((!pet && !block) || (pet && picked !== pet.id)) up(false);
  else if (sim.locked) { deny(T.locked); drag = null; }
  else { shop = null; picked = 0; sound.play('pick'); }
}
/** What is held, and what would be placed, are where the frame is. */
function follow(): void {
  const at = spot();
  hover = at;
  if (drag) shift(...at);
}
function command(dt: number): void {
  pad.read();
  if (!pad.active) { if (walking && mode === 'play') follow(); return; }
  if (pad.pressed('menu')) return mode === 'play' ? pause() : mode === 'pause' ? resume() : undefined;
  if (mode !== 'play') return menu.read(dt);
  const way = nudges.read(dt);
  if (way) go(way);
  // The other stick looks around.
  if (board.slack && pad.right.y) board.scroll(pad.right.y * 700 * dt);
  follow();
  if (pad.pressed('l1') || pad.pressed('r1')) {
    const at = shop ? team.indexOf(shop) : pad.pressed('l1') ? team.length : -1;
    shop = team[at + (pad.pressed('l1') ? -1 : 1)] ?? null;
    drag = null;
    picked = 0;
    sound.play('pick');
  }
  if (pad.pressed(pad.yes)) act();
  else if (pad.pressed(pad.no)) { drag = null; shop = null; picked = 0; }
  else if (pad.pressed('west')) turn();
  else if (pad.pressed('north')) raise();
  else if (pad.pressed('l2')) sell();
  else if (pad.pressed('r2')) call();
  else if (pad.pressed('view')) speed();
}
/** The frame, and which button does what. */
function guide(): void {
  const el = $('cell');
  const on = (pad.active || walking) && mode === 'play';
  if (el.hidden === on) el.hidden = !on;
  if (!on) return;
  const block = drag?.what === 'block' ? drag.thing as Block : null;
  const mid = $('mid').getBoundingClientRect(), map = board$.getBoundingClientRect();
  // What is held is held where it was taken, not at its corner.
  const [x, y] = board.toPicture(cell[0] - Math.floor((drag?.dx ?? 0) + 0.5), cell[1] - Math.floor((drag?.dy ?? 0) + 0.5));
  const [w, h] = block ? board.flip ? [block.h, block.w] : [block.w, block.h] : [1, 1];
  el.style.width = `${board.c * w}px`;
  el.style.height = `${board.c * h}px`;
  el.style.transform = `translate(${map.left - mid.left + x - board.c / 2}px,${map.top - mid.top + y - board.c / 2}px)`;
  el.classList.toggle('held', !!drag);
}

onPress((e) => {
  if (e.code === 'KeyM') return mute();
  if (e.code === 'Escape' && mods && !$('mods').hidden) return show('title');
  if (e.code === 'Escape' && mode === 'play' && (shop || picked || (walking && drag))) { shop = null; picked = 0; if (walking) drag = null; return; }
  if (e.code === 'Escape' || e.code === 'KeyP') return void (mode === 'play' ? pause() : mode === 'pause' && resume());
  if (mode !== 'play') return;
  const n = +e.key;
  if (n >= 1 && n <= team.length) { shop = shop === team[n - 1] ? null : team[n - 1]; picked = 0; }
  else if (e.code === 'Space') { e.preventDefault(); call(); }
  else if (e.code === 'KeyF') speed();
  else if (e.code === 'KeyR') turn();
  else if (e.code === 'KeyU') raise();
  else if (e.code === 'KeyX') sell();
  // The keyboard's own way to use the shop.
  else if (e.code === 'Enter') {
    const k = cardOf(document.activeElement);
    if (k) { shop = k; picked = 0; } else if (walking && document.activeElement?.tagName !== 'BUTTON') { follow(); act(); }
  }
});
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
// Held down, they go on, at the pace of the keyboard.
addEventListener('keydown', (e) => {
  const way = ARROWS[e.code];
  if (!way || mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  (document.activeElement as HTMLElement | null)?.blur();
  // The first press only shows where the frame is.
  if (walking) go(way); else byKeys(true);
  follow();
});

// ---- buttons ----------------------------------------------------------------------------------
function call(): void {
  if (mode !== 'play') return;
  if (!sim.mayCall || !order({ do: 'call' })) return;
  shop = null;
  used = true;
  if (!live) { rules?.heard(sim); hear(sim.events); sim.events = []; }
}
function turn(): void { const p = petNow(); if (p && ANIMALS[p.kind].turns) { order({ do: 'turn', id: p.id }); sound.play('pick'); } }
/** The name of a button before what it does, for whoever plays with a gamepad. */
const by = (b: 'west' | 'north' | 'l2' | 'r2' | 'view', s: string) => (pad.active ? `${pad.cap(b)} ${s}` : s);
function raise(): void {
  const p = petNow();
  if (!p || p.lv > 1) return;
  if (sim.s.money >= sim.raiseCost(p) && order({ do: 'raise', id: p.id })) sound.play('raise'); else deny(T.poor);
}
function sell(): void { const p = petNow(); if (p) { order({ do: 'sell', id: p.id }); picked = 0; sound.play('pick'); } }
function speed(): void { if (!live) fast = !fast; }

// ---- words ---------------------------------------------------------------------------------------
const text = (id: string, s: string) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
const hide = (id: string, on: boolean) => { const el = $(id); if (el.hidden !== on) el.hidden = on; };
let toastFor = 0;
/** The mod's own rules. */
const rules = mod && new ModRules(mod, (at, fn) => door!.run(mod, at, fn), (s) => toast(s, 2.2), document.documentElement.lang);
function toast(s: string, secs = 1.8): void { text('toast', s); $('toast').className = 'on'; toastFor = secs; }
function hear(events: Ev[]): void {
  for (const e of events) {
    if (mode !== 'play' && !live) return;
    if (e.t === 'wave') { sound.play('wave'); toast(T.coming(e.n)); }
    else if (e.t === 'clear') { sound.play('clear'); toast(T.clear(e.n, e.pay), 2.4); used = false; }
    else if (e.t === 'won' || e.t === 'lost') { sound.play(e.t); endIn = 1.3; }
    else if (e.t === 'leak') { sound.play('leak'); navigator.vibrate?.(60); }
    else if (e.t !== 'hurt' && e.t !== 'heavy' && e.t !== 'slime') sound.play(e.t);
  }
}
function icon(draw: (g: CanvasRenderingContext2D) => void, w = 88, h = 88): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}
let shownWave = -1;
/** The card under the mouse. */
let over: Kind | null = null;
function hud(): void {
  const { s } = sim;
  text('lives', String(s.lives));
  text('money', String(s.money));
  const wave = Math.min(sim.map.waves.length, s.phase === 'build' ? s.wave + 1 : s.wave);
  text('wave', T.wave(wave, sim.map.waves.length));
  text('road', T.road(sim.paths().map((r) => r.length - 1)));
  text('level', T.level(LEVELS.indexOf(sim.map) + 1, T.levels[sim.map.id][0]));
  here();
  const p = petNow();
  if (picked && !p) picked = 0;
  hide('info', !p);
  hide('fast', !!live);
  if (p) {
    text('who', T.animals[p.kind][0]);
    text('does', T.animals[p.kind][1]);
    $('rank').style.background = RANK[p.lv];
    text('rank', T.rank(p.lv + 1));
    const cost = sim.raiseCost(p);
    text('raise', cost ? by('north', T.raise(cost)) : T.top);
    $<HTMLButtonElement>('raise').disabled = !cost || s.money < cost;
    hide('turn', !ANIMALS[p.kind].turns);
    text('turn', by('west', T.turn));
    text('sell', by('l2', p.fresh ? T.back(sim.worth(p)) : T.sell(sim.worth(p))));
    // Beside the animal: above it if there is room, else below.
    const box = $('info');
    const [mid, map] = [$('mid').getBoundingClientRect(), board$.getBoundingClientRect()];
    const [x, y] = board.toPicture(p.x, p.y);
    const [bw, bh] = [box.offsetWidth, box.offsetHeight];
    const left = Math.max(4, Math.min(mid.width - bw - 4, map.left - mid.left + x - bw / 2));
    const over = map.top - mid.top + y - board.c * 1.35 - bh;
    box.style.transform = `translate(${left}px,${over >= 0 ? over : map.top - mid.top + y + board.c * 1.15}px)`;
  }
  for (const el of Array.from($('shop').children) as HTMLElement[]) {
    const k = el.dataset.kind as Kind;
    el.className = `${shop === k ? 'on' : ''} ${s.money < ANIMALS[k].cost ? 'poor' : ''}`;
  }
  // What comes next, or what the picked animal does.
  const told = shop ?? over;
  const line = told ? T.animals[told].join(T.colon) : '';
  hide('coming', !!line);
  hide('about', !line);
  text('about', line);
  const next = s.phase === 'build' ? s.wave : s.wave - 1;
  if (next !== shownWave) {
    shownWave = next;
    const row = $('coming');
    row.textContent = '';
    for (const [kind, n] of sim.map.waves[Math.max(0, next)] ?? []) {
      const li = document.createElement('li');
      li.title = T.foes[kind];
      li.append(icon((g) => { g.translate(44, 82); board.foe(g, kind, 0, 0, kind === 'boss' ? 0.38 : kind === 'popup' || kind === 'timer' ? 1.6 : 1.05); }), `${n}`);
      li.setAttribute('aria-label', `${T.foes[kind]} ${n}`);
      row.append(li);
    }
  }
  const go = $<HTMLButtonElement>('go');
  go.disabled = !sim.mayCall;
  text('go', s.phase === 'build' ? by('r2', T.start) : sim.mayCall ? by('r2', T.early(EARLY)) : T.running);
  text('fast', by('view', fast ? '2×' : '1×'));
  const tip = s.phase !== 'build' ? '' : !used ? (pad.active && !s.wave ? pad.fill(T.padTip) : T.tips[sim.map.id][s.wave] || '') : board.slack && !looked && !pad.active ? T.drag : '';
  if (tip) text('tip', tip);
  $('tip').className = tip && !drag?.moved ? 'on' : '';
}

// ---- rounds ------------------------------------------------------------------------------------------
const show = (id: string | null) => {
  for (const p of ['title', 'paused', 'done', 'team', 'mods']) { const el = $(p); if (el) el.hidden = p !== id; }
  document.body.classList.toggle('playing', id !== 'title' && id !== 'team' && id !== 'mods');
  tell({ do: 'playing', on: mode === 'play' });
  fit();
};
/** Seconds that a drag has been held at the edge of the map. */
let atEdge = 0;
function start(n = level): void {
  sound.wake();
  level = n;
  away();
  if (party) return party.ready(null, { level });
  sim = new Sim(LEVELS[n]);
  fresh();
}
/** The round with friends is over for this device. */
function away(): void { live = null; party?.done(); wishes = []; }
/** A round with friends begins on every device at once. */
function together({ opts }: Deal<null, Opts>): void {
  news = [];
  wishes = [];
  ({ level } = opts);
  live = party!.playLive(online, () => ({ o: wishes.shift() ?? null }), (events) => news.push(...events));
  ({ sim } = live);
  fresh();
}
function fresh(): void {
  pay.begin('normal');
  placed = null;
  drops.clear();
  board.cam = 0;
  bot = null;
  board.clear();
  shop = drag = null;
  picked = endIn = 0;
  fast = fast && !live;
  loop.reset();
  used = false;
  shownWave = -1;
  cell = [sim.map.cols >> 1, sim.map.rows >> 1];
  nudges.clear();
  mode = 'play';
  show(null);
}
function levels(): void {
  away();
  mode = 'title';
  demo();
  best();
  show('title');
}
function pause(): void { if (mode !== 'play') return; mode = 'pause'; drag = null; show('paused'); $('resume').focus(); }
function resume(): void { mode = 'play'; nudges.clear(); show(null); }
function mute(): void {
  sound.muted = !sound.muted;
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = sound.muted ? T.soundOn : T.soundOff;
}
/** Keeps the best of each level, one number: waves survived, or 100 and the lives left for a win. */
function best(now = 0): void {
  const all = kept('siege_levels') as Record<string, number>;
  if (now > (all[sim.map.id] || 0)) { all[sim.map.id] = now; keep('siege_levels', all); }
  const say = (n?: number) => (!n ? '' : n > 100 ? T.bestWon(n - 100) : T.bestLost(n));
  const mine = say(all[sim.map.id] ?? now);
  text('best', mine && T.best(mine));
  LEVELS.forEach((l, i) => text(`best${i}`, say(all[l.id])));
}
function finish(): void {
  live = null;
  party?.done();
  if (!door) scored({ g: 'siege', r: sim.s.phase === 'won' ? 'won' : 'lost', u: 'wave', n: [sim.s.wave], m: LEVELS[level].id });
  mode = 'done';
  const { s } = sim;
  const won = s.phase === 'won';
  $('done').className = `panel ${won ? 'won' : 'lost'}`;
  text('verdict', won ? T.won : T.lost);
  text('story', won ? T.wonStory(s.lives, s.stats.killed, s.stats.fell) : T.lostStory(s.wave, s.stats.killed, s.stats.fell));
  best(won ? 100 + s.lives : s.wave);
  // A mod can make winning as easy as it likes, so it pays nothing.
  if (!door) { pay.prize(value.prize(s)); pay.show($('story')); } else tell({ do: 'best', level: LEVELS[level].id, n: won ? 100 + s.lives : s.wave });
  const next = won && level < LEVELS.length - 1;
  hide('next', !next);
  $('again').className = next ? 'plain' : 'big';
  show('done');
  $(next ? 'next' : 'again').focus();
}

// ---- the clock -----------------------------------------------------------------------------------------
function tick(dt: number): void {
  // With friends the round goes on while one looks at the pause page.
  if (mode === 'play' || mode === 'title' || (live && !party!.alone && mode === 'pause')) {
    const happened = () => {
      if (mode === 'play') rules?.heard(sim);
      board.take(sim, sim.events);
      if (!door && mode !== 'title' && (drops.owed += pay.made(value.made(sim.s)))) drops.fall(home(0));
      hear(sim.events);
    };
    if (live) {
      loop.steps(dt, () => live!.step());
      live.see(loop.between);
      sim.events = news.splice(0);
      happened();
      // What was dragged may have been moved or sold by somebody else.
      if (drag?.thing && ![...sim.s.pets, ...sim.s.blocks].some((o) => o.id === drag!.thing!.id)) drag = null;
    } else loop.steps(dt * (mode === 'title' || fast ? 2 : 1), () => { sim.step(); happened(); });
    if (bot) {
      if (sim.s.phase !== 'wave' || sim.s.tick % 90 === 0) while (!bot.act(sim));
      if (sim.s.phase === 'build') sim.call();
      if (sim.s.phase === 'won' || sim.s.phase === 'lost') demo();
    }
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    if (toastFor > 0 && (toastFor -= dt) <= 0) $('toast').className = '';
  }
  // Whatever is held at the upper or lower edge takes the map along. Passing by, on the way from the shop, does not.
  let edge = 0;
  if (drag?.moved && drag.what !== 'tap' && board.slack) {
    const r = board$.getBoundingClientRect();
    const y = drag.y - drag.lift;
    if (y < r.top + board.c * 1.2) edge = -1; else if (y > r.bottom - board.c * 1.6 && drag.y < r.bottom + board.c) edge = 1;
  }
  atEdge = edge ? atEdge + dt : 0;
  if (atEdge > 0.25) board.scroll(edge * dt * 420);
  const build = sim.s.phase === 'build';
  if (loop.due(mode !== 'pause' || !!live)) board.draw(sim, mode === 'pause' && !live ? 0 : dt, {
    ghost: mode === 'play' ? ghost() : null, picked, drag: drag?.moved && drag.thing ? drag.thing.id : 0, build,
    flyers: mode === 'play' && build && (sim.map.waves[sim.s.wave] ?? []).some((w) => w[0] === 'note'),
  });
  if (mode === 'play') hud();
  guide();
}
const loop = new Loop((dt) => { command(dt); tick(dt); }, HZ);
/** The title plays by itself, and opens in the middle of things. */
function demo(): void {
  sim = new Sim(LEVELS.find((l) => l.id === 'shop'));
  bot = new Bot(STYLES.both);
  board.clear();
  board.cam = 0;
  sim.s.money = 900;
  sim.s.wave = 5;
  while (!bot.act(sim));
  sim.call();
  for (let i = 0; i < HZ * 9; i++) sim.step();
}
function fit(): void {
  if (!board) return;
  const wide = innerWidth > innerHeight * 1.02;
  document.body.classList.toggle('wide', wide);
  const r = $('mid').getBoundingClientRect();
  board.size(r.width - 6, r.height - 10, sim.map, !wide);
}

/** The page has mods to choose from. In the frame the same button leaves the one that is on. */
const mods = door || party ? null : new ModPage({ leave: () => loop.stop(), back: () => { loop.start(); show('mods'); $('modopen').focus(); }, given: () => ({ team, muted: sound.muted }) });
function modButton(): void {
  const b = $('modgo');
  b.hidden = !door && !mods;
  if (mods) {
    b.addEventListener('click', () => { mods.clear(); mods.list(); show('mods'); });
    $('modback').addEventListener('click', () => show('title'));
  } else if (mod) {
    const lang = document.documentElement.lang, name = textIn(mod.name, lang);
    b.textContent = T.modLeave;
    b.addEventListener('click', () => tell({ do: 'leave' }));
    document.querySelector('#title [data-t=intro]')!.textContent = `${name}${mod.about ? `${T.colon}${textIn(mod.about, lang)}` : ''}`;
    door!.onTell = () => pause();
    if (door!.data.muted) mute();
    tell({ do: 'up', name });
  }
}

/** A button with an animal on it. */
function card(k: Kind): HTMLButtonElement {
  const b = document.createElement('button');
  b.dataset.kind = k;
  const name = document.createElement('b');
  name.textContent = T.animals[k][0];
  const cost = document.createElement('i');
  cost.textContent = String(ANIMALS[k].cost);
  b.append(board.face(k), name, cost);
  return b;
}
/** Puts the words of this language into the page. */
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'title'];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-label]'))) { const s = T[el.dataset.label as 'title']; el.setAttribute('aria-label', s); if (el.tagName !== 'CANVAS') el.title = s; }
  text('of', T.swapSub(KINDS.length, TEAM));
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
}
/** Fills the bar under the map, and the row on the title. */
function bar(): void {
  over = null;
  $('shop').replaceChildren(...team.map((k, i) => {
    const b = card(k);
    b.title = `${i + 1}`;
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') over = k; });
    b.addEventListener('pointerleave', () => { over = null; });
    return b;
  }));
  $('six').replaceChildren(...team.map((k) => board.face(k)));
}
/** Who is being looked at in the roster. */
let told: Kind = 'badger';
function roster(): void {
  for (const k of KINDS) {
    const b = card(k);
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { told = k; mark(); } });
    b.addEventListener('focus', () => { told = k; mark(); });
    b.addEventListener('click', () => choose(k));
    $('all').append(b);
  }
  mark();
}
function choose(k: Kind): void {
  told = k;
  if (team.includes(k)) team = team.filter((o) => o !== k);
  else if (team.length < TEAM) team = [...team, k];
  else { mark(T.full); sound.play('no'); return; }
  sound.play('pick');
  mark();
}
function mark(say = ''): void {
  for (const b of Array.from($('all').children) as HTMLElement[]) {
    const n = team.indexOf(b.dataset.kind as Kind);
    b.setAttribute('aria-pressed', String(n >= 0));
  }
  text('count', T.team(team.length, TEAM, team.some((k) => ANIMALS[k].air)));
  $('chosen').replaceChildren(...Array.from({ length: TEAM }, (_, i) => {
    const b = document.createElement('button');
    const k = team[i];
    if (!k) { b.disabled = true; return b; }
    b.append(board.face(k));
    b.setAttribute('aria-label', T.animals[k][0]);
    b.addEventListener('click', () => choose(k));
    return b;
  }));
  text('told', say || `${T.animals[told][0]}${T.colon}${T.animals[told][1]}`);
  text('facts', say ? '' : [T.cost(ANIMALS[told].cost), ...(ANIMALS[told].air ? [T.flies] : [])].join(T.comma));
  $<HTMLButtonElement>('ready').disabled = !team.length;
}
/** The roster, from the title or after a round. */
let thenPlay = false;
function pick(play: boolean): void {
  thenPlay = play;
  if (play) { mode = 'title'; demo(); }
  text('ready', play ? T.fight : T.ready);
  mark();
  show('team');
}
function ready(): void {
  if (!team.length) return;
  keep('siege_team', team);
  bar();
  if (thenPlay) start(); else show('title');
}

const img = new Image();
img.onload = () => {
  board = new Board(board$, img);
  say();
  bar();
  roster();
  LEVELS.forEach((l, i) => {
    const b = document.createElement('button');
    b.dataset.level = l.id;
    if (!i) b.dataset.first = '';
    const name = document.createElement('b');
    name.textContent = T.level(i + 1, T.levels[l.id][0]);
    const about = document.createElement('span');
    const more = document.createElement('em');
    more.textContent = `${T.comma}${T.levels[l.id][1]}`;
    about.append(T.waves(l.waves.length), more);
    const mine = document.createElement('i');
    mine.id = `best${i}`;
    b.append(Board.mini(l, 16), name, about, mine);
    b.addEventListener('click', () => start(i));
    $('levels').append(b);
  });
  best();
  for (const [id, fn] of [['again', () => start()], ['restart', () => start()], ['next', () => start(level + 1)], ['list', levels], ['list2', levels], ['swap', () => pick(false)], ['swap2', () => pick(true)], ['ready', ready], ['resume', resume], ['pause', pause], ['go', call], ['fast', speed], ['turn', turn], ['raise', raise], ['sell', sell], ['close', () => { picked = 0; }]] as [string, () => void][]) $(id).addEventListener('click', fn);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.addEventListener('click', mute);
  demo();
  modButton();
  show('title');
  new Fit($('title'));
  addEventListener('resize', fit);
  for (const ms of [100, 500, 1500]) setTimeout(fit, ms);
  document.addEventListener('visibilitychange', () => { if (document.hidden && !live) pause(); });
  // For the tests: a look inside, and a way to turn the clock by hand.
  (window as unknown as Record<string, unknown>).__siege = {
    get sim() { return sim; }, get mode() { return mode; }, get board() { return board; }, get shop() { return shop; }, get picked() { return picked; }, get cell() { return cell; }, get level() { return level; }, get team() { return team; }, set team(t: Kind[]) { team = t; bar(); }, start, HEAD, LIVES, LEVELS, KINDS,
    byHand() { loop.stop(); }, party, mods, mod, get live() { return live; }, order, tick, pick(id: number) { picked = id; },
  };
  loop.start();
};
// The page has been told what is wrong with the mod.
if (door && !mod) tell({ do: 'bad' }); else img.src = SHEET;
