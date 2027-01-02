// The page around the court: picking an animal, the keys, the clocks and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:hoops';
import '../../../shared/content/saving';
import { Choice, Loop, Rng, Thumbs, keep, kept } from '../../../shared/engine';
import { hands as inputs } from '../../../shared/content/inputs';
import { gameMenu } from '../../../shared/content/menu';
import { gameSettings } from '../../../shared/content/settings';
import { lines } from './guide';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { CUPS, enter, foeOf, report, resumed, squad, toGo, type Run } from './cups';
import { GROUNDS, HEROES, HERO_OF, HZ, isTrick, LENGTHS, ROLES, SIZES, TALL, easeOf, type Ground, type HeroId, type Size } from './data';
import { Stage, TEAMS, load, picture, portrait, type Look } from './render';
import { Show } from './show';
import { DRILLS, Sim, beyond, canDo, idle, isDunk, lineup, type Input, type Drill, type Player } from './sim';
import { BONUS, MOST, ODDS, SKILLS, allowed, canOf, raised, type SkillId } from './skills';
import { music } from './music';
import { sound } from './sound';
import { SKILL, STATS, T, nameOf, type Goal, type Now } from './words';
import { scored } from '../../../shared/content/scores';
import * as wage from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { LEVELS, online, type Opts, type Pick, sizeFor } from './online';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const stage = new Stage($<HTMLCanvasElement>('stage'));
let hero: HeroId = 'badger';
let level = 1;
/** What a single game is like, and from where it is seen when there is a choice. */
let size: Size = 3, ground: Ground = 'half', minutes: number = 4, look: Look = 'front';
/** The skills each animal was given; the others have those that suit them. */
let kits: Partial<Record<HeroId, SkillId[]>> = {};
const TABS = ['hero', 'skill', 'match', 'cup', 'drill'] as const;
let tab: (typeof TABS)[number] = 'hero';
/** Whether the button starts a cup, the cup one looks at, those that have begun, and the one that is being played. */
let cupped = false, drilled = false, drill: Drill = 'shoot', cup = 0, runs: (Run | null)[] = CUPS.map(() => null), playing: Run | null = null;
const skillsOf = (h: HeroId): SkillId[] => allowed(h, kits[h]);
const pay = new Pay();
let sim: Sim;
let me = 0;
let endIn = 0;
let last: Input = idle();
/** Friends at this table, when a lobby is around the page, and the round with them. */
const party = Party.here<Pick, Opts>({ game: online, sides: ({ size }, people) => sizeFor(size, people), begin: together, back: () => shell.show('title') });
let live: Live<Sim, Input> | null = null;
const own = () => sim.s.players[me].team;

// ---- keys ----------------------------------------------------------------------------------------
type Button = 'shoot' | 'pass' | 'move' | 'guard' | 'run';
/** The page of controls says `move` for the four ways, so what is `move` in the rules is `drive` there. */
type Act = Exclude<Button, 'move'> | 'drive';
type Key = 'left' | 'right' | 'up' | 'down' | Act;
const act = (b: Button): Act => (b === 'move' ? 'drive' : b);
/** The keys of the original, and a set for those who steer with the left hand. Shift runs as well. */
const SETS: Record<Key, string>[] = [
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', shoot: 'KeyD', pass: 'KeyS', drive: 'KeyA', guard: 'KeyW', run: 'Space' },
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', shoot: 'KeyJ', pass: 'KeyK', drive: 'KeyL', guard: 'KeyI', run: 'Space' },
];
let set = 0;
const old = kept('hoops');
if (HEROES.includes(old.hero as HeroId)) hero = old.hero as HeroId;
if (LEVELS[old.level as number]) level = old.level as number;
if (SETS[old.set as number]) set = old.set as number;
if (SIZES.includes(old.size as Size)) size = old.size as Size;
if (GROUNDS.includes(old.ground as Ground)) ground = old.ground as Ground;
if (LENGTHS.includes(old.minutes as 4)) minutes = old.minutes as number;
if (old.look === 'side') look = 'side';
if (old.kits && typeof old.kits === 'object') kits = old.kits as typeof kits;
if (DRILLS.includes(old.drill as Drill)) drill = old.drill as Drill;
if (CUPS[old.cup as number]) cup = old.cup as number;
if (Array.isArray(old.runs)) runs = CUPS.map((_, i) => { const r = resumed((old.runs as unknown[])[i]); return r?.cup === i ? r : null; });
cupped = old.cupped === true && !party;
/** The buttons lie as the keys of the original do. */
const FACES = { shoot: 'east', pass: 'south', move: 'west', guard: 'north', run: 'r2' } as const;
const io = inputs<Key, Act>({
  id: 'hoops', lines: () => lines,
  keys: { ...Object.fromEntries(Object.entries(SETS[0]).map(([a, code]) => [code, a as Key])), ShiftLeft: 'run', ShiftRight: 'run' },
  first: () => { const { run: _, ...own } = SETS[set]; return set ? own : {}; },
  pad: { east: 'shoot', south: 'pass', west: 'drive', north: 'guard', r2: 'run', r1: 'run', l1: 'drive', l2: 'guard' },
  used: () => { if (touch) setTouch(false); },
  change: () => {
    if (pad.active) { sound.wake(); if (touch) setTouch(false); }
    document.body.classList.toggle('gamepad', pad.active);
    nameKeys();
  },
  settings: gameSettings('hoops', [sound], () => { sound.wake(); sound.play('pick'); }), party,
  around: {
    screens: { title: $('title'), paused: $('pause'), done: $('done') },
    alone: () => !live,
    change(now) {
      document.body.classList.toggle('playing', now === 'play');
      thumbs.clear();
      // A game of a cup or with friends counts as it is.
      if (now === 'paused') $('restart').hidden = !!playing || !!live || !!party;
      if (now === 'title') lists();
      if (now === 'play') loop.rest();
    },
    begin: () => start(),
  },
});
const { controls, keys, pad, guide, shell } = io;
const kept2 = () => ({ hero, level, set, size, ground, minutes, look, kits, cup, runs, cupped, drill });
const save = () => keep('hoops', kept2());

const thumbs = new Thumbs<Button>($('pad'), $('stick'), () => sound.wake());
/** Brings the rows of settings up to date; empty until they are there. */
let rows: (() => void)[] = [];
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  stage.fit();
  document.body.classList.toggle('touch', on);
  if (rows.length) nameKeys();
}
addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
const pressed = (on: (b: Button) => boolean) => ({ shoot: on('shoot'), pass: on('pass'), move: on('move'), guard: on('guard'), run: on('run') });
/** What somebody does, in the directions of the rules, however the court is turned. */
const read = (): Input => stage.steer(raw());
function raw(): Input {
  if (touch) {
    const now = thumbs.take();
    const i: Input = { ...idle(), ...pressed((b) => now.has(b)) };
    const s = thumbs.pulled;
    const d = s ? hyp(s.dx, s.dy) : 0;
    // Any way at all, and soon at full speed: nobody wants to walk slowly here.
    if (s && d > 9) { const k = Math.min(1, d / 26) / d; i.x = s.dx * k; i.y = s.dy * k; }
    return i;
  }
  if (pad.active) {
    const [x, y] = [pad.left.x + pad.pull('right') - pad.pull('left'), pad.left.y + pad.pull('down') - pad.pull('up')];
    const d = Math.max(1, hyp(x, y));
    const i = { x: x / d, y: y / d, ...pressed((b) => pad.down(act(b))) };
    pad.flush();
    return i;
  }
  const [x, y] = [keys.axis('left', 'right'), keys.axis('up', 'down')];
  const f = x && y ? Math.SQRT1_2 : 1;
  const i = { x: x * f, y: y * f, ...pressed((b) => keys.down(act(b))) };
  keys.flush();
  return i;
}

// ---- screens -------------------------------------------------------------------------------------
/** A round with friends begins on every device at once. */
function together(deal: Deal<Pick, Opts>): void {
  live = party!.playLive(online, () => (last = shell.now === 'play' ? read() : idle()), (events) => { sim.events = events; tell(); });
  ({ sim, mine: me } = live);
  pay.begin(EFFORTS[online.opts(deal.opts).level]);
  stage.names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  fresh();
}
function start(): void {
  sound.wake();
  save();
  playing = null;
  if (party) return party.ready({ hero, skills: skillsOf(hero) }, { level, versus: false, size, ground, minutes });
  if (drilled) return startDrill();
  if (cupped) return startCup();
  const seed = (Math.random() * 2 ** 31) | 0, teams = lineup(hero, new Rng(seed), size);
  me = teams[0].indexOf(hero);
  sim = new Sim(seed, teams, [me], LEVELS[level], { ground, minutes, kits: teams[0].map((h) => (h === hero ? skillsOf(h) : undefined)) });
  pay.begin(EFFORTS[level]);
  fresh();
}
/** Practice: one friend, and two who wait, guard or attack. */
function startDrill(): void {
  const seed = (Math.random() * 2 ** 31) | 0, teams = lineup(hero, new Rng(seed), 2);
  me = teams[0].indexOf(hero);
  sim = new Sim(seed, teams, [me], LEVELS[level], { drill, kits: teams[0].map((h) => (h === hero ? skillsOf(h) : undefined)) });
  save();
  fresh();
}
/** What there is to do in each part of practice, and what has been done since the page was opened. */
const TO_DO: Record<Drill, Goal[]> = { shoot: ['jump', 'fake', 'side', 'fade', 'bank', 'layup', 'switch', 'float', 'hook', 'dunk', 'tip'], attack: ['run', 'dash', 'cross', 'behind', 'under', 'spin', 'hesi', 'step', 'score'], defend: ['stance', 'hands', 'steal', 'block', 'box', 'rebound'] };
const did = new Set<Goal>();
const goals = (): Goal[] => { const can = canOf(HERO_OF[hero].role, skillsOf(hero)); return TO_DO[drill].filter((g) => (g !== 'float' || can.float) && (g !== 'hook' || can.hook) && (g !== 'dunk' || can.dunk)); };
const goalName = (g: Goal): string => (g in T.feats ? T.feats[g as 'fake'] : g in T.moves ? T.moves[g as 'dash'] : T.kinds[g as 'jump']);
function goalList(id: string, playing2: boolean): void {
  const names = (b: number) => (touch ? b > 3 ? T.run.short : b === 3 && drill === 'defend' ? `${T.short.foe[3]}/${T.box.short}` : T.short[drill === 'defend' ? 'foe' : 'ball'][b] : cap(b));
  // A phone has no room for all of it: the next three.
  const all = goals(), list = playing2 && touch ? all.filter((g) => !did.has(g)).slice(0, 3) : all;
  $(id).replaceChildren(...list.map((g) => { const d = el('div', '', did.has(g) ? 'did' : ''); d.dataset.goal = g; d.append(el('b', `${did.has(g) ? '✓ ' : ''}${goalName(g)}`), el('span', T.ways[g].replace(/\{(\w)\}/g, (_, k: string) => names('spmgr'.indexOf(k))))); return d; }));
}
function done(g: Goal): void {
  if (!sim.s.drill || did.has(g) || !goals().includes(g)) return;
  did.add(g);
  sound.play('point', 0.8);
  stage.word(sim.s.players[me], `✓ ${goalName(g)}`, '#8df0a5');
  if (goals().every((k) => did.has(k))) stage.say(T.drill.all, 1.8, '#8df0a5');
  goalList('goals', true);
}
/** The next game of the cup, or its first. */
function startCup(): void {
  let run = runs[cup];
  if (!run || run.end) run = runs[cup] = enter(cup, hero, minutes, (Math.random() * 2 ** 30) | 0);
  // One may come with another animal to the next game, as long as it is not in the team already.
  if (!run.mates.includes(hero)) run.hero = hero;
  playing = run;
  const { size: n, ground: on, foes } = CUPS[cup], rng = new Rng(run.seed + run.past.length), own = lineup(run.hero, rng, n, run.mates)[0], foe = squad(run, foeOf(run)), shift = (level - 1) * 0.22;
  me = own.indexOf(run.hero);
  sim = new Sim((Math.random() * 2 ** 31) | 0, [own, foe], [me], [0.65, Math.max(0.05, Math.min(1, foes[run.past.length] + shift))], { ground: on, minutes: run.minutes, kits: own.map((h) => (h === run.hero ? skillsOf(h) : undefined)) });
  pay.begin(EFFORTS[level]);
  save();
  fresh();
}
function fresh(): void {
  stage.set(sim.s.ground === 'full', look);
  stage.reset();
  had = -1;
  basketAt = -1; document.body.classList.remove('scored');
  $('top').dataset.ball = '';
  loop.reset();
  endIn = 0;
  document.body.classList.toggle('drilling', !!sim.s.drill);
  $('other-drill').hidden = !sim.s.drill;
  if (sim.s.drill) goalList('goals', true);
  shell.show('play');
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
/** The animal beside the lists: it stands there and bounces the ball. */
let model: Show;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function choose(h: HeroId): void {
  hero = h;
  const sim = new Sim(1, lineup(h, new Rng(1)));
  Object.assign(sim.s.players[0], { hero: h, role: HERO_OF[h].role, dribble: 1, hand: 1, face: 0 });
  sim.s.phase = 'live'; sim.s.ball.held = sim.s.players[0].id;
  model = new Show(sim, calm);
  const { role, stats } = HERO_OF[h], best = [...STATS].sort((a, b) => stats[b] - stats[a]);
  $('name').textContent = nameOf(h);
  $('role').textContent = `${T.roles[role][0]} ${role}`;
  $('tall').textContent = T.height(TALL[h]);
  $('about').textContent = T.best2(T.stats[best[0]], T.stats[best[1]]);
  $('job').textContent = T.roles[role][1];
  group = ROLES.indexOf(role);
  equip();
}
/** Which of the five groups of skills is looked at. */
let group = 0;
/** What the animal is good at with the skills it has now, out of 100 and beyond; then the skills, how often each comes, and which of them are taken along. */
function equip(): void {
  const mine = skillsOf(hero);
  $('n-skills').textContent = T.skills(mine.length);
  const base = HERO_OF[hero].stats, now2 = raised(hero, mine);
  $('stats').replaceChildren(...STATS.map((k) => {
    const d = el('div'), bar = el('i'), more = Math.round((now2[k] - base[k]) * 10), n = el('b', `${Math.round(now2[k] * 10)}`, more ? 'up' : '');
    d.dataset.stat = k;
    // The bar has room for what is beyond 100.
    bar.style.setProperty('--v', `${(base[k] / 13) * 100}%`);
    bar.style.setProperty('--w', `${Math.min(100, (now2[k] / 13) * 100)}%`);
    d.append(el('span', T.stats[k]), n, bar);
    return d;
  }));
  $('groups').replaceChildren(...T.groups.map((name, i) => { const b = el('button', name), n = mine.filter((s) => (SKILLS[ROLES[i]] as readonly SkillId[]).includes(s)).length; if (n) b.append(el('small', `${n}`)); b.setAttribute('aria-pressed', String(i === group)); b.addEventListener('click', () => { sound.play('pick'); group = i; equip(); ($('groups').children[i] as HTMLElement).focus(); }); return b; }));
  $('kit').replaceChildren(...mine.map((s) => el('span', SKILL[s][0])));
  $('skills').replaceChildren(...SKILLS[ROLES[group]].map((s: SkillId) => {
    const b = el('button'), on = mine.includes(s);
    b.dataset.skill = s;
    b.setAttribute('aria-pressed', String(on));
    b.toggleAttribute('data-full', !on && mine.length >= MOST);
    const name = el('b', SKILL[s][0]);
    name.append(el('small', `${Math.round(ODDS[s] * 100)}%`));
    b.append(name, el('span', SKILL[s][1]), el('em', Object.entries(BONUS[s]).map(([k, n]) => `${T.stats[k as (typeof STATS)[number]]} +${n}`).join('  ')));
    b.addEventListener('click', () => {
      const now = skillsOf(hero);
      if (!now.includes(s) && now.length >= MOST) { sound.play('no'); return; }
      sound.play('pick');
      kits[hero] = now.includes(s) ? now.filter((x) => x !== s) : [...now, s];
      save();
      equip();
      document.querySelector<HTMLElement>(`[data-skill=${s}]`)?.focus();
    });
    return b;
  }));
}
/** The court seen from above: half of it with one hoop, or all of it with two. */
function court(g: Ground): HTMLCanvasElement {
  const c = document.createElement('canvas'), d = c.getContext('2d')!;
  c.width = 120; c.height = 64;
  const half = (): void => {
    d.fillStyle = '#7a5bc0'; d.fillRect(3, 21, 22, 22);
    d.strokeRect(3.5, 21.5, 22, 21);
    d.beginPath(); d.moveTo(3, 9.5); d.lineTo(14, 9.5); d.arc(14, 32, 22.5, -Math.PI / 2, Math.PI / 2); d.lineTo(3, 54.5); d.stroke();
    d.fillStyle = '#17151f'; d.fillRect(6, 27, 1, 10); d.fillStyle = '#ff2d3f'; d.fillRect(7, 30, 5, 5); d.clearRect(8, 31, 3, 3); d.fillStyle = '#7a5bc0'; d.fillRect(8, 31, 3, 3);
  };
  d.fillStyle = '#e0a95f'; d.fillRect(g === 'half' ? 30 : 0, 0, g === 'half' ? 60 : 120, 64);
  d.strokeStyle = '#fff';
  d.save();
  if (g === 'half') d.translate(30, 0);
  d.strokeRect(3.5, 3.5, g === 'half' ? 53 : 113, 57);
  half();
  d.restore();
  if (g === 'full') { d.save(); d.translate(120, 0); d.scale(-1, 1); half(); d.restore(); d.beginPath(); d.moveTo(60.5, 3); d.lineTo(60.5, 61); d.moveTo(69.5, 32); d.arc(60.5, 32, 9, 0, 7); d.stroke(); }
  return c;
}
/** A row of buttons of which one is down. */
function row<V extends string | number>(id: string, values: readonly V[], name: (v: V) => string | (string | Node)[], now: () => V, pick: (v: V) => void): () => void {
  const all = new Choice<V>($(id), {
    of: values, was: now(), draw: name,
    // The one that is down already counts as well: it starts a drill again.
    press(v) { sound.wake(); sound.play('pick'); if (v === all.value) pick(v); },
    change(v, hand) { if (hand) { pick(v); save(); lists(); } },
  });
  return () => { all.value = now(); };
}
const teamName = (n: number): string => (n ? T.teams[n - 1] : T.own);
function turnTo(t: typeof tab): void {
  tab = t;
  if (t === 'match') cupped = drilled = false; else if (t === 'cup') { cupped = true; drilled = false; } else if (t === 'drill') drilled = true;
  lists();
  if (t === 'hero' || t === 'skill') document.querySelector(`#p-${t} .mn-cast`)!.prepend($('card'));
}
/** What is going to be played, for the bar below. */
let summary: string[] = [];
/** Brings the settings and the cup up to date. */
function lists(): void {
  rows.forEach((f) => f());
  $('look').classList.toggle('off', ground === 'full');
  $('wide').hidden = ground !== 'full';
  const c = CUPS[cup], run = runs[cup], open = run && !run.end ? run : null;
  goalList('todo', false);
  summary = drilled ? [T.tabs.drill, T.drills[drill]] : cupped ? (open ? [T.cup.next(T.rounds[2 - toGo(open)], teamName(foeOf(open)))] : [T.cups[cup], T.size(c.size), T.levels[level]]) : [T.size(size), T.grounds[ground], T.minutes(minutes), T.levels[level]];
  $('start').textContent = !cupped || drilled ? T.play : open ? (open.past.length ? T.cup.on : T.play) : T.cup.begin;
  $('cup-info').textContent = [T.size(c.size), T.grounds[c.ground], T.cup.teams(c.teams)].join(' · ');
  $('anew').hidden = !open;
  // Before it begins: how many games there are, with nobody's name in them.
  $('tree').replaceChildren(...tree(run ?? { ...enter(cup, hero, minutes, 1), alive: Array.from({ length: c.teams }, (_, i) => (i ? -1 : 0)) }));
}
/** The games of a cup, a column for each round. */
function tree(run: Run): HTMLElement[] {
  const n = Math.log2(CUPS[run.cup].teams);
  return Array.from({ length: n }, (_, i) => {
    const col = el('div'), games = run.past[i] ?? (i === run.past.length && !run.end ? run.alive.flatMap((a, k) => (k % 2 ? [] : [{ a, b: run.alive[k + 1], x: -1, y: -1 }])) : Array.from({ length: 2 ** (n - 1 - i) }, () => null));
    col.append(el('h4', T.rounds[3 - n + i]), ...games.map((g) => {
      const d = el('div');
      for (const [team, own, other] of g ? [[g.a, g.x, g.y], [g.b, g.y, g.x]] : [[-1, -1, -1], [-1, -1, -1]]) { const p = el('p', '', team === 0 ? 'mine' : own < other ? 'gone' : ''); p.append(el('span', team < 0 ? '…' : teamName(team)), el('b', own < 0 ? '' : `${own}`)); d.append(p); }
      return d;
    }));
    return col;
  });
}
function finish(): void {
  guide.close();
  live = null;
  party?.done();
  const team = own();
  scored({ g: 'hoops', r: sim.s.winner === team ? 'won' : 'lost', u: 'score', n: [sim.s.score[team], sim.s.score[1 - team]], s: sim.s.tick / HZ, h: hero });
  const s = sim.s;
  const won = s.winner === team;
  $('done').dataset.end = won ? 'won' : 'lost';
  if (playing) { report(playing, s.score[0], s.score[1]); save(); }
  $('result').textContent = !playing ? (won ? T.win : T.lose) : playing.end === 'won' ? T.cup.won(T.cups[playing.cup]) : playing.end === 'lost' ? T.cup.lost(T.rounds[2 - toGo(playing) - 1]) : T.win;
  $('again').textContent = !playing ? T.again : playing.end ? T.cup.again : T.cup.on;
  $('after').replaceChildren(...(playing ? tree(playing) : []));
  $('final').textContent = `${s.score[0]} : ${s.score[1]}`;
  const value = (p: (typeof s.players)[number]) => p.pts + p.reb * 0.8 + p.ast * 1.2 + p.stl * 1.5 + p.blk * 1.5 - (p.tried - p.made) * 0.4;
  const best = s.players.filter((p) => p.team === s.winner).sort((a, b) => value(b) - value(a))[0];
  const name = (p: (typeof s.players)[number]) => (p.id === me ? T.you(nameOf(p.hero)) : stage.names.get(p.id) ?? nameOf(p.hero));
  $('best').textContent = T.best(name(best));
  pay.prize(wage.prize(s, me) + (playing?.end === 'won' ? wage.TROPHY : 0));
  pay.show($('best'));
  const t = document.createElement('table');
  const line = (cells: string[], tag: 'th' | 'td', cls = '') => { const r = t.insertRow(); r.className = cls; for (const c of cells) { const d = document.createElement(tag); d.textContent = c; r.append(d); } };
  line(T.table, 'th');
  for (const p of s.players) line([`${name(p)} ${p.role}`, `${p.pts}`, `${p.reb}`, `${p.ast}`, `${p.stl}`, `${p.blk}`, `${p.made}/${p.tried}`], 'td', `${p.team ? 'red' : 'blue'}${p.id === me ? ' mine' : ''}`);
  $('table').replaceChildren(t);
  sound.play(won ? 'won' : 'lost');
  shell.show('done');
}

// ---- sounds and words for what happened --------------------------------------------------------------
/** Which team had the ball in the last picture, or -1. */
let had: number = -1;
/** Marks on the scoreboard whose ball it is, with a soft sound when that changes. In practice it changes all the time. */
function turnOf(): void {
  const s = sim.s;
  if (s.side === had) return;
  const first = had < 0;
  had = s.side;
  $('top').dataset.ball = had < 0 ? '' : had ? 'red' : 'blue';
  if (had >= 0 && !first && !s.drill && s.phase !== 'over') sound.play(had === own() ? 'ours' : 'theirs');
}
/** Who has just scored, and how their game goes, in one line under the score until the ball is back. */
let basketAt = -1;
function basket(p: Player, pts: number, helper: number): void {
  const called = (q: Player) => stage.names.get(q.id) ?? nameOf(q.hero), who = $('who'), s = sim.s;
  who.dataset.team = p.team ? 'red' : 'blue';
  who.replaceChildren(el('b', `${p.id === me ? T.you(called(p)) : called(p)} +${pts}`), el('span', `${T.table[1]} ${p.pts} · ${T.table[6]} ${p.made}/${p.tried}${helper >= 0 ? ` · ${T.assist} ${called(s.players[helper])}` : ''}`));
  basketAt = s.tick;
  document.body.classList.add('scored');
}
function tell(): void {
  const s = sim.s;
  for (const e of sim.events) {
    const p = 'id' in e ? s.players[e.id] : null;
    const mine = p?.id === me;
    if (mine && s.drill) {
      if (e.e === 'shot') { done(e.kind as Goal); if (e.bank) done('bank'); } else if (e.e === 'drive') done(e.how as Goal); else if (e.e === 'fake' || e.e === 'score' || e.e === 'steal' || e.e === 'block' || e.e === 'rebound') done(e.e);
    }
    const loud = mine ? 1 : 0.5;
    switch (e.e) {
      case 'shot': {
        sound.play('shot', loud);
        // Everybody should see that this was no rebound.
        if (e.kind === 'tip' && p) { stage.swats(s.ball.x, s.ball.y, s.ball.z, TEAMS[p.team], false); if (!mine) stage.word(p, T.kinds.tip); }
        if (mine && p) stage.word(p, `${e.bank ? `${T.feats.bank} · ` : ''}${T.kinds[e.kind]} ${Math.round(e.pct * 100)}%${e.off === null ? '' : ` ${Math.abs(e.off) <= easeOf(e.kind).exact ? T.timing.exact : e.off < 0 ? T.timing.early : T.timing.late}`}`, e.pct >= 0.45 ? '#8df0a5' : e.pct >= 0.28 ? '#ffe08a' : '#ff9c9c');
        break;
      }
      case 'score': {
        sound.play('net');
        sound.play(isDunk(e.kind) ? 'dunk' : p!.team === own() ? 'point' : 'against', isDunk(e.kind) ? 1 : 0.8);
        stage.scored(sim, p!.team, isDunk(e.kind));
        stage.say(e.kind === 'alley' || e.kind === 'putback' ? `${T.kinds[e.kind]}!` : isDunk(e.kind) ? T.dunk : e.pts === 3 ? T.three : e.bank ? `${T.feats.bank} +${e.pts}` : `+${e.pts}`, 1.1, p!.team ? '#ffc2c7' : '#cfe3ff');
        if (e.helper >= 0) stage.word(s.players[e.helper], T.assist, '#ffffff');
        if (!s.drill) basket(p!, e.pts, e.helper);
        break;
      }
      case 'rim': sound.play('rim', Math.min(1, e.speed / 5)); break;
      case 'board': sound.play('board', Math.min(1, e.speed / 5)); stage.knocks(s.ball.x, s.ball.y, s.ball.z); break;
      case 'bounce': sound.play('bounce', Math.min(1, e.speed / 6)); break;
      case 'block': if (e.kept) { sound.play('catch'); sound.play('block', 0.7); stage.word(p!, T.kept, p!.team ? '#ffc2c7' : '#cfe3ff', true); stage.swats(s.ball.x, s.ball.y, s.ball.z, TEAMS[p!.team], false); break; }
        sound.play('block'); if (e.hard) sound.play('dunk', 0.55); stage.word(p!, T.blocked, p!.team ? '#ffc2c7' : '#cfe3ff'); stage.swats(s.ball.x, s.ball.y, s.ball.z, TEAMS[p!.team], e.hard); break;
      case 'steal': sound.play('steal'); stage.word(p!, T.stolen, p!.team ? '#ffc2c7' : '#cfe3ff'); break;
      // A small word over whoever won the ball; the mark over the head stays as long as they have it.
      case 'rebound': sound.play('catch', loud); stage.word(p!, p!.team === had ? T.boardOff : T.boardDef, p!.team ? '#ffc2c7' : '#cfe3ff', true); break;
      case 'grab': sound.play('catch', loud); if (had >= 0 && p!.team !== had) stage.word(p!, T.got, p!.team ? '#ffc2c7' : '#cfe3ff', true); break;
      case 'catch': sound.play('catch', loud); break;
      case 'pass': sound.play('pass', loud); break;
      case 'leap': if (mine) sound.play('leap'); break;
      case 'drive': if (!isTrick(e.how)) stage.word(p!, T.moves[e.how], mine ? '#ffffff' : '#ffffffb0'); sound.play('drive', loud); stage.dust(p!.x, p!.y, 0.05, 6, '#b8a273', 1.3, 0.45); break;
      case 'bump': sound.play('bump', 0.7); stage.dust(p!.x, p!.y, 1, 5, '#ffffff', 1); break;
      case 'dive': sound.play('drive', loud); stage.dust(p!.x, p!.y, 0.05, 8, '#cbb98f', 1.6); break;
      case 'fall': if (e.by >= 0) beaten(e.by, T.fell); sound.play('bump', 0.8); stage.dust(p!.x, p!.y, 0.05, 8, '#b8a273', 1.6, 0.5); break;
      case 'knock': beaten(e.by, T.knocked); sound.play('bump', 1); stage.dust(p!.x, p!.y, 0.8, 7, '#ffffff', 1.6, 0.6); break;
      case 'skill': skillShown(e.id, e.skill); break;
      case 'fooled': beaten(e.by, T.past); break;
      case 'ready': if (mine) { sound.play('call'); stage.word(p!, T.ready); } break;
      case 'call': if (mine) { sound.play('call'); stage.word(p!, T.call); } break;
      case 'uncleared': if (mine) { sound.play('no'); stage.word(p!, T.uncleared, '#ffe08a'); } break;
      case 'stuck': if (mine) { sound.play('no'); stage.word(p!, T.stuck, '#ffe08a'); } break;
      case 'cleared': if (p!.team === own()) stage.word(p!, T.cleared, '#8df0a5'); break;
      case 'late': sound.play('horn'); stage.say(T.late); break;
      case 'out': sound.play('no'); stage.say(T.out); break;
      case 'whistle': sound.play('horn'); break;
      case 'extra': stage.say(T.extra, 2); break;
      case 'start': sound.play('go', 0.7); break;
      case 'over': endIn = 1.4; break;
    }
  }
}

/** Somebody has got past a foe: that is what it was all for. */
function beaten(id: number, word: string): void { stage.skill(sim.s.players[id], word); if (id === me) { sound.play('steal', 0.7); stage.jolt(); } }
/** What a skill is called, over whoever used it: always for one's own, for the others not all the time. */
const told = new Map<number, number>();
function skillShown(id: number, skill: SkillId): void {
  const t = sim.s.tick, last = told.get(id) ?? -999;
  if (t - last < (id === me ? 40 : 240) && t >= last) return;
  told.set(id, t);
  stage.skill(sim.s.players[id], SKILL[skill][0]);
  if (id === me) sound.play('call', 0.6);
}

/** What is around the picture: the score, the clocks and what the buttons do right now. */
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function now(): Now {
  const s = sim.s;
  if (s.ball.held === me) return s.clear ? 'ball' : 'out';
  if (s.ball.held < 0 && s.fly.kind !== 'pass') return 'air';
  return s.side === own() ? 'mate' : 'foe';
}
const PARTS: Button[] = ['shoot', 'pass', 'move', 'guard', 'run'];
/** What is printed on the key or the button for one of them. */
const cap = (i: number): string => (pad.active ? io.button(FACES[PARTS[i]]) : controls.cap(act(PARTS[i]), 'keys'));
function nameKeys(): void {
  const steer = controls.keys('left').includes('ArrowLeft') && controls.keys('up').includes('ArrowUp') ? T.arrows : (['up', 'left', 'down', 'right'] as const).map((w) => controls.cap(w, 'keys')).join('');
  for (const b of document.querySelectorAll('.keyset')) b.textContent = `${steer} + ${(set ? [0, 1, 2, 3] : [2, 1, 0, 3]).map((i) => controls.cap(act(PARTS[i]), 'keys')).join('')}`;
  PARTS.forEach((b, i) => { for (const k of document.querySelectorAll(`[data-k=${b}]`)) k.textContent = cap(i); });
  for (const k of document.querySelectorAll('[data-k=steer]')) k.textContent = steer;
  if (rows.length) { goalList('todo', false); if (sim?.s.drill) goalList('goals', true); }
}
function around(): void {
  const s = sim.s;
  if (s.drill) { const p = s.players[me]; if (p.pose === 'stance' || p.pose === 'hands' || p.pose === 'box') done(p.pose); if (p.run) done('run'); }
  const left = Math.ceil(s.left / HZ);
  if (basketAt >= 0 && (s.tick > basketAt + 2.4 * HZ || s.tick < basketAt)) { basketAt = -1; document.body.classList.remove('scored'); }
  turnOf();
  put('n-blue', `${s.score[0]}`);
  put('n-red', `${s.score[1]}`);
  put('clock', s.drill ? (s.drill === 'defend' ? T.drills.defend : `${T.drill.made} ${s.players[me].made}/${s.players[me].tried}`) : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const c = Math.ceil(s.clock / HZ);
  put('shot', `${c}`);
  $('shot').classList.toggle('hot', c <= 5 && s.phase === 'live');
  const n = now();
  // One button for both: close to the ball it is a stance, and a place to hold without it.
  const boxing = s.side >= 0 && sim.boxes(s.players[me]);
  const short = (i: number) => (i === 4 ? T.run.short : i === 3 && boxing ? T.box.short : T.short[n][i]);
  PARTS.forEach((b, i) => {
    const does = i === 4 ? T.run.does : i === 3 && boxing ? T.box.does : T.does[n][i];
    put(`k-${b}`, does || '—');
    put(`b-${b}`, short(i));
    const off = does ? '' : '1';
    if (shown[`o-${b}`] !== off) { shown[`o-${b}`] = off; $(`k-${b}`).parentElement!.classList.toggle('off', !!off); $(`b-${b}`).classList.toggle('off', !!off); $(`b-${b}`).classList.toggle('long', short(i).length > 1); }
    else if (shown[`l-${b}`] !== short(i)) { shown[`l-${b}`] = short(i); $(`b-${b}`).classList.toggle('long', short(i).length > 1); }
  });
  const p = s.players[me];
  const t = T.tips;
  put('tip', n === 'out' ? t.out : n === 'ball' ? (p.dribble === 2 ? t.stopped : beyond(sim.local(p.team, p)) ? t.open(touch ? $('b-shoot').textContent! : cap(0)) : t.near) : n === 'mate' ? (s.clear ? t.mate : t.outside) : n === 'foe' ? t.foe : s.phase === 'tip' ? t.tip : t.air);
}

/** Set while the game is filmed: then the computer plays for the player too. */
let filmed = false;
const body = $<HTMLCanvasElement>('body').getContext('2d')!;
let clock = 0;
function frame(dt: number): void {
  music.page('game');
  io.look(dt);
  if (shell.now === 'title' && model) { if (!calm) clock += dt * 60; portrait(body, model, 0.5 + Math.sin(clock * 0.012) * 0.7, dt); }
  if (shell.now !== 'play' && shell.now !== 'done' && !live) return;
  let between = 1;
  // With friends the game goes on while one looks at the pause page.
  if (live && (shell.now === 'play' || (shell.now === 'paused' && !party!.alone))) {
    loop.steps(dt, () => { stage.remember(sim); live?.step(); });
    between = live.see(loop.between);
    pay.made(wage.made(sim.s, me));
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    around();
    if (shell.now === 'paused') stage.draw(sim, me, between, dt, last);
  } else if (shell.now === 'play') {
    loop.steps(dt, () => {
      stage.remember(sim);
      last = read();
      sim.step(filmed ? {} : { [me]: last });
      tell();
      if (!filmed && !sim.s.drill) pay.made(wage.made(sim.s, me));
    });
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    between = loop.between;
    around();
  }
  if (shell.now !== 'paused') stage.draw(sim, me, sim.s.phase === 'over' ? 1 : between, dt, last);
}
const loop = new Loop(frame, HZ);

/** Puts the words of this language into the page. */
function speak(): void {
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  for (const e of document.querySelectorAll<HTMLElement>('[data-set]')) e.textContent = T.set[e.dataset.set as 'size'];
  $('anew').textContent = T.cup.fresh;
  $('drill-about').textContent = T.drill.about;
  $('drill-other').textContent = T.drill.other;
  $('wide').textContent = T.wideOnly;
  $('hold').setAttribute('aria-label', T.paused);
  const cell = (tag: string, text: string, cls = '') => { const d = document.createElement(tag); d.textContent = text; d.className = cls; return d; };
  $('how').replaceChildren(cell('span', ''), ...T.when.map((w) => cell('b', w)), ...PARTS.flatMap((b, i) => {
    const key = cell('kbd', '', 'kb');
    key.dataset.k = b;
    const at = document.createElement('span');
    at.append(key, cell('b', i === 4 ? T.run.short : T.short.ball[i], 'ph'));
    return i > 3 ? [at, cell('span', T.run.how, 'all')] : [at, ...T.how[i].map((w, k) => { const e = cell('span', w); e.dataset.when = T.when[k]; return e; })];
  }));
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !hall; if (hall) a.href = hall; }
}

// ---- the start ------------------------------------------------------------------------------------------
// An iPhone sends no touch into a framed page unless something inside the page's body listens for it.
document.body.addEventListener('touchstart', () => {}, { passive: false });
speak();
void load().then(() => {
  $('heroes').replaceChildren(...ROLES.map((r) => {
    const d = el('div'), n = el('p', T.roles[r][0]);
    n.append(el('small', r));
    d.append(n, ...HEROES.filter((h) => HERO_OF[h].role === r).map((h) => {
      const b = el('button');
      b.dataset.value = h;
      b.append(picture(h));
      return b;
    }));
    return d;
  }));
  new Choice<HeroId>($('heroes'), { of: HEROES, was: hero, name: nameOf, press() { sound.wake(); sound.play('pick'); }, twice: start, change(h) { choose(h); save(); } });
  rows = [
    row('grounds', GROUNDS, (g) => [court(g), el('b', T.grounds[g])], () => ground, (g) => { ground = g; }),
    row('sizes', SIZES, T.size, () => size, (n) => { size = n; }),
    row('minutes', LENGTHS, T.minutes, () => minutes as 4, (n) => { minutes = n; }),
    row('levels', [0, 1, 2], (n) => T.levels[n], () => level, (n) => { level = n; }),
    row('looks', ['front', 'side'] as const, (l) => T.looks[l], () => (ground === 'full' ? 'side' : look), (l) => { look = l; }),
    row('drills', DRILLS, (d) => T.drills[d], () => drill, (d) => { drill = d; }),
    row('drills2', DRILLS, (d) => T.drills[d], () => drill, (d) => { if (shell.now !== 'paused') return; drill = d; startDrill(); }),
    row('cups', CUPS.map((_, i) => i), (i) => T.cups[i], () => cup, (i) => { cup = i; }),
  ];
  // With friends it is always a single game.
  if (party) for (const t of ['cup', 'drill']) { delete $(`p-${t}`).dataset.page; $(`p-${t}`).hidden = true; }
  $('anew').addEventListener('click', () => { runs[cup] = null; save(); lists(); });
  choose(hero);
  lists();
  for (const b of document.querySelectorAll('.keyset')) b.addEventListener('click', () => { set = 1 - set; save(); io.begin(); nameKeys(); });
  nameKeys();
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('restart').addEventListener('click', start);
  $('on').addEventListener('click', () => shell.resume());
  $('hold').addEventListener('click', () => shell.pause());
  setTouch(touch);
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { live = null; playing = null; party?.done(); shell.show('title'); });
  addEventListener('resize', () => stage.fit());
  // For the tests, which look at the state and cannot wait for a whole game, and for the film.
  Object.assign(globalThis, { hoops: { get sim() { return sim; }, get mode() { return shell.now; }, get me() { return me; }, get live() { return live; }, get model() { return model; }, party, stage, film() { filmed = true; loop.stop(); }, frame } });
  shell.show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'hoops', samples, mod, party, loop, sound: io.settings, keys: ['hoops', 'hoops-keys', 'hoops-settings'], set: () => ({ hoops: kept2() }) });
  // Beside the button for mods, where the title has a place for both.
  gameMenu({
    io, paused: '#pause', done: '#done',
    pages: {
      hero: ['角色', 'Animal', 'Animal', 'Tier', 'Animal'], skill: ['技能', 'Skills', 'Atouts', 'Talente', 'Talentos'], match: ['单场', 'Match', 'Match', 'Spiel', 'Partida'],
      cup: ['杯赛', 'Cup', 'Coupe', 'Pokal', 'Copa'], drill: ['练习', 'Practice', 'Exercice', 'Training', 'Treino'],
    },
    sum: () => summary, turned: turnTo,
    rules: () => [T.intro, T.drill.about],
  });
  loop.start();
});
