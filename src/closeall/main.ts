// The page around the game: picking a hero, the clock, keys and thumbs, the bars and the end.
import { Loop } from './base/loop';
import { Sound, type Note } from './base/sound';
import { Thumbs } from './base/thumbs';
import { BAG, HEROES, HZ, STATS, TRIES, type HeroId } from './data';
import { FONT, Stage, itemIcon, load, picture } from './render';
import { Sim, idle, type Input } from './sim';
import { HERO, ITEM, T } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const NOTES = {
  swing: ['triangle', 420, 190, 0.07, 0.05], hit: ['square', 230, 90, 0.08, 0.08], big: ['sawtooth', 190, 46, 0.2, 0.13], hurt: ['sawtooth', 150, 70, 0.14, 0.1], jump: ['sine', 280, 560, 0.12, 0.07],
  trick: ['sawtooth', 300, 760, 0.16, 0.07], move: ['square', 420, 1260, 0.2, 0.07], burst: ['sawtooth', 700, 120, 0.25, 0.09], boom: ['sawtooth', 110, 28, 0.45, 0.18], gone: ['square', 720, 180, 0.13, 0.05],
  took: ['sine', 620, 1240, 0.16, 0.09], used: ['triangle', 440, 990, 0.24, 0.1], no: ['square', 150, 110, 0.12, 0.05], warn: ['square', 520, 500, 0.09, 0.04], lit: ['square', 980, 940, 0.07, 0.045], go: ['triangle', 520, 1050, 0.3, 0.1], shut: ['sawtooth', 240, 150, 0.3, 0.08],
  boss: ['sawtooth', 70, 190, 0.7, 0.13], won: ['triangle', 520, 1320, 0.8, 0.14], lost: ['sawtooth', 280, 60, 0.9, 0.12],
} satisfies Record<string, Note>;
const sound = new Sound<keyof typeof NOTES>(NOTES);
const stage = new Stage($<HTMLCanvasElement>('stage'));
const thumbs = new Thumbs($('pad'), $('stick'), () => sound.wake());

type Mode = 'title' | 'play' | 'pause' | 'done';
let mode: Mode = 'title';
let hero: HeroId = 'badger';
let level = 1;
let sim: Sim;
try {
  const kept = JSON.parse(localStorage.getItem('closeall') || '{}');
  if (HEROES.includes(kept.hero)) hero = kept.hero;
  if ([0, 1, 2].includes(kept.level)) level = kept.level;
} catch { /* Then the usual ones. */ }

// ---- keys and thumbs ---------------------------------------------------------------------------
const KEYS: Record<string, string> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'hit', KeyK: 'trick', KeyL: 'item', KeyQ: 'swap' };
const held = new Set<string>();
/** Pressed since the last step, even if it is up again by now. */
const tapped = new Set<string>();
/** Of two opposite keys the one pressed last counts. */
let side = 0;
let depth = 0;
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
const upright = matchMedia('(orientation: portrait)');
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
  if (e.code === 'KeyM' && !e.repeat) { mute(); return; }
  const k = KEYS[e.code];
  if (!k || mode !== 'play') return;
  e.preventDefault();
  if (e.repeat) return;
  if (touch) setTouch(false);
  held.add(e.code);
  tapped.add(k);
  if (k === 'left' || k === 'right') side = k === 'left' ? -1 : 1;
  if (k === 'up' || k === 'down') depth = k === 'up' ? -1 : 1;
});
addEventListener('keyup', (e) => held.delete(e.code));
const down = (k: string) => tapped.has(k) || [...held].some((c) => KEYS[c] === k);
const axis = (less: string, more: string, last: number) => (down(less) && down(more) ? last : +down(more) - +down(less));
function read(): Input {
  if (touch) {
    const p = thumbs.read();
    return { ...idle(), x: p.x, y: p.y, ...Object.fromEntries(p.down.map((k) => [k, true])) };
  }
  const i: Input = { x: axis('left', 'right', side), y: axis('up', 'down', depth), hit: down('hit'), jump: down('jump'), trick: down('trick'), item: down('item'), swap: down('swap') };
  tapped.clear();
  return i;
}
function mute(): void {
  sound.muted = !sound.muted;
  $('mute').textContent = sound.muted ? '打开声音' : '静音';
}

// ---- screens ---------------------------------------------------------------------------------------
const loop = new Loop(HZ, tick, draw);
function show(next: Mode): void {
  mode = next;
  for (const id of ['title', 'pause', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  loop.paused = next !== 'play';
  held.clear();
  tapped.clear();
  thumbs.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); loop.go(); }
function pause(): void { show('pause'); $('on').focus(); }
function begin(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  try { localStorage.setItem('closeall', JSON.stringify({ hero, level })); } catch { /* Not kept, then. */ }
  sim = new Sim(seed, [hero, ...HEROES.filter((h) => h !== hero).slice(0, 2)], level);
  stage.reset(sim);
  shown.clear();
  line = '';
  lineIn = 0;
  combo = 0;
  tipFor = -1;
  $('combo').classList.remove('on');
  $('mates').replaceChildren(...sim.s.bodies.filter((b) => b.team === 0 && b.id !== sim.me.id).map((b) => { const el = document.createElement('div'); el.append(picture(b.kind as HeroId).cloneNode(), document.createElement('i')); return el; }));
  $('face').replaceChildren(picture(hero).cloneNode());
  $('who').textContent = HERO[hero].name;
  go();
}
function finish(): void {
  const s = sim.s;
  const won = s.over === 'won';
  const secs = Math.round(s.tick / HZ);
  // Fast, unhurt and with tries to spare is best.
  const points = won ? 100 - Math.max(0, secs - 240) / 6 - s.hurt / 10 - (TRIES - s.tries) * 12 + Math.min(12, s.best / 4) + Math.min(8, s.moves) : 0;
  $('done').dataset.end = s.over;
  $('result').textContent = won ? T.won : T.lost;
  $('grade').hidden = !won;
  $('grade').textContent = points >= 88 ? 'S' : points >= 70 ? 'A' : points >= 48 ? 'B' : 'C';
  const values = [`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, s.kills, s.best, Math.round(s.hurt), s.moves, s.tries];
  $('stats').replaceChildren(...T.stats.map((name, i) => { const el = document.createElement('div'); const b = document.createElement('b'); b.textContent = `${values[i]}`; el.append(b, name); return el; }));
  show('done');
  $('again').focus();
}

// ---- one tick -----------------------------------------------------------------------------------------
let line = '';
let lineIn = 0;
let tipFor = -1;
let tipFrom = 0;
let combo = 0;
const say = (text: string, ticks = 150) => { line = text; lineIn = ticks; };
function tick(): void {
  stage.remember(sim);
  sim.step(read());
  const me = sim.me.id;
  for (const e of sim.events) {
    const loud = 'id' in e && e.id !== me ? 0.35 : 1;
    switch (e.e) {
      case 'swing': case 'jump': case 'trick': case 'move': case 'burst': sound.play(e.e, loud); break;
      case 'hit': sound.play(e.id === me ? 'hurt' : e.big ? 'big' : 'hit', e.by === me || e.id === me ? 1 : 0.35); break;
      case 'boom': sound.play('boom', e.what === 'slam' ? 0.6 : 1); break;
      case 'gone': sound.play('gone'); break;
      case 'wind': case 'restart': sound.play('warn'); if (e.e === 'restart') say(T.restarting, 100); break;
      case 'lit': sound.play('lit'); break;
      case 'empty': case 'full': sound.play('no'); break;
      case 'took': sound.play('took'); say(T.took(ITEM[e.item].name, ITEM[e.item].about)); break;
      case 'used': stage.used = e.item; sound.play('used'); break;
      case 'locked': sound.play('shut'); if (sim.s.at < 4) say(T.fight, 70); break;
      case 'cleared': sound.play('go'); say(T.clear, 110); break;
      case 'boss': case 'won': case 'lost': sound.play(e.e); break;
    }
  }
  stage.events(sim);
  if (lineIn > 0) lineIn--;
  if (sim.s.over && sim.s.ending === 0) finish();
}

// ---- the bars -----------------------------------------------------------------------------------------------
/** What is on the page already, so that only changes are written. */
const shown = new Map<string, string>();
function put(key: string, value: string, write: (v: string) => void): void { if (shown.get(key) !== value) { shown.set(key, value); write(value); } }
const width = (id: string, share: number) => put(id, `${Math.max(0, Math.round(share * 200) / 2)}%`, (v) => { $(id).style.width = v; });
function bars(): void {
  const s = sim.s;
  const me = sim.me;
  width('hp', me.hp / me.max);
  width('energy', me.energy / 100);
  put('tries', `${s.tries}`, () => { $('tries').textContent = T.tries(s.tries); });
  s.bodies.filter((b) => b.team === 0 && b !== me).forEach((b, i) => put(`mate${i}`, `${Math.round((b.act.do === 'out' ? 0 : b.hp / b.max) * 100)}`, (v) => { const el = $('mates').children[i] as HTMLElement; (el.lastElementChild as HTMLElement).style.setProperty('--hp', `${v}%`); el.classList.toggle('out', v === '0'); }));
  put('bag', s.bag.join(), () => {
    const c = $<HTMLCanvasElement>('bag');
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    for (let i = 0; i < BAG; i++) { g.globalAlpha = i ? 0.75 : 1; g.beginPath(); g.roundRect(4 + i * 74, 4, 64, 64, 14); g.fillStyle = s.bag[i] ? '#fffaf0' : '#141b4d66'; g.fill(); g.lineWidth = i ? 3 : 6; g.strokeStyle = i ? '#141b4d' : '#ffd43b'; g.stroke(); if (s.bag[i]) itemIcon(g, s.bag[i], 36 + i * 74, 36, 22); }
    g.globalAlpha = 1;
    const now = $<HTMLCanvasElement>('b-item').getContext('2d')!;
    now.clearRect(0, 0, 128, 128);
    if (s.bag[0]) itemIcon(now, s.bag[0], 64, 64, 40);
    $('b-item').classList.toggle('none', !s.bag.length);
    $('b-swap').classList.toggle('none', s.bag.length < 2);
    $('item-name').textContent = s.bag[0] ? ITEM[s.bag[0]].name : '';
  });
  if (s.combo !== combo) {
    combo = s.combo;
    const el = $('combo');
    el.classList.toggle('on', combo > 2);
    if (combo > 2) { el.firstElementChild!.textContent = `${combo}`; el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
  }
  const boss = s.bodies.find((b) => b.kind === 'boss' && b.hp > 0);
  put('boss', boss ? '1' : '', (v) => { $('boss').hidden = !v; });
  if (boss) width('boss-hp', boss.hp / boss.max);
  const free = !s.locked && !s.over;
  put('ahead', free && s.tick % 240 > 60 ? '1' : '', (v) => { $('ahead').hidden = !v; });
  // The tip of a stretch is there for its first ten seconds, unless something more pressing is to be said.
  if (tipFor !== s.at && s.locked) { tipFor = s.at; tipFrom = s.tick; }
  const text = lineIn > 0 ? line : s.locked && s.tick - tipFrom < 600 ? (touch ? T.tipsTouch : T.tips)[tipFor] : s.at === 0 && !s.locked ? (touch ? '左手推着走，往右前进' : 'W A S D 走，J 打，空格跳，往右前进') : '';
  put('say', text, (v) => { $('say').textContent = v; $('say').hidden = !v; });
}
function draw(between: number, dt: number): void {
  if (!sim || mode === 'title') return;
  stage.draw(sim, between, loop.paused ? 0 : dt);
  bars();
}

// ---- picking ----------------------------------------------------------------------------------------------------
function pick(): void {
  HEROES.forEach((h, i) => $('heroes').children[i].setAttribute('aria-pressed', `${h === hero}`));
  [...$('levels').children].forEach((b, i) => b.setAttribute('aria-pressed', `${i === level}`));
  const w = HERO[hero];
  const st = STATS[hero];
  $('about').textContent = `${w.name}：${w.about}`;
  $('trick').textContent = w.forward;
  const share: [string, number][] = [['血量', st.hp / 160], ['力量', st.dmg / 1.45], ['速度', st.walk / 330], ['出手', 0.82 / st.slow]];
  $('meters').replaceChildren(...share.map(([name, v]) => { const el = document.createElement('div'); el.append(name); const bar = document.createElement('i'); bar.style.setProperty('--v', `${Math.min(100, v * 100)}%`); el.append(bar); return el; }));
}
function turned(): void { if (touch && upright.matches && mode === 'play') pause(); }

void load().then(() => {
  document.documentElement.style.setProperty('--font', FONT);
  setTouch(touch);
  $('heroes').append(...HEROES.map((h) => {
    const b = document.createElement('button');
    const name = document.createElement('b');
    name.textContent = HERO[h].name;
    b.append(picture(h).cloneNode(), name);
    b.onclick = () => { hero = h; pick(); };
    return b;
  }));
  [...$('levels').children].forEach((b, i) => { (b as HTMLElement).onclick = () => { level = i; pick(); }; });
  $('start').onclick = $('again').onclick = () => begin();
  $('on').onclick = () => { sound.wake(); go(); };
  $('leave').onclick = $('other').onclick = () => show('title');
  $('hold').onclick = pause;
  $('mute').onclick = mute;
  addEventListener('resize', () => { stage.fit(); if (sim) stage.reset(sim); });
  upright.addEventListener('change', turned);
  addEventListener('blur', () => { if (mode === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
  pick();
  show('title');
  loop.start();
  // For the automated test: look inside, and start a round that is always the same.
  (window as unknown as { closeall: unknown }).closeall = { get sim() { return sim; }, get mode() { return mode; }, begin, tick, loop };
});
