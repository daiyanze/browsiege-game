// The page: my machine with its lever, the three others, the buttons, and what is kept.
import { fitted } from '../../../shared/content/fit';
import { mod } from './mod';
import { mods, ruled } from '../../../shared/mods';
import samples from 'mods:slots';
import '../../../shared/content/saving';
import { Loop, Menu, Nudges, keep, kept, type PadCap } from '../../../shared/engine';
import { guideButtons, hands as inputs } from '../../../shared/content/inputs';
import { lines } from './guide';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { COIN_SVG, COIN_WORDS } from '../../../shared/content/coin-words';
import { coins as purse, cookies, leave, seatAt, setLeft, sitDown, toCoins, topUp, watchCoins } from '../../../shared/content/coins';
import { scored } from '../../../shared/content/scores';
import { paint, type Art } from './art';
import { SKILLS, decide } from './bots';
import { Machine } from './machine';
import { Game, HOUSE, PAY, SIZE, STRIPS, chance, returns, type Move, type Result, type State, type Sym } from './rules';
import { Party, type Deal, type Turns } from '../../../shared/online';
import { online, type Opts, type Sight, type Table as Round } from './online';
import { music } from './music';
import { sound } from './sound';
import { TONGUES, WORDS, type Lang } from './words';
import { RULES } from './mods';
import { hyp } from '../../../shared/content/hyp';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const ME = 0;
/** Seconds to hold for a forced refresh, and what a finger has to pull at the least, in pixels. */
const HOLD = 0.45, TUG = 46, LONGEST = 110;
/** Seconds between the last picture and the result. */
const LAST = 1.4;
const ORDER = [...'WLFGCPD'] as (keyof typeof PAY)[];

// ---- what is kept ---------------------------------------------------------------------------------
const last = kept('slots');
const page = document.documentElement;
const LANGS = Object.keys(WORDS) as Lang[];
const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
// On the website every language has a page of its own, and <html data-hall> says where the list of games is.
let lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
let level = SKILLS[last.level as number] ? (last.level as number) : 1;
let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
/** What is behind everything, by its name in the stylesheet, in the order of the words. */
const SCENES = ['slate', 'pine', 'sand', 'night', 'orange'];
let scene = Math.max(0, SCENES.indexOf(last.scene as string));
let hints = last.hints !== false;
/** At the practice table the cookies are free and stay there. Otherwise they are the player's own, topped up with byte coins. */
let practice = last.practice === true;
sound.muted = last.muted === true;
let T = WORDS[lang], C = COIN_WORDS[lang];
/** `seat`: the player's own cookies in this match. 0: the practice table. */
interface Match { s: State; level: number; who: HeroId[]; seat: number }
/** A match left behind, if it is whole. */
function left(m: unknown): Match | null {
  const { s, level: l, who: w, seat = 0 } = (m ?? {}) as Match;
  try {
    const stop = (n: number) => Number.isInteger(n) && n >= 0 && n < SIZE;
    // What was changed back already, by another tab, cannot be played for again.
    const ok = (!seat || seatAt('slots')?.id === seat) && SKILLS[l] && w.length === HOUSE.seats && w.every((h) => CAST.includes(h)) && Number.isInteger(s.seed) && s.pull > 0 && s.pull <= HOUSE.pulls && s.seats.length === HOUSE.seats
      && s.seats.every((x) => x.stops.length === 3 && x.stops.every(stop) && x.cash === HOUSE.stack - x.paid + x.back && x.forces >= 0 && x.forces <= HOUSE.forces);
    return ok ? { s, level: l, who: w, seat } : null;
  } catch { return null; }
}
let match = left(last.match);
const save = () => keep('slots', { lang, level, hero, scene: SCENES[scene], hints, practice, muted: sound.muted, match });

// ---- the match now --------------------------------------------------------------------------------
let game: Game | null = null;
let who: HeroId[] = [];
let skill = 1, seat = 0;
let machines: Machine[] = [];
/** Friends at the other machines, when a lobby is around the page, and the match with them. They play for nothing, and only whoever gave it out rolls the dice. */
const party = Party.here<HeroId, Opts>({ game: online, begin: together, back: away, free: true, lang: () => lang });
let turns: Turns<Round, Move, Sight> | null = null;
/** I have pulled, and the reels turn as soon as all have. */
let sent = false;
let paused = false;
/** The reels I want to hold, and the one a gamepad is at. */
let pins = 0, column = 0;
/** What the last pull did, for the line under the reels. */
let news = '', good = false;
let ending = 0;
/** For how long the key or button to force it has been held. -1: it has to be let go first. */
let held = 0;
/** How far the lever is down, 0 to 1. */
let drop = 0;
let pulling: { y: number; x: number; reel: number; far: number } | null = null;

function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function img(src: string): HTMLImageElement { const i = new Image(); i.src = src; i.alt = ''; i.draggable = false; return i; }
let art: Art;
const pic = (h: HeroId) => img(art.faces[h]);
const num = (n: number) => n.toLocaleString(page.lang || lang);
function coins(n: number): HTMLElement { const e = el('span', 'coins'); e.append(img(art.cookie), num(n)); return e; }
const percent = (x: number) => (x * 100 < 10 && x ? `${(x * 100).toLocaleString(page.lang || lang, { maximumFractionDigits: 1 })}%` : `${Math.round(x * 100)}%`);
const nameOf = (p: number) => (p === ME ? T.you : turns?.names.get(p) ?? T.name(who[p]));

// ---- drawing --------------------------------------------------------------------------------------
const ready = () => !!game && !sent && !game.over && !machines[ME].busy;
const mayPin = () => ready() && game!.s.seats[ME].can;
function drawTabs(): void {
  const can = mayPin(), now = machines[ME].busy || sent ? machines[ME].pins : pins;
  [...$('tabs').children].forEach((b, i) => {
    const on = !!(now >> i & 1), full = can && !on && (pins | 1 << i) === 7;
    b.className = `${on ? 'on' : ''}${pad.active && can && i === column ? ' at' : ''}`;
    (b as HTMLButtonElement).disabled = !can || full;
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', `${T.column(i + 1)}: ${T.pin}`);
    b.lastElementChild!.textContent = on ? T.pinned : T.pin;
  });
  $('win').classList.toggle('can', can);
}
function drawSay(): void {
  const say = $('say'), g = game!, me = g.s.seats[ME], m = machines[ME];
  say.classList.toggle('good', good);
  const a = el('span', '', news || (g.s.pull ? (me.can && !pins ? T.hold : T.ready) : T.first)), all = [a];
  if (hints && ready() && !good) { const c = chance(me.stops, pins); if (pins) all.shift(); all.push(el('b', '', T.odds(percent(c.some), c.most))); }
  if (m.busy && !news) a.textContent = T.go;
  say.replaceChildren(...all);
}
/** A button with a word, a line below, and the key of the gamepad. */
function face(id: string, word: string, bet: number, more = '', cap?: PadCap | 'yes'): void {
  const b = $(id), small = el('small');
  small.append(coins(bet));
  if (more) small.append(el('span', '', more));
  b.replaceChildren(el('strong', '', word), small);
  if (cap && pad.active) b.append(el('kbd', '', io.button(cap)));
}
function drawActs(): void {
  const me = game!.s.seats[ME];
  face('b-pull', T.refresh, HOUSE.bet, '', 'yes');
  face('b-force', T.force, HOUSE.bet * HOUSE.force, T.left(me.forces), 'north');
  $<HTMLButtonElement>('b-force').disabled = !me.forces || game!.over;
  $<HTMLButtonElement>('b-pull').disabled = game!.over && !machines[ME].busy;
}
/** The places by what has been shown so far, so that nothing is given away. */
const placeNow = (p: number) => 1 + machines.filter((m) => m.cash > machines[p].cash).length;
let was = '';
function drawCash(): void {
  const now = machines.map((m) => m.cash).join() + lang;
  if (now === was) return;
  was = now;
  $('cash').replaceChildren(pic(who[ME]), coins(machines[ME].cash));
  for (let p = 1; p < HOUSE.seats; p++) $(`c${p}`).replaceChildren(coins(machines[p].cash));
  const mine = machines[ME].cash, others = [1, 2, 3].sort((a, b) => machines[b].cash - machines[a].cash), place = placeNow(ME);
  $('gap').textContent = place > 1 ? T.behind(place, num(machines[others[0]].cash - mine), nameOf(others[0])) : mine === machines[others[0]].cash ? T.level1 : T.ahead(num(mine - machines[others[0]].cash));
  $('rank').replaceChildren(...[0, 1, 2, 3].sort((a, b) => machines[b].cash - machines[a].cash || a - b).map((p) => { const e = el('span', p === ME ? 'me' : ''); e.append(el('i', '', String(placeNow(p))), pic(who[p])); e.title = nameOf(p); return e; }));
}
function draw(): void {
  const n = Math.min(HOUSE.pulls, game!.s.pull + (machines[ME].busy || game!.over ? 0 : 1));
  // Phones only have room for the numbers.
  $('no').replaceChildren(el('span', 'long', T.no(n, HOUSE.pulls)), el('span', 'short', `${n} / ${HOUSE.pulls}`));
  drawTabs(); drawSay(); drawActs(); drawCash();
}
/** Who sits at the other machines. */
function drawRivals(): void {
  for (let p = 1; p < HOUSE.seats; p++) { $(`a${p}`).replaceChildren(pic(who[p])); $(`n${p}`).textContent = nameOf(p); }
}
const tag = (p: number, text = '', cls = '') => { const e = $(`t${p}`); e.textContent = text; e.className = cls; e.hidden = !text; };

// ---- playing --------------------------------------------------------------------------------------
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const live = () => !!game && !paused && !$('game').hidden && $('done').hidden && $('rules').hidden;
function pull(force = false): void {
  if (!live()) return;
  const g = game!, me = machines[ME];
  // Once more while they turn: let me see it.
  if (me.busy) { me.hurry(); return; }
  if (g.over || sent || (force && !g.s.seats[ME].forces)) return;
  if (turns) {
    sent = true;
    news = T.others; good = false; drop = 1;
    turns.act({ pins, force });
    sound.play('pin');
    draw();
    return;
  }
  for (const m of machines) m.finish();
  const moves = g.s.seats.map((s, p) => (p === ME ? { pins, force } : decide(s, SKILLS[skill], g.s.seed, p, g.s.pull)));
  turning(g.pull(moves), force);
}
/** All pull, and this is what comes of it. */
function turning(r: Result[], force: boolean): void {
  const g = game!;
  pins = 0; news = ''; good = false; drop = 1;
  if (!turns) { match = { s: g.s, level: skill, who, seat }; save(); }
  if (seat) setLeft('slots', seat, g.s.seats[ME].cash);
  r.forEach((x, p) => { if (p) tag(p, x.force ? T.forced : ''); machines[p].play(x, calm.matches); });
  sound.play(force ? 'force' : 'pull');
  $('win').classList.toggle('force', force);
  draw();
}
function pin(i: number): void {
  if (!live() || !mayPin()) return;
  const next = pins ^ 1 << i;
  if (next === 7) return;
  pins = next;
  machines[ME].pins = pins;
  machines[ME].draw();
  news = ''; good = false;
  sound.play(next >> i & 1 ? 'pin' : 'out');
  draw();
}
const won = (r: Result) => r.free.length ? T.freeAll(num(r.free.reduce((n, f) => n + f.won, 0) + r.won)) : T.won(num(r.won));
/** What my machine tells. The others only say how much. */
const mine = {
  stop: () => sound.play('stop'),
  shown(s: { won: number; hits: { times: number }[] }, i: number, r: Result) {
    const n = s.hits.reduce((a, h) => a + h.times, 0);
    good = n > 0 || (!i && r.free.length > 0);
    news = !i && r.free.length ? T.open : n ? T.won(num(s.won)) : i ? T.free(i, HOUSE.free) : T.miss;
    sound.play(!i && r.free.length ? 'free' : n >= 5 ? 'more' : n ? 'win' : 'miss');
    draw();
  },
  next(i: number) { good = false; news = T.free(i, HOUSE.free); draw(); },
  done(r: Result) { good = r.all > 0; news = r.all ? won(r) : ''; $('win').classList.remove('force'); draw(); },
};
const theirs = (p: number) => ({
  shown(s: { won: number }) { if (s.won) tag(p, `+${num(s.won)}`, 'plus'); },
  done(r: Result) { if (r.all) tag(p, `+${num(r.all)}`, 'plus'); else tag(p); },
});
/** The next thing that happened in a match with friends. False if there is nothing new. */
function heard(): boolean {
  const d = turns?.take();
  if (!d) return false;
  if (d.seat === -1) { sit(new Game(d.v.s), d.v.who, level); return true; }
  if (d.late && d.seat === ME) { sent = true; party!.tooLate(party!.table.me); }
  // Others that have pulled and wait.
  if (!d.v.last) { d.v.set.forEach((on, p) => { if (p && on && !machines[p].busy) tag(p, '✓'); }); return true; }
  for (const m of machines) m.finish();
  game = new Game(d.v.s);
  sent = false;
  turning(d.v.last, d.v.last[ME].force);
  return true;
}
let since = 0;
function tick(dt: number): void {
  if (turns && !game) heard();
  if (!live()) return;
  if (turns && (!machines[ME].busy || turns.waits > 6)) heard();
  const g = game!, busy = machines[ME].busy;
  for (const m of machines) m.tick(dt);
  drawCash();
  if (busy && (since += dt) > 0.07) { since = 0; if (!good) sound.play('turn'); }
  drop = pulling ? Math.min(1, pulling.far / LONGEST) : Math.max(0, drop - dt * 3);
  $('lever').style.setProperty('--drop', drop.toFixed(3));
  if (g.over && machines.every((m) => !m.busy)) { if ((ending += dt) > LAST) finish(); } else ending = 0;
}
/** The forced refresh, held long enough. `on` is whether it is held now. */
function holding(on: boolean, dt: number): void {
  const b = $('b-force');
  if (!on || !live() || !ready() || !game!.s.seats[ME].forces) { if (held) { held = on ? -1 : 0; b.style.removeProperty('--held'); } else if (on) held = -1; return; }
  if (held < 0) return;
  held += dt;
  b.style.setProperty('--held', `${Math.min(1, held / HOLD) * 100}%`);
  if (held >= HOLD) { held = -1; b.style.removeProperty('--held'); pull(true); }
}

// ---- a gamepad -------------------------------------------------------------------------------------
const io = inputs({
  id: 'slots', lines: () => lines(T), keys: { KeyR: 'force' }, pad: { north: 'force' }, on: () => !!live(),
  change: (lost) => {
    if (pad.active) sound.wake();
    document.body.classList.toggle('gamepad', pad.active);
    tell();
    if (game) { drawTabs(); drawActs(); if (lost && live()) pause(true); }
  },
  pause: (byPad) => { if (byPad && party?.sheet) return; if (!close() && (!byPad || (game && !$('game').hidden && $('done').hidden))) pause(!paused); },
  runs: {
    one: { keys: ['Digit1', 'Numpad1'], run: () => { if (live()) pin(0); } },
    two: { keys: ['Digit2', 'Numpad2'], run: () => { if (live()) pin(1); } },
    three: { keys: ['Digit3', 'Numpad3'], run: () => { if (live()) pin(2); } },
    pin: { pad: ['west'], run: () => { if (live()) pin(column); } },
    rules: { keys: ['KeyT'], pad: ['up'], run: () => { if (live()) rules(); } },
    mute: { keys: ['KeyM'], run: () => $('m-sound').click() },
  },
  when: () => !party?.sheet,
  stop: () => { if (!game || paused || $('game').hidden || !$('done').hidden) return; pause(true); return () => { if (paused) pause(false); }; },
});
const { controls, keys, pad, guide } = io;
const menu = new Menu(pad, () => guide.front ?? party?.sheet ?? ['rules', 'paused', 'done', 'title'].map($).find((p) => !p.hidden) ?? null, () => { if (!guide.close() && !party?.back() && !folds.close() && !close() && paused) pause(false); });
const nudges = new Nudges(pad);
/** The right stick has to come back up before it pulls again. */
let up = true;
function command(dt: number): void {
  controls.read();
  holding(!guide.front && (keys.down('force') || pad.down('force')), dt);
  controls.flush(); keys.flush();
  if (!pad.active) return;
  if (pad.pressed('menu')) return;
  if (!live() || guide.front) return menu.read(dt);
  menu.read(dt);
  const way = nudges.read(dt), y = pad.right.y;
  if (y < 0.3) up = true;
  if (pad.pressed(pad.yes) || (up && y > 0.8)) { if (y > 0.8) up = false; pull(); return; }
  if (way?.[0]) { column = (column + way[0] + 3) % 3; drawTabs(); }
}
const loop = new Loop((dt) => { music.page('game'); command(dt); tick(dt); });

// ---- pages -----------------------------------------------------------------------------------------
function show(id: 'title' | 'game'): void {
  paused = false;
  for (const p of ['title', 'game', 'done', 'rules', 'paused']) $(p).hidden = p !== id;
  document.body.classList.toggle('playing', id === 'game');
  if (id === 'title') { $('resume').hidden = !(match = left(match)); drawTable(); }
}
const coin = (text: string) => { const e = el('span', 'coin'); e.innerHTML = COIN_SVG; e.append(text); return e; };
/** Where the cookies come from: the player's own or the practice table. */
function drawTable(): void {
  $('table').hidden = !!party;
  if (party) { $('purse').textContent = C.practiceHow; return; }
  // What is still on the table from a match left behind comes back first, and counts.
  const more = topUp('slots', HOUSE.stack), left = seatAt('slots')?.left ?? 0, own = cookies() + left, poor = more === null, free = practice || poor;
  const buttons = [C.stake(HOUSE.stack), C.practice].map((text, i) => {
    const b = el('button', 'plain', '') as HTMLButtonElement;
    b.append(text);
    b.disabled = !i && poor;
    b.setAttribute('aria-pressed', String(!!i === free));
    b.onclick = () => { practice = !!i; save(); drawTable(); ($('table').children[i] as HTMLElement).focus({ preventScroll: true }); };
    return b;
  });
  $('table').replaceChildren(...buttons);
  const line = (x: string | Node) => { const e = el('span'); e.append(x); return e; };
  $('purse').replaceChildren(...(poor ? [C.poor(HOUSE.stack - own - purse())] : practice ? [C.practiceHow] : more ? [C.topUp(more), coin(C.owned(purse(), own))] : [coin(C.owned(purse(), own))]).map(line));
}
function pause(on: boolean): void {
  if (!game || $('game').hidden || !$('done').hidden) return;
  paused = on;
  letGo();
  $('paused').hidden = !on;
  if (on) { const s = game.s.seats[ME]; $('sofar').textContent = s.paid ? `${T.so}: ${account()}` : ''; $('paused').scrollTop = 0; $('m-back').focus({ preventScroll: true }); } else (document.activeElement as HTMLElement | null)?.blur();
}
const account = () => { const s = game!.s.seats[ME]; return T.about(num(s.paid), num(s.back), num(Math.round(s.back / s.paid * 100))); };
function sit(g: Game, names: HeroId[], l: number, at = 0): void {
  sound.wake();
  seat = at;
  game = g; who = names; skill = l; pins = 0; news = ''; good = false; ending = 0; was = '';
  machines.forEach((m, p) => { m.still(g.s.seats[p].stops, g.s.seats[p].cash); if (p) tag(p); });
  $('win').classList.remove('force');
  show('game');
  drawRivals();
  draw();
}
/** A match with friends begins on every device at once. */
function together(_: Deal<HeroId, Opts>): void { game = null; sent = false; turns = party!.playTurns(online); sound.wake(); show('game'); heard(); }
/** Away from the machines. */
function away(): void { save(); turns = null; sent = false; party?.done(); game = null; show('title'); }
/** A new match. A match left behind ends here, and what was left of it goes back to the player. */
function begin(seed = (Math.random() * 2 ** 31) | 0): void {
  if (party) { away(); sound.wake(); return party.ready(hero, { level }); }
  leave('slots');
  const at = practice ? null : sitDown('slots', HOUSE.stack);
  const others = CAST.filter((h) => h !== hero);
  for (let i = 0; i < 3; i++) { const j = i + Math.floor(Math.random() * (others.length - i)); [others[i], others[j]] = [others[j], others[i]]; }
  match = null;
  sit(Game.start(seed), [hero, ...others.slice(0, 3)], level, at?.id);
  save();
}
/** The end of a match. What is left goes to the player, who may change it into byte coins. */
function finish(): void {
  const g = game!, place = g.place(ME), got = leave('slots', seat || -1);
  scored({ g: 'slots', r: place === 1 ? 'won' : 'lost', u: 'place', n: [place, 4], h: who[ME] });
  if (turns) { turns = null; party!.done(); } else match = null;
  save();
  document.body.classList.remove('playing');
  $('result').textContent = place === 1 ? T.first1 : T.place(place);
  $('why').textContent = account();
  $('got').replaceChildren(...(seat ? [C.back(got.paid), ...(got.over ? [C.over(got.over)] : [])] : [C.free]).map((x) => el('span', '', x)));
  $('swap').hidden = !seat || !got.paid;
  $('swap').replaceChildren(coin(C.swap(got.paid)));
  $('swap').onclick = () => {
    if (!toCoins(got.paid)) return;
    $('swap').hidden = true;
    $('got').replaceChildren(coin(C.owned(purse(), cookies())));
    sound.play('pin');
    $('again').focus({ preventScroll: true });
  };
  $('again').textContent = !party && !practice && topUp('slots', HOUSE.stack) === null ? `${T.again} (${C.practice})` : T.again;
  $('ends').replaceChildren(...[0, 1, 2, 3].sort((a, b) => g.s.seats[b].cash - g.s.seats[a].cash || a - b).map((p) => { const e = el('div', `end${p === ME ? ' mine' : ''}`); e.append(el('i', '', String(g.place(p))), pic(who[p]), el('b', '', nameOf(p)), coins(g.s.seats[p].cash)); return e; }));
  sound.play(place === 1 ? 'won' : 'lost');
  $('done').hidden = false;
  $('done').scrollTop = 0;
  $('again').focus({ preventScroll: true });
}
function tell(): void { $('keys').textContent = pad.active ? io.named(T.pad) : io.hinted(T.keys); io.caps(); }
function set(id: string, word: string, on: boolean): void { $(id).replaceChildren(el('span', '', word), el('i', '', on ? T.on : T.off)); $(id).setAttribute('aria-pressed', String(on)); }
function drawScene(): void {
  page.dataset.scene = SCENES[scene];
  $('scene').replaceChildren(el('i', 'tint'), `${T.scene}: ${T.scenes[scene]}`);
  $('m-scene').replaceChildren(el('span', '', T.scene), el('i', '', T.scenes[scene]));
  $('m-scene').lastElementChild!.prepend(el('b', 'tint'));
}
function press(box: HTMLElement, b: Element): void { for (const x of box.children) x.setAttribute('aria-pressed', String(x === b)); }
function talk(): void {
  T = WORDS[lang]; C = COIN_WORDS[lang];
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!page.dataset.hall;
  $('lang').textContent = TONGUES[next];
  $('lang').lang = next;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'title'];
  $('pause').setAttribute('aria-label', T.menu);
  $('b-odds').setAttribute('aria-label', T.rules);
  $('lever').setAttribute('aria-label', T.lever);
  $('levels').setAttribute('aria-label', T.level);
  tell();
  set('m-sound', T.sound, !sound.muted);
  set('m-hints', T.hints, hints);
  drawScene();
  $('levels').replaceChildren(...T.levels.map((t, i) => { const b = el('button', 'plain', t); b.onclick = () => { level = i; save(); press($('levels'), b); }; b.setAttribute('aria-pressed', String(i === level)); return b; }));
  $('heroes').replaceChildren(...CAST.map((h) => { const b = el('button'); b.append(pic(h)); b.title = T.name(h); b.setAttribute('aria-label', T.name(h)); b.setAttribute('aria-pressed', String(h === hero)); b.onclick = () => { hero = h; save(); press($('heroes'), b); }; return b; }));
  drawTable();
  $('prices').replaceChildren(...ORDER.map((s) => { const e = el('span'); e.append(img(art.symbols[s]), el('b', '', T.x(PAY[s]))); e.title = T.syms[s]; return e; }));
}
let sums: ReturnType<typeof returns> | null = null;
/** The rules, and the odds of every picture. */
function rules(): void {
  letGo();
  sums ??= returns();
  $('list').replaceChildren(...T.book(Math.round(sums.plain * 100), Math.round(sums.best * 100)).map((x) => { const a = el('article'); a.append(el('h3', '', x.head), el('p', '', x.text)); return a; }));
  const row = (cells: (string | Node)[], tag = 'td') => { const tr = el('tr'); tr.append(...cells.map((c) => { const td = el(tag); td.append(c); return td; })); return tr; };
  $('odds').replaceChildren(row(['', ...T.reel, T.pay], 'th'), ...([...ORDER, 'R'] as Sym[]).map((s) => { const n = el('span', 'sym'); n.append(img(art.symbols[s]), T.syms[s]); return row([n, ...STRIPS.map((x) => String([...x].filter((c) => c === s).length)), s === 'R' ? T.freeShort : T.x(PAY[s])]); }));
  $('rules').hidden = false;
  $('rules').scrollTop = 0;
  $('close').focus({ preventScroll: true });
}
/** Shuts what lies on top. False if there is nothing. */
function close(): boolean { if ($('rules').hidden) return false; $('close').click(); return true; }

// ---- fingers and the mouse ------------------------------------------------------------------------
function letGo(): void { pulling = null; keys.clear(); if (machines[ME]) { machines[ME].drag = 0; if (!machines[ME].busy) machines[ME].draw(); } }
/** Pull down on the reels or the lever. A touch without a pull holds the reel. */
function lever(box: HTMLElement): void {
  box.addEventListener('pointerdown', (e) => {
    if (e.button || !live()) return;
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    pulling = { x: e.clientX, y: e.clientY, reel: machines[ME].reels.indexOf(e.target as HTMLElement), far: 0 };
  });
  box.addEventListener('pointermove', (e) => {
    if (!pulling) return;
    pulling.far = Math.max(0, Math.min(LONGEST, e.clientY - pulling.y));
    if (ready()) { machines[ME].drag = pulling.far / LONGEST * 0.6; machines[ME].draw(); }
  });
  box.addEventListener('pointerup', (e) => {
    const p = pulling;
    letGo();
    if (!p) return;
    if (p.far >= TUG) pull();
    else if (hyp(e.clientX - p.x, e.clientY - p.y) < 10) { if (machines[ME].busy) machines[ME].hurry(); else if (p.reel >= 0) pin(p.reel); else pull(); }
  });
  box.addEventListener('pointercancel', letGo);
}

// ---- buttons and keys -----------------------------------------------------------------------------
// On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
// Chrome gives no click for a tap that follows closely on a drag, so a button would miss right after a pull. The finger lifting counts instead.
for (const box of [$('acts'), $('tabs')]) box.addEventListener('touchend', (e) => {
  const b = (e.target as HTMLElement).closest('button'), t = e.changedTouches[0];
  if (!b || b.disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
  e.preventDefault();
  b.click();
}, { passive: false });
$('b-pull').onclick = () => pull();
$('b-force').onclick = () => pull(true);
[...$('tabs').children].forEach((b, i) => { (b as HTMLElement).onclick = () => pin(i); });
$('b-odds').onclick = $('read').onclick = $('m-rules').onclick = rules;
$('start').onclick = $('again').onclick = () => begin();
$('resume').onclick = () => { if ((match = left(match))) { sit(new Game(match.s), match.who, match.level, match.seat); } else show('title'); };
$('home').onclick = $('m-quit').onclick = away;
$('pause').onclick = () => pause(true);
$('m-back').onclick = () => pause(false);
$('close').onclick = () => { $('rules').hidden = true; if (paused) $('m-rules').focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur(); };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; save(); talk(); };
$('m-sound').onclick = () => { sound.muted = !sound.muted; save(); set('m-sound', T.sound, !sound.muted); };
$('scene').onclick = $('m-scene').onclick = () => { scene = (scene + 1) % SCENES.length; save(); drawScene(); };
$('m-hints').onclick = () => { hints = !hints; save(); set('m-hints', T.hints, hints); draw(); };
addEventListener('blur', letGo);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!live() || guide.front) return;
  // A button that was reached with Tab is pressed by the browser.
  const own = (document.activeElement as HTMLElement | null)?.closest('button');
  if (own?.matches(':focus-visible') && (e.code === 'Enter' || e.code === 'Space')) return;
  if (!['Space', 'ArrowDown', 'Enter'].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  sound.wake();
  pull();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); save(); } });
void paint().then((a) => {
  art = a;
  machines = ['reels', 'm1', 'm2', 'm3'].map((id, p) => new Machine($(id), a.strips, p ? theirs(p) : mine));
  lever($('reels'));
  lever($('lever'));
  talk();
  show('title');
  // Earned or spent in another tab.
  watchCoins(() => { if (!$('title').hidden) show('title'); });
  ruled(mod, Game, RULES);
  mods({ id: 'slots', samples, mod, party, loop, sound, keys: ['slots', 'slots-keys'], set: () => ({ slots: { lang, level, hero, scene: SCENES[scene], hints, practice } }) });
  guideButtons(io, '#m-back');
  loop.start();
  // For the tests and the film.
  Object.assign(window, { slots: { guide, begin, get party() { return party; }, get turns() { return turns; }, get mine() { return live() && ready(); }, get game() { return game; }, get machines() { return machines; }, get paused() { return paused; }, get pins() { return pins; }, Game, HOUSE, chance, pull, sit, hurry() { for (const m of machines) m.finish(); draw(); }, film: () => loop.stop(), frame: tick } });
});
/** The animals become a button where the title has no room for them. */
const folds = fitted('title', { heroes: 'hero' });
