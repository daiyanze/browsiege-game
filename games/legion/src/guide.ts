// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const PICK: Five = ['选动物', 'choose an animal', 'choisir un animal', 'Tier wählen', 'escolher um animal'];
const FRAME: Five = ['移动格子', 'move the frame', 'déplacer le cadre', 'Rahmen bewegen', 'mover o quadro'];
const PUT: Five = ['摆放、选中或拿起', 'place, select or lift', 'poser, choisir ou soulever', 'setzen, wählen oder anheben', 'pôr, escolher ou levantar'];
const DROP: Five = ['取消选择', 'let go of what is chosen', 'annuler le choix', 'Auswahl aufheben', 'cancelar a escolha'];
const UP: Five = ['升级', 'upgrade', 'améliorer', 'verbessern', 'melhorar'], SELL: Five = ['卖掉', 'sell', 'vendre', 'verkaufen', 'vender'];
const CALL: Five = ['提前开始下一波', 'start the next wave early', 'lancer la vague suivante', 'nächste Welle früher starten', 'começar a próxima onda antes'];
const FAST: Five = ['加速', 'faster', 'accélérer', 'schneller', 'acelerar'], LOOK: Five = ['看地图别处', 'look around the map', 'parcourir la carte', 'auf der Karte umsehen', 'olhar pelo mapa'];
export const lines = (T: { thread: string; boost: string; memory: string }): readonly Line[] => [
  ['', PICK, { keys: '1 2 3 4 5 6', pad: null, touch: SAY.tap }], ['before after', PICK, { keys: null, touch: null }],
  ['', FRAME, { keys: '← → ↑ ↓', pad: '{lstick}', touch: null }], ['', PUT, { keys: SAY.enter, pad: '{yes}', touch: SAY.tap }], ['', DROP, { keys: SAY.escape, pad: '{no}', touch: null }],
  ['raise', UP, { touch: null }], ['sell', SELL, { touch: null }],
  ['drawer', ['打开或收起雇人和升级', 'open or close hiring and upgrades', 'ouvrir ou fermer recrues et améliorations', 'Anheuern und Ausbau öffnen oder schließen', 'abrir ou fechar contratação e melhorias'], { touch: null }],
  ['hire0 hire1 hire2 hire3 hire4 hire5 hire6 hire7', ['雇弹窗', 'hire popups', 'engager des pop-ups', 'Pop-ups anheuern', 'contratar pop-ups'], { pad: null, touch: SAY.tap }],
  ['eco0', T.thread, { pad: null, touch: null }], ['eco1', T.boost, { pad: null, touch: null }], ['eco2', T.memory, { pad: null, touch: null }],
  ['eco3 eco4 eco5', ['强化主机', 'upgrade the host', 'améliorer l’hôte', 'Host ausbauen', 'melhorar o host'], { pad: null, touch: null }],
  ['go', CALL, { touch: null }],
  ['own', ['看自己的路', 'see your own lane', 'voir votre voie', 'eigene Bahn ansehen', 'ver a sua pista'], { pad: null, touch: null }], ['host', ['看主机', 'see the host', 'voir l’hôte', 'Host ansehen', 'ver o host'], { pad: null, touch: null }],
  ['cycle', ['看下一条路', 'see the next lane', 'voir la voie suivante', 'nächste Bahn ansehen', 'ver a próxima pista'], { touch: null }],
  ['', LOOK, { keys: SAY.drag, pad: '{rstick}', touch: SAY.drag }], ['speed', FAST, { touch: null }],
];
