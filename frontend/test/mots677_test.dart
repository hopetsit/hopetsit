// 677 — LES MOTS : « Garde » et son lieu selon QUI LIT, « Postuler » partout, l'animal sans nom.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/mots677_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/views/booking/handover/handover_kit667.dart';
import 'package:hopetsit/views/booking/widgets/hub_change667.dart' show rdvPlaceOf667;
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:flutter/widgets.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];

/// Espaces insécables et joints invisibles (D8) lus comme des espaces ordinaires.
String _plain(String s) => s.replaceAll('\u00A0', ' ').replaceAll('\u202F', ' ').replaceAll('\u2060', '');

void _lang(String l) {
  Get.clearTranslations();
  Get.addTranslations(AppTranslations().keys);
  Get.locale = Locale(l);
}

String _v(String l, String k) => mots677I18n[l]![k]!;

void main() {
  const List<String?> places = <String?>['at_sitter', 'at_owner', 'both', 'sitters_home', 'owners_home', 'pickup', 'bizarre', '', null];

  for (final String l in _langs) {
    test('$l : les deux rôles × chaque lieu × choisi ou non', () {
      _lang(l);
      final String care = _v(l, 'svc677_care');
      for (final String type in <String>['pet_sitting', 'house_sitting', 'day_care']) {
        final String name = type == 'day_care' ? v565For(l)['service_day_care']! : care;
        for (final bool owner in <bool>[true, false]) {
          for (final bool chosen in <bool>[true, false]) {
            for (final String? p in places) {
              final String got = _plain(careLabel677(serviceType: type, location: p, chosen: chosen, viewerIsOwner: owner));
              final String want = switch (p) {
                'at_sitter' || 'sitters_home' => '$name · ${_v(l, owner ? 'svc677_at_sitter' : 'svc677_at_yours')}',
                'at_owner' || 'owners_home' when chosen => '$name · ${_v(l, owner ? 'svc677_at_mine' : 'svc677_at_owner')}',
                _ => name,
              };
              expect(got, want, reason: '$l $type $p choisi=$chosen propriétaire=$owner');
              // Jamais « chez moi » chez un prestataire (en japonais, 自宅 est le même mot pour les deux : D1).
              if (!owner && l != 'ja') expect(got, isNot(contains(_v(l, 'svc677_at_mine'))), reason: got);
              expect(got, isNot(contains('677')));
            }
          }
        }
      }
    });

    test('$l : promenade et visite gardent leur nom, sans lieu', () {
      _lang(l);
      for (final String type in <String>['dog_walking', 'home_visit']) {
        for (final bool owner in <bool>[true, false]) {
          expect(careLabel677(serviceType: type, location: 'at_owner', chosen: true, viewerIsOwner: owner), careName677(type));
        }
      }
    });

    test('$l : clés présentes, non vides, chargées par l\'app, jamais brutes', () {
      _lang(l);
      expect(mots677I18n[l]!.keys.toSet().containsAll(mots677I18n['fr']!.keys), isTrue);
      mots677I18n[l]!.forEach((String k, String v) {
        expect(v.trim(), isNotEmpty, reason: '$l $k');
        expect(k.tr, v, reason: '$l $k : recouverte par un autre paquet');
      });
      for (final String k in <String>['service_pet_sitting', 'service_house_sitting', 'bh0812_step_sit', 'c676_care0', 'pawmap_request_care', 'invoice_pdf_service_sitting']) {
        expect(k.tr, _v(l, 'svc677_care'), reason: k);
      }
    });

    test('$l : « Postuler »', () {
      _lang(l);
      for (final String k in <String>['c0812_gate_apply', 'ux651_hero_found_sub', 'fixes575_own_post', 'pawmap589_requests_help']) {
        expect(k.tr, isNot(k));
        expect(k.tr.contains('{name}'), k == 'c0812_gate_apply', reason: '$l $k');
      }
      expect('apply661_apply'.tr, isNot('apply661_apply'));
    });
  }

  test('le lieu ne se coupe pas : aucune espace ordinaire dedans', () {
    for (final String l in _langs) {
      _lang(l);
      for (final bool owner in <bool>[true, false]) {
        for (final String p in <String>['at_sitter', 'at_owner']) {
          expect(carePlace677(serviceType: 'pet_sitting', location: p, chosen: true, viewerIsOwner: owner), isNot(contains(' ')));
        }
      }
    }
  });

  testWidgets('place trop étroite pour le lieu : coupé entre deux mots, jamais au milieu d\'un mot', (t) async {
    _lang('it');
    final String label = careLabel677(serviceType: 'pet_sitting', location: 'at_owner', chosen: true, viewerIsOwner: false);
    for (final (double w, bool tight) in <(double, bool)>[(600, false), (120, true)]) {
      await t.pumpWidget(Directionality(textDirection: TextDirection.ltr, child: Align(alignment: Alignment.topLeft, child: SizedBox(width: w, child: CareText677(label, style: const TextStyle(fontSize: 10))))));
      final String shown = t.widget<Text>(find.byType(Text)).data!;
      expect(shown == loosePlace677(label), tight, reason: '$w');
      expect(_plain(shown), 'Custodia · a casa del proprietario');
    }
  });

  test('ligne « Lieu » : selon qui lit, majuscule, rien sans choix', () {
    _lang('fr');
    String line(String type, String p, bool chosen, bool owner, {String? meet, bool hidden = false}) =>
        _plain(carePlaceLine677(serviceType: type, location: p, chosen: chosen, viewerIsOwner: owner, meetingPoint: meet, meetingHidden: hidden));
    expect(line('pet_sitting', 'at_owner', true, true), 'Chez moi');
    expect(line('pet_sitting', 'at_owner', true, false), 'Chez le propriétaire');
    expect(line('pet_sitting', 'at_sitter', false, true), 'Chez le gardien');
    expect(line('pet_sitting', 'at_sitter', false, false), 'Chez toi');
    expect(line('pet_sitting', 'at_owner', false, true), '');
    expect(line('pet_sitting', 'at_owner', false, false), '');
    // Une visite est toujours chez le propriétaire.
    expect(line('home_visit', 'at_owner', false, true), 'Chez moi');
    expect(line('home_visit', 'at_owner', false, false), 'Chez le propriétaire');
    expect(line('dog_walking', 'pickup', false, false), '');
    expect(line('dog_walking', 'pickup', true, false), isNotEmpty);
    expect(line('dog_walking', 'meeting_point', false, false, meet: 'Parc Monceau'), contains('Parc Monceau'));
    expect(line('dog_walking', '', false, false, hidden: true), 'mp655_after_booking'.tr);
  });

  test('champ neuf absent du serveur = pas choisi', () {
    final Map<String, dynamic> j = <String, dynamic>{'id': 'x', 'serviceTypes': <String>['pet_sitting'], 'serviceType': 'pet_sitting', 'serviceLocation': 'at_owner'};
    expect(NearbyRequestPost.fromJson(j).placeChosen667, isFalse);
    expect(OwnerActiveRequest.fromJson(j).placeChosen667, isFalse);
    expect(MyApplication651.fromJson(j).placeChosen667, isFalse);
    final Map<String, dynamic> yes = <String, dynamic>{...j, 'placeChosen667': true};
    expect(NearbyRequestPost.fromJson(yes).placeChosen667, isTrue);
    expect(OwnerActiveRequest.fromJson(yes).placeChosen667, isTrue);
    expect(MyApplication651.fromJson(yes).serviceLocation, 'at_owner');
  });

  test('réservation : le lieu du serveur ; « owners_home » posé d\'office n\'est pas un lieu', () {
    _lang('fr');
    BookingModel b(Map<String, dynamic> m) => BookingModel.fromJson(<String, dynamic>{'id': 'b', 'serviceType': 'pet_sitting', 'status': 'paid', ...m});
    String say(Map<String, dynamic> m, bool owner) => _plain(careLabelOfBooking677(b(m), viewerIsOwner: owner));
    expect(say(const {'serviceLocation': 'at_owner'}, true), 'Garde · chez moi');
    expect(say(const {'serviceLocation': 'at_owner'}, false), 'Garde · chez le propriétaire');
    expect(say(const {'serviceLocation': 'at_sitter'}, true), 'Garde · chez le gardien');
    expect(say(const {'serviceLocation': 'at_sitter'}, false), 'Garde · chez toi');
    expect(say(const {'serviceLocation': null, 'houseSittingVenue': 'owners_home'}, false), 'Garde');
    expect(say(const {'houseSittingVenue': 'sitters_home'}, false), 'Garde · chez toi');
    expect(rdvPlaceOf667(b(const {'houseSittingVenue': 'owners_home'})), '');
  });

  test('conversation : prénom connu, sinon le lieu selon qui lit ; la garde en journée garde son nom', () {
    _lang('fr');
    ChatContext0812 c(String side, String loc, bool chosen, {String type = 'pet_sitting'}) =>
        ChatContext0812(state: 'request_open', viewerSide: side, serviceType: type, serviceLocation: loc, placeChosen: chosen);
    String t(ChatContext0812 x, String name) => _plain(chatServiceTitle671(x, name));
    expect(t(c('owner', 'at_owner', true), 'Léa'), 'Garde · chez moi');
    expect(t(c('provider', 'at_sitter', true), 'Julie'), 'Garde · chez toi');
    expect(t(c('provider', 'at_owner', true), 'Julie'), 'Garde chez Julie');
    expect(t(c('provider', 'at_owner', true), ''), 'Garde · chez le propriétaire');
    expect(t(c('owner', 'at_sitter', false), ''), 'Garde · chez le gardien');
    expect(t(c('provider', 'at_owner', false), 'Julie'), 'Garde');
    expect(t(c('owner', 'at_sitter', true, type: 'day_care'), 'Léa'), 'Garde en journée · chez le gardien');
  });

  test('l\'animal sans nom : les mots de la grammaire sont ceux des traductions', () {
    for (final String l in _langs) {
      _lang(l);
      final String prov = anyPet677(isOwner: false), own = anyPet677(isOwner: true);
      expect(hoPet667(null, isOwner: false), prov);
      expect(hoPet667(null, isOwner: true), own);
      if (l == 'ko' || l == 'ja') {
        expect(prov, own);
        continue;
      }
      expect(prov, isNot(own));
      // Reconnu : la majuscule en tête de phrase le prouve.
      for (final String v in <String>[prov, own]) {
        expect('{pet} x'.nom667('{pet}', v), '${v[0].toUpperCase()}${v.substring(1)} x', reason: l);
      }
    }
  });

  test('contractions et majuscule', () {
    String n(String l, String text, String v) => text.nom667('{pet}', v, lang: l);
    expect(n('de', 'Foto von {pet}', 'das Tier'), 'Foto vom Tier');
    expect(n('de', 'Foto von {pet}', 'dein Tier'), 'Foto von deinem Tier');
    expect(n('de', 'Spaziergang mit {pet}', 'das Tier'), 'Spaziergang mit dem Tier');
    expect(n('de', 'Spaziergang mit {pet}', 'dein Tier'), 'Spaziergang mit deinem Tier');
    expect(n('de', 'Zeit für {pet}', 'das Tier'), 'Zeit für das Tier');
    expect(n('it', 'Foto di {pet}', "l'animale"), "Foto dell'animale");
    expect(n('it', 'Foto di {pet}', 'il tuo animale'), 'Foto del tuo animale');
    expect(n('it', 'Penso a {pet}', "l'animale"), "Penso all'animale");
    expect(n('pt', 'Foto de {pet}', 'o animal'), 'Foto do animal');
    expect(n('pt', 'Foto de {pet}', 'o teu animal'), 'Foto do teu animal');
    expect(n('pt', 'Passeio com {pet}', 'o animal'), 'Passeio com o animal');
    expect(n('fr', 'Photo de {pet}', "l'animal"), "Photo de l'animal");
    expect(n('fr', '{pet} est avec toi', "l'animal"), "L'animal est avec toi");
    expect(n('fr', 'Terminé. {pet} est rentré', "l'animal"), "Terminé. L'animal est rentré");
    expect(n('es', '¿{pet} está contigo?', 'la mascota'), '¿La mascota está contigo?');
    // Un vrai nom n'est jamais touché.
    expect(n('de', 'Foto von {pet}', 'Rex'), 'Foto von Rex');
    expect(n('it', 'Foto di {pet}', 'Il Duca'), 'Foto di Il Duca');
    expect(n('fr', '{pet} est avec toi', 'rex'), 'rex est avec toi');
  });

  test('toutes les phrases de l\'app avec {pet} : aucune préposition mal collée', () {
    final Map<String, RegExp> bad = <String, RegExp>{
      'de': RegExp(r'\b(von|mit|bei|zu|nach|aus) (das|dein) Tier'),
      'it': RegExp(r"\b(di|a|da|su) (l'animale|il tuo animale)"),
      'pt': RegExp(r'\b(de|a|em|por) (o animal|o teu animal)'),
    };
    bad.forEach((String l, RegExp r) {
      _lang(l);
      v565For(l).forEach((String k, String v) {
        if (!v.contains('{pet}')) return;
        for (final bool owner in <bool>[true, false]) {
          final String s = v.nom667('{pet}', anyPet677(isOwner: owner));
          expect(r.hasMatch(s), isFalse, reason: '$l $k : $s');
        }
      });
    });
  });

  test('les anciennes clés ne sont plus écrites à l\'écran', () {
    final List<String> dead = <String>[
      'post569_offer_service', 'pawmap_request_propose', 'pawmap_primary_propose', 'pawmap586b_propose', 'home628_offer_services',
      'c671_home_you', 'choose_service_card_subtitle_at_owners_home', 'house_sitting_venue_owners_home', 'house_sitting_venue_owner_home',
    ];
    for (final FileSystemEntity f in Directory('lib').listSync(recursive: true)) {
      if (f is! File || !f.path.endsWith('.dart') || f.path.contains('localization')) continue;
      final String s = f.readAsStringSync();
      for (final String k in dead) {
        expect(s.contains("'$k'"), isFalse, reason: '${f.path} : $k');
      }
    }
  });

  test('« mots677 » : aucun nom de rôle, ni les clés réservées à ZOE', () {
    for (final String k in mots677I18n['fr']!.keys) {
      expect(k.startsWith('svc587_') || k.startsWith('role_') || k.startsWith('auth_role'), isFalse, reason: k);
    }
  });
}
