// A flag is worth more than holding it: the side that takes one strikes the other's traffic and gets better.
Busyline.mod({
  api: 1,
  id: 'relay',
  version: '1.0.0',
  name: { zh: '抢线奖励', en: 'Line bonus', fr: 'Prime de ligne', de: 'Leitungsbonus', pt: 'Bônus de linha' },
  about: { zh: '占下一个点，对方少 25 流量，自己人回血、车也修好一些', en: 'Taking a point costs the others 25 traffic, and heals and mends your side', fr: 'Prendre un point coûte 25 de trafic aux autres, soigne et répare votre camp', de: 'Ein erobertes Feld kostet die anderen 25 Verkehr und heilt und repariert deine Seite', pt: 'Tomar um ponto tira 25 de tráfego dos outros e cura e conserta o seu lado' },
  on: {
    taken(game, at, side) {
      game.lose(side === 'mine' ? 'theirs' : 'mine', 25);
      game.heal(40, side);
      game.mend(200, side);
      if (side === 'mine') game.say({ zh: '对方少 25 流量', en: 'The others lose 25 traffic', fr: 'Les autres perdent 25 de trafic', de: 'Die anderen verlieren 25 Verkehr', pt: 'Os outros perdem 25 de tráfego' });
    },
  },
});
