// A steal or a block freezes the other side for a moment, and shots from afar count one more.
const HELD = { zh: '定住', en: 'Frozen', fr: 'Gelés', de: 'Eingefroren', pt: 'Congelados' };
const other = (who) => (who === 'mine' ? 'theirs' : 'mine');
Hoops.mod({
  api: 1,
  id: 'freeze',
  version: '1.0.0',
  name: { zh: '抢断定身', en: 'Freeze', fr: 'Coup de froid', de: 'Schockfrost', pt: 'Congelamento' },
  about: { zh: '抢断或盖帽后，对方慢 2 秒，三分球算 4 分', en: 'A steal or a block slows the other side for two seconds, and threes count four', fr: 'Une interception ou un contre ralentit l’adversaire deux secondes, et les trois points en valent quatre', de: 'Ein Steal oder Block bremst die anderen zwei Sekunden, und Dreier zählen vier', pt: 'Um roubo ou toco deixa o adversário lento por dois segundos, e as de três valem quatro' },
  on: {
    steal(game, who) { game.slow(other(who), 2); game.say(HELD); },
    block(game, who) { game.slow(other(who), 2); game.say(HELD); },
    score(game, who, points) { if (points === 3) game.points(who, 1); },
  },
});
