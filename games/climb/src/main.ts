// The page around the climb: the settings, the clock, keys, gamepad and thumbs, and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:climb';
import '../../../shared/content/saving';
import { effect, signal } from 'dicranum';
import { Loop, Thumbs, keep, kept } from '../../../shared/engine';
import { hands as inputs } from '../../../shared/content/inputs';
import { gameSettings } from '../../../shared/content/settings';
import { lines } from './guide';
import { climbMenu } from './menu';
import { CAST, type HeroId } from '../../../shared/content/cast';
import PICTURES from 'virtual:climbers';
import { Pay } from '../../../shared/content/pay';
import { HEIGHTS, HZ, LEVELS, RACERS } from './data';
import { Stage, figures } from './render';
import { Sim, idle, type Input, type Racer } from './sim';
import { music } from './music';
import { sound } from './sound';
import { T, clock, exact } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts } from './online';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
/** Which racer the player is: the first, but for a round with friends. */
let mine_ = 0;
/** About how long the first one takes for a floor, by level. For the settings, from games/climb/tools/balance.mjs. */
const PACE = [2.4, 2, 1.55, 1.6];
const stage = new Stage($<HTMLCanvasElement>('stage'));
let sim: Sim;
let endIn = 0;
let tip = 0;
let tipIn = 0;
let lookIn = 0;
/** Steps for which a thumb on "climb" still counts. */
let grab = 0;
/** Friends at this table, when a lobby is around the page, and the race with them. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: () => shell.show('title') });
let live: Live<Sim, Input> | null = null;
let names = new Map<number, string>();
const called = (r: Racer) => names.get(r.id) ?? T.names[r.hero];

// ---- what is kept: the settings and the best time for each height ------------------------------------
const last = kept('climb');
const whole = (v: unknown, least: number, most: number, or: number) => (Number.isInteger(v) && (v as number) >= least && (v as number) <= most ? (v as number) : or);
const click = () => { sound.wake(); sound.play('pick'); };
const among = <V,>(v: unknown, of: readonly V[], or: V) => (of.includes(v as V) ? (v as V) : or);
/** What is chosen on the title. */
const hero = signal<HeroId>(among(last.hero, CAST, 'badger'));
const racers = signal(whole(last.racers, RACERS.least, RACERS.most, RACERS.most));
const floors = signal(among<number>(last.floors, HEIGHTS, 30));
const level = signal(among(last.level, LEVELS.map((_, n) => n), 1));
const limit = signal(last.limit !== false);
let menus: ReturnType<typeof climbMenu> | undefined;
const best: Record<string, number> = {};
for (const h of HEIGHTS) { const v = (last.best as Record<string, unknown> | undefined)?.[h]; if (typeof v === 'number' && v > 0) best[h] = v; }
const pay = new Pay();
const chosen = () => ({ racers: racers.value, floors: floors.value, level: level.value, limit: limit.value });
const save = () => keep('climb', { hero: hero.value, ...chosen(), best });

// ---- what the player does --------------------------------------------------------------------------
type Act = 'left' | 'right' | 'up' | 'down' | 'jump';
const thumbs = new Thumbs<Act>($('pad'), $('stick'), () => sound.wake(), 46, 0);
// The menus hear a key before the engine does. It would close its own pause with Escape as well, and open its controls.
addEventListener('keydown', (e) => { if (menus?.menu.key(e) && (e.code === 'Escape' || io.controls.keys('guide').includes(e.code))) e.stopImmediatePropagation(); }, true);
const io = inputs<Act, Act>({
  id: 'climb', lines: () => lines,
  keys: { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'jump' },
  pad: { south: 'jump', r1: 'jump', left: 'left', right: 'right', up: 'up', down: 'down' },
  used: () => { if (touch) setTouch(false); },
  change: () => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    skipName();
  },
  settings: gameSettings('climb', [sound], () => { sound.wake(); sound.play('pick'); }), party,
  around: {
    // The menus are dicranum's and hear the player themselves, so the engine has nothing to go through there.
    screens: { title: document.createElement('div'), paused: document.createElement('div'), done: document.createElement('div') },
    alone: () => !live,
    change(now) {
      document.body.classList.toggle('playing', now === 'play');
      $('tip').hidden = true;
      $('skip').hidden = now !== 'play' || !sim.s.racers[mine_].done || !!live;
      thumbs.clear();
      if (now === 'play') loop.rest();
      menus?.show(now as 'title');
    },
    begin: () => start(),
  },
});
const { controls, keys, pad, guide, shell } = io;
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { touch = on; document.body.classList.toggle('touch', on); fit(); }
/** With a gamepad it says which button: none of those one plays with, because whoever comes up is still pressing jump. */
function skipName(): void { $('skip').textContent = pad.active ? `${pad.cap('north')} ${T.skip}` : T.skip; }
function fit(): void { stage.phone = touch; stage.fit(); }
// On the body and not on the window: an iPhone sends no touches into a frame in which only the window listens.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'Enter' && shell.now === 'play' && !$('skip').hidden) { e.preventDefault(); sim.stop(); }
});
function read(): Input {
  const i = idle();
  const held = thumbs.take();
  const down = (a: Act) => keys.down(a) || pad.down(a) || held.has(a);
  i.x = keys.axis('left', 'right') || Math.sign(+(held.has('right') || pad.down('right')) - +(held.has('left') || pad.down('left')));
  i.y = +down('up') - +down('down');
  if (pad.active) {
    const { x, y } = pad.left;
    if (!i.x && Math.abs(x) > 0.35) i.x = Math.sign(x);
    // Down only when it is meant: it drops through the ground.
    if (!i.y && y < -0.45) i.y = 1; else if (!i.y && y > 0.75) i.y = -1;
  }
  i.jump = down('jump');
  if (touch) {
    // With thumbs a short press on the way to a rope is enough, and once on it the climbing goes by itself until the jump.
    grab = held.has('up') ? Math.round(0.35 * HZ) : Math.max(0, grab - 1);
    if (grab || sim.s.racers[mine_].rope >= 0) i.y = 1;
  }
  keys.flush();
  pad.flush();
  return i;
}

// ---- screens ------------------------------------------------------------------------------------------
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  save();
  if (party) return party.ready(hero.value, chosen());
  sim = new Sim({ seed, ...chosen(), hero: hero.value });
  // The last level mixes everybody.
  pay.begin((['easy', 'normal', 'hard', 'normal'] as const)[level.value]);
  fresh();
}
/** A race with friends begins on every device at once. */
function together(deal: Deal<HeroId, Opts>): void {
  live = party!.playLive(online, () => (shell.now === 'play' ? read() : idle()), (events) => { sim.events = events; happened(); });
  ({ sim, mine: mine_ } = live);
  names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  stage.names = names;
  pay.begin((['easy', 'normal', 'hard', 'normal'] as const)[sim.set.level]);
  fresh();
}
function fresh(): void {
  stage.reset(sim);
  loop.reset();
  endIn = 0; lookIn = 0; grab = 0; tip = 0; tipIn = 3;
  news('');
  shell.show('play');
}

const portrait = (h: HeroId) => { const i = figures.picture(h).cloneNode() as HTMLImageElement; i.alt = ''; return i; };
/** What the end says beside its buttons. */
const result = signal(''), side = document.createElement('div'), told = document.createElement('p'), list = document.createElement('ol');
side.className = 'gm-side'; told.id = 'story'; list.id = 'list';
side.append(told, list);
/** Whoever was still jumping as it ended must not begin the next race with that. */
let still = false;
/** Where somebody ended who never got up. */
const reached = (r: Racer) => Math.min(sim.set.floors - (r.done ? 0 : 1), Math.floor(sim.tower.floorAt(r.y) + 0.02));
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  const { floors } = sim.set;
  scored({ g: 'climb', r: sim.rankOf(mine_) === 1 && sim.s.racers[mine_].done ? 'won' : 'lost', u: 'place', n: [sim.rankOf(mine_), sim.s.racers.length], m: String(floors), s: (sim.s.racers[mine_].done || sim.s.tick) / HZ, h: hero.value });
  const me = sim.s.racers[mine_];
  const rank = sim.rankOf(mine_);
  result.value = !me.done ? T.late : rank === 1 ? T.won : T.placed(rank);
  let story = me.done ? T.took(exact(me.done / HZ)) : T.reached(reached(me));
  if (me.done && !(best[floors] <= me.done / HZ)) { best[floors] = me.done / HZ; save(); story = T.record(exact(me.done / HZ)); }
  told.textContent = story;
  pay.prize(value.prize(sim, floors, mine_));
  pay.show(told);
  list.replaceChildren(...sim.ranking().map((r, n) => {
    const li = document.createElement('li');
    li.className = r.id === mine_ ? 'mine' : r.done ? '' : 'out';
    const [a, b, c] = [0, 1, 2].map(() => document.createElement('span'));
    a.textContent = `${n + 1}`;
    b.textContent = r.id === mine_ ? T.yours(T.names[r.hero]) : called(r);
    c.textContent = r.done ? exact(r.done / HZ) : T.unfinished(reached(r));
    li.append(a, portrait(r.hero), b, c);
    return li;
  }));
  sound.play(me.done && rank <= 3 ? 'won' : 'lost');
  still = true;
  shell.show('done');
  // The list may be longer than a phone: the player's own line in the middle of it.
  const own = list.querySelector('.mine')!.getBoundingClientRect(), all = side.getBoundingClientRect();
  side.scrollTop += own.top + own.height / 2 - all.top - all.height / 2;
  setTimeout(() => { still = false; if (shell.now !== 'done') return; $('done').inert = false; menus!.menu.first(); }, 700);
}

// ---- what happened, for the ears and in words ------------------------------------------------------------
function tell(): void {
  const me = sim.s.racers[mine_];
  for (const e of sim.events) {
    const mine = 'id' in e && (e.id === mine_ || ('by' in e && e.by === mine_));
    // Others are heard only from close by, and softly.
    const near = 'y' in e ? Math.max(0, 1 - Math.abs(e.y - me.y) / 700) : 1;
    switch (e.e) {
      case 'count': stage.say(e.n ? `${e.n}` : T.go, e.n ? 0.85 : 0.9); sound.play(e.n ? 'count' : 'go'); break;
      case 'hurry': sound.play('hurry'); break;
      case 'over': endIn = 1.2; break;
      case 'done': if (mine) { stage.say(T.top, 1.4); sound.play('won'); if (live) break; if (sim.s.phase === 'race' || sim.s.racers.some((r) => !r.done)) $('skip').hidden = false; } else sound.play('done', near * 0.5); break;
      case 'crack': case 'broke': { const d = Math.abs(sim.tower.pieces[e.piece].y - me.y); if (d < 500) sound.play(e.e, 1 - d / 700); break; }
      case 'whole': break;
      case 'warn': case 'shut': if (near) sound.play(e.e, near); break;
      case 'jump': case 'again': case 'land': case 'grab': if (mine) sound.play(e.e); break;
      default: if (mine) sound.play(e.e); else if (near && e.e !== 'fell') sound.play(e.e, near * 0.25);
    }
  }
  if (sim.s.left > 0 && sim.s.left <= 5 * HZ && sim.s.left % HZ === 0) sound.play('tick');
}
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
/** Whether "climb" is lit, because there is something to climb. */
let lit = false;
const news = (text: string) => put('news', text);
function hud(dt: number): void {
  const { s } = sim;
  const me = s.racers[mine_];
  const small = innerWidth < 700;
  if (touch) {
    const on = sim.canGrab(me);
    if (on !== lit) { lit = on; $('b-up').classList.toggle('near', on); }
  }
  put('time', clock((me.done || s.tick) / HZ));
  put('rank', small ? `${sim.rankOf(mine_)} / ${s.racers.length}` : T.rank(sim.rankOf(mine_), s.racers.length));
  if (s.left >= 0) {
    const n = Math.ceil(s.left / HZ);
    const first = s.racers.reduce((a, b) => (b.done && (!a.done || b.done < a.done) ? b : a));
    news(small ? T.hurryShort(n) : first.id === mine_ ? T.mine(n) : T.hurry(called(first), n));
  } else if (me.done) news(T.made(sim.rankOf(mine_)));
  if ((tipIn -= dt) <= 0) {
    // Each comes once, the last two only where there are such things. Then nothing more is in the way.
    const more = tip < T.tips.length - (sim.set.floors < 11 ? 2 : 0) && !me.done;
    $('tip').hidden = !more;
    if (more) { const up = touch ? T.upTouch : T.upKey(pad.active ? `${pad.cap('lstick')}↑` : io.key('W')); $('tip').textContent = T.tips[tip++].replace('{up}', up); }
    tipIn = 6;
  }
  if ((lookIn -= dt) > 0) return;
  lookIn = 0.25;
  const roomy = stage.left > 250;
  document.body.classList.toggle('roomy', roomy);
  if (!roomy) return;
  const order = sim.ranking();
  const at = order.indexOf(me);
  const rows = order.length <= 10 ? order : at < 8 ? order.slice(0, 10) : [...order.slice(0, 5), ...order.slice(Math.min(at - 2, order.length - 5), at + 3)];
  $('ahead').replaceChildren(...rows.map((r) => {
    const li = document.createElement('li');
    if (r === me) li.className = 'mine';
    const [a, b, c] = [0, 1, 2].map(() => document.createElement('span'));
    a.textContent = `${order.indexOf(r) + 1}`; b.textContent = r === me ? T.you : called(r); c.textContent = r.done ? exact(r.done / HZ) : T.floor(reached(r));
    li.append(a, portrait(r.hero), b, c);
    return li;
  }));
}

function frame(dt: number): void {
  // Not `music.page`, which keeps the pages it finds at first: those of these menus come and go.
  music.scene(shell.now === 'play' || shell.now === 'paused' ? 'game' : null, shell.now === 'paused');
  menus!.look(dt);
  if (pad.active && shell.now === 'play' && !$('skip').hidden && pad.pressed('north')) sim.stop();
  // With friends the race goes on while one looks at the pause page.
  if (shell.now !== 'play' && !(shell.now === 'paused' && live && !party!.alone)) return;
  loop.steps(dt, () => {
    const was = sim.s.phase;
    stage.remember(sim);
    if (live) return live.step();
    sim.step({ [mine_]: read() });
    if (was !== 'over') happened();
  });
  const between = live ? live.see(loop.between) : loop.between;
  // Ended from outside of a step, by whoever did not want to wait.
  if (sim.s.phase === 'over' && !endIn) endIn = live ? 1.2 : 0.01;
  if (endIn > 0 && (endIn -= dt) <= 0) return finish();
  hud(dt);
  stage.draw(sim, mine_, sim.s.phase === 'over' ? 1 : between, dt);
}
/** After every step, of this device or of the one that runs the race. */
function happened(): void {
  stage.events(sim, mine_);
  tell();
  pay.made(value.made(sim, sim.set.floors, mine_));
}
const loop = new Loop(frame, HZ);

// ---- the words of this language ---
for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = T[el.dataset.t as 'title'];
for (const el of document.querySelectorAll<HTMLElement>('[data-l]')) el.setAttribute('aria-label', T[el.dataset.l as 'title']);
// On the website, <html data-hall> says where the list of games is.
const hall = document.querySelector<HTMLAnchorElement>('a.hall')!;
if (document.documentElement.dataset.hall) { hall.hidden = false; hall.href = document.documentElement.dataset.hall; }

// ---- the start -----------------------------------------------------------------------------------------------
void figures.load(PICTURES as Record<HeroId, string[]>).then(() => {
  $('hold').addEventListener('click', () => shell.pause());
  $('skip').addEventListener('click', () => sim.stop());
  setTouch(touch);
  addEventListener('resize', fit);
  // For the tests, which look at the state and cannot wait for a whole race, and for the film.
  Object.assign(globalThis, { climb: { guide, party, get live() { return live; }, get me() { return mine_; }, get sim() { return sim; }, get mode() { return shell.now; }, stage, frame, film() { loop.stop(); }, race(who: HeroId, seed: number) { hero.value = who; start(seed); } } });
  ruled(mod, Sim, RULES);
  let button: HTMLButtonElement | null = null;
  mods({ id: 'climb', samples, mod, party, loop, sound: io.settings, keys: ['climb', 'climb-keys', 'climb-settings'], set: () => ({ climb: { hero: hero.value, ...chosen() } }), title: '#modhold', put: (b) => { button = b; $('modhold').append(b); } });
  const how = () => (touch ? T.upTouch : T.upKey(pad.active ? `${pad.cap('lstick')}↑` : io.key('W')));
  menus = climbMenu({
    io, chosen: { hero, racers, floors, level, limit }, portrait, climbs: how, mods: button, lead: $('modhold').querySelector('.lead')!, hall,
    about: () => `${T.about(floors.value * PACE[level.value])} · ${best[floors.value] ? T.best(exact(best[floors.value])) : T.none}`,
    end: { result, side, waits: () => still },
    start: () => start(), same: () => start(sim.set.seed), resume: () => shell.resume(), leave: () => { live = null; party?.done(); shell.show('title'); },
  });
  // Behind the menus lies a picture that is out of focus. Made small once and drawn large, it costs no filter in every picture.
  void $<HTMLImageElement>('behind').decode().then(() => { const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 64; c.height = 40; g.drawImage($<HTMLImageElement>('behind'), 0, 0, 64, 40); $('menus').style.setProperty('--gm-art', `url(${c.toDataURL()})`); });
  let first = true;
  effect(() => { hero.value; chosen(); if (first) first = false; else { click(); save(); } });
  shell.show('title');
  loop.start();
});
