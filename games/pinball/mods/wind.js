// A gust every eight seconds, from another side each time, and an extra ball in play for every hundred hits.
let side = 1;
Pinball.mod({
  api: 1,
  id: 'wind',
  version: '1.0.0',
  name: { zh: '网络波动', en: 'Gusts on the line', fr: 'Coups de vent', de: 'Böen in der Leitung', pt: 'Rajadas na rede' },
  about: { zh: '每 8 秒一阵风把球吹偏，每碰 100 下多一颗球', en: 'A gust pushes the balls every 8 seconds, and every 100 hits bring another ball', fr: 'Une rafale toutes les 8 secondes, et une bille de plus tous les 100 coups', de: 'Alle 8 Sekunden eine Böe, und je 100 Treffer eine Kugel mehr', pt: 'Uma rajada a cada 8 segundos e mais uma bola a cada 100 toques' },
  on: {
    second(game, n) { if (n % 8 === 0) { side = -side; game.blow(side * 90, -40); game.say({ zh: side > 0 ? '风往右吹' : '风往左吹', en: side > 0 ? 'Wind to the right' : 'Wind to the left', fr: side > 0 ? 'Vent vers la droite' : 'Vent vers la gauche', de: side > 0 ? 'Wind nach rechts' : 'Wind nach links', pt: side > 0 ? 'Vento para a direita' : 'Vento para a esquerda' }); } },
    hit(game) { if (game.hits % 100 === 0) game.more(1); },
  },
});
