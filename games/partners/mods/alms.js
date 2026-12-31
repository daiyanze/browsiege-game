// Nobody is left far behind: whenever somebody is out, the one with the most cards puts one away.
Partners.mod({
  api: 1,
  id: 'alms',
  version: '1.0.0',
  name: { zh: '拉一把', en: 'A helping hand', fr: 'Coup de main', de: 'Helfende Hand', pt: 'Uma mãozinha' },
  about: { zh: '每有一人出完，手牌最多的人扔掉最小的两张；出炸弹的人捡回一张', en: 'Whenever somebody is out, whoever holds most puts two away; a bomb takes one card back', fr: 'Dès qu’un joueur a fini, celui qui a le plus de cartes en jette deux ; une bombe en fait reprendre une', de: 'Ist jemand fertig, legt der mit den meisten Karten zwei ab; eine Bombe holt eine zurück', pt: 'Quando alguém termina, quem tem mais cartas descarta duas; uma bomba pega uma de volta' },
  on: {
    out(game) {
      const most = game.cards.indexOf(Math.max(...game.cards));
      game.drop(most, 2);
      if (most === 0) game.say({ zh: '你扔掉两张小牌', en: 'You put two low cards away', fr: 'Vous jetez deux petites cartes', de: 'Du legst zwei kleine Karten ab', pt: 'Você descarta duas cartas baixas' });
    },
    play(game, seat, kind) { if (kind === 'bomb' || kind === 'four') game.draw(seat, 1); },
  },
});
