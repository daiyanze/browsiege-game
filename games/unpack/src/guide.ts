// What the page of controls says: the same lines as the title, each with the action whose button it is.
import type { Line } from '../../../shared/content/inputs';
import { S } from './words';
/** In the order of `S.keys` and `S.pad`. Where there is no action, the words before the line say it. */
const KEYS = ['move', '', '', 'reload', 'use', 'buy', '', 'drop', 'jump', 'duck', 'walk', 'look', null, 'score', null];
const PAD = ['move', '', 'fire', 'zoom', 'reload', 'use', 'before after', 'jump', 'duck', 'buy', 'drop', 'look', 'score', null];
const list = (from: [string, string][], acts: (string | null)[], on: 'keys' | 'pad'): Line[] => from.flatMap(([name, does], n): Line[] => {
  const act = acts[n], others = { keys: null, pad: null, touch: null };
  if (act === null || act === undefined) return [];
  return [[act, does, act ? { ...others, [on]: undefined } : { ...others, [on]: name }]];
});
export const lines: readonly Line[] = [
  ...list(S.keys, KEYS, 'keys'), ...list(S.pad, PAD, 'pad'), ['night', S.dark, { touch: null }],
  ...S.thumbs.map(([thumb, does]): Line => ['', does, { keys: null, pad: null, touch: thumb }]),
];
