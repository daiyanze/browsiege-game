// Every fifth foe that is closed gives health and energy, and after every stretch there is a coffee.
let closed = 0;
CloseAll.mod({
  api: 1,
  id: 'snacks',
  version: '1.0.0',
  name: { zh: '边打边吃', en: 'Snack break', fr: 'Pause goûter', de: 'Snackpause', pt: 'Hora do lanche' },
  about: { zh: '每关掉 5 个回一点血和能量，过一段送一杯咖啡', en: 'Every 5 foes closed bring health and energy, every stretch a coffee', fr: '5 ennemis fermés rendent vie et énergie, chaque tronçon offre un café', de: '5 geschlossene Gegner bringen Leben und Energie, jeder Abschnitt einen Kaffee', pt: 'A cada 5 fechados, vida e energia; a cada trecho, um café' },
  on: {
    start() { closed = 0; },
    gone(game, foe) {
      if (foe === 'box' || ++closed % 5) return;
      game.heal(12);
      game.charge(25);
    },
    cleared(game) {
      game.give('coffee');
      game.say({ zh: '送你一杯咖啡', en: 'Have a coffee', fr: 'Un café offert', de: 'Ein Kaffee für dich', pt: 'Um café para você' });
    },
  },
});
