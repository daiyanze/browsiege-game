// The page of a board game, from the title to the end: the game gives its rules, its pictures and its words. The computer, a friend at
// the same screen or one in the same network is on the other side. Makes all of its elements itself, so page.html has none.
import { CAST, type HeroId } from '../content/cast';
import { fitted } from '../content/fit';
import { keyNames } from '../content/guide';
import { guideButtons, shellGuide } from '../content/inputs';
import { EFFORTS, Pay } from '../content/pay';
import { scored } from '../content/scores';
import { gameMusic, type Song } from '../content/music';
import { SETTING_WORDS, gameSettings } from '../content/settings';
import { HERO_WORDS } from '../content/words';
import { Choice, Loop, Rng, Shell, Synth, keep, kept, type Hiss, type Note } from '../engine';
import { beside, mods, ruled, type Sample } from '../mods';
import { door } from '../mods/frame';
import { Party, type Deal, type Moves } from '../online';
import FACES from 'virtual:heroes';
import SOURCE from 'virtual:thinker';
import { made, prize, type Worth } from './coins';
import { Match, replay, type Act, type BoardGame, type MatchState, type Position, type Side } from './game';
import { boardRules } from './mods';
import type { BoardOnline, Opts } from './online';
import { lines } from './guide';
import { Thinker } from './thinker';
import { BoardView, type Hand, type Look } from './view';
import { LANGS, TONGUES, WORDS, type BoardWords, type Lang } from './words';
import { hyp } from '../content/hyp';

export interface BoardPage<P extends Position> {
  game: BoardGame<P>;
  online: BoardOnline<P>;
  words: Record<Lang, BoardWords>;
  look: Look;
  worth: Worth;
  samples: Sample[];
  /** What the game's src/mod.ts found. */
  mod?: Parameters<typeof mods>[0]['mod'] & { on?: object; id: string };
  /** What is seen on the title, as codes of pieces. */
  front: number[];
  /** More than one set of pieces: their names, which one is usual, and what to do when one is chosen. Everything is drawn anew after that. */
  skins?: { label: Record<Lang, string>; names: Record<Lang, string[]>; usual: Record<Lang, number>; pick(i: number): void };
  /** The board fills the whole window and everything else lies on it. `look.board` then gets a `Field`. */
  full?: boolean;
  /** The hand of an animal: pieces are carried by whoever moves them, if the player has switched that on. It hides a part of the board, so it is off at first. */
  hand?: (h: HeroId) => Hand;
  /** What is heard during a match, see shared/content/music.ts. */
  song: Song;
  /** Other sounds than the usual ones, by their name. */
  sounds?: Partial<Record<Heard, Note | Hiss | (Note | Hiss)[]>>;
}
type Heard = 'pick' | 'lay' | 'take' | 'check' | 'no' | 'ask' | 'won' | 'lost' | 'even';
const NOTES: Record<Heard, Note | Hiss | (Note | Hiss)[]> = {
  pick: ['sine', 520, 600, 0.05, 0.1], lay: [['hiss', 900, 300, 0.05, 0.5], ['sine', 210, 120, 0.09, 0.4]], take: [['hiss', 1500, 300, 0.08, 0.6], ['sine', 260, 90, 0.14, 0.45], ['sine', 180, 100, 0.09, 0.3, 0.07]],
  check: [['triangle', 660, 660, 0.1, 0.2], ['triangle', 880, 880, 0.18, 0.2, 0.1]], no: ['sine', 200, 150, 0.1, 0.2], ask: [['triangle', 520, 520, 0.09, 0.15], ['triangle', 700, 700, 0.12, 0.15, 0.1]],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.14], ['triangle', 784, 1046, 0.5, 0.22, 0.28]], lost: [['triangle', 392, 392, 0.2, 0.16], ['triangle', 330, 262, 0.5, 0.16, 0.18]], even: [['triangle', 440, 440, 0.18, 0.16], ['triangle', 440, 440, 0.3, 0.14, 0.2]],
};
/** Seconds: the least that the computer takes, until the last page comes, until an arrow key goes on by itself and from step to step then. */
const TIME = { think: 0.55, end: 1.3, hold: 0.3, step: 0.09, said: 2.2 };
const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SVG = { hint: icon('<path d="M9 18h6M10 21h4M8 14.500a6 6 0 1 1 8 0c-.7.6-1 1.300-1 2.500H9c0-1.200-.3-1.900-1-2.500z"/>'), undo: icon('<path d="M8 5 4 9l4 4M4.500 9H14a5 5 0 0 1 0 10h-4"/>'), put: icon('<path d="m5 12.500 4.500 4.500L19 7.500"/>'), pause: icon('<path d="M8 5v14M16 5v14"/>') };
const HTML = `<section id="game" hidden><div id="foe" class="plate"></div><canvas id="board"></canvas><div id="own" class="plate"></div><p id="say" role="status"></p><div id="acts"><button id="b-put" hidden>${SVG.put}<span></span><kbd class="gp" data-act="ok"></kbd></button><button id="b-hint">${SVG.hint}<span></span><kbd class="gp" data-act="hint"></kbd></button><button id="b-undo">${SVG.undo}<span></span><kbd class="gp" data-act="undo"></kbd></button><button id="pause">${SVG.pause}<span></span><kbd class="gp" data-act="pause"></kbd></button></div></section>
<main id="title" class="page"><div id="front" aria-hidden="true"></div><h1 data-w="title"></h1><p class="lead" data-w="lead"></p><div id="heroes"></div><div id="match"><div class="pick" id="levels" role="group"></div><div class="pick" id="firsts" role="group"></div><div class="pick" id="variants" role="group" hidden></div><div class="pick" id="skins" role="group" hidden></div></div><div class="row"><button id="start" class="big" data-first data-t="start"></button><button id="resume" class="big two" data-t="resume" hidden></button></div><div class="row"><button id="read" class="plain" data-t="rules"></button><button id="set" class="plain"></button><button id="lang" class="plain"></button><a class="plain hall" data-t="hall" hidden></a></div></main>
<section id="paused" class="page" hidden><h2 data-t="paused"></h2><p class="lead keys"></p><div class="row"><button id="on" class="big" data-first data-t="on"></button></div><div class="row"><button id="p-draw" class="plain" data-t="draw"></button><button id="p-give" class="plain" data-t="give"></button><button id="p-rules" class="plain" data-t="rules"></button><button id="p-set" class="plain"></button><button id="p-home" class="plain" data-t="home"></button></div></section>
<section id="rules" class="page" hidden><h2 data-t="rules"></h2><div id="list"></div><p class="lead keys"></p><div class="row"><button id="close" class="big" data-first data-t="close"></button></div></section>
<section id="done" class="page" hidden><div id="sum"><h2 id="result"></h2><p id="why" class="lead"></p></div><div class="row"><button id="again" class="big" data-first data-t="again"></button><button id="see" class="plain" data-t="see"></button><button id="home" class="plain" data-t="home"></button><a class="plain hall" data-t="hall" hidden></a></div></section>
<section id="ask" class="page" hidden><h2 id="ask-what"></h2><div class="row" id="ask-how"></div></section>`;

const TWO = 3, TOP = 4;
/** What `BoardGame.think` calls a level of this page, and the other way round. */
const mindOf = (level: number): number => (level === TOP ? 3 : level === TWO ? 1 : level), levelOf = (mind: number): number => (mind === 3 ? TOP : mind);

export function boardPage<P extends Position>(o: BoardPage<P>): void {
  const { game } = o, page = document.documentElement, last = kept(game.id);
  const known = (l: unknown) => LANGS.find((x) => x === String(l).slice(0, 2));
  // On the website every language has a page of its own, and <html data-hall> says where the list of games is.
  const lang: Lang = page.dataset.hall ? known(page.lang) ?? 'en' : known(last.lang) ?? known(navigator.language) ?? 'en';
  if (!page.dataset.hall) page.lang = lang === 'zh' ? 'zh-CN' : lang;
  const T = WORDS[lang], W = o.words[lang];
  document.title = W.title;
  document.body.insertAdjacentHTML('afterbegin', HTML);
  const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
  const el = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  // ---- what is chosen ----
  /** Who is on the other side: 0 to 2 the computer, TWO two people at one screen, and TOP the best computer, which came later. */
  const levels = game.expert ? [0, 1, 2, TOP, TWO] : [0, 1, 2, TWO];
  let level = levels.includes(last.level as number) ? (last.level as number) : 1;
  let first = [0, 1, 2].includes(last.first as number) ? (last.first as number) : 0;
  let variant = game.variants?.includes(last.variant as string) ? (last.variant as string) : game.variants?.[0] ?? '';
  let hero: HeroId = CAST.includes(last.hero as HeroId) ? (last.hero as HeroId) : 'badger';
  let skin = o.skins?.names[lang][last.skin as number] ? (last.skin as number) : o.skins?.usual[lang] ?? 0;
  o.skins?.pick(skin);
  let hands = last.hands === true;
  /** Who moved first the last time, for taking turns. */
  let before: Side = last.before === 0 ? 0 : 1;
  interface Saved { s: MatchState; me: Side; level: number; who: [HeroId, HeroId]; secs: number }
  let saved = (last.saved ?? null) as Saved | null;
  // What was kept by an older version, or by somebody else, may be no match at all.
  if (saved) try { if (Match.from(game, saved.s).end || saved.who.some((h) => !CAST.includes(h))) saved = null; } catch { saved = null; }
  const save = () => keep(game.id, { lang, level, first, variant, skin, hands, hero, before, saved });

  // ---- the match ----
  let match: Match<P> | null = null, me: Side = 0, who: [HeroId, HeroId] = ['badger', 'fox'], secs = 0;
  /** Who is on the other side in this match, as in `level`. */
  let skill = 1;
  let moves: Moves<Match<P>, Act> | null = null, names: [string, string] | null = null;
  const pay = new Pay(), sound = new Synth({ ...NOTES, ...o.sounds } as typeof NOTES, 0.03), thinker = new Thinker(game, o.mod ? '' : SOURCE);
  let picked = -1, ghost = -1, cursor = -1, drag: { x: number; y: number; was: boolean; id: number } | null = null, keyed = false;
  /** What is said for a moment, seconds until the computer moves and until the end is shown, and a move that waits for that. */
  let word = '', wordFor = 0, rest = 0, endIn = 0, plan: Act | null = null, helped = -1;
  let choices: { text: string; code?: number; act(): void }[] = [];

  const music = gameMusic({ game: o.song }, sound, 0.4);
  const settings = gameSettings(game.id, [sound], () => { sound.wake(); sound.play('lay'); });
  const party = Party.here<HeroId, Opts>({ game: o.online, begin: joined, back: () => { leave(); shell.show('title'); }, lang: () => lang });
  const shell = new Shell({ title: $('title'), paused: $('paused'), done: $('done'), rules: $('rules') }, {
    ok: { keys: ['Enter', 'Space'], pad: ['south'] }, drop: { keys: ['KeyX'], pad: ['east'] },
    hint: { keys: ['KeyH'], pad: ['west'] }, undo: { keys: ['KeyU', 'Backspace'], pad: ['l1'] },
    mute: { keys: ['KeyM'], pad: ['view'], run: () => { settings.muted = !settings.muted; } },
  }, {
    save: `${game.id}-keys`, names: keyNames(),
    front: () => guide.front ?? settings.front ?? party?.sheet ?? (choices.length ? $('ask') : null),
    back() { if (guide.close()) return; if (settings.front) settings.close(); else if (party?.back()) return; else if (choices.length) choices[choices.length - 1].act(); else if (shell.now === 'rules') shell.show(from); else folds.close(); },
    alone: () => !moves || party!.alone,
    change(now) {
      document.body.classList.toggle('playing', now === 'play');
      $('game').hidden = now === 'title' || (now === 'rules' && from === 'title');
      if (now === 'title') { $('resume').hidden = !saved || !!party; $('start').classList.toggle('two', !$('resume').hidden); }
      if (now === 'paused') { drop(); ($('p-draw') as HTMLButtonElement).disabled = !match || skill === TWO || !match.may('draw', me) || !mine(true); ($('p-give') as HTMLButtonElement).disabled = !match || !mine(true); }
      $('done').classList.remove('peek'); $('see').textContent = T.see;
      if (now === 'play') { view.fit(); draw(); }
    },
    hints: device,
  });
  const help = shellGuide(shell, () => lines(T, puts), () => !settings.front && !party?.sheet && !choices.length), { guide } = help;
  const { controls } = shell, view = new BoardView($<HTMLCanvasElement>('board'), game, o.look);
  if (o.full) { document.body.classList.add('full'); const s = el('div'); s.id = 'space'; $('board').after(s); view.space = s; }
  /** Whether hands carry the pieces. Can be changed in the settings, also in the middle of a match. */
  let handed = (on: boolean): void => { hands = on; view.hand = o.hand && on ? (s) => o.hand!(who[s]) : null; };
  handed(hands);
  function device(): void {
    document.body.classList.toggle('touch', shell.device === 'touch');
    document.body.classList.toggle('gamepad', shell.device === 'pad');
    if (shell.device === 'pad') sound.wake();
    if (shell.device === 'touch') keyed = false;
    for (const e of document.querySelectorAll<HTMLElement>('.keys')) {
      const text = shell.device === 'touch' ? (puts ? T.touchPut : T.touch) : T.keys;
      e.replaceChildren(...text.split(/(\{.+?\})/).map((bit) => { if (bit[0] !== '{') return bit; const k = el('kbd'); k.dataset.act = bit.slice(1, -1); return k; }));
      controls.caps(e);
    }
    if (match) draw();
  }
  /** Whether pieces are put on the board and not moved. Found out from the first move there is. */
  const puts = game.from(game.start(variant).moves()[0]) < 0;

  // ---- what one sees ----
  const two = () => skill === TWO && !moves;
  const nameOf = (s: Side): string => (two() ? W.sides[s] : s === me ? T.you : names?.[s] ?? HERO_WORDS[lang][who[s]][0]);
  /** Whether the player at this screen moves now. `held`: also behind the pause. */
  function mine(held = false): boolean {
    if (!match || match.end || match.s.asked || (!held && !shell.playing)) return false;
    return moves ? moves.free && match.mover === me : two() || match.p.turn === me;
  }
  /** All moves that begin at a cell, or that put something there. */
  const at = (cell: number) => match!.p.moves().filter((m) => (puts ? game.to(m) : game.from(m)) === cell);
  const own = (cell: number) => { const c = match!.p.at(cell); return c !== 0 && +(c < 0) === match!.p.turn; };
  function plate(id: string, s: Side): void {
    const e = $(id), i = new Image(), t = el('div'), now = match!.mover === s, start = replay(game, match!.s.variant, []), lost: number[] = [], p = match!.p;
    i.src = FACES[who[s]][+(match!.end?.winner === 1 - s)]; i.alt = '';
    // What the other side has lost, one after the other.
    if (!puts) { const n = new Map<number, number>(); for (let c = 0; c < game.cols * game.rows; c++) { const a = start.at(c), b = p.at(c); if (a) n.set(a, (n.get(a) ?? 0) + 1); if (b) n.set(b, (n.get(b) ?? 0) - 1); } for (const [code, k] of n) if (+(code < 0) === 1 - s) for (let j = 0; j < k; j++) lost.push(code); }
    const line = el('span', 'side', two() ? '' : W.sides[s]), b = el('b', '', nameOf(s)), got = el('span', 'got');
    got.append(...lost.sort((a, b) => Math.abs(a) - Math.abs(b)).map((c) => view.icon(c, 20)));
    t.append(b, line, got);
    e.className = `plate s${s}${now ? ' now' : ''}`;
    e.replaceChildren(i, t);
  }
  let noted = '', notedAt = '';
  /** The last move, as players write it down. */
  function note(): string {
    const { log } = match!.s, key = log.join();
    if (key !== notedAt) { notedAt = key; const i = log.length - 1; noted = i >= 0 && log[i] >= 0 && W.note ? W.note(replay(game, match!.s.variant, log.slice(0, i)), log[i]) : ''; }
    return noted;
  }
  function draw(): void {
    if (!match) return;
    const { p, s } = match, on = mine(), top: Side = two() ? 1 : ((1 - me) as Side), lastly = s.log[s.log.length - 1];
    plate('foe', top); plate('own', (1 - top) as Side);
    view.flip = !two() && me === 1;
    const targets = picked >= 0 && on ? [...new Set(at(picked).map(game.to))] : [];
    view.marks = {
      last: lastly >= 0 ? [game.from(lastly), game.to(lastly)].filter((c) => c >= 0) : [], may: targets, pick: picked, cursor: keyed && on ? cursor : -1, danger: p.checked?.() ?? -1, row: match.end ? p.row?.() ?? [] : [], barred: on ? (p.barred?.() ?? []).map((b) => b.cell) : [],
      ghost: ghost >= 0 && puts ? { cell: ghost, code: p.turn ? -1 : 1 } : null,
    };
    view.draw();
    const { mover } = match, checked = !match.end && (p.checked?.() ?? -1) >= 0, said = note();
    const now = match.end ? '' : s.asked ? (s.asked.by === me ? T.asks : '') : on || (mover === me && !two()) ? (two() ? T.turnOf(W.sides[p.turn]) : T.turn) : two() ? T.turnOf(W.sides[p.turn]) : moves?.there(mover) ? T.waits(nameOf(mover as Side)) : T.thinks(nameOf(mover as Side));
    $('say').textContent = word || [said && `${nameOf((1 - p.turn) as Side)} ${said}`, checked ? T.check : '', ghost >= 0 && shell.device === 'touch' ? T.tap : now].filter(Boolean).join(lang === 'zh' ? '　' : ' · ');
    $('say').classList.toggle('hot', checked && !word);
    $('b-put').hidden = !(puts && ghost >= 0 && on && shell.device === 'touch');
    ($('b-hint') as HTMLButtonElement).disabled = !on || thinker.busy;
    ($('b-undo') as HTMLButtonElement).disabled = !canUndo();
  }
  function tell(text: string): void { word = text; wordFor = TIME.said; draw(); }

  // ---- what one does ----
  const canUndo = () => !!match && !match.end && shell.playing && (moves ? mine() && match.may('back', me) : two() ? match.count > 0 : match.least(me) > 0);
  function drop(): void { picked = ghost = -1; drag = null; view.held = null; }
  /** Does it here, and with a friend also there. */
  function act(a: Act): void {
    if (!match) return;
    const side = match.mover;
    if (!(moves ? moves.act(a) : match.act(side, a))) { sound.play('no'); return; }
    done(a);
  }
  /** Something was done, by whom ever. */
  function done(a: Act | null, still = false): void {
    const m = match!, { s } = m, lastly = s.log[s.log.length - 1];
    let ring: (() => void) | null = null;
    drop(); thinker.stop(); plan = null; rest = TIME.think; helped = -1;
    if (a?.do === 'move') {
      const full = $('board').dataset.full !== String(count());
      const heard = m.p.checked && m.p.checked() >= 0 ? 'check' : full ? 'take' : 'lay';
      ring = () => { sound.play(heard); if (full) controls.rumble(0.3, 0.05); };
      word = '';
    }
    $('board').dataset.full = String(count() + (puts ? 1 : 0));
    view.flip = !two() && me === 1;
    view.show(m.p, still || a === null, lastly >= 0 && a?.do === 'move' ? [game.from(lastly), game.to(lastly)] : [-1, -1]);
    if (ring) view.after(ring);
    if (a?.do === 'no') tell(T.refused);
    if (a?.do === 'yes' && !m.end) tell(T.took);
    if (s.asked && s.asked.by !== me && !two() && (!moves || moves.there(me))) question();
    if (!moves) mark(); else pay.made(made(m, me, o.worth));
    if (m.end) endIn = TIME.end;
    draw();
  }
  const count = () => { let n = 0; for (let c = 0; c < game.cols * game.rows; c++) n += +(match!.p.at(c) !== 0); return n; };
  /** Remembers where the match stands, and pays for the moves so far. */
  function mark(): void {
    if (!match || moves) return;
    if (!two()) pay.made(made(match, me, o.worth));
    saved = match.end || !match.s.log.length ? null : { s: match.s, me, level: skill, who, secs: Math.round(secs) };
    save();
  }
  /** One of these moves, all from the same cell to the same one. */
  function go(list: number[]): void {
    if (list.length < 2) { if (list.length) act({ do: 'move', m: list[0] }); return; }
    const m = match!;
    choose(T.which, [...list.map((n) => { const q = replay(game, m.s.variant, [...m.s.log, n]), code = q.at(game.to(n)); return { text: W.piece?.(code) ?? '', code, act: () => { choose('', []); act({ do: 'move', m: n }); } }; }), { text: '×', act: () => { choose('', []); drop(); draw(); } }]);
  }
  function choose(what: string, all: typeof choices): void {
    choices = all;
    $('ask').hidden = !all.length;
    $('ask-what').textContent = what;
    $('ask-how').replaceChildren(...all.map((c) => { const b = el('button', 'plain'); if (c.code) { b.append(view.icon(c.code, 52)); b.classList.add('piece'); } if (c.text) b.append(el('span', '', c.text)); b.onclick = () => c.act(); return b; }));
    controls.clear();
    if (all.length && shell.device !== 'touch') $('ask-how').querySelector('button')?.focus({ preventScroll: true });
  }
  function question(): void {
    const { what, by } = match!.s.asked!, say = (d: 'yes' | 'no') => () => { choose('', []); act({ do: d }); };
    sound.play('ask');
    choose((what === 'back' ? T.askBack : T.askDraw)(nameOf(by)), [{ text: T.yes, act: say('yes') }, { text: T.no, act: say('no') }]);
  }
  /** A click, a tap or the button of the cursor on a cell. */
  function tap(cell: number, sure: boolean): void {
    if (!mine() || view.moving) return;
    if (puts) {
      const list = at(cell);
      if (!list.length) { ghost = -1; sound.play('no'); return tell(W.whys[match!.p.barred?.().find((b) => b.cell === cell)?.why ?? ''] ?? T.cannot); }
      if (sure || ghost === cell) return go(list);
      ghost = cell; sound.play('pick'); word = ''; return draw();
    }
    if (picked >= 0) {
      const list = at(picked).filter((m) => game.to(m) === cell);
      if (list.length) return go(list);
      if (cell === picked) { drop(); return draw(); }
    }
    if (own(cell)) { picked = cell; word = ''; sound.play('pick'); return draw(); }
    if (picked >= 0) { sound.play('no'); tell(T.cannot); }
  }
  function suggest(): void {
    if (!mine() || thinker.busy) return;
    const n = match!.s.log.length;
    if (helped === n) return;
    helped = n;
    thinker.ask(match!, 2, 1, (m) => {
      if (!match || match.s.log.length !== n || !mine(true)) return;
      if (puts) ghost = cursor = game.to(m); else { picked = game.from(m); cursor = game.to(m); }
      const q = W.note?.(match.p, m);
      keyed = true; tell(`${T.hint}${lang === 'zh' ? '：' : ': '}${q ?? ''}`);
      helped = -1;
    });
    draw();
  }
  function undo(): void {
    if (!canUndo()) return;
    if (moves) return act({ do: 'back' });
    match!.back(two() ? 1 : match!.least(me));
    done(null); view.show(match!.p, true); sound.play('pick'); tell(T.took);
  }
  const board = $<HTMLCanvasElement>('board'), spot = (e: PointerEvent): [number, number] => { const r = board.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // An iPhone sends no touches into a frame in which only the window listens.
  document.body.addEventListener('touchstart', () => sound.wake(), { passive: true });
  board.addEventListener('pointerdown', (e) => {
    sound.wake();
    if (e.button || drag) return;
    const [x, y] = spot(e), c = view.cell(x, y);
    keyed = false;
    if (c < 0 || !mine() || view.moving) return;
    if (!puts && own(c)) { drag = { x, y, was: picked === c, id: e.pointerId }; if (picked !== c) tap(c, true); board.setPointerCapture?.(e.pointerId); } else tap(c, e.pointerType === 'mouse');
  });
  board.addEventListener('pointermove', (e) => {
    const [x, y] = spot(e);
    if (!drag) { if (e.pointerType === 'mouse' && mine()) { const c = view.cell(x, y), free = puts && c >= 0 && at(c).length ? c : -1; board.style.cursor = c >= 0 && (puts ? free >= 0 : own(c) || (picked >= 0 && at(picked).some((m) => game.to(m) === c))) ? 'pointer' : ''; if (puts && free !== ghost) { ghost = free; keyed = false; draw(); } } return; }
    if (e.pointerId !== drag.id || picked < 0) return;
    if (!view.held && hyp(x - drag.x, y - drag.y) < view.u * 0.3) return;
    view.held = { cell: picked, x, y }; view.draw();
  });
  board.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { was } = drag, held = view.held, c = view.cell(...spot(e));
    drag = null; view.held = null;
    if (!held) { if (was) { drop(); draw(); } return; }
    const list = picked >= 0 && mine() ? at(picked).filter((m) => game.to(m) === c) : [];
    if (list.length) { go(list); if (match!.s.log.at(-1) === list[0]) view.show(match!.p, true); } else { if (c >= 0 && c !== picked) { sound.play('no'); tell(T.cannot); } else draw(); }
  });
  board.addEventListener('pointercancel', () => { drag = null; view.held = null; view.draw(); });
  board.addEventListener('pointerleave', () => { if (puts && !keyed && shell.device === 'keys' && ghost >= 0 && !thinker.busy) { ghost = -1; draw(); } });

  let way = '', wait = 0;
  /** The cursor, for keys and the gamepad. */
  function steer(dt: number): void {
    const now = (['left', 'right', 'up', 'down'] as const).find((d) => controls.down(d)) ?? '';
    let step = false;
    if (now !== way) { way = now; wait = TIME.hold; step = !!now; } else if (now && (wait -= dt) <= 0) { wait = TIME.step; step = true; }
    if (step && mine()) {
      if (!keyed || cursor < 0) { keyed = true; if (cursor < 0) cursor = picked >= 0 ? picked : begin(); }
      else {
        const k = view.flip ? -1 : 1, x = (cursor % game.cols) + (now === 'right' ? k : now === 'left' ? -k : 0), y = Math.floor(cursor / game.cols) + (now === 'down' ? k : now === 'up' ? -k : 0);
        if (x >= 0 && y >= 0 && x < game.cols && y < game.rows) cursor = y * game.cols + x;
      }
      if (puts) ghost = at(cursor).length ? cursor : -1;
      draw();
    }
    if (controls.hit('ok') && mine()) { if (!keyed || cursor < 0) { keyed = true; if (cursor < 0) cursor = begin(); draw(); } else tap(cursor, true); }
    if (controls.hit('drop')) { drop(); draw(); }
    if (controls.hit('hint')) suggest();
    if (controls.hit('undo')) undo();
  }
  /** Where the cursor begins: in the middle, or on a piece of one's own near it. */
  function begin(): number {
    const mid = Math.floor(game.rows / 2) * game.cols + Math.floor(game.cols / 2);
    if (puts) return mid;
    const far = (c: number) => hyp((c % game.cols) - (game.cols >> 1), Math.floor(c / game.cols) - game.rows / 2);
    return [...new Set(match!.p.moves().map(game.from))].sort((a, b) => far(a) - far(b))[0] ?? mid;
  }

  // ---- the clock ----
  function tick(dt: number): void {
    music.page('game');
    shell.read(dt);
    if (shell.playing) steer(dt);
    controls.flush();
    if (!match || shell.now === 'title') return;
    view.tick(dt);
    if (wordFor > 0 && (wordFor -= dt) <= 0) { word = ''; draw(); }
    if (!shell.going) return;
    if (!match.end) secs += dt;
    if (view.moving) return;
    const did = moves?.take();
    if (did) { if (choices.length) choose('', []); return done(did.a, did.a === null); }
    if (match.end) { if (endIn > 0 && (endIn -= dt) <= 0) finish(); return; }
    if (two() || match.mover < 0) return;
    // The computer: against one alone, and for a friend who has left.
    if (moves ? !moves.free || match.mover === me : match.mover === me) return;
    rest -= dt;
    if (match.s.asked) { if (rest <= 0) act(match.answer(match.mover as Side)); return; }
    if (!plan && !thinker.busy) thinker.ask(match, mindOf(skill), (match.count * 7919 + Math.floor(Math.random() * 1e6)) | 0, (m) => { plan = { do: 'move', m }; });
    if (plan && rest <= 0) { const a = plan; plan = null; act(a); }
  }
  const loop = new Loop(tick);

  // ---- from page to page ----
  let from: 'title' | 'paused' = 'title';
  /** Tells the pictures who plays, when those of the animals are there. */
  let met: [HeroId, HeroId] | null = null;
  function meet(now: [HeroId, HeroId]): void {
    if (!o.look.sides) return;
    met = now;
    const faces = now.map((h) => FACES[h].map((src) => { const i = new Image(); i.src = src; return i; })) as [HTMLImageElement[], HTMLImageElement[]];
    void Promise.all(faces.flat().map((i) => i.decode())).then(() => { if (met !== now) return; o.look.sides!(now, faces); view.fit(); front(); if (match) draw(); }, () => {});
  }
  function sit(): void {
    sound.wake();
    drop(); choose('', []); thinker.stop(); plan = null; cursor = -1; keyed = shell.device === 'pad'; word = ''; wordFor = endIn = 0; rest = TIME.think; way = '';
    $('board').dataset.full = String(count() + (puts ? 1 : 0));
    shell.show('play');
    view.flip = !two() && me === 1;
    view.fit(); view.show(match!.p, true);
    draw();
    meet(who);
    if (match!.end) endIn = TIME.end;
  }
  function start(): void {
    sound.wake();
    if (party) { leave(); return party.ready(hero, { level: level === TWO ? 2 : mindOf(level), variant }); }
    leave();
    const others = CAST.filter((h) => h !== hero), foe = others[Math.floor(Math.random() * others.length)];
    skill = level;
    before = first === 2 ? ((1 - before) as Side) : first === 0 ? 0 : 1;
    me = skill === TWO ? 0 : before;
    who = me ? [foe, hero] : [hero, foe];
    match = new Match(game, variant); secs = 0;
    pay.begin(skill === TWO ? 'practice' : EFFORTS[mindOf(skill)]);
    saved = null; save();
    sit();
  }
  function resume(): void {
    if (!saved) return;
    match = Match.from(game, saved.s); ({ me, who, secs } = saved); skill = saved.level;
    pay.begin(skill === TWO ? 'practice' : EFFORTS[mindOf(skill)], made(match, me, o.worth));
    sit();
  }
  /** With a friend it begins on both devices at once. */
  function joined(deal: Deal<HeroId, Opts>): void {
    moves = party!.playMoves(o.online);
    match = moves.game; me = moves.mine as Side; skill = levelOf(o.online.opts(deal.opts).level); secs = 0;
    const others = CAST.filter((h) => !deal.who.some((w) => w.pick === h)), rng = new Rng(deal.seed), sides: [HeroId, HeroId] = [others[rng.int(others.length)], others[rng.int(others.length)]];
    names = [HERO_WORDS[lang][sides[0]][0], HERO_WORDS[lang][sides[1]][0]];
    for (const w of deal.who) { const s = moves.seat.get(w.id)!; sides[s] = o.online.pick(w.pick); names[s] = party!.nameOf(w.id); }
    who = sides;
    pay.begin(EFFORTS[mindOf(skill)]);
    sit();
  }
  /** Away from the board. A match against the computer is kept. */
  function leave(): void {
    mark(); choose('', []); thinker.stop(); plan = null;
    if (moves) { moves = null; names = null; party!.done(); }
    match = null;
  }
  function finish(): void {
    const m = match!, end = m.end!, won = end.winner === me, h = who[me];
    const why = end.why === 'gave' ? (two() ? T.gaveSide : won ? T.gave : T.gaveMe) : end.why === 'agreed' ? T.agreed : W.whys[end.why] ?? '';
    $('result').textContent = end.winner < 0 ? T.even : two() ? T.sideWon(W.sides[end.winner as Side]) : won ? T.won : T.lost(nameOf(end.winner as Side));
    $('why').textContent = `${why}${lang === 'zh' ? '，' : '. '}${T.moves(m.count)}`;
    $('done').dataset.end = end.winner < 0 ? 'draw' : two() || won ? 'won' : 'lost';
    if (!two()) { pay.made(made(m, me, o.worth)); pay.prize(prize(m, me, o.worth)); pay.show($('why'), lang); }
    scored({ g: game.id, r: two() ? 'done' : end.winner < 0 ? 'draw' : won ? 'won' : 'lost', u: 'moves', n: [m.count], m: `${variantOf(m)}${two() ? 'two' : EFFORTS[mindOf(skill)]}`, s: Math.round(secs), h });
    sound.play(end.winner < 0 ? 'even' : two() || won ? 'won' : 'lost');
    choose('', []);
    shell.show('done');
  }
  const variantOf = (m: Match) => (m.s.variant && m.s.variant !== game.variants?.[0] ? `${m.s.variant} ` : '');

  function choice(id: string, label: string, all: string[], now: number, set: (i: number) => void): void {
    $(id).setAttribute('aria-label', label);
    new Choice($(id), { of: all.map((_, i) => i), was: now, draw(i, b) { b.className = 'plain'; return all[i]; }, change(i) { set(i); save(); }, press() { sound.wake(); sound.play('pick'); } });
  }
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = T[e.dataset.t as 'start'];
  for (const e of document.querySelectorAll<HTMLElement>('[data-w]')) e.textContent = W[e.dataset.w as 'title'];
  for (const [id, t] of [['b-put', T.put], ['b-hint', T.hint], ['b-undo', T.undo], ['pause', T.pause]]) { $(id).querySelector('span')!.textContent = t; $(id).setAttribute('aria-label', t); }
  for (const id of ['set', 'p-set']) { $(id).textContent = SETTING_WORDS[lang].title; $(id).onclick = () => settings.open(); }
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a.hall')) { a.hidden = !page.dataset.hall; if (page.dataset.hall) a.href = page.dataset.hall; }
  // With others the first move is up to the dice, and nobody shares a screen.
  const others = party ? levels.filter((l) => l !== TWO) : levels;
  choice('levels', T.level, others.map((l) => (l === TOP ? T.expert : T.levels[l])), Math.max(0, others.indexOf(party && level === TWO ? 2 : level)), (i) => { level = others[i]; });
  choice('firsts', T.first, T.firsts, first, (i) => { first = i; });
  $('firsts').hidden = !!party;
  if (game.variants && W.variants) { $('variants').hidden = false; choice('variants', W.variant ?? '', game.variants.map((v) => W.variants![v]), game.variants.indexOf(variant), (i) => { variant = game.variants![i]; }); }
  new Choice<HeroId>($('heroes'), { of: CAST, was: hero, draw(h) { const i = new Image(); i.src = FACES[h][0]; i.alt = ''; i.draggable = false; return i; }, name: (h) => HERO_WORDS[lang][h][0], change(h) { hero = h; save(); meet(pair()); } });
  /** For the title: nobody knows yet who the other one will be. */
  const pair = (): [HeroId, HeroId] => [hero, hero === 'fox' ? 'badger' : 'fox'];
  const front = () => $('front').replaceChildren(...o.front.map((c) => view.icon(c, 84)));
  front(); meet(pair());
  if (o.skins) { const { label, names, pick } = o.skins; $('skins').hidden = false; choice('skins', label[lang], names[lang], skin, (i) => { skin = i; pick(i); view.fit(); front(); }); }
  $('list').replaceChildren(...W.rules.map((r) => { const a = el('article'); a.append(el('h3', '', r.head), el('p', '', r.text)); return a; }));
  const next = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
  $('lang').hidden = !!page.dataset.hall || !!door;
  $('lang').textContent = TONGUES[next]; $('lang').lang = next;
  $('lang').onclick = () => { keep(game.id, { ...kept(game.id), lang: next }); location.reload(); };
  $('start').onclick = $('again').onclick = start;
  $('resume').onclick = resume;
  const read = (f: typeof from) => () => { from = f; shell.show('rules'); };
  $('read').onclick = read('title'); $('p-rules').onclick = read('paused');
  $('close').onclick = () => shell.show(from);
  $('on').onclick = () => shell.resume();
  $('pause').onclick = () => shell.pause();
  $('b-hint').onclick = () => { $('b-hint').blur(); suggest(); };
  $('b-undo').onclick = () => { $('b-undo').blur(); undo(); };
  $('b-put').onclick = () => { $('b-put').blur(); if (ghost >= 0) tap(ghost, true); };
  $('p-draw').onclick = () => { shell.resume(); act({ do: 'draw' }); };
  $('p-give').onclick = () => { shell.resume(); act({ do: 'give' }); };
  $('p-home').onclick = $('home').onclick = () => { leave(); shell.show('title'); };
  $('see').onclick = () => { const on = $('done').classList.toggle('peek'); $('see').textContent = on ? T.unsee : T.see; };
  settings.page(controls, { left: T.left, right: T.right, up: T.up, down: T.down, ok: T.ok, hint: T.hint, undo: T.undo }, true);
  if (o.hand) {
    const line = el('div', 'set-line'), b = el('button', 'set-switch'), span = el('span'), set = handed;
    b.id = 'hands'; b.setAttribute('aria-label', T.hands); span.append(b); line.append(el('b', '', T.hands), span);
    $('settings').querySelector('.set-rows [data-if=rumble]')!.after(line);
    handed = (on) => { set(on); b.setAttribute('aria-pressed', String(on)); save(); };
    b.onclick = () => { handed(!hands); sound.play('pick'); };
    $('settings').querySelector('[data-do=reset]')!.addEventListener('click', () => handed(false));
    b.setAttribute('aria-pressed', String(hands));
  }
  guideButtons(help, '#p-home');
  const folds = fitted('title', { heroes: 'hero', match: 'match' });
  shell.show('title');
  device();
  ruled(o.mod, Match, boardRules(game));
  mods({ id: game.id, samples: o.samples, mod: o.mod, party, loop, sound, keys: [game.id, `${game.id}-keys`], put: beside('#start'), set: () => ({ [game.id]: { lang, level, first, variant, skin, hands, hero } }) });
  loop.start();
  // For the tests and the film.
  Object.assign(window, { [game.id]: {
    view, party, shell, controls, settings, start, Match, rules: game, tap, act, look: o.look, thinker, get match() { return match; }, get moves() { return moves; }, get me() { return me; }, get mine() { return mine(); }, get mode() { return shell.now; }, get picked() { return picked; }, get ghost() { return ghost; }, get cursor() { return cursor; }, get skill() { return skill; }, get hands() { return hands; }, set hands(on: boolean) { handed(on); },
    /** Puts this match on the board. */
    set(s: Partial<MatchState>, side: Side = me) { match = Match.from(game, { variant, log: [], asked: null, given: null, no: -1, ...s }); me = side; who = side ? [who[1], hero] : [hero, who[1]]; sit(); },
    film: () => loop.stop(), frame: tick,
  } });
}
