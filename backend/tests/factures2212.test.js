// 22/12/2026 (ZOE, demande de BOB sur ordre de Daniel « corrige les conditions ») — texte des FACTURES.
//
// Chaque facture imprimait « Les fonds sont conservés sous séquestre pendant le service… » (clé escrowText,
// 9 langues, posée par controllers/invoiceController.js dans les mentions légales). C'est faux. Ce qui est vrai :
// HoPetSit encaisse le paiement par l'intermédiaire de son processeur de paiement (Airwallex), le garde en attente
// pendant le service, puis libère la part du prestataire dans son portefeuille quand le propriétaire confirme le
// service, ou 48 heures après la fin prévue ; le prestataire la retire ensuite vers son compte bancaire.
//
// Mêmes phrases, mot pour mot, que les Conditions § 4 du site (website/src/lib/legalContent.ts, garde-fou
// website/scripts/test-legal2212.mjs) ; le polonais du site reprend l'anglais, la facture polonaise a sa phrase.
// Le NOM de la clé « escrowText » est interne, jamais affiché : il ne change pas. Ce garde-fou lit les fichiers
// tels quels (pas invoiceTexts(), qui complète une langue incomplète avec l'anglais et cacherait un trou).
const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, '..', 'src', 'locales');
const LANGS = ['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const brut = (l) => JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, l, 'invoice.json'), 'utf8'));

describe('22/12 — factures : la clé escrowText existe et n’est pas vide, dans les 9 langues', () => {
  test('les 9 langues du projet, pas une de plus sans son texte', () => {
    const avecFacture = fs.readdirSync(LOCALES_DIR)
      .filter((l) => fs.existsSync(path.join(LOCALES_DIR, l, 'invoice.json'))).sort();
    expect(avecFacture).toEqual([...LANGS].sort());
  });

  test.each(LANGS)('%s : une vraie phrase, écrite dans le fichier de la langue', (l) => {
    const t = brut(l).escrowText;
    expect(typeof t).toBe('string');
    expect(t).toBe(t.trim());
    expect(t.trim().length).toBeGreaterThan(80);
  });
});

describe('22/12 — factures : plus aucun mot de compte bloqué chez un tiers, dans tout invoice.json', () => {
  // Même liste que le garde-fou du site (test-legal2212.mjs).
  const TIERS = [
    [/escrow/i, 'escrow'], [/s[ée]questr/i, 'séquestre'], [/cust[oó]dia/i, 'custodia / custódia'], [/garanzia/i, 'garanzia'],
    [/dep[oó]sito/i, 'depósito'], [/(en|de) garant[ií]a/i, 'en / de garantía'], [/treuh[aä]nd/i, 'Treuhand'],
    [/depozy|powiernic/i, 'depozyt / powierniczy'], [/エスクロー/, 'エスクロー'], [/에스크로/, '에스크로'],
  ];
  // En italien « custodia » veut aussi dire « garde d'animaux » : c'est le nom du service sur la facture
  // (« Custodia diurna », « Servizio di custodia », « contratto di custodia », et depuis le 677 « Custodia » tout court). Admis dans ces quatre libellés
  // seulement, jamais dans la phrase sur l'argent.
  const GARDE_EN_ITALIEN = ['serviceSitting', 'serviceDaycare', 'sectionService', 'platformNote'];

  test.each(LANGS)('%s', (l) => {
    const trouves = [];
    for (const [cle, valeur] of Object.entries(brut(l))) {
      let texte = String(valeur);
      if (l === 'it' && GARDE_EN_ITALIEN.includes(cle)) texte = texte.replace(/custodia/gi, '');
      for (const [re, nom] of TIERS) if (re.test(texte)) trouves.push(`${l}.${cle} : « ${nom} »`);
    }
    expect(trouves).toEqual([]);
  });

  test('l’exception italienne ne couvre pas la phrase sur l’argent', () => {
    expect(GARDE_EN_ITALIEN).not.toContain('escrowText');
    expect(brut('it').escrowText).not.toMatch(/custodia/i);
  });
});

describe('22/12 — factures : aucune phrase ne dit que HoPetSit n’a pas accès à l’argent', () => {
  // Même liste que le garde-fou du site, plus le polonais. « errorDenied » parle de l'accès à la PAGE de la
  // facture (« Du hast keinen Zugriff auf diese Rechnung ») : hors sujet, donc écarté. « footer » parle des
  // DONNÉES DE CARTE, pas de l'argent : il passe ces contrôles tel quel.
  const SANS_ACCES = [
    /does not access them/i, /n['’]y a pas accès/i, /no accede a ellos/i, /non vi accede/i, /não tem acesso a eles/i,
    /keinen Zugriff/i, /이에 접근하지/, /アクセスすることはありません/, /nie ma do nich dostępu/i,
  ];
  test.each(LANGS)('%s', (l) => {
    const trouves = [];
    for (const [cle, valeur] of Object.entries(brut(l))) {
      if (cle === 'errorDenied') continue;
      for (const re of SANS_ACCES) if (re.test(String(valeur))) trouves.push(`${l}.${cle} : ${re}`);
    }
    expect(trouves).toEqual([]);
  });
});

describe('22/12 — factures : escrowText dit ce qui se passe vraiment (9 langues)', () => {
  // [qui encaisse et par qui, gardé en attente, la part du prestataire, son portefeuille, son compte bancaire]
  // en…ja : mêmes morceaux que le garde-fou du site. pl : la phrase polonaise de la facture.
  const SENS = {
    en: ['HoPetSit collects the payment through its', 'payment processor (Airwallex)', 'keeps it on hold during the service', "provider's share", "provider's wallet", "provider's bank account"],
    fr: ["HoPetSit encaisse le paiement par l'intermédiaire de son processeur de paiement", '(Airwallex)', 'le garde en attente pendant le service', 'part du prestataire', 'son portefeuille', 'vers son compte bancaire'],
    es: ['HoPetSit cobra el pago a través de su procesador de pagos', '(Airwallex)', 'lo mantiene en espera durante el servicio', 'parte del proveedor', 'su monedero', 'su cuenta bancaria'],
    de: ['die Zahlung über seinen', 'Zahlungsabwickler (Airwallex) ein', 'hält sie während des Dienstes zurück', 'Anteil des Anbieters', 'Wallet des Anbieters', 'Bankkonto des Anbieters'],
    it: ['HoPetSit incassa il pagamento tramite il suo', '(Airwallex)', 'lo tiene in sospeso durante il servizio', 'quota del fornitore', 'suo portafoglio', 'proprio conto bancario'],
    pt: ['HoPetSit cobra o pagamento através do seu processador de pagamentos', '(Airwallex)', 'mantém-no em espera durante o serviço', 'parte do prestador', 'sua carteira', 'sua conta bancária'],
    ko: ['결제 처리업체(Airwallex)를 통해', '결제 대금을 수취하고', '지급 대기 상태로 보관합니다', '제공자의 몫', '제공자의 지갑', '자신의 은행 계좌'],
    ja: ['決済処理業者（Airwallex）を通じて', '受領し', 'サービス期間中は保留します', '提供者の取り分', '提供者のウォレット', '自身の銀行口座'],
    pl: ['HoPetSit pobiera płatność za pośrednictwem swojego operatora płatności', '(Airwallex)', 'wstrzymuje ją na czas trwania usługi', 'część należna usługodawcy', 'jego portfela', 'konto bankowe usługodawcy'],
  };
  // La règle des 48 heures, inchangée (confirmation du propriétaire, sinon 48 heures après la fin prévue).
  const REGLE_48 = {
    en: 'when the owner confirms the service, or 48 hours after its scheduled end',
    fr: 'à la confirmation du propriétaire, ou 48 heures après la fin prévue du service',
    es: 'cuando el propietario confirma el servicio, o 48 horas después de su fin previsto',
    de: 'sobald der Eigentümer den Dienst bestätigt, oder 48 Stunden nach dem geplanten Ende',
    it: 'quando il proprietario conferma il servizio, o 48 ore dopo la fine prevista',
    pt: 'quando o proprietário confirma o serviço, ou 48 horas após o fim previsto',
    ko: '소유자가 서비스를 확인한 시점 또는 예정된 종료 후 48시간이 지난 시점에 제공자의 지갑으로 해제',
    ja: '飼い主がサービスを確認した時点、または予定終了の48時間後に提供者のウォレットへ解放',
    pl: 'gdy właściciel potwierdzi usługę, lub 48 godzin po jej planowanym zakończeniu',
  };
  // La première phrase n'a pas bougé : le prestataire reçoit 100 % de son tarif (montants et commission intacts).
  const CENT_POUR_CENT = {
    en: 'The provider receives 100% of their rate. ', fr: 'Le prestataire reçoit 100 % de son tarif. ',
    es: 'El proveedor recibe el 100 % de su tarifa. ', de: 'Der Anbieter erhält 100 % seines Tarifs. ',
    it: 'Il fornitore riceve il 100 % della sua tariffa. ', pt: 'O prestador recebe 100 % da sua tarifa. ',
    ko: '제공자는 자신의 요금 100%를 받습니다. ', ja: '提供者は自身の料金の100%を受け取ります。',
    pl: 'Usługodawca otrzymuje 100% swojej stawki. ',
  };

  test.each(LANGS)('%s : encaissé par HoPetSit par Airwallex, gardé en attente, part du prestataire, portefeuille, compte bancaire', (l) => {
    const t = brut(l).escrowText;
    for (const bout of SENS[l]) expect({ langue: l, bout, present: t.includes(bout) }).toEqual({ langue: l, bout, present: true });
    expect((t.match(/Airwallex/g) || []).length).toBe(1);
  });

  test.each(LANGS)('%s : ce qui ne devait pas bouger — la règle des 48 heures et « 100 % au prestataire »', (l) => {
    const t = brut(l).escrowText;
    expect(t.startsWith(CENT_POUR_CENT[l])).toBe(true);
    expect(t).toContain(REGLE_48[l]);
    expect((t.match(/48/g) || []).length).toBe(1);
  });

  test('le français dit « portefeuille » et « compte bancaire », jamais « wallet »', () => {
    const fr = brut('fr').escrowText;
    expect(fr).toContain('portefeuille');
    expect(fr).toContain('compte bancaire');
    expect(fr).not.toMatch(/\bwallet\b/i);
  });
});
