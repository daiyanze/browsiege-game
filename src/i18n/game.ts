// The game's text in the current language. `T` is replaced as a whole when the language
// changes, so read it when text is shown and never keep a copy.
import { Lang, moveKeys, Vars, fill } from './lang';
import { GameText, game as zh } from './zh';
import { game as en } from './en';
import { game as fr } from './fr';
import { game as de } from './de';
import { game as pt } from './pt';

const ALL: Record<Lang, GameText> = { zh, en, fr, de, pt };

export let lang: Lang = 'zh';
export let T: GameText = zh;
let move = 'W A S D';
/** What is printed on the buttons of the gamepad in use, else null. */
export let pad: Vars | null = null;
export function setPad(names: Vars | null): void {
  pad = names;
}

export async function setLang(l: Lang): Promise<void> {
  const caps = await moveKeys(l);
  lang = l;
  T = ALL[l];
  move = caps.join(' ');
}

/** Fills a text. {move} is always known, and the buttons of a gamepad while one is in use. */
export function say(tpl: string, vars: Vars = {}): string {
  return fill(tpl, { move, ...pad, ...vars });
}

/** A key prompt for Hud.prompt: text, key cap, text. */
export function ask([before, after]: [string, string], key: string, name = ''): string[] {
  return [say(before, { name }), key, say(after, { name })];
}

/** A number with decimals, written the local way. */
export function dec(n: number, digits: number): string {
  return n.toFixed(digits).replace('.', T.decimal);
}
