// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const LEFT: Five = ['左半边', 'Left half', 'Moitié gauche', 'Linke Hälfte', 'Metade esquerda'], RIGHT: Five = ['右半边', 'Right half', 'Moitié droite', 'Rechte Hälfte', 'Metade direita'];
const PULL: Five = ['按住右半边再松开', 'Hold the right half, let go', 'Maintenir à droite, lâcher', 'Rechts halten, loslassen', 'Segure à direita e solte'];
export const lines = (T: Record<'left' | 'right' | 'plunge' | 'push' | 'pushL' | 'pushR' | 'eye', string>): readonly Line[] => [
  ['left', T.left, { touch: LEFT }], ['right', T.right, { touch: RIGHT }], ['plunge', T.plunge, { touch: PULL }],
  ['push', T.push, { touch: SAY.tap }], ['pushL', T.pushL, { pad: null, touch: null }], ['pushR', T.pushR, { pad: null, touch: null }],
  ['eye', T.eye, { touch: SAY.tap }],
];
