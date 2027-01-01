// The game's text in the current language. `T` is replaced as a whole when the language
// changes, so read it when text is shown and never keep a copy.
import { Lang, Vars, fill, keyNames } from './lang';
import { GameText, game as zh } from './zh';
import { game as en } from './en';
import { game as fr } from './fr';
import { game as de } from './de';
import { game as pt } from './pt';

const ALL: Record<Lang, GameText> = { zh, en, fr, de, pt };

export let lang: Lang = 'zh';
export let T: GameText = zh;
/** What is printed on a key. */
export let keyName = (code: string): string => code;
let codes: Record<string, string> = {};
/** What the keys of the player are called, by what they do. {move} are the four to walk with. */
let named: Vars = {};
export function setKeys(now: Record<string, string>): void {
  codes = { ...now };
  named = Object.fromEntries(Object.entries(codes).map(([act, code]) => [act, keyName(code)]));
  named.move = ['up', 'left', 'down', 'right'].map((act) => named[act]).join(' ');
}
/** What is printed on the buttons of the gamepad in use, else null. */
export let pad: Vars | null = null;
export function setPad(names: Vars | null): void {
  pad = names;
}

export async function setLang(l: Lang): Promise<void> {
  const names = await keyNames(l);
  lang = l;
  T = ALL[l];
  keyName = names;
  setKeys(codes);
}

/** Fills a text. The keys are always known, such as {move} and {use}, and the buttons of a gamepad while one is in use. */
export function say(tpl: string, vars: Vars = {}): string {
  return fill(tpl, { ...named, ...pad, ...vars });
}

/** A key prompt for Hud.prompt: text, key cap, text. */
export function ask([before, after]: [string, string], key: string, name = ''): string[] {
  return [say(before, { name }), key, say(after, { name })];
}

/** A number with decimals, written the local way. */
export function dec(n: number, digits: number): string {
  return n.toFixed(digits).replace('.', T.decimal);
}
