// Every chain of three or more leaves a popup on the board, and every 15 seconds a scroll bar comes by mail.
Cache.mod({
  api: 1,
  id: 'gifts',
  version: '1.0.0',
  name: { zh: '附件到了', en: 'You have mail', fr: 'Vous avez du courrier', de: 'Sie haben Post', pt: 'Chegou anexo' },
  about: { zh: '三连锁以上送一个弹窗，每 15 秒送一条滚动条', en: 'A chain of three leaves a popup, and every 15 seconds brings a scroll bar', fr: 'Une chaîne de trois laisse un pop-up, et une barre arrive toutes les 15 secondes', de: 'Eine Dreierkette bringt ein Pop-up, und alle 15 Sekunden kommt ein Scrollbalken', pt: 'Uma corrente de três deixa um pop-up, e a cada 15 segundos chega uma barra' },
  on: {
    clear(game, n, chain, who) { if (chain === 3 && who === 'mine') game.give('pop'); },
    second(game, n) { if (n % 15 === 0) { game.give(n % 30 ? 'row' : 'col'); game.say({ zh: '收到一条滚动条', en: 'A scroll bar has arrived', fr: 'Une barre est arrivée', de: 'Ein Scrollbalken ist da', pt: 'Chegou uma barra' }); } },
  },
});
