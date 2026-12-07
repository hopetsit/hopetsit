// 657 (raccord 7) — point d'entrée COMMUN des sélecteurs de photo qui
// n'avaient pas de banc : photo de profil des 3 rôles (en-tête du profil,
// écran « Modifier le profil », rappel « Ajoute ta photo », inscription) et
// photos d'une demande publiée.
//
// Pourquoi : le sélecteur de photos d'Apple est une fenêtre du système, non
// pilotable au simulateur ; l'ajout et le remplacement de la photo de profil
// n'ont donc jamais pu être rejoués avant une publication. La 656 avait posé
// le même mécanisme pour la galerie de l'animal (`debugNextImage656`).
//
// Règle : en version publiée, [pickImageOrBench657] et
// [pickMultiImageOrBench657] appellent le sélecteur reçu, et rien d'autre.
// Tout ce qui touche à la file de banc est derrière la constante de
// compilation `kReleaseMode` : en release, ces branches sont du code mort
// (retirées à la compilation) et la file ne peut ni se remplir ni se lire.
// La file n'est remplie que par `lib/dev/dev_remote607.dart`, lui-même lancé
// par `main.dart` sous `!kReleaseMode` + clé locale `hps_dev_remote`.
import 'dart:io';

import 'package:flutter/foundation.dart' show kReleaseMode;
import 'package:image_picker/image_picker.dart' show XFile;

/// À quel sélecteur une image de banc est destinée. `any` = le prochain
/// sélecteur appelé, quel qu'il soit.
enum BenchPick657 { any, profile, request }

/// Lit « profile », « request » (ou « demande ») ; tout le reste = `any`.
BenchPick657 benchPickFromName657(String? name) {
  switch ((name ?? '').trim().toLowerCase()) {
    case 'profile':
    case 'profil':
      return BenchPick657.profile;
    case 'request':
    case 'demande':
      return BenchPick657.request;
    default:
      return BenchPick657.any;
  }
}

/// File des images déposées par le pilote de banc. Jamais remplie ni lue par
/// une version publiée.
class BenchImages657 {
  BenchImages657._();

  static final List<({BenchPick657 target, File file})> _queue =
      <({BenchPick657 target, File file})>[];

  /// Dépose [file] pour le prochain sélecteur [target]. Rend faux (et ne
  /// garde rien) en version publiée.
  static bool put(File file, {BenchPick657 target = BenchPick657.any}) {
    if (kReleaseMode) return false;
    _queue.add((target: target, file: file));
    return true;
  }

  /// Vide la file.
  static void clear() {
    if (kReleaseMode) return;
    _queue.clear();
  }

  /// Nombre d'images en attente (0 en version publiée).
  static int get pending {
    if (kReleaseMode) return 0;
    return _queue.length;
  }

  /// Première image destinée à [target] (ou à `any`), retirée de la file.
  static File? _take(BenchPick657 target) {
    if (kReleaseMode) return null;
    for (int i = 0; i < _queue.length; i++) {
      final ({BenchPick657 target, File file}) e = _queue[i];
      if (e.target == BenchPick657.any || e.target == target) {
        _queue.removeAt(i);
        return e.file;
      }
    }
    return null;
  }

  /// Toutes les images destinées à [target] (ou à `any`), retirées de la file.
  static List<File> _takeAll(BenchPick657 target) {
    if (kReleaseMode) return const <File>[];
    final List<File> out = <File>[];
    _queue.removeWhere((({BenchPick657 target, File file}) e) {
      final bool mine = e.target == BenchPick657.any || e.target == target;
      if (mine) out.add(e.file);
      return mine;
    });
    return out;
  }
}

/// Sélecteur d'UNE photo. [pick] est l'appel d'origine du sélecteur du
/// système, inchangé (source, qualité, taille) : c'est lui qui s'exécute,
/// sauf hors release quand le pilote de banc a déposé une image pour
/// [target] — elle est alors rendue à sa place, une seule fois.
Future<XFile?> pickImageOrBench657(
  BenchPick657 target,
  Future<XFile?> Function() pick,
) async {
  if (!kReleaseMode) {
    final File? forced = BenchImages657._take(target);
    if (forced != null) return XFile(forced.path);
  }
  return pick();
}

/// Sélecteur de PLUSIEURS photos (demande publiée). Même règle : hors
/// release, toutes les images de banc destinées à [target] sont rendues à la
/// place du sélecteur du système.
Future<List<XFile>> pickMultiImageOrBench657(
  BenchPick657 target,
  Future<List<XFile>> Function() pick,
) async {
  if (!kReleaseMode) {
    final List<File> forced = BenchImages657._takeAll(target);
    if (forced.isNotEmpty) {
      return forced.map((File f) => XFile(f.path)).toList();
    }
  }
  return pick();
}
