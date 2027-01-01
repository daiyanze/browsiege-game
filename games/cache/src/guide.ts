// What the page of controls says, besides the words that the game has already.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
import { T } from './words';
const ITS: Five = ['点它的按钮', 'Tap its button', 'Toucher son bouton', 'Knopf antippen', 'Toque no botão'];
const SWAP: Five = ['和旁边那颗交换', 'swap it with its neighbour', 'l’échanger avec sa voisine', 'mit dem Nachbarn tauschen', 'trocar com a vizinha'];
export const lines: readonly Line[] = [
  ['move', ['移动选框，选中后往那边交换', 'move the cursor, or swap that way once one is taken', 'déplacer le curseur, ou échanger de ce côté', 'Auswahl bewegen, mit Stein: dorthin tauschen', 'mover o cursor, ou trocar para esse lado'], { touch: null }],
  ['pick', T.pick, { touch: null }], ['', SWAP, { keys: ['鼠标拖动', 'Drag with the mouse', 'Glisser à la souris', 'Mit der Maus ziehen', 'Arraste com o mouse'], pad: null, touch: ['往旁边划', 'Swipe to one side', 'Glisser sur le côté', 'Zur Seite wischen', 'Deslize para o lado'] }],
  ['', SWAP, { keys: null, pad: null, touch: ['点两颗挨着的', 'Tap two neighbours', 'Toucher deux voisines', 'Zwei Nachbarn antippen', 'Toque em duas vizinhas'] }],
  ['drop', T.stop, { touch: null }], ['skill', T.skill, { touch: ITS }], ['hint', T.hint, { touch: ITS }],
];
