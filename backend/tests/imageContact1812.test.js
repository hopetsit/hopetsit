'use strict';
const { decide, findContacts } = require('../src/utils/imageContact1812');

const POSTER = 'Garde familiale pour votre compagnon, jardin sécurisé, soins et câlins garantis, bien à vous';
describe('decide (18/12, affiches avec coordonnées)', () => {
  test('affiche d\'un gardien ou promeneur avec téléphone ou e-mail : bloquer', () => {
    expect(decide({ text: `${POSTER} 0612345678`, senderRole: 'sitter' }).action).toBe('bloquer');
    expect(decide({ text: `${POSTER} Contact: exemple @gmail.com`, senderRole: 'walker' }).action).toBe('bloquer');
  });
  test('QR code Instagram, même sans texte : bloquer ; QR vers un autre site : retenue (25/12)', () => {
    expect(decide({ qr: 'https://www.instagram.com/exemple?utm_source=qr', senderRole: 'sitter' }).action).toBe('bloquer');
    expect(decide({ qr: 'https://wa.me/33612345678', senderRole: 'sitter' }).action).toBe('bloquer');
    expect(decide({ qr: 'https://croquettes.example/lot/42', senderRole: 'sitter' }).action).toBe('retenir');
  });
  test('médaille, document, propriétaire : photo retenue, compte jamais bloqué', () => {
    expect(decide({ text: 'REX 06 12 34 56 78', senderRole: 'sitter' }).action).toBe('retenir');
    expect(decide({ text: `Carnet de vaccination ${POSTER} 01 23 45 67 89`, senderRole: 'sitter' }).action).toBe('retenir');
    expect(decide({ text: `${POSTER} 0612345678`, senderRole: 'owner' }).action).toBe('retenir');
    expect(decide({ qr: 'https://instagram.com/x', senderRole: 'owner' }).action).toBe('retenir');
  });
  test('pseudo dont le @ est mal lu : photo retenue, jamais un blocage ; nom de fichier : ok', () => {
    expect(decide({ text: 'GNOM_PET_SITTER', senderRole: 'sitter' }).action).toBe('retenir');
    expect(decide({ text: `${POSTER} NOM_PET_SITTER`, senderRole: 'sitter' }).action).toBe('retenir');
    expect(decide({ text: 'IMG_2034 DSC_0012.JPG', senderRole: 'sitter' }).action).toBe('ok');
  });
  test('photo normale, affiche sans coordonnées, dates : ok', () => {
    for (const text of ['', '| a ‘ > 2455 = 1105 fj', POSTER, `${POSTER} du 24.12.2026 au 26.12.2026`]) {
      expect(decide({ text, senderRole: 'sitter' })).toEqual({ action: 'ok', contacts: [] });
    }
    expect(findContacts(null, null)).toEqual([]);
  });
});

describe('lecture réelle (sharp + tesseract + jsqr)', () => {
  const { readImage, closeWorker } = require('../src/services/imageTextReader1812');
  beforeAll(() => { process.env.IMAGE_READ_MAX_RSS_MB = '8000'; });
  afterAll(async () => { delete process.env.IMAGE_READ_MAX_RSS_MB; await closeWorker(); });
  const image = (lines) => require('sharp')(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#f5a9c5"/>${lines.map((l, i) => `<text x="40" y="${80 + i * 70}" font-family="Arial" font-size="38">${l}</text>`).join('')}</svg>`)).jpeg().toBuffer();
  test('numéro écrit très gros sous une photo (essai 668)', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100"><rect width="900" height="1100" fill="#fff4e0"/><rect y="120" width="900" height="560" fill="#8fb08f"/><text x="60" y="80" font-family="Arial" font-size="52">GARDE D ANIMAUX</text><text x="60" y="760" font-family="Arial" font-size="34">Chiens et chats toute la semaine</text><text x="60" y="820" font-family="Arial" font-size="34">Promenades visites et vacances</text><text x="60" y="980" font-family="Arial" font-weight="bold" font-size="104" fill="#c00">06 00 00 00 00</text></svg>';
    const seen = await readImage(await require('sharp')(Buffer.from(svg)).jpeg().toBuffer());
    expect(decide({ ...seen, senderRole: 'sitter' }).action).toBe('bloquer');
  }, 30000);
  test('le numéro d\'une affiche est lu ; un fichier cassé rend null sans erreur', async () => {
    const seen = await readImage(await image(['Garde familiale pour votre compagnon', 'Jardin ferme, soins et promenades', 'Contact 06 12 34 56 78']));
    expect(decide({ ...seen, senderRole: 'sitter' }).action).toBe('bloquer');
    expect(await readImage(Buffer.from('pas une image'))).toBeNull();
  }, 30000);
});

describe('checkImages', () => {
  const id = (c) => c.repeat(24);
  const conv = { _id: id('a'), ownerId: id('b'), sitterId: id('c') };
  const files = [{ mimetype: 'image/jpeg', buffer: Buffer.from('x') }];
  let seen; let paid; let staff; let blocked; let alerts; let guard;
  beforeEach(() => {
    jest.resetModules();
    delete process.env.IMAGE_CONTACT_1812;
    seen = { text: `${POSTER} 0612345678`, qr: '' }; paid = null; staff = false; blocked = []; alerts = [];
    const person = () => ({ findById: () => ({ select: () => ({ lean: async () => ({ isStaff: staff, appLocale: 'fr' }) }) }) });
    jest.doMock('../src/models/Sitter', person); jest.doMock('../src/models/Owner', person);
    jest.doMock('../src/models/Booking', () => ({ exists: async () => paid }));
    jest.doMock('../src/models/ImageContactAlert1812', () => ({ create: async (d) => { alerts.push(d); } }));
    jest.doMock('../src/utils/userBlock590', () => ({ setBlocked: async (...a) => { blocked.push(a); return { ok: true }; } }));
    jest.doMock('../src/services/imageTextReader1812', () => ({ readImage: async () => seen }));
    guard = require('../src/services/imageContactGuard1812');
  });
  const run = (senderRole = 'sitter') => guard.checkImages({ files, conversation: conv, senderRole, senderId: id('c') });
  test('affiche d\'un gardien : compte bloqué, alerte, message clair', async () => {
    expect(await run()).toMatchObject({ status: 403, code: 'ACCOUNT_BLOCKED_CONTACT_IMAGE' });
    expect(blocked).toHaveLength(1); expect(alerts[0].action).toBe('bloquer');
  });
  test('propriétaire : photo retenue, pas de blocage', async () => {
    expect(await run('owner')).toMatchObject({ status: 422, code: 'CONTACT_IN_IMAGE' });
    expect(blocked).toHaveLength(0); expect(alerts[0].action).toBe('retenir');
  });
  test('réservation payée, équipe, coupe-circuit, photo illisible : la photo part', async () => {
    paid = { _id: 1 }; expect(await run()).toBeNull(); paid = null;
    staff = true; expect(await run()).toBeNull(); staff = false;
    process.env.IMAGE_CONTACT_1812 = 'off'; expect(await run()).toBeNull(); delete process.env.IMAGE_CONTACT_1812;
    seen = null; expect(await run()).toBeNull();
    expect(blocked).toHaveLength(0);
  });
  test('mode alerte : photo retenue, compte actif', async () => {
    process.env.IMAGE_CONTACT_1812 = 'alerte';
    expect(await run()).toMatchObject({ status: 422 }); expect(blocked).toHaveLength(0);
    delete process.env.IMAGE_CONTACT_1812;
  });
  // 22/12 — Daniel : « je n'ai pas eu d'avertissement ». Un e-mail à lui à chaque blocage automatique, jamais pour une photo retenue.
  describe('e-mail à Daniel au blocage (22/12)', () => {
    let mails; let fail;
    const charge = () => {
      mails = []; fail = false;
      jest.resetModules();
      const person = () => ({ findById: () => ({ select: () => ({ lean: async () => ({ isStaff: staff, appLocale: 'fr', name: 'Déborah B', city: 'Paris' }) }) }) });
      jest.doMock('../src/models/Sitter', person); jest.doMock('../src/models/Owner', person);
      jest.doMock('../src/models/Booking', () => ({ exists: async () => paid }));
      jest.doMock('../src/models/ImageContactAlert1812', () => ({ create: async (d) => { alerts.push(d); } }));
      jest.doMock('../src/utils/userBlock590', () => ({ setBlocked: async (...a) => { blocked.push(a); return { ok: true }; } }));
      jest.doMock('../src/services/imageTextReader1812', () => ({ readImage: async () => seen }));
      jest.doMock('../src/services/emailService', () => ({ sendEmail: async (...a) => { if (fail) throw new Error('panne e-mail'); mails.push(a); } }));
      guard = require('../src/services/imageContactGuard1812');
    };
    const tick = () => new Promise((r) => setTimeout(r, 20));
    beforeEach(() => { process.env.IMAGE_CONTACT_MAIL_IN_TEST = '1'; delete process.env.IMAGE_CONTACT_MAIL_2212; delete process.env.PAYMENT_ALERT_EMAIL; charge(); });
    afterEach(() => { delete process.env.IMAGE_CONTACT_MAIL_IN_TEST; delete process.env.IMAGE_CONTACT_MAIL_2212; });
    test('gardien bloqué : un e-mail à contact@hopetsit.com avec le nom, le rôle, la ville, la raison et le texte lu', async () => {
      expect(await run()).toMatchObject({ status: 403 }); await tick();
      expect(mails).toHaveLength(1);
      const [to, subject, text, html] = mails[0];
      expect(to).toBe('contact@hopetsit.com');
      expect(subject).toBe('🚨 Compte bloqué automatiquement : Déborah B');
      expect(text).toContain('Déborah B (gardien, Paris)'); expect(text).toContain('un téléphone ou un e-mail'); expect(text).toContain('0612345678');
      expect(text).toContain('Profils bloqués'); expect(html).toContain('<p');
    });
    test('photo seulement retenue (propriétaire, mode alerte) : aucun e-mail', async () => {
      expect(await run('owner')).toMatchObject({ status: 422 }); await tick();
      process.env.IMAGE_CONTACT_1812 = 'alerte'; expect(await run()).toMatchObject({ status: 422 }); await tick(); delete process.env.IMAGE_CONTACT_1812;
      expect(mails).toHaveLength(0);
    });
    test('coupe-circuit IMAGE_CONTACT_MAIL_2212=off : le compte est bloqué, sans e-mail', async () => {
      process.env.IMAGE_CONTACT_MAIL_2212 = 'off';
      expect(await run()).toMatchObject({ status: 403 }); await tick();
      expect(blocked).toHaveLength(1); expect(mails).toHaveLength(0);
    });
    test('panne d\'e-mail : le blocage et sa réponse ne changent pas', async () => {
      fail = true;
      expect(await run()).toMatchObject({ status: 403, code: 'ACCOUNT_BLOCKED_CONTACT_IMAGE' }); await tick();
      expect(blocked).toHaveLength(1); expect(alerts[0].action).toBe('bloquer');
    });
  });
  test('les deux messages existent dans les 9 langues', () => {
    for (const k of ['bloquer', 'retenir']) expect(Object.keys(guard.TEXTS[k]).sort()).toEqual(['de', 'en', 'es', 'fr', 'it', 'ja', 'ko', 'pl', 'pt']);
  });
});
