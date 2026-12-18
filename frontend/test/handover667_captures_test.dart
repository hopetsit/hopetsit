// 667 (suite du 17/12) — PLANCHES : remise, retour, attente, versement,
// Demandes, « Gérer la balade », « Retirer ma proposition », emojis, jours.
//   MEET667=<dossier> flutter test test/handover667_captures_test.dart
// Sans MEET667 : chaque écran se construit ; ni erreur, ni débordement, ni clé
// brute, ni gris.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/dates_notice667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/booking/handover/handover_windows667.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));
const Map<String, String> kR = <String, String>{'owner': 'proprietaire', 'sitter': 'gardien', 'walker': 'promeneur'};
const List<Fmt> kAll = <Fmt>[kClair, kSombre, kFr320, kEn, kDe320];

Widget hub(String role) => switch (role) { 'sitter' => const SitterBookingsScreen(), 'walker' => const WalkerBookingsScreen(), _ => const OwnerBookingsScreen() };

/// Serveur de Réservations avec [bookings] ; [apps] = candidatures reçues.
void serveHub(List<Map<String, dynamic>> bookings, {List<Map<String, dynamic>> apps = const <Map<String, dynamic>>[]}) {
  lotdResponder = (req) {
    final String p = req.url.path;
    if (p.endsWith('/pre-meet667/status')) return <String, dynamic>{'enabled': true};
    if (p.endsWith('/pre-meet667/mine')) return <String, dynamic>{'enabled': true, 'items': <dynamic>[]};
    if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
    if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
    return bEmpty;
  };
}

bool? _emojiOk;
Future<bool> _emojiFont() async {
  if (_emojiOk != null) return _emojiOk!;
  final File f = File('/System/Library/Fonts/Apple Color Emoji.ttc');
  if (!f.existsSync()) return _emojiOk = false;
  final Uint8List b = await f.readAsBytes();
  await (FontLoader('EmojiMac')..addFont(Future<ByteData>.value(ByteData.sublistView(b)))).load();
  return _emojiOk = true;
}

Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 6);
}

void main() {
  setUpAll(bSetUpAll);
  setUp(() => funnelSink654 = (_, __) {});
  tearDown(() async {
    funnelSink654 = null;
    await bTearDown();
  });

  String cur(Fmt f) => f.lang == 'en' ? 'USD' : 'EUR';

  for (final String role in kR.keys) {
    final bool owner = role == 'owner';
    final Color accent = D667.role(role).main;
    BuildContext ctx(WidgetTester t) => t.element(find.byType(Scaffold).first);

    for (final Fmt f in kAll) {
      testWidgets('demandes $role ${f.name}', (t) async {
        await t.runAsync(() => bSetUp(role));
        serveHub(
          <Map<String, dynamic>>[
            owner
                ? sBooking('b-ask', role: role, status: 'agreed', pay: 'pending', conf: 'none', day: 7, end: 10, cur: cur(f))
                : sBooking('b-ask', role: role, status: 'pending', pay: 'pending', conf: 'none', day: role == 'walker' ? 1 : 7, end: role == 'walker' ? null : 10, cur: cur(f)),
          ],
          apps: owner ? <Map<String, dynamic>>[<String, dynamic>{...bApplication(startDay: sDay(7), endDay: sDay(10), status: 'accepted', currency: cur(f)), 'bookingId': 'b-ask'}] : const <Map<String, dynamic>>[],
        );
        await bPump(t, hub(role), f, frames: 14);
        await tapAt(t, k('booking_tab_requests'));
        expect(k('dem667_title_b-ask'), findsOneWidget);
        expect(k(owner ? 'dem667_change_b-ask' : 'dem667_availability_b-ask'), findsOneWidget);
        await bShot(t, 'G1_demandes_${kR[role]}_${f.name}', f: f);
      });

      testWidgets('code $role ${f.name}', (t) async {
        await t.runAsync(() => bSetUp(role));
        serveHub(<Map<String, dynamic>>[sBooking('b1', role: role, end: owner || role == 'sitter' ? 3 : null)]);
        await bPump(t, hub(role), f, frames: 14);
        if (owner) {
          await tapAt(t, k('bh0812_action_b1'));
          await bShot(t, 'G2_code_${kR[role]}_${f.name}', f: f);
        } else {
          await tapAt(t, k('bh0812_action_b1'));
          await t.tap(k('handover667_code'));
          await t.pump();
          await t.enterText(k('handover667_code'), '52');
          await bSettle(t, frames: 3);
          await bShot(t, 'G2_code_${kR[role]}_${f.name}', f: f);
        }
      });

      testWidgets('retour $role ${f.name}', (t) async {
        await t.runAsync(() => bSetUp(role));
        final DateTime start = sNow.subtract(const Duration(minutes: 45));
        serveHub(<Map<String, dynamic>>[
          sBooking('b1', role: role, day: role == 'walker' ? 0 : -3, end: role == 'walker' ? null : 0, conf: owner ? 'awaiting_confirmation' : 'in_progress', started: start, returned: owner ? sNow : null, releaseAt: owner ? sNow.add(const Duration(hours: 48)) : null),
        ]);
        await bPump(t, hub(role), f, frames: 14);
        await tapAt(t, k('bh0812_action_b1'));
        expect(k('ho667_rule'), findsOneWidget);
        await bShot(t, 'G3_retour_${kR[role]}_${f.name}', f: f);
      });

      if (!owner) {
        testWidgets('attente $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          final BookingModel b = BookingModel.fromJson(sBooking('b1', role: role, day: role == 'walker' ? 0 : -3, end: role == 'walker' ? null : 0, conf: 'awaiting_confirmation', returned: sNow, releaseAt: sNow.add(const Duration(hours: 48))));
          await bPumpPushed(t, ReturnStatus667Screen(booking: b, role: role), f);
          expect(k('ho667_wait'), findsOneWidget);
          await bShot(t, 'G4_attente_${kR[role]}_${f.name}', f: f);
        });
      }
      testWidgets('versement $role ${f.name}', (t) async {
        await t.runAsync(() => bSetUp(role));
        final BookingModel b = BookingModel.fromJson(sBooking('b1', role: role, day: role == 'walker' ? 0 : -3, end: role == 'walker' ? null : 0, conf: 'confirmed', status: 'completed', returned: sNow));
        await bPumpPushed(t, ReturnStatus667Screen(booking: b, role: role), f);
        expect(k('ho667_done'), findsOneWidget);
        await bShot(t, 'G5_versement_${kR[role]}_${f.name}', f: f);
      });

      if (!owner) {
        testWidgets('gérer $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          sServe(
            owner: false, state: 'booking_paid', service: role == 'walker' ? 'dog_walking' : 'pet_sitting', currency: cur(f),
            more: (String p, String m) => p.endsWith('/bookings/my')
                ? <String, dynamic>{'bookings': <dynamic>[sBooking(kBookId, role: role, day: role == 'walker' ? 0 : -1, end: role == 'walker' ? null : 2, conf: 'in_progress', started: sNow.subtract(const Duration(minutes: 15)))]}
                : <String, dynamic>{},
          );
          await t.runAsync(() => bBookings(role));
          await bPump(t, sChat(false), f, frames: 18);
          await tapAt(t, k('act667_manage'));
          expect(k('act667_end'), findsOneWidget);
          await bShot(t, 'G6_gerer_${kR[role]}_${f.name}', f: f);
        });
      }
    }

    if (!owner) {
      for (final Fmt f in <Fmt>[kClair, kSombre]) {
        testWidgets('retirer $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          sServe(owner: false, service: role == 'walker' ? 'dog_walking' : 'pet_sitting');
          await bPump(t, sChat(false), f, frames: 16);
          await tapAt(t, k('act667_myOffer'));
          expect(k('act667_row_withdraw'), findsOneWidget);
          await bShot(t, 'G7_mon_offre_${kR[role]}_${f.name}', f: f);
          await tapAt(t, k('act667_row_withdraw'));
          expect(find.text('wd667_t'.tr), findsOneWidget);
          await bShot(t, 'G7_retirer_${kR[role]}_${f.name}', f: f);
        });
      }
    }
    if (owner) {
      for (final Fmt f in kAll) {
        testWidgets('code du retour ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          await bPump(t, const Scaffold(body: SizedBox.shrink()), f, frames: 1);
          showHandoverCode667(ctx(t), BookingModel.fromJson(sBooking('b1', day: -1, end: 2, conf: 'in_progress')), accent: accent, isReturn: true);
          await bSettle(t, frames: 6);
          await bShot(t, 'G2_code_retour_proprietaire_${f.name}', f: f);
        });
        testWidgets('ce qui change ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          serveHub(const <Map<String, dynamic>>[], apps: <Map<String, dynamic>>[bApplication(startDay: sDay(7), endDay: sDay(10), currency: cur(f))]);
          Get.put(ApplicationsController());
          await t.runAsync(() => Get.find<ApplicationsController>().loadApplications());
          await bPump(t, const Scaffold(body: SizedBox.shrink()), f, frames: 1);
          acknowledgeDates667(<String, dynamic>{
            'dayRuleChanged667': <String, dynamic>{'days': 2, 'message': f.lang == 'en' ? 'Your stay now counts as 2 days, in blocks of 24 hours.' : 'Ta garde compte maintenant 2 jours, par tranches de 24 h.'},
            'chosenRepriced667': <String, dynamic>{'applicationId': kAppId, 'before': 134.4, 'after': 67.2, 'updated': true},
          });
          await bSettle(t, frames: 6);
          expect(k('chg667_ack'), findsOneWidget);
          await bShot(t, 'G9_ce_qui_change_${f.name}', f: f);
        });
      }
    }
    for (final Fmt f in owner ? kAll : <Fmt>[kClair]) {
      testWidgets('emojis $role ${f.name}', (t) async {
        await t.runAsync(() => bSetUp(role));
        sServe(owner: owner);
        // Sur l'image : les vrais emojis du Mac (la police de test n'en a pas).
        final bool real = Platform.environment['MEET667'] != null && await t.runAsync(_emojiFont) == true;
        await bPump(
            t,
            real
                ? Builder(builder: (BuildContext c) {
                    final ThemeData d = Theme.of(c);
                    return Theme(data: d.copyWith(textTheme: d.textTheme.apply(fontFamilyFallback: const <String>['EmojiMac'])), child: sChat(owner));
                  })
                : sChat(owner),
            f,
            frames: 16);
        await tapAt(t, k('chat_composer_emoji'));
        expect(k('emoji667_panel'), findsOneWidget);
        await bShot(t, 'G8_emojis_${kR[role]}_${f.name}', f: f);
      });
    }
  }

  test('la feuille existe', () => expect(const HandoverActionResult().code, isNull));
}
