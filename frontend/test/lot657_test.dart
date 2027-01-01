// 657 — lot « textes, traductions, affichage » : aucun texte coupé (petit
// écran 320 pt, langues longues), paquet de traductions (9 langues, mêmes
// clés, mêmes paramètres, aucun émoji, tutoiement portugais, une écriture par
// langue pour le rôle gardien), heures, unités des États-Unis, verrou des
// contacts, « Tes profils », indice sur la carte de réservation.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/lot657_i18n.dart';
import 'package:hopetsit/localization/v565/mots677_i18n.dart';
import 'package:hopetsit/localization/v565/roles677_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/views/chat_shared/contacts_locked_sheet.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/widgets/emoji_icon657.dart';
import 'package:hopetsit/widgets/fit_text657.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';

import 'lotd_harness.dart';
import 'plain_dates677.dart' show slotPlain663;

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const Map<String, Locale> _locales = <String, Locale>{
  'fr': Locale('fr', 'FR'),
  'en': Locale('en', 'US'),
  'es': Locale('es', 'ES'),
  'de': Locale('de', 'DE'),
  'it': Locale('it', 'IT'),
  'pt': Locale('pt', 'PT'),
  'ko': Locale('ko', 'KR'),
  'ja': Locale('ja', 'JP'),
  'pl': Locale('pl', 'PL'),
};

final RegExp _emoji = RegExp(
    '[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{231A}\u{231B}\u{23E9}-\u{23F3}\u{23F8}-\u{23FA}]',
    unicode: true);
// Signes typographiques sobres, qui ne sont pas des émojis.
const String _typo = '✓✔✕✖✗✘❯❮➜➔→✦✧★☆♥♡❤☎✉✎✏☐☑☒▶◀©®™➕➖✚';

RetProfile655 _p(String id) => RetProfile655(
      id: id,
      role: 'sitter',
      firstName: id,
      name: id,
      avatarUrl: '',
      city: '',
      rating: 0,
      reviewsCount: 0,
      identityVerified: false,
      video: null,
      candidacies: const <RetCandidacy655>[],
    );

void main() {
  group('paquet de traductions 657', () {
    test('9 langues, mêmes clés, mêmes paramètres, aucune valeur vide', () {
      expect(lot657I18n.keys.toSet(), _langs.toSet());
      final Set<String> ref = lot657I18n['fr']!.keys.toSet();
      final RegExp param = RegExp(r'\{[a-zA-Z0-9_]+\}|@[a-zA-Z_]+|%s');
      for (final String l in _langs) {
        expect(lot657I18n[l]!.keys.toSet(), ref, reason: l);
        for (final MapEntry<String, String> e in lot657I18n[l]!.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          final List<String> a = param.allMatches(lot657I18n['fr']![e.key]!).map((m) => m.group(0)!).toList()..sort();
          final List<String> b = param.allMatches(e.value).map((m) => m.group(0)!).toList()..sort();
          expect(b, a, reason: 'paramètres $l ${e.key}');
        }
      }
    });

    test('le paquet est le dernier : il prime sur les anciens', () {
      // Aucun paquet placé après lui ne redéfinit une de ses clés.
      expect(v565Packs.contains(lot657I18n), isTrue);
      for (final String l in _langs) {
        final Map<String, String> merged = v565For(l);
        for (final MapEntry<String, String> e in lot657I18n[l]!.entries) {
          // 677 — les mots choisis par Daniel (« Garde », « Postuler ») recouvrent quelques clés, exprès.
          if (mots677I18n[l]!.containsKey(e.key)) continue;
          expect(merged[e.key], roles677I18n[l]![e.key] ?? e.value, reason: '$l ${e.key}'); // 677 — noms de rôle (ZOE)
        }
      }
      expect(v565For('pt')['post_input_hint'], 'Escreve aqui o teu pedido…');
      expect(v565For('it')['cand628_chat_title'], '{name} si candida alla tua richiesta');
    });

    test('plus aucun émoji dans les textes affichés, dans les 9 langues', () {
      final Map<String, Map<String, String>> all = AppTranslations().keys;
      for (final MapEntry<String, Map<String, String>> t in all.entries) {
        for (final MapEntry<String, String> e in t.value.entries) {
          // Titre d'aide tenu identique au site (test zoe607) : son émoji
          // partira avec le site, dans le même lot.
          if (e.key == 'pp607_help_points_title') continue;
          final Iterable<String> found = _emoji
              .allMatches(e.value)
              .map((m) => m.group(0)!)
              .where((c) => !_typo.contains(c));
          expect(found, isEmpty, reason: '${t.key} ${e.key} : ${e.value}');
          // Un signe suivi du sélecteur d'émoji (« ✉️ ») s'affiche en émoji.
          expect(e.value.contains('\u{FE0F}'), isFalse, reason: '${t.key} ${e.key} : ${e.value}');
        }
      }
    });

    test('portugais : tutoiement (plus de « Tente novamente », « o seu e-mail »)', () {
      final Map<String, String> pt = AppTranslations().keys['pt_PT']!;
      expect(pt['post_input_hint'], 'Escreve aqui o teu pedido…');
      for (final MapEntry<String, String> e in pt.entries) {
        expect(e.value.contains('Tente novamente'), isFalse, reason: e.key);
        expect(e.value.contains('Por favor, escolha'), isFalse, reason: e.key);
        // « vocês » (vous deux) reste correct ; « você » seul = vouvoiement.
        expect(RegExp(r'(^|[^a-zA-ZÀ-ÿ])você([^a-zA-ZÀ-ÿ]|$)', caseSensitive: false).hasMatch(e.value), isFalse, reason: e.key);
        expect(e.value.toLowerCase().contains('tente novamente'), isFalse, reason: e.key);
        expect(e.value.contains('Por favor'), isFalse, reason: '${e.key} : ${e.value}');
      }
    });

    test('rôle gardien : une seule écriture par langue', () {
      final Map<String, Map<String, String>> all = AppTranslations().keys;
      final Map<String, RegExp> forbidden = <String, RegExp>{
        'fr_FR': RegExp(r'\bpet[- ]?sitters?\b', caseSensitive: false),
        'en_US': RegExp(r'\bpet[- ]?sitters?\b', caseSensitive: false),
        'de_DE': RegExp(r'Tierbetreuer|\bPet[- ]?Sitter|(?<![A-Za-zäöüß])Sitter'),
        'it_IT': RegExp(r'\bpet-sitter\b|\bPet Sitter\b'),
        'pt_PT': RegExp(r'\bcuidador(es|a|as)?\b|\bpet-sitters?\b|\bpetsitters?\b', caseSensitive: false),
        'pl_PL': RegExp(r'\bPetsitter', caseSensitive: false),
        'ko_KR': RegExp('돌보미|펫 시터|(?<!펫)시터'),
        'ja_JP': RegExp('ペットシッター'),
      };
      for (final MapEntry<String, RegExp> f in forbidden.entries) {
        for (final MapEntry<String, String> e in all[f.key]!.entries) {
          // Texte d'aide tenu identique au site (test zoe607).
          if (e.key == 'help607_pioneer_body') continue;
          expect(f.value.hasMatch(e.value), isFalse, reason: '${f.key} ${e.key} : ${e.value}');
        }
      }
    });

    test('les noms de marque ne sont jamais traduits ni retirés', () {
      const List<String> brands = <String>['HoPetSit', 'PawMap', 'PawFollow', 'PawSpot', 'PawBoost', 'Paw Premium', 'PawPoints'];
      for (final String k in lot657I18n['fr']!.keys) {
        for (final String b in brands) {
          final bool fr = lot657I18n['fr']![k]!.contains(b);
          for (final String l in _langs) {
            expect(lot657I18n[l]![k]!.contains(b), fr, reason: '$b $l $k');
          }
        }
      }
    });
  });

  group('heures (point 5)', () {
    test('une date suivie de l\'heure passe par TimePhrase656', () {
      final DateTime d = DateTime(2026, 12, 28, 1, 0);
      expect(TimePhrase656.ofDate(d, 'fr'), '1 h');
      expect(TimePhrase656.ofDate(d, 'en'), '1:00 AM');
      expect(TimePhrase656.ofDate(d, 'en-US'), '1:00 AM');
      expect(TimePhrase656.atDate(DateTime(2026, 12, 8, 22, 19), 'fr'), 'à 22 h 19');
      expect(TimePhrase656.atDate(DateTime(2026, 12, 8, 22, 19), 'de_DE'), 'um 22:19 Uhr');
    });

    test('libellé compact d\'une demande : plus de « 14:00 → 15:00 »', () {
      Get.locale = const Locale('fr', 'FR');
      PostDateLabel.countryForTests = 'FR';
      addTearDown(() => PostDateLabel.countryForTests = null);
      expect(PostDateLabel.build(DateTime(2026, 6, 20, 14), DateTime(2026, 6, 20, 15)),
          '20/06/2026 · de 14 h à 15 h');
      expect(slotPlain663(PostDateLabel.build(DateTime(2026, 6, 20, 14), DateTime(2026, 6, 21, 15))!),
          '20/06/2026 à 14 h → 21/06/2026 à 15 h');
      expect(PostDateLabel.build(DateTime(2026, 6, 20), DateTime(2026, 6, 20)), '20/06/2026');
      Get.locale = const Locale('en', 'US');
      PostDateLabel.countryForTests = 'US';
      expect(PostDateLabel.build(DateTime(2026, 6, 20, 14), DateTime(2026, 6, 20, 15)),
          '06/20/2026 · from 2:00 PM to 3:00 PM');
    });

    test('« À payer avant le … » : l\'heure en phrase', () {
      final String fr = heldDate644(DateTime(2026, 12, 8, 22, 19), locale: 'fr');
      expect(fr.endsWith('à 22 h 19'), isTrue, reason: fr);
      expect(fr.contains('22:19'), isFalse, reason: fr);
      final String en = heldDate644(DateTime(2026, 12, 8, 22, 19), locale: 'en');
      expect(en.endsWith('at 10:19 PM'), isTrue, reason: en);
    });
  });

  group('unités des États-Unis (point 6)', () {
    tearDown(() {
      Units657.imperialForTests = null;
      Units657.accountCountry = null;
    });

    test('miles et livres : arrondis lisibles', () {
      expect(Units657.miles(1), '0.6');
      expect(Units657.miles(2), '1.2');
      expect(Units657.miles(10), '6.2');
      expect(Units657.miles(50), '31');
      expect(Units657.miles(100), '62');
      expect(Units657.miles(12698), '7,890');
      expect(Units657.pounds(12), '26');
      expect(Units657.pounds(2.5), '5.5');
      expect(Units657.pounds(40), '88');
    });

    test('texte d\'interface converti seulement si demandé', () {
      expect(Units657.text('~1 km away', force: true), '~0.6 mi away');
      expect(Units657.text('Nothing within 50 km', force: true), 'Nothing within 31 mi');
      expect(Units657.text('1km', force: true), '0.6mi');
      expect(Units657.text('12 kg', force: true), '26 lb');
      expect(Units657.text('Weight 12.5 kg', force: true), 'Weight 28 lb');
      expect(Units657.text('~1 km away', force: false), '~1 km away');
      expect(Units657.text('no unit here', force: true), 'no unit here');
    });

    test('anglais + États-Unis seulement', () {
      Get.locale = const Locale('en', 'US');
      Units657.accountCountry = 'US';
      expect(Units657.imperial, isTrue);
      expect(approxKm655(1), '~0.6 mi');
      expect(approxKm655(2), '~1.2 mi');
      expect(pawKm655(38), '24 mi');
      expect(Units657.weight('12'), '26 lb');
      expect(Units657.weight('12,5'), '28 lb');
      // Une autre langue demandée explicitement : toujours des km.
      expect(approxKm655(2, lang: 'fr'), '~2 km');
      Units657.accountCountry = 'GB';
      expect(Units657.imperial, isFalse);
      expect(approxKm655(2), '~2 km');
      expect(Units657.weight('12'), '12 kg');
      Units657.accountCountry = 'US';
      Get.locale = const Locale('fr', 'FR');
      expect(Units657.imperial, isFalse);
      expect(approxKm655(2), '~2 km');
      expect(Units657.weight('12,5'), '12,5 kg');
    });
  });

  group('verrou des contacts (point 4)', () {
    test('seuil lu dans la réponse 402, jamais en dur', () {
      expect(ChatApi.contactsFreeUntil657(ApiException('x', statusCode: 402, details: <String, dynamic>{'code': 'CONTACTS_LOCKED', 'contactsFreeUntil': 1000})), 1000);
      expect(ChatApi.contactsFreeUntil657(ApiException('x', statusCode: 402, details: <String, dynamic>{'contactsFreeUntil': '700'})), 700);
      expect(ChatApi.contactsFreeUntil657(ApiException('x', statusCode: 402, details: <String, dynamic>{'code': 'CONTACTS_LOCKED'})), isNull);
      expect(ChatApi.contactsFreeUntil657(ApiException('x', statusCode: 402, details: <String, dynamic>{'contactsFreeUntil': 0})), isNull);
      expect(ChatApi.contactsFreeUntil657(ApiException('x', statusCode: 402, details: 'texte')), isNull);
      expect(ChatApi.contactsFreeUntil657(Exception('autre')), isNull);
    });

    for (final String l in _langs) {
      testWidgets('feuille $l, 320 pt : avec seuil → le nombre du serveur ; sans → aucun nombre', (t) async {
        lotdPhone(t, width: 320, height: 568);
        late BuildContext ctx;
        await t.pumpWidget(lotdApp(Builder(builder: (c) {
          ctx = c;
          return const Scaffold(body: SizedBox.shrink());
        }), locale: _locales[l]!));
        await lotdSettle(t);
        showContactsLockedSheet(ctx, freeUntil: 1000);
        await lotdSettle(t, frames: 6);
        expect(t.takeException(), isNull, reason: l);
        Text body = t.widget<Text>(find.descendant(of: find.byKey(const ValueKey<String>('contacts_locked_body')), matching: find.byType(Text)));
        expect(body.data!.contains('1000'), isTrue, reason: body.data);
        expect(body.data!.contains('700'), isFalse);
        expect(body.overflow, isNull);
        expect(body.maxLines, isNull);
        Navigator.of(ctx).pop();
        await lotdSettle(t, frames: 6);
        showContactsLockedSheet(ctx);
        await lotdSettle(t, frames: 6);
        expect(t.takeException(), isNull, reason: l);
        body = t.widget<Text>(find.descendant(of: find.byKey(const ValueKey<String>('contacts_locked_body')), matching: find.byType(Text)));
        expect(RegExp(r'\d').hasMatch(body.data!), isFalse, reason: body.data);
        expect(body.data!.contains('{n}'), isFalse);
      });
    }
  });

  group('« Tes profils » (point 8)', () {
    test('un préféré déjà montré ne revient pas dans « Vus récemment »', () {
      final List<RetProfile655> viewed = <RetProfile655>[_p('a'), _p('b'), _p('c')];
      expect(viewedWithoutFavs657(viewed, <String>['b']).map((p) => p.id), <String>['a', 'c']);
      expect(viewedWithoutFavs657(viewed, <String>[]).map((p) => p.id), <String>['a', 'b', 'c']);
      expect(viewedWithoutFavs657(viewed, <String>['a', 'b', 'c']), isEmpty);
    });
  });

  group('émoji → icône du kit (point 10)', () {
    testWidgets('émoji connu : une icône ; rien d\'envoyé : l\'icône de repli ; inconnu : tel quel', (t) async {
      await t.pumpWidget(const MaterialApp(
        home: Column(children: <Widget>[
          EmojiIcon657('\u{1F381}', size: 20),
          EmojiIcon657('\u{1F947}\u{FE0F}', size: 20),
          EmojiIcon657(null, size: 20, fallback: Icons.add_rounded),
          EmojiIcon657('\u{1F9A9}', size: 20),
        ]),
      ));
      expect(find.byIcon(Icons.card_giftcard_rounded), findsOneWidget);
      expect(find.byIcon(Icons.military_tech_rounded), findsOneWidget);
      expect(find.byIcon(Icons.add_rounded), findsOneWidget);
      expect(find.text('\u{1F9A9}'), findsOneWidget);
      expect(emojiSpec657('  '), isNull);
    });
  });

  group('aucun texte coupé (points 1 et 2)', () {
    // Sous-titres des 4 tuiles de la boutique, dans la case réelle d'une
    // tuile sur un écran de 320 pt (≈ 62 × 58 pt), dans les 9 langues.
    for (final String l in _langs) {
      testWidgets('tuile de boutique $l, 320 pt : tout le sous-titre tient, sans « … »', (t) async {
        lotdPhone(t, width: 320, height: 568);
        final Map<String, String> tr = AppTranslations().keys['${l}_${_locales[l]!.countryCode}']!;
        // Raccord 657 — mesure avec la police de l'app (Inter, embarquée) :
        // depuis le plancher de lisibilité (78 %), la police de test, deux
        // fois plus large, ne laisse plus tenir l'allemand dans la tuile.
        final TextStyle style = GoogleFonts.inter(fontSize: 9, fontWeight: FontWeight.w700, height: 1.25);
        final String text = tr['pawmap584_boost_card_sub']!;
        await t.pumpWidget(MaterialApp(
          home: Center(
            child: SizedBox(
              width: 62,
              height: 58,
              child: FitText657(text, key: const ValueKey<String>('sub'), style: style, textAlign: TextAlign.center),
            ),
          ),
        ));
        expect(t.takeException(), isNull, reason: l);
        final Text shown = t.widget<Text>(find.descendant(of: find.byKey(const ValueKey<String>('sub')), matching: find.byType(Text)));
        expect(shown.data, text);
        expect(shown.overflow, isNull);
        expect(shown.maxLines, isNull);
        final Size box = t.getSize(find.descendant(of: find.byKey(const ValueKey<String>('sub')), matching: find.byType(Text)));
        expect(box.height, lessThanOrEqualTo(58.5), reason: '$l : $text → ${box.height}');
        expect(shown.style!.fontSize!, greaterThanOrEqualTo(9 * 0.78 - 0.01), reason: l);
      });
    }

    testWidgets('OneLine657 : un libellé trop long se réduit, il n\'est ni coupé ni débordant', (t) async {
      await t.pumpWidget(const MaterialApp(
        home: Center(
          child: SizedBox(
            width: 90,
            child: OneLine657(
              child: Text('In meiner Nähe und noch viel weiter', maxLines: 1, style: TextStyle(fontSize: 13)),
            ),
          ),
        ),
      ));
      expect(t.takeException(), isNull);
      final Text txt = t.widget<Text>(find.byType(Text));
      expect(txt.overflow, isNull);
      expect(t.getSize(find.byType(OneLine657)).width, lessThanOrEqualTo(90.01));
      // Court : taille normale, aligné au début.
      await t.pumpWidget(const MaterialApp(
        home: Center(
          child: SizedBox(
            width: 200,
            child: OneLine657(child: Text('Nähe', maxLines: 1, style: TextStyle(fontSize: 13))),
          ),
        ),
      ));
      expect(t.getTopLeft(find.byType(Text)).dx, t.getTopLeft(find.byType(OneLine657)).dx);
    });

    for (final String l in const <String>['fr', 'de', 'en', 'pl']) {
      testWidgets('rangée « Tous / Mes préférés » $l, 320 pt, grands caractères : aucun débordement', (t) async {
        lotdPhone(t, width: 320, height: 568);
        t.platformDispatcher.textScaleFactorTestValue = 1.3;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        await t.pumpWidget(lotdApp(
          Scaffold(
            body: Padding(
              padding: const EdgeInsets.all(16),
              child: CandFilterBar655(filter: CandFilter655.all, total: 12, favCount: 10, onChanged: (_) {}),
            ),
          ),
          locale: _locales[l]!,
        ));
        await lotdSettle(t);
        expect(t.takeException(), isNull, reason: l);
        for (final Text x in t.widgetList<Text>(find.descendant(of: find.byKey(const Key('ret655_filter_bar')), matching: find.byType(Text)))) {
          expect(x.overflow, isNull, reason: '$l ${x.data}');
        }
      });
    }
  });

  group('carte de réservation : indice « ça se touche » (point 9)', () {
    for (final String l in const <String>['fr', 'de']) {
      testWidgets('$l, 320 pt : chevron seulement quand la feuille peut s\'ouvrir', (t) async {
        lotdPhone(t, width: 320, height: 568);
        int taps = 0;
        Widget app(VoidCallback? onTap) => lotdApp(
              Scaffold(
                body: Padding(
                  padding: const EdgeInsets.all(16),
                  child: BookingPartyHeader(
                    name: 'Maximilian-Alexander von Hohenzollern',
                    accent: const Color(0xFFE53715),
                    subtitle: 'Betreuung zu Hause · Übernachtung beim Tiersitter',
                    onPartyTap: onTap,
                    partyTapLabel: 'x',
                    trailing: const Text('Ausstehend'),
                  ),
                ),
              ),
              locale: _locales[l]!,
            );
        await t.pumpWidget(app(() => taps++));
        await lotdSettle(t);
        expect(t.takeException(), isNull, reason: l);
        expect(find.byKey(const ValueKey<String>('booking_party_hint657')), findsOneWidget);
        await t.tap(find.byKey(const ValueKey<String>('booking_party_hint657')));
        expect(taps, 1);
        await t.pumpWidget(app(null));
        await lotdSettle(t);
        expect(t.takeException(), isNull, reason: l);
        expect(find.byKey(const ValueKey<String>('booking_party_hint657')), findsNothing);
      });
    }
  });
}
