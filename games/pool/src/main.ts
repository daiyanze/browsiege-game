// The page around the table: settings, whose turn it is, aiming with a mouse, thumbs, keys or a gamepad, and
// the panels in between. The rules are in rules.ts; this file only calls them.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { beside, mods, ruled } from '../../../shared/mods';
import samples from 'mods:pool';
import '../../../shared/content/saving';
import { Loop, Menu, Rng, keep, kept } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { image } from '../../../shared/content/image';
import PICTURES from 'virtual:players';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { pick, think, type Plan } from './bots';
import { KINDS, RACES, STEEP, type Kind } from './data';
import { Party, type Deal, type Did, type Turns } from '../../../shared/online';
import { online, type Act, type Opts, type Sight, type Table } from './online';
import { HZ, Physics, type Shot } from './physics';
import { Match, YELLOW, groupOf, type Option } from './rules';
import { hush, sound, table as real, wake } from './sound';
import { PAINT, RED, SNOOKER, View, type Guide } from './view';
import { T, nameOf } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Mode = 'title' | 'play' | 'pause' | 'done';
type Step = 'aim' | 'think' | 'show' | 'stroke' | 'roll' | 'choose' | 'between';
let mode: Mode = 'title';
const pay = new Pay();
let step: Step = 'aim';
let match: Match;
let view: View;

// ---- what is kept -----------------------------------------------------------------------------------
const last = kept('pool');
const oneOf = <V>(v: unknown, all: readonly V[], or: V): V => (all.includes(v as V) ? (v as V) : or);
const set = {
  kind: oneOf<Kind>(last.kind, KINDS, 'nine'), two: last.two === true, level: oneOf(last.level, [0, 1, 2], 1), race: { nine: 3, eight: 3, snooker: 1 } as Record<Kind, number>, reds: oneOf(last.reds, [6, 15], 15),
  guide: oneOf(last.guide, [0, 1, 2], 2), hero: oneOf<HeroId>(last.hero, CAST, 'badger'), deep: last.deep === true, muted: last.muted === true,
};
for (const k of KINDS) set.race[k] = oneOf((last.race as Record<string, unknown> | undefined)?.[k], RACES[k], set.race[k]);
const save = () => keep('pool', set);
hush(set.muted);

// ---- one shot ------------------------------------------------------------------------------------------
const aim = { angle: 0, side: 0, high: 0, lift: 0 };
/** How far the cue is drawn back, 0 to 1, and whether somebody is doing that right now. */
let pull = 0;
let drawing: '' | 'mouse' | 'bar' | 'key' = '';
let chargeUp = 1;
let tilt = 0.32;
/** How far one has turned away from the cue while it is not one's own shot, and how far back one stands. */
let gaze = 0;
let back = 1;
let push = false;
/** The aim has not changed since the lines were worked out. */
let guide: Guide | null = null;
let guideKey = '';
let heroes: [HeroId, HeroId] = ['badger', 'croc'];
let wait = 0;
let plan: Plan | null = null;
let mind: Generator<undefined, Plan> | null = null;
let from = 0;
let rng = new Rng(1);
let told = 0;
/** A friend at the other side, when a lobby is around the page, and the match with them. Then number 1 is no computer here. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: leave });
let turns: Turns<Table, Act, Sight> | null = null;
/** I have done something that has not come back yet. For a shot, the balls roll in the meantime. */
let sent = false;
/** What comes of the shot that is being played, once the balls lie still. */
let result: Did<Act, Sight> | null = null;
/** I have seen how the frame ended, and I would like to give this one up. */
let went = false, giving = false;
/** Two people share this device. */
const two = () => set.two && !party;
const isBot = (who: number) => !two() && who === 1;
const mine = () => mode === 'play' && !sent && step === 'aim' && !isBot(match.s.turn);
/** In depth one may look around while the balls roll and while the other one plays. */
const looks = () => mode === 'play' && view.deep && !mine();
const title = (who: number) => turns?.names.get(who) ?? nameOf(heroes[who]);

/** A match with a friend begins on both devices at once. The table comes with the first thing that is heard. */
function together(_: Deal<HeroId, Opts>): void { wake(); turns = party!.playTurns(online); sent = giving = false; result = null; heard(); }
/** Away from the table. */
function leave(): void { turns = null; sent = false; result = null; party?.done(); show('title'); }
/** The next thing that happened in a match with a friend. */
function heard(): void {
  const d = turns?.take();
  if (!d) return;
  if (d.seat === 0 && d.late) party!.tooLate(party!.table.me);
  if (d.seat === -1) {
    const first = !match || d.v.s.shots === 0 && d.v.s.frames.join() === '0,0';
    went = false;
    match = new Match(d.v.s);
    if (first) sitDown(d.v.who as [HeroId, HeroId], (Math.random() * 2 ** 31) | 0, 'easy');
    else { view.scatter(() => rng.next()); view.jump(); ready(); say(T.breaks(who(match.s.turn)), 1.6); }
  } else if (d.a?.do === 'shoot') {
    result = d;
    if (step === 'roll' || step === 'stroke') return;
    // Somebody else's shot, or one the computer has made for me: it is shown first.
    const { shot, push, call, at } = d.a;
    sent = false;
    drawing = ''; finger = null; pull = 0;
    plan = { shot, push, call, at }; mind = null;
    step = 'think'; wait = 0;
  } else {
    const was = match.s.turn;
    adopt(d);
    sent = false;
    if (d.a?.do === 'give') { report(was); ready(); return; }
    const o = (d.a as { o: Option }).o;
    if (o === 'mine' || o === 'theirs' || o === 'break') { view.scatter(() => rng.next()); view.jump(); }
    sound.play('turn');
    ready();
    if (match.news.some((e) => e.n === 'warned')) say(T.warned, 2.5); else if (d.seat === 1) say(T.says(title(1), T.chosen[o]), 2);
  }
}
/** How things stand, as the device says that keeps the match. */
function adopt(d: Did<Act, Sight>): void { match = new Match(d.v.s); match.news = d.v.news; }
/** Lets the other one see where I aim. */
let shown = 0;
function showAim(dt: number): void {
  if ((shown -= dt) > 0 || party!.alone) return;
  shown = 0.08;
  party!.table.say('aim', [aim.angle, aim.side, aim.high, pull, match.cue.x, match.cue.y, aim.lift], undefined, true);
}
party?.table.hear('aim', (_, m) => {
  if (!turns || !match || step !== 'think' || plan || match.s.turn !== 1 || !Array.isArray(m) || m.length !== 7 || !m.every(Number.isFinite)) return;
  const [angle, side, high, back, x, y, lift] = m;
  Object.assign(aim, { angle, side: clamp(side, -1, 1), high: clamp(high, -1, 1), lift: clamp(lift, 0, STEEP) });
  pull = clamp(back, 0, 1);
  if (match.s.hand) match.place(x, y);
});

function begin(seed = (Math.random() * 2 ** 31) | 0): void {
  if (party) { leave(); wake(); save(); return party.ready(set.hero, { kind: set.kind, race: set.race[set.kind], reds: set.reds, level: set.level }); }
  wake();
  save();
  match = Match.start({ kind: set.kind, race: set.race[set.kind], seed, reds: set.reds });
  // Two people at one table share a purse, so that pays like an easy one.
  sitDown([set.hero, null], seed, two() ? 'easy' : EFFORTS[set.level]);
}
/** The first frame. Anybody can be the other one, and the rest look on. */
function sitDown([me, foe]: [HeroId, HeroId | null], seed: number, effort: (typeof EFFORTS)[number]): void {
  rng = new Rng(seed ^ 0x5bd1e995);
  const others = rng.shuffle(CAST.filter((h) => h !== me && h !== foe));
  if (foe) others.unshift(foe);
  heroes = [me, others[0]];
  pay.begin(effort);
  view.setUp(match.s.kind, [others[0], others[1], me, others[2], others[3], others[4], others[5]]);
  view.scatter(() => rng.next());
  view.jump();
  portraits();
  show('play');
  say('', 0);
  ready();
}
/** The balls are still: whoever comes now may play. */
function ready(): void {
  const { s } = match;
  pull = 0; drawing = ''; push = false; moved = false; gaze = 0; plan = null; mind = null; guideKey = '';
  aim.side = aim.high = aim.lift = 0;
  $('ask').hidden = true;
  if (s.phase === 'choose') { step = 'choose'; wait = isBot(s.turn) ? 1.3 : 0.7; }
  else if (s.phase === 'frame' || s.phase === 'match') { step = 'between'; wait = 1.6; }
  else {
    aim.angle = toFirst();
    step = isBot(s.turn) ? 'think' : 'aim';
    if (step === 'think') { if (!turns) mind = think(match, set.level, rng); wait = 0.7; }
  }
  hud();
  if (giving && turns && match.s.turn === 0 && (step === 'aim' || step === 'choose')) { giving = false; sent = true; turns.act({ do: 'give' }); }
}
/** Towards the nearest ball that may be hit, so that nobody has to turn around first. */
function toFirst(): number {
  const c = match.cue, s = match.s;
  if (s.isBreak && s.kind === 'snooker') {
    // The corner of the triangle, thin: the pink one stands before the rest.
    const side = c.y < 0 ? -1 : 1, o = s.balls.filter((b) => b.id && b.id < YELLOW).reduce((a, b) => (b.y * side > a.y * side + 1e-4 ? b : a)), a = Math.atan2(o.y - c.y, o.x - c.x);
    return a + side * Math.asin((match.table.r * 1.35) / Math.hypot(o.x - c.x, o.y - c.y));
  }
  if (s.isBreak) { const o = s.balls.slice(1).reduce((a, b) => (b.x < a.x ? b : a)); return Math.atan2(o.y - c.y, o.x - c.x); }
  const all = match.legal().map((id) => match.get(id)!).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y));
  const o = all.find((b) => match.sees(c.x, c.y, b.id)) ?? all[0];
  return o ? Math.atan2(o.y - c.y, o.x - c.x) : 0;
}
function strike(force: number): void {
  if (step !== 'aim' && step !== 'show') return;
  pull = force;
  from = force;
  step = 'stroke';
  wait = 0.08;
  drawing = '';
  $('lift').classList.remove('big');
  hud();
}
function away(): void {
  const s: Shot = { angle: aim.angle, force: from, side: aim.side, high: aim.high, lift: aim.lift };
  // The device that keeps the match plays the same shot, and says in the end where everything lies.
  if (turns && !result) { sent = true; turns.act({ do: 'shoot', shot: s, push, call: match.mustCall ? match.s.called : 0, at: match.s.hand ? [match.cue.x, match.cue.y] : null }); }
  match.shoot(s, push);
  real.play('cue', 0.12 + from * 0.88);
  told = 0;
  step = 'roll';
  hud();
}

// ---- where it will go ------------------------------------------------------------------------------------
function look(): void {
  const { s, cue, table: t } = match, force = pull > 0.03 ? pull : 0.55, key = [aim.angle, aim.side, aim.high, aim.lift, force, cue.x, cue.y, set.guide, s.free, s.shots].join();
  if (key === guideKey) return;
  guideKey = key;
  const p = new Physics(t, s.balls.map((b) => ({ ...b }))), white = p.balls[0];
  p.shoot(white, { ...aim, force: Math.max(0.12, force) });
  // With a raised cue it goes in a curve.
  const way: [number, number][] = [[cue.x, cue.y]];
  p.run(() => { const e = way[way.length - 1]; if (aim.lift && Math.hypot(white.x - e[0], white.y - e[1]) > 0.02) way.push([white.x, white.y]); return p.knocks.length > 0; }, 8);
  const k = p.knocks[0], g: Guide = { white: [[cue.x, cue.y]], ghost: null, object: [], strong: true };
  guide = g;
  let first = 0;
  if (k?.e === 'hit') {
    first = k.a || k.b;
    const o = p.balls.find((b) => b.id === first)!, a = Math.atan2(o.y - cue.y, o.x - cue.x), d = Math.hypot(o.x - cue.x, o.y - cue.y);
    // The white one at the moment they touch. With a level cue it rolls straight on until then.
    const off = d * Math.sin(aim.angle - a), far = d * Math.cos(aim.angle - a) - Math.sqrt(Math.max(0, 4 * t.r * t.r - off * off));
    const ghost: [number, number] = aim.lift && k.e === 'hit' ? [k.x, k.y] : [cue.x + Math.cos(aim.angle) * far, cue.y + Math.sin(aim.angle) * far];
    if (aim.lift) { if (way.length > 1) way.pop(); way.push(ghost); }
    let bent = 1;
    if (set.guide) {
      g.ghost = ghost;
      if (aim.lift) { g.white = way; bent = way.length - 1; } else g.white.push(ghost);
      const v = Math.hypot(o.vx, o.vy), b0 = s.balls.find((b) => b.id === first)!;
      if (v > 0.01) {
        const start: [number, number] = [b0.x, b0.y], ux = o.vx / v, uy = o.vy / v, w = Math.hypot(white.vx, white.vy);
        if (set.guide === 1) {
          g.object = [start, [start[0] + ux * 0.16, start[1] + uy * 0.16]];
          if (w > 0.02) g.white.push([ghost[0] + (white.vx / w) * 0.1, ghost[1] + (white.vy / w) * 0.1]);
        } else {
          // Both go on in the mind until they meet something else.
          let wEnd = false, oEnd = false, wDone = false, oDone = false, seen = p.knocks.length;
          const dot = (l: [number, number][], b: { x: number; y: number }, always: number) => { const e = l[l.length - 1]; if (always || Math.hypot(b.x - e[0], b.y - e[1]) > 0.045) l.push([b.x, b.y]); };
          const line: [number, number][] = [start], until = p.t + 1.6;
          p.run(() => {
            for (const e of p.knocks.slice(seen)) { const ids = e.e === 'hit' ? [e.a, e.b] : [e.a]; if (ids.includes(0)) wEnd = true; if (ids.includes(first)) oEnd = true; }
            seen = p.knocks.length;
            if (!wEnd && white.on) dot(g.white, white, 0); if (!oEnd && o.on) dot(line, o, 0);
            if (wEnd && !wDone) { wDone = true; dot(g.white, white, 1); }
            if (oEnd && !oDone) { oDone = true; dot(line, o, 1); }
            return (wEnd && oEnd) || p.t > until;
          }, 12);
          g.object = trim(line, 1.3);
          const head = g.white.splice(bent);
          g.white.push(head[0], ...trim(head, 0.6).slice(1));
        }
      }
    } else if (aim.lift) g.white = trim(way, 0.3);
    else g.white.push([cue.x + Math.cos(aim.angle) * Math.min(far, 0.3), cue.y + Math.sin(aim.angle) * Math.min(far, 0.3)]);
  } else {
    const far = set.guide ? 9 : 0.3, end: [number, number] = k ? [white.x, white.y] : [cue.x + Math.cos(aim.angle) * far, cue.y + Math.sin(aim.angle) * far], d = Math.hypot(end[0] - cue.x, end[1] - cue.y), q = Math.min(1, far / d);
    if (aim.lift) g.white = trim([...way, [white.x, white.y]], far); else g.white.push([cue.x + (end[0] - cue.x) * q, cue.y + (end[1] - cue.y) * q]);
    if (set.guide && k) { const v = Math.hypot(white.vx, white.vy) || 1; g.ghost = end; g.white.push([end[0] + (white.vx / v) * 0.2, end[1] + (white.vy / v) * 0.2]); }
  }
  // Whatever is aimed at is meant.
  if (match.mustCall && first && match.legal().includes(first) && s.called !== first) { match.call(first); hud(); }
}
/** No longer than so much of it. */
function trim(l: [number, number][], most: number): [number, number][] {
  const out: [number, number][] = [l[0]];
  let left = most;
  for (let i = 1; i < l.length && left > 0; i++) { const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]), q = d > left ? left / d : 1; out.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * q, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * q]); left -= d; }
  return out;
}

// ---- mouse and fingers ----------------------------------------------------------------------------------
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { if (touch === on) return; touch = on; document.body.classList.toggle('touch', on); fit(); }
// On the body and not on the window: an iPhone sends no touches into a frame in which only the window listens.
document.body.addEventListener('touchstart', () => setTouch(true), { capture: true, passive: true });
const cloth = $('stage');
let finger: { id: number; what: 'ball' | 'aim' | 'draw' | 'look'; x: number; y: number; x0: number; y0: number; at: number; far: number } | null = null;
let mouse = { x: -1, y: -1 };
/** It has been moved since the view or the turn changed. One that only lies at the edge must not turn anything. */
let moved = false;
const towards = (x: number, y: number): number | null => { const p = view.ground(x, y); return p ? Math.atan2(p[1] - match.cue.y, p[0] - match.cue.x) : null; };
const turn = (by: number) => { if (mine()) aim.angle += by; else gaze += by; };
cloth.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') setTouch(false);
  wake();
  $('spin').classList.remove('big'); $('lift').classList.remove('big');
  if (looks() && !finger) { finger = { id: e.pointerId, what: 'look', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp, far: 99 }; cloth.setPointerCapture(e.pointerId); return; }
  if (!mine() || finger || drawing || (e.pointerType === 'mouse' && e.button)) return;
  const c = match.s.hand ? view.spot(match.cue.x, match.cue.y) : null, near = !!c && Math.hypot(c[0] - e.clientX, c[1] - e.clientY) < (e.pointerType === 'mouse' ? 26 : 46);
  finger = { id: e.pointerId, what: near ? 'ball' : e.pointerType === 'mouse' ? 'draw' : 'aim', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp, far: 0 };
  if (finger.what === 'draw') drawing = 'mouse';
  cloth.setPointerCapture(e.pointerId);
});
cloth.addEventListener('pointermove', (e) => {
  const dx = e.clientX - (finger?.x ?? mouse.x), dy = e.clientY - (finger?.y ?? mouse.y);
  if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY };
  if (!mine() && !looks()) return;
  if (!finger) {
    if (e.pointerType !== 'mouse' || drawing) return;
    if (view.deep) { moved = true; turn(dx * (e.shiftKey ? 0.0003 : 0.0022)); tilt = clamp(tilt + dy * 0.002, 0.14, 1.25); }
    else if (e.shiftKey) { const a = towards(e.clientX - dx, e.clientY - dy), b = towards(e.clientX, e.clientY); if (a !== null && b !== null) turn(Math.atan2(Math.sin(b - a), Math.cos(b - a)) * 0.12); }
    else { const a = towards(e.clientX, e.clientY); if (a !== null) aim.angle = a; }
    return;
  }
  if (e.pointerId !== finger.id) return;
  const quick = Math.hypot(dx, dy) / Math.max(1, e.timeStamp - finger.at);
  finger.far = Math.max(finger.far, Math.hypot(e.clientX - finger.x0, e.clientY - finger.y0));
  if (finger.what === 'look' || !mine()) {
    // A drag that began while they rolled is over once it is one's own turn, so that it does not turn the cue.
    if (looks()) { turn(dx * 0.0042); tilt = clamp(tilt + dy * 0.003, 0.14, 1.25); }
  } else if (finger.what === 'ball') { const p = view.ground(e.clientX, e.clientY); if (p && match.place(p[0], p[1])) { aim.angle = toFirst(); } }
  else if (finger.what === 'draw') {
    // From above against the way one aims, from behind the cue simply down.
    let way: [number, number] = [0, 1];
    if (!view.deep) { const c = view.spot(match.cue.x, match.cue.y), d = view.spot(match.cue.x - Math.cos(aim.angle) * 0.1, match.cue.y - Math.sin(aim.angle) * 0.1); if (c && d) { const l = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1; way = [(d[0] - c[0]) / l, (d[1] - c[1]) / l]; } }
    pull = clamp(((e.clientX - finger.x0) * way[0] + (e.clientY - finger.y0) * way[1] - 6) / 240, 0, 1);
  } else {
    // A slow finger turns it only a little.
    const fine = 0.14 + 0.86 * clamp((quick - 0.05) / 0.5, 0, 1);
    if (view.deep) { turn(dx * 0.0042 * fine); tilt = clamp(tilt + dy * 0.003, 0.14, 1.25); }
    else { const a = towards(finger.x, finger.y), b = towards(e.clientX, e.clientY); if (a !== null && b !== null) turn(Math.atan2(Math.sin(b - a), Math.cos(b - a)) * fine); }
  }
  finger.x = e.clientX; finger.y = e.clientY; if (finger.what !== 'aim' || finger.far > 8) finger.at = e.timeStamp;
});
const lift = (e: PointerEvent) => {
  if (!finger || finger.id !== e.pointerId) return;
  const f = finger;
  finger = null;
  if (f.what === 'draw') { drawing = ''; if (e.type === 'pointerup' && pull > 0.03 && mine()) strike(pull); else pull = 0; }
  // A tap from above points straight at it.
  else if (f.what === 'aim' && f.far < 8 && !view.deep && mine() && e.type === 'pointerup') { const a = towards(e.clientX, e.clientY); if (a !== null) aim.angle = a; }
};
// Coming back from a button it may be somewhere else; that is no turn.
cloth.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !finger) mouse = { x: e.clientX, y: e.clientY }; });
cloth.addEventListener('pointerup', lift);
cloth.addEventListener('pointercancel', lift);
cloth.addEventListener('wheel', (e) => { e.preventDefault(); if (view.deep && mode === 'play') back = clamp(back * Math.exp(clamp(e.deltaY, -120, 120) * 0.002), 0.6, 4); }, { passive: false });
cloth.addEventListener('contextmenu', (e) => e.preventDefault());

/** The bar at the side: pull down, let go. */
const bar = $('power');
let barFrom = -1;
bar.addEventListener('pointerdown', (e) => { if (!mine() || drawing) return; wake(); drawing = 'bar'; barFrom = e.clientY; bar.setPointerCapture(e.pointerId); });
bar.addEventListener('pointermove', (e) => { if (drawing === 'bar') pull = clamp((e.clientY - barFrom - 4) / (Math.min(bar.clientHeight, innerHeight - barFrom + 20) * 0.8), 0, 1); });
const letGo = (e: PointerEvent) => { if (drawing !== 'bar') return; drawing = ''; if (e.type === 'pointerup' && pull > 0.03 && mine()) strike(pull); else pull = 0; };
bar.addEventListener('pointerup', letGo);
bar.addEventListener('pointercancel', letGo);

/** Where the white one is hit. A finger gets a large one first. */
const spin = $('spin');
const setSpin = (e: PointerEvent) => { const r = spin.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2, d = Math.max(1, Math.hypot(x, y) / 0.82); aim.side = x / 0.82 / d; aim.high = y / 0.82 / d; if (Math.hypot(aim.side, aim.high) < 0.1) aim.side = aim.high = 0; };
spin.addEventListener('pointerdown', (e) => { if (!mine()) return; if (e.pointerType !== 'mouse' && !spin.classList.contains('big')) { spin.classList.add('big'); $('lift').classList.remove('big'); return; } spin.setPointerCapture(e.pointerId); setSpin(e); });
spin.addEventListener('pointermove', (e) => { if (spin.hasPointerCapture(e.pointerId) && mine()) setSpin(e); });

/** How far the back of the cue is raised. It is small, so it is opened first; then the cue in it follows. */
const lever = $('lift');
const setLift = (e: PointerEvent) => { const r = lever.querySelector('svg')!.getBoundingClientRect(), a = Math.atan2(r.top + r.height * 0.75 - e.clientY, r.left + r.width * 0.8 - e.clientX); aim.lift = clamp(a < -Math.PI / 2 ? STEEP : a, 0, STEEP); if (aim.lift < 0.03) aim.lift = 0; };
lever.addEventListener('pointerdown', (e) => { if (!mine()) return; wake(); if (!lever.classList.contains('big')) { lever.classList.add('big'); spin.classList.remove('big'); return; } lever.setPointerCapture(e.pointerId); setLift(e); });
lever.addEventListener('pointermove', (e) => { if (lever.hasPointerCapture(e.pointerId) && mine()) setLift(e); });
/** With keys or the cross: one degree for a tap, and on while it is held. */
let liftWay = 0;
let liftFor = 0;
function raise(way: number, dt: number): void {
  if (!mine()) return;
  const tap = way !== liftWay;
  liftFor = tap ? 0 : liftFor + dt;
  liftWay = way;
  if (way && (tap || liftFor > 0.25)) aim.lift = clamp(aim.lift + way * (tap ? Math.PI / 180 : dt * 0.7), 0, STEEP);
}

// ---- by a hair ------------------------------------------------------------------------------------------------
/** One tap: about a millimetre and a half, two metres away. */
const HAIR = 0.0008;
/** Which way it is turned just now, for how long, and which button on the screen is held. */
let fineWay = 0;
let fineFor = 0;
let fineHeld = 0;
/** The first moment turns by one step. Whoever holds on turns, slowly at first. */
function fineTap(way: number): void { fineWay = way; fineFor = 0; if (way && mine() && drawing !== 'mouse') turn(way * HAIR); }
function fine(way: number, dt: number): void {
  if (way !== fineWay) { fineTap(way); return; }
  if (!way || drawing === 'mouse') return;
  fineFor += dt;
  if (fineFor > 0.3) turn(way * dt * Math.min(0.07, 0.012 + (fineFor - 0.3) * 0.04));
}
for (const b of $('fine').querySelectorAll('button')) {
  const way = +b.dataset.way!, off = () => { fineHeld = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', (e) => { if (!mine() || fineHeld) return; wake(); b.setPointerCapture(e.pointerId); b.classList.add('on'); fineHeld = way; fineTap(way); });
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('lostpointercapture', off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  // From a keyboard, or read out by a screen reader.
  b.addEventListener('click', (e) => { if (!e.detail) { fineTap(way); fineWay = 0; } });
}

// ---- keys and gamepad ---------------------------------------------------------------------------------------
const io = inputs({
  id: 'pool', lines: () => lines(T),
  // Not `left` and the like: those the lobby may put on other keys, and here they only aim.
  keys: { ArrowLeft: 'turnL', ArrowRight: 'turnR', ArrowUp: 'tiltU', ArrowDown: 'tiltD', KeyQ: 'lower', KeyE: 'lift', KeyA: 'spinL', KeyD: 'spinR', KeyW: 'spinU', KeyS: 'spinD', ShiftLeft: 'slow', ShiftRight: 'slow', Space: 'shoot' },
  pad: { left: 'fineL', right: 'fineR', up: 'lift', down: 'lower', r2: 'shoot', l2: 'place' },
  on: () => mode === 'play',
  change: (lost) => {
    if (pad.active) { wake(); setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    io.caps();
    if (lost && mode === 'play') pause();
  },
  pause: (byPad, e) => {
    if (byPad && party?.sheet) return;
    if (mode === 'play') { if (e?.code === 'Escape' && drawing) { drawing = ''; pull = 0; finger = null; } else pause(); } else if (mode === 'pause') resume();
  },
  runs: {
    view: { keys: ['KeyV'], pad: ['north'], run: (byPad) => { if (mode === 'play' && (!byPad || mine())) swapView(); } },
    push: { keys: ['KeyF'], pad: ['west'], run: (byPad) => { if (mode === 'play' && (!byPad || mine())) togglePush(); } },
    middle: { keys: ['KeyX'], pad: ['r3'], run: (byPad) => { if (mode === 'play' && (!byPad || mine())) { aim.side = aim.high = 0; if (!byPad) aim.lift = 0; } } },
    mute: { keys: ['KeyM'], run: () => { if (mode === 'play') mute(); } },
  },
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play' || (turns && !party!.alone)) return; pause(); return () => { if (mode === 'pause') resume(); }; },
});
const { controls, keys, pad, guide: help } = io;
addEventListener('blur', () => { if (drawing === 'key') { drawing = ''; pull = 0; } });
function charge(): void { drawing = 'key'; pull = 0; chargeUp = 1; wake(); }
function release(): void { drawing = ''; if (pull > 0.03 && mine()) strike(pull); else pull = 0; }
const panel = () => help.front ?? party?.sheet ?? (mode === 'play' ? ($('ask').hidden ? null : $('ask')) : $(mode));
/** The parts of the title that become buttons where there is no room. */
let folds: ReturnType<typeof fitted> | null = null;
const menu = new Menu(pad, panel, () => { if (help.close() || party?.back() || folds?.close()) return; if (mode === 'pause') resume(); else if (mode === 'title') document.body.classList.remove('choosing'); else if (mode === 'done') show('title'); });
let pulling = false;
/** At the edge of the window a mouse can go no further, but the aim must. */
function edge(dt: number): void {
  if (!view.deep || touch || drawing || finger || pad.active || !moved || mouse.y <= view.insets.t || mouse.y >= innerHeight - view.insets.b || !cloth.matches(':hover')) return;
  if (mouse.x < 24) turn(-dt * 0.9); else if (mouse.x > innerWidth - 24) turn(dt * 0.9);
}
function hands(dt: number): void {
  if (help.front) keys.clear();
  aiming(dt);
  controls.flush(); keys.flush();
}
/** Which of two is held: -1, 0 or 1. */
const way = (a: Parameters<typeof keys.down>[0], b: Parameters<typeof keys.down>[0]): number => +keys.down(b) - +keys.down(a);
function aiming(dt: number): void {
  if (help.front) return;
  if (!mine()) {
    pulling = false; fineWay = liftWay = 0;
    if (!looks()) return;
    const both = pad.active ? { x: pad.left.x + pad.right.x, y: pad.left.y + pad.right.y } : { x: 0, y: 0 };
    turn((way('turnL', 'turnR') * 1.2 + both.x * 1.7) * dt);
    tilt = clamp(tilt + (way('tiltD', 'tiltU') * 0.8 - both.y * 0.9) * dt, 0.14, 1.25);
    edge(dt);
    return;
  }
  const slow = keys.down('slow');
  if (!slow && (!drawing || drawing === 'key')) turn(way('turnL', 'turnR') * dt * 0.45);
  fine(fineHeld || (slow ? way('turnL', 'turnR') : 0) || +pad.down('fineR') - +pad.down('fineL'), dt);
  raise(way('lower', 'lift') || +pad.down('lift') - +pad.down('lower'), dt);
  if (view.deep) tilt = clamp(tilt + way('tiltD', 'tiltU') * dt * 0.8, 0.14, 1.25);
  aim.side = clamp(aim.side + way('spinL', 'spinR') * dt * 1.4, -1, 1); aim.high = clamp(aim.high + way('spinD', 'spinU') * dt * 1.4, -1, 1);
  if (pad.active) {
    const { x, y } = pad.left, curve = (v: number) => v * Math.abs(v) ** 1.6;
    if (pad.down('place') && match.s.hand) {
      const [ux, uy] = view.deep ? [Math.cos(aim.angle), Math.sin(aim.angle)] : view.upright ? [1, 0] : [0, -1];
      if (x || y) { const v = dt * 0.5, c = match.cue; if (match.place(c.x + (-y * ux - x * uy) * v, c.y + (-y * uy + x * ux) * v)) aim.angle = toFirst(); }
    } else { turn(curve(x) * dt * 1.7); if (view.deep) tilt = clamp(tilt - curve(y) * dt * 0.9, 0.14, 1.25); }
    aim.side = clamp(aim.side + pad.right.x * dt * 1.5, -1, 1); aim.high = clamp(aim.high - pad.right.y * dt * 1.5, -1, 1);
    if (pad.pressed(pad.no) && drawing === 'key') { drawing = ''; pull = 0; }
  }
  // A button of the page that has the focus is pressed by the same key.
  const on = document.activeElement, down = pad.down('shoot') || (keys.down('shoot') && (pulling || !on || on === document.body || !!on.closest('#game')));
  if (down && !pulling && !drawing) charge();
  if (!down && pulling && drawing === 'key') release();
  pulling = down;
  const far = Math.hypot(aim.side, aim.high);
  if (far > 1) { aim.side /= far; aim.high /= far; }
  if (drawing === 'key') { pull += chargeUp * dt * 0.75; if (pull >= 1) { pull = 1; chargeUp = -1; } else if (pull <= 0) { pull = 0; chargeUp = 1; } }
  edge(dt);
}

// ---- screens ------------------------------------------------------------------------------------------------
function show(next: Mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play' || next === 'pause');
  document.body.classList.remove('choosing');
  finger = null; drawing = ''; pull = 0; keys.clear(); pad.clear();
  if (next === 'title') settings();
  if (next === 'play') { (document.activeElement as HTMLElement | null)?.blur(); loop.rest(); fit(); }
}
function pause(): void { show('pause'); $('on').focus(); }
function resume(): void { show('play'); hud(); }
function mute(): void { hush((set.muted = !set.muted)); save(); $('mute').textContent = sound.muted ? T.loud : T.mute; }
function swapView(): void { if (mode !== 'play') return; view.deep = set.deep = !view.deep; moved = false; save(); hud(); }
function togglePush(): void { if (mine() && match.s.canPush) { push = !push; hud(); } }

const face = (h: HeroId) => { const i = document.createElement('img'); i.src = PICTURES[h][1]; i.alt = ''; return i; };
const press = (box: HTMLElement, n: number) => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
function settings(): void {
  press($('kinds'), KINDS.indexOf(set.kind));
  press($('foe'), +set.two);
  press($('levels'), set.level);
  press($('guides'), set.guide);
  press($('reds'), set.reds === 15 ? 0 : 1);
  $('foe').parentElement!.hidden = !!party;
  $('f-level').hidden = set.two && !party;
  $('f-reds').hidden = set.kind !== 'snooker';
  $('race').replaceChildren(...RACES[set.kind].map((n) => { const b = document.createElement('button'); b.textContent = T.races(n); b.onclick = () => { set.race[set.kind] = n; settings(); }; b.setAttribute('aria-pressed', String(n === set.race[set.kind])); return b; }));
  press($('heroes'), CAST.indexOf(set.hero));
  $('who').querySelector('img')!.src = PICTURES[set.hero][1];
  $('who').querySelector('b')!.textContent = nameOf(set.hero);
}
/** A ball as a small picture for the bars and the panels. */
function chip(id: number, snooker = match.s.kind === 'snooker'): HTMLElement {
  const i = document.createElement('i');
  i.className = 'chip';
  if (snooker) i.style.background = id < YELLOW ? RED : SNOOKER[id - YELLOW];
  else { const c = PAINT[id > 8 ? id - 8 : id]; i.style.setProperty('--c', c); i.classList.add(id > 8 ? 'stripe' : 'solid'); i.textContent = `${id}`; }
  return i;
}
function portraits(): void {
  for (const n of [0, 1]) { const p = $(`p${n}`); p.querySelector('img')!.src = PICTURES[heroes[n]][1]; p.querySelector('b')!.textContent = title(n); }
}

let hudKey = '';
/** Everything around the table that only changes with a turn. */
function hud(): void {
  const { s } = match, me = s.turn, snooker = s.kind === 'snooker';
  for (const n of [0, 1]) {
    $(`p${n}`).classList.toggle('now', me === n && s.phase !== 'frame' && s.phase !== 'match');
    const box = $(`b${n}`);
    if (snooker) { box.className = 'points'; box.textContent = `${s.score[n]}`; }
    else if (s.kind === 'eight') {
      const g = s.groups[n], ids = g ? s.balls.filter((b) => groupOf(b.id) === g && b.on).map((b) => b.id).sort((a, b) => a - b) : [];
      box.className = 'own';
      if (g) box.replaceChildren(...(ids.length ? ids : match.isOn(8) ? [8] : []).map((id) => chip(id))); else box.textContent = T.open;
    } else {
      box.className = 'own';
      box.textContent = s.fouls[n] ? T.count(s.fouls[n]) : '';
    }
  }
  $('frames').textContent = s.race > 1 ? T.frames(s.frames[0], s.frames[1], s.race) : T.kinds[s.kind];
  const now = $('now');
  now.replaceChildren();
  const word = (t: string) => { const e = document.createElement('span'); e.textContent = t; now.append(e); };
  if (s.phase === 'aim' || s.phase === 'choose') {
    if (s.kind === 'nine') { word(T.first); now.append(chip(match.legal()[0])); }
    else if (snooker) {
      word(T.on);
      if (match.mustCall) { if (s.called && step !== 'think') { now.append(chip(s.called)); if (innerWidth > 700) word(s.called < YELLOW ? T.red : T.colours[s.called - YELLOW]); } else word(s.free ? T.any : T.colour); }
      else now.append(chip(match.legal()[0]));
      if (s.run && innerWidth > 560) word(`${T.run} ${s.run}`);
      if (innerWidth > 900 && !s.finalBlack) word(`${T.left} ${match.remaining}`);
    } else if (s.groups[me]) { word(s.groups[me] === 'solid' ? T.solid : T.stripe); }
    else word(T.kinds.eight);
  }
  const human = mode === 'play' && step === 'aim' && !isBot(me);
  document.body.classList.toggle('mine', human);
  $('hand').hidden = !human || !s.hand;
  $('push').hidden = !human || !s.canPush;
  $('push').setAttribute('aria-pressed', String(push));
  $('push').textContent = push ? T.pushOn : T.push;
  press($('views'), +view.deep);
  hudKey = '';
}
let sayFor = 0;
function say(text: string, secs = 2.4, more = ''): void {
  const n = $('news');
  n.replaceChildren();
  if (text) { const b = document.createElement('b'); b.textContent = text; n.append(b); if (more) { const i = document.createElement('span'); i.textContent = more; n.append(i); } }
  n.hidden = !text;
  sayFor = secs;
}
/** Null is the one who plays: "you". */
const who = (n: number) => (!two() && n === 0 ? null : title(n));

/** After a shot: what happened, in words. */
function report(was: number): void {
  const { s, news } = match;
  const lines: string[] = [];
  let bad = false;
  for (const e of news) {
    if (e.n === 'foul') { bad = true; lines.push(T.foul(who(e.by), T.fouls[e.why])); if (e.points) lines.push(T.points(e.points)); if (e.third === 2) lines.push(T.again3); }
    else if (e.n === 'group') lines.push(T.group(who(e.who), e.group === 'solid' ? T.solid : T.stripe));
    else if (e.n === 'pushed') lines.push(T.pushed(who(was)));
    else if (e.n === 'free') lines.push(T.free);
    else if (e.n === 'respot') lines.push(T.respot);
    else if (e.n === 'warned') lines.push(T.warned);
  }
  const over = news.find((e) => e.n === 'frame');
  if (over?.n === 'frame') {
    const text = two() ? T.frameWins(title(over.who)) : over.who === 0 ? T.frameYou : T.frameLost;
    say(text, 3, lines[0] ?? (over.why === 'pot' ? '' : T.why[over.why]));
    sound.play(two() || over.who === 0 ? 'won' : 'lost');
    return;
  }
  if (lines.length) say(lines[0], 3, lines.slice(1).join(T.join));
  else if (s.turn !== was && s.phase === 'aim') say(!two() && s.turn === 0 ? T.turnYou : T.turn(title(s.turn)), 1.3);
  if (bad) sound.play('foul'); else if (s.turn === was && s.phase === 'aim') sound.play('good'); else sound.play('turn');
}
function ask(): void {
  const { s, news } = match, box = $('ask'), has = (o: Option) => s.options.includes(o), foul = news.find((e) => e.n === 'foul');
  const why = foul?.n === 'foul' ? T.foeFoul(T.fouls[foul.why]) : has('spot') ? T.asks.black : news.some((e) => e.n === 'pushed') ? T.asks.pushed : s.kind === 'nine' ? T.asks.back : T.asks.soft;
  const h = document.createElement('h3');
  h.textContent = two() ? T.asked(title(s.turn), why) : why;
  const all = s.options.map((o) => {
    const b = document.createElement('button'), [t, more] = T.options[o], sub = o === 'play' && s.free ? T.playFree : o === 'play' && s.hand ? T.playHand : more;
    b.dataset.o = o;
    b.append(Object.assign(document.createElement('b'), { textContent: t }));
    if (sub) b.append(Object.assign(document.createElement('span'), { textContent: sub }));
    b.onclick = () => take(o);
    return b;
  });
  all[0].dataset.first = '';
  box.replaceChildren(h, ...all);
  box.hidden = false;
  say('', 0);
}
function take(o: Option): void {
  if (turns) { if (sent) return; sent = true; turns.act({ do: 'choose', o }); $('ask').hidden = true; return; }
  const racked = o === 'mine' || o === 'theirs' || o === 'break';
  match.choose(o);
  $('ask').hidden = true;
  if (racked) { view.scatter(() => rng.next()); view.jump(); }
  if (match.news.some((e) => e.n === 'warned')) say(T.warned, 2.5);
  sound.play('turn');
  ready();
}
function finish(): void {
  scored({ g: 'pool', r: two() ? 'done' : match.s.winner === 0 ? 'won' : 'lost', u: 'score', n: [match.s.frames[0], match.s.frames[1]], h: heroes[0] });
  const { s } = match, won = s.winner === 0;
  $('result').textContent = two() ? T.wins(title(s.winner)) : won ? T.youWin : T.youLose;
  $('winner').replaceChildren(face(heroes[s.winner]));
  pay.made(value.made(s));
  pay.prize(value.prize(s, two() ? s.winner : 0));
  $('story').textContent = [T.kinds[s.kind], T.score(s.frames[0], s.frames[1]), s.kind === 'snooker' ? T.best(Math.max(...(two() ? s.best : [s.best[0]]))) : ''].filter(Boolean).join(' · ');
  pay.show($('story'));
  if (turns) { turns = null; party!.done(); }
  show('done');
  $('again').focus();
}

// ---- each picture --------------------------------------------------------------------------------------------
function hear(): void {
  const { knocks } = match.physics;
  for (; told < knocks.length; told++) {
    const e = knocks[told], loud = clamp(e.v / 5, 0, 1) ** 0.75;
    if (e.e === 'pot') { view.sink(match.get(e.a)!, e.hole); real.play('pot', 0.5 + loud * 0.5); }
    else if (loud > 0.015) { real.play(e.e, e.e === 'rail' ? Math.min(1, loud * 1.4) : loud); if (e.e === 'hit' && told < 3 && loud > 0.55 && knocks.length > 8) real.play('crack', loud); }
  }
}
const loop = new Loop(frame, HZ, 0.05);
function frame(dt: number): void {
  controls.read();
  menu.read(dt);
  if (turns && mode !== 'play' && mode !== 'pause') heard();
  if (mode === 'title' || !match) return;
  if (mode === 'play') tick(dt);
  // The table stays in sight behind a pause.
  if (loop.due(mode === 'play')) paint(mode === 'play' ? dt : 0);
  // A slow phone gets rather fewer pixels than fewer pictures.
  if (mode === 'play') view.stage.ease(dt * 1000);
}
function tick(dt: number): void {
  const { s } = match;
  if (sayFor > 0 && (sayFor -= dt) <= 0) say('', 0);
  hands(dt);
  if (turns) {
    if (mine()) showAim(dt);
    if (!result && turns.waits && (step === 'think' || step === 'aim' || step === 'choose' || (step === 'between' && wait <= 0))) { heard(); return; }
  }
  if (step === 'think') {
    wait -= dt;
    const until = performance.now() + 7;
    while (mind && performance.now() < until) { const r = mind.next(); if (r.done) { plan = r.value; mind = null; } }
    if (plan && wait <= 0) {
      if (plan.at) match.place(...plan.at);
      if (plan.call) match.call(plan.call);
      push = plan.push;
      from = aim.angle;
      const d = plan.shot.angle - from;
      plan.shot.angle = from + d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      aim.side = plan.shot.side; aim.high = plan.shot.high; aim.lift = plan.shot.lift ?? 0;
      step = 'show'; wait = 1.25;
      hud();
    }
  } else if (step === 'show' && plan) {
    wait -= dt;
    const q = clamp((1.25 - wait) / 0.75, 0, 1), k = q * q * (3 - 2 * q);
    aim.angle = from + (plan.shot.angle - from) * k;
    pull = plan.shot.force * clamp((0.42 - wait) / 0.38, 0, 1);
    if (wait <= 0) { const f = plan.shot.force; aim.angle = plan.shot.angle; strike(f); }
  } else if (step === 'stroke') {
    wait -= dt;
    pull = from * clamp(wait / 0.08, 0, 1);
    if (wait <= 0) away();
  } else if (step === 'roll') {
    let going = true;
    loop.steps(dt, () => { if (going) going = match.physics.step(); });
    hear();
    // The other device may take a moment longer.
    if (!going && turns && !result) { if (turns.waits) heard(); if (!result) return; }
    if (!going) { const was = s.turn; match.settle(); if (result) { adopt(result); result = null; sent = false; } pay.made(value.made(match.s)); report(was); ready(); }
  } else if (step === 'choose' && $('ask').hidden && !sent && !(turns && s.turn === 1)) {
    if ((wait -= dt) <= 0) { if (isBot(s.turn)) { const o = pick(match, set.level); take(o); if ($('news').hidden) say(T.says(title(1), T.chosen[o]), 2); } else ask(); }
  } else if (step === 'between' && (wait -= dt) <= 0) {
    if (s.phase === 'match') finish(); else if (turns) { if (!went) { went = true; turns.next(); } } else { match.nextFrame(); view.scatter(() => rng.next()); view.jump(); ready(); say(T.breaks(who(s.turn)), 1.6); }
  }
}
function paint(dt: number): void {
  const { s, cue } = match, human = mine(), aiming = step === 'aim' || step === 'show' || step === 'stroke' || step === 'think';
  if (human) look();
  const on = human ? match.legal() : [], rings = [];
  if (human && match.mustCall && s.called) { const b = match.get(s.called)!; rings.push({ x: b.x, y: b.y, hot: true }); }
  else if (on.length <= 7) for (const id of on) { const b = match.get(id)!; rings.push({ x: b.x, y: b.y, hot: true }); }
  if (human && s.hand) rings.push({ x: cue.x, y: cue.y, hot: true });
  view.draw({
    balls: s.balls, radius: match.table.r, guide: human ? guide : null, rings, tilt,
    cue: aiming && cue.on ? { x: cue.x, y: cue.y, angle: aim.angle, back: pull * 0.32 + (step === 'stroke' ? 0 : 0.015), side: aim.side, high: aim.high, lift: aim.lift } : null,
    // While they roll the camera stays, unless one looks around.
    behind: { ...(step === 'roll' || step === 'choose' || step === 'between' ? stay : (stay = { x: cue.x, y: cue.y, angle: aim.angle })), turned: gaze, back },
  }, dt);
  const key = `${Math.round(pull * 100)},${aim.side.toFixed(2)},${aim.high.toFixed(2)},${aim.lift.toFixed(3)}`;
  if (key === hudKey) return;
  hudKey = key;
  $('stem').setAttribute('transform', `rotate(${(aim.lift * 180) / Math.PI} 80 66)`);
  $('steep').textContent = `${Math.round((aim.lift * 180) / Math.PI)}°`;
  $('fill').style.transform = `scaleY(${pull})`;
  $('tip').style.translate = `${aim.side * 41 * (spin.clientWidth / 100)}px ${-aim.high * 41 * (spin.clientWidth / 100)}px`;
}
let stay = { x: 0, y: 0, angle: 0 };
function fit(): void {
  if (!view) return;
  const w = innerWidth, h = innerHeight, upright = h > w, small = Math.min(w, h) < 520, probe = getComputedStyle(document.documentElement), safe = (k: string) => parseFloat(probe.getPropertyValue(k)) || 0;
  const [t, r, b, l] = ['--st', '--sr', '--sb', '--sl'].map(safe);
  // Room for the bars. A phone lying down has them at its sides.
  view.insets = upright ? { t: t + (small ? 74 : 96), b: b + (small ? 92 : 118), l: l + 6, r: r + (touch ? 40 : 6) } : small ? { t: t + 46, b: b + 6, l: l + 74, r: r + 74 } : { t: t + 82, b: b + 96, l: l + 12, r: r + 58 };
  view.resize(w, h);
  if (match) hud();
}

// ---- the page --------------------------------------------------------------------------------------------------
function fill(): void {
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) { const v = T[e.dataset.t as keyof typeof T]; if (typeof v === 'string') e.textContent = v; }
  for (const e of document.querySelectorAll<HTMLElement>('[data-l]')) { const v = T[e.dataset.l as keyof typeof T]; if (typeof v === 'string') e.setAttribute('aria-label', v); }
  const hint = (caps: string[], word: string, pads: boolean) => { const e = document.createElement('span'); e.append(...caps.flatMap((c) => { const k = document.createElement('kbd'); if (pads) k.dataset.cap = c; else k.dataset.key = c; return [k, ' ']; }), word); return e; };
  for (const e of document.querySelectorAll('[data-keys]')) e.replaceChildren(...T.keys.map(([c, w]) => hint(c, w, false)));
  for (const e of document.querySelectorAll('[data-pads]')) e.replaceChildren(...T.pads.map(([c, w]) => hint([c], w, true)));
  io.caps();
  const hall = document.documentElement.dataset.hall;
  if (hall) for (const a of document.querySelectorAll<HTMLAnchorElement>('.hall')) { a.href = hall; a.hidden = false; }
  const list = (id: string, words: string[], go: (n: number) => void) => $(id).replaceChildren(...words.map((t, n) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { go(n); settings(); }; return b; }));
  $('kinds').replaceChildren(...KINDS.map((k) => {
    const b = document.createElement('button');
    b.dataset.kind = k;
    const row = document.createElement('i');
    row.append(...(k === 'snooker' ? [1, BLACK_ID, 1, 20, 1] : k === 'nine' ? [1, 2, 9, 3, 4] : [3, 11, 8, 14, 6]).map((id) => chip(id, k === 'snooker')));
    b.append(row, Object.assign(document.createElement('b'), { textContent: T.kinds[k] }), Object.assign(document.createElement('span'), { textContent: T.about[k] }));
    b.onclick = () => { set.kind = k; settings(); };
    return b;
  }));
  list('foe', [T.bot, T.two], (n) => { set.two = !!n; });
  list('levels', T.levels, (n) => { set.level = n; });
  list('guides', T.guides, (n) => { set.guide = n; });
  list('reds', [T.reds15, T.reds6], (n) => { set.reds = n ? 6 : 15; });
  $('heroes').replaceChildren(...CAST.map((h) => { const b = document.createElement('button'); b.append(face(h)); b.setAttribute('aria-label', nameOf(h)); b.onclick = () => { set.hero = h; document.body.classList.remove('choosing'); settings(); }; return b; }));
  $('who').onclick = () => document.body.classList.toggle('choosing');
  $('start').onclick = () => begin();
  $('again').onclick = () => begin();
  $('on').onclick = resume;
  $('leave').onclick = $('other').onclick = leave;
  $('give').onclick = () => { if (turns) { giving = true; resume(); if (mine() || (step === 'choose' && match.s.turn === 0 && !sent)) { giving = false; sent = true; $('ask').hidden = true; turns.act({ do: 'give' }); } return; } if (step === 'roll' || step === 'stroke' || step === 'between') return resume(); match.concede(two() ? match.s.turn : 0); resume(); report(match.s.turn); ready(); };
  $('mute').onclick = mute;
  $('mute').textContent = sound.muted ? T.loud : T.mute;
  $('hold').onclick = pause;
  $('views').querySelectorAll('button').forEach((b, n) => { b.onclick = () => { if (+view.deep !== n) swapView(); }; });
  $('push').onclick = togglePush;
}
const BLACK_ID = 21;

async function load(): Promise<void> {
  document.body.classList.toggle('touch', touch);
  fill();
  settings();
  show('title');
  const images: Record<string, HTMLImageElement> = {};
  await Promise.all(CAST.map(async (h) => { images[h] = await image(PICTURES[h][1]); }));
  try { view = new View($<HTMLCanvasElement>('stage'), images); } catch { $('title').textContent = T.none; return; }
  view.deep = set.deep;
  addEventListener('resize', fit);
  fit();
  $<HTMLButtonElement>('start').disabled = false;
  ruled(mod, Match, RULES);
  mods({ id: 'pool', samples, mod, party, loop, sound, mute, keys: ['pool', 'pool-keys'], set: () => ({ pool: set }), put: beside('#start') });
  guideButtons(io, '#on');
  folds = fitted('title', { set: 'match' });
  loop.start();
}
void load();
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !(turns && !party!.alone)) pause(); });
/** For the tests: the longest news there can be, or the panel of one of the questions. */
function words(n = -1): void {
  if (n < 0) { const long = (l: string[]) => l.reduce((a, b) => (b.length > a.length ? b : a)); $('ask').hidden = true; say(T.foul(who(1), long(Object.values(T.fouls))), 99, [T.points(7), T.again3].join(T.join)); return; }
  const all = Object.keys(T.options) as Option[], { s } = match;
  s.options = all.slice(n * 3, n * 3 + 3);
  match.news = [{ n: 'foul', by: 1, why: 'soft' }];
  ask();
}
// For the tests.
Object.assign(globalThis, { pool: { get party() { return party; }, get turns() { return turns; }, get mine() { return mine(); }, get match() { return match; }, get mode() { return mode; }, get step() { return step; }, get view() { return view; }, aim, set, get pull() { return pull; }, get guide() { return guide; }, begin, strike, ready, look, finish, words, frame, /** From now on only `frame` moves it. */ film: () => loop.stop() } });
