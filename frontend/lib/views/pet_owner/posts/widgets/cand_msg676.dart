// 676 (PAM, lot C, point 13) — le dernier message du candidat sur sa carte,
// avec « Répondre », comme sur le site depuis le 27/12 (mêmes mots).
//
// Mesure du 27/12 : 47 propriétaires ont reçu un message d'un gardien, 11 ont
// répondu ; les autres regardent leurs candidats sans ouvrir « Messages ».
// Pas de message → rien n'est monté : la carte ne change pas.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;

/// « à l'instant », « il y a 5 min », « hier », « il y a 3 jours » ; '' sans
/// date. Pure (à la langue près).
String ago676(DateTime? at, {DateTime? now}) {
  if (at == null) return '';
  final int min = (now ?? DateTime.now()).difference(at).inMinutes;
  if (min < 1) return 'ago676_now'.tr;
  if (min < 60) return 'ago676_min'.tr.replaceAll('{n}', '$min');
  final int h = min ~/ 60;
  if (h < 24) return 'ago676_hour'.tr.replaceAll('{n}', '$h');
  final int d = h ~/ 24;
  return d == 1 ? 'ago676_yesterday'.tr : 'ago676_day'.tr.replaceAll('{n}', '$d');
}

class CandMessage676 extends StatelessWidget {
  const CandMessage676({
    super.key,
    required this.app,
    required this.onReply,
    this.writing,
    this.maxLines = 3,
  });
  final ApplicationModel app;

  /// Ouvre la conversation avec ce candidat.
  final VoidCallback onReply;

  /// Conversation en cours d'ouverture (id de la candidature).
  final RxString? writing;
  final int? maxLines;

  @override
  Widget build(BuildContext context) {
    final ProviderMessage676? m = app.providerMessage;
    if (m == null) return const SizedBox.shrink();
    final bool walker = app.providerRole == 'walker';
    final Color role = walker ? AppColors.walkerAccent : AppColors.sitterAccent;
    final Color deep = D667.onTint(context, role);
    final String name = app.sitter.name.trim().isEmpty ? 'provider_unknown'.tr : app.sitter.name.trim();
    final String first = name.split(RegExp(r'\s+')).first;
    final String ago = ago676(m.at);
    return Container(
      key: Key('msg676_${app.id}'),
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
      decoration: BoxDecoration(color: D667.tint(context, role), borderRadius: BorderRadius.circular(16)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Wrap(
            spacing: 8,
            runSpacing: 2,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: <Widget>[
              Text(
                '${'msg676_head'.tr.replaceAll('{name}', first)}${ago.isEmpty ? '' : ' · $ago'}',
                style: inter667(size: 13, weight: FontWeight.w700, color: deep, height: 1.3),
              ),
              if (m.unread)
                Row(
                  key: Key('msg676_unread_${app.id}'),
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    const SizedBox(
                      width: 7,
                      height: 7,
                      child: DecoratedBox(
                          decoration: BoxDecoration(color: AppColors.primaryColor, shape: BoxShape.circle)),
                    ),
                    const SizedBox(width: 5),
                    Flexible(
                      child: Text('msg676_unread'.tr,
                          style: inter667(size: 12, weight: FontWeight.w700, color: D667.ink(context))),
                    ),
                  ],
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            quote667(m.text, Get.locale?.languageCode),
            key: Key('msg676_text_${app.id}'),
            maxLines: maxLines,
            overflow: maxLines == null ? null : TextOverflow.ellipsis,
            style: inter667(size: 14.5, color: D667.ink(context), height: 1.35),
          ),
          _reply(context, first, deep),
        ],
      ),
    );
  }

  Widget _reply(BuildContext context, String first, Color deep) {
    final String label = 'msg676_reply'.tr.replaceAll('{name}', first);
    Widget button(bool busy) => Semantics(
          button: true,
          label: label,
          excludeSemantics: true,
          child: InkWell(
            key: Key('msg676_reply_${app.id}'),
            borderRadius: BorderRadius.circular(14),
            onTap: busy ? null : onReply,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Icon(Icons.reply_rounded, size: 19, color: deep),
                  const SizedBox(width: 6),
                  Flexible(
                    child: Text(label,
                        maxLines: 2,
                        style: inter667(size: 14.5, weight: FontWeight.w700, color: deep)),
                  ),
                ],
              ),
            ),
          ),
        );
    final RxString? w = writing;
    return w == null ? button(false) : Obx(() => button(w.value == app.id));
  }
}
