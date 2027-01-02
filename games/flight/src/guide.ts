// What the page of controls says. Called anew each time, because the language can change.
import { SAY, type Five, type Line } from '../../../shared/content/inputs';
const ROLL: Five = ['掷骰子，或让选中的飞机出发', 'roll, or send off the chosen plane', 'lancer, ou faire partir l’avion choisi', 'würfeln oder das gewählte Flugzeug losschicken', 'jogar o dado ou enviar o avião escolhido'];
const PLANE: Five = ['选飞机', 'choose a plane', 'choisir un avion', 'Flugzeug wählen', 'escolher um avião'];
const STRAIGHT: Five = ['直接让那架出发', 'send that plane off at once', 'faire partir cet avion aussitôt', 'dieses Flugzeug sofort losschicken', 'enviar esse avião na hora'];
const TAP: Five = ['点骰子或按钮', 'Tap the die or the button', 'Toucher le dé ou le bouton', 'Würfel oder Knopf antippen', 'Toque no dado ou no botão'], ITSELF: Five = ['点飞机', 'Tap a plane', 'Toucher un avion', 'Flugzeug antippen', 'Toque num avião'];
export const lines = (): readonly Line[] => [
  ['roll', ROLL, { pad: '{yes}', touch: TAP }],
  ['', PLANE, { keys: SAY.arrows, pad: '{lstick}', touch: null }],
  ['', STRAIGHT, { keys: '1 2 3 4', pad: null, touch: ITSELF }],
];
