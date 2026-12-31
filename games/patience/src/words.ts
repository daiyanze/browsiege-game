// Every word of the patiences, in the five languages of the website.
const SUITS = ['红桃', '方块', '黑桃', '梅花'];
const zh = {
  title: '空标签页',
  lead: '十一种接龙，每一局都有办法赢。',
  card: (sign: string, suit: number) => `${SUITS[suit]} ${sign}`,
  no: (n: number) => `第 ${n} 局`,
  daily: (m: number, d: number) => `${m} 月 ${d} 日`,
  steps: (n: number) => `${n} 步`,
  level: '难度',
  start: '开始', resume: '继续上一局', fresh: '新的一局',
  today: '每日一局', todayDone: (n: number) => `今天完成了，连续 ${n} 天`, streak: (n: number) => `每日一局，已连续 ${n} 天`,
  number: '局号', numberHint: (n: number) => `1 到 ${n}`, go: '玩这局',
  rules: '怎么玩', close: '知道了', menu: '菜单', paused: '菜单', back: '回到牌桌', restart: '重来这一局', quit: '换难度或局号', others: '换个玩法', hall: '返回列表', going: '有一局没玩完',
  undo: '撤回', hint: '提示', again: '重来',
  mute: '声音', auto: '自动收牌', warn: '走不通时提醒', on: '开', off: '关',
  restarted: '这一局重新开始了', restore: '回到刚才',
  thinking: '正在算下一步…', unknown: '这个局面太难算，给不出提示',
  hinted: '黄框的牌搬到红框。再按一次提示就替你走',
  dead: '从这里已经赢不了了', rewind: '退回到还能赢的那步', rewinding: '正在找还能赢的那步…', ignore: '继续试',
  rewound: (n: number) => `退回了 ${n} 步，这里还能赢`,
  covered: '上面压着别的牌，搬不动', nowhere: '这张牌现在没有地方可以去',
  partner: (sign: string) => `再点一张 ${sign}，凑成 13`,
  fillFirst: '先把空列放上牌，才能发新的一排', noStock: '牌堆已经用完了',
  tooMany: (n: number, max: number) => `要搬 ${n} 张，现在最多一次搬 ${max} 张`,
  swapped: (a: number, b: number) => `第 ${a} 局在这个难度没验证出解法，换成了第 ${b} 局`,
  won: '全部收好了！', wonAbout: (steps: number, time: string) => `${steps} 步，用时 ${time}`,
  best: (steps: number) => `这个难度最少 ${steps} 步`, record: '这个难度的最少步数！', total: (n: number) => `这个难度共赢了 ${n} 局`, and: '，',
  keys: '方向键选牌，回车自动走，空格拿起来自己放，Z 撤回，H 提示，Esc 菜单',
  padKeys: '{yes} 自动走　{west} 拿起来自己放　{no} 撤回　{north} 提示　{menu} 菜单',
  /** The same in every game. */
  rulesAll: [
    ['点和拖', '点一下牌，它自己去合适的地方。想自己决定，就拖过去。'],
    ['走不通时', '如果从当前局面已经赢不了，会提醒你，并能一下退回到还能赢的那步。菜单里可以关掉。'],
  ] as [string, string][],
  games: {
    klondike: {
      name: '经典接龙', line: '七列牌，从牌堆翻牌，红黑交替往下接', modes: [['翻一张', '每次翻 1 张'], ['翻三张', '每次翻 3 张']],
      rules: [
        ['目标', '四门花色各从 A 收到 K，全部收进书签就赢。'],
        ['列', '从大到小往下接，红黑交替：黑 9 上可以放红 8。上面的牌搬走后，盖着的牌会翻开。'],
        ['空列', '只有 K 能放进空列。排好的一串可以一起搬。'],
        ['牌堆', '点牌堆翻新牌，最上面那张可以用。翻完再点一下，从头再来，不限次数。'],
      ],
    },
    spider: {
      name: '蜘蛛接龙', line: '十列牌，凑齐同花色 K 到 A 就收走', modes: [['一种花色', '全是黑桃'], ['两种花色', '黑桃和红桃'], ['四种花色', '最难']],
      rules: [
        ['目标', '在列里排出同一花色的 K 到 A，它会自动收走。收满八组就赢。一共两副牌。'],
        ['列', '从大到小往下接，花色不限：9 上可以放任何 8。空列可以放任何牌。'],
        ['一串', '只有同花色连着的一串才能一起搬。'],
        ['牌堆', '走不动时点牌堆，给每一列发一张。有空列时不能发。'],
      ],
    },
    freecell: {
      name: '空当接龙', line: '牌全部翻开，靠空标签页周转', modes: [['普通', '4 个空标签页'], ['困难', '3 个空标签页'], ['极难', '2 个空标签页']],
      rules: [
        ['目标', '四门花色各从 A 收到 K，全部收进书签就赢。'],
        ['列', '从大到小往下接，红黑交替：黑 9 上可以放红 8。空出来的列可以放任何牌。'],
        ['空标签页', '每个空标签页可以暂放一张牌。'],
        ['一次搬几张', '排好的一串可以一起搬。空标签页和空列越多，一次能搬的越多。'],
      ],
    },
    peaks: {
      name: '三峰', line: '收走比手上那张大 1 或小 1 的牌', modes: [['普通', '']],
      rules: [
        ['目标', '把三座牌山全部收走就赢。'],
        ['收牌', '点一张比下面手牌大 1 或小 1 的牌，花色不限。K 和 A 也算相连。收走的牌变成新的手牌，可以一直连下去。'],
        ['盖着的牌', '压在上面的两张都收走后，它才会翻开。'],
        ['牌堆', '没有能收的牌时，点牌堆换一张手牌。牌堆只有一遍。'],
      ],
    },
    pyramid: {
      name: '金字塔', line: '两张加起来是 13，一起拿走', modes: [['普通', '牌堆能翻 3 遍'], ['困难', '牌堆只翻 1 遍']],
      rules: [
        ['目标', '把金字塔的 28 张牌全部拿走就赢。'],
        ['配对', '两张没被压住的牌加起来是 13，就能一起拿走。J 是 11，Q 是 12，A 是 1。K 自己就是 13，单独拿走。'],
        ['点两张', '先点一张，再点另一张。只有一种配法时，点一下就行。'],
        ['牌堆', '点牌堆翻一张新牌，翻开的最上面那张也能配对。'],
      ],
    },
    golf: {
      name: '高尔夫', line: '七列牌全翻开，收走大 1 或小 1 的牌', modes: [['普通', '']],
      rules: [
        ['目标', '把七列牌全部收走就赢。'],
        ['收牌', '点一张比手牌大 1 或小 1 的牌，花色不限，只能收每列最下面那张。收走的牌变成新的手牌，可以一直连下去。'],
        ['A 和 K', '它们不相连：A 旁边只有 2，K 旁边只有 Q。'],
        ['牌堆', '没有能收的牌时，点牌堆换一张手牌。牌堆只有一遍。'],
      ],
    },
    yukon: {
      name: '育空', line: '没有牌堆，没排好的一叠也能整叠搬', modes: [['普通', '']],
      rules: [
        ['目标', '四门花色各从 A 收到 K，全部收进书签就赢。'],
        ['列', '从大到小往下接，红黑交替：黑 9 上可以放红 8。盖着的牌露出来就会翻开。'],
        ['整叠搬', '任何翻开的牌都能搬，压在它上面的牌一起走，不用排好。只看最上头那张接不接得上。'],
        ['空列', '只有 K 能放进空列，可以带着压在它上面的牌。'],
      ],
    },
    scorpion: {
      name: '蝎子', line: '在列里排出四条同花色的 K 到 A', modes: [['普通', '']],
      rules: [
        ['目标', '在列里排出四条同花色的 K 到 A 就赢，不用收走。'],
        ['列', '只能接在同一花色、大 1 的牌上：红桃 9 上只能放红桃 8。'],
        ['整叠搬', '任何翻开的牌都能搬，压在它上面的牌一起走，不用排好。空列只能放 K。'],
        ['牌堆', '三张备用牌，点一下分别发到最左边三列，只能用一次。'],
      ],
    },
    canfield: {
      name: '坎菲尔德', line: '四列加 13 张备用牌，从随机的点数开始收', modes: [['普通', '']],
      rules: [
        ['目标', '四门花色各收满 13 张就赢。从发在书签里的那张点数开始收，四门都一样，K 后面接 A。空书签上写着从几开始。'],
        ['列', '从大到小往下接，红黑交替，A 上可以放 K。排好的一串可以一起搬。'],
        ['备用牌', '左边一叠 13 张，只能用最上面那张。有一列空了，它会自动补过去。备用牌用完后，空列可以放任何牌。'],
        ['牌堆', '点牌堆一次翻三张，最上面那张可以用。翻完再点一下从头再来，不限次数。'],
      ],
    },
    forty: {
      name: '四十大盗', line: '十列牌，一次只搬一张，同花色往下接', modes: [['普通', '']],
      rules: [
        ['目标', '两副牌，八个书签各从 A 收到 K，全部收完就赢。'],
        ['列', '只能接在同一花色、大 1 的牌上：红桃 9 上只能放红桃 8。空列可以放任何牌。'],
        ['一次一张', '每次只能搬一列最下面那张，排好的也不能一起搬。'],
        ['牌堆', '点牌堆翻一张新牌，翻开的最上面那张可以用。牌堆只有一遍。'],
      ],
    },
    baker: {
      name: '同花空当', line: '和空当一样，但只能同花色往下接', modes: [['普通', '4 个空标签页']],
      rules: [
        ['目标', '四门花色各从 A 收到 K，全部收进书签就赢。'],
        ['列', '只能接在同一花色、大 1 的牌上：红桃 9 上只能放红桃 8。空出来的列可以放任何牌。'],
        ['空标签页', '每个空标签页可以暂放一张牌。'],
        ['一次搬几张', '排好的一串可以一起搬。空标签页和空列越多，一次能搬的越多。'],
      ],
    },
  } as Record<string, { name: string; line: string; modes: [string, string][]; rules: [string, string][] }>,
};
export type Words = typeof zh;
const s = (n: number) => (n === 1 ? '' : 's');
/** Card names: rank, then suit, joined as the language does it. */
const named = (suits: string[], of: string) => (sign: string, suit: number) => `${sign}${of}${suits[suit]}`;
const en: Words = {
  title: 'Blank Tabs',
  lead: 'Eleven kinds of solitaire. Every deal can be won.',
  card: named(['hearts', 'diamonds', 'spades', 'clubs'], ' of '),
  no: (n) => `Deal ${n}`,
  daily: (m, d) => `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${d}`,
  steps: (n) => `${n} move${s(n)}`,
  level: 'Difficulty',
  start: 'Start', resume: 'Continue', fresh: 'New deal',
  today: 'Daily deal', todayDone: (n) => `Done today, ${n} day${s(n)} in a row`, streak: (n) => `Daily deal, ${n} day${s(n)} in a row`,
  number: 'Deal', numberHint: (n) => `1 to ${n}`, go: 'Play it',
  rules: 'How to play', close: 'Got it', menu: 'Menu', paused: 'Menu', back: 'Back to the table', restart: 'Restart this deal', quit: 'Change level or deal', others: 'Other games', hall: 'All games', going: 'Game in progress',
  undo: 'Undo', hint: 'Hint', again: 'Restart',
  mute: 'Sound', auto: 'Move safe cards home', warn: 'Warn when it is lost', on: 'On', off: 'Off',
  restarted: 'This deal starts over', restore: 'Take it back',
  thinking: 'Looking for the next move…', unknown: 'This position is too hard to work out, no hint',
  hinted: 'Yellow frame to red frame. Press Hint again to make the move',
  dead: 'This can no longer be won', rewind: 'Go back to where it can', rewinding: 'Looking for the last winnable move…', ignore: 'Keep trying',
  rewound: (n) => `Went back ${n} move${s(n)}. It can be won from here`,
  covered: 'Other cards are on top of it', nowhere: 'This card has nowhere to go right now',
  partner: (sign) => `Now choose a ${sign} to make 13`,
  fillFirst: 'Put a card in every empty column before you deal a new row', noStock: 'The stock is used up',
  tooMany: (n, max) => `That is ${n} cards. You can move ${max} at once right now`,
  swapped: (a, b) => `We found no way to win deal ${a} at this level, so this is deal ${b}`,
  won: 'All cleared!', wonAbout: (n, time) => `${n} move${s(n)} in ${time}`,
  best: (n) => `Best at this level: ${n} moves`, record: 'Your best at this level!', total: (n) => `${n} win${s(n)} at this level`, and: '. ',
  keys: 'Arrows choose, Enter moves, Space picks up, Z undo, H hint, Esc menu',
  padKeys: '{yes} move   {west} pick up   {no} undo   {north} hint   {menu} menu',
  rulesAll: [
    ['Tap or drag', 'Tap a card and it goes where it fits. Drag it to choose the place yourself.'],
    ['When you are stuck', 'If the game can no longer be won, you are told, and one press takes you back to where it still could. You can turn this off in the menu.'],
  ],
  games: {
    klondike: {
      name: 'Klondike', line: 'Seven columns and a stock. Build down, red on black', modes: [['Draw one', '1 card at a time'], ['Draw three', '3 cards at a time']],
      rules: [
        ['Goal', 'Move each suit to the bookmarks, from ace to king.'],
        ['Columns', 'Build down in alternating colors: a red 8 goes on a black 9. When a face-down card is uncovered, it turns over.'],
        ['Empty columns', 'Only a king can go there. Cards in sequence move together.'],
        ['Stock', 'Tap it to turn cards. The top one can be played. When it runs out, tap again to start over, as often as you like.'],
      ],
    },
    spider: {
      name: 'Spider', line: 'Ten columns. Line up a suit from king to ace to clear it', modes: [['One suit', 'spades only'], ['Two suits', 'spades and hearts'], ['Four suits', 'hardest']],
      rules: [
        ['Goal', 'Build a full suit from king to ace in a column and it is cleared. Clear all eight. There are two decks.'],
        ['Columns', 'Build down in any suit: any 8 goes on a 9. Any card can go in an empty column.'],
        ['Moving together', 'Only cards in sequence and of one suit move together.'],
        ['Stock', 'When you are stuck, tap it to deal one card to every column. No column may be empty.'],
      ],
    },
    freecell: {
      name: 'FreeCell', line: 'All cards face up. Use blank tabs to make room', modes: [['Normal', '4 blank tabs'], ['Hard', '3 blank tabs'], ['Expert', '2 blank tabs']],
      rules: [
        ['Goal', 'Move each suit to the bookmarks, from ace to king.'],
        ['Columns', 'Build down in alternating colors: a red 8 goes on a black 9. Any card can go in an empty column.'],
        ['Blank tabs', 'Each blank tab can hold one card for a while.'],
        ['Moving together', 'Cards in sequence move together. The more blank tabs and empty columns, the more at once.'],
      ],
    },
    peaks: {
      name: 'TriPeaks', line: 'Take cards one higher or one lower than yours', modes: [['Normal', '']],
      rules: [
        ['Goal', 'Clear all three peaks.'],
        ['Taking cards', 'Tap a card one higher or one lower than the card at the bottom, in any suit. King and ace are neighbors. The card you take becomes the new one, so you can keep going.'],
        ['Face-down cards', 'They turn over when both cards on top are gone.'],
        ['Stock', 'When nothing fits, tap it for a new card. You go through it once.'],
      ],
    },
    pyramid: {
      name: 'Pyramid', line: 'Remove two cards that add up to 13', modes: [['Normal', '3 times through'], ['Hard', '1 time through']],
      rules: [
        ['Goal', 'Remove all 28 cards of the pyramid.'],
        ['Pairs', 'Two uncovered cards that add up to 13 go away together. A jack is 11, a queen 12, an ace 1. A king is 13 and goes alone.'],
        ['Two taps', 'Tap one card, then the other. If only one pair is possible, one tap is enough.'],
        ['Stock', 'Tap it to turn a card. The top open card can be paired too.'],
      ],
    },
    golf: {
      name: 'Golf', line: 'Seven open columns. Take one higher or one lower', modes: [['Normal', '']],
      rules: [
        ['Goal', 'Clear all seven columns.'],
        ['Taking cards', 'Tap the last card of a column if it is one higher or one lower than yours, in any suit. The card you take becomes the new one, so you can keep going.'],
        ['Ace and king', 'They are not neighbors here. Only a 2 goes with an ace, only a queen with a king.'],
        ['Stock', 'When nothing fits, tap it for a new card. You go through it once.'],
      ],
    },
    yukon: {
      name: 'Yukon', line: 'No stock, but piles move even when out of order', modes: [['Normal', '']],
      rules: [
        ['Goal', 'Move each suit to the bookmarks, from ace to king.'],
        ['Columns', 'Build down in alternating colors: a red 8 goes on a black 9. When a face-down card is uncovered, it turns over.'],
        ['Moving a pile', 'You can move any open card, and everything on top of it comes along, in order or not. Only the card you take has to fit.'],
        ['Empty columns', 'Only a king can go there, with whatever lies on it.'],
      ],
    },
    scorpion: {
      name: 'Scorpion', line: 'Line up all four suits from king to ace', modes: [['Normal', '']],
      rules: [
        ['Goal', 'Line up each suit from king to ace in a column. They stay where they are.'],
        ['Columns', 'A card only goes on the next higher one of its own suit: the 8 of hearts on the 9 of hearts.'],
        ['Moving a pile', 'You can move any open card, and everything on top of it comes along, in order or not. Only a king can go in an empty column.'],
        ['Stock', 'Three spare cards. Tap once to deal them to the three columns on the left.'],
      ],
    },
    canfield: {
      name: 'Canfield', line: 'Four columns and 13 cards in reserve', modes: [['Normal', '']],
      rules: [
        ['Goal', 'Fill all four bookmarks with 13 cards each. All suits start at the rank dealt there, and an ace follows a king. Empty bookmarks show where to start.'],
        ['Columns', 'Build down in alternating colors. A king goes on an ace. Cards in sequence move together.'],
        ['Reserve', 'The 13 cards on the left. Only the top one can be played, and it fills any empty column by itself. When they are gone, any card can go in an empty column.'],
        ['Stock', 'Tap it to turn three cards. The top one can be played. When it runs out, tap again to start over, as often as you like.'],
      ],
    },
    forty: {
      name: 'Forty Thieves', line: 'Ten columns, one card at a time, suit on suit', modes: [['Normal', '']],
      rules: [
        ['Goal', 'There are two decks. Fill all eight bookmarks, each with one suit from ace to king.'],
        ['Columns', 'A card only goes on the next higher one of its own suit: the 8 of hearts on the 9 of hearts. Any card can go in an empty column.'],
        ['One at a time', 'Only the last card of a column moves, even if the cards are in sequence.'],
        ['Stock', 'Tap it to turn a card. The top open card can be played. You go through it once.'],
      ],
    },
    baker: {
      name: 'Baker’s Game', line: 'Like FreeCell, but suit on suit', modes: [['Normal', '4 blank tabs']],
      rules: [
        ['Goal', 'Move each suit to the bookmarks, from ace to king.'],
        ['Columns', 'A card only goes on the next higher one of its own suit: the 8 of hearts on the 9 of hearts. Any card can go in an empty column.'],
        ['Blank tabs', 'Each blank tab can hold one card for a while.'],
        ['Moving together', 'Cards in sequence move together. The more blank tabs and empty columns, the more at once.'],
      ],
    },
  },
};
const fr: Words = {
  title: 'Blank Tabs',
  lead: 'Onze réussites. Chaque donne peut être gagnée.',
  card: named(['cœur', 'carreau', 'pique', 'trèfle'], ' de '),
  no: (n) => `Donne ${n}`,
  daily: (m, d) => `${d} ${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][m - 1]}`,
  steps: (n) => `${n} coup${n > 1 ? 's' : ''}`,
  level: 'Difficulté',
  start: 'Jouer', resume: 'Continuer', fresh: 'Nouvelle donne',
  today: 'Donne du jour', todayDone: (n) => `Réussie, ${n} jour${n > 1 ? 's' : ''} de suite`, streak: (n) => `Donne du jour, ${n} jour${n > 1 ? 's' : ''} de suite`,
  number: 'Donne', numberHint: (n) => `1 à ${n}`, go: 'La jouer',
  rules: 'Règles', close: 'Compris', menu: 'Menu', paused: 'Menu', back: 'Retour à la table', restart: 'Recommencer la donne', quit: 'Changer de niveau ou de donne', others: 'Autres réussites', hall: 'Tous les jeux', going: 'Partie en cours',
  undo: 'Annuler', hint: 'Indice', again: 'Rejouer',
  mute: 'Son', auto: 'Ranger les cartes sans risque', warn: 'Prévenir si c’est perdu', on: 'Oui', off: 'Non',
  restarted: 'La donne recommence', restore: 'Revenir en arrière',
  thinking: 'Recherche du prochain coup…', unknown: 'Position trop difficile à calculer, pas d’indice',
  hinted: 'Du cadre jaune au cadre rouge. Encore « Indice » pour jouer le coup',
  dead: 'La partie ne peut plus être gagnée', rewind: 'Revenir au dernier coup gagnable', rewinding: 'Recherche du dernier coup gagnable…', ignore: 'Continuer',
  rewound: (n) => `Retour de ${n} coup${n > 1 ? 's' : ''}. D’ici, c’est gagnable`,
  covered: 'D’autres cartes sont posées dessus', nowhere: 'Cette carte n’a pas de place pour l’instant',
  partner: (sign) => `Choisissez maintenant ${sign === 'Q' ? 'une' : 'un'} ${sign} pour faire 13`,
  fillFirst: 'Remplissez les colonnes vides avant de distribuer', noStock: 'La pioche est épuisée',
  tooMany: (n, max) => `Cela fait ${n} cartes. Vous pouvez en déplacer ${max} à la fois`,
  swapped: (a, b) => `Aucune solution trouvée pour la donne ${a} à ce niveau. Voici la donne ${b}`,
  won: 'Tout est rangé !', wonAbout: (n, time) => `${n} coup${n > 1 ? 's' : ''} en ${time}`,
  best: (n) => `Record à ce niveau : ${n} coups`, record: 'Votre record à ce niveau !', total: (n) => `${n} victoire${n > 1 ? 's' : ''} à ce niveau`, and: '. ',
  keys: 'Flèches : choisir, Entrée : jouer, Espace : prendre, Z : annuler, H : indice, Échap : menu',
  padKeys: '{yes} jouer   {west} prendre   {no} annuler   {north} indice   {menu} menu',
  rulesAll: [
    ['Toucher ou glisser', 'Touchez une carte, elle va où elle peut. Faites-la glisser pour choisir vous-même.'],
    ['En cas de blocage', 'Si la partie ne peut plus être gagnée, le jeu vous prévient et peut revenir au dernier coup gagnable. Cela se désactive dans le menu.'],
  ],
  games: {
    klondike: {
      name: 'Klondike', line: 'Sept colonnes et une pioche. Rouge sur noir, en descendant', modes: [['Une carte', '1 à la fois'], ['Trois cartes', '3 à la fois']],
      rules: [
        ['But', 'Rangez chaque couleur dans les favoris, de l’as au roi.'],
        ['Colonnes', 'On descend en alternant rouge et noir : un 8 rouge va sur un 9 noir. Une carte cachée se retourne quand elle est libre.'],
        ['Colonnes vides', 'Seul un roi peut y aller. Les cartes qui se suivent se déplacent ensemble.'],
        ['Pioche', 'Touchez-la pour retourner des cartes. Celle du dessus peut être jouée. À la fin, touchez encore pour recommencer, sans limite.'],
      ],
    },
    spider: {
      name: 'Spider', line: 'Dix colonnes. Alignez une couleur du roi à l’as', modes: [['Une couleur', 'que des piques'], ['Deux couleurs', 'piques et cœurs'], ['Quatre couleurs', 'le plus dur']],
      rules: [
        ['But', 'Alignez une couleur du roi à l’as dans une colonne et elle disparaît. Il y en a huit, avec deux jeux de cartes.'],
        ['Colonnes', 'On descend sans tenir compte de la couleur : tout 8 va sur un 9. Toute carte peut aller dans une colonne vide.'],
        ['Déplacer ensemble', 'Seules les cartes qui se suivent dans la même couleur se déplacent ensemble.'],
        ['Pioche', 'Si vous êtes bloqué, touchez-la pour ajouter une carte à chaque colonne. Aucune colonne ne doit être vide.'],
      ],
    },
    freecell: {
      name: 'FreeCell', line: 'Tout est visible. Les onglets vides font de la place', modes: [['Normal', '4 onglets vides'], ['Difficile', '3 onglets vides'], ['Expert', '2 onglets vides']],
      rules: [
        ['But', 'Rangez chaque couleur dans les favoris, de l’as au roi.'],
        ['Colonnes', 'On descend en alternant rouge et noir : un 8 rouge va sur un 9 noir. Toute carte peut aller dans une colonne vide.'],
        ['Onglets vides', 'Chaque onglet vide garde une carte en attente.'],
        ['Déplacer ensemble', 'Les cartes qui se suivent se déplacent ensemble. Plus il y a d’onglets et de colonnes vides, plus on en déplace.'],
      ],
    },
    peaks: {
      name: 'TriPeaks', line: 'Prenez une carte juste au-dessus ou au-dessous', modes: [['Normal', '']],
      rules: [
        ['But', 'Enlevez les trois sommets.'],
        ['Prendre', 'Touchez une carte d’un rang au-dessus ou au-dessous de la vôtre, en bas, quelle que soit la couleur. Le roi et l’as se suivent. La carte prise devient la vôtre, et vous pouvez enchaîner.'],
        ['Cartes cachées', 'Elles se retournent quand les deux cartes posées dessus sont parties.'],
        ['Pioche', 'Si rien ne va, touchez-la pour changer de carte. On ne la parcourt qu’une fois.'],
      ],
    },
    pyramid: {
      name: 'Pyramide', line: 'Enlevez deux cartes dont la somme fait 13', modes: [['Normal', 'pioche : 3 passages'], ['Difficile', 'pioche : 1 passage']],
      rules: [
        ['But', 'Enlevez les 28 cartes de la pyramide.'],
        ['Paires', 'Deux cartes libres dont la somme fait 13 partent ensemble. Le valet (J) vaut 11, la dame (Q) 12, l’as 1. Le roi (K) vaut 13 et part seul.'],
        ['Deux touches', 'Touchez une carte, puis l’autre. S’il n’y a qu’une paire possible, une touche suffit.'],
        ['Pioche', 'Touchez-la pour retourner une carte. La dernière retournée compte aussi pour les paires.'],
      ],
    },
    golf: {
      name: 'Golf', line: 'Tout est visible. Prenez juste au-dessus ou au-dessous', modes: [['Normal', '']],
      rules: [
        ['But', 'Videz les sept colonnes.'],
        ['Prendre', 'Touchez la dernière carte d’une colonne si elle est d’un rang au-dessus ou au-dessous de la vôtre, quelle que soit la couleur. La carte prise devient la vôtre, et vous pouvez enchaîner.'],
        ['As et roi', 'Ici, ils ne se suivent pas. Seul un 2 va avec l’as, seule une dame avec le roi.'],
        ['Pioche', 'Si rien ne va, touchez-la pour changer de carte. On ne la parcourt qu’une fois.'],
      ],
    },
    yukon: {
      name: 'Yukon', line: 'Pas de pioche, mais on déplace même les piles en désordre', modes: [['Normal', '']],
      rules: [
        ['But', 'Rangez chaque couleur dans les favoris, de l’as au roi.'],
        ['Colonnes', 'On descend en alternant rouge et noir : un 8 rouge va sur un 9 noir. Une carte cachée se retourne quand elle est libre.'],
        ['Déplacer une pile', 'Toute carte visible peut partir, avec tout ce qui est posé dessus, en ordre ou non. Seule la carte prise doit convenir.'],
        ['Colonnes vides', 'Seul un roi peut y aller, avec ce qui est posé dessus.'],
      ],
    },
    scorpion: {
      name: 'Scorpion', line: 'Alignez les quatre couleurs du roi à l’as', modes: [['Normal', '']],
      rules: [
        ['But', 'Alignez chaque couleur du roi à l’as dans une colonne. Les cartes restent en place.'],
        ['Colonnes', 'Une carte va seulement sur la suivante de sa couleur : le 8 de cœur sur le 9 de cœur.'],
        ['Déplacer une pile', 'Toute carte visible peut partir, avec tout ce qui est posé dessus, en ordre ou non. Seul un roi va dans une colonne vide.'],
        ['Pioche', 'Trois cartes de réserve. Touchez-la une fois pour les poser sur les trois colonnes de gauche.'],
      ],
    },
    canfield: {
      name: 'Canfield', line: 'Quatre colonnes et 13 cartes en réserve', modes: [['Normal', '']],
      rules: [
        ['But', 'Remplissez les quatre favoris, 13 cartes chacun. Toutes les couleurs commencent au rang déjà posé, et l’as suit le roi. Les favoris vides indiquent où commencer.'],
        ['Colonnes', 'On descend en alternant rouge et noir, et un roi va sur un as. Les cartes qui se suivent se déplacent ensemble.'],
        ['Réserve', 'Les 13 cartes à gauche. Seule celle du dessus se joue, et elle remplit d’elle-même une colonne vide. Quand il n’y en a plus, toute carte peut y aller.'],
        ['Pioche', 'Touchez-la pour retourner trois cartes. Celle du dessus peut être jouée. À la fin, touchez encore pour recommencer, sans limite.'],
      ],
    },
    forty: {
      name: 'Quarante voleurs', line: 'Dix colonnes, une carte à la fois, même couleur', modes: [['Normal', '']],
      rules: [
        ['But', 'Il y a deux jeux de cartes. Remplissez les huit favoris, chacun d’une couleur, de l’as au roi.'],
        ['Colonnes', 'Une carte va seulement sur la suivante de sa couleur : le 8 de cœur sur le 9 de cœur. Toute carte peut aller dans une colonne vide.'],
        ['Une à la fois', 'Seule la dernière carte d’une colonne se déplace, même si les cartes se suivent.'],
        ['Pioche', 'Touchez-la pour retourner une carte. La dernière retournée peut être jouée. On ne la parcourt qu’une fois.'],
      ],
    },
    baker: {
      name: 'Baker’s Game', line: 'Comme FreeCell, mais dans la même couleur', modes: [['Normal', '4 onglets vides']],
      rules: [
        ['But', 'Rangez chaque couleur dans les favoris, de l’as au roi.'],
        ['Colonnes', 'Une carte va seulement sur la suivante de sa couleur : le 8 de cœur sur le 9 de cœur. Toute carte peut aller dans une colonne vide.'],
        ['Onglets vides', 'Chaque onglet vide garde une carte en attente.'],
        ['Déplacer ensemble', 'Les cartes qui se suivent se déplacent ensemble. Plus il y a d’onglets et de colonnes vides, plus on en déplace.'],
      ],
    },
  },
};
const de: Words = {
  title: 'Blank Tabs',
  lead: 'Elf Patiencen. Jede Runde ist lösbar.',
  card: (sign, suit) => `${['Herz', 'Karo', 'Pik', 'Kreuz'][suit]} ${sign}`,
  no: (n) => `Spiel ${n}`,
  daily: (m, d) => `${d}. ${['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'][m - 1]}`,
  steps: (n) => `${n} ${n === 1 ? 'Zug' : 'Züge'}`,
  level: 'Schwierigkeit',
  start: 'Start', resume: 'Weiterspielen', fresh: 'Neues Spiel',
  today: 'Spiel des Tages', todayDone: (n) => `Heute geschafft, ${n} ${n === 1 ? 'Tag' : 'Tage'} in Folge`, streak: (n) => `Spiel des Tages, ${n} ${n === 1 ? 'Tag' : 'Tage'} in Folge`,
  number: 'Spiel', numberHint: (n) => `1 bis ${n}`, go: 'Spielen',
  rules: 'Regeln', close: 'Verstanden', menu: 'Menü', paused: 'Menü', back: 'Zurück zum Tisch', restart: 'Von vorn beginnen', quit: 'Stufe oder Spiel ändern', others: 'Andere Patiencen', hall: 'Alle Spiele', going: 'Angefangenes Spiel',
  undo: 'Zurück', hint: 'Tipp', again: 'Von vorn',
  mute: 'Ton', auto: 'Sichere Karten ablegen', warn: 'Warnen, wenn verloren', on: 'An', off: 'Aus',
  restarted: 'Das Spiel beginnt von vorn', restore: 'Rückgängig',
  thinking: 'Suche den nächsten Zug…', unknown: 'Diese Lage ist zu schwer zu berechnen, kein Tipp',
  hinted: 'Vom gelben zum roten Rahmen. Noch einmal „Tipp“ macht den Zug',
  dead: 'Das ist nicht mehr zu gewinnen', rewind: 'Zurück, bis es wieder geht', rewinding: 'Suche den letzten lösbaren Stand…', ignore: 'Weiter versuchen',
  rewound: (n) => `${n} ${n === 1 ? 'Zug' : 'Züge'} zurück. Von hier aus ist es lösbar`,
  covered: 'Darauf liegen noch andere Karten', nowhere: 'Diese Karte passt gerade nirgends',
  partner: (sign) => `Jetzt ${sign === 'Q' ? 'eine' : 'ein'} ${sign} wählen, das ergibt 13`,
  fillFirst: 'Erst jede leere Spalte füllen, dann neu austeilen', noStock: 'Der Stapel ist aufgebraucht',
  tooMany: (n, max) => `Das sind ${n} Karten. Gerade gehen höchstens ${max} auf einmal`,
  swapped: (a, b) => `Für Spiel ${a} fanden wir auf dieser Stufe keine Lösung. Das hier ist Spiel ${b}`,
  won: 'Alles aufgeräumt!', wonAbout: (n, time) => `${n} ${n === 1 ? 'Zug' : 'Züge'} in ${time}`,
  best: (n) => `Bestwert auf dieser Stufe: ${n} Züge`, record: 'Dein Bestwert auf dieser Stufe!', total: (n) => `${n} ${n === 1 ? 'Sieg' : 'Siege'} auf dieser Stufe`, and: '. ',
  keys: 'Pfeile: wählen, Enter: ziehen, Leertaste: aufnehmen, Z: zurück, H: Tipp, Esc: Menü',
  padKeys: '{yes} ziehen   {west} aufnehmen   {no} zurück   {north} Tipp   {menu} Menü',
  rulesAll: [
    ['Tippen oder ziehen', 'Tippe eine Karte an und sie geht dorthin, wo sie passt. Ziehe sie, wenn du selbst wählen willst.'],
    ['Wenn nichts mehr geht', 'Ist das Spiel nicht mehr zu gewinnen, sagen wir es dir, und du kommst mit einem Druck zum letzten lösbaren Stand. Im Menü lässt sich das abschalten.'],
  ],
  games: {
    klondike: {
      name: 'Klondike', line: 'Sieben Spalten und ein Stapel. Abwärts, Rot auf Schwarz', modes: [['Eine Karte', 'je 1 aufdecken'], ['Drei Karten', 'je 3 aufdecken']],
      rules: [
        ['Ziel', 'Lege jede Farbe vom Ass bis zum König in die Lesezeichen.'],
        ['Spalten', 'Abwärts, Rot und Schwarz im Wechsel: Eine rote 8 passt auf eine schwarze 9. Wird eine verdeckte Karte frei, dreht sie sich um.'],
        ['Leere Spalten', 'Nur ein König darf hinein. Eine geordnete Reihe bewegt sich zusammen.'],
        ['Stapel', 'Tippe ihn an, um Karten aufzudecken. Die oberste ist spielbar. Ist er leer, tippe noch einmal und es geht von vorn los, beliebig oft.'],
      ],
    },
    spider: {
      name: 'Spider', line: 'Zehn Spalten. Ordne eine Farbe vom König bis zum Ass', modes: [['Eine Farbe', 'nur Pik'], ['Zwei Farben', 'Pik und Herz'], ['Vier Farben', 'am schwersten']],
      rules: [
        ['Ziel', 'Ordne in einer Spalte eine Farbe vom König bis zum Ass, dann verschwindet sie. Acht davon gibt es, aus zwei Kartenspielen.'],
        ['Spalten', 'Abwärts, die Farbe ist egal: Jede 8 passt auf eine 9. In eine leere Spalte darf jede Karte.'],
        ['Zusammen bewegen', 'Nur eine Reihe in einer Farbe bewegt sich zusammen.'],
        ['Stapel', 'Kommst du nicht weiter, tippe ihn an: Jede Spalte bekommt eine Karte. Dabei darf keine Spalte leer sein.'],
      ],
    },
    freecell: {
      name: 'FreeCell', line: 'Alles liegt offen. Leere Tabs schaffen Platz', modes: [['Normal', '4 leere Tabs'], ['Schwer', '3 leere Tabs'], ['Experte', '2 leere Tabs']],
      rules: [
        ['Ziel', 'Lege jede Farbe vom Ass bis zum König in die Lesezeichen.'],
        ['Spalten', 'Abwärts, Rot und Schwarz im Wechsel: Eine rote 8 passt auf eine schwarze 9. In eine leere Spalte darf jede Karte.'],
        ['Leere Tabs', 'In jedem leeren Tab kannst du eine Karte zwischenlagern.'],
        ['Zusammen bewegen', 'Eine geordnete Reihe bewegt sich zusammen. Je mehr leere Tabs und Spalten, desto mehr Karten auf einmal.'],
      ],
    },
    peaks: {
      name: 'TriPeaks', line: 'Nimm Karten, die eins höher oder niedriger sind', modes: [['Normal', '']],
      rules: [
        ['Ziel', 'Räume alle drei Gipfel ab.'],
        ['Karten nehmen', 'Tippe eine Karte an, die eins höher oder niedriger ist als deine Karte unten. Die Farbe ist egal, König und Ass sind Nachbarn. Die genommene Karte ist deine neue, so kannst du immer weitermachen.'],
        ['Verdeckte Karten', 'Sie drehen sich um, sobald beide Karten darüber weg sind.'],
        ['Stapel', 'Passt nichts, tippe ihn für eine neue Karte an. Du gehst ihn nur einmal durch.'],
      ],
    },
    pyramid: {
      name: 'Pyramide', line: 'Nimm zwei Karten weg, die zusammen 13 ergeben', modes: [['Normal', 'Stapel 3-mal'], ['Schwer', 'Stapel 1-mal']],
      rules: [
        ['Ziel', 'Räume alle 28 Karten der Pyramide ab.'],
        ['Paare', 'Zwei freie Karten, die zusammen 13 ergeben, gehen gemeinsam weg. Bube (J) ist 11, Dame (Q) 12, Ass 1. Der König (K) zählt 13 und geht allein.'],
        ['Zweimal tippen', 'Tippe erst die eine, dann die andere Karte an. Gibt es nur ein mögliches Paar, reicht einmal.'],
        ['Stapel', 'Tippe ihn an, um eine Karte aufzudecken. Auch die oberste offene Karte zählt für Paare.'],
      ],
    },
    golf: {
      name: 'Golf', line: 'Alles liegt offen. Nimm eins höher oder eins niedriger', modes: [['Normal', '']],
      rules: [
        ['Ziel', 'Räume alle sieben Spalten ab.'],
        ['Karten nehmen', 'Tippe die letzte Karte einer Spalte an, wenn sie eins höher oder niedriger ist als deine. Die Farbe ist egal. Die genommene Karte ist deine neue, so kannst du immer weitermachen.'],
        ['Ass und König', 'Hier sind sie keine Nachbarn. Zum Ass passt nur eine 2, zum König nur eine Dame.'],
        ['Stapel', 'Passt nichts, tippe ihn für eine neue Karte an. Du gehst ihn nur einmal durch.'],
      ],
    },
    yukon: {
      name: 'Yukon', line: 'Kein Stapel, aber auch Ungeordnetes lässt sich bewegen', modes: [['Normal', '']],
      rules: [
        ['Ziel', 'Lege jede Farbe vom Ass bis zum König in die Lesezeichen.'],
        ['Spalten', 'Abwärts, Rot und Schwarz im Wechsel: Eine rote 8 passt auf eine schwarze 9. Wird eine verdeckte Karte frei, dreht sie sich um.'],
        ['Alles bewegen', 'Jede offene Karte darf umziehen, und alles, was auf ihr liegt, kommt mit, geordnet oder nicht. Nur die gewählte Karte muss passen.'],
        ['Leere Spalten', 'Nur ein König darf hinein, mit allem, was auf ihm liegt.'],
      ],
    },
    scorpion: {
      name: 'Skorpion', line: 'Ordne alle vier Farben vom König bis zum Ass', modes: [['Normal', '']],
      rules: [
        ['Ziel', 'Ordne jede Farbe in einer Spalte vom König bis zum Ass. Die Karten bleiben dort liegen.'],
        ['Spalten', 'Eine Karte passt nur auf die nächsthöhere ihrer Farbe: Herz 8 auf Herz 9.'],
        ['Alles bewegen', 'Jede offene Karte darf umziehen, und alles, was auf ihr liegt, kommt mit, geordnet oder nicht. In eine leere Spalte darf nur ein König.'],
        ['Stapel', 'Drei Karten in Reserve. Tippe ihn einmal an, und sie kommen auf die drei linken Spalten.'],
      ],
    },
    canfield: {
      name: 'Canfield', line: 'Vier Spalten und 13 Karten in Reserve', modes: [['Normal', '']],
      rules: [
        ['Ziel', 'Fülle alle vier Lesezeichen mit je 13 Karten. Alle Farben beginnen mit dem Wert, der dort schon liegt, und auf den König folgt das Ass. Leere Lesezeichen zeigen den Anfang.'],
        ['Spalten', 'Abwärts, Rot und Schwarz im Wechsel. Ein König passt auf ein Ass. Eine geordnete Reihe bewegt sich zusammen.'],
        ['Reserve', 'Die 13 Karten links. Nur die oberste ist spielbar, und sie füllt leere Spalten von selbst. Sind alle weg, darf jede Karte in eine leere Spalte.'],
        ['Stapel', 'Tippe ihn an, um drei Karten aufzudecken. Die oberste ist spielbar. Ist er leer, tippe noch einmal und es geht von vorn los, beliebig oft.'],
      ],
    },
    forty: {
      name: 'Vierzig Räuber', line: 'Zehn Spalten, eine Karte je Zug, Farbe auf Farbe', modes: [['Normal', '']],
      rules: [
        ['Ziel', 'Es sind zwei Kartenspiele. Fülle alle acht Lesezeichen, jedes mit einer Farbe vom Ass bis zum König.'],
        ['Spalten', 'Eine Karte passt nur auf die nächsthöhere ihrer Farbe: Herz 8 auf Herz 9. In eine leere Spalte darf jede Karte.'],
        ['Immer nur eine', 'Nur die letzte Karte einer Spalte lässt sich bewegen, auch wenn sie geordnet liegen.'],
        ['Stapel', 'Tippe ihn an, um eine Karte aufzudecken. Die oberste offene ist spielbar. Du gehst ihn nur einmal durch.'],
      ],
    },
    baker: {
      name: 'Baker’s Game', line: 'Wie FreeCell, aber Farbe auf Farbe', modes: [['Normal', '4 leere Tabs']],
      rules: [
        ['Ziel', 'Lege jede Farbe vom Ass bis zum König in die Lesezeichen.'],
        ['Spalten', 'Eine Karte passt nur auf die nächsthöhere ihrer Farbe: Herz 8 auf Herz 9. In eine leere Spalte darf jede Karte.'],
        ['Leere Tabs', 'In jedem leeren Tab kannst du eine Karte zwischenlagern.'],
        ['Zusammen bewegen', 'Eine geordnete Reihe bewegt sich zusammen. Je mehr leere Tabs und Spalten, desto mehr Karten auf einmal.'],
      ],
    },
  },
};
const pt: Words = {
  title: 'Blank Tabs',
  lead: 'Onze paciências. Toda partida tem solução.',
  card: named(['copas', 'ouros', 'espadas', 'paus'], ' de '),
  no: (n) => `Partida ${n}`,
  daily: (m, d) => `${d} de ${['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'][m - 1]}`,
  steps: (n) => `${n} jogada${s(n)}`,
  level: 'Dificuldade',
  start: 'Jogar', resume: 'Continuar', fresh: 'Nova partida',
  today: 'Partida do dia', todayDone: (n) => `Feita hoje, ${n} dia${s(n)} seguido${s(n)}`, streak: (n) => `Partida do dia, ${n} dia${s(n)} seguido${s(n)}`,
  number: 'Partida', numberHint: (n) => `1 a ${n}`, go: 'Jogar esta',
  rules: 'Como jogar', close: 'Entendi', menu: 'Menu', paused: 'Menu', back: 'Voltar à mesa', restart: 'Recomeçar a partida', quit: 'Mudar nível ou partida', others: 'Outras paciências', hall: 'Todos os jogos', going: 'Partida em andamento',
  undo: 'Desfazer', hint: 'Dica', again: 'Recomeçar',
  mute: 'Som', auto: 'Guardar cartas seguras', warn: 'Avisar se não dá mais', on: 'Sim', off: 'Não',
  restarted: 'A partida recomeçou', restore: 'Voltar atrás',
  thinking: 'Procurando a próxima jogada…', unknown: 'Difícil demais de calcular, sem dica',
  hinted: 'Da moldura amarela para a vermelha. Toque em Dica de novo para jogar',
  dead: 'Daqui não dá mais para ganhar', rewind: 'Voltar para onde ainda dá', rewinding: 'Procurando a última jogada com solução…', ignore: 'Continuar tentando',
  rewound: (n) => `Voltou ${n} jogada${s(n)}. Daqui ainda dá para ganhar`,
  covered: 'Há outras cartas em cima dela', nowhere: 'Esta carta não tem para onde ir agora',
  partner: (sign) => `Agora escolha ${sign === 'Q' ? 'uma' : 'um'} ${sign} para somar 13`,
  fillFirst: 'Preencha as colunas vazias antes de distribuir', noStock: 'O monte acabou',
  tooMany: (n, max) => `São ${n} cartas. Agora dá para mover até ${max} de uma vez`,
  swapped: (a, b) => `Não achamos solução para a partida ${a} neste nível. Esta é a ${b}`,
  won: 'Tudo guardado!', wonAbout: (n, time) => `${n} jogada${s(n)} em ${time}`,
  best: (n) => `Melhor neste nível: ${n} jogadas`, record: 'Seu melhor neste nível!', total: (n) => `${n} vitória${s(n)} neste nível`, and: '. ',
  keys: 'Setas escolhem, Enter joga, Espaço pega, Z desfaz, H dica, Esc menu',
  padKeys: '{yes} jogar   {west} pegar   {no} desfazer   {north} dica   {menu} menu',
  rulesAll: [
    ['Tocar ou arrastar', 'Toque numa carta e ela vai para onde cabe. Arraste para escolher o lugar.'],
    ['Quando travar', 'Se não dá mais para ganhar, o jogo avisa e volta com um toque para onde ainda dava. Você pode desligar isso no menu.'],
  ],
  games: {
    klondike: {
      name: 'Klondike', line: 'Sete colunas e um monte. Descendo, vermelho no preto', modes: [['Uma carta', 'vira 1 por vez'], ['Três cartas', 'vira 3 por vez']],
      rules: [
        ['Objetivo', 'Leve cada naipe para os favoritos, do ás ao rei.'],
        ['Colunas', 'Em ordem decrescente, alternando as cores: um 8 vermelho vai sobre um 9 preto. A carta fechada vira quando fica livre.'],
        ['Colunas vazias', 'Só um rei pode ir para lá. Cartas em sequência se movem juntas.'],
        ['Monte', 'Toque para virar cartas. A de cima pode ser jogada. Quando acabar, toque de novo para recomeçar, quantas vezes quiser.'],
      ],
    },
    spider: {
      name: 'Spider', line: 'Dez colunas. Monte um naipe do rei ao ás', modes: [['Um naipe', 'só espadas'], ['Dois naipes', 'espadas e copas'], ['Quatro naipes', 'o mais difícil']],
      rules: [
        ['Objetivo', 'Monte um naipe do rei ao ás numa coluna e ele sai da mesa. São oito, com dois baralhos.'],
        ['Colunas', 'Em ordem decrescente, em qualquer naipe: qualquer 8 vai sobre um 9. Qualquer carta pode ir para uma coluna vazia.'],
        ['Mover juntas', 'Só cartas em sequência e do mesmo naipe se movem juntas.'],
        ['Monte', 'Se travar, toque para dar uma carta a cada coluna. Nenhuma coluna pode estar vazia.'],
      ],
    },
    freecell: {
      name: 'FreeCell', line: 'Tudo à vista. As abas vazias abrem espaço', modes: [['Normal', '4 abas vazias'], ['Difícil', '3 abas vazias'], ['Extremo', '2 abas vazias']],
      rules: [
        ['Objetivo', 'Leve cada naipe para os favoritos, do ás ao rei.'],
        ['Colunas', 'Em ordem decrescente, alternando as cores: um 8 vermelho vai sobre um 9 preto. Qualquer carta pode ir para uma coluna vazia.'],
        ['Abas vazias', 'Cada aba vazia guarda uma carta por um tempo.'],
        ['Mover juntas', 'Cartas em sequência se movem juntas. Quanto mais abas e colunas vazias, mais cartas de uma vez.'],
      ],
    },
    peaks: {
      name: 'TriPeaks', line: 'Pegue cartas uma acima ou uma abaixo da sua', modes: [['Normal', '']],
      rules: [
        ['Objetivo', 'Retire os três picos.'],
        ['Pegar cartas', 'Toque numa carta um valor acima ou abaixo da sua, embaixo, de qualquer naipe. Rei e ás são vizinhos. A carta que você pega vira a sua, e dá para seguir em sequência.'],
        ['Cartas fechadas', 'Elas viram quando as duas de cima saem.'],
        ['Monte', 'Se nada servir, toque para trocar de carta. O monte só passa uma vez.'],
      ],
    },
    pyramid: {
      name: 'Pirâmide', line: 'Retire duas cartas que somam 13', modes: [['Normal', 'monte passa 3 vezes'], ['Difícil', 'monte passa 1 vez']],
      rules: [
        ['Objetivo', 'Retire as 28 cartas da pirâmide.'],
        ['Pares', 'Duas cartas livres que somam 13 saem juntas. O valete (J) vale 11, a dama (Q) 12 e o ás 1. O rei (K) vale 13 e sai sozinho.'],
        ['Dois toques', 'Toque numa carta e depois na outra. Se só houver um par possível, um toque basta.'],
        ['Monte', 'Toque para virar uma carta. A última virada também serve para os pares.'],
      ],
    },
    golf: {
      name: 'Golfe', line: 'Tudo à vista. Pegue uma acima ou uma abaixo', modes: [['Normal', '']],
      rules: [
        ['Objetivo', 'Limpe as sete colunas.'],
        ['Pegar cartas', 'Toque na última carta de uma coluna se ela for um valor acima ou abaixo da sua, de qualquer naipe. A carta que você pega vira a sua, e dá para seguir em sequência.'],
        ['Ás e rei', 'Aqui eles não são vizinhos. Com o ás só vai um 2, com o rei só uma dama.'],
        ['Monte', 'Se nada servir, toque para trocar de carta. O monte só passa uma vez.'],
      ],
    },
    yukon: {
      name: 'Yukon', line: 'Sem monte, mas até pilhas fora de ordem se movem', modes: [['Normal', '']],
      rules: [
        ['Objetivo', 'Leve cada naipe para os favoritos, do ás ao rei.'],
        ['Colunas', 'Em ordem decrescente, alternando as cores: um 8 vermelho vai sobre um 9 preto. A carta fechada vira quando fica livre.'],
        ['Mover uma pilha', 'Qualquer carta aberta pode sair, e tudo o que está em cima vai junto, em ordem ou não. Só a carta que você pega precisa encaixar.'],
        ['Colunas vazias', 'Só um rei pode ir para lá, com o que estiver em cima dele.'],
      ],
    },
    scorpion: {
      name: 'Escorpião', line: 'Monte os quatro naipes do rei ao ás', modes: [['Normal', '']],
      rules: [
        ['Objetivo', 'Monte cada naipe do rei ao ás numa coluna. As cartas ficam onde estão.'],
        ['Colunas', 'Uma carta só vai sobre a seguinte do mesmo naipe: o 8 de copas sobre o 9 de copas.'],
        ['Mover uma pilha', 'Qualquer carta aberta pode sair, e tudo o que está em cima vai junto, em ordem ou não. Só um rei vai para uma coluna vazia.'],
        ['Monte', 'Três cartas de reserva. Toque uma vez para pôr uma em cada uma das três colunas da esquerda.'],
      ],
    },
    canfield: {
      name: 'Canfield', line: 'Quatro colunas e 13 cartas de reserva', modes: [['Normal', '']],
      rules: [
        ['Objetivo', 'Encha os quatro favoritos com 13 cartas cada. Todos os naipes começam no valor que já está lá, e o ás vem depois do rei. Os favoritos vazios mostram onde começar.'],
        ['Colunas', 'Em ordem decrescente, alternando as cores. Um rei vai sobre um ás. Cartas em sequência se movem juntas.'],
        ['Reserva', 'As 13 cartas à esquerda. Só a de cima pode ser jogada, e ela preenche sozinha uma coluna vazia. Quando acabam, qualquer carta pode ir para uma coluna vazia.'],
        ['Monte', 'Toque para virar três cartas. A de cima pode ser jogada. Quando acabar, toque de novo para recomeçar, quantas vezes quiser.'],
      ],
    },
    forty: {
      name: 'Quarenta ladrões', line: 'Dez colunas, uma carta por vez, mesmo naipe', modes: [['Normal', '']],
      rules: [
        ['Objetivo', 'São dois baralhos. Encha os oito favoritos, cada um com um naipe do ás ao rei.'],
        ['Colunas', 'Uma carta só vai sobre a seguinte do mesmo naipe: o 8 de copas sobre o 9 de copas. Qualquer carta pode ir para uma coluna vazia.'],
        ['Uma por vez', 'Só a última carta de uma coluna se move, mesmo que estejam em sequência.'],
        ['Monte', 'Toque para virar uma carta. A última aberta pode ser jogada. O monte só passa uma vez.'],
      ],
    },
    baker: {
      name: 'Baker’s Game', line: 'Como FreeCell, mas no mesmo naipe', modes: [['Normal', '4 abas vazias']],
      rules: [
        ['Objetivo', 'Leve cada naipe para os favoritos, do ás ao rei.'],
        ['Colunas', 'Uma carta só vai sobre a seguinte do mesmo naipe: o 8 de copas sobre o 9 de copas. Qualquer carta pode ir para uma coluna vazia.'],
        ['Abas vazias', 'Cada aba vazia guarda uma carta por um tempo.'],
        ['Mover juntas', 'Cartas em sequência se movem juntas. Quanto mais abas e colunas vazias, mais cartas de uma vez.'],
      ],
    },
  },
};
/** What each language calls itself. */
export const TONGUES = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
