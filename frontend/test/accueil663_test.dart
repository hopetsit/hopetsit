// 663 (PAM, lot ACCUEIL — Daniel, 12/12/2026 : « améliorer les alertes de l'accueil » + carte validée
// « N gardiens t'ont écrit »).
//
//   A. règles pures : texte de la carte (0 / 1 / plusieurs, gardiens, promeneurs, mélangés), ordre de ce qui
//      attend (propriétaire et prestataire), nouvelles demandes (la plus proche dans le temps d'abord),
//      créneau / prix / distance, rayon par défaut 100 km sans écraser un choix ;
//   B. service : rechargement déclenché par un événement, regroupé (pas de rafale), rien ne clignote ;
//   C. widgets : 9 langues à 320 px et texte ×1,5, clair et sombre (captures : ACC663_SHOT=<dossier>) ;
//   D. vrais accueils (faux serveur) : carte « Paul t'a écrit », payer + lignes compactes, candidature qui
//      apparaît sans se reconnecter, alerte « Nouvelle promenade près de chez toi » → fiche.
// Données fictives (zone test en pleine mer, aucun vrai compte).
import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/v565/accueil663_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/home_alerts663.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/apply_distance617.dart';
import 'package:hopetsit/utils/home_priority663.dart';
import 'package:hopetsit/utils/home_radius_prefs.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/home_alerts663.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:hopetsit/widgets/ui661.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';
import 'zoe676i_dates.dart';
import 'raffine661_harness.dart';

const List<Locale> kLocales = <Locale>[
  Locale('fr', 'FR'),
  Locale('en', 'US'),
  Locale('es', 'ES'),
  Locale('de', 'DE'),
  Locale('it', 'IT'),
  Locale('pt', 'PT'),
  Locale('ko', 'KR'),
  Locale('ja', 'JP'),
  Locale('pl', 'PL'),
];

String get _shots => Platform.environment['ACC663_SHOT'] ?? '';

const double kLat = -35.2;
const double kLng = -30.4;
({double lat, double lng}) eastKm(double km) =>
    (lat: kLat, lng: kLng + km / (111.32 * math.cos(kLat * math.pi / 180)));

String _iso(DateTime d) => d.toUtc().toIso8601String();

Map<String, dynamic> _bookingJson(String id,
        {String status = 'agreed', String pay = 'pending', DateTime? start, double total = 8}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'date': _iso(start ?? aVenir676i()),
      'startDate': _iso(start ?? aVenir676i()),
      'endDate': _iso((start ?? aVenir676i()).add(const Duration(hours: 1))),
      'timeSlot': '10:00',
      'petName': 'Rex',
      'serviceType': 'dog_walking',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': 'Nora Lambert', 'currency': 'EUR'},
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'},
      'totalAmount': total,
      'pricing': <String, dynamic>{'totalPrice': total, 'currency': 'EUR'},
    };

BookingModel _b(Map<String, dynamic> j) => BookingModel.fromJson(j);

Map<String, dynamic> _appJson(String id, String name,
        {String postId = 'p2', int minutesAgo = 0, String? offerStatus}) =>
    <String, dynamic>{
      'id': id,
      'postId': postId,
      'status': 'pending',
      'petName': 'Rex',
      'startDate': jour676i(aVenir676i()),
      'endDate': jour676i(aVenir676i(jours: 18)),
      'createdAt': _iso(DateTime.now().subtract(Duration(minutes: minutesAgo))),
      'description': '',
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
      'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
      if (offerStatus != null)
        'priceOffer2211View': <String, dynamic>{'status': offerStatus, 'amount': 80, 'currency': 'EUR'},
    };

ApplicationModel _a(Map<String, dynamic> j) => ApplicationModel.fromJson(j);

UnreadWriter663 _w(String id, String role, String name, {int unread = 1, String side = 'owner'}) =>
    UnreadWriter663(conversationId: 'c-$id', otherId: id, otherRole: role, mySide: side, name: name, unread: unread);

Map<String, dynamic> _unreadJson(List<UnreadWriter663> list) => <String, dynamic>{
      'on': true,
      'items': <dynamic>[
        for (final w in list)
          <String, dynamic>{
            'conversationId': w.conversationId,
            'otherId': w.otherId,
            'otherRole': w.otherRole,
            'mySide': w.mySide,
            'name': w.name,
            'avatar': '',
            'unread': w.unread,
            'lastAt': _iso(DateTime.now()),
          },
      ],
    };

Map<String, dynamic> _postJson(
  String id, {
  String service = 'dog_walking',
  DateTime? start,
  int? walkMinutes = 60,
  double budget = 10,
  double km = 4.5,
  bool reserved = false,
}) {
  final p = eastKm(km);
  return <String, dynamic>{
    'id': id,
    'postType': 'request',
    'body': 'Annonce $id',
    if (start != null) 'startDate': _iso(start),
    if (start != null) 'endDate': _iso(start.add(Duration(minutes: walkMinutes ?? 60))),
    if (walkMinutes != null) 'walkDurationMinutes': walkMinutes,
    'serviceTypes': <String>[service],
    'budget': budget,
    'budgetCurrency': 'EUR',
    'ownerPriceFixed': true,
    'dayOnly': false,
    'location': <String, dynamic>{'city': 'Zone test', 'lat': p.lat, 'lng': p.lng},
    'createdAt': _iso(DateTime.now().subtract(const Duration(minutes: 10))),
    'owner': <String, dynamic>{'id': 'o-$id', 'name': 'Proprio $id', 'email': '', 'avatar': ''},
    'pets': <dynamic>[<String, dynamic>{'id': 'pet-$id', 'petName': 'Rex', 'category': 'dog'}],
    'petIds': <String>['pet-$id'],
    if (reserved) 'reservedBy': <String, dynamic>{'bookingId': 'bk-$id', 'providerRole': 'walker', 'providerId': 'x'},
  };
}

PostModel _p(Map<String, dynamic> j) => PostModel.fromJson(j);

/// 663 (passe AFFICHAGE) — slot663 colle désormais les heures (espaces insécables, gluon U+2060 autour du tiret) pour
/// qu'elles ne se coupent pas en fin de ligne : les textes se comparent une fois ces caractères ramenés à l'ordinaire.
String _n663(String s) {
  final StringBuffer out = StringBuffer();
  for (final int r in s.runes) {
    // Espaces insécables → espace ; signes invisibles (gluon U+2060, coupure permise U+200B, etc.) → rien.
    if (r == 0x00A0 || r == 0x202F || r == 0x2007) {
      out.write(' ');
    } else if (r == 0x200B || r == 0x200C || r == 0x200D || r == 0x2060 || r == 0xFEFF) {
      continue;
    } else {
      out.writeCharCode(r);
    }
  }
  return out.toString();
}

/// Texte affiché, espaces insécables ramenés à des espaces ordinaires (les heures et les prix sont gardés
/// ensemble par `glue663`).
Finder _txt(String s) => find.byWidgetPredicate(
    (Widget w) => w is Text && (w.data ?? '').replaceAll(RegExp(r'[\u00A0\u202F]'), ' ') == s);
Finder _txtHas(String s) => find.byWidgetPredicate(
    (Widget w) => w is Text && (w.data ?? '').replaceAll(RegExp(r'[\u00A0\u202F]'), ' ').contains(s));

Future<void> _profileAtCenter(String role) async {
  await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test',
    '_id': 'u-test',
    'name': 'Camille Durand',
    'email': 'camille@example.test',
    'role': role,
    'city': 'Zone test',
    'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': kLat, 'lng': kLng},
  });
}

/// Hôte des widgets seuls : vraies traductions, largeur et taille de texte au choix.
Widget _host(Widget child,
    {Locale locale = const Locale('fr', 'FR'),
    double scale = 1.0,
    Brightness brightness = Brightness.light,
    Color accent = const Color(0xFFE53715),
    GlobalKey? boundary}) {
  return lotdApp(
    Builder(
      builder: (BuildContext context) => MediaQuery(
        data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
        child: Scaffold(
          body: RepaintBoundary(
            key: boundary,
            child: Backdrop661(
              accent: accent,
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 24),
                child: child,
              ),
            ),
          ),
        ),
      ),
    ),
    locale: locale,
    brightness: brightness,
  );
}

void main() {
  setUpAll(() async {
    await initializeDateFormatting();
    await raffine661LoadFonts();
  });

  branchement663();

  // ═══════════════════════════ A. RÈGLES PURES ═══════════════════════════
  group('A1 — carte « N gardiens t\'ont écrit » : le texte juste', () {
    String tr(String k) => <String, String>{
          ...accueil663I18n['fr']!,
          'role_sitter': 'Gardien',
          'role_walker': 'Promeneur',
          'role_owner': 'Propriétaire',
        }[k] ??
        k;

    test('0 : rien', () {
      expect(unreadCardText663(const <UnreadWriter663>[], tr: tr).title, '');
    });
    test('1 gardien : son prénom, son rôle et le nombre de messages', () {
      final t = unreadCardText663(<UnreadWriter663>[_w('1', 'sitter', 'Paul D.', unread: 2)], tr: tr);
      expect(t.title, "Paul t'a écrit");
      expect(t.sub, 'Gardien · 2 messages non lus');
      expect(t.cta, 'Lire le message');
    });
    test('1 promeneur sans nom connu : « Un promeneur t\'a écrit », 1 message', () {
      final t = unreadCardText663(<UnreadWriter663>[_w('1', 'walker', '')], tr: tr);
      expect(t.title, "Un promeneur t'a écrit");
      expect(t.sub, 'Promeneur · 1 message non lu');
    });
    test('2 gardiens / 2 promeneurs / mélangés / 4 personnes', () {
      expect(
          unreadCardText663(<UnreadWriter663>[_w('1', 'sitter', 'Paul D.'), _w('2', 'sitter', 'Nina R.')], tr: tr),
          (title: "2 gardiens t'ont écrit", sub: 'Paul, Nina', cta: 'Lire les messages'));
      expect(
          unreadCardText663(<UnreadWriter663>[_w('1', 'walker', 'Léa M.'), _w('2', 'walker', 'Tom B.')], tr: tr).title,
          "2 promeneurs t'ont écrit");
      expect(
          unreadCardText663(
                  <UnreadWriter663>[_w('1', 'sitter', 'Paul D.'), _w('2', 'walker', 'Léa M.'), _w('3', 'sitter', 'Nina')],
                  tr: tr)
              .title,
          "3 gardiens et promeneurs t'ont écrit");
      final four = unreadCardText663(<UnreadWriter663>[
        _w('1', 'sitter', 'Paul D.'), _w('2', 'walker', 'Léa M.'), _w('3', 'sitter', 'Nina'), _w('4', 'sitter', 'Marc'),
      ], tr: tr);
      expect(four.sub, 'Paul, Léa, Nina…');
    });
    test('côté prestataire : « 2 propriétaires t\'ont écrit » ; chaque accueil ne compte que son côté', () {
      final all = <UnreadWriter663>[
        _w('1', 'sitter', 'Paul D.'),
        _w('2', 'owner', 'Olivier B.', side: 'provider'),
        _w('3', 'owner', 'Zoé L.', side: 'provider'),
      ];
      expect(unreadFor663(all, 'owner').map((w) => w.otherId), <String>['1']);
      expect(unreadFor663(all, 'walker').map((w) => w.otherId), <String>['2', '3']);
      expect(unreadCardText663(unreadFor663(all, 'sitter'), tr: tr).title, "2 propriétaires t'ont écrit");
    });
    test('réponse du serveur : entrées illisibles ignorées, coupe-circuit lu', () {
      final list = parseUnreadWriters663(<String, dynamic>{
        'items': <dynamic>[
          <String, dynamic>{'conversationId': 'c1', 'otherRole': 'walker', 'mySide': 'owner', 'name': 'Léa M.', 'unread': 3},
          <String, dynamic>{'conversationId': '', 'otherRole': 'walker', 'mySide': 'owner'},
          <String, dynamic>{'conversationId': 'c3', 'otherRole': 'admin', 'mySide': 'owner'},
          'n\'importe quoi',
        ],
      });
      expect(list, hasLength(1));
      expect(list.first.firstName, 'Léa');
      expect(list.first.unread, 3);
      expect(parseUnreadWriters663(null), isEmpty);
    });
    test('9 langues : les 28 mêmes clés, aucune vide, variables intactes', () {
      final ref = accueil663I18n['fr']!.keys.toSet();
      expect(ref, hasLength(28)); // 25 du lot ACCUEIL + 3 de la passe AFFICHAGE (badge « Payée », D5)
      for (final l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
        final m = accueil663I18n[l]!;
        expect(m.keys.toSet(), ref, reason: l);
        for (final e in m.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
          for (final v in <String>['{name}', '{n}']) {
            expect(e.value.contains(v), accueil663I18n['fr']![e.key]!.contains(v), reason: '$l ${e.key} $v');
          }
        }
      }
    });
  });

  group('A2 — ce qui attend le PROPRIÉTAIRE, dans l\'ordre', () {
    final now = DateTime(2026, 12, 12, 12);
    final pay = _b(_bookingJson('pay', start: DateTime(2026, 12, 20, 10)));
    // Payée, retour signalé par le promeneur : le propriétaire confirme (ça se joue maintenant).
    final live = _b(<String, dynamic>{
      ..._bookingJson('live', status: 'paid', pay: 'paid', start: DateTime(2026, 12, 12, 10)),
      'confirmationStatus': 'awaiting_confirmation',
      'handover': <String, dynamic>{'pickedUp': true, 'pickupConfirmed': true, 'returned': true, 'returnConfirmed': false},
    });
    final cands = <ApplicationModel>[_a(_appJson('c1', 'Inès Petit', minutesAgo: 30)), _a(_appJson('c2', 'Tom Bernard', minutesAgo: 5))];
    final unread = <UnreadWriter663>[_w('1', 'sitter', 'Paul D.')];

    test('rien n\'attend : liste vide', () {
      expect(ownerWaits663(bookings: const <BookingModel>[], now: now), isEmpty);
    });
    test('en cours > payer > candidats > messages', () {
      final w = ownerWaits663(bookings: <BookingModel>[pay, live], applications: cands, unread: unread, now: now);
      expect(w.map((x) => x.kind), <OwnerWait663>[
        OwnerWait663.live, OwnerWait663.pay, OwnerWait663.candidates, OwnerWait663.messages,
      ]);
      expect(w.first.booking!.id, 'live');
      expect(w[2].candidates.first.id, 'c2', reason: 'le candidat le plus récent d\'abord');
    });
    test('payer passe avant les candidats et les messages', () {
      final w = ownerWaits663(bookings: <BookingModel>[pay], applications: cands, unread: unread, now: now);
      expect(w.map((x) => x.kind), <OwnerWait663>[OwnerWait663.pay, OwnerWait663.candidates, OwnerWait663.messages]);
    });
    test('réponse à une proposition de prix : avant « choisir », après « payer »', () {
      final answered = <ApplicationModel>[
        _a(_appJson('c1', 'Inès Petit', minutesAgo: 30, offerStatus: 'accepted')),
        _a(_appJson('c2', 'Tom Bernard', minutesAgo: 5)),
      ];
      final w = ownerWaits663(bookings: <BookingModel>[pay], applications: answered, unread: unread, now: now);
      expect(w.map((x) => x.kind), <OwnerWait663>[OwnerWait663.pay, OwnerWait663.priceAnswer, OwnerWait663.messages]);
      expect(priceAnswered663(answered.first), isTrue);
      expect(priceAnswered663(answered.last), isFalse);
    });
    test('il attend la réponse à SON prix : rien à faire, donc après les messages', () {
      final waiting = <ApplicationModel>[_a(_appJson('c1', 'Inès Petit', offerStatus: 'pending'))];
      final w = ownerWaits663(bookings: const <BookingModel>[], applications: waiting, unread: unread, now: now);
      expect(w.map((x) => x.kind), <OwnerWait663>[OwnerWait663.messages, OwnerWait663.offerWait]);
    });
    test('messages seuls : la carte principale est celle des messages', () {
      final w = ownerWaits663(bookings: const <BookingModel>[], unread: unread, now: now);
      expect(w.single.kind, OwnerWait663.messages);
      expect(w.single.unread.single.firstName, 'Paul');
    });
    test('un propriétaire ne voit pas les fils où il est prestataire', () {
      final w = ownerWaits663(
          bookings: const <BookingModel>[], unread: <UnreadWriter663>[_w('9', 'owner', 'Olivier', side: 'provider')], now: now);
      expect(w, isEmpty);
    });
    test('même premier choix que la carte « À faire » de la 661 quand il n\'y a qu\'un dossier ou des candidats', () {
      final t1 = pickTodo661(isOwner: true, bookings: <BookingModel>[pay], applications: cands, now: now)!;
      final w1 = ownerWaits663(bookings: <BookingModel>[pay], applications: cands, now: now).first;
      expect(w1.booking!.id, t1.booking!.id);
      final t2 = pickTodo661(isOwner: true, bookings: const <BookingModel>[], applications: cands, now: now)!;
      final w2 = ownerWaits663(bookings: const <BookingModel>[], applications: cands, now: now).first;
      expect(w2.target!.postId, t2.target!.postId);
      expect(w2.candidates.map((a) => a.id), t2.candidates.map((a) => a.id));
    });
  });

  group('A3 — ce qui attend le GARDIEN / PROMENEUR, dans l\'ordre', () {
    final now = DateTime(2026, 12, 12, 12);
    MyApplication651 offerApp(String id) => MyApplication651.fromJson(<String, dynamic>{
          'id': id,
          'status': 'pending',
          'postId': 'p-$id',
          'serviceType': 'dog_walking',
          'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille Durand'},
          'pricing': <String, dynamic>{'totalPrice': 12, 'currency': 'EUR'},
          'priceOffer2211': <String, dynamic>{
            'offers': <dynamic>[
              <String, dynamic>{'status': 'pending', 'amount': 9.6, 'currency': 'EUR', 'expiresAt': _iso(now.add(const Duration(hours: 5)))},
            ],
          },
        }, now: now);
    final req = HomeNewRequest663(
      post: _p(_postJson('n1', start: now.add(const Duration(minutes: 30)))),
      signal: const NewRequestSignal663(postId: 'n1'),
    );
    final direct = _b(_bookingJson('d1', status: 'pending', start: DateTime(2026, 12, 20, 10)));

    test('dossier > prix à répondre > candidature retenue > nouvelle demande > messages', () {
      final w = providerWaits663(
        bookings: <BookingModel>[direct],
        providerApps: <MyApplication651>[offerApp('a1')],
        accepted: const <String, String>{'p9': 'Camille'},
        newRequests: <HomeNewRequest663>[req],
        unread: <UnreadWriter663>[_w('2', 'owner', 'Olivier B.', side: 'provider')],
        now: now,
      );
      expect(w.map((x) => x.kind), <ProviderWait663>[
        ProviderWait663.booking, ProviderWait663.offer, ProviderWait663.accepted, ProviderWait663.newRequest, ProviderWait663.messages,
      ]);
      expect(w[2].acceptedBy, 'Camille');
      expect(w[3].requests.single.postId, 'n1');
    });
    test('nouvelle demande seule : c\'est la première chose', () {
      final w = providerWaits663(bookings: const <BookingModel>[], newRequests: <HomeNewRequest663>[req], now: now);
      expect(w.single.kind, ProviderWait663.newRequest);
    });
    test('un prestataire ne compte pas les fils où il est propriétaire', () {
      final w = providerWaits663(
          bookings: const <BookingModel>[], unread: <UnreadWriter663>[_w('1', 'sitter', 'Paul D.')], now: now);
      expect(w, isEmpty);
    });
  });

  group('A4 — nouvelles demandes : choix, ordre, créneau, prix, distance', () {
    final now = DateTime(2026, 12, 12, 15, 0);
    NewRequestSignal663 sig(String id, {int minutesAgo = 5, double? km}) =>
        NewRequestSignal663(postId: id, alertedAt: now.subtract(Duration(minutes: minutesAgo)), km: km);

    test('la plus proche dans le temps d\'abord ; sans date en dernier', () {
      final posts = <PostModel>[
        _p(_postJson('demain', start: DateTime(2026, 12, 13, 10, 30))),
        _p(_postJson('bientot', start: now.add(const Duration(minutes: 30)))),
        _p(<String, dynamic>{..._postJson('sansdate', start: null, walkMinutes: null), 'dateMode': 'tbd'}),
      ];
      final list = pickNewRequests663(
          signals: <NewRequestSignal663>[sig('sansdate'), sig('demain'), sig('bientot')], posts: posts, now: now);
      expect(list.map((r) => r.postId), <String>['bientot', 'demain', 'sansdate']);
    });
    test('écartées : déjà postulée, déjà ouverte, réservée, départ passé, signal de plus de 24 h, inconnue de la liste', () {
      final posts = <PostModel>[
        _p(_postJson('ok', start: now.add(const Duration(hours: 2)))),
        _p(_postJson('postulee', start: now.add(const Duration(hours: 2)))),
        _p(_postJson('ouverte', start: now.add(const Duration(hours: 2)))),
        _p(_postJson('reservee', start: now.add(const Duration(hours: 2)), reserved: true)),
        _p(_postJson('passee', start: now.subtract(const Duration(minutes: 10)))),
        _p(_postJson('vieille', start: now.add(const Duration(hours: 2)))),
      ];
      final list = pickNewRequests663(
        signals: <NewRequestSignal663>[
          sig('ok'), sig('postulee'), sig('ouverte'), sig('reservee'), sig('passee'),
          sig('vieille', minutesAgo: 25 * 60), sig('inconnue'), sig('ok'),
        ],
        posts: posts,
        appliedPostIds: const <String>{'postulee'},
        openedPostIds: const <String>{'ouverte'},
        now: now,
      );
      expect(list.map((r) => r.postId), <String>['ok']);
    });
    test('« Départ dans 30 min », créneau du jour, prix du propriétaire, distance', () {
      final r = HomeNewRequest663(
        post: _p(_postJson('n1', start: now.add(const Duration(minutes: 30)), budget: 10, km: 4.5)),
        signal: sig('n1'),
      );
      final v = newRequestView663(r, lang: 'fr', now: now, myPoint: (lat: kLat, lng: kLng));
      expect(v.walking, isTrue);
      expect(_n663(v.lead), 'Départ dans 30 min');
      expect(v.slot, contains("Aujourd'hui"));
      expect(_n663(v.slot), contains('15 h 30'));
      expect(_n663(v.slot), contains('1 h'));
      expect(v.price.replaceAll(RegExp(r'[\s  ]+'), ' '), '10 €');
      expect(v.distance, '4,5 km');
      expect(v.city, 'Zone test');
    });
    test('demain : pas de « Départ dans », le créneau complet ; distance du serveur prioritaire', () {
      final r = HomeNewRequest663(
        post: _p(<String, dynamic>{
          ..._postJson('n2', service: 'pet_sitting', start: DateTime(2026, 12, 13, 10, 30), walkMinutes: null, budget: 0),
          'endDate': _iso(DateTime(2026, 12, 13, 11, 30)),
          'distanceKm655': 8,
        }),
        signal: sig('n2'),
      );
      final v = newRequestView663(r, lang: 'fr', now: now, myPoint: (lat: kLat, lng: kLng));
      expect(v.walking, isFalse);
      expect(v.lead, '');
      expect(v.slot, startsWith('Demain, dimanche 13 décembre'));
      expect(_n663(v.slot), contains('10 h 30'));
      expect(v.price, '', reason: 'pas de prix inventé quand le propriétaire n\'en a pas donné');
      expect(v.distance, '~8 km');
    });
    test('665 — garde de plusieurs jours : ses vraies dates, jamais « Dates à convenir »', () {
      final r = HomeNewRequest663(
        post: _p(<String, dynamic>{
          ..._postJson('n5', service: 'pet_sitting', start: DateTime.utc(2026, 12, 16), walkMinutes: null, budget: 40),
          'startDate': '2026-12-16T00:00:00.000Z', 'endDate': '2026-12-18T00:00:00.000Z',
          'dayOnly': true, 'startDay': '2026-12-16', 'endDay': '2026-12-18',
        }),
        signal: sig('n5'),
      );
      final v = newRequestView663(r, lang: 'fr', now: now, myPoint: (lat: kLat, lng: kLng));
      expect(_n663(v.slot), contains('16'));
      expect(_n663(v.slot), contains('18 déc'));
      expect(v.lead, '');
    });
    test('sans position connue : la distance du signal du serveur', () {
      final r = HomeNewRequest663(
        post: _p(<String, dynamic>{
          ..._postJson('n3', start: now.add(const Duration(hours: 3))),
          'location': <String, dynamic>{'city': 'Zone test'},
        }),
        signal: sig('n3', km: 72.6),
      );
      expect(newRequestView663(r, lang: 'fr', now: now).distance, '~73 km');
    });
    test('réponse du serveur lue sans exception', () {
      final s = parseNewRequestSignals663(<String, dynamic>{
        'requests': <dynamic>[
          <String, dynamic>{'postId': 'a', 'alertedAt': _iso(now), 'km': 4.5, 'alerted': false},
          <String, dynamic>{'postId': ''},
          42,
        ],
      });
      expect(s, hasLength(1));
      expect(s.single.km, 4.5);
      expect(s.single.alerted, isFalse);
    });
  });

  group('A5 — rayon par défaut de l\'accueil prestataire : 100 km, sans écraser un choix', () {
    setUp(() async => lotdSetUp(role: 'sitter'));
    test('100 km (rayon de l\'alerte), jamais au-delà de la limite de candidature', () {
      expect(defaultProviderRadiusKm663(250), 100);
      expect(defaultProviderRadiusKm663(100), 100);
      expect(defaultProviderRadiusKm663(60), 60, reason: 'limite de candidature plus basse : on ne propose pas au-delà');
      expect(defaultProviderRadiusKm663(0), 100);
    });
    test('jamais choisi → 100 ; choisi 30 → 30 ; choisi 180 → 180', () {
      resetApplyMaxKm663ForTests();
      double radius() => HomeRadiusPrefs.resolve('sitter',
          min: 10, max: applyMaxKm663(), fallback: defaultProviderRadiusKm663(applyMaxKm663()));
      expect(radius(), 100);
      HomeRadiusPrefs.write('sitter', 30);
      expect(radius(), 30);
      HomeRadiusPrefs.write('sitter', 180);
      expect(radius(), 180);
      expect(HomeRadiusPrefs.read('walker'), isNull, reason: 'le choix est par profil');
    });
  });

  // ═══════════════════════════ B. LE SERVICE ═══════════════════════════
  group('B — rechargement en direct, regroupé, sans clignotement', () {
    late List<String> calls;
    late Map<String, dynamic> unreadRes;
    late Map<String, dynamic> signalsRes;
    late List<String> work;
    late int feedReloads;
    late int chatBadge;
    late bool bell;
    late Set<String> known;
    Map<String, dynamic>? lastQuery;

    setUp(() {
      Perf657.debugReset();
      HomeAlerts663.resetForTest();
      calls = <String>[];
      work = <String>[];
      feedReloads = 0;
      chatBadge = 0;
      bell = false;
      known = <String>{};
      unreadRes = _unreadJson(const <UnreadWriter663>[]);
      signalsRes = <String, dynamic>{'requests': <dynamic>[]};
      HomeAlerts663.fetchForTest = (String path, Map<String, dynamic>? q) async {
        calls.add(path);
        if (path == '/home663/unread') return unreadRes;
        lastQuery = q;
        return signalsRes;
      };
      HomeAlerts663.bellForTest = () async => bell;
      HomeAlerts663.reloadWorkForTest = (String role) async => work.add(role);
      HomeAlerts663.reloadFeedForTest = () async => feedReloads++;
      HomeAlerts663.chatBadgeForTest = () => chatBadge++;
      HomeAlerts663.knownPostIdsForTest = () => known;
      HomeAlerts663.readOpenedForTest = () => <String, int>{};
      HomeAlerts663.writeOpenedForTest = (_) {};
    });
    tearDown(() {
      HomeAlerts663.resetForTest();
      Perf657.debugReset();
    });

    test('sans accueil monté : aucun appel', () async {
      HomeAlerts663.ping('push');
      await HomeAlerts663.settle();
      expect(calls, isEmpty);
    });

    test('propriétaire : au montage, la carte des messages est lue (pas les signaux du prestataire)', () async {
      unreadRes = _unreadJson(<UnreadWriter663>[_w('1', 'sitter', 'Paul D.')]);
      HomeAlerts663.attach('owner');
      await HomeAlerts663.settle();
      expect(calls, <String>['/home663/unread']);
      expect(HomeAlerts663.unread.single.firstName, 'Paul');
      expect(chatBadge, 1, reason: 'la pastille Chat suit la carte');
      expect(work, isEmpty, reason: 'au montage les contrôleurs viennent de charger : rien n\'est relu en double');
      HomeAlerts663.detach();
    });

    test('une notification arrive app ouverte (push, prise) : la carte se met à jour sans se reconnecter', () async {
      HomeAlerts663.attach('owner');
      await HomeAlerts663.settle();
      expect(HomeAlerts663.unread, isEmpty);
      unreadRes = _unreadJson(<UnreadWriter663>[_w('1', 'walker', 'Léa M.')]);
      HomeAlerts663.ping('push');
      await Future<void>.delayed(HomeAlerts663.minGap + const Duration(milliseconds: 300));
      await HomeAlerts663.settle();
      expect(HomeAlerts663.unread.single.otherRole, 'walker');
      expect(work, isEmpty,
          reason: 'push et prise : candidatures et réservations sont déjà relues par NotificationsController, pas de double');
      // Retour au premier plan : là, les contrôleurs existants relisent ce que l'accueil affiche.
      HomeAlerts663.ping('resume');
      await Future<void>.delayed(HomeAlerts663.minGap + const Duration(milliseconds: 300));
      await HomeAlerts663.settle();
      expect(work, <String>['owner']);
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('pas de rafale : 6 événements d\'un coup = au plus 2 lectures, jamais deux en même temps', () async {
      HomeAlerts663.attach('owner'); // 1re lecture (montage)
      for (final r in <String>['push', 'socket', 'message', 'socket', 'push', 'resume']) {
        HomeAlerts663.ping(r);
      }
      await Future<void>.delayed(HomeAlerts663.minGap + const Duration(milliseconds: 400));
      await HomeAlerts663.settle();
      expect(HomeAlerts663.runs, 2, reason: 'le montage, puis UNE lecture pour les 6 événements');
      expect(calls.where((c) => c == '/home663/unread'), hasLength(2));
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('rien ne clignote : une lecture identique ne réécrit pas la liste ; une lecture en échec ne l\'efface pas', () async {
      unreadRes = _unreadJson(<UnreadWriter663>[_w('1', 'sitter', 'Paul D.')]);
      HomeAlerts663.attach('owner');
      await HomeAlerts663.settle();
      int changes = 0;
      final sub = HomeAlerts663.unread.listen((_) => changes++);
      HomeAlerts663.ping('socket');
      await Future<void>.delayed(HomeAlerts663.minGap + const Duration(milliseconds: 300));
      await HomeAlerts663.settle();
      expect(changes, 0, reason: 'même contenu : aucune reconstruction');
      HomeAlerts663.fetchForTest = (String path, Map<String, dynamic>? q) async => throw Exception('hors ligne');
      HomeAlerts663.ping('socket');
      await Future<void>.delayed(HomeAlerts663.minGap + const Duration(milliseconds: 300));
      await HomeAlerts663.settle();
      expect(HomeAlerts663.unread, hasLength(1), reason: 'hors ligne : la carte reste');
      expect(changes, 0);
      await sub.cancel();
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('tour de minuterie : la cloche a bougé (notification passée sans push ni prise) → tout est relu', () async {
      HomeAlerts663.attach('owner');
      await HomeAlerts663.settle();
      work.clear();
      await Future<void>.delayed(HomeAlerts663.minGap);
      bell = false;
      HomeAlerts663.ping('timer');
      await HomeAlerts663.settle();
      expect(work, isEmpty, reason: 'cloche inchangée : la minuterie ne fait rien relire aux contrôleurs');
      await Future<void>.delayed(HomeAlerts663.minGap);
      bell = true;
      HomeAlerts663.ping('timer');
      await HomeAlerts663.settle();
      expect(work, <String>['owner']);
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('prestataire : signaux lus (24 h, demandes ouvertes) ; une demande inconnue de la liste → la liste est relue', () async {
      signalsRes = <String, dynamic>{
        'requests': <dynamic>[<String, dynamic>{'postId': 'n1', 'alertedAt': _iso(DateTime.now()), 'km': 4.5}],
      };
      HomeAlerts663.attach('walker');
      await HomeAlerts663.settle();
      expect(calls.toSet(), <String>{'/home663/unread', '/pawsignals0912/new-requests'});
      expect(lastQuery?['hours'], '24');
      expect(lastQuery?['open'], '1');
      expect(HomeAlerts663.signals.single.postId, 'n1');
      expect(feedReloads, 1);
      // La liste ne donne toujours pas cette demande : on ne la relit pas sans fin (une fois par demande).
      await Future<void>.delayed(HomeAlerts663.minGap);
      HomeAlerts663.ping('timer');
      await HomeAlerts663.settle();
      expect(feedReloads, 1);
      // Une AUTRE demande est signalée : la liste est relue une fois de plus.
      signalsRes = <String, dynamic>{
        'requests': <dynamic>[
          <String, dynamic>{'postId': 'n1', 'alertedAt': _iso(DateTime.now()), 'km': 4.5},
          <String, dynamic>{'postId': 'n2', 'alertedAt': _iso(DateTime.now()), 'km': 12},
        ],
      };
      await Future<void>.delayed(HomeAlerts663.minGap);
      HomeAlerts663.ping('push');
      await HomeAlerts663.settle();
      expect(feedReloads, 2);
      // La liste connaît maintenant les deux : plus de relecture.
      known = <String>{'n1', 'n2'};
      await Future<void>.delayed(HomeAlerts663.minGap);
      HomeAlerts663.ping('timer');
      await HomeAlerts663.settle();
      expect(feedReloads, 2);
      HomeAlerts663.detach();
      expect(HomeAlerts663.signals, isEmpty, reason: 'plus aucun accueil monté : rien ne reste pour le compte suivant');
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('coupe-circuit du serveur ({on:false}) : la carte disparaît ; fil lu : la personne s\'efface tout de suite', () async {
      unreadRes = _unreadJson(<UnreadWriter663>[_w('1', 'sitter', 'Paul D.'), _w('2', 'walker', 'Léa M.')]);
      HomeAlerts663.attach('owner');
      await HomeAlerts663.settle();
      expect(HomeAlerts663.unread, hasLength(2));
      unreadRes = _unreadJson(<UnreadWriter663>[_w('2', 'walker', 'Léa M.')]);
      HomeAlerts663.markRead('c-1');
      expect(HomeAlerts663.unread.single.otherId, '2', reason: 'effacée avant même la réponse du serveur');
      await Future<void>.delayed(HomeAlerts663.minGap + const Duration(milliseconds: 300));
      await HomeAlerts663.settle();
      expect(HomeAlerts663.unread.single.otherId, '2');
      unreadRes = <String, dynamic>{'on': false, 'items': <dynamic>[]};
      HomeAlerts663.ping('socket');
      await Future<void>.delayed(HomeAlerts663.minGap + const Duration(milliseconds: 300));
      await HomeAlerts663.settle();
      expect(HomeAlerts663.unread, isEmpty);
      HomeAlerts663.detach();
    }, timeout: const Timeout(Duration(seconds: 30)));

    test('coupe-circuit de l\'app : aucune lecture', () async {
      HomeAlerts663.enabled = false;
      HomeAlerts663.attach('owner');
      HomeAlerts663.ping('push');
      await HomeAlerts663.settle();
      expect(calls, isEmpty);
    });

    test('demande ouverte : mémorisée (partagée avec la PawMap), l\'accueil est prévenu', () {
      final store = <String, int>{};
      HomeAlerts663.readOpenedForTest = () => Map<String, int>.of(store);
      HomeAlerts663.writeOpenedForTest = (Map<String, int> v) => store
        ..clear()
        ..addAll(v);
      expect(HomeAlerts663.openedKey, 'pawsig0912_opened');
      expect(HomeAlerts663.openedPostIds(), isEmpty);
      HomeAlerts663.markOpened('n1');
      expect(HomeAlerts663.openedPostIds(), <String>{'n1'});
      expect(HomeAlerts663.openedRev.value, 1);
    });
  });

  // ═══════════════════════════ C. LES WIDGETS ═══════════════════════════
  group('C — widgets : 9 langues, 320 px, texte ×1,5', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    final writers = <UnreadWriter663>[
      _w('1', 'sitter', 'Maximilienne D.', unread: 3),
      _w('2', 'walker', 'Jean-Baptiste M.'),
      _w('3', 'sitter', 'Nina R.'),
    ];

    Widget all(Color accent) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            MessagesCard663(writers: writers.take(1).toList(), accent: accent, onOpen: () {}),
            const SizedBox(height: 16),
            MessagesCard663(writers: writers, accent: accent, onOpen: () {}),
            const SizedBox(height: 16),
            MoreLines663(
              accent: accent,
              onSeeAll: () {},
              max: 2,
              lines: <MoreLine663>[
                MoreLine663(id: 'a', icon: Icons.payments_outlined, title: 'Payer 8,00 € pour confirmer', sub: 'Rex · 27 déc.', onTap: () {}),
                MoreLine663(
                    id: 'b',
                    icon: Icons.mark_chat_unread_outlined,
                    title: unreadCardText663(writers, tr: (String k) => k.tr).title,
                    sub: 'Maximilienne, Jean-Baptiste, Nina',
                    onTap: () {}),
                MoreLine663(id: 'c', icon: Icons.key_rounded, title: 'Montre ton code', onTap: () {}),
              ],
            ),
            const SizedBox(height: 16),
            ColoredBox(
              color: const Color(0xFF077A38),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    NewRequestAlert663(
                      walking: true,
                      lead: 'Départ dans 30 min',
                      slot: "Aujourd'hui, samedi 12 décembre · 15 h 30–16 h 30 · 1 h",
                      price: '10 €',
                      distance: '4,5 km',
                      city: 'Saint-Rémy-lès-Chevreuse',
                      others: 2,
                      accent: const Color(0xFF078A3C),
                      onOpen: () {},
                      onOthers: () {},
                    ),
                    NewRequestAlert663(
                      walking: false,
                      slot: 'Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h',
                      price: '',
                      distance: '~8 km',
                      compact: true,
                      accent: const Color(0xFF078A3C),
                      onOpen: () {},
                    ),
                  ],
                ),
              ),
            ),
          ],
        );

    for (final Locale l in kLocales) {
      testWidgets('${l.languageCode} · 320 px · texte ×1,5 : rien ne déborde, rien n\'est coupé', (tester) async {
        lotdPhone(tester, width: 320, height: 2600);
        await tester.pumpWidget(_host(Builder(builder: (_) => all(const Color(0xFFE53715))), locale: l, scale: 1.5));
        await lotdSettle(tester);
        expect(tester.takeException(), isNull);
        // Aucune clé brute, aucun texte tronqué en « … » par le rendu.
        for (final Text t in tester.widgetList<Text>(find.byType(Text))) {
          expect(t.data ?? '', isNot(contains('acc663_')), reason: 'clé non traduite en ${l.languageCode}');
          expect(t.overflow == TextOverflow.ellipsis, isFalse);
          expect(t.maxLines, anyOf(isNull, 1), reason: 'pas de coupe à N lignes : le texte passe à la ligne');
        }
        // Chaque bouton tient dans la largeur de l'écran.
        for (final Element e in find.byType(Primary661).evaluate()) {
          final Rect r = tester.getRect(find.byWidget(e.widget));
          expect(r.left, greaterThanOrEqualTo(0));
          expect(r.right, lessThanOrEqualTo(320));
          expect(r.height, greaterThanOrEqualTo(52), reason: 'zone d\'appui');
        }
      });
    }

    testWidgets('carte des messages : pastille « À lire », visages, bouton ; un appui (carte ou bouton) ouvre', (tester) async {
      int opened = 0;
      lotdPhone(tester);
      await tester.pumpWidget(_host(MessagesCard663(
          writers: writers.take(2).toList(), accent: const Color(0xFFE53715), onOpen: () => opened++)));
      await lotdSettle(tester);
      expect(find.text('À lire'), findsOneWidget);
      expect(find.text("2 gardiens et promeneurs t'ont écrit"), findsOneWidget);
      expect(find.text('Maximilienne, Jean-Baptiste'), findsOneWidget);
      expect(find.byType(WriterFace663), findsNWidgets(2));
      await tester.tap(find.byKey(const ValueKey<String>('acc663_msg_cta')));
      await tester.tap(find.byKey(const ValueKey<String>('card661_title')));
      expect(opened, 2);
    });

    testWidgets('lignes compactes : une ligne par chose, zone d\'appui ≥ 44, « Tout voir » au-delà de la limite', (tester) async {
      final taps = <String>[];
      lotdPhone(tester);
      await tester.pumpWidget(_host(MoreLines663(
        accent: const Color(0xFFE53715),
        max: 2,
        onSeeAll: () => taps.add('all'),
        lines: <MoreLine663>[
          for (final id in <String>['a', 'b', 'c'])
            MoreLine663(id: id, icon: Icons.bolt_rounded, title: 'Ligne $id', onTap: () => taps.add(id)),
        ],
      )));
      await lotdSettle(tester);
      expect(find.text('Aussi en attente'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_line_a')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_line_b')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_line_c')), findsNothing);
      expect(tester.getSize(find.byKey(const ValueKey<String>('acc663_line_a'))).height, greaterThanOrEqualTo(44));
      await tester.tap(find.byKey(const ValueKey<String>('acc663_line_b')));
      await tester.tap(find.byKey(const ValueKey<String>('acc663_more_all')));
      expect(taps, <String>['b', 'all']);
    });

    testWidgets('rien de caché : la ligne des messages reste visible même derrière 4 dossiers', (tester) async {
      lotdPhone(tester, height: 1200);
      await tester.pumpWidget(_host(MoreLines663(
        accent: const Color(0xFFE53715),
        onSeeAll: () {},
        lines: <MoreLine663>[
          for (final id in <String>['b1', 'b2', 'b3', 'b4', 'b5'])
            MoreLine663(id: id, icon: Icons.bolt_rounded, title: 'Dossier $id', onTap: () {}),
          MoreLine663(id: 'm', icon: Icons.mark_chat_unread_outlined, title: "Paul t'a écrit", onTap: () {}, keep: true),
        ],
      )));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey<String>('acc663_line_m')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_line_b3')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_line_b4')), findsNothing, reason: '4 lignes au plus : 3 dossiers + les messages');
      expect(find.byKey(const ValueKey<String>('acc663_more_all')), findsOneWidget);
    });

    testWidgets('alerte « nouvelle demande » : créneau, prix, distance, UN bouton ; version compacte sans bouton', (tester) async {
      int opened = 0;
      int others = 0;
      lotdPhone(tester);
      await tester.pumpWidget(_host(
        Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            NewRequestAlert663(
              walking: true,
              lead: 'Départ dans 30 min',
              slot: "Aujourd'hui, samedi 12 décembre · 15 h 30–16 h 30 · 1 h",
              price: '10 €',
              distance: '4,5 km',
              city: 'Zone test',
              others: 2,
              accent: const Color(0xFF078A3C),
              onOpen: () => opened++,
              onOthers: () => others++,
            ),
          ],
        ),
        accent: const Color(0xFF078A3C),
      ));
      await lotdSettle(tester);
      expect(find.text('Nouvelle promenade près de chez toi'), findsOneWidget);
      expect(_txt('Départ dans 30 min'), findsOneWidget);
      expect(_txt("Aujourd'hui, samedi 12 décembre · 15 h 30–16 h 30 · 1 h"), findsOneWidget);
      expect(_txt('10 € · 4,5 km · Zone test'), findsOneWidget);
      // Une heure ou un prix ne se coupe jamais en deux lignes : espaces insécables dans les petits morceaux.
      expect(glue663('Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h'),
          'Demain, dimanche 13 décembre · 10\u00A0h\u00A030–11\u00A0h\u00A030 · 1\u00A0h');
      expect(find.byType(Primary661), findsOneWidget, reason: 'UN seul bouton');
      expect(tester.widget<Primary661>(find.byType(Primary661)).label, 'Voir la demande');
      expect(find.text('+ 2 autres demandes près de chez toi'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('acc663_new_cta')));
      await tester.tap(find.byKey(const ValueKey<String>('acc663_new_others')));
      expect(opened, 1);
      expect(others, 1);

      await tester.pumpWidget(_host(
        NewRequestAlert663(
          walking: false,
          slot: 'Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h',
          distance: '~8 km',
          compact: true,
          accent: const Color(0xFF2B6AFD),
          onOpen: () => opened++,
        ),
        accent: const Color(0xFF2B6AFD),
      ));
      await lotdSettle(tester);
      expect(find.text('Nouvelle garde près de chez toi'), findsOneWidget);
      expect(find.byType(Primary661), findsNothing, reason: 'la carte « À faire » garde le seul bouton');
      await tester.tap(find.byKey(const ValueKey<String>('acc663_new_compact')));
      expect(opened, 2);
    });

    testWidgets('feuille « Tes messages non lus » : une ligne par personne, puis « Voir tous les messages »', (tester) async {
      final got = <String>[];
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(Builder(
        builder: (BuildContext context) => Scaffold(
          body: Center(
            child: TextButton(
              onPressed: () => showUnreadSheet663(
                context,
                writers: writers,
                accent: const Color(0xFFE53715),
                onOpen: (UnreadWriter663 w) => got.add(w.conversationId),
                onSeeAll: () => got.add('all'),
              ),
              child: const Text('ouvrir'),
            ),
          ),
        ),
      )));
      await tester.tap(find.text('ouvrir'));
      await lotdSettle(tester);
      expect(find.text('Tes messages non lus'), findsOneWidget);
      expect(find.text('Maximilienne D.'), findsOneWidget);
      expect(find.textContaining('3 messages non lus'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('acc663_sheet_c-2')));
      await lotdSettle(tester);
      expect(got, <String>['c-2']);
      expect(find.text('Tes messages non lus'), findsNothing, reason: 'la feuille se ferme');
      await tester.tap(find.text('ouvrir'));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const ValueKey<String>('acc663_sheet_all')));
      await lotdSettle(tester);
      expect(got, <String>['c-2', 'all']);
    });

    for (final Brightness b in <Brightness>[Brightness.light, Brightness.dark]) {
      testWidgets('capture ${b.name} (écrite seulement si ACC663_SHOT est donné)', (tester) async {
        final key = GlobalKey();
        lotdPhone(tester, width: 375, height: 1500);
        await tester.pumpWidget(_host(Builder(builder: (_) => all(const Color(0xFFE53715))), brightness: b, boundary: key));
        await lotdSettle(tester);
        expect(tester.takeException(), isNull);
        if (_shots.isEmpty) return;
        await _shot663(tester, find.byKey(key), _shots, 'widgets_${b.name}');
      });
    }
  });

  // ═══════════════════════════ D. LES VRAIS ACCUEILS ═══════════════════════════
  group('D1 — vrai accueil PROPRIÉTAIRE', () {
    late List<Map<String, dynamic>> apps;
    late List<Map<String, dynamic>> bookings;
    late List<UnreadWriter663> unread;
    late int bellCount;

    setUp(() async {
      await lotdSetUp(role: 'owner');
      await initializeDateFormatting('fr');
      Perf657.debugReset();
      HomeAlerts663.resetForTest();
      Flags644.reset();
      installFakeCandMap655();
      ownerReach655.clear();
      ownerReachLoaded655.value = false;
      ownerReachSummary655.value = null;
      apps = <Map<String, dynamic>>[];
      bookings = <Map<String, dynamic>>[];
      unread = <UnreadWriter663>[];
      bellCount = 0;
      lotdResponder = (http.Request req) {
        final p = req.url.path;
        if (p.endsWith('/users/me/profile')) {
          return <String, dynamic>{
            'profile': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand', 'email': 'camille@example.test', 'city': 'Zone test'},
          };
        }
        if (p.endsWith('/home663/unread')) return _unreadJson(unread);
        if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
        if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
        if (p.endsWith('/notifications/unread-count') || p.endsWith('/notifications/my/unread-count')) {
          return <String, dynamic>{'count': bellCount, 'unreadCount': bellCount, 'totalUnreadCount': bellCount};
        }
        if (p.endsWith('/pets/me')) {
          return <String, dynamic>{
            'pets': <dynamic>[<String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'}],
          };
        }
        if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 18, 'walkers': 9, 'total': 27};
        return <String, dynamic>{
          'posts': <dynamic>[], 'sitters': <dynamic>[], 'walkers': <dynamic>[], 'blocks': <dynamic>[],
          'notifications': <dynamic>[], 'conversations': <dynamic>[], 'count': 0,
        };
      };
    });
    tearDown(() async {
      HomeAlerts663.resetForTest();
      Perf657.debugReset();
      Flags644.reset();
      ownerReach655.clear();
      ownerReachLoaded655.value = false;
      ownerReachSummary655.value = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> open(WidgetTester tester, {double width = 393, double height = 852}) async {
      lotdPhone(tester, width: width, height: height);
      await tester.pumpWidget(lotdApp(const HomeScreen()));
      await loadOwnerReach655();
      await tester.pump(const Duration(seconds: 7)); // délai GPS (sans plugin)
      await lotdSettle(tester, frames: 8);
    }

    testWidgets('personne ne m\'a écrit : aucune carte de messages (0)', (tester) async {
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('acc663_msg_card')), findsNothing);
      expect(find.byKey(const ValueKey<String>('acc663_more')), findsNothing);
      expect(find.byKey(const ValueKey<String>('home662_need_sitting')), findsOneWidget);
    });

    testWidgets('1 gardien : « Paul t\'a écrit » en haut, au-dessus de « De quoi as-tu besoin ? »', (tester) async {
      unread = <UnreadWriter663>[_w('1', 'sitter', 'Paul D.', unread: 2)];
      await open(tester);
      expect(tester.takeException(), isNull);
      final card = find.byKey(const ValueKey<String>('acc663_msg_card'));
      expect(card, findsOneWidget);
      expect(find.text("Paul t'a écrit"), findsOneWidget);
      expect(find.textContaining('2 messages non lus'), findsOneWidget);
      expect(tester.widget<Button661>(find.descendant(of: card, matching: find.byType(Button661))).label, 'Lire le message');
      expect(tester.getRect(card).bottom,
          lessThan(tester.getRect(find.byKey(const ValueKey<String>('home662_need_sitting'))).top));
      expect(find.byType(TodoCard661), findsNothing);
    });

    testWidgets('2 promeneurs + 1 gardien : « 3 gardiens et promeneurs t\'ont écrit » ; l\'appui ouvre la feuille des non-lus', (tester) async {
      unread = <UnreadWriter663>[_w('1', 'walker', 'Léa M.'), _w('2', 'walker', 'Tom B.'), _w('3', 'sitter', 'Paul D.')];
      await open(tester);
      expect(find.text("3 gardiens et promeneurs t'ont écrit"), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('acc663_msg_cta')));
      await lotdSettle(tester);
      expect(find.text('Tes messages non lus'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_sheet_c-1')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_sheet_c-3')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_sheet_all')), findsOneWidget);
    });

    testWidgets('payer + candidats + messages : UNE carte « Payer », les deux autres en lignes compactes', (tester) async {
      bookings = <Map<String, dynamic>>[_bookingJson('b1')];
      apps = <Map<String, dynamic>>[_appJson('c1', 'Inès Petit', minutesAgo: 30), _appJson('c2', 'Tom Bernard', minutesAgo: 5)];
      unread = <UnreadWriter663>[_w('1', 'sitter', 'Paul D.')];
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.byType(TodoCard661), findsOneWidget, reason: 'une seule grosse carte');
      final todo = find.byKey(const ValueKey<String>('home661_main_todo'));
      final String label = tester.widget<Button661>(find.descendant(of: todo, matching: find.byType(Button661))).label;
      expect(label.replaceAll(RegExp(r'[\s  ]+'), ' '), 'Payer 8,00 €');
      expect(find.byKey(const ValueKey<String>('acc663_msg_card')), findsNothing, reason: 'pas une pile de cartes');
      // Dessous, dans l'ordre : candidats puis messages.
      final cand = find.byKey(const ValueKey<String>('acc663_line_c_p2'));
      final msg = find.byKey(const ValueKey<String>('acc663_line_m'));
      expect(cand, findsOneWidget);
      expect(msg, findsOneWidget);
      expect(find.text("2 candidats t'attendent"), findsOneWidget);
      expect(find.text("Paul t'a écrit"), findsOneWidget);
      expect(tester.getRect(todo).bottom, lessThan(tester.getRect(cand).top));
      expect(tester.getRect(cand).top, lessThan(tester.getRect(msg).top));
      expect(tester.getRect(msg).bottom,
          lessThan(tester.getRect(find.byKey(const ValueKey<String>('home662_need_sitting'))).top));
      expect(find.byType(OwnerMainCard661), findsOneWidget);
    });

    testWidgets('une candidature arrive : la carte apparaît SANS se reconnecter (notification, puis minuterie seule)', (tester) async {
      await open(tester);
      expect(find.byType(TodoCard661), findsNothing);
      // 1. Par la notification reçue app ouverte.
      apps = <Map<String, dynamic>>[_appJson('c1', 'Inès Petit')];
      HomeAlerts663.ping('resume');
      await tester.pump(HomeAlerts663.minGap + const Duration(milliseconds: 500));
      await lotdSettle(tester, frames: 6);
      expect(find.text('Un candidat t\'attend : Inès'), findsOneWidget);
      // 2. Push et prise muets (le cas de l'essai du 12/12) : seule la cloche a bougé, vue par la minuterie.
      apps = <Map<String, dynamic>>[_appJson('c1', 'Inès Petit', minutesAgo: 9), _appJson('c2', 'Tom Bernard')];
      bellCount = 1;
      HomeAlerts663.ping('timer');
      await tester.pump(HomeAlerts663.minGap + const Duration(milliseconds: 500));
      await lotdSettle(tester, frames: 8);
      expect(find.text("2 candidats t'attendent"), findsOneWidget);
      expect(tester.takeException(), isNull);
    }, timeout: const Timeout(Duration(seconds: 60)));

    testWidgets('tout est lu : la carte disparaît', (tester) async {
      unread = <UnreadWriter663>[_w('1', 'sitter', 'Paul D.')];
      await open(tester);
      expect(find.byKey(const ValueKey<String>('acc663_msg_card')), findsOneWidget);
      unread = <UnreadWriter663>[];
      HomeAlerts663.markRead('c-1');
      await lotdSettle(tester, frames: 2);
      expect(find.byKey(const ValueKey<String>('acc663_msg_card')), findsNothing);
    });

    for (final String scene in <String>['messages', 'payer_lignes']) {
      testWidgets('capture du vrai accueil propriétaire — $scene (écrite seulement si ACC663_SHOT est donné)', (tester) async {
        if (scene == 'messages') {
          unread = <UnreadWriter663>[_w('1', 'sitter', 'Paul D.', unread: 2)];
        } else {
          bookings = <Map<String, dynamic>>[_bookingJson('b1')];
          apps = <Map<String, dynamic>>[_appJson('c1', 'Inès Petit', minutesAgo: 30), _appJson('c2', 'Tom Bernard', minutesAgo: 5)];
          unread = <UnreadWriter663>[_w('1', 'sitter', 'Paul D.'), _w('2', 'walker', 'Léa M.')];
        }
        for (final double w in <double>[375, 768]) {
          final key = GlobalKey();
          lotdPhone(tester, width: w, height: 1100);
          await tester.pumpWidget(lotdApp(RepaintBoundary(key: key, child: const HomeScreen())));
          await loadOwnerReach655();
          await tester.pump(const Duration(seconds: 7));
          await lotdSettle(tester, frames: 8);
          expect(tester.takeException(), isNull, reason: 'largeur $w');
          await _shot663(tester, find.byKey(key), _shots, 'proprietaire_${scene}_${w.round()}');
        }
      });
    }

    testWidgets('320 px, texte ×1,5 : carte + lignes sans débordement', (tester) async {
      bookings = <Map<String, dynamic>>[_bookingJson('b1')];
      unread = <UnreadWriter663>[_w('1', 'sitter', 'Maximilienne D.'), _w('2', 'walker', 'Jean-Baptiste M.')];
      lotdPhone(tester, width: 320, height: 1400);
      await tester.pumpWidget(lotdApp(Builder(
        builder: (BuildContext c) => MediaQuery(
          data: MediaQuery.of(c).copyWith(textScaler: const TextScaler.linear(1.5)),
          child: const HomeScreen(),
        ),
      )));
      await loadOwnerReach655();
      await tester.pump(const Duration(seconds: 7));
      await lotdSettle(tester, frames: 8);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('acc663_line_m')), findsOneWidget);
    });
  });

  group('D2 — vrai accueil PROMENEUR', () {
    late List<Map<String, dynamic>> posts;
    late List<Map<String, dynamic>> signals;
    late List<UnreadWriter663> unread;
    late List<Map<String, dynamic>> myApps;

    setUp(() async {
      await lotdSetUp(role: 'walker');
      await initializeDateFormatting('fr');
      await _profileAtCenter('walker');
      Perf657.debugReset();
      HomeAlerts663.resetForTest();
      resetApplyMaxKm663ForTests();
      ShortPosts655.reset();
      posts = <Map<String, dynamic>>[];
      signals = <Map<String, dynamic>>[];
      unread = <UnreadWriter663>[];
      myApps = <Map<String, dynamic>>[];
      lotdResponder = (http.Request req) {
        final p = req.url.path;
        if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': myApps};
        if (p.endsWith('/posts/requests')) return <String, dynamic>{'posts': posts, 'applyMaxKm': 250};
        if (p.endsWith('/pawsignals0912/new-requests')) {
          return <String, dynamic>{'hours': 24, 'requests': signals, 'open': true, 'radiusKm': 250};
        }
        if (p.endsWith('/home663/unread')) return _unreadJson(unread);
        return <String, dynamic>{};
      };
    });
    tearDown(() async {
      HomeAlerts663.resetForTest();
      Perf657.debugReset();
      ShortPosts655.reset();
      await Get.deleteAll(force: true);
      Get.reset();
    });

    Future<void> open(WidgetTester tester) async {
      lotdPhone(tester, width: 393, height: 1200);
      await tester.pumpWidget(lotdApp(const SitterHomescreen()));
      await lotdSettle(tester, frames: 8);
      // La liste des demandes a pu être relue après les signaux : on laisse passer l'écart du service.
      await tester.pump(HomeAlerts663.minGap + const Duration(milliseconds: 500));
      await lotdSettle(tester, frames: 6);
    }

    testWidgets('aucune demande : le bloc d\'état d\'avant (« Pas de demande en attente »), rayon par défaut 100 km', (tester) async {
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('acc663_new_alert')), findsNothing);
      expect(find.text('Pas de demande en attente'), findsOneWidget);
      expect(find.textContaining('100 km'), findsWidgets);
      expect(find.textContaining('50 km'), findsNothing);
    });

    testWidgets('une promenade à 72 km dans 30 min : alerte avec créneau, prix, distance et UN bouton → la fiche', (tester) async {
      final start = DateTime.now().add(const Duration(minutes: 30));
      posts = <Map<String, dynamic>>[_postJson('n1', start: start, budget: 10, km: 72)];
      signals = <Map<String, dynamic>>[
        <String, dynamic>{'postId': 'n1', 'alertedAt': _iso(DateTime.now()), 'type': 'new_request_nearby', 'alerted': true},
      ];
      await open(tester);
      expect(tester.takeException(), isNull);
      final alert = find.byKey(const ValueKey<String>('acc663_new_alert'));
      expect(alert, findsOneWidget);
      expect(find.text('Pas de demande en attente'), findsNothing);
      expect(find.text('Nouvelle promenade près de chez toi'), findsOneWidget);
      expect(find.descendant(of: alert, matching: _txtHas('Départ dans')), findsOneWidget);
      // 676 (lot I) — entre 23 h 30 et minuit, « dans 30 min » tombe le lendemain : l'app écrit « Demain », et c'est juste.
      final String jour = jour676i(start) == jour676i(aVenir676i(jours: 0)) ? "Aujourd'hui" : 'Demain';
      expect(find.descendant(of: alert, matching: find.textContaining(jour)), findsOneWidget);
      final String facts = tester
          .widget<Text>(find.descendant(
              of: find.byKey(const ValueKey<String>('acc663_new_facts')), matching: find.byType(Text)))
          .data!
          .replaceAll(RegExp(r'[  ]'), ' ');
      expect(facts, contains('10 €'));
      expect(facts, contains('72 km'));
      expect(find.descendant(of: alert, matching: find.byType(Primary661)), findsOneWidget);
      // La liste « Autour de moi » montre la demande dont il a été prévenu (72 km < 100 km par défaut).
      expect(find.byType(ShortPostCard655), findsOneWidget);
      // Un appui ouvre la fiche où il postule ; au retour l'alerte a laissé la place (demande vue).
      await tester.tap(find.byKey(const ValueKey<String>('acc663_new_cta')));
      await lotdSettle(tester, frames: 6);
      expect(find.byType(NotificationPostViewScreen), findsOneWidget);
      expect(HomeAlerts663.openedPostIds(), contains('n1'));
    });

    testWidgets('trois demandes : la plus proche dans le temps d\'abord, et « + 2 autres demandes »', (tester) async {
      final now = DateTime.now();
      posts = <Map<String, dynamic>>[
        _postJson('tard', start: now.add(const Duration(days: 2)), km: 5),
        _postJson('bientot', start: now.add(const Duration(hours: 2)), km: 40, budget: 15),
        _postJson('demain', start: now.add(const Duration(days: 1)), km: 12),
      ];
      signals = <Map<String, dynamic>>[
        for (final id in <String>['tard', 'bientot', 'demain'])
          <String, dynamic>{'postId': id, 'alertedAt': _iso(now), 'alerted': true},
      ];
      await open(tester);
      expect(tester.takeException(), isNull);
      final String facts = tester
          .widget<Text>(find.descendant(
              of: find.byKey(const ValueKey<String>('acc663_new_facts')), matching: find.byType(Text)))
          .data!
          .replaceAll(RegExp(r'[  ]'), ' ');
      expect(facts, contains('15 €'), reason: 'la demande qui part dans 2 h');
      expect(find.text('+ 2 autres demandes près de chez toi'), findsOneWidget);
    });

    testWidgets('un rayon CHOISI (30 km) n\'est pas écrasé ; l\'alerte montre quand même la demande à 72 km', (tester) async {
      HomeRadiusPrefs.write('walker', 30);
      posts = <Map<String, dynamic>>[_postJson('n1', start: DateTime.now().add(const Duration(hours: 1)), km: 72)];
      signals = <Map<String, dynamic>>[
        <String, dynamic>{'postId': 'n1', 'alertedAt': _iso(DateTime.now()), 'alerted': true},
      ];
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(HomeRadiusPrefs.read('walker'), 30);
      expect(find.textContaining('30 km'), findsWidgets);
      expect(find.byKey(const ValueKey<String>('acc663_new_alert')), findsOneWidget, reason: 'jamais de cul-de-sac');
    });

    for (final String scene in <String>['alerte', 'alerte_message']) {
      testWidgets('capture du vrai accueil promeneur — $scene (écrite seulement si ACC663_SHOT est donné)', (tester) async {
        final now = DateTime.now();
        posts = <Map<String, dynamic>>[
          _postJson('n1', start: now.add(const Duration(minutes: 30)), budget: 10, km: 4.5),
          _postJson('n2', start: now.add(const Duration(days: 1)), budget: 12, km: 38),
        ];
        signals = <Map<String, dynamic>>[
          for (final id in <String>['n1', 'n2']) <String, dynamic>{'postId': id, 'alertedAt': _iso(now), 'alerted': true},
        ];
        if (scene == 'alerte_message') unread = <UnreadWriter663>[_w('9', 'owner', 'Olivier B.', side: 'provider')];
        for (final double w in <double>[375, 768]) {
          final key = GlobalKey();
          lotdPhone(tester, width: w, height: 1100);
          await tester.pumpWidget(lotdApp(RepaintBoundary(key: key, child: const SitterHomescreen())));
          await lotdSettle(tester, frames: 8);
          await tester.pump(HomeAlerts663.minGap + const Duration(milliseconds: 500));
          await lotdSettle(tester, frames: 6);
          expect(tester.takeException(), isNull, reason: 'largeur $w');
          expect(find.byKey(const ValueKey<String>('acc663_new_alert')), findsOneWidget);
          await _shot663(tester, find.byKey(key), _shots, 'promeneur_${scene}_${w.round()}');
        }
      });
    }

    testWidgets('un propriétaire m\'a écrit et rien d\'autre : la carte « Olivier t\'a écrit »', (tester) async {
      unread = <UnreadWriter663>[
        _w('9', 'owner', 'Olivier B.', side: 'provider'),
        _w('1', 'sitter', 'Paul D.'), // fil où je suis propriétaire : pas sur cet accueil
      ];
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('acc663_msg_card')), findsOneWidget);
      expect(find.text("Olivier t'a écrit"), findsOneWidget);
      expect(find.text("Paul t'a écrit"), findsNothing);
    });

    testWidgets('candidature retenue + nouvelle demande : l\'en-tête dit « retenue », la demande passe en ligne compacte → la fiche', (tester) async {
      posts = <Map<String, dynamic>>[_postJson('n1', start: DateTime.now().add(const Duration(hours: 1)), km: 8)];
      signals = <Map<String, dynamic>>[
        <String, dynamic>{'postId': 'n1', 'alertedAt': _iso(DateTime.now()), 'alerted': true},
      ];
      myApps = <Map<String, dynamic>>[
        <String, dynamic>{
          'id': 'app9', 'status': 'accepted', 'postId': 'p9', 'serviceType': 'dog_walking',
          'owner': <String, dynamic>{'id': 'o9', 'name': 'Camille Durand'},
          'bookingId': <String, dynamic>{'id': 'bk9', 'status': 'agreed', 'paymentStatus': 'pending'},
        },
      ];
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.textContaining('Camille a retenu ta candidature'), findsWidgets);
      expect(find.byKey(const ValueKey<String>('acc663_new_alert')), findsNothing);
      final line = find.byKey(const ValueKey<String>('acc663_line_newRequest'));
      expect(line, findsOneWidget);
      expect(find.descendant(of: line, matching: find.text('Nouvelle promenade près de chez toi')), findsOneWidget);
      await Scrollable.ensureVisible(tester.element(line), alignment: 0.5); // jamais sous l'en-tête fixe
      await tester.pump();
      await tester.tap(line);
      await lotdSettle(tester, frames: 6);
      expect(find.byType(NotificationPostViewScreen), findsOneWidget);
    });

    testWidgets('nouvelle demande + message : l\'alerte garde le bouton, le message passe en ligne compacte', (tester) async {
      posts = <Map<String, dynamic>>[_postJson('n1', start: DateTime.now().add(const Duration(hours: 1)), km: 8)];
      signals = <Map<String, dynamic>>[
        <String, dynamic>{'postId': 'n1', 'alertedAt': _iso(DateTime.now()), 'alerted': true},
      ];
      unread = <UnreadWriter663>[_w('9', 'owner', 'Olivier B.', side: 'provider')];
      await open(tester);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('acc663_new_alert')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('acc663_msg_card')), findsNothing);
      expect(find.byKey(const ValueKey<String>('acc663_line_messages')), findsOneWidget);
      expect(find.text("Olivier t'a écrit"), findsOneWidget);
    });
  });
}

/// Le service est-il bien appelé là où l'app reçoit un événement ? (lecture du source : ce test ne prouve
/// pas la réception d'un vrai push, il garde le branchement.)
void branchement663() {
  group('E — points d\'entrée du direct (branchement, lu dans le source)', () {
    String src(String p) => File(p).readAsStringSync();
    test('push reçu app ouverte → HomeAlerts663.ping(\'push\')', () {
      final s = src('lib/services/push_notification_service.dart');
      final int i = s.indexOf('Future<void> _onForegroundMessage(RemoteMessage message) async {');
      expect(i, greaterThan(0));
      final String body = s.substring(i, i + 900);
      expect(body, contains("HomeAlerts663.ping('push');"));
      expect(body.indexOf("HomeAlerts663.ping('push');"), lessThan(body.indexOf('badge_sync')),
          reason: 'avant tout retour anticipé : chaque push compte');
    });
    test('prise temps réel : notification.new, reconnexion, fil lu ailleurs → HomeAlerts663.ping(\'socket\')', () {
      final s = src('lib/controllers/notifications_controller.dart');
      expect("HomeAlerts663.ping('socket')".allMatches(s).length, 3);
      final int i = s.indexOf("s.socket?.on('notification.new', (data) {");
      expect(i, greaterThan(0));
      expect(s.substring(i, i + 500), contains("HomeAlerts663.ping('socket');"));
    });
    test('les deux accueils s\'abonnent et se désabonnent', () {
      for (final p in <String>[
        'lib/views/pet_owner/home/home_screen.dart',
        'lib/views/pet_sitter/home/sitter_homescreen.dart',
      ]) {
        final s = src(p);
        expect(s, contains('HomeAlerts663.attach('), reason: p);
        expect(s, contains('HomeAlerts663.detach();'), reason: p);
      }
    });
  });
}

/// Capture (même procédé que `raffine661Shot`, dossier ACC663_SHOT).
Future<void> _shot663(WidgetTester tester, Finder boundary, String dir, String name) async {
  if (dir.isEmpty) return;
  final RenderRepaintBoundary b = tester.renderObject(boundary) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await tester.pump();
  try {
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(dir).createSync(recursive: true);
      File('$dir/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await tester.pump();
  }
}
