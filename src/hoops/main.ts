// The page around the court: picking an animal, the keys, the clocks and the end.
import { Rng } from '../engine';
import { HEROES, HERO_OF, HZ, ROLES, type HeroId } from './data';
import { Stage, TEAMS, load, picture } from './render';
import { Sim, beyond, idle, lineup, type Input } from './sim';
import { Sound } from './sound';
import { Touch, type Button } from './touch';
import { DOES, HERO, KIND, ROLE, SHORT, STAT, T, type Now } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
/** How good the two teams are: friends, then foes. */
const LEVELS: [number, number][] = [[0.65, 0.25], [0.62, 0.55], [0.6, 0.85]];
const sound = new Sound();
const stage = new Stage($<HTMLCanvasElement>('stage'));
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let hero: HeroId = 'badger';
let level = 1;
let sim: Sim;
let me = 0;
let owed = 0;
let before = 0;
let endIn = 0;
let last: Input = idle();

// ---- keys ----------------------------------------------------------------------------------------
type Key = 'left' | 'right' | 'up' | 'down' | Button;
/** The keys of the original, and a set for those who steer with the left hand. */
const SETS: { name: string; caps: string[]; map: Record<string, Key> }[] = [
  { name: '方向键 + ASDW', caps: ['D', 'S', 'A', 'W'], map: { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyD: 'shoot', KeyS: 'pass', KeyA: 'move', KeyW: 'guard' } },
  { name: 'WASD + JKLI', caps: ['J', 'K', 'L', 'I'], map: { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyJ: 'shoot', KeyK: 'pass', KeyL: 'move', KeyI: 'guard' } },
];
let set = 0;
const held = new Set<Key>();
/** Pressed since the last step, even if it is up again by now. */
const tapped = new Set<Key>();
try {
  const kept = JSON.parse(localStorage.getItem('hoops') || '{}');
  if (HEROES.includes(kept.hero)) hero = kept.hero;
  if (LEVELS[kept.level]) level = kept.level;
  if (SETS[kept.set]) set = kept.set;
} catch { /* Then the usual ones. */ }
const keep = () => { try { localStorage.setItem('hoops', JSON.stringify({ hero, level, set })); } catch { /* Not kept, then. */ } };

const thumbs = new Touch($('pad'), $('stick'), () => sound.wake());
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void {
  touch = on;
  stage.phone = on;
  stage.fit();
  document.body.classList.toggle('touch', on);
}
addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') go(); return; }
  if (e.code === 'KeyM') { sound.muted = !sound.muted; return; }
  const k = SETS[set].map[e.code];
  if (!k || mode !== 'play') return;
  e.preventDefault();
  if (e.repeat) return;
  if (touch) setTouch(false);
  held.add(k);
  tapped.add(k);
});
addEventListener('keyup', (e) => { const k = SETS[set].map[e.code]; if (k) held.delete(k); });
function read(): Input {
  if (touch) return thumbs.read();
  const down = (k: Key) => held.has(k) || tapped.has(k);
  let x = +down('right') - +down('left');
  let y = +down('down') - +down('up');
  if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  const i = { x, y, shoot: down('shoot'), pass: down('pass'), move: down('move'), guard: down('guard') };
  tapped.clear();
  return i;
}

// ---- screens -------------------------------------------------------------------------------------
function show(next: typeof mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  held.clear();
  tapped.clear();
  thumbs.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); before = 0; }
function pause(): void { show('pause'); $('on').focus(); }
function start(): void {
  sound.wake();
  keep();
  const seed = (Math.random() * 2 ** 31) | 0;
  const teams = lineup(hero, new Rng(seed));
  me = teams[0].indexOf(hero);
  sim = new Sim(seed, teams, [me], LEVELS[level]);
  stage.reset();
  owed = 0;
  endIn = 0;
  go();
}
function choose(h: HeroId): void {
  hero = h;
  for (const b of document.querySelectorAll<HTMLElement>('#heroes button')) b.setAttribute('aria-pressed', String(b.dataset.hero === h));
  const { role, stats } = HERO_OF[h];
  $('name').textContent = HERO[h].name;
  $('role').textContent = `${ROLE[role].name} ${role}`;
  $('about').textContent = HERO[h].about;
  $('job').textContent = ROLE[role].job;
  $('stats').replaceChildren(...STAT.map(([k, word]) => {
    const d = document.createElement('div');
    const n = document.createElement('span');
    const bar = document.createElement('i');
    n.textContent = word;
    bar.style.setProperty('--v', `${stats[k] * 10}%`);
    d.append(n, bar);
    return d;
  }));
}
function finish(): void {
  const s = sim.s;
  const won = s.winner === 0;
  $('done').dataset.end = won ? 'won' : 'lost';
  $('result').textContent = won ? T.win : T.lose;
  $('final').textContent = `${s.score[0]} : ${s.score[1]}`;
  const value = (p: (typeof s.players)[number]) => p.pts + p.reb * 0.8 + p.ast * 1.2 + p.stl * 1.5 + p.blk * 1.5 - (p.tried - p.made) * 0.4;
  const best = s.players.filter((p) => p.team === s.winner).sort((a, b) => value(b) - value(a))[0];
  $('best').textContent = `${T.best}：${HERO[best.hero].name}${best.id === me ? `（${T.you}）` : ''}`;
  const t = document.createElement('table');
  const row = (cells: string[], tag: 'th' | 'td', cls = '') => { const r = t.insertRow(); r.className = cls; for (const c of cells) { const d = document.createElement(tag); d.textContent = c; r.append(d); } };
  row(T.table, 'th');
  for (const p of s.players) row([`${HERO[p.hero].name}${p.id === me ? `（${T.you}）` : ''} ${p.role}`, `${p.pts}`, `${p.reb}`, `${p.ast}`, `${p.stl}`, `${p.blk}`, `${p.made}/${p.tried}`], 'td', `${p.team ? 'red' : 'blue'}${p.id === me ? ' mine' : ''}`);
  $('table').replaceChildren(t);
  sound.play(won ? 'won' : 'lost');
  show('done');
  $('again').focus();
}

// ---- sounds and words for what happened --------------------------------------------------------------
function tell(): void {
  const s = sim.s;
  for (const e of sim.events) {
    const p = 'id' in e ? s.players[e.id] : null;
    const mine = p?.id === me;
    const loud = mine ? 1 : 0.5;
    switch (e.e) {
      case 'shot': {
        sound.play('shot', loud);
        if (mine && p) stage.word(p, `${KIND[e.kind]} ${Math.round(e.pct * 100)}%`, e.pct >= 0.45 ? '#8df0a5' : e.pct >= 0.28 ? '#ffe08a' : '#ff9c9c');
        break;
      }
      case 'score': {
        sound.play('net');
        sound.play(e.kind === 'dunk' ? 'dunk' : p!.team === 0 ? 'point' : 'against', e.kind === 'dunk' ? 1 : 0.8);
        stage.scored(p!.team, e.kind === 'dunk');
        stage.say(e.kind === 'dunk' ? T.dunk : e.pts === 3 ? T.three : `+${e.pts}`, 1.1, p!.team ? '#ffc2c7' : '#cfe3ff');
        if (e.helper >= 0) stage.word(s.players[e.helper], '助攻', '#ffffff');
        break;
      }
      case 'rim': sound.play('rim', Math.min(1, e.speed / 5)); break;
      case 'board': sound.play('board', Math.min(1, e.speed / 5)); break;
      case 'bounce': sound.play('bounce', Math.min(1, e.speed / 6)); break;
      case 'block': sound.play('block'); stage.word(p!, T.block, p!.team ? '#ffc2c7' : '#cfe3ff'); stage.dust(s.ball.x, s.ball.y, s.ball.z, 10, TEAMS[p!.team], 2.2); break;
      case 'steal': sound.play('steal'); stage.word(p!, T.steal, p!.team ? '#ffc2c7' : '#cfe3ff'); break;
      case 'rebound': case 'grab': case 'catch': sound.play('catch', loud); break;
      case 'pass': sound.play('pass', loud); break;
      case 'leap': if (mine) sound.play('leap'); break;
      case 'drive': sound.play('drive', loud); stage.dust(p!.x, p!.y, 0.05, 6, '#cbb98f', 1.2); break;
      case 'bump': sound.play('bump', 0.7); stage.dust(p!.x, p!.y, 1, 5, '#ffffff', 1); break;
      case 'fooled': stage.word(p!, '？', '#ffe08a'); break;
      case 'call': if (mine) { sound.play('call'); stage.word(p!, T.call); } break;
      case 'uncleared': if (mine) { sound.play('no'); stage.word(p!, T.uncleared, '#ffe08a'); } break;
      case 'stuck': if (mine) { sound.play('no'); stage.word(p!, T.stuck, '#ffe08a'); } break;
      case 'cleared': if (p!.team === 0) stage.word(p!, T.cleared, '#8df0a5'); break;
      case 'late': sound.play('horn'); stage.say(T.late); break;
      case 'out': sound.play('no'); stage.say(T.out); break;
      case 'whistle': sound.play('horn'); break;
      case 'extra': stage.say(T.extra, 2); break;
      case 'start': sound.play('go', 0.7); break;
      case 'over': endIn = 1.4; break;
    }
  }
}

/** What is around the picture: the score, the clocks and what the buttons do right now. */
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function now(): Now {
  const s = sim.s;
  if (s.ball.held === me) return s.clear ? 'ball' : 'out';
  if (s.ball.held < 0 && s.fly.kind !== 'pass') return 'air';
  return s.side === 0 ? 'mate' : 'foe';
}
const PARTS: Button[] = ['shoot', 'pass', 'move', 'guard'];
function around(): void {
  const s = sim.s;
  const left = Math.ceil(s.left / HZ);
  put('n-blue', `${s.score[0]}`);
  put('n-red', `${s.score[1]}`);
  put('clock', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const c = Math.ceil(s.clock / HZ);
  put('shot', s.phase === 'tip' ? '20' : `${c}`);
  $('shot').classList.toggle('hot', c <= 5 && s.phase === 'live');
  const n = now();
  const box = n !== 'air' || HERO_OF[hero].role === 'PF' || HERO_OF[hero].role === 'C';
  PARTS.forEach((b, i) => {
    const does = i === 3 && !box ? '' : DOES[n][i];
    put(`k-${b}`, does || '—');
    put(`b-${b}`, SHORT[n][i]);
    const off = does ? '' : '1';
    if (shown[`o-${b}`] !== off) { shown[`o-${b}`] = off; $(`k-${b}`).parentElement!.classList.toggle('off', !!off); $(`b-${b}`).classList.toggle('off', !!off); $(`b-${b}`).classList.toggle('long', SHORT[n][i].length > 1); }
    else if (shown[`l-${b}`] !== SHORT[n][i]) { shown[`l-${b}`] = SHORT[n][i]; $(`b-${b}`).classList.toggle('long', SHORT[n][i].length > 1); }
  });
  const p = s.players[me];
  const tip = n === 'out' ? '先把球带出三分线' : n === 'ball' ? (p.dribble === 2 ? '已经收球，投或者传' : beyond(p) ? '按住“投”再松开就出手，轻点是假动作' : '朝篮筐跑着投，就是上篮或灌篮') : n === 'mate' ? '跑到空位，再要球' : n === 'foe' ? '站在他和篮筐之间，等他起跳再盖' : s.phase === 'tip' ? '跳球' : '到橙色圈里起跳抢板';
  put('tip', touch ? tip : tip.replace('“投”', ` ${SETS[set].caps[0]} `));
}

function frame(t: number): void {
  requestAnimationFrame(frame);
  const dt = before ? Math.min(0.1, (t - before) / 1000) : 0;
  before = t;
  if (mode !== 'play' && mode !== 'done') return;
  if (mode === 'play') {
    owed += dt * HZ;
    while (owed >= 1) {
      owed--;
      stage.remember(sim);
      last = read();
      sim.step({ [me]: last });
      tell();
    }
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    around();
  }
  stage.draw(sim, me, sim.s.phase === 'over' ? 1 : owed, dt, last);
}

// ---- the start ------------------------------------------------------------------------------------------
void load().then(() => {
  $('heroes').replaceChildren(...ROLES.map((r) => {
    const d = document.createElement('div');
    const n = document.createElement('p');
    n.textContent = ROLE[r].name;
    const small = document.createElement('small');
    small.textContent = r;
    n.append(small);
    d.append(n, ...HEROES.filter((h) => HERO_OF[h].role === r).map((h) => {
      const b = document.createElement('button');
      b.dataset.hero = h;
      const i = picture(h).cloneNode() as HTMLImageElement;
      i.alt = '';
      const w = document.createElement('b');
      w.textContent = HERO[h].name;
      b.append(i, w);
      b.addEventListener('click', () => { sound.wake(); sound.play('pick'); choose(h); });
      b.addEventListener('dblclick', start);
      return b;
    }));
    return d;
  }));
  choose(hero);
  const levels = [...$('levels').children] as HTMLElement[];
  const pickLevel = (n: number) => { level = n; levels.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); };
  levels.forEach((b, i) => b.addEventListener('click', () => { sound.wake(); sound.play('pick'); pickLevel(i); }));
  pickLevel(level);
  const keys = () => {
    for (const b of document.querySelectorAll('.keyset')) b.textContent = `键位：${SETS[set].name}`;
    PARTS.forEach((b, i) => { for (const k of document.querySelectorAll(`[data-k=${b}]`)) k.textContent = SETS[set].caps[i]; });
    for (const k of document.querySelectorAll('[data-k=steer]')) k.textContent = set ? 'WASD' : '方向键';
  };
  for (const b of document.querySelectorAll('.keyset')) b.addEventListener('click', () => { set = 1 - set; keep(); keys(); });
  keys();
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('on').addEventListener('click', go);
  $('hold').addEventListener('click', pause);
  setTouch(touch);
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => show('title'));
  addEventListener('resize', () => stage.fit());
  addEventListener('blur', () => { if (mode === 'play' && !touch) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
  // For the tests, which look at the state and cannot wait for a whole game.
  Object.assign(globalThis, { hoops: { get sim() { return sim; }, get mode() { return mode; }, get me() { return me; }, stage } });
  show('title');
  requestAnimationFrame(frame);
});
