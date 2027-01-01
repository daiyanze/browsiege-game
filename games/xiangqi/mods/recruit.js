// A soldier that gets to the last row becomes a chariot.
Xiangqi.mod({
  api: 1,
  id: 'recruit',
  version: '1.0.0',
  name: { zh: '小兵升职', en: 'Promotion', fr: 'Promotion', de: 'Beförderung', pt: 'Promoção' },
  about: { zh: '兵卒走到对方底线，就变成车', en: 'A soldier that reaches the last row becomes a chariot', fr: 'Un soldat qui atteint la dernière rangée devient un char', de: 'Ein Soldat, der die letzte Reihe erreicht, wird ein Wagen', pt: 'Um soldado que chega à última fileira vira um carro' },
  on: {
    move(game, side, from, to, code) {
      const last = side ? to >= 81 : to < 9;
      if (Math.abs(code) !== 7 || !last || !game.put(to, side ? -5 : 5)) return;
      game.say({ zh: '升职了！', en: 'Promoted!', fr: 'Promu !', de: 'Befördert!', pt: 'Promovido!' });
    },
  },
});
