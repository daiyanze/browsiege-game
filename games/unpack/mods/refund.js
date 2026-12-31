// Whoever shoots well is given something: a head pays twice, and every third of one's own heals.
Unpack.mod({
  api: 1,
  id: 'refund',
  version: '1.0.0',
  name: { zh: '返现', en: 'Cashback', fr: 'Remboursement', de: 'Geld zurück', pt: 'Cashback' },
  about: { zh: '每局开始全队送护甲；你爆头多得 600，每击倒三个回满血', en: 'Free armour for your team each round; 600 more for a head, and full health for every third one down', fr: 'Armure offerte à l’équipe à chaque manche ; 600 de plus par tête, et la vie pleine tous les trois', de: 'Jede Runde Rüstung für dein Team; 600 mehr je Kopftreffer und volle Kraft bei jedem dritten', pt: 'Colete grátis para o time a cada rodada; 600 a mais por cabeça e vida cheia a cada três' },
  on: {
    round(game) { game.give('armor', 'mine'); },
    start(game) { game.give('armor', 'mine'); },
    kill(game, side, gun, head, me) {
      if (!me) return;
      if (head) { game.pay(600); game.say({ zh: '爆头！+600', en: 'Head! +600', fr: 'Tête ! +600', de: 'Kopf! +600', pt: 'Cabeça! +600' }); }
      if (game.kills % 3 === 0) game.heal(1000);
    },
  },
});
