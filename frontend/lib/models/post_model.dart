import 'package:hopetsit/utils/post_price_estimator.dart' show ServerBilling667;
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/provider_distance655.dart' show serverKm655;
import 'dart:convert';

import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/json_safe655.dart';

class PostModel {
  final String id;
  final String postType;
  final String body;
  final DateTime? startDate;
  final DateTime? endDate;
  /// v575 — audit P1-7 : durée de promenade CHOISIE par le propriétaire
  /// (multiple de 15, 15–300 min). `null` sur les annonces antérieures : le
  /// prestataire retombe alors sur la déduction fin − début.
  final int? walkDurationMinutes;
  final List<String> serviceTypes;
  /// 620 — mode de dates : `exact` | `approx` | `tbd` (« dates à prévoir » :
  /// aucune date, les candidats donnent leur tarif à l'unité). Une ancienne
  /// annonce sans le champ vaut `exact` si elle a ses deux dates, sinon `tbd`.
  final String dateMode;
  /// 620 — visite à domicile : 1 ou 2 visites par jour (null sinon).
  final int? visitsPerDay;
  final String? houseSittingVenue;
  /// Sprint 5 / v435 — lieu de garde choisi par l'owner :
  /// 'at_owner' | 'at_sitter' | 'both'. Affiché sur la carte d'annonce.
  final String? serviceLocation;
  /// 667 — le propriétaire a vraiment choisi ce lieu (sinon valeur par défaut).
  final bool placeChosen667;
  /// v587 (point 8) — adresse / quartier du point de rendez-vous (promenade).
  final String? meetingPoint;
  /// BOB 06/12 — lieu de RDV masqué par le serveur (promeneur sans réservation payée).
  final bool meetingPointHidden655;
  /// v587 (budget, option A de Daniel) — « Mon budget » facultatif saisi par le
  /// propriétaire (0 = aucun) et sa devise.
  final double budget;
  final String budgetCurrency;
  /// 661 — le serveur marque `ownerPriceFixed: true` quand ce budget est le PRIX
  /// FIXÉ par le propriétaire : c'est alors ce que touche le prestataire.
  final bool ownerPriceFixed;
  /// Lot 9 (BOB B) — distance PUBLIQUE demande ↔ profil du prestataire qui
  /// lit (posée par le serveur, la même que chez le propriétaire) ; null si
  /// absente (lecteur propriétaire, ancien serveur).
  final double? distanceKm655;
  /// 1011 — horaires souhaités (« HH:MM », 24 h ; '' = pas d'horaire) et
  /// « je n'ai pas de voiture » (le gardien vient ou vient chercher l'animal).
  final String timeFrom;
  final String timeTo;
  final bool ownerNoCar;
  /// 650c — marqueur du serveur « date seule » : `true` = `startDate` /
  /// `endDate` sont des JOURS écrits à minuit UTC (parcours court, site, pub) ;
  /// `false` = elles portent une vraie heure ; `null` = inconnu (ancien
  /// serveur, ancienne demande) → l'app déduit comme avant.
  final bool? dayOnly;
  /// 650f — jours du calendrier « AAAA-MM-JJ » au lieu de la garde, rendus
  /// par le serveur ('' = inconnu) : ils priment sur toute déduction.
  final String startDay;
  final String endDay;
  /// 639 — « Je fournis la nourriture » : `true`, `false`, ou `null` quand le
  /// propriétaire n'a rien précisé (ou ancien serveur) → rien à afficher.
  final bool? foodProvided;
  final String? petId;
  /// v441 — ids des animaux sélectionnés pour l'annonce (multi-animaux). Sert
  /// au pré-remplissage du formulaire « Modifier » côté owner.
  final List<String> petIds;
  /// v600 NEO — demande publiée SANS fiche animal : nombre + espèces
  /// (clés du site : dog / cat / nac / bird / reptile / other). 0 / vide sur
  /// les annonces qui passent par petIds.
  final int animalCount;
  final List<String> animalTypes;
  final PostLocation? location;
  final String notes;
  /// v441 — toggle « Afficher le caractère des animaux » de l'annonce.
  /// Persisté côté backend (défaut true) ; pré-rempli en mode édition.
  final bool showAnimalCharacter;
  final List<PostImage> images;
  final List<PostVideo> videos;
  final List<PostLike> likes;
  final List<PostComment> comments;
  final DateTime createdAt;
  final DateTime updatedAt;
  final PostOwner owner;
  final int likesCount;
  final int commentsCount;
  final List<PostPet> pets;
  /// Sprint 4 step 6 — body translated to each supported locale. Empty map if none.
  final Map<String, String> translations;
  final String sourceLanguage;
  /// Session v17.1 — reservation marker. Non-null when the owner has
  /// accepted an application for this post and a booking is live. Drives
  /// the "Réservé" / "Reserved" badge on PetPostCard.
  final PostReservation? reservedBy;

  /// v23.1 part 116 — owner Boost annotation pour le feed sitter/walker.
  /// Active = post de l'owner dont boostExpiry > now. Le ruban
  /// "🚀 URGENT" s'affiche en haut de la card et le post est trié
  /// avant les non-boostés.
  final bool isOwnerBoosted;
  final String? ownerBoostTier;

  /// v441 — true quand la réservation liée est déjà payée/confirmée. L'owner
  /// ne peut alors PLUS modifier l'annonce (le bouton « Modifier » est masqué
  /// et le backend refuse l'update). Faux par défaut (annonce éditable).
  final bool isPaidLocked;

  /// 676 (points 15 et 22) — ce que le serveur dit au PROPRIÉTAIRE de sa
  /// demande ; absents (serveur plus ancien, autre lecteur) : rien ne change.
  /// [hidden] : masquée (modération, compte bloqué, ou attente de l'app) ;
  /// [appPending2712] : commencée sur le site, en attente de l'app ;
  /// [bannedReason] : raison écrite par la modération ;
  /// [silentAsked2712At] : « Tu cherches toujours ? » posée, sans réponse ;
  /// [silentMasked2712At] : retirée des listes, faute de réponse.
  final bool? hidden;
  final bool? appPending2712;
  final String? bannedReason;
  final DateTime? silentAsked2712At;
  final DateTime? silentMasked2712At;

  /// `open` | `closed`, '' si absent ; et pourquoi elle est close
  /// (`owner_found_2712` = « Non, j'ai trouvé », `booking_completed`…).
  final String status;
  final String closedReason;

  /// v587 — « 35 € » (format de l'app) ou vide sans budget (jamais « 0 € »).
  String get budgetLabel => budget > 0
      ? CurrencyHelper.formatCompact(
          budgetCurrency.isNotEmpty ? budgetCurrency : 'EUR', budget)
      : '';

  /// 1011 — « 09:00 – 18:00 » ou vide sans horaire.
  String get hoursLabel => hoursLabel1011(timeFrom, timeTo);

  /// v441 — l'owner peut éditer son annonce tant qu'elle n'est pas payée.
  bool get isEditableByOwner => !isPaidLocked;

  PostModel({
    required this.id,
    required this.postType,
    required this.body,
    this.startDate,
    this.endDate,
    this.walkDurationMinutes,
    required this.serviceTypes,
    String? dateMode,
    this.visitsPerDay,
    this.houseSittingVenue,
    this.serviceLocation,
    this.placeChosen667 = false,
    this.meetingPoint,
    this.meetingPointHidden655 = false,
    this.budget = 0,
    this.budgetCurrency = '',
    this.ownerPriceFixed = false,
    this.hidden,
    this.appPending2712,
    this.bannedReason,
    this.silentAsked2712At,
    this.silentMasked2712At,
    this.status = '',
    this.closedReason = '',
    this.distanceKm655,
    this.timeFrom = '',
    this.timeTo = '',
    this.ownerNoCar = false,
    this.dayOnly,
    this.startDay = '',
    this.endDay = '',
    this.foodProvided,
    this.petId,
    this.petIds = const <String>[],
    this.animalCount = 0,
    this.animalTypes = const <String>[],
    this.location,
    required this.notes,
    this.showAnimalCharacter = true,
    required this.images,
    required this.videos,
    required this.likes,
    required this.comments,
    required this.createdAt,
    required this.updatedAt,
    required this.owner,
    required this.likesCount,
    required this.commentsCount,
    required this.pets,
    this.translations = const <String, String>{},
    this.sourceLanguage = '',
    this.reservedBy,
    this.isOwnerBoosted = false,
    this.ownerBoostTier,
    this.isPaidLocked = false,
  }) : dateMode = _normalizeDateMode(dateMode, startDate, endDate);

  static String _normalizeDateMode(String? raw, DateTime? s, DateTime? e) {
    final v = (raw ?? '').trim().toLowerCase();
    if (v == 'exact' || v == 'approx' || v == 'tbd') return v;
    return (s != null && e != null) ? 'exact' : 'tbd';
  }

  /// 620 — « dates à prévoir » : pas de dates, candidatures indicatives.
  bool get isDatesTbd => dateMode == 'tbd';
  /// 620 — période approximative (les deux dates existent, à confirmer).
  bool get isDatesApprox => dateMode == 'approx';

  /// True if the post has an active reservation (owner accepted a sitter
  /// or walker application and the booking has not been cancelled).
  bool get isReserved => reservedBy != null;

  /// Returns the body translated to [locale] if available, else falls back to the original body.
  String bodyForLocale(String locale) {
    final key = locale.toLowerCase();
    final t = translations[key];
    if (t != null && t.trim().isNotEmpty) return t;
    return body;
  }

  /// True if this post has reservation request data (dates, location, service, pet).
  bool get isReservationRequest =>
      startDate != null ||
      endDate != null ||
      serviceTypes.isNotEmpty ||
      location != null ||
      (petId != null && petId!.isNotEmpty);

  factory PostModel.fromJson(Map<String, dynamic> json) {
    // 667 — nombre de jours facturés, compté par le SERVEUR. Absent de la
    // réponse (lecture partielle, ancien serveur) : on garde ce qu'on savait.
    if (json.containsKey('billing667')) {
      ServerBilling667.remember('${json['id'] ?? json['_id'] ?? ''}', json['billing667']);
    }
    DateTime? parseDate(dynamic v) {
      if (v == null) return null;
      if (v is String && v.isNotEmpty) {
        try {
          return DateTime.parse(v);
        } catch (_) {
          return null;
        }
      }
      return null;
    }

    List<String> parseServiceTypes(dynamic v) {
      if (v is List) {
        return v.map((e) => e.toString()).toList();
      }
      if (v is String && v.isNotEmpty) {
        try {
          final decoded = jsonDecode(v);
          if (decoded is List) {
            return decoded.map((e) => e.toString()).toList();
          }
        } catch (_) {}
        return [v];
      }
      return <String>[];
    }

    PostLocation? parseLocation(dynamic v) {
      if (v is Map<String, dynamic>) {
        return PostLocation.fromJson(v);
      }
      return null;
    }

    return PostModel(
      id: json['id'] as String? ?? '',
      postType: json['postType'] as String? ?? 'text',
      body: json['body'] as String? ?? '',
      startDate: parseDate(json['startDate']),
      endDate: parseDate(json['endDate']),
      walkDurationMinutes: (json['walkDurationMinutes'] as num?)?.toInt(),
      serviceTypes: parseServiceTypes(json['serviceTypes']),
      dateMode: json['dateMode']?.toString(),
      visitsPerDay: (json['visitsPerDay'] as num?)?.toInt(),
      houseSittingVenue: json['houseSittingVenue'] as String?,
      serviceLocation: json['serviceLocation'] as String?,
      placeChosen667: json['placeChosen667'] == true,
      meetingPoint: json['meetingPoint'] as String?,
      meetingPointHidden655: json['meetingPointHidden655'] == true,
      budget: (json['budget'] as num?)?.toDouble() ?? 0,
      distanceKm655: serverKm655(json['distanceKm655']),
      budgetCurrency: (json['budgetCurrency'] ?? '').toString(),
      ownerPriceFixed: json['ownerPriceFixed'] == true || json['ownerPriceFixed661'] == true, // 661 (les deux noms)
      timeFrom: cleanHm1011(json['timeFrom']),
      timeTo: cleanHm1011(json['timeTo']),
      ownerNoCar: parseBool1011(json['ownerNoCar']),
      dayOnly: json['dayOnly'] is bool ? json['dayOnly'] as bool : null,
      startDay: ServiceDay650.clean(json['startDay']),
      endDay: ServiceDay650.clean(json['endDay']),
      foodProvided: parseTriBool1011(json['foodProvided']),
      petId: json['petId'] as String?,
      petIds: (json['petIds'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .where((s) => s.isNotEmpty)
              .toList() ??
          const <String>[],
      animalCount: (json['animalCount'] as num?)?.toInt() ?? 0,
      animalTypes: (json['animalTypes'] as List<dynamic>?)
              ?.map((e) => e.toString().trim())
              .where((s) => s.isNotEmpty)
              .toList() ??
          const <String>[],
      location: parseLocation(json['location']),
      notes: json['notes'] as String? ?? '',
      // Défaut true : une annonce sans le champ (ancienne) affiche le caractère.
      showAnimalCharacter: json['showAnimalCharacter'] == false ? false : true,
      images:
          (json['images'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((e) => PostImage.fromJson(e))
              .toList() ??
          [],
      videos:
          (json['videos'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((e) => PostVideo.fromJson(e))
              .toList() ??
          [],
      // v23.1 part 252 — crash audit : feed home tres frequent. Les `as
      // Map<String,dynamic>` et `DateTime.parse(... as String)` crashaient
      // si un element n'etait pas un Map ou si la date etait absente/
      // malformee. On blinde avec whereType + tryParse.
      likes:
          (json['likes'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((e) => PostLike.fromJson(e))
              .toList() ??
          [],
      comments:
          (json['comments'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((e) => PostComment.fromJson(e))
              .toList() ??
          [],
      createdAt: DateTime.tryParse(json['createdAt']?.toString() ?? '') ??
          DateTime.now(),
      updatedAt: DateTime.tryParse(json['updatedAt']?.toString() ?? '') ??
          DateTime.now(),
      owner: json['owner'] is Map<String, dynamic>
          ? PostOwner.fromJson(json['owner'] as Map<String, dynamic>)
          : PostOwner(
              id: json['ownerId']?.toString() ?? '',
              name: '',
              email: '',
              avatar: '',
            ),
      likesCount: json['likesCount'] as int? ?? 0,
      commentsCount: json['commentsCount'] as int? ?? 0,
      // Lot 10 (BOB) — ordre stable, celui du propriétaire (petIds) : plus
      // « Lou et Mia » chez l'un et « Mia et Lou » chez l'autre.
      pets: orderPets655(
          (json['pets'] as List<dynamic>?)
                  ?.map((e) => PostPet.fromJson(e as Map<String, dynamic>))
                  .toList() ??
              <PostPet>[],
          json['petIds']),
      translations: (json['translations'] is Map)
          ? (json['translations'] as Map).map(
              (k, v) => MapEntry(k.toString().toLowerCase(), (v ?? '').toString()),
            )
          : const <String, String>{},
      sourceLanguage: (json['sourceLanguage'] as String?) ?? '',
      reservedBy: PostReservation.tryParse(json['reservedBy']),
      // v23.1 part 116 — owner Boost flags (du backend listPosts enrichi).
      isOwnerBoosted: json['isOwnerBoosted'] == true,
      ownerBoostTier: json['ownerBoostTier'] as String?,
      // v441 — verrou paiement (backend listPosts / getMediaPosts enrichi).
      isPaidLocked: json['isPaidLocked'] == true,
      // 676 — état de la demande pour son propriétaire.
      hidden: json['hidden'] is bool ? json['hidden'] as bool : null,
      appPending2712: json['appPending2712'] is bool ? json['appPending2712'] as bool : null,
      bannedReason: json['bannedReason'] is String ? json['bannedReason'] as String : null,
      silentAsked2712At: parseDate(json['silentAsked2712At']),
      silentMasked2712At: parseDate(json['silentMasked2712At']),
      status: json['status'] is String ? json['status'] as String : '',
      closedReason: json['closedReason'] is String ? json['closedReason'] as String : '',
    );
  }

  /// Checks if the current user has liked this post.
  bool isLikedByUser(String userId) {
    return likes.any((like) => like.userId == userId);
  }

  /// Creates a copy of this post with updated like status.
  PostModel copyWith({List<PostLike>? likes, int? likesCount}) {
    return PostModel(
      id: id,
      postType: postType,
      body: body,
      startDate: startDate,
      endDate: endDate,
      walkDurationMinutes: walkDurationMinutes,
      serviceTypes: serviceTypes,
      dateMode: dateMode,
      visitsPerDay: visitsPerDay,
      houseSittingVenue: houseSittingVenue,
      serviceLocation: serviceLocation,
      placeChosen667: placeChosen667,
      meetingPoint: meetingPoint,
      meetingPointHidden655: meetingPointHidden655,
      budget: budget,
      budgetCurrency: budgetCurrency,
      ownerPriceFixed: ownerPriceFixed,
      distanceKm655: distanceKm655,
      timeFrom: timeFrom,
      timeTo: timeTo,
      ownerNoCar: ownerNoCar,
      dayOnly: dayOnly,
      startDay: startDay,
      endDay: endDay,
      foodProvided: foodProvided,
      petId: petId,
      petIds: petIds,
      animalCount: animalCount,
      animalTypes: animalTypes,
      location: location,
      notes: notes,
      showAnimalCharacter: showAnimalCharacter,
      images: images,
      videos: videos,
      likes: likes ?? this.likes,
      comments: comments,
      createdAt: createdAt,
      updatedAt: updatedAt,
      owner: owner,
      likesCount: likesCount ?? this.likesCount,
      commentsCount: commentsCount,
      pets: pets,
      translations: translations,
      sourceLanguage: sourceLanguage,
      reservedBy: reservedBy,
      isOwnerBoosted: isOwnerBoosted,
      ownerBoostTier: ownerBoostTier,
      isPaidLocked: isPaidLocked,
      hidden: hidden,
      appPending2712: appPending2712,
      bannedReason: bannedReason,
      silentAsked2712At: silentAsked2712At,
      silentMasked2712At: silentMasked2712At,
      status: status,
      closedReason: closedReason,
    );
  }
}

/// Session v17.1 — reservation marker attached to a Post.
class PostReservation {
  final String bookingId;
  final String providerRole; // 'walker' | 'sitter'
  final String providerId;
  final String providerName;
  final DateTime? reservedAt;

  const PostReservation({
    required this.bookingId,
    required this.providerRole,
    required this.providerId,
    required this.providerName,
    this.reservedAt,
  });

  static PostReservation? tryParse(dynamic v) {
    if (v is! Map) return null;
    final bookingId = v['bookingId']?.toString() ?? '';
    if (bookingId.isEmpty) return null;
    DateTime? parsed;
    final ra = v['reservedAt'];
    if (ra is String && ra.isNotEmpty) {
      parsed = DateTime.tryParse(ra);
    }
    return PostReservation(
      bookingId: bookingId,
      providerRole: (v['providerRole']?.toString() ?? '').toLowerCase(),
      providerId: v['providerId']?.toString() ?? '',
      providerName: v['providerName']?.toString() ?? '',
      reservedAt: parsed,
    );
  }
}

class PostLocation {
  final String city;
  final double? lat;
  final double? lng;

  PostLocation({required this.city, this.lat, this.lng});

  factory PostLocation.fromJson(Map<String, dynamic> json) {
    double? toDouble(dynamic v) {
      if (v == null) return null;
      if (v is num) return v.toDouble();
      if (v is String && v.isNotEmpty) return double.tryParse(v);
      return null;
    }

    return PostLocation(
      city: jStr655(json['city']),
      lat: toDouble(json['lat']),
      lng: toDouble(json['lng']),
    );
  }
}

class PostImage {
  final String url;
  final String publicId;
  final DateTime uploadedAt;

  PostImage({
    required this.url,
    required this.publicId,
    required this.uploadedAt,
  });

  factory PostImage.fromJson(Map<String, dynamic> json) {
    return PostImage(
      url: jStr655(json['url']),
      publicId: jStr655(json['publicId']),
      // Lot 10 — date illisible : jamais de plantage de toute la demande.
      uploadedAt: DateTime.tryParse(jStr655(json['uploadedAt'])) ?? DateTime.now(),
    );
  }
}

class PostVideo {
  final String url;
  final String publicId;
  final DateTime uploadedAt;

  PostVideo({
    required this.url,
    required this.publicId,
    required this.uploadedAt,
  });

  factory PostVideo.fromJson(Map<String, dynamic> json) {
    return PostVideo(
      url: json['url'] as String? ?? '',
      publicId: json['publicId'] as String? ?? '',
      uploadedAt: json['uploadedAt'] != null
          ? DateTime.parse(json['uploadedAt'] as String)
          : DateTime.now(),
    );
  }
}

class PostLike {
  final String id;
  final String userId;
  final DateTime createdAt;

  PostLike({required this.id, required this.userId, required this.createdAt});

  factory PostLike.fromJson(Map<String, dynamic> json) {
    return PostLike(
      id: json['id'] as String? ?? '',
      userId: json['userId'] as String? ?? '',
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'] as String)
          : DateTime.now(),
    );
  }
}

class PostComment {
  final String id;
  final String userId;
  final String userRole;
  final String authorName;
  final String authorAvatar;
  final String body;
  final DateTime createdAt;

  PostComment({
    required this.id,
    required this.userId,
    required this.userRole,
    required this.authorName,
    required this.authorAvatar,
    required this.body,
    required this.createdAt,
  });

  factory PostComment.fromJson(Map<String, dynamic> json) {
    return PostComment(
      id: json['id'] as String? ?? '',
      userId: json['userId'] as String? ?? '',
      userRole: json['userRole'] as String? ?? '',
      authorName: json['authorName'] as String? ?? '',
      authorAvatar: json['authorAvatar'] as String? ?? '',
      body: json['body'] as String? ?? '',
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'] as String)
          : DateTime.now(),
    );
  }
}

class PostOwner {
  final String id;
  final String name;
  final String email;
  final String avatar;

  /// v420 — "À propos de moi" du propriétaire, affiché sur le détail
  /// d'annonce (maquette). Vide si non renseigné.
  final String bio;

  /// 667 (BOB, point 8) — identité vérifiée (champ public du serveur,
  /// `postPrivacy655.js`). Faux quand le serveur ne le dit pas.
  final bool identityVerified;

  PostOwner({
    required this.id,
    required this.name,
    required this.email,
    required this.avatar,
    this.bio = '',
    this.identityVerified = false,
  });

  factory PostOwner.fromJson(Map<String, dynamic> json) {
    return PostOwner(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      email: json['email'] as String? ?? '',
      avatar: jStr655(json['avatar']),
      bio: json['bio'] as String? ?? '',
      identityVerified: json['identityVerified'] == true,
    );
  }
}

class PostPet {
  final String id;
  final String petName;
  final String avatar;
  final List<PostImage> photos;

  /// v420 — catégorie (dog/cat/...) + traits de caractère, affichés sur le
  /// détail d'annonce (carte "Caractère des animaux" + ligne "Type d'animaux").
  final String category;
  final List<String> characterTraits;

  /// v429 — race + bio par animal (carte "Caractère des animaux", maquette 221).
  final String breed;
  final String bio;

  /// v449 — Daniel : poids/taille manquaient quand walker/sitter ouvrent la
  /// fiche animal depuis l'annonce (N/D + « 0m »). Portés par le PostPet.
  final String weight;
  final String height;

  /// v442 — âge (en années) + sexe ('male' | 'female' | '') de l'animal, pour
  /// la bande animaux du détail d'annonce prestataire (« 4 ans », chip « Mâle »).
  final int? age;
  final String sex;

  /// v440 — compatibilité + statut vaccins + stérilisé/pucé, pour afficher
  /// ces infos clés sur l'annonce / le profil public de l'animal.
  final PetCompatibilities compatibilities;
  final String vaccinationStatus;
  final bool sterilized;
  final bool microchipped;

  /// Lot 10 (06/12) — ce qui compte pour un gardien, lu SEULEMENT s'il est
  /// envoyé (le serveur ne l'envoie pas encore dans une demande : signalé à
  /// BOB). Jamais inventé : vide = rien affiché.
  final String currentTreatments;
  final String medicationAllergies;
  final String foodRestrictions;
  final List<String> particularities;
  final String behavior;
  final String habitsFood;
  final String habitsEnergy;
  final String habitsAlone;

  /// Lot 10 (serveur 06/12) — habitudes détaillées, lues si elles arrivent.
  final List<String> habitsTags;
  final String habitsSleep;
  final String habitsHousetrained;
  final String habitsLeash;
  final String habitsFears;
  final String habitsLikes;
  final String habitsDislikes;

  /// Lot 10 — 'yes' | 'no' | 'unknown' (`sterilizedState655`). Ancien serveur :
  /// '' → on retombe sur le booléen, et `false` n'est JAMAIS affiché « non ».
  final String sterilizedState;
  final String microchippedState;

  PostPet({
    required this.id,
    required this.petName,
    required this.avatar,
    required this.photos,
    this.category = '',
    this.characterTraits = const <String>[],
    this.breed = '',
    this.bio = '',
    this.weight = '',
    this.height = '',
    this.age,
    this.sex = '',
    this.compatibilities = const PetCompatibilities(),
    this.vaccinationStatus = '',
    this.sterilized = false,
    this.microchipped = false,
    this.currentTreatments = '',
    this.medicationAllergies = '',
    this.foodRestrictions = '',
    this.particularities = const <String>[],
    this.behavior = '',
    this.habitsFood = '',
    this.habitsEnergy = '',
    this.habitsAlone = '',
    this.habitsTags = const <String>[],
    this.habitsSleep = '',
    this.habitsHousetrained = '',
    this.habitsLeash = '',
    this.habitsFears = '',
    this.habitsLikes = '',
    this.habitsDislikes = '',
    this.sterilizedState = '',
    this.microchippedState = '',
  });

  factory PostPet.fromJson(Map<String, dynamic> json) {
    final Map<dynamic, dynamic> h =
        json['habits'] is Map ? json['habits'] as Map : const <dynamic, dynamic>{};
    String hs(String k) => jStr655(h[k]).trim();
    String tri(dynamic v) {
      final t = jStr655(v).trim().toLowerCase();
      return (t == 'yes' || t == 'no' || t == 'unknown') ? t : '';
    }
    final sterState = tri(json['sterilizedState655']);
    final chipState = tri(json['microchippedState655']);
    final ageRaw = json['age'];
    final int? age = ageRaw is num
        ? ageRaw.toInt()
        : int.tryParse(jStr655(ageRaw).trim());
    return PostPet(
      id: jStr655(json['id'] ?? json['_id']),
      petName: jStr655(json['petName'] ?? json['name']).trim(),
      avatar: jStr655(json['avatar']),
      photos: (json['photos'] is List)
          ? (json['photos'] as List)
              .map((e) => e is Map
                  ? PostImage.fromJson(Map<String, dynamic>.from(e))
                  : (e is String && e.trim().isNotEmpty)
                      ? PostImage.fromJson(<String, dynamic>{'url': e})
                      : null)
              .whereType<PostImage>()
              .toList()
          : <PostImage>[],
      category: jStr655(json['category']),
      characterTraits: (json['characterTraits'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .where((s) => s.trim().isNotEmpty)
              .toList() ??
          const <String>[],
      breed: jStr655(json['breed']).trim(),
      bio: jStr655(json['bio']),
      weight: jStr655(json['weight']).trim(),
      height: jStr655(json['height']).trim(),
      age: age,
      sex: (json['sex'] ?? json['gender'] ?? '').toString(),
      compatibilities: PetCompatibilities.fromJson(
          json['compatibilities'] as Map<String, dynamic>? ?? const {}),
      vaccinationStatus: json['vaccinationStatus'] as String? ?? '',
      sterilized: sterState.isNotEmpty ? sterState == 'yes' : json['sterilized'] == true,
      microchipped: chipState.isNotEmpty ? chipState == 'yes' : json['microchipped'] == true,
      sterilizedState: sterState,
      microchippedState: chipState,
      currentTreatments: jStr655(json['currentTreatments']).trim(),
      medicationAllergies: jStr655(json['medicationAllergies'] ?? json['allergies']).trim(),
      foodRestrictions: jStr655(json['foodRestrictions']).trim(),
      particularities: (json['particularities'] is List)
          ? (json['particularities'] as List)
              .map((e) => jStr655(e).trim())
              .where((x) => x.isNotEmpty)
              .toList()
          : const <String>[],
      behavior: jStr655(json['behavior']).trim(),
      habitsFood: hs('food'),
      habitsEnergy: hs('energyLevel'),
      habitsAlone: hs('aloneTolerance'),
      habitsTags: (h['tags'] is List)
          ? (h['tags'] as List).map((e) => jStr655(e).trim()).where((x) => x.isNotEmpty).toList()
          : const <String>[],
      habitsSleep: hs('sleep'),
      habitsHousetrained: hs('housetrained'),
      habitsLeash: hs('leashBehaviour'),
      habitsFears: hs('fears'),
      habitsLikes: hs('likes'),
      habitsDislikes: hs('dislikes'),
    );
  }
}


/// Lot 10 (BOB, 06/12) — remet les animaux d'une demande dans l'ordre choisi
/// par le propriétaire (`petIds`, ids ou objets `{_id}`). Les animaux absents
/// de `petIds` gardent leur ordre, à la suite. Sans `petIds` : inchangé. Pure.
List<PostPet> orderPets655(List<PostPet> pets, dynamic petIds) {
  if (pets.length < 2 || petIds is! List || petIds.isEmpty) return pets;
  final order = <String, int>{};
  for (final e in petIds) {
    final id = (e is Map ? (e['_id'] ?? e['id'] ?? '') : e).toString();
    if (id.isNotEmpty) order.putIfAbsent(id, () => order.length);
  }
  final indexed = pets.asMap().entries.toList()
    ..sort((a, b) {
      final ia = order[a.value.id] ?? (order.length + a.key);
      final ib = order[b.value.id] ?? (order.length + b.key);
      return ia.compareTo(ib);
    });
  return indexed.map((e) => e.value).toList();
}
