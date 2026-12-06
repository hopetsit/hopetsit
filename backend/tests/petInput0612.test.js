'use strict';
const mongoose = require('mongoose');
const Pet = require('../src/models/Pet');
const { parseLooseDate, cleanPetInput0612 } = require('../src/utils/petInput0612');

const iso = (d) => (d ? d.toISOString().slice(0, 10) : d);
const valid = (data) => new Pet({ ownerId: new mongoose.Types.ObjectId(), petName: 'Rex', category: 'dog', ...data }).validateSync();

describe('petInput0612 — dates tapées à la main', () => {
  test.each([
    ['15/10/2026', '2026-10-15'], ['5/3/2026', '2026-03-05'], ['15-10-2026', '2026-10-15'], ['15.10.2026', '2026-10-15'],
    ['15/10/26', '2026-10-15'], ['2026-10-15', '2026-10-15'], ['2026-10-15T00:00:00.000Z', '2026-10-15'],
    ['10/15/2026', '2026-10-15'], ['10/2026', '2026-10-01'], [' 01/02/2025 ', '2025-02-01'],
  ])('%s → %s', (input, out) => expect(iso(parseLooseDate(input))).toBe(out));
  test.each([[''], [null], [undefined], ['octobre'], ['31/02/2026'], ['45/45/2026'], ['15/10/1800'], [{}], ['hier']])(
    'illisible %p → null', (input) => expect(parseLooseDate(input)).toBeNull());
});

describe('petInput0612 — la fiche passe le modèle', () => {
  test('le cas du journal : vermifuge « JJ/MM/AAAA » refusé avant, accepté après', () => {
    const raw = { deworming: { lastDate: '15/10/2026', frequency: '3 mois' } };
    expect(valid(raw)).toBeTruthy();
    const c = cleanPetInput0612({ ...raw });
    expect(valid(c)).toBeUndefined();
    expect(iso(c.deworming.lastDate)).toBe('2026-10-15');
    expect(c.deworming.frequency).toBe('3 mois');
  });
  test('date illisible : laissée vide, le reste est gardé', () => {
    const c = cleanPetInput0612({ deworming: { lastDate: 'cet été', frequency: 'x' }, bio: 'ok' });
    expect(valid(c)).toBeUndefined();
    expect(c.deworming.lastDate).toBeNull();
    expect(c.bio).toBe('ok');
  });
  test('vermifuge sans date : pas de clé lastDate ajoutée', () => {
    const c = cleanPetInput0612({ deworming: { frequency: 'x' } });
    expect('lastDate' in c.deworming).toBe(false);
  });
  test('vaccins : date française, nom vide retiré', () => {
    const c = cleanPetInput0612({ vaccinations: [{ name: ' Rage ', date: '01/02/2025' }, { name: '', date: 'x' }, { name: 'Typhus', date: 'bof' }, null] });
    expect(valid(c)).toBeUndefined();
    expect(c.vaccinations).toHaveLength(2);
    expect(iso(c.vaccinations[0].date)).toBe('2025-02-01');
    expect(c.vaccinations[1].date).toBeNull();
  });
  test('âge, sexe, textes trop longs', () => {
    const c = cleanPetInput0612({ age: 72, gender: 'Male', behavior: 'a'.repeat(900), history: 'b'.repeat(3000), notes: 'c'.repeat(3000), habits: { remarks: 'd'.repeat(3000), food: 'croquettes' } });
    expect(valid(c)).toBeUndefined();
    expect('age' in c).toBe(false); // ZOE 06/12 — clé retirée : null à la création (défaut du modèle), âge gardé à la modification
    expect(cleanPetInput0612({ age: '' }).age).toBeNull();
    expect(cleanPetInput0612({ age: '7,5' }).age).toBe(7.5);
    expect(c.gender).toBe('male');
    expect(c.behavior).toHaveLength(500);
    expect(c.habits.remarks).toHaveLength(2000);
    expect(c.habits.food).toBe('croquettes');
    expect(cleanPetInput0612({ age: '7' }).age).toBe(7);
    expect(cleanPetInput0612({ gender: '' }).gender).toBeNull();
  });
  test('ne crée aucune clé absente', () => {
    expect(cleanPetInput0612({ petName: 'Rex' })).toEqual({ petName: 'Rex' });
  });
  test('coupe-circuit', () => {
    process.env.PET_INPUT_0612 = 'off';
    expect(cleanPetInput0612({ age: 72 }).age).toBe(72);
    delete process.env.PET_INPUT_0612;
  });
});
