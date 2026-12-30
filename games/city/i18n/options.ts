// The options page's text in the current language. Works like game.ts.
import { Lang, moveKeys, Vars, fill } from './lang';
import { OptionsText, options as zh } from './zh';
import { options as en } from './en';
import { options as fr } from './fr';
import { options as de } from './de';
import { options as pt } from './pt';

const ALL: Record<Lang, OptionsText> = { zh, en, fr, de, pt };

export let O: OptionsText = zh;
let keys = '';

export async function setLang(l: Lang): Promise<void> {
  const caps = await moveKeys(l);
  O = ALL[l];
  keys = caps.map((c) => `[${c}]`).join('');
}

export function say(tpl: string, vars: Vars = {}): string {
  return fill(tpl, { moveKeys: keys, ...vars });
}
