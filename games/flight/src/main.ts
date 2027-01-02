// The page: the board with its planes, the die, the pages over it, and what is kept.
import { mod } from './mod';
import '../../../shared/content/saving';
import samples from 'mods:flight';
import FACES from 'virtual:faces';
import { Choice, Loop, Menu, Nudges, keep, kept, picture } from '../../../shared/engine';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { hyp } from '../../../shared/content/hyp';
import { hands as inputs } from '../../../shared/content/inputs';
import { gameMenu, type GameMenu } from '../../../shared/content/menu';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import { gameSettings } from '../../../shared/content/settings';
import { mods, ruled } from '../../../shared/mods';
import { Party, type Deal, type Moves } from '../../../shared/online';
import { SKILLS, choose } from './bots';
import { made, prize } from './coins';
import { lines } from './guide';
import { PAINT, board, flyer, sitAt, sky, spot, turned, type Flyer } from './look';
import { RULES } from './mods';
import { music } from './music';
import { TAKES, online, seatsOf, type Opts, type Round } from './online';
import { FLY, Game, HOME, STRETCH, dice, whole, type Act, type Leg, type State } from './rules';
import { sound } from './sound';
import { TONGUES, WORDS, type Lang } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const el = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const pictures = new Map<string, HTMLImageElement>();
const image = (h: HeroId, hit = false): HTMLImageElement => { const src = FACES[h][+hit]; let i = pictures.get(src); if (!i) { i = new Image(); i.src = src; pictures.set(src, i); } return i; };
const pic = (h: HeroId): HTMLImageElement => { const i = new Image(); i.src = FACES[h][0]; i.alt = ''; i.draggable = false; return i; };

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept('flight'), page = document.documentElement;
const LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
const tuned = gameSettings('flight', [sound], () => { sound.wake(); sound.play('pick'); }, { muted: last.muted === true });
let T = WORDS[lang];
/** `mine`: the seats of the people at this screen. */
interface Match { s: State; who: HeroId[]; mine: number[]; level: number; secs: number }
function left(m: unknown): Match | null {
  try { const x = m as Match; return whole(x.s) && x.who.length === 4 && x.who.every((h) => CAST.includes(h)) && x.mine.length > 0 && x.mine.every((p) => x.s.seats.includes(p)) && SKILLS[x.level] ? { ...x, secs: +x.secs || 0 } : null; } catch { return null; }
}
let match = left(last.match);
/** Everything that is chosen, as it is kept. */
const chosen = () => ({ level: level.value, sides: sides.value, people: people.value, planes: planes.value, take: take.value });
const save = () => keep('flight', { lang, hero: hero.value, ...chosen(), fast: fast.value, match });

// ---- the match now --------------------------------------------------------------------------------
let game: Game | null = null, who: HeroId[] = [], mine: number[] = [], skill = 1, secs = 0, paused = false;
const pay = new Pay();
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: away, lang: () => lang });
let moves: Moves<Round, Act> | null = null;
/** Who can be chosen: an index into `game.can`. */
let at = 0;
/** What is to be seen: one thing after the other. */
interface Show { t: number; secs: number; begin?(): void; run?(k: number): void; end?(): void }
let shows: Show[] = [], now: Show | null = null;
/** The planes as they are drawn. */
let air: Flyer[][] = [];
/** The die as it is drawn, and the seat it belongs to. */
let face = 0, rolling = false, news = '', wait = 0, over = false;
interface Puff { x: number; y: number; t: number; kind: 'puff' | 'star'; vx: number; vy: number; paint: string }
let puffs: Puff[] = [];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const live = () => !!game && !paused && !$('game').hidden && $('done').hidden;
const nameOf = (p: number): string => {
  const id = moves && [...moves.seat].find(([, s]) => s === p)?.[0];
  return id !== null && id !== undefined ? party!.nameOf(id) : mine.length > 1 && mine.includes(p) ? T.player(mine.indexOf(p) + 1) : mine.includes(p) ? T.you : T.name(who[p]);
};
const idle = () => !now && !shows.length;
/** Whether somebody at this screen has to do something. */
const mayAct = () => live() && idle() && !game!.over && (moves ? moves.free && game!.s.turn === moves.mine : mine.includes(game!.s.turn));
const choosing = () => mayAct() && game!.s.die > 0;

const rest = (seat: number, i: number): Flyer => {
  const g = game!, p = g.s.at[seat][i], [x, y] = spot(seat, p, i, g.s.planes), mates = p >= 1 && p < HOME ? g.s.at[seat].flatMap((q, k) => (q === p ? [k] : [])) : [i], k = mates.indexOf(i) - (mates.length - 1) / 2;
  // Inside the ring they look the way they fly.
  const [nx] = p >= 0 && p < HOME ? spot(seat, p + 1, i) : [x + 1];
  const home = p === HOME ? g.s.at[seat].slice(0, i).filter((q) => q === HOME).length : 0, [hx, hy] = p === HOME ? turned(seat, [(home - (g.s.planes - 1) / 2) * 0.42, -1.12]) : [0, 0];
  return { x: p === HOME ? hx : x + k * 0.3, y: p === HOME ? hy : y - k * 0.14, up: 0, left: nx < x - 0.1, tilt: 0, lit: false, at: false, seat, hit: false, size: p === HOME ? 0.62 : p < 0 ? 1.06 : 1 };
};
function settle(): void { air = [0, 1, 2, 3].map((s) => game!.s.at[s].map((_, i) => rest(s, i))); }
const show = (secs: number, x: Omit<Show, 't' | 'secs'> = {}) => shows.push({ t: 0, secs: secs * (fast.value ? 0.5 : 1), ...x });
const ease = (k: number) => k * k * (3 - 2 * k);
function burst(x: number, y: number, kind: Puff['kind'], paint: string, n: number): void { if (!calm.matches) for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + Math.random(), v = 1.2 + Math.random() * 1.6; puffs.push({ x, y, t: 0, kind, vx: Math.cos(a) * v, vy: Math.sin(a) * v, paint }); } }

/** Shows what was done last. */
function play(): void {
  const h = game!.heard!, seat = h.seat;
  if (!h.legs) {
    show(mine.includes(seat) ? 0.5 : 0.38, {
      begin() { rolling = true; news = ''; sound.play('roll'); draw(); },
      run(k) { const f = 1 + Math.floor(dice(game!.s.seed ^ 77, Math.floor(k * 9) + game!.s.n * 10) * 6); if (f !== face) { face = f; drawDie(); } },
      end() { rolling = false; face = h.die; sound.play(h.die === 6 ? 'six' : 'die'); news = h.what === 'stuck' ? T.stuck : h.what === 'three' ? T.three : ''; if (h.what !== 'go') sound.play('stuck', 0.6); draw(); },
    });
    show(h.what === 'go' ? (mine.includes(seat) ? 0.12 : 0.25) : h.what === 'three' ? 1.5 : 0.85);
    return;
  }
  const i = h.i!, f = air[seat][i];
  let from = h.from!;
  const glide = (secs: number, to: [number, number], high: number, tilt = 0) => {
    let x0 = 0, y0 = 0;
    show(secs, {
      begin() { x0 = f.x; y0 = f.y; if (Math.abs(to[0] - x0) > 0.1) f.left = to[0] < x0; f.size = 1; },
      run(k) { const e = ease(k); f.x = x0 + (to[0] - x0) * e; f.y = y0 + (to[1] - y0) * e; f.up = Math.sin(k * Math.PI) * high; f.tilt = tilt * Math.cos(k * Math.PI) * (f.left ? 1 : -1); },
      end() { [f.x, f.y] = to; f.up = f.tilt = 0; },
    });
  };
  const strike = (l: Leg, when: 'way' | 'end') => {
    const hits = l.hits.filter(([, , p]) => (l.how === 'fly' && p === STRETCH ? 'way' : 'end') === when);
    if (!hits.length) return;
    show(0.5, {
      begin() { sound.play('hit'); news = T.hit([...new Set(hits.map(([p]) => nameOf(p)))].join('、')); for (const [p, k] of hits) { air[p][k].hit = true; burst(air[p][k].x, air[p][k].y, 'puff', PAINT[p].main, 9); } if (hits.some(([p]) => mine.includes(p))) try { navigator.vibrate?.(60); } catch { /* Not here. */ } draw(); },
      run: (() => {
        const was = new Map<Flyer, [number, number]>();
        return (k: number) => { for (const [p, j] of hits) { const a = air[p][j]; if (!was.has(a)) was.set(a, [a.x, a.y]); const [x0, y0] = was.get(a)!, [x1, y1] = spot(p, game!.s.at[p][j] < 0 ? -1 : 0, j, game!.s.planes), e = ease(k); a.x = x0 + (x1 - x0) * e; a.y = y0 + (y1 - y0) * e; a.up = Math.sin(k * Math.PI) * 1.6; a.tilt = k * Math.PI * 4; } };
      })(),
      end() { for (const [p, j] of hits) Object.assign(air[p][j], rest(p, j)); },
    });
  };
  show(0.01, { begin() { news = ''; draw(); } });
  for (const l of h.legs) {
    if (l.how === 'out') { show(0.01, { begin() { sound.play('out'); news = T.out; draw(); } }); glide(0.45, spot(seat, 0), 0.7, 0.3); }
    if (l.how === 'walk') for (const p of l.to) { show(0.001, { begin: () => sound.play('step') }); glide(0.12, spot(seat, p), 0.22); }
    if (l.how === 'jump') { show(0.16, { begin() { sound.play('jump'); news = T.jump; draw(); } }); glide(0.36, spot(seat, l.to[0]), 1, 0.25); }
    if (l.how === 'fly') {
      const to = spot(seat, l.to[0]), mid: [number, number] = [(spot(seat, FLY)[0] + to[0]) / 2, (spot(seat, FLY)[1] + to[1]) / 2];
      show(0.16, { begin() { sound.play('fly'); news = T.fly; draw(); } });
      glide(0.4, mid, 0.9, 0.15); strike(l, 'way'); glide(0.4, to, 0.9, 0.15);
    }
    strike(l, 'end');
    from = l.to[l.to.length - 1];
  }
  if (from === HOME) show(0.6, { begin() { sound.play('home'); news = h.done ? T.done(nameOf(seat), h.done) : T.home; burst(f.x, f.y, 'star', PAINT[seat].main, 14); Object.assign(f, rest(seat, i)); draw(); } });
  show(0.12, { end() { settle(); } });
}

/** Does it, here and for the others, and shows it. */
function act(a: Act): void {
  const g = game!;
  if (moves ? !moves.act(a) : !g.act(g.s.turn, a)) return;
  done();
}
function done(): void {
  const g = game!;
  at = 0; wait = 0;
  if (!moves) { match = ended() ? null : { s: g.s, who, mine, level: skill, secs }; save(); }
  if (mine.length === 1) pay.made(made(g, mine[0]));
  play();
  draw();
}
/** The button: rolls, or sends the plane that is chosen. */
function press(): void {
  if (!mayAct()) return;
  act(game!.s.die ? { do: 'go', i: game!.can[Math.min(at, game!.can.length - 1)] } : { do: 'roll' });
}
function step(way: number): void { if (!choosing()) return; const n = game!.can.length; at = (at + way + n) % n; sound.play('pick'); light(); }
/** The next one in that direction on the screen. */
function towards([dx, dy]: readonly [number, number]): void {
  if (!choosing()) return;
  const s = game!.s.turn, can = game!.can, a = air[s][can[at]];
  let best = -1, least = Infinity;
  can.forEach((i, k) => { const b = air[s][i], x = b.x - a.x, y = b.y - a.y, on = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx); if (k !== at && on > 0.2 && on + off * 2 < least) { least = on + off * 2; best = k; } });
  if (best >= 0) { at = best; sound.play('pick'); light(); } else step(dx + dy > 0 ? 1 : -1);
}
/** Which planes can go. */
function light(): void {
  const on = choosing(), { turn } = game!.s, can = on ? game!.can : [];
  air.forEach((all, s) => all.forEach((f, i) => { f.lit = s === turn && can.includes(i); f.at = f.lit && can[at] === i; }));
}
const ended = () => game!.over || (!moves && mine.every((p) => game!.s.done.includes(p)));
/** What happens by itself. */
function tick(dt: number): void {
  for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  puffs = puffs.filter((p) => p.t < 0.6);
  if (!live()) return;
  const g = game!;
  secs += dt;
  for (let rest = dt; rest > 0;) {
    if (!now) { now = shows.shift() ?? null; if (!now) break; now.begin?.(); }
    const go = Math.min(rest, now.secs - now.t);
    now.t += go; rest -= Math.max(go, 1e-4);
    now.run?.(Math.min(1, now.t / now.secs));
    if (now.t >= now.secs - 1e-6) { now.end?.(); now = null; if (!shows.length) draw(); }
  }
  if (!idle()) return;
  // Once everybody at this screen is done, nobody has to watch the computer.
  if (ended()) { if ((wait += dt) > 0.7 && !over) finish(); return; }
  if (moves && !moves.free) {
    const d = moves.take();
    if (d) { if (d.seat < 0) { settle(); draw(); } else done(); }
    return;
  }
  const me = mayAct(), pace = fast.value ? 0.5 : 1;
  wait += dt;
  if (me) {
    if (!choosing() || g.can.length > 1) { if (wait - dt <= 0) { light(); draw(); } return; }
    // There is nothing to choose.
    if (wait > 0.16 * pace) act({ do: 'go', i: g.can[0] });
    return;
  }
  if (wait > (g.s.die ? 0.08 : 0.25) * pace) act(g.s.die ? { do: 'go', i: choose(g, moves ? moves.game.level : skill) } : { do: 'roll' });
}
/** For the tests: everything that is to be seen is over. */
function hurry(): void { for (let n = 0; n < 500 && (now || shows.length); n++) { now ??= shows.shift()!; if (!now.t) now.begin?.(); now.run?.(1); now.end?.(); now = null; } if (game) { settle(); draw(); } }

// ---- what is seen ---------------------------------------------------------------------------------
const canvas = $<HTMLCanvasElement>('board'), air2 = $<HTMLCanvasElement>('sky');
let still: HTMLCanvasElement | null = null, stillFor = '', time = 0;
/** Pixels of the canvas for one cell. */
let u = 1;
function paint(dt: number): void {
  time += dt;
  const d = picture.scale(), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (air2.width !== w || air2.height !== h) { air2.width = w; air2.height = h; }
  sky(air2.getContext('2d')!, w, h, calm.matches ? 0 : time * d);
  if ($('game').hidden) return;
  const r = canvas.getBoundingClientRect(), size = Math.round(Math.min(r.width, r.height) * d);
  if (!size) return;
  if (canvas.width !== size) canvas.width = canvas.height = size;
  u = size / 15.8;
  const key = `${size} ${game!.s.seats} ${game!.s.planes} ${mine[0]}`;
  if (key !== stillFor || !still) {
    stillFor = key;
    still = document.createElement('canvas'); still.width = still.height = size;
    const g = still.getContext('2d')!; g.translate(size / 2, size / 2); g.scale(u, u); board(g, game!.s.seats, game!.s.planes);
  }
  const g = canvas.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size); g.drawImage(still, 0, 0);
  g.translate(size / 2, size / 2); g.scale(u, u);
  // Whose turn it is: the hangar glows.
  if (!game!.over) { const s = now || shows.length ? game!.heard?.seat ?? game!.s.turn : game!.s.turn, [x, y] = turned(s, [5.72, -5.72]); g.strokeStyle = '#fff'; g.lineWidth = 0.13 + Math.sin(time * 5) * 0.03; g.beginPath(); g.roundRect(x - 1.38, y - 1.38, 2.76, 2.76, 0.45); g.stroke(); }
  const all = air.flat().sort((a, b) => a.y + (a.up > 0.1 ? 20 : 0) - b.y - (b.up > 0.1 ? 20 : 0));
  for (const f of all) flyer(g, f, image(who[f.seat], f.hit), time);
  for (const p of puffs) {
    const k = p.t / 0.6; g.globalAlpha = 1 - k; g.fillStyle = p.kind === 'puff' ? '#fff' : p.paint;
    g.beginPath(); if (p.kind === 'puff') g.arc(p.x, p.y, 0.16 + k * 0.22, 0, 7); else g.roundRect(p.x - 0.1, p.y - 0.1, 0.2, 0.2, 0.04); g.fill();
  }
  g.globalAlpha = 1;
}
const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function drawDie(): void {
  const die = $('die');
  die.classList.toggle('rolling', rolling);
  die.replaceChildren(...Array.from({ length: 9 }, (_, i) => el('i', PIPS[face || 6].includes(i) ? 'on' : '')));
  die.setAttribute('aria-label', face ? String(face) : '');
}
function draw(): void {
  const g = game;
  if (!g) return;
  const busy = !idle(), s = busy ? g.heard?.seat ?? g.s.turn : g.s.turn, me = mayAct();
  $('tray').style.setProperty('--c', PAINT[s].main); $('tray').style.setProperty('--d', PAINT[s].dark);
  $('tray').classList.toggle('sun', s === 1);
  if (!busy && !g.s.die && me && !rolling) face = face || 6;
  drawDie();
  $('say').textContent = news && (busy || !me) ? news : me ? (g.s.die ? T.pick : g.s.sixes ? T.six : mine.length > 1 ? T.rollFor(nameOf(s)) : news || T.roll) : g.over ? '' : mine.includes(s) ? '' : g.s.die ? T.think(nameOf(s)) : T.wait(nameOf(s));
  $('whose').replaceChildren(pic(who[s]));
  const b = $<HTMLButtonElement>('roll');
  b.disabled = !me;
  b.replaceChildren(el('span', '', me && g.s.die ? T.go : T.roll), ...(pad.active ? [el('kbd', '', pad.cap('yes'))] : []));
  const order = g.order;
  $('plates').replaceChildren(...g.s.seats.map((p) => {
    const e = el('div', `plate${p === s && !g.over ? ' now' : ''}${p === 1 ? ' sun' : ''}`), t = el('div', 'dots'), n = el('div');
    e.style.setProperty('--c', PAINT[p].main); e.style.setProperty('--d', PAINT[p].dark);
    t.append(...g.s.at[p].map((q) => { const d = el('i', q === HOME ? 'in' : q < 0 ? 'off' : ''); d.style.setProperty('--far', `${Math.max(0, (q / HOME) * 100)}%`); return d; }));
    n.append(el('b', '', nameOf(p)), t);
    e.append(pic(who[p]), n);
    if (g.s.done.includes(p)) e.append(el('em', '', String(order.indexOf(p) + 1)));
    return e;
  }));
  light();
}

// ---- pages ----------------------------------------------------------------------------------------
const PAGES = ['title', 'game', 'done', 'paused'];
/** Those with something to choose, the one in front first. */
const front = (): HTMLElement | undefined => ['paused', 'done', 'title'].map($).find((p) => !p.hidden);
function page1(id: 'title' | 'game'): void {
  paused = false;
  for (const p of PAGES) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === 'game');
  if (id === 'title') $('resume').hidden = !!party || !(match = left(match));
}
function pause(on: boolean): void {
  if (!game || $('game').hidden || !$('done').hidden || on === paused) return;
  paused = on;
  $('paused').hidden = !on;
  if (on) $('back').focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur();
}
function sit(g: Game, names: HeroId[], people: number[], level: number, time = 0): void {
  sound.wake();
  game = g; who = names; mine = people; skill = level; secs = time;
  shows = []; now = null; puffs = []; news = ''; at = 0; wait = 0; face = 0; over = false; rolling = false;
  sitAt(people[0]);
  for (const h of names) { image(h); image(h, true); }
  pay.begin(people.length > 1 || party ? 'practice' : EFFORTS[level], made(g, people[0]));
  page1('game');
  (document.activeElement as HTMLElement | null)?.blur();
  settle(); draw();
}
function together(_: Deal<HeroId, Opts>): void { moves = party!.playMoves(online); const r = moves.game; sit(r.g, r.who, [moves.mine], r.level); }
function away(): void { save(); moves = null; party?.done(); game = null; page1('title'); }
function begin(seed = (Math.random() * 2 ** 31) | 0): void {
  if (party) { away(); sound.wake(); return party.ready(hero.value, { level: level.value, sides: sides.value, planes: planes.value, take: take.value }); }
  const o = chosen(), seats = seatsOf(o.sides, 1 + Math.floor(Math.random() * 3)), rest = CAST.filter((h) => h !== hero.value), here = seats.slice(0, Math.min(o.people, seats.length));
  for (let i = 0; i < 4; i++) { const j = i + Math.floor(Math.random() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  sit(Game.start(seed, { seats, planes: o.planes, off: TAKES[o.take] }), [hero.value, rest[0], rest[1], rest[2]], here, o.level);
  match = { s: game!.s, who, mine, level: o.level, secs: 0 };
  save();
}
function finish(): void {
  const g = game!, order = g.order, me = mine[0], place = order.indexOf(me) + 1, alone = mine.length === 1;
  over = true;
  if (alone) pay.prize(prize(g, me));
  if (!mod) scored({ g: 'flight', r: !alone ? 'done' : place === 1 ? 'won' : 'lost', ...(alone ? { u: 'place' as const, n: [place, order.length] } : {}), m: `${g.s.seats.length}-${g.s.planes}`, s: secs, h: who[me] });
  if (moves) { moves = null; party!.done(); } else match = null;
  save();
  document.body.classList.remove('playing');
  $('result').textContent = !alone ? T.wins(nameOf(order[0])) : place === 1 ? T.won : T.place(place);
  $('ends').replaceChildren(...order.map((p, i) => { const e = el('div', 'end'), n = el('div'); e.style.setProperty('--c', PAINT[p].main); n.append(el('b', '', nameOf(p)), el('small', '', T.stats(g.s.hits[p], g.s.lost[p]))); e.append(el('i', '', String(i + 1)), pic(who[p]), n); return e; }));
  if (alone && !party) pay.show($('sum')); else $('sum').replaceChildren();
  sound.play(!alone || place === 1 ? 'won' : 'lost');
  $('done').hidden = false;
  $('again').focus({ preventScroll: true });
}
// ---- what there is to choose
const shown = (): void => { save(); own?.show(); };
const level = new Choice($('levels'), { of: [0, 1, 2], usual: 1, was: last.level, draw: (n) => T.levels[n], change: shown });
const sides = new Choice($('sides'), { of: [2, 3, 4], usual: 4, was: last.sides, draw: (n) => T.seat(n), change: (n) => { if (people.value > n) people.value = n; people.show(); shown(); } });
const people: Choice<number> = new Choice($('people'), { of: [1, 2, 3, 4], usual: 1, was: last.people, may: (n) => n <= sides.value, draw: (n) => (n === 1 ? T.person(1) : String(n)), name: (n) => T.person(n), change: shown });
const planes = new Choice($('planes'), { of: [2, 4], usual: 2, was: last.planes, draw: (n) => T.plane(n), change: shown });
const take = new Choice($('takes'), { of: [0, 1, 2], usual: 1, was: last.take, draw: (n) => T.takes[n], change: shown });
const fast = new Choice($('fast'), { of: [true, false], usual: false, was: last.fast, draw: (on) => (on ? T.on : T.off), change: shown });
const hero = new Choice<HeroId>($('heroes'), { of: CAST, usual: 'badger', was: last.hero, draw: pic, name: (h) => T.name(h), change: () => { shown(); pilot(); } });
/** Who is chosen, large, in a plane. */
function pilot(): void {
  const h = hero.value, face = image(h), g = $('who').querySelector('canvas')!.getContext('2d')!;
  $('who').querySelector('b')!.textContent = T.name(h);
  if (!face.complete) { face.addEventListener('load', pilot, { once: true }); return; }
  g.setTransform(400, 0, 0, 400, 276, 360); g.clearRect(-1, -1, 2, 2);
  flyer(g, { x: 0, y: 0, up: 0, left: false, tilt: -0.06, lit: false, at: false, seat: 0, hit: false, size: 1 }, face, 0);
}
/** The rules, for the page that the menus have for them. */
const list = el('div');
list.id = 'list';
function talk(): void {
  T = WORDS[lang];
  document.title = T.title;
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  // There every language has a page of its own.
  $('tongue').hidden = !!page.dataset.hall;
  $('lang').replaceChildren(...LANGS.map((l) => { const b = el('button', '', TONGUES[l]) as HTMLButtonElement; b.lang = l; b.setAttribute('aria-pressed', String(l === lang)); b.onclick = () => { lang = l; save(); talk(); }; return b; }));
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('pause').setAttribute('aria-label', T.paused);
  for (const c of [level, sides, people, planes, take, fast, hero]) c.show();
  list.replaceChildren(...T.book.map((x) => { const a = el('article'); a.append(el('h3', '', x.head), el('p', '', x.text)); return a; }));
  pilot();
  own?.show();
  if (game) draw();
}

// ---- a gamepad, keys, fingers and the mouse -------------------------------------------------------
/** Whether the keys belong to the board, and not to a button beside it that somebody went to with Tab. */
const plays = (): boolean => { const at = document.activeElement?.closest('button'); return live() && !io.front && !(at && at.id !== 'roll' && at.matches(':focus-visible')); };
const io = inputs({
  id: 'flight', lines, on: plays, round: () => !$('game').hidden && !front(),
  change: (lost) => { if (pad.active) sound.wake(); document.body.classList.toggle('gamepad', pad.active); io.caps(); if (game) { draw(); if (lost) pause(true); } },
  pause: (byPad, e) => {
    if (!byPad) { if (e && own?.back()) return; pause(!paused); } else if (party?.sheet) return; else if (!$('done').hidden) $('again').click(); else if (!$('title').hidden) begin(); else pause(!paused);
  },
  runs: { roll: { keys: ['Space'], run: () => { if (plays()) { sound.wake(); press(); } } } },
  settings: tuned, party,
  stop: () => { if (!live()) return; pause(true); return () => pause(false); },
});
const { pad } = io;
const menu = new Menu(pad, () => io.front ?? front() ?? null, () => { if (io.close() || own?.back()) return; pause(false); });
const nudges = new Nudges(pad);
let own: GameMenu | undefined;
function command(dt: number): void {
  io.controls.read();
  if (!pad.active || pad.pressed('menu')) return;
  if (io.front || front()) return menu.read(dt);
  const way = nudges.read(dt);
  if (pad.pressed(pad.yes)) press(); else if (way) towards(way);
}
const spotAt = (e: PointerEvent): number => {
  const r = canvas.getBoundingClientRect(), k = canvas.width / r.width / u, x = (e.clientX - r.left - r.width / 2) * k, y = (e.clientY - r.top - r.height / 2) * k, s = game!.s.turn;
  let best = -1, least = Math.max(0.85, 24 * k);
  game!.can.forEach((i, n) => { const f = air[s][i], d = hyp(f.x - x, f.y - 0.15 - y); if (d < least) { least = d; best = n; } });
  return best;
};
canvas.addEventListener('pointerdown', (e) => { if (e.button || !choosing()) return; const n = spotAt(e); if (n < 0) return; e.preventDefault(); at = n; light(); press(); });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const n = choosing() ? spotAt(e) : -1; canvas.style.cursor = n < 0 ? '' : 'pointer'; if (n >= 0 && n !== at) { at = n; light(); } });
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
$('roll').onclick = $('die').onclick = press;
$('start').onclick = $('again').onclick = $('anew').onclick = () => begin();
$('resume').onclick = () => { if ((match = left(match))) sit(new Game(match.s), match.who, match.mine, match.level, match.secs); else page1('title'); };
$('home').onclick = $('quit').onclick = away;
$('pause').onclick = () => pause(true);
$('back').onclick = () => pause(false);
addEventListener('keydown', (e) => {
  // The key that began the match in the menus is done with.
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !plays()) return;
  const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const)[e.code as 'ArrowLeft'];
  const n = ['1', '2', '3', '4'].indexOf(e.key);
  if (!way && n < 0 && e.code !== 'Enter') return;
  e.preventDefault();
  sound.wake();
  if (way) return towards(way);
  if (e.repeat) return;
  if (n < 0) return press();
  if (choosing() && game!.can.includes(n)) { at = game!.can.indexOf(n); light(); press(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (!moves) pause(true); } });

const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); paint(dt); });
talk();
page1('title');
if (party) $('alone').remove();
ruled(mod, Game, RULES);
mods({ id: 'flight', samples, mod, party, loop, sound: tuned, keys: ['flight', 'flight-keys', 'flight-settings'], set: () => ({ flight: { lang, hero: hero.value, ...chosen(), fast: fast.value } }) });
own = gameMenu({
  io, paused: '#paused', done: '#done', menu, open: () => front() ?? null, stop: () => pause(true),
  pages: { hero: ['角色', 'Character', 'Personnage', 'Figur', 'Personagem'], match: ['对局', 'Match', 'Partie', 'Partie', 'Partida'] },
  sum: () => [T.name(hero.value), T.levels[level.value], T.seat(sides.value)], rules: () => [list],
});
loop.start();
// For the tests.
Object.assign(window, { flight: { begin, press, hurry, sit, Game, get party() { return party; }, get game() { return game; }, get mine() { return mayAct(); }, get choosing() { return choosing(); }, get air() { return air; }, get at() { return at; }, get u() { return u; }, get paused() { return paused; } } });
