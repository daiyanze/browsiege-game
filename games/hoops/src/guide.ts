// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', ['跑', 'run', 'courir', 'laufen', 'correr'], { touch: SAY.left }],
  ['shoot', ['按住投篮，轻点假动作；防守时盖帽，抢板', 'hold to shoot, tap to fake; on defence block or rebound', 'maintenir : tir, toucher : feinte ; en défense, contre ou rebond', 'halten: Wurf, tippen: Finte; hinten blocken, Rebound', 'segure: arremesso, toque: finta; na defesa, toco ou rebote'], { touch: ['投', 'Shoot', 'Tir', 'Wurf', 'Arremesso'] }],
  ['pass', ['传球，队友拿球时要球；防守时抢断', 'pass, or call for the ball; on defence steal', 'passe, ou demander le ballon ; en défense, interception', 'Pass oder Ball fordern; hinten klauen', 'passe, ou pedir a bola; na defesa, roubar'], { touch: ['传', 'Pass', 'Passe', 'Pass', 'Passe'] }],
  ['drive', ['加方向突破；防守时举手干扰', 'drive where you steer; on defence hands up', 'percer là où vous dirigez ; en défense, mains en l’air', 'durchziehen, wohin du lenkst; hinten Hände hoch', 'infiltrar para onde direcionar; na defesa, mãos ao alto'], { touch: ['突', 'Drive', 'Percée', 'Zug', 'Infiltrar'] }],
  ['guard', ['背身顶人，给队友挡人；防守时贴身，抢板时卡位', 'back your guard down, screen; on defence stay close, box out', 'reculer sur le défenseur, écran ; en défense, coller, barrage', 'mit dem Rücken schieben, Block; hinten eng decken, ausboxen', 'empurrar de costas, corta-luz; na defesa, colar, proteger o rebote'], { touch: ['顶', 'Post', 'Dos', 'Rücken', 'Costas'] }],
];
