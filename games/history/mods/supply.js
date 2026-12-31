// Whoever gets through a night finds something at the camp in the morning.
Island.mod({
  api: 1,
  id: 'supply',
  version: '1.0.0',
  name: { zh: '清晨补给', en: 'Morning supplies', fr: 'Ravitaillement du matin', de: 'Morgenlieferung', pt: 'Entrega da manhã' },
  about: { zh: '撑过一夜就送木头、石头和吃的，并修好所有建筑', en: 'Every night survived brings wood, stone and food, and mends all buildings', fr: 'Chaque nuit passée apporte bois, pierre et vivres, et répare tout', de: 'Jede überstandene Nacht bringt Holz, Stein und Essen und repariert alles', pt: 'Cada noite vencida traz madeira, pedra e comida e conserta tudo' },
  on: {
    day(game, day) {
      game.give('wood', 10 + day * 4);
      game.give('stone', 6 + day * 2);
      game.give('food', 4);
      game.repair(9999);
      game.say({ zh: '补给到了', en: 'Supplies are here', fr: 'Le ravitaillement est là', de: 'Die Lieferung ist da', pt: 'A entrega chegou' });
    },
  },
});
