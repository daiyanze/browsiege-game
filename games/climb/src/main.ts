// The page around the climb: the settings, the clock, keys, gamepad and thumbs, and the end.
import { mod } from './mod';
import { beside, mods, ruled } from '../../../shared/mods';
import samples from 'mods:climb';
import '../../../shared/content/saving';
import { Loop, Menu, Thumbs, keep, kept } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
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
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let sim: Sim;
let endIn = 0;
let tip = 0;
let tipIn = 0;
let lookIn = 0;
/** Steps for which a thumb on "climb" still counts. */
let grab = 0;
/** Friends at this table, when a lobby is around the page, and the race with them. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: () => show('title') });
let live: Live<Sim, Input> | null = null;
let names = new Map<number, string>();
const called = (r: Racer) => names.get(r.id) ?? T.names[r.hero];

// ---- what is kept: the settings and the best time for each height ------------------------------------
const last = kept('climb');
const whole = (v: unknown, least: number, most: number, or: number) => (Number.isInteger(v) && (v as number) >= least && (v as number) <= most ? (v as number) : or);
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
let racers = whole(last.racers, RACERS.least, RACERS.most, RACERS.most);
let floors: number = HEIGHTS.includes(last.floors as 30) ? (last.floors as number) : 30;
let level = whole(last.level, 0, LEVELS.length - 1, 1);
let limit = last.limit !== false;
const best: Record<string, number> = {};
for (const h of HEIGHTS) { const v = (last.best as Record<string, unknown> | undefined)?.[h]; if (typeof v === 'number' && v > 0) best[h] = v; }
const pay = new Pay();
const save = () => keep('climb', { hero, racers, floors, level, limit, best });

// ---- what the player does --------------------------------------------------------------------------
type Act = 'left' | 'right' | 'up' | 'down' | 'jump';
const thumbs = new Thumbs<Act>($('pad'), $('stick'), () => sound.wake(), 46, 0);
const io = inputs<Act, Act>({
  id: 'climb', lines: () => lines,
  keys: { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'jump' },
  pad: { south: 'jump', r1: 'jump', left: 'left', right: 'right', up: 'up', down: 'down' },
  on: () => mode === 'play',
  used: () => { if (touch) setTouch(false); },
  change: (lost) => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    skipName();
    if (lost && mode === 'play') pause();
  },
  pause: () => { if (mode === 'play') pause(); else if (mode === 'pause') go(); },
  mute: () => { sound.muted = !sound.muted; },
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'pause') go(); }; },
});
const { controls, keys, pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (mode === 'play' || $(mode).inert ? null : $(mode)), () => { if (guide.close() || party?.back()) return; if (mode === 'pause') go(); else if (mode === 'done') show('title'); else document.body.classList.remove('choosing'); });
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { touch = on; document.body.classList.toggle('touch', on); fit(); }
/** With a gamepad it says which button: none of those one plays with, because whoever comes up is still pressing jump. */
function skipName(): void { $('skip').textContent = pad.active ? `${pad.cap('north')} ${T.skip}` : T.skip; }
function fit(): void { stage.phone = touch; stage.fit(); }
// On the body and not on the window: an iPhone sends no touches into a frame in which only the window listens.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'Enter' && mode === 'play' && !$('skip').hidden) { e.preventDefault(); sim.stop(); }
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
function show(next: typeof mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  document.body.classList.remove('choosing');
  if (next !== 'play') { $('tip').hidden = true; $('skip').hidden = true; }
  if (next === 'title') settings();
  keys.clear(); thumbs.clear(); pad.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); if (sim.s.racers[mine_].done && !live) $('skip').hidden = false; loop.rest(); }
function pause(): void { show('pause'); $('on').focus(); }
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  save();
  if (party) return party.ready(hero, { racers, floors, level, limit });
  sim = new Sim({ seed, racers, floors, level, limit, hero });
  // The last level mixes everybody.
  pay.begin((['easy', 'normal', 'hard', 'normal'] as const)[level]);
  fresh();
}
/** A race with friends begins on every device at once. */
function together(deal: Deal<HeroId, Opts>): void {
  live = party!.playLive(online, () => (mode === 'play' ? read() : idle()), (events) => { sim.events = events; happened(); });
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
  go();
}

const portrait = (h: HeroId) => { const i = figures.picture(h).cloneNode() as HTMLImageElement; i.alt = ''; return i; };
const press = (box: HTMLElement, n: number) => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
function settings(): void {
  press($('heroes'), CAST.indexOf(hero));
  $('who').querySelector('img')!.src = figures.picture(hero).src;
  $('who').querySelector('b')!.textContent = T.names[hero];
  $<HTMLInputElement>('racers').value = `${racers}`;
  $('n-many').textContent = T.racers(racers);
  press($('floors'), HEIGHTS.indexOf(floors as 30));
  press($('levels'), level);
  press($('limit'), limit ? 0 : 1);
  $('n-best').textContent = best[floors] ? T.best(exact(best[floors])) : T.none;
  $('n-about').textContent = T.about(floors * PACE[level]);
  $('n-limit').textContent = limit ? T.limitOn : T.limitOff;
}
/** Where somebody ended who never got up. */
const reached = (r: Racer) => Math.min(sim.set.floors - (r.done ? 0 : 1), Math.floor(sim.tower.floorAt(r.y) + 0.02));
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  const { floors } = sim.set;
  scored({ g: 'climb', r: sim.rankOf(mine_) === 1 && sim.s.racers[mine_].done ? 'won' : 'lost', u: 'place', n: [sim.rankOf(mine_), sim.s.racers.length], m: String(floors), s: (sim.s.racers[mine_].done || sim.s.tick) / HZ, h: hero });
  const me = sim.s.racers[mine_];
  const rank = sim.rankOf(mine_);
  $('result').textContent = !me.done ? T.late : rank === 1 ? T.won : T.placed(rank);
  let story = me.done ? T.took(exact(me.done / HZ)) : T.reached(reached(me));
  if (me.done && !(best[floors] <= me.done / HZ)) { best[floors] = me.done / HZ; save(); story = T.record(exact(me.done / HZ)); }
  $('story').textContent = story;
  pay.prize(value.prize(sim, floors, mine_));
  pay.show($('story'));
  $('list').replaceChildren(...sim.ranking().map((r, n) => {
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
  show('done');
  $('done').scrollTop = 0;
  // The list may be longer than a phone: the player's own line in the middle of it.
  const [box, own] = [$('list'), $('list').querySelector<HTMLElement>('.mine')!];
  box.scrollTop = own.offsetTop - box.offsetTop - box.clientHeight / 2 + own.offsetHeight / 2;
  // Whoever was still jumping as it ended must not begin the next race with that.
  $('done').inert = true;
  setTimeout(() => { $('done').inert = false; if (mode === 'done') $('again').focus({ preventScroll: true }); }, 700);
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
  music.page('game');
  controls.read();
  if (pad.active && mode === 'play' && !$('skip').hidden && pad.pressed('north')) sim.stop();
  menu.read(dt);
  // With friends the race goes on while one looks at the pause page.
  if (mode !== 'play' && !(mode === 'pause' && live && !party!.alone)) return;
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
{
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
}

// ---- the start -----------------------------------------------------------------------------------------------
void figures.load(PICTURES as Record<HeroId, string[]>).then(() => {
  const click = (el: HTMLElement, fn: () => void) => el.addEventListener('click', () => { sound.wake(); sound.play('pick'); fn(); });
  $('heroes').replaceChildren(...CAST.map((h) => {
    const b = document.createElement('button');
    b.append(portrait(h));
    b.title = T.names[h];
    b.setAttribute('aria-label', T.names[h]);
    click(b, () => { hero = h; document.body.classList.remove('choosing'); settings(); });
    return b;
  }));
  $('floors').replaceChildren(...HEIGHTS.map((h) => { const b = document.createElement('button'); b.textContent = `${h}`; click(b, () => { floors = h; settings(); }); return b; }));
  [...$('levels').children].forEach((b, n) => click(b as HTMLElement, () => { level = n; settings(); }));
  [...$('limit').children].forEach((b, n) => click(b as HTMLElement, () => { limit = !n; settings(); }));
  const many = (n: number) => { racers = Math.max(RACERS.least, Math.min(RACERS.most, n)); settings(); };
  $('racers').addEventListener('input', () => many(+$<HTMLInputElement>('racers').value));
  click($('less'), () => many(racers - 1));
  click($('more'), () => many(racers + 1));
  click($('who'), () => document.body.classList.toggle('choosing'));
  for (const id of ['start', 'again', 'anew']) $(id).addEventListener('click', () => start());
  $('same').addEventListener('click', () => start(sim.set.seed));
  $('on').addEventListener('click', go);
  $('hold').addEventListener('click', pause);
  $('skip').addEventListener('click', () => sim.stop());
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { live = null; party?.done(); show('title'); });
  setTouch(touch);
  addEventListener('resize', fit);
  addEventListener('blur', () => { if (mode === 'play' && !touch && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
  // For the tests, which look at the state and cannot wait for a whole race, and for the film.
  Object.assign(globalThis, { climb: { guide, party, get live() { return live; }, get me() { return mine_; }, get sim() { return sim; }, get mode() { return mode; }, stage, frame, film() { loop.stop(); }, race(who: HeroId, seed: number) { hero = who; start(seed); } } });
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'climb', samples, mod, party, loop, sound, keys: ['climb', 'climb-keys'], set: () => ({ climb: { hero, racers, floors, level, limit } }), put: beside('#start', 'position:sticky;bottom:0') });
  guideButtons(io, '#on');
  loop.start();
});
