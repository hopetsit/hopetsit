// 670 (20/12/2026) — petits défauts trouvés par ZOE sur la 669.
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/profile/widgets/profile_about_fields.dart';
import 'package:flutter/material.dart';

void main() {
  // Les 9 phrases du serveur (backend/src/utils/chatHelpText669.js).
  const Map<String, String> server = <String, String>{
    'fr': '🛟 Tom a demandé l’aide de HoPetSit. L’équipe va répondre ici.',
    'en': '🛟 Tom asked HoPetSit for help. The team will reply here.',
    'es': '🛟 Tom ha pedido ayuda a HoPetSit. El equipo responderá aquí.',
    'de': '🛟 Tom hat HoPetSit um Hilfe gebeten. Das Team antwortet hier.',
    'it': '🛟 Tom ha chiesto aiuto a HoPetSit. Il team risponderà qui.',
    'pt': '🛟 Tom pediu ajuda à HoPetSit. A equipa vai responder aqui.',
    'ko': '🛟 Tom님이 HoPetSit에 도움을 요청했어요. 팀이 여기에서 답변할게요.',
    'ja': '🛟 TomさんがHoPetSitにサポートを依頼しました。チームがここで返信します。',
    'pl': '🛟 Tom prosi HoPetSit o pomoc. Zespół odpowie tutaj.',
  };

  testWidgets('aperçu « demande d’aide » : dans la langue du LECTEUR, quelle que soit celle de l’auteur', (tester) async {
    for (final String reader in <String>['fr', 'en', 'ko']) {
      await tester.pumpWidget(GetMaterialApp(key: ValueKey<String>(reader), translations: AppTranslations(), locale: Locale(reader), home: const SizedBox()));
      Get.updateLocale(Locale(reader));
      await tester.pumpAndSettle();
      for (final String s in server.values) {
        expect(chatPreviewText670(s), server[reader], reason: '$reader ← $s');
      }
      expect(chatPreviewText670('Bonjour, je suis libre'), 'Bonjour, je suis libre');
      expect(chatPreviewText670('🛟 au secours'), '🛟 au secours');
    }
  });

  test('langues parlées : un code devient un nom, sans doublon ; un nom ou un texte libre ne change pas', () {
    String f(String s) => ProfileLanguageField.nameOf670(s);
    expect(f('fr'), 'Français');
    expect(f(' FR '), 'Français');
    expect(f('fr, en'), 'Français, English');
    expect(f('fr-FR,Français'), 'Français');
    expect(f('Français, English, Español, Italiano'), 'Français, English, Español, Italiano');
    expect(f('Langue des signes'), 'Langue des signes');
    expect(f(''), '');
  });
}
