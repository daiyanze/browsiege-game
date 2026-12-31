// Every eight seconds the wind lifts everybody a little, and the leader a little less.
Climb.mod({
  api: 1,
  id: 'gusts',
  version: '1.0.0',
  name: { zh: '阵风', en: 'Gusts', fr: 'Rafales', de: 'Böen', pt: 'Rajadas' },
  about: { zh: '每 8 秒来一阵上升风，领先的人吹得少一点', en: 'Every 8 seconds a gust lifts everybody, the leader a little less', fr: 'Toutes les 8 secondes, une rafale soulève tout le monde, le premier un peu moins', de: 'Alle 8 Sekunden hebt eine Böe alle an, den Ersten etwas weniger', pt: 'A cada 8 segundos uma rajada levanta todos, o líder um pouco menos' },
  on: {
    second(game, secs) {
      if (secs % 8 === 7) game.say({ zh: '要起风了', en: 'Here comes the wind', fr: 'Le vent se lève', de: 'Gleich kommt Wind', pt: 'Lá vem o vento' });
      if (secs % 8) return;
      for (const r of game.racers) if (!r.done) game.push(r.id, 0, r.rank === 1 ? -700 : -1100);
    },
  },
});
