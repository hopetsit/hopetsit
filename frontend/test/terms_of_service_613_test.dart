// v613 — CGU de l'app : la règle de paiement doit être celle du serveur et
// des CGU du site (prestataire 100 % de son tarif, propriétaire tarif + 20 %,
// 15 % badge Top, libération à la confirmation ou 48 h après la fin).
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/data/static/terms_of_service.dart';

void main() {
  const hours48 = {
    'en': '48 hours',
    'fr': '48 heures',
    'es': '48 horas',
    'de': '48 Stunden',
    'it': '48 ore',
    'pt': '48 horas',
  };

  test('termsVersion passe à 2.5 (« Payer sur HoPetSit », 18/12 ; 2.4 = responsabilité individuelle, 15/10)', () {
    expect(termsVersion, '2.5');
  });

  // 09/10/2026 — clause « Statut des prestataires, autorisations et obligations
  // fiscales » : indépendants, autorisations légales et impôts à leur charge.
  const clause = {
    'en': 'Provider status, licences and tax obligations',
    'fr': 'Statut des prestataires, autorisations et obligations fiscales',
    'es': 'Condición de los proveedores, autorizaciones y obligaciones fiscales',
    'de': 'Status der Anbieter, Genehmigungen und steuerliche Pflichten',
    'it': 'Status dei prestatori, autorizzazioni e obblighi fiscali',
    'pt': 'Estatuto dos prestadores, autorizações e obrigações fiscais',
  };
  for (final entry in clause.entries) {
    test('${entry.key} : clause statut des prestataires présente', () {
      final t = termsOfServiceForLocale(entry.key);
      expect(t, contains(entry.value));
      expect(t, contains('HoPetSit'));
    });
  }

  for (final entry in hours48.entries) {
    test('${entry.key} : 100 %, 20 % / 15 % Top, 48 h — plus de 80 % ni 24 h', () {
      final t = termsOfServiceForLocale(entry.key);
      expect(t, contains(entry.value));
      expect(RegExp(r'100\s?%').hasMatch(t), isTrue);
      expect(RegExp(r'20\s?%').hasMatch(t), isTrue);
      expect(RegExp(r'15\s?%').hasMatch(t), isTrue);
      expect(RegExp(r'80\s?%').hasMatch(t), isFalse);
      expect(RegExp(r'24 (hours|heures|horas|Stunden|ore)').hasMatch(t), isFalse);
      expect(t, contains('21,60'.replaceAll(',', entry.key == 'en' ? '.' : ',')));
    });
  }

  // 667 — Daniel, 15/12/2026 : « Portefeuille » en français partout dans
  // l'app (remplace la décision du 30/09 qui gardait « wallet »).
  test('le français dit « portefeuille », plus jamais « wallet »', () {
    final fr = termsOfServiceForLocale('fr');
    // 22/12/2026 : phrase réécrite (plus de « séquestre ») — « libérée dans son portefeuille ».
    expect(fr, contains('libérée dans son portefeuille'));
    expect(fr, isNot(contains('wallet')));
  });

  // 22/12/2026 — Daniel : « jamais séquestre ». HoPetSit encaisse par Airwallex et
  // garde en attente ; la part du prestataire part ensuite vers son compte bancaire.
  test('6 langues : plus de « séquestre », la phrase vraie sur l\'argent', () {
    final interdit = RegExp(
      r"escrow|s[ée]questre|custodia|treuh[aä]nd|in garanzia|cust[óo]dia|IBAN",
      caseSensitive: false,
    );
    const vrai = {
      'en': 'collects the payment through its payment processor (Airwallex) and keeps it on hold',
      'fr': 'encaisse le paiement par l\'intermédiaire de son processeur de paiement (Airwallex) et le garde en attente',
      'es': 'cobra el pago a través de su procesador de pagos (Airwallex) y lo mantiene en espera',
      'de': 'zieht die Zahlung über seinen Zahlungsabwickler (Airwallex) ein und hält sie während der Leistung zurück',
      'it': 'incassa il pagamento tramite il suo sistema di pagamento (Airwallex) e lo tiene in sospeso',
      'pt': 'cobra o pagamento através do seu processador de pagamentos (Airwallex) e mantém-no em espera',
    };
    for (final e in vrai.entries) {
      final t = termsOfServiceForLocale(e.key);
      expect(interdit.hasMatch(t), isFalse, reason: e.key);
      expect(t, contains(e.value), reason: e.key);
    }
  });

  test('ko / ja / pl retombent sur l\'anglais corrigé', () {
    for (final l in ['ko', 'ja', 'pl']) {
      expect(termsOfServiceForLocale(l), termsOfServiceForLocale('en'));
    }
  });
}
