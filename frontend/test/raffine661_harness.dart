// 661 (PAM, finition) — captures des écrans refaits avec le kit ui661 :
// vraies polices (Inter, Poppins, icônes) et écriture PNG dans le dossier
// donné par RAFFINE661_SHOT. Sans la variable : rien n'est écrit.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import 'home640_harness.dart';

String get raffine661Dir => Platform.environment['RAFFINE661_SHOT'] ?? '';

Future<void> raffine661LoadFonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  const weights = <String, String>{
    'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
  };
  for (final fam in <String>['Inter', 'Poppins']) {
    for (final face in weights.keys) {
      final f = File('assets/fonts/$fam-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final n in <String>['${fam}_${weights[face]}', '${fam}_${weights[face]}italic', fam]) {
        await (FontLoader(n)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

Future<void> raffine661Shot(WidgetTester tester, Finder boundary, String name) async {
  if (raffine661Dir.isEmpty) return;
  final RenderRepaintBoundary b = tester.renderObject(boundary) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await tester.pump();
  try {
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(raffine661Dir).createSync(recursive: true);
      File('$raffine661Dir/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await tester.pump();
  }
}
