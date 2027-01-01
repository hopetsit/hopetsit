// v605 (ZOE, 30/09/2026) — Daniel (vocal) : « quand je suis dans le chat, si
// je clique sur ton nom, si je suis ton ami, que je puisse voir ta position en
// direct sur la carte ».
//
// Appui sur le NOM ou la PHOTO de l'en-tête d'une discussion (propriétaire,
// gardien, promeneur) :
//   · AMI (amitié acceptée, n'importe lequel de ses rôles — même source que la
//     PawMap : `FriendController.friends` / `FriendProfile.matchesId`, qui
//     couvre `personIds`) → ONGLET PawMap du menu (menu jamais masqué), même
//     chemin que la liste d'amis (`pawMapFriendFocusFor` → `openPawMapOnFriend`) :
//       - en direct (couche amis : partage actif, n'importe lequel de ses
//         ids) → la carte vole sur lui et le SUIT ;
//       - sinon → centrée sur sa position de profil (floutée, rayon approxKm) ;
//       - « Masqué » / sans position → pastille « Cet ami n'est pas visible
//         sur la carte », pas de changement d'onglet ;
//   · PAS AMI → comportement inchangé depuis v569 : fiche « Ajouter en ami /
//     Bloquer » (`showChatPeerSheet`).

import 'package:flutter/widgets.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/friends/tabs/friends_ui.dart';
import 'package:hopetsit/views/map/pawmap_friend_focus.dart';

/// Ce qu'a fait l'appui sur l'en-tête (lu par les tests).
enum ChatPeerTapOutcome { none, profile }

/// Correspondant (id + rôle) de [conversationId] ; vide si inconnu.
({String id, String role}) chatPeerOf(ChatSession session, String conversationId) {
  // 676 — dans la réservation montrée, pas dans la plus récente.
  final ChatThread676? t = shownThread676(conversationId);
  if (t != null && t.otherId.isNotEmpty) return (id: t.otherId, role: t.otherRole);
  for (final c in session.conversationsRx) {
    if (ChatPairs676.same(c.id, conversationId)) return (id: c.contactId, role: c.contactRole);
  }
  return (id: '', role: '');
}

/// Profil de l'AMI [peerId] (amitié acceptée, tous ses rôles) ; null sinon.
FriendProfile? chatPeerFriend(Iterable<Friendship> friends, String peerId) {
  if (peerId.trim().isEmpty) return null;
  for (final f in friends) {
    final o = f.other;
    if (f.status == 'accepted' && o != null && o.matchesId(peerId)) return o;
  }
  return null;
}

/// 676 — cette personne est-elle mon amie ? Liste pas encore lue : non. À lire dans un `Obx`.
bool chatIsFriend676(String peerId) =>
    Get.isRegistered<FriendController>() && chatPeerFriend(Get.find<FriendController>().friends, peerId) != null;

/// 610 — le correspondant [peerId] partage-t-il sa position EN DIRECT
/// (partage actif, signal < 10 min) ? Cherche aussi dans ses autres rôles.
bool chatPeerIsLive(String peerId, Map<String, FriendPosition> positions) {
  if (peerId.trim().isEmpty) return false;
  FriendPosition? fp = positions[peerId];
  if (fp == null) {
    for (final p in positions.values) {
      if (p.personIds.contains(peerId)) {
        fp = p;
        break;
      }
    }
  }
  return fp != null && fp.liveState != FriendLiveState.seen;
}

/// Appui sur le nom ou la photo de quelqu'un dans les messages : SA FICHE, selon son rôle, ami ou pas.
///
/// 676 (Daniel, 23/12 : « la photo ouvre le profil, partout ») — avant : la carte pour un ami (605), une feuille pour les
/// autres. « Voir sur la carte » a son bouton ([openFriendOnMap676]), la feuille reste sur « ••• ».
ChatPeerTapOutcome onChatPeerTap({
  required ChatSession session,
  required String conversationId,
  required String contactName,
  required String contactImage,
}) {
  final peer = chatPeerOf(session, conversationId);
  if (peer.id.isEmpty) return ChatPeerTapOutcome.none;
  openProfile676(id: peer.id, role: peer.role, name: contactName, avatar: contactImage);
  return ChatPeerTapOutcome.profile;
}

/// « Voir sur la carte » un AMI : son direct s'il partage, sinon sa position de profil floutée (605, inchangé).
void openFriendOnMap676(BuildContext? context, Iterable<Friendship> friends, String peerId, {String image = ''}) {
  final FriendProfile? friend = chatPeerFriend(friends, peerId);
  if (friend == null) return;
  // Même cible que la liste d'amis (couche amis 587) ; jamais une position exacte hors direct.
  final FriendProfile profile = friend.copyWith(avatar: friend.avatar.isEmpty ? image : null);
  final LiveMapService? live = Get.isRegistered<LiveMapService>() ? Get.find<LiveMapService>() : null;
  final focus = pawMapFriendFocusFor(profile,
      live: pawMapLivePositionOf(profile, live?.friendPositions ?? const <String, FriendPosition>{}));
  if (focus == null) {
    showFriendNotOnMap(context != null && context.mounted ? context : null);
  } else {
    openPawMapOnFriend(focus);
  }
}
