// The page around the ring: picking teams, the hands of one or two players, the bars, practice and the end.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:fighter';
import '../../../shared/content/saving';
import { FONT, Loop, Menu, ahead, Synth, Thumbs, keep, kept, type Hiss, type Note } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import { Drops, EFFORTS, Pay, onScreen } from '../../../shared/content/pay';
import { HEROES, HZ, STATS, TEAM, type HeroId } from './data';
import { BUTTONS, KEYS, Hands, both, eight } from './hands';
import type { Button, Input } from './pad';
import { SIDE, Stage, face, here, load, picturesOf, summon } from './render';
import { Sim, idle, type Dummy } from './sim';
import { T, line, type Device } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts } from './online';
import { newMusic } from './music';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const NOTES = {
  swing: ['hiss', 2400, 800, 0.08, 0.07],
  // Four weights: a slap, a punch, one with a body to it, and one that is felt in the floor.
  h1: [['hiss', 3600, 800, 0.05, 0.14], ['triangle', 290, 120, 0.06, 0.1]], h2: [['hiss', 2800, 420, 0.09, 0.2], ['triangle', 220, 70, 0.11, 0.17]],
  h3: [['hiss', 4000, 260, 0.18, 0.25], ['sine', 170, 42, 0.22, 0.32], ['square', 330, 60, 0.06, 0.05]], h4: [['hiss', 5000, 160, 0.4, 0.3], ['sine', 130, 26, 0.5, 0.42], ['sawtooth', 420, 40, 0.16, 0.08]],
  block: [['square', 520, 300, 0.05, 0.05], ['hiss', 1800, 900, 0.05, 0.1]], jump: ['sine', 260, 540, 0.11, 0.06], roll: ['hiss', 900, 2600, 0.16, 0.06], slip: ['triangle', 420, 1300, 0.18, 0.1], floor: [['hiss', 900, 160, 0.14, 0.2], ['sine', 110, 40, 0.16, 0.22]],
  ex: ['square', 500, 1500, 0.18, 0.06], super: [['sawtooth', 160, 900, 0.36, 0.08], ['triangle', 640, 1280, 0.4, 0.1]], finish: [['sawtooth', 90, 700, 0.5, 0.1], ['square', 880, 1760, 0.4, 0.05, 0.1]], empty: ['square', 150, 110, 0.12, 0.05], tech: ['triangle', 900, 1500, 0.12, 0.12], grab: ['triangle', 330, 180, 0.1, 0.12], shot: ['sawtooth', 620, 260, 0.14, 0.06], pop: ['square', 720, 180, 0.09, 0.04],
  crack: [['hiss', 7000, 2600, 0.14, 0.2], ['square', 2100, 900, 0.07, 0.04]], through: [['hiss', 8000, 1200, 0.6, 0.3], ['sine', 120, 28, 0.5, 0.4], ['square', 2600, 700, 0.2, 0.05, 0.05]],
  round: ['triangle', 392, 392, 0.16, 0.12], go: ['triangle', 520, 1050, 0.3, 0.13], ko: [['sine', 150, 26, 0.7, 0.4], ['sawtooth', 500, 60, 0.6, 0.08]], tick: ['square', 880, 860, 0.05, 0.04], won: [['triangle', 523, 523, 0.14, 0.13], ['triangle', 659, 659, 0.14, 0.13, 0.14], ['triangle', 784, 1046, 0.5, 0.14, 0.28]], lost: ['sawtooth', 280, 60, 0.9, 0.1], pick: ['square', 640, 880, 0.06, 0.05],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
const sound = new Synth<keyof typeof NOTES>(NOTES);
const music = newMusic(sound);
const stage = new Stage($<HTMLCanvasElement>('stage'));
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake(), 46, 0.5);

type Mode = 'title' | 'play' | 'paused' | 'done';
type Kind = 0 | 1 | 2;
const [SOLO, TWO, PRACTICE] = [0, 1, 2] as const;
let mode: Mode = 'title';
let kind: Kind = SOLO;
let level = 1;
const pay = new Pay(), drops = new Drops($('stage'), () => { const b = sim.s.bodies[earner()]; return place(b.x, b.y + 200); });
const place = (x: number, y: number) => onScreen($<HTMLCanvasElement>('stage'), stage.eye, x, -y);
/** Two people share one purse: the round pays for whoever is ahead. */
const earner = () => (live ? me : kind === TWO && value.made(sim.s, 1) > value.made(sim.s, 0) ? 1 : 0);
let picks: HeroId[] = [];
let sim: Sim;
let dummy: Dummy = 'stand';
/** Somebody else at this table, when a lobby is around the page, and the bout with them. Then I may be the one on the right. */
const party = Party.here<HeroId[], Opts>({ game: online, begin: together, back: () => { leave(); } });
let live: Live<Sim, Input> | null = null;
let me = 0;
let names = new Map<number, string>();
const old = kept('fighter');
level = [0, 1, 2].find((n) => n === old.level) ?? level;
const isHero = (h: unknown): h is HeroId => HEROES.includes(h as HeroId);
/** Kept for each way to play. Two players always choose anew. */
const saved: Record<number, HeroId[]> = { [SOLO]: ['kangaroo', 'badger', 'penguin'], [TWO]: [], [PRACTICE]: ['kangaroo', 'gorilla'] };
if (Array.isArray(old.team) && old.team.length === 3 && old.team.every(isHero) && new Set(old.team).size === 3) saved[SOLO] = old.team;
const need = (): number => [3, 6, 2][kind];

// ---- hands ----------------------------------------------------------------------------------------------------------
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
const io = inputs({
  id: 'fighter', lines: () => lines, keys: KEYS, pad: BUTTONS,
  on: () => mode === 'play', used: () => { if (touch) setTouch(false); },
  change: (lost) => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    write();
    if (lost && mode === 'play') pause();
  },
  pause: (byPad) => { if (byPad && party?.sheet) return; if (mode === 'play') pause(); else if (mode === 'paused') go(); else if (byPad && (mode === 'done' || picks.length === need())) void begin(); },
  mute: () => mute(),
  when: () => !party?.sheet,
  stop: () => { if (mode !== 'play') return; pause(); return () => { if (mode === 'paused') go(); }; },
});
const { controls, keys, pad, guide } = io;
const hands = new Hands(keys, io.buttons);
/** The parts of the title that become buttons where there is no room. */
let folds: ReturnType<typeof fitted> | null = null;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (guide.close() || party?.back() || folds?.close()) return; if (mode === 'paused') go(); else if (mode === 'done') show('title'); else if (picks.length) { cancel(); picks.pop(); shown(); } });
const device = (): Device => (touch ? 'touch' : pad.active ? 'pad' : 'keys');
/** What the buttons of a gamepad mean outside of the fight. */
function command(dt: number): void {
  controls.read();
  if (!pad.pressed('menu') && !pad.pressed('view')) menu.read(dt);
}
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  document.body.classList.toggle('touch', on);
  if (on && kind === TWO && mode !== 'play') setKind(SOLO);
  write();
  stage.fit();
}
addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (touch && !e.code.startsWith('Audio')) setTouch(false);
  if (mode !== 'play' && ARROW[e.code] && !guide.front) { e.preventDefault(); step(ARROW[e.code]); }
});
/** On a page the arrows, or the keys that walk, go from button to button, as a gamepad does. */
const ARROW: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
function step(way: [number, number]): void {
  const root = $(mode), all = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')].filter((b) => b.getClientRects().length), now = document.activeElement as HTMLElement;
  const next = all.includes(now) ? ahead(all, now, way) : (root.querySelector<HTMLElement>('[data-first]:not(:disabled)') ?? all[0]);
  next?.focus({ preventScroll: true });
  next?.scrollIntoView({ block: 'nearest' });
}
/** What both players hold down now. With one player everything there is belongs to them. */
function read(): [Input, Input] {
  let out: [Input, Input];
  if (kind === TWO) {
    const n = hands.count;
    out = n > 1 ? [both(hands.keys(0), hands.pad(0)), both(hands.keys(1), hands.pad(1))] : [hands.keys(0), both(hands.keys(1), hands.pad(0))];
  } else {
    let me = both(hands.keys(0), hands.keys(1));
    for (let i = 0; i < hands.count; i++) me = both(me, hands.pad(i));
    if (touch) { const on = thumbs.take(), p = thumbs.pulled; me = both(me, { ...idle(), ...eight(p?.dx ?? 0, p?.dy ?? 0, 14), light: on.has('light'), heavy: on.has('heavy'), trick: on.has('trick'), roll: on.has('roll'), super: on.has('super') }); }
    out = [me, idle()];
  }
  hands.flush();
  return out;
}
function mute(): void { sound.muted = !sound.muted; for (const b of document.querySelectorAll('.mute')) b.textContent = sound.muted ? T.soundOn : T.soundOff; }

// ---- screens -----------------------------------------------------------------------------------------------------------
const loop = new Loop((dt) => {
  music.page('game');
  command(dt);
  // The last blow is seen slowly.
  const s = sim?.s, slow = s && !live && s.phase === 'ko' && s.t < 34 ? 0.34 : 1;
  // With a friend the bout goes on while one looks at the pause page, and begins once all pictures are there.
  const on = () => (mode === 'play' || (mode === 'paused' && !!live && !party!.alone));
  if (on()) loop.steps(dt * slow, () => { if (on()) tick(); });
  if (loop.due(on())) draw(live && on() ? live.see(loop.between) : loop.between, dt * slow);
}, HZ);
function show(next: Mode): void {
  mode = next;
  for (const id of ['title', 'paused', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play' || next === 'paused');
  document.body.classList.toggle('live', next === 'play');
  hands.clear();
  pad.clear();
  thumbs.clear();
  if (next !== 'play') { const f = $(next).querySelector<HTMLElement>('[data-first]'); f?.focus({ preventScroll: true }); $(next).scrollTop = 0; }
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); stage.fit(); loop.rest(); }
function pause(): void { hints(); show('paused'); }
/** Counts what was asked for, so that a bout nobody waits for any more does not begin after all. */
let turn = 0;
let calling = false;
let failed = false;
function cancel(): void { turn++; calling = failed = false; }
async function begin(seed = (Math.random() * 2 ** 31) | 0): Promise<void> {
  if (picks.length < need() || calling) return;
  sound.wake();
  me = 0;
  saved[kind] = [...picks];
  if (kind === TWO) saved[TWO] = [];
  if (kind === SOLO) keep('fighter', { team: picks, level });
  if (party && kind === SOLO) return party.ready([...picks], { level });
  const rest = HEROES.filter((h) => !picks.includes(h));
  // Three of all the others, and nobody knows before who.
  if (kind === SOLO) for (let i = rest.length - 1, n = seed >>> 0; i > 0; i--) { n = (Math.imul(n, 1103515245) + 12345) >>> 0; const j = (n >>> 16) % (i + 1); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const teams: [HeroId[], HeroId[]] = kind === SOLO ? [[...picks], rest.slice(0, TEAM)] : kind === TWO ? [picks.filter((_, i) => i % 2 === 0), picks.filter((_, i) => i % 2 === 1)] : [[picks[0]], [picks[1]]];
  const all = teams.flat();
  if (!here(all) && !(await fetched(all))) return;
  sim = Sim.start(seed, teams, level, [true, kind === TWO], kind === PRACTICE ? 'practice' : 'team');
  pay.begin(kind === PRACTICE ? 'practice' : kind === TWO ? 'easy' : EFFORTS[level]);
  sim.s.dummy = dummy;
  fresh();
}
/** Whether all of them have come, and somebody still waits for them. */
async function fetched(all: HeroId[]): Promise<boolean> {
  const mine = ++turn;
  calling = true; failed = false; waits();
  const came = await summon(all).then(() => true, () => false);
  if (mine !== turn) return false;
  calling = false; failed = !came;
  if (failed && mode !== 'title') show('title');
  waits();
  return came;
}
/** A bout with a friend begins on both devices at once, as soon as everybody has come who fights in it. */
function together(deal: Deal<HeroId[], Opts>): void {
  show('title');
  const round = party!.playLive(online, () => (mode === 'play' ? read()[0] : idle()), (events) => { sim.events = events; happened(); });
  const go = () => {
    if (party!.deal !== deal) return;
    live = round;
    ({ sim, mine: me } = round);
    names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [round.seat.get(w.id)!, w.name]));
    pay.begin(EFFORTS[deal.opts.level]);
    fresh();
  };
  const all = round.sim.s.teams.flatMap((t) => t.heroes);
  if (here(all)) go(); else void fetched(all).then((ok) => { if (ok) go(); else if (party!.deal === deal) leave(); });
}
/** Away from the table. */
function leave(): void { live = null; me = 0; names.clear(); party?.done(); cancel(); waits(); show('title'); shown(); }
function fresh(): void {
  drops.clear();
  loop.reset();
  was.clear();
  called = 0; tipIn = 0; combo[0] = combo[1] = 0;
  dealt = { last: 0, sum: 0, best: 0 };
  $('log').replaceChildren();
  for (const id of ['note0', 'note1', 'combo0', 'combo1']) $(id).classList.remove('on');
  document.body.classList.toggle('practice', kind === PRACTICE);
  go();
  stage.reset(sim);
  tabs();
  opening();
}
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  scored({ g: 'fighter', r: kind !== SOLO ? 'done' : sim.s.won === 2 ? 'draw' : sim.s.won !== me ? 'lost' : 'won', u: 'score', n: [sim.s.teams[1 - me].at, sim.s.teams[me].at], s: sim.s.tick / HZ, h: picks[0] });
  const s = sim.s, { won } = s;
  $('done').dataset.end = won === 2 ? 'draw' : kind === SOLO && won !== me ? 'lost' : 'won';
  $('result').textContent = won === 2 ? T.draw : kind === SOLO ? (won !== me ? T.lost : T.won) : T.wins(won ? T.two : T.one);
  const side = kind === TWO && won === 1 ? 1 : me, t = s.teams[side], secs = Math.round(s.tick / HZ);
  $('left').replaceChildren(...s.teams[won === 1 ? 1 : 0].heroes.map((h, i) => { const el = face(h); el.classList.toggle('out', i < s.teams[won === 1 ? 1 : 0].at); return el; }));
  const values = [`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, Math.round(t.dealt), t.best, s.tab];
  $('stats').replaceChildren(...T.stats.map((name, i) => { const el = document.createElement('div'), b = document.createElement('b'); b.textContent = `${values[i]}`; el.append(b, name); return el; }));
  pay.prize(Math.max(value.prize(s, me), kind === TWO ? value.prize(s, 1) : 0));
  pay.show($('stats'));
  show('done');
}

// ---- one tick -------------------------------------------------------------------------------------------------------------
let called = 0;
let tipIn = 0;
const combo = [0, 0];
let dealt = { last: 0, sum: 0, best: 0 };
/** Large in the middle for so many ticks. */
function call(text: string, ticks: number, look = ''): void { const el = $('call'); el.textContent = text; el.dataset.look = look; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; called = ticks; }
/** Small, at the side of whoever it is about. */
function note(side: number, text: string): void { const el = $(`note${side}`); el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
const name = (side: number): string => T.heroes[sim.s.bodies[side].hero].name;
function opening(): void { call(T.round(name(0), name(1)), 80, 'round'); sound.play('round'); tipIn = 0; }
function tick(): void {
  stage.remember(sim);
  if (live) live.step();
  else { const input = read(); sim.step(input); if (kind === PRACTICE) record(input[0]); happened(); }
  const s = sim.s;
  drops.owed += pay.made(value.made(s, earner()));
  if (called > 0 && --called === 0) $('call').hidden = true;
  if (tipIn > 0 && --tipIn === 0) $('say').hidden = true;
  for (const i of [0, 1]) if (combo[i] > 0 && --combo[i] === 0) $(`combo${i}`).classList.remove('on');
  if (s.phase === 'fight' && s.clock > 0 && s.clock <= 10 * HZ && s.clock % HZ === 0) sound.play('tick');
  // From a friend's device a step or two may never come.
  if (s.phase === 'over' && (live ? s.t >= 70 : s.t === 70)) finish();
}
/** After every step, of this device or of the one that runs the bout. */
function happened(): void {
  const s = sim.s;
  for (const e of sim.events) switch (e.e) {
    case 'hit': {
      sound.play(e.dmg >= 95 ? 'h4' : e.level > 2 || e.dmg >= 60 ? 'h3' : e.dmg >= 36 ? 'h2' : 'h1');
      if (e.by === 0) { dealt.sum = e.hits === 1 ? e.dmg : dealt.sum + e.dmg; dealt.last = e.dmg; dealt.best = Math.max(dealt.best, dealt.sum); }
      if (e.hits > 1) { combo[e.by] = 70; const el = $(`combo${e.by}`); el.firstElementChild!.textContent = `${e.hits}`; el.classList.add('on'); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
      break;
    }
    case 'swing': case 'jump': case 'roll': case 'floor': case 'pop': case 'grab': case 'block': case 'shot': sound.play(e.e); break;
    case 'ex': sound.play('ex'); note(e.id, T.ex); break;
    case 'slip': sound.play('slip'); note(e.id, T.slip); break;
    case 'tech': sound.play('tech'); note(e.id, T.tech); break;
    case 'empty': sound.play('empty'); note(e.id, T.empty); break;
    case 'super': sound.play('super'); note(e.id, T.heroes[s.bodies[e.id].hero].super); break;
    case 'finish': sound.play('finish'); note(e.id, T.title); if (tipIn) tipIn = 1; break;
    case 'crack': sound.play('crack'); note(1 - e.side, T.crack); break;
    case 'through': sound.play('through'); call(T.through, 62, 'tab'); break;
    case 'go': sound.play('go'); if (kind !== PRACTICE) call(T.go, 44, 'go'); if (!s.teams[1 - me].human && kind !== PRACTICE) { const n = s.round - 1; if (n < T.tips.length) { tip(line(T.tips[n], device(), s.bodies[me].hero)); tipIn = 330; } } break;
    case 'time': sound.play('ko'); call(T.time, 110, 'ko'); break;
    case 'ko': sound.play('ko'); call(s.bodies.every((b) => b.hp <= 0) ? T.draw : T.ko, 110, 'ko'); { const w = s.bodies[1 - e.id]; if (w.hp >= STATS[w.hero].hp) note(1 - e.id, T.perfect); } break;
    case 'round': tabs(); opening(); break;
    case 'over': sound.play(kind === SOLO && s.won !== me ? 'lost' : 'won'); break;
    default:
  }
  stage.events(sim);
  for (const e of sim.events) if (e.e === 'ko' && e.id !== earner()) drops.fall(place(s.bodies[e.id].x, s.bodies[e.id].y + 120));
}
function tip(text: string): void { const el = $('say'); el.replaceChildren(kbd(text)); io.caps(el); el.hidden = false; }

// ---- practice -----------------------------------------------------------------------------------------------------------------
const ARROWS = ['↖', '↑', '↗', '←', '', '→', '↙', '↓', '↘'];
let before: Input = idle();
/** The last things that were pressed, newest first. */
function record(i: Input): void {
  const dir = i.x !== before.x || i.y !== before.y ? ARROWS[(i.y + 1) * 3 + i.x + 1] : '';
  const on = (['light', 'heavy', 'trick', 'roll', 'super'] as const).filter((b) => i[b] && !before[b]);
  if (i.jump && !before.jump) $('log').prepend(mark('↑'));
  before = i;
  if (dir) $('log').prepend(mark(dir));
  for (const b of on) $('log').prepend(mark(T[b], b));
  while ($('log').childElementCount > 12) $('log').lastElementChild!.remove();
}
function mark(text: string, b = ''): HTMLElement { const el = document.createElement('span'); el.textContent = text; el.dataset.b = b; return el; }

// ---- the bars -------------------------------------------------------------------------------------------------------------------
/** What is on the page already, so that only changes are written. */
const was = new Map<string, string>();
function put(key: string, value: string, write: (v: string) => void): void { if (was.get(key) !== value) { was.set(key, value); write(value); } }
/** Who is in, who waits and who is out, as the tabs of a window. */
function tabs(): void {
  for (const i of [0, 1]) {
    const t = sim.s.teams[i];
    $(`tabs${i}`).replaceChildren(...t.heroes.map((h, n) => { const el = document.createElement('div'), b = document.createElement('b'); b.textContent = T.heroes[h].name; el.append(face(h), b); el.className = n < t.at ? 'out' : n === t.at ? 'in' : ''; return el; }));
    const whose = i === me && live ? party!.you : names.get(i);
    if (whose) $(`tabs${i}`).append(Object.assign(document.createElement('em'), { textContent: whose }));
  }
}
function bars(): void {
  const s = sim.s;
  s.bodies.forEach((b, i) => {
    const life = Math.max(0, Math.round((b.hp / STATS[b.hero].hp) * 1000) / 10);
    put(`hp${i}`, `${life}%`, (v) => { $(`hp${i}`).style.width = v; $(`lag${i}`).style.width = v; });
    put(`low${i}`, `${life < 25}`, (v) => { $(`hp${i}`).classList.toggle('low', v === 'true'); });
    const { power } = s.teams[i];
    put(`power${i}`, `${Math.floor(power)}`, (v) => { $(`power${i}`).style.width = `${v}%`; $(`pct${i}`).textContent = `${v}%`; $(`batt${i}`).classList.toggle('full', power >= 100); $(`batt${i}`).classList.toggle('half', power >= 50); if (i === me) { $('b-super').classList.toggle('none', power < 50); $('b-super').classList.toggle('full', power >= 100); } });
  });
  put('clock', kind === PRACTICE ? '∞' : `${Math.ceil(s.clock / HZ)}`, (v) => { $('clock').textContent = v; $('clock').classList.toggle('late', +v <= 10); });
  if (kind === PRACTICE) put('dealt', `${dealt.last} ${dealt.sum} ${dealt.best}`, () => { $('dealt').textContent = `${T.damage} ${Math.round(dealt.last)} · ${T.total} ${Math.round(dealt.sum)} · ${T.best} ${Math.round(dealt.best)}`; });
}
function draw(between: number, dt: number): void {
  if (!sim || mode === 'title' || mode === 'done') return;
  stage.draw(sim, between, mode === 'play' ? dt : 0);
  bars();
}

// ---- picking --------------------------------------------------------------------------------------------------------------------
let looked: HeroId = 'kangaroo';
function setKind(k: Kind): void { cancel(); saved[kind] = [...picks]; kind = k; picks = [...saved[k]]; if (picks.length) looked = picks[0]; shown(); }
function choose(h: HeroId): void {
  cancel();
  sound.wake(); sound.play('pick');
  looked = h;
  const at = picks.indexOf(h);
  if (at >= 0) picks.splice(at, 1);
  else if (picks.length < need()) picks.push(h);
  // Everybody is there already: whoever came last makes room.
  else picks[picks.length - 1] = h;
  fetchPicks();
  shown();
}
/** Asks for those who are picked already, so that nobody has to wait later. */
function fetchPicks(): void { summon(picks).catch(() => {}); }
/** Whose pick this is: 0 the first player or the team, 1 the other. */
const whose = (i: number): number => (kind === SOLO ? 0 : i % 2);
function waits(): void { shown(); $('again').textContent = calling ? T.loading : T.again; }
/** The places of the team, the second player's after a gap. Pressed, somebody leaves again. */
function places(): void {
  const all = Array.from({ length: need() }, (_, i) => i).sort((a, b) => whose(a) - whose(b) || a - b), el = $('team');
  if (el.childElementCount !== all.length) el.replaceChildren(...all.map(() => { const b = document.createElement('button'); b.append(document.createElement('img'), document.createElement('i')); return b; }));
  all.forEach((i, n) => {
    const b = el.children[n] as HTMLButtonElement, h = picks[i], img = b.firstElementChild as HTMLImageElement;
    b.style.setProperty('--side', SIDE[whose(i)]);
    b.classList.toggle('gap', n > 0 && whose(i) !== whose(all[n - 1]));
    b.classList.toggle('next', i === picks.length);
    img.hidden = !h;
    if (h && img.dataset.of !== h) { img.src = face(h).src; img.alt = ''; img.dataset.of = h; }
    b.lastElementChild!.textContent = kind === SOLO ? `${i + 1}` : kind === TWO ? `${whose(i) + 1}P·${Math.floor(i / 2) + 1}` : i ? T.dummy : '1P';
    b.setAttribute('aria-label', h ? T.heroes[h].name : `${i + 1}`);
    b.onclick = () => { if (!picks[i]) return; cancel(); sound.wake(); sound.play('pick'); looked = picks[i]; picks.splice(i, 1); shown(); };
  });
}
function shown(): void {
  HEROES.forEach((h, i) => { const el = $('heroes').children[i] as HTMLElement, at = picks.indexOf(h); el.setAttribute('aria-pressed', `${at >= 0}`); el.style.setProperty('--side', SIDE[whose(at)]); (el.lastElementChild as HTMLElement).textContent = at < 0 ? '' : kind === SOLO ? `${at + 1}` : kind === TWO ? `${whose(at) + 1}P·${Math.floor(at / 2) + 1}` : at ? T.dummy : '1P'; });
  [...$('kinds').children].forEach((b, i) => b.setAttribute('aria-pressed', `${i === kind}`));
  [...$('levels').children].forEach((b, i) => b.setAttribute('aria-pressed', `${i === level}`));
  $('levels').hidden = kind === TWO;
  $('title').classList.toggle('two', kind === TWO);
  $('heroes').dataset.now = picks.map((h) => T.heroes[h].name).join(' · ');
  const left = need() - picks.length;
  $('hint').textContent = calling ? T.loading : failed ? T.failed : !left ? T.ready : kind === SOLO ? T.pick(left) : kind === TWO ? T.pickTwo(whose(picks.length) + 1, Math.floor(picks.length / 2) + 1) : T.pickOne[picks.length];
  $<HTMLButtonElement>('start').disabled = left > 0;
  places();
  const w = T.heroes[looked];
  $<HTMLImageElement>('portrait').src = face(looked).src;
  $('about').replaceChildren(Object.assign(document.createElement('b'), { textContent: w.name }), ` ${w.about}`);
  $('moves').textContent = `${T.moves}: ${[w.f, w.u, w.d, w.super].join(' · ')}`;
  hints();
}
/** Writes a line in which what stands in [ ] is a key, and in { } a button of a gamepad. */
function kbd(text: string): HTMLElement {
  const el = document.createElement('span');
  for (const part of text.split(/(\[.+?\]|\{.+?\})/)) if (/^[[{]/.test(part)) { const k = document.createElement('kbd'); if (part[0] === '{') k.dataset.cap = part.slice(1, -1); else k.dataset.key = k.textContent = part.slice(1, -1); el.append(k); } else el.append(part);
  return el;
}
function hints(): void {
  const d = device(), hero = mode === 'title' || !sim ? looked : sim.s.bodies[me].hero;
  const put = (id: string, all: string[]) => $(id).replaceChildren(...all.map((l) => kbd(line(l, d, hero))));
  put('keys', kind === TWO && !touch ? [...(d === 'pad' ? T.keys.map((l) => line(l, 'keys', hero)) : T.keys), ...T.second, T.padTwo] : d === 'touch' ? [T.keys[0], T.keys[2]] : T.keys);
  put('more', kind === TWO && !touch ? [...T.more.slice(0, 4), ...T.second] : T.more);
  $('dummies').hidden = kind !== PRACTICE;
  io.caps();
}
function write(): void { if (!ready) return; for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = T[el.dataset.t as 'title']; shown(); }
let ready = false;
function buttons(id: string, names: string[], press: (i: number) => void): void { $(id).replaceChildren(...names.map((n, i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { sound.wake(); sound.play('pick'); press(i); }; return b; })); }

void load().then(() => {
  document.documentElement.style.setProperty('--font', FONT);
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]')) el.setAttribute('aria-label', T[el.dataset.label as 'title']);
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
  // An iPhone sends no touch into a frame unless something on the page itself listens for it.
  document.body.addEventListener('touchstart', () => {}, { passive: false });
  $('heroes').append(...HEROES.map((h) => {
    const b = document.createElement('button'), label = document.createElement('span'), badge = document.createElement('i');
    label.textContent = T.heroes[h].name;
    b.append(face(h), label, badge);
    b.setAttribute('aria-label', T.heroes[h].name);
    b.onclick = () => choose(h);
    b.onpointerenter = b.onfocus = () => { if (looked !== h) { looked = h; shown(); } };
    return b;
  }));
  buttons('kinds', T.kinds, (i) => setKind(i as Kind));
  buttons('levels', T.levels, (i) => { level = i; shown(); });
  buttons('dummies', T.dummies, (i) => { dummy = (['stand', 'block', 'fight'] as const)[i]; sim.again(dummy); wooden(); });
  const wooden = () => [...$('dummies').children].forEach((b, i) => b.setAttribute('aria-pressed', `${['stand', 'block', 'fight'][i] === dummy}`));
  wooden();
  picks = [...saved[SOLO]];
  looked = picks[0];
  fetchPicks();
  ready = true;
  $('start').onclick = () => void begin();
  $('again').onclick = () => { if (picks.length < need()) show('title'); else void begin(); };
  $('random').onclick = () => { cancel(); sound.wake(); sound.play('pick'); picks = [...HEROES].map((h) => [Math.random(), h] as const).sort((a, b) => a[0] - b[0]).slice(0, need()).map(([, h]) => h); looked = picks[0]; fetchPicks(); shown(); };
  $('resume').onclick = () => { sound.wake(); go(); };
  $('leave').onclick = $('other').onclick = leave;
  $('pause').onclick = pause;
  for (const b of document.querySelectorAll<HTMLElement>('.mute')) b.onclick = mute;
  addEventListener('resize', () => { stage.fit(); });
  addEventListener('blur', () => { if (mode === 'play' && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
  setTouch(touch);
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'fighter', samples, mod, party, loop, sound, keys: ['fighter', 'fighter-keys'], set: () => ({ fighter: { team: saved[SOLO], level } }), need: picturesOf });
  guideButtons(io, '#resume');
  folds = fitted('title', { heroes: 'hero' });
  loop.start();
  // For the test: look inside, turn the clock by hand, and start a bout that is always the same.
  (window as unknown as { fighter: unknown }).fighter = { party, get live() { return live; }, get me() { return me; }, get sim() { return sim; }, get mode() { return mode; }, begin, tick, stop: () => loop.stop(), go: () => loop.start(), frame: (dt: number) => { loop.steps(dt, () => { if (mode === 'play') tick(); }); draw(loop.between, dt); } };
});
