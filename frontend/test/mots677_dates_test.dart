// 677 (Daniel : « plus aucune date coupée ») — une plage de dates tient sur UNE ligne, partout : carte courte d'une demande,
// « Mes candidatures », Réservations (deux rôles), conversation, candidats, récapitulatif de « Publier une demande ».
// À lancer aussi avec TZ=America/Chicago.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/slot663.dart' show slotPlain663;
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/ux651.dart' show dateRange651;
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/chat_shared/chat_card671.dart' show shortRange671;
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/widgets/care_text677.dart';

import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
final int _y = DateTime.now().year;
String _ymd(DateTime d) => ServiceDay650.format(d);

/// Les dates des écrans : même mois, deux mois, deux années. Toujours à venir.
List<(DateTime, DateTime)> get _spans {
  final DateTime n = DateTime.now();
  final DateTime m = DateTime(n.year, n.month + 1, 12);
  return <(DateTime, DateTime)>[
    (m, DateTime(m.year, m.month, 15)),
    (DateTime(m.year, m.month + 1, 0), DateTime(m.year, m.month + 1, 3)),
    (DateTime(_y, 12, 30), DateTime(_y + 1, 1, 2)),
  ];
}

/// Refuse une plage coupée, rognée ou qui dépasse. Renvoie le nombre de plages vues.
int _whole(WidgetTester t, String why) {
  int seen = 0;
  for (final Element e in find.byType(RichText).evaluate()) {
    final RenderParagraph p = e.renderObject! as RenderParagraph;
    final String s = p.text.toPlainText();
    for (final Match m in RegExp('[^ \n\u200B]*→[^ \n\u200B]*').allMatches(s)) {
      final String part = m.group(0)!;
      if (!RegExp(r'\d').hasMatch(part)) {
        expect(RegExp(r'\d').hasMatch(s), isFalse, reason: '$why : « $s » peut se couper autour de la flèche');
        continue;
      }
      seen++;
      int lines = 1;
      double right = double.negativeInfinity;
      for (final TextBox b in p.getBoxesForSelection(TextSelection(baseOffset: m.start, extentOffset: m.end))) {
        if (b.left < right - 1) lines++;
        right = b.right;
        expect(b.right, lessThanOrEqualTo(p.size.width + 1), reason: '$why : « $part » dépasse');
      }
      expect(lines, 1, reason: '$why : « $part » sur $lines lignes');
      expect(p.didExceedMaxLines, isFalse, reason: '$why : « $s » rogné');
      // Réduite, mais lisible.
      final double size = p.text.style?.fontSize ?? 14;
      if (why != 'x' && size < 10) debugPrint('## ${size.toStringAsFixed(1)} $why « $part »');
      if (why != 'x') expect(size, greaterThanOrEqualTo(8), reason: '$why : « $part » trop petit');
    }
  }
  expect(t.takeException(), isNull, reason: why);
  return seen;
}

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 31));
  await bTearDown();
}

Map<String, dynamic> _dates(DateTime a, DateTime b) => <String, dynamic>{
      'startDate': '${_ymd(a)}T00:00:00.000Z', 'endDate': '${_ymd(b)}T00:00:00.000Z', 'dayOnly': true, 'endDay': _ymd(b),
    };

Map<String, dynamic> _post(String id, DateTime a, DateTime b) => <String, dynamic>{
      'id': id, 'postType': 'request', 'status': 'open', 'serviceTypes': <String>['pet_sitting'], ..._dates(a, b), 'startDay': _ymd(a),
      'createdAt': bIso(DateTime.now()), 'budget': 100, 'budgetCurrency': 'EUR', 'serviceLocation': 'at_sitter', 'placeChosen667': true,
      'location': <String, dynamic>{'city': 'Paris', 'lat': 48.88, 'lng': 2.32}, 'owner': <String, dynamic>{'id': 'o-$id', 'name': 'Camille Durand'},
      'petIds': <String>['p1'], 'pets': <dynamic>[<String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog', 'breed': 'Corgi'}],
    };

void main() {
  setUpAll(bSetUpAll);

  group('les mots', () {
    String say(String l, DateTime a, DateTime b, {bool weekday = false}) {
      Get.addTranslations(AppTranslations().keys);
      Get.locale = Locale(l);
      return dateRange651(serviceDay: _ymd(a), endDay: _ymd(b), dayOnly: true, now: DateTime(2027, 1, 1, 12), weekday: weekday);
    }

    String fr(DateTime a, DateTime b, {bool weekday = false}) => slotPlain663(say('fr', a, b, weekday: weekday));

    test('forme courte et forme longue, en français', () {
      expect(fr(DateTime(2027, 1, 3), DateTime(2027, 1, 5)), '3 → 5 janv.');
      expect(fr(DateTime(2027, 1, 30), DateTime(2027, 2, 2)), '30 janv. → 2 févr.');
      expect(fr(DateTime(2027, 12, 30), DateTime(2028, 1, 2)), '30 déc. 2027 → 2 janv. 2028');
      expect(fr(DateTime(2027, 1, 3), DateTime(2027, 1, 3)), '3 janv.');
      expect(fr(DateTime(2027, 1, 3), DateTime(2027, 1, 5), weekday: true), 'dim. 3 janv. → mar. 5 janv.');
      expect(fr(DateTime(2027, 1, 30), DateTime(2027, 2, 2), weekday: true), 'sam. 30 janv. → mar. 2 févr.');
      expect(fr(DateTime(2027, 12, 30), DateTime(2028, 1, 2), weekday: true), '30 déc. 2027 → 2 janv. 2028');
      expect(fr(DateTime(2028, 1, 3), DateTime(2028, 1, 5), weekday: true), 'lun. 3 janv. → mer. 5 janv. 2028');
      expect(fr(DateTime(2027, 1, 3), DateTime(2027, 1, 3), weekday: true), 'dim. 3 janv.');
    });

    test('9 langues : une flèche, aucune espace ordinaire, l\'année en cours jamais écrite', () {
      for (final String l in _langs) {
        for (final bool w in <bool>[false, true]) {
          final String s = say(l, DateTime(2027, 1, 30), DateTime(2027, 2, 2), weekday: w);
          expect('→'.allMatches(s).length, 1, reason: '$l $s');
          expect(s, isNot(contains(' ')), reason: '$l $s');
          expect(s, isNot(contains('2027')), reason: '$l $s');
          final String later = say(l, DateTime(2028, 1, 3), DateTime(2028, 1, 5), weekday: w);
          expect('2028'.allMatches(later).length, 1, reason: '$l $later');
        }
      }
    });

    test('la plage raccourcie de la conversation reste insécable', () {
      expect(shortRange671('2 janv. 2027 → 5 janv. 2027'), '2 → 5 janv. 2027');
      expect(shortRange671('2\u00A0janv.\u00A02027\u00A0→\u00A05\u00A0janv.\u00A02027'), '2\u00A0→\u00A05\u00A0janv.\u00A02027');
    });
  });

  testWidgets('l\'essai lui-même refuse une plage ordinaire dans une boîte étroite, et accepte la plage réduite', (t) async {
    Widget box(Widget w) => Directionality(textDirection: TextDirection.ltr, child: Align(alignment: Alignment.topLeft, child: SizedBox(width: 220, child: w)));
    await t.pumpWidget(box(const Text('30\u00A0déc.\u00A02027\u00A0→\u00A02\u00A0janv.\u00A02028', style: TextStyle(fontSize: 14))));
    expect(() => _whole(t, 'x'), throwsA(isA<TestFailure>()));
    await t.pumpWidget(box(const Text('30 déc. 2027 → 2 janv. 2028', style: TextStyle(fontSize: 14))));
    expect(() => _whole(t, 'x'), throwsA(isA<TestFailure>()));
    await t.pumpWidget(box(const CareText677('30\u00A0déc.\u00A02027\u00A0→\u00A02\u00A0janv.\u00A02028', style: TextStyle(fontSize: 14))));
    expect(_whole(t, 'x'), 1);
  });

  for (final String lang in _langs) {
    for (final double w in <double>[320, 375]) {
      testWidgets('$lang, ${w.toInt()} : aucune plage coupée', (t) async {
        final Fmt f = Fmt('x', lang: lang, w: w, h: 2400);
        final List<(DateTime, DateTime)> spans = _spans;

        // Carte courte d'une demande (accueil du gardien).
        await t.runAsync(() => bSetUp('sitter'));
        await t.runAsync(() => GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
              'id': 'u-test', '_id': 'u-test', 'name': 'Léa Bernard', 'role': 'sitter', 'city': 'Paris', 'mobile': '+33600000000', 'address': '1 rue du Test',
              'location': <String, dynamic>{'city': 'Paris', 'country': 'France', 'lat': 48.87, 'lng': 2.33},
            }));
        lotdResponder = (r) => r.url.path.contains('/posts')
            ? <String, dynamic>{'posts': <dynamic>[for (int i = 0; i < 3; i++) _post('p$i', spans[i].$1, spans[i].$2)]}
            : bEmpty;
        await bPump(t, const SitterHomescreen(), f);
        await bSettle(t, frames: 4);
        expect(_whole(t, '$lang $w accueil'), greaterThanOrEqualTo(2), reason: 'les cartes courtes');
        await _close(t);

        // « Mes candidatures ».
        await t.runAsync(() => bSetUp('sitter'));
        lotdResponder = (r) => r.url.path.contains('/applications')
            ? <String, dynamic>{'applications': <dynamic>[
                for (int i = 0; i < 3; i++)
                  <String, dynamic>{...sProviderApps().first, 'id': '64b7f0a1c2d3e4f5a6b7c8f$i', ..._dates(spans[i].$1, spans[i].$2), 'serviceDay': _ymd(spans[i].$1), 'serviceLocation': 'at_sitter'},
              ]}
            : bEmpty;
        await bPumpPushed(t, const MyApplications651Screen(role: 'sitter'), f);
        expect(_whole(t, '$lang $w candidatures'), 3);
        await _close(t);

        for (final String role in <String>['owner', 'sitter']) {
          // Réservations : rendez-vous confirmé et demande à traiter.
          await t.runAsync(() => bSetUp(role));
          lotdResponder = (_) => bEmpty;
          for (final (DateTime a, DateTime b) in spans) {
            Widget card(String status, String pay) => BookingHubCard0812(
                booking: BookingModel.fromJson(<String, dynamic>{...sBooking(kBookId, role: role, status: status, pay: pay), ..._dates(a, b), 'date': '${_ymd(a)}T00:00:00.000Z', 'serviceDay': _ymd(a), 'serviceType': 'pet_sitting', 'providerRole': 'sitter'}),
                role: role, accent: AppColors.roleAccent(role), openDetail: (_) {});
            await bPump(t, Scaffold(body: SingleChildScrollView(padding: const EdgeInsets.all(12), child: Column(children: <Widget>[card('paid', 'paid'), card('pending', 'pending'), card('agreed', 'pending')]))), f, frames: 2);
            expect(_whole(t, '$lang $w réservations $role $a'), 3);
          }
          await _close(t);

          // Conversation.
          await t.runAsync(() => bSetUp(role));
          sServe(owner: role == 'owner');
          final inner = lotdResponder!;
          lotdResponder = (r) {
            final Map<String, dynamic> m = inner(r);
            if (r.url.path.endsWith('/context0812')) {
              (m['context'] as Map<String, dynamic>)['slot'] = <String, dynamic>{'startDay': _ymd(spans[2].$1), 'endDay': _ymd(spans[2].$2), 'timeFrom': '', 'timeTo': '', 'tbd': false};
            }
            return m;
          };
          await bPump(t, sChat(role == 'owner'), f);
          expect(_whole(t, '$lang $w conversation $role'), greaterThanOrEqualTo(1));
          await _close(t);
        }

        // Candidats.
        await t.runAsync(() => bSetUp('owner'));
        lotdResponder = (r) => r.url.path.contains('/applications')
            ? <String, dynamic>{'applications': <dynamic>[bApplication(startDay: _ymd(spans[2].$1), endDay: _ymd(spans[2].$2))]}
            : r.url.path.contains('/posts/')
                ? <String, dynamic>{'post': _post(kPostId, spans[2].$1, spans[2].$2)}
                : bEmpty;
        if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController(ownerRepository: Get.find<OwnerRepository>()));
        await bPump(t, Builder(builder: (c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => PostCandidatesSheet.show(context: c, postId: kPostId), child: const Text('go')))), f);
        await t.tap(find.byKey(const Key('go')));
        await bSettle(t, frames: 6);
        expect(_whole(t, '$lang $w candidats'), greaterThanOrEqualTo(1));
        await _close(t);

        // Récapitulatif de « Publier une demande » : la ligne et le bandeau.
        await t.runAsync(() => bSetUp('owner'));
        lotdResponder = (r) => lServe(r);
        await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), Fmt('x', lang: lang, w: w, h: 4200), frames: 8);
        await lFillSitting(t);
        lCtrl.moreOpen661.value = true;
        for (final (DateTime a, DateTime b) in spans) {
          lCtrl.startDate.value = a;
          lCtrl.endDate.value = b;
          lCtrl.onDatesChanged();
          await bSettle(t, frames: 2);
          await t.ensureVisible(find.text('svc587_field'.tr, skipOffstage: false).last);
          await bSettle(t, frames: 1);
          expect(_whole(t, '$lang $w récapitulatif $a'), 2, reason: 'la ligne « Dates » et le bandeau');
        }
        if (lang == 'fr') {
          final List<String> all = <String>[for (final RichText r in t.widgetList<RichText>(find.byType(RichText))) slotPlain663(r.text.toPlainText())];
          expect(all.any((String s) => s.startsWith('Rex · Garde · chez le gardien · 30 déc. $_y → 2 janv. ${_y + 1} · ')), isTrue, reason: '${all.where((s) => s.contains('→'))}');
        }
        await _close(t);
      });
    }
  }
}
