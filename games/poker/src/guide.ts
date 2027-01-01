// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const AMOUNT: Five = ['调大小', 'change the amount', 'changer le montant', 'Betrag ändern', 'mudar o valor'], VIEW: Five = ['换视角', 'change the view', 'changer de vue', 'Ansicht wechseln', 'mudar a vista'];
const HOLD_A: Five = ['按住', 'Hold', 'Maintenir', 'Halten', 'Segure'];
export const lines = (T: { fold: string; call: string; raise: string; half: string; full: string; allIn: string }): readonly Line[] => [
  ['fold', T.fold, { pad: '{no}', touch: null }], ['call', T.call, { keys: SAY.space, pad: '{yes}', touch: null }], ['raise', ['加注', 'raise', 'relancer', 'erhöhen', 'aumentar'], { keys: SAY.enter, touch: null }],
  ['', AMOUNT, { keys: '← → ↑ ↓', pad: '{cross}', touch: SAY.drag }],
  ['half', T.half, { touch: null }], ['whole', T.full, { touch: null }],
  ['all', T.allIn, { keys: HOLD_A, pad: HOLD_A, touch: SAY.hold }],
  ['view', VIEW, { touch: null }],
  ['', ['选桌上的按钮', 'use the buttons on the table', 'utiliser les boutons de la table', 'Knöpfe am Tisch benutzen', 'usar os botões da mesa'], { keys: null, pad: null, touch: SAY.tap }],
];
