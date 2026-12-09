// 09/12/2026 — comptes bancaires internationaux (Daniel : « vérifie que l'ajout
// d'IBAN étranger est compatible : USA, Corée, Japon, Pologne, Suisse, etc. »).
//
// Miroir PUR (sans réseau) de backend/src/utils/bankAccount0912.js : pour
// chaque pays de banque, les champs à demander et leur validation immédiate
// (ABA américain avec clé de contrôle, code banque / agence, sort code, IBAN
// mod 97…). Le serveur reste juge : il revalide tout et renvoie un code
// d'erreur par champ, affiché avec les mêmes messages.
import 'package:hopetsit/utils/iban_validator.dart';

enum BankFieldKind0912 { digits, alnum, select, iban }

class BankField0912 {
  const BankField0912(
    this.key,
    this.kind, {
    this.min = 0,
    this.max = 0,
    this.options = const <String>[],
    this.padTo = 0,
    this.aba = false,
    this.required = true,
  });

  /// Nom du champ envoyé au serveur (`routingNumber`, `bankCode`…).
  final String key;
  final BankFieldKind0912 kind;
  final int min;
  final int max;
  final List<String> options;

  /// Japon : numéro complété par des zéros à gauche jusqu'à 7 chiffres.
  final int padTo;
  final bool aba;
  final bool required;
}

class BankScheme0912 {
  const BankScheme0912({
    required this.country,
    required this.scheme,
    required this.currencies,
    required this.fields,
    this.addressRequired = false,
    this.stateRequired = false,
    this.states = const <String>[],
    this.holderScript = 'latin',
    this.ibanAlternative = false,
  });

  final String country;

  /// iban | us_aba | ca_eft | kr_bank | jp_zengin | au_bsb | gb_local
  final String scheme;
  final List<String> currencies;
  final List<BankField0912> fields;
  final bool addressRequired;
  final bool stateRequired;
  final List<String> states;
  final String holderScript;

  /// Royaume-Uni : un IBAN peut remplacer le sort code.
  final bool ibanAlternative;

  bool get usesIban => scheme == 'iban';
}

class BankAccount0912 {
  BankAccount0912._();

  static const List<String> euroZone = <String>[
    'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT',
    'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK', 'MC', 'SM', 'AD', 'BG',
  ];
  static const List<String> sepaNonEuro = <String>[
    'CH', 'LI', 'GB', 'PL', 'NO', 'SE', 'DK', 'CZ', 'HU', 'RO', 'IS',
  ];
  static const List<String> localOnly = <String>['US', 'CA', 'KR', 'JP', 'AU'];

  static List<String> get ibanCountries => <String>[...euroZone, ...sepaNonEuro];

  /// Pays proposés, les plus fréquents d'abord (marchés de HoPetSit), puis
  /// l'ordre alphabétique des codes.
  static List<String> get supportedCountries {
    const top = <String>['FR', 'US', 'GB', 'DE', 'ES', 'IT', 'CH', 'BE', 'PL', 'KR', 'JP', 'CA', 'NL', 'PT', 'AU'];
    final rest = <String>{...ibanCountries, ...localOnly}.where((c) => !top.contains(c)).toList()..sort();
    return <String>[...top, ...rest];
  }

  static const Map<String, List<String>> _ibanCurrencies = <String, List<String>>{
    'CH': <String>['CHF', 'EUR'],
    'LI': <String>['CHF', 'EUR'],
    'GB': <String>['GBP', 'EUR'],
    'PL': <String>['PLN', 'EUR'],
  };

  static const List<String> usStates = <String>[
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID',
    'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
    'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
    'PR', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
  ];
  static const List<String> caProvinces = <String>[
    'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT',
  ];

  static final Map<String, RegExp> _postcode = <String, RegExp>{
    'US': RegExp(r'^\d{5}(-\d{4})?$'),
    'CA': RegExp(r'^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$'),
    'KR': RegExp(r'^\d{5}$'),
    'JP': RegExp(r'^\d{3}-?\d{4}$'),
    'AU': RegExp(r'^\d{4}$'),
    'GB': RegExp(r'^[A-Za-z]{1,2}\d[A-Za-z\d]?\s?\d[A-Za-z]{2}$'),
  };

  static final Map<String, BankScheme0912> _local = <String, BankScheme0912>{
    'US': const BankScheme0912(
      country: 'US',
      scheme: 'us_aba',
      currencies: <String>['USD'],
      fields: <BankField0912>[
        BankField0912('routingNumber', BankFieldKind0912.digits, min: 9, max: 9, aba: true),
        BankField0912('accountNumber', BankFieldKind0912.digits, min: 4, max: 17),
      ],
      addressRequired: true,
      stateRequired: true,
      states: usStates,
    ),
    'CA': const BankScheme0912(
      country: 'CA',
      scheme: 'ca_eft',
      currencies: <String>['CAD'],
      fields: <BankField0912>[
        BankField0912('institutionNumber', BankFieldKind0912.digits, min: 3, max: 3),
        BankField0912('transitNumber', BankFieldKind0912.digits, min: 5, max: 5),
        BankField0912('accountNumber', BankFieldKind0912.digits, min: 7, max: 21),
      ],
      addressRequired: true,
      stateRequired: true,
      states: caProvinces,
    ),
    'KR': const BankScheme0912(
      country: 'KR',
      scheme: 'kr_bank',
      currencies: <String>['KRW'],
      fields: <BankField0912>[
        BankField0912('bankCode', BankFieldKind0912.digits, min: 3, max: 3),
        BankField0912('accountNumber', BankFieldKind0912.alnum, min: 7, max: 16),
      ],
      addressRequired: true,
      holderScript: 'any',
    ),
    'JP': const BankScheme0912(
      country: 'JP',
      scheme: 'jp_zengin',
      currencies: <String>['JPY'],
      fields: <BankField0912>[
        BankField0912('bankCode', BankFieldKind0912.digits, min: 4, max: 4),
        BankField0912('branchCode', BankFieldKind0912.digits, min: 3, max: 3),
        BankField0912('accountNumber', BankFieldKind0912.digits, min: 1, max: 7, padTo: 7),
        BankField0912('accountCategory', BankFieldKind0912.select, options: <String>['Savings', 'Checking']),
      ],
      addressRequired: true,
      holderScript: 'latin_or_katakana',
    ),
    'AU': const BankScheme0912(
      country: 'AU',
      scheme: 'au_bsb',
      currencies: <String>['AUD'],
      fields: <BankField0912>[
        BankField0912('bsb', BankFieldKind0912.digits, min: 6, max: 6),
        BankField0912('accountNumber', BankFieldKind0912.digits, min: 4, max: 9),
      ],
      addressRequired: true,
    ),
    'GB': const BankScheme0912(
      country: 'GB',
      scheme: 'gb_local',
      currencies: <String>['GBP'],
      fields: <BankField0912>[
        BankField0912('sortCode', BankFieldKind0912.digits, min: 6, max: 6),
        BankField0912('accountNumber', BankFieldKind0912.digits, min: 8, max: 8),
      ],
      ibanAlternative: true,
    ),
  };

  static bool usesIbanCountry(String country) => ibanCountries.contains(country.toUpperCase());

  /// Devises possibles pour un IBAN de ce pays (1re = locale).
  static List<String> ibanCurrenciesFor(String country) =>
      _ibanCurrencies[country.toUpperCase()] ?? const <String>['EUR'];

  /// Le schéma de saisie d'un pays. Royaume-Uni : sort code par défaut,
  /// IBAN si [preferIban]. Pays inconnu : IBAN (comme avant le 09/12).
  static BankScheme0912 schemeFor(String country, {bool preferIban = false}) {
    final c = country.trim().toUpperCase();
    final local = _local[c];
    if (local != null && !(preferIban && local.ibanAlternative)) return local;
    return BankScheme0912(
      country: c,
      scheme: 'iban',
      currencies: ibanCurrenciesFor(c),
      fields: const <BankField0912>[
        BankField0912('iban', BankFieldKind0912.iban, min: 15, max: 34),
        BankField0912('bic', BankFieldKind0912.alnum, min: 8, max: 11, required: false),
      ],
    );
  }

  /// Devise proposée : celle du portefeuille si la banque la reçoit, sinon
  /// la devise locale.
  static String defaultCurrency(BankScheme0912 s, String? walletCurrency) {
    final w = (walletCurrency ?? '').trim().toUpperCase();
    return s.currencies.contains(w) ? w : s.currencies.first;
  }

  /// Clé de contrôle d'un numéro ABA (routing number, 9 chiffres).
  static bool isValidAba(String value) {
    final s = value.replaceAll(RegExp(r'[\s-]'), '');
    if (!RegExp(r'^\d{9}$').hasMatch(s) || s == '000000000') return false;
    final d = s.split('').map(int.parse).toList();
    final sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
    return sum % 10 == 0;
  }

  /// Chiffres et lettres sans espaces ni tirets.
  static String compact(String v) => v.replaceAll(RegExp(r'[\s-]'), '').toUpperCase();

  /// Code d'erreur d'un champ (mêmes codes que le serveur), ou null.
  static String? validateField(BankField0912 f, String raw, {String country = ''}) {
    if (f.kind == BankFieldKind0912.select) {
      if (raw.trim().isEmpty) return 'required';
      return f.options.contains(raw) ? null : 'option_invalid';
    }
    if (f.kind == BankFieldKind0912.iban) {
      if (raw.trim().isEmpty) return 'required';
      final r = IbanValidator.validate(raw);
      if (!r.valid) return r.reason == 'checksum' ? 'iban_checksum' : 'iban_format';
      if (country.isNotEmpty && r.country != country.toUpperCase()) return 'iban_country_mismatch';
      return null;
    }
    final v = compact(raw);
    if (v.isEmpty) return f.required ? 'required' : null;
    if (f.key == 'bic') {
      return RegExp(r'^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$').hasMatch(v) ? null : 'bic_format';
    }
    final re = f.kind == BankFieldKind0912.digits ? RegExp(r'^\d+$') : RegExp(r'^[A-Z0-9]+$');
    if (!re.hasMatch(v)) return f.kind == BankFieldKind0912.digits ? 'digits_only' : 'alnum_only';
    if (v.length < (f.min == 0 ? 1 : f.min) || (f.max > 0 && v.length > f.max)) return 'length';
    if (f.aba && !isValidAba(v)) return 'aba_checksum';
    return null;
  }

  static final RegExp _latinName = RegExp(r"^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ .,'’-]*$");
  static final RegExp _katakanaName = RegExp(r'^[゠-ヿｦ-ﾟ　 ・ー]+$');

  static String? validateHolder(String raw, BankScheme0912 s) {
    final n = raw.trim().replaceAll(RegExp(r'\s+'), ' ');
    if (n.length < 2) return 'holder_required';
    if (n.length > 200) return 'holder_too_long';
    if (!s.usesIban && s.holderScript == 'latin_or_katakana') {
      if (!(_latinName.hasMatch(n) || _katakanaName.hasMatch(n))) return 'holder_script_jp';
    }
    return null;
  }

  static String? validatePostcode(String country, String raw, {required bool required}) {
    final v = raw.trim();
    if (v.isEmpty) return required ? 'required' : null;
    final re = _postcode[country.toUpperCase()];
    if (re != null && !re.hasMatch(v)) return 'postcode_format';
    return null;
  }

  /// Valeur envoyée pour un champ (Japon : zéros à gauche).
  static String normalized(BankField0912 f, String raw) {
    if (f.kind == BankFieldKind0912.select) return raw;
    var v = compact(raw);
    if (f.padTo > 0 && v.isNotEmpty && v.length < f.padTo) v = v.padLeft(f.padTo, '0');
    return v;
  }

  /// Drapeau emoji à partir du code ISO (indicateurs régionaux).
  static String flag(String iso) {
    final c = iso.toUpperCase();
    if (!RegExp(r'^[A-Z]{2}$').hasMatch(c)) return '🏦';
    return String.fromCharCodes(c.codeUnits.map((u) => 0x1F1E6 + u - 65));
  }

  /// Corps de PUT /iban (format du 09/12 ; le serveur accepte aussi l'ancien).
  static Map<String, dynamic> buildBody({
    required BankScheme0912 scheme,
    required String holder,
    required String currency,
    required Map<String, String> values,
    Map<String, String>? address,
  }) {
    final body = <String, dynamic>{
      'bankCountry': scheme.country,
      'accountHolder': holder.trim().replaceAll(RegExp(r'\s+'), ' '),
      'accountCurrency': currency,
    };
    for (final f in scheme.fields) {
      final v = normalized(f, values[f.key] ?? '');
      if (v.isNotEmpty) body[f.key] = v;
    }
    if (scheme.usesIban) {
      // Anciens noms aussi : un serveur d'avant le 09/12 comprend la requête.
      body['ibanHolder'] = body['accountHolder'];
      if (body['iban'] != null) body['ibanNumber'] = body['iban'];
      body['ibanBic'] = body['bic'] ?? '';
    }
    if (address != null && address.values.any((v) => v.trim().isNotEmpty)) {
      body['address'] = <String, String>{
        for (final e in address.entries) e.key: e.value.trim(),
      };
    }
    return body;
  }
}
