// 669 (19/12/2026, Daniel : « dans les messages un bouton aide admin, où je
// peux répondre et intervenir directement dans le chat ») — la ligne « Demander
// l'aide de HoPetSit », sa fenêtre, et la carte d'un message écrit par l'équipe.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Ligne fine sous l'en-tête : toujours lisible, le nom garde sa place. Cachée
/// quand le clavier est ouvert, pour laisser la place aux messages.
class ChatHelpButton669 extends StatefulWidget {
  const ChatHelpButton669({super.key, required this.conversationId, required this.theme});
  final String conversationId;
  final ChatRoleTheme theme;

  @override
  State<ChatHelpButton669> createState() => _ChatHelpButton669State();
}

class _ChatHelpButton669State extends State<ChatHelpButton669> with WidgetsBindingObserver {
  bool _keyboard = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // Le corps d'un Scaffold ne voit pas le clavier dans MediaQuery : on lit la fenêtre.
  @override
  void didChangeMetrics() {
    if (!mounted) return;
    final bool open = View.of(context).viewInsets.bottom > 0;
    if (open != _keyboard) setState(() => _keyboard = open);
  }

  @override
  Widget build(BuildContext context) {
    if (_keyboard) return const SizedBox.shrink();
    final Color ink = D667.accent(context, widget.theme.accent);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Semantics(
        button: true,
        child: InkWell(
          key: const ValueKey<String>('help669_button'),
          borderRadius: BorderRadius.circular(22),
          onTap: () => showChatHelp669(context, conversationId: widget.conversationId, theme: widget.theme),
          child: SizedBox(
            height: 44,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                ExcludeSemantics(child: Icon(Icons.support_agent_rounded, size: 20, color: ink)),
                const SizedBox(width: 8),
                Flexible(
                  child: OneLine657(
                    child: Text('help669_a11y'.tr,
                        maxLines: 1, softWrap: false, style: inter667(size: 14, weight: FontWeight.w700, color: ink, height: 1.2)),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Future<void> showChatHelp669(BuildContext context, {required String conversationId, required ChatRoleTheme theme}) =>
    showModalBottomSheet<void>(
      context: context,
      barrierColor: D667.veilOf(context),
      backgroundColor: sheetColor667(context),
      useSafeArea: true,
      isScrollControlled: true,
      shape: sheetShape667(),
      builder: (_) => _HelpSheet669(conversationId: conversationId, theme: theme),
    );

class _HelpSheet669 extends StatefulWidget {
  const _HelpSheet669({required this.conversationId, required this.theme});
  final String conversationId;
  final ChatRoleTheme theme;

  @override
  State<_HelpSheet669> createState() => _HelpSheet669State();
}

class _HelpSheet669State extends State<_HelpSheet669> {
  final TextEditingController _note = TextEditingController();
  bool _busy = false;
  String _done = '';
  String _error = '';

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_busy || _done.isNotEmpty) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = '';
    });
    String done = '', error = '';
    try {
      final dynamic r = await Get.find<ApiClient>().post(
        '/conversations/${widget.conversationId}/help669',
        body: <String, dynamic>{'note': _note.text.trim()},
        requiresAuth: true,
      );
      done = (r is Map && r['already'] == true ? 'help669_already' : 'help669_ok').tr;
    } catch (e) {
      error = (e is ApiException && e.statusCode == 429 ? 'help669_limit' : 'e0812_network').tr;
    }
    if (!mounted) return;
    setState(() {
      _busy = false;
      _done = done;
      _error = error;
    });
  }

  @override
  Widget build(BuildContext context) {
    final Color accent = widget.theme.accent;
    final TextStyle text = inter667(size: 15, color: D667.ink(context), height: 1.45);
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(20, 10, 20, 16 + appBottomInset(context)),
        child: Column(
          key: const ValueKey<String>('help669_sheet'),
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            Center(child: SheetHandle667(accent: accent)),
            const SizedBox(height: 14),
            Semantics(header: true, child: Text('help669_t'.tr, style: pop667(size: 21, color: D667.ink(context)))),
            const SizedBox(height: 8),
            if (_done.isNotEmpty) ...<Widget>[
              Semantics(liveRegion: true, child: Text(_done, key: const ValueKey<String>('help669_done'), style: text)),
              const SizedBox(height: 18),
              Primary661(key: const ValueKey<String>('help669_close'), label: 'common_ok'.tr, accent: accent, onTap: () => Navigator.of(context).pop()),
            ] else ...<Widget>[
              Text('help669_b'.tr, style: text),
              const SizedBox(height: 16),
              TextField(
                key: const ValueKey<String>('help669_note'),
                controller: _note,
                enabled: !_busy,
                minLines: 2,
                maxLines: 4,
                maxLength: 500,
                textCapitalization: TextCapitalization.sentences,
                style: inter667(size: 16, color: D667.ink(context)),
                decoration: InputDecoration(
                  hintText: 'help669_hint'.tr,
                  hintMaxLines: 2,
                  hintStyle: inter667(size: 15, color: D667.soft(context)),
                  helperText: 'help669_private'.tr,
                  helperMaxLines: 2,
                  helperStyle: inter667(size: 13, color: D667.soft(context)),
                  counterText: '',
                  filled: true,
                  fillColor: D667.tint(context, accent),
                  contentPadding: const EdgeInsets.all(14),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide.none),
                ),
              ),
              if (_error.isNotEmpty) ...<Widget>[
                const SizedBox(height: 10),
                Semantics(
                  liveRegion: true,
                  child: Text(_error,
                      key: const ValueKey<String>('help669_error'),
                      style: inter667(
                          size: 14,
                          weight: FontWeight.w600,
                          color: D667.dark(context) ? const Color(0xFFFFB4A8) : const Color(0xFFB42318))),
                ),
              ],
              const SizedBox(height: 16),
              Primary661(
                key: const ValueKey<String>('help669_send'),
                label: 'help669_send'.tr,
                icon: Icons.support_agent_rounded,
                accent: accent,
                loading: _busy,
                onTap: _busy ? null : _send,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Message écrit par l'équipe HoPetSit : une vraie carte, texte complet, jamais
/// la petite pastille en italique des messages automatiques.
class AdminMessageCard669 extends StatelessWidget {
  const AdminMessageCard669({super.key, required this.message, required this.accent});
  final ChatMessageBase message;
  final Color accent;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 12),
        child: Container(
          key: ValueKey<String>('admin669_${message.id}'),
          width: double.infinity,
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: D667.card(context),
            borderRadius: BorderRadius.circular(D667.rTile - 6),
            boxShadow: D667.cardShadow(context, accent),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Row(children: <Widget>[
                Icon(Icons.support_agent_rounded, size: 20, color: D667.accent(context, accent)),
                const SizedBox(width: 8),
                Text('HoPetSit', style: pop667(size: 15, color: D667.accent(context, accent))),
              ]),
              const SizedBox(height: 8),
              SelectableText(message.systemDisplayText, style: inter667(size: 15, color: D667.ink(context), height: 1.45)),
            ],
          ),
        ),
      );
}

/// Rappel en haut du fil, comme le message de sécurité d'une messagerie.
class SafeNotice669 extends StatelessWidget {
  const SafeNotice669({super.key, required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) => Padding(
        key: const ValueKey<String>('safe669_notice'),
        padding: const EdgeInsets.fromLTRB(8, 4, 8, 12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(18)),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
            ExcludeSemantics(child: Icon(Icons.shield_outlined, size: 20, color: D667.onTint(context, accent))),
            const SizedBox(width: 10),
            Expanded(child: Text('safe669'.tr, style: inter667(size: 13.5, weight: FontWeight.w600, color: D667.onTint(context, accent), height: 1.4))),
          ]),
        ),
      );
}
