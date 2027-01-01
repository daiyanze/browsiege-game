// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
export const MENU: Five = ['规则、声音和首页', 'rules, sound and front page', 'règles, son et accueil', 'Regeln, Ton und Startseite', 'regras, som e início'];
const ITS: Five = ['点它的按钮', 'Tap its button', 'Toucher son bouton', 'Knopf antippen', 'Toque no botão'];
const LIFT: Five = ['拿起，再按一次打出', 'pick it up, again to discard it', 'la prendre, encore pour la rejeter', 'aufnehmen, noch einmal zum Abwerfen', 'pegar, de novo para descartar'];
export const lines = (T: { drop: string; pass: string; hint: string; calls: Record<string, string> }): readonly Line[] => [
  ['', ['选牌', 'choose a tile', 'choisir une tuile', 'Stein wählen', 'escolher uma peça'], { keys: '← →', pad: '{lstick}', touch: null }],
  ['', LIFT, { keys: SAY.enter, pad: '{yes}', touch: null }], ['', ['拿起，再点一次打出', 'pick it up, tap again to discard it', 'la prendre, toucher encore pour la rejeter', 'aufnehmen, noch einmal tippen zum Abwerfen', 'pegar, tocar de novo para descartar'], { keys: null, pad: null, touch: ['点一张牌', 'Tap a tile', 'Toucher une tuile', 'Stein antippen', 'Toque numa peça'] }],
  ['play', T.drop, { keys: null, touch: null }],
  ['', `${Object.values(T.calls).join(' / ')} / ${T.pass}`, { keys: '↑ ↓', pad: '↑ ↓', touch: ITS }],
  ['', T.pass, { keys: null, pad: '{no}', touch: null }],
  ['hint', T.hint, { touch: ITS }],
];
