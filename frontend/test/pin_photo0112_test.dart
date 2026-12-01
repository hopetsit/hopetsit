// 01/12 (BOB, Daniel « site et app ») — photo du membre dans la pastille de la PawMap.
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';

Future<ui.Image> _img(Color c) async {
  final rec = ui.PictureRecorder();
  Canvas(rec).drawRect(const Rect.fromLTWH(0, 0, 40, 60), Paint()..color = c);
  return rec.endRecording().toImage(40, 60);
}

void main() {
  test('adresse : miniature Cloudinary, Google gardée, le reste refusé', () {
    expect(pawPinPhotoUrl639('https://res.cloudinary.com/k/image/upload/c_limit,f_auto,h_1600,q_auto,w_1600/v179/x/a.jpg'),
        'https://res.cloudinary.com/k/image/upload/c_fill,g_face,w_96,h_96,q_auto,f_jpg/v179/x/a.jpg');
    expect(pawPinPhotoUrl639({'url': 'https://res.cloudinary.com/k/image/upload/v1/x/a.jpg'}),
        'https://res.cloudinary.com/k/image/upload/c_fill,g_face,w_96,h_96,q_auto,f_jpg/v1/x/a.jpg');
    expect(pawPinPhotoUrl639('https://lh3.googleusercontent.com/a/b=s96-c'), 'https://lh3.googleusercontent.com/a/b=s96-c');
    expect(pawPinPhotoUrl639('http://exemple.com/a.jpg'), '');
    expect(pawPinPhotoUrl639(null), '');
    expect(pawPinPhotoUrl639(''), '');
  });

  test('clé : la photo ne change la clé que quand elle est prête ; deux photos = deux images', () async {
    final a = PawPinSpec639(roles: const ['sitter']);
    final b = PawPinSpec639(roles: const ['sitter'], photoKey: 'https://x/a.jpg');
    expect(b.key, a.key);
    final img = await _img(Colors.red);
    final c = PawPinSpec639(roles: const ['sitter'], photo: img, photoKey: 'https://x/a.jpg');
    final d = PawPinSpec639(roles: const ['sitter'], photo: img, photoKey: 'https://x/b.jpg');
    expect(c.key == a.key, isFalse);
    expect(c.key == d.key, isFalse);
  });

  test('dessin : la photo couvre le centre, l’anneau garde la couleur du rôle', () async {
    final img = await _img(const Color(0xFF00FF00));
    for (final roles in const [['sitter'], ['owner', 'walker']]) {
      final spec = PawPinSpec639(roles: roles, photo: img, photoKey: 'k');
      final sz = pawPinBitmap639(spec);
      final l = pawPinLayout639(spec);
      final rec = ui.PictureRecorder();
      paintPin639(Canvas(rec), spec);
      final out = await rec.endRecording().toImage(sz.width.ceil(), sz.height.ceil());
      final px = (await out.toByteData(format: ui.ImageByteFormat.rawRgba))!;
      int at(double x, double y) {
        final i = (y.round() * out.width + x.round()) * 4;
        return (px.getUint8(i) << 16) | (px.getUint8(i + 1) << 8) | px.getUint8(i + 2);
      }
      expect(at(l.cx, l.cy), 0x00FF00, reason: 'centre = photo ($roles)');
      expect(at(l.cx + kPawPinDiscR639 - 1.2, l.cy) == 0x00FF00, isFalse, reason: 'bord = couleur du rôle ($roles)');
    }
  });
}
