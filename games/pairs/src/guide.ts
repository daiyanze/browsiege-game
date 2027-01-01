// What the page of controls says, besides the words that the game has already.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
import { T } from './words';
const ITS: Five = ['点它的按钮', 'Tap its button', 'Toucher son bouton', 'Knopf antippen', 'Toque no botão'];
export const lines: readonly Line[] = [
  ['move', ['移动选框', 'move the cursor', 'déplacer le curseur', 'Auswahl bewegen', 'mover o cursor'], { touch: null }],
  ['take', T.take, { touch: null }], ['', T.take, { keys: SAY.click, pad: null, touch: null }],
  ['', ['一个，再点另一个一样的', 'one, then another just like it', 'un onglet, puis un autre identique', 'eins, dann ein gleiches', 'uma, depois outra igual'], { keys: null, pad: null, touch: SAY.tap }],
  ['drop', ['放下', 'put it back', 'reposer', 'zurücklegen', 'devolver'], { touch: null }],
  ['hint', T.hint, { touch: ITS }], ['shuffle', T.shuffle, { touch: ITS }],
];
