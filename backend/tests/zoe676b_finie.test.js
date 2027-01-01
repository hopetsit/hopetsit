// 01/01/2027 (ZOE, contrôle P1 du build 676) — LE REFUS NEUF « garde finie » (hiddenLink2912.finishedStay676) ne doit JAMAIS empêcher
// un choix que le reste du serveur tient encore pour possible (slotWindow663 : la même demande y est négociable jusqu'à la fin
// du créneau). Toutes les formes de dates des apps et du site, 5 lieux, heure par heure. Aucune date du jour : horloge donnée.
const { finishedStay676 } = require('../src/utils/hiddenLink2912');
const { slotWindow } = require('../src/utils/slotWindow663');
const { zoneOf } = require('../src/utils/dayRule667');

const PLACES = { Paris: [48.8566, 2.3522], Dallas: [32.7763, -96.7969], 'San Francisco': [37.77, -122.41], Tokyo: [35.6762, 139.6503], Londres: [51.5072, -0.1276] };
const loc = ([lat, lng]) => ({ type: 'Point', coordinates: [lng, lat], lat, lng });
/** Instant réel de « jour, heure » sur l'horloge du lieu. */
const wall = (day, hm, tz) => {
  const guess = new Date(`${day}T${hm}:00.000Z`); const { wallMs } = require('../src/utils/dayRule667');
  let t = guess.getTime() - (wallMs(guess, tz) - guess.getTime()); t -= wallMs(new Date(t), tz) - guess.getTime(); return new Date(t);
};
const shapes = (place, tz) => {
  const l = loc(place); const mid = (d) => new Date(`${d}T00:00:00.000Z`);
  return {
    'garde, jour seul': { serviceTypes: ['house_sitting'], dayOnly: true, startDate: mid('2026-03-27'), endDate: mid('2026-03-30'), startDay: '2026-03-27', endDay: '2026-03-30', location: l },
    'garde ancienne, minuit UTC': { serviceTypes: ['house_sitting'], startDate: mid('2026-03-27'), endDate: mid('2026-03-30'), location: l },
    'promenade à heure dite, 30 min': { serviceTypes: ['dog_walking'], dayOnly: false, startDate: wall('2026-03-30', '18:00', tz), endDate: wall('2026-03-30', '18:30', tz), startDay: '2026-03-30', endDay: '2026-03-30', walkDurationMinutes: 30, location: l },
    'promenade sans fin': { serviceTypes: ['dog_walking'], dayOnly: false, startDate: wall('2026-03-30', '18:00', tz), endDate: null, startDay: '2026-03-30', location: l },
    'visite, jour seul, sans fin': { serviceTypes: ['home_visit'], dayOnly: true, startDate: mid('2026-03-30'), endDate: null, startDay: '2026-03-30', location: l },
  };
};
const hourly = function* hourly() { for (let t = Date.parse('2026-03-25T00:00:00Z'); t < Date.parse('2026-04-02T00:00:00Z'); t += 30 * 60000) yield new Date(t); };
const clash = (post, tz) => { const w = slotWindow(post, tz); const bad = []; for (const now of hourly()) if (finishedStay676(post, now) && w.end > now) bad.push(now.toISOString()); return bad; };

for (const [name, place] of Object.entries(PLACES)) {
  const tz = zoneOf(loc(place));
  test.each(Object.entries(shapes(place, tz)))(`${name} : %s — jamais refusée tant que le créneau court, toujours refusée 2 jours après`, (_, post) => {
    expect(clash(post, tz)).toEqual([]);
    expect(finishedStay676(post, new Date('2026-04-01T12:30:00Z'))).toBe(true);
    expect(finishedStay676(post, new Date('2026-03-29T12:00:00Z'))).toBe(false);
  });
}

// L'app remplit 8 h → 20 h quand la personne ne choisit PAS d'heure (dayRule667.filledByApp) : la demande porte alors « dayOnly:
// false » sans que personne ait dit 20 h. Le refus tombe à 20 h le dernier jour, alors que la demande se négocie jusqu'à minuit.
test('PETIT DÉFAUT NEUF : heures 8 h → 20 h remplies par l\'app : le dernier soir, le choix reste permis', () => {
  const tz = 'Europe/Paris';
  const post = { serviceTypes: ['house_sitting'], dayOnly: false, startDate: wall('2026-03-27', '08:00', tz), endDate: wall('2026-03-30', '20:00', tz), startDay: '2026-03-27', endDay: '2026-03-30', location: loc(PLACES.Paris) };
  expect(clash(post, tz)).toEqual([]);
});

test('PETIT DÉFAUT NEUF : garde finie, demande encore ouverte : la conversation dit « plus à choisir » (requestOffline676), comme le refus', () => {
  const { describe: resume } = require('../src/services/chatContext0812');
  const post = { _id: 'p', serviceTypes: ['house_sitting'], dayOnly: true, startDate: new Date('2026-03-27T00:00:00Z'), endDate: new Date('2026-03-30T00:00:00Z'), status: 'open', hidden: false, location: loc(PLACES.Paris) };
  const now = new Date('2026-04-03T12:00:00Z'); expect(finishedStay676(post, now)).toBe(true);
  const c = resume({ app: { _id: 'a', status: 'pending', serviceType: 'house_sitting', startDate: post.startDate, endDate: post.endDate }, post, viewerSide: 'owner', now });
  expect([c.state, c.nextAction, c.requestOffline676]).toEqual(['application_waiting_owner', 'choose', true]);
});
