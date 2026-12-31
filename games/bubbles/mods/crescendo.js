// Everybody's messages fly a field further every twelve seconds, and whoever takes somebody down is safe for a moment.
Bubbles.mod({
  api: 1,
  id: 'crescendo',
  version: '1.0.0',
  name: { zh: '越发越远', en: 'Crescendo', fr: 'Crescendo', de: 'Crescendo', pt: 'Crescendo' },
  about: { zh: '每 12 秒所有人的消息都多飞一格，你缠住对手后 2 秒内不会出事', en: 'Every 12 seconds all messages fly one field further, and catching somebody keeps you safe for two seconds', fr: 'Toutes les 12 secondes les messages vont une case plus loin, et attraper quelqu’un vous protège deux secondes', de: 'Alle 12 Sekunden fliegen alle Nachrichten ein Feld weiter, und wer jemanden fängt, ist zwei Sekunden sicher', pt: 'A cada 12 segundos todas as mensagens vão uma casa mais longe, e pegar alguém protege você por dois segundos' },
  on: {
    second(game, secs) {
      if (secs % 12) return;
      game.give('far', 'mine'); game.give('far', 'theirs');
      game.say({ zh: '再远一格', en: 'One field further', fr: 'Une case plus loin', de: 'Ein Feld weiter', pt: 'Uma casa mais longe' });
    },
    hung(game, who, byMe) { if (who === 'theirs' && byMe) game.safe(2); },
  },
});
