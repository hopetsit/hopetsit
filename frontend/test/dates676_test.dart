// 676 (BOB, 01/01/2027 — Daniel : « Oui, ajoute-le ») — plage de dates dont les
// deux jours sont dans la MÊME année, qui n'est pas l'année en cours : l'année
// est écrite UNE fois (« 25 → 28 déc. 2026 ») au lieu de deux (« 25 déc. 2026
// → 28 déc. 2026 »).
//
// Vu le 1er janvier 2027 : la forme longue poussait le bouton de la carte
// d'accueil sous l'écran d'un petit téléphone et coupait l'en-tête de
// conversation en coréen.
//
// Ces contrôles ne dépendent PAS de la date du jour : « maintenant » est
// toujours passé à la fonction.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/utils/ux651.dart' hide dateRange651;
import 'plain_dates677.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

/// Le 1er janvier 2027 à midi : le jour où le défaut a été vu.
final DateTime _jan2027 = DateTime(2027, 1, 1, 12);

/// Le 28 décembre 2026 : juste avant le changement d'année.
final DateTime _dec2026 = DateTime(2026, 12, 28, 12);

void _lang(String l) => Get.locale = Locale(l);

/// La forme LONGUE d'avant le 676, reconstruite pour comparer.
String _longForm(String l, DateTime s, DateTime e) =>
    '${DateFormat.yMMMd(l).format(s)} → ${DateFormat.yMMMd(l).format(e)}';

int _count(String text, String part) => part.allMatches(text).length;

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  group('allemand : le premier jour porte son point, les autres langues ne changent pas', () {
    test('année en cours, même mois : « 25. → 28. Dez. »', () {
      _lang('de');
      expect(
        dateRange651(serviceDay: '2026-12-25', endDay: '2026-12-28', now: _dec2026),
        '25. → 28. Dez.',
      );
    });

    test('français, espagnol, italien, portugais, polonais : aucun point ajouté', () {
      for (final l in <String>['fr', 'es', 'it', 'pt', 'pl']) {
        _lang(l);
        final String out = dateRange651(
            serviceDay: '2026-12-25', endDay: '2026-12-28', now: _dec2026);
        expect(out.startsWith('25 → 28'), isTrue, reason: '$l : « $out »');
      }
    });
  });

  group('même autre année : l\'année une seule fois', () {
    test('français, anglais, allemand, coréen, japonais : le texte exact', () {
      // Allemand (relevé de ZOE, lot I2) : le jour porte un point, au début
      // comme à la fin : « 25. → 28. Dez. », jamais « 25 → 28. Dez. ».
      const want = <String, String>{
        'fr': '25 → 28 déc. 2026',
        'en': 'Dec 25 → 28, 2026',
        'de': '25. → 28. Dez. 2026',
        'ko': '2026년 12월 25일 → 28일',
        'ja': '2026年12月25日 → 28日',
      };
      want.forEach((l, text) {
        _lang(l);
        expect(
          dateRange651(
            serviceDay: '2026-12-25',
            endDay: '2026-12-28',
            now: _jan2027,
          ),
          text,
          reason: l,
        );
      });
    });

    test('9 langues, même mois : une flèche, les deux jours, 2026 une fois, '
        'plus court qu\'avant', () {
      final s = DateTime(2026, 12, 25);
      final e = DateTime(2026, 12, 28);
      for (final l in _langs) {
        _lang(l);
        final got = dateRange651(
          serviceDay: '2026-12-25',
          endDay: '2026-12-28',
          now: _jan2027,
        );
        expect(_count(got, '→'), 1, reason: '$l : $got');
        expect(_count(got, '2026'), 1, reason: '$l : $got');
        expect(got, contains('25'), reason: '$l : $got');
        expect(got, contains('28'), reason: '$l : $got');
        expect(got, isNot(contains('2026-')), reason: '$l : $got');
        expect(
          got.length,
          lessThan(_longForm(l, s, e).length),
          reason: '$l : « $got » doit être plus court que '
              '« ${_longForm(l, s, e)} »',
        );
        // Le jour de fin garde sa forme complète, avec le mois : on ne perd
        // aucune information.
        expect(
          got,
          anyOf(
            endsWith(DateFormat.yMMMd(l).format(e)),
            startsWith(DateFormat.yMMMd(l).format(s)),
            contains(DateFormat.MMMd(l).format(s)),
          ),
          reason: '$l : $got',
        );
      }
    });

    test('mois différents : le mois des deux jours, 2026 une fois', () {
      _lang('fr');
      expect(
        dateRange651(
          serviceDay: '2026-11-28',
          endDay: '2026-12-02',
          now: _jan2027,
        ),
        '28 nov. → 2 déc. 2026',
      );
      _lang('en');
      expect(
        dateRange651(
          serviceDay: '2026-11-28',
          endDay: '2026-12-02',
          now: _jan2027,
        ),
        'Nov 28 → Dec 2, 2026',
      );
      _lang('ko');
      expect(
        dateRange651(
          serviceDay: '2026-11-28',
          endDay: '2026-12-02',
          now: _jan2027,
        ),
        '2026년 11월 28일 → 12월 2일',
      );
      _lang('ja');
      expect(
        dateRange651(
          serviceDay: '2026-11-28',
          endDay: '2026-12-02',
          now: _jan2027,
        ),
        '2026年11月28日 → 12月2日',
      );
      for (final l in _langs) {
        _lang(l);
        final got = dateRange651(
          serviceDay: '2026-11-28',
          endDay: '2026-12-02',
          now: _jan2027,
        );
        expect(_count(got, '2026'), 1, reason: '$l : $got');
        expect(_count(got, '→'), 1, reason: '$l : $got');
        expect(
          got.length,
          lessThan(
            _longForm(l, DateTime(2026, 11, 28), DateTime(2026, 12, 2)).length,
          ),
          reason: '$l : $got',
        );
      }
    });

    test('9 langues : la forme d\'une autre année = la forme de l\'année en '
        'cours, avec l\'année en plus, une fois', () {
      // La même plage lue PENDANT son année (décembre 2026) puis APRÈS
      // (janvier 2027) : le second texte contient le premier, et seulement
      // l'année en plus. Même mois, puis mois différents.
      const ranges = <List<String>>[
        <String>['2026-12-25', '2026-12-28'],
        <String>['2026-11-28', '2026-12-02'],
        <String>['2026-03-01', '2026-03-09'],
      ];
      for (final l in _langs) {
        _lang(l);
        for (final r in ranges) {
          final during = dateRange651(
            serviceDay: r[0],
            endDay: r[1],
            now: DateTime(2026, 6, 15),
          );
          final after = dateRange651(
            serviceDay: r[0],
            endDay: r[1],
            now: _jan2027,
          );
          expect(during, isNot(contains('2026')), reason: '$l $r : $during');
          expect(after, contains(during), reason: '$l $r : « $after »');
          expect(_count(after, '2026'), 1, reason: '$l $r : « $after »');
          expect(_count(after, '→'), 1, reason: '$l $r : « $after »');
        }
      }
    });

    test('l\'année SUIVANTE aussi (vu fin décembre, garde en janvier)', () {
      _lang('fr');
      expect(
        dateRange651(
          serviceDay: '2027-01-02',
          endDay: '2027-01-05',
          now: _dec2026,
        ),
        '2 → 5 janv. 2027',
      );
      _lang('en');
      expect(
        dateRange651(
          serviceDay: '2027-01-02',
          endDay: '2027-01-05',
          now: _dec2026,
        ),
        'Jan 2 → 5, 2027',
      );
    });

    test('les champs d\'une vraie demande (dates avec heure) donnent le même '
        'texte', () {
      _lang('fr');
      expect(
        dateRange651(
          startDate: '2026-12-25T00:00:00.000Z',
          serviceDay: '2026-12-25',
          endDate: '2026-12-28T00:00:00.000Z',
          endDay: '2026-12-28',
          now: _jan2027,
        ),
        '25 → 28 déc. 2026',
      );
    });
  });

  group('ce qui ne change PAS', () {
    test('année en cours : toujours sans année', () {
      _lang('fr');
      expect(
        dateRange651(
          serviceDay: '2027-01-09',
          endDay: '2027-01-12',
          now: _jan2027,
        ),
        '9 → 12 janv.',
      );
      _lang('en');
      expect(
        dateRange651(
          serviceDay: '2027-01-09',
          endDay: '2027-01-12',
          now: _jan2027,
        ),
        'Jan 9 → 12',
      );
      _lang('ko');
      expect(
        dateRange651(
          serviceDay: '2027-01-09',
          endDay: '2027-01-12',
          now: _jan2027,
        ),
        '1월 9일 → 12일',
      );
    });

    test('garde à cheval sur DEUX années : les deux années restent écrites, '
        'vue avant comme après le 1er janvier', () {
      for (final now in <DateTime>[_dec2026, _jan2027]) {
        for (final l in _langs) {
          _lang(l);
          final got = dateRange651(
            serviceDay: '2026-12-30',
            endDay: '2027-01-02',
            now: now,
          );
          expect(got, contains('2026'), reason: '$l $now : $got');
          expect(got, contains('2027'), reason: '$l $now : $got');
          expect(_count(got, '→'), 1, reason: '$l $now : $got');
          expect(
            got,
            _longForm(l, DateTime(2026, 12, 30), DateTime(2027, 1, 2)),
            reason: '$l $now',
          );
        }
      }
    });

    test('un seul jour d\'une autre année : comme avant, avec son année', () {
      for (final l in _langs) {
        _lang(l);
        final one = dateRange651(serviceDay: '2026-12-17', now: _jan2027);
        expect(
          one,
          DateFormat.yMMMd(l).format(DateTime(2026, 12, 17)),
          reason: l,
        );
        // Début et fin le même jour : un seul jour, jamais de flèche.
        final same = dateRange651(
          serviceDay: '2026-12-17',
          endDay: '2026-12-17',
          now: _jan2027,
        );
        expect(same, one, reason: l);
        expect(same, isNot(contains('→')), reason: l);
      }
    });

    test('rien à lire : texte vide ; fin seule : le jour de fin', () {
      _lang('fr');
      expect(dateRange651(now: _jan2027), '');
      expect(
        dateRange651(endDay: '2026-12-28', now: _jan2027),
        DateFormat.yMMMd('fr').format(DateTime(2026, 12, 28)),
      );
    });
  });

  group('la largeur gagnée, là où le défaut a été vu', () {
    test('coréen, en-tête de conversation : 9 caractères de moins au moins', () {
      _lang('ko');
      final got = dateRange651(
        serviceDay: '2026-12-26',
        endDay: '2026-12-29',
        now: _jan2027,
      );
      expect(got, '2026년 12월 26일 → 29일');
      final before = _longForm(
        'ko',
        DateTime(2026, 12, 26),
        DateTime(2026, 12, 29),
      );
      expect(before, '2026년 12월 26일 → 2026년 12월 29일');
      expect(before.length - got.length, greaterThanOrEqualTo(9));
    });
  });
}
