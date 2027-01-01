// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', ['走，向下穿过平台', 'walk, down to drop through', 'marcher, vers le bas pour descendre', 'laufen, nach unten zum Durchfallen', 'andar, para baixo para descer'], { touch: SAY.left }],
  ['jump', ['跳，能跳两次', 'jump, twice in a row', 'sauter, deux fois de suite', 'springen, auch zweimal', 'pular, até duas vezes'], { touch: SAY.jump }],
  ['hit', ['打，按住蓄力，可加上下', 'hit, hold to charge, add up or down', 'frapper, maintenir pour charger, avec haut ou bas', 'schlagen, halten lädt auf, dazu hoch oder runter', 'bater, segure para carregar, com cima ou baixo']],
  ['trick', ['绝活', 'special', 'spécial', 'Spezial', 'especial'], { touch: ['绝活', 'Special', 'Spécial', 'Spezial', 'Especial'] }],
  ['jump', ['掉出去后，跳两次再按是回场', 'after a fall, once more after two jumps gets you back', 'après une chute, encore une fois après deux sauts pour revenir', 'nach einem Sturz bringt der dritte Sprung zurück', 'depois de cair, o terceiro pulo traz você de volta'], { keys: null, touch: SAY.jump }],
  ['up trick', ['掉出去后回场', 'get back after a fall', 'revenir après une chute', 'nach einem Sturz zurück', 'voltar depois de cair'], { pad: null, touch: null }],
  ['guard', ['举盾，空中是闪避', 'shield, or dodge in the air', 'bouclier, esquive en l’air', 'Schild, in der Luft ausweichen', 'escudo, no ar é esquiva']],
];
