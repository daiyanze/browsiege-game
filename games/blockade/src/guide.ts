// What the page of controls says: the same lines as the title, each with the action whose button it is.
import { told, type Line } from '../../../shared/content/inputs';
import { T } from './words';
export const lines: readonly Line[] = [
  ...told(T.keys, ['up down', 'left right', 'port starboard', '', '', 'lock', 'zoom', 'eyes', 'one two', 'three', 'refresh', 'first second', 'chart', 'one two three', 'left right', 'up down', '', 'recall', 'score', 'mute', null], 'keys'),
  ...told(T.pad, ['move', 'up down', '', 'zoom', 'eyes', 'fire', 'before after', 'lock', 'refresh', 'first second', 'chart', 'before after', 'fire', 'move', 'up down', 'second', 'score', null], 'pad'),
  ...T.hands.map(([thumb, does]): Line => ['', does, { keys: null, pad: null, touch: thumb }]),
];
