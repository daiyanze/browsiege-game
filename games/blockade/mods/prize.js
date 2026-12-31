// Sinking somebody repairs the ship and brings its skills back, and every minute the other fleet is seen for a while.
Blockade.mod({
  api: 1,
  id: 'prize',
  version: '1.0.0',
  name: { zh: '击沉有赏', en: 'Prize money', fr: 'Prime de guerre', de: 'Prisengeld', pt: 'Prêmio de guerra' },
  about: { zh: '击沉一艘就修好三成并补满技能，每分钟全体敌船暴露 8 秒', en: 'Sinking a ship repairs three tenths and brings skills back, and every minute all foes are seen for 8 seconds', fr: 'Couler un navire répare trois dixièmes et rend les compétences, et chaque minute les ennemis sont visibles 8 secondes', de: 'Ein versenktes Schiff repariert drei Zehntel und bringt Fähigkeiten zurück, jede Minute sind alle Gegner 8 Sekunden zu sehen', pt: 'Afundar um navio conserta três décimos e devolve as habilidades, e a cada minuto os inimigos ficam visíveis por 8 segundos' },
  on: {
    sunk(game, who, byMe) { if (who === 'theirs' && byMe) { game.heal(0.3); game.skills(); game.load(); } },
    second(game, secs) { if (secs % 60 === 0) { game.spot(8); game.say({ zh: '敌船暴露', en: 'Enemies in sight', fr: 'Ennemis en vue', de: 'Feinde in Sicht', pt: 'Inimigos à vista' }); } },
  },
});
