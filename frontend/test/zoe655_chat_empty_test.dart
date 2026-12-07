// ZOE 655 (06/12) — conversation vide + clavier ouvert : la zone « Dis bonjour »
// ne doit plus déborder (capture r12 : « BOTTOM OVERFLOWED BY 3.0 PIXELS »).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/views/chat_shared/chat_states.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);
  for (final h in <double>[120, 160, 220, 400]) {
    testWidgets('zone de $h dp : aucun débordement', (tester) async {
      tester.view.physicalSize = const Size(375, 667);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(ScreenUtilInit(
        designSize: const Size(393, 852),
        builder: (_, __) => GetMaterialApp(
          home: Scaffold(
            body: Column(children: [
              SizedBox(
                height: h,
                child: const ChatEmptyState(
                  theme: ChatRoleTheme.owner,
                  icon: Icons.waving_hand_rounded,
                  title: 'Dis bonjour',
                  body: 'Envoie un message, une photo ou un vocal pour lancer la conversation.',
                ),
              ),
            ]),
          ),
        ),
      ));
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.text('Dis bonjour'), findsOneWidget);
    });
  }
}
