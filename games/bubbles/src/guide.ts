// What the page of controls says, besides the words that the title has already.
import { SAY, type Line } from '../../../shared/content/inputs';
import { T } from './words';
export const lines: readonly Line[] = [
  ['move', T.walk, { touch: SAY.left }],
  ['drop', T.drop, { touch: ['大按钮', 'The big button', 'Le grand bouton', 'Der große Knopf', 'O botão grande'] }],
  ['use', T.use, { touch: ['小按钮', 'The small button', 'Le petit bouton', 'Der kleine Knopf', 'O botão pequeno'] }],
  ['skip', ['快进到结束', 'skip to the end', 'passer à la fin', 'zum Ende springen', 'pular para o fim'], { pad: null, touch: null }],
];
