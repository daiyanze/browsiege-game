// What only chess says, in five languages. The rest is in shared/board/words.ts.
import type { BoardWords, Lang } from '../../../shared/board/words';
import type { Chess } from './game';

/** The letters of king, queen, rook, bishop and knight in moves that are written down. English and Chinese use the same. */
const LETTERS: Record<Lang, string> = { zh: 'KQRBN', en: 'KQRBN', fr: 'RDTFC', de: 'KDTLS', pt: 'RDTBC' };
const words = (lang: Lang, pieces: string[], w: Omit<BoardWords, 'piece' | 'note'>): BoardWords => ({
  ...w,
  piece: (code) => pieces[Math.abs(code) - 1],
  note: (p, m) => (p as Chess).g.note(m).replace(/[KQRBN]/g, (c) => LETTERS[lang]['KQRBN'.indexOf(c)]),
});

export const WORDS: Record<Lang, BoardWords> = {
  zh: words('zh', ['兵', '马', '象', '车', '后', '王'], {
    title: '未响应', lead: '国际象棋。让对方的国王无路可走，他就再也不会响应了。', sides: ['白', '黑'],
    whys: { mate: '将死，国王未响应', stuck: '逼和：没有被将军，却一步也走不了，和棋', repeat: '同一个局面出现三次，和棋', fifty: '五十回合没有吃子也没有动兵，和棋', bare: '剩下的子不够将死，和棋', hill: '国王走到了正中间', checks: '将军的次数够了' },
    rules: [
      { head: '目标', text: '白方先走，两边轮流走一步。攻击对方的国王叫“将军”，对方必须马上解开。解不开就是“将死”，你赢了。' },
      { head: '谁是谁', text: '戴大王冠的是国王，就是你选的动物。松鼠是后，塔里的犀牛是车，戴尖帽的大象是象，木马是马，小黄鸭是兵。白方是浅色模式，黑方是深色模式。国王已经是其中一种动物时，那个棋子会换一种动物。' },
      { head: '车、象、后', text: '车走横线和竖线，象走斜线，后两种都能走。走几格都行，但不能越过别的棋子。' },
      { head: '马', text: '走“日”字：先直走两格，再横走一格。只有马能跳过别的棋子。' },
      { head: '国王', text: '每次走一格，哪个方向都行，但不能走到会被吃掉的格子。' },
      { head: '兵', text: '只能向前走一格，第一次可以走两格。吃子时斜着走一格。走到最后一排，就变成后、车、象或马。' },
      { head: '王车易位', text: '国王和车都没动过，中间没有棋子，就可以把国王横走两格，车会跳到他旁边。正被将军，或者要经过被攻击的格子时不行。' },
      { head: '吃过路兵', text: '对方的兵一次走两格，停在你的兵旁边时，你下一步可以把它当成只走了一格来吃。只有这一步有机会。' },
      { head: '和棋', text: '轮到的人没被将军却走不了、剩下的子不够将死、同一局面出现三次、五十回合没有吃子也没有动兵，都是和棋。' },
    ],
  }),
  en: words('en', ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'], {
    title: 'Not Responding', lead: 'Chess. Leave the other king nowhere to go, and he will never respond again.', sides: ['White', 'Black'],
    whys: { mate: 'Checkmate: the king is not responding', stuck: 'Stalemate: no check, but no move either. A draw', repeat: 'The same position three times is a draw', fifty: 'Fifty moves without a capture or a pawn move: a draw', bare: 'Too few pieces left to mate: a draw', hill: 'A king reached the middle', checks: 'Enough checks were given' },
    rules: [
      { head: 'The goal', text: 'White moves first, then you take turns. Attacking the king is “check”, and it has to be dealt with at once. If it can’t be, that is checkmate and you win.' },
      { head: 'Who is who', text: 'The king wears the big crown and is the animal you chose. The squirrel is the queen, the rhino in its tower the rook, the elephant in a pointed hat the bishop, the wooden horse the knight and the duck a pawn. White is light mode, black is dark mode. If your king already is one of these, another animal stands in.' },
      { head: 'Rook, bishop, queen', text: 'The rook moves along rows and columns, the bishop along diagonals, the queen both ways. As far as they like, but not over other pieces.' },
      { head: 'Knight', text: 'Two squares straight and one to the side. It is the only piece that jumps over others.' },
      { head: 'King', text: 'One square in any direction, but never to a square where he could be taken.' },
      { head: 'Pawn', text: 'One square forward, or two on its first move. It takes diagonally. On the last row it becomes a queen, rook, bishop or knight.' },
      { head: 'Castling', text: 'If neither king nor rook has moved and nothing stands between them, the king can go two squares towards the rook, which jumps over him. Not out of check, and not across an attacked square.' },
      { head: 'En passant', text: 'If a pawn moves two squares and lands right next to yours, you can take it as if it had moved only one. You have to do it on your very next move.' },
      { head: 'Draws', text: 'It is a draw if the player to move isn’t in check but has no move, if too few pieces are left to mate, if a position comes up three times, or after fifty moves without a capture or a pawn move.' },
    ],
  }),
  fr: words('fr', ['Pion', 'Cavalier', 'Fou', 'Tour', 'Dame', 'Roi'], {
    title: 'Ne répond pas', lead: 'Les échecs. Coincez le roi adverse, et il ne répondra plus jamais.', sides: ['Blancs', 'Noirs'],
    whys: { mate: 'Échec et mat : le roi ne répond pas', stuck: 'Pat : pas d’échec, mais aucun coup possible. Nulle', repeat: 'Trois fois la même position : nulle', fifty: 'Cinquante coups sans prise ni coup de pion : nulle', bare: 'Plus assez de pièces pour mater : nulle', hill: 'Un roi a atteint le centre', checks: 'Assez d’échecs ont été donnés' },
    rules: [
      { head: 'Le but', text: 'Les Blancs commencent, puis chacun joue à son tour. Attaquer le roi, c’est « échec » : il faut y répondre aussitôt. Si c’est impossible, c’est mat et vous gagnez.' },
      { head: 'Qui est qui', text: 'Le roi porte la grande couronne : c’est l’animal que vous avez choisi. L’écureuil est la dame, le rhinocéros dans sa tour la tour, l’éléphant au chapeau pointu le fou, le cheval de bois le cavalier et le canard un pion. Les Blancs sont en mode clair, les Noirs en mode sombre. Si votre roi est déjà l’un d’eux, un autre animal le remplace.' },
      { head: 'Tour, fou, dame', text: 'La tour va en ligne droite, le fou en diagonale, la dame dans tous les sens. Aussi loin qu’on veut, mais sans sauter une pièce.' },
      { head: 'Cavalier', text: 'Deux cases tout droit, puis une de côté. C’est la seule pièce qui saute par-dessus les autres.' },
      { head: 'Roi', text: 'Une case dans n’importe quel sens, mais jamais là où il pourrait être pris.' },
      { head: 'Pion', text: 'Une case en avant, ou deux au premier coup. Il prend en diagonale. Sur la dernière rangée, il devient dame, tour, fou ou cavalier.' },
      { head: 'Le roque', text: 'Si ni le roi ni la tour n’ont bougé et que rien ne les sépare, le roi avance de deux cases vers la tour, qui passe de l’autre côté. Interdit en échec ou à travers une case attaquée.' },
      { head: 'En passant', text: 'Si un pion avance de deux cases et s’arrête juste à côté du vôtre, vous pouvez le prendre comme s’il n’avait avancé que d’une. Seulement au coup suivant.' },
      { head: 'Partie nulle', text: 'La partie est nulle si le joueur au trait n’est pas en échec mais ne peut rien jouer, s’il ne reste pas assez de pièces pour mater, si une position revient trois fois, ou après cinquante coups sans prise ni coup de pion.' },
    ],
  }),
  de: words('de', ['Bauer', 'Springer', 'Läufer', 'Turm', 'Dame', 'König'], {
    title: 'Keine Rückmeldung', lead: 'Schach. Treib den gegnerischen König in die Enge, dann meldet er sich nie wieder.', sides: ['Weiß', 'Schwarz'],
    whys: { mate: 'Schachmatt: der König gibt keine Rückmeldung', stuck: 'Patt: kein Schach, aber auch kein Zug. Remis', repeat: 'Dreimal dieselbe Stellung: Remis', fifty: 'Fünfzig Züge ohne Schlagen und ohne Bauernzug: Remis', bare: 'Zu wenige Figuren zum Mattsetzen: Remis', hill: 'Ein König hat die Mitte erreicht', checks: 'Oft genug Schach gegeben' },
    rules: [
      { head: 'Das Ziel', text: 'Weiß beginnt, dann zieht ihr abwechselnd. Wer den König angreift, gibt „Schach“, und das muss sofort abgewehrt werden. Geht das nicht, ist es Matt und du gewinnst.' },
      { head: 'Wer ist wer', text: 'Der König trägt die große Krone und ist das Tier, das du gewählt hast. Das Eichhörnchen ist die Dame, das Nashorn im Turm der Turm, der Elefant mit spitzem Hut der Läufer, das Holzpferd der Springer und die Ente ein Bauer. Weiß ist der helle Modus, Schwarz der dunkle. Ist dein König schon eines davon, springt ein anderes Tier ein.' },
      { head: 'Turm, Läufer, Dame', text: 'Der Turm zieht gerade, der Läufer schräg, die Dame beides. So weit sie wollen, aber nicht über andere Figuren.' },
      { head: 'Springer', text: 'Zwei Felder geradeaus und eins zur Seite. Nur er springt über andere Figuren.' },
      { head: 'König', text: 'Ein Feld in jede Richtung, aber nie dorthin, wo er geschlagen werden könnte.' },
      { head: 'Bauer', text: 'Ein Feld vor, beim ersten Zug auch zwei. Er schlägt schräg. Auf der letzten Reihe wird er zu Dame, Turm, Läufer oder Springer.' },
      { head: 'Rochade', text: 'Haben König und Turm noch nicht gezogen und steht nichts dazwischen, zieht der König zwei Felder zum Turm und der springt über ihn. Nicht im Schach und nicht über ein angegriffenes Feld.' },
      { head: 'En passant', text: 'Zieht ein Bauer zwei Felder und steht dann direkt neben deinem, kannst du ihn schlagen, als wäre er nur eins gezogen. Nur im nächsten Zug.' },
      { head: 'Remis', text: 'Remis ist es, wenn jemand nicht im Schach steht, aber nicht ziehen kann, wenn zu wenige Figuren zum Matt übrig sind, wenn eine Stellung dreimal vorkommt oder nach fünfzig Zügen ohne Schlagen und ohne Bauernzug.' },
    ],
  }),
  pt: words('pt', ['Peão', 'Cavalo', 'Bispo', 'Torre', 'Dama', 'Rei'], {
    title: 'Não está respondendo', lead: 'Xadrez. Deixe o rei adversário sem saída, e ele nunca mais vai responder.', sides: ['Brancas', 'Pretas'],
    whys: { mate: 'Xeque-mate: o rei não está respondendo', stuck: 'Afogamento: sem xeque, mas sem jogada. Empate', repeat: 'A mesma posição três vezes: empate', fifty: 'Cinquenta lances sem captura nem lance de peão: empate', bare: 'Faltam peças para dar mate: empate', hill: 'Um rei chegou ao centro', checks: 'Xeques suficientes' },
    rules: [
      { head: 'O objetivo', text: 'As brancas começam e depois cada um joga na sua vez. Atacar o rei é dar “xeque”, e é preciso responder na hora. Se não der, é xeque-mate e você vence.' },
      { head: 'Quem é quem', text: 'O rei usa a coroa grande e é o animal que você escolheu. O esquilo é a dama, o rinoceronte na torre é a torre, o elefante de chapéu pontudo é o bispo, o cavalo de madeira é o cavalo e o pato é um peão. As brancas são o modo claro, as pretas o modo escuro. Se o seu rei já for um deles, outro animal entra no lugar.' },
      { head: 'Torre, bispo, dama', text: 'A torre anda em linha reta, o bispo na diagonal, a dama dos dois jeitos. Quantas casas quiserem, mas sem pular outras peças.' },
      { head: 'Cavalo', text: 'Duas casas em linha reta e uma para o lado. É a única peça que pula as outras.' },
      { head: 'Rei', text: 'Uma casa em qualquer direção, mas nunca para onde possa ser capturado.' },
      { head: 'Peão', text: 'Uma casa para a frente, ou duas no primeiro lance. Captura na diagonal. Na última fileira vira dama, torre, bispo ou cavalo.' },
      { head: 'Roque', text: 'Se o rei e a torre ainda não se moveram e não há nada entre eles, o rei anda duas casas em direção à torre, e ela passa por cima dele. Não vale em xeque nem passando por casa atacada.' },
      { head: 'En passant', text: 'Se um peão anda duas casas e para bem ao lado do seu, você pode capturá-lo como se tivesse andado só uma. Só no lance seguinte.' },
      { head: 'Empate', text: 'Há empate quando quem joga não está em xeque mas não tem lance, quando faltam peças para dar mate, quando uma posição aparece três vezes ou depois de cinquenta lances sem captura nem lance de peão.' },
    ],
  }),
};
/** The two sets of pieces. */
export const SETS = {
  label: { zh: '棋子', en: 'Pieces', fr: 'Pièces', de: 'Figuren', pt: 'Peças' },
  names: { zh: ['动物', '经典'], en: ['Animals', 'Classic'], fr: ['Animaux', 'Classiques'], de: ['Tiere', 'Klassisch'], pt: ['Animais', 'Clássicas'] },
  usual: { zh: 0, en: 0, fr: 0, de: 0, pt: 0 },
};
