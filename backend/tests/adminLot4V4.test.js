// 21/12/2026 (ADA, refonte admin V4, lot 4) — messages dans l'app : un brouillon est enregistré mais jamais montré,
// même actif ; le champ est accepté à la création et à la modification (publication depuis l'admin).
const announce = require('../src/utils/mapAnnouncements589');

describe('messages dans l\'app : brouillon séparé des envois', () => {
  const base = { title: { fr: 'Titre' }, body: { fr: 'Message' }, kind: 'info' };
  test('le champ draft est gardé à la création et en modification partielle', () => {
    const c = announce.validate({ ...base, draft: true, active: false });
    expect(c.error).toBeUndefined();
    expect(c.value).toMatchObject({ draft: true, active: false });
    const p = announce.validate({ draft: false, active: true }, { partial: true });
    expect(p.value).toMatchObject({ draft: false, active: true });
    expect(announce.validate({ ...base }).value.draft).toBeUndefined();
  });
  test('un brouillon n\'est jamais montré, même actif ; publié, il l\'est', () => {
    const now = new Date();
    expect(announce.isVisibleTo({ ...base, active: true, draft: true }, { now })).toBe(false);
    expect(announce.isVisibleTo({ ...base, active: true, draft: false }, { now })).toBe(true);
    expect(announce.isVisibleTo({ ...base, active: true }, { now })).toBe(true);
  });
});
