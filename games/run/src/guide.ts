// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', ['走，朝上瞄，蹲下', 'walk, aim up, crouch', 'marcher, viser en haut, s’accroupir', 'laufen, nach oben zielen, ducken', 'andar, mirar para cima, agachar'], { touch: SAY.left }],
  ['fire', ['开火，按住连发', 'shoot, hold to keep firing', 'tirer, maintenir pour continuer', 'schießen, halten für Dauerfeuer', 'atirar, segure para continuar']],
  ['jump', SAY.jump],
  ['bomb', ['刷新弹', 'F5 bomb', 'bombe F5', 'F5-Bombe', 'bomba F5'], { touch: ['弹', 'Bomb', 'Bombe', 'Bombe', 'Bomba'] }],
  ['enter', ['上下车', 'get in or out', 'monter, descendre', 'ein- und aussteigen', 'entrar e sair']],
  ['hold', ['站着瞄准', 'stand and aim', 'viser sans bouger', 'im Stehen zielen', 'mirar parado'], { touch: ['轻推左手', 'Left thumb, lightly', 'Pouce gauche, un peu', 'Linker Daumen, leicht', 'Polegar esquerdo, de leve'] }],
  ['down jump', ['跳下平台', 'drop off a ledge', 'descendre d’une plateforme', 'von der Plattform fallen', 'descer da plataforma'], { pad: '{lstick}↓', touch: ['往下推再按“跳”', 'Down, then “Jump”', 'Vers le bas, puis « Saut »', 'Runter, dann „Sprung“', 'Para baixo e “Pulo”'] }],
];
