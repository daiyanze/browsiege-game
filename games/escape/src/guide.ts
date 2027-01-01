// What the page of controls says: the same lines as the title, each with the action whose button it is.
import { SAY, told, type Line } from '../../../shared/content/inputs';
import { T } from './words';
export const lines: readonly Line[] = [
  ...told(T.keys, ['move', '', 'jump', 'use', 'reload', 'shop', ''], 'keys'),
  ...told(T.padKeys, ['move', '', 'fire', 'jump', 'use', 'reload', 'shop', null, ''], 'pad'),
  ...T.fingers.map(([thumb, does]): Line => ['', does, { keys: null, pad: null, touch: thumb }]),
  ['ready', T.shop.ready, { touch: null }], ['mute', SAY.mute, { touch: null }],
];
