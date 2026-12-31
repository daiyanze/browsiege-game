// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', ['走，连按两下跑', 'walk, tap twice to run', 'marcher, deux fois pour courir', 'laufen, zweimal tippen zum Rennen', 'andar, dois toques para correr'], { touch: SAY.left }],
  ['hit', ['打，按住攒气', 'hit, hold to charge', 'frapper, maintenir pour charger', 'schlagen, halten lädt auf', 'bater, segure para carregar']],
  ['jump', ['跳，按住上或下再按是侧闪', 'jump, with up or down a sidestep', 'sauter, avec haut ou bas un pas de côté', 'springen, mit hoch oder runter zur Seite', 'pular, com cima ou baixo desvia']],
  ['trick', ['绝活，加上或下是另外两招', 'special, up or down makes two more', 'spécial, haut ou bas en donne deux autres', 'Spezial, mit hoch oder runter zwei weitere', 'especial, com cima ou baixo há mais dois']],
  ['over', ['超频，攒满两格能用', 'overclock, with two full bars', 'surcadencer, avec deux barres pleines', 'übertakten, mit zwei vollen Balken', 'acelerar, com duas barras cheias']],
  ['item', ['用道具', 'use the item', 'utiliser l’objet', 'Item benutzen', 'usar o item'], { touch: ['道具', 'Item', 'Objet', 'Item', 'Item'] }],
  ['swap', ['换道具', 'swap items', 'changer d’objet', 'Item wechseln', 'trocar de item']],
  ['hit jump', ['震开身边的人，花一点血', 'shove everyone away for a little health', 'repousser tout le monde, coûte un peu de vie', 'alle wegstoßen, kostet etwas Leben', 'afastar todos, custa um pouco de vida']],
];
