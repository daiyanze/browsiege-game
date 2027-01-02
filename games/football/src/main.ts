// The page around the match: the choices before it, the keys, what is written over the picture, replays and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:football';
import '../../../shared/content/saving';
import { Choice, Loop, Notice, Thumbs, clamp, keep, kept } from '../../../shared/engine';
import { hands as inputs } from '../../../shared/content/inputs';
import { gameMenu } from '../../../shared/content/menu';
import { gameSettings } from '../../../shared/content/settings';
import { lines } from './guide';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { FORMATIONS, HZ } from './data';
import { Stage, dress, map, shot, type Hud, type Shot } from './render';
import PICTURES from 'virtual:players';
import { Sim, idle, type Event, type Input } from './sim';
import { music } from './music';
import { crowd, sound } from './sound';
import { T, forPad } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts } from './online';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
/** How good blue's helpers are, and red. */
const LEVELS = [[0.6, 0.35], [0.55, 0.7], [0.5, 1]] as const;
const HALVES = [2, 3, 5];
const stage = new Stage($<HTMLCanvasElement>('stage'));
const pay = new Pay();
/** Whether anybody has touched the ball by hand: blue plays on without that. */
let acted = false;
/** Friends at this table, when a lobby is around the page, and the match with them. */
const party = Party.here<string, Opts>({ game: online, sides: () => 4, begin: together, back: title });
let live: Live<Sim, Input> | null = null;
/** Which of the people one is, and on which side. */
let mine = 0;
let us: 0 | 1 = 0;
let names = new Map<number, string>();
/** Whom somebody else steers, and what they are called. */
const mates = (): { id: number; name: string }[] => sim.s.people.flatMap((h) => (h.seat !== mine && names.has(h.seat) ? [{ id: h.me, name: names.get(h.seat)! }] : []));
const hand = () => sim.s.people.find((h) => h.seat === mine);
const last = kept('football');
const picked = { press() { sound.wake(); sound.play('pick'); }, change: () => save() };
/** A pitch seen from above, with where everybody stands. Blue plays to the right. */
function plan(f: string): HTMLElement[] {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, b = document.createElement('b');
  c.width = 116; c.height = 76;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#3f9a4e' : '#479f55'; g.fillRect(i * 14.5, 0, 14.5, 76); }
  g.strokeStyle = '#ffffff8c'; g.strokeRect(2.5, 2.5, 111, 71); g.strokeRect(2.5, 22.5, 14, 31); g.strokeRect(99.5, 22.5, 14, 31);
  g.beginPath(); g.moveTo(58.5, 2); g.lineTo(58.5, 74); g.moveTo(68.5, 38); g.arc(58.5, 38, 10, 0, 7); g.stroke();
  for (const s of FORMATIONS[f]) { const x = Math.round(5 + s.u * 110), y = Math.round(38 + s.v * 32); g.fillStyle = '#0e1424'; g.fillRect(x - 4, y - 4, 8, 8); g.fillStyle = s.role === 'gk' ? '#ffe14d' : '#2f7bff'; g.fillRect(x - 3, y - 3, 6, 6); g.fillStyle = '#eefbea'; g.fillRect(x - 3, y - 3, 6, 2); }
  b.textContent = f;
  return [c, b];
}
const formation = new Choice($('forms'), { of: Object.keys(FORMATIONS), usual: '4-3-3', was: last.formation, draw: plan, ...picked });
const level = new Choice($('levels'), { of: LEVELS.map((_, n) => n), usual: 1, was: last.level, draw: (n) => T.levels[n], ...picked });
const half = new Choice($('halves'), { of: HALVES, usual: 3, was: last.half, draw: (n) => T.minutes(n), ...picked });
/** How blue plays. A new match begins as usual again. */
const mind = new Choice($('minds'), { of: T.mind.map((_, n) => n), usual: 1, draw: (n) => T.mind[n], press(n) { sound.wake(); setMind(n); } });
const chosen = () => ({ formation: formation.value, level: level.value, half: half.value });
const save = () => keep('football', chosen());

// ---- keys and thumbs -------------------------------------------------------------------------------
type Button = 'shoot' | 'pass' | 'through' | 'lob' | 'sprint';
type Action = 'left' | 'right' | 'up' | 'down' | 'swap' | Button;
const wake = () => { sound.wake(); crowd.wake(); };
const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => { wake(); if (replay) skip = true; });
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
/** The cross sets how blue plays: held back, as usual, forward. */
const MINDS = ['left', 'up', 'right'] as const;
const io = inputs<Action, 'swap' | Button, 'load' | 'turn'>({
  id: 'football', lines: () => lines.map(([acts, what, says]) => [acts, what, acts in T.buttons && says?.touch !== null ? { ...says, touch: [...new Set(T.buttons[acts as Button])].join(' / ') } : says]),
  keys: { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyS: 'pass', KeyW: 'through', KeyA: 'lob', KeyD: 'shoot', KeyQ: 'swap' },
  pad: { south: 'pass', north: 'through', west: 'lob', east: 'shoot', l1: 'swap', l2: 'swap', r1: 'sprint', r2: 'sprint' },
  used: () => { if (touch) setTouch(false); if (replay) skip = true; },
  change: () => {
    if (pad.active) { wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    minds();
  },
  when: (): boolean => shell.now !== 'load',
  settings: gameSettings('football', [sound, crowd], () => { sound.wake(); sound.play('pick'); }), party,
  around: {
    screens: { load: $('load'), title: $('title'), paused: $('pause'), turn: $('turn'), done: $('done') },
    alone: () => !live,
    change(now, was) {
      if (now === 'title' && was !== 'title') greet();
      if (now === 'play' && askTurn()) return shell.show('turn');
      document.body.classList.toggle('playing', now === 'play');
      thumbs.clear();
      if (now === 'play') loop.rest(); else crowd.hush();
    },
    back: () => { if (shell.now === 'turn') shell.show('play'); },
    begin: () => { if (shell.now === 'turn') shell.show('play'); else if (shell.now !== 'load') start(); },
  },
});
const { keys, pad, guide, shell } = io;
function minds(): void { $('minds-how').textContent = pad.active ? T.mind.map((w, i) => `${pad.cap(MINDS[i])} ${w}`).join('　') : T.tactic; }
/** What the buttons of a gamepad mean in the match, beside the ones that play. */
function command(dt: number): void {
  io.look(dt);
  if (shell.now !== 'play' || io.front) return;
  if (replay && (['south', 'east', 'west', 'north'] as const).some((b) => pad.pressed(b))) { skip = true; pad.clear(); }
  MINDS.forEach((b, i) => { if (pad.pressed(b)) setMind(i); });
}
/** A line that is written for keys, for what the player holds. */
const held = ([keyed, thumbed]: [string, string]): string => (touch ? thumbed : io.named(pad.active ? forPad(keyed) : keyed));
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on && Math.min(innerWidth, innerHeight) < 600;
  stage.fit();
  document.body.classList.toggle('touch', on);
}
/** Whether the player said that an upright phone is fine. */
let upright = false;
const askTurn = () => touch && !upright && innerWidth < innerHeight && innerWidth < 620;
addEventListener('resize', () => {
  setTouch(touch);
  if (shell.now === 'turn' && innerWidth > innerHeight) shell.show('play');
  else if (shell.now === 'play' && askTurn()) shell.show('turn');
});
// Inside a frame an iPhone only passes touches on when something in the body listens for them.
document.body.addEventListener('touchstart', () => {}, { passive: true });
addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (n >= 0 && shell.now === 'play') setMind(n);
});
let tactic = -1;
function read(): Input { const i = { ...hands(), mind: tactic }; tactic = -1; return i; }
function hands(): Omit<Input, 'mind'> {
  if (touch) {
    const now = thumbs.take();
    const p = thumbs.pulled;
    const far = p ? hyp(p.dx, p.dy) : 0;
    const ours = sim.ours(us);
    const k = far > 9 ? Math.min(1, far / 30) / far : 0;
    return { x: p ? p.dx * k : 0, y: p ? p.dy * k : 0, sprint: now.has('sprint'), pass: now.has('pass'), through: ours && now.has('through'), lob: now.has('lob'), shoot: now.has('shoot'), swap: !ours && now.has('through') };
  }
  if (pad.active) {
    const i = { x: pad.left.x, y: pad.left.y, sprint: pad.down('sprint'), pass: pad.down('pass'), through: pad.down('through'), lob: pad.down('lob'), shoot: pad.down('shoot'), swap: pad.down('swap') };
    pad.flush();
    return i;
  }
  const on = (a: Action) => keys.down(a);
  const i = { x: keys.axis('left', 'right'), y: keys.axis('up', 'down'), sprint: on('sprint'), pass: on('pass'), through: on('through'), lob: on('lob'), shoot: on('shoot'), swap: on('swap') };
  keys.flush();
  return i;
}

// ---- the match and its pictures ----------------------------------------------------------------------
let sim: Sim;
let before: Shot;
let now: Shot;
/** The last seconds, for the replay. */
let reel: Shot[] = [];
let scoredAt = -1;
let replay: { shots: Shot[]; at: number } | null = null;
let skip = false;
let endIn = 0;
let heat = 0;
let cheer = 0;
let goals: { minute: string; team: 0 | 1; name: string; own: boolean }[] = [];
let cards: [number, number][] = [[0, 0], [0, 0]];

function begin(human: boolean): void {
  away();
  sim = new Sim({ seed: (Math.random() * 2 ** 31) | 0, formation: formation.value, half: half.value * 60, level: human ? [LEVELS[level.value][0], LEVELS[level.value][1]] : [0.7, 0.7], human });
  pay.begin(human ? EFFORTS[level.value] : 'practice');
  fresh();
}
function fresh(): void {
  acted = false;
  now = before = shot(sim, true);
  reel = [];
  replay = null;
  scoredAt = -1;
  endIn = 0;
  goals = [];
  cards = [[0, 0], [0, 0]];
  tactic = -1;
  mind.value = 1;
  stage.cut();
  loop.reset();
}
/** A match with friends begins on every device at once. */
function together(deal: Deal<string, Opts>): void {
  news = [];
  live = party!.playLive(online, () => { const i = shell.now === 'play' ? read() : idle(); if (i.pass || i.through || i.lob || i.shoot) acted = true; return i; }, (events) => news.push(...events));
  ({ sim, mine } = live);
  us = hand()!.team;
  names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  pay.begin(EFFORTS[deal.opts.level]);
  fresh();
  kickoff();
}
/** The match with friends is over for this device. */
function away(): void { live = null; party?.done(); names.clear(); [mine, us] = [0, 0]; }
/** What happened since the last picture, on whichever device runs the match. */
let news: Event[] = [];
/** The minute a real match would be in. */
function minute(): string {
  const s = sim.s;
  const m = (s.clock / HZ / sim.setup.half) * 45;
  const base = s.half === 1 ? 0 : 45;
  return m >= 45 ? `${base + 45}+${Math.ceil(m - 45 + 0.01)}` : `${base + Math.floor(m) + 1}`;
}
function step(human: boolean): void {
  const order = human ? read() : idle();
  if (order.pass || order.through || order.lob || order.shoot) acted = true;
  sim.step(order);
  happened(human);
}
function happened(human: boolean, rate = HZ): void {
  if (human && acted) pay.made(value.made(sim.s, us));
  let cut = false;
  for (const e of sim.events) { if (e.e === 'cut' || (e.e === 'set' && e.kind === 'kickoff')) cut = true; if (human) hear(e); }
  before = now;
  now = shot(sim, cut, rate);
  if (cut) stage.cut();
  reel.push(now);
  if (reel.length > 330) reel.shift();
}
function hear(e: Event): void {
  const near = 'id' in e && e.id === hand()?.me ? 1 : 0.7;
  if (e.e === 'kick') sound.play(e.force > 32 ? 'hard' : 'kick', near * clamp(e.force / 34, 0.4, 1));
  else if (e.e === 'touch') sound.play('touch', near);
  else if (e.e === 'bounce') sound.play('bounce', clamp(e.force / 16, 0.2, 1));
  else if (e.e === 'post') { sound.play('post'); cheer = 0.45; say(T.post, 1.2); }
  else if (e.e === 'net') sound.play('net');
  else if (e.e === 'tackle') sound.play('tackle', near);
  else if (e.e === 'slide') sound.play('slide', near);
  else if (e.e === 'save') { sound.play('save'); cheer = 0.4; say(T.saved(name(e.id)), 1.2); }
  else if (e.e === 'miss') { cheer = 0.3; say(T.miss, 1); }
  else if (e.e === 'whistle') { sound.play(e.n === 3 ? 'long' : 'whistle'); for (let i = 1; i < e.n; i++) setTimeout(() => sound.play(i === e.n - 1 ? 'long' : 'whistle'), i * 330); }
  else if (e.e === 'goal') {
    sound.play(e.team !== us ? 'sad' : 'goal');
    cheer = e.team !== us ? 0.7 : 1;
    scoredAt = reel.length;
    const m = minute();
    goals.push({ minute: m, team: e.team, name: name(e.id), own: e.own });
    say(T.goal, 2.6, `${m}′ ${name(e.id)}${e.own ? T.own : ''}`, e.team ? 'red' : 'blue');
  } else if (e.e === 'foul') {
    if (e.card) cards[e.id > 10 ? 1 : 0][e.card === 'red' ? 1 : 0]++;
    say(e.card ? T[e.card] : T.foul, 1.8, name(e.id), e.card || '');
  } else if (e.e === 'offside') say(T.offside, 1.6, name(e.id));
  else if (e.e === 'half') say(T.half, 2.6, `${sim.s.score[0]} - ${sim.s.score[1]}`);
  else if (e.e === 'over') say(T.over, 2.6);
  else if (e.e === 'set') {
    if (e.kind === 'kickoff') say(T.set.kickoff, 1.8, sim.s.dir[us] > 0 ? T.right : T.left);
    else if (!notice.now || !['foul', 'offside'].some((k) => sim.events.some((v) => v.e === k))) say(T.set[e.kind], 1.2, T.team[e.team], e.team ? 'red' : 'blue');
  }
}
const name = (id: number) => T.names[sim.s.players[id].animal];

// ---- what is written over it -----------------------------------------------------------------------------
const notice = new Notice<{ big: string; small: string; kind: string }>((n) => {
  if (n) { $('big').textContent = n.big; $('small').textContent = n.small; $('note').dataset.kind = n.kind; }
  $('note').hidden = !n;
});
function say(big: string, secs: number, small = '', kind = ''): void { notice.say({ big, small, kind }, secs); }
const written = new Map<string, string>();
function put(id: string, text: string): void { if (written.get(id) !== text) { written.set(id, text); $(id).textContent = text; } }
let first = 0;
function board(dt: number): void {
  const s = sim.s;
  const m = Math.min(45, (s.clock / HZ / sim.setup.half) * 45) + (s.half === 1 ? 0 : 45);
  const extra = s.clock > sim.setup.half * HZ;
  put('goals', `${s.score[0]} - ${s.score[1]}`);
  put('clock', extra ? `${s.half === 1 ? 45 : 90}:00 +` : `${String(Math.floor(m)).padStart(2, '0')}:${String(Math.floor((m % 1) * 60)).padStart(2, '0')}`);
  const me = s.players[hand()?.me ?? -1];
  if (me) { put('who', `${me.shirt}  ${T.names[me.animal]}`); $('breath').style.transform = `scaleX(${me.breath})`; $('breath').classList.toggle('low', me.breath < 0.4); }
  put('tactic', T.mind[s.mind[us]]);
  const set = s.set;
  const mine = set?.ready && set.taker === hand()?.me ? held(T.how[set.kind]) : '';
  if (first > 0 && s.phase === 'play') first -= dt;
  put('tip', replay ? '' : mine || (first > 0 ? held(T.first) : ''));
  $('help').hidden = !written.get('tip');
  if (touch) { const n = sim.ours(us) ? 0 : 1; for (const b of Object.keys(T.buttons) as Button[]) put(`b-${b}`, T.buttons[b][n]); $('pad').classList.toggle('without', !!n); }
  notice.step(dt);
  const x = sim.up(0, s.ball.x) / 96;
  heat += (clamp(Math.abs(x - 0.5) * 2.4 - 0.4, 0, 1) - heat) * Math.min(1, dt * 2);
}

const small = $<HTMLCanvasElement>('map');
let mapIn = 0;
const loop = new Loop((dt) => {
  music.page('game');
  command(dt);
  if (shell.now === 'load') return;
  const human = shell.now !== 'title';
  if (replay) {
    // At half speed, and the match waits.
    if (shell.now === 'play') replay.at += dt * HZ * 0.5;
    const i = Math.floor(replay.at);
    if (skip || i + 1 >= replay.shots.length) { replay = null; $('replay').hidden = true; document.body.classList.remove('again'); stage.cut(); before = now; loop.reset(); keys.flush(); pad.flush(); thumbs.take(); }
    else { if (loop.due(shell.now === 'play')) stage.draw(replay.shots[i], replay.shots[i + 1], replay.at - i, shell.now === 'play' ? dt : 0, NO_HUD, true); if (shell.now === 'play') board(dt); return; }
  }
  // With friends the match goes on while one looks at the pause page.
  const on = shell.now === 'play' || (!!live && !party!.alone && shell.now !== 'done');
  let between = loop.between;
  if (live) {
    if (on) loop.steps(dt, () => { live!.step(); if (live!.leads) { sim.events = news.splice(0); happened(true); } });
    between = live.see(loop.between);
    // Elsewhere the match is seen as it is at this very moment, not step by step.
    if (on && !live.leads) { sim.events = news.splice(0); happened(true, 1 / Math.max(dt, 0.004)); }
  } else if (on || shell.now === 'title') loop.steps(dt, () => { if (!replay) step(human); });
  if (human && on) {
    board(dt);
    if (sim.s.phase === 'goal' && sim.s.hold > 150 && scoredAt >= 0 && !live) {
      const at = reel.length - 150;
      replay = { shots: reel.slice(Math.max(0, at - 165), at + 45), at: 0 };
      scoredAt = -1;
      skip = false;
      stage.cut();
      $('replay').hidden = false;
      document.body.classList.add('again');
      notice.clear();
    }
    if (sim.s.phase === 'over' && (endIn += dt) > 2) finish();
  } else if (shell.now === 'title' && sim.s.phase === 'over') begin(false);
  if (!loop.due(on || shell.now === 'title')) return;
  const s = sim.s;
  const own = hand();
  const set = s.set?.ready && s.set.team === us && human ? { id: s.set.taker } : null;
  const target = human && s.to >= 0 && s.players[s.to].team === us && s.ball.held < 0 && s.aimed === 'pass' && s.to !== own?.me ? s.to : -1;
  stage.draw(before, now, between, on || shell.now === 'title' ? dt : 0, human ? { me: own?.me ?? -1, charge: own?.charging ? clamp((own.charge - 4) / 42, 0, 1) : 0, aim: set, target, mates: mates() } : NO_HUD);
  if (human && (mapIn -= dt) <= 0) { mapIn = 0.05; map(small, now, own?.me ?? -1, mates().map((x) => x.id)); }
  if (shell.now === 'play') { crowd.set(heat, dt, cheer); cheer = 0; }
});
const NO_HUD: Hud = { me: -1, charge: 0, aim: null, target: -1 };

// ---- screens -----------------------------------------------------------------------------------------------
/** For the film on the website: the computer plays `n` steps for both, and one picture is drawn. With `again` it is one of a replay. */
function film(n: number, dt: number, again: Shot[] | null, at = 0): void {
  const s = sim.s;
  $('replay').hidden = !again;
  document.body.classList.toggle('again', !!again);
  if (again) { notice.clear(); stage.draw(again[Math.floor(at)], again[Math.floor(at) + 1], at % 1, dt, NO_HUD, true); return; }
  for (let i = 0; i < n; i++) { s.people = []; step(true); }
  const o = sim.owner() ?? s.players[Math.max(0, s.last)];
  if (o.team === 0) filmed = o.id;
  s.people = [{ seat: 0, team: 0, me: filmed, swapped: 0, charge: 0, charging: '', order: null, was: idle() }];
  board(dt);
  stage.draw(before, now, 1, dt, { me: filmed, charge: 0, aim: null, target: -1 });
  map(small, now, filmed);
}
let filmed = 9;
function title(): void { if (shell.now === 'title') greet(); else shell.show('title'); }
/** Behind the title the computer plays both sides. */
function greet(): void { begin(false); notice.clear(); $('replay').hidden = true; document.body.classList.remove('again'); }
function start(): void {
  wake();
  save();
  if (party) return party.ready(formation.value, { level: level.value, half: half.value, versus: false });
  begin(true);
  kickoff();
}
function kickoff(): void {
  first = 12;
  written.clear();
  shell.show('play');
  // The kick-off was set up before anybody listened.
  say(T.set.kickoff, 2, us ? `${T.team[1]} · ${T.left}` : T.right, us ? 'red' : '');
}
function setMind(n: number): void { if (live) tactic = n; else sim.s.mind[0] = n; sound.play('pick'); mind.value = n; }
function finish(): void {
  guide.close();
  const { score, tally } = sim.s;
  const [own_, other] = [score[us], score[1 - us]];
  const end = own_ > other ? 'won' : own_ < other ? 'lost' : 'draw';
  scored({ g: 'football', r: end, u: 'score', n: [own_, other] });
  live = null;
  party?.done();
  $('done').dataset.end = end;
  $('result').textContent = T[end];
  $('final').textContent = `${T.team[0]} ${score[0]} - ${score[1]} ${T.team[1]}`;
  $('scorers').replaceChildren(...goals.map((g) => { const p = document.createElement('span'); p.className = g.team ? 'red' : 'blue'; p.textContent = `${g.minute}′ ${g.name}${g.own ? T.own : ''}`; return p; }));
  pay.prize(value.prize(sim.s, sim.setup.half / 60, us));
  pay.show($('final'));
  const all = tally[0].ball + tally[1].ball || 1;
  const own = Math.round((100 * tally[0].ball) / all);
  const cell = (t: 0 | 1) => { const q = tally[t]; return [`${t ? 100 - own : own}%`, q.shots, q.target, `${q.passes ? Math.round((100 * q.done) / q.passes) : 0}%`, q.saves, q.corners, q.fouls, q.offsides, `${cards[t][0]} / ${cards[t][1]}`].map(String); };
  const [a, b] = [cell(0), cell(1)];
  const t = document.createElement('table');
  T.stats.forEach((w, i) => { const r = t.insertRow(); for (const v of [a[i], w, b[i]]) r.insertCell().textContent = v; });
  $('table').replaceChildren(t);
  shell.show('done');
}

/** Puts the words of this language into the page. */
function write(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = T[el.dataset.t as 'title'];
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]')) el.setAttribute('aria-label', T[el.dataset.label as 'title']);
  $('blue').textContent = T.team[0];
  $('red').textContent = T.team[1];
  $('hints').replaceChildren(...T.hints.map((h) => { const p = document.createElement('span'); p.textContent = h; return p; }));
  // The keys, in two columns: with the ball on the left, without it on the right.
  const table = (pass: string, through: string, lob: string, shoot: string, swap: string, run: string, sprint: string, mute: string): [string, string][][] => [
    [[pass, T.k.pass], [through, T.k.through]], [[pass, T.k.press], [lob, T.k.slide]], [[lob, T.k.lob], [shoot, T.k.shoot]], [[swap, T.k.swap], [shoot, T.k.help]], [[run, T.k.run]], [[sprint, T.k.sprint], [mute, T.k.mute]]];
  const ways = { pc: table('S', 'W', 'A', 'D', 'Q', '↑ ↓ ← →', 'Shift', 'M'), gp: table('{south}', '{north}', '{west}', '{east}', '{l1}', '{lstick}', '{r2}', '{view}') };
  for (const box of document.querySelectorAll<HTMLElement>('.keys:not(.ph)')) {
    const heads = [T.withBall, T.without].map((w) => { const b = document.createElement('b'); b.textContent = w; return b; });
    box.replaceChildren(...heads, ...ways[box.classList.contains('gp') ? 'gp' : 'pc'].map((row) => {
      const cell = document.createElement('span');
      for (const [codes, what] of row) { const one = document.createElement('span'); for (const c of codes.split(' ')) { const k = document.createElement('kbd'); if (c[0] === '{') k.dataset.cap = c.slice(1, -1); else k.dataset.key = c; one.append(k, ' '); } one.append(what); cell.append(one); }
      return cell;
    }));
  }
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
}
write();
$('start').addEventListener('click', start);
$('again').addEventListener('click', start);
$('anew').addEventListener('click', start);
$('on').addEventListener('click', () => shell.resume());
$('upright').addEventListener('click', () => { wake(); upright = true; shell.show('play'); });
$('hold').addEventListener('click', () => shell.pause());
$('leave').addEventListener('click', title);
$('other').addEventListener('click', title);
shell.show('load');
setTouch(touch);
void dress(PICTURES, stage.phone ? 2 : 3).then(() => {
  title();
  ruled(mod, Sim, RULES);
  mods({ id: 'football', samples, mod, party, loop, sound: io.settings, keys: ['football', 'football-keys', 'football-settings'], set: () => ({ football: chosen() }) });
  gameMenu({
    io, paused: '#pause', done: '#done',
    pages: { match: ['对局', 'Match', 'Partie', 'Partie', 'Partida'] },
    sum: () => [T.levels[level.value]!, T.minutes(half.value!)],
    rules: () => [T.intro, T.right],
  });
  loop.start();
  // For the tests.
  Object.assign(window, { football: { guide, get sim() { return sim; }, get mode() { return shell.now; }, get live() { return live; }, get mine() { return mine; }, party, get replay() { return replay; }, get reel() { return reel; }, cut: () => stage.cut(), step: (n: number) => { for (let i = 0; i < n; i++) step(true); }, loop, film }  });
});
