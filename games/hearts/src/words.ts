// Everything this game says, in the five languages of the website.
import type { HeroId } from '../../../shared/content/cast';
import { TABLE_WORDS } from '../../../shared/content/table-words';
import { HERO_WORDS } from '../../../shared/content/words';
import type { Why } from './bots';

/** A line of the rules page: a heading, words, and cards such as "Qs". */
export interface Rule { head: string; text: string; cards?: string }

const zh = {
  ...TABLE_WORDS.zh,
  title: '取消点赞', lead: '每张红心都是一个赞，谁都不想要。赞最少的人赢。', name: (h: HeroId) => HERO_WORDS.zh[h][0], hall: '返回列表',
  suits: ['红桃', '方片', '黑桃', '梅花'], card: (r: string, s: number) => `${['红桃', '方片', '黑桃', '梅花'][s]} ${r}`,
  start: '发牌', resume: '接着打', levels: ['轻松', '普通', '难'], level: '电脑水平', ends: '多少赞结束', until: (n: number) => `到 ${n} 赞结束`, rules: '规则', quit: '回到首页', mute: '静音', unmute: '开声音', close: '知道了',
  pad: '{lstick} 选牌，{yes} 拿起或放下，{west} 提示，{north} 出牌或传牌，{menu} 规则、声音和首页',
  you: '你', play: '出牌', pass: '传牌', hint: '提示', round: (n: number) => `第 ${n} 轮`, now: '本轮', total: '总共', all: '共', likes: (n: number) => `${n} 个赞`,
  passTo: (n: string) => `传给${n}`, choose: '挑三张你不想要的', more: (n: number) => `还要选 ${n} 张`, ready: '选好了三张', waitPass: '等其他人选牌', got: (n: string) => `${n}传来这三张`, keep: '这一轮不传牌',
  yourLead: '你先出', closed: '你先出，还不能出红心', follow: (s: string) => `跟${s}`, any: (s: string) => `没有${s}，什么都可以出`, noLikes: (s: string) => `没有${s}。第一墩不能出赞`, taking: (n: string, me: boolean) => (me ? '现在是你收' : `现在是${n}收`), waiting: (n: string) => `等${n}出牌`, cannot: '这张现在不能出',
  takes: (n: string, me: boolean, k: number) => (k ? `${me ? '你' : n}收下 ${k} 个赞` : `${me ? '你' : n}收下，没有赞`),
  why: { only: '只能出这张', first: '梅花 2 必须先出', queen: '黑桃 Q 可以丢出去了', under: '比桌上的小，不用收', free: '桌上没有赞，趁现在出大牌', must: '这一墩躲不掉', throw: '把危险的牌丢掉', low: '先出这张，多半别人收', high: '大牌早点出掉，后面更安全', viral: '继续收，可能爆红' } as Record<Why, string>,
  roundOver: '这一轮的赞', viral: (n: string, me: boolean) => (me ? '你爆红了！26 个赞全归你，其他人各记 26' : `${n}爆红了！收齐 26 个赞，其他人各记 26`), nextRound: '下一轮', again: '再来一局',
  won: '你的赞最少，你赢了', tied: '赞一样少，一起赢', lost: (n: string) => `${n}的赞最少，赢了`,
  tableRules: [
    { head: '目标', text: '4 个人，每人 13 张牌。每张红心是 1 个赞，黑桃 Q 是 13 个赞。有人攒到 50 或 100 个赞，这一局就结束，赞最少的人赢。', cards: '2h Ah Qs' },
    { head: '传牌', text: '每轮开始先挑三张给别人：第一轮给左边，第二轮给右边，第三轮给对面，第四轮不传，然后从头来。' },
    { head: '出牌', text: '拿梅花 2 的人先出。后面的人必须跟同样的花色，没有才能出别的。同花色里最大的人收走这四张，再由他先出。A 最大，2 最小。', cards: '2c' },
    { head: '红心', text: '有人出过红心以后，才能先出红心。手里只剩红心时例外。黑桃 Q 不算红心。' },
    { head: '第一墩', text: '第一墩不能出红心和黑桃 Q，除非手里没有别的牌。' },
    { head: '爆红', text: '一个人收齐全部 26 个赞，就爆红了：他这一轮记 0，其他人各记 26。' },
    { head: '小技巧', text: '没有要跟的花色时，正好丢掉黑桃 Q 和大红心。黑桃 K 和 A 很危险，会把黑桃 Q 收回来。' },
  ] as Rule[],
};
export type Words = typeof zh;
const en: Words = {
  ...TABLE_WORDS.en,
  title: 'Unlike', lead: 'Every heart is a like, and nobody wants one. The fewest likes win.', name: (h) => HERO_WORDS.en[h][0], hall: 'All games',
  suits: ['hearts', 'diamonds', 'spades', 'clubs'], card: (r, s) => `${r} of ${['hearts', 'diamonds', 'spades', 'clubs'][s]}`,
  start: 'Deal', resume: 'Continue', levels: ['Easy', 'Normal', 'Hard'], level: 'Computer players', ends: 'Likes that end the game', until: (n) => `Ends at ${n} likes`, rules: 'Rules', quit: 'Front page', mute: 'Mute', unmute: 'Sound on', close: 'Got it',
  pad: '{lstick} chooses a card, {yes} picks it up or puts it back, {west} hint, {north} play or pass on, {menu} rules, sound and front page',
  you: 'You', play: 'Play', pass: 'Pass on', hint: 'Hint', round: (n) => `Round ${n}`, now: 'Round', total: 'Total', all: 'Total', likes: (n) => `${n} like${n === 1 ? '' : 's'}`,
  passTo: (n) => `Pass to ${n}`, choose: 'Pick three cards you don’t want', more: (n) => `${n} more to pick`, ready: 'Three cards picked', waitPass: 'The others are choosing', got: (n) => `${n} passed you these three`, keep: 'No passing this round',
  yourLead: 'You lead', closed: 'You lead, but not with hearts yet', follow: (s) => `Follow ${s}`, any: (s) => `No ${s}: play anything`, noLikes: (s) => `No ${s}. No likes in the first trick`, taking: (n, me) => (me ? 'you would take it' : `${n} would take it`), waiting: (n) => `Waiting for ${n}`, cannot: 'You can’t play that now',
  takes: (n, me, k) => `${me ? 'You take' : `${n} takes`} ${k ? `${k} like${k === 1 ? '' : 's'}` : 'it, no likes'}`,
  why: { only: 'Your only choice', first: 'The two of clubs must lead', queen: 'A good moment to drop the queen', under: 'Lower than the table, so you won’t take it', free: 'No likes on the table: play high now', must: 'You can’t dodge this one', throw: 'Get rid of a dangerous card', low: 'Someone else will probably take it', high: 'Better to lose a high card early', viral: 'Keep taking: you could go viral' },
  roundOver: 'Likes this round', viral: (n, me) => `${me ? 'You went' : `${n} went`} viral! All 26 likes, so everyone else gets 26`, nextRound: 'Next round', again: 'Play again',
  won: 'You have the fewest likes. You win!', tied: 'Level on likes, so you share the win', lost: (n) => `${n} wins with the fewest likes`,
  tableRules: [
    { head: 'The goal', text: 'Four players, 13 cards each. Every heart is 1 like, the queen of spades is 13. When somebody reaches 50 or 100 likes the game ends, and the fewest likes win.', cards: '2h Ah Qs' },
    { head: 'Passing', text: 'Before a round you pass on three cards: to the left, then to the right, then across, then not at all, and so on.' },
    { head: 'Playing', text: 'The two of clubs leads. Everyone must follow its suit, or play anything if they can’t. The highest card of that suit takes all four, and its player leads next. Aces are high.', cards: '2c' },
    { head: 'Hearts', text: 'You can’t lead a heart until one has been played, unless you hold nothing else. The queen of spades doesn’t count as a heart.' },
    { head: 'The first trick', text: 'No hearts and no queen of spades in the first trick, unless you hold nothing else.' },
    { head: 'Going viral', text: 'Take all 26 likes in one round and you go viral: you get 0, and everyone else gets 26.' },
    { head: 'A tip', text: 'When you can’t follow suit, drop the queen of spades or a high heart. The king and ace of spades are dangerous: they can catch the queen.' },
  ],
};
const fr: Words = {
  ...TABLE_WORDS.fr,
  title: 'Unlike', lead: 'Chaque cœur est un j’aime, et personne n’en veut. Le moins de j’aime gagne.', name: (h) => HERO_WORDS.fr[h][0], hall: 'Tous les jeux',
  suits: ['cœur', 'carreau', 'pique', 'trèfle'], card: (r, s) => `${r} de ${['cœur', 'carreau', 'pique', 'trèfle'][s]}`,
  start: 'Distribuer', resume: 'Continuer', levels: ['Facile', 'Normal', 'Difficile'], level: 'Niveau de l’ordinateur', ends: 'J’aime pour finir la partie', until: (n) => `Fin à ${n} j’aime`, rules: 'Règles', quit: 'Accueil', mute: 'Couper le son', unmute: 'Activer le son', close: 'Compris',
  pad: '{lstick} pour choisir une carte, {yes} pour la prendre ou la reposer, {west} aide, {north} jouer ou donner, {menu} règles, son et accueil',
  you: 'Vous', play: 'Jouer', pass: 'Donner', hint: 'Aide', round: (n) => `Manche ${n}`, now: 'Manche', total: 'Total', all: 'Total', likes: (n) => `${n} j’aime`,
  passTo: (n) => `Pour : ${n}`, choose: 'Choisissez trois cartes à donner', more: (n) => `Encore ${n} à choisir`, ready: 'Trois cartes choisies', waitPass: 'Les autres choisissent', got: (n) => `Cartes de : ${n}`, keep: 'Pas d’échange cette manche',
  yourLead: 'À vous de commencer', closed: 'À vous, mais pas encore de cœur', follow: (s) => `Jouez ${s}`, any: (s) => `Pas de ${s} : jouez ce que vous voulez`, noLikes: (s) => `Pas de ${s}. Aucun j’aime au premier pli`, taking: (n, me) => (me ? 'le pli serait à vous' : `le pli irait à : ${n}`), waiting: (n) => `Au tour de : ${n}`, cannot: 'Cette carte n’est pas permise',
  takes: (n, me, k) => `${me ? 'Vous prenez' : `${n} prend`} ${k ? `${k} j’aime` : 'le pli, sans j’aime'}`,
  why: { only: 'Votre seul choix', first: 'Le deux de trèfle commence', queen: 'Le bon moment pour lâcher la dame', under: 'Plus faible que la table : pas pour vous', free: 'Aucun j’aime sur la table : jouez fort', must: 'Impossible de l’éviter', throw: 'Débarrassez-vous d’une carte dangereuse', low: 'Un autre prendra sûrement le pli', high: 'Mieux vaut jouer les cartes fortes tôt', viral: 'Continuez : le buzz est possible' },
  roundOver: 'Les j’aime de la manche', viral: (n, me) => `${me ? 'Vous faites' : `${n} fait`} le buzz ! 26 j’aime d’un coup, donc 26 pour chaque autre joueur`, nextRound: 'Manche suivante', again: 'Rejouer',
  won: 'Vous avez le moins de j’aime. Gagné !', tied: 'Égalité : la victoire est partagée', lost: (n) => `${n} gagne avec le moins de j’aime`,
  tableRules: [
    { head: 'Le but', text: 'Quatre joueurs, 13 cartes chacun. Chaque cœur vaut 1 j’aime, la dame de pique 13. Dès qu’un joueur atteint 50 ou 100 j’aime, la partie est finie et le moins de j’aime gagne.', cards: '2h Ah Qs' },
    { head: 'L’échange', text: 'Avant chaque manche, donnez trois cartes : à gauche, puis à droite, puis en face, puis pas d’échange, et ainsi de suite.' },
    { head: 'Jouer', text: 'Le deux de trèfle commence. Il faut fournir la couleur, sinon on joue ce qu’on veut. La plus forte carte de cette couleur prend les quatre, et son joueur recommence. L’as est le plus fort.', cards: '2c' },
    { head: 'Les cœurs', text: 'On ne peut pas commencer par un cœur avant qu’un cœur soit tombé, sauf si on n’a rien d’autre. La dame de pique ne compte pas comme un cœur.' },
    { head: 'Le premier pli', text: 'Ni cœur ni dame de pique au premier pli, sauf si on n’a rien d’autre.' },
    { head: 'Faire le buzz', text: 'Prenez les 26 j’aime d’une manche et vous faites le buzz : 0 pour vous, 26 pour chacun des autres.' },
    { head: 'Un conseil', text: 'Quand vous ne pouvez pas fournir, lâchez la dame de pique ou un gros cœur. Le roi et l’as de pique sont dangereux : ils peuvent ramasser la dame.' },
  ],
};
const de: Words = {
  ...TABLE_WORDS.de,
  title: 'Unlike', lead: 'Jedes Herz ist ein Like, und keiner will eins. Die wenigsten Likes gewinnen.', name: (h) => HERO_WORDS.de[h][0], hall: 'Alle Spiele',
  suits: ['Herz', 'Karo', 'Pik', 'Kreuz'], card: (r, s) => `${['Herz', 'Karo', 'Pik', 'Kreuz'][s]} ${r}`,
  start: 'Geben', resume: 'Weiterspielen', levels: ['Leicht', 'Normal', 'Schwer'], level: 'Stärke des Computers', ends: 'Likes bis zum Ende', until: (n) => `Ende bei ${n} Likes`, rules: 'Regeln', quit: 'Startseite', mute: 'Ton aus', unmute: 'Ton an', close: 'Verstanden',
  pad: '{lstick} wählt eine Karte, {yes} nimmt sie auf oder legt sie zurück, {west} Tipp, {north} legen oder weitergeben, {menu} Regeln, Ton und Startseite',
  you: 'Du', play: 'Legen', pass: 'Abgeben', hint: 'Tipp', round: (n) => `Runde ${n}`, now: 'Runde', total: 'Gesamt', all: 'Ges.', likes: (n) => `${n} Like${n === 1 ? '' : 's'}`,
  passTo: (n) => `An: ${n}`, choose: 'Wähle drei Karten, die du nicht willst', more: (n) => `Noch ${n} wählen`, ready: 'Drei Karten gewählt', waitPass: 'Die anderen wählen noch', got: (n) => `Karten von: ${n}`, keep: 'Diese Runde wird nichts getauscht',
  yourLead: 'Du spielst aus', closed: 'Du spielst aus, aber noch kein Herz', follow: (s) => `${s} bedienen`, any: (s) => `Kein ${s}: Leg, was du willst`, noLikes: (s) => `Kein ${s}. Im ersten Stich keine Likes`, taking: (n, me) => (me ? 'der Stich ginge an dich' : `der Stich ginge an: ${n}`), waiting: (n) => `Am Zug: ${n}`, cannot: 'Diese Karte geht jetzt nicht',
  takes: (n, me, k) => `${me ? 'Du nimmst' : `${n} nimmt`} ${k ? `${k} Like${k === 1 ? '' : 's'}` : 'den Stich, keine Likes'}`,
  why: { only: 'Deine einzige Wahl', first: 'Kreuz 2 muss beginnen', queen: 'Jetzt kannst du die Pik-Dame loswerden', under: 'Kleiner als der Tisch: nicht für dich', free: 'Keine Likes im Stich: jetzt hoch legen', must: 'Dem entkommst du nicht', throw: 'Wirf eine gefährliche Karte ab', low: 'Den nimmt wohl jemand anders', high: 'Hohe Karten besser früh loswerden', viral: 'Nimm weiter: Du kannst viral gehen' },
  roundOver: 'Likes dieser Runde', viral: (n, me) => `${me ? 'Du gehst' : `${n} geht`} viral! Alle 26 Likes, also 26 für alle anderen`, nextRound: 'Nächste Runde', again: 'Noch einmal',
  won: 'Du hast die wenigsten Likes. Gewonnen!', tied: 'Gleich wenige Likes: geteilter Sieg', lost: (n) => `Die wenigsten Likes und der Sieg: ${n}`,
  tableRules: [
    { head: 'Das Ziel', text: 'Vier Spieler, je 13 Karten. Jedes Herz ist 1 Like, die Pik-Dame 13. Sobald jemand 50 oder 100 Likes hat, ist das Spiel vorbei, und die wenigsten Likes gewinnen.', cards: '2h Ah Qs' },
    { head: 'Weitergeben', text: 'Vor jeder Runde gibst du drei Karten weiter: nach links, dann nach rechts, dann gegenüber, dann gar nicht, und wieder von vorn.' },
    { head: 'Spielen', text: 'Kreuz 2 beginnt. Alle müssen die Farbe bedienen, wer nicht kann, legt irgendetwas. Die höchste Karte dieser Farbe nimmt alle vier, und wer sie gelegt hat, spielt als Nächstes aus. Das Ass ist am höchsten.', cards: '2c' },
    { head: 'Herz', text: 'Herz darf erst ausgespielt werden, wenn schon eins gefallen ist, außer du hast nichts anderes. Die Pik-Dame zählt nicht als Herz.' },
    { head: 'Der erste Stich', text: 'Kein Herz und keine Pik-Dame im ersten Stich, außer du hast nichts anderes.' },
    { head: 'Viral gehen', text: 'Wer alle 26 Likes einer Runde nimmt, geht viral: 0 für dich, 26 für alle anderen.' },
    { head: 'Ein Tipp', text: 'Wenn du nicht bedienen kannst, wirf die Pik-Dame oder ein hohes Herz ab. Pik-König und Pik-Ass sind gefährlich: Sie können die Dame einfangen.' },
  ],
};
const pt: Words = {
  ...TABLE_WORDS.pt,
  title: 'Unlike', lead: 'Cada carta de copas é uma curtida, e ninguém quer. Menos curtidas vence.', name: (h) => HERO_WORDS.pt[h][0], hall: 'Todos os jogos',
  suits: ['copas', 'ouros', 'espadas', 'paus'], card: (r, s) => `${r} de ${['copas', 'ouros', 'espadas', 'paus'][s]}`,
  start: 'Dar as cartas', resume: 'Continuar', levels: ['Fácil', 'Normal', 'Difícil'], level: 'Nível do computador', ends: 'Curtidas para acabar', until: (n) => `Até ${n} curtidas`, rules: 'Regras', quit: 'Início', mute: 'Sem som', unmute: 'Com som', close: 'Entendi',
  pad: '{lstick} escolhe uma carta, {yes} pega ou devolve, {west} dica, {north} jogar ou passar, {menu} regras, som e início',
  you: 'Você', play: 'Jogar', pass: 'Passar', hint: 'Dica', round: (n) => `Rodada ${n}`, now: 'Rodada', total: 'Total', all: 'Total', likes: (n) => `${n} curtida${n === 1 ? '' : 's'}`,
  passTo: (n) => `Para: ${n}`, choose: 'Escolha três cartas que você não quer', more: (n) => `Faltam ${n}`, ready: 'Três cartas escolhidas', waitPass: 'Os outros estão escolhendo', got: (n) => `Cartas de: ${n}`, keep: 'Sem troca nesta rodada',
  yourLead: 'Você começa', closed: 'Você começa, mas ainda sem copas', follow: (s) => `Jogue ${s}`, any: (s) => `Sem ${s}: jogue qualquer carta`, noLikes: (s) => `Sem ${s}. Nada de curtidas na primeira vaza`, taking: (n, me) => (me ? 'a vaza seria sua' : `a vaza iria para: ${n}`), waiting: (n) => `Vez de: ${n}`, cannot: 'Essa carta não pode agora',
  takes: (n, me, k) => `${me ? 'Você leva' : `${n} leva`} ${k ? `${k} curtida${k === 1 ? '' : 's'}` : 'a vaza, sem curtidas'}`,
  why: { only: 'Sua única opção', first: 'O dois de paus começa', queen: 'Boa hora de largar a dama', under: 'Menor que a mesa: você não leva', free: 'Sem curtidas na mesa: jogue alto agora', must: 'Desta não dá para escapar', throw: 'Livre-se de uma carta perigosa', low: 'Outro provavelmente leva esta', high: 'Melhor largar as cartas altas cedo', viral: 'Continue levando: dá para viralizar' },
  roundOver: 'Curtidas da rodada', viral: (n, me) => `${me ? 'Você viralizou' : `${n} viralizou`}! Todas as 26 curtidas, então 26 para cada um dos outros`, nextRound: 'Próxima rodada', again: 'Jogar de novo',
  won: 'Você tem menos curtidas. Vitória!', tied: 'Empate: a vitória é dividida', lost: (n) => `${n} vence com menos curtidas`,
  tableRules: [
    { head: 'O objetivo', text: 'Quatro jogadores, 13 cartas cada. Cada carta de copas é 1 curtida, a dama de espadas são 13. Quando alguém chega a 50 ou 100 curtidas, o jogo acaba e vence quem tem menos.', cards: '2h Ah Qs' },
    { head: 'A troca', text: 'Antes de cada rodada, passe três cartas: para a esquerda, depois para a direita, depois para a frente, depois sem troca, e de novo.' },
    { head: 'Jogar', text: 'O dois de paus começa. Todos devem seguir o naipe, e quem não tem joga qualquer carta. A maior carta desse naipe leva as quatro, e quem a jogou começa a próxima. O ás é a maior.', cards: '2c' },
    { head: 'Copas', text: 'Só dá para começar com copas depois que uma já caiu, a não ser que você só tenha copas. A dama de espadas não conta como copas.' },
    { head: 'A primeira vaza', text: 'Nada de copas nem dama de espadas na primeira vaza, a não ser que você não tenha outra carta.' },
    { head: 'Viralizar', text: 'Leve todas as 26 curtidas de uma rodada e você viraliza: 0 para você, 26 para cada um dos outros.' },
    { head: 'Uma dica', text: 'Quando não puder seguir o naipe, largue a dama de espadas ou uma carta alta de copas. O rei e o ás de espadas são perigosos: podem levar a dama.' },
  ],
};
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
export const TONGUES: Record<Lang, string> = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
