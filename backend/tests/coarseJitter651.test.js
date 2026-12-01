// 01/12 (build 651, ZOE) — comptes créés à la suite (identifiants Mongo presque identiques) : leurs points floutés
// doivent être séparés, sinon la PawMap les garde en pastille « 2 » à tous les zooms (4 m d'écart avant le correctif).
const { blurLngLat, jitterKm } = require('../src/utils/coarseLocation');

const dist = (p, q) => Math.hypot((p[1] - q[1]) * 111320, (p[0] - q[0]) * 111320 * Math.cos((p[1] * Math.PI) / 180));

test('identifiants consécutifs : points floutés séparés d\'au moins 40 m, toujours à moins de 0,8 km du vrai point', () => {
  const base = '6929a1f0c3b2a10000000';
  const ids = Array.from({ length: 6 }, (_, i) => `${base}${(100 + i).toString(16).padStart(3, '0')}`);
  const pts = ids.map((id) => blurLngLat(48.8566, 2.3522, id));
  for (let i = 0; i < pts.length; i += 1) {
    expect(dist(pts[i], [2.3522, 48.8566])).toBeLessThan(800);
    for (let j = i + 1; j < pts.length; j += 1) expect(dist(pts[i], pts[j])).toBeGreaterThan(40);
  }
});

test('décalage stable et borné à ±0,2 km', () => {
  expect(jitterKm('abc')).toEqual(jitterKm('abc'));
  for (const id of ['a', 'b', '6929a1f0c3b2a1000000000a', '']) {
    for (const v of jitterKm(id)) expect(Math.abs(v)).toBeLessThanOrEqual(0.2);
  }
});
