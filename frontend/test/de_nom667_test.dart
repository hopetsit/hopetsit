// 667 (essai Android, p_31) — « la réponse de Inès » → « la réponse d'Inès ».
// Le français seulement ; les autres langues ne bougent pas.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/de_nom667.dart';

void main() {
  test('deNom667 : voyelle et h muet → d’, sinon de', () {
    expect(deNom667('Inès'), "d'Inès");
    expect(deNom667('Paul'), 'de Paul');
    expect(deNom667('Hugo'), "d'Hugo");
    expect(deNom667('Yann'), 'de Yann');
    expect(deNom667('Émile'), "d'Émile");
    expect(deNom667('anna'), "d'anna");
    expect(deNom667('Œlie'), "d'Œlie");
    expect(deNom667(''), 'de ');
  });

  test('nomInText667 : français seulement, « De » en tête aussi', () {
    expect(nomInText667('En attente de la réponse de {name}', '{name}', 'Inès', lang: 'fr'),
        "En attente de la réponse d'Inès");
    expect(nomInText667('En attente de la réponse de {name}', '{name}', 'Paul', lang: 'fr'),
        'En attente de la réponse de Paul');
    expect(nomInText667('De {name} : merci', '{name}', 'Anna', lang: 'fr'), "D'Anna : merci");
    expect(nomInText667('{name} a répondu', '{name}', 'Inès', lang: 'fr'), 'Inès a répondu');
    // Espagnol, portugais : « de Inés » est juste, rien ne change.
    expect(nomInText667('Esperando la respuesta de {name}', '{name}', 'Inés', lang: 'es'),
        'Esperando la respuesta de Inés');
    expect(nomInText667('À espera da resposta de {name}', '{name}', 'Inês', lang: 'pt'),
        'À espera da resposta de Inês');
    // « @name » (trParams) aussi.
    expect(nomInText667('Galerie de @name', '@name', 'Oscar', lang: 'fr'), "Galerie d'Oscar");
  });

  test('les clés de la capture et des écrans : texte français juste', () {
    final fr = AppTranslations().keys['fr_FR']!;
    final en = AppTranslations().keys['en_US']!;
    String f(String k) => nomInText667(fr[k]!, '{name}', 'Inès', lang: 'fr');
    expect(f('cand655_oe_pending_nodate'), "Ta proposition attend déjà la réponse d'Inès.");
    expect(f('cand655_oe_pending'), contains("la réponse d'Inès, jusqu'au"));
    expect(f('apply661_status'), "En attente de la réponse d'Inès");
    expect(f('meet667_st_waiting'), "En attente de la réponse d'Inès");
    expect(nomInText667(fr['meet667_st_waiting']!, '{name}', 'Paul', lang: 'fr'), 'En attente de la réponse de Paul');
    // Anglais : inchangé.
    expect(nomInText667(en['apply661_status']!, '{name}', 'Inès', lang: 'en'), "Waiting for Inès's reply");
    // Aucun « de Inès » ne reste dans les textes français qui citent un prénom.
    for (final e in fr.entries) {
      for (final t in <String>['{name}', '@name', '{pet}', '@pet']) {
        if (!RegExp(r'\b[Dd]e ' + RegExp.escape(t)).hasMatch(e.value)) continue;
        expect(nomInText667(e.value, t, 'Inès', lang: 'fr').contains(RegExp(r'\b[Dd]e Inès')), isFalse, reason: e.key);
      }
    }
  });
}
