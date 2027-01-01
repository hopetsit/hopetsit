// 676 (point 8 de Daniel, 23/12) — UNE règle, dans les 3 rôles : toucher la photo ou le nom d'une personne ouvre sa
// fiche, sans passer par « Voir le profil ». Écrire, garder, noter, bloquer restent sur leur propre bouton.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/map/pawmap_member_profile_route.dart';

/// Un nom de route par PERSONNE : sans lui, GetX les nomme toutes « /Widget » et refuse d'ouvrir une fiche par-dessus une autre
/// (ou par-dessus tout écran ouvert sous le même nom). Même personne : même nom, donc une seule fiche, double appui compris.
/// Le journal des écrans coupe au « ? » : il garde le nom de l'écran, jamais l'identifiant. Ni prénom ni photo ici.
String profileRouteName676(String id, String role) {
  final String screen = switch (role.trim().toLowerCase()) {
    'walker' => 'WalkerDetailScreen',
    'sitter' => 'ServiceProviderDetailScreen',
    _ => 'OwnerProfileViewScreen',
  };
  return '/$screen?id=${Uri.encodeQueryComponent(id.trim())}';
}

/// Ouvre la fiche de la personne [id], selon SON rôle. Sans effet quand on ne sait pas qui c'est.
void openProfile676({required String id, required String role, String name = '', String avatar = ''}) {
  if (id.trim().isEmpty) return;
  Get.to(
    () => pawMapMemberProfilePage(id: id.trim(), role: role, name: name.trim(), avatar: avatar.trim()),
    routeName: profileRouteName676(id, role),
  );
}

/// Rend [child] (une photo, un nom) touchable sans rien changer à son dessin. Inerte sans identifiant.
class ProfileTap676 extends StatelessWidget {
  const ProfileTap676({super.key, required this.id, required this.role, required this.child, this.name = '', this.avatar = ''});
  final String id;
  final String role;
  final String name;
  final String avatar;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (id.trim().isEmpty) return child;
    return Semantics(
      button: true,
      hint: 'common_view_profile'.tr,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => openProfile676(id: id, role: role, name: name, avatar: avatar),
        child: child,
      ),
    );
  }
}
