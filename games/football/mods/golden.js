// The later a goal, the more it is worth, so nobody can lean back.
Football.mod({
  api: 1,
  id: 'golden',
  version: '1.0.0',
  name: { zh: '越晚越值钱', en: 'Late goals count more', fr: 'Les buts tardifs comptent plus', de: 'Späte Tore zählen mehr', pt: 'Gol tarde vale mais' },
  about: { zh: '下半场进球算两个；进球后，丢球的一方体力回满', en: 'A goal in the second half counts twice, and whoever concedes gets its breath back', fr: 'Un but en seconde période compte double, et l’équipe qui encaisse retrouve son souffle', de: 'Ein Tor in der zweiten Hälfte zählt doppelt, und wer eins kassiert, ist wieder bei Kräften', pt: 'Gol no segundo tempo vale dois, e quem sofre o gol recupera o fôlego' },
  on: {
    goal(game, side) {
      game.breath(side === 'mine' ? 'theirs' : 'mine', 1);
      if (game.half < 2) return;
      game.score(side, 1);
      game.say({ zh: '下半场进球，算两个！', en: 'Second half: that counts twice!', fr: 'Seconde période : ça compte double !', de: 'Zweite Hälfte: Das zählt doppelt!', pt: 'Segundo tempo: vale dois!' });
    },
  },
});
