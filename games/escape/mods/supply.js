// Every door that opens has something for those who held it.
Exit404.mod({
  api: 1,
  id: 'supply',
  version: '1.0.0',
  name: { zh: '开门有奖', en: 'Door prizes', fr: 'Prix à la porte', de: 'Türprämie', pt: 'Prêmio na porta' },
  about: { zh: '每守完一段，得一把更强的枪和 150 字节，追的人先冻住 4 秒', en: 'A better gun and 150 bytes after every hold, and the chasers freeze for 4 seconds', fr: 'Après chaque attente, une meilleure arme, 150 octets et des poursuivants gelés 4 s', de: 'Nach jedem Halten eine bessere Waffe, 150 Bytes, und die Verfolger frieren 4 s ein', pt: 'Após cada defesa, uma arma melhor, 150 bytes e perseguidores congelados por 4 s' },
  on: {
    open(game, stage) {
      game.give(['smg', 'firewall', 'flooder'][Math.min(stage, 3) - 1]);
      game.pay(150);
      game.freeze(4);
      game.say({ zh: '新枪到手，快走！', en: 'A new gun. Run!', fr: 'Nouvelle arme. Fuyez !', de: 'Neue Waffe. Lauft!', pt: 'Arma nova. Corra!' });
    },
  },
});
