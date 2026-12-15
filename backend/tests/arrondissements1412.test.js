/** 14/12/2026 (SAM) — un code postal d'arrondissement place la demande dans l'arrondissement, pas au centre de la ville. */
const geo = require('../src/utils/geocodePostal2310');
const commune = (nom, lng, lat) => ({ nom, centre: { type: 'Point', coordinates: [lng, lat] } });
const PARIS = commune('Paris', 2.347, 48.8589);
const avant = global.fetch;
const sert = (data) => { global.fetch = jest.fn(async () => ({ ok: true, json: async () => data })); };
beforeEach(() => geo._resetForTest());
afterAll(() => { global.fetch = avant; });
test.each([['75016', 48.8572, 2.263], ['75116', 48.8572, 2.263], ['75017', 48.8874, 2.305]])('%s : centre de l’arrondissement, ville « Paris »', async (code, lat, lng) => {
  sert([PARIS]);
  const { places } = await geo.postalPlaces(code, 'FR');
  expect(places).toEqual([{ city: 'Paris', country: 'FR', lat, lng }]);
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
test('les 46 codes d’arrondissement ont chacun leur point, aucun au centre de Paris', async () => {
  const codes = [...Array(20)].map((_, i) => String(75001 + i)).concat('75116', [...Array(9)].map((_, i) => String(69001 + i)), [...Array(16)].map((_, i) => String(13001 + i)));
  for (const c of codes) {
    sert([commune(c[0] === '7' ? 'Paris' : c[0] === '6' ? 'Lyon' : 'Marseille', 0, 0)]);
    const { places } = await geo.postalPlaces(c, 'FR');
    expect(places[0].lat).toBeGreaterThan(43); expect(places[0].lng).toBeGreaterThan(2);
  }
});
test('une autre commune garde son centre', async () => {
  sert([commune('Neuilly-sur-Seine', 2.2651, 48.8862)]);
  expect((await geo.postalPlaces('92200', 'FR')).places[0]).toMatchObject({ lat: 48.8862, lng: 2.2651 });
});
