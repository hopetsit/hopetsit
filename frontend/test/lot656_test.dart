// 656 — fonctions pures du lot : heure en phrase, date du vermifuge, champs
// refusés de la fiche animal, durée, libellés uniques, noms d'animaux,
// conditions de la feuille « prestataire d'une réservation payée ».
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/controllers/enriched_pet_form_state.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/lot656_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/duration_label656.dart';
import 'package:hopetsit/utils/pet_names656.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/unique_labels656.dart';
import 'package:hopetsit/views/pet_owner/booking/provider_sheet656.dart';
import 'package:hopetsit/views/shared/widgets/status_bar_light656.dart';

BookingModel _booking(Map<String, dynamic> extra) => BookingModel.fromJson(
      <String, dynamic>{
        'id': 'b1',
        'status': 'agreed',
        'paymentStatus': 'paid',
        'serviceType': 'pet_sitting',
        'sitter': <String, dynamic>{'id': 's1', 'name': 'Camille Durand'},
        ...extra,
      },
    );

void main() {
  group('heure en phrase (point 8)', () {
    test('heure seule par langue', () {
      expect(TimePhrase656.clock(8, 0, 'fr'), '8 h');
      expect(TimePhrase656.clock(8, 30, 'fr'), '8 h 30');
      expect(TimePhrase656.clock(8, 5, 'fr'), '8 h 05');
      expect(TimePhrase656.clock(8, 0, 'en'), '8:00 AM');
      expect(TimePhrase656.clock(0, 0, 'en'), '12:00 AM');
      expect(TimePhrase656.clock(12, 15, 'en'), '12:15 PM');
      expect(TimePhrase656.clock(20, 0, 'en'), '8:00 PM');
      expect(TimePhrase656.clock(8, 0, 'de'), '8:00 Uhr');
      expect(TimePhrase656.clock(8, 0, 'es'), '8:00');
      expect(TimePhrase656.clock(8, 0, 'ko'), '오전 8시');
      expect(TimePhrase656.clock(20, 30, 'ko'), '오후 8시 30분');
      expect(TimePhrase656.clock(8, 0, 'ja'), '8時');
      expect(TimePhrase656.clock(20, 30, 'ja'), '20時30分');
      expect(TimePhrase656.clock(25, 0, 'fr'), '');
    });
    test('phrase « à … » par langue', () {
      expect(TimePhrase656.at(8, 0, 'fr'), 'à 8 h');
      expect(TimePhrase656.at(8, 30, 'fr'), 'à 8 h 30');
      expect(TimePhrase656.at(8, 0, 'en'), 'at 8:00 AM');
      expect(TimePhrase656.at(8, 0, 'es'), 'a las 8:00');
      expect(TimePhrase656.at(1, 0, 'es'), 'a la 1:00');
      expect(TimePhrase656.at(13, 0, 'es'), 'a las 13:00');
      expect(TimePhrase656.at(8, 0, 'de'), 'um 8:00 Uhr');
      expect(TimePhrase656.at(8, 0, 'it'), 'alle 8:00');
      expect(TimePhrase656.at(1, 0, 'it'), "all'1:00");
      expect(TimePhrase656.at(8, 0, 'pt'), 'às 8:00');
      expect(TimePhrase656.at(1, 0, 'pt'), 'à 1:00');
      expect(TimePhrase656.at(8, 0, 'pl'), 'o 8:00');
      expect(TimePhrase656.at(8, 0, 'ko'), '오전 8시');
      expect(TimePhrase656.at(8, 0, 'ja'), '8時');
      expect(TimePhrase656.at(8, 0, 'xx'), 'at 8:00 AM'); // langue inconnue
    });
    test('plage le même jour', () {
      expect(TimePhrase656.range(14, 0, 15, 0, 'fr'), 'de 14 h à 15 h');
      expect(TimePhrase656.range(14, 0, 15, 30, 'en'),
          'from 2:00 PM to 3:30 PM');
      expect(TimePhrase656.range(14, 0, 15, 0, 'es'), 'de 14:00 a 15:00');
      expect(TimePhrase656.range(14, 0, 15, 0, 'de'), 'von 14:00 bis 15:00 Uhr');
      expect(TimePhrase656.range(14, 0, 15, 0, 'it'), 'dalle 14:00 alle 15:00');
      expect(TimePhrase656.range(14, 0, 15, 0, 'pt'), 'das 14:00 às 15:00');
      expect(TimePhrase656.range(14, 0, 15, 0, 'pl'), 'od 14:00 do 15:00');
      expect(TimePhrase656.range(14, 0, 15, 0, 'ja'), '14時〜15時');
    });
    test('lecture d\'une heure', () {
      expect(TimePhrase656.parse('08:00'), (h: 8, m: 0));
      expect(TimePhrase656.parse('8:30 PM'), (h: 20, m: 30));
      expect(TimePhrase656.parse('12:00 am'), (h: 0, m: 0));
      expect(TimePhrase656.parse('morning'), isNull);
      expect(TimePhrase656.parse('8 h'), isNull); // déjà mis en forme
      expect(TimePhrase656.parse(''), isNull);
    });
    test('heure d\'une demande', () {
      final DateTime d = DateTime(2026, 12, 28, 14);
      expect(PostDateLabel.timePhrase656(d, null, 'fr'), 'à 14 h');
      expect(
          PostDateLabel.timePhrase656(d, DateTime(2026, 12, 28, 15, 30), 'fr'),
          'de 14 h à 15 h 30');
      // autre jour : seule l'heure de début
      expect(PostDateLabel.timePhrase656(d, DateTime(2026, 12, 29, 10), 'fr'),
          'à 14 h');
      // minuit = pas d'heure
      expect(PostDateLabel.timePhrase656(DateTime(2026, 12, 28), null, 'fr'), '');
    });
  });

  group('dernier vermifuge (point 1)', () {
    test('valeur enregistrée → AAAA-MM-JJ', () {
      expect(EnrichedPetFormState.dewormingIsoFrom('2026-10-15T00:00:00.000Z'),
          '2026-10-15');
      expect(EnrichedPetFormState.dewormingIsoFrom('2026-10-15'), '2026-10-15');
      expect(EnrichedPetFormState.dewormingIsoFrom('15/10/2026'), '2026-10-15');
      expect(EnrichedPetFormState.dewormingIsoFrom('31/02/2026'), '');
      expect(EnrichedPetFormState.dewormingIsoFrom('bientôt'), '');
      expect(EnrichedPetFormState.dewormingIsoFrom(null), '');
    });
    test('envoi ISO, effacement = null, rechargement', () {
      final EnrichedPetFormState s = EnrichedPetFormState();
      expect((s.toPayload()['deworming'] as Map)['lastDate'], isNull);
      s.setDewormingLastDate(DateTime(2026, 3, 7));
      expect((s.toPayload()['deworming'] as Map)['lastDate'], '2026-03-07');
      expect(s.dewormingLastDay, DateTime(2026, 3, 7));
      expect(s.dewormingLastDateController.text, isNotEmpty);
      s.setDewormingLastDate(null);
      expect((s.toPayload()['deworming'] as Map).containsKey('lastDate'), isTrue);
      expect((s.toPayload()['deworming'] as Map)['lastDate'], isNull);
      expect(s.dewormingLastDateController.text, '');
      s.dispose();
    });
  });

  group('refus du serveur (points 2 et 3)', () {
    test('champs nommés par le serveur → libellés de l\'écran', () {
      final ApiException e = ApiException('Some pet details are invalid.',
          statusCode: 400,
          details: <String, dynamic>{
            'error': 'Some pet details are invalid.',
            'fields': <String>['age', 'deworming.lastDate', 'age', 'inconnu'],
          });
      expect(petErrorFieldLabelKeys(e),
          <String>['edit_pet_age_years', 'pet_deworming_last_date']);
      final ApiException req = ApiException('x', statusCode: 400, details: <String, dynamic>{
        'errors': <String, dynamic>{'petName': 'Pet name is required.'},
      });
      expect(petErrorFieldLabelKeys(req), <String>['edit_pet_name_label']);
      expect(petErrorFieldLabelKeys(ApiException('x', statusCode: 500)), isEmpty);
    });
    test('identifiants refusés ≠ panne ≠ compte suspendu', () {
      expect(
          isBadCredentials656(ApiException('Invalid email or password.',
              statusCode: 401,
              details: <String, dynamic>{'error': 'Invalid email or password.'})),
          isTrue);
      expect(
          isBadCredentials656(ApiException('Account suspended.',
              statusCode: 401,
              details: <String, dynamic>{'status': 'suspended'})),
          isFalse);
      expect(isBadCredentials656(ApiException('x', statusCode: 500)), isFalse);
      expect(isBadCredentials656(NetworkUnreachableException('x')), isFalse);
    });
  });

  test('durée : une seule écriture (point 6)', () {
    expect(minutesLabel656(30), '30 min');
    expect(minutesLabel656(60), '1 h');
    expect(minutesLabel656('60'), '1 h');
    expect(minutesLabel656(90), '1 h 30');
    expect(minutesLabel656(120), '2 h');
    expect(minutesLabel656(0), '');
    expect(minutesLabel656(null), '');
  });

  test('libellés uniques (point 12)', () {
    expect(
        uniqueLabels656(<String>['Garde à domicile', 'Garde à domicile ', 'Promenade', '']),
        <String>['Garde à domicile', 'Promenade']);
  });

  test('noms d\'animaux sans traductions chargées : texte inchangé', () {
    expect(petNamesDisplay656('Mia & Lou'), 'Mia & Lou');
    expect(petNamesDisplay656('Rex'), 'Rex');
  });

  group('feuille du prestataire (point 16)', () {
    test('payée seulement, ni annulée ni remboursée', () {
      expect(bookingProviderSheetAvailable656(_booking(const <String, dynamic>{})), isTrue);
      expect(bookingProviderSheetAvailable656(_booking(const <String, dynamic>{'paymentStatus': 'pending'})), isFalse);
      expect(bookingProviderSheetAvailable656(_booking(const <String, dynamic>{'status': 'cancelled'})), isFalse);
      expect(bookingProviderSheetAvailable656(_booking(const <String, dynamic>{'status': 'refunded'})), isFalse);
    });
    test('noter : service confirmé ou réservation terminée', () {
      expect(bookingCanRate656(_booking(const <String, dynamic>{})), isFalse);
      expect(bookingCanRate656(_booking(const <String, dynamic>{'status': 'completed'})), isTrue);
      expect(bookingCanRate656(_booking(const <String, dynamic>{'confirmationStatus': 'confirmed'})), isTrue);
    });
    test('rôle du prestataire', () {
      expect(bookingProviderRole656(_booking(const <String, dynamic>{})), 'sitter');
      // Le serveur range un promeneur sous la clé `walker`.
      final BookingModel w = BookingModel.fromJson(<String, dynamic>{
        'id': 'b2',
        'status': 'agreed',
        'paymentStatus': 'paid',
        'serviceType': 'dog_walking',
        'walker': <String, dynamic>{'id': 'w1', 'name': 'Léo Martin'},
      });
      expect(bookingProviderRole656(w), 'walker');
      expect(bookingProviderSheetAvailable656(w), isTrue);
    });
  });

  test('barre d\'état : icônes sombres sur fond clair (point 10)', () {
    final SystemUiOverlayStyle light = StatusBarLight656.styleFor(dark: false);
    expect(light.statusBarIconBrightness, Brightness.dark);
    expect(light.statusBarBrightness, Brightness.light);
    final SystemUiOverlayStyle dark = StatusBarLight656.styleFor(dark: true);
    expect(dark.statusBarIconBrightness, Brightness.light);
  });

  test('paquet 656 : mêmes clés dans les 9 langues, rien de vide', () {
    const List<String> langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
    expect(lot656I18n.keys.toSet(), langs.toSet());
    final Set<String> ref = lot656I18n['fr']!.keys.toSet();
    for (final String l in langs) {
      expect(lot656I18n[l]!.keys.toSet(), ref, reason: l);
      for (final MapEntry<String, String> e in lot656I18n[l]!.entries) {
        expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
      }
    }
  });
}
