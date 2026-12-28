// The page around a round: clock, keys, fingers, words. Everything a player does ends up as the
// Input of one person, which is all that a round knows of them.
import SHEET_URL from 'virtual:team';
import { CAST, HEROES, type HeroId } from './heroes';
import { Renderer, itemIcon } from './render';
import { BOARDING, FUSE, GUNS, HZ, Sim, idle, type GameEvent, type Input } from './sim';
import { Sound } from './sound';
import { T } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $<HTMLCanvasElement>('stage');
const sound = new Sound();
const coarse = matchMedia('(pointer:coarse)').matches;

let art: Renderer;
let sim: Sim;
let mode: 'title' | 'pick' | 'play' | 'pause' | 'done' = 'title';
let touch = coarse;
let owed = 0;
let before = 0;
let endIn = 0;
/** Where the player turned, and whether the crash did it. */
let turnedAt: [number, boolean] | null = null;
let muted = false;
/** Whom the player has chosen, also the next time. */
let hero: HeroId = 'badger';
try { const h = localStorage.getItem('exit404-hero') as HeroId; if (CAST.includes(h)) hero = h; } catch { /* no storage, no memory */ }
const input: Input = idle();

// ---- keys and mouse -------------------------------------------------------------
const keys = new Set<string>();
const mouse = { x: 0, y: 0, left: false, right: false };
const MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'play' && MOVES.includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyM') mute();
  if (e.code === 'Escape' || e.code === 'KeyP') mode === 'play' ? pause() : mode === 'pause' && resume();
  if (mode === 'pick') {
    const cols = getComputedStyle($('grid')).gridTemplateColumns.split(' ').length;
    const by = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols, KeyA: -1, KeyD: 1, KeyW: -cols, KeyS: cols } as Record<string, number>)[e.code];
    const to = CAST.indexOf(hero) + (by || 0);
    if (by && CAST[to]) { e.preventDefault(); choose(CAST[to]); }
    if (e.code === 'Enter') { e.preventDefault(); start(); }
    if (e.code === 'Escape') leavePick();
    return;
  }
  if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') mode === 'pause' ? resume() : mode === 'title' ? pick() : mode === 'done' && start();
});
addEventListener('keyup', (e) => keys.delete(e.code));
stage.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (touch) { touch = false; labels(); }
  sound.wake();
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (e.button === 2) mouse.right = true;
  else mouse.left = true;
});
addEventListener('pointerup', (e) => { if (e.button === 2) mouse.right = false; else mouse.left = false; });
const letGo = () => { keys.clear(); mouse.left = mouse.right = false; stick = null; using = tapped = false; showStick(); };
addEventListener('blur', () => { letGo(); if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });

// ---- fingers -------------------------------------------------------------------------
// Touch events and not pointer events, as in the popup tide: phones agree on these.
let stick: { id: number; bx: number; by: number; x: number; y: number } | null = null;
let using = false;
let tapped = false;
/** Whether they have been told how to jump, or have found out. */
let jumps = false;
/** Seconds of walking against a step. */
let against = 0;
const REACH = 56;
function showStick(): void {
  const el = $('stick');
  el.hidden = !stick;
  if (!stick) return;
  el.style.transform = `translate(${stick.bx}px,${stick.by}px)`;
  (el.firstElementChild as HTMLElement).style.transform = `translate(${stick.x - stick.bx}px,${stick.y - stick.by}px)`;
}
stage.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.wake();
  if (!touch) { touch = true; labels(); }
  if (stick && !Array.from(e.touches).some((t) => t.identifier === stick!.id)) stick = null;
  const t = e.changedTouches[0];
  // The other thumb, anywhere but on the button, jumps.
  if (stick) tapped = true;
  else stick = { id: t.identifier, bx: t.clientX, by: t.clientY, x: t.clientX, y: t.clientY };
  showStick();
}, { passive: false });
stage.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) if (stick?.id === t.identifier) {
    stick.x = t.clientX;
    stick.y = t.clientY;
    const d = Math.hypot(stick.x - stick.bx, stick.y - stick.by);
    // Pulled past its rim, the stick comes along, so turning round is always one short move away.
    if (d > REACH) { stick.bx += (stick.x - stick.bx) * (1 - REACH / d); stick.by += (stick.y - stick.by) * (1 - REACH / d); }
  }
  showStick();
}, { passive: false });
for (const type of ['touchend', 'touchcancel'] as const) stage.addEventListener(type, (e) => {
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) if (stick?.id === t.identifier) stick = null;
  showStick();
}, { passive: false });
$('use').addEventListener('touchstart', (e) => { e.preventDefault(); sound.wake(); using = true; }, { passive: false });
for (const type of ['touchend', 'touchcancel'] as const) $('use').addEventListener(type, (e) => { e.preventDefault(); using = false; }, { passive: false });
$('use').addEventListener('mousedown', () => (using = true));
addEventListener('mouseup', () => (using = false));

function read(): Input {
  const me = sim.s.people[0];
  const on = (a: string, b: string) => +(keys.has(a) || keys.has(b));
  input.mx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  input.my = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
  if (stick) {
    const dx = stick.x - stick.bx;
    const dy = stick.y - stick.by;
    const d = Math.hypot(dx, dy);
    if (d > 8) { const v = Math.min(1, d / 34); input.mx = (dx / d) * v; input.my = (dy / d) * v; }
  }
  input.use = using || keys.has('KeyE') || mouse.right || (!me.human && mouse.left);
  input.reload = keys.has('KeyR');
  input.jump = keys.has('Space') || tapped;
  tapped = false;
  if (touch) {
    // With thumbs there is no key for it: walking on over an edge jumps, and so does walking against
    // a step for a moment. Only brushing past one does not.
    const leg = sim.ahead(me, input.mx, input.my);
    against = leg === 'up' ? against + 1 / HZ : 0;
    if (leg === 'gap' || against > 0.15) input.jump = true;
  }
  if (touch) {
    // A thumb steers, the gun finds its own way.
    const foe = me.human ? sim.target(me) : null;
    if (foe) input.aim = Math.atan2(foe.y - me.y, foe.x - me.x);
    else if (input.mx || input.my) input.aim = Math.atan2(input.my, input.mx);
    input.fire = !!foe;
  } else {
    const [x, y] = art.toMap(mouse.x, mouse.y);
    input.aim = Math.atan2(y + 14 - me.y, x - me.x);
    input.fire = mouse.left;
  }
  return input;
}

// ---- words ---------------------------------------------------------------------------------
const text = (id: string, s: string) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
let bannerFor = 0;
function banner(big: string, small: string, tone = '', secs = 3): void {
  text('big', big);
  text('small', small);
  $('banner').className = `on ${tone}`;
  bannerFor = secs;
}
/** A line such as "{a} infected {b}", with the names in their colours. */
function feed(line: string, a: [string, string], b?: [string, string]): void {
  const li = document.createElement('li');
  for (const bit of line.split(/(\{[ab]\})/)) {
    const who = bit === '{a}' ? a : bit === '{b}' ? b : null;
    if (!who) { li.append(bit); continue; }
    const name = document.createElement('span');
    [name.textContent, name.className] = who;
    li.append(name);
  }
  $('feed').append(li);
  while ($('feed').children.length > 4) $('feed').firstChild!.remove();
  setTimeout(() => li.remove(), 6000);
}
function labels(): void {
  document.body.classList.toggle('touch', touch);
}

function hear(events: GameEvent[]): void {
  const at = art.cam;
  const near = (x: number, y: number) => Math.max(0, 1 - Math.hypot(x - at.x, y - at.y) / 760);
  for (const e of events) {
    if (e.t === 'shot') sound.play(e.gun, near(e.x, e.y) * (e.id === 0 ? 1 : 0.4));
    else if (e.t === 'hit' || e.t === 'pop' || e.t === 'floor') sound.play(e.t, near(e.x, e.y));
    else if (e.t === 'gift' || e.t === 'dart') {
      // Those that go off all the time would be nothing but noise.
      if (e.t === 'dart' ? e.look !== 'shot' : e.hero !== 'octopus') sound.play(e.t === 'dart' ? 'dart' : `gift-${e.hero}`, near(e.x, e.y) * (e.id === 0 ? 1 : 0.4));
    } else if ('x' in e) sound.play(e.t, near(e.x, e.y) * (e.id === 0 ? 1 : e.t === 'reload' || e.t === 'pick' ? 0 : e.t === 'jump' || e.t === 'land' ? 0.3 : 0.7));
    if (mode !== 'play') continue;
    const s = sim.s;
    if (e.t === 'jump' && e.id === 0) jumps = true;
    else if (e.t === 'turned') {
      const p = s.people[e.id];
      sound.play('turned', Math.max(0.35, near(p.x, p.y)));
      const who = T.names[p.id];
      if (e.how === 'first') { feed(T.fed.first, [who, 'z']); banner(T.first(who), T.firstSub, 'bad'); }
      else if (e.how === 'crash') feed(T.fed.crash, [who, 'z']);
      else feed(T.fed.bite, [e.by < 0 ? T.popup : T.names[e.by], 'z'], [who, 'h']);
      if (p.id === 0) {
        turnedAt = [s.stage + 1, e.how === 'crash'];
        banner(T.youTurned, touch ? T.youTurnedTouch : T.youTurnedKeys, 'bad', 4);
        navigator.vibrate?.(200);
      }
    } else if (e.t === 'hold') { sound.play('hold'); banner(T.holds[e.stage][0], T.holds[e.stage][1]); }
    else if (e.t === 'open') { sound.play('open'); banner(T.opened[e.stage], T.hurry, 'good'); }
    else if (e.t === 'board') { sound.play('open'); banner(T.board, T.boardSub(BOARDING), 'good', 4); }
    else if (e.t === 'pick' && e.id === 0 && e.what) {
      const item = e.what === 'freeze' || e.what === 'wall';
      feed(T.fed.got, [item ? T.items[e.what as 'wall'] : T.guns[e.what as 'smg'], 'y']);
    } else if (e.t === 'over') { sound.play('click'); endIn = 1.4; }
  }
}

let drawnItem = '';
function hud(): void {
  const s = sim.s;
  const me = s.people[0];
  const humans = sim.humans().length;
  text('count', T.alive(humans));
  art.strip(sim, $<HTMLCanvasElement>('strip'));
  const holding = s.phase === 'hold';
  const left = Math.max(0, Math.ceil(FUSE - s.tick / HZ));
  let goal = '';
  let share = -1;
  if (!me.human && s.phase !== 'over') goal = T.hunt(humans);
  else if (!s.first) goal = T.fuse(left);
  else if (holding) goal = T.holds[s.stage][0];
  else if (s.phase === 'board') goal = T.boardLeft(Math.max(0, Math.ceil(s.board)));
  else goal = T.runs[s.stage];
  if (holding) share = s.done;
  if (s.phase === 'board') share = Math.max(0, s.board / BOARDING);
  text('goal', goal);
  $('bar').hidden = share < 0;
  if (share >= 0) { $('fill').style.width = `${share * 100}%`; text('pct', s.phase === 'board' ? '' : `${Math.floor(share * 100)}%`); }
  $('gun').hidden = $('mine').hidden = !me.human;
  text('mine', `${T.heroes[me.hero][0]}  ${T.heroes[me.hero][1]}`);
  if (!jumps && !touch && sim.ahead(me, input.mx, input.my)) { jumps = true; banner(T.jumpTip, T.jumpSub, 'good', 3); }
  if (me.human) text('gun', me.reload ? `${T.guns[me.gun]} ${T.reloading}` : `${T.guns[me.gun]} ${me.ammo} / ${GUNS[me.gun].mag}`);
  const item = me.human ? me.item || '' : 'leap';
  if (item !== drawnItem) {
    drawnItem = item;
    const c = $<HTMLCanvasElement>('icon');
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 96, 96);
    if (item === 'leap') {
      // Three claw marks.
      g.strokeStyle = '#26380f'; g.lineWidth = 11; g.lineCap = 'round';
      for (const x of [26, 48, 70]) { g.beginPath(); g.moveTo(x + 9, 20); g.quadraticCurveTo(x + 5, 52, x - 9, 76); g.stroke(); }
    }
    else if (item) itemIcon(g, item, 48, 48, 84);
    $('use').className = item ? (item === 'leap' ? 'leap' : 'full') : '';
    text('what', item === 'leap' ? T.leap : item ? T.items[item as 'wall'] : T.noItem);
  }
  $('use').style.setProperty('--wait', me.human ? '0' : String(Math.min(1, me.leapCd / 4.5)));
}

// ---- rounds -----------------------------------------------------------------------------------
const show = (id: string | null) => {
  for (const p of ['title', 'cast', 'paused', 'done']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === null || id === 'paused');
};
/** Fills in who is chosen. */
function choose(h: HeroId): void {
  hero = h;
  Array.from($('grid').children).forEach((b, n) => b.setAttribute('aria-pressed', String(CAST[n] === h)));
  const [name, tag, about] = T.heroes[h];
  text('name', name);
  text('tag', tag);
  text('gift', about);
  text('cost', T.traits(HEROES[h].speed, HEROES[h].dmg));
  const g = $<HTMLCanvasElement>('full').getContext('2d')!;
  g.clearRect(0, 0, 232, 272);
  art.face(g, h, 0, 0, 232, 272);
}
function pick(): void {
  sound.wake();
  if (!$('grid').children.length) for (const h of CAST) {
    const b = document.createElement('button');
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    art.face(c.getContext('2d')!, h, 4, 2, 120, 124);
    const name = document.createElement('span');
    name.textContent = T.heroes[h][0];
    b.setAttribute('aria-label', T.heroes[h][0]);
    b.append(c, name);
    b.addEventListener('click', () => choose(h));
    $('grid').append(b);
  }
  mode = 'pick';
  choose(hero);
  show('cast');
}
let back: 'title' | 'done' = 'title';
function leavePick(): void {
  mode = back;
  show(back);
}
function start(): void {
  try { localStorage.setItem('exit404-hero', hero); } catch { /* as above */ }
  sound.wake();
  sim = new Sim((Math.random() * 2 ** 31) | 0, [0], { 0: hero });
  art.reset(sim);
  Object.assign(input, idle());
  letGo();
  $('feed').textContent = '';
  turnedAt = null;
  endIn = owed = 0;
  drawnItem = '?';
  mode = 'play';
  show(null);
  stage.focus();
  banner(T.go, T.goSub(FUSE), '', 4.5);
}
function pause(): void {
  mode = 'pause';
  show('paused');
  $('resume').focus();
}
function resume(): void {
  letGo();
  mode = 'play';
  show(null);
  stage.focus();
}
function mute(): void {
  muted = !muted;
  sound.mute(muted);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = muted ? T.soundOn : T.soundOff;
}
function keep(won: boolean): string {
  try {
    const n = JSON.parse(localStorage.getItem('exit404') || '{"plays":0,"wins":0}');
    n.plays++;
    if (won) n.wins++;
    localStorage.setItem('exit404', JSON.stringify(n));
    return T.record(n.plays, n.wins);
  } catch { return ''; }
}
function finish(): void {
  mode = 'done';
  const s = sim.s;
  const me = s.people[0];
  const won = me.escaped;
  sound.play(won ? 'win' : 'lose');
  $('done').className = `panel ${won ? 'won' : s.escaped ? 'some' : 'lost'}`;
  text('verdict', won ? T.won : s.escaped ? T.left : T.lost);
  const sec = Math.floor(s.tick / HZ);
  const mine = turnedAt ? T.bitten(turnedAt[0], turnedAt[1], me.bites) : '';
  const gap = T.title === 'Exit 404' ? ' ' : '';
  text('story', won ? T.wonStory(s.escaped, T.time(Math.floor(sec / 60), sec % 60))
    : s.escaped ? T.leftStory(s.escaped) + gap + (mine || T.late)
      : T.lostStory(s.stage + 1) + gap + mine);
  const row = $('faces');
  row.textContent = '';
  for (const p of s.people) {
    const li = document.createElement('li');
    li.className = p.escaped ? 'out' : 'z';
    const name = document.createElement('b');
    name.textContent = T.names[p.id];
    const what = document.createElement('span');
    what.textContent = p.escaped ? T.out(p.kills) : p.human ? T.missed : T.zombie(p.bites);
    li.append(name, what);
    row.append(li);
  }
  text('record', keep(won));
  show('done');
  $('again').focus();
}

// ---- the clock ----------------------------------------------------------------------------------
const drift = { x: 600, y: 6200 };
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  tickFrame(dt);
}
function tickFrame(dt: number): void {
  if (mode !== 'pause') {
    owed += dt;
    while (owed >= 1 / HZ) {
      owed -= 1 / HZ;
      sim.step(mode === 'play' ? { 0: read() } : {});
      art.take(sim, sim.events);
      hear(sim.events);
    }
    if (mode === 'play' && sim.s.phase === 'over' && (endIn -= dt) <= 0) finish();
    if (mode === 'play' && sim.s.phase === 'hold') sound.beat(sim.s.done);
    // Behind the title the bots play by themselves, round after round.
    if ((mode === 'title' || mode === 'pick') && sim.s.phase === 'over') { sim = new Sim((Math.random() * 1e9) | 0, []); art.reset(sim); }
    if (bannerFor > 0 && (bannerFor -= dt) <= 0) $('banner').className = '';
  }
  let focus: { x: number; y: number } | null = null;
  if (mode === 'title' || mode === 'pick') {
    const h = sim.humans().sort((a, b) => a.y - b.y);
    const p = h[h.length >> 1];
    if (p) { drift.x = p.x; drift.y = p.y; }
    focus = drift;
  }
  let look: [number, number] = [0, touch ? -20 : 0];
  if (mode === 'play' && !touch) look = [(mouse.x - art.w / 2) / art.k * 0.14, (mouse.y - art.h / 2) / art.k * 0.14];
  art.draw(sim, mode === 'pause' ? 0 : dt, owed * HZ, focus, look);
  if (mode === 'play') hud();
}

/** Puts the words of this language into the page. */
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'title'];
  for (const [list, device] of [[T.keys, 'pc'], [T.fingers, 'ph']] as const) for (const [key, does] of list) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    li.className = device;
    b.textContent = key;
    li.append(b, does);
    $('how').append(li);
  }
  $('use').setAttribute('aria-label', T.useIt);
  $('pause').setAttribute('aria-label', T.paused);
  stage.setAttribute('aria-label', T.title);
  // On the website, <html data-hall> says where the list of games is.
  const hall = document.documentElement.dataset.hall;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
}
say();

const img = new Image();
img.onload = () => {
  art = new Renderer(stage, img);
  sim = new Sim((Math.random() * 1e9) | 0, []);
  // The title opens in the middle of things.
  for (let i = 0; i < HZ * 24; i++) sim.step({});
  const fit = () => { art.size(innerWidth, innerHeight); };
  fit();
  addEventListener('resize', fit);
  for (const ms of [100, 500, 1500]) setTimeout(fit, ms);
  art.reset(sim);
  labels();
  for (const [id, fn] of [['start', () => { back = 'title'; pick(); }], ['change', () => { back = 'done'; pick(); }], ['leave', start], ['again', start], ['resume', resume], ['restart', start], ['pause', pause]] as const) $(id).addEventListener('click', fn);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.addEventListener('click', mute);
  before = performance.now();
  // For the tests: a look inside, and a way to turn the clock by hand.
  (window as unknown as Record<string, unknown>).__escape = {
    get sim() { return sim; }, get mode() { return mode; }, get art() { return art; }, input, tick: tickFrame,
  };
  requestAnimationFrame(frame);
};
img.src = SHEET_URL;
