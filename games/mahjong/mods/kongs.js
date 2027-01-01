// Every kong is a party: whoever makes one gets something from the house, and so does whoever is last when a hand ends.
Mahjong.mod({
  api: 1,
  id: 'kongs',
  version: '1.0.0',
  name: { zh: '开杠有奖', en: 'Kong bonus', fr: 'Prime au kong', de: 'Kong-Bonus', pt: 'Bônus de kong' },
  about: { zh: '每开一杠多得 5 分；每盘结束，总分最低的人得 3 分', en: 'Five points for every kong; whoever is last after a hand gets three', fr: 'Cinq points par kong ; le dernier après chaque main en reçoit trois', de: 'Fünf Punkte für jeden Kong; wer nach einer Runde hinten liegt, bekommt drei', pt: 'Cinco pontos por kong; quem estiver em último após a mão ganha três' },
  on: {
    kong(game, seat) {
      game.points(seat, 5);
      if (!seat) game.say({ zh: '开杠！+5', en: 'Kong! +5', fr: 'Kong ! +5', de: 'Kong! +5', pt: 'Kong! +5' });
    },
    hand(game) { game.points(game.total.indexOf(Math.min(...game.total)), 3); },
  },
});
