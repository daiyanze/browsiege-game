// The page of "占线": keyboard, mouse, panels, and the clock that drives the rules.
import { keyNames } from '../../../shared/content/guide';
import { shellHands, type Line } from '../../../shared/content/inputs';
import { gameMenu, type GameMenu } from '../../../shared/content/menu';
import { gameSettings } from '../../../shared/content/settings';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:busyline';
import '../../../shared/content/saving';
import sheetUrl from 'virtual:folk';
import { Choice, Loop, Menu, Notice, Shell, Thumbs, keep, kept } from '../../../shared/engine';
import { CAST } from '../../escape/src/heroes';
import { HERO_WORDS } from '../../../shared/content/words';
import { Drops, Pay } from '../../../shared/content/pay';
import { newMusic } from './music';
import { Sound } from './sound';
import { Bots } from './bots';
import { Arm, BODY, CAR, CARS, CarKind, DT, GEAR, GUNS, Gear, GunId, HAUL, ITEM, ITEMS, JOBS, Job, KIT, Kit, Length, Level, MAINS, PISTOLS, RULES, SIGHT, SIZES, SHELF, SKILLS, TOOL, TOSSES, TRAFFIC, Team, TossId, isToss } from './data';
import { H, HOME, NAMES, W, inside } from './world';
import { picOfArm } from './pics';
import { Party, type Deal, type Live } from '../../../shared/online';
import { bigger, online, type Opts, type Does } from './online';
import { TEAM_COLOR, canvas, colorOf, figure, plan, setOwn, hue } from './paint';
import { Event, Input, Pack, Person, Sim, idle, throwAt } from './sim';
import { Look, View } from './view';
import { LANG, SIGNS, T, gun as wordsOf, named, withCars } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { ON } from './mods';
import { hyp, hyp3 } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string): E => document.getElementById(id) as E;
const stage = $<HTMLCanvasElement>('stage'), body = document.body;
let ME = 0;
/** Everybody else at the table, where there are others: what they are called, and what has happened since the last picture. */
const party = Party.here<number, Opts>({ game: online, sides: (o, n) => bigger(o.size, Math.ceil(n / 2)), begin: together, back: () => restart() });
let live: Live<import('./online').Round, Does> | null = null, news: Event[] = [];
let names = new Map<number, string>();
const us = (): Team => sim.s.people[ME].team, them = (): Team => (1 - us()) as Team;
/** Nobody can hold up the others. */
const goesOn = (): boolean => shell.now === 'play' || (shell.now === 'paused' && !!live && !party!.alone);

// ---- what the player chose -----------------------------------------------------------------
const old = kept('busyline'), oneOf = <T>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or);
const chosen = {
  level: oneOf(old.level, Object.keys(SKILLS) as Level[], 'normal'), length: oneOf(old.length, Object.keys(TRAFFIC) as Length[], 'middle'), size: oneOf(old.size, SIZES, matchMedia('(hover: none) and (pointer: coarse)').matches ? 16 : 32),
  hero: oneOf(old.hero, CAST.map((_, i) => i), 0), sens: Math.max(1, Math.min(20, Number(old.sens) || 5)),
  look: oneOf(old.look, ['eyes', 'above'] as Look[], 'eyes'),
  auto: oneOf(old.auto, [true, false], true), vehicles: oneOf(old.vehicles, [true, false], true),
  job: oneOf(old.job, JOBS, KIT.job), main: oneOf(old.main, MAINS, KIT.main), pistol: oneOf(old.pistol, PISTOLS, KIT.pistol), toss: oneOf(old.toss, TOSSES, KIT.toss), gear: oneOf(old.gear, GEAR, KIT.gear),
};
const save = (): void => keep('busyline', chosen);
const kit = (): Kit => ({ job: chosen.job, main: chosen.main, pistol: chosen.pistol, toss: chosen.toss, gear: chosen.gear });

const sound = new Sound();
const music = newMusic(sound);
let view: View, sim: Sim, bots: Bots;
/** The panel to choose weapons and a place on, while one is down. */
let deploying = false;
let spot = -1, backTo: number | null = null, leave = false;
let yaw = 0, pitch = 0, night = false, locked = false;
const mouse = { x: 0, y: 0, inside: false };
/** What was chosen between two steps and is not a button that is down. */
let once: Partial<Input> = {};
let aim: [number, number] | null = null;

/** What the buttons under the right thumb do. */
type Button = 'fire' | 'zoom' | 'jump' | 'duck' | 'reload' | 'use' | 'item' | 'night' | 'flip' | 'pause' | 'score' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'slot5';
const REACH = 46;
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake(), REACH, 0.45);
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
/** Buttons that stay on until they are pressed again, those that were down a step ago, and where a throw from above would go. */
let ducks = false, zooms = false, held = new Set<Button>(), aiming: [number, number] | null = null, onIt = 0;
function setTouch(on: boolean): void { touch = on; body.classList.toggle('touch', on); }
/** In the fight, and not on the panel to choose from. */
const fights = (): boolean => shell.now === 'play' && !deploying;
/** Whether it is the gamepad whose commands run just now. */
let asks = false;
/** Counts how often the names of the buttons may have changed. */
let caps = 0;
const turnOver = (): void => setLook(view.look === 'eyes' ? 'above' : 'eyes');
/** Everything a key, a button of the mouse or one of the gamepad does. The thumbs have buttons and ways of their own, see `readThumbs`. */
const tuned = gameSettings('busyline', [sound], () => { sound.wake(); sound.play('got'); });
const shell = new Shell({ title: $('title'), paused: $('paused'), done: $('done') }, {
  fire: { keys: ['Mouse0'], pad: ['r2'] }, zoom: { keys: ['Mouse2'], pad: ['l2'] },
  use: { keys: ['KeyE'], pad: ['north'] }, item: { keys: ['KeyF'], pad: ['down'] }, reload: { keys: ['KeyR'], pad: ['west'] },
  jump: { keys: ['Space'], pad: ['south'] }, duck: { keys: ['KeyC'], pad: ['east'] }, run: { keys: ['ShiftLeft', 'ShiftRight'], pad: ['l3'] },
  score: { keys: ['Tab'], pad: ['up'] },
  slot1: slot(1), slot2: slot(2), slot3: slot(3), slot4: slot(4), slot5: slot(5), slot6: slot(6),
  prev: { pad: ['l1'], run: () => { if (fights() && me().hp > 0) next(-1); } }, next: { pad: ['r1'], run: () => { if (fights() && me().hp > 0) next(1); } },
  // On the panel to choose from, the cross moves about.
  flip: { keys: ['KeyV'], pad: ['right'], run: () => { if (shell.now === 'play' && !(asks && deploying)) turnOver(); } },
  night: { keys: ['KeyN'], pad: ['left'], run: () => { if (fights() && me().gear === 'night') night = !night; } },
  leave: { keys: ['KeyK'], run: () => { if (fights()) leave = true; } },
  mute: { keys: ['KeyM'], pad: ['view'], run: () => io.mute() },
}, {
  save: 'busyline-keys', names: keyNames(),
  alone: () => !live || party!.alone,
  front: () => io?.front ?? null,
  back: () => { if (!io.close()) io.more.back?.(); },
  hints: () => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    hints();
  },
  change(now, was) {
    if (now !== 'play') { letGo(); body.classList.remove('fighting'); document.exitPointerLock?.(); }
    if (now === 'title' && was !== 'title') { away(); body.classList.remove('on', 'choosing'); $('deploy').hidden = true; }
    if (now === 'paused') { $('quit-life').hidden = deploying; showRates(); }
    if (now === 'play' && was === 'paused') { loop.rest(); if (view.look === 'eyes' && !deploying) lock(); }
  },
});
const { controls } = shell;
const { pad } = controls;
function slot(n: number): { keys: string[]; run: () => void } { return { keys: [`Digit${n}`, `Numpad${n}`], run: () => { if (fights()) once.slot = n; } }; }
/** The name of the button for something, on the gamepad or on the keys. */
const cap = (act: Parameters<typeof controls.cap>[0]): string => controls.cap(act, pad.active ? 'pad' : 'keys');
/** Where the right stick points when seen from above, and how far. It stays there when the stick is let go. */
let points = { x: 0, z: -1, far: 7 };
/** With a stick, running goes on until it is let go; and whether the key to use things is still down. */
let runs = false, using = false;

const me = (): Person => sim.s.people[ME];
/** How much slower the view turns through a scope or the glass. */
const lens = (p: Person): number => (p.glass ? ITEM.glass.zoom / 50 : p.zoom ? GUNS[p.hand].zoom! / 67 : 1);
const name = (p: Person): string => (p.id === ME ? T.you : names.get(p.id) ?? HERO_WORDS[LANG][CAST[p.hero]][0]);
const icon = (g: Parameters<typeof picOfArm>[0]): HTMLCanvasElement => { const img = picOfArm(g); return canvas(img.width, img.height, (c) => c.drawImage(img, 0, 0)); };
const text = (id: string, v: string): void => { const e = $(id); if (e.textContent !== v) e.textContent = v; };

// ---- frames per second, kept apart for each view ----------------------------------------------
/** Milliseconds between pictures, and of our own work for each: the rules, and all of it. */
const rates: Record<Look, { gap: number[]; rules: number[]; work: number[] }> = { eyes: { gap: [], rules: [], work: [] }, above: { gap: [], rules: [], work: [] } };
/** How well it runs, for whoever measures: always on our own page, on the website with #fps. English, like all measuring. */
const measures = !document.documentElement.dataset.hall || location.hash === '#fps';
let ratesFor = 0, recent: number[] = [];
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;

function rate(gap: number, rules: number, work: number): void {
  if (gap > 250) return;
  const r = rates[view.look];
  for (const [k, v] of [['gap', gap], ['rules', rules], ['work', work]] as const) { r[k].push(v); if (r[k].length > 20000) r[k].splice(0, 5000); }
  recent.push(gap);
  if (view.stage.ease(gap)) recent = [];
  if (recent.length < 60) return;
  $('fps').textContent = `${Math.round(1000 / mean(recent))} FPS  ${sim.s.people.length}P\n${Math.round(view.stage.sharp * 100)}%  ${view.stage.cost.calls} calls  ${mean(r.work.slice(-60)).toFixed(1)} ms`;
  recent = [];
}
const summary = (look: Look): { fps: number; low: number; rules: number; work: number } | null => {
  const { gap, rules, work } = rates[look];
  if (gap.length < 120) return null;
  const s = [...gap].sort((a, b) => b - a);
  return { fps: 1000 / mean(gap), low: 1000 / mean(s.slice(0, Math.max(1, Math.floor(s.length / 100)))), rules: mean(rules), work: mean(work) };
};
function showRates(): void {
  if (!measures) return;
  const rows = (['eyes', 'above'] as const).map((l) => [T.looks[l], summary(l)] as const).filter((r) => r[1]);
  const html = rows.length ? `<table><tr><th>${ratesFor}P</th><th>FPS</th><th>1% low</th><th>rules</th><th>frame</th></tr>${rows.map(([n, r]) => `<tr><td>${n}</td><td>${r!.fps.toFixed(0)}</td><td>${r!.low.toFixed(0)}</td><td>${r!.rules.toFixed(1)} ms</td><td>${r!.work.toFixed(1)} ms</td></tr>`).join('')}</table>` : '';
  document.querySelectorAll('.rates').forEach((e) => { e.innerHTML = html; });
}

// ---- start, pause, end ------------------------------------------------------------------------
const resize = (): void => view.resize(innerWidth, innerHeight);
function setLook(look: Look): void {
  view.setLook(look);
  body.classList.toggle('eyes', look === 'eyes');
  body.classList.toggle('above', look === 'above');
  if (bots) bots.sight = SIGHT[look];
  recent = [];
  $('flip').textContent = T.turnTo[look === 'eyes' ? 'above' : 'eyes'];
  menu?.show();
  if (shell.now !== 'play' || deploying) return;
  if (look === 'eyes') lock(); else document.exitPointerLock?.();
}
/** Without the lock, in frames that forbid it, the mouse still turns the view and the edges keep turning it. */
function lock(): void {
  if (shell.now !== 'play' || touch || pad.active || document.pointerLockElement === stage || !stage.requestPointerLock) return;
  try { (stage.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* not allowed here */ }
}

/** Seen from the eyes or from above, the number stands a little below the middle. */
const pay = new Pay(), drops = new Drops(stage, () => [innerWidth / 2, innerHeight * 0.66]);
function begin(look: Look, seed = (Math.random() * 1e9) | 0): void {
  if (party) { away(); first = look; sound.wake(); return party.ready(chosen.hero, { level: chosen.level, length: chosen.length, size: chosen.size, vehicles: chosen.vehicles, versus: false }); }
  sim = new Sim(seed, chosen.size, chosen.length, chosen.hero, CAST.length, chosen.vehicles);
  // Teammates play as well as the others, only a little less so when the game is easy.
  bots = new Bots(sim, seed + 1, (p) => SKILLS[p.team === 0 ? 'normal' : chosen.level]);
  battle(look, chosen.level);
}
/** How one looked when one was ready. */
let first: Look = 'eyes';
/** The battle as it goes on every device at the table. */
function together(deal: Deal<number, Opts>): void {
  news = [];
  live = party!.playLive(online, () => ({ ...(shell.now === 'play' ? input() : idle(yaw)), above: view.look === 'above', quit: quits() }), (events) => { news.push(...(events as Event[])); });
  ({ sim: { sim, bots }, mine: ME } = live);
  names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  battle(first, party!.alone ? deal.opts.level : 'normal');
}
/** Leaves the others, if there are any. */
function away(): void { live = null; party?.done(); }
const quits = (): boolean => { const on = leave && me().hp > 0; if (on) { leave = false; why = ''; } return on; };
function battle(look: Look, level: Level): void {
  setOwn(us());
  view.cast(sim);
  pay.begin(level);
  drops.clear();
  plans.clear();
  setPlaces();
  $('feed').textContent = '';
  spotted.clear();
  if (sim.s.people.length !== ratesFor) { ratesFor = sim.s.people.length; for (const r of Object.values(rates)) r.gap.length = r.rules.length = r.work.length = 0; }
  yaw = us() ? -Math.PI / 2 : Math.PI / 2;
  pitch = 0;
  controls.clear();
  night = false;
  spot = -1;
  backTo = null;
  deploying = true;
  shell.show('play');
  body.classList.add('on');
  sound.wake();
  if (touch) wholeScreen();
  loop.reset();
  setLook(look);
  openDeploy(T.ready);
  // All that takes long is done here and not in the first pictures, and it does not count as one.
  view.stage.warm();
  loop.rest();
  before = performance.now();
}
/** More room and lying on its side, where the phone allows it. Many do not. */
function wholeScreen(): void {
  const turned = screen.orientation as ScreenOrientation & { lock?: (way: string) => Promise<void> };
  try { void document.documentElement.requestFullscreen?.()?.then(() => turned?.lock?.('landscape')).catch(() => {}); } catch { /* not allowed here */ }
}
function letGo(): void { controls.clear(); runs = using = false; thumbs.clear(); held.clear(); ducks = zooms = false; once = {}; aiming = null; }

function finish(): void {
  guide.close();
  live = null; party?.done();
  const left = [sim.s.traffic[us()], sim.s.traffic[them()]].map(Math.ceil);
  scored({ g: 'busyline', r: sim.s.over === us() ? 'won' : 'lost', u: 'score', n: left, s: sim.s.tick * DT });
  body.classList.remove('choosing');
  $('deploy').hidden = true;
  const [a, b] = left, done = $('done'), mins = sim.s.tick * DT / 60;
  done.querySelector('h2')!.textContent = sim.s.over === us() ? T.won : T.lost;
  done.querySelector('p')!.textContent = T.story(a, b, Math.floor(mins), Math.floor((mins % 1) * 60));
  pay.prize(value.prize(sim.s, ME));
  pay.show(done.querySelector('p')!);
  $('table').innerHTML = table(8);
  showRates();
  shell.show('done');
}
/** The best of both teams, and always the player. */
function table(most: number): string {
  const [ours, theirs] = [us(), them()].map((t) => sim.s.people.filter((p) => p.team === t).sort((x, y) => y.score - x.score || y.kills - x.kills)), own = ours.indexOf(me());
  const left = ours.slice(0, most), rank = (p: Person): number => (hue(p.team) ? theirs : ours).indexOf(p) + 1;
  if (own >= most) left[most - 1] = me();
  const cells = (p: Person): string => `<td${p.id === ME ? ' class="me"' : ''}>${rank(p)}. ${name(p)}</td><td>${p.score}</td><td>${p.kills}</td><td>${p.assists}</td><td>${p.deaths}</td><td>${p.taken}</td>`;
  const count = `<th>${T.score}</th><th>${T.kills}</th><th>${T.assists}</th><th>${T.deaths}</th><th>${T.taken}</th>`;
  return `<table><tr><th class="us">${T.ours}</th>${count}<th class="them">${T.theirs}</th>${count}</tr>${left.map((p, n) => `<tr>${cells(p)}${cells(theirs[n])}</tr>`).join('')}</table>`;
}

// ---- where to come back, and with what ---------------------------------------------------------
const places = [-1, ...NAMES.keys()].map((at, n) => {
  const b = document.createElement('button'), row = document.createElement('button'), whose = document.createElement('small');
  b.textContent = at < 0 ? T.home : NAMES[at];
  b.title = T.key(n + 1);
  // Two ways to the same: keys and gamepads go through those in the list.
  b.tabIndex = -1;
  row.append(b.textContent, whose);
  for (const e of [b, row]) e.addEventListener('click', () => pickSpot(at));
  $('where').append(b);
  $('kit-spawn').append(row);
  return { at, b, row, whose };
});
/** The points are elsewhere in every match. */
function setPlaces(): void {
  for (const { at, b } of places) {
    const [x, z] = at < 0 ? [HOME[us()].x + HOME[us()].w / 2, HOME[us()].z + HOME[us()].d / 2] : [sim.ground.flags[at].x, sim.ground.flags[at].z];
    b.style.left = `${(x / W) * 100}%`;
    b.style.top = `${(z / H) * 100}%`;
  }
}
function pickSpot(at: number): void { if (sim.open(us(), at)) spot = at; else sound.play('no'); }

const tiles: { b: HTMLElement; on: () => boolean }[] = [];
function tile(row: string, pic: HTMLElement | null, [title, about]: readonly string[], on: () => boolean, take: () => void, tells = 'about-gear'): HTMLElement {
  const b = document.createElement('button');
  b.append(...(pic ? [pic] : []), title);
  const tell = (): void => { if (about) text(tells, `${title}${T.colon}${told(about)}${tells === 'about-main' ? best() : ''}`); };
  b.addEventListener('mouseenter', tell);
  b.addEventListener('mouseleave', () => tellAll());
  b.addEventListener('click', () => { take(); save(); showKit(); tell(); });
  $(row).append(b);
  tiles.push({ b, on });
  return b;
}
const sign = (g: Gear): HTMLElement => { const s = document.createElement('b'); s.textContent = SIGNS[g]; return s; };
/** The kind of guns that is shown. */
let kind: Job = chosen.job;
const kindOf = (g: GunId): Job => JOBS.find((j) => SHELF[j] === GUNS[g].shelf)!;
for (const j of JOBS) tile('kit-job', icon(MAINS.find((g) => GUNS[g].shelf === SHELF[j])!), T.jobs[j], () => chosen.job === j, () => { chosen.job = j; if (GUNS[chosen.main].shelf !== SHELF[j]) chosen.main = MAINS.find((g) => GUNS[g].shelf === SHELF[j])!; kind = kindOf(chosen.main); }, 'about');
const kinds = JOBS.map((j, n) => ({ j, b: tile('kit-shelf', null, [T.kinds[n]], () => kind === j, () => { kind = j; }) }));
const guns = MAINS.map((g) => ({ g, b: tile('kit-main', icon(g), wordsOf(g), () => chosen.main === g, () => { chosen.main = g; }, 'about-main') }));
for (const g of PISTOLS) tile('kit-pistol', icon(g), wordsOf(g), () => chosen.pistol === g, () => { chosen.pistol = g; });
for (const g of TOSSES) tile('kit-toss', icon(g), wordsOf(g), () => chosen.toss === g, () => { chosen.toss = g as TossId; });
for (const g of GEAR) tile('kit-gear', sign(g), T.gears[g], () => chosen.gear === g, () => { chosen.gear = g as Gear; });
/** Said of the guns the class is best with. */
function best(): string { return kind === chosen.job ? `\n${T.best}` : ''; }
/** What is chosen, where nothing else is asked about. */
function tellAll(): void {
  text('about', told(T.jobs[chosen.job].join(T.colon)));
  text('about-main', told(wordsOf(chosen.main).join(T.colon)) + best());
  text('about-gear', told(wordsOf(chosen.pistol).join(T.colon)));
}
function showKit(): void {
  for (const t of tiles) t.b.setAttribute('aria-pressed', String(t.on()));
  // What the class is best with has a star.
  kinds.forEach(({ j, b }, n) => { const s = T.kinds[n] + (j === chosen.job ? ' ★' : ''); if (b.textContent !== s) b.textContent = s; });
  for (const { g, b } of guns) b.hidden = kindOf(g) !== kind;
  $('kit-main').dataset.n = String(guns.filter(({ b }) => !b.hidden).length);
  $('kit-now').replaceChildren(...([[icon(chosen.main), 'main', wordsOf(chosen.main)], [icon(chosen.pistol), 'gear', wordsOf(chosen.pistol)], [icon(chosen.toss), 'gear', wordsOf(chosen.toss)], [sign(chosen.gear), 'gear', T.gears[chosen.gear]]] as const).map(([pic, page, [title]]) => {
    const b = document.createElement('button');
    b.append(pic); b.title = title; b.setAttribute('aria-label', title); b.tabIndex = -1;
    b.addEventListener('click', () => turnPage(page));
    return b;
  }));
  tellAll();
}

// The pages. One is enough to come in from: the button that does it and what one takes along are below all of them.
type Page = keyof typeof T.deploys;
const PAGES = Object.keys(T.deploys) as Page[], sheets = [...document.querySelectorAll<HTMLElement>('[data-deploy]')];
let page: Page = 'job';
const pageTabs = PAGES.map((id) => { const b = document.createElement('button'); b.role = 'tab'; b.tabIndex = -1; b.textContent = T.deploys[id]; b.addEventListener('click', () => turnPage(id)); $('deploy-tabs').append(b); return b; });
function showPage(): void {
  for (const e of sheets) e.hidden = listed !== null || e.dataset.deploy !== page;
  pageTabs.forEach((b, n) => b.setAttribute('aria-selected', String(PAGES[n] === page)));
}
function turnPage(to: Page): void {
  page = to;
  listing = false; listed = null; $('ranks').hidden = true;
  if (to === 'main') { kind = kindOf(chosen.main); showKit(); }
  showPage();
  tellAll();
  if (!touch) toChosen();
}
/** The focus to what is chosen on the page. */
function toChosen(): void { (kits as unknown as { first(root: HTMLElement): HTMLElement | undefined }).first(sheets.find((e) => e.dataset.deploy === page)!)?.focus({ preventScroll: true }); }
const turnBy = (by: number): void => turnPage(PAGES[(PAGES.indexOf(page) + by + PAGES.length) % PAGES.length]);
$('deploy-prev').addEventListener('click', () => turnBy(-1));
$('deploy-next').addEventListener('click', () => turnBy(1));

function openDeploy(why: string): void {
  deploying = true;
  leave = false;
  listing = false;
  letGo();
  body.classList.remove('fighting');
  body.classList.add('choosing');
  text('fell', why);
  listed = null; $('ranks').hidden = true;
  // At the start there is only one place to come in from, and who asked to choose again wants other things. After a fall most only choose where.
  page = !why || why === T.ready ? 'job' : 'spawn';
  kind = kindOf(chosen.main);
  showKit();
  showPage();
  $('deploy').hidden = false;
  document.exitPointerLock?.();
  planT = 0;
}
/** While waiting, the ranking takes the place of the page: by its button, or as long as Tab is down. `listed` is what it says, or null. */
let listing = false, listed: string | null = null;
const list = (): void => { listing = !listing; };
/** The name of the key on a button, or none for fingers. Only where the arrows do not lead, and where one begins; the rest is on the page of controls. */
const hint = (id: string, key: string): void => { const e = $(id), k = touch ? '' : key; if (!k) delete e.dataset.mnHint; else if (e.dataset.mnHint !== k) e.dataset.mnHint = k; };
function showList(): void {
  const on = listing || (!pad.active && controls.down('score'));
  if (on !== (listed !== null)) { listed = on ? '' : null; $('ranks').hidden = !on; showPage(); }
  text('deploy-flip', touch ? T.view : T.turnTo[view.look === 'eyes' ? 'above' : 'eyes']);
  text('deploy-list', on ? T.back : T.ranking);
  hint('deploy-prev', pad.active ? pad.cap('l1') : 'Q');
  hint('deploy-next', pad.active ? pad.cap('r1') : 'E');
  hint('enter', pad.active ? pad.cap('north') : controls.name('Space'));
  if (on && (!listed || sim.s.tick % 15 === 0)) { const now = table(Math.max(4, Math.min(12, Math.floor($('ranks').clientHeight / 26) - 1))); if (now !== listed) $('ranks').innerHTML = listed = now; }
}
function enter(): void {
  if (!deploying || me().back > 0 || shell.now !== 'play') return;
  if (!sim.open(us(), spot)) spot = -1;
  backTo = spot;
  sound.wake();
  if (view.look === 'eyes') lock();
}

// ---- the gamepad ----------------------------------------------------------------------------------
/** A line with the keys in [brackets], for what the player holds and has chosen. */
const told = (line: string): string => { const said = withCars(line, chosen.vehicles); return named(said, cap); };
/** The list of what every button does, and the place to choose others. A round stops for it, or with friends only the own person does. */
const io = shellHands(shell, () => (['keys', 'pad', 'touch'] as const).flatMap((on) => (on === 'touch' ? [...T.hands, ...T.pad.filter(([act]) => ['zoom', 'jump', 'duck', 'flip', 'pause'].includes(act))] : T[on]).flatMap(([act, what]): Line[] => {
  const [acts, says] = act.split('=');
  return (acts === 'pause' && on !== 'touch') || acts === 'mute' ? [] : [[acts, withCars(what, chosen.vehicles), { keys: null, pad: null, touch: null, [on]: says }]];
})), { settings: tuned, party }), { guide } = io;
let menu: GameMenu | undefined;
/** The panel to choose from belongs to the round, which goes on. */
const kits = new Menu(pad, () => (shell.playing && deploying ? $('deploy') : null), () => {});
{
  // Going to something chooses it, as in the menus. So from outside of a row one comes to what is chosen in it, or going past would choose something else.
  const of = kits as unknown as { list(root: HTMLElement): HTMLElement[]; first(root: HTMLElement): HTMLElement | undefined }, all = of.list.bind(kits);
  of.list = (root) => all(root).filter((e) => { const row = e.closest('.kit'); return e.tabIndex >= 0 && (!row || row.contains(document.activeElement) || e.getAttribute('aria-pressed') === 'true' || !row.querySelector('[aria-pressed=true]:not([hidden])')); });
  const first = of.first.bind(kits);
  of.first = (root) => (root === $('deploy') ? first(root) : of.list(root).find((e) => e.getAttribute('aria-pressed') === 'true' && !e.closest('#kit-shelf')) ?? of.list(root)[0]);
}
/** Whether the keys or the gamepad lead about, and not the mouse. */
let led = false;
addEventListener('pointerdown', () => { led = false; }, true);
addEventListener('keydown', (e) => { if (/^(Arrow|Key[WASD]$)/.test(e.code)) led = true; }, true);
$('deploy').addEventListener('focusin', (e) => { const b = e.target as HTMLElement; if ((led || pad.active) && b.closest('.kit') && b.getAttribute('aria-pressed') !== 'true' && b.getAttribute('aria-disabled') !== 'true') b.click(); });
/** What the buttons mean outside of the fight, and the right stick, which turns the view between the steps too. */
function command(dt: number): void {
  const was = shell.now;
  asks = true;
  shell.read(dt);
  asks = false;
  // A button that led to another panel must not press something there too.
  if (shell.now !== was) return;
  if (fights()) {
    const down = controls.down('use');
    if (down !== using) { using = down; useKey(down); }
  }
  if (shell.now === 'play' && pad.active) {
    if (deploying) { if (pad.pressed('north')) enter(); else if (pad.pressed('west')) list(); else if (pad.pressed('r2')) turnOver(); else if (pad.pressed('l1')) turnBy(-1); else if (pad.pressed('r1')) turnBy(1); } else if (me().hp > 0) {
      if (pad.hit('run')) runs = true;
      if (view.look === 'eyes') { turnView(dt); follow(dt); } else point();
    }
  }
  if (shell.playing) kits.read(dt);
}
/** The next thing to hold, or in a car the next seat that is free. */
function next(step: number): void {
  const p = me(), car = p.car >= 0 ? sim.s.cars[p.car] : null;
  const all = car ? CAR[car.kind].seats.map((_, n) => n).filter((n) => n === p.seat || car.seats[n] < 0) : [p.kit.main, p.kit.pistol, 'hammer', p.kit.toss, 'rocket'].map((_, n) => n).filter((n) => n < 3 || (n === 3 ? p.bag > 0 : p.kit.job === 'engineer'));
  const now = car ? p.seat : p.hand === p.kit.main ? 0 : p.hand === p.kit.pistol ? 1 : p.hand === 'hammer' ? 2 : p.hand === 'rocket' ? 4 : 3;
  // The last one thrown is no longer there to count from.
  const at = all.includes(now) ? all.indexOf(now) : all.findIndex((n) => n > now) - +(step > 0);
  const to = all[(at + step + all.length) % all.length];
  if (to !== now) once.slot = to + 1;
}
/** From above: whoever does not aim looks where they walk. */
function point(): void {
  const { x, y } = pad.right, d = hyp(x, y), l = pad.left, w = hyp(l.x, l.y);
  if (d > 0.25) points = { x: x / d, z: y / d, far: 2 + d * 11 };
  else if (w > 0.25 && !pad.down('fire') && !pad.down('zoom')) points = { x: l.x / w, z: l.y / w, far: 7 };
}
/** Where that is on the ground: at an enemy or their car close to that line, if there is one. */
function aimed(p: Person): [number, number] {
  yaw = Math.atan2(points.x, -points.z);
  const riding = p.car >= 0, away = riding ? 14 : points.far;
  let at: [number, number] = [p.x + points.x * away, p.z + points.z * away], best = 0.17;
  if (isToss(p.hand) && !riding) return at;
  for (const o of [...sim.s.people.filter((q) => q.team !== p.team && q.hp > 0 && q.car < 0 && view.visible(q.id)), ...sim.s.cars.filter((c) => c.team !== p.team && c.hp > 0 && c.seats.some((id) => id >= 0))]) {
    const dx = o.x - p.x, dz = o.z - p.z, off = Math.abs(Math.atan2(dx * points.z - dz * points.x, dx * points.x + dz * points.z));
    if (off < best && hyp(dx, dz) < (riding ? 30 : 17)) { best = off; at = [o.x, o.z]; }
  }
  return at;
}
/** At the wheel the view comes round behind the car, as long as nobody aims. What flies turns to where one looks. */
function follow(dt: number): void {
  const p = me(), c = p.car >= 0 && p.seat === 0 ? sim.s.cars[p.car] : null;
  if (!c || CAR[c.kind].air || pad.right.x || pad.right.y || pad.down('fire') || pad.down('zoom') || hyp(c.vx, c.vz) < 1 || pad.left.y > 0) return;
  yaw += Math.atan2(Math.sin(c.yaw - yaw), Math.cos(c.yaw - yaw)) * Math.min(1, dt * 1.8);
}

// ---- input --------------------------------------------------------------------------------------
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
// What the player cannot give to other keys: those of the panel to choose from.
addEventListener('keydown', (e) => {
  if (!shell.playing || !deploying || io.front || e.ctrlKey || e.metaKey || e.altKey) return;
  // The first arrow goes on from what is chosen, not from the button that begins.
  if (WAYS[e.code] && listed === null && !$('deploy').contains(document.activeElement)) toChosen();
  // Not `kits.key`: the game keeps the page from scrolling on these, and that one takes it for used.
  const way = WAYS[e.code];
  if (way) { e.preventDefault(); kits.move(way); return; }
  if (e.repeat) return;
  const n = +(/^(?:Digit|Numpad)([1-6])$/.exec(e.code)?.[1] ?? 0);
  // A number is the one in the first row of the page, or the gun of the kind that is shown.
  if (n) [...$({ spawn: 'kit-spawn', job: 'kit-job', main: 'kit-main', gear: 'kit-pistol' }[page]).children].filter((b) => !(b as HTMLElement).hidden)[n - 1]?.dispatchEvent(new MouseEvent('click'));
  else if (e.code === 'KeyQ') turnBy(-1);
  else if (e.code === 'KeyE') turnBy(1);
  else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); const at = document.activeElement as HTMLElement | null; if (led && at?.closest('#deploy .mn-deck') && at.id !== 'enter') at.click(); else enter(); }
});
// On an element and not on the window: an iPhone sends no touches into a frame that listens on its window only.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === stage;
  // Escape takes the lock away without telling us about the key.
  if (locked && !now && view.look === 'eyes' && !deploying) shell.pause();
  locked = now;
});
addEventListener('mousemove', (e) => {
  mouse.inside = true;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (shell.now !== 'play' || deploying || view.look !== 'eyes') return;
  // Some browsers report one huge jump when the lock begins.
  if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
  const k = 0.00044 * chosen.sens * lens(me());
  yaw += e.movementX * k;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - e.movementY * k));
});
document.addEventListener('mouseleave', () => { mouse.inside = false; });
stage.addEventListener('mousedown', (e) => {
  if (!fights() || touch) return;
  e.preventDefault();
  stage.focus();
  sound.wake();
  if (view.look === 'eyes') lock();
});
addEventListener('contextmenu', (e) => e.preventDefault());

/** One key for getting in and out, for picking up a pack, and for work that takes a while, such as dragging somebody: where there is both, a tap does the one and holding it the other. */
let usedAt = 0;
const works = (p: Person): boolean => p.tow >= 0 || !!sim.pinNear(p) || !!sim.cars.chore(p) || !!sim.items.towable(p) || (p.kit.job === 'engineer' && (!!sim.cars.broken(p, 1.6) || !!sim.items.torn(p)));
/** A car comes before a pack, or somebody in a hurry to get in would be left with other things. */
const grabs = (p: Person): Pack | null => (sim.cars.near(p) ? null : sim.items.packNear(p));
const tap = (p: Person): void => { if (grabs(p)) once.pick = true; else once.enter = true; };
function useKey(down: boolean): void {
  if (shell.now !== 'play' || deploying) return;
  const p = me();
  if (down) { usedAt = performance.now(); if (!works(p)) { tap(p); usedAt = 0; } } else if (usedAt && performance.now() - usedAt < 260) tap(p);
}
/**
 * In a car one looks from behind it, and the gun is somewhere else: finds what the cross is on and
 * turns the gun there. The rest goes along with where one looks.
 */
function aimCar(p: Person, i: Input): void {
  const c = sim.s.cars[p.car], t = CAR[c.kind], m = sim.cars.mount(p), g = sim.ground;
  const from = m ? sim.cars.muzzle(c, p.seat) : [p.x, sim.eye(p), p.z] as [number, number, number];
  if (view.look === 'eyes') {
    const { x, y, z } = view.camera, dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
    // Not at anything between the camera and the car.
    const skip = hyp(x - c.x, z - c.z) + t.long / 2, ox = x + dx * skip, oy = y + dy * skip, oz = z + dz * skip;
    let far = ox > 0 && oz > 0 && ox < W && oz < H ? g.cast(ox, oy, oz, dx, dy, dz, 120) : 120;
    far = sim.cars.met(p.team, ox, oy, oz, dx, dy, dz, far)?.d ?? far;
    for (const o of sim.s.people) {
      if (o.team === p.team || o.hp <= 0 || o.car >= 0) continue;
      const along = (o.x - ox) * dx + (o.y + 0.6 - oy) * dy + (o.z - oz) * dz;
      if (along > 0 && along < far && hyp3(ox + dx * along - o.x, oy + dy * along - o.y - 0.6, oz + dz * along - o.z) < 0.8) far = along;
    }
    const [tx, ty, tz] = [ox + dx * far - from[0], oy + dy * far - from[1], oz + dz * far - from[2]];
    i.yaw = Math.atan2(tx, -tz);
    i.pitch = Math.atan2(ty, hyp(tx, tz)) - (m ? 0 : p.kick * 0.5);
    // A pilot steers with it: just where one looks.
    if (p.seat === 0 && t.air === 'plane') { i.yaw = yaw; i.pitch = pitch + 0.12; }
  } else if (aim) {
    // From above: at whoever is near the mouse, otherwise at the ground there.
    let ty = g.ground(aim[0], aim[1]) + 0.5, [tx, tz] = aim, near = 2.2;
    for (const o of [...sim.s.people.filter((q) => q.team !== p.team && q.hp > 0 && q.car < 0 && view.visible(q.id)).map((q) => ({ x: q.x, y: q.y + 0.6, z: q.z })), ...sim.s.cars.filter((q) => q.team !== p.team && q.hp > 0).map((q) => ({ x: q.x, y: q.y + 0.8, z: q.z }))]) {
      const d = hyp(o.x - aim[0], o.z - aim[1]);
      if (d < near) { near = d; tx = o.x; ty = o.y; tz = o.z; }
    }
    i.yaw = yaw = Math.atan2(tx - from[0], -(tz - from[2]));
    i.pitch = Math.atan2(ty - from[1], hyp(tx - from[0], tz - from[2]));
    // Height is out of reach for a mouse on a map, so a plane keeps one of its own and dives while it shoots.
    if (p.seat === 0 && t.air === 'plane') { const high = c.y - Math.max(0, g.ground(c.x, c.z)); i.pitch = c.ground ? (c.pace > 13 ? 0.3 : 0) : i.fire && high > 7 ? Math.max(-0.5, i.pitch) : high < 15 ? 0.35 : Math.max(-0.2, Math.min(0.2, (19 - high) * 0.05)); }
  }
}
/** What two thumbs do. Pushing the left one all the way runs. */
function readThumbs(p: Person, i: Input): void {
  const now = thumbs.take(), hit = (b: Button): boolean => now.has(b) && !held.has(b), eyes = view.look === 'eyes', g = GUNS[p.hand], toss = isToss(p.hand);
  if (hit('pause')) { shell.pause(); return; }
  if (hit('flip')) setLook(eyes ? 'above' : 'eyes');
  if (hit('night')) night = !night;
  if (hit('duck')) ducks = !ducks;
  for (const n of [1, 2, 3, 4, 5] as const) if (hit(`slot${n}`)) { i.slot = n; zooms = false; }
  i.jump = hit('jump');
  i.reload = now.has('reload');
  i.use = now.has('use');
  i.item = now.has('item');
  if (hit('use')) useKey(true); else if (held.has('use') && !now.has('use')) useKey(false);
  const riding = p.car >= 0;
  if (riding) { i.up = +now.has('jump') - +now.has('duck'); ducks = false; }
  if (hit('zoom')) { if (g.zoom) zooms = !zooms; else i.zoom = true; }
  if (g.zoom && zooms) i.zoom = true;
  if (riding && now.has('zoom')) i.zoom = true;
  i.fire = now.has('fire');
  held = now;

  const s = thumbs.pulled, far = s ? Math.min(1, hyp(s.dx, s.dy) / REACH) : 0;
  if (s && far > 0.18) {
    const right = s.dx / REACH, ahead = -s.dy / REACH, [a, b] = eyes ? [Math.sin(yaw), Math.cos(yaw)] : [0, 1];
    i.mx = a * ahead + b * right;
    i.mz = -b * ahead + a * right;
    if (eyes && riding) i.drive = { go: ahead, turn: right };
    i.run = far > 0.94 && !i.fire && !i.zoom && (!eyes || ahead > 0.7);
    if (i.run) ducks = false;
  }
  i.duck = ducks;
  if (eyes) {
    i.pitch = pitch;
    if (riding) { i.yaw = yaw; aimCar(p, i); if (chosen.auto && p.seat > 0 && onCar(p, i)) i.fire = true; return; }
    if (chosen.auto && !toss && !i.run && onTarget(p)) i.fire = i.fire || !!g.auto || sim.s.tick % 8 < 4;
  } else {
    // The right thumb points and shoots. What is thrown leaves when it lets go, as far as it was pulled.
    const r = thumbs.aimed, pull = r ? Math.min(1, hyp(r.dx, r.dy) / REACH) : 0;
    let away = 7;
    if (r && pull > 0.25) {
      yaw = Math.atan2(r.dx, -r.dy);
      if (toss) { away = 2 + pull * 11; aiming = [yaw, away]; } else { yaw = toFoe(p, yaw); i.fire = pull > 0.6 && (!!g.auto || sim.s.tick % 8 < 4); }
      i.run = false;
    } else if (toss && aiming && !r) { [yaw, away] = aiming; aiming = null; i.fire = true; } else { aiming = null; if (far > 0.18 && !i.fire) yaw = Math.atan2(i.mx, -i.mz); }
    aim = [p.x + Math.sin(yaw) * away, p.z - Math.cos(yaw) * away];
    if (riding) { aim = [p.x + Math.sin(yaw) * 14, p.z - Math.cos(yaw) * 14]; const want = yaw; i.fire = !!r && pull > 0.6; aimCar(p, i); yaw = want; return; }
    i.pitch = toss ? throwAt(away, true, sim.eye(p)) : tiltTo(p, aim) - p.kick * 0.6;
  }
  i.yaw = yaw;
}
/** Enemies in plain sight, with where they are from the player's eyes: how far, and how far to the side and up. */
function* inSight(p: Person): Generator<{ far: number; side: number; up: number; high: number }> {
  const y = sim.eye(p);
  for (const o of sim.s.people) {
    if (o.team === p.team || o.hp <= 0 || !sim.cars.bare(o)) continue;
    const dx = o.x - p.x, dz = o.z - p.z, far = hyp(dx, dz) || 1e-3, turn = Math.atan2(dx, -dz) - yaw, side = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (far > 45 || Math.abs(side) > 0.3) continue;
    const mid = o.y + (o.duck ? 0.45 : 0.65), low = sim.ground.clear(p.x, y, p.z, o.x, mid, o.z), at = low ? mid : o.y + (o.duck ? 0.75 : 1.05);
    if ((!low && !sim.ground.clear(p.x, y, p.z, o.x, at, o.z)) || sim.smoked(p.x, p.z, o.x, o.z, y, o.y)) continue;
    yield { far, side, up: Math.atan2(at - y, far) - pitch, high: (low ? BODY.top : 0.4) / 2 / far };
  }
}
/** Whether the cross has been on an enemy for a moment. A finger that looks around cannot also shoot in time. */
function onTarget(p: Person): boolean {
  const g = GUNS[p.hand], most = p.hand === 'hammer' ? 1.4 : Math.min(45, g.far * 2.2);
  let on = false;
  if (!g.blind || p.zoom) for (const o of inSight(p)) if (o.far < most && Math.abs(o.side) < Math.atan(BODY.wide / o.far) && Math.abs(o.up) < o.high) { on = true; break; }
  onIt = on ? onIt + DT : 0;
  return onIt > 0.1;
}
/** The same for a gunner: whether what the gun points at is an enemy. */
function onCar(p: Person, i: Input): boolean {
  const m = sim.cars.mount(p), c = sim.s.cars[p.car], [x, y, z] = m ? sim.cars.muzzle(c, p.seat) : [p.x, sim.eye(p), p.z], a = m ? m.yaw : i.yaw, b = m ? m.pitch : i.pitch, dx = Math.sin(a) * Math.cos(b), dy = Math.sin(b), dz = -Math.cos(a) * Math.cos(b), far = Math.min(55, sim.ground.cast(x, y, z, dx, dy, dz, 55));
  if (sim.cars.met(p.team, x, y, z, dx, dy, dz, far)) return true;
  return sim.s.people.some((o) => { if (o.team === p.team || o.hp <= 0 || !sim.cars.bare(o)) return false; const k = (o.x - x) * dx + (o.y + 0.6 - y) * dy + (o.z - z) * dz; return k > 0 && k < far && hyp3(x + dx * k - o.x, (y + dy * k - o.y - 0.6) * 0.6, z + dz * k - o.z) < 0.5; });
}
/** From above: the direction of an enemy close to where the thumb points, or that one itself. */
function toFoe(p: Person, to: number): number {
  let best = 0.22, dir = to;
  for (const o of sim.s.people) {
    if (o.team === p.team || o.hp <= 0 || !view.visible(o.id) || hyp(o.x - p.x, o.z - p.z) > 17) continue;
    const at = Math.atan2(o.x - p.x, -(o.z - p.z)), off = Math.abs(Math.atan2(Math.sin(at - to), Math.cos(at - to)));
    if (off < best) { best = off; dir = at; }
  }
  return dir;
}
/** Turns the view with the right thumb or stick, once for each picture. Close to an enemy it turns slower and is drawn along a little. */
function turnView(dt: number): void {
  const p = me(), stick = pad.active, { x, y } = pad.right, d = hyp(x, y);
  // Of a finger it is the way it went, of a stick how fast to turn: small pushes turn slowly.
  const [dx, dy] = stick ? [x * d ** 0.7 * dt * 700, y * d ** 0.7 * dt * 420] : thumbs.turned();
  if (view.look !== 'eyes' || p.hp <= 0) return;
  const aims = stick ? d > 0 : !!thumbs.aimed;
  let k = 0.00115 * chosen.sens * lens(p);
  if (aims || (stick ? pad.left.x || pad.left.y : thumbs.pulled)) for (const o of inSight(p)) {
    const near = 0.035 + 0.5 / o.far;
    if (Math.abs(o.side) > near || Math.abs(o.up) > near) continue;
    if (aims) k *= stick ? 0.45 : 0.6;
    const most = 0.45 * dt * (p.zoom ? 0.5 : 1);
    yaw += Math.max(-most, Math.min(most, o.side * 5 * dt));
    pitch += Math.max(-most, Math.min(most, o.up * 5 * dt));
    break;
  }
  yaw += dx * k;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * k));
}

/** Whether somebody has looked at the keys since the last step: what was tapped waits for that. */
let asked = false;
/** Turns keys and mouse into what the player's person does. */
function input(): Input {
  const p = me(), i = idle(yaw), down = (act: Parameters<typeof controls.down>[0]): number => +controls.down(act);
  asked = true;
  if (p.hp <= 0) { if (backTo !== null) { i.back = { at: backTo, kit: kit() }; backTo = null; } once = {}; return i; }
  if (touch) { readThumbs(p, i); Object.assign(i, once); once = {}; return i; }
  const stick = pad.active, ahead = stick ? -pad.left.y : down('up') - down('down'), right = stick ? pad.left.x : down('right') - down('left');
  i.fire = !!down('fire');
  i.zoom = !!down('zoom');
  if (i.fire || i.zoom || hyp(ahead, right) < 0.6 || (view.look === 'eyes' && ahead < 0.3)) runs = false;
  i.run = stick ? runs : !!down('run');
  if (view.look === 'eyes') {
    i.mx = Math.sin(yaw) * ahead + Math.cos(yaw) * right;
    i.mz = -Math.cos(yaw) * ahead + Math.sin(yaw) * right;
    i.pitch = pitch;
  } else {
    i.mx = right;
    i.mz = -ahead;
    if (aim) {
      yaw = Math.atan2(aim[0] - p.x, -(aim[1] - p.z));
      i.pitch = isToss(p.hand) ? throwAt(hyp(aim[0] - p.x, aim[1] - p.z), !i.zoom, sim.eye(p)) : tiltTo(p, aim) - p.kick * 0.6;
    }
    // From above one runs where the keys say and not where the mouse points, unless that is about the same.
    if (i.run && (right || ahead) && !i.fire) yaw = Math.atan2(right, ahead);
    i.yaw = yaw;
  }
  i.use = !!down('use');
  i.item = !!down('item');
  i.reload = !!down('reload');
  i.duck = !!down('duck');
  i.jump = controls.hit('jump');
  if (p.car >= 0) {
    if (view.look === 'eyes') i.drive = { go: ahead, turn: right };
    i.up = down('jump') - +i.duck;
    aimCar(p, i);
  }
  Object.assign(i, once);
  once = {};
  if (p.car >= 0) i.jump = false;
  return i;
}
/** From above the mouse gives a direction only. Up and down is found for the player: at the body of
 * whoever stands in that direction, otherwise level across the ground. */
function tiltTo(p: Person, at: [number, number]): number {
  const y = sim.eye(p), dir = [Math.sin(yaw), -Math.cos(yaw)];
  let best = 0.35, tilt = Math.atan2(sim.ground.ground(at[0], at[1]) + 0.75 - y, Math.max(2.5, hyp(at[0] - p.x, at[1] - p.z)));
  for (const o of sim.s.people) {
    if (o.team === p.team || o.hp <= 0 || !view.visible(o.id)) continue;
    const dx = o.x - p.x, dz = o.z - p.z, far = hyp(dx, dz), off = Math.abs(dx * dir[1] - dz * dir[0]) / Math.max(1, far * 0.35);
    if (far > 34 || dx * dir[0] + dz * dir[1] < 0 || off > best) continue;
    best = off;
    tilt = Math.atan2(o.y + (o.duck ? 0.5 : sim.ground.clear(p.x, y, p.z, o.x, o.y + 0.6, o.z) ? 0.7 : 1.05) - y, far);
  }
  // Cars of the others are larger and may be up in the air.
  if (best === 0.35) for (const c of sim.s.cars) {
    const dx = c.x - p.x, dz = c.z - p.z, far = hyp(dx, dz);
    if (c.team === p.team || c.hp <= 0 || far > 34 || dx * dir[0] + dz * dir[1] < 0 || Math.abs(dx * dir[1] - dz * dir[0]) > 1.8) continue;
    tilt = Math.atan2(c.y + 0.8 - y, far);
  }
  return tilt;
}

// ---- what is on the screen besides the scene ---------------------------------------------------
let hurtT = 0, hitT = 0, fromT = 0, fromAt = 0, deadT = 0, why = '', planT = 0, radarT = 0, beltKey = '';
const banner = new Notice<{ big: string; small: string }>((n) => { if (n) { text('big', n.big); text('small', n.small); } });
function say(big: string, small: string, secs: number): void { banner.say({ big, small }, secs); }

function hear(e: Event): void {
  const ear = me();
  const at = (what: string, x: number, z: number, loud: number, far: number, tune = 1): void => {
    const dx = x - ear.x, dz = z - ear.z, d = hyp(dx, dz);
    if (d > far) return;
    // From above, left and right are those of the map.
    const turn = view.look === 'eyes' ? yaw : 0, side = d < 0.5 ? 0 : (dx * Math.cos(turn) + dz * Math.sin(turn)) / d;
    sound.play(what, loud * (1 - d / far) ** 1.8, side * 0.85, d > 1 && !sim.ground.clear(ear.x, sim.eye(ear) + 0.3, ear.z, x, sim.ground.ground(x, z) + 1.3, z, true), tune);
  };
  const by = 'id' in e && !(e.t === 'marked' && e.car) ? sim.s.people[e.id] : null, own = by?.id === ME;
  switch (e.t) {
    case 'shot': { const g = GUNS[e.gun], hush = g.mag > 0 && by!.car < 0 && sim.quiet(by!); at(hush ? 'hush' : g.noise, e.x, e.z, own ? 1 : 0.75, hush || !g.mag ? 9 : 34, g.tone); break; }
    case 'step': at('step', by!.x, by!.z, own ? 0.35 : hue(by!.team) ? 1 : 0.4, 10); break;
    case 'jump': case 'reload': case 'take': at(e.t, by!.x, by!.z, own ? 1 : 0.6, 8); break;
    case 'lift': at('unplug', by!.x, by!.z, 1, 8); break;
    case 'load': at('load', by!.x, by!.z, 1, 14); break;
    case 'switch': case 'dry': if (own) sound.play(e.t); break;
    case 'white': case 'smoke': at(e.t, e.x, e.z, 0.9, 24); break;
    case 'bounce': at('bounce', e.x, e.z, 0.8, 11); break;
    case 'boom': at(e.r > 4 ? 'blast' : 'boom', e.x, e.z, 1, 30 + e.r * 7); break;
    case 'break': at(e.what === 'house' ? 'crumble' : 'crack', e.x, e.z, e.what === 'house' ? 1 : 0.6, e.what === 'house' ? 60 : 22); break;
    case 'burst': { at('blast', e.x, e.z, 1, 70); const { kind } = sim.s.cars[e.car]; if (kind === 'station' || kind === 'base') sound.play('relayOff', 0.8); break; }
    case 'deployed': sound.play(hue(sim.s.cars[e.car].team) ? 'set' : 'relay', 0.8); break;
    case 'loaded': case 'unloaded': at('crate', by!.x, by!.z, own ? 1 : 0.6, 12); break;
    case 'enter': case 'leave': at('door', by!.x, by!.z, own ? 1 : 0.5, 9); break;
    case 'boost': at('boost', by!.x, by!.z, own ? 0.8 : 0.4, 8); break;
    case 'charge': at('charge', by!.x, by!.z, own ? 0.8 : 0.5, 10); break;
    case 'up': at('shock', by!.x, by!.z, own || e.by === ME ? 1 : 0.6, 14); break;
    case 'pick': at('take', by!.x, by!.z, own ? 1 : 0.6, 9); if (own) sound.play('got', 0.6); break;
    case 'tow': at('silk', by!.x, by!.z, own ? 0.6 : 0.3, 8); break;
    case 'box': case 'built': at('crate', by!.x, by!.z, own ? 0.9 : 0.6, 12); break;
    case 'got': if (own) sound.play('got', 0.6); break;
    case 'chute': case 'cut': at('silk', by!.x, by!.z, own ? 0.9 : 0.5, 12); break;
    case 'cannot': if (own) sound.play('no', 0.7); break;
    case 'marked': if (e.by === ME || (!e.car && e.id === ME) || (e.car && e.id === ear.car)) sound.play(e.by === ME ? 'spot' : 'known'); break;
    case 'mend': at('mend', by!.x, by!.z, own ? 0.7 : 0.4, 9); break;
    case 'scratch': if (e.by === ME) sound.play('ping', 0.8); break;
    case 'dent': if (e.by === ME) sound.play('clank', 0.7); else if (me().car === e.car) sound.play('clank', 1); break;
    case 'hit': if (own) sound.play('hurt'); else if (e.by === ME) sound.play(e.head ? 'head' : 'hit'); break;
    case 'kill': at('fall', by!.x, by!.z, 0.8, 14); if (e.by === ME) sound.play('kill'); break;
    case 'back': if (own) sound.play('live'); break;
    case 'taken': sound.play(hue(e.team) ? 'set' : 'buy', 0.8); break;
    case 'over': sound.play(hue(e.team) ? 'lose' : 'win'); break;
  }
}

/** Names of the classes that colour one's own team and the other. */
const TEAM = ['us', 'them'] as const;
function notice(e: Event): void {
  hear(e);
  if (e.t === 'hit') {
    if (e.id === ME) {
      hurtT = 0.5;
      if (e.by >= 0) { const o = sim.s.people[e.by], p = me(); fromT = 1; fromAt = Math.atan2(o.x - p.x, -(o.z - p.z)); }
    } else if (e.by === ME) hitT = 0.12;
  } else if (e.t === 'dent') { if (e.by === ME) hitT = 0.12; if (me().car === e.car && e.by >= 0) { hurtT = 0.25; const o = sim.s.people[e.by], p = me(); fromT = 1; fromAt = Math.atan2(o.x - p.x, -(o.z - p.z)); }
  } else if (e.t === 'shot') { const p = sim.s.people[e.id]; if (hue(p.team) && GUNS[e.gun].mag && (p.car >= 0 || (!sim.quiet(p) && p.kit.job !== 'sniper'))) spotted.set(p.id, 1.2); }
  else if (e.t === 'deployed') { const team = hue(sim.s.cars[e.car].team); say(T.up1[team], team ? '' : T.up1[2], 3); }
  else if (e.t === 'loaded' || e.t === 'unloaded') { if (e.id === ME) say(e.t === 'loaded' ? T.loaded : T.unloaded(Math.round(e.n)), '', 1.6); }
  else if (e.t === 'burst' && (sim.s.cars[e.car].kind === 'base' || sim.s.cars[e.car].kind === 'station')) { const { kind } = sim.s.cars[e.car], team = hue(sim.s.cars[e.car].team); say(T.down1[kind as 'base' | 'station'][team], team || kind === 'base' ? T.noStation : T.blind, 3.5); }
  else if (e.t === 'burst') { if (e.by === ME && hue(sim.s.cars[e.car].team)) say(T.broke(T.cars[sim.s.cars[e.car].kind]), '', 1.6); }
  else if (e.t === 'enter' && e.id === ME) { yaw = sim.s.cars[e.car].yaw; pitch = -0.08; say(T.cars[sim.s.cars[e.car].kind], touch ? '' : pad.active ? pad.fill(T.carPad[CAR[sim.s.cars[e.car].kind].air ?? 'wheels']) : controls.fill(T.carHow[CAR[sim.s.cars[e.car].kind].air ?? 'wheels']), 4); }
  else if (e.t === 'leave' && e.id === ME) { ducks = zooms = false; if (me().chute) notice({ t: 'chute', id: ME }); }
  else if (e.t === 'kill') fell(e);
  else if (e.t === 'scratch') { if (e.by === ME) bounced(e); }
  else if (e.t === 'score') { if (e.id === ME) gain(e); }
  else if (e.t === 'taken') say(hue(e.team) ? T.theyTook(NAMES[e.at]) : T.weTook(NAMES[e.at]), '', 2);
  else if (e.t === 'chute' && e.id === ME) say(T.chute, T.chuteOff(touch ? T.jump : cap('jump')), 2);
  else if (e.t === 'marked') { if (e.car ? me().car === e.id : e.id === ME) say(T.found, '', 1.8); }
  else if (e.t === 'cannot' && e.id === ME) { if (me().kit.job === 'engineer' && me().item > 0) say('', T.noRoom, 0.8); }
  else if (e.t === 'up') {
    if (e.id === ME) { if (deploying || deadT > 0) comeIn(); say(T.upBy(name(sim.s.people[e.by])), '', 2); }
    else if (e.by === ME) say(T.helped(name(sim.s.people[e.id])), '', 1.6);
  } else if (e.t === 'pick') { if (e.id === ME) { const { kit } = me(); ducks = zooms = false; beltKey = ''; say(T.picked(T.jobs[kit.job][0], wordsOf(kit.main)[0]), '', 1.8); }
  } else if (e.t === 'lost' && e.team === us()) say(T.gone(NAMES[e.at]), '', 2);
  else if (e.t === 'back' && e.id === ME) {
    comeIn();
    yaw = me().yaw;
    pitch = 0;
    night = false;
    stage.focus();
    if (!me().deaths) say(T.go, touch ? (view.look === 'eyes' ? T.goEyes : T.goAbove) : T.goHow, 3.5);
    else if (touch && me().deaths === 1) say('', T.ranks, 3.5);
  }
}
/** Away with the panel, whether one came back or was helped up. */
function comeIn(): void {
  const was = deploying;
  deploying = false;
  letGo();
  body.classList.remove('choosing');
  $('deploy').hidden = true;
  if (was && view.look === 'eyes') lock();
}
/** Only what concerns the player or happens close by, or the list would never stand still. */
/**
 * What the player just got points for, small and right under the cross: a mark for each one brought down, a skull
 * for each shot to the head, a plus for each one that a team-mate finished, side by side as long as one follows the other, and below them what it gave.
 */
const got = { marks: [] as ('down' | 'skull' | 'assist')[], sum: 0, line: '', t: 0 };
function gain(e: Event & { t: 'score' }): void {
  if (got.t <= 0) { got.marks = []; got.sum = 0; }
  if (e.why === 'kill') got.marks.push('down');
  if (e.why === 'assist' || e.why === 'spot') got.marks.push('assist');
  if (e.why === 'head' && got.marks.length) got.marks[got.marks.length - 1] = 'skull';
  got.sum += e.n;
  got.line = e.why === 'kill' ? name(sim.s.people[e.who]) : e.why === 'head' ? `${T.gains.head} ${name(sim.s.people[e.who])}` : T.gains[e.why] + (e.who >= 0 ? ` ${name(sim.s.people[e.who])}` : '');
  got.t = 2.2;
  $('gain').replaceChildren(...got.marks.slice(-6).map(icon));
  text('gained', `${got.line}  +${got.sum}`);
  pop();
}
/** Why a shot at a car does nothing, in the same place, unless there is something better to read. */
function bounced(e: Event & { t: 'scratch' }): void {
  hitT = 0;
  if (got.t > 0 && got.sum) return;
  got.sum = 0;
  got.marks = [];
  $('gain').replaceChildren();
  text('gained', T.bounce[CAR[sim.s.cars[e.car].kind].air ? 'air' : 'steel']);
  got.t = 1.4;
}
function pop(): void {
  $('gains').classList.remove('new');
  void $('gains').offsetWidth;
  $('gains').classList.add('new');
}
function fell(e: Event & { t: 'kill' }): void {
  const o = sim.s.people[e.id], by = e.by >= 0 ? sim.s.people[e.by] : null, p = me();
  if (e.id === ME) {
    deadT = 1.4;
    why = !by ? (e.gun === 'fall' ? T.fell : e.gun === 'rubble' ? T.buried : T.tooLong) : by === o ? T.own : T.by(name(by), wordsOf(e.gun as Arm)[0], Math.round(hyp(by.x - o.x, by.z - o.z)));
  }
  if (e.id !== ME && e.by !== ME && hyp(o.x - p.x, o.z - p.z) > 26 && (o.squad !== p.squad || o.team !== p.team)) return;
  const li = document.createElement('li'), who = (q: Person): HTMLElement => { const s = document.createElement('span'); s.textContent = name(q); s.className = TEAM[hue(q.team)]; return s; };
  if (by && by !== o) li.append(who(by));
  if (e.gun !== 'alien') li.append(icon(e.gun));
  if (e.head) { const h = document.createElement('em'); h.textContent = T.head; li.append(h); }
  li.append(who(o));
  if (e.by === ME || e.id === ME) li.className = 'me';
  $('feed').append(li);
  if ($('feed').children.length > 6) $('feed').firstElementChild!.remove();
  setTimeout(() => li.remove(), 5000);
}

const tabs = NAMES.map((n) => { const s = document.createElement('span'), i = document.createElement('i'); s.append(n, i); $('tabs').append(s); return { s, i }; });
function hud(dt: number): void {
  const { s } = sim, p = me(), up = p.hp > 0, eyes = view.look === 'eyes';
  for (const [id, t] of [['ours', 0], ['theirs', 1]] as const) {
    const e = $(id), b = e.querySelector('b')!, left = s.traffic[t ? them() : us()], v = String(Math.ceil(left));
    if (b.textContent !== v) { b.textContent = v; e.querySelector<HTMLElement>('i span')!.style.width = `${(left / sim.full) * 100}%`; }
  }
  s.posts.forEach((q, n) => {
    const { s: el, i } = tabs[n], t = q.team === null ? '-' : String(hue(q.team));
    if (el.dataset.t !== t) el.dataset.t = t;
    i.style.width = Math.abs(q.own) < 0.99 ? `${Math.abs(q.own) * 100}%` : '0';
    el.classList.toggle('hot', q.team === us() && q.here[them()] > 0);
  });
  got.t -= dt;
  $('gains').hidden = got.t <= 0 || !up;
  $('gains').style.opacity = String(Math.min(1, got.t * 2.5));
  hitT -= dt; banner.step(dt); hurtT -= dt; fromT -= dt * 0.8;
  $('mid').style.opacity = String(Math.min(1, banner.left * 2));
  $('hurt').style.opacity = String(Math.max(0, hurtT * 1.4) + (up && p.hp < 25 ? 0.25 : 0));
  $('alive').hidden = !up;
  const tab = controls.down('score') || (touch && held.has('score'));
  body.classList.toggle('ranks', tab && !deploying);
  $('score').hidden = !tab || deploying;
  if (!$('score').hidden && s.tick % 15 === 0 || (tab && !$('score').innerHTML)) $('score').innerHTML = table(12);
  if (!tab) $('score').innerHTML = '';
  // A page that does not answer: white, then slowly back.
  $('white').style.opacity = String(up ? Math.min(1, p.white / 1.6) : 0);
  $('stuck').style.opacity = p.white > 1 ? '1' : '0';
  view.night = night && up;
  $('night').hidden = !view.night;
  // In the middle of a cloud one sees little more than grey.
  const mist = view.night || !eyes || !up ? 0 : Math.max(0, ...s.clouds.map((c) => (sim.wide(c) - hyp(c.x - p.x, c.z - p.z) - Math.max(0, p.y - c.y - 1) * 2) * 1.6));
  $('mist').style.opacity = String(Math.min(0.93, mist));
  $('scope').hidden = !(eyes && (p.glass || (p.zoom && GUNS[p.hand].blind)) && up && !sim.cars.mount(p));

  body.classList.toggle('fighting', up);
  if (!up) {
    if (!deploying && shell.now === 'play' && (deadT -= dt) <= 0) openDeploy(why);
    if (deploying) deployHud(dt);
    return;
  }
  text('hp', String(p.hp));
  text('armor', p.gear === 'helmet' && p.armor > 0 ? `${p.armor}${T.helmet}` : String(p.armor));
  belt(p);
  carHud(p);
  motors(p, dt);
  // The cross opens as far as the next shot may stray.
  const cross = $('cross'), g = GUNS[p.hand];
  cross.hidden = !eyes || p.glass || (p.zoom && !!g.blind) || p.white > 1 || p.run || (p.car >= 0 && !sim.cars.bare(p) && !sim.cars.mount(p));
  if (!cross.hidden) {
    const gap = 4 + (Math.tan(sim.cars.mount(p) ? 0.012 : sim.error(p)) / Math.tan((70 / 2) * (Math.PI / 180))) * (innerHeight / 2), [l, r, u, d] = cross.children as unknown as HTMLElement[];
    l.style.left = `${-gap - 10}px`; r.style.left = `${gap}px`; u.style.top = `${-gap - 10}px`; d.style.top = `${gap}px`;
    cross.classList.toggle('hit', hitT > 0);
  }
  $('from').style.opacity = String(Math.max(0, fromT));
  $('from').style.transform = `rotate(${fromAt - (eyes ? yaw : 0)}rad)`;
  const chore = sim.pinNear(p) ? null : sim.cars.chore(p);
  const full = p.build > 0 ? p.build / ITEM[p.kit.job === 'medic' ? 'shock' : 'cover'].secs : p.eyeT > 0 && p.eyed !== -1 && (p.glass || p.eyeT > 0.2) ? p.eyeT / (p.glass ? ITEM.glass.secs : ITEM.glass.scope) : p.work > 0 ? p.work / (chore ? HAUL.secs : TOOL.secs) : p.load > 0 ? p.load : g.reload && p.reload > 0 ? 1 - p.reload / g.reload : 0, bar = $('work');
  bar.hidden = full <= 0;
  if (full > 0) (bar.firstElementChild as HTMLElement).style.width = `${Math.min(100, full * 100)}%`;
  const near = sim.cars.near(p), who = p.tow >= 0 ? null : sim.items.towable(p), pack = p.tow >= 0 ? null : grabs(p), hold = p.tow < 0 && p.work <= 0 && works(p) ? (sim.pinNear(p) ? T.pin : chore ? T.chores[chore.what][0] : who ? T.drag(name(who)) : T.mend) : '', key = touch ? '' : '[E]  ';
  const fallen = p.kit.job === 'medic' && p.car < 0 && p.item > 0 && p.cool <= 0 ? sim.items.fallen(p) : null;
  const tip = inside(HOME[them()], p.x, p.z) && p.y < 9 ? T.leave : p.tow >= 0 ? T.towing : fallen ? p.build > 0 ? T.helping(name(fallen)) : touch ? T.hold(T.items.shock[2]) : T.canHelp(name(fallen)) : pack ? key + T.packOf(T.jobs[pack.kit.job][0], wordsOf(pack.kit.main)[0]) + (hold ? `   ${touch ? T.hold(who ? T.tow : T.fix) : hold}` : '') : hold && !touch ? hold + (near ? `   ${key}${T.getIn(T.cars[near.kind])}` : '') : near ? key + T.getIn(T.cars[near.kind]) : hold ? T.hold(sim.pinNear(p) ? T.use : chore ? T.chores[chore.what][1] : who ? T.tow : T.fix) : hauls(p);
  $('tip').hidden = !tip;
  text('tip', told(tip));

  if (touch) buttons(p);
  const n = sim.flagAt(p), take = $('take');
  take.hidden = n < 0;
  if (n >= 0) {
    const q = s.posts[n], a = q.here[us()], b = q.here[them()], own = us() ? -q.own : q.own, more = a - b;
    const word = more > 0 ? (own >= 1 ? T.holding : own < 0 ? T.lowering : T.taking) : more < 0 ? (own <= -1 ? T.theyHold : T.theyTake) : own >= 1 && !b ? T.holding : T.even;
    const label = T.post(NAMES[n], word, a, b), line = take.firstElementChild as HTMLElement, fill = take.querySelector<HTMLElement>('i span')!;
    if (line.textContent !== label) line.textContent = label;
    const w = Math.abs(own) * 50;
    Object.assign(fill.style, { width: `${w}%`, left: `${own < 0 ? 50 - w : 50}%`, background: TEAM_COLOR[own < 0 ? 1 : 0] });
  }
  if ((radarT -= dt) <= 0) { radarT = 0.066; spy(); radar($<HTMLCanvasElement>('radar')); }
}
/** What to do next with the base or a truck, and what the station next to one has left. */
function hauls(p: Person): string {
  const c = p.car >= 0 ? sim.s.cars[p.car] : null, to = sim.cars.station(us());
  if (!c) return to && sim.cars.gap(to, p.x, p.z) < HAUL.r ? T.store(Math.round(to.load), HAUL.most) : '';
  if (c.kind === 'truck' && c.seats[0] < 0) return T.truckWho;
  if (p.seat || hyp(c.vx, c.vz) > 5) return '';
  if (c.kind === 'base') return sim.cars.site(c) < 0 ? T.baseHow : T.baseWho;
  if (c.kind !== 'truck') return '';
  if (c.load < 1) return inside(HOME[us()], c.x, c.z) ? T.truckWho : T.truckFill;
  return !to ? T.truckNone : sim.cars.gap(to, c.x, c.z) < HAUL.r ? (p.kit.job === 'support' ? T.store(Math.round(to.load), HAUL.most) : T.truckWho) : T.truckGo(Math.round(c.load));
}
/** Shows on the buttons what they do right now. */
const pads = Object.fromEntries([...document.querySelectorAll<HTMLElement>('#pad [data-b]')].map((b) => [b.dataset.b!, b]));
let padKey = '';
function buttons(p: Person): void {
  const g = GUNS[p.hand], what = ITEMS[p.kit.job], car = p.car >= 0 ? sim.s.cars[p.car] : null, near = sim.cars.near(p), pack = p.tow >= 0 ? null : grabs(p), pull = p.tow >= 0 || !!sim.items.towable(p), can = !!car || !!near || !!pack || works(p), key = `${p.item}/${Math.ceil(p.cool)}/${p.rush > 0}/${what === 'shock' && !!sim.items.fallen(p)}${p.car}${p.seat}${near?.id}${car?.seats}${works(p)}${pack?.id}/${pull}${sim.cars.chore(p)?.what}${p.kit.job}${p.hand}${p.kit.main}${p.kit.pistol}${p.kit.toss}${p.bag}${ducks}${zooms}${night}${p.gear}${can}`;
  if (key === padKey) return;
  padKey = key;
  pads.item.hidden = !!car;
  pads.item.replaceChildren(icon(what), T.items[what][2], ...(p.cool > 0 ? [` ${Math.ceil(p.cool)}`] : what === 'glass' ? [] : [` ×${p.item}`]));
  pads.item.classList.toggle('none', what !== 'glass' && (!p.item || p.cool > 0));
  pads.item.classList.toggle('stay', p.rush > 0 || !!sim.items.fallen(p) && what === 'shock' && p.item > 0 && p.cool <= 0);
  const slots: (Arm | null)[] = [p.kit.main, p.kit.pistol, 'hammer', p.kit.toss, p.kit.job === 'engineer' ? 'rocket' : null];
  for (let n = 0; n < 5; n++) {
    const b = pads[`slot${n + 1}`], w = slots[n], seat = car ? CAR[car.kind].seats[n] : null;
    // In a car these are its seats.
    b.hidden = car ? !seat : !w;
    if (car && seat) { b.replaceChildren(...(seat.guns ? [icon(seat.guns[0])] : []), seat.guns ? '' : n ? T.seat : T.wheel); b.classList.toggle('in', p.seat === n); b.classList.toggle('none', car.seats[n] >= 0 && p.seat !== n); }
    else if (w) { b.replaceChildren(icon(w), n === 3 ? `×${p.bag}` : ''); b.classList.toggle('in', p.hand === w); b.classList.toggle('none', n === 3 && !p.bag); }
  }
  const heli = car?.kind === 'heli' && p.seat === 0, second = car && CAR[car.kind].seats[p.seat].guns?.[1], own = !!car && !sim.cars.mount(p) && sim.cars.bare(p);
  pads.jump.hidden = pads.duck.hidden = !!car && !heli;
  pads.jump.textContent = heli ? T.up : T.jump;
  pads.duck.textContent = heli ? T.down : T.duck;
  pads.use.textContent = car ? T.out : near ? T.in : pack ? T.grab : sim.pinNear(p) ? T.use : pull ? T.tow : T.fix;
  const chore = sim.pinNear(p) ? null : sim.cars.chore(p);
  if (chore) pads.use.textContent = T.chores[chore.what][1];
  pads.use.classList.toggle('both', (!!near || !!car || !!pack) && works(p));
  pads.zoom.hidden = !g.zoom && !g.alt && !(isToss(p.hand) && p.hand !== 'pinMine' && view.look === 'eyes');
  if (car && !own) pads.zoom.hidden = !second;
  pads.zoom.textContent = g.zoom ? T.zoom : g.alt === 'quiet' ? T.quiet : g.alt ? T.burst : T.lob;
  if (second) pads.zoom.textContent = second === 'bomb' ? T.drop : T.small;
  pads.reload.hidden = !g.mag || (!!car && !own && !sim.cars.mount(p));
  pads.use.hidden = !can;
  pads.night.hidden = p.gear !== 'night' || !!car;
  for (const [b, on] of [['duck', ducks], ['zoom', zooms && !!g.zoom], ['night', night]] as const) pads[b].classList.toggle('stay', on);
}
/** What a car is like, who sits where, and what its gun has left. */
let carKey = '';
/** Engines near the player, each a short piece again and again. */
let motorT = 0;
function motors(p: Person, dt: number): void {
  if ((motorT -= dt) > 0) return;
  motorT = 0.13;
  const near = sim.s.cars.filter((c) => c.hp > 0 && c.seats[0] >= 0).map((c) => ({ c, d: c.id === p.car ? 0 : hyp3(c.x - p.x, c.y - p.y, c.z - p.z) })).filter((o) => o.d < 40).sort((a, b) => a.d - b.d).slice(0, 3);
  for (const { c, d } of near) {
    const fast = hyp(c.vx, c.vz) / CAR[c.kind].top, at = Math.atan2(c.x - p.x, -(c.z - p.z)) - yaw;
    sound.play(c.kind, (d ? 0.7 : 0.4) * (1 - d / 40) ** 1.8, d > 2 ? Math.sin(at) * 0.8 : 0, false, 0.8 + fast * 0.8);
  }
}
function carHud(p: Person): void {
  const box = $('car'), c = p.car >= 0 ? sim.s.cars[p.car] : null, bore = $('bore');
  box.hidden = !c;
  body.classList.toggle('driving', !!c);
  bore.hidden = true;
  if (!c) return;
  const t = CAR[c.kind], m = sim.cars.mount(p), full = c.hp / t.hp;
  // Where the barrel really points, as long as it lags behind.
  if (m && view.look === 'eyes' && t.seats[p.seat].gun!.turn < 6) {
    const [x, y, z] = sim.cars.muzzle(c, p.seat), k = 30, at = view.stage.spot(x + Math.sin(m.yaw) * Math.cos(m.pitch) * k, y + Math.sin(m.pitch) * k, z - Math.cos(m.yaw) * Math.cos(m.pitch) * k);
    if (at) { bore.hidden = false; bore.style.transform = `translate(${at[0]}px,${at[1]}px)`; }
  }
  const key = `${c.id}/${p.seat}/${c.seats}`;
  if (key !== carKey) {
    carKey = key;
    text('car-name', T.cars[c.kind]);
    $('seats').replaceChildren(...t.seats.map((q, n) => { const d = document.createElement('div'); d.className = c.seats[n] === ME ? 'in' : c.seats[n] >= 0 ? 'full' : ''; d.append(`${n + 1} `, ...(q.guns ? [icon(q.guns[0])] : []), q.guns ? '' : n ? T.seat : T.wheel); return d; }));
  }
  ($('car-hp') as HTMLElement).style.width = `${full * 100}%`;
  ($('car-hp') as HTMLElement).style.background = full < 0.3 ? '#ff9a3d' : '#5dff8f';
  text('car-speed', t.air ? T.flight(Math.round(hyp3(c.vx, c.vy, c.vz) * 6), Math.max(0, Math.round(c.y - sim.ground.ground(c.x, c.z)))) : T.speed(Math.round(Math.abs(c.pace) * 6)));
}
function belt(p: Person): void {
  const m = sim.cars.mount(p);
  if (m) {
    const { guns } = CAR[sim.s.cars[p.car].kind].seats[p.seat], html = guns!.map((g, n) => `<small>${wordsOf(g)[0]}</small> ${m.guns[n].reload > 0 ? `<b>${T.loading}</b>` : `<b>${m.guns[n].mag}</b>`}`).join('<br>');
    if (html !== beltKey) { beltKey = html; $('ammo').innerHTML = html; $('belt').textContent = ''; }
    return;
  }
  const what = ITEMS[p.kit.job], a = p.ammo[p.hand], key = `${p.item}/${Math.ceil(p.cool)}/${Math.ceil(p.rush)}/${p.hand}${a?.mag}/${a?.spare}/${p.bag}/${a?.alt}/${night}/${p.reload > 0}/${p.deaths}/${p.car}/${p.ammo.rocket ? p.ammo.rocket.mag + p.ammo.rocket.spare : ''}/${caps}`;
  if (key === beltKey) return;
  beltKey = key;
  $('ammo').innerHTML = `<small>${wordsOf(p.hand)[0]}${a?.alt ? (GUNS[p.hand].alt === 'quiet' ? T.isQuiet : T.isBurst) : ''}</small> ${p.reload > 0 ? `<b>${T.loading}</b>` : a ? `<b>${a.mag}</b> <small>/ ${a.spare}</small>` : isToss(p.hand) ? `<b>${p.bag}</b>` : ''}`;
  const box = $('belt');
  box.textContent = '';
  const line = (n: string, g: Arm | null, words = ''): void => { const d = document.createElement('div'); if (g === p.hand) d.className = 'in'; d.append(g ? icon(g) : words, n); box.append(d); };
  if (p.gear === 'night') line('', null, told(night ? T.nightOn : T.nightOff));
  if (p.gear === 'tool') line('', null, T.hasTool);
  if (p.car >= 0) return;
  // What the job has for itself, with its own key.
  const own = document.createElement('div');
  own.className = p.rush > 0 ? 'own in' : 'own';
  own.append(icon(what), T.items[what][0], ` ${p.rush > 0 ? `${Math.ceil(p.rush)} s` : p.cool > 0 && p.item ? `${Math.ceil(p.cool)} s` : what === 'glass' ? '' : `×${p.item}`} `);
  const k = document.createElement('b'); k.textContent = cap('item'); own.append(k);
  box.append(own);
  const at = (n: 1 | 2 | 3 | 4 | 5): string => controls.cap(`slot${n}`, 'keys');
  line(at(1), p.kit.main); line(at(2), p.kit.pistol); line(at(3), 'hammer');
  if (p.bag) line(p.bag > 1 ? `${at(4)}  ×${p.bag}` : at(4), p.kit.toss);
  const r = p.ammo.rocket;
  if (r) line(`${at(5)}  ×${r.mag + r.spare}`, 'rocket');
}
function deployHud(dt: number): void {
  showList();
  if (!sim.open(us(), spot)) spot = -1;
  const d = me().down, near = d > 0 ? sim.items.medic(me()) : null;
  const saver = d > 0 ? sim.items.helper(me()) : null;
  $('rescue').hidden = d <= 0;
  if (d > 0) text('rescue', saver ? T.savedBy(name(saver)) : me().towed >= 0 ? T.towedBy(name(sim.s.people[me().towed]), Math.ceil(d)) : T.waits(Math.ceil(d), near && near.d < 60 ? Math.round(near.d) : null));
  [us(), them()].forEach((t, n) => { const b = $('tally').children[n], s = String(Math.ceil(sim.s.traffic[t])); if (b.textContent !== s) b.textContent = s; });
  const left = Math.ceil(me().back), go = $<HTMLButtonElement>('enter');
  go.disabled = left > 0;
  text('enter', left > 0 ? T.wait(left) : T.from(spot < 0 ? null : NAMES[spot]));
  for (const { at, b, row, whose } of places) {
    const q = at < 0 ? us() : sim.s.posts[at].team, t = q === null ? '-' : String(hue(q)), open = String(+sim.open(us(), at));
    if (b.dataset.t !== t) b.dataset.t = t;
    if (b.dataset.open !== open) b.dataset.open = open;
    b.classList.toggle('on', at === spot);
    const on = String(at === spot), shut = String(open === '0'), of = at < 0 ? T.safe : t === '0' ? T.ours : t === '1' ? T.theirs : T.free;
    if (row.getAttribute('aria-pressed') !== on) row.setAttribute('aria-pressed', on);
    if (row.getAttribute('aria-disabled') !== shut) row.setAttribute('aria-disabled', shut);
    if (whose.textContent !== of) whose.textContent = of;
  }
  if ((planT -= dt) <= 0) { planT = 0.12; spy(); radar($<HTMLCanvasElement>('plan')); }
}

// ---- the map in the corner -------------------------------------------------------------------------
/** Enemies that a team-mate sees or that shot, and for how much longer they show. Without a station there are none. */
const spotted = new Map<number, number>();
let turn = 0;
/** Floors of all houses when the plan was drawn. It is drawn again when some came down. */
let planned = 0;
const plans = new Map<number, HTMLCanvasElement>();
/** Goes through a part of the enemies each time, because looking for all of them costs too much. */
function spy(): void {
  // Only a station brings together what everybody sees.
  if (!sim.cars.station(us())) { spotted.clear(); return; }
  for (const [id, t] of spotted) if (t <= 0 || sim.s.people[id].hp <= 0) spotted.delete(id); else spotted.set(id, t - 0.066);
  const { people } = sim.s, size = sim.size;
  for (let n = 0; n < 6; n++) {
    const o = people[them() * size + (turn++ % size)];
    if (o.hp > 0 && people.some((q) => q.team !== o.team && q.hp > 0 && hyp(o.x - q.x, o.z - q.z) < SIGHT.eyes && Math.cos(Math.atan2(o.x - q.x, -(o.z - q.z)) - q.yaw) > 0.5 && sim.ground.clear(q.x, sim.eye(q), q.z, o.x, o.y + 1, o.z) && !sim.smoked(q.x, q.z, o.x, o.z, q.y, o.y))) spotted.set(o.id, 0.8);
  }
}
function radar(el: HTMLCanvasElement): void {
  const c = el.getContext('2d')!, k = el.width / W, { s } = sim, big = el.id === 'plan', r = k * (big ? 0.62 : 1);
  if (!plans.has(k) || planned !== sim.ground.houses.reduce((n, h) => n + h.floors, 0)) { planned = sim.ground.houses.reduce((n, h) => n + h.floors, 0); plans.clear(); plans.set(k, plan(k, sim.ground)); }
  c.drawImage(plans.get(k)!, 0, 0);
  const dot = (x: number, z: number, color: string, size = r): void => { c.fillStyle = color; c.beginPath(); c.arc(x * k, z * k, size, 0, 7); c.fill(); };
  s.posts.forEach((q, i) => {
    const { x, z } = sim.ground.flags[i];
    c.strokeStyle = c.fillStyle = colorOf(q.team);
    c.lineWidth = k * 0.4;
    c.beginPath(); c.arc(x * k, z * k, RULES.reach * k, 0, 7); c.stroke();
    if (big) return;
    c.fillRect((x - 2.7) * k, (z - 2.7) * k, 5.4 * k, 5.4 * k);
    c.fillStyle = q.team === null ? '#1c2333' : '#fff';
    c.font = `900 ${4.8 * k}px system-ui`;
    c.textAlign = 'center';
    c.fillText(NAMES[i], x * k, (z + 1.75) * k);
  });
  // Cars are arrows, ours always and theirs while somebody knows of them.
  for (const q of s.cars) {
    if (q.hp <= 0 || (hue(q.team) && q.marked <= 0 && !q.seats.some((id) => id >= 0 && spotted.has(id)))) continue;
    // What everything hangs on is larger, with a sign of its own.
    if (q.kind === 'station' || q.kind === 'base') {
      const u = r * (q.kind === 'station' ? 2.6 : 2);
      if (q.kind === 'station' && !hue(q.team)) { c.strokeStyle = '#ffe14d'; c.lineWidth = r * 0.3; c.beginPath(); c.arc(q.x * k, q.z * k, (HAUL.r + 1.6) * k, 0, 7); c.stroke(); }
      dot(q.x, q.z, '#fff', u * 1.2); dot(q.x, q.z, colorOf(q.team), u);
      c.fillStyle = '#fff';
      if (q.kind === 'station') for (const n of [-1, 0, 1]) c.fillRect(q.x * k + n * u * 0.45 - u * 0.12, q.z * k - (n ? 0.2 : 0.62) * u, u * 0.24, (n ? 0.75 : 1.17) * u); else { c.fillRect(q.x * k - u * 0.6, q.z * k - u * 0.3, u * 1.2, u * 0.6); }
      continue;
    }
    c.save();
    c.translate(q.x * k, q.z * k);
    c.rotate(q.yaw);
    c.fillStyle = q.kind === 'truck' && !hue(q.team) ? '#ffe14d' : colorOf(q.team);
    c.strokeStyle = q.seats[0] >= 0 ? '#fff' : '#0b0f1a';
    c.lineWidth = r * 0.45;
    const u = r * (CAR[q.kind].long > 3 ? 1.9 : 1.4), v = CAR[q.kind].air ? u * 1.05 : u * 0.7;
    c.beginPath(); c.moveTo(0, -u * 1.25); c.lineTo(v, u); if (CAR[q.kind].air) c.lineTo(0, u * 0.4); c.lineTo(-v, u); c.closePath(); c.stroke(); c.fill();
    c.restore();
  }
  for (const id of spotted.keys()) { const o = s.people[id]; if (o.car < 0 && o.marked <= 0) dot(o.x, o.z, TEAM_COLOR[1]); }
  // Whom a sniper found has a white rim.
  for (const o of s.people) if (hue(o.team) && o.hp > 0 && o.car < 0 && o.marked > 0) { dot(o.x, o.z, '#fff', r * 1.55); dot(o.x, o.z, TEAM_COLOR[1], r * 1.1); }
  // Team-mates who can still be helped up, for those who can do it.
  if (me().kit.job === 'medic') for (const q of s.people) if (!hue(q.team) && q.hp <= 0 && q.down > 0 && q.id !== ME) { c.fillStyle = '#fff'; c.fillRect((q.x - 0.4) * k, (q.z - 1.3) * k, 0.8 * k, 2.6 * k); c.fillRect((q.x - 1.3) * k, (q.z - 0.4) * k, 2.6 * k, 0.8 * k); }
  for (const b of s.boxes) if (!hue(b.team)) { c.fillStyle = '#ffe14d'; c.fillRect((b.x - 0.8) * k, (b.z - 0.6) * k, 1.6 * k, 1.2 * k); }
  for (const q of s.people) if (q.team === us() && q.hp > 0 && q.car < 0 && q.id !== ME) dot(q.x, q.z, q.squad === me().squad ? '#ffe14d' : '#6fb4ff');
  const p = me();
  if (p.hp <= 0) return;
  c.save();
  c.translate(p.x * k, p.z * k);
  c.rotate(yaw);
  c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(-8, 9); c.fill();
  c.restore();
}

// ---- the clock -----------------------------------------------------------------------------------
let before = 0;
/** For films: the computer plays for the player too, and the camera follows. */
let pilot = false;
const loop = new Loop((dt) => {
  music.scene(shell.now === 'play' || shell.now === 'paused' ? 'game' : null, shell.now === 'paused');
  const now = performance.now(), gap = now - before;
  before = now;
  command(dt);
  if (!goesOn() || !sim) return;
  if (shell.now === 'play' && view.look === 'eyes' && !locked && !touch && !pad.active && !deploying && mouse.inside) {
    // No lock here: near the edge of the window the view keeps turning.
    const e = (mouse.x / innerWidth) * 2 - 1;
    if (Math.abs(e) > 0.75) yaw += Math.sign(e) * (Math.abs(e) - 0.75) * 10 * dt;
  }
  if (touch && !deploying && shell.now === 'play') turnView(dt);
  loop.steps(dt, () => {
    if (!goesOn()) return;
    if (!touch) aim = view.look === 'above' && !deploying ? pad.active ? aimed(me()) : view.point(mouse.x, mouse.y, me().car >= 0 ? sim.ground.ground(me().x, me().z) : me().y) : null;
    asked = false;
    if (live) { live.step(); if (asked || !fights()) controls.flush(); return; }
    const all = bots.think(pilot ? [] : [ME]);
    if (!pilot) all[ME] = input();
    controls.flush();
    if (quits()) sim.quit(ME);
    sim.step(all);
    view.tell(sim.events, sim, ME);
    for (const e of sim.events) notice(e);
    drops.owed += pay.made(value.made(sim.s, ME));
    drops.fall(null);
    if (pilot && me().hp > 0) {
      const p = me();
      if (deploying) notice({ t: 'back', id: ME } as Event);
      const turn = Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw));
      yaw += turn * 0.2;
      pitch += (p.pitch - pitch) * 0.2;
      aim = view.look === 'above' ? [p.x + Math.sin(yaw) * 5, p.z - Math.cos(yaw) * 5] : null;
    }
  });
  let part = loop.between;
  if (live) {
    // On the devices that do not lead, what one sees is where things are just now.
    if (live.see(part) === 1 && !live.leads) part = 1;
    const all = news.splice(0);
    view.tell(all, sim, ME);
    for (const e of all) notice(e);
    drops.owed += pay.made(value.made(sim.s, ME));
    drops.fall(null);
  }
  const rules = performance.now() - now;
  if (sim.s.over !== null) { finish(); return; }
  view.draw(sim, ME, yaw, pitch, part, dt, aim);
  hud(dt);
  rate(gap, rules, performance.now() - now);
});

/** What the page says about keys or buttons. */
function hints(): void {
  body.classList.toggle('gamepad', pad.active);
  $('garage').replaceChildren(...[...(chosen.vehicles ? CARS : []), 'base' as const, 'truck' as const].map((k) => { const d = document.createElement('div'); d.append(icon(k), T.cars[k], ` ×${CAR[k].seats.length}`); d.title = T.seats(CAR[k].seats.length); return d; }));
  menu?.show();
  caps++;
  tellAll();
}
/** Puts the words of this language into the page. */
function words(): void {
  type Plain = 'title';
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as Plain];
  hints();
  for (const b of $('set-view').querySelectorAll('button')) b.querySelector('b')!.textContent = T.looks[b.dataset.value as Look];
  for (const [n, b] of [...$('sens').children].entries()) b.setAttribute('aria-label', [T.slower, T.turning, T.faster][n]);
  for (const b of $('set-size').querySelectorAll('button')) b.textContent = T.versus(Number(b.dataset.value));
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
  $('fps').hidden = !measures;
  $('deploy-prev').setAttribute('aria-label', T.prevPage); $('deploy-next').setAttribute('aria-label', T.nextPage);
  stage.setAttribute('aria-label', T.title);
}

function restart(): void { guide.close(); away(); shell.show('title'); }

// ---- the first panel ------------------------------------------------------------------------------
function choices(sheet: HTMLImageElement): void {
  const pick = <K extends 'level' | 'length' | 'size'>(key: K, of: readonly (typeof chosen)[K][]): void => { new Choice<(typeof chosen)[K]>($(`set-${key}`), { of, was: chosen[key], change(v) { chosen[key] = v; save(); menu?.show(); } }); };
  pick('level', Object.keys(SKILLS) as Level[]);
  pick('length', Object.keys(TRAFFIC) as Length[]);
  pick('size', SIZES);
  new Choice($('set-vehicles'), { of: [true, false], was: chosen.vehicles, change(v) { chosen.vehicles = v; save(); hints(); } });
  const animal = (i: number): HTMLCanvasElement => canvas(58, 58, (g) => g.drawImage(figure(sheet, i, TEAM_COLOR[0]), 3, 8, 58, 58, 0, 0, 58, 58));
  const named = (i: number): string => HERO_WORDS[LANG][CAST[i]][0], who = (): void => { $('who').querySelector('canvas')!.replaceWith(animal(chosen.hero)); $('who').querySelector('b')!.textContent = named(chosen.hero); };
  new Choice<number>($('cast'), {
    of: [...CAST.keys()], was: chosen.hero, name: named, change(i) { chosen.hero = i; save(); who(); },
    draw: animal,
  });
  who();
  new Choice<Look>($('set-view'), { of: ['eyes', 'above'], was: chosen.look, change(v) { chosen.look = v; save(); } });
  for (const id of ['start', 'anew', 'again']) $(id).addEventListener('click', () => begin(id === 'start' ? chosen.look : view.look));
  $('enter').addEventListener('click', enter);
  // For the app around the game, whose back button stops it.
  $('pause').addEventListener('click', () => shell.pause());
  $('resume').addEventListener('click', () => shell.resume());
  $('deploy-flip').addEventListener('click', turnOver);
  $('deploy-list').addEventListener('click', list);
  $('flip').addEventListener('click', () => { turnOver(); shell.resume(); });
  $('quit-life').addEventListener('click', () => { leave = true; shell.resume(); });
  new Choice<boolean>($('auto'), { of: [true, false], was: chosen.auto, change(v) { chosen.auto = v; save(); } });
  for (const id of ['quit', 'change']) $(id).addEventListener('click', restart);
  const turns = $('sens').querySelector('input')!, turn = (n: number): void => { chosen.sens = Math.max(1, Math.min(20, n)); save(); turns.value = String(chosen.sens); };
  turn(chosen.sens);
  turns.addEventListener('input', () => turn(+turns.value));
  for (const b of document.querySelectorAll<HTMLElement>('[data-sens]')) b.addEventListener('click', () => turn(chosen.sens + Number(b.dataset.sens)));
}

words();
const sheet = new Image();
sheet.onload = () => {
  try { view = new View(stage, sheet, touch); if (touch) view.stage.sharp = 0.8; } catch (e) { console.error(e); $('title').hidden = true; $('broken').hidden = false; return; }
  choices(sheet);
  resize();
  addEventListener('resize', resize);
  setLook('eyes');
  ruled(mod, Sim, ON);
  mods({ id: 'busyline', samples, mod, party, loop, sound: tuned, keys: ['busyline', 'busyline-keys', 'busyline-settings'], set: () => ({ busyline: chosen }) });
  tuned.page(controls, {});
  menu = gameMenu({
    io, paused: '#paused', done: '#done',
    pages: { hero: ['角色', 'Character', 'Personnage', 'Figur', 'Personagem'], match: ['对局', 'Match', 'Partie', 'Partie', 'Partida'], view: ['视角', 'View', 'Vue', 'Ansicht', 'Visão'] },
    sum: () => [T.versus(chosen.size), T[chosen.length], ...(chosen.vehicles ? [T.vehicles] : [])],
    rules: () => [withCars(T.intro, chosen.vehicles)],
  });
  loop.start();
};
setTouch(touch);
sheet.src = sheetUrl;

/** For tests and for measuring. */
Object.assign(window, { busyline: { party, controls, guide, get live() { return live; }, get sim() { return sim; }, get bots() { return bots; }, get state() { return shell.now; }, get look() { return view.look; }, get yaw() { return yaw; }, get pitch() { return pitch; }, get view() { return view; }, get spots() { return [...spotted.keys()]; }, begin, enter, set pilot(on: boolean) { pilot = on; }, setLook, summary, rates, face(y: number, p = 0) { yaw = y; pitch = p; }, BODY } });
