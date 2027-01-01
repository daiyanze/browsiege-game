// After every eighth move the oldest plug that is still there falls out.
let order = [];
Gomoku.mod({
  api: 1,
  id: 'unplug',
  version: '1.0.0',
  name: { zh: '接触不良', en: 'Loose plugs', fr: 'Faux contact', de: 'Wackelkontakt', pt: 'Mau contato' },
  about: { zh: '每下八步，最早插上的那个插头会掉下来', en: 'Every eighth move the oldest plug falls out', fr: 'Tous les huit coups, la fiche la plus ancienne tombe', de: 'Nach jedem achten Zug fällt der älteste Stecker heraus', pt: 'A cada oito jogadas, a peça mais antiga cai' },
  on: {
    start() { order = []; },
    move(game, side, from, to) {
      order.push(to);
      if (order.length % 8) return;
      const old = order.find((cell) => game.at(cell) !== 0);
      if (old !== undefined && game.put(old, 0)) game.say({ zh: '掉了一个', en: 'One fell out', fr: 'Une fiche est tombée', de: 'Einer ist herausgefallen', pt: 'Uma peça caiu' });
    },
  },
});
