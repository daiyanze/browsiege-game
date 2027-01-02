// What every board game says, in five languages. What is a game's own stands in its src/words.ts, as `BoardWords`.
import type { Position } from './game';

export interface BoardWords {
  title: string; lead: string;
  /** What the two sides are called, such as red and black. The first moves first. */
  sides: [string, string];
  /** A line for every `why` of the rules, such as "Checkmate". Those of a draw have to say that it is one. */
  whys: Record<string, string>;
  rules: { head: string; text: string }[];
  /** For a game with `variants`: what they are, and the name of each. */
  variant?: string; variants?: Record<string, string>;
  /** What a piece is called, where a move has to be chosen by it. */
  piece?(code: number): string;
  /** A move as players write it down. `p` is the board before it. */
  note?(p: Position, move: number): string;
}
export type Lang = 'zh' | 'en' | 'fr' | 'de' | 'pt';
export const LANGS: Lang[] = ['zh', 'en', 'fr', 'de', 'pt'];
export const TONGUES: Record<Lang, string> = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };

const zh = {
  start: '开始', resume: '接着下', hall: '返回列表', levels: ['轻松', '普通', '困难', '两人同屏'], expert: '高手', level: '和谁下', firsts: ['我先走', '对方先走', '轮流先走'], first: '谁先走', rules: '规则', close: '知道了',
  pause: '暂停', paused: '已暂停', on: '继续', give: '认输', draw: '提和', home: '回到首页', again: '再来一局', see: '看棋盘', unsee: '看结果',
  hint: '提示', undo: '悔棋', put: '落子', left: '左', right: '右', up: '上', down: '下', ok: '选子、落子', drop: '放下',
  you: '你', guest: '对手', turn: '轮到你', turnOf: (n: string) => `轮到${n}`, thinks: (n: string) => `${n}在想`, waits: (n: string) => `等${n}走`, asks: '等对方回答',
  check: '将军！', cannot: '这里不能走', which: '变成哪一个？', tap: '再点一次落子',
  askBack: (n: string) => `${n}想悔一步棋`, askDraw: (n: string) => `${n}提和`, yes: '同意', no: '不同意', refused: '对方不同意', took: '悔了一步棋',
  hands: '动物的手',
  won: '你赢了！', lost: (n: string) => `${n}赢了`, even: '和棋', sideWon: (s: string) => `${s}方赢了`, gave: '对方认输', gaveMe: '你认输了', gaveSide: '有一方认输', agreed: '双方同意和棋', moves: (n: number) => `一共 ${n} 步`,
  keys: '{up}{left}{down}{right} 移动，{ok} 选子和落子，{hint} 提示，{undo} 悔棋，{pause} 暂停', touch: '点一下棋子，再点要去的地方，也可以拖过去。', touchPut: '点一下看位置，再点一次落子。',
};
export type Words = typeof zh;
const en: Words = {
  start: 'Start', resume: 'Continue', hall: 'All games', levels: ['Easy', 'Normal', 'Hard', 'Two players'], expert: 'Expert', level: 'Opponent', firsts: ['I go first', 'They go first', 'Take turns'], first: 'Who goes first', rules: 'Rules', close: 'Got it',
  pause: 'Pause', paused: 'Paused', on: 'Resume', give: 'Resign', draw: 'Offer a draw', home: 'Front page', again: 'Play again', see: 'See the board', unsee: 'See the result',
  hint: 'Hint', undo: 'Undo', put: 'Place it', left: 'Left', right: 'Right', up: 'Up', down: 'Down', ok: 'Choose, move', drop: 'Put back',
  you: 'You', guest: 'Opponent', turn: 'Your turn', turnOf: (n) => `${n} to move`, thinks: (n) => `${n} is thinking`, waits: (n) => `Waiting for ${n}`, asks: 'Waiting for an answer',
  check: 'Check!', cannot: 'You can’t move there', which: 'Turn into which piece?', tap: 'Tap again to place it',
  askBack: (n) => `${n} would like to take a move back`, askDraw: (n) => `${n} offers a draw`, yes: 'Agree', no: 'Decline', refused: 'They said no', took: 'One move taken back',
  hands: 'Animal hands',
  won: 'You win!', lost: (n) => `${n} wins`, even: 'Draw', sideWon: (s) => `${s} wins`, gave: 'Your opponent resigned', gaveMe: 'You resigned', gaveSide: 'One side resigned', agreed: 'Draw by agreement', moves: (n) => `${n} move${n === 1 ? '' : 's'} in all`,
  keys: '{up}{left}{down}{right} move, {ok} choose and place, {hint} hint, {undo} undo, {pause} pause', touch: 'Tap a piece, then where it should go, or drag it there.', touchPut: 'Tap to see the spot, tap again to place it.',
};
const fr: Words = {
  start: 'Jouer', resume: 'Reprendre', hall: 'Tous les jeux', levels: ['Facile', 'Normal', 'Difficile', 'À deux'], expert: 'Expert', level: 'Adversaire', firsts: ['Je commence', 'L’autre commence', 'À tour de rôle'], first: 'Qui commence', rules: 'Règles', close: 'Compris',
  pause: 'Pause', paused: 'En pause', on: 'Continuer', give: 'Abandonner', draw: 'Proposer la nulle', home: 'Accueil', again: 'Rejouer', see: 'Voir le plateau', unsee: 'Voir le résultat',
  hint: 'Aide', undo: 'Annuler', put: 'Poser', left: 'Gauche', right: 'Droite', up: 'Haut', down: 'Bas', ok: 'Choisir, jouer', drop: 'Reposer',
  you: 'Vous', guest: 'Adversaire', turn: 'À vous', turnOf: (n) => `Au tour de : ${n}`, thinks: (n) => `${n} réfléchit`, waits: (n) => `En attente de ${n}`, asks: 'En attente d’une réponse',
  check: 'Échec !', cannot: 'Coup impossible ici', which: 'En quelle pièce ?', tap: 'Touchez encore pour poser',
  askBack: (n) => `${n} voudrait reprendre un coup`, askDraw: (n) => `${n} propose la nulle`, yes: 'Accepter', no: 'Refuser', refused: 'Refusé', took: 'Un coup repris',
  hands: 'Mains d’animaux',
  won: 'Gagné !', lost: (n) => `${n} gagne`, even: 'Partie nulle', sideWon: (s) => `Victoire : ${s}`, gave: 'Votre adversaire abandonne', gaveMe: 'Vous avez abandonné', gaveSide: 'Abandon', agreed: 'Nulle par accord', moves: (n) => `${n} coup${n < 2 ? '' : 's'} en tout`,
  keys: '{up}{left}{down}{right} déplacer, {ok} choisir et jouer, {hint} aide, {undo} annuler, {pause} pause', touch: 'Touchez une pièce, puis sa destination, ou faites-la glisser.', touchPut: 'Touchez pour voir la place, touchez encore pour poser.',
};
const de: Words = {
  start: 'Los', resume: 'Weiter', hall: 'Alle Spiele', levels: ['Leicht', 'Normal', 'Schwer', 'Zu zweit'], expert: 'Profi', level: 'Gegner', firsts: ['Ich beginne', 'Gegner beginnt', 'Abwechselnd'], first: 'Wer beginnt', rules: 'Regeln', close: 'Alles klar',
  pause: 'Pause', paused: 'Pause', on: 'Weiter', give: 'Aufgeben', draw: 'Remis anbieten', home: 'Startseite', again: 'Noch einmal', see: 'Brett ansehen', unsee: 'Ergebnis ansehen',
  hint: 'Tipp', undo: 'Zurück', put: 'Setzen', left: 'Links', right: 'Rechts', up: 'Hoch', down: 'Runter', ok: 'Wählen, ziehen', drop: 'Zurücklegen',
  you: 'Du', guest: 'Gegner', turn: 'Du bist dran', turnOf: (n) => `Am Zug: ${n}`, thinks: (n) => `${n} überlegt`, waits: (n) => `Warten auf ${n}`, asks: 'Warten auf Antwort',
  check: 'Schach!', cannot: 'Dorthin geht es nicht', which: 'In welche Figur?', tap: 'Zum Setzen noch einmal tippen',
  askBack: (n) => `${n} möchte einen Zug zurücknehmen`, askDraw: (n) => `${n} bietet Remis an`, yes: 'Annehmen', no: 'Ablehnen', refused: 'Abgelehnt', took: 'Ein Zug zurückgenommen',
  hands: 'Tierhände',
  won: 'Gewonnen!', lost: (n) => `${n} gewinnt`, even: 'Remis', sideWon: (s) => `${s} gewinnt`, gave: 'Dein Gegner gibt auf', gaveMe: 'Du hast aufgegeben', gaveSide: 'Eine Seite gibt auf', agreed: 'Remis durch Einigung', moves: (n) => `${n} ${n === 1 ? 'Zug' : 'Züge'} insgesamt`,
  keys: '{up}{left}{down}{right} bewegen, {ok} wählen und ziehen, {hint} Tipp, {undo} zurück, {pause} Pause', touch: 'Tippe eine Figur an und dann das Ziel, oder zieh sie dorthin.', touchPut: 'Tippen zeigt die Stelle, noch einmal tippen setzt.',
};
const pt: Words = {
  start: 'Jogar', resume: 'Continuar', hall: 'Todos os jogos', levels: ['Fácil', 'Normal', 'Difícil', 'Dois jogadores'], expert: 'Mestre', level: 'Adversário', firsts: ['Eu começo', 'O outro começa', 'Alternar'], first: 'Quem começa', rules: 'Regras', close: 'Entendi',
  pause: 'Pausar', paused: 'Pausado', on: 'Continuar', give: 'Desistir', draw: 'Propor empate', home: 'Início', again: 'Jogar de novo', see: 'Ver o tabuleiro', unsee: 'Ver o resultado',
  hint: 'Dica', undo: 'Desfazer', put: 'Colocar', left: 'Esquerda', right: 'Direita', up: 'Cima', down: 'Baixo', ok: 'Escolher, mover', drop: 'Devolver',
  you: 'Você', guest: 'Adversário', turn: 'Sua vez', turnOf: (n) => `Vez de: ${n}`, thinks: (n) => `${n} está pensando`, waits: (n) => `Esperando ${n}`, asks: 'Esperando a resposta',
  check: 'Xeque!', cannot: 'Não dá para ir aí', which: 'Virar qual peça?', tap: 'Toque de novo para colocar',
  askBack: (n) => `${n} quer voltar uma jogada`, askDraw: (n) => `${n} propõe empate`, yes: 'Aceitar', no: 'Recusar', refused: 'Recusado', took: 'Uma jogada desfeita',
  hands: 'Mãos de animais',
  won: 'Você venceu!', lost: (n) => `${n} venceu`, even: 'Empate', sideWon: (s) => `Vitória: ${s}`, gave: 'O adversário desistiu', gaveMe: 'Você desistiu', gaveSide: 'Um lado desistiu', agreed: 'Empate por acordo', moves: (n) => `${n} jogada${n < 2 ? '' : 's'} ao todo`,
  keys: '{up}{left}{down}{right} mover, {ok} escolher e jogar, {hint} dica, {undo} desfazer, {pause} pausar', touch: 'Toque numa peça e depois no destino, ou arraste até lá.', touchPut: 'Toque para ver o lugar, toque de novo para colocar.',
};
export const WORDS: Record<Lang, Words> = { zh, en, fr, de, pt };
