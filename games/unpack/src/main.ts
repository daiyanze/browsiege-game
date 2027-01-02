// The page of the shooter: keyboard, mouse, panels, and the clock that drives the rules.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:unpack';
import '../../../shared/content/saving';
import sheetUrl from 'virtual:team';
import { Choice, Loop, Menu, Notice, Thumbs, keep, kept, onPress, picture as power, showMind } from '../../../shared/engine';
import { hands as inputs } from '../../../shared/content/inputs';
import { gameMenu, type GameMenu } from '../../../shared/content/menu';
import { gameSettings } from '../../../shared/content/settings';
import { lines } from './guide';
import { CAST } from '../../../shared/content/cast';
import { Drops, Pay } from '../../../shared/content/pay';
import { S, SHELF, T, forPad, forTouch, heroName } from './words';
import { Bots } from './bots';
import { BODY, Buy, GUNS, GunId, HZ, LENGTHS, Length, Level, RULES, SHELVES, SIZES, SKILLS, TOSSES, forSide, isToss } from './data';
import { COVER, H, HOME, MAPS, MapId, SITES, W, cast, clear, ground, isWall, loadMap, siteAt } from './map';
import { Event, Input, Person, Side, Sim, idle, throwAt } from './sim';
import { FRAME, TEAM_COLOR, canvas, picture } from './paint';
import { Look, View } from './view';
import { newMusic } from './music';
import { Sound } from './sound';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Input as Sent, type Opts, type Round } from './online';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { ON } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string): E => document.getElementById(id) as E;
const stage = $<HTMLCanvasElement>('stage'), body = document.body;
/** Everybody else at the table, where there are others. */
const party = Party.here<number, Opts>({ game: online, sides: () => 8, begin: together, back: () => restart() });
let live: Live<Round, Sent> | null = null;
/** Who the player is, what the other people are called, and what has happened since the last picture. */
let ME = 0, names = new Map<number, string>(), news: Event[] = [];
/** On the website, <html data-hall> says where the list of games is. The frame rates are for us, so not shown there. */
const { hall } = document.documentElement.dataset;

// ---- what the player chose -----------------------------------------------------------------
const saved = kept('unpack');
const chosen = {
  level: (['easy', 'normal', 'hard'].includes(String(saved.level)) ? saved.level : 'normal') as Level, side: (saved.side === 'guard' ? 'guard' : 'raid') as Side, length: (String(saved.length) in LENGTHS ? saved.length : 'short') as Length,
  map: (String(saved.map) in MAPS ? saved.map : 'beach') as MapId,
  size: SIZES.includes(Number(saved.size)) ? Number(saved.size) : 5, hero: Number(saved.hero ?? 0) % CAST.length || 0, sens: Number(saved.sens ?? 5) || 5,
  /** With two thumbs, whether it shoots by itself at whoever the cross is on. */
  auto: saved.auto !== false,
  look: (saved.look === 'above' ? 'above' : 'eyes') as Look,
};
const save = (): void => keep('unpack', chosen);

const sound = new Sound();
const music = newMusic(sound);
let view: View, menu: GameMenu | undefined;
let sim: Sim, bots: Bots;
let yaw = 0, pitch = 0, watched = ME;
let mouse = { x: 0, y: 0, down: false, right: false, inside: false };
let shopOpen = false;
/** The shelf that is open in the shop. */
let shelf: number | null = null;
let night = false;
let once: Partial<Input> = {};

/** What the buttons under the right thumb do. */
type Button = 'fire' | 'zoom' | 'jump' | 'duck' | 'reload' | 'use' | 'night' | 'buy' | 'next' | 'fast' | 'flip' | 'pause' | 'score' | 'drop' | 'slot1' | 'slot2' | 'slot3' | 'slot4';
const REACH = 46;
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake(), REACH, 0.45);
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
/** The buttons that are down in this step, and in the one before. */
let now = new Set<Button>(), was = new Set<Button>();
/** Those that stay on until they are pressed again, where a throw from above would go, whether the thumb shoots there, and how long the cross is on somebody. */
let ducks = false, zooms = false, throwing: [yaw: number, far: number] | null = null, shoots = false, onIt = 0;
function setTouch(on: boolean): void {
  if (touch === on) return;
  touch = on;
  letGo();
  hints();
  if (view) setLook(view.look);
}
/** Nothing is held any more. */
function letGo(): void {
  keys.clear();
  pad.clear();
  thumbs.clear();
  now.clear();
  was.clear();
  mouse.down = mouse.right = ducks = zooms = shoots = false;
  throwing = null;
}
/** The gamepad has just opened the shop: what did it must not choose something in there too. */
let opened = false;
const alive = (byPad: boolean): boolean => shell.now === 'play' && !(byPad && inShop());
const tuned = gameSettings('unpack', [sound], () => { sound.wake(); sound.play('take'); });
const io = inputs({
  id: 'unpack', lines: () => lines,
  keys: { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyE: 'use', KeyR: 'reload', KeyC: 'duck', ShiftLeft: 'walk', ShiftRight: 'walk', KeyF: 'fast', Tab: 'score' },
  pad: { view: 'score', r2: 'fire', l2: 'zoom', north: 'use', west: 'reload', east: 'duck' },
  change: () => {
    if (pad.active) { sound.wake(); mouse.down = mouse.right = false; setTouch(false); }
    hints();
  },
  runs: {
    jump: { keys: ['Space'], pad: ['south'], run: (byPad) => { if (!alive(byPad)) return; if (me().hp > 0) once.jump = true; else if (byPad) nextWatched(); } },
    buy: { keys: ['KeyB'], pad: ['up'], run: (byPad) => { if (!alive(byPad)) return; shopOpen = byPad || !shopOpen; shelf = null; if (byPad) { pad.clear(); opened = inShop(); } } },
    drop: { keys: ['KeyG'], pad: ['down'], run: (byPad) => { if (alive(byPad)) once.drop = true; } },
    night: { keys: ['KeyN'], pad: ['left'], run: (byPad) => { if (alive(byPad) && me().night) night = !night; } },
    look: { keys: ['KeyV'], pad: ['right'], run: (byPad) => { if (alive(byPad)) setLook(view.look === 'eyes' ? 'above' : 'eyes'); } },
    before: { pad: ['l1'], run: (byPad) => { if (alive(byPad)) nextGun(-1); } },
    after: { pad: ['r1'], run: (byPad) => { if (alive(byPad)) nextGun(1); } },
    mute: { keys: ['KeyM'], run: () => { tuned.muted = !tuned.muted; } },
  },
  settings: tuned, party,
  around: {
    screens: { title: $('title'), paused: $('paused'), done: $('done') },
    alone: () => !live || party!.alone,
    change(now, was) {
      if (now !== 'play') { letGo(); document.exitPointerLock?.(); }
      if (now === 'title' && was !== 'title') { away(); ME = 0; names.clear(); body.classList.remove('on', 'playing'); }
      if (now === 'paused') { showRates(); board(); }
      if (now === 'play' && was === 'paused' && view.look === 'eyes') lock();
    },
    begin: () => { if (view) begin(chosen.look); },
  },
});
const { controls, keys, pad, guide, shell } = io;
/** Where the right stick points when seen from above, and how far. It stays there when the stick is let go. */
let points = { x: 0, z: -1, far: 6 };
let aim: [number, number] | null = null;
let sheet: HTMLImageElement;

const me = (): Person => sim.s.people[ME];
/** The own team, and whether somebody is in it: 0 for ours, 1 for theirs. */
const us = (): 0 | 1 => me().team;
const side = (team: 0 | 1): 0 | 1 => (team === us() ? 0 : 1);
const name = (p: Person): string => (p.id === ME ? S.you : names.get(p.id) ?? heroName(CAST[p.hero]));

// ---- frames per second, kept apart for each view ----------------------------------------------
/** Milliseconds between pictures, and of our own work for each, in the order they came. */
const rates: Record<Look, { gap: number[]; work: number[] }> = { eyes: { gap: [], work: [] }, above: { gap: [], work: [] } };
let ratesFor = 0, ratesOn = '';
let recent: number[] = [];
const LOOKS: Record<Look, string> = { eyes: S.eyes, above: S.above };

function rate(gap: number, work: number): void {
  const r = rates[view.look];
  if (gap <= 0 || gap > 250) return;
  r.gap.push(gap); r.work.push(work);
  if (r.gap.length > 20000) { r.gap.splice(0, 5000); r.work.splice(0, 5000); }
  recent.push(gap);
  view.stage.ease(gap, 0.7 / power.scale());
  if (recent.length < 60) return;
  const mean = recent.reduce((a, b) => a + b) / recent.length;
  $('fps').textContent = S.fps(sim.s.people.length, LOOKS[view.look], Math.round(1000 / mean), Math.round(view.stage.sharp * 100));
  recent = [];
}
const summary = (look: Look): { fps: number; low: number; work: number } | null => {
  const { gap, work } = rates[look];
  if (gap.length < 120) return null;
  const s = [...gap].sort((a, b) => b - a), n = Math.max(1, Math.floor(s.length / 100));
  return { fps: 1000 / (gap.reduce((a, b) => a + b) / gap.length), low: 1000 / (s.slice(0, n).reduce((a, b) => a + b) / n), work: work.reduce((a, b) => a + b) / work.length };
};
function showRates(): void {
  if (hall) return;
  const rows = (['eyes', 'above'] as const).map((l) => [LOOKS[l], summary(l)] as const).filter((r) => r[1]);
  const html = rows.length ? `<table><tr><th>${S.rates(ratesFor)}</th><th>${S.mean}</th><th>${S.low}</th></tr>${rows.map(([n, r]) => `<tr><td>${n}</td><td>${r!.fps.toFixed(0)}</td><td>${r!.low.toFixed(0)}</td></tr>`).join('')}</table>` : '';
  document.querySelectorAll('.rates').forEach((e) => { e.innerHTML = html; });
}

// ---- start, pause, end ------------------------------------------------------------------------
function resize(): void { view.resize(innerWidth, innerHeight); placeFps(); }
const placeFps = (): void => { $('fps').style.top = `${$('radar').getBoundingClientRect().height + 24}px`; };

function setLook(look: Look): void {
  view.setLook(look);
  body.classList.toggle('eyes', look === 'eyes');
  body.classList.toggle('above', look === 'above');
  // From above only so much fits the window, so nobody shoots from beyond it.
  if (bots && !live) bots.sight = look === 'above' ? 13 : 40;
  recent = [];
  $('flip').textContent = look === 'eyes' ? S.toAbove : S.toEyes;
  if (shell.now === 'play') { if (look === 'eyes') lock(); else document.exitPointerLock?.(); }
}

/** Without the lock, in frames that forbid it, the mouse still turns the view and the edges keep turning it. */
function lock(): void {
  if (pad.active || touch) return;
  if (document.pointerLockElement === stage || !stage.requestPointerLock) return;
  try { (stage.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* not allowed here */ }
}

/** More room and lying on its side, where the phone allows it. Many do not. */
function wholeScreen(): void {
  const turned = screen.orientation as ScreenOrientation & { lock?: (way: string) => Promise<void> };
  try { void document.documentElement.requestFullscreen?.()?.then(() => turned?.lock?.('landscape')).catch(() => {}); } catch { /* not allowed here */ }
}

/** Seen from the eyes or from above, the number stands a little below the middle. */
const pay = new Pay(), drops = new Drops(stage, () => [innerWidth / 2, innerHeight * 0.66]);
function begin(look: Look, seed = (Math.random() * 1e9) | 0): void {
  if (party) { away(); wants = look; return party.ready(chosen.hero, { level: chosen.level, side: chosen.side, length: chosen.length, map: chosen.map, size: chosen.size, versus: false }); }
  sim = new Sim(seed, chosen.length, chosen.side, { [ME]: chosen.hero }, CAST.length, chosen.size, chosen.map);
  // Teammates play as well as the others, only a little less so when the game is easy.
  bots = new Bots(sim, seed + 1, (p) => SKILLS[p.team === 0 ? 'normal' : chosen.level]);
  fresh(look, chosen.level);
}
/** How the player wanted to look on. */
let wants: Look = 'eyes';
/** The match as it goes on every device at the table. */
function together(deal: Deal<number, Opts>): void {
  news = [];
  live = party!.playLive(online, () => (shell.now !== 'play' ? idle(yaw) : me().hp > 0 ? { ...input(), above: view.look === 'above' } : ((once = {}), idle(yaw))), (events) => { news.push(...(events as Event[])); });
  ({ sim, bots } = live.sim);
  ME = live.mine;
  names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  fresh(wants, party!.alone ? deal.opts.level : 'normal');
}
/** Leaves the others, if there are any. */
function away(): void { live = null; party?.done(); }
function fresh(look: Look, level: Level): void {
  view.us = us();
  view.cast(sim);
  pay.begin(level);
  drops.clear();
  $('feed').textContent = '';
  plan = null;
  spotted.clear();
  // Rates of matches with other numbers of people or on other maps are not mixed.
  if (sim.s.people.length !== ratesFor || sim.map !== ratesOn) { ratesFor = sim.s.people.length; ratesOn = sim.map; for (const r of Object.values(rates)) r.gap.length = r.work.length = 0; }
  watched = ME;
  yaw = me().yaw;
  pitch = 0;
  letGo();
  if (touch) wholeScreen();
  points = { x: Math.sin(yaw), z: -Math.cos(yaw), far: 6 };
  loop.reset();
  shopOpen = true;
  shelf = null;
  night = false;
  shell.show('play');
  body.classList.add('on', 'playing');
  sound.wake();
  setLook(look);
  say(sideText(), 3.5);
  placeFps();
  stage.focus();
  // All that takes long is done here and not in the first pictures.
  view.stage.warm();
  loop.rest();
}
const sideText = (): [string, string] => sim.side(me()) === 'raid' ? [S.youRaid, held(sim.s.bomb.by === ME ? S.raidCarry : S.raidEscort)] : [S.youGuard, held(S.guardJob)];

/** A team, the best first. */
const ranked = (team: 0 | 1): Person[] => sim.s.people.filter((p) => p.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
/** Back to the first screen. */
function restart(): void { guide.close(); away(); shell.show('title'); }
let boardKey = '';
/** Everybody and what they have done so far, for as long as the key is held. */
function board(): void {
  const e = $('board'), { s } = sim, open = keys.down('score') || (pad.down('score') && !inShop()) || now.has('score');
  e.hidden = !open;
  body.classList.toggle('board', open);
  if (!open) return;
  const carrier = s.bomb.state === 'held' && s.people[s.bomb.by]?.team === us() ? s.bomb.by : -1;
  const key = `${s.round}/${s.score}/${s.swapped}/${carrier}/${s.people.map((p) => `${p.kills},${p.deaths},${p.hp > 0}`)}`;
  if (key === boardKey) return;
  boardKey = key;
  e.classList.toggle('many', s.people.length > 10);
  const team = (t: 0 | 1): string => {
    const all = ranked(t);
    return `<table><caption class="${TEAM[side(t)]}"><span>${side(t) ? S.theirs : S.ours}<small>${sim.side(all[0]) === 'raid' ? S.raid : S.guard} · ${S.left(all.filter((p) => p.hp > 0).length)}</small></span><b>${s.score[t]}</b></caption><tr><th></th><th>${S.kills}</th><th>${S.deaths}</th></tr>${all.map((p) => `<tr class="${p.hp > 0 ? '' : 'out'}${p.id === ME ? ' me' : ''}"><td>${name(p)}${p.hp <= 0 ? `<small>${S.out}</small>` : p.id === carrier ? `<small class="bomb">${S.bomb}</small>` : ''}</td><td>${p.kills}</td><td>${p.deaths}</td></tr>`).join('')}</table>`;
  };
  e.innerHTML = `<p>${S.maps[sim.map][0]} · ${S.round(s.round)}</p>${team(us())}${team((1 - us()) as 0 | 1)}`;
}
function finish(): void {
  guide.close();
  const own = us(), other = (1 - own) as 0 | 1;
  const [a, b] = [sim.s.score[own], sim.s.score[other]], done = $('done');
  scored({ g: 'unpack', r: a > b ? 'won' : 'lost', u: 'score', n: [a, b] });
  away();
  done.querySelector('h2')!.textContent = a > b ? S.won : S.lost;
  done.querySelector('p')!.textContent = S.score(a, b);
  pay.prize(value.prize(sim.s, ME));
  pay.show(done.querySelector('p')!);
  letGo();
  board();
  const [ours, theirs] = [ranked(own), ranked(other)];
  const cells = (p: Person): string => `<td>${name(p)}</td><td>${p.kills}</td><td>${p.deaths}</td>`;
  $('table').classList.toggle('many', ours.length > 5);
  $('table').innerHTML = `<tr><th class="us">${S.ours}</th><th>${S.kills}</th><th>${S.deaths}</th><th class="them">${S.theirs}</th><th>${S.kills}</th><th>${S.deaths}</th></tr>${ours.map((p, n) => `<tr>${cells(p)}${cells(theirs[n])}</tr>`).join('')}`;
  showRates();
  shell.show('done');
}

// ---- the gamepad -----------------------------------------------------------------------------------
/** A line that is written for keys, for what the player holds. */
const held = (line: string, right?: string): string => (touch && !pad.active ? forTouch(line, right) : io.named(pad.active ? forPad(line) : line));
/** The shop belongs to the round, which goes on. */
const counter = new Menu(pad, () => (shell.playing && inShop() ? $('shop') : null), () => { if (shelf === null) shopOpen = false; else shelf = null; pad.clear(); });
/** Everything one can hold, in the order of the slots. */
function nextGun(step: number): void {
  const p = me(), all = [p.main, p.pistol, 'hammer', ...TOSSES.filter((t) => p.bag[t])].filter(Boolean) as GunId[];
  const to = all[(all.indexOf(p.hand) + step + all.length) % all.length];
  once.slot = isToss(to) ? 4 : to === 'hammer' ? 3 : to === p.pistol ? 2 : 1;
}
/** What the buttons mean outside of the fight, and the right stick, which turns the view between the steps too. */
function command(dt: number): void {
  const was = shell.now;
  opened = false;
  io.look(dt);
  // A button that led to another page must not press something there too.
  if (shell.now !== was || !shell.playing) return;
  if (pad.active && !inShop()) { if (me().hp <= 0 && pad.pressed('r2')) nextWatched(); turn(dt); }
  if (!opened) counter.read(dt);
}
/** The enemy closest to where the player aims, and how far off in radians, if one can be seen. */
function target(): { yaw: number; off: number; far: number; x: number; z: number } | null {
  const p = me(), y = sim.eye(p);
  let best: ReturnType<typeof target> = null;
  for (const o of sim.s.people) {
    if (o.team === p.team || o.hp <= 0 || !view.visible(o.id)) continue;
    const to = Math.atan2(o.x - p.x, -(o.z - p.z)), off = Math.abs(Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)));
    if (off > 0.5 || (best && off > best.off) || !clear(p.x, y, p.z, o.x, o.y + 1, o.z) || sim.smoked(p.x, p.z, o.x, o.z)) continue;
    best = { yaw: to, off, far: hyp(o.x - p.x, o.z - p.z), x: o.x, z: o.z };
  }
  return best;
}
function turn(dt: number): void {
  const { x, y } = pad.right, d = hyp(x, y);
  if (view.look === 'above') {
    if (d > 0.25) points = { x: x / d, z: y / d, far: 2 + d * 8 };
    // Whoever does not aim looks where they walk.
    else { const w = hyp(pad.left.x, pad.left.y); if (w > 0.25 && !pad.down('fire') && !pad.down('zoom')) points = { x: pad.left.x / w, z: pad.left.y / w, far: 6 }; }
    return;
  }
  if (!d || me().hp <= 0) return;
  // Small pushes turn slowly. A thumb is less exact than a mouse, so the view also turns slower across an enemy.
  const near = target(), k = (d ** 1.7 / d) * dt * (chosen.sens / 5) * (me().zoom ? GUNS[me().hand].zoom! / 67 : 1) * (near && near.off < 0.05 + 0.7 / near.far ? 0.45 : 1);
  yaw += x * k * 4;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - y * k * 2.4));
}

// ---- two thumbs -----------------------------------------------------------------------------------
/** What the buttons do, once a step. */
function press(): void {
  was = now;
  now = thumbs.take();
  const hit = (b: Button): boolean => now.has(b) && !was.has(b), p = me();
  if (hit('pause')) return shell.pause();
  if (hit('flip')) setLook(view.look === 'eyes' ? 'above' : 'eyes');
  if (hit('buy')) { shopOpen = true; shelf = null; }
  if (hit('next')) nextWatched();
  if (hit('night') && p.night) night = !night;
  if (hit('duck')) ducks = !ducks;
  if (hit('zoom')) zooms = !zooms;
  if (hit('jump')) once.jump = true;
  if (hit('drop')) once.drop = true;
  for (const n of [1, 2, 3, 4] as const) if (hit(`slot${n}`)) { once.slot = n; zooms = false; }
  if (p.hp <= 0) ducks = zooms = false;
}
/** How far the left thumb is from the middle, 0 to 1 each way. */
function pushed(): { x: number; y: number } {
  const s = thumbs.pulled, x = (s?.dx ?? 0) / REACH, y = (s?.dy ?? 0) / REACH;
  return hyp(x, y) > 0.18 ? { x, y } : { x: 0, y: 0 };
}
/** From above the right thumb points and shoots. What is thrown leaves when it lets go, as far as it was pulled. */
function thumbed(): [number, number] {
  const p = me(), toss = isToss(p.hand), r = thumbs.aimed, pull = r ? Math.min(1, hyp(r.dx, r.dy) / REACH) : 0, walks = pushed();
  let far = 6;
  shoots = false;
  if (r && pull > 0.25) {
    yaw = Math.atan2(r.dx, -r.dy);
    if (toss) { far = 2 + pull * 8; throwing = [yaw, far]; }
    else {
      shoots = pull > 0.6;
      const near = target();
      if (near && near.off < 0.22) return [near.x, near.z];
    }
  } else if (throwing && toss && !r) { [yaw, far] = throwing; throwing = null; shoots = true; }
  else { throwing = null; if (walks.x || walks.y) yaw = Math.atan2(walks.x, -walks.y); }
  return [p.x + Math.sin(yaw) * far, p.z - Math.cos(yaw) * far];
}
/** Enemies in plain sight, with where they are from the player's eyes: how far, and how far to the side and up. */
function* inSight(): Generator<{ far: number; side: number; up: number; high: number }> {
  const p = me(), y = sim.eye(p);
  for (const o of sim.s.people) {
    if (o.team === p.team || o.hp <= 0) continue;
    const dx = o.x - p.x, dz = o.z - p.z, far = hyp(dx, dz) || 1e-3, turned = Math.atan2(dx, -dz) - yaw, side = Math.atan2(Math.sin(turned), Math.cos(turned));
    if (Math.abs(side) > 0.3 || sim.smoked(p.x, p.z, o.x, o.z)) continue;
    // Over a low cover only the head can be seen.
    const mid = o.y + (o.duck ? 0.45 : 0.65), low = clear(p.x, y, p.z, o.x, mid, o.z), at = low ? mid : o.y + (o.duck ? 0.75 : 1.05);
    if (!low && !clear(p.x, y, p.z, o.x, at, o.z)) continue;
    yield { far, side, up: Math.atan2(at - y, far) - pitch, high: (low ? BODY.top : 0.4) / 2 / far };
  }
}
/** Whether the cross has been on an enemy for a moment. A finger that looks around cannot also shoot in time. */
function onTarget(): boolean {
  const p = me(), g = GUNS[p.hand], most = p.hand === 'hammer' ? 1.4 : Math.min(45, g.far * 2.2);
  let on = false;
  if (sim.s.phase === 'live' && !isToss(p.hand) && (!g.blind || p.zoom)) for (const o of inSight()) if (o.far < most && Math.abs(o.side) < Math.atan(BODY.wide / o.far) && Math.abs(o.up) < o.high) { on = true; break; }
  onIt = on ? onIt + 1 / HZ : 0;
  return onIt > 0.1;
}
/** Turns the view as far as the right thumb went. Close to an enemy it turns slower and is drawn along a little. */
function look(dt: number): void {
  const [dx, dy] = thumbs.turned(), p = me();
  if (view.look !== 'eyes' || p.hp <= 0) return;
  let k = 0.00115 * chosen.sens * (p.zoom ? GUNS[p.hand].zoom! / 67 : 1);
  if (thumbs.aimed || thumbs.pulled) for (const o of inSight()) {
    const near = 0.035 + 0.5 / o.far;
    if (Math.abs(o.side) > near || Math.abs(o.up) > near) continue;
    if (thumbs.aimed) k *= 0.6;
    const most = 0.45 * dt * (p.zoom ? 0.5 : 1);
    yaw += Math.max(-most, Math.min(most, o.side * 5 * dt));
    pitch += Math.max(-most, Math.min(most, o.up * 5 * dt));
    break;
  }
  yaw += dx * k;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * k));
}
const pads = Object.fromEntries([...$('pad').querySelectorAll<HTMLElement>('[data-b]')].map((e) => [e.dataset.b, e])) as Record<Button, HTMLElement>;
let padKey = '';
/** Shows the buttons that can do something now. */
function buttons(): void {
  const p = me(), g = GUNS[p.hand], { bomb: b, phase } = sim.s, up = p.hp > 0, toss = isToss(p.hand), drop = sim.dropNear(p), carries = b.state === 'held' && b.by === ME;
  const uses = up && phase === 'live' && ((carries && !!siteAt(p.x, p.z)) || (b.state === 'set' && sim.side(p) === 'guard' && hyp(b.x - p.x, b.z - p.z) < 1.3) || (!!drop && drop.gun !== p.main));
  const has = TOSSES.filter((t) => p.bag[t]), next = toss ? p.hand : has[0], k = `${p.hand}${p.main}${p.pistol}${Object.values(p.bag)}${p.night}${night}${ducks}${zooms}${uses}${up}${sim.shop(p)}${view.look}`;
  if (k === padKey) return;
  padKey = k;
  const shown = (e: Button, on: boolean): void => { pads[e].hidden = !on; };
  for (const e of ['jump', 'duck', 'fire', 'slot2', 'slot3'] as const) shown(e, up);
  $('aim').hidden = !up;
  shown('next', !up); shown('fast', !up);
  shown('buy', up && sim.shop(p)); shown('use', uses);
  shown('night', up && p.night); shown('reload', up && !!g.mag); shown('drop', up && !!p.main);
  shown('zoom', up && (!!g.zoom || !!g.alt || (toss && p.hand !== 'pinMine' && view.look === 'eyes')));
  pads.zoom.textContent = rightDoes(p.hand);
  shown('slot1', up && !!p.main); shown('slot4', up && !!next);
  for (const [n, w] of [[1, p.main], [2, p.pistol], [3, 'hammer'], [4, next]] as const) if (w) {
    const e = pads[`slot${n}`];
    e.replaceChildren(icon(w), n === 4 && p.bag[w as keyof typeof p.bag]! > 1 ? `×${p.bag[w as keyof typeof p.bag]}` : '');
    e.classList.toggle('in', p.hand === w);
  }
  for (const [e, on] of [['duck', ducks], ['zoom', zooms && !!g.zoom], ['night', night]] as const) pads[e].classList.toggle('stay', on);
}
/** What the right mouse button does with a weapon. */
const rightDoes = (gun: GunId): string => { const g = GUNS[gun]; return g.zoom ? S.zoom : g.alt === 'quiet' ? S.hush : g.alt ? S.salvo : S.lob; };

// ---- input --------------------------------------------------------------------------------------
/** What the player's side can buy from a shelf. */
const goodsOf = (n: number): Buy[] => SHELVES[n][1].filter((g) => forSide(g, sim.side(me())));
const inShop = (): boolean => shopOpen && sim.shop(me());
function choose(n: number): void {
  if (shelf === null) { if (SHELVES[n - 1]) shelf = n - 1; } else if (n === 0) shelf = null; else { const what = goodsOf(shelf)[n - 1]; if (what) order(what); }
}

onPress((e) => {
  setTouch(false);
  if (!shell.playing) return;
  const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
  if (n) {
    if (inShop()) choose(+n);
    else if (+n >= 1 && +n <= 4) once.slot = +n as 1 | 2 | 3 | 4;
  }
});
// On an element and not on the window: an iPhone sends no touches into a frame that listens on its window only.
body.addEventListener('touchstart', () => setTouch(true), { capture: true, passive: true });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) setTouch(false); });
let locked = false;
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === stage;
  // Escape takes the lock away without telling us about the key.
  if (locked && !now && view.look === 'eyes') shell.pause();
  locked = now;
});
addEventListener('mousemove', (e) => {
  // A phone tells of a mouse too, after each tap.
  if (touch) return;
  mouse.inside = true;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (shell.now !== 'play' || view.look !== 'eyes' || watched !== ME) return;
  const k = 0.00044 * chosen.sens * (me().zoom ? GUNS[me().hand].zoom! / 67 : 1);
  // Some browsers report one huge jump when the lock begins.
  if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
  yaw += e.movementX * k;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - e.movementY * k));
});
document.addEventListener('mouseleave', () => { mouse.inside = false; });
stage.addEventListener('mousedown', (e) => {
  if (shell.now !== 'play' || touch) return;
  e.preventDefault();
  stage.focus();
  sound.wake();
  if (view.look === 'eyes') lock();
  if (me().hp <= 0) { nextWatched(); return; }
  if (e.button === 2) mouse.right = true; else mouse.down = true;
});
addEventListener('mouseup', (e) => { if (e.button === 2) mouse.right = false; else mouse.down = false; });
addEventListener('contextmenu', (e) => e.preventDefault());

function order(what: Buy): void {
  const p = me();
  if (p.money < sim.price(p, what) || sim.owns(p, what)) { sound.play('no'); return; }
  once.buy = what;
  // Back to the shelves, except where one takes several things.
  if (what in GUNS && !isToss(what)) shelf = null;
}
function nextWatched(): void {
  const mates = sim.s.people.filter((p) => p.team === us() && p.hp > 0);
  if (mates.length) watched = (mates.find((p) => p.id > watched) ?? mates[0]).id;
}

/** Turns keys and mouse into what the player's person does. */
function input(): Input {
  const p = me(), i = idle(yaw);
  // In the shop the gamepad chooses there.
  const shopping = inShop(), does = (b: Parameters<typeof pad.down>[0]): boolean => !shopping && pad.down(b), walks = (pad.active || touch) && !shopping, stick = touch ? pushed() : pad.left;
  const ahead = walks ? -stick.y : +keys.down('up') - +keys.down('down'), right = walks ? stick.x : +keys.down('right') - +keys.down('left');
  if (view.look === 'eyes') {
    i.mx = Math.sin(yaw) * ahead + Math.cos(yaw) * right;
    i.mz = -Math.cos(yaw) * ahead + Math.sin(yaw) * right;
    i.pitch = pitch;
  } else {
    i.mx = right;
    i.mz = -ahead;
    if (aim) {
      yaw = Math.atan2(aim[0] - p.x, -(aim[1] - p.z));
      // The mouse gives a direction only. Up and down is found for the player: at the body of
      // whoever stands in that direction, otherwise level across the ground.
      const y = sim.eye(p), d = Math.max(2.5, hyp(aim[0] - p.x, aim[1] - p.z));
      let best = 0.35, tilt = Math.atan2(0.75 - y, d);
      for (const o of sim.s.people) {
        if (o.team === p.team || o.hp <= 0 || !view.visible(o.id)) continue;
        const dx = o.x - p.x, dz = o.z - p.z, far = hyp(dx, dz), along = dx * Math.sin(yaw) - dz * Math.cos(yaw), off = Math.abs(dx * Math.cos(yaw) + dz * Math.sin(yaw));
        if (along < 0 || off / Math.max(1, far * 0.35) > best) continue;
        best = off / Math.max(1, far * 0.35);
        const low = clear(p.x, y, p.z, o.x, o.y + 0.6, o.z);
        tilt = Math.atan2(o.y + (o.duck ? 0.5 : low ? 0.7 : 1.05) - y, far);
      }
      i.pitch = isToss(p.hand) ? throwAt(hyp(aim[0] - p.x, aim[1] - p.z), !mouse.right && !does('zoom'), y) : tilt - p.kick * 0.6;
    }
    i.yaw = yaw;
  }
  i.fire = mouse.down || does('fire');
  i.zoom = mouse.right || does('zoom');
  i.use = keys.down('use') || does('use');
  i.reload = keys.down('reload') || does('reload');
  i.duck = keys.down('duck') || does('duck');
  // Pushed lightly, the stick walks without a sound.
  i.walk = keys.down('walk') || (walks && hyp(ahead, right) < 0.6);
  if (touch) {
    const g = GUNS[p.hand];
    i.use = now.has('use');
    i.reload = now.has('reload');
    i.duck = ducks;
    // What is no scope is one press each.
    i.zoom = g.zoom ? zooms : now.has('zoom');
    i.fire = view.look === 'eyes' ? now.has('fire') : shoots;
    const own = view.look === 'eyes' ? !i.fire && chosen.auto && onTarget() : shoots && !isToss(p.hand);
    // A gun that does not go on by itself is pressed again and again.
    if (own) i.fire = !!g.auto || sim.tick % 8 < 4;
  }
  Object.assign(i, once);
  once = {};
  return i;
}

// ---- what is on the screen besides the scene ---------------------------------------------------
let hurtT = 0, hitT = 0, fromT = 0, fromAt = 0, beepT = 0;
const banner = new Notice<[string, string]>((n) => { if (n) { $('big').textContent = n[0]; $('small').textContent = n[1]; } });
function say(words: [string, string], secs: number): void { banner.say(words, secs); }
const icon = (gun: string): HTMLCanvasElement => { const p = picture(gun); return canvas(p.width, p.height, (g) => g.drawImage(p, 0, 0)); };

function hear(e: Event): void {
  const ear = sim.s.people[watched];
  const at = (what: string, x: number, z: number, loud: number, far: number, tune = 1): void => {
    const dx = x - ear.x, dz = z - ear.z, d = hyp(dx, dz);
    if (d > far) return;
    // From above, left and right are those of the map.
    const turn = view.look === 'eyes' ? (watched === ME ? yaw : ear.yaw) : 0;
    const side = d < 0.5 ? 0 : (dx * Math.cos(turn) + dz * Math.sin(turn)) / d;
    sound.play(what, loud * (1 - d / far) ** 1.6, side * 0.85, d > 1 && cast(ear.x, 1, ear.z, dx / d, 0, dz / d, d, true) < d - 0.01, tune);
  };
  const by = 'id' in e ? sim.s.people[e.id] : null;
  switch (e.t) {
    case 'shot': { const g = GUNS[e.gun], hush = g.mag > 0 && sim.quiet(by!); at(hush ? 'hush' : g.noise, e.x, e.z, 1, hush || !g.mag ? 9 : 38, g.tone); break; }
    case 'step': at('step', by!.x, by!.z, e.id === watched ? 0.35 : 1, 11); break;
    case 'jump': case 'reload': case 'take': case 'plant': case 'unplug': at(e.t, by!.x, by!.z, 1, 10); break;
    case 'load': at('load', by!.x, by!.z, 1, 16); break;
    case 'switch': if (e.id === ME) sound.play('switch'); break;
    case 'white': case 'smoke': at(e.t, e.x, e.z, 1, 26); break;
    case 'bounce': at('bounce', e.x, e.z, 0.8, 12); break;
    case 'dry': if (e.id === ME) sound.play('dry'); break;
    case 'boom': at(e.big ? 'blast' : 'boom', e.x, e.z, 1, e.big ? 80 : 30); break;
    case 'set': sound.play('set'); break;
    case 'bought': if (e.id === ME) sound.play('buy'); break;
    case 'live': sound.play('live'); break;
    case 'end': sound.play(sim.teamOf(e.side) === us() ? 'win' : 'lose'); break;
    case 'hit':
      if (e.id === ME) sound.play('hurt'); else if (e.by === ME) sound.play(e.head ? 'head' : 'hit');
      break;
    case 'kill': at('fall', by!.x, by!.z, 1, 18); if (e.by === ME) sound.play('kill'); break;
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
  } else if (e.t === 'kill') {
    const li = document.createElement('li'), o = sim.s.people[e.id];
    const who = (p: Person): HTMLElement => { const s = document.createElement('span'); s.textContent = name(p); s.className = TEAM[side(p.team)]; return s; };
    if (e.by >= 0) li.append(who(sim.s.people[e.by]), icon(e.gun));
    else li.append(S.bomb);
    if (e.head) { const h = document.createElement('em'); h.textContent = S.head; li.append(h); }
    li.append(who(o));
    if (e.by === ME || e.id === ME) li.className = 'me';
    $('feed').append(li);
    if ($('feed').children.length > 7) $('feed').firstElementChild!.remove();
    setTimeout(() => li.remove(), 6000);
    if (e.id === ME) { shopOpen = false; setTimeout(() => { if (me().hp <= 0 && watched === ME) nextWatched(); }, 1300); }
    else if (e.id === watched) setTimeout(() => { if (sim.s.people[watched].hp <= 0) nextWatched(); }, 900);
  } else if (e.t === 'round') {
    ducks = zooms = false;
    watched = ME;
    yaw = me().yaw;
    pitch = 0;
    shopOpen = true;
    shelf = null;
    const swapped = sim.s.round === sim.rules.swap + 1;
    const [big, small] = sideText();
    say([swapped ? S.swapped(big) : S.round(sim.s.round), small], 3.5);
  } else if (e.t === 'live') { shopOpen = false; say([S.go, ''], 1); }
  else if (e.t === 'set') say([S.set(e.site), sim.side(me()) === 'raid' ? S.setRaid : S.setGuard(RULES.bomb)], 3);
  else if (e.t === 'end') {
    const why = { blast: S.blast, unplugged: S.unplugged, dead: e.side === 'raid' ? S.guardsDown : S.raidersDown, time: S.time }[e.why];
    say([sim.teamOf(e.side) === us() ? S.roundWon : S.roundLost, why], 4);
  } else if (e.t === 'over') setTimeout(() => { if (sim.s.phase === 'over' && (shell.now === 'play' || live)) finish(); }, 300);
}

let radarT = 0, shopKey = '', beltKey = '', topKey = '';
function hud(dt: number): void {
  const { s } = sim, p = s.people[watched], own = me();
  const text = (id: string, v: string): void => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  text('hp', String(p.hp));
  text('armor', p.helmet && p.armor > 0 ? `${p.armor} ⛑` : String(p.armor));
  text('money', `◆ ${p.money}`);
  const set = s.bomb.state === 'set' && s.phase === 'live', t = Math.max(0, set ? s.bomb.t : s.t);
  text('clock', set ? S.bombT(Math.ceil(t)) : s.phase === 'end' || s.phase === 'over' ? S.over : `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`);
  $('clock').classList.toggle('hot', set || (s.phase === 'live' && t < 15));
  const alive = (team: 0 | 1): boolean[] => s.people.filter((q) => q.team === team).map((q) => q.hp > 0);
  const key = `${s.score}${alive(0)}${alive(1)}${s.swapped}${us()}`;
  if (key !== topKey) {
    topKey = key;
    for (const [id, team] of [['ours', us()], ['theirs', (1 - us()) as 0 | 1]] as const) {
      const e = $(id);
      e.className = `team ${TEAM[side(team)]}`;
      e.querySelector('b')!.textContent = String(s.score[team]);
      const up = alive(team);
      e.querySelector('.dots')!.innerHTML = up.length > 5 ? S.left(up.filter(Boolean).length) : up.map((a) => `<i class="${a ? 'up' : ''}"></i>`).join('');
    }
  }
  board();
  const a = p.ammo[p.hand];
  const key2 = `${p.hand}${a?.mag}/${a?.spare}/${p.main}/${p.pistol}/${Object.values(p.bag)}/${a?.alt}/${p.night}${night}/${p.reload > 0}/${p.tool}/${s.bomb.state === 'held' && s.bomb.by === p.id}/${watched}/${pad.active}${pad.kind}${touch}`;
  if (key2 !== beltKey) {
    beltKey = key2;
    $('ammo').innerHTML = `<small>${T[p.hand][0]}${a?.alt ? (GUNS[p.hand].alt === 'quiet' ? S.quiet : S.burst) : ''}</small> ${p.reload > 0 ? `<b>${S.reload}</b>` : a ? `<b>${a.mag}</b> <small>/ ${a.spare}</small>` : isToss(p.hand) ? `<b>${p.bag[p.hand]}</b>` : ''}`;
    const belt = $('belt');
    belt.textContent = '';
    const line = (n: string, gun: GunId | null, words: string): void => { const d = document.createElement('div'); if (gun === p.hand) d.className = 'in'; if (gun) d.classList.add('gun'); d.append(words ? words : icon(gun!), n); belt.append(d); };
    if (s.bomb.state === 'held' && s.bomb.by === p.id) line('', null, S.carrying);
    if (p.tool) line('', null, S.hasTool);
    if (p.main) line('1', p.main, '');
    if (p.night && !touch) line('', null, held(night ? S.nightOn : S.nightOff));
    line('2', p.pistol, '');
    line('3', 'hammer', '');
    for (const k of TOSSES) if (p.bag[k]) line(p.bag[k] > 1 ? `4  ×${p.bag[k]}` : '4', k, '');
  }

  // The cross opens as far as the next shot may stray.
  const cross = $('cross'), eyes = view.look === 'eyes';
  cross.hidden = !eyes || (p.zoom && !!GUNS[p.hand].blind) || p.hp <= 0 || p.white > 1;
  if (!cross.hidden) {
    const gap = 4 + (Math.tan(sim.error(p)) / Math.tan((70 / 2) * (Math.PI / 180))) * (innerHeight / 2);
    const [l, r, u, d] = cross.children as unknown as HTMLElement[];
    l.style.left = `${-gap - 10}px`; r.style.left = `${gap}px`; u.style.top = `${-gap - 10}px`; d.style.top = `${gap}px`;
    cross.classList.toggle('hit', hitT > 0);
  }
  $('scope').hidden = !(eyes && p.zoom && GUNS[p.hand].blind && p.hp > 0);
  // A page that does not answer: white, then slowly back.
  $('white').style.opacity = String(p.hp > 0 ? Math.min(1, p.white / 1.6) : 0);
  $('stuck').style.opacity = p.white > 1 ? '1' : '0';
  if (!own.night) night = false;
  view.night = night && watched === ME && own.hp > 0;
  $('night').hidden = !view.night;
  // In the middle of a cloud one sees little more than grey.
  const mist = view.night || !eyes ? 0 : Math.max(0, ...s.clouds.map((c) => (sim.wide(c) - hyp(c.x - p.x, c.z - p.z)) * 1.6));
  $('mist').style.opacity = String(Math.min(0.93, mist));
  hitT -= dt; banner.step(dt); hurtT -= dt; fromT -= dt * 0.8;
  $('mid').style.opacity = String(Math.min(1, banner.left * 2));
  $('hurt').style.opacity = String(Math.max(0, hurtT * 1.4) + (own.hp > 0 && own.hp < 25 ? 0.25 : 0));
  $('from').style.opacity = String(Math.max(0, fromT));
  $('from').style.transform = `rotate(${fromAt - (eyes ? yaw : 0)}rad)`;

  const bar = $('work'), g = GUNS[p.hand];
  const full = p.work > 0 ? p.work / (sim.side(p) === 'raid' ? RULES.plant : sim.unplugTime(p)) : p.load > 0 ? p.load : g.reload && p.reload > 0 ? 1 - p.reload / g.reload : 0;
  bar.hidden = full <= 0;
  if (full > 0) (bar.firstElementChild as HTMLElement).style.width = `${Math.min(100, full * 100)}%`;

  let tip = '';
  const b = s.bomb;
  if (own.hp <= 0) tip = watched === ME ? S.down : (touch ? S.seeing : S.watching)(name(p));
  else if (s.phase === 'live' && own.work <= 0) {
    const drop = sim.dropNear(own);
    if (b.state === 'held' && b.by === ME && siteAt(own.x, own.z)) tip = S.plant;
    else if (b.state === 'set' && sim.side(own) === 'guard' && hyp(b.x - own.x, b.z - own.z) < 1) tip = S.unplug;
    else if (drop && drop.gun !== own.main) tip = S.swap(T[drop.gun][0]);
  }
  $('tip').hidden = !tip;
  text('tip', held(tip));

  const open = inShop();
  $('shop').hidden = !open;
  if (body.classList.contains('shopping') !== open) { body.classList.toggle('shopping', open); thumbs.clear(); }
  if (touch) buttons();
  if (open) {
    text('purse', `◆ ${own.money}`);
    const k = `${own.money}${own.main}${own.pistol}${Object.values(own.bag)}${own.armor}${own.helmet}${own.tool}${own.night}${shelf}${sim.side(own)}${pad.active}${pad.kind}${touch}`;
    if (k !== shopKey) { shopKey = k; stock(own); stand(); }
  }
  if ((radarT -= dt) <= 0) { radarT = 0.06; radar(p); }
  if (set) { beepT -= dt; if (beepT <= 0) { beepT = b.t < 10 ? 0.35 : 1; const d = hyp(b.x - p.x, b.z - p.z); sound.play('beep', Math.max(0, 1 - d / 26)); } }
}

let stood: number | null = null;
/** With a gamepad, another shelf begins at its first thing, and coming back at the shelf one has been to. */
function stand(): void {
  if (pad.active && shelf !== stood) ($('goods').querySelectorAll<HTMLElement>('button:not([disabled])')[shelf === null ? stood! : 0])?.focus();
  stood = shelf;
}
const GEAR: Partial<Record<Buy, string>> = { armor: '🛡', helmet: '⛑', tool: '🔧', night: '🌙' };
/** Fills the shop: its shelves, or what stands on the open one. */
function stock(own: Person): void {
  const goods = $('goods');
  goods.textContent = '';
  goods.className = shelf === null ? 'shelves' : '';
  const on = shelf === null ? '' : SHELF[SHELVES[shelf][0]];
  text2('where', pad.active ? io.named(shelf === null ? S.padShop : S.padShelf(on)) : touch ? (shelf === null ? S.touchShop : S.touchShelf(on)) : shelf === null ? S.shop : S.shelf(on));
  const card = (n: number, title: string, note: string, price: string, pics: Buy[], act: () => void, right?: string): HTMLButtonElement => {
    const el = document.createElement('button'), label = document.createElement('span'), small = document.createElement('small'), about = document.createElement('i'), row = document.createElement('div');
    for (const what of pics) { const g = GEAR[what]; if (g) { const q = document.createElement('b'); q.textContent = g; row.append(q); } else row.append(icon(what)); }
    label.innerHTML = `<kbd>${n}</kbd>${title}`;
    small.textContent = price;
    about.textContent = held(note, right);
    el.append(row, label, small, about);
    el.addEventListener('mousedown', (e) => { e.preventDefault(); act(); });
    // A gamepad only clicks, which counts no presses of a mouse.
    el.addEventListener('click', (e) => { if (!e.detail) act(); });
    goods.append(el);
    return el;
  };
  if (shelf === null) {
    SHELVES.forEach(([id], n) => {
      const all = goodsOf(n), least = Math.min(...all.map((g) => sim.price(own, g)));
      const el = card(n + 1, SHELF[id], '', S.from(least), id === 'gear' ? ['errorNade', 'whitePage', 'mosaic'] : all.slice(-2), () => { shelf = n; });
      if (own.money < least) el.classList.add('dear');
    });
    return;
  }
  goodsOf(shelf).forEach((what, n) => {
    const has = sim.owns(own, what), price = sim.price(own, what), many = isToss(what) && own.bag[what] ? S.bag(own.bag[what]) : '';
    const el = card(n + 1, T[what][0], T[what][1], has ? (isToss(what) ? S.full : S.have) : `◆ ${price}${many}`, [what], () => order(what), what in GUNS ? rightDoes(what as GunId) : undefined);
    el.disabled = has || own.money < price;
    if (has) el.classList.add('own');
  });
  card(0, S.back, '', '', [], () => { shelf = null; }).classList.add('back');
}
const text2 = (id: string, v: string): void => { $(id).textContent = v; };

/** With `?minds` behind the address the small map shows what the computer's players see, where they go and where they believe somebody to be. For us, and only alone. */
const MINDS = new URLSearchParams(location.search).has('minds');
/** The map without anybody on it, drawn once. */
let plan: HTMLCanvasElement | null = null;
const spotted = new Map<number, number>();
function radar(p: Person): void {
  const c = $<HTMLCanvasElement>('radar').getContext('2d')!, h = 296, k = Math.min(400 / W, h / H), x0 = (400 - W * k) / 2, y0 = (h - H * k) / 2;
  plan ??= canvas(400, h, (g) => {
    g.translate(x0, 0);
    g.fillStyle = '#4b5a80';
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (!isWall(x, z)) g.fillRect(x * k, y0 + z * k, k + 0.4, k + 0.4);
    g.fillStyle = '#27314e';
    for (const r of COVER) g.fillRect(r.x * k, y0 + r.z * k, r.w * k, r.d * k);
    g.fillStyle = '#ffcf4d';
    g.font = 'bold 34px system-ui';
    g.textAlign = 'center';
    for (const [n, r] of Object.entries(SITES)) g.fillText(n, (r.x + r.w / 2) * k, y0 + (r.z + r.d / 2) * k + 12);
  });
  c.clearRect(0, 0, 400, h);
  c.drawImage(plan, 0, 0);
  c.save();
  c.translate(x0, 0);
  const dot = (x: number, z: number, color: string, r = 7): void => { c.fillStyle = color; c.beginPath(); c.arc(x * k, y0 + z * k, r, 0, 7); c.fill(); };
  const { s } = sim;
  // Enemies show while a teammate sees them, and a moment longer.
  for (const o of s.people) {
    if (o.team === us()) continue;
    if (o.hp > 0 && s.people.some((q) => q.team === us() && q.hp > 0 && Math.cos(Math.atan2(o.x - q.x, -(o.z - q.z)) - q.yaw) > 0.5 && clear(q.x, sim.eye(q), q.z, o.x, o.y + 1, o.z) && !sim.smoked(q.x, q.z, o.x, o.z))) spotted.set(o.id, 1);
    const left = (spotted.get(o.id) ?? 0) - 0.07;
    spotted.set(o.id, o.hp > 0 ? left : 0);
    if (left > 0 && o.hp > 0) dot(o.x, o.z, TEAM_COLOR[1]);
  }
  for (const q of s.people) if (q.team === us() && q.hp > 0 && q !== p) dot(q.x, q.z, '#6fb4ff');
  const b = s.bomb, knows = sim.side(me()) === 'raid' || b.state === 'set';
  if (knows && (b.state === 'down' || b.state === 'set' || b.state === 'held')) { c.fillStyle = '#ffcf4d'; c.fillRect(b.x * k - (b.state === 'held' ? 4 : 8), y0 + b.z * k - (b.state === 'held' ? 14 : 6), b.state === 'held' ? 8 : 16, b.state === 'held' ? 6 : 12); }
  if (MINDS && !live) {
    c.save(); c.translate(0, y0); c.scale(k, k);
    for (const q of s.people) {
      const m = q.hp > 0 && (q.id !== ME || auto) ? bots.mind(q.id) : undefined;
      if (m) showMind(c, m, { x: q.x, y: q.z }, { w: { ...SKILLS[q.team === 0 ? 'normal' : chosen.level], far: bots.sight }, walls: ground, under: 1, path: m.path, turn: -Math.PI / 2, color: TEAM_COLOR[q.team === us() ? 0 : 1] });
    }
    c.restore();
  }
  const a = watched === ME ? yaw : p.yaw;
  c.save();
  c.translate(p.x * k, y0 + p.z * k);
  c.rotate(a);
  c.fillStyle = '#ffe14d';
  c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(-8, 9); c.fill();
  c.restore();
  c.restore();
}

// ---- the clock -----------------------------------------------------------------------------------
/** For films: the computer plays you too, and the view follows it. */
let auto = false;
/** Where the stick aims from above: at an enemy close to that line, if there is one. */
function aimed(): [number, number] {
  const p = me();
  yaw = Math.atan2(points.x, -points.z);
  const near = isToss(p.hand) ? null : target();
  return near && near.off < 0.16 ? [near.x, near.z] : [p.x + points.x * points.far, p.z + points.z * points.far];
}
/** What is seen and heard of a step. */
function happened(events: Event[]): void {
  view.tell(events, sim, watched);
  for (const e of events) notice(e);
  drops.owed += pay.made(value.made(sim.s, ME));
  drops.fall(null);
}
const frame = (secs: number): void => {
  music.scene(shell.now === 'play' || shell.now === 'paused' ? 'game' : null, shell.now === 'paused');
  command(secs);
  // Nobody can hold up the others.
  const on = shell.now === 'play';
  if (!sim || (!on && !(live && shell.now === 'paused' && !party!.alone))) return;
  const began = performance.now(), dt = Math.min(0.1, secs);
  if (touch && on) look(dt);
  if (on && view.look === 'eyes' && !locked && !touch && !pad.active && mouse.inside && watched === ME) {
    // No lock here: near the edge of the window the view keeps turning.
    const e = (mouse.x / innerWidth) * 2 - 1;
    if (Math.abs(e) > 0.75) yaw += Math.sign(e) * (Math.abs(e) - 0.75) * 10 * dt;
  }
  const fast = !live && me().hp <= 0 && sim.s.phase === 'live' && (keys.down('fast') || pad.pull('east') > 0.5 || now.has('fast')) ? 4 : 1;
  loop.steps(dt * fast, () => {
    if (touch && on) { press(); if (shell.now !== 'play' && !live) return; }
    aim = !on || view.look !== 'above' ? null : touch ? thumbed() : pad.active ? aimed() : view.point(mouse.x, mouse.y);
    if (live) { live.step(); keys.flush(); pad.flush(); return; }
    const all = bots.think(auto ? [] : [ME]);
    if (auto) aim = null;
    else if (me().hp > 0) all[ME] = input();
    else once = {};
    sim.step(all);
    happened(sim.events);
    keys.flush();
    pad.flush();
    if (auto) ({ yaw, pitch } = me());
  });
  let between = loop.between;
  if (live) { between = live.see(between); happened(news.splice(0)); }
  const p = sim.s.people[watched], own = watched === ME;
  view.draw(sim, watched, own ? yaw : p.yaw, own ? pitch : p.pitch, between, dt, own ? aim : null);
  hud(dt);
  if (!auto) rate(secs * 1000, performance.now() - began);
};
const loop = new Loop(frame, HZ, 0.3);

// ---- the words of the page --------------------------------------------------------------------------
/** What the page says about keys or buttons. */
function hints(): void {
  body.classList.toggle('gamepad', pad.active);
  body.classList.toggle('touch', touch);
  menu?.show();
}
/** Puts the words of this language into the page. */
function speak(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = S[el.dataset.t as 'title'];
  for (const b of $('set-size').querySelectorAll('button')) b.textContent = S.versus(Number(b.dataset.value));
  for (const b of $('set-length').querySelectorAll('button')) b.textContent = S.rounds(LENGTHS[b.dataset.value as Length].win);
  stage.setAttribute('aria-label', S.stage);
  hints();
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
  $('fps').hidden = !!hall;
  for (const el of document.querySelectorAll<HTMLElement>('[data-l]')) el.setAttribute('aria-label', S[el.dataset.l as 'title']);
}

// ---- the first panel ------------------------------------------------------------------------------
function choices(): void {
  const pick = <K extends 'level' | 'side' | 'length' | 'size'>(key: K, of: readonly (typeof chosen)[K][]): void => { new Choice<(typeof chosen)[K]>($(`set-${key}`), { of, was: chosen[key], change(v) { chosen[key] = v; save(); menu?.show(); } }); };
  pick('level', ['easy', 'normal', 'hard']);
  pick('side', ['raid', 'guard']);
  pick('length', ['short', 'long']);
  pick('size', SIZES);
  new Choice<Look>($('set-view'), { of: ['eyes', 'above'], was: chosen.look, change(v) { chosen.look = v; save(); } });
  new Choice<boolean>($('auto'), { of: [true, false], was: chosen.auto, change(v) { chosen.auto = v; save(); } });
  const maps = $('maps');
  const plan = (id: MapId): HTMLElement[] => {
    loadMap(id);
    const name = document.createElement('b'), about = document.createElement('small'), { theme } = MAPS[id];
    [name.textContent, about.textContent] = S.maps[id];
    // Its plan in its own colours, with the starts of both sides.
    return [canvas(232, 176, (g, w, h) => {
      const k = Math.min(w / W, h / H);
      g.fillStyle = theme.top;
      g.fillRect(0, 0, w, h);
      g.translate((w - W * k) / 2, (h - H * k) / 2);
      g.fillStyle = theme.floor;
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (!isWall(x, z)) g.fillRect(x * k, z * k, k + 0.4, k + 0.4);
      g.fillStyle = theme.sign;
      for (const r of COVER) g.fillRect(r.x * k, r.z * k, r.w * k, r.d * k);
      g.textAlign = 'center';
      g.font = 'bold 24px system-ui';
      for (const [n, r] of Object.entries(SITES)) { g.fillStyle = '#ffcf4d'; g.fillRect(r.x * k, r.z * k, r.w * k, r.d * k); g.fillStyle = '#1c2333'; g.fillText(n, (r.x + r.w / 2) * k, (r.z + r.d / 2) * k + 9); }
      g.fillStyle = '#1c2333';
      g.font = 'bold 15px system-ui';
      g.fillText(S.raidShort, (HOME.raid.x + HOME.raid.w / 2) * k, (HOME.raid.z + HOME.raid.d / 2) * k + 5);
      g.fillText(S.guardShort, (HOME.guard.x + HOME.guard.w / 2) * k, (HOME.guard.z + HOME.guard.d / 2) * k + 5);
    }), name, about];
  };
  new Choice<MapId>(maps, { of: Object.keys(MAPS) as MapId[], was: chosen.map, draw: plan, change(id) { chosen.map = id; save(); } });
  const animal = (i: number): HTMLCanvasElement => canvas(FRAME.w, 58, (g) => g.drawImage(sheet, 0, i * FRAME.h + 10, FRAME.w, 58, 0, 0, FRAME.w, 58));
  const who = (): void => { $('who').querySelector('canvas')!.replaceWith(animal(chosen.hero)); $('who').querySelector('b')!.textContent = heroName(CAST[chosen.hero]); };
  new Choice<number>($('cast'), {
    of: [...CAST.keys()], was: chosen.hero, name: (i) => heroName(CAST[i]), change(i) { chosen.hero = i; save(); who(); },
    draw: animal,
  });
  who();
  for (const id of ['start', 'anew', 'again']) $(id).addEventListener('click', () => begin(id === 'start' ? chosen.look : view.look));
  $('resume').addEventListener('click', () => shell.resume());
  $('flip').addEventListener('click', () => { setLook(view.look === 'eyes' ? 'above' : 'eyes'); shell.resume(); });
  // For the app around the game, whose back button stops it.
  $('pause').addEventListener('click', () => shell.pause());
  $('shut').addEventListener('click', () => { shopOpen = false; shelf = null; });
  for (const id of ['quit', 'other']) $(id).addEventListener('click', restart);
  const turns = $('sens').querySelector('input')!, turn = (n: number): void => { chosen.sens = Math.max(1, Math.min(15, n)); save(); turns.value = String(chosen.sens); };
  turn(chosen.sens);
  turns.addEventListener('input', () => turn(+turns.value));
  for (const b of document.querySelectorAll<HTMLElement>('[data-sens]')) b.addEventListener('click', () => turn(chosen.sens + Number(b.dataset.sens)));
}

sheet = new Image();
sheet.onload = () => {
  try { view = new View(stage); if (touch) view.stage.sharp = 0.8; } catch (e) { console.error(e); $('title').hidden = true; $('broken').hidden = false; return; }
  view.dress(sheet);
  choices();
  mods({ id: 'unpack', samples, mod, party, loop, sound: tuned, keys: ['unpack', 'unpack-keys', 'unpack-settings'], set: () => ({ unpack: chosen }) });
  menu = gameMenu({
    io, paused: '#paused', done: '#done',
    pages: { hero: ['角色', 'Character', 'Personnage', 'Figur', 'Personagem'], map: ['地图', 'Map', 'Carte', 'Karte', 'Mapa'], match: ['对局', 'Match', 'Partie', 'Partie', 'Partida'], view: ['视角', 'View', 'Vue', 'Ansicht', 'Visão'] },
    sum: () => [S.maps[chosen.map][0], S.versus(chosen.size), S[chosen.side], S.rounds(LENGTHS[chosen.length].win)],
    rules: () => [held(S.intro), `${S.mates} · ${S.foes}`, held(S.raidCarry), held(S.raidEscort), held(S.guardJob)],
  });
  resize();
  addEventListener('resize', resize);
  ruled(mod, Sim, ON);
  shell.show('title');
  loop.start();
};
speak();
sheet.src = sheetUrl;

/** For tests and for measuring. */
Object.assign(window, { unpack: { guide, party, get live() { return live; }, get ME() { return ME; }, get sim() { return sim; }, get state() { return shell.now; }, get look() { return view.look; }, get yaw() { return yaw; }, get pitch() { return pitch; }, get view() { return view; }, begin, summary, rates, face(y: number, p = 0) { yaw = y; pitch = p; }, watch(id: number) { watched = id; }, film(skip: number) { auto = true; loop.stop(); while (skip-- > 0) sim.step(bots.think([])); }, tick: frame, HZ, BODY, TEAM_COLOR } });
