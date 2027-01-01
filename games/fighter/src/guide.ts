// What the page of controls says, in five languages.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
import { T } from './words';
const move: Five = ['走，连按两下跑；跳、蹲', 'walk, twice to run; jump, crouch', 'marcher, deux fois pour courir ; sauter, s’accroupir', 'gehen, zweimal zum Rennen; springen, ducken', 'andar, duas vezes para correr; pular, agachar'];
const NAMES = { light: ['轻击', 'light', 'léger', 'leicht', 'leve'], heavy: ['重击', 'heavy', 'fort', 'hart', 'forte'], trick: ['绝活', 'special', 'technique', 'Spezial', 'especial'], roll: ['翻滚', 'roll', 'roulade', 'Rolle', 'rolar'], super: ['大招', 'super', 'super', 'Super', 'super'] } as const satisfies Record<string, Five>;
const BLOWS = ['light', 'heavy', 'trick', 'roll', 'super'] as const;
const two: Five = ['玩家 2：', 'Player 2: ', 'Joueur 2 : ', 'Spieler 2: ', 'Jogador 2: '];
const second = (w: Five): Five => two.map((s, n) => s + w[n]) as unknown as Five;
export const lines: readonly Line[] = [
  ['move', move, { touch: SAY.left }],
  ['jump', SAY.jump, { touch: null }],
  ...BLOWS.map((b): Line => [b, NAMES[b], { touch: T[b] }]),
  ['', ['防守', 'block', 'se protéger', 'blocken', 'defender'], { keys: ['往后', 'Back', 'Arrière', 'Zurück', 'Para trás'], pad: ['往后', 'Back', 'Arrière', 'Zurück', 'Para trás'], touch: ['往后', 'Back', 'Arrière', 'Zurück', 'Para trás'] }],
  ['up2 left2 down2 right2', second(move), { pad: null, touch: null }],
  ...BLOWS.map((b): Line => [`${b}2`, second(NAMES[b]), { pad: null, touch: null }]),
];
