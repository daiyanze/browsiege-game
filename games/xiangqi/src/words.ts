// What Chinese chess says of its own, in five languages. The rest stands in shared/board/words.ts.
import type { BoardWords, Lang } from '../../../shared/board/words';
import { noted } from './notes';

/** The working title stands only here. A king without a move left is a window that does not respond. */
export const words: Record<Lang, BoardWords> = {
  zh: {
    title: '无响应', lead: '中国象棋。两个窗口隔河对着，把对方的将帅逼到无响应。', sides: ['红', '黑'], note: (p, m) => noted(p, m, true),
    whys: { mate: '将死，无响应', stuck: '无路可走，困毙', forever: '一直将军不变招，判负', repeat: '同样的局面出现了三次，和棋', slow: '双方各走 60 步没有吃子，和棋', bare: '双方都没有能过河的子，和棋' },
    rules: [
      { head: '目标', text: '红方先走，双方轮流走一步。让对方的将、帅怎么走都会被吃，就赢了。对方没被将军但一步也走不了，也算你赢。' },
      { head: '帅、将，仕、士', text: '都不出九宫，就是画了斜线的那块。帅和将一次横着或竖着走一格，仕和士斜着走一格。帅和将不能在一条直线上直接对着。' },
      { head: '相、象', text: '斜着走两格，不能过河。中间那一格有子就走不了，叫塞象眼。' },
      { head: '马', text: '先直走一格，再斜走一格。直走的那一格有子就走不了，叫蹩马腿。' },
      { head: '车', text: '横着竖着随便走多远，中间不能隔子。' },
      { head: '炮', text: '走法和车一样。吃子时，中间必须正好隔一个子，哪一方的都行。' },
      { head: '兵、卒', text: '一次往前一格。过了河以后也能往左右走，不能后退。' },
      { head: '重复', text: '同样的局面出现三次就停下来：一方每步都在将军，判这一方输；其他情况算和棋，长捉也算和棋。' },
    ],
  },
  en: {
    title: 'Not Responding', lead: 'Chinese chess. Two windows face each other across a river: freeze the other king.', sides: ['Red', 'Black'], note: (p, m) => noted(p, m, false),
    whys: { mate: 'Checkmate: not responding', stuck: 'No move left, which loses', forever: 'Checking forever loses', repeat: 'The same position three times: a draw', slow: '60 moves each without a capture: a draw', bare: 'Nobody has a piece left that can attack: a draw' },
    rules: [
      { head: 'The goal', text: 'Red goes first, and you take turns. Attack the other king so that it cannot get away, and you win. You also win when the other side has no move at all.' },
      { head: 'King 帅 将, guards 仕 士', text: 'They stay in the palace, the square with the diagonals. The king steps one point along a line, a guard one point diagonally. The two kings may never face each other on an open line.' },
      { head: 'Elephant 相 象', text: 'Two points diagonally, never across the river. A piece in the middle of the way blocks it.' },
      { head: 'Horse 马', text: 'One point straight, then one diagonally. A piece on the first point blocks it.' },
      { head: 'Chariot 车', text: 'As far as you like along a line, like a rook.' },
      { head: 'Cannon 炮', text: 'Moves like the chariot. To capture it has to jump over exactly one piece, of either side.' },
      { head: 'Soldier 兵 卒', text: 'One point forward. Across the river also one point sideways. Never back.' },
      { head: 'Repeating', text: 'When a position comes up for the third time the game stops. Whoever gave check with every move loses. Anything else is a draw.' },
    ],
  },
  fr: {
    title: 'Not Responding', lead: 'Les échecs chinois. Deux fenêtres face à face de part et d’autre d’un fleuve : figez le roi adverse.', sides: ['Rouge', 'Noir'], note: (p, m) => noted(p, m, false),
    whys: { mate: 'Échec et mat : ne répond plus', stuck: 'Plus aucun coup, c’est perdu', forever: 'L’échec perpétuel perd', repeat: 'Trois fois la même position : nulle', slow: '60 coups chacun sans prise : nulle', bare: 'Plus aucune pièce pour attaquer : nulle' },
    rules: [
      { head: 'Le but', text: 'Rouge commence, puis chacun son tour. Attaquez le roi adverse sans qu’il puisse s’échapper et vous gagnez. Vous gagnez aussi si l’autre camp n’a plus aucun coup.' },
      { head: 'Roi 帅 将, gardes 仕 士', text: 'Ils restent dans le palais, le carré aux diagonales. Le roi avance d’un point en ligne droite, un garde d’un point en diagonale. Les deux rois ne doivent jamais se faire face sur une ligne vide.' },
      { head: 'Éléphant 相 象', text: 'Deux points en diagonale, sans passer le fleuve. Une pièce au milieu du chemin le bloque.' },
      { head: 'Cheval 马', text: 'Un point tout droit, puis un en diagonale. Une pièce sur le premier point le bloque.' },
      { head: 'Char 车', text: 'Aussi loin qu’on veut en ligne droite, comme une tour.' },
      { head: 'Canon 炮', text: 'Se déplace comme le char. Pour prendre, il doit sauter par-dessus exactement une pièce, de n’importe quel camp.' },
      { head: 'Soldat 兵 卒', text: 'Un point en avant. Après le fleuve, aussi sur les côtés. Jamais en arrière.' },
      { head: 'Répétition', text: 'À la troisième apparition d’une position, la partie s’arrête. Qui a fait échec à chaque coup perd. Sinon, c’est nulle.' },
    ],
  },
  de: {
    title: 'Not Responding', lead: 'Chinesisches Schach. Zwei Fenster stehen sich am Fluss gegenüber: Bring den anderen König zum Einfrieren.', sides: ['Rot', 'Schwarz'], note: (p, m) => noted(p, m, false),
    whys: { mate: 'Schachmatt: keine Rückmeldung', stuck: 'Kein Zug mehr möglich, das verliert', forever: 'Dauerschach verliert', repeat: 'Dreimal dieselbe Stellung: Remis', slow: 'Je 60 Züge ohne Schlagen: Remis', bare: 'Niemand kann mehr angreifen: Remis' },
    rules: [
      { head: 'Das Ziel', text: 'Rot beginnt, dann geht es abwechselnd. Greif den anderen König so an, dass er nicht mehr entkommt, und du gewinnst. Auch wenn der andere gar keinen Zug mehr hat, gewinnst du.' },
      { head: 'König 帅 将, Wachen 仕 士', text: 'Sie bleiben im Palast, dem Feld mit den Diagonalen. Der König geht einen Punkt gerade, eine Wache einen Punkt schräg. Die Könige dürfen sich nie auf einer freien Linie gegenüberstehen.' },
      { head: 'Elefant 相 象', text: 'Zwei Punkte schräg, nie über den Fluss. Eine Figur in der Mitte des Weges blockiert ihn.' },
      { head: 'Pferd 马', text: 'Einen Punkt gerade, dann einen schräg. Eine Figur auf dem ersten Punkt blockiert es.' },
      { head: 'Wagen 车', text: 'Beliebig weit geradeaus, wie ein Turm.' },
      { head: 'Kanone 炮', text: 'Zieht wie der Wagen. Zum Schlagen muss sie über genau eine Figur springen, egal von wem.' },
      { head: 'Soldat 兵 卒', text: 'Einen Punkt vor. Jenseits des Flusses auch zur Seite. Nie zurück.' },
      { head: 'Wiederholung', text: 'Kommt eine Stellung zum dritten Mal vor, ist Schluss. Wer mit jedem Zug Schach gab, verliert. Sonst ist es Remis.' },
    ],
  },
  pt: {
    title: 'Not Responding', lead: 'Xadrez chinês. Duas janelas frente a frente, com um rio no meio: trave o rei adversário.', sides: ['Vermelho', 'Preto'], note: (p, m) => noted(p, m, false),
    whys: { mate: 'Xeque-mate: não está respondendo', stuck: 'Nenhuma jogada possível, isso perde', forever: 'Dar xeque para sempre perde', repeat: 'A mesma posição três vezes: empate', slow: '60 jogadas de cada lado sem captura: empate', bare: 'Ninguém mais pode atacar: empate' },
    rules: [
      { head: 'O objetivo', text: 'O vermelho começa, e cada um joga na sua vez. Ataque o rei adversário sem que ele possa escapar e você vence. Você também vence se o outro lado não tiver nenhuma jogada.' },
      { head: 'Rei 帅 将, guardas 仕 士', text: 'Ficam no palácio, o quadrado com as diagonais. O rei anda um ponto em linha reta, o guarda um ponto na diagonal. Os dois reis nunca podem se encarar numa linha vazia.' },
      { head: 'Elefante 相 象', text: 'Dois pontos na diagonal, sem cruzar o rio. Uma peça no meio do caminho o bloqueia.' },
      { head: 'Cavalo 马', text: 'Um ponto reto, depois um na diagonal. Uma peça no primeiro ponto o bloqueia.' },
      { head: 'Carro 车', text: 'Quanto quiser em linha reta, como uma torre.' },
      { head: 'Canhão 炮', text: 'Anda como o carro. Para capturar, precisa pular exatamente uma peça, de qualquer lado.' },
      { head: 'Soldado 兵 卒', text: 'Um ponto para a frente. Depois do rio, também para os lados. Nunca para trás.' },
      { head: 'Repetição', text: 'Quando uma posição aparece pela terceira vez, a partida para. Quem deu xeque em todas as jogadas perde. Fora isso, é empate.' },
    ],
  },
};
export const SKINS = { label: { zh: '棋子', en: 'Pieces', fr: 'Pièces', de: 'Figuren', pt: 'Peças' }, names: { zh: ['汉字', '图案'], en: ['Characters', 'Pictures'], fr: ['Caractères', 'Dessins'], de: ['Schriftzeichen', 'Bilder'], pt: ['Caracteres', 'Desenhos'] }, usual: { zh: 0, en: 1, fr: 1, de: 1, pt: 1 } };
