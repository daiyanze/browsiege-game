// The menus of a game, the same in all of them: the title in pages with tabs, a bar below with what can be done and its keys, and the
// pause and the end as one list. Players get to everything with keys, a gamepad or a finger, and what is used often has a key of its own.
// The look is menu.css. A page of the title is an element with `data-page`; a grid in which going there is choosing has `data-follow`;
// a line of options has `data-line` and is one stop: left and right change it.
import type { Controls, Menu, Pad, PadButton, Shell } from '../engine';
import { guideAlso, guideTitle, lang, type GuideRow } from './guide';
import { inFive, type Five, type Hands } from './inputs';
import { SETTING_WORDS } from './settings';

/** Which key and which button of a gamepad do it, in every game. Those without a button are a tab away. */
export const HOT = {
  start: ['KeyF', 'menu'], prev: ['KeyQ', 'l1'], next: ['KeyE', 'r1'], on: ['Enter', 'south'], back: ['Escape', 'east'],
  line1: ['Digit1', 'west'], line2: ['Digit2', 'l2'], line3: ['Digit3', 'r2'],
  settings: ['KeyU', 'view'], rules: ['KeyI', ''], guide: ['KeyO', 'north'], mods: ['KeyY', ''],
  resume: ['KeyC', 'r2'], free: ['KeyG', 'l2'],
  anew: ['KeyR', 'west'], other: ['KeyT', 'l2'], flip: ['KeyV', 'r2'], give: ['KeyG', 'r1'],
} as const satisfies Record<string, readonly [key: string, button: PadButton | '']>;
type Hot = keyof typeof HOT;
/** These are heard by the engine or the game already, and only named here. */
const HEARD = new Set<string>(['KeyO', 'Enter', 'Escape', 'menu', 'north', 'south', 'east', 'view']);

const SAYS = {
  back: ['返回', 'Back', 'Retour', 'Zurück', 'Voltar'], rules: ['规则', 'Rules', 'Règles', 'Regeln', 'Regras'], next: ['下一页', 'Next', 'Suivant', 'Weiter', 'Próxima'], before: ['上一页', 'Previous', 'Précédent', 'Zurück', 'Anterior'],
  sure: ['再按一次', 'Press again', 'Encore une fois', 'Noch einmal', 'De novo'], menu: ['设置和规则', 'Settings and rules', 'Réglages et règles', 'Einstellungen und Regeln', 'Ajustes e regras'],
  // What the page of the controls calls the keys of the menus.
  in: ['菜单：', 'Menus: ', 'Menus : ', 'Menüs: ', 'Menus: '], begin: ['开始、再来一局', 'start, play again', 'commencer, rejouer', 'starten, noch einmal', 'começar, jogar de novo'],
  tabs: ['换页签', 'switch tabs', 'changer d’onglet', 'Reiter wechseln', 'trocar de aba'], lines: ['第一、二、三行选项', 'first three lines of options', 'trois premières lignes', 'die ersten drei Zeilen', 'três primeiras linhas'],
  anew: ['重新开始，按两次', 'start over, press twice', 'recommencer, deux fois', 'neu beginnen, zweimal', 'recomeçar, duas vezes'], other: ['换一场', 'another round', 'une autre partie', 'eine andere Runde', 'outra partida'],
} as const satisfies Record<string, Five>;

/** The languages, each in its own. */
export const TONGUES = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };

export interface MenuOptions {
  io: Pick<Hands<any, any>, 'controls' | 'pad' | 'guide' | 'settings' | 'front' | 'close' | 'more'> & { shell?: Shell<any, any>; /** That the menu button of a gamepad has to begin a round here. */ begins?: true };
  /** The panels, by their selectors. */
  title?: string;
  paused?: string;
  done?: string;
  /** The button that begins. */
  start?: string;
  /** What the pages of the title are called, by their `data-page`. */
  pages: Record<string, Five>;
  /** Another page of the title is in front. */
  turned?: (page: any) => void;
  /** What is chosen, for the bar below. */
  sum?: () => readonly string[];
  /** What the rules say, a paragraph each. */
  rules?: () => readonly (string | Node)[];
  /** The settings are in front: for what is drawn on them. */
  shown?: () => void;
  /** Only for a game without the engine's `Shell`: its `Menu`, the panel that is open, and what pauses a round. */
  menu?: Menu;
  open?: () => HTMLElement | null;
  /** May answer with what goes on again, for when the rules are closed. */
  stop?: () => unknown;
}
export interface GameMenu {
  /** Writes the hints and what is chosen anew. It happens by itself after a click and when the device changes; call it when the language or a choice does. */
  show(): void;
  /** Goes back from the title to the list of games. False where there is none. */
  back(): boolean;
  /** Opens one of the pages, also in the middle of a round, which waits for it. */
  open(which: 'settings' | 'rules' | 'guide'): void;
}

/** Only when it changes: who watches for it would never come to rest. */
const hide = (e: HTMLElement, on: boolean): void => { if (e.hidden !== on) e.hidden = on; };
/**
 * Whether the key stands on it. Most keys work without being named, or there would be a cap on everything; they are listed on the page of
 * the controls. Named are those that lead where the arrows do not (the tabs, turning a page), going back, beginning, and what is asked in a round.
 */
const named = (e: HTMLElement): boolean => e.dataset.mnHot === HOT.start[0] && !e.closest('.mn-list') || !e.matches('[data-line],.mn-list *,.mn-util,.mn-also,[data-page] [data-do-hot]:not([data-do-hot=prev],[data-do-hot=next])');
const seen = (e: Element): boolean => e.getClientRects().length > 0 && !(e as HTMLButtonElement).disabled;
const all = <E extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): E[] => [...root.querySelectorAll<E>(s)];
const mark = (e: HTMLElement, hot: Hot): HTMLElement => { const [key, button] = HOT[hot]; e.dataset.mnHot = key; if (button) e.dataset.mnHotPad = button; else delete e.dataset.mnHotPad; return e; };
const make = (tag: string, name: string, text = ''): HTMLElement => { const e = document.createElement(tag); if (name) e.className = name; if (tag === 'button') (e as HTMLButtonElement).type = 'button'; e.textContent = text; return e; };

/** Whether the key writes something. Where only a number goes the letters still do what they do elsewhere, and up and down lead out. */
const writes = (e: KeyboardEvent): boolean => { const t = e.target as HTMLElement; return !!t.matches?.('input:not([type=range],[type=button],[type=checkbox]),textarea,select') && !(t.inputMode === 'numeric' && (/^Key|^Escape$/.test(e.code) || e.code === 'ArrowUp' || e.code === 'ArrowDown')); };

/** One further in a line of options, or back. With `round` it goes from the last to the first. */
function step(line: HTMLElement, by: 1 | -1, round = false): void {
  const range = line.querySelector<HTMLInputElement>('input[type=range]');
  if (range) {
    const was = range.value;
    if (by > 0) range.stepUp(); else range.stepDown();
    if (range.value === was) { if (!round) return; range.value = by > 0 ? range.min : range.max; }
    range.dispatchEvent(new Event('input', { bubbles: true })); range.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const ways = all('[data-by]', line);
  if (ways.length) {
    const said = (): string => line.querySelector('output')?.textContent ?? '', was = said(), to = (n: number) => ways.find((b) => Number(b.dataset.by) === n)?.click();
    to(by);
    // The end: once around.
    if (round && said() === was) for (let n = 0, now = ''; n < 20 && now !== said(); n++) { now = said(); to(-by); }
    return;
  }
  const of = all<HTMLButtonElement>('button', line).filter(seen), at = of.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  if (of.length === 1) return of[0]!.click();
  const next = at + by;
  (round ? of[(next + of.length) % of.length] : of[next])?.click();
}

/** Puts the menus to work. Call it when the page has its words and its buttons, instead of `guideButtons`. */
export function gameMenu(o: MenuOptions): GameMenu {
  const { io } = o, { shell, more, settings, guide } = io, controls = io.controls as Controls<any>, pad = io.pad as Pad<any>;
  const title = document.querySelector<HTMLElement>(o.title ?? '#title')!, paused = o.paused ? document.querySelector<HTMLElement>(o.paused) : null, done = o.done ? document.querySelector<HTMLElement>(o.done) : null;
  const start = document.querySelector<HTMLElement>(o.start ?? '#start')!, menu = (o.menu ?? (shell as unknown as { menu: Menu }).menu) as any;
  const open = (): HTMLElement | null => io.front ?? (shell ? shell.front ?? (shell.now === 'play' ? null : ([title, paused, done].find((p) => p && !p.hidden) ?? document.querySelector<HTMLElement>('.mn-over:not([hidden])'))) : (o.open?.() ?? null));
  const touch = (): boolean => controls.device === 'touch', said: (() => void)[] = [], say = (write: () => void): void => { said.push(write); write(); };
  document.body.classList.add('mn');
  for (const p of [title, paused, done]) p?.classList.add('mn-panel');

  // ---- the lines: one stop each ----
  const lines = (root: HTMLElement): void => {
    // Each page counts its own, and what is a tab away is not in the way.
    all('[data-line]', root).forEach((line, n) => {
      line.tabIndex = 0;
      if (!line.role) line.role = 'group';
      for (const b of all('button,input', line)) b.tabIndex = -1;
      if (n < 3) mark(line, `line${n + 1}` as Hot);
    });
  };
  const inLine = (): HTMLElement | null => { const p = open(), at = document.activeElement?.closest<HTMLElement>('[data-line]') ?? null; return at && p?.contains(at) ? at : null; };

  // What a game adds to the settings. It stands in its page, in front of no one.
  const rows = document.querySelector<HTMLElement>('#settings .set-rows');
  // In a hall its language counts.
  if (document.documentElement.dataset.hall) document.querySelector('#lang')?.closest('[data-setting]')?.setAttribute('hidden', '');
  if (rows) for (const line of all('[data-setting]')) { if (!line.dataset.setting) line.classList.add('set-line'); rows.append(line); }

  // ---- the tabs, on the title and on the page of settings ----
  function tabs(into: HTMLElement, names: () => [id: string, name: string][], at: () => string, go: (id: string) => void): { show(): void; turn(by: number): void } {
    const bar = make('div', 'mn-tabs'), nav = make('nav', ''), ends = [-1, 1].map((by) => { const b = mark(make('button', 'mn-turn'), by < 0 ? 'prev' : 'next'); b.tabIndex = -1; b.onclick = () => turn(by); say(() => b.setAttribute('aria-label', inFive(by < 0 ? SAYS.before : SAYS.next))); return b; });
    const turn = (by: number): void => { const of = names(), n = of.findIndex(([id]) => id === at()); go(of[(n + by + of.length) % of.length]![0]); };
    nav.role = 'tablist';
    bar.append(ends[0]!, nav, ends[1]!);
    into.append(bar);
    const show = (): void => {
      const of = names();
      hide(bar, of.length < 2);
      while (nav.children.length > of.length) nav.lastChild!.remove();
      of.forEach(([id, name], n) => {
        const b = (nav.children[n] as HTMLElement | undefined) ?? nav.appendChild(make('button', ''));
        b.role = 'tab'; b.tabIndex = -1; b.dataset.tab = id; b.onclick = () => go(id);
        if (b.textContent !== name) b.textContent = name;
        b.setAttribute('aria-selected', String(id === at()));
      });
    };
    return { show, turn };
  }

  // ---- the title ----
  const pages = all('[data-page]', title), top = title.querySelector<HTMLElement>('.mn-top')!;
  let at = pages[0]?.dataset.page ?? '';
  const focus = (root: HTMLElement): void => { if (!touch()) (menu.first(root) as HTMLElement | undefined)?.focus({ preventScroll: true }); };
  const turned = (to: string): void => { at = to; for (const p of pages) p.hidden = p.dataset.page !== to; o.turned?.(to); bar.show(); show(); focus(title); };
  const bar = tabs(top, () => pages.map((p) => [p.dataset.page!, inFive(o.pages[p.dataset.page!]!)]), () => at, turned);
  for (const p of pages) { p.classList.add('mn-page'); p.hidden = p.dataset.page !== at; lines(p); for (const b of all('[data-do-hot]', p)) mark(b, b.dataset.doHot as Hot); }
  const onward = (): void => { const n = pages.findIndex((p) => p.dataset.page === at); if (n < pages.length - 1) turned(pages[n + 1]!.dataset.page!); else start.click(); };

  // ---- settings, rules, controls and mods: one page with tabs ----
  const rules = make('section', 'settings mn-rules'), told = make('div', 'mn-told'), h = make('h2', '');
  rules.hidden = true; told.tabIndex = 0;
  const shut = mark(make('button', ''), 'back'), foot = make('div', 'mn-foot'); shut.onclick = () => book.close(); say(() => { shut.textContent = inFive(SAYS.back); });
  foot.append(shut);
  rules.append(h, told, foot);
  let from: HTMLElement | null = null, on: unknown = null;
  const book = { get front() { return rules.hidden ? null : rules; }, close() { rules.hidden = true; if (!touch() && from?.isConnected) from.focus({ preventScroll: true }); const was = on; on = null; if (typeof was === 'function') was(); } };
  if (o.rules) { document.body.append(rules); more.sheets.push(book); }
  type More = 'settings' | 'rules' | 'guide' | 'mods';
  const modgo = (): HTMLButtonElement | null => { const b = document.querySelector<HTMLButtonElement>('#modgo'); return b && !b.hidden ? b : null; };
  function opens(which: More): void {
    if (which === 'mods') return void modgo()?.click();
    if (which === 'guide') guide.open();
    else if (which === 'settings') settings?.open();
    else { from = document.activeElement as HTMLElement; rules.hidden = false; told.replaceChildren(...o.rules!().map((t) => { if (typeof t !== 'string') return t; const p = make('p', ''); p.textContent = t; return p; })); rules.scrollTop = 0; if (!touch()) told.focus({ preventScroll: true }); }
    show();
    if (which === 'settings' && settings?.front) focus(settings.front);
  }
  const go = (to: string): void => {
    io.close();
    // Closed in the middle of a round it would go on.
    if (shell?.now === 'play') shell.pause(); else if (!shell && !open()) { const goes = o.stop?.(); if (to === 'rules') on = goes; }
    opens(to as More);
  };
  const names = (): [More, string][] => [...(settings ? [['settings', SETTING_WORDS[lang()].title] as [More, string]] : []), ...(o.rules ? [['rules', inFive(SAYS.rules)] as [More, string]] : []), ['guide', guideTitle()], ...(!title.hidden && modgo() ? [['mods', modgo()!.textContent!] as [More, string]] : [])];
  const sheets = new Map<HTMLElement, ReturnType<typeof tabs>>();
  /** The tabs are put there when it is first seen, because the engine makes two of these pages. */
  const dress = (): void => {
    const front = io.front, which: More | null = !front ? null : front === rules ? 'rules' : front === settings?.front ? 'settings' : front === guide.front ? 'guide' : null;
    if (!front || !which) return;
    if (!sheets.has(front)) {
      const head = make('div', 'mn-top'), name = front.querySelector('h2')!;
      front.classList.add('mn-sheet');
      front.prepend(head);
      head.append(name);
      sheets.set(front, tabs(head, names, () => which, go));
      if (which === 'settings') { for (const line of all('.set-line', front)) line.dataset.line = ''; lines(front); mark(front.querySelector<HTMLElement>('[data-do=close]')!, 'back'); }
      if (which === 'guide') mark(front.querySelector<HTMLElement>('[data-guide-foot]>:last-child')!, 'back');
    }
    sheets.get(front)!.show();
    if (which === 'settings') o.shown?.();
  };

  // ---- the bar below ----
  const deck = make('footer', 'mn-deck'), hall = title.querySelector<HTMLElement>('.hall'), sum = make('span', 'mn-sum');
  const does = (hot: 'settings' | 'rules' | 'guide', name: () => string): HTMLElement => { const b = mark(make('button', 'mn-util'), hot); b.dataset.opens = hot; say(() => { b.textContent = name(); }); b.onclick = () => opens(hot); return b; };
  const button = { settings: () => does('settings', () => SETTING_WORDS[lang()].title), rules: () => does('rules', () => inFive(SAYS.rules)), guide: () => does('guide', guideTitle) };
  if (hall) { hall.className = 'hall mn-back'; mark(hall, 'back'); deck.append(hall); }
  if (settings) deck.append(button.settings());
  if (o.rules) deck.append(button.rules());
  deck.append(button.guide());
  const own = document.querySelector<HTMLElement>('#modgo');
  if (own) { own.removeAttribute('style'); own.className = 'mn-util'; deck.append(mark(own, 'mods')); }
  const dots = make('button', 'mn-more'); say(() => dots.setAttribute('aria-label', inFive(SAYS.menu))); dots.onclick = () => opens(settings ? 'settings' : 'guide');
  // Other ways to begin: what was left before its end, or a table that costs nothing.
  const also = all('[data-also]', title);
  for (const b of also) { b.classList.add('mn-go', 'mn-also'); mark(b, b.dataset.also as Hot); }
  start.classList.add('mn-go'); start.removeAttribute('style');
  deck.append(dots, sum, ...also, mark(start, 'start'));
  title.append(deck);

  // ---- the pause and the end ----
  for (const p of [paused, done]) {
    const list = p?.querySelector<HTMLElement>('.mn-list');
    if (!list) continue;
    for (const b of all('[data-do-hot]', list)) mark(b, b.dataset.doHot as Hot);
    // A line beside the list: its button on a gamepad is not one of the list's.
    lines(p!);
    all('[data-line]', p!).forEach((line, n) => { if (n) delete line.dataset.mnHotPad; else line.dataset.mnHotPad = 'r2'; });
    if (p === paused) { const last = list.querySelector('.hall'), both = [...(settings ? [button.settings()] : []), ...(o.rules ? [button.rules()] : []), button.guide()]; for (const b of both) { b.className = ''; if (last) last.before(b); else list.append(b); } }
  }
  /** What would be a pity: the first press only asks. */
  let timer = 0;
  const calm = (): void => { clearTimeout(timer); for (const b of all('[data-mn-armed]')) delete b.dataset.mnArmed; };
  const sure = (): void => { for (const b of all('[data-mn-sure]')) b.dataset.mnSure = inFive(SAYS.sure); };
  say(sure);

  // ---- what is pressed ----
  const press = (e: HTMLElement): void => { if (e.hasAttribute('data-line')) { if (!touch()) e.focus({ preventScroll: true }); step(e, 1, true); } else e.click(); };
  const busy = (): boolean => controls.asking || !!document.querySelector('#mods:not([hidden]),#modbox:not([hidden])');
  const find = (is: (e: HTMLElement) => boolean): HTMLElement | undefined => { const p = open(); return p && !busy() ? all('[data-mn-hot]', p).find((e) => is(e) && seen(e)) : undefined; };
  let pointer = false, follows = false, typed = false, hands = controls.device;
  addEventListener('pointerdown', () => { pointer = true; }, true);
  addEventListener('keydown', (e) => {
    pointer = false;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || writes(e)) return;
    const p = open();
    if (!p || busy()) return;
    if (!shell && !e.repeat && e.code === 'Escape') return;
    const way = shell ? undefined : WAYS[e.code];
    if (way) { if (menu.move(way)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (e.code === 'PageUp' || e.code === 'PageDown') { const box = menu.scroller(document.activeElement, p) as HTMLElement; e.preventDefault(); box.scrollBy(0, (e.code === 'PageUp' ? -0.8 : 0.8) * box.clientHeight); return; }
    if (e.repeat) return;
    if (e.code === 'Escape') { if (p === done && !more.had) p.querySelector<HTMLElement>('[data-mn-hot=Escape]')?.click(); return; }
    if ((e.code === 'Enter' || e.code === 'Space') && (e.target as HTMLElement).hasAttribute?.('data-line')) { e.preventDefault(); if (title.contains(e.target as Node)) onward(); else step(e.target as HTMLElement, 1, true); return; }
    // Nothing is chosen yet when the page has just come.
    if (e.code === 'Enter' && e.target === document.body && p === title) { e.preventDefault(); e.stopImmediatePropagation(); onward(); return; }
    if (HEARD.has(e.code) && !(e.target as HTMLElement).matches?.('input')) return;
    const b = find((x) => x.dataset.mnHot === e.code);
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); press(b); }
  }, true);
  // In such a grid whoever one goes to is chosen. What is chosen already is confirmed, and that leads on.
  addEventListener('focusin', (e) => {
    const b = e.target as HTMLElement;
    if (pointer || touch() || !b.matches?.('[data-follow] button') || b.getAttribute('aria-pressed') === 'true') return;
    follows = true; try { b.click(); } finally { follows = false; }
  });
  addEventListener('click', (e) => {
    const t = e.target as HTMLElement, b = t.closest?.<HTMLElement>('[data-mn-sure]');
    if (b && !('mnArmed' in b.dataset)) { e.preventDefault(); e.stopImmediatePropagation(); calm(); b.dataset.mnArmed = ''; timer = window.setTimeout(calm, 3000); return; }
    calm();
    if (!follows && e.detail === 0 && !touch() && title.contains(t) && (t.closest('[data-follow] [aria-pressed=true]') || t.hasAttribute('data-line'))) { e.preventDefault(); e.stopImmediatePropagation(); onward(); return; }
    // The lower button of a gamepad on a line of the settings does what Enter does there.
    if (e.detail === 0 && !e.isTrusted && t.hasAttribute?.('data-line')) step(t, 1, true);
    queueMicrotask(show);
  }, true);
  addEventListener('input', () => queueMicrotask(show));
  const read = (): void => {
    if (!pad.active || busy() || !open()) return;
    if (pad.pressed('view')) { const p = open(); if (io.front) io.close(); else if (p === title || p === paused) opens('settings'); return; }
    if (io.begins && pad.pressed('menu') && !io.front && open() !== paused) { const e = find((x) => x.dataset.mnHotPad === 'menu'); if (e) return press(e); }
    for (const b of ['l1', 'r1', 'l2', 'r2', 'west'] as const) if (pad.pressed(b)) { const e = find((x) => x.dataset.mnHotPad === b); if (e) return press(e); }
  };
  controls.on('read', () => { pointer &&= !pad.active; read(); });
  more.view = () => !!open();
  more.back = () => { if (title.hidden || !hall || hall.hidden) return false; hall.click(); return true; };

  // ---- where the arrows lead ----
  const list = menu.list.bind(menu), first = menu.first.bind(menu), move = menu.move.bind(menu), nudge = menu.nudges.read.bind(menu.nudges);
  menu.list = (root: HTMLElement): HTMLElement[] => {
    const now = document.activeElement;
    return (list(root) as HTMLElement[]).filter((e) => {
      const line = e.closest('[data-line]');
      if (line) return e === line;
      if (e.closest('.mn-tabs')) return false;
      const grid = e.closest('[data-follow]');
      // From outside one comes to who is chosen, or going past would choose somebody else.
      return !grid || grid.contains(now) || e.getAttribute('aria-pressed') === 'true' || !grid.querySelector('[aria-pressed=true]');
    });
  };
  menu.first = (root: HTMLElement): HTMLElement | undefined => {
    const of = menu.list(root) as HTMLElement[];
    return of.find((e) => e.matches('[data-page]:not([hidden]) [data-follow] [aria-pressed=true]')) ?? of.find((e) => e.closest('[data-page]')) ?? (root.querySelector('[data-line]') ? of.find((e) => e.hasAttribute('data-line')) : undefined) ?? first(root);
  };
  menu.start = menu.first;
  // What there is to read beside a list has no buttons to go to: the right stick moves it from anywhere on the page, and so do these keys.
  const scroller = menu.scroller.bind(menu), long = (e: HTMLElement): boolean => seen(e) && e.scrollHeight > e.clientHeight + 1;
  menu.scroller = (from: HTMLElement, root: HTMLElement): HTMLElement => { const near = scroller(from, root) as HTMLElement; return near !== root ? near : all('.mn-side,.mn-told,.set-rows,[data-guide-rows]', root).find(long) ?? root; };
  const changes = (way: [number, number] | null | undefined): boolean => { const line = way?.[0] ? inLine() : null; if (line) step(line, way![0] as 1 | -1); return !!line; };
  menu.move = (way: [number, number]): boolean => changes(way) || move(way);
  menu.nudges.read = (dt: number) => { const way = nudge(dt); return changes(way) ? null : way; };

  // ---- the words and the names of the keys ----
  guideAlso((device) => {
    if (device === 'touch') return [];
    const row = (what: string, ...of: Hot[]): GuideRow | null => { const says = of.map((h) => device === 'pad' ? HOT[h][1] && pad.cap(HOT[h][1] as PadButton) : controls.name(HOT[h][0])).filter((s) => s).join(' '); return says && what ? { what: inFive(SAYS.in) + what, says } : null; };
    // What only some games have is called what its button is called.
    const own = (h: Hot): string => document.querySelector(`[data-do-hot=${h}],[data-also=${h}]`)?.textContent?.trim() ?? '', has = (s: string): boolean => !!document.querySelector(s);
    return [
      row(inFive(SAYS.begin), 'start'), row(inFive(SAYS.tabs), 'prev', 'next'), has('[data-line]') ? row(inFive(SAYS.lines), 'line1', 'line2', 'line3') : null,
      settings ? row(SETTING_WORDS[lang()].title, 'settings') : null, o.rules ? row(inFive(SAYS.rules), 'rules') : null, modgo() ? row(modgo()!.textContent!, 'mods') : null,
      has('.mn-list [data-do-hot=anew]') ? row(inFive(SAYS.anew), 'anew') : null, has('.mn-list [data-do-hot=other]') ? row(inFive(SAYS.other), 'other') : null,
      ...(['resume', 'free', 'flip', 'give'] as const).map((h) => row(own(h), h)),
    ].filter((r) => r !== null);
  });
  function show(): void {
    dress();
    bar.show();
    // Where the usual way is not open the last of the others takes its key.
    const last = start.hidden ? also.filter((b) => !b.hidden).pop() : undefined;
    for (const b of also) mark(b, b === last ? 'start' : b.dataset.also as Hot);
    // The same at the end, where there is no next level.
    const main = done && done.querySelector<HTMLElement>('[data-do-hot=start]'), again = done && done.querySelector<HTMLElement>('[data-do-hot=anew]');
    if (main && again) mark(again, main.hidden ? 'start' : 'anew');
    const device = hands;
    if (!shell) document.body.dataset.device = controls.device;
    document.body.dataset.hands = device;
    for (const e of all('[data-mn-hot]')) {
      const { mnHot: hot, mnHotPad: hotPad } = e.dataset, code = hot === HOT.guide[0] ? (controls.keys('guide')[0] ?? hot) : hot!;
      const name = device === 'touch' ? '' : device === 'pad' ? (hotPad ? pad.cap(hotPad as PadButton) : '') : code === 'Enter' ? '↵' : controls.name(code);
      if (name && named(e)) { if (e.dataset.mnHint !== name) e.dataset.mnHint = name; } else delete e.dataset.mnHint;
    }
    const s = o.sum?.().join(' · ') ?? '';
    if (sum.textContent !== s) sum.textContent = s;
  }
  // The names of the keys need room. When a mouse is taken after a finger or a gamepad they wait until it is over no button, or that
  // one would move away from under it and the click would miss.
  controls.on('change', () => { if (controls.device !== 'keys') typed = false; if (controls.device !== 'keys' || typed) hands = controls.device; show(); });
  addEventListener('keydown', () => { typed = true; if (hands !== controls.device && controls.device === 'keys') { hands = 'keys'; show(); } }, true);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && hands !== controls.device && controls.device === 'keys' && !(e.target as Element).closest?.('button,a,input,[data-line]')) { hands = 'keys'; show(); } });
  new MutationObserver(() => { for (const write of said) write(); h.textContent = inFive(SAYS.rules); show(); }).observe(document.documentElement, { attributeFilter: ['lang'] });
  h.textContent = inFive(SAYS.rules);
  // What `show` and the game's own `shown` write is no news: a game that hides a line that is hidden already would go round for ever.
  const watch = new MutationObserver(() => { show(); watch.takeRecords(); });
  watch.observe(document.body, { subtree: true, attributeFilter: ['hidden'] });
  show();
  return { show, back: () => more.back!(), open: go };
}
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
