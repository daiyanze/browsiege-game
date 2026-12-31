// Three misses in a row and the reels may be held, with a few cookies on top.
const row = [0, 0, 0, 0];
Slots.mod({
  api: 1,
  id: 'mercy',
  version: '1.0.0',
  name: { zh: '三连空有补偿', en: 'Mercy rule', fr: 'Lot de consolation', de: 'Trostpreis', pt: 'Consolação' },
  about: { zh: '连续三次没中，得 60 块饼干，下一次可以按住转轮', en: 'After three misses in a row you get 60 cookies and may hold reels', fr: 'Après trois échecs d’affilée : 60 cookies et le droit de bloquer des rouleaux', de: 'Nach drei Nieten in Folge gibt es 60 Kekse, und Walzen dürfen gehalten werden', pt: 'Depois de três erros seguidos: 60 cookies e o direito de segurar rolos' },
  on: {
    start() { row.fill(0); },
    win(game, seat) { row[seat] = 0; },
    miss(game, seat) {
      if (++row[seat] < 3) return;
      row[seat] = 0;
      game.pay(seat, 60);
      game.hold(seat);
      if (seat === 0) game.say({ zh: '手气不好？给你 60', en: 'No luck? Here are 60', fr: 'Pas de chance ? En voici 60', de: 'Kein Glück? Hier sind 60', pt: 'Sem sorte? Tome 60' });
    },
  },
});
