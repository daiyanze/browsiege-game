// A clean round is worth something, not only a bad one.
Hearts.mod({
  api: 1,
  id: 'clean',
  version: '1.0.0',
  name: { zh: '零赞有奖', en: 'Clean slate', fr: 'Page blanche', de: 'Weiße Weste', pt: 'Ficha limpa' },
  about: { zh: '一局下来没拿到赞的人，减掉 5 个赞；分数最低的人每局多记 2 个', en: 'Nobody likes you this round? Five likes come off. The leader gets two more each round', fr: 'Aucun like cette manche ? Cinq en moins. Le meneur en reçoit deux de plus à chaque manche', de: 'Kein Like in dieser Runde? Fünf werden gestrichen. Wer führt, bekommt je Runde zwei dazu', pt: 'Nenhuma curtida na rodada? Saem cinco. O líder ganha mais duas por rodada' },
  on: {
    round(game, points) {
      const lead = game.total.indexOf(Math.min(...game.total));
      points.forEach((n, seat) => { if (!n) game.likes(seat, -5); });
      game.likes(lead, 2);
      if (!points[0]) game.say({ zh: '零赞！减 5', en: 'No likes! Minus 5', fr: 'Zéro like ! Moins 5', de: 'Keine Likes! Minus 5', pt: 'Zero curtidas! Menos 5' });
    },
  },
});
