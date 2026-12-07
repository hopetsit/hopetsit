// 655 (lot 8, contrôle ZOE P1 n°1) — le prix payé par le propriétaire est
// identique AU CENTIME à celui du serveur sur 200 000 tarifs
// (0,01 € → 1 000,00 €, taux 20 % et 15 % Top).
// Fixture générée par node avec la formule du serveur
// (`parseFloat((base + base * rate).toFixed(2))`, utils/pricing.js), stockée
// en écart par rapport à l'arrondi exact pour rester petite.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/owner_price655.dart';

void main() {
  test('200 000 tarifs : 0 écart avec la formule du serveur', () {
    final raw = GZipCodec()
        .decode(File('test/fixtures/owner_price655_server.txt.gz').readAsBytesSync());
    final diffs = String.fromCharCodes(raw).split(',').map(int.parse).toList();
    expect(diffs.length, 200000);
    var i = 0;
    var ecarts = 0;
    final exemples = <String>[];
    for (final ri in const <int>[20, 15]) {
      for (var c = 1; c <= 100000; c++) {
        final server = (c * (100 + ri) * 2 + 100) ~/ 200 + diffs[i++];
        final app = (ownerPays655(c / 100, ri / 100) * 100).round();
        if (app != server) {
          ecarts++;
          if (exemples.length < 5) exemples.add('${c / 100} @$ri% : app $app, serveur $server');
        }
      }
    }
    expect(ecarts, 0, reason: exemples.join(' | '));
  });

  test('cas relevé par ZOE : 12,50 € Top → 14,38 € (comme le serveur)', () {
    expect(ownerPays655(12.5, 0.15), 14.38);
    expect(ownerPays655(30, 0.20), 36.0);
    expect(ownerPays655(0, 0.20), 0);
  });
}
