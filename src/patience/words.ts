// Every word of the patiences. One language so far; another one is another object like this.
const SUITS = ['红桃', '方块', '黑桃', '梅花'];
export const T = {
  title: '空标签页',
  lead: '接龙合集，每一局都有办法赢。',
  card: (sign: string, suit: number) => `${SUITS[suit]} ${sign}`,
  no: (n: number) => `第 ${n} 局`,
  daily: (m: number, d: number) => `${m} 月 ${d} 日`,
  steps: (n: number) => `${n} 步`,
  level: '难度',
  start: '开始', resume: '继续上一局', fresh: '新的一局',
  today: '每日一局', todayDone: (n: number) => `今天完成了，连续 ${n} 天`, streak: (n: number) => `每日一局，已连续 ${n} 天`,
  number: '局号', numberHint: (n: number) => `1 到 ${n}`, go: '玩这局',
  rules: '怎么玩', close: '知道了', menu: '菜单', paused: '菜单', back: '回到牌桌', restart: '重来这一局', quit: '换难度或局号', others: '换个玩法', going: '有一局没玩完',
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
  best: (steps: number) => `这个难度最少 ${steps} 步`, record: '这个难度的最少步数！', total: (n: number) => `这个难度共赢了 ${n} 局`,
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
  } as Record<string, { name: string; line: string; modes: [string, string][]; rules: [string, string][] }>,
};
