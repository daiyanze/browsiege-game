// What the page of controls says: the same lines as the title, each with the action whose button it is.
import { told, type Line } from '../../../shared/content/inputs';
import { S } from './words';
export const lines: readonly Line[] = [
  ...told(S.keys, ['move', '', '', 'reload', 'use', 'buy', '', 'drop', 'jump', 'duck', 'walk', 'look', null, 'score', null], 'keys'),
  ...told(S.pad, ['move', '', 'fire', 'zoom', 'reload', 'use', 'before after', 'jump', 'duck', 'buy', 'drop', 'look', 'score', null], 'pad'),
  ['night', S.dark, { touch: null }],
  ...S.thumbs.map(([thumb, does]): Line => ['', does, { keys: null, pad: null, touch: thumb }]),
];
