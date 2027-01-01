// 01/01/2027 (ZOE, contrôle P1 du build 676) — LE NOM RÉSERVÉ (utils/reservedName676), attaqué. Fonctions pures.
const { isReserved, refusal } = require('../src/utils/reservedName676');
const { buildNameUpdate } = require('../src/utils/personName');

test('imitations refusées : casse, espaces, tirets, accents, chiffres, invisibles, cyrillique, grec, pleine largeur, gras, cercles', () => {
  const L = ['HoPetSit', 'hopetsit', 'HOPETSIT', 'Ho Pet Sit', 'Ho-Pet-Sit', 'H o p e t S i t', 'Ho_Pet_Sit', 'ho.pet.sit', 'Hópèt Sít', 'H0P3T51T', 'HoPet5it', 'HoPetS1t', 'HoPetSlt', 'HoPet$it', 'HoPetS|t', 'Equipe HoPetSit', 'HoPetSit Support', 'HoPetSit®', 'HoPet🐾Sit',
    'Ho\u200bPet\u200bSit', 'Ho\u00adPetSit', 'Ho\u2060Pet\uFEFFSit', 'НоРеtЅіt', 'НОРЕТЅІТ', 'HоPеtSіt', 'ΗοΡετЅіτ', 'ＨｏＰｅｔＳｉｔ', '𝐇𝐨𝐏𝐞𝐭𝐒𝐢𝐭', 'Ⓗⓞⓟⓔⓣⓢⓘⓣ', 'H₀PetSit'];
  expect(L.filter((x) => !isReserved(x))).toEqual([]);
});
test('coupé entre prénom et nom : refusé ; compte qui porte déjà ce nom : jamais touché ; coupe-circuit', () => {
  for (const b of [{ firstName: 'Ho', lastName: 'PetSit' }, { firstName: 'HoPet', lastName: 'Sit' }, { firstName: '', lastName: 'HoPetSit' }, { firstName: 'L', lastName: 'HoPetSit Team' }]) expect(refusal({ name: buildNameUpdate(b, {}).name }).code).toBe('NAME_RESERVED_676');
  // On ne change qu'un des deux morceaux.
  expect(refusal({ name: buildNameUpdate({ lastName: 'PetSit' }, { name: 'Ho Martin' }).name, current: 'Ho Martin' }).code).toBe('NAME_RESERVED_676');
  expect(refusal({ name: 'HoPetSit', current: 'HoPetSit' })).toBeNull();
  process.env.NAME_GUARD_676 = 'off'; expect(isReserved('HoPetSit')).toBe(false); delete process.env.NAME_GUARD_676;
});
test('vrais noms acceptés', () => {
  const L = ['Hope', 'Sitbon', 'Hopper', 'Petit', 'Hope Sitbon', 'Hope Petit', 'Hope Peters', 'Christophe Petit', 'Christophe Tsitoura', 'Philippe Tsitsi', 'Hope Theresa Sitbon', 'Petr Sitar', 'Pet Sit Paris', 'Petsitter Anna', 'Sophie Tessier', 'Hope Esposito', 'Hop', '李小龙', '김희선', 'Мария Петрова', ''];
  expect(L.filter((x) => isReserved(x))).toEqual([]);
});
test('PETIT DÉFAUT NEUF : de vraies personnes refusées à tort (« T » collé au nom)', () => {
  expect(['Hope Tsitsipas', 'Hope Tsitouras', 'Hope T. Sitbon', 'Hope T. Sitwell'].filter((x) => isReserved(x))).toEqual([]);
});
test('PETIT DÉFAUT NEUF : imitations qui passent et se lisent « HoPetSit » à l\'écran', () => {
  expect(['ʜᴏᴘᴇᴛꜱɪᴛ', 'HøPetSit', '🅷🅾🅿🅴🆃🆂🅸🆃', 'HoPєtSit', 'Hσρєтѕιт', 'HoPetᏚit'].filter((x) => !isReserved(x))).toEqual([]);
});
