// 676 (point 10, Daniel : « une seule conversation entre deux personnes, qui s'adapte selon les rôles ») — la PAIRE.
//
// En base, deux personnes gardent un FIL par sens (« A propriétaire, B gardien » et l'inverse, parfois un fil ami) :
// chacun a ses rôles, son compteur, ses verrous. L'écran n'en montre qu'UN. Ce fichier tient le lien entre les deux :
//   · on LIT tous les fils ensemble ;
//   · on ÉCRIT dans un vrai fil ([ChatPair676.writeId], dit par le serveur) ;
//   · on AGIT avec l'identifiant DU MESSAGE, jamais avec celui de la ligne ;
//   · le rôle montré est MON rôle dans ce fil, jamais le rôle connecté.
// Contrat : `~/hopetsit-social/build_676/contrat_conversations.md`.
//
// Interrupteur du serveur éteint, ou serveur plus ancien : aucune paire n'est enregistrée, [ChatPairs676.same] compare
// deux identifiants comme avant, et l'app fait EXACTEMENT ce que fait la 675.
import 'package:get/get.dart';
import 'package:hopetsit/utils/de_nom667.dart';

String _s(dynamic v) => v == null ? '' : v.toString().trim();

/// La demande dont parle un fil, pour le petit séparateur.
class ChatSubject676 {
  const ChatSubject676({this.serviceType = '', this.petNames = const <String>[], this.bookingId = ''});
  final String serviceType;
  final List<String> petNames;
  final String bookingId;

  static ChatSubject676? tryParse(dynamic v) {
    if (v is! Map) return null;
    return ChatSubject676(
      serviceType: _s(v['serviceType']),
      petNames: v['petNames'] is List ? <String>[for (final dynamic p in v['petNames'] as List) if (_s(p).isNotEmpty) _s(p)] : const <String>[],
      bookingId: _s(v['bookingId']),
    );
  }
}

/// Un vrai fil de la paire, vu par moi.
class ChatThread676 {
  ChatThread676({
    required this.id,
    this.kind = 'booking',
    this.viewerSide = '',
    this.viewerRole = '',
    this.otherRole = '',
    this.otherId = '',
    this.unread = 0,
    Set<String> aliases = const <String>{},
    this.subject,
    this.safeNotice = false,
  }) : aliases = <String>{...aliases};

  final String id;
  final String kind;

  /// `owner` | `provider` | `participant` (fil ami) : MON côté dans ce fil.
  final String viewerSide;

  /// `owner` | `sitter` | `walker` : mon profil dans ce fil.
  final String viewerRole;
  final String otherRole;
  final String otherId;
  int unread;
  final Set<String> aliases;
  ChatSubject676? subject;
  bool safeNotice;

  bool get isFriend => kind == 'friend' || viewerSide == 'participant';
  bool holds(String anyId) => anyId == id || aliases.contains(anyId);

  static ChatThread676? tryParse(dynamic v) {
    if (v is! Map || _s(v['conversationId']).isEmpty) return null;
    return ChatThread676(
      id: _s(v['conversationId']),
      kind: _s(v['kind']).isEmpty ? 'booking' : _s(v['kind']),
      viewerSide: _s(v['viewerSide']).toLowerCase(),
      viewerRole: _s(v['viewerRole']).toLowerCase(),
      otherRole: _s(v['otherRole']).toLowerCase(),
      otherId: _s(v['otherId']),
      unread: v['unreadCount'] is num ? (v['unreadCount'] as num).toInt() : 0,
      aliases: v['aliases'] is List ? <String>{for (final dynamic a in v['aliases'] as List) if (_s(a).isNotEmpty) _s(a)} : const <String>{},
      subject: ChatSubject676.tryParse(v['subject']),
      safeNotice: v['safeNotice669'] == true,
    );
  }
}

/// Tous les fils entre moi et UNE personne.
class ChatPair676 {
  ChatPair676({required this.threads, this.myIds = const <String>{}, String mainId = '', String writeId = ''})
      : mainId = mainId.isNotEmpty ? mainId : (threads.isEmpty ? '' : threads.first.id),
        _writeId = writeId,
        lastId = mainId.isNotEmpty ? mainId : (threads.isEmpty ? '' : threads.first.id);

  /// Du fil le plus récent au plus ancien.
  final List<ChatThread676> threads;
  final Set<String> myIds;

  /// Le fil le plus récent.
  final String mainId;
  String _writeId;

  /// Le fil du DERNIER message connu (coches de la liste).
  String lastId;

  /// Le fil où écrire : celui de la demande montrée ; tant que le serveur ne l'a pas dit, le plus récent.
  String get writeId => _writeId.isNotEmpty ? _writeId : mainId;
  bool get writeKnown => _writeId.isNotEmpty;

  List<String> get ids => <String>[for (final ChatThread676 t in threads) t.id];
  int get unread => threads.fold(0, (int n, ChatThread676 t) => n + t.unread);
  bool get many => threads.length > 1;

  /// Le fil qui porte cet identifiant (ou cet ancien identifiant).
  ChatThread676? thread(String anyId) {
    if (anyId.isEmpty) return null;
    for (final ChatThread676 t in threads) {
      if (t.holds(anyId)) return t;
    }
    return null;
  }

  bool holds(String anyId) => thread(anyId) != null;

  /// Identifiant actuel du fil ; [anyId] rendu tel quel s'il n'est pas de la paire.
  String canonical(String anyId) => thread(anyId)?.id ?? anyId;

  /// Lit une ligne de la liste, ou la réponse des messages. null = vue par personne absente.
  static ChatPair676? tryParse(dynamic v, {Set<String> myIds = const <String>{}}) {
    if (v is! Map || v['threads'] is! List) return null;
    final List<ChatThread676> threads = <ChatThread676>[for (final dynamic t in v['threads'] as List) ?ChatThread676.tryParse(t)];
    if (threads.isEmpty) return null;
    final Set<String> mine = v['myIds'] is List ? <String>{for (final dynamic i in v['myIds'] as List) _s(i)} : myIds;
    final String main = _s(v['mainThreadId']);
    return ChatPair676(threads: threads, myIds: mine, mainId: threads.any((ChatThread676 t) => t.id == main) ? main : '');
  }
}

/// Les paires connues de cet appareil. Vide = vue par personne éteinte.
class ChatPairs676 {
  ChatPairs676._();

  static final List<ChatPair676> _all = <ChatPair676>[];

  /// À lire dans un `Obx` : change quand une paire, son fil d'écriture ou ses sujets changent.
  static final RxInt tick = 0.obs;

  /// La conversation à l'écran ('' = aucune) : posée par l'écran de discussion.
  static String openId = '';

  static ChatPair676? of(String anyId) {
    if (anyId.isEmpty) return null;
    for (final ChatPair676 p in _all) {
      if (p.holds(anyId)) return p;
    }
    return null;
  }

  /// Même conversation à l'écran ? Sans paire connue : deux identifiants égaux, comme avant.
  static bool same(String a, String b) => a == b || (a.isNotEmpty && b.isNotEmpty && (of(a)?.holds(b) ?? false));

  /// Cet identifiant est-il celui de la conversation à l'écran ? (notifications : ne pas sonner pour ce qu'on lit)
  static bool isOpen(String id) => openId.isNotEmpty && id.isNotEmpty && same(openId, id);

  /// Le fil où écrire pour la conversation [id] ; [id] lui-même sans vue par personne.
  static String writeOf(String id) => of(id)?.writeId ?? id;

  /// Pose (ou remplace) une paire, en gardant ce que seul le contexte sait : fil d'écriture, sujets, règle des numéros.
  static ChatPair676 put(ChatPair676 p) {
    for (final ChatPair676 old in _all.where((ChatPair676 o) => o.threads.any((ChatThread676 t) => p.holds(t.id))).toList()) {
      if (p._writeId.isEmpty && p.holds(old._writeId)) p._writeId = p.canonical(old._writeId);
      for (final ChatThread676 t in p.threads) {
        final ChatThread676? o = old.thread(t.id);
        if (o != null) t.aliases.addAll(o.aliases); // l'écran peut porter un identifiant que le serveur ne redit plus
        t.subject ??= o?.subject;
        t.safeNotice = t.safeNotice || (o?.safeNotice ?? false);
      }
      _all.remove(old);
    }
    _all.add(p);
    tick.value++;
    return p;
  }

  /// La liste vient d'être relue : elle fait foi. La conversation à l'écran reste connue même si sa ligne a disparu.
  static void replaceAll(List<ChatPair676> pairs) {
    final ChatPair676? open = of(openId);
    _all.removeWhere((ChatPair676 o) => !identical(o, open) && !pairs.any((ChatPair676 p) => o.threads.any((ChatThread676 t) => p.holds(t.id))));
    pairs.forEach(put);
  }

  /// Toute la conversation est effacée chez moi.
  static void forget(String id) {
    final ChatPair676? p = of(id);
    if (p != null && _all.remove(p)) tick.value++;
  }

  static void clear() {
    if (_all.isEmpty) return;
    _all.clear();
    tick.value++;
  }

  /// Réponse du contexte : où écrire, et de quoi parle chaque fil.
  static void applyContext(String anyId, dynamic res) {
    if (res is! Map || _s(res['par']) != 'personne') return;
    final ChatPair676? fresh = ChatPair676.tryParse(res, myIds: of(anyId)?.myIds ?? const <String>{});
    if (fresh == null) return;
    final ChatPair676? old = of(anyId);
    for (final ChatThread676 t in fresh.threads) {
      t.unread = old?.thread(t.id)?.unread ?? t.unread;
      t.aliases.addAll(old?.thread(t.id)?.aliases ?? const <String>{});
    }
    final String write = _s(res['writeThreadId']);
    if (fresh.holds(write)) fresh._writeId = fresh.canonical(write);
    _all.removeWhere((ChatPair676 o) => o.threads.any((ChatThread676 t) => fresh.holds(t.id)));
    if (old != null) fresh.lastId = fresh.canonical(old.lastId);
    _all.add(fresh);
    tick.value++;
  }

  /// Un seul fil a été effacé (autre appareil, app plus ancienne) : il sort de la paire. Vrai s'il reste des fils.
  static bool drop(String id) {
    final ChatPair676? p = of(id);
    if (p == null) return false;
    final ChatThread676 gone = p.thread(id)!;
    p.threads.remove(gone);
    if (p.threads.isEmpty) {
      _all.remove(p);
      tick.value++;
      return false;
    }
    final ChatPair676 rest = ChatPair676(threads: p.threads, myIds: p.myIds, writeId: p.holds(p._writeId) ? p._writeId : '');
    // L'écran peut encore porter l'identifiant du fil effacé : il mène désormais au reste de la conversation.
    rest.threads.first.aliases.addAll(<String>{gone.id, ...gone.aliases});
    _all.remove(p);
    _all.add(rest);
    tick.value++;
    return true;
  }
}

/// Un endroit du fil où la réservation change : le petit séparateur s'y dessine. Pure.
bool threadChanges676(String older, String current) => current.isNotEmpty && older != current;

/// Le fil dont parle l'écran pour la conversation [id] : celui de la demande montrée. null sans vue par personne.
ChatThread676? shownThread676(String id) {
  final ChatPair676? p = ChatPairs676.of(id);
  return p?.thread(p.writeId);
}

/// « Garde de Rex · tu es le gardien ». Pure (hors `.tr`).
String separatorText676(ChatThread676 t) {
  if (t.isFriend) return 'c676_friends'.tr;
  final ChatSubject676? s = t.subject;
  final bool walk = s == null || s.serviceType.isEmpty
      ? t.viewerRole == 'walker' || t.otherRole == 'walker'
      : s.serviceType.toLowerCase().contains('walk');
  final List<String> pets = s?.petNames ?? const <String>[];
  final String pet = pets.length < 2 ? (pets.isEmpty ? '' : pets.first) : 'c0812_and'.tr.replaceAll('{a}', pets.sublist(0, pets.length - 1).join(', ')).replaceAll('{b}', pets.last);
  final String what = pet.isEmpty ? (walk ? 'c676_walk0' : 'c676_care0').tr : (walk ? 'c676_walk' : 'c676_care').tr.nom667('{pet}', pet);
  return '$what · ${youAre676(t.viewerRole)}';
}

String _role676(String role) => const <String>{'sitter', 'walker'}.contains(role) ? role : 'owner';

/// « tu es le gardien ».
String youAre676(String role) => 'c676_you_${_role676(role)}'.tr;

/// « Passer en gardien ».
String goRole676(String role) => 'c676_go_${_role676(role)}'.tr;
