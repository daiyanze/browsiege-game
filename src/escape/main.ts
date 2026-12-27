// The page around a round: clock, keys, fingers, words. Everything a player does ends up as the
// Input of one person, which is all that a round knows of them.
import SHEET_URL from 'virtual:team';
import { Renderer, itemIcon } from './render';
import { BOARDING, FUSE, GUNS, HZ, Sim, TEAM, idle, type GameEvent, type Input } from './sim';
import { Sound } from './sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $<HTMLCanvasElement>('stage');
const sound = new Sound();
const GUN_NAMES = { rifle: '步枪', shotgun: '霰弹枪', smg: '冲锋枪' };
const ITEM_NAMES = { freeze: '冰冻', wall: '火墙' };
const coarse = matchMedia('(pointer:coarse)').matches;

let art: Renderer;
let sim: Sim;
let mode: 'title' | 'play' | 'pause' | 'done' = 'title';
let touch = coarse;
let owed = 0;
let before = 0;
let endIn = 0;
let turnedAt = '';
let muted = false;
const input: Input = idle();

// ---- keys and mouse -------------------------------------------------------------
const keys = new Set<string>();
const mouse = { x: 0, y: 0, left: false, right: false };
const MOVES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'play' && MOVES.includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyM') mute();
  if (e.code === 'Escape' || e.code === 'KeyP') mode === 'play' ? pause() : mode === 'pause' && resume();
  if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') mode === 'pause' ? resume() : (mode === 'title' || mode === 'done') && start();
});
addEventListener('keyup', (e) => keys.delete(e.code));
stage.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (touch) { touch = false; labels(); }
  sound.wake();
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (e.button === 2) mouse.right = true;
  else mouse.left = true;
});
addEventListener('pointerup', (e) => { if (e.button === 2) mouse.right = false; else mouse.left = false; });
const letGo = () => { keys.clear(); mouse.left = mouse.right = false; stick = null; using = false; showStick(); };
addEventListener('blur', () => { letGo(); if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });

// ---- fingers -------------------------------------------------------------------------
// Touch events and not pointer events, as in the popup tide: phones agree on these.
let stick: { id: number; bx: number; by: number; x: number; y: number } | null = null;
let using = false;
const REACH = 56;
function showStick(): void {
  const el = $('stick');
  el.hidden = !stick;
  if (!stick) return;
  el.style.transform = `translate(${stick.bx}px,${stick.by}px)`;
  (el.firstElementChild as HTMLElement).style.transform = `translate(${stick.x - stick.bx}px,${stick.y - stick.by}px)`;
}
stage.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.wake();
  if (!touch) { touch = true; labels(); }
  if (stick && !Array.from(e.touches).some((t) => t.identifier === stick!.id)) stick = null;
  const t = e.changedTouches[0];
  if (!stick) stick = { id: t.identifier, bx: t.clientX, by: t.clientY, x: t.clientX, y: t.clientY };
  showStick();
}, { passive: false });
stage.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) if (stick?.id === t.identifier) {
    stick.x = t.clientX;
    stick.y = t.clientY;
    const d = Math.hypot(stick.x - stick.bx, stick.y - stick.by);
    // Pulled past its rim, the stick comes along, so turning round is always one short move away.
    if (d > REACH) { stick.bx += (stick.x - stick.bx) * (1 - REACH / d); stick.by += (stick.y - stick.by) * (1 - REACH / d); }
  }
  showStick();
}, { passive: false });
for (const type of ['touchend', 'touchcancel'] as const) stage.addEventListener(type, (e) => {
  e.preventDefault();
  for (const t of Array.from(e.changedTouches)) if (stick?.id === t.identifier) stick = null;
  showStick();
}, { passive: false });
$('use').addEventListener('touchstart', (e) => { e.preventDefault(); sound.wake(); using = true; }, { passive: false });
for (const type of ['touchend', 'touchcancel'] as const) $('use').addEventListener(type, (e) => { e.preventDefault(); using = false; }, { passive: false });
$('use').addEventListener('mousedown', () => (using = true));
addEventListener('mouseup', () => (using = false));

function read(): Input {
  const me = sim.s.people[0];
  const on = (a: string, b: string) => +(keys.has(a) || keys.has(b));
  input.mx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  input.my = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
  if (stick) {
    const dx = stick.x - stick.bx;
    const dy = stick.y - stick.by;
    const d = Math.hypot(dx, dy);
    if (d > 8) { const v = Math.min(1, d / 34); input.mx = (dx / d) * v; input.my = (dy / d) * v; }
  }
  input.use = using || keys.has('Space') || mouse.right || (!me.human && mouse.left);
  input.reload = keys.has('KeyR');
  if (touch) {
    // A thumb steers, the gun finds its own way.
    const foe = me.human ? sim.target(me) : null;
    if (foe) input.aim = Math.atan2(foe.y - me.y, foe.x - me.x);
    else if (input.mx || input.my) input.aim = Math.atan2(input.my, input.mx);
    input.fire = !!foe;
  } else {
    const [x, y] = art.toMap(mouse.x, mouse.y);
    input.aim = Math.atan2(y + 14 - me.y, x - me.x);
    input.fire = mouse.left;
  }
  return input;
}

// ---- words ---------------------------------------------------------------------------------
const text = (id: string, s: string) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
let bannerFor = 0;
function banner(big: string, small: string, tone = '', secs = 3): void {
  text('big', big);
  text('small', small);
  $('banner').className = `on ${tone}`;
  bannerFor = secs;
}
function feed(html: [string, string][]): void {
  const li = document.createElement('li');
  for (const [s, c] of html) { const b = document.createElement('span'); b.textContent = s; b.className = c; li.append(b); }
  $('feed').append(li);
  while ($('feed').children.length > 4) $('feed').firstChild!.remove();
  setTimeout(() => li.remove(), 6000);
}
function labels(): void {
  document.body.classList.toggle('touch', touch);
}
const HOLDS = [
  ['守住下载门', '下载完门才会开'],
  ['站进圈里完成验证', '圈里人越多越快'],
  ['守到图片加载完', '加载出来的部分就是桥'],
  ['守住，鼠标正在赶来', '等它来点开新标签页'],
];
const RUNS = ['往上跑，去下载门', '穿过评论区', '去断开的图片', '最后一段，冲向新标签页'];

function hear(events: GameEvent[]): void {
  const at = art.cam;
  const near = (x: number, y: number) => Math.max(0, 1 - Math.hypot(x - at.x, y - at.y) / 760);
  for (const e of events) {
    if (e.t === 'shot') sound.play(e.gun, near(e.x, e.y) * (e.id === 0 ? 1 : 0.4));
    else if (e.t === 'hit' || e.t === 'pop' || e.t === 'floor') sound.play(e.t, near(e.x, e.y));
    else if ('x' in e) sound.play(e.t, near(e.x, e.y) * (e.id === 0 ? 1 : e.t === 'reload' || e.t === 'pick' ? 0 : 0.7));
    if (mode !== 'play') continue;
    const s = sim.s;
    if (e.t === 'turned') {
      const p = s.people[e.id];
      sound.play('turned', Math.max(0.35, near(p.x, p.y)));
      const who = p.id === 0 ? '你' : p.name;
      if (e.how === 'first') { feed([[who, 'z'], ['变异了', '']]); banner(`${who}变异了`, '被抓到就会变成丧尸，快跑', 'bad'); }
      else if (e.how === 'crash') feed([[who, 'z'], ['被崩溃的网页吞掉', '']]);
      else feed([[e.by < 0 ? '弹窗' : e.by === 0 ? '你' : s.people[e.by].name, 'z'], ['感染了', ''], [who, 'h']]);
      if (p.id === 0) {
        turnedAt = `你在第 ${s.stage + 1} 关${e.how === 'crash' ? '被蓝屏吞掉' : '被感染'}，之后又感染了`;
        banner('你变成丧尸了', touch ? '去抓剩下的人，按“扑”可以猛冲' : '去抓剩下的人，点鼠标或空格可以猛扑', 'bad', 4);
        navigator.vibrate?.(200);
      }
    } else if (e.t === 'hold') { sound.play('hold'); banner(HOLDS[e.stage][0], HOLDS[e.stage][1]); }
    else if (e.t === 'open') { sound.play('open'); banner(['门开了，快走', '验证通过，门开了', '桥通了，快过去'][e.stage], '蓝屏马上从下面追上来', 'good'); }
    else if (e.t === 'board') { sound.play('open'); banner('站到按钮上', `${BOARDING} 秒后点击，不在上面的人会被留下`, 'good', 4); }
    else if (e.t === 'pick' && e.id === 0 && e.what) {
      const item = e.what === 'freeze' || e.what === 'wall';
      feed([['拿到', ''], [item ? ITEM_NAMES[e.what as 'wall'] : GUN_NAMES[e.what as 'smg'], 'y']]);
    } else if (e.t === 'over') { sound.play('click'); endIn = 1.4; }
  }
}

let drawnItem = '';
function hud(): void {
  const s = sim.s;
  const me = s.people[0];
  const humans = sim.humans().length;
  text('count', `${humans} 人还活着`);
  art.strip(sim, $<HTMLCanvasElement>('strip'));
  const holding = s.phase === 'hold';
  const left = Math.max(0, Math.ceil(FUSE - s.tick / HZ));
  let goal = '';
  let share = -1;
  if (!me.human && s.phase !== 'over') goal = `抓住剩下的 ${humans} 个人`;
  else if (!s.first) goal = `${left} 秒后有人变异，先往上跑`;
  else if (holding) goal = HOLDS[s.stage][0];
  else if (s.phase === 'board') goal = `站到按钮上，还剩 ${Math.max(0, Math.ceil(s.board))} 秒`;
  else goal = RUNS[s.stage];
  if (holding) share = s.done;
  if (s.phase === 'board') share = Math.max(0, s.board / BOARDING);
  text('goal', goal);
  $('bar').hidden = share < 0;
  if (share >= 0) { $('fill').style.width = `${share * 100}%`; text('pct', s.phase === 'board' ? '' : `${Math.floor(share * 100)}%`); }
  $('gun').hidden = !me.human;
  if (me.human) text('gun', me.reload ? `${GUN_NAMES[me.gun]} 装弹中` : `${GUN_NAMES[me.gun]} ${me.ammo} / ${GUNS[me.gun].mag}`);
  const item = me.human ? me.item || '' : 'leap';
  if (item !== drawnItem) {
    drawnItem = item;
    const c = $<HTMLCanvasElement>('icon');
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 96, 96);
    if (item === 'leap') { g.fillStyle = '#26380f'; g.font = '900 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('扑', 48, 52); }
    else if (item) itemIcon(g, item, 48, 48, 84);
    $('use').className = item ? (item === 'leap' ? 'leap' : 'full') : '';
    text('what', item === 'leap' ? '猛扑' : item ? ITEM_NAMES[item as 'wall'] : '没有道具');
  }
  $('use').style.setProperty('--wait', me.human ? '0' : String(Math.min(1, me.leapCd / 4.5)));
}

// ---- rounds -----------------------------------------------------------------------------------
const show = (id: string | null) => {
  for (const p of ['title', 'paused', 'done']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === null || id === 'paused');
};
function start(): void {
  sound.wake();
  sim = new Sim((Math.random() * 2 ** 31) | 0, [0]);
  art.reset(sim);
  Object.assign(input, idle());
  letGo();
  $('feed').textContent = '';
  turnedAt = '';
  endIn = owed = 0;
  drawnItem = '?';
  mode = 'play';
  show(null);
  stage.focus();
  banner('一起逃到页面顶部', `${FUSE} 秒后，队伍里会有一个人变成丧尸`, '', 4.5);
}
function pause(): void {
  mode = 'pause';
  show('paused');
  $('resume').focus();
}
function resume(): void {
  letGo();
  mode = 'play';
  show(null);
  stage.focus();
}
function mute(): void {
  muted = !muted;
  sound.mute(muted);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.textContent = muted ? '打开声音' : '关闭声音';
}
function keep(won: boolean): string {
  try {
    const n = JSON.parse(localStorage.getItem('exit404') || '{"plays":0,"wins":0}');
    n.plays++;
    if (won) n.wins++;
    localStorage.setItem('exit404', JSON.stringify(n));
    return `一共玩了 ${n.plays} 局，撤离 ${n.wins} 次`;
  } catch { return ''; }
}
function finish(): void {
  mode = 'done';
  const s = sim.s;
  const me = s.people[0];
  const won = me.escaped;
  sound.play(won ? 'win' : 'lose');
  $('done').className = `panel ${won ? 'won' : s.escaped ? 'some' : 'lost'}`;
  text('verdict', won ? '撤离成功' : s.escaped ? '你被留下了' : '全员感染');
  const sec = Math.floor(s.tick / HZ);
  const time = `${Math.floor(sec / 60)} 分 ${sec % 60} 秒`;
  text('story', won
    ? `${TEAM} 个人里有 ${s.escaped} 个跑了出去，用了 ${time}。`
    : s.escaped
      ? `${s.escaped} 个队友跑了出去。${turnedAt ? `${turnedAt} ${me.bites} 个人。` : '鼠标点下去的时候，你不在按钮上。'}`
      : `没有人到达终点，倒在第 ${s.stage + 1} 关，共 4 关。${turnedAt ? `${turnedAt} ${me.bites} 个人。` : ''}`);
  const row = $('faces');
  row.textContent = '';
  for (const p of s.people) {
    const li = document.createElement('li');
    li.className = p.escaped ? 'out' : 'z';
    const name = document.createElement('b');
    name.textContent = p.name;
    const what = document.createElement('span');
    what.textContent = p.escaped ? `逃出，击倒 ${p.kills}` : p.human ? '没赶上' : `丧尸，感染 ${p.bites}`;
    li.append(name, what);
    row.append(li);
  }
  text('record', keep(won));
  show('done');
  $('again').focus();
}

// ---- the clock ----------------------------------------------------------------------------------
const drift = { x: 600, y: 6200 };
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  tickFrame(dt);
}
function tickFrame(dt: number): void {
  if (mode !== 'pause') {
    owed += dt;
    while (owed >= 1 / HZ) {
      owed -= 1 / HZ;
      sim.step(mode === 'play' ? { 0: read() } : {});
      art.take(sim, sim.events);
      hear(sim.events);
    }
    if (mode === 'play' && sim.s.phase === 'over' && (endIn -= dt) <= 0) finish();
    if (mode === 'play' && sim.s.phase === 'hold') sound.beat(sim.s.done);
    // Behind the title the bots play by themselves, round after round.
    if (mode === 'title' && sim.s.phase === 'over') { sim = new Sim((Math.random() * 1e9) | 0, []); art.reset(sim); }
    if (bannerFor > 0 && (bannerFor -= dt) <= 0) $('banner').className = '';
  }
  let focus: { x: number; y: number } | null = null;
  if (mode === 'title') {
    const h = sim.humans().sort((a, b) => a.y - b.y);
    const p = h[h.length >> 1];
    if (p) { drift.x = p.x; drift.y = p.y; }
    focus = drift;
  }
  let look: [number, number] = [0, touch ? -20 : 0];
  if (mode === 'play' && !touch) look = [(mouse.x - art.w / 2) / art.k * 0.14, (mouse.y - art.h / 2) / art.k * 0.14];
  art.draw(sim, mode === 'pause' ? 0 : dt, owed * HZ, focus, look);
  if (mode === 'play') hud();
}

const img = new Image();
img.onload = () => {
  art = new Renderer(stage, img);
  sim = new Sim((Math.random() * 1e9) | 0, []);
  // The title opens in the middle of things.
  for (let i = 0; i < HZ * 24; i++) sim.step({});
  const fit = () => { art.size(innerWidth, innerHeight); };
  fit();
  addEventListener('resize', fit);
  for (const ms of [100, 500, 1500]) setTimeout(fit, ms);
  art.reset(sim);
  labels();
  for (const [id, fn] of [['start', start], ['again', start], ['resume', resume], ['restart', start], ['pause', pause]] as const) $(id).addEventListener('click', fn);
  for (const b of Array.from(document.querySelectorAll('.mute'))) b.addEventListener('click', mute);
  before = performance.now();
  // For the tests: a look inside, and a way to turn the clock by hand.
  (window as unknown as Record<string, unknown>).__escape = {
    get sim() { return sim; }, get mode() { return mode; }, get art() { return art; }, input, tick: tickFrame,
  };
  requestAnimationFrame(frame);
};
img.src = SHEET_URL;
