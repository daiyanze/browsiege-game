// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const PICK: Five = ['选动物', 'choose an animal', 'choisir un animal', 'Tier wählen', 'escolher um animal'];
const FRAME: Five = ['移动格子', 'move the frame', 'déplacer le cadre', 'Rahmen bewegen', 'mover o quadro'];
const PUT: Five = ['摆放、选中或拿起', 'place, select or lift', 'poser, choisir ou soulever', 'setzen, wählen oder anheben', 'pôr, escolher ou levantar'];
const DROP: Five = ['取消选择', 'let go of what is chosen', 'annuler le choix', 'Auswahl aufheben', 'cancelar a escolha'];
const UP: Five = ['升级', 'upgrade', 'améliorer', 'verbessern', 'melhorar'], SELL: Five = ['卖掉', 'sell', 'vendre', 'verkaufen', 'vender'];
const CALL: Five = ['提前开始下一波', 'start the next wave early', 'lancer la vague suivante', 'nächste Welle früher starten', 'começar a próxima onda antes'];
const FAST: Five = ['加速', 'faster', 'accélérer', 'schneller', 'acelerar'], LOOK: Five = ['看地图别处', 'look around the map', 'parcourir la carte', 'auf der Karte umsehen', 'olhar pelo mapa'];
export const lines = (): readonly Line[] => [
  ['', PICK, { keys: '1 2 3 4 5 6', pad: null, touch: SAY.tap }], ['before after', PICK, { keys: null, touch: null }],
  ['', FRAME, { keys: '← → ↑ ↓', pad: '{lstick}', touch: null }], ['', PUT, { keys: SAY.enter, pad: '{yes}', touch: SAY.tap }], ['', DROP, { keys: SAY.escape, pad: '{no}', touch: null }],
  ['turn', ['转向', 'turn', 'tourner', 'drehen', 'virar'], { touch: null }], ['raise', UP, { touch: null }], ['sell', SELL, { touch: null }],
  ['call', CALL, { touch: null }], ['', LOOK, { keys: null, pad: '{rstick}', touch: SAY.drag }], ['speed', FAST, { touch: null }],
];
