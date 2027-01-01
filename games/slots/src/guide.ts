// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
export const lines = (T: { refresh: string; force: string; pin: string; rules: string; lever: string }): readonly Line[] => [
  ['', T.refresh, { keys: ['空格 ↓', 'Space ↓', 'Espace ↓', 'Leertaste ↓', 'Espaço ↓'], pad: '{yes}', touch: null }],
  ['', T.lever, { keys: null, pad: '{rstick}', touch: SAY.drag }],
  ['force', T.force, { keys: SAY.hold, pad: SAY.hold, touch: SAY.hold }],
  ['one two three', T.pin, { pad: null, touch: null }],
  ['', ['选列', 'choose a reel', 'choisir un rouleau', 'Walze wählen', 'escolher um rolo'], { keys: null, pad: '← →', touch: null }],
  ['pin', T.pin, { touch: ['点一下按钮', 'Tap its button', 'Toucher son bouton', 'Knopf antippen', 'Toque no botão'] }],
  ['rules', T.rules, { touch: null }],
];
