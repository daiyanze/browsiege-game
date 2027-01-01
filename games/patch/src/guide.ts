// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const five = (a: string, b: string, c: string, d: string, e: string): Five => [a, b, c, d, e];
const MAP: Five = ['地图', 'Map', 'Carte', 'Karte', 'Mapa'], FIGHT: Five = ['战斗', 'Battle', 'Combat', 'Kampf', 'Batalha'];
/** The same button does one thing on the map and another in a battle, so each line says where. */
const on = (where: Five, what: Five): Five => what.map((w, i) => `${where[i]}${i === 2 ? '\u00a0: ' : i ? ': ' : '：'}${w}`) as unknown as Five;
const WAIT = on(FIGHT, five('等一会再动', 'wait', 'attendre', 'warten', 'esperar')), GUARD = on(FIGHT, five('防守', 'guard', 'se défendre', 'verteidigen', 'defender')), SIDE = on(FIGHT, five('换站位', 'attack from the other side', 'attaquer de l’autre côté', 'von der anderen Seite angreifen', 'atacar do outro lado'));
export const lines = (): readonly Line[] => [
  ['', five('移动光标', 'move the cursor', 'déplacer le curseur', 'Cursor bewegen', 'mover o cursor'), { keys: '← → ↑ ↓', pad: '{lstick}', touch: null }],
  ['', five('走过去，或者选定', 'go there, or confirm', 'y aller, ou valider', 'dorthin gehen oder bestätigen', 'ir até lá ou confirmar'), { keys: SAY.enter, pad: '{yes}', touch: ['点两下', 'Tap twice', 'Toucher deux fois', 'Zweimal tippen', 'Toque duas vezes'] }],
  ['next', five('下一个英雄，战斗里是下一个敌人', 'next hero, or next foe in a battle', 'héros suivant, ou ennemi suivant en combat', 'nächster Held, im Kampf nächster Gegner', 'próximo herói, ou próximo inimigo na batalha'), { touch: null }], ['prev', five('上一个', 'the one before', 'précédent', 'der vorige', 'o anterior'), { touch: null }],
  ['town', on(MAP, five('进城', 'open the town', 'ouvrir la ville', 'Stadt öffnen', 'abrir a cidade')), { touch: null }], ['hero', on(MAP, five('看英雄', 'see the hero', 'voir le héros', 'Held ansehen', 'ver o herói')), { touch: null }],
  ['find', on(MAP, five('找附近的东西', 'find things nearby', 'chercher autour', 'Dinge in der Nähe suchen', 'procurar por perto')), { touch: null }], ['end', on(MAP, five('结束今天', 'end the day', 'finir le jour', 'Tag beenden', 'terminar o dia')), { touch: null }],
  ['bigger smaller', on(MAP, five('放大缩小', 'zoom', 'zoomer', 'zoomen', 'zoom')), { touch: ['两指开合', 'Pinch', 'Pincer', 'Zwei Finger', 'Dois dedos'] }],
  ['', on(MAP, five('看别处', 'look around', 'regarder ailleurs', 'umsehen', 'olhar em volta')), { keys: SAY.drag, pad: '{rstick}', touch: SAY.drag }],
  ['wait', WAIT, { touch: null }], ['end', WAIT, { keys: null, touch: null }], ['guard', GUARD, { touch: null }], ['hero', GUARD, { keys: null, touch: null }], ['side', SIDE, { touch: null }], ['find', SIDE, { keys: null, touch: null }],
  ['', on(FIGHT, five('选下面的技能', 'use the skills below', 'utiliser les pouvoirs en bas', 'Fähigkeiten unten nutzen', 'usar as habilidades abaixo')), { keys: '1 - 9', pad: null, touch: SAY.tap }], ['town', on(FIGHT, five('选下面的技能', 'use the skills below', 'utiliser les pouvoirs en bas', 'Fähigkeiten unten nutzen', 'usar as habilidades abaixo')), { keys: null, touch: null }],
  ['auto', on(FIGHT, five('自动打', 'let it play by itself', 'laisser jouer seul', 'von selbst spielen lassen', 'jogar sozinho')), { touch: null }], ['flee', on(FIGHT, five('逃走', 'flee', 'fuir', 'fliehen', 'fugir')), { touch: null }],
];
