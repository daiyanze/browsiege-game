// What the page of controls says, besides the words that the title has already.
import { SAY, type Line } from '../../../shared/content/inputs';
import { T } from './words';
export const lines: readonly Line[] = [
  ['left right', ['左右移动', 'move left and right', 'aller à gauche et à droite', 'nach links und rechts', 'ir para os lados'], { keys: SAY.mouse, pad: '{lstick}', touch: SAY.drag }],
  ['', ['开火', 'the guns fire', 'les armes tirent', 'die Waffen feuern', 'as armas atiram'], { keys: ['自动', 'By themselves', 'Toutes seules', 'Von selbst', 'Sozinhas'], pad: ['自动', 'By themselves', 'Toutes seules', 'Von selbst', 'Sozinhas'], touch: ['自动', 'By themselves', 'Toutes seules', 'Von selbst', 'Sozinhas'] }],
  ['one two three', T.choose, { pad: null, touch: null }],
  ['redraw', T.redraw, { touch: null }],
];
