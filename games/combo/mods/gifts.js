// A keycap falls next to the player every eight seconds, and a new skill makes everything ready.
const KEYS = ['H', 'F', 'R', 'E', 'W'];
Combo.mod({
  api: 1,
  id: 'gifts',
  version: '1.0.0',
  name: { zh: '天降键帽', en: 'Falling keycaps', fr: 'Pluie de touches', de: 'Tastenregen', pt: 'Chuva de teclas' },
  about: { zh: '每 8 秒身边掉一个键帽，拼出技能时其他技能立刻能用', en: 'A keycap falls next to you every eight seconds, and a new skill makes all others ready', fr: 'Une touche tombe près de vous toutes les huit secondes, et chaque nouvelle compétence recharge les autres', de: 'Alle acht Sekunden fällt eine Taste neben dir herab, und jede neue Fähigkeit macht alle anderen bereit', pt: 'Uma tecla cai ao seu lado a cada oito segundos, e cada nova habilidade recarrega as outras' },
  on: {
    second(game, secs) { if (secs % 8 === 0) game.cap(KEYS[(secs / 8) % KEYS.length]); },
    made(game, combo, level, mine) { if (mine) { game.ready(); game.say({ zh: '全部就绪', en: 'All ready', fr: 'Tout est prêt', de: 'Alles bereit', pt: 'Tudo pronto' }); } },
  },
});
