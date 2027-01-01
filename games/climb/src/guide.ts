// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', ['走，上下爬，向下穿过平台', 'walk, climb, down to drop through', 'marcher, grimper, vers le bas pour descendre', 'laufen, klettern, nach unten zum Durchfallen', 'andar, escalar, para baixo para descer'], { touch: null }],
  ['left right', SAY.move, { keys: null, pad: null, touch: '← →' }],
  ['jump', ['跳，能跳两次', 'jump, twice in a row', 'sauter, deux fois de suite', 'springen, auch zweimal', 'pular, até duas vezes']],
  ['up', ['抓住绳子往上爬', 'grab a rope and climb', 'attraper la corde et grimper', 'Seil greifen und klettern', 'agarrar a corda e escalar'], { keys: null, pad: null }],
];
