// Whoever is hit comes down on the pad and does not have to wait for a take-off.
Flight.mod({
  api: 1,
  id: 'parachute',
  version: '1.0.0',
  name: { zh: '带降落伞', en: 'Parachutes', fr: 'Parachutes', de: 'Fallschirme', pt: 'Paraquedas' },
  about: { zh: '被撞的飞机落在起飞点，不用再等点数起飞', en: 'Planes that are hit land on their pad and need no number to take off again', fr: 'Un avion touché se pose sur son aire et n’attend plus de nombre pour repartir', de: 'Getroffene Flugzeuge landen auf dem Startplatz und brauchen keine Zahl mehr zum Abheben', pt: 'Aviões atingidos pousam na base e não precisam de número para decolar de novo' },
  on: {
    hit(game, by, seat, plane) {
      game.put(seat, plane, 0);
      if (seat === 0) game.say({ zh: '降落伞打开了', en: 'Your parachute opens', fr: 'Votre parachute s’ouvre', de: 'Dein Fallschirm geht auf', pt: 'Seu paraquedas abriu' });
    },
  },
});
