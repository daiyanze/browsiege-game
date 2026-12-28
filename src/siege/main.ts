// The page around the siege: the clock, the pointer, the shop and the words.
import SHEET from 'virtual:animals';
import { Bot, PLANS } from './bots';
import { ANIMALS, COLS, EARLY, KINDS, LIVES, ROWS, WAVES, type Cell, type Kind } from './data';
import { Board, HEAD, RANK, type Ghost } from './draw';
import { HZ, Sim, type Block, type Ev, type Pet } from './sim';
import { Sound } from './sound';
import { T } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const sound = new Sound();
const board$ = $<HTMLCanvasElement>('board');
let board: Board;
let sim = new Sim();
let bot: Bot | null = new Bot(PLANS.both);
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let fast = false;
let owed = 0;
let before = 0;
let endIn = 0;

// ---- what is picked and what is being dragged -----------------------------------------------
let shop: Kind | null = null;
let picked = 0;
/** `lift`: a finger hides what is under it, so what it drags floats above. */
let drag: { what: 'new' | 'pet' | 'block' | 'tap'; kind?: Kind; thing?: Pet | Block; dx: number; x: number; y: number; sx: number; sy: number; moved: boolean; lift: number; was: boolean } | null = null;
let hover: [number, number] | null = null;
const petNow = () => sim.s.pets.find((p) => p.id === picked);

function ghost(): Ghost | null {
  let kind: Kind | undefined;
  let block: Block | undefined;
  let at: [number, number] | null = null;
  if (drag?.moved && drag.what !== 'tap') {
    const [x, y] = board.toCell(drag.x, drag.y - drag.lift);
    at = [x - drag.dx, y];
    if (drag.what === 'block') block = drag.thing as Block;
    else kind = drag.kind;
  } else if (shop && hover && !drag) { kind = shop; at = board.toCell(...hover); }
  if (!at || (!kind && !block)) return null;
  const w = block?.w ?? 1;
  let [x, y] = [Math.round(at[0]), Math.round(at[1])];
  if (y < -1 || y > ROWS || x < -1 || x > COLS) return null;
  x = Math.max(0, Math.min(COLS - w, x));
  y = Math.max(0, Math.min(ROWS - 1, y));
  // A mouse that only hovers over something that stands there wants to pick that.
  if (!drag && (sim.petAt(x, y) || sim.blockAt(x, y))) return null;
  const skip = drag?.thing?.id ?? 0;
  const d = sim.fits(Array.from({ length: w }, (_, i): Cell => [x + i, y]), skip);
  const ok = typeof d !== 'string';
  return { kind, block, x, y, px: drag ? at[0] : x, py: drag ? at[1] : y, ok, road: ok ? sim.path(d) : [], dir: kind === 'kangaroo' && ok ? sim.facing(x, y) : 0 };
}
function deny(why: string): void { toast(why); sound.play('no'); }
function why(x: number, y: number, w = 1, skip = 0): string {
  return sim.fits(Array.from({ length: w }, (_, i): Cell => [x + i, y]), skip) === 'closed' ? T.closed : T.taken;
}
function put(kind: Kind, x: number, y: number): boolean {
  if (sim.s.money < ANIMALS[kind].cost) { deny(T.poor); return false; }
  const p = sim.place(kind, x, y);
  if (!p) { deny(why(x, y)); return false; }
  sound.play('place');
  // A kangaroo shows at once which way it looks, and can be turned.
  if (kind === 'kangaroo') { picked = p.id; shop = null; }
  if (sim.s.money < ANIMALS[kind].cost) shop = null;
  used = true;
  return true;
}
let used = false;

function down(x: number, y: number, finger: boolean, card: Kind | null): void {
  if (mode !== 'play' || drag) return;
  sound.wake();
  const base = { dx: 0, x, y, sx: x, sy: y, moved: false, lift: finger ? board.c * 1.1 : 0, was: false };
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
  else if (block) drag = { ...base, what: 'block', thing: block, dx: board.toCell(x, y)[0] - block.x };
  else drag = { ...base, what: 'tap' };
}
function shift(x: number, y: number): void {
  if (!drag) return;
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
    if (shop && x >= 0 && y >= 0 && x < COLS && y < ROWS) { if (put(shop, x, y) && finger) shop = null; } else picked = 0;
  } else if (!d.moved) {
    shop = null;
    if (d.what === 'pet') { picked = picked === d.thing!.id ? 0 : d.thing!.id; sound.play('pick'); } else picked = 0;
  } else if (g) {
    const o = d.thing!;
    if (sim.move(o, g.x, g.y)) { sound.play('place'); used = true; } else if (g.x !== o.x || g.y !== o.y) deny(why(g.x, g.y, 'w' in o ? o.w : 1, o.id));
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
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; hover = [e.clientX, e.clientY]; shift(e.clientX, e.clientY); });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') up(false); });
board$.addEventListener('contextmenu', (e) => { e.preventDefault(); shop = null; picked = 0; });

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'KeyM') return mute();
  if (e.code === 'Escape' && mode === 'play' && (shop || picked)) { shop = null; picked = 0; return; }
  if (e.code === 'Escape' || e.code === 'KeyP') return void (mode === 'play' ? pause() : mode === 'pause' && resume());
  if (mode !== 'play') return;
  const n = +e.key;
  if (n >= 1 && n <= KINDS.length) { shop = shop === KINDS[n - 1] ? null : KINDS[n - 1]; picked = 0; }
  else if (e.code === 'Space') { e.preventDefault(); call(); }
  else if (e.code === 'KeyF') speed();
  else if (e.code === 'KeyR') turn();
  else if (e.code === 'KeyU') raise();
  else if (e.code === 'KeyX') sell();
  // The keyboard's own way to use the shop.
  else if (e.code === 'Enter') { const k = cardOf(document.activeElement); if (k) { shop = k; picked = 0; } }
});

// ---- buttons ----------------------------------------------------------------------------------
function call(): void {
  if (mode !== 'play') return;
  if (sim.call()) { shop = null; used = true; hear(sim.events); sim.events = []; }
}
function turn(): void { const p = petNow(); if (p?.kind === 'kangaroo') { sim.turn(p); sound.play('pick'); } }
function raise(): void {
  const p = petNow();
  if (!p || p.lv > 1) return;
  if (sim.raise(p)) sound.play('raise'); else deny(T.poor);
}
function sell(): void { const p = petNow(); if (p) { sim.sell(p); picked = 0; sound.play('pick'); } }
function speed(): void { fast = !fast; }

// ---- words ---------------------------------------------------------------------------------------
const text = (id: string, s: string) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
const hide = (id: string, on: boolean) => { const el = $(id); if (el.hidden !== on) el.hidden = on; };
let toastFor = 0;
function toast(s: string, secs = 1.8): void { text('toast', s); $('toast').className = 'on'; toastFor = secs; }
function hear(events: Ev[]): void {
  for (const e of events) {
    if (mode !== 'play') return;
    if (e.t === 'wave') { sound.play('wave'); toast(T.coming(e.n)); }
    else if (e.t === 'clear') { sound.play('clear'); toast(T.clear(e.n, e.pay), 2.4); used = false; }
    else if (e.t === 'won' || e.t === 'lost') { sound.play(e.t); endIn = 1.3; }
    else if (e.t === 'leak') { sound.play('leak'); navigator.vibrate?.(60); }
    else if (e.t !== 'hurt' && e.t !== 'heavy') sound.play(e.t);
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
function hud(): void {
  const { s } = sim;
  text('lives', String(s.lives));
  text('money', String(s.money));
  const wave = Math.min(WAVES.length, s.phase === 'build' ? s.wave + 1 : s.wave);
  text('wave', T.wave(wave, WAVES.length));
  const p = petNow();
  if (picked && !p) picked = 0;
  hide('info', !p);
  hide('shop', !!p && !document.body.classList.contains('wide'));
  if (p) {
    text('who', T.animals[p.kind][0]);
    text('does', T.animals[p.kind][1]);
    $('rank').style.background = RANK[p.lv];
    text('rank', `${p.lv + 1} 级`);
    const cost = sim.raiseCost(p);
    text('raise', cost ? T.raise(cost) : T.top);
    $<HTMLButtonElement>('raise').disabled = !cost || s.money < cost;
    hide('turn', p.kind !== 'kangaroo');
    text('sell', p.fresh ? T.back(sim.worth(p)) : T.sell(sim.worth(p)));
  }
  for (const el of Array.from($('shop').children) as HTMLElement[]) {
    const k = el.dataset.kind as Kind;
    el.className = `${shop === k ? 'on' : ''} ${s.money < ANIMALS[k].cost ? 'poor' : ''}`;
  }
  // What comes next, or what the picked animal does.
  const line = shop && !document.body.classList.contains('wide') ? T.animals[shop].join('：') : '';
  hide('coming', !!line);
  hide('about', !line);
  text('about', line);
  const next = s.phase === 'build' ? s.wave : s.wave - 1;
  if (next !== shownWave) {
    shownWave = next;
    const row = $('coming');
    row.textContent = '';
    for (const [kind, n] of WAVES[Math.max(0, next)] ?? []) {
      const li = document.createElement('li');
      li.title = T.foes[kind];
      li.append(icon((g) => { g.translate(44, 82); board.foe(g, kind, 0, 0, kind === 'boss' ? 0.38 : kind === 'popup' || kind === 'timer' ? 1.6 : 1.05); }), `${n}`);
      li.setAttribute('aria-label', `${T.foes[kind]} ${n}`);
      row.append(li);
    }
  }
  const go = $<HTMLButtonElement>('go');
  go.disabled = !sim.mayCall;
  text('go', s.phase === 'build' ? T.start : sim.mayCall ? T.early(EARLY) : T.running);
  text('fast', fast ? '2×' : '1×');
  const tip = s.phase === 'build' && !used ? T.tips[s.wave] : '';
  if (tip) text('tip', tip);
  $('tip').className = tip && !drag?.moved ? 'on' : '';
}

// ---- rounds ------------------------------------------------------------------------------------------
const show = (id: string | null) => {
  for (const p of ['title', 'paused', 'done']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id !== 'title');
  fit();
};
function start(): void {
  sound.wake();
  sim = new Sim();
  bot = null;
  board.clear();
  shop = drag = null;
  picked = owed = endIn = 0;
  used = false;
  shownWave = -1;
  mode = 'play';
  show(null);
}
function pause(): void { if (mode !== 'play') return; mode = 'pause'; drag = null; show('paused'); $('resume').focus(); }
function resume(): void { mode = 'play'; show(null); }
function mute(): void {
  sound.muted = !sound.muted;
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = sound.muted ? T.soundOn : T.soundOff;
}
function best(won: boolean): string {
  // One number: waves survived, and lives on top of it for a win.
  const now = won ? 100 + sim.s.lives : sim.s.wave;
  try {
    const n = Math.max(now, +(localStorage.getItem('siege_best') || 0));
    localStorage.setItem('siege_best', String(n));
    return T.best(n > 100 ? T.bestWon(n - 100) : T.bestLost(n));
  } catch { return ''; }
}
function finish(): void {
  mode = 'done';
  const { s } = sim;
  const won = s.phase === 'won';
  $('done').className = `panel ${won ? 'won' : 'lost'}`;
  text('verdict', won ? T.won : T.lost);
  text('story', won ? T.wonStory(s.lives, s.stats.killed, s.stats.fell) : T.lostStory(s.wave, s.stats.killed, s.stats.fell));
  text('best', best(won));
  show('done');
  $('again').focus();
}

// ---- the clock -----------------------------------------------------------------------------------------
function tick(dt: number): void {
  if (mode === 'play' || mode === 'title') {
    owed += dt * (mode === 'title' || fast ? 2 : 1);
    while (owed >= 1 / HZ) {
      owed -= 1 / HZ;
      sim.step();
      board.take(sim, sim.events);
      hear(sim.events);
    }
    if (bot) {
      if (sim.s.phase !== 'wave' || sim.s.tick % 20 === 0) while (!bot.act(sim));
      if (sim.s.phase === 'build') sim.call();
      if (sim.s.phase === 'won' || sim.s.phase === 'lost') demo();
    }
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    if (toastFor > 0 && (toastFor -= dt) <= 0) $('toast').className = '';
  }
  const build = sim.s.phase === 'build';
  board.draw(sim, mode === 'pause' ? 0 : dt, {
    ghost: mode === 'play' ? ghost() : null, picked, drag: drag?.moved && drag.thing ? drag.thing.id : 0, build,
    flyers: mode === 'play' && build && (WAVES[sim.s.wave] ?? []).some((w) => w[0] === 'note'),
  });
  if (mode === 'play') hud();
}
function demo(): void {
  sim = new Sim();
  bot = new Bot(PLANS.both);
  board.clear();
  // The title opens in the middle of things.
  for (let i = 0; i < HZ * 150; i++) {
    if (sim.s.phase === 'won' || sim.s.phase === 'lost') break;
    if (i % 20 === 0) while (!bot.act(sim));
    if (sim.s.phase === 'build') sim.call();
    sim.step();
  }
}
function fit(): void {
  document.body.classList.toggle('wide', innerWidth > innerHeight * 0.95);
  const r = $('mid').getBoundingClientRect();
  board?.size(r.width, r.height);
}

const img = new Image();
img.onload = () => {
  board = new Board(board$, img);
  for (const [i, k] of KINDS.entries()) {
    const b = document.createElement('button');
    b.dataset.kind = k;
    const name = document.createElement('b');
    name.textContent = T.animals[k][0];
    const does = document.createElement('small');
    does.textContent = T.animals[k][1];
    const cost = document.createElement('i');
    cost.textContent = String(ANIMALS[k].cost);
    b.append(icon((g) => board.pet(g, k, 44, 86, 78)), name, does, cost);
    b.title = `${i + 1}`;
    $('shop').append(b);
  }
  for (const [id, fn] of [['start', start], ['again', start], ['restart', start], ['resume', resume], ['pause', pause], ['go', call], ['fast', speed], ['turn', turn], ['raise', raise], ['sell', sell], ['close', () => { picked = 0; }]] as [string, () => void][]) $(id).addEventListener('click', fn);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.addEventListener('click', mute);
  demo();
  show('title');
  addEventListener('resize', fit);
  for (const ms of [100, 500, 1500]) setTimeout(fit, ms);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  before = performance.now();
  // For the tests: a look inside, and a way to turn the clock by hand.
  let own = false;
  (window as unknown as Record<string, unknown>).__siege = {
    get sim() { return sim; }, get mode() { return mode; }, get board() { return board; }, get shop() { return shop; }, get picked() { return picked; }, HEAD, LIVES,
    byHand() { own = true; }, tick,
  };
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    if (!own) tick(dt);
  };
  requestAnimationFrame(frame);
};
img.src = SHEET;
