// The page around the brawl: picking a hero, the clock, the keys and the end.
import { FLOOR, HEROES, HZ, STATS, type HeroId } from './data';
import { Stage, load, picture } from './render';
import { Sim, idle, type Input } from './sim';
import { Sound } from './sound';
import { Touch } from './touch';
import { HERO, RESCUES, T } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0;
/** How good foes and friends are. */
const LEVELS = [[0.36, 0.5], [0.55, 0.55], [0.7, 0.6]] as const;
const sound = new Sound();
const stage = new Stage($<HTMLCanvasElement>('stage'));
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let hero: HeroId = 'badger';
let level = 1;
let sim: Sim;
let owed = 0;
let before = 0;
let endIn = 0;
let tip = 0;
let tipIn = 0;
try {
  const kept = JSON.parse(localStorage.getItem('brawl') || '{}');
  if (HEROES.includes(kept.hero)) hero = kept.hero;
  if (LEVELS[kept.level]) level = kept.level;
} catch { /* Then the usual ones. */ }

// ---- keys ----------------------------------------------------------------------------------------
const KEYS: Record<string, string> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'hit', KeyK: 'trick', KeyL: 'guard' };
const held = new Set<string>();
/** Pressed since the last step, even if it is up again by now. */
const tapped = new Set<string>();
/** Of left and right the one pressed last counts. */
let lastSide = 0;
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
  const k = KEYS[e.code];
  if (!k || mode !== 'play') return;
  e.preventDefault();
  if (e.repeat) return;
  if (touch) setTouch(false);
  held.add(e.code);
  tapped.add(k);
  if (k === 'left' || k === 'right') lastSide = k === 'left' ? -1 : 1;
});
addEventListener('keyup', (e) => held.delete(e.code));
const down = (k: string) => tapped.has(k) || [...held].some((c) => KEYS[c] === k);
/** Whether the player is off the page with both jumps gone, and getting back is still to be had. */
const canRescue = () => { const f = sim.s.fighters[ME]; return (f.x < FLOOR.x || f.x > FLOOR.x + FLOOR.w || f.y > FLOOR.y) && f.on < 0 && f.jumps >= 2 && !f.rescued && !f.out; };
let rescuing = false;
function read(): Input {
  if (touch) {
    const i = thumbs.read();
    // With thumbs a third press is the way back, but only off the page, so that nobody has to press two things while falling.
    if (!i.jump) rescuing = false;
    else if (!sim.s.fighters[ME].was.jump && canRescue()) rescuing = true;
    return rescuing ? { ...i, jump: true, y: 1, trick: true } : i;
  }
  const l = down('left');
  const r = down('right');
  const i: Input = { ...idle(), x: l && r ? lastSide : +r - +l, y: +down('up') - +down('down'), jump: down('jump'), hit: down('hit'), trick: down('trick'), guard: down('guard') };
  tapped.clear();
  return i;
}

// ---- screens -------------------------------------------------------------------------------------
function show(next: typeof mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  $('help').hidden = next !== 'play';
  document.body.classList.toggle('playing', next === 'play');
  held.clear();
  tapped.clear();
  thumbs.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); before = 0; }
function pause(): void { show('pause'); $('on').focus(); }
function start(): void {
  sound.wake();
  try { localStorage.setItem('brawl', JSON.stringify({ hero, level })); } catch { /* Not kept, then. */ }
  sim = new Sim((Math.random() * 2 ** 31) | 0, [ME], { [ME]: hero }, LEVELS[level][0], LEVELS[level][1]);
  stage.reset();
  owed = 0;
  endIn = 0;
  tip = 0;
  tipIn = 9;
  $('tip').textContent = touch ? T.firstTouch : T.first;
  $('b-trick').textContent = HERO[hero].trick;
  $('b-trick').classList.toggle('long', HERO[hero].trick.length > 2);
  go();
}
function choose(h: HeroId): void {
  hero = h;
  for (const b of $('heroes').children) (b as HTMLElement).setAttribute('aria-pressed', String((b as HTMLElement).dataset.hero === h));
  const st = STATS[h];
  $('name').textContent = HERO[h].name;
  $('trick').textContent = HERO[h].trick;
  $('about').textContent = HERO[h].about;
  $('more').textContent = `体型：${T.size[st.size]}　回场：${RESCUES[st.rescue]}　绝活间隔 ${st.cd} 秒`;
}
function finish(): void {
  const w = sim.s.winner;
  $('done').dataset.end = w === 0 ? 'won' : w === 1 ? 'lost' : 'draw';
  $('result').textContent = w === 0 ? T.won : w === 1 ? T.lost : T.draw;
  $('score').textContent = `${T.blue}${T.lives(sim.s.lives[0])}，${T.orange}${T.lives(sim.s.lives[1])}`;
  $('table').replaceChildren(...[0, 1].map((team) => {
    const t = document.createElement('table');
    const row = (cells: string[], tag: 'th' | 'td', mine = false) => { const r = t.insertRow(); if (mine) r.className = 'mine'; for (const c of cells) { const d = document.createElement(tag); d.textContent = c; r.append(d); } };
    t.className = team ? 'orange' : 'blue';
    row(T.stats, 'th');
    for (const f of sim.s.fighters.filter((q) => q.team === team).sort((a, b) => b.kos - a.kos || b.dealt - a.dealt)) row([HERO[f.hero].name + (f.id === ME ? `（${T.you}）` : ''), `${f.kos}`, `${f.falls}`, `${Math.round(f.dealt)}`], 'td', f.id === ME);
    return t;
  }));
  sound.play(w === 0 ? 'won' : 'lost');
  show('done');
  $('again').focus();
}

// ---- sounds and words for what happened --------------------------------------------------------------
function tell(): void {
  for (const e of sim.events) {
    const mine = ('id' in e && e.id === ME) || ('by' in e && e.by === ME) ? 1 : 0.35;
    if (e.e === 'hit') sound.play(e.force > 900 ? 'heavy' : 'light', mine);
    else if (e.e === 'boom') sound.play(e.what === 'cry' ? 'cry' : 'boom', 0.6);
    else if (e.e === 'count') { stage.say(e.n ? `${e.n}` : T.go, e.n ? 0.8 : 0.9); sound.play(e.n ? 'count' : 'go'); }
    else if (e.e === 'extra') { stage.say(T.extra, 2.5, false); sound.play('go'); }
    else if (e.e === 'over') endIn = 1.4;
    else if (e.e === 'ko') sound.play('ko', Math.max(0.6, mine));
    else if (e.e === 'jump' || e.e === 'swing' || e.e === 'trick' || e.e === 'rescue' || e.e === 'block' || e.e === 'broken' || e.e === 'back' || e.e === 'dodge' || e.e === 'charged') { if (mine === 1 || e.e === 'trick' || e.e === 'broken') sound.play(e.e, mine); }
  }
}

/** What a phone shows around the picture instead of the bars on it. */
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function around(): void {
  const s = sim.s;
  const f = s.fighters[ME];
  const left = Math.max(0, Math.ceil((s.phase === 'count' ? 240 * HZ : s.left) / HZ));
  put('n-blue', `${s.lives[0]}`);
  put('n-orange', `${s.lives[1]}`);
  put('clock', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  put('b-jump', canRescue() ? T.back : T.jump);
  const k = `${Math.round((f.cd / STATS[f.hero].cd) * 100)}%`;
  if (shown.cd !== k) { shown.cd = k; $('b-trick').style.setProperty('--cd', k); }
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = before ? Math.min(0.1, (now - before) / 1000) : 0;
  before = now;
  if (mode !== 'play' && mode !== 'done') return;
  if (mode === 'play') {
    owed += dt * HZ;
    while (owed >= 1) {
      owed--;
      stage.remember(sim);
      sim.step({ [ME]: read() });
      stage.events(sim, ME);
      tell();
    }
    if (endIn > 0 && (endIn -= dt) <= 0) finish();
    if ((tipIn -= dt) <= 0) {
      tipIn = 9;
      const tips = touch ? T.tipsTouch : T.tips;
      // A phone has no room to spare: there every tip comes once.
      if (touch && tip >= tips.length) $('help').hidden = true;
      else $('tip').textContent = tips[tip++ % tips.length];
    }
    if (touch) around();
  }
  stage.draw(sim, ME, sim.s.phase === 'over' ? 1 : owed, dt);
}

// ---- the start ------------------------------------------------------------------------------------------
void load().then(() => {
  $('heroes').replaceChildren(...HEROES.map((h) => {
    const b = document.createElement('button');
    b.dataset.hero = h;
    const i = picture(h).cloneNode() as HTMLImageElement;
    i.alt = '';
    const n = document.createElement('b');
    n.textContent = HERO[h].name;
    b.append(i, n);
    b.addEventListener('click', () => { sound.wake(); sound.play('pick'); choose(h); });
    b.addEventListener('dblclick', start);
    return b;
  }));
  choose(hero);
  const levels = [...$('levels').children] as HTMLElement[];
  const pickLevel = (n: number) => { level = n; levels.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); };
  levels.forEach((b, i) => b.addEventListener('click', () => { sound.wake(); sound.play('pick'); pickLevel(i); }));
  pickLevel(level);
  $('start').addEventListener('click', start);
  $('again').addEventListener('click', start);
  $('on').addEventListener('click', go);
  $('hold').addEventListener('click', pause);
  setTouch(touch);
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => show('title'));
  addEventListener('resize', () => stage.fit());
  addEventListener('blur', () => { if (mode === 'play' && !touch) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
  // For the tests, which look at the state and cannot wait for a whole round.
  Object.assign(globalThis, { brawl: { get sim() { return sim; }, get mode() { return mode; }, set sim(v: Sim) { sim = v; } } });
  show('title');
  requestAnimationFrame(frame);
});
