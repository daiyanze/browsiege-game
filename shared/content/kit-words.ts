// What a game says when something from the lobby goes off by itself (kit.ts).
type Five = Record<string, string>;
const SAYS: Record<'heal' | 'again', Five> = {
  heal: { zh: '贴上了创可贴', en: 'Plaster on!', fr: 'Pansement !', de: 'Pflaster drauf!', pt: 'Curativo!' },
  again: { zh: '换上了备用电池', en: 'Spare battery in!', fr: 'Pile changée !', de: 'Ersatzbatterie drin!', pt: 'Pilha trocada!' },
};
export const wentOff = (what: 'heal' | 'again', lang: string): string => SAYS[what][lang.slice(0, 2)] ?? SAYS[what].en;
const BROUGHT: Five = { zh: '带了大厅的东西：{who}', en: 'Brought something from the lobby: {who}', fr: 'Avec un objet du hall : {who}', de: 'Mit etwas aus der Halle: {who}', pt: 'Com algo do saguão: {who}' };
/** So that everybody knows who has something along. */
export const brought = (who: string[], lang: string): string => (BROUGHT[lang.slice(0, 2)] ?? BROUGHT.en).replace('{who}', who.join(lang.startsWith('zh') ? '、' : ', '));
