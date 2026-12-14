// 663 (PAM, lot ACCUEIL — Daniel, 12/12/2026 : « améliorer les alertes de l'accueil ») — LES WIDGETS.
//
//   · [MessagesCard663]    carte « N gardiens t'ont écrit » (validée par Daniel le 12/12) ;
//   · [MoreLines663]       « Aussi en attente » : les autres choses à faire, en lignes compactes cliquables
//                          (une seule grosse carte par accueil : la carte principale) ;
//   · [NewRequestAlert663] « Nouvelle promenade près de chez toi » : créneau, prix, distance, UN bouton ;
//   · [showUnreadSheet663] « Tes messages non lus » : les fils non lus d'abord, puis tous les messages.
//
// HABILLAGE SEULEMENT (kit ui661 : surfaces teintées du profil, aucun gris, aucun dégradé) : ces widgets ne
// lisent aucun contrôleur ; l'accueil leur donne les données déjà lues (dans son Obx) et les gestes.
import 'package:hopetsit/utils/app_colors.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/utils/home_priority663.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;
import 'package:hopetsit/widgets/todo_card661.dart' show Card661, Card661Text, Button661;
import 'package:hopetsit/widgets/ui661.dart';

/// Couleur du profil d'une personne (propriétaire rouge, gardien bleu, promeneur vert).
Color roleColor663(String role) {
  switch (role) {
    case 'walker':
      return const Color(0xFF078A3C);
    case 'owner':
      return const Color(0xFFE53715);
    default:
      return const Color(0xFF2B6AFD);
  }
}

IconData roleIcon663(String role) => role == 'walker'
    ? Icons.directions_walk_rounded
    : (role == 'owner' ? Icons.pets_rounded : Icons.home_rounded);

/// Garde ensemble les petits morceaux d'une ligne (« 15 h 30–16 h 30 », « 10 € », « 4,5 km ») : le texte ne
/// passe à la ligne qu'aux « · », jamais au milieu d'une heure ou d'un prix. Un morceau long (une date
/// entière, un nom de ville) garde ses espaces ordinaires. Pure.
String glue663(String s) => s
    .split(' · ')
    .map((String p) => p.length <= 18 ? p.replaceAll(' ', '\u00A0') : p)
    .join(' · ');

String _initial663(String name) {
  final t = name.trim();
  return t.isEmpty ? '•' : String.fromCharCode(t.runes.first).toUpperCase();
}

/// Visage d'une personne : sa photo, sinon son initiale, cerclée de la couleur de SON profil.
class WriterFace663 extends StatelessWidget {
  const WriterFace663({super.key, required this.writer, this.size = 36, this.ring});
  final UnreadWriter663 writer;
  final double size;

  /// Couleur du tour (défaut : la surface de la carte, pour des visages qui se chevauchent).
  final Color? ring;

  @override
  Widget build(BuildContext context) {
    final Color accent = roleColor663(writer.otherRole);
    final bool hasPhoto = writer.avatar.startsWith('http');
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: U661.quietFor(context, accent),
        border: Border.all(color: ring ?? accent, width: 2),
      ),
      clipBehavior: Clip.antiAlias,
      alignment: Alignment.center,
      child: hasPhoto
          ? Image(
              image: CachedNetworkImageProvider(writer.avatar, maxWidth: 160),
              width: size,
              height: size,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => _letter(context, accent),
            )
          : _letter(context, accent),
    );
  }

  Widget _letter(BuildContext context, Color accent) => Text(
        _initial663(writer.name),
        style: GoogleFonts.poppins(
          fontSize: size * 0.42,
          fontWeight: FontWeight.w600,
          height: 1,
          color: U661.accentDeep(context, accent),
        ).copyWith(fontFamilyFallback: cjkFontFallback),
      );
}

/// Jusqu'à 3 visages qui se chevauchent.
class WriterFaces663 extends StatelessWidget {
  const WriterFaces663({super.key, required this.writers, this.size = 32});
  final List<UnreadWriter663> writers;
  final double size;

  @override
  Widget build(BuildContext context) {
    final shown = writers.take(3).toList();
    if (shown.isEmpty) return const SizedBox.shrink();
    final double step = size * 0.68;
    return SizedBox(
      width: size + step * (shown.length - 1),
      height: size,
      child: Stack(
        children: <Widget>[
          for (int i = 0; i < shown.length; i++)
            PositionedDirectional(
              start: step * i,
              child: WriterFace663(writer: shown[i], size: size),
            ),
        ],
      ),
    );
  }
}

/// Carte « N gardiens t'ont écrit ». Un appui (carte ou bouton) : [onOpen].
class MessagesCard663 extends StatelessWidget {
  const MessagesCard663({
    super.key,
    required this.writers,
    required this.accent,
    required this.onOpen,
  });

  /// Les personnes non lues, déjà filtrées pour le profil affiché, la plus récente d'abord.
  final List<UnreadWriter663> writers;

  /// Couleur du profil de la personne qui regarde (bouton).
  final Color accent;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final t = unreadCardText663(writers, tr: (String k) => k.tr);
    return Card661(
      key: const ValueKey<String>('acc663_msg_card'),
      onTap: onOpen,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              Flexible(
                child: Pill661(
                  key: const ValueKey<String>('acc663_msg_chip'),
                  tone: Pill661Tone.todo,
                  icon: Icons.mark_chat_unread_rounded,
                  label: 'acc663_msg_chip'.tr,
                ),
              ),
              const SizedBox(width: 10),
              WriterFaces663(writers: writers),
            ],
          ),
          const SizedBox(height: 12),
          Card661Text(title: t.title, subtitle: t.sub),
          const SizedBox(height: 16),
          Button661(
            key: const ValueKey<String>('acc663_msg_cta'),
            label: t.cta,
            color: accent,
            onTap: onOpen,
          ),
        ],
      ),
    );
  }
}

/// Une ligne compacte de « Aussi en attente ».
class MoreLine663 {
  const MoreLine663({
    required this.id,
    required this.icon,
    required this.title,
    this.sub = '',
    required this.onTap,
    this.keep = false,
  });

  /// Vrai : la ligne n'est JAMAIS repliée derrière « Tout voir dans Réservations » (messages, candidats,
  /// nouvelle demande : on ne les retrouverait pas dans Réservations).
  final bool keep;

  /// Clé stable (`acc663_line_<id>`).
  final String id;
  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback onTap;
}

/// « Aussi en attente » : les autres choses à faire, une ligne chacune (icône, texte, chevron), dans UN
/// seul cadre. [max] lignes au plus ; s'il en reste, un lien vers Réservations ([onSeeAll]). Seules les
/// lignes de dossiers se replient : une ligne `keep` (messages, candidats…) reste toujours visible.
class MoreLines663 extends StatelessWidget {
  const MoreLines663({
    super.key,
    required this.lines,
    required this.accent,
    this.onSeeAll,
    this.max = 4,
  });
  final List<MoreLine663> lines;
  final Color accent;
  final VoidCallback? onSeeAll;
  final int max;

  @override
  Widget build(BuildContext context) {
    if (lines.isEmpty) return const SizedBox.shrink();
    // Rien de caché : les lignes `keep` sont toutes montrées ; les dossiers prennent la place qui reste.
    final int kept = lines.where((MoreLine663 l) => l.keep).length;
    int room = max - kept;
    final List<MoreLine663> shown = <MoreLine663>[];
    for (final MoreLine663 l in lines) {
      if (l.keep) {
        shown.add(l);
      } else if (room > 0) {
        shown.add(l);
        room--;
      }
    }
    final bool more = lines.length > shown.length && onSeeAll != null;
    return Column(
      key: const ValueKey<String>('acc663_more'),
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Padding(
          padding: const EdgeInsetsDirectional.only(start: 4, bottom: 8),
          child: Text(
            'acc663_more_title'.tr,
            style: T661.caption(context, color: U661.softFor(context, accent))
                .copyWith(fontWeight: FontWeight.w600),
          ),
        ),
        Card661u(
          padding: EdgeInsets.zero,
          borderColor: U661.lineFor(context, accent),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              for (int i = 0; i < shown.length; i++) ...<Widget>[
                if (i > 0)
                  Container(
                    height: 1,
                    margin: const EdgeInsetsDirectional.only(start: 60),
                    color: U661.lineFor(context, accent),
                  ),
                _Line663(line: shown[i], accent: accent),
              ],
            ],
          ),
        ),
        if (more)
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: Link661(
              key: const ValueKey<String>('acc663_more_all'),
              label: 'acc663_more_all'.tr,
              icon: Icons.arrow_forward_rounded,
              color: U661.accentDeep(context, accent),
              align: TextAlign.start,
              onTap: onSeeAll,
            ),
          ),
      ],
    );
  }
}

class _Line663 extends StatelessWidget {
  const _Line663({required this.line, required this.accent});
  final MoreLine663 line;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: line.sub.isEmpty ? line.title : '${line.title}. ${line.sub}',
      excludeSemantics: true,
      child: InkWell(
        key: ValueKey<String>('acc663_line_${line.id}'),
        onTap: line.onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 56),
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(14, 10, 10, 10),
            child: Row(
              children: <Widget>[
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: U661.quietFor(context, accent),
                  ),
                  child: Icon(line.icon, size: 18, color: U661.accentDeep(context, accent)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(line.title, style: T661.bodyStrong(context).copyWith(fontSize: 14.5, height: 1.3)),
                      if (line.sub.isNotEmpty) ...<Widget>[
                        const SizedBox(height: 2),
                        Text(glue663(line.sub), style: T661.caption(context)),
                      ],
                    ],
                  ),
                ),
                const SizedBox(width: 6),
                Icon(Icons.chevron_right_rounded, size: 22, color: U661.accentDeep(context, accent)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// « Nouvelle promenade près de chez toi » — dans l'en-tête coloré de l'accueil du gardien / promeneur.
///
/// Entière ([compact] faux) : pastille « Nouveau », titre, créneau, prix · distance · ville, et UN bouton
/// « Voir la demande ». [compact] (une autre action passe avant : la carte « À faire » garde le seul
/// bouton) : une ligne cliquable, sans bouton. [others] > 0 : « + 2 autres demandes près de chez toi ».
class NewRequestAlert663 extends StatelessWidget {
  const NewRequestAlert663({
    super.key,
    required this.walking,
    this.lead = '',
    this.slot = '',
    this.price = '',
    this.distance = '',
    this.city = '',
    this.others = 0,
    this.compact = false,
    required this.accent,
    required this.onOpen,
    this.onOthers,
  });

  final bool walking;

  /// « Départ dans 30 min » ('' si le départ n'est pas dans les 12 h).
  final String lead;

  /// « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h » ('' sans date).
  final String slot;
  final String price;
  final String distance;
  final String city;
  final int others;
  final bool compact;
  final Color accent;
  final VoidCallback onOpen;
  final VoidCallback? onOthers;

  String get _title => (walking ? 'acc663_new_walk' : 'acc663_new_sit').tr;

  /// Ligne du créneau : le délai d'abord quand le départ est proche, sinon le créneau ; sans date,
  /// « Dates à convenir ».
  String get _when => glue663(lead.isNotEmpty ? lead : (slot.isNotEmpty ? slot : 'acc663_new_dates_tbd'.tr));

  @override
  Widget build(BuildContext context) {
    final Color deep = U661.accentDeep(context, accent);
    // Surface de l'alerte, posée sur l'en-tête coloré : la couleur du profil très pâle, PLEINE (jamais
    // translucide, jamais neutre) — même dose que le fond d'écran du kit (écart des canaux ≥ 14 : zéro gris).
    final Color surface = U661.dark(context)
        ? Color.lerp(const Color(0xFF210702), accent, 0.20)!
        : AppColors.wash(accent, 0.11);
    final Color ink = U661.ink(context);
    final Color soft = U661.softFor(context, accent);
    final List<String> facts = <String>[price, distance, city].where((String x) => x.trim().isNotEmpty).toList();

    if (compact) {
      return Padding(
        padding: const EdgeInsets.only(top: 14),
        child: Material(
          key: const ValueKey<String>('acc663_new_compact'),
          color: surface,
          borderRadius: BorderRadius.circular(18),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onOpen,
            child: Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(12, 10, 8, 10),
              child: Row(
                children: <Widget>[
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: accent),
                    child: const Icon(Icons.notifications_active_rounded, size: 19, color: Colors.white),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Text(_title, style: T661.bodyStrong(context, color: ink).copyWith(fontSize: 14.5, height: 1.25)),
                        const SizedBox(height: 2),
                        Text(
                          glue663(<String>[_when, ...facts.take(2)].join(' · ')),
                          style: T661.caption(context, color: soft),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 4),
                  Icon(Icons.chevron_right_rounded, size: 22, color: deep),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Material(
        key: const ValueKey<String>('acc663_new_alert'),
        color: surface,
        borderRadius: BorderRadius.circular(20),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onOpen,
          child: Padding(
            padding: EdgeInsets.fromLTRB(16, 14, 16, others > 0 ? 6 : 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Pill661(
                  key: const ValueKey<String>('acc663_new_chip'),
                  tone: Pill661Tone.todo,
                  icon: Icons.notifications_active_rounded,
                  label: 'acc663_new_chip'.tr,
                ),
                const SizedBox(height: 10),
                Text(
                  _title,
                  key: const ValueKey<String>('acc663_new_title'),
                  style: T661.cardTitle(context).copyWith(fontSize: 18, height: 1.25, color: ink),
                ),
                const SizedBox(height: 8),
                _fact(context, Icons.schedule_rounded, _when, strong: true, color: ink, tint: deep,
                    key: const ValueKey<String>('acc663_new_when')),
                if (lead.isNotEmpty && slot.isNotEmpty)
                  Padding(
                    padding: const EdgeInsetsDirectional.only(start: 26, top: 2),
                    child: Text(glue663(slot),
                        key: const ValueKey<String>('acc663_new_slot'), style: T661.caption(context, color: soft)),
                  ),
                if (facts.isNotEmpty) ...<Widget>[
                  const SizedBox(height: 6),
                  _fact(
                    context,
                    price.isNotEmpty ? Icons.payments_outlined : Icons.place_outlined,
                    glue663(facts.join(' · ')),
                    strong: price.isNotEmpty,
                    color: ink,
                    tint: deep,
                    key: const ValueKey<String>('acc663_new_facts'),
                  ),
                ],
                const SizedBox(height: 14),
                Primary661(
                  key: const ValueKey<String>('acc663_new_cta'),
                  label: 'acc663_new_cta'.tr,
                  accent: accent,
                  onTap: onOpen,
                ),
                if (others > 0)
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: Link661(
                      key: const ValueKey<String>('acc663_new_others'),
                      label: others == 1
                          ? 'acc663_new_others_one'.tr
                          : 'acc663_new_others_n'.tr.replaceAll('{n}', '$others'),
                      color: deep,
                      align: TextAlign.start,
                      onTap: onOthers,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _fact(BuildContext context, IconData icon, String text,
      {required bool strong, required Color color, required Color tint, Key? key}) {
    return Row(
      key: key,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Padding(
          padding: const EdgeInsets.only(top: 2),
          child: Icon(icon, size: 18, color: tint),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: (strong ? T661.bodyStrong(context, color: color) : T661.body(context, color: color))
                .copyWith(fontSize: 15, height: 1.3),
          ),
        ),
      ],
    );
  }
}

/// « Tes messages non lus » : une ligne par personne non lue (la plus récente d'abord), puis l'accès à tous
/// les messages. [onOpen] ouvre le fil de la personne ; [onSeeAll] l'onglet Chat.
Future<void> showUnreadSheet663(
  BuildContext context, {
  required List<UnreadWriter663> writers,
  required Color accent,
  required void Function(UnreadWriter663 w) onOpen,
  required VoidCallback onSeeAll,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (BuildContext ctx) => UnreadSheet663(
      writers: writers,
      accent: accent,
      onOpen: (UnreadWriter663 w) {
        Navigator.of(ctx).pop();
        onOpen(w);
      },
      onSeeAll: () {
        Navigator.of(ctx).pop();
        onSeeAll();
      },
    ),
  );
}

class UnreadSheet663 extends StatelessWidget {
  const UnreadSheet663({
    super.key,
    required this.writers,
    required this.accent,
    required this.onOpen,
    required this.onSeeAll,
  });
  final List<UnreadWriter663> writers;
  final Color accent;
  final void Function(UnreadWriter663 w) onOpen;
  final VoidCallback onSeeAll;

  String _unread(int n) => n <= 1 ? 'acc663_unread_one'.tr : 'acc663_unread_n'.tr.replaceAll('{n}', '$n');

  String _role(String r) =>
      (r == 'walker' ? 'role_walker' : (r == 'owner' ? 'role_owner' : 'role_sitter')).tr;

  @override
  Widget build(BuildContext context) {
    final double maxH = MediaQuery.of(context).size.height * 0.78;
    return SafeArea(
      top: false,
      child: Container(
        key: const ValueKey<String>('acc663_sheet'),
        constraints: BoxConstraints(maxHeight: maxH),
        decoration: BoxDecoration(
          color: U661.bg(context, accent: accent),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Center(
              child: Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(top: 10, bottom: 6),
                decoration: BoxDecoration(
                  color: U661.lineFor(context, accent),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: Text('acc663_sheet_title'.tr, style: T661.screenTitle(context).copyWith(fontSize: 20)),
            ),
            Flexible(
              child: ListView.separated(
                shrinkWrap: true,
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 4),
                itemCount: writers.length,
                separatorBuilder: (_, __) => const SizedBox(height: 8),
                itemBuilder: (BuildContext c, int i) {
                  final w = writers[i];
                  final Color wa = roleColor663(w.otherRole);
                  final String name = w.name.trim().isNotEmpty ? w.name.trim() : _role(w.otherRole);
                  return Card661u(
                    key: ValueKey<String>('acc663_sheet_${w.conversationId}'),
                    onTap: () => onOpen(w),
                    padding: const EdgeInsetsDirectional.fromSTEB(12, 10, 8, 10),
                    borderColor: U661.lineFor(context, wa),
                    child: Row(
                      children: <Widget>[
                        WriterFace663(writer: w, size: 44, ring: wa),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: <Widget>[
                              Text(name, style: T661.bodyStrong(context)),
                              const SizedBox(height: 2),
                              Text(
                                '${_role(w.otherRole)} · ${_unread(w.unread)}',
                                style: T661.caption(context, color: U661.accentDeep(context, wa)),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          width: 10,
                          height: 10,
                          margin: const EdgeInsets.symmetric(horizontal: 6),
                          decoration: BoxDecoration(shape: BoxShape.circle, color: accent),
                        ),
                        Icon(Icons.chevron_right_rounded, size: 22, color: U661.accentDeep(context, accent)),
                      ],
                    ),
                  );
                },
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: Secondary661(
                key: const ValueKey<String>('acc663_sheet_all'),
                label: 'acc663_sheet_all'.tr,
                accent: accent,
                onTap: onSeeAll,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
