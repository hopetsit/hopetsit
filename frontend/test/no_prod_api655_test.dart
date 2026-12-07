// Lot 8 (contrôle ZOE P3 n°15) — les tests ne visent jamais la vraie API.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/data/network/api_config.dart';

void main() {
  test('adresse de l\'API en test : jamais la production', () {
    expect(ApiConfig.baseUrl, startsWith('http://api.test.invalid'));
    expect(ApiConfig.baseUrl, isNot(contains('onrender.com')));
    expect(ApiConfig.baseUrl, isNot(contains('hopetsit.com')));
    expect(ApiConfig.rootUrl, 'http://api.test.invalid');
  });
}
