// The team that is 3 lives behind has its tricks ready again every three seconds.
Brawl.mod({
  api: 1,
  id: 'comeback',
  version: '1.0.0',
  name: { zh: '绝地反击', en: 'Comeback', fr: 'Remontada', de: 'Aufholjagd', pt: 'Virada' },
  about: { zh: '落后 3 条命的一队，绝招冷却更快', en: 'A team that is 3 lives behind gets its tricks back sooner', fr: 'Une équipe à 3 vies de retard retrouve ses coups plus vite', de: 'Wer 3 Leben zurückliegt, hat seine Tricks schneller wieder', pt: 'O time 3 vidas atrás recarrega os golpes mais rápido' },
  lives: 15,
  on: {
    start(game) {
      game.say({ zh: '落后的一队会得到帮助', en: 'Help comes to whoever is behind', fr: 'L’équipe menée sera aidée', de: 'Wer zurückliegt, bekommt Hilfe', pt: 'Quem estiver atrás ganha ajuda' });
    },
    second(game, secs) {
      const [blue, orange] = game.lives;
      if (secs % 3 || Math.abs(blue - orange) < 3) return;
      const behind = blue < orange ? 0 : 1;
      for (const f of game.fighters) if (f.team === behind) game.ready(f.id);
    },
  },
});
