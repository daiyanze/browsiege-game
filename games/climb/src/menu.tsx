/** @jsxRuntime automatic */
/** @jsxImportSource dicranum */
// The menus of the climb, made of the parts of `dicranum/game`: the title in two pages, settings, rules and controls, the pause and the end.
// This is the first game with them instead of shared/content/menu.ts, to see what they are like in a real one. The keys are the same as there.
import { effect, render, signal, type Child, type Signal } from 'dicranum';
import { BarButton, GameBar, GameItem, GameList, GameScreen, GameTabs, KeyHint, KeyRow, NumberRow, OptionRow, PickGrid, PickPreview, SwitchRow, createGameMenu, type GameInput } from 'dicranum/game';
import { Nudges, type PadButton } from '../../../shared/engine';
import { guideTitle, lang } from '../../../shared/content/guide';
import { SAY, inFive, type Five, type Shelled } from '../../../shared/content/inputs';
import { SETTING_WORDS } from '../../../shared/content/settings';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { HEIGHTS, LEVELS, RACERS } from './data';
import { T } from './words';

const SAYS = {
  hero: ['角色', 'Character', 'Personnage', 'Figur', 'Personagem'], race: ['比赛', 'Race', 'Course', 'Rennen', 'Corrida'],
  back: ['返回', 'Back', 'Retour', 'Zurück', 'Voltar'], rules: ['规则', 'Rules', 'Règles', 'Regeln', 'Regras'], next: ['下一页', 'Next', 'Suivant', 'Weiter', 'Próxima'], before: ['上一页', 'Previous', 'Précédent', 'Zurück', 'Anterior'],
  sure: ['再按一次', 'Press again', 'Encore une fois', 'Noch einmal', 'De novo'], more: ['设置和规则', 'Settings and rules', 'Réglages et règles', 'Einstellungen und Regeln', 'Ajustes e regras'],
  change: ['选一个键，就能换成别的', 'Pick a key to change it', 'Choisissez une touche pour la changer', 'Wähle eine Taste, um sie zu ändern', 'Escolha uma tecla para trocá-la'],
  press: ['按新的键…', 'Press a key…', 'Appuyez…', 'Taste drücken…', 'Aperte…'],
  left: ['向左走', 'walk left', 'marcher à gauche', 'nach links laufen', 'andar à esquerda'], right: ['向右走', 'walk right', 'marcher à droite', 'nach rechts laufen', 'andar à direita'],
  rope: ['抓住绳子往上爬', 'grab a rope and climb', 'attraper la corde et grimper', 'Seil greifen und klettern', 'agarrar a corda e escalar'],
  open: ['打开这一页', 'open this page', 'ouvrir cette page', 'diese Seite öffnen', 'abrir esta página'],
} as const satisfies Record<string, Five>;
const say = (w: keyof typeof SAYS): string => inFive(SAYS[w]);

/** What the player has chosen. The game makes them and keeps them. */
export interface Chosen { hero: Signal<HeroId>; racers: Signal<number>; floors: Signal<number>; level: Signal<number>; limit: Signal<boolean> }
type Sheet = 'settings' | 'rules' | 'guide';
type Page = 'title' | 'paused' | 'done' | 'play';

/** Puts the menus to work, in `#menus`. What they cover is the engine's `Shell`; `o.now` says which screen of it is open. */
export function climbMenu(o: {
  io: Shelled<any, any, any>;
  chosen: Chosen;
  portrait(hero: HeroId): HTMLImageElement;
  /** A line under how high it goes: how long that takes, and the best time so far. */
  about(): string;
  /** What the rules call the way to climb now. */
  climbs(): string;
  /** The button that mods put there, and where they write what the one that is on is called. */
  mods: HTMLButtonElement | null; lead: HTMLElement;
  hall: HTMLAnchorElement;
  end: { result: Signal<string>; side: HTMLElement; waits(): boolean };
  start(seed?: number): void; same(): void; resume(): void; leave(): void;
}) {
  const { io, chosen, hall } = o, { controls, pad, guide, shell } = io, settings = io.settings!, t = SETTING_WORDS[lang()];
  const now = signal<Page>('play'), tab = signal('hero'), sheet = signal(''), named = signal(0), modding = signal(false);

  // ---- the hands ----
  // Friends and mods have panels of their own, and while one of them is in front nothing here hears the player. The sheet counts as one for the
  // engine, or P would go on with the game under it; an empty element stands for it, as there is nothing in it for the engine's own `Menu`.
  const stand = document.createElement('div'), foreign = (): boolean => { const f = io.front; return !!f && f !== stand; };
  io.more.sheets.push({ get front() { return sheet.peek() ? stand : null; }, close: () => shut() });
  const nudges = new Nudges(pad), binds = {
    up: { key: ['ArrowUp', 'KeyW'] }, down: { key: ['ArrowDown', 'KeyS'] }, left: { key: ['ArrowLeft', 'KeyA'] }, right: { key: ['ArrowRight', 'KeyD'] }, press: { key: ['Enter', 'Space'], pad: 'south' },
    back: { key: 'Escape', pad: 'east' }, start: { key: 'KeyF', pad: 'menu' }, prev: { key: 'KeyQ', pad: 'l1' }, next: { key: 'KeyE', pad: 'r1' },
    line1: { key: 'Digit1', pad: 'west' }, line2: { key: 'Digit2', pad: 'l2' }, line3: { key: 'Digit3', pad: 'r2' },
    settings: { key: 'KeyU', pad: 'view' }, rules: { key: 'KeyI' }, guide: { key: controls.keys('guide')[0] ?? 'KeyO', pad: 'north' }, mods: { key: 'KeyY' }, anew: { key: 'KeyR', pad: 'west' }, other: { key: 'KeyT', pad: 'l2' },
  };
  const input: GameInput = {
    device: () => controls.device, keyName: (code) => (code === 'Enter' ? '↵' : controls.name(code)), padName: (b) => pad.cap(b as PadButton),
    pressed: (b) => pad.active && pad.pressed(b as PadButton), step: (dt) => nudges.read(dt), asking: () => controls.asking || foreign() || o.end.waits(), onChange: (run) => controls.on('change', run),
  };
  const menu = createGameMenu({ binds, input });
  const renamed = (): void => { binds.guide.key = controls.keys('guide')[0] ?? 'KeyO'; named.value++; };
  controls.on('change', renamed);
  // The engine listens first. Where a screen of ours is open, going back is its business alone, or one press would go back twice.
  const back = shell.back.bind(shell);
  shell.back = () => { if (!menu.open.peek() || foreign()) back(); };
  io.more.view = () => menu.open.peek();
  // The engine's own page of controls stays shut. Its key and its button lead here, also in the middle of a race.
  guide.open = () => { if (!menu.open.peek()) open('guide'); else if (sheet.peek() === 'guide') setTimeout(shut); };

  // ---- settings, rules and controls ----
  let goes = false;
  function open(which: Sheet): void {
    if (shell.now === 'play') { shell.pause(); goes = shell.now === 'paused'; }
    sheet.value = which;
  }
  function shut(): void { controls.cancel(); sheet.value = ''; if (goes) { goes = false; shell.resume(); } }
  const percent = (v: number): string => `${v}%`, of = (v: number): number => Math.round(v * 100), sound = signal(of(settings.sound)), music = signal(of(settings.music)), muted = signal(settings.muted);
  /** What was changed elsewhere, such as with M. */
  const see = (): void => { sound.value = of(settings.sound); music.value = of(settings.music); muted.value = settings.muted; };
  for (const [what, v] of [['sound', sound], ['music', music]] as const) effect(() => { const to = v.value; if (to === of(settings[what])) return; if (to > of(settings[what])) settings.muted = false; settings[what] = to / 100; see(); });
  effect(() => { settings.muted = muted.value; });
  // Mods are a page of their own, and the tab only leads there.
  effect(() => { if (sheet.value === 'mods') queueMicrotask(() => { shut(); o.mods!.click(); }); });
  if (o.mods) { const look = (): void => { modding.value = !o.mods!.hidden; }; look(); new MutationObserver(look).observe(o.mods, { attributeFilter: ['hidden'] }); }

  /** The parts take no `id`, and the tests look for these. */
  const id = (name: string, part: Child): Child => { (part as HTMLElement).id = name; return part; };
  const cap = (words: () => string): Child => <kbd class="gm-cap">{words}</kbd>;
  /** A key that cannot be changed, for which there is no part. */
  const Fixed = (p: { name: () => string; what: string }) => <div class="climb-key"><span>{cap(p.name)}</span><span>{p.what}</span></div>;
  const changing = signal('');
  const change = async (act: string): Promise<void> => { changing.value = act; await controls.ask(act, menu.device.peek() === 'pad' ? 'pad' : 'keys'); if (!controls.asking) changing.value = ''; };
  const Key = (p: { act: string; what: string }) => <KeyRow label={p.what} name={() => { named.value; return controls.cap(p.act, menu.device.value) || '–'; }} wait={() => changing.value === p.act && say('press')} onClick={() => void change(p.act)} />;
  const keys = (): Child => {
    const on = menu.device.value, jump = inFive(['跳，能跳两次', 'jump, twice in a row', 'sauter, deux fois de suite', 'springen, auch zweimal', 'pular, até duas vezes']);
    if (on === 'touch') return <div class="gm-keys"><Fixed name={() => '← →'} what={T.walk} /><Fixed name={() => T.jump} what={jump} /><Fixed name={() => T.up} what={say('rope')} /></div>;
    return <div class="gm-keys">
      <p class="gm-note">{say('change')}</p>
      {on === 'pad' ? <Fixed name={() => pad.cap('lstick')} what={T.climbStick} /> : <><Key act="left" what={say('left')} /><Key act="right" what={say('right')} /><Key act="up" what={T.climb} /><Key act="down" what={T.drop} /></>}
      <Key act="jump" what={jump} /><Key act="pause" what={inFive(SAY.pause)} /><Key act="mute" what={inFive(SAY.mute)} />
      {on === 'pad' ? <Fixed name={() => pad.cap('north')} what={say('open')} /> : <Key act="guide" what={say('open')} />}
    </div>;
  };
  const rules = (): string[] => { named.value; menu.device.value; return [T.intro, ...T.tips.map((s) => s.replace('{up}', o.climbs())), T.limitOn]; };
  const NAMES: Record<Sheet, string> = { settings: t.title, rules: say('rules'), guide: guideTitle() };
  const shows: Record<Sheet, () => Child> = {
    settings: () => <div class="gm-lines">{dragged(<NumberRow hot="line1" label={t.sound} value={sound} text={percent} />, sound, 0, 100, 10)}{dragged(<NumberRow hot="line2" label={t.music} value={music} text={percent} />, music, 0, 100, 10)}<SwitchRow hot="line3" label={t.muted} value={muted} /></div>,
    rules: () => <div class="gm-told">{() => rules().map((s) => <p>{s}</p>)}</div>,
    guide: () => keys as Child,
  };
  const reset = (): void => { if (sheet.peek() === 'guide') return controls.reset(); settings.muted = false; settings.sound = settings.music = 1; see(); };
  const Sheets = ({ at }: { at: Sheet }) => (
    <GameScreen menu={menu} title={NAMES[at]} ground="plain"
      tabs={() => <GameTabs label={t.title} before={say('before')} after={say('next')} value={sheet} items={[...(['settings', 'rules', 'guide'] as const).map((value) => ({ value, label: NAMES[value] })), ...(modding.value && now.peek() === 'title' ? [{ value: 'mods', label: o.mods!.dataset.name! }] : [])]} />}
      bar={<GameBar><BarButton hot="back" onClick={shut}>{at === 'rules' ? say('back') : t.close}</BarButton>{() => (at === 'settings' || (at === 'guide' && menu.device.value !== 'touch')) && <BarButton onClick={reset}>{t.reset}</BarButton>}</GameBar>}>
      {shows[at]()}
    </GameScreen>
  );

  // ---- the title ----
  const LEVEL = ['easy', 'normal', 'hard', 'mixed'] as const, on = (): void => { if (tab.peek() === 'hero') { tab.value = 'race'; queueMicrotask(menu.first); } else o.start(); };
  const extras = (['settings', 'rules', 'guide'] as const), home = !!hall.href && !hall.hidden;
  const Title = () => (
    <GameScreen menu={menu} title={T.title} onward={on}
      tabs={<><p id="lead">{o.lead.textContent}</p><GameTabs label={T.title} before={say('before')} after={say('next')} value={tab} items={[{ value: 'hero', label: say('hero') }, { value: 'race', label: say('race') }]} /></>}
      bar={<GameBar sum={() => [T.names[chosen.hero.value], T[LEVEL[chosen.level.value]!], T.racers(chosen.racers.value), T.floor(chosen.floors.value)].join(' · ')}>
        {home && <BarButton hot="back" kind="back" onClick={() => hall.click()}>{T.hall}</BarButton>}
        {extras.map((x) => <BarButton hot={x} kind="extra" onClick={() => open(x)}>{NAMES[x]}</BarButton>)}
        {o.mods && modButton(o.mods)}
        <BarButton kind="more" onClick={() => open('settings')}>{say('more')}</BarButton>
        {() => tab.value === 'hero' && <BarButton hot="press" kind="next" onClick={on}>{say('next')}</BarButton>}
        {id('start', <BarButton hot="start" kind="go" onClick={() => o.start()}>{T.start}</BarButton>)}
      </GameBar>}>
      {() => (tab.value === 'hero' ? <div class="gm-pick">
        {() => <PickPreview art={o.portrait(chosen.hero.value)} name={T.names[chosen.hero.value]} note={T.alike} />}
        {id('heroes', <PickGrid label={T.hero} value={chosen.hero as Signal<string>} columns={12} items={CAST.map((h) => ({ value: h, label: T.names[h], art: o.portrait(h) }))} />)}
        <div class="gm-lines">{id('levels', <OptionRow hot="line1" label={T.level} value={chosen.level} options={LEVELS.map((_, value) => ({ value, label: T[LEVEL[value]!] }))} />)}</div>
      </div> : <div class="gm-lines">
        {id('racers', dragged(<NumberRow hot="line1" label={T.many} value={chosen.racers} min={RACERS.least} max={RACERS.most} step={1} text={T.racers} />, chosen.racers, RACERS.least, RACERS.most, 1))}
        {id('floors', <OptionRow hot="line2" label={T.height} value={chosen.floors} options={HEIGHTS.map((value) => ({ value, label: `${value}` }))} note={o.about} />)}
        {id('limit', <OptionRow hot="line3" label={T.time} value={chosen.limit} options={[{ value: true, label: T.on }, { value: false, label: T.off }]} note={() => (chosen.limit.value ? T.limitOn : T.limitOff)} />)}
      </div>)}
    </GameScreen>
  );
  /** The button belongs to the mods, which hide it and give it the focus back. It only gets a hint here. */
  function modButton(b: HTMLButtonElement): Child {
    const name = (b.dataset.name ??= b.textContent!);
    b.removeAttribute('style'); b.className = ''; b.dataset.hot = 'mods'; b.dataset.kind = 'extra';
    b.replaceChildren((<KeyHint hot="mods" menu={menu} />) as unknown as Node, name);
    return b;
  }

  // ---- the pause and the end ----
  const out = (): Child => home && <GameItem onClick={() => hall.click()}>{T.hall}</GameItem>;
  const Said = ({ names, what }: { names: () => string[]; what: string }) => <p>{() => { named.value; return names().map((n) => <kbd class="gm-cap">{n}</kbd>); }} {what}</p>;
  const Paused = () => (
    <GameScreen menu={menu} title={T.pause} ground="over"><div class="gm-split">
      <GameList label={T.pause}>
        {id('on', <GameItem hot="back" go onClick={o.resume}>{T.resume}</GameItem>)}
        {id('anew', <GameItem hot="anew" sure={say('sure')} onClick={() => o.start()}>{T.anew}</GameItem>)}
        {id('leave', <GameItem hot="other" onClick={o.leave}>{T.settings}</GameItem>)}
        {extras.map((x) => <GameItem hot={x} onClick={() => open(x)}>{NAMES[x]}</GameItem>)}
        {out()}
      </GameList>
      <div class="gm-side climb-keys">{() => (menu.device.value === 'touch' ? null : menu.device.value === 'pad'
        ? <><Said names={() => [pad.cap('lstick')]} what={T.climbStick} /><Said names={() => [io.button('south')]} what={T.twice} /></>
        : <><Said names={() => [io.key('A'), io.key('D')]} what={T.walk} /><Said names={() => [io.key('Space')]} what={T.twice} /><Said names={() => [io.key('W')]} what={T.climb} /><Said names={() => [io.key('S')]} what={T.drop} /><Said names={() => [io.key('M')]} what={T.mute} /></>)}</div>
    </div></GameScreen>
  );
  const Done = () => (
    <GameScreen menu={menu} title={id('result', <span>{o.end.result}</span>)} ground="over"><div class="gm-split">
      <GameList label={T.again}>
        {id('again', <GameItem hot="start" go onClick={() => o.start()}>{T.again}</GameItem>)}
        {id('same', <GameItem hot="anew" onClick={o.same}>{T.same}</GameItem>)}
        {id('other', <GameItem hot="other" onClick={o.leave}>{T.settings}</GameItem>)}
        {out()}
      </GameList>
      {o.end.side}
    </div></GameScreen>
  );
  const PAGES: Record<Page, () => Child> = { title: () => <main id="title"><Title /></main>, paused: () => <section id="pause"><Paused /></section>, done: () => <section id="done" inert={o.end.waits()}><Done /></section>, play: () => null };
  const root = document.getElementById('menus')!;
  render(root, () => <>{() => PAGES[now.value]()}{() => (sheet.value in shows ? <section id="sheet"><Sheets at={sheet.value as Sheet} /></section> : null)}</>);

  // ---- what there is to read beside the buttons: the right stick moves it, and so do these keys ----
  const scrolls = (by: number): void => { if (by) [...root.querySelectorAll('.gm-body,.gm-side,#list')].filter((e) => e.checkVisibility() && e.scrollHeight > e.clientHeight + 1).at(-1)?.scrollBy(0, by); };
  addEventListener('keydown', (e) => { const way = { PageUp: -300, PageDown: 300 }[e.code]; if (way && menu.hears()) { e.preventDefault(); scrolls(way); } });

  return {
    menu,
    /** Another screen of the shell is open. */
    show(to: Page): void { if (to !== 'paused') { goes = false; sheet.value = ''; } now.value = to; },
    /** Once for every picture, instead of `io.look`. */
    look(dt: number): void {
      if (!menu.open.peek() || foreign()) return io.look(dt);
      const was = sheet.peek();
      controls.read();
      if (!menu.open.peek() || foreign()) return;
      if (was) see();
      // The button that opened the settings closes them too.
      if (was && !controls.asking && pad.active && pad.pressed('view')) return shut();
      if (pad.active && menu.hears()) scrolls(pad.right.y * 900 * dt);
      menu.read(dt);
    },
  };
}

/** A bar that says how much is there to be pulled, which the part does not do: from 24 racers to 4 would be twenty presses. */
function dragged(part: Child, value: Signal<number>, min: number, max: number, step: number): Child {
  const bar = (part as HTMLElement).querySelector('output')!;
  const to = (e: PointerEvent): void => { const r = bar.getBoundingClientRect(); value.value = Math.max(min, Math.min(max, min + Math.round(((e.clientX - r.left) / r.width) * (max - min) / step) * step)); };
  bar.addEventListener('pointerdown', (e) => { bar.setPointerCapture(e.pointerId); to(e); });
  bar.addEventListener('pointermove', (e) => { if (bar.hasPointerCapture(e.pointerId)) to(e); });
  return part;
}
