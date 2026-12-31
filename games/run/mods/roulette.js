// Every twelve seconds the gun is another one.
const GUNS = ['rapid', 'spread', 'beam', 'rocket'];
Run.mod({
  api: 1,
  id: 'roulette',
  version: '1.0.0',
  name: { zh: '换枪轮盘', en: 'Gun roulette', fr: 'Roulette d’armes', de: 'Waffenroulette', pt: 'Roleta de armas' },
  about: { zh: '每 12 秒换一把枪，每打掉 10 个送一颗炸弹', en: 'Another gun every 12 seconds, and a bomb for every 10 foes', fr: 'Une autre arme toutes les 12 secondes, une bombe tous les 10 ennemis', de: 'Alle 12 Sekunden eine andere Waffe, je 10 Gegner eine Bombe', pt: 'Outra arma a cada 12 segundos e uma bomba a cada 10 inimigos' },
  on: {
    second(game, secs) {
      if (secs % 12) return;
      game.gun(GUNS[(secs / 12 - 1) % GUNS.length]);
      game.say({ zh: '换枪', en: 'New gun', fr: 'Nouvelle arme', de: 'Neue Waffe', pt: 'Arma nova' });
    },
    dead(game) { if (game.kills % 10 === 0) game.bombs(1); },
  },
});
