// The page around the bubbles: the settings, keys, gamepad and thumbs, what is said meanwhile, and the end.
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:bubbles';
import { Keys, Loop, Menu, Pad, Thumbs, keep, kept } from '../../../shared/engine';
import { image } from '../../../shared/content/image';
import TEAM from 'virtual:team';
import { Drops, EFFORTS, Pay, onScreen } from '../../../shared/content/pay';
import { CAST, COOL, FIRST, HAUL, HZ, LEVELS, PLANS, ROUND, SIDES, SKILLS, WINS, isTool, mayTake, type HeroId, type Item, type Mode, type Sides, type Skill, type Trick } from './data';
import { C, Stage, TEAMS, icon } from './render';
import { Sim, idle, type Input } from './sim';
import { sound } from './sound';
import { T, clock } from './words';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Live } from '../../../shared/online';
import { online, type Opts, type Pick } from './online';
import { RULES } from './mods';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
/** Which one the player is: the first, but for a round with friends. */
let mine_ = 0;
let stage: Stage;
let sheet: HTMLImageElement;
let mode: 'title' | 'play' | 'paused' | 'done' = 'title';
let sim: Sim;
let endIn = 0;
/** The player is out and does not want to watch the rest at its own pace. */
let rush = false;
let tip = 0;
let tipIn = 0;
let bigIn = 0;
/** Friends at this table, when a lobby is around the page, and the round with them. */
const party = Party.here<Pick, Opts>({ game: online, sides: true, begin: together, back: () => show('title') });
let live: Live<Sim, Input> | null = null;
let names = new Map<number, string>();

// ---- what is kept: the settings --------------------------------------------------------------------
const last = kept('bubbles');
const whole = (v: unknown, least: number, most: number, or: number) => (Number.isInteger(v) && (v as number) >= least && (v as number) <= most ? (v as number) : or);
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
let game: Mode = last.game === 'haul' ? 'haul' : 'clear';
let sides: Sides = SIDES.includes(last.sides as Sides) ? (last.sides as Sides) : 'four';
let map = whole(last.map, -1, PLANS.length - 1, -1);
let level = whole(last.level, 0, LEVELS.length - 1, 0);
let skill: Skill = SKILLS.includes(last.skill as Skill) ? (last.skill as Skill) : '';
/** Tips are for the first few games. */
let played = whole(last.played, 0, 1e6, 0);
const pay = new Pay(), drops = new Drops($('stage'), () => { const p = sim.s.people[mine_]; return p.out ? null : place(p.x, p.y - 0.6); });
/** A place in fields. */
const place = (x: number, y: number) => onScreen($<HTMLCanvasElement>('stage'), stage.eye, x * C, y * C);
const save = () => keep('bubbles', { hero, game, sides, map, level, skill, played });

// ---- what the player does ------------------------------------------------------------------------------
type Act = 'left' | 'right' | 'up' | 'down' | 'drop' | 'use';
const keys = new Keys<Act>(
  { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'drop', KeyJ: 'drop', KeyE: 'use', KeyK: 'use', ShiftRight: 'use' },
  () => mode === 'play',
  () => { if (touch) setTouch(false); },
);
const thumbs = new Thumbs<Act>($('pad'), $('stick'), () => sound.wake(), 42, 0.5);
const pad = new Pad<Act>({ south: 'drop', r1: 'drop', r2: 'drop', east: 'use', west: 'use', left: 'left', right: 'right', up: 'up', down: 'down' }, () => mode === 'play', (lost) => {
  if (pad.active) { sound.wake(); if (touch) setTouch(false); }
  document.body.classList.toggle('gamepad', pad.active);
  pad.caps();
  if (lost && mode === 'play') pause();
});
const menu = new Menu(pad, () => party?.sheet ?? (mode === 'play' ? null : $(mode)), () => { if (party?.back()) return; if (mode === 'paused') go(); else if (mode === 'done') show('title'); else document.body.classList.remove('choosing', 'arming'); });
let touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
function setTouch(on: boolean): void { touch = on; document.body.classList.toggle('touch', on); fit(); }
/** The field gets what the strip at the top and, held upright, the thumbs leave of the window. */
function fit(): void {
  const upright = innerWidth < innerHeight * 0.8;
  const low = innerHeight < 500;
  const near = upright && innerWidth < 700;
  const top = $('hud').getBoundingClientRect().height || (low ? 40 : 64);
  stage?.fit(low ? 26 : near ? top + 46 : top + 2, touch && near ? 196 + Math.max(0, (innerHeight - 700) * 0.12) : low ? 26 : 52);
}
// On the body and not on the window: an iPhone sends no touches into a frame in which only the window listens.
document.body.addEventListener('touchstart', () => { if (!touch) setTouch(true); }, { capture: true, passive: true });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') go(); } else if (e.code === 'KeyM') sound.muted = !sound.muted;
  else if (e.code === 'Enter' && mode === 'play' && !$('skip').hidden) { e.preventDefault(); rush = true; }
});
/** A stick as one of eight ways. The lesser half counts only when it is meant. */
function way(x: number, y: number, least: number): [number, number] {
  const [a, b] = [Math.abs(x), Math.abs(y)];
  if (Math.max(a, b) < least) return [0, 0];
  return [a > b * 0.55 ? Math.sign(x) : 0, b > a * 0.55 ? Math.sign(y) : 0];
}
function read(): Input {
  const i = idle();
  const held = thumbs.take();
  const down = (a: Act) => keys.down(a) || pad.down(a) || held.has(a);
  i.x = keys.axis('left', 'right') || +pad.down('right') - +pad.down('left');
  i.y = keys.axis('up', 'down') || +pad.down('down') - +pad.down('up');
  const s = thumbs.pulled;
  if (!i.x && !i.y) [i.x, i.y] = s ? way(s.dx, s.dy, 9) : pad.active ? way(pad.left.x, pad.left.y, 0.35) : [0, 0];
  i.drop = down('drop');
  i.use = down('use');
  keys.flush();
  pad.flush();
  return i;
}

// ---- screens ------------------------------------------------------------------------------------------
function show(next: typeof mode): void {
  mode = next;
  for (const id of ['title', 'paused', 'done'] as const) $(id).hidden = id !== next;
  document.body.classList.toggle('playing', next === 'play');
  document.body.classList.remove('choosing', 'arming');
  if (next !== 'play') $('skip').hidden = true;
  if (next === 'title') settings();
  keys.clear(); thumbs.clear(); pad.clear();
}
function go(): void { show('play'); (document.activeElement as HTMLElement | null)?.blur(); fit(); loop.rest(); }
function pause(): void { show('paused'); $('on').focus(); }
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake();
  save();
  if (party) return party.ready({ hero, skill }, { mode: game, sides, map, level, versus: false });
  sim = new Sim({ seed, mode: game, sides: game === 'haul' && sides === 'solo' ? 'four' : sides, map, level, hero, skill });
  pay.begin(EFFORTS[level]);
  fresh();
}
/** A round with friends begins on every device at once. */
function together(deal: Deal<Pick, Opts>): void {
  live = party!.playLive(online, () => (mode === 'play' ? read() : idle()), (events) => { sim.events = events; happened(); });
  ({ sim, mine: mine_ } = live);
  names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  stage.names = names;
  pay.begin(EFFORTS[sim.set.level]);
  fresh();
}
function fresh(): void {
  drops.clear();
  document.body.classList.toggle('solo', sim.teams > 2);
  document.body.classList.toggle('haul', sim.set.mode === 'haul');
  faces();
  loop.reset();
  endIn = 0; rush = false; tip = 0; tipIn = 0; bigIn = 0; helped = 0;
  go();
  stage.reset(sim, mine_);
}
const portraits = new Map<HeroId, string>();
/** The head and shoulders of somebody, from the sheet of figures. */
function portrait(h: HeroId): HTMLImageElement {
  let url = portraits.get(h);
  if (!url) {
    const c = document.createElement('canvas');
    c.width = 58; c.height = 68;
    c.getContext('2d')!.drawImage(sheet, 0, CAST.indexOf(h) * 68, 58, 68, 0, 0, 58, 68);
    portraits.set(h, (url = c.toDataURL()));
  }
  const i = new Image();
  i.src = url; i.alt = '';
  return i;
}
const called = (p: { id: number; hero: HeroId }) => names.get(p.id) ?? T.names[p.hero];
const nameOf = (k: Skill | Item) => (!k ? T.bare : k in T.tricks ? T.tricks[k as Trick] : T.items[k as Item][0]);
/** What a skill does, and how often. */
const about = (k: Skill) => [T.skills[k], ...(FIRST[k] ? [T.first(FIRST[k]!)] : []), ...(COOL[k] ? [T.every(COOL[k]!)] : [])].join(T.title === '群发' ? '，' : '. ');
function sign(kind: Item | Exclude<Skill, ''>, px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px * 2;
  c.style.width = c.style.height = `${px}px`;
  icon(c.getContext('2d')!, kind, px, px, px * 1.9);
  return c;
}
const press = (id: string, n: number) => [...$(id).children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
function settings(): void {
  press('heroes', CAST.indexOf(hero));
  for (const el of [$('who'), $('chosen')]) { el.querySelector('img')!.src = portrait(hero).src; el.querySelector('b')!.textContent = T.names[hero]; }
  press('modes', game === 'haul' ? 1 : 0);
  $('n-mode').textContent = game === 'haul' ? T.haulIs : T.clearIs;
  if (game === 'haul' && sides === 'solo') sides = 'four';
  ($('sides').children[2] as HTMLButtonElement).disabled = game === 'haul';
  press('sides', SIDES.indexOf(sides));
  const solo = sides === 'solo';
  if (!mayTake(skill, solo)) skill = '';
  SKILLS.forEach((k, i) => { ($('skills').children[i] as HTMLButtonElement).disabled = !mayTake(k, solo); });
  press('skills', SKILLS.indexOf(skill));
  const b = document.createElement('b');
  b.textContent = nameOf(skill);
  $('n-skill').replaceChildren(b, ` ${about(skill)}`);
  $('kit').firstElementChild!.replaceWith(skill ? sign(skill, 34) : document.createElement('i'));
  $('kit').querySelector('b')!.textContent = nameOf(skill);
  $('kit').querySelector('small')!.textContent = about(skill);
  press('maps', map + 1);
  $('n-map').textContent = map < 0 ? T.anyIs : T.maps[PLANS[map].id][1];
  press('levels', level);
}
/** Everybody in the strip at the top, one's own side on the left. */
function faces(): void {
  for (const [id, mine] of [['ours', true], ['theirs', false]] as const) {
    $(id).replaceChildren(...sim.s.people.filter((p) => (sim.teams > 2 ? (p.id < 4) === (mine_ < 4) : p.team === sim.s.people[mine_].team) === mine).map((p) => {
      const li = document.createElement('li');
      li.dataset.id = `${p.id}`;
      li.style.setProperty('--c', TEAMS[p.team]);
      if (p.id === mine_) li.className = 'me';
      const b = document.createElement('b');
      li.append(portrait(p.hero), b);
      return li;
    }));
  }
}
/** Of the two sides, the player's own first. */
const ours = (n: number[]): number[] => (sim.s.people[mine_].team === 1 && sim.teams < 3 ? [n[1], n[0]] : n);
function finish(): void {
  live = null;
  party?.done();
  const { mode: game } = sim.set;
  scored({ g: 'bubbles', r: sim.s.won < 0 ? 'draw' : sim.s.won === sim.s.people[mine_].team ? 'won' : 'lost', ...(sim.teams > 2 ? {} : { u: 'score' as const, n: ours(game === 'haul' ? sim.s.goods : sim.s.wins).slice(0, 2) }), s: sim.s.tick / HZ, h: hero });
  const { won, people } = sim.s, wins = ours(sim.s.wins), goods = ours(sim.s.goods);
  const mine = won === people[mine_].team;
  const winner = people.find((p) => p.team === won);
  $('result').textContent = won < 0 ? T.drawn : mine ? T.won : sim.teams > 2 && winner ? T.took(called(winner)) : T.lost;
  $('story').textContent = sim.teams > 2 ? '' : game === 'haul' ? T.score(goods[0], goods[1]) : T.score(wins[0], wins[1]);
  const order = [...people].sort((a, b) => (sim.teams > 2 ? wins[b.team] - wins[a.team] : (+(a.team !== people[mine_].team)) - (+(b.team !== people[mine_].team))) || b.goods * 3 + b.hits + b.helps - a.goods * 3 - a.hits - a.helps);
  const row = (cells: (string | HTMLElement)[], name = '') => { const li = document.createElement('li'); li.className = name; li.append(...cells.map((c) => { if (typeof c !== 'string') return c; const s = document.createElement('span'); s.textContent = c; return s; })); return li; };
  $('list').replaceChildren(row(['', '', T.hits, T.helps, ...(game === 'haul' ? [T.goods] : [])], 'head'), ...order.map((p) => {
    const li = row([portrait(p.hero), p.id === mine_ ? `${T.names[p.hero]} (${T.you})` : called(p), `${p.hits}`, `${p.helps}`, ...(game === 'haul' ? [`${p.goods}`] : [])], p.id === mine_ ? 'mine' : '');
    li.style.setProperty('--c', TEAMS[p.team]);
    return li;
  }));
  pay.prize(value.prize(sim.s, mine_));
  pay.show($('story'));
  sound.play(mine ? 'won' : 'lost');
  played++;
  save();
  show('done');
  $('done').scrollTop = 0;
  $('again').focus({ preventScroll: true });
}

// ---- what happened, for the ears and in words --------------------------------------------------------------
const shown: Record<string, string> = {};
function put(id: string, text: string): void { if (shown[id] !== text) $(id).textContent = shown[id] = text; }
function big(text: string, secs: number, tone = ''): void { put('big', text); $('big').className = `on ${tone}`; bigIn = secs; }
function tell(): void {
  const me = sim.s.people[mine_];
  for (const e of sim.events) {
    const mine = 'id' in e && e.id === mine_, by = 'by' in e && e.by === mine_;
    const near = 'x' in e ? Math.max(0.15, 1 - Math.hypot(e.x - me.x, e.y - me.y) / 9) : 0.6;
    switch (e.e) {
      case 'count':
        if (e.n === 3 && sim.s.round > 1) { rush = false; $('skip').hidden = true; }
        big(e.n === 3 && sim.set.mode === 'clear' ? T.round(sim.s.round) : e.n ? `${e.n}` : T.go, e.n ? 1 : 0.8);
        sound.play(e.n ? 'count' : 'go');
        break;
      case 'round': {
        const w = sim.s.people.find((p) => p.team === e.team);
        big(e.team < 0 ? T.roundDraw : e.team === me.team ? T.roundWon : sim.teams > 2 && w ? T.roundOf(called(w)) : T.roundLost, 2.5, e.team === me.team ? 'good' : e.team < 0 ? '' : 'bad');
        sound.play(e.team === me.team ? 'score' : 'lose');
        break;
      }
      case 'over': endIn = 1.4; big(e.team === me.team ? T.won : e.team < 0 ? T.drawn : T.lost, 2, e.team === me.team ? 'good' : 'bad'); break;
      case 'closing': big(T.closing, 2, 'bad'); sound.play('closing'); break;
      case 'closed': sound.play('closed', 0.6); break;
      case 'box': case 'burnt': sound.play('box', 0.5); break;
      case 'score': sound.play(e.team === me.team ? 'score' : 'lose'); break;
      case 'saved': sound.play('back'); break;
      case 'out': if (mine && !live && sim.set.mode === 'clear' && sim.s.phase === 'play') $('skip').hidden = false; sound.play('out', mine || by ? 1 : near * 0.6); break;
      case 'hung': case 'freed': sound.play(e.e, mine ? 1 : near * 0.5); break;
      case 'skill': sound.play(e.kind === 'step' || e.kind === 'jump' ? 'link' : e.kind === 'popup' ? 'load' : e.kind === 'direct' ? 'push' : 'use', mine ? 1 : near * 0.4); break;
      case 'send': sound.play('send', by ? 0.9 : near * 0.6); break;
      case 'item': if (mine) sound.play('item'); break;
      default: sound.play(e.e, mine ? 1 : near * 0.25);
    }
  }
}
let toolShown: Item | Skill | null = null;
/** One line under the strip: what matters most just now, else a tip. */
function line(dt: number): [text: string, tone: string] {
  const { s } = sim, me = s.people[mine_], { mode: game } = sim.set;
  if (s.phase !== 'play') return ['', ''];
  if (me.out) return [me.gone > 0 ? T.back(Math.ceil(me.gone)) : T.out, 'bad'];
  if (me.hang) return [sim.again(me) ? T.stuckTool(touch ? `“${T.items.redo[0]}”` : pad.active ? pad.cap('east') : 'E') : sim.teams > 2 ? T.stuckSolo : T.stuck, 'bad'];
  if (helped > 0) { helped -= dt; return [T.helped, 'good']; }
  if (me.load) return [T.carry, 'good'];
  if (me.pull) return [T.pull, 'good'];
  if (game === 'haul' && s.clock > HAUL.time * HZ) return [T.decide, 'bad'];
  if (sim.teams === 2 && game === 'clear' && s.people.length > 2 && !s.people.some((p) => p.team === me.team && p !== me && !p.out)) return [T.last, ''];
  const tips = T.tips[game];
  if (played < 4 && tip < tips.length) { if ((tipIn += dt) > 6) { tip++; tipIn = 0; } return [tips[tip] ?? '', '']; }
  return ['', ''];
}
let helped = 0;
function hud(dt: number): void {
  const { s } = sim, me = s.people[mine_], { mode: game } = sim.set;
  document.body.classList.toggle('outside', !$('skip').hidden);
  const left = game === 'haul' ? HAUL.time - s.clock / HZ : ROUND - s.clock / HZ;
  put('time', clock(left));
  $('time').classList.toggle('late', left < 15);
  const count = ours(game === 'haul' ? s.goods : s.wins);
  put('a', sim.teams > 2 ? '' : `${count[0]}`);
  put('b', sim.teams > 2 ? '' : `${count[1]}`);
  put('of', game === 'haul' ? `/ ${HAUL.goal}` : T.round(s.round));
  for (const li of document.querySelectorAll<HTMLElement>('#hud li')) {
    const p = s.people[+li.dataset.id!];
    const now = `${p.id === mine_ ? 'me ' : ''}${p.out ? 'out' : p.hang ? 'hang' : ''}`;
    if (li.className !== now) li.className = now;
    const n = p.out && p.gone > 0 ? `${Math.ceil(p.gone)}` : sim.teams > 2 && s.wins[p.team] ? '●'.repeat(Math.min(WINS, s.wins[p.team])) : '';
    if (li.lastElementChild!.textContent !== n) li.lastElementChild!.textContent = n;
  }
  for (const k of ['more', 'far', 'fast'] as const) put(`n-${k}`, `${k === 'fast' ? Math.ceil(me.fast) + 1 : me[k]}`);
  $('n-push').hidden = !me.push;
  const waits = s.bubbles.some((b) => b.by === mine_ && b.held);
  // What the button does just now: a thing one found comes before the skill, but "refresh" is only for when one hangs.
  const trick = COOL[me.skill] ? me.skill : '';
  const tool = waits ? 'timer' : me.hang ? (me.tool === 'redo' || trick === 'redo' ? 'redo' : me.tool || trick) : me.tool && (me.tool !== 'redo' || !trick) ? me.tool : trick;
  const cool = tool && tool === trick && !waits && me.tool !== tool ? Math.ceil(me.cool) : 0;
  $('n-redo').hidden = me.tool !== 'redo' || tool === 'redo';
  if (tool !== toolShown) {
    toolShown = tool;
    for (const el of [$('tool'), $('b-use')]) { el.querySelector('canvas')?.remove(); if (tool) el.prepend(sign(tool, el.id === 'tool' ? 46 : 44)); el.classList.toggle('full', !!tool); }
    put('n-tool', tool ? nameOf(tool) : T.none);
  }
  for (const id of ['tool', 'b-use']) { $(id).classList.toggle('waits', waits || (!!me.hang && sim.again(me))); $(id).classList.toggle('cooling', cool > 0); put(`c-${id}`, cool ? `${cool}` : ''); }
  $('b-drop').classList.toggle('off', me.load || s.bubbles.filter((b) => b.by === mine_).length >= me.more || !!me.hang || me.out);
  if (bigIn > 0 && (bigIn -= dt) <= 0) $('big').className = '';
  const [text, tone] = line(dt);
  put('line', text);
  if ($('line').className !== tone) $('line').className = tone;
}

function frame(dt: number): void {
  pad.read();
  if (pad.active && pad.pressed('menu')) { if (mode === 'play') return pause(); if (mode === 'paused') return go(); }
  if (pad.active && mode === 'play' && !$('skip').hidden && pad.pressed(pad.yes)) rush = true;
  menu.read(dt);
  if (mode === 'title' || mode === 'done') return;
  // With friends the round goes on while one looks at the pause page.
  const on = mode === 'play' || (!!live && !party!.alone);
  if (on) loop.steps(dt * (rush && sim.s.phase === 'play' ? 8 : 1), () => {
    if (!live && sim.s.phase === 'over') return;
    stage.remember(sim);
    if (live) live.step();
    else { sim.step({ [mine_]: read() }); happened(); }
  });
  const between = live ? live.see(loop.between) : loop.between;
  if (endIn > 0 && on && (endIn -= dt) <= 0) return finish();
  if (on) hud(dt);
  stage.draw(sim, mine_, sim.s.phase === 'over' ? 1 : Math.min(1, between), dt, on);
}
/** After every step, of this device or of the one that runs the round. */
function happened(): void {
  stage.events(sim, mine_);
  tell();
  if (sim.events.some((e) => e.e === 'freed' && e.id === mine_)) helped = 1.4;
  drops.owed += pay.made(value.made(sim.s, mine_));
  if (drops.owed) { const e = sim.events.find((v) => (v.e === 'hung' && v.by === mine_) || v.e === 'freed' || v.e === 'score'); drops.fall(e && 'x' in e ? place(e.x, e.y) : place(sim.s.people[mine_].x, sim.s.people[mine_].y)); }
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

// ---- the start --------------------------------------------------------------------------------------------
void image(TEAM).then((img) => {
  sheet = img;
  stage = new Stage($<HTMLCanvasElement>('stage'), img);
  const click = (el: Element, fn: () => void) => el.addEventListener('click', () => { sound.wake(); sound.play('pick'); fn(); });
  const button = (text: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = text; click(b, fn); return b; };
  $('heroes').replaceChildren(...CAST.map((h) => {
    const b = button('', () => { hero = h; document.body.classList.remove('choosing'); settings(); });
    b.append(portrait(h));
    b.title = T.names[h];
    b.setAttribute('aria-label', T.names[h]);
    return b;
  }));
  $('modes').replaceChildren(button(T.clear, () => { game = 'clear'; settings(); }), button(T.haul, () => { game = 'haul'; settings(); }));
  $('sides').replaceChildren(...SIDES.map((v) => button(T[v], () => { sides = v; settings(); })));
  $('skills').replaceChildren(...SKILLS.map((k) => {
    const b = button('', () => { skill = k; document.body.classList.remove('arming'); settings(); }), name = nameOf(k);
    const [n, what] = [document.createElement('b'), document.createElement('small')];
    n.textContent = name; what.textContent = about(k);
    b.append(k ? sign(k, 30) : document.createElement('i'), n, what);
    b.title = name;
    b.setAttribute('aria-label', name);
    return b;
  }));
  $('maps').replaceChildren(...[-1, ...PLANS.keys()].map((n) => button(n < 0 ? T.any : T.maps[PLANS[n].id][0], () => { map = n; settings(); })));
  $('levels').replaceChildren(...LEVELS.map((v, n) => button(T[v], () => { level = n; settings(); })));
  $('items').replaceChildren(...(Object.keys(T.items) as Item[]).map((k) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = T.items[k][0]; s.textContent = T.items[k][1]; li.className = isTool(k) ? 'tool' : ''; li.append(sign(k, 30), b, s); return li; }));
  for (const k of ['more', 'far', 'fast', 'push', 'redo'] as const) $(`i-${k}`).replaceWith(sign(k, 28));
  click($('who'), () => document.body.classList.toggle('choosing'));
  click($('kit'), () => { document.body.classList.add('arming'); ($('skills').children[SKILLS.indexOf(skill)] as HTMLElement).focus({ preventScroll: true }); });
  for (const id of ['start', 'again', 'anew']) $(id).addEventListener('click', () => start());
  $('on').addEventListener('click', go);
  $('pause').addEventListener('click', pause);
  $('skip').addEventListener('click', () => { rush = true; });
  for (const id of ['other', 'leave']) $(id).addEventListener('click', () => { live = null; party?.done(); show('title'); });
  setTouch(touch);
  addEventListener('resize', fit);
  addEventListener('blur', () => { if (mode === 'play' && !touch && !live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !live) pause(); });
  // For the tests, which look at the state and cannot wait for a whole match, and for the film.
  Object.assign(globalThis, { bubbles: { party, get live() { return live; }, get me() { return mine_; }, get sim() { return sim; }, get mode() { return mode; }, stage, frame, hud, end: finish, film() { loop.stop(); }, play(seed: number) { start(seed); } } });
  show('title');
  ruled(mod, Sim, RULES);
  mods({ id: 'bubbles', samples, mod, party, loop, sound, keys: ['bubbles'], set: () => ({ bubbles: { hero, game, sides, map, level, skill, played } }), put: (b) => $('start').after(b) });
  loop.start();
});
