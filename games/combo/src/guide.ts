// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', SAY.move, { touch: SAY.drag }],
  ['1 2 3 4', ['放技能', 'use a skill', 'lancer une compétence', 'Fähigkeit benutzen', 'usar uma habilidade'], { touch: ['点下面的按钮', 'Buttons below', 'Boutons du bas', 'Knöpfe unten', 'Botões de baixo'] }],
  ['drop', ['丢掉手里的键帽', 'drop your keycaps', 'lâcher les touches', 'Tasten ablegen', 'largar as teclas'], { touch: ['丢掉', 'Drop', 'Lâcher', 'Ablegen', 'Largar'] }],
];
