// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', SAY.move, { touch: SAY.left }],
  ['hit', ['砍、采、修，放下建筑', 'hit, gather, mend, put a building down', 'frapper, récolter, réparer, poser', 'schlagen, sammeln, flicken, hinstellen', 'bater, coletar, consertar, colocar'], { keys: SAY.click, touch: ['斧头', 'Axe', 'Hache', 'Axt', 'Machado'] }],
  ['', ['朝哪边，放在哪里', 'where to face and to build', 'où viser et où poser', 'wohin man zielt und baut', 'para onde mirar e construir'], { keys: SAY.mouse, pad: '{rstick}', touch: ['点地面', 'Tap the ground', 'Toucher le sol', 'Boden antippen', 'Toque no chão'] }],
  ['shoot', ['射箭', 'shoot', 'tirer', 'schießen', 'atirar'], { touch: ['弓', 'Bow', 'Arc', 'Bogen', 'Arco'] }],
  ['eat', ['吃', 'eat', 'manger', 'essen', 'comer'], { touch: ['肉', 'Food', 'Repas', 'Essen', 'Comida'] }],
  ['build', ['打开建造和装备', 'open buildings and gear', 'ouvrir bâtiments et équipement', 'Bauen und Ausrüstung öffnen', 'abrir construções e equipamento']],
  ['', ['直接选一种建筑', 'pick a building at once', 'choisir un bâtiment', 'gleich ein Gebäude wählen', 'escolher logo uma construção'], { keys: '1–9 0 -' }],
  ['raise', ['升级建筑，按住拆掉', 'upgrade a building, hold to take it down', 'améliorer, maintenir pour démolir', 'ausbauen, halten reißt ab', 'melhorar, segure para demolir'], { keys: SAY.other, touch: '↑' }],
  ['stop', ['不放了，收起', 'put the building away', 'ranger le bâtiment', 'Gebäude weglegen', 'guardar a construção']],
];
