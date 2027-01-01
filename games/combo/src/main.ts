// The page around a round: clock, keys, fingers, panels. Everything a player does ends up as the
// Input of one person, which is all that a round knows of them.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:combo';
import '../../../shared/content/saving';
import SHEET_URL from 'virtual:team';
import { Fit, Loop, Menu, Thumbs, keepText, keptText, onPress } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import type { HeroId } from '../../../shared/content/cast';
import { Drops, Pay, onScreen } from '../../../shared/content/pay';
import { BOSS, COMBOS, HEROES, HP, HZ, MAX_LEVEL, SKILLS, RUNS, SLOTS, bossAt, mainKey, type Combo, type Key } from './data';
import { Demos } from './demo';
import { Renderer, cap, colorsOf, skillIcon } from './render';
import { Sim, idle, type GameEvent, type Input } from './sim';
import { mapOf } from './maps';
import { newMusic } from './music';
import { newSound } from './sound';
import { T } from './words';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts } from './online';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const stage = $<HTMLCanvasElement>('stage');
const sound = newSound();
const music = newMusic(sound);
let art: Renderer;
let demos: Demos;
let sim: Sim;
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let touch = matchMedia('(pointer:coarse)').matches;
let hero: HeroId = 'badger';
let run = 10;
/** The round as it was when the level began, to come back to. */
const SAVED = 'combo-run-1';
/** Everybody else at the table, where there are others. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: () => { over(); home(); } });
let live: Live<Sim, Input> | null = null;
/** Who the player is among the four. */
let me = 0;
let endIn = 0;
/** Minutes that a run takes, as balance.mjs measures it. */
const MINUTES: Record<number, number> = { 10: 10, 20: 20, 30: 32 };
/** What the buttons on the page ask for. */
let cast = -1;
let drop = false;
let told = false;
{ const h = keptText('combo-hero') as HeroId; if (HEROES.some((x) => x.id === h)) hero = h; const n = Number(keptText('combo-length')); if (RUNS.includes(n)) run = n; }

// ---- keys and fingers -----------------------------------------------------------------
/** Codes of keys, and what each stands for in the fight. */
const MAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Numpad1: '1', Numpad2: '2', Numpad3: '3', Numpad4: '4', KeyQ: 'drop',
  // Does nothing, but must not scroll the page.
  Space: 'none',
} as const;
/** Every place on the stage is good for the stick, and the buttons are not on it. */
const pay = new Pay(), drops = new Drops(stage, () => { const p = sim.s.people[me]; return onScreen(stage, art.eye, p.x, p.y - 40); });
/** Whether the player has moved since the round began: the others win without that. */
let acted = false;
/** Where the boss was last seen. */
let lastSeen = { x: 0, y: 0 };
const thumbs = new Thumbs<never>(stage, $('stick'), () => { sound.wake(); if (!touch) { touch = true; device(); } }, 56, 1);
stage.addEventListener('contextmenu', (e) => e.preventDefault());
/** The four buttons under the right thumb are the four places for skills. */
const FACES = ['south', 'east', 'west', 'north'] as const;
const io = inputs<(typeof MAP)[keyof typeof MAP], '1' | '2' | '3' | '4' | 'drop'>({
  id: 'combo', lines: () => lines,
  keys: MAP,
  pad: { south: '1', east: '2', west: '3', north: '4', l1: 'drop', l2: 'drop' },
  on: () => mode === 'play',
  change: (lost) => {
    if (pad.active) { touch = false; sound.wake(); }
    device();
    if (lost && mode === 'play') pause();
  },
  pause: (byPad) => { if (party?.sheet) return; if (mode === 'play') pause(); else if (mode === 'pause') resume(); else if (byPad) start(); },
  mute: () => mute(),
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'pause') resume(); }; },
});
const { controls, keys, pad, guide } = io;
/** The parts of the title that are folded where there is no room. */
let folds: Fit | null = null;
const menu = new Menu(pad, () => guide.front ?? (mode === 'play' ? null : party?.sheet ?? $(mode === 'pause' ? 'paused' : mode)), () => { if (guide.close() || party?.back() || folds?.close()) return; if (mode === 'pause') resume(); else if (mode === 'done') home(); });
/** What the buttons mean outside of the fight. */
function command(dt: number): void { controls.read(); menu.read(dt); }
/** What the keys mean outside of the fight. */
onPress((e) => {
  if (touch) { touch = false; device(); }
  if (e.code === 'Enter' && !guide.front && document.activeElement?.tagName !== 'BUTTON') mode === 'pause' ? resume() : mode !== 'play' && start();
});
const letGo = () => { keys.clear(); pad.clear(); thumbs.clear(); cast = -1; drop = false; };
addEventListener('blur', () => { letGo(); if (mode === 'play' && !live) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
/** Buttons in the fight act on the press, and with a second finger too. */
function press(el: HTMLElement, fn: () => void): void {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); sound.wake(); if (mode === 'play') fn(); });
}

/** A key for a skill does what its button does. Before the panels look at `cast`. */
function keyed(): void { for (let n = 0; n < SLOTS; n++) if (keys.hit(`${n + 1}` as '1') || pad.hit(`${n + 1}` as '1')) cast = n; }
function read(): Input {
  const i = idle();
  i.mx = +keys.down('right') - +keys.down('left');
  i.my = +keys.down('down') - +keys.down('up');
  const pull = thumbs.pulled;
  if (pull) {
    const { dx, dy } = pull;
    const d = hyp(dx, dy);
    if (d > 8) { const v = Math.min(1, d / 34); i.mx = (dx / d) * v; i.my = (dy / d) * v; }
  }
  if (pad.active && !i.mx && !i.my) {
    const [x, y] = [pad.left.x + pad.pull('right') - pad.pull('left'), pad.left.y + pad.pull('down') - pad.pull('up')];
    const d = Math.max(1, hyp(x, y));
    i.mx = x / d; i.my = y / d;
  }
  i.cast = cast;
  i.drop = drop || keys.hit('drop') || pad.hit('drop');
  cast = -1;
  drop = false;
  keys.flush();
  pad.flush();
  return i;
}

// ---- panels --------------------------------------------------------------------------------
const text = (el: HTMLElement, s: string) => { if (el.textContent !== s) el.textContent = s; };
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', words = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = words; return el; };
/** What the other people are called. */
let names = new Map<number, string>();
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
const nameOf = (id: number) => names.get(id) ?? T.heroes[sim.s.people[id].hero]!;

function hear(events: GameEvent[]): void {
  for (const e of events) {
    const mine = 'id' in e && e.id === me;
    if (e.t === 'cast') { const c = e.combo; sound.play(mainKey(c) || 'mix', mine ? 1 : 0.35); }
    else if (e.t === 'over') sound.play(e.won ? 'won' : 'lost');
    else if (e.t === 'spin' || e.t === 'stuck' || e.t === 'locked' || e.t === 'call' || e.t === 'move') sound.play('warn');
    else if (e.t === 'late' || e.t === 'smash') sound.play('slam');
    else if (e.t === 'fell') sound.play('broke');
    else if (e.t === 'hurt') { if (mine && e.n > 3) sound.play('hurt'); }
    else if (e.t === 'block' && !mine) continue;
    else if (e.t === 'freed' || e.t === 'heal') { if (e.t === 'freed') sound.play('up', 0.6); }
    else if (e.t === 'stage' || e.t === 'bars' || e.t === 'hit') { /* Silent. The rest has its own sound. */ }
    else if (e.t === 'key' || e.t === 'made' || e.t === 'no' || e.t === 'shot') { if (mine) sound.play(e.t); }
    else sound.play(e.t);
    if (mode !== 'play' && !(live && mode === 'pause')) continue;
    switch (e.t) {
      case 'wave': banner(T.foesCome, T.stage(e.n + 1, sim.s.run), 'bad'); break;
      case 'fell': banner(T.bossFell(T.bosses[lastBoss].name), T.restSub, 'good', 2.6, 6); break;
      case 'stage': { const [name, hint] = T.levels[mapOf(e.n) % 100]; if (!live) keepText(SAVED, sim.save()); pages.push(() => banner(`${T.levelN(e.n + 1)}${T.colon}${name}`, hint, 'good', 3.4, 2)); break; }
      case 'rest': banner(T.rest, T.restSub, 'good', 1.8); break;
      case 'boss': { lastBoss = e.kind; const { name, sub } = T.bosses[lastBoss]; banner(name, sub, 'bad', 3.2, 3); break; }
      case 'move': banner(...T.moves[e.what], 'bad', 2, 4); break;
      case 'spin': banner(T.spin, T.spinSub, 'bad', 3, 4); break;
      case 'stuck': banner(T.stuck, T.stuckSub, 'bad', 3.4, 5); break;
      case 'broke': banner(T.broke, T.brokeSub, 'good', 2.6, 5); break;
      case 'late': banner(T.late, '', 'bad', 2, 5); break;
      case 'call': banner(T.call, '', 'bad', 1.8, 2); break;
      case 'locked': mine ? banner(T.youLocked, T.youLockedSub, 'bad', 3, 6) : banner(T.locked(nameOf(e.id)), T.lockedSub, 'bad', 3, 3); break;
      case 'fall': mine ? banner(T.youFell, T.youFellSub, 'bad', 4, 7) : banner(T.fell(nameOf(e.id)), T.fellSub, 'bad', 2.4, 2); if (mine) navigator.vibrate?.(200); break;
      case 'made': if (mine) {
        const [name, does] = T.skills[e.combo];
        banner(T.got(name, e.level), e.lost ? T.lost(T.skills[e.lost][0]) : told ? does : io.named(pad.active ? T.firstPad : T.first(touch)), 'good', 3, 2);
        told = true;
      } break;
      case 'key': if (mine && sim.s.people[me].keys.length === 2 && !told) banner(T.third, '', '', 4, 1); break;
      case 'no': if (mine) { const el = $('skills').children[lastCast] as HTMLElement | undefined; el?.animate([{ translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 130); } break;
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
    li.append(c, make('b', '', p.id === me ? T.you : names.get(p.id) ?? T.heroes[p.hero]!), bar);
    li.style.setProperty('--c', colorsOf((p.key.repeat(3)) as Combo)[0]);
    $('team').append(li);
  }
}
function hud(): void {
  const s = sim.s;
  const own = s.people[me];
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
    text($('what'), s.phase === 'prep' ? (s.t <= 3 ? T.ready : T.prep) : s.phase === 'rest' ? `${T.stage(s.stage + 1, s.run)}${T.comma}${bossAt(s.stage) ? T.restBoss : T.restSub} ${Math.ceil(s.t)}` : s.phase === 'wave' ? `${T.stage(s.stage + 1, s.run)}${T.comma}${T.left(s.foes.length + s.queue.length)}` : '');
  }
  for (let i = 0; i < SLOTS; i++) {
    const el = $('skills').children[i] as HTMLElement;
    const k = own.skills[i];
    once(`k${i}`, k ? `${k.id}${k.level}` : '', () => {
      const [c, name, , lv] = Array.from(el.children) as HTMLElement[];
      const g = (c as HTMLCanvasElement).getContext('2d')!;
      el.classList.toggle('empty', !k);
      g.clearRect(0, 0, 96, 96);
      name.textContent = k ? T.skills[k.id][0] : T.emptySlot;
      lv.textContent = k ? '●'.repeat(k.level) + '○'.repeat(MAX_LEVEL - k.level) : '';
      el.setAttribute('aria-label', k ? `${T.skills[k.id][0]}${T.colon}${T.skills[k.id][1]}` : T.emptySlot);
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
  once('held', own.keys.join(''), () => {
    Array.from($('held').children).forEach((c, i) => {
      const g = (c as HTMLCanvasElement).getContext('2d')!;
      g.clearRect(0, 0, 80, 80);
      const key = own.keys[i];
      if (key) cap(g, key, 40, 38, 62);
      else { g.strokeStyle = '#ffffff70'; g.lineWidth = 4; g.setLineDash([9, 8]); g.beginPath(); g.roundRect(10, 8, 60, 62, 13); g.stroke(); }
    });
    ($('drop') as HTMLButtonElement).disabled = !own.keys.length;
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
  text($('role'), `${T.role[HEROES.find((x) => x.id === h)!.key]}${T.stop}${T.roleMore}`);
}
function pick(n: number): void {
  run = n;
  keepText('combo-length', String(n));
  Array.from($('runs').children).forEach((b, i) => b.setAttribute('aria-pressed', String(RUNS[i] === n)));
}
/** The round that was left off, if there is one. */
function left(): Sim | null {
  const text = keptText(SAVED);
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
  over();
  mode = 'title';
  // Behind the title the bots play by themselves.
  if (party && sim.s.people.some((p) => p.live)) { sim = title(); art.reset(); }
  const s = party ? null : left();
  $('goon').hidden = !s;
  if (s) text($('goon'), T.goOn(s.s.stage + 1, s.s.run));
  show('title');
  fit();
}
function start(): void {
  sound.wake();
  keepText('combo-hero', hero);
  if (party) { over(); return party.ready(hero, { run }); }
  sim = new Sim((Math.random() * 2 ** 31) | 0, [0], { 0: hero }, undefined, run);
  keepText(SAVED, '');
  begin();
}
/** The round as it goes on every device at the table. */
function together(deal: Deal<HeroId, Opts>): void {
  live = party!.playLive(online, () => { if (mode !== 'play') return idle(); const now = read(); if (now.mx || now.my) acted = true; return now; }, (events) => { sim.events = events; happened(); });
  ({ sim, mine: me } = live);
  art.me = me;
  names = art.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  begin();
}
/** Leaves the others, if there are any. */
function over(): void { live = null; party?.done(); art.me = me = 0; names.clear(); }
const title = () => new Sim((Math.random() * 1e9) | 0, [], {}, undefined, 10);
function begin(): void {
  art.reset();
  acted = false;
  drops.clear();
  // What an earlier visit has done was paid then.
  pay.begin('normal', value.made(sim.s));
  for (const k in drawn) delete drawn[k];
  letGo();
  buildTeam();
  told = sim.s.people[me].skills.length > 0;
  endIn = bannerFor = 0;
  loop.reset();
  mode = 'play';
  show(null);
  fit();
  art.look(sim.s.people[me]);
  (document.activeElement as HTMLElement | null)?.blur();
  pages = [];
  const [name, hint] = T.levels[sim.s.level % 100];
  banner(`${T.levelN(sim.s.stage + 1)}${T.colon}${name}`, sim.s.stage ? hint : `${T.prepBig}${T.comma}${T.prepSub}`, '', 5);
}
function pause(): void { mode = 'pause'; show('paused'); $('resume').focus(); }
function resume(): void { letGo(); mode = 'play'; show(null); (document.activeElement as HTMLElement | null)?.blur(); }
function mute(): void { sound.muted = !sound.muted; for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = sound.muted ? T.soundOn : T.soundOff; }
function finish(): void {
  guide.close();
  scored({ g: 'combo', r: sim.s.phase === 'won' ? 'won' : 'lost', ...(sim.s.phase === 'won' ? { u: 'time', n: [Math.round(sim.s.tick / HZ)] } : { u: 'level', n: [sim.s.stage + 1] }), m: String(sim.s.run), s: sim.s.tick / HZ, h: hero });
  live = null;
  party?.done();
  mode = 'done';
  const s = sim.s;
  const won = s.phase === 'won';
  const secs = s.tick / HZ;
  $('done').className = `panel ${won ? 'won' : 'lost'}`;
  text($('verdict'), won ? T.won : T.lostTitle);
  const f = sim.bossFoe();
  let story = won ? T.wonStory(s.run, T.time(secs)) : T.lostWave(s.stage + 1, s.run) + (f ? T.gap + T.lostBoss(T.bosses[s.boss!.kind].name, Math.ceil((f.hp / f.max) * 100)) : '');
  if (won) { const best = Math.min(secs, +(keptText(`combo-best-${s.run}`) || Infinity)); keepText(`combo-best-${s.run}`, String(best)); story += T.gap + T.best(T.time(best)); }
  text($('story'), story);
  pay.prize(value.prize(s));
  pay.show($('story'));
  const body = $('score');
  body.textContent = '';
  const head = make('tr');
  for (const w of ['', T.dealt, T.healed, T.raised]) head.append(make('th', '', w));
  body.append(head);
  for (const p of s.people) {
    const tr = make('tr', p.id === me ? 'me' : '');
    for (const w of [p.id === me ? T.meYou(T.heroes[p.hero]!) : nameOf(p.id), Math.round(p.dealt), Math.round(p.healed), p.raised]) tr.append(make('td', '', String(w)));
    body.append(tr);
  }
  if (won && !party) keepText(SAVED, '');
  const back = !won && !party && !!left();
  $('retry').hidden = !back;
  text($('retry'), T.retry(s.stage + 1));
  $('again').className = back ? 'plain' : 'go';
  show('done');
  $(back ? 'retry' : 'again').focus();
}

// ---- the clock -----------------------------------------------------------------------------------
/** A level that is done pays: a boss leaves its coins where it stood, the others by the player. */
function earn(): void {
  const boss = sim.bossFoe();
  if (boss) lastSeen = { x: boss.x, y: boss.y };
  if (!acted) return;
  drops.owed += pay.made(value.made(sim.s));
  if (!drops.owed) return;
  const p = sim.s.people[me], at = lastSeen.x || lastSeen.y ? lastSeen : p;
  drops.fall(onScreen(stage, art.eye, at.x, at.y));
  lastSeen = { x: 0, y: 0 };
}
/** What is seen and heard of a step. */
function happened(): void {
  if (mode === 'play') earn();
  art.take(sim, sim.events);
  hear(sim.events);
}
function tickFrame(dt: number): void {
  // Nobody can hold up the others.
  const still = mode === 'pause' && !(live && !party!.alone);
  let between = loop.between;
  if (!still) {
    loop.steps(dt, () => {
      if (mode === 'play' || live) { keyed(); hud(); }
      if (live) return live.step();
      const now = read();
      if (mode === 'play' && (now.mx || now.my)) acted = true;
      sim.step(mode === 'play' ? { 0: now } : {});
      happened();
    });
    between = live ? live.see(loop.between) : loop.between;
    const over = sim.s.phase === 'won' || sim.s.phase === 'lost';
    if ((mode === 'play' || live) && over && (endIn -= dt) <= 0) finish();
    if (mode === 'title' && over) { sim = title(); art.reset(); }
    if (bannerFor > 0 && (bannerFor -= dt) <= 0) { $('banner').className = ''; pages.shift()?.(); }
  }
  if (loop.due(!still)) art.draw(sim, still ? 0 : dt, between, mode === 'title' ? { x: 550, y: 380 } : null);
}
const loop = new Loop((dt) => { music.page('game'); command(dt); demos.tick(dt); tickFrame(dt); }, HZ);
function fit(): void {
  const on = document.body.classList.contains('playing');
  // Panels above and below do not cover the page.
  const top = on ? $('top').getBoundingClientRect().bottom + 4 : 0;
  const low = on ? innerHeight - $('dock').getBoundingClientRect().top + 4 : 0;
  $('banner').style.setProperty('--under', `${top + 6}px`);
  art.size(innerWidth, innerHeight, top, low);
  demos.fit();
}
function device(): void {
  document.body.classList.toggle('touch', touch);
  document.body.classList.toggle('gamepad', pad.active);
  text($('help'), touch ? T.touchHelp : io.named(pad.active ? T.padHelp : T.keysHelp));
  text($('drop'), pad.active ? `${io.button('l1')} ${T.drop}` : T.drop);
  Array.from($('skills').children).forEach((b, n) => text(b.querySelector('i')!, pad.active ? io.button(FACES[n]) : io.key(`${n + 1}`)));
  if (art) fit();
}

for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'title'];
$('pause').setAttribute('aria-label', T.paused);
stage.setAttribute('aria-label', T.title);
$('name').setAttribute('aria-label', T.title);
$('name').append(...(T.gap ? T.title.split(' ') : Array.from(T.title)).map((s) => make('span', '', s)));
// On the website, <html data-hall> says where the list of games is.
{ const { hall } = document.documentElement.dataset; for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; } }
// An iPhone sends no touch into a framed page that listens on its window alone. This need not do anything.
document.body.addEventListener('touchstart', () => {}, { passive: true });

const img = new Image();
img.onload = () => {
  art = new Renderer(stage, img);
  demos = new Demos(img);
  sim = title();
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
    b.setAttribute('aria-label', T.heroes[id]!);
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
  // For the tests: a look inside, and a way to turn the clock by hand.
  (window as unknown as Record<string, unknown>).__combo = { party, get live() { return live; }, get me() { return me; }, get sim() { return sim; }, set sim(v: Sim) { sim = v; }, get mode() { return mode; }, get art() { return art; }, get demos() { return demos; }, tick: tickFrame, stop: () => loop.stop(), begin, banner, words: T };
  ruled(mod, Sim, RULES);
  mods({ id: 'combo', samples, mod, party, loop, sound, keys: ['combo-keys', 'combo-hero', 'combo-length', SAVED, ...RUNS.map((n) => `combo-best-${n}`)], set: () => ({ 'combo-hero': hero, 'combo-length': `${run}` }), put: (b) => $('start').after(b) });
  guideButtons(io, '#resume');
  folds = fitted('title', { how: 'rules' });
  // The long list of skills never fits beside the rest: it opens as a page of its own, and is shut again with that page.
  const how = $('how'), list = how.querySelector('details')!;
  list.addEventListener('toggle', () => { if (!list.open) return; folds!.lay(); if (how.matches('[data-folded]:not([data-unfolded])')) folds!.show(how); });
  new MutationObserver(() => { if (!how.hasAttribute('data-unfolded')) list.open = false; }).observe(how, { attributeFilter: ['data-unfolded'] });
  loop.start();
};
img.src = SHEET_URL;
