// 676 (point 36) — la ligne « HoPetSit » épinglée en tête de Messages, et l'entrée discrète « Écrire à HoPetSit ».
// Logo OFFICIEL de l'app dans un carré aux coins ronds : jamais un portrait rond, qui est celui d'un membre.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_list667.dart' show RoseBadge667;
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/chat_time.dart';
import 'package:hopetsit/views/team_chat676/team_chat_screen676.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';

class TeamLogo676 extends StatelessWidget {
  const TeamLogo676({super.key, this.size = 54});
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: ClipRRect(
          borderRadius: BorderRadius.circular(size * 0.28),
          child: Image.asset(AppImages.appLogo, width: size, height: size, fit: BoxFit.cover),
        ),
      );
}

class TeamRow676 extends StatelessWidget {
  const TeamRow676({super.key, required this.theme});
  final ChatRoleTheme theme;

  @override
  Widget build(BuildContext context) => Obx(() {
        final int n = TeamChat676.unread.value;
        final bool unread = n > 0;
        final DateTime? at = TeamChat676.lastAt.value;
        final Color hot = theme.accentOn(context);
        final String text = TeamChat676.lastText.value.replaceAll(RegExp(r'\s+'), ' ').trim();
        final BorderRadius radius = BorderRadius.circular(D667.rCard);
        return DecoratedBox(
          key: const ValueKey<String>('team676_row'),
          decoration: BoxDecoration(borderRadius: radius, boxShadow: D667.cardShadow(context, theme.accent)),
          child: Material(
            color: D667.card(context),
            borderRadius: radius,
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => unawaited(openTeamChat676()),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 14, 16, 14),
                child: Row(children: <Widget>[
                  const TeamLogo676(),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                      Row(children: <Widget>[
                        // Le nom garde toute la place que l'heure laisse : « HoPetSit » n'est jamais coupé à 320 px.
                        Expanded(
                          child: Row(children: <Widget>[
                        Flexible(
                          child: Text('team676_name'.tr,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: pop667(size: 16, weight: unread ? FontWeight.w800 : FontWeight.w700, color: unread ? hot : D667.ink(context), height: 1.25)),
                        ),
                        const SizedBox(width: 6),
                        Icon(Icons.push_pin_rounded, size: 15, color: D667.accent(context, theme.accent)),
                          ]),
                        ),
                        const SizedBox(width: 6),
                        if (at != null)
                          Text(chatListTime(context, at.toLocal()),
                              style: inter667(size: 12.5, weight: unread ? FontWeight.w700 : FontWeight.w500, color: unread ? hot : D667.soft(context), height: 1.2)),
                      ]),
                      const SizedBox(height: 4),
                      Row(children: <Widget>[
                        Expanded(
                          child: Text(
                            text.isEmpty ? 'team676_sub'.tr : (TeamChat676.lastFromTeam.value ? text : '${label671('cs_you'.tr)}$text'),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: inter667(size: 14, weight: unread ? FontWeight.w600 : FontWeight.w400, color: unread ? hot : D667.soft(context), height: 1.3),
                          ),
                        ),
                        if (unread) ...<Widget>[const SizedBox(width: 8), RoseBadge667(n)],
                      ]),
                    ]),
                  ),
                ]),
              ),
            ),
          ),
        );
      });
}

class TeamStart676 extends StatelessWidget {
  const TeamStart676({super.key, required this.theme});
  final ChatRoleTheme theme;

  @override
  Widget build(BuildContext context) => Center(
        // 676 (BOB) — aucun bouton Material brut hors du kit (garde-fou `lotd_raw_buttons_guard_test`) : une ligne que
        // l'on touche, même forme, même zone d'appui (48 au moins), même clé, annoncée comme un bouton.
        child: Semantics(
          button: true,
          child: Material(
            type: MaterialType.transparency,
            shape: const StadiumBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              key: const ValueKey<String>('team676_start'),
              customBorder: const StadiumBorder(),
              onTap: () => unawaited(openTeamChat676()),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
                    const TeamLogo676(size: 26),
                    const SizedBox(width: 10),
                    Flexible(child: Text('team676_start'.tr, textAlign: TextAlign.center, style: inter667(size: 14.5, weight: FontWeight.w700, color: D667.accent(context, theme.accent), height: 1.25))),
                  ]),
                ),
              ),
            ),
          ),
        ),
      );
}
