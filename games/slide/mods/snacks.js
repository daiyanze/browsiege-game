// Every sixty foes there is something from the road, and every new friend heals.
const FINDS = ['coffee', 'copy', 'freeze', 'patch', 'clear'];
Slide.mod({
  api: 1,
  id: 'snacks',
  version: '1.0.0',
  name: { zh: '边走边捡', en: 'Snacks on the way', fr: 'En-cas de route', de: 'Proviant unterwegs', pt: 'Lanches no caminho' },
  about: { zh: '每打掉 60 个弹窗得一样道具，有朋友加入时回 30 血', en: 'Something useful for every 60 foes, and 30 health whenever a friend joins', fr: 'Un objet tous les 60 ennemis, et 30 de vie quand un ami arrive', de: 'Etwas Nützliches je 60 Gegner und 30 Leben, wenn ein Freund dazukommt', pt: 'Um item útil a cada 60 inimigos e 30 de vida quando um amigo chega' },
  on: {
    dead(game) { if (game.kills % 60 === 0) game.find(FINDS[(game.kills / 60 - 1) % FINDS.length]); },
    joined(game) { game.heal(30); game.say({ zh: '欢迎！+30', en: 'Welcome! +30', fr: 'Bienvenue ! +30', de: 'Willkommen! +30', pt: 'Boas-vindas! +30' }); },
  },
});
