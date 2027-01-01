// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const AMOUNT: Five = ['调大小', 'change the amount', 'changer le montant', 'Betrag ändern', 'mudar o valor'], VIEW: Five = ['换视角', 'change the view', 'changer de vue', 'Ansicht wechseln', 'mudar a vista'];
const HOLD_A: Five = ['按住', 'Hold', 'Maintenir', 'Halten', 'Segure'], HOLD_Y: Five = ['按住 {north}', 'Hold {north}', 'Maintenir {north}', '{north} halten', 'Segure {north}'];
export const lines = (T: { hit: string; stand: string; double: string; split: string; bet: string; all: string }): readonly Line[] => [
  ['hit', T.hit, { keys: SAY.space, pad: '{yes}', touch: null }], ['stand', T.stand, { pad: '{no}', touch: null }],
  ['double', T.double, { touch: null }], ['split', T.split, { touch: null }],
  ['', T.bet, { keys: SAY.enter, pad: '{yes}', touch: null }], ['', AMOUNT, { keys: '← → ↑ ↓', pad: '{cross}', touch: SAY.drag }],
  ['all', T.all, { keys: HOLD_A, pad: HOLD_Y, touch: SAY.hold }],
  ['view', VIEW, { touch: null }],
  ['', ['选桌上的按钮', 'use the buttons on the table', 'utiliser les boutons de la table', 'Knöpfe am Tisch benutzen', 'usar os botões da mesa'], { keys: null, pad: null, touch: SAY.tap }],
];
