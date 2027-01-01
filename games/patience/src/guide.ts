// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
export const lines = (T: { undo: string; hint: string }): readonly Line[] => [
  ['', SAY.cards, { keys: '← → ↑ ↓', pad: '{lstick}', touch: null }],
  ['', ['自动走到能放的地方', 'move it where it fits', 'la jouer où elle va', 'dorthin ziehen, wo sie passt', 'jogar onde couber'], { keys: SAY.enter, pad: '{yes}', touch: SAY.tap }],
  ['lift', ['拿起来自己放', 'pick it up and place it yourself', 'la prendre et la poser soi-même', 'aufnehmen und selbst ablegen', 'pegar e pôr você mesmo'], { keys: SAY.space, touch: SAY.drag }],
  ['undo', T.undo, { pad: '{no}', touch: null }], ['hint', T.hint, { touch: null }],
];
