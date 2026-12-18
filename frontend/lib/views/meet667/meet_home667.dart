// 667 — la rencontre gratuite HORS de la conversation : sur l'accueil des deux
// personnes (une seule carte, la plus utile) et dans Réservations ›
// Rendez-vous (toutes, sous leur propre titre, jamais mêlées aux prestations
// payées). Interrupteur éteint ou aucune rencontre : rien du tout.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart';

/// Les rencontres du profil ACTIF (la même personne peut avoir 3 profils). Pure.
List<PreMeet667> meetsForRole667(Iterable<PreMeet667> all, String role) => <PreMeet667>[
      for (final PreMeet667 m in all)
        if (role == 'sitter' || role == 'walker' ? (!m.isOwner && m.providerRole == role) : m.isOwner) m,
    ]..sort((PreMeet667 a, PreMeet667 b) => a.startAt.compareTo(b.startAt));

/// Combien attendent MA réponse (pastille de l'onglet). À lire dans un Obx.
int meetsToAnswer667(String role) =>
    PreMeetStore667.enabled.value ? meetsForRole667(PreMeetStore667.mine, role).where((PreMeet667 m) => m.myTurn).length : 0;

/// L'autre personne, telle que la donne `/pre-meet667/mine`.
MeetPeer667 meetPeerOf667(PreMeet667 m) => MeetPeer667(
      name: m.otherName,
      image: m.otherPhoto,
      id: m.otherId,
      role: m.otherRole.isNotEmpty ? m.otherRole : (m.isOwner ? m.providerRole : 'owner'),
    );

Widget _card(PreMeet667 m, Color accent) => MeetCard667(
      key: ValueKey<String>('meet667_out_${m.id}'),
      meet: m,
      peer: meetPeerOf667(m),
      accent: accent,
      thread: false,
      onChanged: () => unawaited(PreMeetStore667.loadMine()),
      onOpenChat: () => unawaited(DeepLinkService.instance.openRoute('/chat/${m.conversationId}')),
    );

/// La carte de l'accueil. [padding] seulement quand il y a une carte.
class MeetHome667 extends StatefulWidget {
  const MeetHome667({super.key, required this.role, required this.accent, this.padding = EdgeInsets.zero});
  final String role;
  final Color accent;
  final EdgeInsetsGeometry padding;

  @override
  State<MeetHome667> createState() => _MeetHome667State();
}

class _MeetHome667State extends State<MeetHome667> {
  @override
  void initState() {
    super.initState();
    unawaited(PreMeetStore667.loadMine());
  }

  @override
  Widget build(BuildContext context) => Obx(() {
        final bool on = PreMeetStore667.enabled.value;
        final PreMeet667? m = pickHomeMeet667(meetsForRole667(PreMeetStore667.mine.toList(), widget.role));
        if (!on || m == null) return const SizedBox.shrink();
        return Padding(padding: widget.padding, child: _card(m, widget.accent));
      });
}

/// Les cartes de « Rendez-vous » (le titre est posé par la page).
List<Widget> meetCards667(List<PreMeet667> l, Color accent) => <Widget>[
      for (final PreMeet667 m in l) Padding(padding: const EdgeInsets.only(bottom: 14), child: _card(m, accent)),
    ];
