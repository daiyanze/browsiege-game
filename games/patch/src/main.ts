// The page around Load More: the map, the battle, the town, and the three ways to play: fingers, keys and a gamepad.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:patch';
import '../../../shared/content/saving';
import { Loop, Menu, Nudges, ahead, keep, kept, onPress, picture } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { SETTING_WORDS, gameSettings } from '../../../shared/content/settings';
import { lines } from './guide';
import { FOE, ME, cityPic, drawUnit, extPic, heroUrl, resPic, tight } from './art';
import { Arena } from './arena';
import { Mind } from './ai';
import type { Act, Army, Event, Side, Stack } from './battle';
import { near } from './hex';
import { BUILDS, BUILD_IDS, CAPS, EXTS, FORCE, HEROES, HERO_COST, KEYS, KEY_IDS, MINE, MOST_HEROES, RES, SKILL, SLOTS, TOWNS, TRADE, UNITS, need, statsOf, type BuildId, type Cost, type ExtId, type HeroId, type KeyId, type Res, type SkillId, type Stat, type UnitId } from './data';
import { MapView, type Way } from './mapview';
import { EFFORTS, Pay } from '../../../shared/content/pay';
import { scored } from '../../../shared/content/scores';
import * as value from './coins';
import { Party, type Deal, type Moves } from '../../../shared/online';
import { duel, move, online, type Move, type Opts } from './online';
import { Game, count, empty, fits, newGame, powerOf, type Fight, type GameState, type Hero, type News, type Order, type Spot } from './rules';
import { music } from './music';
import { sound } from './sound';
import { BUILD, EXTN, EXTRA, HERO, KEYN, LANGS, RESN, RULES, SKILLN, STAT, T, TOWN, TRAIT, UNIT, lang, say, speak, type Lang } from './words';
import { TILES, W, apart, tile, xOf, yOf } from './world';
import { ON } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const page = document.documentElement, KEY = 'patchday';
const board = $<HTMLCanvasElement>('board'), ctx = board.getContext('2d')!;

// ---- what is kept -----------------------------------------------------------------------------------
const last = kept(KEY), known = (l: unknown): Lang | null => { const s = String(l ?? '').slice(0, 2).toLowerCase() as Lang; return LANGS.includes(s) ? s : null; };
speak(page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en');
const tuned = gameSettings('patch', [sound], () => { sound.wake(); sound.play('pick'); }, { muted: last.muted === true });
let picked: HeroId = Object.keys(HEROES).includes(String(last.hero)) ? (last.hero as HeroId) : 'badger';
let days = typeof last.days === 'number' ? last.days : 0;
let left: GameState | null = whole(last.run) ? last.run : null;
function whole(s: unknown): s is GameState { const g = s as GameState | null; return !!g && g.v === 1 && Array.isArray(g.heroes) && g.world?.ground?.length === TILES && g.players?.length === 2 && g.over < 0; }
const pay = new Pay();
/** Keeps the game, and pays for what was done in it since the last time. */
const save = () => { if (game) pay.made(value.made(game.g)); keep(KEY, { lang, days, hero: picked, run: game && !moves && game.g.over < 0 ? game.g : left }); };

/** A friend at this table, when a lobby is around the page, and the game with them. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: () => home() });
let moves: Moves<Game, Move> | null = null;
/** Everything that changes the game goes through here, so that a friend's page can do the same. */
const does = (m: Move): boolean => (moves ? moves.act(m) : move(game!, m));
/** Whether a friend has to do something now, or has done it and it still has to be shown here. */
const waits = (): boolean => !!moves && !moves.free;
let game: Game | null = null, view: MapView | null = null, arena: Arena | null = null, mind: Mind | null = null;
let sel: HeroId | null = null, cursor = -1, way: Way | null = null, goals: Partial<Record<HeroId, number>> = {};
/** What has happened and still has to be shown. */
let news: News[] = [], still = 0, auto = false;
/** In a battle: the cell one looks at, from where to hit, and the hotkey that is being aimed. */
let spot = -1, from = -1, casting: KeyId | null = null, lifted = -1;
/** What a finger or a key has pointed at once; the second time does it. */
let armed = -1;
let screen: 'town' | 'hero' | null = null, tab = 'build', held: Spot | null = null, amounts: Record<string, number> = {}, friend: HeroId | null = null;
let hands: 'touch' | 'keys' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';

// ---- making things ------------------------------------------------------------------------------------
type Child = Node | string | null | false | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Child[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; }
function button(cls: string, k: string, go: () => void, ...kids: Child[]): HTMLButtonElement { const b = el('button', cls, ...kids); b.type = 'button'; b.dataset.k = k; b.onclick = go; return b; }
const first = <E extends HTMLElement>(e: E): E => { e.dataset.first = ''; return e; };
/** New contents, the focus and the place of the page where they were. */
function fill(root: HTMLElement, ...kids: Child[]): void {
  const had = root.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.k : undefined;
  root.replaceChildren(...kids.filter((k): k is Node => !!k));
  if (had) root.querySelector<HTMLElement>(`[data-k="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
}
const face = (id: HeroId) => { const i = new Image(); i.src = heroUrl(id); i.className = 'face'; i.alt = ''; i.draggable = false; return i; };
function unitIcon(u: UnitId, w = 50, h = 38): HTMLCanvasElement { const c = el('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d')!; x.scale(2, 2); drawUnit(x, u, w / 2, h - 1, w - 4, h - 3, 0, false, 1.4); return c; }
function copyOf(p: HTMLCanvasElement): HTMLCanvasElement { const c = el('canvas', 'px'); c.width = p.width; c.height = p.height; c.getContext('2d')!.drawImage(p, 0, 0); return c; }
const resIcon = (r: Res) => copyOf(tight(resPic(r)));
const num = (n: number) => (n >= 10000 ? `${Math.floor(n / 100) / 10}k` : String(n));
const unitName = (u: UnitId, up = false) => say(UNIT[u]) + (up ? ' +' : '');
const human = (): Side => game!.g.human;
const own = () => game!.town(human())[0];
const hero = () => (sel ? game!.hero(sel) : undefined);
const myTurn = () => !!game && game.g.over < 0 && game.g.turn === human() && !arena && !view!.walk && !news.length;
const open$ = () => (['paused', 'ask', 'sheet', 'done', 'title'] as const).map($).find((e) => !e.hidden) ?? null;
/** Three steps of how many, so that one does not know exactly. */
const many = (n: number) => say(T.many).split(',')[n < 10 ? 0 : n < 20 ? 1 : n < 50 ? 2 : n < 120 ? 3 : 4];
function slot(t: { unit: UnitId; up: boolean; n: number } | null, cls = '', go?: () => void, k = ''): HTMLElement {
  const kids = t ? [unitIcon(t.unit), el('b', '', num(t.n))] : [], c = `slot ${t ? (t.up ? 'up ' : '') : 'none '}${cls}`, e = go ? button(c, k, go, ...kids) : el('div', c, ...kids);
  e.setAttribute('aria-label', t ? `${unitName(t.unit, t.up)} ${t.n}` : say(T.empty));
  return e;
}
function toast(text: string, icon?: HTMLElement): void { const d = el('div', '', icon, text); $('toast').append(d); while ($('toast').children.length > 3) $('toast').firstChild!.remove(); setTimeout(() => d.remove(), 2600); }

// ---- the bar and what is beside the map ------------------------------------------------------------------
function resRow(small = true): HTMLElement[] { const p = game!.g.players[human()], inc = game!.income(human()); return RES.map((r) => { const s = el('span', 'num', resIcon(r), num(p.res[r]), small && inc[r] ? el('small', '', `+${num(inc[r])}`) : null); s.title = say(RESN[r]); s.setAttribute('aria-label', `${say(RESN[r])} ${p.res[r]}`); return s; }); }
function drawBar(): void {
  const g = game!.g, fight = !!arena;
  $('res').hidden = $('date').hidden = fight; $('facts').hidden = $('fname').hidden = !fight;
  if (!fight) { fill($('res'), ...resRow()); $('date').textContent = say(T.day, Math.ceil(g.day / 7), ((g.day - 1) % 7) + 1); return; }
  fill($('fname'), el('b', '', say(T.round, arena!.round)));
  if (innerWidth > 700) $('fname').append(partyName(g.fight!, fightSide()) + ' : ' + partyName(g.fight!, (1 - fightSide()) as Side));
  $('auto').textContent = say(auto ? T.autoOff : T.auto); $('flee').textContent = say(auto ? T.skip : T.flee);
  // Two people fight to the end themselves.
  ($('flee') as HTMLButtonElement).disabled = auto ? !!moves && duel(game!) : (!g.fight![fightSide() ? 'b' : 'a'].hero || !mineNow());
}
function partyName(f: Fight, side: Side): string { const p = side ? f.b : f.a; if (p.hero) return say(HERO[p.hero]); if (p.town !== undefined) return say(TOWN[game!.townAt(p.town)!.kind]); const x = f.was[side].find((t) => t); return x ? unitName(x.unit) : ''; }
function drawSide(): void {
  const g = game!.g, h = hero(), t = own();
  $('side').hidden = !!arena;
  if (arena) return;
  fill($('heroes'), ...g.heroes.filter((x) => x.side === human()).map((x) => {
    const b = button(`who${x.id === sel ? ' on' : ''}${x.rest ? ' off' : ''}`, `who-${x.id}`, () => { if (x.rest) return; if (sel === x.id) openHero(); else choose(x.id); }, face(x.id), el('div', '', el('b', '', `${say(HERO[x.id])} · ${say(T.level, x.level)}`), el('small', '', x.rest ? say(T.resting, x.rest) : say(T.steps, Math.floor(x.steps / 10)))));
    b.setAttribute('aria-label', `${say(HERO[x.id])} ${say(T.level, x.level)}`);
    return b;
  }));
  const to = 7 - ((g.day - 1) % 7), [a, z] = say(T.toPatch, '\u0000').split('\u0000');
  fill($('patchin'), el('span', '', a), el('b', '', String(to)), el('span', '', z));
  $('b-town').textContent = say(T.town) + (t && !t.done && g.turn === human() && BUILD_IDS.some((b) => !game!.bar(t, b)) ? ' •' : '');
  ($('b-town') as HTMLButtonElement).disabled = !t;
  $('b-end').textContent = say(g.turn === human() ? T.end : T.foeTurn); ($('b-end') as HTMLButtonElement).disabled = g.turn !== human();
  if (h) fill($('army'), el('div', 'slots', ...h.army.map((x, i) => slot(x, '', openHero, `army-${i}`)))); else fill($('army'));
  $('army').hidden = !h;
  hint();
  place();
  view!.mini($<HTMLCanvasElement>('mini'));
}
function hint(): void {
  const t = pad.active ? io.named(say(T.mapPad).replace('{yes}', `{${pad.yes}}`)) : hands === 'touch' ? say(T.mapTouch) : byKey(T.mapKeys);
  $('hint').textContent = t;
  document.body.classList.toggle('told', days > 5);
}
/** Which part of the board is free. */
function place(): void {
  if (!game) return;
  const bar = $('bar').getBoundingClientRect().bottom, over = (id: string) => { const e = $(id); return e.hidden ? null : e.getBoundingClientRect(); };
  const s = over(arena ? 'fight' : 'side'), upright = s && s.width > innerWidth * 0.9;
  const room = [0, bar, s && !upright ? s.left : innerWidth, s && upright ? s.top : innerHeight];
  if (arena) arena.fit(room); else view!.fit(room);
}
function refresh(): void { if (!game) return; drawBar(); drawSide(); if (arena) drawFight(); if (screen) drawScreen(); }

// ---- choosing and walking ----------------------------------------------------------------------------------
function choose(id: HeroId, look = true): void { sel = id; armed = -1; const h = game!.hero(id)!; cursor = goals[id] ?? h.at; if (look) view!.center(h.at); aim(); refresh(); sound.play('pick'); }
function nextHero(by: number): void { const l = game!.mine(human()); if (!l.length) return; const i = l.findIndex((h) => h.id === sel); choose(l[(i + by + l.length) % l.length].id); }
/** Shows the way to where the cursor is. */
function aim(tip = false): void {
  const h = hero();
  way = null;
  if (h && !h.rest && cursor >= 0 && cursor !== h.at) { const path = game!.path(h, cursor); if (path.length) { const n = game!.nodeAt(cursor), o = game!.heroAt(cursor); way = { path, today: game!.today(h, path), kind: n?.k === 'foe' || (o && o.side !== h.side) || game!.barred(path) ? 'foe' : 'go' }; } }
  if (tip) tell(); else $('tip').hidden = true;
}
const oddsOf = (h: Hero, r: { win: number; left: number }) => say(T.odds).split(',')[r.win < 0.34 ? 0 : r.win < 1 || r.left < 0.4 ? 1 : r.left < 0.8 ? 2 : 3];
function about(t: number): string[] {
  const g = game!.g, n = game!.nodeAt(t), o = game!.heroAt(t), town = g.towns.find((x) => x.at === t), whose = (s: number) => say(s < 0 ? T.nobody : s === human() ? T.yours : T.theirs);
  if (!g.players[human()].seen[t]) return [say(T.dark)];
  if (o) return [`${say(HERO[o.id])} · ${say(T.level, o.level)}`, o.side === human() ? '' : o.army.filter((x) => x).map((x) => `${unitName(x!.unit)} ${many(x!.n)}`).join(' · ')];
  if (town) return [say(TOWN[town.kind]), whose(town.side)];
  if (!n) return [];
  switch (n.k) {
    case 'foe': return [`${unitName(n.unit, n.up)} · ${many(n.n)}`, UNITS[n.unit].trait ? say(TRAIT[UNITS[n.unit].trait!]) : UNITS[n.unit].shots ? say(T.shoots) : ''];
    case 'mine': return [say(T.mine, say(RESN[n.res]), `+${MINE[n.res]}`), whose(n.side)];
    case 'camp': return [say(T.camp, unitName(n.unit)), whose(n.side)];
    case 'pile': return [`${say(RESN[n.res])} +${n.n}`]; case 'zip': return [say(T.zip)];
    case 'ext': return [say(EXTN[n.ext]), extDoes(n.ext)]; case 'shrine': return [say(T.shrine, say(KEYN[n.key][0])), hero()?.keys.includes(n.key) ? say(T.visited) : ''];
    case 'gym': return [say(T.gym, say(STAT[n.stat])), sel && n.for.includes(sel) ? say(T.visited) : '']; case 'well': return [say(T.well), sel && n.for.includes(sel) ? say(T.visited) : ''];
  }
}
function tell(): void {
  const tip = $('tip'), h = hero(), lines = about(cursor), g = game!.g;
  if (cursor < 0 || (!lines.length && !way)) { tip.hidden = true; return; }
  const kids: Child[] = lines.filter((l) => l).map((l, i) => (i ? el('small', '', l) : el('span', '', l)));
  if (h && way && g.turn === human()) {
    const foe = game!.barred(way.path), o = game!.heroAt(cursor), town = g.towns.find((x) => x.at === cursor && x.side !== h.side), b = foe ? { node: foe.id } : o && o.side !== h.side ? { hero: o.id, town: town?.at } : town && count(town.guard) ? { town: town.at } : null;
    if (b) { const w = oddsOf(h, game!.guess(h, b)), e = el('b', '', w); if (foe && foe.at !== cursor && foe.k === 'foe') kids.push(el('small', '', `${unitName(foe.unit)} · ${many(foe.n)}`)); kids.push(el('div', '', e)); }
    const d = game!.days(h, way.path);
    kids.push(el('small', '', `${d < 2 ? say(T.today) : say(T.inDays, d)}${armed === cursor ? ` · ${say(T.go)}` : ''}`));
  } else if (h && cursor !== h.at && lines.length && g.players[human()].seen[cursor]) kids.push(el('small', '', say(T.noWay)));
  fill(tip, ...kids);
  put(tip, view!.spot(cursor), 26);
}
function put(tip: HTMLElement, p: { x: number; y: number }, off: number): void { tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight, top = $('bar').getBoundingClientRect().bottom + 6; tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, p.x - w / 2))}px`; const y = p.y - off - h; tip.style.top = `${y > top ? y : Math.min(innerHeight - h - 8, p.y + off)}px`; }
/** A tile was tapped, or Enter pressed on it. */
function onTile(t: number, sure = false): void {
  if (!myTurn() || t < 0) return;
  const h = hero(), o = game!.heroAt(t), town = own();
  cursor = t;
  if (o && o.side === human() && (!h || o.id === sel || armed !== t)) { if (o.id === sel) { if (town?.at === t) openTown(); else openHero(); } else { choose(o.id, false); } return; }
  aim();
  if (town?.at === t && (!h || !way)) { openTown(); return; }
  if (way && (armed === t || sure)) { go(t); return; }
  armed = way ? t : -1;
  if (!way) sound.play('no'); else sound.play('pick');
  tell();
}
function go(t: number): void {
  const h = hero()!;
  goals[h.id] = t; armed = -1; $('tip').hidden = true;
  if (!order({ do: 'walk', hero: h.id, to: t })) { toast(say(T.cantMove)); sound.play('no'); return; }
  if (h.at === t || !game!.path(h, t).length) delete goals[h.id];
}
/** Gives an order to the rules and takes what comes of it. */
function order(o: Order): boolean {
  const g = game!, before = g.g.world.nodes, ok = does({ o });
  collect(before);
  if (ok && (moves || g.g.turn === human())) save();
  return ok;
}
function collect(before: Game['g']['world']['nodes']): void {
  const g = game!;
  // What it takes on its way stays until it is there.
  for (const n of g.news) if (n.k === 'take' && !g.g.world.nodes.some((x) => x.id === n.node.id)) { const was = before.find((x) => x.id === n.node.id); if (was && g.news.some((m) => m.k === 'walk')) view!.ghosts.push(was); }
  news.push(...g.news); g.news = [];
}
/** Shows the next thing that happened. */
function tellNews(): void {
  const n = news.shift()!, g = game!.g, mine = 'hero' in n && game!.hero(n.hero)?.side === human();
  switch (n.k) {
    case 'walk': {
      const h = game!.hero(n.hero)!, seen = g.players[human()].seen, whereFrom = walkedFrom(n.path), sight = mine || n.path.some((t) => seen[t]);
      if (!sight) return;
      const pace = mine ? 0.075 : 0.05;
      if (!mine) view!.center(n.path[0]);
      view!.start(h.id, whereFrom, n.path, pace, () => { if (mine) drawSide(); });
      if (mine) { sound.play('step'); $('tip').hidden = true; way = null; }
      return;
    }
    case 'take': {
      const x = n.node;
      view!.ghosts = view!.ghosts.filter((y) => y.id !== x.id);
      if (!mine) return;
      if (x.k === 'pile') { toast(`${say(RESN[x.res])} +${x.n}`, resIcon(x.res)); sound.play('take'); } else if (x.k === 'mine') { if (x.side !== human()) { toast(say(T.mine, say(RESN[x.res]), `+${MINE[x.res]}`), resIcon(x.res)); sound.play('mine'); } } else if (x.k === 'camp') { if (x.side !== human()) sound.play('mine'); camp(); } else if (x.k === 'ext') { toast(`${say(EXTN[x.ext])} · ${extDoes(x.ext)}`, copyOf(tight(extPic()))); sound.play('gift'); } else if (x.k === 'shrine') { toast(say(T.shrine, say(KEYN[x.key][0]))); sound.play('key'); } else if (x.k === 'gym') { toast(x.for.includes(n.hero) ? say(T.visited) : say(T.gym, say(STAT[x.stat]))); sound.play(x.for.includes(n.hero) ? 'no' : 'gift'); } else if (x.k === 'well') { toast(x.for.includes(n.hero) ? say(T.visited) : say(T.well)); sound.play('heal'); }
      break;
    }
    case 'day': if (g.day > days) days = g.day; sound.play('day'); break;
    case 'patch': toast(say(T.patch)); sound.play('patch'); break;
    case 'back': if (mine) { toast(say(T.heroBack, say(HERO[n.hero]))); if (!hero() || hero()!.rest) sel = n.hero; } break;
    case 'cart': if (mine) toast(say(n.ok ? T.cartCame : T.cartHome, say(HERO[n.hero]))); break;
    case 'town': if (n.side === human()) { toast(say(T.lostTown)); sound.play('lost'); } else if (n.by === human()) { toast(say(T.gotTown)); sound.play('won'); } break;
    case 'xp': if (mine) toast(`${say(HERO[n.hero])} · ${say(T.gotXp, n.n)}`); break;
    case 'over': finish(n.won); return;
    default: break;
  }
  if (!news.length) refresh();
}
/** The tile a path began on: the nearest one beside its first. */
let whereAt: Partial<Record<HeroId, number>> = {};
function walkedFrom(path: number[]): number { const n = Object.entries(whereAt).find(([id]) => game!.hero(id as HeroId)?.at === path[path.length - 1] || game!.g.heroes.find((h) => h.id === id && !h.rest && apart(whereAt[h.id]!, path[0]) <= 1))?.[1]; return n !== undefined && apart(n, path[0]) <= 1 ? n : path[0]; }

// ---- ending the day, and the computer --------------------------------------------------------------------------
function endDay(): void {
  if (!myTurn()) return;
  $('tip').hidden = true; way = null; armed = -1; screen = null; $('sheet').hidden = true;
  mind = new Mind((1 - human()) as Side);
  order({ do: 'end' });
  refresh();
}
function morning(): void {
  const l = game!.mine(human());
  if (!l.some((h) => h.id === sel)) sel = l[0]?.id ?? null;
  const h = hero();
  if (h) { cursor = goals[h.id] ?? h.at; view!.center(h.at); aim(); armed = way ? cursor : -1; } else if (own()) view!.center(own().at);
  const t = own(), near = t && game!.mine((1 - human()) as Side).find((o) => game!.g.players[human()].seen[o.at] && apart(o.at, t.at) < 13 && powerOf(o.army) > powerOf(t.guard) + (game!.guest(t) ? powerOf(game!.guest(t)!.army) : 0));
  if (near) toast(say(T.warn, say(HERO[near.id])));
  save(); refresh();
}

// ---- battle --------------------------------------------------------------------------------------------------
const B = () => game!.battle!;
const mineNow = () => !!arena && !arena.busy && !auto && B().s.over < 0 && B().now.side === fightSide() && !waits();
function startFight(): void {
  const g = game!, f = g.g.fight!, side = f.a.hero && g.hero(f.a.hero)!.side === human() ? 0 : 1;
  auto = false; casting = null; spot = from = armed = -1;
  arena = new Arena(B(), side as 0 | 1, hear, wordOf);
  $('tip').hidden = true; screen = null; $('sheet').hidden = true;
  if (g.g.turn !== human()) toast(say(T.attacked, partyName(f, 0)));
  document.body.classList.add('fighting');
  $('fight').hidden = false; $('army').hidden = $('side').hidden = true;
  sound.play('fight');
  refresh();
}
/** In a battle the sides are told by who came, not by who is who on the map: the one who came is 0. */
const fightSide = (): Side => { const f = game!.g.fight!; return f.a.hero && game!.hero(f.a.hero)!.side === human() ? 0 : 1; };
function hear(e: Event): void {
  if (e.k === 'hit') sound.play(e.how === 'boom' || e.how === 'key' ? 'boom' : e.how === 'shot' || e.how === 'tower' ? 'shot' : e.luck || e.dead > 9 ? 'smash' : 'hit');
  else if (e.k === 'cast') sound.play('key'); else if (e.k === 'heal') sound.play('heal'); else if (e.k === 'go') sound.play('step'); else if (e.k === 'wall') sound.play('boom'); else if (e.k === 'round') drawBar();
}
const MARKS: Record<string, string> = { stuck: '走不动|Stuck|Bloqué|Klebt fest|Preso', slow: '变慢|Slowed|Ralenti|Langsam|Lento', hang: '未响应|Not responding|Ne répond pas|Reagiert nicht|Sem resposta', lock: '锁住了|Locked|Verrouillé|Gesperrt|Bloqueado', zoom: '更疼|Stronger|Plus fort|Stärker|Mais forte', shrink: '变弱|Weaker|Plus faible|Schwächer|Mais fraco', save: '更耐打|Tougher|Plus solide|Zäher|Resistente', find: '被看穿|Exposed|Repéré|Entdeckt|Exposto', mood: '再来一次|Again!|Encore !|Noch mal!|De novo!', last: '还剩一个|One is left|Il en reste un|Einer bleibt|Resta um' };
const wordOf = (e: Event) => say(MARKS[e.k === 'fx' ? e.fx : e.k === 'miss' ? e.why : e.k] ?? '');
/** What a tap on this cell would do now. */
function plan(c: number): { act: Act; tip: Child[]; from: number; aim: number; area: number[] } | null {
  if (!mineNow() || c < 0) return null;
  const b = B(), x = b.now, t = b.at(c), no = { from: -1, aim: -1, area: [] as number[] };
  if (casting) {
    const k = KEYS[casting], f = b.force(casting, x.side);
    if (k.on === 'cell') return { ...no, act: { do: 'cast', key: casting, to: c }, area: [c, ...near(c)], tip: [el('b', '', say(KEYN[casting][0])), el('small', '', say(KEYN[casting][1], f))] };
    if (k.on === 'jump' && lifted >= 0) { if (b.shut(c)) return null; return { ...no, act: { do: 'cast', key: casting, t: lifted, to: c }, from: c, tip: [el('b', '', say(KEYN[casting][0]))] }; }
    // The fallen lie where they fell.
    const own = casting === 'undo' ? t ?? b.s.stacks.find((o) => o.n <= 0 && o.at === c && b.aim(casting!, o)) : t;
    if (!own || !b.aim(casting, own)) return null;
    const dead = casting === 'quit' ? el('div', '', say(T.kills, b.falls(own, f))) : null;
    return { ...no, act: { do: 'cast', key: casting, t: own.id }, aim: c, tip: [el('b', '', say(KEYN[casting][0])), dead, el('small', '', say(KEYN[casting][1], f))] };
  }
  if (t && t.side !== x.side) {
    const shoot = b.canShoot(x), reach = b.reach(x), spots = shoot ? [] : b.spots(x, t, reach);
    if (!shoot && !spots.length) return null;
    const at = shoot ? -1 : spots.includes(from) ? from : spots[0], g = b.guess(x, t, shoot, shoot ? 0 : reach.get(at)!), two = ([a, z]: [number, number]) => (a === z ? `${a}` : `${a}–${z}`);
    return { act: shoot ? { do: 'shoot', t: t.id } : { do: 'hit', t: t.id, from: at }, from: at === x.at ? -1 : at, aim: c, area: [], tip: [el('div', '', el('b', '', g.dead[1] ? say(T.kills, two(g.dead)) : say(T.hurts, two(g.dmg)))), shoot ? null : el('small', g.back && g.back[1] ? 'bad' : '', g.back ? say(T.back, two(g.back)) : say(T.noBack))] };
  }
  if (!t && b.reach(x).has(c)) return { ...no, act: { do: 'go', to: c }, from: c, tip: [] };
  return null;
}
function unitTip(x: Stack): Child[] {
  if (x.kind === 'hero') return [el('b', '', `${say(HERO[x.hero!])} · ${say(T.level, x.level!)}`), el('small', '', `${say(T.health)} ${x.hp}/${x.max}`)];
  const u = UNITS[x.kind as UnitId], round = (n: number) => Math.round(n * 10) / 10;
  return [el('b', '', unitName(x.kind as UnitId, x.up)), el('small', '', `${say(STAT.atk)} ${x.atk + x.grown} · ${say(STAT.def)} ${x.def + x.grown} · ${say(T.damage)} ${round(x.lo)}–${round(x.hi)}`), el('small', '', `${say(T.health)} ${x.hp}/${x.max} · ${say(T.speed)} ${B().speed(x)}${x.shots ? ` · ${say(T.shots, x.shots)}` : ''}${x.flies ? ` · ${say(T.flies)}` : ''}`), u.trait ? el('small', '', say(TRAIT[u.trait])) : null];
}
function tellSpot(): void {
  const tip = $('tip'), p = plan(spot), x = spot >= 0 ? B().at(spot) : undefined;
  const kids: Child[] = p ? [...p.tip] : [];
  if (p && armed === spot && hands === 'touch' && !pad.active) kids.push(el('small', '', say(T.again)));
  if (x && !casting && (!p || hands !== 'touch' || armed !== spot)) kids.push(...unitTip(x));
  if (!p && x && x.side !== fightSide() && mineNow() && !casting) kids.push(el('small', 'bad', say(T.far)));
  if (!kids.filter((k) => k).length) { tip.hidden = true; return; }
  fill(tip, ...kids);
  put(tip, arena!.pos(spot), arena!.s * 1.35);
}
/** A cell was tapped, or Enter pressed on it; a mouse needs no second time. */
function onCell(c: number, sure: boolean): void {
  if (c < 0) return;
  if (!mineNow()) { spot = c; armed = -1; tellSpot(); return; }
  // With a foe in sight, a cell beside it says from where to hit.
  if (!sure && armed >= 0 && c !== armed && !B().at(c)) { const t = B().at(armed); if (t && t.side !== B().now.side && !casting && B().spots(B().now, t).includes(c)) { from = c; spot = armed; tellSpot(); return; } }
  spot = c;
  if (casting === 'cut' && lifted < 0) { const t = B().at(c); if (t && B().aim('cut', t)) { lifted = t.id; armed = -1; sound.play('pick'); saysNow(); } else sound.play('no'); return; }
  const p = plan(c);
  if (!p) { armed = -1; sound.play('no'); tellSpot(); return; }
  if (!sure && armed !== c) { armed = c; if (p.act.do === 'hit' && from !== p.act.from) from = p.act.from; sound.play('pick'); tellSpot(); return; }
  fight(p.act);
}
function fight(a: Act): void {
  if (!mineNow() || !does({ a })) { sound.play('no'); return; }
  casting = null; lifted = -1; armed = from = -1; $('tip').hidden = true;
  arena!.take(); save(); drawFight();
}
function cast(k: KeyId): void {
  if (!mineNow() || !B().canCast(k)) { sound.play('no'); return; }
  if (casting === k) { casting = null; lifted = -1; } else if (KEYS[k].on === 'none') { fight({ do: 'cast', key: k }); return; } else { casting = k; lifted = -1; armed = -1; sound.play('pick'); if (inPanel) inPanel = false; snap(1); }
  drawFight(); $('tip').hidden = true; if (pad.active || hands === 'keys') tellSpot();
}
/** The next one that can be meant. */
function snap(by: number): void {
  if (!mineNow()) return;
  const b = B(), l = b.s.stacks.filter((t) => (casting && casting !== 'cut' && KEYS[casting].on !== 'cell' ? b.aim(casting, t) : t.n > 0 && (casting === 'cut' ? b.aim('cut', t) : t.side !== b.now.side))).map((t) => t.at);
  if (!l.length) return;
  const can = l.filter((c) => casting || plan(c)), all = (can.length ? can : l).sort((p, q) => p - q), i = all.indexOf(spot);
  spot = all[i < 0 ? 0 : (i + by + all.length) % all.length]; from = -1; armed = -1; tellSpot();
}
function turnSide(): void { const b = B(), t = b.at(spot); if (!mineNow() || !t || t.side === b.now.side || b.canShoot(b.now)) return; const l = b.spots(b.now, t); if (l.length) { from = l[(l.indexOf(from < 0 ? l[0] : from) + 1) % l.length]; tellSpot(); } }
function saysNow(): void {
  const s = $('says'), b = B(), x = b.s.over < 0 ? b.now : null, l = b.s.lead[fightSide()];
  let t = '';
  if (casting) t = `${say(KEYN[casting][0])}: ${say(casting === 'cut' && lifted >= 0 ? T.pickCell : KEYS[casting].on === 'cell' ? T.pickCell : KEYS[casting].on === 'foe' ? T.pickFoe : T.pickOwn)}`;
  else if (x) t = say(x.kind === 'hero' && x.side === fightSide() ? T.heroTurn : T.unitTurn, x.kind === 'hero' ? say(HERO[x.hero!]) : unitName(x.kind as UnitId, x.up));
  const keys = pad.active ? io.named(say(T.fightPad).replace('{yes}', `{${pad.yes}}`)) : hands === 'touch' ? (days < 5 ? say(T.fightTouch) : '') : byKey(T.fightKeys);
  fill(s, el('b', '', t), innerWidth > 1000 ? el('span', 'how', keys) : !casting && hands === 'touch' && days < 5 ? el('span', 'how', keys) : null, l ? el('span', 'num', `${say(STAT.mem)} ${l.mem}/${l.full}`) : null);
}
function drawFight(): void {
  wasBusy = !!arena?.busy;
  if (!arena) return;
  const b = B(), me = fightSide(), x = b.s.over < 0 ? b.now : null, l = b.s.lead[me], turn = mineNow();
  saysNow();
  fill($('order'), ...b.order().slice(0, 10).map((o, i) => { const e = el('div', `slot${o.side === me ? '' : ' foe'}${o.up ? ' up' : ''}${i ? '' : ' on'}`, o.kind === 'hero' ? face(o.hero!) : unitIcon(o.kind as UnitId), el('b', '', o.kind === 'hero' ? say(T.hero) : num(o.n))); return e; }));
  const on = turn && x?.kind === 'hero';
  $('fight').classList.toggle('keys', on);
  fill($('caps'), ...(l ? [...l.keys].sort((p, q) => KEY_IDS.indexOf(p) - KEY_IDS.indexOf(q)).map((k) => { const c = button(`cap${casting === k ? ' on' : ''}`, `cap-${k}`, () => cast(k), el('kbd', '', CAPS[k]), el('span', '', say(KEYN[k][0])), el('i', '', String(KEYS[k].cost))); c.disabled = !on || l.mem < KEYS[k].cost; c.title = say(KEYN[k][1], b.force(k, me)); return c; }) : []));
  const w = button('quiet', 'wait', () => fight({ do: 'wait' }), say(T.wait)), d = button('quiet', 'guard', () => fight({ do: 'guard' }), say(T.guard));
  w.disabled = !turn || !!x?.waited; d.disabled = !turn;
  fill($('acts'), w, d);
  drawBar();
  place();
}
function endFight(): void {
  const g = game!, f = g.g.fight!, b = B(), me = fightSide(), won = b.s.over === me, foe = (1 - me) as Side, mine = me ? f.b : f.a, theirs = me ? f.a : f.b;
  const lost = (s: Side): Army => { const left = b.left(s, f.was[s]); return f.was[s].map((t, i) => (t ? (t.n - (left[i]?.n ?? 0) > 0 ? { ...t, n: t.n - (left[i]?.n ?? 0) } : null) : null)); };
  const row = (name: string, a: Army, cls: string) => el('div', 'loss', el('b', '', name), ...(a.some((t) => t) ? a.filter((t) => t).map((t) => slot(t, cls)) : [el('span', '', say(T.noLoss))]));
  const kids: Child[] = [el('h2', '', say(won ? T.wonFight : b.s.fled && b.s.over !== me ? T.fled : T.lostFight)), row(say(T.lostTroops), lost(me), ''), row(say(T.foeLost), lost(foe), 'foe'), !won && mine.hero ? el('p', '', say(T.heroDown, say(HERO[mine.hero]), b.s.fled ? 2 : 5)) : null, first(button('go', 'ok', () => { $('ask').hidden = true; const before = g.g.world.nodes; leaveFight(); if (!waits()) { does({ do: 'settle' }); collect(before); } if (theirs.hero || mine.hero) delete goals[mine.hero ?? 'badger']; save(); refresh(); }, say(T.ok)))];
  fill($('ask'), ...kids); show('ask');
  sound.play(won ? 'won' : 'lost');
}
function leaveFight(): void { arena = null; casting = null; spot = armed = from = -1; auto = false; inPanel = false; $('fight').hidden = true; $('tip').hidden = true; document.body.classList.remove('fighting'); }

// ---- pages over the board ---------------------------------------------------------------------------------------
function show(id: 'ask' | 'sheet' | 'paused' | 'done' | 'title'): void { const e = $(id); e.hidden = false; $('tip').hidden = true; if (id !== 'sheet') e.scrollTop = 0; if (pad.active || hands === 'keys') (e.querySelector<HTMLElement>('[data-first]') ?? (pad.active ? e.querySelector<HTMLElement>('button') : null))?.focus({ preventScroll: true }); }
function drawAsk(): void {
  const a = game!.g.ask[0], pick = (n: number) => { $('ask').hidden = true; sound.play('gift'); order({ do: 'choose', n }); refresh(); };
  if (a.k === 'zip') fill($('ask'), el('h2', '', say(T.zip)), el('p', '', say(T.zipLead)), el('div', 'cards', first(button('card wide', 'a0', () => pick(0), el('b', '', say(T.zipBytes, a.n)))), button('card wide', 'a1', () => pick(1), el('b', '', say(T.zipXp, Math.round(a.n * 0.6))))));
  else { const h = game!.hero(a.hero)!; fill($('ask'), face(a.hero), el('h2', '', say(T.levelUp, say(HERO[a.hero]), a.level)), el('p', '', `${say(STAT[a.stat])} +1${a.of.length ? ` · ${say(T.learn)}` : ''}`), a.of.length ? el('div', 'cards', ...a.of.map((s, i) => { const l = (h.skills[s] ?? 0) + 1, b = button('card', `a${i}`, () => pick(i), el('b', '', `${say(SKILLN[s][0])} ${l}`), el('span', '', say(SKILLN[s][1], SKILL[s][l - 1]))); return i ? b : first(b); })) : first(button('go', 'a0', () => pick(0), say(T.ok)))); }
  show('ask');
}
const extDoes = (e: ExtId) => { const x = EXTS[e]; return (Object.keys(x) as (keyof typeof x)[]).filter((k) => k !== 'rank').map((k) => `${say(STAT[k as Stat] ?? EXTRA[k as 'luck'])} +${k === 'steps' ? x.steps : x[k]}`).join(' · '); };
function openTown(): void { if (!myTurn() || !own()) return; screen = 'town'; held = null; amounts = {}; $('tip').hidden = true; drawScreen(); show('sheet'); sound.play('pick'); }
function openHero(): void { if (!myTurn() || !hero()) return; screen = 'hero'; held = null; friend = null; $('tip').hidden = true; drawScreen(); show('sheet'); sound.play('pick'); }
function camp(): void { screen = 'hero'; held = null; friend = null; amounts = {}; drawScreen(); show('sheet'); }
function shut(): void { $('sheet').hidden = true; screen = null; held = null; aim(); refresh(); }
const TABS = ['build', 'recruit', 'troops', 'heroes', 'trade'] as const;
function drawScreen(): void { if (screen === 'town') { if (own()) drawTown(); else shut(); } else drawHeroPage(); }
function price(c: Cost, times = 1): HTMLElement { const r = game!.g.players[human()].res; return el('span', 'cost', ...RES.filter((k) => c[k]).map((k) => el('em', r[k] < c[k]! * times ? 'no' : '', `${num(c[k]! * times)} ${say(RESN[k])}`))); }
let cityKey = '';
function head(name: string): HTMLElement { return el('header', '', el('h2', '', name), el('div', 'res', ...resRow(false)), button('', 'shut', shut, say(T.close))); }
function drawTown(): void {
  const g = game!, t = own(), body = el('div', ''), sheet = $('sheet'), at = sheet.querySelector('#body')?.scrollTop ?? 0, key = `${t.kind}${t.built}${innerWidth}`;
  body.id = 'body';
  let city = sheet.querySelector<HTMLCanvasElement>('#city');
  if (!city || key !== cityKey) { cityKey = key; const h = Math.max(46, Math.round(Math.min(innerHeight * (innerHeight > innerWidth ? 0.21 : 0.34), 300) / 3)); city = cityPic(Math.min(430, Math.round(innerWidth / 3)), h, t.kind, t.built, TOWNS[t.kind], ME); city.id = 'city'; }
  const tabs = el('nav', '', ...TABS.map((k) => { const b = button(k === tab ? 'on' : '', `tab-${k}`, () => { tab = k; held = null; drawTown(); $('body').scrollTop = 0; sound.play('pick'); }, say(T[k])); return k === tab ? first(b) : b; }));
  tabs.id = 'tabs';
  if (tab === 'build') buildTab(body); else if (tab === 'recruit') recruitTab(body); else if (tab === 'troops') troopsTab(body); else if (tab === 'heroes') heroesTab(body); else tradeTab(body);
  fill(sheet, head(say(TOWN[t.kind])), city, el('div', '', tabs), body);
  body.scrollTop = at;
  void g;
}
const denUnit = (id: string): UnitId | null => { const m = /^d(\d)([ab])$/.exec(id); return m ? TOWNS[own().kind][+m[1] - 1][m[2] === 'a' ? 0 : 1] : null; };
const buildName = (id: BuildId): string => { const u = denUnit(id); return u ? say(T.house, unitName(u)) : say(BUILD[id][0]); };
function buildTab(body: HTMLElement): void {
  const g = game!, t = own();
  body.append(el('h3', '', say(t.done ? T.builtToday : T.buildLead)));
  const rank = { null: 0, done: 1, res: 1, after: 2, shut: 3, built: 4 };
  const list = BUILD_IDS.map((id) => ({ id, bar: g.bar(t, id) })).sort((a, b) => rank[String(a.bar) as 'null'] - rank[String(b.bar) as 'null']);
  body.append(el('div', 'grid', ...list.map(({ id, bar }) => {
    const u = denUnit(id), b = BUILDS[id], up = /^u(\d)$/.exec(id), icon = u ? unitIcon(u, 54, 50) : up ? unitIcon(TOWNS[t.kind][+up[1] - 1][t.built.includes(`d${up[1]}b` as BuildId) && !t.built.includes(`d${up[1]}a` as BuildId) ? 1 : 0], 54, 50) : houseIcon(id);
    const does = u ? `${say(T.tier, UNITS[u].tier)} · ${UNITS[u].trait ? say(TRAIT[UNITS[u].trait!]) : say(UNITS[u].flies ? T.flies : T.shoots)}` : up ? say(T.better) : say(BUILD[id][1]);
    if (bar === 'built') return el('div', 'build done', icon, el('b', '', buildName(id)), el('span', '', say(T.built)));
    const wait = b.after.filter((a) => !a.split('|').some((x) => t.built.includes(x as BuildId))), why = bar === 'after' ? say(T.after, wait.map((a) => a.split('|').map((x) => buildName(x as BuildId)).join(say(T.or))).join(' · ')) : bar === 'shut' ? say(T.shut) : '';
    const e = button(`build${bar ? ' off' : ''}`, `build-${id}`, () => { if (order({ do: 'build', what: id })) { sound.play('build'); drawTown(); refresh(); } else sound.play('no'); }, icon, el('b', '', buildName(id)), el('span', '', does), why ? el('span', '', why) : b.not && u ? el('span', '', say(T.either, unitName(denUnit(b.not)!))) : null, bar === 'shut' ? null : price(b.cost));
    e.disabled = !!bar;
    return e;
  })));
}
function houseIcon(id: BuildId): HTMLElement { const c = el('canvas', 'px'), look: Partial<Record<BuildId, [string, string]>> = { home2: ['#2f7bff', '1'], home3: ['#2f7bff', '2'], wall: ['#2a8f6a', '#'], tavern: ['#2a8f6a', '…'], keys1: ['#9b5cf0', 'F'], keys2: ['#9b5cf0', '⌘'], market: ['#c9a227', '%'], post: ['#e0457b', '➜'] }, [bar, s] = look[id]!; c.width = 27; c.height = 25; const x = c.getContext('2d')!; x.fillStyle = '#12241f'; x.fillRect(2, 1, 23, 23); x.fillStyle = '#fffaf0'; x.fillRect(3, 2, 21, 21); x.fillStyle = bar; x.fillRect(3, 2, 21, 5); x.fillStyle = '#ff6b6b'; x.fillRect(21, 3, 2, 2); x.fillStyle = bar; x.font = '900 14px sans-serif'; x.textAlign = 'center'; x.fillText(s, 13.5, 20); return c; }
/** One kind that waits to be hired. */
function hireRow(u: UnitId, up: boolean, stock: number, note: string, k: string, targets: { name: string; army: Army; go: (n: number) => boolean }[]): HTMLElement {
  const g = game!, c = g.unitCost(u, up), s = statsOf(u, up), r = g.g.players[human()].res, most = Math.min(stock, ...RES.filter((q) => c[q]).map((q) => Math.floor(r[q] / c[q]!))), n = Math.min(amounts[k] ?? most, most), set = (v: number) => { amounts[k] = Math.max(0, Math.min(most, v)); sound.play('pick'); drawScreen(); };
  const round = (v: number) => Math.round(v * 10) / 10;
  return el('div', 'hire', unitIcon(u, 64, 54), el('div', '', el('b', '', unitName(u, up)), el('small', '', `${note} · ${say(STAT.atk)} ${s.atk} ${say(STAT.def)} ${s.def} · ${say(T.damage)} ${round(s.lo)}–${round(s.hi)} · ${say(T.health)} ${s.hp} · ${say(T.speed)} ${s.speed}`), el('small', '', UNITS[u].trait ? say(TRAIT[UNITS[u].trait!]) : UNITS[u].flies ? say(T.flies) : UNITS[u].shots ? say(T.shoots) : ''), price(c, Math.max(1, n))),
    el('div', 'many', ...[-10, -1].map((d) => { const b = button('', `${k}${d}`, () => set(n + d), String(d).replace('-', '−')); b.disabled = n <= 0; return b; }), el('output', '', String(n)), ...[1, 10].map((d) => { const b = button('', `${k}+${d}`, () => set(n + d), `+${d}`); b.disabled = n >= most; return b; }),
      ...targets.map((x, i) => { const room = fits(x.army, u, up) >= 0, b = button('go', `${k}go${i}`, () => { if (x.go(n)) { sound.play('gift'); delete amounts[k]; } else sound.play('no'); refresh(); }, room ? x.name : say(T.full)); b.disabled = !n || !room; return b; })));
}
function recruitTab(body: HTMLElement): void {
  const g = game!, t = own(), h = g.guest(t), rows: HTMLElement[] = [];
  for (let i = 7; i >= 0; i--) {
    if (!t.built.includes(`d${(i >> 1) + 1}${i & 1 ? 'b' : 'a'}` as BuildId)) continue;
    const u = TOWNS[t.kind][i >> 1][i & 1];
    rows.push(hireRow(u, g.isUp(t, i), t.stock[i], `${say(T.waiting, t.stock[i])} · ${say(T.weekly, g.growth(t, i))}`, `buy${i}`, [...(h ? [{ name: say(T.toHero, say(HERO[h.id])), army: h.army, go: (n: number) => order({ do: 'buy', slot: i, n, to: 'hero' }) }] : []), { name: say(T.toTown), army: t.guard, go: (n: number) => order({ do: 'buy', slot: i, n, to: 'guard' }) }]));
  }
  body.append(...(rows.length ? rows : [el('p', 'note', say(T.none))]));
}
/** An army whose troops can be picked up and put down. */
function armyBox(name: Child, id: HeroId | null, army: Army, k: string, extra: Child[] = []): HTMLElement {
  const g = game!, t = own(), h = id ? g.hero(id)! : null, mineHeld = held && held.hero === id ? army[held.slot] : null, x = mineHeld;
  const place = (i: number) => { const to = { hero: id, slot: i }; if (held && !(held.hero === id && held.slot === i)) { const f = held; held = null; sound.play(order({ do: 'move', from: f, to }) ? 'pick' : 'no'); } else if (held) held = null; else if (army[i]) { held = to; sound.play('pick'); } drawScreen(); drawSide(); };
  const atTown = t && (!h || h.at === t.at), can = x && !x.up && atTown && TOWNS[t.kind].flat().includes(x.unit) && t.built.includes(`u${UNITS[x.unit].tier}` as BuildId), hole = army.findIndex((y) => !y);
  const acts: Child[] = x ? [el('b', '', `${unitName(x.unit, x.up)} ${x.n}`), can ? button('go', `${k}better`, () => { const s = held!; held = null; sound.play(order({ do: 'better', hero: s.hero, slot: s.slot }) ? 'gift' : 'no'); drawScreen(); refresh(); }, say(T.upgrade, `${num(Math.round(UNITS[x.unit].cost * 0.3) * x.n)} ${say(RESN.bytes)}`)) : null, x.n > 1 && hole >= 0 ? button('quiet', `${k}half`, () => { const s = held!; held = null; order({ do: 'move', from: s, to: { hero: id, slot: hole }, half: true }); drawScreen(); drawSide(); }, say(T.split)) : null, count(army) > x.n || !h ? button('quiet', `${k}drop`, () => { const s = held!; held = null; order({ do: 'drop', at: s }); sound.play('no'); drawScreen(); drawSide(); }, say(T.drop)) : null] : held ? [say(T.moveHint)] : [];
  return el('div', 'set', el('div', 'top', h ? face(h.id) : null, name, ...extra), el('div', 'slots', ...army.map((y, i) => slot(y, held?.hero === id && held.slot === i ? 'on' : held && !y ? 'may' : '', () => place(i), `${k}${i}`))), el('div', 'do', ...(acts.length ? acts : [say(T.moveHint)])));
}
function troopsTab(body: HTMLElement): void {
  const g = game!, t = own(), h = g.guest(t), all = h && count(t.guard) ? button('go', 'takeall', () => { t.guard.forEach((x, i) => { if (x) { const s = fits(h.army, x.unit, x.up); if (s >= 0) order({ do: 'move', from: { hero: null, slot: i }, to: { hero: h.id, slot: s } }); } }); held = null; sound.play('gift'); drawScreen(); drawSide(); }, say(T.takeAll)) : null;
  body.append(armyBox(say(T.garrison), null, t.guard, 'g', [all]), ...(h ? [armyBox(say(HERO[h.id]), h.id, h.army, 'h')] : []));
}
function heroesTab(body: HTMLElement): void {
  const g = game!, t = own(), me = human(), list = g.g.heroes.filter((h) => h.side === me), tav = t.built.includes('tavern'), post = t.built.includes('post');
  const mine = list.map((h) => { const away = !h.rest && h.at !== t.at, d = away ? g.cartDays(t, h) : 0; return el('div', 'set', el('div', 'top', face(h.id), el('div', '', `${say(HERO[h.id])} · ${say(T.level, h.level)}`, el('small', '', h.rest ? ` ${say(T.resting, h.rest)}` : ''))), away ? el('div', 'do', post ? (() => { const b = button('quiet', `send-${h.id}`, () => { if (order({ do: 'send', to: h.id })) sound.play('mine'); else sound.play('no'); drawScreen(); }, say(T.send, d)); b.disabled = !count(t.guard); return b; })() : el('span', '', say(T.sendNo)), ...g.g.carts.filter((c) => c.to === h.id && c.side === me).map((c) => el('span', '', say(T.onWay, count(c.army))))) : null); });
  body.append(el('div', 'two', ...mine));
  const full = list.length >= MOST_HEROES, gate = !!g.heroAt(t.at);
  body.append(el('h3', '', !tav ? say(T.hireNo) : full ? say(T.most) : gate ? say(T.gate) : say(T.pickHero)));
  body.append(el('div', 'two', ...g.hirable(me).map((id) => { const b = button('go', `hire-${id}`, () => { if (order({ do: 'hire', id })) { sound.play('gift'); sel = id; } else sound.play('no'); refresh(); }, say(T.hire)); b.disabled = !tav || full || gate || g.g.players[me].res.bytes < HERO_COST; const k = HEROES[id]; return el('div', 'set', el('div', 'top', face(id), el('div', '', say(HERO[id]), el('div', '', el('small', '', `${say(SKILLN[k.skill][0])} · ${k.keys.map((q) => say(KEYN[q][0])).join(' · ')}`)))), el('div', 'do', b)); })));
}
function tradeTab(body: HTMLElement): void {
  const g = game!, t = own(), p = g.g.players[human()].res, on = t.built.includes('market');
  if (!on) body.append(el('p', 'note', say(T.marketNo)));
  body.append(el('div', 'grid', ...(['code', 'pixel', 'key'] as const).map((r) => { const [b, s] = TRADE[r], does = (o: Order) => { sound.play(order(o) ? 'take' : 'no'); refresh(); }, x = button('go', `buy-${r}`, () => does({ do: 'trade', buy: r, n: 1 }), `${say(T.buy)} · ${b} ${say(RESN.bytes)}`), y = button('quiet', `sell-${r}`, () => does({ do: 'trade', sell: r, n: 1 }), `${say(T.sell)} · ${s} ${say(RESN.bytes)}`); x.disabled = !on || p.bytes < b; y.disabled = !on || p[r] < 1; return el('div', 'set', el('div', 'top', resIcon(r), `${say(RESN[r])} ${p[r]}`), el('div', 'do', x, y)); })));
}
function drawHeroPage(): void {
  const g = game!, h = hero();
  if (!h || h.rest) return shut();
  const body = el('div', ''), sheet = $('sheet'), at = sheet.querySelector('#body')?.scrollTop ?? 0, n = g.nodeAt(h.at), t = own();
  body.id = 'body';
  if (n?.k === 'camp' && n.side === h.side) body.append(hireRow(n.unit, false, n.stock, say(T.waiting, n.stock), 'camp', [{ name: say(T.toHero, say(HERO[h.id])), army: h.army, go: (m) => order({ do: 'camp', hero: h.id, n: m }) }]));
  const beside = g.mine(h.side).filter((o) => o !== h && apart(o.at, h.at) <= 1), other = beside.find((o) => o.id === friend) ?? beside[0];
  body.append(armyBox(el('div', '', `${say(HERO[h.id])} · ${say(T.level, h.level)}`), h.id, h.army, 'h'));
  if (other) body.append(armyBox(say(T.swap, say(HERO[other.id])), other.id, other.army, 'o')); else if (t && h.at === t.at) body.append(armyBox(say(T.garrison), null, t.guard, 'g'));
  const pill = (...k: Child[]) => el('div', 'pill', ...k);
  body.append(el('div', 'two',
    el('div', 'col', el('div', 'pills', ...(['atk', 'def', 'pow', 'mem'] as Stat[]).map((s) => pill(say(STAT[s]), String(s === 'mem' ? `${h.mem}/${g.full(h)}` : g.sum(h, s))))), el('p', 'note', say(T.xp, h.xp, need(h.level + 1))), el('h3', '', say(T.skills)), el('div', 'pills', ...(Object.keys(h.skills) as SkillId[]).map((s) => pill(`${say(SKILLN[s][0])} ${h.skills[s]}`, el('small', '', say(SKILLN[s][1], SKILL[s][h.skills[s]! - 1]))))), el('h3', '', say(T.exts)), el('div', 'pills', ...(h.exts.length ? h.exts.map((e) => pill(copyOf(tight(extPic())), say(EXTN[e]), el('small', '', extDoes(e)))) : [el('p', 'note', say(T.noExt))]))),
    el('div', 'col', el('h3', '', say(T.hotkeys)), el('div', 'pills', ...h.keys.map((k) => pill(el('kbd', '', CAPS[k]), say(KEYN[k][0]), el('small', '', say(KEYN[k][1], keyForce(h, k)))))))));
  fill(sheet, head(`${say(HERO[h.id])} · ${say(T.level, h.level)}`), el('div'), body);
  body.scrollTop = at;
}
function keyForce(h: Hero, k: KeyId): number { const f = FORCES(k, game!.sum(h, 'pow')), s = h.skills[KEYS[k].kind]; return Math.round(f * (1 + (s ? SKILL[KEYS[k].kind][s - 1] : 0) / 100)); }

// ---- title, pause, end ------------------------------------------------------------------------------------------
let hard = 1, sure = false;
/** The way to the mods, and with one what it is. */
let modgo: HTMLElement | null = null;
const told = mod ? el('p') : null;
if (told) told.id = 'told';
/** The two that lead to the page of controls. The pages here are drawn anew each time, and these stay the same. */
let corner: HTMLElement | null = null, aside: HTMLElement | null = null;
function drawTitle(): void {
  const names = say(T.hards).split(','), notes = say(T.hardNote).split(',');
  const langs = el('div', 'seg', ...(page.dataset.hall ? [] : LANGS.map((l) => button(l === lang ? 'on' : '', `l-${l}`, () => { speak(l); words(); save(); drawTitle(); }, { zh: '中文', en: 'EN', fr: 'FR', de: 'DE', pt: 'PT' }[l]))));
  langs.id = 'langs'; langs.hidden = !!page.dataset.hall;
  const heroes = el('div', '', ...(Object.keys(HEROES) as HeroId[]).map((id) => { const b = button(`pick${id === picked ? ' on' : ''}`, `p-${id}`, () => { picked = id; save(); sound.play('pick'); drawTitle(); }, face(id), say(HERO[id]), el('small', '', say(TOWN[HEROES[id].side])), el('small', '', say(SKILLN[HEROES[id].skill][0]))); b.setAttribute('aria-pressed', String(id === picked)); return b; }));
  heroes.id = 'pick'; heroes.dataset.now = say(HERO[picked]);
  const note = el('span', '', notes[hard]); note.id = 'hardnote';
  const start = button(left ? 'quiet' : 'go', 'start', () => { if (left && !sure && !party) { sure = true; drawTitle(); return; } begin(); }, say(left && sure ? T.yes : T.start)), more = left ? button('go', 'resume', () => open(new Game(left!)), say(T.resume)) : null;
  first(more ?? start);
  start.id = 'start';
  fill($('title'), corner, langs, el('h1', '', say(T.title)), told, el('p', '', left && sure ? say(T.sure) : say(T.lead)), $('title').querySelector<HTMLElement>('[data-folds]'), heroes, el('div', 'row', el('div', 'seg', ...names.map((n, i) => button(i === hard ? 'on' : '', `hard-${i}`, () => { hard = i; sound.play('pick'); drawTitle(); }, n))), note), el('div', 'row', more, start, button('quiet', 'how', () => how(), say(T.how)), modgo, page.dataset.hall ? button('quiet', 'hall', () => { location.href = page.dataset.hall!; }, say(T.hall)) : null));
}
function how(): void { fill($('paused'), el('h2', '', say(T.how)), el('div', 'rules', ...RULES.map(([a, b]) => el('div', '', el('h3', '', say(a)), el('p', '', say(b)))), el('div', '', el('h3', '', say(T.title)), el('p', '', pad.active ? io.named(say(T.mapPad).replace('{yes}', `{${pad.yes}}`)) : hands === 'touch' ? say(T.mapTouch) : byKey(T.mapKeys)), el('p', '', pad.active ? io.named(say(T.fightPad).replace('{yes}', `{${pad.yes}}`)) : hands === 'touch' ? say(T.fightTouch) : byKey(T.fightKeys)))), first(button('go', 'close', () => { if (game) pause(); else $('paused').hidden = true; }, say(T.close)))); show('paused'); }
function pause(): void {
  if (!game || game.g.over >= 0) return;
  const tune = button('quiet', 'settings', () => tuned.open(), SETTING_WORDS[lang].title);
  tune.dataset.settingsOpen = '';
  fill($('paused'), el('h2', '', say(T.pause)), el('div', 'list', first(button('go', 'goon', goOn, say(T.goOn))), button('quiet', 'how', how, say(T.how)), aside, tune, button('quiet', 'home', home, say(T.home)), page.dataset.hall ? button('quiet', 'hall', () => { save(); location.href = page.dataset.hall!; }, say(T.hall)) : null, button('quiet', 'giveup', () => { if (!sure) { sure = true; pause(); return; } left = null; game!.g.over = (1 - human()) as Side; game!.g.won = game!.g.day; sure = false; $('paused').hidden = true; leaveFight(); news = []; finish(false, true); }, say(sure ? T.yes : T.giveUp).replace(say(T.yes), `${say(T.giveUp)} ?`))));
  guide.show(); show('paused');
}
function goOn(): void { $('paused').hidden = true; sure = false; }
/** `early`: given up, which is no round for the scoreboard. */
function finish(won: boolean, early = false): void {
  if (moves) { party!.done(); moves = null; } else left = null;
  save();
  $('sheet').hidden = $('ask').hidden = true; screen = null; $('side').hidden = $('army').hidden = true;
  const g = game!.g;
  fill($('done'), face(g.heroes.find((h) => h.side === g.human)?.id ?? 'badger'), el('h2', '', say(won ? T.won : T.lost)), el('p', '', say(won ? T.wonLead : T.lostLead, g.won || g.day)), el('div', 'row', first(button('go', 'anew', home, say(T.anew))), page.dataset.hall ? button('quiet', 'hall', () => { location.href = page.dataset.hall!; }, say(T.hall)) : null));
  if (!early) scored({ g: 'patch', r: won ? 'won' : 'lost', m: ['easy', 'normal', 'hard'][g.hard], h: g.heroes.find((h) => h.side === g.human)?.id });
  pay.prize(value.prize(g)); pay.show($('done').querySelector('p')!);
  show('done'); sound.play(won ? 'won' : 'lost');
}
function home(): void {
  if (moves) { party!.done(); moves = null; } else if (game && game.g.over < 0) left = JSON.parse(JSON.stringify(game.g)) as GameState;
  save();
  leaveFight(); game = null; view = null; news = []; screen = null; sure = false;
  for (const id of ['sheet', 'ask', 'paused', 'done', 'side', 'army', 'fight', 'tip', 'bar']) $(id).hidden = true;
  document.body.classList.remove('playing');
  back();
  drawTitle(); show('title');
}
function open(g: Game): void {
  pay.begin(EFFORTS[g.g.hard], value.made(g.g));
  game = g; view = new MapView(g); if (!moves) left = null; news = []; goals = {}; whereAt = {}; arena = null; mind = new Mind((1 - g.g.human) as Side); still = 0; sure = false; days = Math.max(days, 1);
  sound.wake();
  $('title').hidden = $('done').hidden = true; $('bar').hidden = false;
  document.body.classList.add('playing');
  sel = g.mine(g.g.human)[0]?.id ?? null;
  size();
  if (g.battle) startFight(); else { refresh(); if (g.g.turn === g.g.human) morning(); }
}
/** A game with a friend begins on both devices at once. */
function together(_: Deal<HeroId, Opts>): void {
  moves = party!.playMoves(online);
  moves.game.g.human = moves.mine as Side;
  open(moves.game);
}
function begin(): void { if (party) return party.ready(picked, { hard }); open(new Game(newGame(Math.floor(Math.random() * 1e9), { hero: picked, hard, human: 0 }))); }
/** Behind the title there is the land. */
let backdrop: MapView | null = null;
function back(): void { if (!backdrop) { const g = newGame(7, { hero: 'badger' }); g.players[0].seen.fill(1); backdrop = new MapView(new Game(g)); } }
function words(): void { page.lang = { zh: 'zh-CN', en: 'en', fr: 'fr', de: 'de', pt: 'pt-BR' }[lang]; document.title = say(T.title); $('pause').setAttribute('aria-label', say(T.pause)); }

// ---- fingers and the mouse -------------------------------------------------------------------------------------------
const fingers = new Map<number, { x: number; y: number }>();
let moved = 0, pinch = 0;
function use(h: 'touch' | 'keys'): void { if (hands === h) return; hands = h; if (game) { if (arena) drawFight(); else hint(); } }
const xy = (t: { clientX: number; clientY: number }) => ({ x: t.clientX, y: t.clientY });
function press(id: number, p: { x: number; y: number }): void { sound.wake(); if (!fingers.size) moved = 0; fingers.set(id, p); pinch = 0; }
function drag(id: number, p: { x: number; y: number }): void {
  const a = fingers.get(id);
  if (!a || !view) return;
  const dx = p.x - a.x, dy = p.y - a.y, was = moved;
  moved += hyp(dx, dy);
  fingers.set(id, p);
  if (arena || open$()) return;
  if (fingers.size > 1) { const [q, r] = [...fingers.values()], d = hyp(q.x - r.x, q.y - r.y); if (pinch) view.zoom(d / pinch, (q.x + r.x) / 2, (q.y + r.y) / 2); pinch = d; moved = 99; } else if (was > 9) { view.cam.x -= dx / view.s; view.cam.y -= dy / view.s; view.hold(); $('tip').hidden = true; }
}
function lift(id: number, p: { x: number; y: number }, finger: boolean): void {
  if (!fingers.delete(id) || moved > (finger ? 14 : 9)) return;
  if (!game || open$()) return;
  if (arena) onCell(arena.pick(p.x, p.y), !finger); else onTile(view!.tileAt(p.x, p.y));
}
// Inside a frame, iPhones only tell the body.
document.body.addEventListener('touchstart', (e) => { use('touch'); if (e.target === board) { e.preventDefault(); for (const t of Array.from(e.changedTouches)) press(t.identifier, xy(t)); } }, { passive: false });
document.body.addEventListener('touchmove', (e) => { if (e.target === board || (e.target as HTMLElement).id === 'mini') e.preventDefault(); for (const t of Array.from(e.changedTouches)) drag(t.identifier, xy(t)); }, { passive: false });
document.body.addEventListener('touchend', (e) => { if (e.target === board) { e.preventDefault(); for (const t of Array.from(e.changedTouches)) lift(t.identifier, xy(t), true); } }, { passive: false });
document.body.addEventListener('touchcancel', () => fingers.clear());
board.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.button) return; use('keys'); press(-1, xy(e)); });
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' || (!e.movementX && !e.movementY)) return;
  use('keys');
  if (fingers.has(-1)) { drag(-1, xy(e)); return; }
  if (e.target !== board || !game || open$()) return;
  if (arena) { if (!mineNow()) return; const c = arena.pick(e.clientX, e.clientY); if (c < 0) { spot = -1; $('tip').hidden = true; return; } const t = B().at(c); if (t && t.side !== B().now.side && !casting && !B().canShoot(B().now)) { const l = B().spots(B().now, t), far = (q: number) => { const p = arena!.pos(q); return hyp(p.x - e.clientX, p.y - e.clientY); }; from = l.sort((a, b) => far(a) - far(b))[0] ?? -1; } if (c !== spot || from >= 0) { spot = c; tellSpot(); } return; }
  const t = view!.tileAt(e.clientX, e.clientY);
  if (myTurn() && t !== cursor && t >= 0) { cursor = t; armed = -1; aim(true); }
});
addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') lift(-1, xy(e), false); });
board.addEventListener('wheel', (e) => { e.preventDefault(); if (view && !arena) { view.zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); $('tip').hidden = true; } }, { passive: false });
board.addEventListener('contextmenu', (e) => { e.preventDefault(); undoAim(); });
function undoAim(): void { casting = null; lifted = armed = -1; $('tip').hidden = true; if (arena) drawFight(); }
$('mini').addEventListener('click', (e) => { const r = $('mini').getBoundingClientRect(); view!.center(tile(Math.min(W - 1, Math.floor(((e.clientX - r.left) / r.width) * W)), Math.min(33, Math.floor(((e.clientY - r.top) / r.height) * 34)))); });
$('pause').onclick = () => { if ($('paused').hidden) pause(); else goOn(); };
$('b-town').onclick = openTown; $('b-end').onclick = endDay;
$('auto').onclick = () => { auto = !auto; undoAim(); };
$('flee').onclick = () => {
  if (auto) { if (does({ do: 'finish' })) arena!.rush(); return; }
  fill($('ask'), el('h2', '', say(T.flee)), el('p', '', say(T.fleeSure)), el('div', 'row', button('quiet', 'f1', () => { $('ask').hidden = true; if (does({ a: { do: 'flee' } })) arena!.take(); }, say(T.flee)), first(button('go', 'f2', () => { $('ask').hidden = true; }, say(T.no))))); show('ask');
};

// ---- keys --------------------------------------------------------------------------------------------------------------
/** Shift turns Tab round. A command does not hear of it. */
let shifted = false;
addEventListener('keydown', (e) => { shifted = e.shiftKey; }, true);
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function step(way: [number, number]): void {
  if (arena) { if (spot < 0) spot = B().s.over < 0 ? B().now.at : 45; else spot = arena.beside(spot, way); from = -1; armed = -1; tellSpot(); return; }
  if (cursor < 0) cursor = hero()?.at ?? own()?.at ?? 0;
  const x = Math.max(0, Math.min(W - 1, xOf(cursor) + way[0])), y = Math.max(0, Math.min(33, yOf(cursor) + way[1]));
  cursor = tile(x, y); armed = -1; view!.show(cursor); if (myTurn()) aim(true);
}
/** The things one can see, the nearest first, one after the other. */
let found: number[] = [];
function find(): void {
  const h = hero();
  if (!myTurn() || !h) return;
  const g = game!.g, seen = g.players[human()].seen, w = game!.ways(h), l = [...g.world.nodes.filter((n) => seen[n.at] && !('side' in n && n.side === human()) && !('for' in n && n.for.includes(h.id))).map((n) => n.at), ...g.towns.filter((t) => seen[t.at] && t.at !== h.at).map((t) => t.at), ...g.heroes.filter((o) => !o.rest && o !== h && seen[o.at]).map((o) => o.at)].filter((t) => w.far[t] < Infinity).sort((a, b) => w.far[a] - w.far[b]);
  let next = l.find((t) => !found.includes(t));
  if (next === undefined) { found = []; next = l[0]; }
  if (next === undefined) return;
  found.push(next); cursor = next; armed = -1; view!.show(next); aim(true); sound.play('pick');
}
addEventListener('keydown', (e) => {
  const way = ARROWS[e.code];
  if (e.ctrlKey || e.metaKey || e.altKey || io.front) return;
  if (way) {
    e.preventDefault(); use('keys');
    const root = party?.sheet ?? open$();
    if (root) { const all = Array.from(root.querySelectorAll<HTMLElement>('button')).filter((b) => !(b as HTMLButtonElement).disabled && b.offsetParent), now = document.activeElement as HTMLElement; const to = all.includes(now) ? ahead(all, now, way) : root.querySelector<HTMLElement>('[data-first]') ?? all[0]; to?.focus({ preventScroll: true }); to?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!to) $('body')?.scrollBy(0, way[1] * 60); } else if (game) { (document.activeElement as HTMLElement | null)?.blur?.(); step(way); }
  } else if (e.code === 'Tab' && game && !open$()) e.preventDefault();
});
onPress((e) => {
  sound.wake();
  if (['ShiftLeft', 'ShiftRight'].includes(e.code)) return;
  use('keys');
  if (!game || io.front) return;
  const root = open$();
  if (root) { if (screen === 'town' && root.id === 'sheet' && /^Digit[1-5]$/.test(e.code)) { tab = TABS[+e.code[5] - 1]; held = null; drawTown(); } return; }
  const on = document.activeElement !== document.body && (e.code === 'Enter' || e.code === 'Space') && (document.activeElement as HTMLElement).tagName === 'BUTTON';
  if (on) return;
  if (arena) {
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (n) { const c = $('caps').querySelectorAll('button')[+n[1] - 1]; if (c && !c.disabled) c.click(); return; }
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); onCell(spot, true); }
    return;
  }
  if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); onTile(cursor, true); }
});
function cancel(): void {
  if (party?.back()) return;
  if (!$('paused').hidden) { goOn(); if (!game) $('title').hidden = false; } else if (!$('ask').hidden) { const b = $('ask').querySelector<HTMLElement>('[data-k="f2"]'); b?.click(); } else if (!$('sheet').hidden) { if (held) { held = null; drawScreen(); } else shut(); } else if (casting) undoAim(); else if (inPanel) leavePanel(); else if (game) pause();
}

// ---- a gamepad -------------------------------------------------------------------------------------------------------------
/** Whether the buttons below a battle are being chosen from. */
let inPanel = false;
/** What a button does on the map and in a battle, while no page lies over them. */
const does2 = (map: (() => void) | null, battle: (() => void) | null, page?: (byPad: boolean) => boolean) => (byPad: boolean): void => {
  if (!byPad) { sound.wake(); use('keys'); }
  if (!game || io.front || page?.(byPad) || open$() || (byPad && inPanel && battle !== panel)) return;
  (arena ? battle : map)?.();
};
/** On the gamepad one button does one thing on the map and another in a battle. */
const both = (map: () => void, battle: () => void, page?: (byPad: boolean) => boolean) => (byPad: boolean): void => does2(map, byPad ? battle : null, page)(byPad);
const panel = (): void => { if (inPanel) leavePanel(); else { inPanel = true; ($('caps').querySelector<HTMLElement>('button:not(:disabled)') ?? $('acts').querySelector<HTMLElement>('button:not(:disabled)'))?.focus(); } };
/** Through the pages of a town. */
const leaf = (by: number) => (byPad: boolean): boolean => {
  if (!byPad || screen !== 'town' || open$()?.id !== 'sheet') return false;
  tab = TABS[(TABS.indexOf(tab as 'build') + by + TABS.length) % TABS.length]; held = null; drawTown(); document.querySelector<HTMLElement>('#tabs .on')?.focus();
  return true;
};
/** The key that has opened a page closes it. */
const shuts = (id: 'town' | 'hero') => (byPad: boolean): boolean => { if (byPad || screen !== id || open$()?.id !== 'sheet') return false; shut(); return true; };
const io = inputs({
  id: 'patch', lines: () => lines(), on: () => !!game && !open$(),
  change: (lost) => {
    document.body.classList.toggle('gamepad', pad.active);
    if (pad.active) sound.wake(); else inPanel = false;
    if (lost && game && $('paused').hidden) pause();
    if (game) { if (arena) drawFight(); else hint(); }
  },
  pause: (byPad) => {
    if (!byPad) { use('keys'); return cancel(); }
    if (game) { if ($('paused').hidden) pause(); else goOn(); }
  },
  runs: {
    prev: { pad: ['l1'], run: does2(() => nextHero(-1), () => snap(-1), leaf(-1)) },
    next: { keys: ['Tab'], pad: ['r1'], run: (byPad) => { const by = !byPad && shifted ? -1 : 1; does2(() => nextHero(by), () => snap(by), leaf(1))(byPad); } },
    town: { keys: ['KeyT'], pad: ['l2'], run: (byPad) => does2(openTown, byPad ? panel : null, shuts('town'))(byPad) },
    hero: { keys: ['KeyH'], pad: ['west'], run: both(openHero, () => fight({ do: 'guard' }), shuts('hero')) },
    find: { keys: ['KeyF'], pad: ['r2'], run: both(find, turnSide) },
    end: { keys: ['KeyE'], pad: ['north'], run: both(endDay, () => fight({ do: 'wait' })) },
    bigger: { keys: ['Equal'], run: does2(() => view!.zoom(1.2, innerWidth / 2, innerHeight / 2), null) },
    smaller: { keys: ['Minus'], run: does2(() => view!.zoom(1 / 1.2, innerWidth / 2, innerHeight / 2), null) },
    side: { keys: ['KeyR'], run: does2(null, turnSide) },
    wait: { keys: ['KeyW'], run: does2(null, () => fight({ do: 'wait' })) },
    guard: { keys: ['KeyG'], run: does2(null, () => fight({ do: 'guard' })) },
    auto: { keys: ['KeyQ'], pad: ['view'], run: does2(null, () => $('auto').click()) },
    mute: { keys: ['KeyM'], run: () => { tuned.muted = !tuned.muted; } },
    flee: { keys: ['KeyX'], pad: ['r3'], run: does2(null, () => { if (!($('flee') as HTMLButtonElement).disabled) $('flee').click(); }) },
  },
  round: () => !!game && !open$(),
  settings: tuned, party,
  stop: () => { if (!game || moves || open$()) return; pause(); return () => { if (!$('paused').hidden) goOn(); }; },
});
const { pad, guide } = io;
/** A line about the keys, with what the player has chosen. */
function byKey(words: string): string { return io.hinted(say(words).replace('Tab', '[Tab]')); }
/** The parts of the title that become buttons where there is no room. */
let folds: ReturnType<typeof fitted> | null = null;
const menu = new Menu(pad, () => io.front ?? open$() ?? (inPanel ? $('fight') : null), () => { if (!io.close() && !folds?.close()) cancel(); }), nudges = new Nudges(pad);
function leavePanel(): void { inPanel = false; (document.activeElement as HTMLElement | null)?.blur?.(); }
function command(dt: number): void {
  io.controls.read();
  if (!pad.active) return;
  if (io.front) return menu.read(dt);
  if (pad.pressed('menu') && game) return;
  if (party?.sheet ?? open$()) return menu.read(dt);
  if (!game) return;
  if (arena) {
    if (inPanel) { menu.read(dt); return; }
    const way = nudges.read(dt);
    if (way) step(way);
    else if (pad.pressed(pad.yes)) onCell(spot, true); else if (pad.pressed(pad.no)) undoAim();
    return;
  }
  if (pad.right.x || pad.right.y) { view!.cam.x += (pad.right.x * 700 * dt) / view!.s; view!.cam.y += (pad.right.y * 700 * dt) / view!.s; view!.hold(); $('tip').hidden = true; }
  const way = nudges.read(dt);
  if (way) step(way);
  else if (pad.pressed(pad.yes)) onTile(cursor, true); else if (pad.pressed(pad.no)) { armed = -1; cursor = hero()?.at ?? cursor; view!.center(cursor); aim(); }
}

// ---- the clock ----------------------------------------------------------------------------------------------------------------
let think = 0, rate = 1, wasBusy = false, wide = 0, high = 0;
function size(): void { const k = picture.sharp < 2 ? picture.scale() : Math.min(2.5, devicePixelRatio || 1) * picture.eased; wide = innerWidth; high = innerHeight; board.width = Math.round(wide * k); board.height = Math.round(high * k); ctx.setTransform(k, 0, 0, k, 0, 0); for (const v of [view, backdrop]) if (v) { v.w = wide; v.h = high; } cityKey = ''; if (game) refresh(); }
addEventListener('resize', size);
/** Does on this page what a friend has done on theirs. */
function follow(): void {
  const g = game!, was = g.g.world.nodes, day = g.g.turn, d = moves!.take();
  if (!d) return;
  if (!d.a) return again();
  if (g.battle) g.battle.events = [];
  collect(was);
  if (day !== g.g.turn && g.g.turn === human()) morning();
}
/** How things stand has come anew: shows all of it from there. */
function again(): void { news = []; view!.ghosts = []; if (arena) leaveFight(); refresh(); }
function rules(dt: number): void {
  const g = game!;
  if (!$('paused').hidden || !$('done').hidden) return;
  if (arena) {
    arena.update(dt, auto ? 1.8 : 1);
    if (!$('ask').hidden) return;
    const busy = arena.busy;
    if (busy !== wasBusy) { wasBusy = busy; if (!busy) { if (mineNow()) { spot = pad.active || hands === 'keys' ? spot : -1; think = 0; } drawFight(); } }
    if (busy) return;
    if (g.battle!.s.over >= 0) { if ((think += dt) > 0.5) { think = 0; endFight(); } return; }
    if (waits()) { const d = moves!.take(); if (d) { if (!d.a) return again(); if ('do' in d.a) arena.rush(); else arena.take(); drawFight(); } return; }
    if (mineNow()) return;
    if ((think += dt) < (auto ? 0.12 : 0.28)) return;
    think = 0;
    const b = g.battle!;
    if (!does({ a: b.think() })) does({ a: { do: 'guard' } });
    arena.take(); drawFight();
    return;
  }
  view!.update(dt, !!view!.walk && !!$('sheet').hidden);
  if (view!.walk || !$('ask').hidden) return;
  if ((still -= dt) > 0) return;
  if (news.length) { tellNews(); if (!news.length || news[0].k !== 'walk') for (const h of g.g.heroes) if (!news.some((n) => n.k === 'walk' && n.hero === h.id)) whereAt[h.id] = h.at; return; }
  for (const h of g.g.heroes) whereAt[h.id] = h.at;
  if (g.g.over >= 0) return;
  if (g.g.fight) {
    const f = g.g.fight;
    // Seen to its end already, and the friend has yet to go on.
    const seen = moves && g.battle!.s.over >= 0 && waits();
    if (!seen && (g.sideAt(f.a) === human() || g.sideAt(f.b) === human())) startFight();
    else if (waits()) follow();
    else { const was = g.g.world.nodes; if (g.battle!.s.over < 0) does({ do: 'finish' }); does({ do: 'settle' }); collect(was); }
    return;
  }
  if (waits()) return follow();
  if (g.g.ask.length && (!moves || g.now === human())) { if ($('sheet').hidden) drawAsk(); return; }
  if (g.g.turn !== human()) {
    mind ??= new Mind((1 - human()) as Side);
    // Some orders in one picture, as long as nobody sees them.
    const t0 = performance.now();
    while (g.g.turn !== human() && !news.length && !g.g.fight && (!moves || g.now !== human()) && performance.now() - t0 < 9) order(mind!.next(g));
    if (g.g.turn === human()) { mind = null; morning(); }
  }
}
const none = new Set<number>();
function draw(): void {
  if (!game || !view) { if (backdrop && !$('title').hidden) { backdrop.fit([0, 0, wide, high]); const t = performance.now() / 1000; backdrop.cam.x = 350 + Math.sin(t / 40) * 200; backdrop.cam.y = 270 + Math.cos(t / 31) * 130; backdrop.hold(); backdrop.draw(ctx, { sel: null, cursor: -1, way: null, many }); } return; }
  if (arena) { const p = spot >= 0 ? plan(spot) : null, b = B(), turn = mineNow(), good: Set<number> = casting && turn && !(casting === 'cut' && lifted >= 0) && KEYS[casting].on !== 'cell' ? new Set(b.s.stacks.filter((x) => b.aim(casting!, x)).map((x) => x.at)) : none; arena.draw(ctx, { reach: turn && !casting ? new Set(b.reach(b.now).keys()) : none, cursor: turn && (pad.active || hands === 'keys') ? spot : -1, from: p?.from ?? -1, aim: p?.aim ?? -1, area: p?.area ?? [], good }); return; }
  const mine = g0().turn === human();
  view.draw(ctx, { sel, cursor: mine && !view.walk ? cursor : -1, way: mine ? way : null, many });
}
const g0 = () => game!.g;
let slow = 0;
const loop = new Loop((dt) => {
  music.page('game');
  command(dt);
  if (game) { rules(dt * rate); if (!arena && view && (slow -= dt) < 0) { slow = 0.4; if (!$('side').hidden && $('mini').offsetParent) view.mini($<HTMLCanvasElement>('mini')); } }
  picture.calm = !game || !$('paused').hidden;
  // Behind the pause page the map stands still, unless the computer or a friend still has the turn.
  if (loop.due(!!$('paused').hidden || !game || !!moves || g0().turn !== human() || !!news.length)) draw();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && game) save(); });

const FORCES = (k: KeyId, pow: number) => FORCE[k]?.(pow) ?? 0;
words(); size(); home(); size();
ruled(mod, Game, ON);
{
  // The pause is only drawn when it is opened.
  const row = el('div', '', el('i')); row.id = 'slot'; $('paused').append(row);
  [corner, aside] = guideButtons({ guide, caps: io.caps }, '#slot>i');
  aside?.classList.add('quiet'); corner?.classList.add('quiet');
  drawTitle();
}
mods({ id: 'patch', samples, mod, party, loop, sound: tuned, keys: [KEY, 'patch-keys', 'patch-settings'], set: () => ({ [KEY]: { lang, hero: picked } }), put: (b) => { b.className = 'quiet'; modgo = b; drawTitle(); }, intro: '#told' });
folds = fitted('title', { pick: 'hero' });
loop.start();
// For the tests.
Object.assign(window, { patch: { get rate() { return rate; }, set rate(n: number) { rate = n; }, get game() { return game; }, get arena() { return arena; }, get view() { return view; }, get sel() { return sel; }, get cursor() { return cursor; }, set cursor(t: number) { cursor = t; }, get spot() { return spot; }, get casting() { return casting; }, get ready() { return mineNow() || (myTurn() && !open$() && !game!.g.fight && !game!.g.ask.length); }, get days() { return days; }, begin, open, newGame, Game, order, refresh, plan, openTown, openHero, endDay, empty, Mind, FOE, party, get moves() { return moves; } } });
