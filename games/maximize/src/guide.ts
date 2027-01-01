// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const SIDES = '← →', UP: Five = ['拿起或放下', 'pick it up or put it back', 'la prendre ou la reposer', 'aufnehmen oder zurücklegen', 'pegar ou devolver'];
export const MENU: Five = ['规则、声音和首页', 'rules, sound and front page', 'règles, son et accueil', 'Regeln, Ton und Startseite', 'regras, som e início'];
const ITS: Five = ['点它的按钮', 'Tap its button', 'Toucher son bouton', 'Knopf antippen', 'Toque no botão'];
export const lines = (T: { play: string; pass: string; hint: string }): readonly Line[] => [
  ['', SAY.cards, { keys: SIDES, pad: '{lstick}', touch: null }],
  ['', UP, { keys: '↑ ↓', pad: '{yes}', touch: SAY.tap }],
  ['play', T.play, { keys: SAY.enter, touch: ITS }],
  ['hint', T.hint, { touch: ITS }],
  ['before after', ['选牌型', 'choose a kind of five', 'choisir la combinaison', 'Fünfer wählen', 'escolher o tipo de cinco'], { keys: '1 2 3 4 5', touch: null }],
  ['pass', T.pass, { pad: '{no}', touch: ITS }],
];
