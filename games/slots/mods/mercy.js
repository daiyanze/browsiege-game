// Three misses in a row and the reels may be held, with a few cookies on top.
const row = [0, 0, 0, 0];
Slots.mod({
  api: 1,
  id: 'mercy',
  version: '1.0.0',
  name: { zh: '三连空有补偿', en: 'Mercy rule', fr: 'Lot de consolation', de: 'Trostpreis', pt: 'Consolação' },
  about: { zh: '连续三次没中，得 6 块饼干，下一次可以按住转轮', en: 'After three misses in a row you get 6 cookies and may hold reels', fr: 'Après trois échecs d’affilée : 6 cookies et le droit de bloquer des rouleaux', de: 'Nach drei Nieten in Folge gibt es 6 Kekse, und Walzen dürfen gehalten werden', pt: 'Depois de três erros seguidos: 6 cookies e o direito de segurar rolos' },
  on: {
    start() { row.fill(0); },
    win(game, seat) { row[seat] = 0; },
    miss(game, seat) {
      if (++row[seat] < 3) return;
      row[seat] = 0;
      game.pay(seat, 6);
      game.hold(seat);
      if (seat === 0) game.say({ zh: '手气不好？给你 6', en: 'No luck? Here are 6', fr: 'Pas de chance ? En voici 6', de: 'Kein Glück? Hier sind 6', pt: 'Sem sorte? Tome 6' });
    },
  },
});
