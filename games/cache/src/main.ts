// The page around the boards: what is chosen, fingers, keys and gamepad on the board, the numbers beside it, and the end.
import { mod } from './mod';
import { beside as next, mods, ruled } from '../../../shared/mods';
import samples from 'mods:cache';
import '../../../shared/content/saving';
import { Loop, Shell, keep, kept } from '../../../shared/engine';
import { Party, type Deal, type Live } from '../../../shared/online';
import { fitted } from '../../../shared/content/fit';
import { keyNames } from '../../../shared/content/guide';
import { guideButtons, shellGuide } from '../../../shared/content/inputs';
import { image } from '../../../shared/content/image';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import { SETTING_WORDS, gameSettings } from '../../../shared/content/settings';
import type { HeroId } from '../../../shared/content/cast';
import team from 'virtual:team';
import { best } from './bot';
import * as value from './coins';
import { AIMS, ALL, COLOURS, FILE, H, HEROES, HZ, LEVELS, MODES, N, need, POP, ROW, LOCK, W, colour, movable, skillOf, type Mode } from './data';
import { lines } from './guide';
import { RULES } from './mods';
import { idle, online, type Opts, type Pick } from './online';
import { Sim, beside, swaps, type Input } from './sim';
import { music } from './music';
import { sound, type Name } from './sound';
import { View, type Box } from './view';
import { T, clock, count, lang, name } from './words';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const whole = (v: unknown, least: number, most: number, or: number): number => (Number.isInteger(v) && (v as number) >= least && (v as number) <= most ? (v as number) : or);

// ---- what is kept ------------------------------------------------------------------------------
const last = kept('cache');
let mode: Mode = MODES.includes(last.mode as Mode) ? (last.mode as Mode) : 'level';
let hero: HeroId = HEROES.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'fox';
let many = whole(last.many, 2, 4, 2), effort = whole(last.effort, 0, 2, 1);
/** Stars for each level, 0 where it is not done, and how often it was lost. */
const stars = LEVELS.map((_, i) => whole((last.stars as number[] | undefined)?.[i], 0, 3, 0)), lost = LEVELS.map((_, i) => whole((last.lost as number[] | undefined)?.[i], 0, 1e6, 0));
const tops: Partial<Record<Mode, number>> = last.tops && typeof last.tops === 'object' ? { ...(last.tops as object) } : {};
/** Whoever has lost one three times may go on to the next. */
const open = (i: number): boolean => i === 0 || stars[i - 1] > 0 || lost[i - 1] > 2;
let level = whole(last.level, 0, LEVELS.length - 1, 0);
if (!open(level)) level = 0;
const save = (): void => keep('cache', { mode, hero, many, effort, stars, lost, tops, level });

let sim: Sim, view: View, mine = 0, endIn = 0, tipIn = 0, still = 0, quiet = false;
let live: Live<Sim, Input> | null = null, names = new Map<number, string>();
const pay = new Pay();
const party = Party.here<Pick, Opts>({ game: online, begin: together, back: () => { away(); shell.show('title'); }, lang: () => lang });
if (party) mode = 'duel';
const settings = gameSettings('cache', [sound], () => { sound.wake(); sound.play('pick'); });

// ---- what the player points at -------------------------------------------------------------------
/** The cell the keys are on, the one that is held, whether a place for the skill is asked for, and the first of two of these. */
let at = 3 * W + 3, held = -1, aims = false, first = -1;
let sent = idle(), hint: number[] = [];
const me = () => sim.s.people[mine];
const shell = new Shell({ title: $('title'), paused: $('paused'), done: $('done') }, {
  pick: { keys: ['Space', 'Enter', 'KeyJ'], pad: ['south'] },
  skill: { keys: ['KeyF', 'KeyK'], pad: ['west', 'r1'] },
  hint: { keys: ['KeyH'], pad: ['north'] },
  drop: { keys: ['Backspace', 'KeyX'], pad: ['east'] },
  mute: { keys: ['KeyM'], pad: ['view'], run: () => { settings.muted = !settings.muted; } },
}, {
  save: 'cache-keys', names: keyNames(),
  front: () => guide.front ?? settings.front ?? party?.sheet ?? null,
  back: () => { if (guide.close()) return; if (settings.front) settings.close(); else if (!fit?.close()) party?.back(); },
  alone: () => !live || party!.alone,
  change(now) {
    document.body.classList.toggle('playing', now === 'play');
    document.body.classList.toggle('ingame', now !== 'title');
    finger = null; release();
    if (now === 'title' && view) chosen();
  },
  hints: device,
});
const { controls } = shell;
const asks = shellGuide(shell, () => lines, () => !settings.front && !party?.sheet), { guide } = asks;
const fit = fitted('title', { levels: 'level', heroes: 'hero' });
function device(): void {
  document.body.classList.toggle('touch', shell.device === 'touch');
  document.body.classList.toggle('gamepad', shell.device === 'pad');
  if (shell.device === 'pad') sound.wake();
  hints();
  if (view && sim) room();
}
function release(): void { held = -1; first = -1; aims = false; }
function act(what: Input['do'], a: number, b: number): void { sent = { n: sent.n + 1, do: what, a, b }; hint = []; still = 0; release(); }
function swap(a: number, b: number): void { if (b < 0 || !movable(me().cells[a]) || !movable(me().cells[b])) { held = -1; sound.play('back'); return; } act('swap', a, b); }
/** The one next to it, or -1. */
function side(i: number, dx: number, dy: number): number { const x = (i % W) + dx, y = Math.floor(i / W) + dy; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; }
function skill(): void {
  if (!shell.playing || sim.s.phase !== 'play') return;
  if (aims) { release(); sound.play('take'); return; }
  const p = me(), k = skillOf(p.hero);
  if (!sim.full(p)) { sound.play('back'); return; }
  if (!AIMS[k]) { act('skill', -1, -1); return; }
  held = -1; aims = true; first = -1;
  sound.play('take');
}
/** The cell that was pressed: for the skill, or to change places. */
function press(i: number): void {
  const p = me(), k = skillOf(p.hero), c = p.cells[i];
  if (aims) {
    const good = k === 'trade' ? movable(c) : k === 'eat' || k === 'paint' ? colour(c) >= 0 : c >= 0;
    if (!good) { sound.play('back'); return; }
    if (AIMS[k] === 2 && first < 0) { first = i; sound.play('take'); return; }
    if (first === i) { first = -1; return; }
    act('skill', first < 0 ? i : first, first < 0 ? -1 : i);
    return;
  }
  if (held >= 0 && held !== i && beside(held).includes(i)) { swap(held, i); return; }
  if (held === i || !movable(c)) { if (held !== i) sound.play('back'); held = -1; return; }
  held = i; sound.play('take');
}
function help(): void { if (!shell.playing || sim.s.phase !== 'play') return; hint = best(sim, me()) ?? []; still = 0; }
/** What the skill would do where one points. */
function marks(): number[] {
  if (!aims || at < 0) return first < 0 ? [] : [first];
  const k = skillOf(me().hero), c = me().cells, x = at % W, y = Math.floor(at / W);
  if (k === 'smash') return [at, ...beside(at)];
  if (k === 'lift') return Array.from({ length: H }, (_, j) => j * W + x);
  if (k === 'paint') return c.flatMap((_, i) => (Math.abs((i % W) - x) < 2 && Math.abs(Math.floor(i / W) - y) < 2 ? [i] : []));
  if (k === 'eat') return colour(c[at]) < 0 ? [] : c.flatMap((v, i) => (colour(v) === colour(c[at]) ? [i] : []));
  return first < 0 ? [at] : [first, at];
}
// Fingers and the mouse. On the body and not on the window: Safari on a phone sends no touches into a framed page that only listens on its window.
let finger: { id: number; x: number; y: number; i: number } | null = null, mouse = false;
const reach = (x: number, y: number): number => (shell.playing && sim && view ? view.cell(mine, x, y) : -1);
document.body.addEventListener('pointerdown', (e) => {
  if (!shell.playing || finger || e.button > 0 || (e.target as HTMLElement).closest('button')) return;
  const i = reach(e.clientX, e.clientY);
  if (i < 0) { release(); return; }
  sound.wake();
  at = i; mouse = true;
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, i };
});
document.body.addEventListener('pointermove', (e) => {
  if (!finger) { if (e.pointerType === 'mouse') { const i = reach(e.clientX, e.clientY); if (i >= 0) { at = i; mouse = true; } } return; }
  if (e.pointerId !== finger.id) return;
  const dx = e.clientX - finger.x, dy = e.clientY - finger.y, c = view.boards.get(mine)?.c ?? 40;
  if (aims) { const i = reach(e.clientX, e.clientY); if (i >= 0) { at = i; finger.i = i; } return; }
  if (Math.max(Math.abs(dx), Math.abs(dy)) < c * 0.38) return;
  const { i } = finger, to = Math.abs(dx) > Math.abs(dy) ? side(i, Math.sign(dx), 0) : side(i, 0, Math.sign(dy));
  finger = null;
  if (movable(me().cells[i])) swap(i, to);
});
document.body.addEventListener('pointerup', (e) => { if (finger?.id !== e.pointerId) return; const { i } = finger; finger = null; press(i); });
document.body.addEventListener('pointercancel', () => { finger = null; });
document.body.addEventListener('touchmove', (e) => { if (shell.playing && e.cancelable) e.preventDefault(); }, { passive: false });

/** Keys and the gamepad: one cell with each press, and on and on while it is held. */
let way = [0, 0], again = 0;
function steer(dt: number): void {
  const { x, y } = controls.move, far = Math.max(Math.abs(x), Math.abs(y)) > 0.45, to = !far ? [0, 0] : Math.abs(x) >= Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];
  const fresh = to[0] !== way[0] || to[1] !== way[1];
  way = to;
  if ((to[0] || to[1]) && (fresh || (again -= dt) <= 0)) {
    again = fresh ? 0.3 : 0.11; mouse = false;
    if (held >= 0 && !aims) { if (fresh) { const from = held, i = side(from, to[0], to[1]); if (i >= 0) at = i; swap(from, i); } } else { const i = side(at, to[0], to[1]); if (i >= 0) { at = i; sound.play('move'); } }
  }
  if (controls.hit('pick')) { mouse = false; press(at); }
  if (controls.hit('skill')) { mouse = false; skill(); }
  if (controls.hit('hint')) help();
  if (controls.hit('drop')) release();
  controls.flush();
}

// ---- a game --------------------------------------------------------------------------------------
function start(seed = (Math.random() * 2 ** 31) | 0): void {
  sound.wake(); save();
  if (party) { away(); party.ready({ hero }, { many, effort }); return; }
  const people: { hero: HeroId; bot?: number }[] = [{ hero }];
  if (mode === 'duel') { const rest = HEROES.filter((h) => h !== hero); for (let i = 1; i < many; i++) people.push({ hero: rest.splice(Math.floor(Math.random() * rest.length), 1)[0], bot: effort }); }
  mine = 0; names.clear();
  sim = new Sim({ seed, mode, level, people });
  begin();
}
/** A game with friends begins on every device at once. */
function together(deal: Deal<Pick, Opts>): void {
  live = party!.playLive(online, () => (shell.playing ? sent : idle()), (events) => { sim.events = events; happened(); });
  ({ sim, mine } = live);
  names = new Map(deal.who.filter((w) => w.id !== party!.table.me).map((w) => [live!.seat.get(w.id)!, w.name]));
  begin();
}
function away(): void { if (!party) return; live = null; party.done(); }
function begin(): void {
  const { s } = sim;
  pay.begin(s.mode === 'duel' ? EFFORTS[party ? 1 : effort] : s.mode === 'calm' ? 'easy' : 'normal');
  sent = idle(); hint = []; release();
  at = 3 * W + 3; endIn = tipIn = still = 0; quiet = false;
  for (const k of Object.keys(shown)) delete shown[k];
  document.body.classList.toggle('duel', s.mode === 'duel');
  $('tip').hidden = true;
  $('what').textContent = s.mode === 'level' ? T.level(s.level + 1) : T.modes[s.mode][0];
  if (s.mode === 'level') { const z = document.createElement('small'); z.textContent = T.zones[Math.floor(s.level / 10)]; $('what').append(z); }
  const l = LEVELS[s.level], lv = s.mode === 'level';
  goals = lv ? [...s.want.flatMap((n, k) => (n > 0 ? [{ pic: k as Parameters<View['icon']>[0], left: () => sim.s.want[k] }] : [])), ...(sim.dust ? [{ pic: 'dust' as const, left: () => sim.dust }] : []), ...(s.files ? [{ pic: FILE, left: () => sim.s.files }] : [])] : [];
  $('goals').hidden = !goals.length;
  $('aims').replaceChildren(...goals.map((a) => { const e = document.createElement('span'); e.append(view.icon(a.pic, 34), document.createElement('b')); return e; }));
  $('foebox').hidden = !s.foe;
  if (s.foe && l.foe) $('f-name').textContent = T.foes[l.foe.kind as 'tabHoard'];
  $('count').classList.toggle('only', s.mode === 'calm');
  $('num').hidden = $('unit').hidden = s.mode === 'calm';
  const k = skillOf(me().hero);
  $('s-name').textContent = T.skills[k][0];
  const others = s.people.filter((p) => p.id !== mine);
  $('others').hidden = !others.length;
  $('others').className = others.length > 1 ? 'two' : '';
  $('others').replaceChildren(...others.map((p) => { const e = document.createElement('div'), h = document.createElement('header'), n = document.createElement('span'), b = document.createElement('b'), slot = document.createElement('div'); e.className = 'rival'; e.dataset.id = `${p.id}`; slot.className = 'slot'; n.textContent = called(p.id); h.append(n, b); e.append(h, slot); return e; }));
  $('leave').textContent = s.mode === 'calm' ? T.end : T.leave;
  $('anew').hidden = !!party;
  view.reset(); loop.reset();
  shell.show('play');
  hud(); room();
}
const called = (id: number): string => (id === mine ? T.you : names.get(id) ?? T.names[sim.s.people[id].hero]);
let goals: { pic: Parameters<View['icon']>[0]; left: () => number }[] = [];
/** Measures where the page has left room for the boards, the animal and the popup. */
function room(): void {
  const box = (e: Element): Box => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, some = (e: HTMLElement): Box | null => { const b = box(e); return e.hidden || b.w < 12 || b.h < 24 ? null : b; };
  const tell = (b: Box | null): Box | null => b && { ...b, h: Math.min(b.h, 300) };
  view.fit({ board: [[mine, box($('mid'))], ...Array.from($('others').children, (e) => [Number((e as HTMLElement).dataset.id), box(e.lastElementChild!)] as [number, Box])], hero: tell(some($('hero'))), foe: sim.s.foe ? some($('foe')) : null }, sim.s.mode === 'level' ? Math.floor(sim.s.level / 10) : 0);
}
function finish(): void {
  const { s } = sim, p = me(), secs = Math.round(s.tick / HZ), won = s.won === mine, duel = s.mode === 'duel';
  live = null; party?.done();
  $('stars').hidden = s.mode !== 'level' || !won;
  $('table').hidden = !duel; $('next').hidden = true; $('sum').hidden = duel;
  let top = false;
  if (s.mode === 'level') {
    const n = s.steps / LEVELS[s.level].steps, got = n >= 0.25 ? 3 : n >= 0.1 ? 2 : 1;
    if (won) { stars[s.level] = Math.max(stars[s.level], got); $('stars').textContent = '★'.repeat(got) + '☆'.repeat(3 - got); $('next').hidden = s.level + 1 >= LEVELS.length; } else lost[s.level]++;
    $('result').textContent = won ? (s.level + 1 < LEVELS.length ? T.won : T.allDone) : T.lost;
    if (!won && open(s.level + 1)) $('next').hidden = s.level + 1 >= LEVELS.length;
    scored({ g: 'cache', r: won ? 'won' : 'lost', u: 'level', n: [s.level + 1], s: secs, h: p.hero });
  } else if (duel) {
    const order = [...s.people].sort((a, b) => b.score - a.score), place = s.people.filter((o) => o.score > p.score).length + 1;
    $('result').textContent = s.won < 0 ? T.drawn : won ? T.took(T.you) : T.took(called(s.won));
    if (lang === 'zh' && won) $('result').textContent = '你赢了！';
    $('table').replaceChildren(...order.map((o) => { const li = document.createElement('li'), n = document.createElement('span'), b = document.createElement('b'); li.className = o.id === mine ? 'me' : ''; n.textContent = called(o.id); b.textContent = count(o.score); li.append(view.head(o.hero), n, b); return li; }));
    scored({ g: 'cache', r: s.won < 0 ? 'draw' : won ? 'won' : 'lost', u: 'place', n: [place, s.people.length], m: `duel${s.people.length}`, s: secs, h: p.hero });
  } else {
    top = p.score > (tops[s.mode] ?? 0);
    if (top) tops[s.mode] = p.score;
    $('result').textContent = s.mode === 'rush' ? T.over : T.modes.calm[0];
    if (p.score) scored({ g: 'cache', r: 'done', u: 'points', n: [p.score], m: s.mode, s: secs, h: p.hero });
  }
  $('sum').textContent = T.points(count(p.score));
  $('record').hidden = !top || !p.score;
  // Whoever goes from level to level wants the next one, and whoever has lost the same again.
  $('next').className = won ? 'big' : 'plain'; $('again').className = !!$('next').hidden || !won ? 'big' : 'plain';
  $('next').toggleAttribute('data-first', won && !$('next').hidden); $('again').toggleAttribute('data-first', !won || !!$('next').hidden);
  const facts: [string, string][] = [...(s.mode === 'level' && won ? [[T.left, `${s.steps}`] as [string, string]] : []), ...(s.mode === 'rush' || s.mode === 'calm' ? [[T.best, count(tops[s.mode] ?? 0)] as [string, string]] : []), [T.longest, `${p.best}`], [T.made, `${p.specials}`], [T.cleared, `${p.cleared}`]];
  $('facts').replaceChildren(...facts.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  pay.prize(value.prize(s, mine));
  pay.show($('coins'));
  save();
  shell.show('done');
}
/** Back to the title. Whoever plays without an end sees first what it has come to. */
function leave(): void { if (sim.s.mode === 'calm' && me().score > 0) { finish(); return; } away(); shell.show('title'); }

// ---- words and numbers ------------------------------------------------------------------------------
/** `{pick}` is the key or button that an action has now. */
function line(el: Element, text: string): void {
  el.replaceChildren(...text.split(/(\{.+?\})/).map((bit) => {
    if (bit[0] !== '{') return bit;
    const k = document.createElement('kbd'), a = bit.slice(1, -1);
    if (a === 'move') k.textContent = controls.cap('move', shell.device === 'pad' ? 'pad' : 'keys'); else k.dataset.act = a;
    return k;
  }));
}
function hints(): void { for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-line]'))) line(el, T[el.dataset.line as 'keys']); controls.caps(); delete shown.s; }
const shown: Record<string, string> = {};
/** Only what is new goes into the page. */
function put(key: string, text: string, write: () => void): void { if (shown[key] !== text) { shown[key] = text; write(); } }
function tip(text: string, secs = 1.6): void { $('tip').textContent = text; $('tip').hidden = false; tipIn = secs; }
function hud(): void {
  const { s } = sim, p = me(), timed = s.mode === 'duel' || s.mode === 'rush', left = Math.ceil(s.clock / HZ);
  put('num', timed ? clock(left) : `${s.steps}`, () => { $('num').textContent = shown.num; $('num').classList.toggle('low', timed ? left <= 10 : s.steps <= 3); });
  put('unit', timed ? '' : T.steps, () => { $('unit').textContent = shown.unit; });
  put('score', T.points(count(p.score)), () => { $('score').textContent = shown.score; });
  goals.forEach((a, i) => { const n = Math.max(0, a.left()); put(`goal${i}`, `${n}`, () => { const e = $('aims').children[i]; e.lastElementChild!.textContent = `${n}`; e.classList.toggle('ok', !n); }); });
  const { foe } = s, l = LEVELS[s.level].foe;
  if (foe && l) { put('hp', `${foe.hp}`, () => $('hp').style.setProperty('--hp', `${foe.hp / l.hp}`)); put('foe', foe.hp > 0 ? T[l.act](foe.in, l.n) : T.clear, () => { $('f-act').textContent = shown.foe; }); }
  const k = skillOf(p.hero), full = sim.full(p);
  put('full', `${p.charge}`, () => { $('skill').style.setProperty('--full', `${p.charge / need(k, s.mode)}`); $('skill').classList.toggle('ready', full); });
  put('s', aims ? (first < 0 && AIMS[k] === 2 ? T.aim : first < 0 ? T.aim : T.aim2) : full ? T.ready : `${p.charge}/${need(k, s.mode)}`, () => { $('skill').classList.toggle('aims', aims); $('s-name').textContent = aims ? shown.s : T.skills[k][0]; $('s-about').textContent = aims ? T.stop : shown.s; $('skill').setAttribute('aria-label', `${T.skills[k][0]}: ${T.skills[k][1]}`); });
  const top = Math.max(...s.people.map((o) => o.score));
  for (const e of Array.from($('others').children) as HTMLElement[]) { const o = s.people[Number(e.dataset.id)]; put(`o${o.id}`, `${o.score} ${o.score === top}`, () => { e.querySelector('b')!.textContent = count(o.score); e.classList.toggle('top', o.score === top && top > 0); }); }
}
function chosen(): void {
  const on = (id: string, yes: (e: HTMLElement) => boolean): void => { for (const b of Array.from($(id).querySelectorAll<HTMLElement>('button'))) b.setAttribute('aria-pressed', String(yes(b))); };
  on('modes', (b) => b.dataset.id === mode); on('many', (b) => b.dataset.id === `${many}`); on('efforts', (b) => b.dataset.id === `${effort}`); on('heroes', (b) => b.dataset.id === hero); on('levels', (b) => b.dataset.id === `${level}`);
  $('modes').hidden = !!party; $('levels').hidden = mode !== 'level'; $('versus').hidden = mode !== 'duel';
  for (const b of Array.from($('levels').children) as HTMLButtonElement[]) { const i = Number(b.dataset.id); b.disabled = !open(i); b.title = b.disabled ? T.skip : T.level(i + 1); b.lastElementChild!.textContent = '★'.repeat(stars[i]); }
  const top = tops[mode];
  $('about').textContent = T.modes[mode][1] + (top ? `${lang === 'zh' ? '，' : '. '}${T.best} ${count(top)}` : '');
  const k = skillOf(hero), d = document.createElement('div'), b = document.createElement('b'), m = document.createElement('small');
  b.textContent = `${T.names[hero]} · ${T.skills[k][0]}`; m.textContent = T.need(need(k, mode));
  d.append(b, document.createElement('br'), T.skills[k][1], document.createElement('br'), m);
  $('knack').replaceChildren(view.head(hero), d);
  $('heroes').dataset.now = T.names[hero]; $('levels').dataset.now = T.level(level + 1);
}
function say(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = T[el.dataset.t as 'intro'];
  $('name').textContent = document.title = name;
  $('pause').setAttribute('aria-label', T.paused);
  // On the website, <html data-hall> says where the list of games is.
  const { hall } = document.documentElement.dataset;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a.hall'))) { a.hidden = !hall; if (hall) a.href = hall; }
  $('sound').textContent = SETTING_WORDS[lang].title;
  const pics: Parameters<View['icon']>[0][] = [3 | ROW, 1 | POP, ALL, 2 | ROW, 4 | LOCK, 'dust'];
  $('rules').replaceChildren(...T.rules.map((t, i) => { const li = document.createElement('li'), s = document.createElement('span'); s.textContent = t; li.append(view.icon(pics[i], 36), s); return li; }));
  hints();
}

// ---- the clock -----------------------------------------------------------------------------------------
function happened(): void {
  const { s } = sim;
  view.events(sim, mine, sim.events, { chain: T.chain });
  for (const e of sim.events) {
    const own = !('p' in e) || e.p === mine, play = (n: Name, v = 1): void => { sound.play(n, own ? v : v * 0.18); };
    switch (e.e) {
      case 'clear': play(`clear${Math.min(7, e.chain) as 1}`); if (own) { if (e.chain > 1) controls.rumble(Math.min(0.8, 0.2 + e.chain * 0.1), 0.08); hint = []; still = 0; } break;
      case 'ray': play(e.k === POP ? 'pop' : e.k === ALL ? 'all' : 'row'); break;
      case 'swap': case 'back': case 'land': case 'made': case 'open': case 'wiped': case 'file': case 'ready': case 'skill': play(e.e); break;
      case 'mix': play('mix'); if (own) tip(T.mix); hint = []; break;
      case 'foe': sound.play('foe'); controls.rumble(0.4, 0.12); break;
      case 'down': sound.play('down'); break;
      case 'press': if (own) { sound.play('sent'); view.say(mine, T.sent(e.n), true, '#8df0a5', 5 * W + 3); } break;
      case 'fell': if (own) { sound.play('fell'); controls.rumble(0.7, 0.2); view.say(mine, T.got(e.n), true, '#ff7a93', 5 * W + 3); release(); } break;
      case 'count': sound.play(e.n ? 'tick' : 'go'); view.say(mine, e.n ? `${e.n}` : T.go, true); break;
      case 'over': endIn = 1.3; release(); sound.play(s.mode === 'rush' || e.won === mine ? 'won' : 'lost'); view.say(mine, s.mode === 'level' ? (e.won === 0 ? T.clear : T.lost) : T.time, true); break;
    }
  }
  if (s.mode === 'level' && s.steps === 3 && !quiet && s.phase === 'play') { quiet = true; tip(T.last); }
  pay.made(value.made(s, mine));
}
/** Plays instead of the player, for tests and films. */
let driver: ((sim: Sim) => Input | null) | null = null;
function step(): void {
  if (!live && sim.s.phase === 'over') return;
  const own = driver?.(sim);
  if (own) sent = { ...own, n: sent.n + 1 };
  if (live) { live.step(); return; }
  sim.step({ [mine]: sent });
  happened();
}
function turn(dt: number): void {
  music.page('game');
  const waits = (shell.now === 'title' || shell.now === 'done') && !guide.front && !settings.front && !party?.sheet && !fit.open;
  shell.read(dt);
  if (waits && controls.pad.pressed('menu')) start();
  if (shell.now === 'title' || !sim) return;
  if (shell.playing) steer(dt);
  if (shell.going) {
    loop.steps(dt, step);
    if (sim.s.phase === 'play' && shell.playing) { still += dt; if (still > 9 && !hint.length && me().phase === 'idle' && swaps(me().cells).length) hint = best(sim, me()) ?? []; }
    if (tipIn > 0 && (tipIn -= dt) <= 0) $('tip').hidden = true;
  }
  const between = live ? live.see(loop.between) : loop.between;
  if (shell.going) { hud(); if (endIn > 0 && (endIn -= dt) <= 0) { finish(); return; } }
  if (loop.due(shell.going)) view.draw(sim, mine, { at: shell.device === 'touch' && !(aims && finger) ? -1 : mouse && shell.device === 'keys' && !aims && held < 0 ? -1 : at, held: aims ? first : held, marks: shell.device === 'touch' && aims && !finger ? (first < 0 ? [] : [first]) : marks(), hint, aims }, shell.going ? between : 1, shell.going ? dt : 0);
}
const loop = new Loop(turn, HZ);

// ---- the start ---------------------------------------------------------------------------------------------
void image(team).then((sheet) => {
  view = new View($<HTMLCanvasElement>('stage'), $<HTMLCanvasElement>('back'), sheet, T.apps);
  const button = (id: string | number, text: string | HTMLElement, fn: () => void, title = ''): HTMLButtonElement => { const b = document.createElement('button'); b.dataset.id = `${id}`; b.append(text); if (title) { b.title = title; b.setAttribute('aria-label', title); } b.addEventListener('click', () => { sound.wake(); sound.play('pick'); fn(); chosen(); }); return b; };
  $('modes').append(...MODES.map((m) => button(m, T.modes[m][0], () => { mode = m; })));
  $('levels').append(...LEVELS.map((l, i) => { const b = button(i, `${i + 1}`, () => { level = i; }, T.level(i + 1)); b.append(document.createElement('small')); if (i % 10 === 9) b.className = 'boss'; b.addEventListener('dblclick', () => start()); return b; }));
  $('many').append(...[2, 3, 4].map((n) => button(n, party ? `${n}` : T.rivals(n - 1), () => { many = n; })));
  $('efforts').append(...T.efforts.map((t, n) => button(n, t, () => { effort = n; })));
  $('heroes').append(...HEROES.map((h) => button(h, view.head(h), () => { hero = h; }, `${T.names[h]}: ${T.skills[skillOf(h)][0]}`)));
  $('heroes').dataset.once = $('levels').dataset.once = '';
  for (const [id, text] of [['levels', T.levels], ['many', T.many], ['efforts', T.effort], ['heroes', T.hero]]) { $(id).setAttribute('role', 'group'); $(id).setAttribute('aria-label', text); }
  say();
  for (const id of ['start', 'again', 'anew']) $(id).addEventListener('click', () => start());
  $('next').addEventListener('click', () => { level = Math.min(LEVELS.length - 1, sim.s.level + 1); start(); });
  $('on').addEventListener('click', () => shell.resume());
  $('pause').addEventListener('click', () => shell.pause());
  $('skill').addEventListener('click', skill);
  $('tipper').addEventListener('click', help);
  $('sound').addEventListener('click', () => settings.open());
  settings.page(controls, { pick: T.pick, skill: T.skill, hint: T.hint }, true);
  $('leave').addEventListener('click', leave);
  $('other').addEventListener('click', () => { away(); shell.show('title'); });
  device();
  const size = (): void => { if (sim) room(); else view.fit({ board: [], hero: null, foe: null }, 0); };
  addEventListener('resize', size);
  size();
  // For the tests, which look at the state and cannot wait for a whole game.
  Object.assign(globalThis, { gems: { guide, words: T, party, settings, controls, sound, view, turn, start, end: finish, act, room, stars, get at() { return at; }, get held() { return held; }, get aims() { return aims; }, get hint() { return hint; }, get me() { return mine; }, get live() { return live; }, get sim() { return sim; }, set sim(v: Sim) { sim = v; }, get mode() { return shell.now; }, byHand(d: typeof driver) { loop.stop(); driver = d; }, set driver(d: typeof driver) { driver = d; }, swaps: () => swaps(me().cells)[0] } });
  shell.show('title');
  ruled(mod, Sim, RULES);
  guideButtons(asks, '#on');
  mods({ id: 'cache', samples, mod, party, loop, sound, keys: ['cache', 'cache-keys'], set: () => ({ cache: { mode, hero, many, effort, level } }), put: next('#start') });
  loop.start();
  // Enter is enough to begin. Not before the title has found its size, which takes the focus away.
  setTimeout(() => { if (shell.device === 'keys' && shell.now === 'title' && document.activeElement === document.body) $('start').focus({ preventScroll: true }); }, 60);
});
