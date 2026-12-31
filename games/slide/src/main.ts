// The page around the road: picking a hero, steering with keys, mouse, finger or gamepad, the upgrades and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:slide';
import { Keys, Loop, Menu, Pad, ahead, keep, kept } from '../../../shared/engine';
import { Party, type Deal, type Race } from '../../../shared/online';
import { Drops, Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import team from 'virtual:team';
import { face, gunPic, itemPic, tier } from './art';
import * as value from './coins';
import { HALF, HZ, LEVELS, OWN, PART, PARTS, PLAYED, UPS, type GunId, type Hero, type Level, type UpId } from './data';
import { far, online } from './online';
import { View } from './render';
import { Sim, idle, type Input } from './sim';
import { heard, sound } from './sound';
import { T, cap, heroName, lang, name, readCaps } from './words';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
type Mode = 'title' | 'play' | 'pick' | 'paused' | 'done';
let mode: Mode = 'title', back: Mode = 'play';
let hero: Hero = 'croc', level: Level = 'normal';
let sim: Sim, view: View, sheet: HTMLImageElement, drops: Drops;
let endIn = 0, pickIn = 0, choice = -1, helpIn = 0;
const pay = new Pay();
const last = kept('slide');
if ((PLAYED as readonly string[]).includes(last.hero as string)) hero = last.hero as Hero;
if (LEVELS.includes(last.level as Level)) level = last.level as Level;

// ---- steering ------------------------------------------------------------------------
const playing = () => mode === 'play';
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
/** Where the finger wants the team to be. */
let to: number | null = null;
/** Where the mouse is in the window. What lies under it changes as the view moves along, so it is looked up at every step. */
let mouse: number | null = null;
let finger: { id: number; from: number; x: number } | null = null;
const keys = new Keys<'left' | 'right'>({ KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' }, playing, () => { mouse = null; if (touch) setTouch(false); });
const pad = new Pad({}, playing, (lost) => {
  if (pad.active) { sound.wake(); mouse = null; if (touch) setTouch(false); }
  document.body.classList.toggle('gamepad', pad.active);
  pad.caps();
  if (lost && (mode === 'play' || mode === 'pick')) pause();
});
const menu = new Menu(pad, () => party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (party?.back()) return; if (mode === 'paused') go(); else if (mode === 'done') show('title'); });
function setTouch(on: boolean): void { touch = on; document.body.classList.toggle('touch', on); view?.fit(); }

/** How many pixels of the finger are one unit of the road: about as many as on the screen, so the team stays under it. */
const reach = (): number => Math.max(12, (view.spot(1, 0)[0] - view.spot(0, 0)[0]) / 1.15);
const area = document.body;
// On the body and not on the window: Safari on a phone sends no touches into a framed page that only listens on its window.
area.addEventListener('touchstart', (e) => {
  if (!touch) setTouch(true);
  if (mode !== 'play' || finger || (e.target as HTMLElement).closest('button')) return;
  const f = e.changedTouches[0];
  sound.wake();
  mouse = null;
  finger = { id: f.identifier, from: sim.s.x, x: f.clientX };
  to = sim.s.x;
}, { passive: true });
area.addEventListener('touchmove', (e) => {
  const f = finger && Array.from(e.changedTouches).find((q) => q.identifier === finger!.id);
  if (!f || !finger) return;
  if (e.cancelable) e.preventDefault();
  const edge = HALF - 0.6, want = finger.from + (f.clientX - finger.x) / reach();
  to = Math.max(-edge, Math.min(edge, want));
  // At the edge the way back starts at once, not after all that went too far.
  if (want !== to) { finger.from = to; finger.x = f.clientX; }
}, { passive: false });
const lift = (e: TouchEvent) => { if (finger && Array.from(e.changedTouches).some((q) => q.identifier === finger!.id)) { finger = null; to = null; } };
area.addEventListener('touchend', lift);
area.addEventListener('touchcancel', lift);
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || Math.abs(e.movementX) + Math.abs(e.movementY) < 1) return;
  if (touch) setTouch(false);
  if (mode === 'play') mouse = e.clientX;
});
/** The three upgrades with the arrow keys, for those who do not reach for the numbers. */
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (party?.sheet) { if (e.code === 'Escape') party.back(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play' || mode === 'pick') pause(); else if (mode === 'paused') go(); return; }
  if (e.code === 'KeyM') { mute(); return; }
  if (mode === 'play') return;
  if (mode === 'pick' && !e.repeat) {
    const n = ['Digit1', 'Digit2', 'Digit3', 'KeyR'].indexOf(e.code), m = ['Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code);
    if (Math.max(n, m) >= 0) { choose(Math.max(n, m)); return; }
  }
  const way = WAYS[e.code];
  if (!way) return;
  const list = Array.from($(mode).querySelectorAll<HTMLElement>('button,a[href]')).filter((b) => b.getClientRects().length && !(b as HTMLButtonElement).disabled), now = document.activeElement as HTMLElement;
  e.preventDefault();
  (list.includes(now) ? ahead(list, now, way) : $(mode).querySelector<HTMLElement>('[data-first]') ?? list[0])?.focus();
});
/** Plays instead of the player, for tests and films. */
let driver: ((sim: Sim) => Input) | null = null;
function read(): Input {
  if (driver) return driver(sim);
  if (mode === 'pick') { const pick = choice; choice = -1; return { ...idle(), pick }; }
  const mx = pad.active ? pad.left.x + pad.pull('right') - pad.pull('left') : keys.axis('left', 'right');
  pad.flush(); keys.flush();
  return mx ? { ...idle(), mx: Math.max(-1, Math.min(1, mx)) } : { ...idle(), to: mouse === null ? to : view.across(mouse) };
}

// ---- screens ------------------------------------------------------------------------------
function show(next: Mode): void {
  mode = next;
  for (const id of ['title', 'pick', 'paused', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  document.body.classList.toggle('ingame', next !== 'title');
  keys.clear(); pad.clear();
  finger = null; to = null; mouse = null;
}
function go(): void {
  show(back);
  if (back === 'play') (document.activeElement as HTMLElement | null)?.blur(); else $('ups').querySelector('button')?.focus();
  loop.rest();
}
function pause(): void { back = mode === 'pick' ? 'pick' : 'play'; bag($('bag')); show('paused'); $('on').focus(); }
/** Friends at this table, when a lobby is around the page, and the race on one road with them. */
const party = Party.here<Hero, { level: Level }>({ game: online, begin: together, back: () => { away(); show('title'); }, lang: () => lang });
let race: Race | null = null, told = 0;
function together({ seed, opts }: Deal<Hero, { level: Level }>): void { race = party!.playRace(rivals); told = 0; level = opts.level; begin(seed); rivals(); }
function away(): void { if (!race) return; race = null; party!.done(); rivals(); }
/** Where the others are, on top while one plays and in full at the end. */
function rivals(): void {
  $('rivals').hidden = $('stand').hidden = !race;
  if (!race) return;
  const { order, first } = race;
  $('rivals').replaceChildren(...order.map((r) => { const e = document.createElement('span'), n = document.createElement('i'); e.classList.toggle('me', r.me); e.classList.toggle('gone', r.gone || r.out); n.style.background = r.color; e.append(n, `${r.name} ${r.far}%`); return e; }));
  $('stand').textContent = [first ? (first.done ? party!.first(first.id) : party!.longest(first.id)) : '', order.map((r, i) => `${i + 1}. ${r.name} ${r.done ? T.took(Math.floor(r.done / 60), Math.round(r.done) % 60) : `${r.far}%`}`).join(' · ')].filter(Boolean).join('\n');
}
function start(): void {
  sound.wake();
  keep('slide', { hero, level });
  if (party) { away(); party.ready(hero, { level }); return; }
  begin((Math.random() * 2 ** 31) | 0);
}
function begin(seed: number): void {
  sim = new Sim(seed, hero, level);
  pay.begin(level);
  drops.clear(); view.reset(); loop.reset();
  endIn = 0; choice = -1; helpIn = 7;
  $('help').textContent = '';
  for (const k of Object.keys(shown)) delete shown[k];
  $('mates').replaceChildren(); mates = arms = '';
  back = 'play';
  go();
}
function choose(n: number): void { if (mode === 'pick' && pickIn <= 0 && (n < 3 || sim.s.redraws > 0)) choice = n; }
/** The page of upgrades, with what comes next, so that the choice can go by it. */
function offer(): void {
  const { s } = sim, next = s.part < PARTS ? sim.ahead() : null, first = mode !== 'pick';
  $('next').textContent = next ? (() => { const friends = next.heroes.map(heroName).join(' · ') || T.friends, gun = T.guns[next.gun][0]; return next.left ? T.next(friends, gun) : T.next(gun, friends); })() : T.last;
  $('ups').replaceChildren(...s.offer.map((u, n) => {
    const b = document.createElement('button'), a = document.createElement('b'), d = document.createElement('span'), k = document.createElement('kbd'), have = document.createElement('i'), p = document.createElement('div');
    [a.textContent, d.textContent] = T.ups[u];
    k.textContent = String(n + 1); k.className = 'pc';
    have.textContent = '●'.repeat(s.ups[u] ?? 0) + '○'.repeat(UPS[u].top - (s.ups[u] ?? 0));
    b.dataset.up = u;
    p.className = 'icon'; p.append(itemPic(u));
    b.append(k, p, a, d, have);
    b.addEventListener('click', () => choose(n));
    return b;
  }));
  ($('redraw') as HTMLButtonElement).disabled = s.redraws <= 0;
  if (first) { pickIn = 0.35; show('pick'); }
  if (pad.active || !touch) $('ups').querySelector('button')!.focus();
}
/** What the player has got so far: weapons with their level, then items with how many of each. */
function bag(el: HTMLElement): void {
  const { s } = sim, tile = (pic: HTMLCanvasElement, name: string, about: string, n: string, color: string) => {
    const d = document.createElement('div'), t = document.createElement('p'), b = document.createElement('b'), i = document.createElement('i');
    b.textContent = name; i.textContent = n; i.style.background = color; t.append(b, about); d.title = `${name}: ${about}`; d.append(pic, i, t);
    return d;
  };
  el.replaceChildren(
    ...s.arms.map((a) => { const d = tile(gunPic(a.gun), T.guns[a.gun][0], T.guns[a.gun][1], T.level(a.lv), tier(a.lv)); d.className = 'arm'; return d; }),
    ...(Object.keys(s.ups) as UpId[]).map((u) => tile(itemPic(u), T.ups[u][0], T.ups[u][1], `×${s.ups[u]}`, '#c4b8ff')));
}
function finish(): void {
  const s = sim.s, won = s.phase === 'won', secs = Math.round(s.tick / HZ), far = Math.min(100, Math.floor((s.at / (PART * PARTS)) * 100));
  scored({ g: 'slide', r: won ? 'won' : 'lost', ...(won ? { u: 'time' as const, n: [secs] } : {}), m: level, s: secs, h: hero });
  $('done').dataset.end = won ? 'won' : 'lost';
  $('result').textContent = won ? T.won : T.lost;
  pay.prize(value.prize(s));
  const facts: [string, string][] = [[T.facts.time, T.took(Math.floor(secs / 60), secs % 60)], [T.facts.kills, String(s.kills)], [T.facts.team, s.team.map((m) => `${heroName(m.hero)} ${m.lv}`).join(' · ')], [T.facts.opened, String(s.opened)]];
  if (!won) facts.push([T.facts.part, s.boss ? T.boss : `${far}%`]);
  $('facts').replaceChildren(...facts.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  bag($('got'));
  pay.show($('coins'));
  show('done');
  $('again').focus();
}

// ---- words ------------------------------------------------------------------------------------
function mute(off = !sound.muted): void { sound.muted = off; $('sound').textContent = off ? T.soundOn : T.soundOff; }
/** `[A]` is a key and `{menu}` a button of a gamepad. */
function line(el: Element, text: string): void {
  el.replaceChildren(...text.split(/(\[.+?\]|\{.+?\})/).map((bit) => {
    if (!/^[[{]/.test(bit)) return bit;
    const k = document.createElement('kbd');
    if (bit[0] === '{') k.dataset.cap = bit.slice(1, -1); else k.textContent = cap(bit.slice(1, -1));
    return k;
  }));
}
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'intro'];
  for (const el of Array.from(document.querySelectorAll('[data-line]'))) line(el, T[(el as HTMLElement).dataset.line as 'keys']);
  $('name').textContent = document.title = name;
  $('pause').setAttribute('aria-label', T.paused);
  pad.caps();
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
  mute(sound.muted);
}

// ---- around the road ---------------------------------------------------------------------------
const shown: Record<string, string | number> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function width(id: string, share: number): void { const v = Math.round(Math.max(0, Math.min(1, share)) * 1000) / 10; if (shown[id] !== v) { shown[id] = v; $(id).style.width = `${v}%`; } }
let mates = '', arms = '';
function hud(dt: number): void {
  const { s } = sim, b = s.boss, now = s.team.map((m) => m.hero + m.lv).join(), held = s.arms.map((a) => a.gun + a.lv).join();
  width('hp', s.hp / sim.health);
  $('health').classList.toggle('low', s.hp < 30);
  put('hp-n', String(Math.ceil(s.hp)));
  put('bytes', String(pay.got));
  width('way', b ? b.hp / b.max : s.at / (PART * PARTS));
  put('goal', b ? T.boss : '');
  $('track').classList.toggle('boss', !!b);
  if (now !== mates) { mates = now; $('mates').replaceChildren(...s.team.map((m) => { const d = document.createElement('div'), i = document.createElement('i'); i.textContent = m.lv > 1 ? String(m.lv) : ''; i.style.color = tier(m.lv); d.setAttribute('aria-label', `${heroName(m.hero)} ${T.level(m.lv)}`); d.append(face(sheet, m.hero), i); return d; })); }
  if (held !== arms) { arms = held; $('gun').replaceChildren(...s.arms.map((a) => { const d = document.createElement('div'), i = document.createElement('i'); i.textContent = String(a.lv); d.style.setProperty('--tier', tier(a.lv)); d.setAttribute('aria-label', `${T.guns[a.gun][0]} ${T.level(a.lv)}`); d.append(gunPic(a.gun), i); return d; })); }
  const at = Math.round(((s.x + HALF - 0.6) / (2 * HALF - 1.2)) * 1000) / 1000;
  if (shown.knob !== at) { shown.knob = at; $('slider').style.setProperty('--at', String(at)); }
  if (helpIn > 0) { helpIn -= dt; if (!$('help').childNodes.length) { line($('help'), touch ? T.thumbs : pad.active ? T.pad : T.keys); pad.caps($('help')); } $('help').hidden = helpIn <= 0; }
}
/** The gun a hero starts with, on the first page. */
function starter(el: HTMLElement, gun: GunId): void { const b = document.createElement('b'); b.textContent = T.starts(T.guns[gun][0]); el.replaceChildren(gunPic(gun), b, ` ${T.guns[gun][1]}`); }
function command(dt: number): void {
  pad.read();
  if (party?.sheet) { menu.read(dt); return; }
  if (pad.pressed('menu')) { if (mode === 'play' || mode === 'pick') pause(); else if (mode === 'paused') go(); else start(); }
  else if (pad.pressed('view')) mute();
  else if (pad.pressed('north') && mode === 'pick') choose(3);
  else menu.read(dt);
}
function step(): void {
  sim.step(read());
  view.events(sim);
  for (const e of sim.events) {
    if (e.e === 'shot') sound.play(e.gun); else if (e.e !== 'coin' && heard(e.e)) sound.play(e.e);
    if (e.e === 'won' || e.e === 'lost') { race?.tell(far(sim.s), e.e === 'won', { more: sim.s.kills, out: e.e === 'lost' }); rivals(); }
    if (e.e === 'won') endIn = 2.4;
    if (e.e === 'lost') endIn = 1.1;
    if (e.e === 'hurt') { const f = $('hurt'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
    if (e.e === 'pick') offer();
    if (e.e === 'picked') { back = 'play'; go(); }
  }
  if (race && far(sim.s) !== told) { race.tell((told = far(sim.s)), false, { more: sim.s.kills }); rivals(); }
  // Coins fall where the foes were, and fly to the team by themselves.
  const coin = sim.events.filter((e) => e.e === 'coin'), n = pay.made(value.made(sim.s));
  drops.owed += n;
  for (const e of coin) if (e.e === 'coin') drops.fall(view.spot(e.x, e.y - sim.s.at, 0.5));
  if (n) sound.play('coin');
}
function turn(dt: number): void {
  command(dt);
  if (mode === 'title' || mode === 'paused' || !sim) return;
  if (mode === 'pick' && pickIn > 0) pickIn -= dt;
  if (mode === 'play' || mode === 'pick') {
    loop.steps(sim.s.phase === 'won' ? dt * 0.5 : dt, step);
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
  }
  hud(dt);
  view.draw(sim, dt, mode === 'play' ? loop.between : 1);
}
const loop = new Loop(turn, HZ);

// ---- the start ---------------------------------------------------------------------------------------
/** By its events and not by decode(), which never ends in some phone browsers. */
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('team')); i.src = src; });
void Promise.all([load(team), readCaps()]).then(([img]) => {
  sheet = img;
  say();
  view = new View($<HTMLCanvasElement>('stage'), sheet);
  drops = new Drops($('stage'), () => (sim ? view.spot(sim.s.x, 0, 1) : null));
  $('heroes').replaceChildren(...PLAYED.map((h) => {
    const b = document.createElement('button'), n = document.createElement('b');
    b.dataset.hero = h;
    n.textContent = heroName(h);
    b.append(face(sheet, h), n);
    b.addEventListener('click', () => { sound.wake(); sound.play('pick'); take(h); });
    b.addEventListener('dblclick', start);
    return b;
  }));
  const take = (h: Hero) => { hero = h; for (const b of Array.from($('heroes').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.hero === h)); $('about').textContent = T.heroes[h]; starter($('own'), OWN[h]); };
  take(hero);
  $('levels').replaceChildren(...LEVELS.map((l) => { const b = document.createElement('button'); b.textContent = T.levels[l]; b.dataset.level = l; b.addEventListener('click', () => { sound.wake(); sound.play('pick'); set(l); }); return b; }));
  const set = (l: Level) => { level = l; for (const b of Array.from($('levels').children) as HTMLElement[]) b.setAttribute('aria-pressed', String(b.dataset.level === l)); };
  set(level);
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('on').addEventListener('click', go);
  $('pause').addEventListener('click', pause);
  $('redraw').addEventListener('click', () => choose(3));
  $('sound').addEventListener('click', () => { sound.wake(); mute(); });
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { drops.clear(); away(); show('title'); });
  setTouch(touch);
  addEventListener('resize', () => view.fit());
  addEventListener('blur', () => { if (mode === 'play' && !touch) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'play' || mode === 'pick')) pause(); });
  // For the tests, which look at the state and cannot wait for a whole round.
  Object.assign(globalThis, { slide: { words: T, party, get race() { return race; }, get sim() { return sim; }, get mode() { return mode; }, set sim(v: Sim) { sim = v; }, view, turn, start, byHand(d: typeof driver) { loop.stop(); driver = d; } } });
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'slide', samples, mod, party, loop, sound, mute, keys: ['slide'], set: () => ({ slide: { hero, level } }) });
  loop.start();
});
