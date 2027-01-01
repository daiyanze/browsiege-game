// What the page of controls says for every board game. `puts`: pieces are put on the board and not moved.
import { SAY, type Five, type Line } from '../content/inputs';
import type { Words } from './words';
const CURSOR: Five = ['移动选框', 'move the cursor', 'déplacer le curseur', 'Auswahl bewegen', 'mover o cursor'];
const PIECE: Five = ['点棋子', 'Tap a piece', 'Toucher une pièce', 'Figur antippen', 'Toque numa peça'], THERE: Five = ['再点要去的地方，也可以拖过去', 'then tap where it should go, or drag it there', 'puis toucher sa destination, ou la faire glisser', 'dann das Ziel antippen, oder sie dorthin ziehen', 'depois toque no destino, ou arraste até lá'];
const SPOT: Five = ['点棋盘', 'Tap the board', 'Toucher le plateau', 'Brett antippen', 'Toque no tabuleiro'], TWICE: Five = ['看位置，再点一次落子', 'see the spot, tap again to place it', 'voir la place, toucher encore pour poser', 'Stelle sehen, noch einmal tippen setzt', 'ver o lugar, tocar de novo para colocar'];
const ITS: Five = ['点它的按钮', 'Tap its button', 'Toucher son bouton', 'Knopf antippen', 'Toque no botão'];
export const lines = (T: Words, puts: boolean): readonly Line[] => [
  ['move', CURSOR, { touch: null }], ['ok', puts ? T.put : T.ok, { touch: null }], ['', puts ? T.put : T.ok, { keys: SAY.click, pad: null, touch: null }],
  ['', puts ? TWICE : THERE, { keys: null, pad: null, touch: puts ? SPOT : PIECE }],
  ...(puts ? [] : [['drop', T.drop, { touch: null }] as Line]), ['hint', T.hint, { touch: ITS }], ['undo', T.undo, { touch: ITS }],
];
