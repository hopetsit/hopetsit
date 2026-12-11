/**
 * 661 (B, décisions de Daniel du 10/12/2026) — une demande publiée par l'app 661 « dans la journée » :
 * le JOUR seul (minuit UTC, `dayOnly: true`, jours locaux), SANS heure, et sans téléphone ni adresse du
 * propriétaire. Ce fichier vérifie que le serveur l'accepte et la traite juste : dates, prix (moteur 620),
 * blocage « demande passée », jalons horaires de la remise.
 */
process.env.NODE_ENV = 'test';
const fs = require('fs');
const path = require('path');

const { resolveDates, quantityFor } = require('../src/utils/pricingEngine620');
const { resolveExtras, publicExtras } = require('../src/utils/postExtras1011');
const { postBlocker } = require('../src/services/sitterFree1011');
const { dayOnlyNoHour661 } = require('../src/services/handoverScheduler');

const TZ = 'Europe/Paris';

// Corps tel que l'app 661 l'envoie pour une garde du 19 au 20/12 « dans la journée ».
const body661 = {
  startDate: '2026-12-19T00:00:00.000Z',
  endDate: '2026-12-20T00:00:00.000Z',
  dayOnly: true,
  startDay: '2026-12-19',
  endDay: '2026-12-20',
  dateMode: 'exact',
  serviceTypes: ['pet_sitting'],
  serviceLocation: 'at_sitter',
  budget: 40,
  ownerPriceFixed: true,
};

describe('661 — demande datée sans heure', () => {
  test('dates acceptées (un seul jour aussi), aucune heure exigée', () => {
    const r = resolveDates(body661);
    expect(r.ok).toBe(true);
    expect(r.dateMode).toBe('exact');
    expect(r.startDate.toISOString()).toBe('2026-12-19T00:00:00.000Z');
    const oneDay = resolveDates({ ...body661, endDate: body661.startDate, endDay: '2026-12-19' });
    expect(oneDay.ok).toBe(true);
  });

  test('marqueur « jour seul » et jours locaux gardés, heures vides', () => {
    const target = { startDate: new Date(body661.startDate), endDate: new Date(body661.endDate) };
    const x = resolveExtras(body661, target);
    expect(x.dayOnly).toBe(true);
    expect(x.startDay).toBe('2026-12-19');
    expect(x.endDay).toBe('2026-12-20');
    expect(x.timeFrom).toBeUndefined();
    const pub = publicExtras({ ...target, ...x });
    expect(pub).toMatchObject({ dayOnly: true, timeFrom: '', timeTo: '', startDay: '2026-12-19' });
  });

  test('prix (moteur 620) : même quantité qu\'avec les heures 8 h – 20 h d\'avant', () => {
    const post = { ...body661, startDate: new Date(body661.startDate), endDate: new Date(body661.endDate) };
    const before = {
      ...post,
      dayOnly: false,
      startDate: new Date('2026-12-19T08:00:00Z'),
      endDate: new Date('2026-12-20T20:00:00Z'),
    };
    expect(quantityFor(post, 'pet_sitting')).toEqual(quantityFor(before, 'pet_sitting'));
    expect(quantityFor(post, 'pet_sitting')).toMatchObject({ quantity: 1, unit: 'night' });
    const walk = { ...post, serviceTypes: ['dog_walking'], endDate: post.startDate, endDay: '2026-12-19' };
    expect(quantityFor(walk, 'dog_walking')).toMatchObject({ quantity: 1, unit: 'walk' });
  });

  test('« demande passée » : ouverte toute la journée choisie, jamais dès minuit', () => {
    const p = {
      postType: 'request', status: 'open', dateMode: 'exact',
      startDate: new Date('2026-12-19T00:00:00Z'), dayOnly: true, startDay: '2026-12-19', timeFrom: '',
    };
    expect(postBlocker(p, new Date('2026-12-19T08:00:00Z'), TZ)).toBeNull();
    expect(postBlocker(p, new Date('2026-12-19T21:30:00Z'), TZ)).toBeNull(); // 22 h 30 à Paris
    expect(postBlocker(p, new Date('2026-12-19T23:30:00Z'), TZ)).toBe('past'); // 0 h 30 le lendemain
  });

  test('remise : pas de « dans 30 min » ni de « en retard » calculés sur minuit', () => {
    expect(dayOnlyNoHour661({ dayOnly: true, timeSlot: 'All Day' })).toBe(true);
    expect(dayOnlyNoHour661({ dayOnly: true, timeSlot: '' })).toBe(true);
    expect(dayOnlyNoHour661({ dayOnly: true, timeSlot: '14:00' })).toBe(false);
    expect(dayOnlyNoHour661({ dayOnly: true, timeSlot: '9h' })).toBe(false);
    expect(dayOnlyNoHour661({ dayOnly: false, timeSlot: 'All Day' })).toBe(false);
    expect(dayOnlyNoHour661({ dayOnly: null, timeSlot: '' })).toBe(false);
  });

  test('création : aucune exigence de téléphone ni d\'adresse du propriétaire', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/controllers/postController.js'), 'utf8');
    const grab = (name) => {
      const i = src.indexOf(`const ${name} = async`);
      expect(i).toBeGreaterThan(-1);
      const j = src.indexOf('\nconst ', i + 10);
      return src.slice(i, j > i ? j : undefined);
    };
    for (const fn of ['createPost', 'createPostWithMedia']) {
      const code = grab(fn);
      expect(code).not.toMatch(/\.mobile\b/);
      expect(code).not.toMatch(/owner\w*\.address\b/);
      expect(code).not.toMatch(/timeFrom[^\n]*required|required[^\n]*timeFrom/i);
    }
  });
});
