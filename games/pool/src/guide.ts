// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const KEEP: Five = ['按住', 'Hold', 'Maintenir', 'Halten', 'Segure'];
type Told = readonly (readonly [readonly string[], string])[];
export const lines = (T: { keys: Told; pads: readonly (readonly [string, string])[]; white: string; power: string; spin: string; lift: string; fine: string; push: string }): readonly Line[] => {
  const aim = T.keys[0]![1];
  return [
    ['', aim, { keys: T.keys[0]![0][0], pad: '{lstick}', touch: SAY.drag }], ['turnL turnR', aim, { pad: null, touch: null }],
    ['', T.keys[1]![1], { keys: T.keys[1]![0][0], pad: null, touch: null }], ['shoot', T.pads[2]![1], { keys: KEEP, pad: null, touch: null }], ['shoot', T.pads[2]![1], { keys: null, touch: null }],
    ['slow turnL turnR', T.keys[2]![1], { pad: null, touch: null }], ['fineL fineR', T.keys[2]![1], { keys: null, touch: null }],
    ['spinU spinL spinD spinR', T.keys[6]![1], { pad: null, touch: null }], ['', T.keys[6]![1], { keys: null, pad: '{rstick}', touch: SAY.drag }],
    ['lift lower', T.keys[5]![1], { touch: null }],
    ['tiltU tiltD', ['3D 里抬头低头', 'look up or down in 3D', 'regarder plus haut ou plus bas en 3D', 'in 3D höher oder tiefer schauen', 'olhar mais alto ou mais baixo em 3D'], { pad: null, touch: null }],
    ['', T.keys[4]![1], { keys: T.keys[4]![0][0], pad: null, touch: null }],
    ['middle', ['打点回到正中', 'spin back to the middle', 'effet remis au centre', 'Effet zurück zur Mitte', 'efeito de volta ao meio'], { touch: null }],
    ['push', T.push, { touch: null }], ['view', T.keys[3]![1], { touch: null }],
    ['place', T.white, { keys: null, pad: '{lstick}', touch: SAY.drag }],
  ];
};
