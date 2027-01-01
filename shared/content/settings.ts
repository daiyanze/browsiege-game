// The page of settings that every game can have: how loud, whether it shakes, and other keys, in five languages. What is
// set in the lobby for all games comes on top. The language is that of the page, so it is not asked for here.
import { Settings, kept, type Controls, type Host } from '../engine';
import { musicHere } from './music';
import { saving } from './saving';

type Lang = 'zh' | 'en' | 'fr' | 'de' | 'pt';
interface Words { title: string; sound: string; music: string; muted: string; rumble: string; reset: string; close: string; less: string; more: string; pad: string }
export const SETTING_WORDS: Record<Lang, Words> = {
  zh: { title: '设置', sound: '音量', music: '音乐', muted: '静音', rumble: '震动', reset: '恢复默认', close: '好了', less: '小一点', more: '大一点', pad: '手柄' },
  en: { title: 'Settings', sound: 'Volume', music: 'Music', muted: 'Mute', rumble: 'Rumble', reset: 'Reset', close: 'Done', less: 'Quieter', more: 'Louder', pad: 'gamepad' },
  fr: { title: 'Réglages', sound: 'Volume', music: 'Musique', muted: 'Muet', rumble: 'Vibrations', reset: 'Réinitialiser', close: 'Terminé', less: 'Moins fort', more: 'Plus fort', pad: 'manette' },
  de: { title: 'Einstellungen', sound: 'Lautstärke', music: 'Musik', muted: 'Stumm', rumble: 'Vibration', reset: 'Zurücksetzen', close: 'Fertig', less: 'Leiser', more: 'Lauter', pad: 'Gamepad' },
  pt: { title: 'Configurações', sound: 'Volume', music: 'Música', muted: 'Mudo', rumble: 'Vibração', reset: 'Restaurar', close: 'Pronto', less: 'Mais baixo', more: 'Mais alto', pad: 'controle' },
};

declare global { interface Window { lobbyTuned?: { games?: unknown; buzz?: unknown; keys?: Record<string, unknown> }; ownTune?: boolean; ownKeys?: boolean; tuned?: { settings: Settings; sounds: { level: number }[] } } }
const WALK: Record<string, string> = { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD' };
/** What the player has set in the lobby, for a game that is open inside of it. */
export function lobby(): Host {
  if (document.documentElement.dataset.hall !== 'lobby:') return {};
  let set = window.lobbyTuned;
  try { set ??= JSON.parse(localStorage.getItem('lobby') ?? '{}') ?? {}; } catch { /* As it comes. */ }
  const { games, buzz, keys } = set ?? {}, own = Object.entries(WALK).filter(([does, code]) => typeof keys?.[does] === 'string' && keys[does] !== code);
  return { ...(typeof games === 'number' && games >= 0 && games <= 10 ? { volume: games / 10 } : {}), ...(buzz === false ? { rumble: false } : {}), ...saving(), keys: Object.fromEntries(own.map(([does]) => [does, keys![does] as string])) };
}

/**
 * The settings of a game with the key `id`, kept beside its save. Make them before the `Shell`, give it `front` and `close`,
 * and call `page` after. `heard` plays something, so that one hears how loud it is now. `old` is for a game that was muted in its own
 * save before it had settings; it counts until something is set here.
 */
export function gameSettings(id: string, sounds: { level: number }[], heard: () => void, old: { muted?: boolean } = {}) {
  // The lobby's own ways to change a game that knows nothing of it are not needed here, or everything would count twice.
  window.ownTune = true;
  const music = musicHere();
  const settings = new Settings(`${id}-settings`, { sounds, music: music ? [music] : [], usual: { fps: 0, sharp: 2 }, change: (what) => { if (what === 'sound') heard(); else if (what === 'music') music?.taste(); } });
  if (old.muted && !('muted' in kept(`${id}-settings`))) settings.muted = true;
  settings.host(lobby());
  // For test/settings.mjs.
  window.tuned = { settings, sounds };
  // The lobby writes while the game is open.
  addEventListener('storage', (e) => { if (e.key === 'lobby') settings.host(lobby()); });
  return Object.assign(settings, {
    /** Puts the page into the document. `acts` are the actions that may get another key, with their names: none for a game in which the page of controls is for that, and then `reset` leaves the keys alone. `shakes` is for a game that shakes the phone or the gamepad. */
    page(controls: Controls<any>, acts: Record<string, string>, shakes = false): void {
      const said: (() => void)[] = [], t = (): Words => SETTING_WORDS[document.documentElement.lang.slice(0, 2).toLowerCase() as Lang] ?? SETTING_WORDS.en, root = document.createElement('section'), rows = document.createElement('div'), foot = document.createElement('div'), h = document.createElement('h2');
      /** Writes it now, and anew in games that change their language while they are open. */
      const say = (write: () => void): void => { said.push(write); write(); };
      const make = (tag: string, data: Record<string, string>, label?: keyof Words, text = ''): HTMLElement => { const e = document.createElement(tag); Object.assign(e.dataset, data); if (label) say(() => e.setAttribute('aria-label', t()[label])); e.textContent = text; return e; };
      const named = (e: HTMLElement, name: keyof Words): HTMLElement => { say(() => { e.textContent = t()[name]; }); return e; };
      const line = (b: HTMLElement, on: string, ...what: HTMLElement[]) => { const d = document.createElement('div'), s = document.createElement('span'); d.className = 'set-line'; d.dataset.if = on; s.append(...what); d.append(b, s); return d; };
      const onOff = (what: 'muted' | 'rumble') => { const b = make('button', { set: what }, what); b.className = 'set-switch'; return line(named(make('b', {}), what), what, b); };
      root.id = 'settings'; root.className = 'settings'; root.hidden = true;
      named(h, 'title');
      rows.className = 'set-rows';
      rows.append(
        line(named(make('b', {}), 'sound'), 'sound', make('button', { set: 'sound', by: '-1' }, 'less', '−'), make('output', { set: 'sound' }), make('button', { set: 'sound', by: '1' }, 'more', '+')),
        ...(music ? [line(named(make('b', {}), 'music'), 'music', make('button', { set: 'music', by: '-1' }, 'less', '−'), make('output', { set: 'music' }), make('button', { set: 'music', by: '1' }, 'more', '+'))] : []),
        onOff('muted'), ...(shakes ? [onOff('rumble')] : []),
        ...Object.entries(acts).map(([act, name]) => line(make('b', {}, undefined, name), 'keys', make('button', { ask: act }), make('button', { ask: act, on: 'pad', if: 'pad' }))),
      );
      foot.className = 'set-row';
      const reset = named(make('button', Object.keys(acts).length ? { do: 'reset' } : {}), 'reset');
      if (!reset.dataset.do) reset.addEventListener('click', () => { settings.muted = false; settings.rumble = true; settings.sound = 1; settings.music = 1; });
      foot.append(reset, named(make('button', { do: 'close', first: '' }), 'close'));
      root.append(h, rows, foot);
      document.body.append(root);
      new MutationObserver(() => said.forEach((write) => write())).observe(document.documentElement, { attributeFilter: ['lang'] });
      settings.attach(root, controls);
      // The lobby moves its keys itself in a game in which nobody walks by key, see lobby/src/tune.ts.
      window.ownKeys = controls.keys('left').length > 0;
    },
  });
}
