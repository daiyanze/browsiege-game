// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', SAY.move, { touch: SAY.left }],
  ['hit', ['打', 'hit', 'frapper', 'schlagen', 'bater'], { keys: SAY.click, touch: ['最大的按钮', 'The biggest button', 'Le plus grand bouton', 'Der größte Knopf', 'O maior botão'] }],
  ['m0 m1 m2', ['技能和大招，朝鼠标放', 'skills and the big one, towards the mouse', 'compétences et la grande, vers la souris', 'Fähigkeiten und die große, zur Maus hin', 'habilidades e a maior, na direção do mouse'], { pad: null, touch: null }],
  ['s0 s1 s2', ['技能和大招，自己找目标', 'skills and the big one, aimed by themselves', 'compétences et la grande, visées toutes seules', 'Fähigkeiten und die große, zielen von selbst', 'habilidades e a maior, miram sozinhas'], { pad: null, touch: null }],
  ['s0 s1 s2', ['技能和大招，按住瞄准，松开放出', 'skills and the big one, hold to aim, let go to use', 'compétences et la grande, maintenir pour viser, relâcher', 'Fähigkeiten und die große, halten zum Zielen, loslassen', 'habilidades e a maior, segure para mirar e solte'], { keys: null, touch: ['带图的按钮', 'Buttons with a picture', 'Boutons illustrés', 'Knöpfe mit Bild', 'Botões com figura'] }],
  ['', SAY.aim, { pad: '{rstick}' }],
  ['one two', ['升级时选一个', 'pick one when you level up', 'choisir en montant de niveau', 'beim Aufsteigen auswählen', 'escolher ao subir de nível'], { touch: null }],
  ['shop', ['商店', 'shop', 'boutique', 'Laden', 'loja'], { touch: null }],
  ['home', ['回家', 'go home', 'rentrer', 'nach Hause', 'voltar para casa'], { touch: null }],
  ['come back boss', ['叫队友：来、退、打首领', 'call friends: come, fall back, the boss', 'appeler : venez, repli, le boss', 'rufen: herkommen, zurück, der Boss', 'chamar: venham, recuem, o chefe'], { pad: null, touch: null }],
  ['one two boss', ['平时叫队友：来、退、打首领', 'otherwise call friends: come, fall back, the boss', 'sinon appeler : venez, repli, le boss', 'sonst rufen: herkommen, zurück, der Boss', 'ou chamar: venham, recuem, o chefe'], { keys: null, touch: null }],
];
