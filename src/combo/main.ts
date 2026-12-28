// The page around a round: clock, keys, fingers, panels. Everything a player does ends up as the
// Input of one person, which is all that a round knows of them.
import SHEET_URL from 'virtual:team';
import type { HeroId } from '../escape/heroes';
import { BOSS, COMBOS, HEROES, HP, HZ, MAX_LEVEL, SKILLS, RUNS, SLOTS, bossAt, mainKey, type Combo, type Key } from './data';
import { Demos } from './demo';
import { Renderer, cap, colorsOf, skillIcon } from './render';
import { Sim, idle, type GameEvent, type Input } from './sim';
import { Sound } from './sound';
import { T } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const stage = $<HTMLCanvasElement>('stage');
const sound = new Sound();
let art: Renderer;
let demos: Demos;
let sim: Sim;
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let touch = matchMedia('(pointer:coarse)').matches;
let hero: HeroId = 'badger';
let run = 10;
/** The round as it was when the level began, to come back to. */
const SAVED = 'combo-run-1';
let owed = 0;
let before = 0;
let endIn = 0;
/** Minutes that a run takes, as balance.mjs measures it. */
const MINUTES: Record<number, number> = { 10: 10, 20: 20, 30: 32 };
let cast = -1;
let drop = false;
let told = false;
/** Where the page may not store anything, it is at least remembered until it is closed. */
const memo: Record<string, string> = {};
const store = {
  get: (k: string): string | null => { try { return localStorage.getItem(k) ?? memo[k] ?? null; } catch { return memo[k] ?? null; } },
  set: (k: string, v: string) => { memo[k] = v; try { localStorage.setItem(k, v); } catch { /* memo has it */ } },
};
{ const h = store.get('combo-hero') as HeroId; if (HEROES.some((x) => x.id === h)) hero = h; const n = Number(store.get('combo-length')); if (RUNS.includes(n)) run = n; }

// ---- keys -----------------------------------------------------------------------------
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'play' && (e.code.startsWith('Arrow') || e.code === 'Space')) e.preventDefault();
  if (e.repeat) return;
  if (touch) { touch = false; device(); }
  keys.add(e.code);
  const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (n && mode === 'play') cast = +n[1] - 1;
  if (e.code === 'KeyQ') drop = true;
  if (e.code === 'KeyM') mute();
  if (e.code === 'Escape' || e.code === 'KeyP') mode === 'play' ? pause() : mode === 'pause' && resume();
  if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') mode === 'pause' ? resume() : mode !== 'play' && start();
});
addEventListener('keyup', (e) => keys.delete(e.code));
const letGo = () => { keys.clear(); stick = null; cast = -1; drop = false; showStick(); };
addEventListener('blur', () => { letGo(); if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });

// ---- fingers ------------------------------------------------------------------------------
let stick: { id: number; bx: number; by: number; x: number; y: number } | null = null;
const RIM = 56;
function showStick(): void {
  const el = $('stick');
  el.hidden = !stick;
  if (!stick) return;
  el.style.transform = `translate(${stick.bx}px,${stick.by}px)`;
  (el.firstElementChild as HTMLElement).style.transform = `translate(${stick.x - stick.bx}px,${stick.y - stick.by}px)`;
}
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.wake();
  if (!touch) { touch = true; device(); }
  if (stick && !Array.from(e.touches).some((t) => t.identifier === stick!.id)) stick = null;
  const t = e.changedTouches[0];
  stick ??= { id: t.identifier, bx: t.clientX, by: t.clientY, x: t.clientX, y: t.clientY };
  showStick();
}, { passive: false });
stage.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) if (stick?.id === t.identifier) {
    stick.x = t.clientX;
    stick.y = t.clientY;
    const d = Math.hypot(stick.x - stick.bx, stick.y - stick.by);
    // Pulled past its rim, the stick comes along, so turning round is one short move away.
    if (d > RIM) { stick.bx += (stick.x - stick.bx) * (1 - RIM / d); stick.by += (stick.y - stick.by) * (1 - RIM / d); }
  }
  showStick();
}, { passive: false });
for (const type of ['touchend', 'touchcancel'] as const) stage.addEventListener(type, (e) => {
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) if (stick?.id === t.identifier) stick = null;
  showStick();
}, { passive: false });
/** Buttons in the fight act on the press, and with a second finger too. */
function press(el: HTMLElement, fn: () => void): void {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); sound.wake(); if (mode === 'play') fn(); });
}

function read(): Input {
  const i = idle();
  const on = (a: string, b: string) => +(keys.has(a) || keys.has(b));
  i.mx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  i.my = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
  if (stick) {
    const [dx, dy] = [stick.x - stick.bx, stick.y - stick.by];
    const d = Math.hypot(dx, dy);
    if (d > 8) { const v = Math.min(1, d / 34); i.mx = (dx / d) * v; i.my = (dy / d) * v; }
  }
  i.cast = cast;
  i.drop = drop;
  cast = -1;
  drop = false;
  return i;
}

// ---- panels --------------------------------------------------------------------------------
const text = (el: HTMLElement, s: string) => { if (el.textContent !== s) el.textContent = s; };
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', words = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = words; return el; };
let bannerFor = 0;
let bannerRank = 0;
/** A less important line does not wipe out a more important one. */
function banner(big: string, small = '', tone = '', secs = 2.6, rank = 1): void {
  if (bannerFor > 0 && rank < bannerRank) return;
  bannerRank = rank;
  text($('big'), big);
  text($('small'), small);
  $('banner').className = `on ${tone}`;
  bannerFor = secs;
}
const nameOf = (id: number) => T.heroes[sim.s.people[id].hero]!;

function hear(events: GameEvent[]): void {
  for (const e of events) {
    const mine = 'id' in e && e.id === 0;
    if (e.t === 'cast') { const c = e.combo; sound.play(mainKey(c) || 'mix', mine ? 1 : 0.35); }
    else if (e.t === 'over') sound.play(e.won ? 'won' : 'lost');
    else if (e.t === 'spin' || e.t === 'stuck' || e.t === 'locked' || e.t === 'call' || e.t === 'move') sound.play('warn');
    else if (e.t === 'late' || e.t === 'smash') sound.play('slam');
    else if (e.t === 'fell') sound.play('broke');

    else if (e.t === 'hurt') { if (mine && e.n > 3) sound.play('hurt'); }
    else if (e.t === 'block' && !mine) continue;
    else if (e.t === 'freed' || e.t === 'heal') { if (e.t === 'freed') sound.play('up', 0.6); }
    else if (e.t === 'stage') { /* The rest has its own sound. */ }
    else if (e.t === 'key' || e.t === 'made' || e.t === 'no' || e.t === 'shot') { if (mine) sound.play(e.t); }
    else sound.play(e.t);
    if (mode !== 'play') continue;
    switch (e.t) {
      case 'wave': banner(T.foesCome, T.stage(e.n + 1, sim.s.run), 'bad'); break;
      case 'fell': banner(T.bossFell(T.bosses[lastBoss].name), T.restSub, 'good', 2.6, 6); break;
      case 'stage': { const [name, hint] = T.levels[sim.s.level % 100]; store.set(SAVED, sim.save()); pages.push(() => banner(`${T.levelN(e.n + 1)}：${name}`, hint, 'good', 3.4, 2)); break; }
      case 'rest': banner(T.rest, T.restSub, 'good', 1.8); break;
      case 'boss': { lastBoss = sim.s.boss!.kind; const { name, sub } = T.bosses[lastBoss]; banner(name, sub, 'bad', 3.2, 3); break; }
      case 'move': banner(...T.moves[e.what], 'bad', 2, 4); break;
      case 'spin': banner(T.spin, T.spinSub, 'bad', 3, 4); break;
      case 'stuck': banner(T.stuck, T.stuckSub, 'bad', 3.4, 5); break;
      case 'broke': banner(T.broke, T.brokeSub, 'good', 2.6, 5); break;
      case 'late': banner(T.late, '', 'bad', 2, 5); break;
      case 'call': banner(T.call, '', 'bad', 1.8, 2); break;
      case 'locked': mine ? banner(T.youLocked, T.youLockedSub, 'bad', 3, 6) : banner(T.locked(nameOf(e.id)), T.lockedSub, 'bad', 3, 3); break;
      case 'fall': mine ? banner(T.youFell, T.youFellSub, 'bad', 4, 7) : banner(T.fell(nameOf(e.id)), T.lockedSub.split('，')[0].replace('解开', '拉起来'), 'bad', 2.4, 2); if (mine) navigator.vibrate?.(200); break;
      case 'made': if (mine) {
        const [name, does] = T.skills[e.combo];
        banner(T.got(name, e.level), e.lost ? T.lost(T.skills[e.lost][0]) : told ? does : T.first(touch), 'good', 3, 2);
        told = true;
      } break;
      case 'key': if (mine && sim.s.people[0].keys.length === 2 && !told) banner(T.third, '', '', 4, 1); break;
      case 'no': if (e.id === 0) { const el = $('skills').children[lastCast] as HTMLElement | undefined; el?.animate([{ translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 130); } break;
      case 'over': endIn = e.won ? 3 : 1.6; break;
    }
  }
}
let lastCast = 0;
let lastBoss = 0;
/** What to say once the line before it has gone. */
let pages: (() => void)[] = [];

const drawn: Record<string, string> = {};
/** Runs fn only when what it shows has changed. */
const once = (id: string, now: string, fn: () => void) => { if (drawn[id] !== now) { drawn[id] = now; fn(); } };
function buildHud(): void {
  for (let i = 0; i < SLOTS; i++) {
    const b = make('button');
    b.append(make('canvas'), make('b'), make('i', '', String(i + 1)), make('u'), make('s'));
    b.querySelector('canvas')!.width = b.querySelector('canvas')!.height = 96;
    press(b, () => { cast = i; });
    $('skills').append(b);
  }
  for (let i = 0; i < 3; i++) { const c = make('canvas'); c.width = c.height = 80; $('held').append(c); }
  press($('drop'), () => { drop = true; });
}
function buildTeam(): void {
  $('team').textContent = '';
  for (const p of sim.s.people) {
    const li = make('li');
    const c = make('canvas');
    c.width = 72; c.height = 72;
    art.face(c.getContext('2d')!, p.hero, 34, 78, 1.25);
    const bar = make('span', 'hp');
    bar.append(make('i'));
    li.append(c, make('b', '', p.id === 0 ? T.you : T.heroes[p.hero]!), bar);
    li.style.setProperty('--c', colorsOf((p.key.repeat(3)) as Combo)[0]);
    $('team').append(li);
  }
}
function hud(): void {
  const s = sim.s;
  const me = s.people[0];
  if (cast >= 0) lastCast = cast;
  s.people.forEach((p, i) => {
    const li = $('team').children[i] as HTMLElement;
    const hp = Math.ceil(p.hp);
    once(`hp${i}`, `${hp} ${p.down} ${p.lock > 0}`, () => { li.className = p.down ? 'down' : p.lock > 0 ? 'lock' : hp < 30 ? 'low' : ''; (li.querySelector('.hp i') as HTMLElement).style.width = `${(hp / HP) * 100}%`; });
  });
  const f = sim.bossFoe();
  $('goal').hidden = false;
  const b = s.boss;
  if (f && b) {
    const share = b.stuck > 0 ? b.shield / (f.max * BOSS.stuck.shield) : f.hp / f.max;
    text($('what'), b.stuck > 0 ? `${T.shield} ${Math.ceil(b.stuck)}` : `${T.stage(s.stage + 1, s.run)} ${T.bosses[b.kind].name}`);
    $('meter').hidden = false;
    $('meter').className = b.stuck > 0 ? 'shield' : '';
    $('fill').style.width = `${Math.max(0, share) * 100}%`;
  } else {
    $('meter').hidden = true;
    text($('what'), s.phase === 'prep' ? (s.t <= 3 ? T.ready : T.prep) : s.phase === 'rest' ? `${T.stage(s.stage + 1, s.run)}，${bossAt(s.stage) ? T.restBoss : T.restSub} ${Math.ceil(s.t)}` : s.phase === 'wave' ? `${T.stage(s.stage + 1, s.run)}，${T.left(s.foes.length + s.queue.length)}` : '');
  }
  for (let i = 0; i < SLOTS; i++) {
    const el = $('skills').children[i] as HTMLElement;
    const k = me.skills[i];
    once(`k${i}`, k ? `${k.id}${k.level}` : '', () => {
      const [c, name, , lv] = Array.from(el.children) as HTMLElement[];
      const g = (c as HTMLCanvasElement).getContext('2d')!;
      el.classList.toggle('empty', !k);
      g.clearRect(0, 0, 96, 96);
      name.textContent = k ? T.skills[k.id][0] : T.emptySlot;
      lv.textContent = k ? '●'.repeat(k.level) + '○'.repeat(MAX_LEVEL - k.level) : '';
      el.setAttribute('aria-label', k ? `${T.skills[k.id][0]}，${T.skills[k.id][1]}` : T.emptySlot);
      el.title = k ? T.skills[k.id][1] : '';
      if (!k) return;
      skillIcon(g, k.id, 96);
      const [face, side, ink] = colorsOf(k.id);
      el.style.setProperty('--face', face); el.style.setProperty('--side', side); el.style.setProperty('--ink', ink);
    });
    const cd = k ? k.cd : 0;
    el.style.setProperty('--wait', String(k ? cd / SKILLS[k.id].cd : 0));
    el.classList.toggle('wait', cd > 0);
    text(el.lastElementChild as HTMLElement, cd > 0 ? String(Math.ceil(cd)) : '');
  }
  once('held', me.keys.join(''), () => {
    Array.from($('held').children).forEach((c, i) => {
      const g = (c as HTMLCanvasElement).getContext('2d')!;
      g.clearRect(0, 0, 80, 80);
      const key = me.keys[i];
      if (key) cap(g, key, 40, 38, 62);
      else { g.strokeStyle = '#ffffff70'; g.lineWidth = 4; g.setLineDash([9, 8]); g.beginPath(); g.roundRect(10, 8, 60, 62, 13); g.stroke(); }
    });
    ($('drop') as HTMLButtonElement).disabled = !me.keys.length;
  });
}

// ---- rounds ------------------------------------------------------------------------------------
function show(id: string | null): void {
  for (const p of ['title', 'paused', 'done']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === null || id === 'paused');
}
function choose(h: HeroId): void {
  hero = h;
  HEROES.forEach((x, n) => $('cast').children[n].setAttribute('aria-pressed', String(x.id === h)));
  text($('role'), `${T.role[HEROES.find((x) => x.id === h)!.key]}，${T.roleMore}`);
}
function pick(n: number): void {
  run = n;
  store.set('combo-length', String(n));
  Array.from($('runs').children).forEach((b, i) => b.setAttribute('aria-pressed', String(RUNS[i] === n)));
}
/** The round that was left off, if there is one. */
function left(): Sim | null {
  const text = store.get(SAVED);
  if (!text) return null;
  try { const s = Sim.load(text); return s.s.run && s.s.people.length ? s : null; } catch { return null; }
}
/** Back to where the level began. */
function goOn(): void {
  const s = left();
  if (!s) return start();
  sound.wake();
  sim = s;
  // Not the very same fight again, and nobody starts it half dead.
  sim.rng.state = (Math.random() * 2 ** 31) | 0;
  for (const p of sim.s.people) p.hp = Math.max(p.hp, 80);
  run = sim.s.run;
  hero = sim.s.people[0].hero;
  begin();
}
function home(): void {
  mode = 'title';
  const s = left();
  $('goon').hidden = !s;
  if (s) text($('goon'), T.goOn(s.s.stage + 1, s.s.run));
  show('title');
  fit();
}
function start(): void {
  sound.wake();
  store.set('combo-hero', hero);
  sim = new Sim((Math.random() * 2 ** 31) | 0, [0], { 0: hero }, undefined, run);
  store.set(SAVED, '');
  begin();
}
function begin(): void {
  art.reset();
  for (const k in drawn) delete drawn[k];
  letGo();
  buildTeam();
  told = false;
  endIn = owed = bannerFor = 0;
  mode = 'play';
  show(null);
  fit();
  art.cam = { x: sim.s.people[0].x, y: sim.s.people[0].y };
  (document.activeElement as HTMLElement | null)?.blur();
  pages = [];
  const [name, hint] = T.levels[sim.s.level % 100];
  banner(`${T.levelN(sim.s.stage + 1)}：${name}`, sim.s.stage ? hint : `${T.prepBig}，${T.prepSub}`, '', 5);
}
function pause(): void { mode = 'pause'; show('paused'); $('resume').focus(); }
function resume(): void { letGo(); mode = 'play'; show(null); (document.activeElement as HTMLElement | null)?.blur(); }
function mute(): void { sound.muted = !sound.muted; for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = sound.muted ? T.soundOn : T.soundOff; }
function finish(): void {
  mode = 'done';
  const s = sim.s;
  const won = s.phase === 'won';
  const secs = s.tick / HZ;
  $('done').className = `panel ${won ? 'won' : 'lost'}`;
  text($('verdict'), won ? T.won : T.lostTitle);
  const f = sim.bossFoe();
  let story = won ? T.wonStory(s.run, T.time(secs)) : T.lostWave(s.stage + 1, s.run) + (f ? T.lostBoss(T.bosses[s.boss!.kind].name, Math.ceil((f.hp / f.max) * 100)) : '');
  if (won) { const best = Math.min(secs, +(store.get(`combo-best-${s.run}`) || Infinity)); store.set(`combo-best-${s.run}`, String(best)); story += T.best(T.time(best)); }
  text($('story'), story);
  const body = $('score');
  body.textContent = '';
  const head = make('tr');
  for (const w of ['', T.dealt, T.healed, T.raised]) head.append(make('th', '', w));
  body.append(head);
  for (const p of s.people) {
    const tr = make('tr', p.id === 0 ? 'me' : '');
    for (const w of [p.id === 0 ? `${T.heroes[p.hero]}（${T.you}）` : T.heroes[p.hero]!, Math.round(p.dealt), Math.round(p.healed), p.raised]) tr.append(make('td', '', String(w)));
    body.append(tr);
  }
  if (won) store.set(SAVED, '');
  const back = !won && !!left();
  $('retry').hidden = !back;
  text($('retry'), T.retry(s.stage + 1));
  $('again').className = back ? 'plain' : 'go';
  show('done');
  $(back ? 'retry' : 'again').focus();
}

// ---- the clock -----------------------------------------------------------------------------------
function tickFrame(dt: number): void {
  if (mode !== 'pause') {
    owed += dt;
    while (owed >= 1 / HZ) {
      owed -= 1 / HZ;
      if (mode === 'play') hud();
      sim.step(mode === 'play' ? { 0: read() } : {});
      art.take(sim, sim.events);
      hear(sim.events);
    }
    const over = sim.s.phase === 'won' || sim.s.phase === 'lost';
    if (mode === 'play' && over && (endIn -= dt) <= 0) finish();
    // Behind the title the bots play by themselves.
    if (mode === 'title' && over) { sim = new Sim((Math.random() * 1e9) | 0, [], {}, undefined, 10); art.reset(); }
    if (bannerFor > 0 && (bannerFor -= dt) <= 0) { $('banner').className = ''; pages.shift()?.(); }
  }
  art.draw(sim, mode === 'pause' ? 0 : dt, owed * HZ, mode === 'title' ? { x: 550, y: 380 } : null);
}
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  demos.tick(dt);
  tickFrame(dt);
}
function fit(): void {
  const on = document.body.classList.contains('playing');
  // Panels above and below do not cover the page.
  const top = on ? $('top').getBoundingClientRect().bottom + 4 : 0;
  const low = on ? innerHeight - $('dock').getBoundingClientRect().top + 4 : 0;
  $('banner').style.setProperty('--under', `${top + 6}px`);
  art.size(innerWidth, innerHeight, top, low);
  demos.fit();
}
function device(): void { document.body.classList.toggle('touch', touch); text($('help'), touch ? T.touchHelp : T.keysHelp); if (art) fit(); }

for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'title'];
$('pause').setAttribute('aria-label', T.paused);
stage.setAttribute('aria-label', T.title);

const img = new Image();
img.onload = () => {
  art = new Renderer(stage, img);
  demos = new Demos(img);
  sim = new Sim((Math.random() * 1e9) | 0, [], {}, undefined, 10);
  // The title opens in the middle of things.
  for (let i = 0; i < HZ * 40; i++) sim.step({});
  for (const { id, key } of HEROES) {
    const b = make('button');
    const c = make('canvas');
    c.width = 160; c.height = 170;
    const g = c.getContext('2d')!;
    art.face(g, id, 78, 160, 2.4);
    const k = make('canvas');
    k.width = k.height = 64;
    cap(k.getContext('2d')!, key, 32, 30, 50);
    b.append(c, make('b', '', T.heroes[id]!), k);
    b.addEventListener('click', () => choose(id));
    $('cast').append(b);
  }
  for (const list of Array.from(document.querySelectorAll('.recipes'))) for (const c of COMBOS) {
    const li = make('li');
    const row = make('canvas');
    row.width = 186; row.height = 64;
    [...c].forEach((k, i) => cap(row.getContext('2d')!, k as Key, 32 + i * 60, 30, 48));
    const p = make('p');
    p.append(make('b', '', T.skills[c][0]), T.skills[c][1]);
    const film = make('canvas', 'film');
    film.setAttribute('aria-hidden', 'true');
    li.append(film, row, p);
    list.append(li);
    demos.add(film, c);
  }
  for (const n of RUNS) {
    const b = make('button');
    b.append(make('b', '', T.runs(n)), T.about(MINUTES[n]));
    b.addEventListener('click', () => pick(n));
    $('runs').append(b);
  }
  buildHud();
  pick(run);
  home();
  choose(hero);
  device();
  fit();
  addEventListener('resize', fit);
  for (const ms of [100, 500, 1500]) setTimeout(fit, ms);
  for (const [id, fn] of [['start', start], ['again', start], ['retry', goOn], ['goon', goOn], ['leave', home], ['restart', start], ['resume', resume], ['pause', pause], ['change', home]] as const) $(id).addEventListener('click', fn);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.addEventListener('click', mute);
  before = performance.now();
  // For the tests: a look inside, and a way to turn the clock by hand.
  (window as unknown as Record<string, unknown>).__combo = { get sim() { return sim; }, set sim(v: Sim) { sim = v; }, get mode() { return mode; }, get art() { return art; }, get demos() { return demos; }, tick: tickFrame };
  requestAnimationFrame(frame);
};
img.src = SHEET_URL;
