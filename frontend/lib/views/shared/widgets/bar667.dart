// 667 (PAM, 17/12/2026) — LA barre du haut du nouveau design : fond de page,
// titre Poppins centré, flèche et icônes à l'encre. Un seul endroit pour les
// écrans qui gardent une `AppBar` (onglets, sélection, actions).
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667;
import 'package:hopetsit/widgets/one_line657.dart';

PreferredSizeWidget bar667(
  BuildContext context,
  String title, {
  Widget? leading,
  List<Widget>? actions,
  PreferredSizeWidget? bottom,
  Key? titleKey,
  /// 18/12 — petite icône devant le titre (PawPoints : la coupe), centrée avec lui.
  Widget? titleLead,
}) {
  final Color ink = D667.ink(context);
  return AppBar(
    backgroundColor: D667.page(context),
    elevation: 0,
    scrolledUnderElevation: 0,
    surfaceTintColor: Colors.transparent,
    centerTitle: true,
    // L'heure et la batterie restent lisibles sur la crème (relevé du 23/09).
    systemOverlayStyle: D667.dark(context) ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
    iconTheme: IconThemeData(color: ink, size: 22),
    actionsIconTheme: IconThemeData(color: ink, size: 22),
    leading: leading ??
        (Navigator.of(context).canPop()
            ? ActionIconTheme(
                data: ActionIconThemeData(
                    backButtonIconBuilder: (_) => const Icon(Icons.arrow_back_ios_new_rounded, size: 20)),
                child: BackButton(color: ink),
              )
            : null),
    title: titleLead == null
        ? OneLine657(
            alignment: Alignment.center,
            child: Text(title, key: titleKey, maxLines: 1, style: pop667(size: 18, color: ink)),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              titleLead,
              const SizedBox(width: 8),
              Flexible(
                child: OneLine657(
                  alignment: Alignment.center,
                  child: Text(title, key: titleKey, maxLines: 1, style: pop667(size: 18, color: ink)),
                ),
              ),
            ],
          ),
    actions: actions,
    bottom: bottom,
  );
}
