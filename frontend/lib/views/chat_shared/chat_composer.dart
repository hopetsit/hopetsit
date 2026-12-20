// v565 — zone de saisie du chat (points 13, 16, 18) : menu « + » regroupant
// toutes les actions, aperçu de la citation, champ de texte, micro (appui
// long = enregistrer / glisser = annuler / relâcher = envoyer ; tap =
// enregistrement verrouillé), bouton envoyer.
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat_emoji667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/voice_recorder.dart';
import 'package:hopetsit/widgets/app_text.dart';

/// Une entrée du menu « + ».
class ChatMenuItem {
  const ChatMenuItem({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
    this.subtitle,
    this.highlight = false,
  });

  /// v566 — entrée mise en avant (PawFollow) : disque en dégradé plein,
  /// icône blanche, ombre colorée.
  final bool highlight;
  final IconData icon;
  final String label;
  final String? subtitle;
  final Color color;
  final VoidCallback onTap;
}


/// 670 — hauteur qui reste au-dessus du clavier, ramenée à un texte de taille normale.
double chatWriteRoom670(BuildContext context) {
  final view = View.of(context);
  final double h = (view.physicalSize.height - view.viewInsets.bottom) / view.devicePixelRatio;
  return h / (MediaQuery.textScalerOf(context).scale(10) / 10).clamp(1, 3);
}

/// 670 — le panneau d'emojis de la conversation affichée est-il ouvert ?
final ValueNotifier<bool> chatPanelOpen670 = ValueNotifier<bool>(false);

class ChatComposer extends StatefulWidget {
  const ChatComposer({
    super.key,
    required this.session,
    required this.theme,
    required this.textController,
    required this.focusNode,
    required this.onSendText,
    required this.contactName,
    this.roleMenuItems = const [],
  });

  final ChatSession session;
  final ChatRoleTheme theme;
  final TextEditingController textController;
  final FocusNode focusNode;
  final VoidCallback onSendText;
  final String contactName;

  /// Actions propres au rôle (partager numéro / adresse, PawFollow…), après
  /// les actions communes (photo, caméra, vidéo, vocal, traduction).
  final List<ChatMenuItem> roleMenuItems;

  @override
  State<ChatComposer> createState() => _ChatComposerState();
}

class _ChatComposerState extends State<ChatComposer> {
  final VoiceRecordController _rec = VoiceRecordController();

  /// 667 — panneau des emojis ouvert (à la place du clavier).
  bool _emojiOn = false;
  bool get _emoji => _emojiOn;

  /// 670 — ouvert, le panneau prend la place du clavier : l'aide et la règle se réduisent (sinon 320 × 640 débordait).
  set _emoji(bool v) {
    _emojiOn = v;
    // Tout de suite (même image que le panneau), sauf pendant un dessin.
    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.idle) {
      chatPanelOpen670.value = v;
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) => chatPanelOpen670.value = v && mounted);
    }
  }


  @override
  void initState() {
    super.initState();
    _rec.onSend = (file, seconds, wave) =>
        widget.session.sendVoice(file, seconds, wave);
    _rec.addListener(_onRec);
    widget.focusNode.addListener(_onFocus);
  }

  /// Toucher le champ rend le clavier : jamais les deux à la fois.
  void _onFocus() {
    if (widget.focusNode.hasFocus && _emoji && mounted) setState(() => _emoji = false);
  }

  void _toggleEmoji() {
    if (_emoji) {
      setState(() => _emoji = false);
      widget.focusNode.requestFocus();
    } else {
      widget.focusNode.unfocus();
      setState(() => _emoji = true);
    }
  }

  void _onRec() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    if (_emojiOn) WidgetsBinding.instance.addPostFrameCallback((_) => chatPanelOpen670.value = false);
    widget.focusNode.removeListener(_onFocus);
    _rec.removeListener(_onRec);
    _rec.dispose();
    super.dispose();
  }

  // ── menu « + » ───────────────────────────────────────────────────────────
  void _openMenu() {
    widget.focusNode.unfocus();
    if (_emoji) setState(() => _emoji = false);
    final s = widget.session;
    final t = widget.theme;
    final f = s.features.value;
    final items = <ChatMenuItem>[
      if (f.media) ...[
        ChatMenuItem(
          icon: Icons.photo_library_rounded,
          label: 'cs_action_photo'.tr,
          color: const Color(0xFFE02F68),
          onTap: s.pickPhotos,
        ),
        ChatMenuItem(
          icon: Icons.photo_camera_rounded,
          label: 'cs_action_camera'.tr,
          color: const Color(0xFFE28800),
          onTap: s.takePhoto,
        ),
        ChatMenuItem(
          icon: Icons.videocam_rounded,
          label: 'cs_action_video'.tr,
          subtitle: 'cs_video_limit'.tr,
          color: const Color(0xFF215DEB),
          onTap: s.pickVideo,
        ),
      ],
      if (f.voice)
        ChatMenuItem(
          icon: Icons.mic_rounded,
          label: 'cs_action_voice'.tr,
          subtitle: 'cs_rec_hold_hint'.tr,
          color: AppColors.errorColor,
          onTap: () => _rec.start(locked: true),
        ),
      ...widget.roleMenuItems,
      ChatMenuItem(
        icon: Icons.translate_rounded,
        label: s.autoTranslate.value
            ? 'cs_action_translate_off'.tr
            : 'cs_action_translate_on'.tr,
        subtitle: 'cs_action_translate_sub'.tr,
        color: const Color(0xFF0F3083),
        onTap: () => s.autoTranslate.value = !s.autoTranslate.value,
      ),
    ];
    // 667 — feuille crème des maquettes (coins 32, poignée pâle du rôle).
    showModalBottomSheet<void>(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      backgroundColor: sheetColor667(context),
      useSafeArea: true,
      isScrollControlled: true,
      shape: sheetShape667(),
      builder: (sheet) {
        return SafeArea(
          top: false,
          child: SingleChildScrollView(
            // v569 — dernière action du menu au-dessus de la barre système.
            padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w,
                12.h + appBottomInsetInsideSafeArea(sheet)),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SheetHandle667(accent: t.accent),
                const SizedBox(height: 14),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: OneLine657(child: Text(
                    'cs_menu_title'.tr,
                    maxLines: 1,
                    softWrap: false,
                    style: pop667(size: 19, color: D667.ink(sheet)),
                  )),
                ),
                SizedBox(height: 8.h),
                ...items.map((it) => _MenuRow(item: it, sheet: sheet, theme: t)),
              ],
            ),
          ),
        );
      },
    );
  }

  // ── rendu ────────────────────────────────────────────────────────────────
  @override
  Widget build(BuildContext context) {
    final t = widget.theme;
    final s = widget.session;
    // 667 — la carte crème (coins hauts 26, ombre douce teintée du rôle) est
    // posée par le corps de la discussion (chat_conversation_body) jusqu'au
    // bord de l'écran ; ici : champ en pilule et boutons ronds.
    // Retour système : referme d'abord le panneau des emojis.
    return PopScope(
      canPop: !_emoji,
      onPopInvokedWithResult: (bool did, _) {
        if (!did && _emoji) setState(() => _emoji = false);
      },
      child: Container(
      padding: EdgeInsets.fromLTRB(10.w, 10, 10.w, 10),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Obx(() {
            final r = s.replyTarget.value;
            if (r == null) return const SizedBox.shrink();
            return _ReplyPreview(
              target: r,
              theme: t,
              contactName: widget.contactName,
              mineId: s.currentUserId,
              onClose: () => s.setReply(null),
            );
          }),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              if (!_rec.isRecording) ...[
                _RoundButton(
                  key: const ValueKey<String>('chat_composer_plus'),
                  icon: Icons.add_rounded,
                  color: D667.onTint(context, t.accent),
                  background: t.softTintStrong(context),
                  onTap: _openMenu,
                ),
                SizedBox(width: 8.w),
              ],
              Expanded(
                child: _rec.isRecording
                    ? VoiceRecordingBar(controller: _rec, theme: t)
                    : Container(
                        constraints: BoxConstraints(
                          minHeight: 44.h,
                          maxHeight: 130.h,
                        ),
                        padding: EdgeInsets.only(left: 14.w),
                        // 667 — champ en pilule crème soutenu (jamais gris).
                        decoration: BoxDecoration(
                          // 671 — champ blanc à filet fin (maquette) ; en sombre, le brun des champs.
                          color: D667.dark(context) ? D667.quiet(context) : Colors.white,
                          border: Border.all(color: D667.dark(context) ? D667.lineDark : const Color(0xFFEBD3C6)),
                          borderRadius: BorderRadius.circular(24),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: <Widget>[
                            Expanded(child: TextField(
                          controller: widget.textController,
                          focusNode: widget.focusNode,
                          decoration: InputDecoration(
                            // 667 — une ligne (320 px, texte agrandi) : le champ
                            // ne double pas de hauteur pour l'indication.
                            // 671 — elle se réduit pour tenir en entier (« Schreibe eine Nach… »).
                            hint: Align(
                              alignment: AlignmentDirectional.centerStart,
                              widthFactor: 1,
                              heightFactor: 1,
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: AlignmentDirectional.centerStart,
                                child: Text('chat_input_hint'.tr, maxLines: 1, style: inter667(size: 15, color: D667.soft(context))),
                              ),
                            ),
                            // 666 — un seul cadre (le thème en dessinait un second).
                            filled: false,
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            isDense: true,
                            contentPadding:
                                EdgeInsets.symmetric(vertical: 12.h),
                          ),
                          style: inter667(
                            size: 15,
                            color: D667.ink(context),
                          ),
                          minLines: 1,
                          maxLines: 5,
                          textCapitalization: TextCapitalization.sentences,
                          textInputAction: TextInputAction.newline,
                          keyboardType: TextInputType.multiline,
                        )),
                            // Maquettes : l'emoji à droite DANS le champ.
                            Semantics(
                              button: true,
                              label: 'emoji667_btn'.tr,
                              excludeSemantics: true,
                              child: InkWell(
                                key: const ValueKey<String>('chat_composer_emoji'),
                                borderRadius: BorderRadius.circular(22),
                                onTap: _toggleEmoji,
                                child: SizedBox(
                                  width: 44,
                                  height: 44,
                                  child: Icon(_emoji ? Icons.keyboard_rounded : Icons.sentiment_satisfied_alt_rounded,
                                      size: 24, color: D667.accent(context, t.accent)),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
              ),
              SizedBox(width: 8.w),
              _trailingButton(t, s),
            ],
          ),
          if (_emoji && !_rec.isRecording)
            EmojiPanel667(controller: widget.textController, accent: t.accent, onKeyboard: _toggleEmoji),
        ],
      ),
    ));
  }

  Widget _trailingButton(ChatRoleTheme t, ChatSession s) {
    if (_rec.isRecording && _rec.locked) {
      return _RoundButton(
        icon: Icons.send_rounded,
        color: Colors.white,
        background: t.accent,
        gradient: t.sentGradient,
        onTap: () => _rec.stop(send: true),
      );
    }
    if (_rec.isRecording) {
      // Appui maintenu : le bouton reste sous le doigt (GestureDetector
      // ci-dessous continue de recevoir les mouvements).
      return _micButton(t, s, active: true);
    }
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: widget.textController,
      builder: (context, value, _) {
        final hasText = value.text.trim().isNotEmpty;
        if (hasText) {
          return _RoundButton(
            icon: Icons.send_rounded,
            color: Colors.white,
            background: t.accent,
            gradient: t.sentGradient,
            onTap: widget.onSendText,
          );
        }
        return Obx(() {
          if (!s.features.value.voice) {
            // Bouton « envoyer » au repos — 667 : teinte pâle du rôle, plus
            // jamais de gris.
            return _RoundButton(
              icon: Icons.send_rounded,
              color: D667.onTint(context, t.accent),
              background: D667.tint(context, t.accent),
              onTap: widget.onSendText,
            );
          }
          return _micButton(t, s, active: false);
        });
      },
    );
  }

  Widget _micButton(ChatRoleTheme t, ChatSession s, {required bool active}) {
    return GestureDetector(
      onTap: () {
        if (!_rec.isRecording) _rec.start(locked: true);
      },
      onLongPressStart: (_) {
        if (!_rec.isRecording) _rec.start(locked: false);
      },
      onLongPressMoveUpdate: (d) {
        if (_rec.isRecording && !_rec.locked) {
          _rec.setCancelArmed(d.offsetFromOrigin.dx < -70);
        }
      },
      onLongPressEnd: (_) {
        if (_rec.isRecording && !_rec.locked) {
          _rec.stop(send: !_rec.cancelArmed);
        }
      },
      onLongPressCancel: () {
        if (_rec.isRecording && !_rec.locked) _rec.stop(send: false);
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        width: active ? 52.w : 46.w,
        height: active ? 52.w : 46.w,
        // 667 — micro au repos : rond en dégradé du rôle, ombre douce.
        decoration: BoxDecoration(
          color: active ? AppColors.errorColor : null,
          gradient: active ? null : t.sentGradient,
          shape: BoxShape.circle,
          boxShadow: active
              ? [
                  BoxShadow(
                    color: AppColors.errorColor.withValues(alpha: 0.4),
                    blurRadius: 14,
                    spreadRadius: 2,
                  ),
                ]
              : D667.buttonShadow(context, t.accent),
        ),
        child: Icon(Icons.mic_rounded, color: Colors.white, size: 22.sp),
      ),
    );
  }
}

class _RoundButton extends StatelessWidget {
  const _RoundButton({
    super.key,
    required this.icon,
    required this.color,
    required this.background,
    required this.onTap,
    this.gradient,
  });
  final IconData icon;
  final Color color;
  final Color background;
  final VoidCallback onTap;

  /// 667 — bouton principal (envoyer) : dégradé du rôle + ombre douce.
  final Gradient? gradient;

  @override
  Widget build(BuildContext context) {
    final Widget ink = InkWell(
      customBorder: const CircleBorder(),
      onTap: onTap,
      child: SizedBox(
        width: 46.w,
        height: 46.w,
        child: Icon(icon, color: color, size: 23.sp),
      ),
    );
    if (gradient == null) {
      return Material(
        color: background,
        shape: const CircleBorder(),
        child: ink,
      );
    }
    return DecoratedBox(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: gradient,
        boxShadow: D667.buttonShadow(context, background),
      ),
      child: Material(
        color: Colors.transparent,
        shape: const CircleBorder(),
        child: ink,
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  const _MenuRow({required this.item, required this.sheet, required this.theme});
  final ChatMenuItem item;
  final BuildContext sheet;
  final ChatRoleTheme theme;

  // 667 — ligne de feuille des maquettes : case d'icône teintée de la couleur
  // de l'action (pleine en dégradé pour l'action mise en avant), libellé,
  // précision en brun. Même action, même fermeture de la feuille.
  @override
  Widget build(BuildContext context) {
    return SheetRow667(
      icon: item.icon,
      label: item.label,
      subtitle: item.subtitle,
      accent: item.color,
      highlight: item.highlight,
      onTap: () {
        Navigator.of(sheet).pop();
        item.onTap();
      },
    );
  }
}

class _ReplyPreview extends StatelessWidget {
  const _ReplyPreview({
    required this.target,
    required this.theme,
    required this.contactName,
    required this.mineId,
    required this.onClose,
  });
  final ChatMessageBase target;
  final ChatRoleTheme theme;
  final String contactName;
  final String mineId;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final who = target.isFromCurrentUser ? 'cs_you'.tr : contactName;
    final accent = theme.accentOn(context);
    return Container(
      margin: EdgeInsets.only(bottom: 8.h),
      padding: EdgeInsets.fromLTRB(10.w, 8.h, 4.w, 8.h),
      // 667 — bloc d'information teinté du rôle (coins 16), filet plein.
      decoration: BoxDecoration(
        color: theme.softTint(context),
        borderRadius: BorderRadius.circular(D667.rInfo),
        border: Border(left: BorderSide(color: accent, width: 3)),
      ),
      child: Row(
        children: [
          Icon(Icons.reply_rounded, size: 18.sp, color: accent),
          SizedBox(width: 8.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                OneLine657(child: InterText(
                  text: '${'cs_action_reply'.tr} · $who',
                  fontSize: 11.5.sp,
                  fontWeight: FontWeight.w800,
                  color: accent,
                  maxLines: 1,
                )),
                InterText(
                  text: chatPreviewForKind(target.replyKind, target.message),
                  fontSize: 12.sp,
                  color: D667.soft(context),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: onClose,
            icon: Icon(Icons.close_rounded,
                size: 18.sp, color: D667.soft(context)),
          ),
        ],
      ),
    );
  }
}
