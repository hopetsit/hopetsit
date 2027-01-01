// 669 (19/12/2026, Daniel : « dans les messages un bouton aide admin, où je
// peux répondre et intervenir directement dans le chat ») — la ligne « Demander
// l'aide de HoPetSit », sa fenêtre, et la carte d'un message écrit par l'équipe.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_composer.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart' show RexLink667, RexLinks667;
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// 671 — Rex et sa bulle bleue (pack « Chat Sitter Walker »). En sombre : posé sur un rond crème, son contour reste visible.
class Rex671 extends StatelessWidget {
  const Rex671({super.key, required this.size});
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        padding: EdgeInsets.all(D667.dark(context) ? 4 : 0),
        decoration: D667.dark(context) ? const BoxDecoration(color: Color(0xFFFFF5EE), shape: BoxShape.circle) : null,
        child: Image.asset('assets/rex/notif/help671.png', fit: BoxFit.contain),
      );
}

bool get _isCjk671 => const <String>{'ja', 'ko'}.contains(Get.locale?.languageCode);

/// Japonais, coréen : la ligne se réduit pour tenir, au lieu de laisser un caractère seul dessous.
Widget _cjk671(Widget text) => _isCjk671 ? Align(alignment: AlignmentDirectional.centerStart, child: FittedBox(fit: BoxFit.scaleDown, child: text)) : text;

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
    return ValueListenableBuilder<bool>(
        valueListenable: chatPanelOpen670, builder: (BuildContext c, bool panel, _) => _keyboard || panel ? const SizedBox.shrink() : _button(c));
  }

  Widget _button(BuildContext context) {
    // 670 (pack V3) — bouton large pêche avec Rex, orange de la marque pour les trois rôles.
    final bool dark = D667.dark(context);
    final bool low = MediaQuery.sizeOf(context).height < 700;
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 2, 12, 4),
      child: Semantics(
        button: true,
        child: Material(
          color: Colors.transparent,
          child: Ink(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              // 671 (maquette de Daniel) — bande pêche unie, sans contour ; crème dorée chez le propriétaire, dont la carte est pêche.
              color: dark ? const Color(0xFF542916) : (widget.theme.role == 'owner' ? const Color(0xFFFFF1D9) : const Color(0xFFFFEADB)),
            ),
            child: InkWell(
              key: const ValueKey<String>('help669_button'),
              borderRadius: BorderRadius.circular(20),
              onTap: () => showChatHelp669(context, conversationId: widget.conversationId, theme: widget.theme),
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: low ? 48 : 56),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  child: Row(
                    children: <Widget>[
                      ExcludeSemantics(child: Rex671(size: low ? 40 : 48)),
                      const SizedBox(width: 10),
                      Expanded(
                        // 671 — japonais et coréen : jamais un caractère seul à la ligne.
                        child: _cjk671(Text('help669_a11y'.tr,
                            maxLines: _isCjk671 ? 1 : 2,
                            style: pop667(size: 15.5, color: dark ? const Color(0xFFFFD9BF) : const Color(0xFF9C3010), height: 1.2))),
                      ),
                      const SizedBox(width: 8),
                      ExcludeSemantics(child: Icon(Icons.chevron_right_rounded, size: 28, color: dark ? const Color(0xFFFFBD88) : const Color(0xFFAD3510))),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Motifs de la demande d'aide ; la clé part au serveur, l'équipe la lit en français.
const List<(String, IconData, Color)> helpTopics670 = <(String, IconData, Color)>[
  ('booking', Icons.event_available_rounded, Color(0xFF235BCC)),
  ('payment', Icons.credit_card_rounded, Color(0xFFC32960)),
  ('code', Icons.lock_outline_rounded, Color(0xFFB93912)),
  ('walk', Icons.location_on_outlined, Color(0xFF067341)),
  ('other', Icons.chat_bubble_outline_rounded, Color(0xFF8A4326)),
];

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
  // 670 — fermée par erreur ou envoi raté : le texte et le motif sont encore là en rouvrant (par conversation).
  static final Map<String, (String, String)> _drafts = <String, (String, String)>{};
  late final TextEditingController _note = TextEditingController(text: _drafts[widget.conversationId]?.$2 ?? '');
  late String _topic = _drafts[widget.conversationId]?.$1 ?? '';
  bool _busy = false;
  String _done = '';
  String _error = '';

  @override
  void dispose() {
    if (_done.isEmpty && (_note.text.trim().isNotEmpty)) {
      _drafts[widget.conversationId] = (_topic, _note.text);
    } else {
      _drafts.remove(widget.conversationId);
    }
    _note.dispose();
    super.dispose();
  }

  /// 671 — une seule fermeture, clavier rangé d'abord, même si la croix est touchée deux fois.
  bool _closing = false;
  void _close() {
    if (_closing || !mounted) return;
    _closing = true;
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop();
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
        '/conversations/${ChatPairs676.writeOf(widget.conversationId)}/help669', // 676 — la demande montrée
        queryParameters: ChatApi.par676,
        body: <String, dynamic>{'note': _note.text.trim(), 'topic': _topic},
        requiresAuth: true,
      );
      done = (r is Map && r['already'] == true ? 'help669_already' : 'help669_ok').tr;
    } catch (e) {
      // 670 — « pas de réseau » seulement quand c'est le réseau ; le serveur en panne se dit autrement.
      final int? code = e is ApiException ? e.statusCode : null;
      error = (code == 429 ? 'help669_limit' : code == null ? 'e0812_network' : 'fixes576_err_server').tr;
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
            const SizedBox(height: 6),
            Row(children: <Widget>[
              const ExcludeSemantics(child: RexBadge670(kind: BannerKind670.info, size: 62, badge: false)),
              const Spacer(),
              IconButton(
                key: const ValueKey<String>('help670_x'),
                tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                style: IconButton.styleFrom(backgroundColor: D667.tint(context, accent)),
                onPressed: _close,
                icon: Icon(Icons.close_rounded, size: 22, color: D667.onTint(context, accent)),
              ),
            ]),
            const SizedBox(height: 8),
            Semantics(
                header: true,
                child: _cjk671(Text((_done.isNotEmpty ? 'h670_sent' : _topic.isEmpty ? 'h670_title' : 'h670_$_topic').tr,
                    style: pop667(size: 21, color: D667.ink(context))))),
            const SizedBox(height: 10),
            if (_done.isNotEmpty) ...<Widget>[
              Semantics(liveRegion: true, child: Text(_done, key: const ValueKey<String>('help669_done'), style: text)),
              const SizedBox(height: 18),
              Primary661(key: const ValueKey<String>('help669_close'), label: 'common_ok'.tr, accent: accent, onTap: _close),
            ] else if (_topic.isEmpty) ...<Widget>[
              for (final (String key, IconData icon, Color color) in helpTopics670)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Material(
                    color: D667.dark(context) ? D667.creamDeepDark : Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(18),
                      side: BorderSide(color: D667.dark(context) ? D667.lineDark : const Color(0xFFFFDDC6)),
                    ),
                    child: InkWell(
                      key: ValueKey<String>('help670_$key'),
                      borderRadius: BorderRadius.circular(18),
                      onTap: () => setState(() => _topic = key),
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 54),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          child: Row(children: <Widget>[
                            Icon(icon, size: 24, color: AppColors.accentOn(context, color)),
                            const SizedBox(width: 12),
                            Expanded(child: Text('h670_$key'.tr, style: inter667(size: 15.5, weight: FontWeight.w600, color: D667.ink(context), height: 1.25))),
                            const Icon(Icons.chevron_right_rounded, size: 24, color: Color(0xFFE53715)),
                          ]),
                        ),
                      ),
                    ),
                  ),
                ),
            ] else ...<Widget>[
              Text('h670_label'.tr, style: inter667(size: 15, weight: FontWeight.w700, color: D667.ink(context))),
              const SizedBox(height: 8),
              TextField(
                key: const ValueKey<String>('help669_note'),
                controller: _note,
                readOnly: _busy, // garde le champ en place pendant l'envoi
                minLines: 3,
                maxLines: 5,
                maxLength: 500,
                textCapitalization: TextCapitalization.sentences,
                style: inter667(size: 16, color: D667.ink(context)),
                decoration: InputDecoration(
                  hintText: 'h670_hint'.tr,
                  hintMaxLines: 2,
                  hintStyle: inter667(size: 15, color: D667.soft(context)),
                  helperText: 'h670_joined'.tr,
                  helperMaxLines: 4,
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
                label: 'h670_send'.tr,
                icon: Icons.support_agent_rounded,
                accent: accent,
                loading: _busy,
                onTap: _busy ? null : _send,
              ),
              RexLinks667(accent: accent, links: <RexLink667>[
                RexLink667('h670_back'.tr, _busy ? null : () => setState(() { _topic = ''; _error = ''; }), key: const ValueKey<String>('help670_back')),
              ]),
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

/// 670 (pack V3) — la règle de contact, au-dessus du champ. Montrée seulement tant que le serveur masque les coordonnées
/// (avant une réservation payée, hors amis). Un appui la réduit à une ligne ou la rouvre ; elle est réduite d'office
/// clavier ouvert et sur un petit écran, pour laisser la place à la conversation.
class SafeNotice669 extends StatefulWidget {
  const SafeNotice669({super.key, this.keyboard = false, this.conversationId = ''});
  final bool keyboard;

  /// 671 — la règle se lit en entier à la première ouverture de CHAQUE conversation, puis se résume.
  final String conversationId;

  @override
  State<SafeNotice669> createState() => _SafeNotice669State();
}

class _SafeNotice669State extends State<SafeNotice669> {
  static const String _store = 'chat671_rule_seen';
  static const int _max = 200;

  List<String> get _read {
    final Object? raw = GetStorage().read<Object>(_store);
    return raw is List ? raw.map((Object? e) => '$e').toList() : <String>[];
  }

  void _write(bool folded) {
    final List<String> all = _read..remove(widget.conversationId);
    if (folded) all.insert(0, widget.conversationId);
    GetStorage().write(_store, all.take(_max).toList());
  }

  bool? _folded;

  bool get _stored {
    try {
      return _read.contains(widget.conversationId);
    } catch (_) {
      return false;
    }
  }

  @override
  void dispose() {
    // Lue une fois en entier : repliée la fois suivante (un appui la rouvre).
    if (_seen) {
      try {
        _write(true);
      } catch (_) {/* sans stockage */}
    }
    super.dispose();
  }

  bool _seen = false;

  void _toggle(bool folded) {
    setState(() => _folded = !folded);
    try {
      _write(!folded);
    } catch (_) {/* sans stockage : pour cet écran seulement */}
  }

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<bool>(
      valueListenable: chatPanelOpen670, builder: (BuildContext c, bool panel, _) => _rule(c, widget.keyboard || panel));

  Widget _rule(BuildContext context, bool tight) {
    // Plus la place pour écrire : la règle revient dès que le clavier se range.
    if (widget.keyboard && chatWriteRoom670(context) < 270) return const SizedBox.shrink();
    final bool dark = D667.dark(context);
    final bool small = MediaQuery.sizeOf(context).height < 740 || MediaQuery.textScalerOf(context).scale(10) > 12.5;
    final bool folded = tight || (_folded ?? (_stored || small));
    if (!folded) _seen = true;
    final Color ink = dark ? D667.inkDark : const Color(0xFF5A2410);
    final Color shield = dark ? const Color(0xFFFFB088) : const Color(0xFFC8460F);
    return Padding(
      key: const ValueKey<String>('safe669_notice'),
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 6),
      child: Semantics(
        button: !tight,
        expanded: !folded,
        child: Material(
          color: dark ? D667.cardDark : const Color(0xFFFFE9DB),
          borderRadius: BorderRadius.circular(18),
          child: InkWell(
            key: const ValueKey<String>('safe670_toggle'),
            borderRadius: BorderRadius.circular(18),
            onTap: tight ? null : () => _toggle(folded),
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: tight ? 34 : 44),
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 14, vertical: folded ? 6 : 10),
                child: Row(children: <Widget>[
                  ExcludeSemantics(child: Icon(Icons.verified_user_outlined, size: folded ? 18 : 28, color: shield)),
                  SizedBox(width: folded ? 8 : 12),
                  Expanded(
                    child: folded
                        ? Text('c671_safety'.tr, maxLines: 3, style: inter667(size: 12.5, weight: FontWeight.w600, color: ink, height: 1.25))
                        : Text.rich(
                            TextSpan(children: <InlineSpan>[
                              TextSpan(text: '${'c670_rule'.tr} '),
                              TextSpan(text: 'c670_keep'.tr, style: const TextStyle(fontWeight: FontWeight.w800)),
                            ]),
                            style: inter667(size: 13, weight: FontWeight.w500, color: ink, height: 1.35),
                          ),
                  ),
                  if (!tight)
                    ExcludeSemantics(
                        child: Icon(folded ? Icons.keyboard_arrow_down_rounded : Icons.keyboard_arrow_up_rounded, size: 26, color: ink)),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// 670 (pack V3) — « Aujourd'hui » entre deux filets.
class DayLine670 extends StatelessWidget {
  const DayLine670({super.key, required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    final Widget line = Expanded(child: Container(height: 1, color: D667.dark(context) ? D667.lineDark : const Color(0xFFF3D3C2)));
    final Widget paw = Icon(Icons.pets_rounded, size: 18, color: D667.dark(context) ? const Color(0xFF6B3320) : const Color(0xFFFFCDB0)); // 671
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      child: Row(children: <Widget>[
        const SizedBox(width: 26),
        paw,
        const SizedBox(width: 10),
        line,
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          child: Text(label, style: inter667(size: 13.5, weight: FontWeight.w600, color: D667.soft(context), height: 1.2)),
        ),
        line,
        const SizedBox(width: 10),
        paw,
        const SizedBox(width: 26),
      ]),
    );
  }
}

/// 676 — la réservation change ici : « Garde de Rex · tu es le gardien », à la couleur de MON rôle dans ce fil.
class ThreadLine676 extends StatelessWidget {
  const ThreadLine676({super.key, required this.label, required this.accent, this.walk = false});
  final String label;
  final Color accent;
  final bool walk;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Center(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(18)),
            child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
              Icon(walk ? Icons.directions_walk_rounded : Icons.pets_rounded, size: 17, color: D667.onTint(context, accent)),
              const SizedBox(width: 8),
              Flexible(child: Text(label, textAlign: TextAlign.center, style: inter667(size: 13.5, weight: FontWeight.w700, color: D667.onTint(context, accent), height: 1.25))),
            ]),
          ),
        ),
      );
}
