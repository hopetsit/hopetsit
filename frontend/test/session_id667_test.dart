import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/session_id667.dart';

String _jwt(Map<String, dynamic> p) =>
    'x.${base64Url.encode(utf8.encode(jsonEncode(p))).replaceAll('=', '')}.y';

void main() {
  test("l'identifiant vient du jeton de la session", () {
    expect(idFromJwt667(_jwt({'id': '6b1ffa12e70cbe45afe8278d', 'role': 'sitter'})), '6b1ffa12e70cbe45afe8278d');
  });
  test('jeton absent, abîmé ou sans identifiant : null (repli sur le profil gardé)', () {
    for (final t in <String?>[null, '', 'abc', 'a.b.c', _jwt({'role': 'sitter'}), _jwt({'id': 'pas-un-id'})]) {
      expect(idFromJwt667(t), isNull);
    }
  });
}
