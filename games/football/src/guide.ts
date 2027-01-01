// What the page of controls says, in five languages.
import { SAY, type Line } from '../../../shared/content/inputs';
export const lines: readonly Line[] = [
  ['move', ['跑', 'run', 'courir', 'laufen', 'correr'], { touch: SAY.left }],
  ['pass', ['传球；没球时按住逼抢', 'pass; without the ball hold to press', 'passe ; sans ballon, maintenir pour presser', 'Pass; ohne Ball halten zum Pressen', 'passe; sem a bola, segure para pressionar']],
  ['shoot', ['射门，按住加力；没球时叫队友一起抢', 'shoot, hold for power; without the ball teammates help', 'tir, maintenir pour la force ; sans ballon, l’équipe aide', 'Schuss, halten für Kraft; ohne Ball helfen Mitspieler', 'chute, segure para dar força; sem a bola, o time ajuda']],
  ['lob', ['长传，按住加力；没球时铲球', 'long ball, hold for power; without the ball slide', 'long ballon, maintenir pour la force ; sans ballon, tacle', 'langer Ball, halten für Kraft; ohne Ball grätschen', 'bola longa, segure para dar força; sem a bola, carrinho']],
  ['through', ['直塞', 'through ball', 'passe en profondeur', 'Steilpass', 'enfiada'], { touch: null }],
  ['through', ['直塞；没球时换人', 'through ball; without the ball switch player', 'passe en profondeur ; sans ballon, changer de joueur', 'Steilpass; ohne Ball Spieler wechseln', 'enfiada; sem a bola, trocar de jogador'], { keys: null, pad: null }],
  ['swap', ['换人', 'switch player', 'changer de joueur', 'Spieler wechseln', 'trocar de jogador'], { touch: null }],
  ['sprint', ['冲刺', 'sprint', 'sprinter', 'sprinten', 'correr mais']],
  ['', ['球队打法：防守、均衡、进攻', 'team: defend, balanced, attack', 'équipe : défense, équilibre, attaque', 'Team: defensiv, normal, offensiv', 'time: defesa, equilíbrio, ataque'], { keys: '1 2 3', pad: '← ↑ →' }],
];
