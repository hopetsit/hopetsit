/// Terms of Service in 6 languages (en/fr/es/de/it/pt).
///
/// Internal note: review with qualified legal counsel before relying on these
/// for any dispute. The text covers the essential points required by the Play
/// Store / App Store (publisher identification, GDPR, limitation of liability,
/// cancellation rules, payment terms, etc.).
library;

const String termsVersion = '2.5'; // 667 — clause « Payer sur HoPetSit » + chat avant paiement (Daniel, 17/12) ; 2.4 = v616 — clause « Responsabilité individuelle et conformité aux législations applicables » (Daniel, 14/10)
// 22/12/2026 (BOB, ordre de Daniel) — § 10 « Paiement » : la phrase sur l'argent dit ce qui se passe vraiment
// (HoPetSit encaisse par Airwallex et garde en attente ; plus de « séquestre », plus d'« IBAN » → compte bancaire),
// « Dernière mise à jour » = 22 décembre 2026. Le numéro reste 2.5 : rien à ré-accepter, mandat inchangé.
// Le même texte est servi par le serveur (GET /terms/<langue>) depuis ~/hopetsit-social/cgu_25_sequestre_put.py.

const String _termsEn = r"""
# HopeTSIT — Terms of Service

Version 2.5 — Effective date: upon first publication to app stores.
Last updated: December 22, 2026.

## 1. Preamble and definitions

These Terms of Service ("Terms") govern access to and use of the HopeTSIT mobile application and platform (the "Service"). The Service is a technical intermediary connecting pet owners ("Petowners") and pet sitters ("Petsitters"), collectively "Users".

"Platform" means the HoPetSit app, its backend, the admin dashboard and all related services. "Booking" means a service agreed between a Petowner and a Petsitter. "Payment" means the sum paid by the Petowner for a Booking, processed by **Airwallex** (PCI-DSS Level 1 certified).

## 2. Acceptance of the Terms

By creating an account and using the Service, each User expressly accepts the current version of these Terms. The acceptance date and version are logged on the server. Continued use after a version change implies acceptance of the new Terms (see section 22).

## 3. Publisher identification

The Service is operated by **CARDELLI HERMANOS LIMITED** (company number 2671528), registered office at Flat/RM A 12/F ZJ 300, 300 Lockhart Road, Wan Chai, Hong Kong. Customer service contact: **hopetsit@gmail.com**.

## 4. Purpose of the Service — exclusion of liability

HopeTSIT is **exclusively a technical intermediary of introduction** between Petowners and Petsitters. CARDELLI HERMANOS LIMITED is **NOT** a party to the service contract concluded between a Petowner and a Petsitter. CARDELLI HERMANOS LIMITED is **NOT** responsible, under any circumstance, for damage, accidents, losses, illness or death of animals occurring during a service, nor for property damage or bodily injury suffered or caused by an animal, a Petowner or a Petsitter. Users acknowledge and accept that the service is performed under the exclusive responsibility of the parties to the Booking.

## 5. Registration and accounts

Registration requires a valid email address, a secure password and acceptance of the present Terms. Each User guarantees the accuracy of the information provided and undertakes to keep it up to date. Accounts are personal and non-transferable. Unauthorized use must be reported immediately to hopetsit@gmail.com.

## 6. Obligations of the Petowner

Petowners undertake to:

- provide exact information on their animal's health, behaviour and vaccinations;
- keep vaccinations up to date and provide the contact details of a reachable veterinarian;
- subscribe, at their discretion, to a private civil-liability insurance covering their animal;
- carry out a photo/video inventory at handover and return of the animal (strongly recommended);
- pay the agreed Booking amount through the Platform;
- treat Petsitters with respect and comply with the cancellation rules (section 11).

## 7. Obligations of the Petsitter

Petsitters undertake to:

- provide truthful information on their experience, availability and location;
- submit an identity document for verification before receiving their first payout;
- take all reasonable care to ensure the animal's well-being;
- inform the Petowner of any incident without delay;
- subscribe, at their discretion, to a civil-liability insurance covering the service;
- comply with the service description and the agreed schedule.

## 8. Insurance

Users are exclusively responsible for subscribing any insurance (civil liability, personal liability) they consider necessary. CARDELLI HERMANOS LIMITED strongly recommends each User to hold a private civil-liability insurance policy. CARDELLI HERMANOS LIMITED does NOT provide insurance coverage and disclaims any liability in this respect.

## 8a. Provider status, licences and tax obligations

Sitters and walkers are independent providers. They are neither employees, agents nor representatives of HoPetSit. Each provider is solely responsible for: (a) obtaining and maintaining any licence, permit, registration, declaration or qualification required by the law of their country to look after or walk animals for payment; (b) declaring the income earned through the platform and paying the related taxes and social contributions. HoPetSit may request proof of such authorisations, suspend an account that fails to provide them, and cooperates with the competent authorities where the law so requires.

Billing mandate: the provider authorises CARDELLI HERMANOS LIMITED to issue, in their name and on their behalf, for each booking paid through the platform, the document recording their service (an invoice if they are a business, a service statement if they are a private individual), based on the billing details they entered. They remain solely responsible for their tax and social declarations and may end this mandate by closing their account. The platform fee is invoiced separately by CARDELLI HERMANOS LIMITED.

## 8b. Individual responsibility and compliance with applicable laws

Every HoPetSit user, whether a private individual or a professional, is personally responsible for verifying that the activities and services they offer or perform are legally permitted in their country of residence and in the country where they are carried out.

They undertake to comply with all applicable local, national and international laws and regulations, in particular regarding qualifications, diplomas, certifications, administrative authorisations, professional declarations, tax and social obligations, insurance and animal welfare protection.

Registration on HoPetSit and the generation of billing documents do not under any circumstances constitute a legal authorisation to practise.

HoPetSit acts exclusively as a digital intermediation platform and is not the employer of the independent providers.

In accordance with Article 8 of Regulation (EU) 2022/2065 (Digital Services Act), the providers of intermediary services concerned are not subject to a general obligation to monitor the information they transmit or store.

Each user remains responsible for the consequences of their own breaches of the applicable regulations, without prejudice to HoPetSit's own legal obligations, in particular regarding the handling of reports, safety and cooperation with the competent authorities.

This clause applies subject to the mandatory provisions in force in each jurisdiction.

## 9. Booking and mutual acceptance

A Booking becomes firm and binding only after (i) acceptance by both parties and (ii) confirmation of Payment. Before Payment, either party may withdraw at no cost. After Payment, the cancellation rules of section 11 apply.

## 10. Payment

Payments are processed by **Airwallex** (Airwallex (UK) Limited / Airwallex (Hong Kong) Limited), a PCI-DSS Level 1 certified payment provider. HoPetSit never accesses, transmits or stores cardholder data. **The Petsitter receives 100% of their rate.** The Petowner pays that rate plus a **20% HoPetSit commission** (15% with the Top badge). Example: an €18 rate → €21.60 paid by the Petowner, €18 received by the Petsitter. HoPetSit collects the payment through its payment processor (Airwallex) and keeps it on hold during the service; the Petsitter's share is **released to the Petsitter's wallet when the Petowner confirms the service, or 48 hours after its scheduled end**, and can then be withdrawn to the Petsitter's bank account. This period gives the Petowner time to open a dispute. Users accept that Airwallex's own terms apply to payment operations.

## 10a. Paying on HoPetSit

When a pet owner and a sitter or walker meet through HoPetSit, the booking and payment are made on HoPetSit. Offering or accepting a payment outside HoPetSit for this connection is not allowed. A service paid for elsewhere does not give access to HoPetSit's handover code, tracking, history, reviews or help. In the event of a breach, HoPetSit may send a warning and then, if it happens again, suspend the account. The decision is made by a person, and you can challenge it by writing to contact@hopetsit.com.

## 11. Cancellation and refund

- Cancellation by the Petowner more than **72 hours** before the service: **100% automatic refund** (self-cancel from the app).
- Cancellation **72 hours or less** before the service: self-cancellation is no longer available; the Petowner must agree on a **mutual cancellation** with the Petsitter, or open a formal dispute via hopetsit@gmail.com — refunds within this window are reviewed case-by-case.
- Cancellation by the Petsitter (regardless of delay): **100% refund** of the Petowner.
- No-show by the Petsitter: **100% refund** + provider penalty.
- After service has started: no refund, except via successful dispute resolution.

Refunds are processed through Airwallex back to the original payment card within 5 to 10 business days. See https://hopetsit.com/refund for the full Refund Policy.

## 12. Chat and private data

The in-app chat lets the Petowner and the people who respond to their request write to each other **before Payment**. Sharing of email addresses within the chat is **prohibited**; sharing a phone number is permitted after Payment. HopeTSIT reserves the right to automatically moderate chat messages to remove personal contact details not compliant with these rules.

## 13. Loyalty and referral program

Petowners completing 10 Bookings obtain the "Premium" status. Every third completed Booking grants a -10% discount credit, usable on the next Booking. The referral program grants a €5 credit to the referrer upon the referred user's first completed Booking. Credits are non-transferable, non-refundable in cash, non-cumulable with other promotional offers, and expire 12 months after issuance.

## 14. Intellectual property

All content published by HopeTSIT (brand, logo, texts, graphics, code) is the exclusive property of CARDELLI HERMANOS LIMITED. Users retain rights on the content they publish (photos, texts) but grant HopeTSIT a worldwide, royalty-free, non-exclusive licence to use this content for the operation and promotion of the Service.

## 15. Personal data (GDPR)

HoPetSit acts as a data controller for the personal data of its Users. Data is processed on the legal basis of contract execution and, where applicable, consent. Storage duration: account lifetime + 3 years for billing records. Sub-processors: Airwallex (payments — PCI-DSS Level 1 certified), Firebase (auth, push, crashlytics), Cloudinary (media), MongoDB Atlas (database), Google Maps (geolocation). Users have the rights of access, rectification, erasure, portability, and objection, exercisable at **hopetsit@gmail.com**. A detailed Privacy Policy is available inside the app.

## 16. Cookies and tracking

The mobile app uses local storage and analytics events strictly necessary for operation (session management, crash reports). No advertising trackers are used without explicit opt-in.

## 17. Moderation and sanctions

HopeTSIT reserves the right to moderate any User-published content, hide inappropriate reviews, suspend or ban accounts for serious or repeated breaches of these Terms. Three reports of a review trigger an internal alert. Banning is definitive and prevents any new registration.

## 18. Termination

A User may delete their account at any time from the in-app settings. Pending Bookings must first be resolved. Data is deleted within 30 days of deletion, except for legal retention obligations.

## 19. Limitation of liability

Within the maximum limits of applicable law, CARDELLI HERMANOS LIMITED's liability is excluded for any indirect damage, loss of profit, loss of data, or commercial damage. In any event, the maximum aggregate liability of CARDELLI HERMANOS LIMITED is capped at the amount of the User's most recent transaction via the Platform. Force-majeure events suspend all obligations.

## 20. Applicable law

These Terms are governed by the **laws of Hong Kong SAR**, except to the extent that mandatory consumer protection rules of the User's residence country apply. Any dispute that cannot be resolved amicably is submitted to **arbitration before the Hong Kong International Arbitration Centre (HKIAC)**, or, at the User's option if a consumer under EU law, to the competent courts of the User's residence country.

## 21. Customer service

For any question or complaint, please contact **hopetsit@gmail.com**. An initial response is provided within 5 business days.

## 22. Modification of the Terms

HopeTSIT may modify these Terms. A **30-day notice** is sent to active Users before the new version enters into force. Continued use beyond this period implies acceptance of the new version. A User refusing the new version may terminate their account as provided in section 18.
""";

const String _termsFr = r"""
# HopeTSIT — Conditions Générales d'Utilisation

Version 2.5 — Date d'effet : dès la première publication sur les stores.
Dernière mise à jour : 22 décembre 2026.

## 1. Préambule et définitions

Les présentes Conditions Générales d'Utilisation (« CGU ») régissent l'accès et l'utilisation de l'application mobile et de la plateforme HopeTSIT (le « Service »). Le Service est un intermédiaire technique mettant en relation des propriétaires d'animaux (« Petowners ») et des gardiens d'animaux (« Petsitters »), ensemble les « Utilisateurs ».

« Plateforme » désigne l'application HoPetSit, son backend, le tableau de bord admin et tous les services associés. « Réservation » désigne une prestation convenue entre un Petowner et un Petsitter. « Paiement » désigne la somme payée par le Petowner pour une Réservation, traitée par **Airwallex** (certifié PCI-DSS Niveau 1).

## 2. Acceptation des CGU

Par la création d'un compte et l'utilisation du Service, chaque Utilisateur accepte expressément la version en vigueur des présentes CGU. La date et la version d'acceptation sont enregistrées côté serveur. L'utilisation continue après un changement de version vaut acceptation des nouvelles CGU (cf. article 22).

## 3. Identification de l'éditeur

Le Service est édité par **CARDELLI HERMANOS LIMITED** (numéro de société 2671528), siège social Flat/RM A 12/F ZJ 300, 300 Lockhart Road, Wan Chai, Hong Kong. Contact service client : **hopetsit@gmail.com**.

## 4. Objet du Service — exclusion de responsabilité

HopeTSIT est **exclusivement un intermédiaire technique de mise en relation** entre Petowners et Petsitters. CARDELLI HERMANOS LIMITED n'est **PAS** partie au contrat de prestation conclu entre un Petowner et un Petsitter. CARDELLI HERMANOS LIMITED n'est **PAS** responsable, en aucune circonstance, des dommages, accidents, pertes, maladies ou décès d'animaux survenus pendant une prestation, ni des dommages matériels ou corporels subis ou causés par un animal, un Petowner ou un Petsitter. Les Utilisateurs reconnaissent et acceptent que la prestation est effectuée sous la responsabilité exclusive des parties à la Réservation.

## 5. Inscription et comptes

L'inscription nécessite une adresse email valide, un mot de passe sécurisé et l'acceptation des présentes CGU. Chaque Utilisateur garantit l'exactitude des informations fournies et s'engage à les tenir à jour. Les comptes sont personnels et incessibles. Toute utilisation non autorisée doit être signalée sans délai à hopetsit@gmail.com.

## 6. Obligations du Petowner

Le Petowner s'engage à :

- fournir des informations exactes sur la santé, le comportement et les vaccinations de son animal ;
- maintenir les vaccinations à jour et communiquer les coordonnées d'un vétérinaire joignable ;
- souscrire, à sa discrétion, une assurance responsabilité civile vie privée couvrant son animal ;
- réaliser un état des lieux photo/vidéo à la remise et à la restitution de l'animal (vivement recommandé) ;
- régler le montant de la Réservation via la Plateforme ;
- traiter les Petsitters avec respect et se conformer aux règles d'annulation (article 11).

## 7. Obligations du Petsitter

Le Petsitter s'engage à :

- fournir des informations sincères sur son expérience, sa disponibilité et sa localisation ;
- soumettre une pièce d'identité pour vérification avant son premier versement ;
- prendre toutes les précautions raisonnables pour garantir le bien-être de l'animal ;
- informer le Petowner sans délai de tout incident ;
- souscrire, à sa discrétion, une assurance responsabilité civile couvrant la prestation ;
- respecter la description de la prestation et le planning convenu.

## 8. Assurances

La souscription de toute assurance (responsabilité civile, assurance personnelle) jugée nécessaire relève de la responsabilité exclusive des Utilisateurs. CARDELLI HERMANOS LIMITED recommande vivement à chaque Utilisateur de disposer d'une assurance responsabilité civile vie privée. CARDELLI HERMANOS LIMITED ne fournit AUCUNE couverture d'assurance et décline toute responsabilité à cet égard.

## 8 bis. Statut des prestataires, autorisations et obligations fiscales

Les gardiens et promeneurs sont des prestataires indépendants. Ils ne sont ni employés, ni agents, ni mandataires de HoPetSit. Chaque prestataire est seul responsable : (a) d'obtenir et de maintenir les autorisations, agréments, déclarations ou qualifications exigés par la loi de son pays pour la garde ou la promenade d'animaux contre rémunération ; (b) de déclarer les revenus perçus via la plateforme et de payer les impôts et cotisations sociales qui s'y rapportent. HoPetSit peut demander la preuve de ces autorisations et suspendre un compte qui ne les fournit pas, et coopère avec les autorités compétentes lorsque la loi l'exige.

Mandat de facturation : le prestataire autorise CARDELLI HERMANOS LIMITED à établir en son nom et pour son compte, pour chaque réservation payée via la plateforme, le document qui matérialise sa prestation (facture s'il est professionnel, note de prestation s'il est particulier), à partir des informations de facturation qu'il a saisies. Il reste seul responsable de ses déclarations fiscales et sociales et peut mettre fin à ce mandat en fermant son compte. Les frais de plateforme font l'objet d'une facture distincte émise par CARDELLI HERMANOS LIMITED.

## 8 ter. Responsabilité individuelle et conformité aux législations applicables

Chaque utilisateur de HoPetSit, qu'il soit particulier ou professionnel, est personnellement responsable de vérifier que les activités et prestations qu'il propose ou réalise sont légalement autorisées dans son pays de résidence et dans le pays où elles sont exercées.

Il s'engage à respecter l'ensemble des lois et réglementations locales, nationales et internationales applicables, notamment en matière de qualifications, diplômes, certifications, autorisations administratives, déclarations professionnelles, obligations fiscales et sociales, assurances et protection du bien-être animal.

L'inscription sur HoPetSit et la génération de documents de facturation ne constituent en aucun cas une autorisation légale d'exercer.

HoPetSit intervient exclusivement en qualité de plateforme numérique de mise en relation et ne constitue pas l'employeur des prestataires indépendants.

Conformément à l'article 8 du règlement européen (UE) 2022/2065 (Digital Services Act), les fournisseurs de services intermédiaires concernés ne sont pas soumis à une obligation générale de surveillance des informations qu'ils transmettent ou stockent.

Chaque utilisateur demeure responsable des conséquences de ses propres manquements à la réglementation applicable, sans préjudice des obligations légales propres à HoPetSit, notamment en matière de traitement des signalements, de sécurité et de coopération avec les autorités compétentes.

Cette clause s'applique sous réserve des dispositions impératives en vigueur dans chaque juridiction.

## 9. Réservation et acceptation mutuelle

Une Réservation devient ferme et définitive uniquement après (i) acceptation des deux parties et (ii) confirmation du Paiement. Avant le Paiement, chacune des parties peut se rétracter sans frais. Après le Paiement, les règles d'annulation de l'article 11 s'appliquent.

## 10. Paiement

Les paiements sont traités par **Airwallex** (Airwallex (UK) Limited / Airwallex (Hong Kong) Limited), prestataire de paiement certifié PCI-DSS Niveau 1. HoPetSit n'accède jamais aux données de carte bancaire. **Le Petsitter reçoit 100 % de son tarif.** Le Petowner paie ce tarif majoré de **20 % de commission HoPetSit** (15 % avec le badge Top). Exemple : tarif 18 € → 21,60 € payés par le Petowner, 18 € reçus par le Petsitter. HoPetSit encaisse le paiement par l'intermédiaire de son processeur de paiement (Airwallex) et le garde en attente pendant le service ; la part du Petsitter est **libérée dans son portefeuille à la confirmation du Petowner, ou 48 heures après la fin prévue du service**, puis le Petsitter peut la retirer vers son compte bancaire. Ce délai laisse au Petowner le temps d'ouvrir un litige. Les Utilisateurs acceptent que les conditions d'Airwallex s'appliquent aux opérations de paiement.

## 10 bis. Payer sur HoPetSit

Quand un propriétaire et un gardien ou un promeneur se rencontrent grâce à HoPetSit, la réservation et le paiement se font sur HoPetSit. Proposer ou accepter un paiement en dehors de HoPetSit pour cette mise en relation n'est pas autorisé. Une prestation payée ailleurs ne donne pas accès au code de remise, au suivi, à l'historique, aux avis ni à l'aide de HoPetSit. En cas de manquement, HoPetSit peut envoyer un avertissement puis, si cela se répète, suspendre le compte. La décision est prise par une personne, et tu peux la contester en écrivant à contact@hopetsit.com.

## 11. Annulation et remboursement

- Annulation par le Petowner plus de **72 heures** avant la prestation : **remboursement automatique à 100 %** (auto-annulation depuis l'application).
- Annulation **72 heures ou moins** avant la prestation : l'auto-annulation n'est plus disponible ; le Petowner doit convenir d'une **annulation mutuelle** avec le Petsitter, ou ouvrir un litige formel via hopetsit@gmail.com — les remboursements dans cette fenêtre sont étudiés au cas par cas.
- Annulation par le Petsitter (quel que soit le délai) : **remboursement intégral à 100 %** du Petowner.
- No-show du Petsitter : **remboursement intégral** + pénalité prestataire.
- Après le début de la prestation : pas de remboursement, sauf via résolution de litige favorable.

Les remboursements sont effectués via Airwallex vers la carte de paiement d'origine sous 5 à 10 jours ouvrés. Voir https://hopetsit.com/remboursement pour la Politique de Remboursement complète.

## 12. Chat et données privées

Le chat dans l'application permet au Petowner et aux personnes qui répondent à sa demande de s'écrire **avant le Paiement**. Le partage d'adresses email dans le chat est **interdit** ; le partage d'un numéro de téléphone est autorisé après Paiement. HopeTSIT se réserve le droit de modérer automatiquement les messages afin de supprimer les coordonnées personnelles non conformes.

## 13. Programme de fidélité et parrainage

Les Petowners ayant complété 10 Réservations obtiennent le statut « Premium ». Toutes les 3 Réservations complétées, un crédit de -10 % est offert, utilisable sur la Réservation suivante. Le programme de parrainage accorde un crédit de 5 € au parrain lors de la 1ère Réservation complétée par son filleul. Les crédits sont non cessibles, non remboursables en espèces, non cumulables avec d'autres offres promotionnelles et expirent 12 mois après leur émission.

## 14. Propriété intellectuelle

L'ensemble des contenus publiés par HopeTSIT (marque, logo, textes, graphismes, code) est la propriété exclusive de CARDELLI HERMANOS LIMITED. Les Utilisateurs conservent leurs droits sur les contenus qu'ils publient (photos, textes) mais concèdent à HopeTSIT une licence mondiale, à titre gratuit et non exclusif, pour l'exploitation et la promotion du Service.

## 15. Données personnelles (RGPD)

HoPetSit agit en qualité de responsable de traitement. Le traitement est fondé sur l'exécution du contrat et, le cas échéant, sur le consentement. Durée de conservation : durée de vie du compte + 3 ans pour les pièces de facturation. Sous-traitants : Airwallex (paiements — certifié PCI-DSS Niveau 1), Firebase (auth, push, crash), Cloudinary (médias), MongoDB Atlas (base de données), Google Maps (géolocalisation). Les Utilisateurs disposent des droits d'accès, de rectification, d'effacement, de portabilité et d'opposition, à exercer à **hopetsit@gmail.com**. Une Politique de confidentialité détaillée est disponible dans l'application.

## 16. Cookies et traceurs

L'application mobile utilise un stockage local et des événements d'analyse strictement nécessaires au fonctionnement (gestion de session, rapports de plantage). Aucun traceur publicitaire n'est utilisé sans consentement explicite.

## 17. Modération et sanctions

HopeTSIT se réserve le droit de modérer tout contenu publié par les Utilisateurs, de masquer un avis inapproprié, et de suspendre ou bannir un compte en cas de manquement grave ou répété. Trois signalements d'un avis déclenchent une alerte interne. Le bannissement est définitif et empêche toute nouvelle inscription.

## 18. Résiliation

Chaque Utilisateur peut supprimer son compte à tout moment depuis les paramètres de l'application. Les Réservations en cours doivent être soldées au préalable. Les données sont supprimées sous 30 jours, sauf obligation légale de conservation.

## 19. Responsabilité limitée

Dans les limites maximales autorisées par la loi applicable, la responsabilité de CARDELLI HERMANOS LIMITED est exclue pour tout dommage indirect, perte de profit, perte de données ou préjudice commercial. En tout état de cause, la responsabilité maximale agrégée de CARDELLI HERMANOS LIMITED est plafonnée au montant de la dernière transaction de l'Utilisateur via la Plateforme. Les événements de force majeure suspendent toutes les obligations.

## 20. Droit applicable

Les présentes CGU sont régies par la **loi de la Région administrative spéciale de Hong Kong**, sous réserve des règles impératives de protection des consommateurs du pays de résidence de l'Utilisateur. Tout litige non résolu à l'amiable est soumis à **arbitrage devant le Hong Kong International Arbitration Centre (HKIAC)** ou, au choix de l'Utilisateur consommateur UE, aux tribunaux compétents du pays de résidence de l'Utilisateur.

## 21. Service client

Pour toute question ou réclamation, contactez **hopetsit@gmail.com**. Une première réponse est apportée sous 5 jours ouvrés.

## 22. Modification des CGU

HopeTSIT peut modifier les présentes CGU. Un **préavis de 30 jours** est adressé aux Utilisateurs actifs avant l'entrée en vigueur de la nouvelle version. L'utilisation continue au-delà vaut acceptation. Un Utilisateur refusant la nouvelle version peut résilier son compte selon l'article 18.
""";

const String _termsEs = r"""
# HopeTSIT — Términos y Condiciones

Versión 2.5 — Fecha de entrada en vigor: desde la primera publicación en las tiendas.
Última actualización: 22 de diciembre de 2026.

## 1. Preámbulo y definiciones

Los presentes Términos y Condiciones regulan el acceso y uso de la aplicación móvil y la plataforma HopeTSIT (el "Servicio"). El Servicio es un intermediario técnico que pone en contacto a propietarios de animales ("Petowners") y cuidadores de animales ("Petsitters"), conjuntamente los "Usuarios".

## 2. Aceptación

Al crear una cuenta, cada Usuario acepta expresamente los presentes Términos. La fecha y la versión de aceptación se registran en el servidor. El uso continuado tras un cambio de versión supone la aceptación de los nuevos Términos (art. 22).

## 3. Identificación del editor

El Servicio es operado por **CARDELLI HERMANOS LIMITED** (n.º 2671528), con domicilio social en Flat/RM A 12/F ZJ 300, 300 Lockhart Road, Wan Chai, Hong Kong. Contacto: **hopetsit@gmail.com**.

## 4. Objeto — exclusión de responsabilidad

HopeTSIT es **exclusivamente un intermediario técnico de puesta en contacto**. CARDELLI HERMANOS LIMITED **NO** es parte del contrato celebrado entre Petowners y Petsitters. CARDELLI HERMANOS LIMITED **NO** se hace responsable, bajo ninguna circunstancia, de daños, accidentes, pérdidas, enfermedades o muerte de animales durante la prestación, ni de daños materiales o corporales causados por un animal, un Petowner o un Petsitter.

## 5. Registro

El registro requiere un correo electrónico válido, una contraseña segura y la aceptación de los presentes Términos. Las cuentas son personales e intransferibles.

## 6. Obligaciones del Petowner

El Petowner se compromete a:

- proporcionar información exacta sobre la salud y vacunación del animal;
- mantener las vacunas al día y facilitar un veterinario localizable;
- suscribir, a su criterio, un seguro de responsabilidad civil privada;
- realizar una verificación fotográfica/vídeo al entregar y recuperar el animal (muy recomendado);
- pagar el importe pactado a través de la Plataforma;
- tratar al Petsitter con respeto y respetar las reglas de cancelación (art. 11).

## 7. Obligaciones del Petsitter

El Petsitter se compromete a:

- proporcionar información veraz sobre su experiencia, disponibilidad y ubicación;
- presentar un documento de identidad para verificación antes del primer pago;
- adoptar todas las precauciones razonables para garantizar el bienestar del animal;
- informar al Petowner sin demora de cualquier incidente;
- suscribir, a su criterio, un seguro de responsabilidad civil cubriendo el servicio;
- respetar la descripción del servicio y el calendario acordado.

## 8. Seguros

La suscripción de cualquier seguro corresponde exclusivamente a los Usuarios. CARDELLI HERMANOS LIMITED recomienda encarecidamente un seguro de responsabilidad civil privada. CARDELLI HERMANOS LIMITED no ofrece ninguna cobertura y declina cualquier responsabilidad al respecto.

## 8 bis. Condición de los proveedores, autorizaciones y obligaciones fiscales

Los cuidadores y paseadores son proveedores independientes. No son empleados, agentes ni representantes de HoPetSit. Cada proveedor es el único responsable de: (a) obtener y mantener las licencias, autorizaciones, declaraciones o cualificaciones exigidas por la ley de su país para cuidar o pasear animales a cambio de una remuneración; (b) declarar los ingresos obtenidos a través de la plataforma y pagar los impuestos y cotizaciones sociales correspondientes. HoPetSit puede solicitar prueba de dichas autorizaciones, suspender una cuenta que no las aporte y coopera con las autoridades competentes cuando la ley lo exige.

Mandato de facturación: el proveedor autoriza a CARDELLI HERMANOS LIMITED a emitir en su nombre y por su cuenta, por cada reserva pagada a través de la plataforma, el documento que refleja su servicio (factura si es profesional, nota de servicio si es particular), a partir de los datos de facturación que haya introducido. Sigue siendo el único responsable de sus declaraciones fiscales y sociales y puede poner fin a este mandato cerrando su cuenta. La comisión de plataforma se factura por separado por CARDELLI HERMANOS LIMITED.

## 8 ter. Responsabilidad individual y cumplimiento de la legislación aplicable

Cada usuario de HoPetSit, ya sea particular o profesional, es personalmente responsable de verificar que las actividades y servicios que ofrece o realiza están legalmente autorizados en su país de residencia y en el país donde se ejercen.

Se compromete a respetar el conjunto de leyes y reglamentos locales, nacionales e internacionales aplicables, en particular en materia de cualificaciones, títulos, certificaciones, autorizaciones administrativas, declaraciones profesionales, obligaciones fiscales y sociales, seguros y protección del bienestar animal.

La inscripción en HoPetSit y la generación de documentos de facturación no constituyen en ningún caso una autorización legal para ejercer.

HoPetSit interviene exclusivamente en calidad de plataforma digital de intermediación y no es el empleador de los proveedores independientes.

De conformidad con el artículo 8 del Reglamento (UE) 2022/2065 (Ley de Servicios Digitales), los prestadores de servicios intermediarios afectados no están sujetos a una obligación general de supervisión de la información que transmiten o almacenan.

Cada usuario sigue siendo responsable de las consecuencias de sus propios incumplimientos de la normativa aplicable, sin perjuicio de las obligaciones legales propias de HoPetSit, en particular en materia de tratamiento de las denuncias, seguridad y cooperación con las autoridades competentes.

Esta cláusula se aplica sin perjuicio de las disposiciones imperativas vigentes en cada jurisdicción.

## 9. Reserva y aceptación mutua

Una reserva es firme solo tras (i) la aceptación de ambas partes y (ii) la confirmación del pago. Antes del pago, cualquiera de las partes puede retractarse sin coste. Después del pago se aplican las reglas de cancelación (art. 11).

## 10. Pago

Los pagos son procesados por **Airwallex**, un proveedor de pagos certificado PCI-DSS Nivel 1. HoPetSit nunca accede a los datos de la tarjeta. **El Petsitter recibe el 100 % de su tarifa.** El Petowner paga esa tarifa más una **comisión HoPetSit del 20 %** (15 % con la insignia Top). Ejemplo: tarifa de 18 € → 21,60 € pagados por el Petowner, 18 € recibidos por el Petsitter. HoPetSit cobra el pago a través de su procesador de pagos (Airwallex) y lo mantiene en espera durante el servicio; la parte del Petsitter se **libera en su monedero cuando el Petowner confirma el servicio, o 48 horas después de su fin previsto**, y luego el Petsitter puede retirarla a su cuenta bancaria. Este plazo da al Petowner tiempo para abrir una disputa.

## 10 bis. Pagar en HoPetSit

Cuando un propietario y un cuidador o un paseador se conocen gracias a HoPetSit, la reserva y el pago se realizan en HoPetSit. No está permitido proponer o aceptar un pago fuera de HoPetSit por esta puesta en contacto. Un servicio pagado en otro lugar no da acceso al código de entrega, al seguimiento, al historial, a las reseñas ni a la ayuda de HoPetSit. En caso de incumplimiento, HoPetSit puede enviar una advertencia y, si se repite, suspender la cuenta. La decisión la toma una persona, y usted puede impugnarla escribiendo a contact@hopetsit.com.

## 11. Cancelación y reembolso

- Más de **72 horas** antes del servicio: **reembolso automático del 100 %** (auto-cancelación desde la app).
- **72 horas o menos** antes del servicio: la auto-cancelación ya no está disponible; se requiere **cancelación mutua** o un litigio formal vía hopetsit@gmail.com — los reembolsos se evalúan caso por caso.
- Cancelación por parte del Petsitter: **reembolso íntegro del 100 %** del Petowner.
- No-show del Petsitter: **reembolso íntegro** + sanción al prestador.
- Tras el inicio del servicio: sin reembolso, salvo resolución favorable de un litigio.

Los reembolsos se procesan vía Airwallex hacia la tarjeta original en 5-10 días hábiles. Ver https://hopetsit.com/refund para la Política de Reembolso completa.

## 12. Chat

El chat permite al Petowner y a las personas que responden a su solicitud escribirse **antes del pago**. Compartir correos electrónicos está **prohibido**; compartir un teléfono está permitido después del pago. HopeTSIT se reserva el derecho a moderar los mensajes.

## 13. Fidelidad y referidos

Los Petowners que completen 10 reservas obtienen el estado "Premium". Cada 3 reservas completadas se concede un crédito del -10 %. El programa de referidos concede 5 € al referente tras la 1.ª reserva completada del referido. Los créditos son intransferibles, no reembolsables en efectivo, no acumulables con otras promociones, y caducan a los 12 meses.

## 14. Propiedad intelectual

Todos los contenidos publicados por HopeTSIT son propiedad exclusiva de CARDELLI HERMANOS LIMITED. Los Usuarios conservan los derechos sobre sus contenidos pero otorgan a HopeTSIT una licencia mundial, gratuita y no exclusiva para la operación y promoción del Servicio.

## 15. Datos personales (RGPD)

HoPetSit actúa como responsable del tratamiento. Base legal: ejecución del contrato y, en su caso, consentimiento. Plazo de conservación: vida útil de la cuenta + 3 años para facturación. Encargados: Airwallex (pagos — PCI-DSS Nivel 1), Firebase, Cloudinary, MongoDB Atlas, Google Maps. Derechos de acceso, rectificación, supresión, portabilidad y oposición ejercibles en **hopetsit@gmail.com**.

## 16. Cookies

La app móvil usa almacenamiento local y eventos estrictamente necesarios. Sin trackers publicitarios sin consentimiento explícito.

## 17. Moderación y sanciones

HopeTSIT puede moderar cualquier contenido, ocultar valoraciones inapropiadas, suspender o expulsar cuentas por incumplimientos graves o repetidos. Tres denuncias de una valoración activan una alerta interna.

## 18. Terminación

El Usuario puede eliminar su cuenta en cualquier momento desde los ajustes. Las reservas pendientes deben resolverse antes. Los datos se eliminan en 30 días, salvo obligación legal de conservación.

## 19. Responsabilidad limitada

En los límites máximos permitidos por la ley, se excluye la responsabilidad de CARDELLI HERMANOS LIMITED por daños indirectos, lucro cesante, pérdida de datos o perjuicio comercial. La responsabilidad máxima agregada se limita al importe de la última transacción del Usuario. La fuerza mayor suspende todas las obligaciones.

## 20. Ley aplicable

Los presentes Términos se rigen por la **ley de Hong Kong SAR**, sin perjuicio de las normas imperativas de protección del consumidor del país de residencia del Usuario. Los litigios se someten al **HKIAC**, o a discreción del Usuario consumidor UE, a los tribunales de su país de residencia.

## 21. Atención al cliente

**hopetsit@gmail.com**. Primera respuesta en 5 días hábiles.

## 22. Modificación

Preaviso de **30 días** antes de la entrada en vigor de una nueva versión. El uso continuado implica aceptación. La denegación permite resolver la cuenta (art. 18).
""";

const String _termsDe = r"""
# HopeTSIT — Nutzungsbedingungen

Version 2.5 — Inkrafttreten: ab der ersten Veröffentlichung in den App-Stores.
Zuletzt aktualisiert: 22. Dezember 2026.

## 1. Präambel und Definitionen

Diese Nutzungsbedingungen regeln den Zugang zur und die Nutzung der mobilen Anwendung und der Plattform HopeTSIT (der "Dienst"). Der Dienst ist ein technischer Vermittler zwischen Tierhaltern ("Petowners") und Tierbetreuern ("Petsitters"), gemeinsam die "Nutzer".

## 2. Annahme

Mit der Kontoerstellung nimmt jeder Nutzer die aktuelle Fassung dieser Bedingungen ausdrücklich an. Datum und Version der Annahme werden serverseitig protokolliert. Die fortgesetzte Nutzung nach einer Versionsänderung gilt als Annahme der neuen Bedingungen (Art. 22).

## 3. Anbieterkennung

Der Dienst wird betrieben von **CARDELLI HERMANOS LIMITED** (Gesellschaftsnummer 2671528), Sitz Flat/RM A 12/F ZJ 300, 300 Lockhart Road, Wan Chai, Hongkong. Kundenservice: **hopetsit@gmail.com**.

## 4. Zweck — Haftungsausschluss

HopeTSIT ist **ausschließlich ein technischer Vermittler**. CARDELLI HERMANOS LIMITED ist **KEINE** Vertragspartei des Betreuungsvertrags zwischen Petowners und Petsitters. CARDELLI HERMANOS LIMITED haftet unter keinen Umständen für Schäden, Unfälle, Verluste, Krankheiten oder Tod von Tieren während eines Dienstes, noch für Sach- oder Personenschäden.

## 5. Registrierung

Die Registrierung erfordert eine gültige E-Mail-Adresse, ein sicheres Passwort und die Annahme dieser Bedingungen. Konten sind persönlich und nicht übertragbar.

## 6. Pflichten des Petowners

Der Petowner verpflichtet sich insbesondere: genaue Angaben zu Gesundheit und Impfstatus des Tieres zu machen; einen erreichbaren Tierarzt anzugeben; nach eigenem Ermessen eine private Haftpflichtversicherung abzuschließen; bei Übergabe und Rückgabe eine Foto-/Video-Bestandsaufnahme zu erstellen (empfohlen); den vereinbarten Betrag über die Plattform zu zahlen; sich an die Stornoregeln (Art. 11) zu halten.

## 7. Pflichten des Petsitters

Der Petsitter verpflichtet sich insbesondere: wahrheitsgemäße Angaben zu Erfahrung, Verfügbarkeit und Ort zu machen; vor der ersten Auszahlung ein Ausweisdokument zur Verifizierung einzureichen; alle zumutbaren Vorkehrungen für das Wohl des Tieres zu treffen; den Petowner unverzüglich über Vorfälle zu informieren; die Dienstbeschreibung und den vereinbarten Zeitplan einzuhalten.

## 8. Versicherungen

Der Abschluss von Versicherungen liegt ausschließlich in der Verantwortung der Nutzer. CARDELLI HERMANOS LIMITED empfiehlt dringend eine private Haftpflichtversicherung. CARDELLI HERMANOS LIMITED bietet keinerlei Versicherungsdeckung.

## 8a. Status der Anbieter, Genehmigungen und steuerliche Pflichten

Tiersitter und Hundeausführer sind unabhängige Anbieter. Sie sind weder Angestellte noch Vertreter oder Beauftragte von HoPetSit. Jeder Anbieter ist allein dafür verantwortlich: (a) alle Genehmigungen, Erlaubnisse (z. B. nach § 11 Tierschutzgesetz in Deutschland), Anmeldungen oder Qualifikationen einzuholen und aufrechtzuerhalten, die das Recht seines Landes für die entgeltliche Betreuung oder das Ausführen von Tieren verlangt; (b) die über die Plattform erzielten Einnahmen zu versteuern und die damit verbundenen Steuern und Sozialabgaben zu entrichten. HoPetSit kann einen Nachweis dieser Genehmigungen verlangen, ein Konto sperren, das ihn nicht erbringt, und arbeitet mit den zuständigen Behörden zusammen, wenn das Gesetz dies verlangt.

Abrechnungsmandat: Der Anbieter ermächtigt CARDELLI HERMANOS LIMITED, für jede über die Plattform bezahlte Buchung in seinem Namen und für seine Rechnung das Dokument zu erstellen, das seine Leistung belegt (Rechnung, wenn er gewerblich tätig ist, Leistungsnachweis, wenn er Privatperson ist), auf Grundlage der von ihm eingegebenen Abrechnungsdaten. Er bleibt allein für seine steuerlichen und sozialrechtlichen Erklärungen verantwortlich und kann dieses Mandat durch Schließung seines Kontos beenden. Die Plattformgebühr wird von CARDELLI HERMANOS LIMITED gesondert in Rechnung gestellt.

## 8b. Eigenverantwortung und Einhaltung der anwendbaren Gesetze

Jeder Nutzer von HoPetSit, ob Privatperson oder Gewerbetreibender, ist persönlich dafür verantwortlich zu prüfen, dass die von ihm angebotenen oder erbrachten Tätigkeiten und Leistungen in seinem Wohnsitzland und in dem Land, in dem sie ausgeübt werden, gesetzlich zulässig sind.

Er verpflichtet sich, sämtliche anwendbaren lokalen, nationalen und internationalen Gesetze und Vorschriften einzuhalten, insbesondere in Bezug auf Qualifikationen, Abschlüsse, Zertifizierungen, behördliche Genehmigungen, gewerbliche Anmeldungen, steuerliche und sozialversicherungsrechtliche Pflichten, Versicherungen und den Schutz des Tierwohls.

Die Registrierung bei HoPetSit und die Erstellung von Abrechnungsdokumenten stellen in keinem Fall eine gesetzliche Erlaubnis zur Ausübung einer Tätigkeit dar.

HoPetSit handelt ausschließlich als digitale Vermittlungsplattform und ist nicht der Arbeitgeber der unabhängigen Anbieter.

Gemäß Artikel 8 der Verordnung (EU) 2022/2065 (Gesetz über digitale Dienste) unterliegen die betroffenen Anbieter von Vermittlungsdiensten keiner allgemeinen Verpflichtung zur Überwachung der von ihnen übermittelten oder gespeicherten Informationen.

Jeder Nutzer bleibt für die Folgen seiner eigenen Verstöße gegen die anwendbaren Vorschriften verantwortlich, unbeschadet der eigenen gesetzlichen Pflichten von HoPetSit, insbesondere hinsichtlich der Bearbeitung von Meldungen, der Sicherheit und der Zusammenarbeit mit den zuständigen Behörden.

Diese Klausel gilt vorbehaltlich der in jeder Rechtsordnung geltenden zwingenden Bestimmungen.

## 9. Buchung und gegenseitige Annahme

Eine Buchung wird erst nach (i) Annahme durch beide Parteien und (ii) Zahlungsbestätigung verbindlich. Vor der Zahlung kann jede Partei kostenfrei zurücktreten. Nach der Zahlung gelten die Stornoregeln (Art. 11).

## 10. Zahlung

Zahlungen werden von **Airwallex** (PCI-DSS Level 1 zertifiziert) abgewickelt. HoPetSit greift niemals auf Kartendaten zu. **Der Petsitter erhält 100 % seines Tarifs.** Der Petowner zahlt diesen Tarif zuzüglich einer **HoPetSit-Provision von 20 %** (15 % mit dem Top-Abzeichen). Beispiel: Tarif 18 € → 21,60 € vom Petowner gezahlt, 18 € vom Petsitter erhalten. HoPetSit zieht die Zahlung über seinen Zahlungsabwickler (Airwallex) ein und hält sie während der Leistung zurück; der Anteil des Petsitters wird **in das Wallet des Petsitters freigegeben, sobald der Petowner die Leistung bestätigt, oder 48 Stunden nach dem geplanten Ende**, und kann dann auf das Bankkonto des Petsitters ausgezahlt werden. Dieser Zeitraum gibt dem Petowner Zeit, einen Streitfall zu eröffnen.

## 10a. Bezahlen über HoPetSit

Wenn sich ein Tierhalter und ein Tiersitter oder Gassigeher über HoPetSit kennenlernen, erfolgen Buchung und Zahlung über HoPetSit. Eine Zahlung außerhalb von HoPetSit für diese Vermittlung anzubieten oder anzunehmen, ist nicht erlaubt. Eine anderswo bezahlte Leistung gibt keinen Zugang zum Übergabecode, zur Verfolgung, zum Verlauf, zu den Bewertungen oder zur Hilfe von HoPetSit. Bei einem Verstoß kann HoPetSit eine Verwarnung senden und, wenn sich dies wiederholt, das Konto sperren. Die Entscheidung trifft ein Mensch, und Sie können sie anfechten, indem Sie an contact@hopetsit.com schreiben.

## 11. Stornierung und Erstattung

- Stornierung durch den Petowner mehr als **72 Stunden** vor der Leistung: **100 % automatische Rückerstattung** (Selbst-Stornierung in der App).
- **72 Stunden oder weniger** vor der Leistung: Selbst-Stornierung nicht mehr verfügbar; eine **gegenseitige Stornierung** mit dem Petsitter oder ein formelles Streitverfahren über hopetsit@gmail.com ist erforderlich — Rückerstattungen werden im Einzelfall geprüft.
- Stornierung durch den Petsitter: **100 % volle Rückerstattung** des Petowners.
- No-Show des Petsitters: **volle Rückerstattung** + Sanktion gegen den Anbieter.
- Nach Beginn der Leistung: keine Rückerstattung, außer durch erfolgreiche Streitbeilegung.

Rückerstattungen erfolgen über Airwallex auf die ursprüngliche Zahlungskarte in 5–10 Werktagen. Vollständige Rückerstattungsrichtlinie unter https://hopetsit.com/refund.

## 12. Chat

Im Chat können der Petowner und die Personen, die auf seine Anfrage antworten, einander **schon vor der Zahlung** schreiben. Das Teilen von E-Mail-Adressen ist **untersagt**; das Teilen einer Telefonnummer ist nach Zahlung erlaubt.

## 13. Treue- und Empfehlungsprogramm

Petowners erhalten den "Premium"-Status nach 10 abgeschlossenen Buchungen. Alle 3 abgeschlossenen Buchungen gibt es ein -10 %-Guthaben. Das Empfehlungsprogramm gewährt 5 € Guthaben bei der 1. abgeschlossenen Buchung des Geworbenen. Guthaben sind nicht übertragbar, nicht auszahlbar, nicht mit anderen Aktionen kombinierbar und verfallen nach 12 Monaten.

## 14. Geistiges Eigentum

Alle von HopeTSIT veröffentlichten Inhalte sind ausschließliches Eigentum von CARDELLI HERMANOS LIMITED. Nutzer behalten Rechte an eigenen Inhalten, gewähren HopeTSIT jedoch eine weltweite, unentgeltliche, nicht ausschließliche Lizenz.

## 15. Personenbezogene Daten (DSGVO)

HoPetSit ist Verantwortlicher. Rechtsgrundlage: Vertragserfüllung und ggf. Einwilligung. Aufbewahrung: Kontolaufzeit + 3 Jahre für Abrechnungsunterlagen. Auftragsverarbeiter: Airwallex (Zahlungen — PCI-DSS Level 1), Firebase, Cloudinary, MongoDB Atlas, Google Maps. Rechte auf Auskunft, Berichtigung, Löschung, Übertragbarkeit und Widerspruch: **hopetsit@gmail.com**.

## 16. Cookies

Die App nutzt lokalen Speicher und für den Betrieb erforderliche Analyseereignisse. Keine Werbetracker ohne ausdrückliche Einwilligung.

## 17. Moderation

HopeTSIT behält sich das Recht vor, Inhalte zu moderieren, Bewertungen auszublenden, Konten zu sperren oder zu verbannen. Drei Meldungen einer Bewertung lösen eine interne Warnung aus.

## 18. Kündigung

Nutzer können ihr Konto jederzeit aus den Einstellungen löschen. Laufende Buchungen müssen zuvor abgewickelt werden. Datenlöschung innerhalb von 30 Tagen, vorbehaltlich gesetzlicher Aufbewahrungspflichten.

## 19. Haftungsbeschränkung

Im gesetzlich zulässigen Rahmen ist die Haftung für mittelbare Schäden, entgangenen Gewinn, Datenverlust oder wirtschaftlichen Schaden ausgeschlossen. Die maximale Gesamthaftung ist auf den Betrag der letzten Nutzer-Transaktion begrenzt. Höhere Gewalt setzt alle Pflichten aus.

## 20. Anwendbares Recht

Diese Bedingungen unterliegen dem **Recht der Sonderverwaltungsregion Hongkong**, unbeschadet zwingender Verbraucherschutzvorschriften des Wohnsitzlandes des Nutzers. Streitigkeiten werden dem **HKIAC** unterbreitet oder — nach Wahl des EU-Verbrauchers — den zuständigen Gerichten seines Wohnsitzlandes.

## 21. Kundenservice

**hopetsit@gmail.com**. Erstantwort innerhalb von 5 Werktagen.

## 22. Änderung

**30 Tage** Vorankündigung vor Inkrafttreten einer neuen Version. Fortgesetzte Nutzung gilt als Annahme.
""";

const String _termsIt = r"""
# HopeTSIT — Termini e Condizioni

Versione 2.5 — Data di entrata in vigore: dalla prima pubblicazione sugli store.
Ultimo aggiornamento: 22 dicembre 2026.

## 1. Premessa e definizioni

I presenti Termini e Condizioni regolano l'accesso e l'uso dell'applicazione mobile e della piattaforma HopeTSIT (il "Servizio"). Il Servizio è un intermediario tecnico che mette in contatto proprietari di animali ("Petowners") e pet sitter ("Petsitters"), insieme gli "Utenti".

## 2. Accettazione

Con la creazione di un account, ogni Utente accetta espressamente la versione in vigore dei presenti Termini. Data e versione dell'accettazione sono registrate sul server. L'uso continuato dopo un cambio di versione implica l'accettazione dei nuovi Termini (art. 22).

## 3. Identificazione dell'editore

Il Servizio è gestito da **CARDELLI HERMANOS LIMITED** (n. 2671528), sede legale Flat/RM A 12/F ZJ 300, 300 Lockhart Road, Wan Chai, Hong Kong. Contatto: **hopetsit@gmail.com**.

## 4. Oggetto — esclusione di responsabilità

HopeTSIT è **esclusivamente un intermediario tecnico**. CARDELLI HERMANOS LIMITED **NON** è parte del contratto tra Petowners e Petsitters. CARDELLI HERMANOS LIMITED **NON** è responsabile, in alcuna circostanza, di danni, incidenti, perdite, malattie o decessi di animali durante la prestazione, né di danni materiali o personali.

## 5. Registrazione

La registrazione richiede un'email valida, una password sicura e l'accettazione dei Termini. Gli account sono personali e non cedibili.

## 6. Obblighi del Petowner

Il Petowner si impegna a: fornire informazioni esatte su salute e vaccinazioni dell'animale; mantenere le vaccinazioni aggiornate e comunicare un veterinario reperibile; sottoscrivere, a sua discrezione, un'assicurazione RC privata; effettuare un inventario foto/video alla consegna e restituzione (raccomandato); pagare l'importo pattuito tramite la Piattaforma; rispettare le regole di cancellazione (art. 11).

## 7. Obblighi del Petsitter

Il Petsitter si impegna a: fornire informazioni veritiere su esperienza, disponibilità e ubicazione; inviare un documento d'identità per la verifica prima del primo pagamento; adottare tutte le precauzioni ragionevoli per il benessere dell'animale; informare tempestivamente il Petowner di qualsiasi incidente; rispettare la descrizione del servizio e il calendario pattuito.

## 8. Assicurazioni

La sottoscrizione di qualsiasi assicurazione spetta esclusivamente agli Utenti. CARDELLI HERMANOS LIMITED raccomanda vivamente un'assicurazione RC privata. CARDELLI HERMANOS LIMITED non offre alcuna copertura.

## 8 bis. Status dei prestatori, autorizzazioni e obblighi fiscali

Pet sitter e dog walker sono prestatori indipendenti. Non sono dipendenti, agenti né mandatari di HoPetSit. Ogni prestatore è l'unico responsabile di: (a) ottenere e mantenere le licenze, autorizzazioni, dichiarazioni o qualifiche richieste dalla legge del proprio Paese per custodire o portare a spasso animali dietro compenso; (b) dichiarare i redditi percepiti tramite la piattaforma e pagare le imposte e i contributi sociali relativi. HoPetSit può richiedere la prova di tali autorizzazioni, sospendere un account che non le fornisce e collabora con le autorità competenti quando la legge lo richiede.

Mandato di fatturazione: il prestatore autorizza CARDELLI HERMANOS LIMITED a emettere in suo nome e per suo conto, per ogni prenotazione pagata tramite la piattaforma, il documento che attesta la sua prestazione (fattura se è un professionista, nota di prestazione se è un privato), sulla base dei dati di fatturazione da lui inseriti. Resta l'unico responsabile delle proprie dichiarazioni fiscali e previdenziali e può porre fine a questo mandato chiudendo il proprio account. La commissione di piattaforma è fatturata separatamente da CARDELLI HERMANOS LIMITED.

## 8 ter. Responsabilità individuale e conformità alle normative applicabili

Ogni utente di HoPetSit, sia privato che professionista, è personalmente responsabile di verificare che le attività e le prestazioni che propone o svolge siano legalmente autorizzate nel proprio Paese di residenza e nel Paese in cui vengono esercitate.

Si impegna a rispettare l'insieme delle leggi e dei regolamenti locali, nazionali e internazionali applicabili, in particolare in materia di qualifiche, diplomi, certificazioni, autorizzazioni amministrative, dichiarazioni professionali, obblighi fiscali e previdenziali, assicurazioni e tutela del benessere animale.

L'iscrizione a HoPetSit e la generazione di documenti di fatturazione non costituiscono in alcun caso un'autorizzazione legale all'esercizio dell'attività.

HoPetSit interviene esclusivamente in qualità di piattaforma digitale di intermediazione e non è il datore di lavoro dei prestatori indipendenti.

Conformemente all'articolo 8 del regolamento (UE) 2022/2065 (Digital Services Act), i prestatori di servizi intermediari interessati non sono soggetti a un obbligo generale di sorveglianza sulle informazioni che trasmettono o memorizzano.

Ogni utente resta responsabile delle conseguenze delle proprie violazioni della normativa applicabile, senza pregiudizio degli obblighi legali propri di HoPetSit, in particolare in materia di gestione delle segnalazioni, di sicurezza e di cooperazione con le autorità competenti.

La presente clausola si applica fatte salve le disposizioni imperative in vigore in ciascuna giurisdizione.

## 9. Prenotazione e accettazione reciproca

Una prenotazione diventa definitiva solo dopo (i) l'accettazione di entrambe le parti e (ii) la conferma del pagamento. Prima del pagamento, ciascuna parte può ritirarsi senza costi. Dopo il pagamento si applicano le regole di cancellazione (art. 11).

## 10. Pagamento

I pagamenti sono gestiti da **Airwallex** (certificato PCI-DSS Livello 1). HoPetSit non accede mai ai dati delle carte. **Il Petsitter riceve il 100 % della sua tariffa.** Il Petowner paga tale tariffa più una **commissione HoPetSit del 20 %** (15 % con il badge Top). Esempio: tariffa 18 € → 21,60 € pagati dal Petowner, 18 € ricevuti dal Petsitter. HoPetSit incassa il pagamento tramite il suo sistema di pagamento (Airwallex) e lo tiene in sospeso durante il servizio; la quota del Petsitter viene **rilasciata nel suo portafoglio quando il Petowner conferma il servizio, o 48 ore dopo la fine prevista**, e il Petsitter può poi prelevarla sul proprio conto bancario. Questo periodo lascia al Petowner il tempo di aprire una controversia.

## 10 bis. Pagare su HoPetSit

Quando un proprietario e un pet sitter o un dog walker si incontrano grazie a HoPetSit, la prenotazione e il pagamento avvengono su HoPetSit. Proporre o accettare un pagamento al di fuori di HoPetSit per questa messa in contatto non è consentito. Una prestazione pagata altrove non dà accesso al codice di consegna, al monitoraggio, alla cronologia, alle recensioni né all'assistenza di HoPetSit. In caso di violazione, HoPetSit può inviare un avvertimento e poi, se si ripete, sospendere l'account. La decisione viene presa da una persona, e Lei può contestarla scrivendo a contact@hopetsit.com.

## 11. Cancellazione e rimborso

- Più di **72 ore** prima del servizio: **rimborso automatico al 100 %** (auto-cancellazione dall'app).
- **72 ore o meno** prima del servizio: l'auto-cancellazione non è più disponibile; è richiesta una **cancellazione mutuale** o un litigio formale via hopetsit@gmail.com — rimborsi valutati caso per caso.
- Cancellazione da parte del Petsitter: **rimborso integrale al 100 %** del Petowner.
- No-show del Petsitter: **rimborso integrale** + sanzione al fornitore.
- Dopo l'inizio del servizio: nessun rimborso, salvo risoluzione favorevole di un litigio.

Rimborsi via Airwallex sulla carta originale in 5-10 giorni lavorativi. Politica di rimborso completa su https://hopetsit.com/refund.

## 12. Chat

La chat consente al Petowner e alle persone che rispondono alla sua richiesta di scriversi **prima del pagamento**. La condivisione di email è **vietata**; la condivisione di un numero di telefono è permessa dopo il pagamento.

## 13. Fedeltà e referral

I Petowners che completano 10 prenotazioni ottengono lo stato "Premium". Ogni 3 prenotazioni completate un credito del -10 %. Il programma referral concede 5 € al referrer alla 1ª prenotazione completata del referral. I crediti sono non cedibili, non rimborsabili in contanti, non cumulabili e scadono dopo 12 mesi.

## 14. Proprietà intellettuale

Tutti i contenuti pubblicati da HopeTSIT sono proprietà esclusiva di CARDELLI HERMANOS LIMITED. Gli Utenti mantengono i diritti sui propri contenuti ma concedono a HopeTSIT una licenza mondiale, gratuita e non esclusiva.

## 15. Dati personali (GDPR)

HoPetSit è titolare del trattamento. Base giuridica: esecuzione del contratto e, se del caso, consenso. Conservazione: durata dell'account + 3 anni per fatturazione. Responsabili: Airwallex (pagamenti — PCI-DSS Livello 1), Firebase, Cloudinary, MongoDB Atlas, Google Maps. Diritti di accesso, rettifica, cancellazione, portabilità e opposizione: **hopetsit@gmail.com**.

## 16. Cookie

L'app usa storage locale ed eventi strettamente necessari. Nessun tracker pubblicitario senza consenso esplicito.

## 17. Moderazione

HopeTSIT può moderare i contenuti, nascondere recensioni inappropriate, sospendere o bandire account. Tre segnalazioni attivano un'allerta interna.

## 18. Cessazione

L'Utente può eliminare il proprio account in qualsiasi momento dalle impostazioni. Le prenotazioni in corso devono essere prima risolte. Dati eliminati entro 30 giorni, salvo obblighi legali.

## 19. Responsabilità limitata

Nei limiti massimi consentiti dalla legge, è esclusa la responsabilità per danni indiretti, lucro cessante, perdita di dati o danno commerciale. La responsabilità massima è limitata all'importo dell'ultima transazione dell'Utente.

## 20. Legge applicabile

Si applica la **legge della SAR di Hong Kong**, salve le norme imperative di tutela del consumatore del paese di residenza. Controversie al **HKIAC** o, a scelta del consumatore UE, ai tribunali del paese di residenza.

## 21. Assistenza clienti

**hopetsit@gmail.com**. Prima risposta entro 5 giorni lavorativi.

## 22. Modifica

**30 giorni** di preavviso prima dell'entrata in vigore. L'uso continuato implica accettazione.
""";

const String _termsPt = r"""
# HopeTSIT — Termos e Condições

Versão 2.5 — Data de entrada em vigor: a partir da primeira publicação nas stores.
Última atualização: 22 de dezembro de 2026.

## 1. Preâmbulo e definições

Os presentes Termos e Condições regulam o acesso e a utilização da aplicação móvel e da plataforma HopeTSIT (o "Serviço"). O Serviço é um intermediário técnico que coloca em contacto proprietários de animais ("Petowners") e cuidadores de animais ("Petsitters"), em conjunto os "Utilizadores".

## 2. Aceitação

Ao criar uma conta, cada Utilizador aceita expressamente a versão em vigor dos presentes Termos. Data e versão da aceitação são registadas no servidor. A utilização continuada após alteração implica aceitação (art. 22).

## 3. Identificação do editor

O Serviço é operado pela **CARDELLI HERMANOS LIMITED** (n.º 2671528), sede social em Flat/RM A 12/F ZJ 300, 300 Lockhart Road, Wan Chai, Hong Kong. Contacto: **hopetsit@gmail.com**.

## 4. Objeto — exclusão de responsabilidade

A HopeTSIT é **exclusivamente um intermediário técnico de contacto**. A CARDELLI HERMANOS LIMITED **NÃO** é parte do contrato entre Petowners e Petsitters. A CARDELLI HERMANOS LIMITED **NÃO** é responsável, em nenhuma circunstância, por danos, acidentes, perdas, doenças ou morte de animais durante a prestação, nem por danos materiais ou pessoais.

## 5. Registo

Requer email válido, palavra-passe segura e aceitação dos presentes Termos. As contas são pessoais e intransmissíveis.

## 6. Obrigações do Petowner

Prestar informações exatas sobre saúde e vacinação; manter vacinas atualizadas e indicar veterinário contactável; subscrever, a seu critério, seguro de responsabilidade civil privada; realizar inventário foto/vídeo na entrega e devolução (recomendado); pagar o valor acordado pela Plataforma; respeitar as regras de cancelamento (art. 11).

## 7. Obrigações do Petsitter

Prestar informações verídicas sobre experiência, disponibilidade e localização; submeter documento de identidade para verificação antes do primeiro pagamento; tomar todas as precauções razoáveis para o bem-estar do animal; informar o Petowner sem demora de qualquer incidente; cumprir a descrição do serviço e o calendário acordado.

## 8. Seguros

A subscrição de qualquer seguro compete exclusivamente aos Utilizadores. A CARDELLI HERMANOS LIMITED recomenda vivamente um seguro RC privado. A CARDELLI HERMANOS LIMITED não oferece qualquer cobertura.

## 8-A. Estatuto dos prestadores, autorizações e obrigações fiscais

Os cuidadores e passeadores são prestadores independentes. Não são empregados, agentes nem mandatários da HoPetSit. Cada prestador é o único responsável por: (a) obter e manter as licenças, autorizações, declarações ou qualificações exigidas pela lei do seu país para cuidar ou passear animais mediante remuneração; (b) declarar os rendimentos obtidos através da plataforma e pagar os impostos e contribuições sociais correspondentes. A HoPetSit pode exigir prova dessas autorizações, suspender uma conta que não as apresente e coopera com as autoridades competentes quando a lei o exige.

Mandato de faturação: o prestador autoriza a CARDELLI HERMANOS LIMITED a emitir em seu nome e por sua conta, para cada reserva paga através da plataforma, o documento que comprova a sua prestação (fatura se for profissional, nota de prestação se for particular), com base nos dados de faturação que introduziu. Continua a ser o único responsável pelas suas declarações fiscais e sociais e pode pôr termo a este mandato encerrando a sua conta. A taxa de plataforma é faturada separadamente pela CARDELLI HERMANOS LIMITED.

## 8-B. Responsabilidade individual e conformidade com a legislação aplicável

Cada utilizador da HoPetSit, seja particular ou profissional, é pessoalmente responsável por verificar que as atividades e prestações que propõe ou realiza são legalmente autorizadas no seu país de residência e no país onde são exercidas.

Compromete-se a respeitar o conjunto das leis e regulamentos locais, nacionais e internacionais aplicáveis, nomeadamente em matéria de qualificações, diplomas, certificações, autorizações administrativas, declarações profissionais, obrigações fiscais e sociais, seguros e proteção do bem-estar animal.

A inscrição na HoPetSit e a emissão de documentos de faturação não constituem em caso algum uma autorização legal para exercer.

A HoPetSit intervém exclusivamente na qualidade de plataforma digital de intermediação e não é a entidade empregadora dos prestadores independentes.

Em conformidade com o artigo 8.º do Regulamento (UE) 2022/2065 (Regulamento dos Serviços Digitais), os prestadores de serviços intermediários em causa não estão sujeitos a uma obrigação geral de vigilância das informações que transmitem ou armazenam.

Cada utilizador continua a ser responsável pelas consequências dos seus próprios incumprimentos da regulamentação aplicável, sem prejuízo das obrigações legais próprias da HoPetSit, nomeadamente em matéria de tratamento de denúncias, segurança e cooperação com as autoridades competentes.

A presente cláusula aplica-se sem prejuízo das disposições imperativas em vigor em cada jurisdição.

## 9. Reserva e aceitação mútua

Uma reserva torna-se firme apenas após (i) aceitação por ambas as partes e (ii) confirmação do pagamento. Antes do pagamento, qualquer parte pode retratar-se sem custos. Após o pagamento aplicam-se as regras de cancelamento (art. 11).

## 10. Pagamento

Os pagamentos são processados pela **Airwallex** (certificado PCI-DSS Nível 1). A HoPetSit nunca acede aos dados de cartão. **O Petsitter recebe 100 % da sua tarifa.** O Petowner paga essa tarifa acrescida de uma **comissão HoPetSit de 20 %** (15 % com o selo Top). Exemplo: tarifa de 18 € → 21,60 € pagos pelo Petowner, 18 € recebidos pelo Petsitter. A HoPetSit cobra o pagamento através do seu processador de pagamentos (Airwallex) e mantém-no em espera durante o serviço; a parte do Petsitter é **libertada na sua carteira quando o Petowner confirma o serviço, ou 48 horas após o fim previsto**, e o Petsitter pode depois levantá-la para a sua conta bancária. Este prazo dá ao Petowner tempo para abrir uma disputa.

## 10-A. Pagar na HoPetSit

Quando um dono e um pet sitter ou um passeador se encontram graças à HoPetSit, a reserva e o pagamento são feitos na HoPetSit. Propor ou aceitar um pagamento fora da HoPetSit para este contacto não é permitido. Um serviço pago noutro lugar não dá acesso ao código de entrega, ao acompanhamento, ao histórico, às avaliações nem à ajuda da HoPetSit. Em caso de incumprimento, a HoPetSit pode enviar um aviso e depois, se voltar a acontecer, suspender a conta. A decisão é tomada por uma pessoa, e pode contestá-la escrevendo para contact@hopetsit.com.

## 11. Cancelamento e reembolso

- Mais de **72 horas** antes do serviço: **reembolso automático de 100 %** (auto-cancelamento na app).
- **72 horas ou menos** antes do serviço: o auto-cancelamento já não está disponível; é necessário um **cancelamento mútuo** com o Petsitter ou abrir um litígio formal via hopetsit@gmail.com — reembolsos avaliados caso a caso.
- Cancelamento pelo Petsitter: **reembolso integral de 100 %** ao Petowner.
- No-show do Petsitter: **reembolso integral** + sanção ao prestador.
- Após o início do serviço: sem reembolso, salvo resolução favorável de litígio.

Reembolsos via Airwallex para o cartão original em 5-10 dias úteis. Política de Reembolso completa em https://hopetsit.com/refund.

## 12. Chat

O chat permite ao Petowner e às pessoas que respondem ao seu pedido escreverem-se **antes do pagamento**. Partilhar emails é **proibido**; partilhar um número de telefone é permitido após pagamento.

## 13. Fidelidade e indicações

Os Petowners que completem 10 reservas obtêm o estatuto "Premium". Cada 3 reservas concluídas um crédito de -10 %. O programa de indicações concede 5 € na 1.ª reserva concluída do indicado. Créditos intransmissíveis, não reembolsáveis em dinheiro, não cumuláveis, validade 12 meses.

## 14. Propriedade intelectual

Todos os conteúdos publicados pela HopeTSIT são propriedade exclusiva da CARDELLI HERMANOS LIMITED. Os Utilizadores mantêm direitos sobre os seus conteúdos mas concedem à HopeTSIT uma licença mundial, gratuita e não exclusiva.

## 15. Dados pessoais (RGPD)

A HoPetSit é responsável pelo tratamento. Base legal: execução do contrato e, quando aplicável, consentimento. Conservação: duração da conta + 3 anos para faturação. Subcontratantes: Airwallex (pagamentos — PCI-DSS Nível 1), Firebase, Cloudinary, MongoDB Atlas, Google Maps. Direitos de acesso, retificação, apagamento, portabilidade e oposição: **hopetsit@gmail.com**.

## 16. Cookies

A aplicação usa armazenamento local e eventos estritamente necessários. Sem rastreadores publicitários sem consentimento explícito.

## 17. Moderação

A HopeTSIT pode moderar conteúdos, ocultar avaliações impróprias, suspender ou banir contas. Três denúncias ativam alerta interno.

## 18. Cessação

O Utilizador pode eliminar a conta a qualquer momento. Reservas pendentes devem ser primeiro resolvidas. Dados eliminados em 30 dias, salvo obrigação legal.

## 19. Responsabilidade limitada

Nos limites da lei, exclui-se a responsabilidade por danos indiretos, lucros cessantes, perda de dados ou prejuízo comercial. Responsabilidade máxima limitada ao valor da última transação.

## 20. Lei aplicável

Rege-se pela **lei da RAE de Hong Kong**, sem prejuízo das normas imperativas de proteção do consumidor do país de residência. Litígios submetidos ao **HKIAC** ou, à escolha do consumidor UE, aos tribunais competentes do país de residência.

## 21. Apoio ao cliente

**hopetsit@gmail.com**. Primeira resposta em 5 dias úteis.

## 22. Alteração

**30 dias** de pré-aviso antes da entrada em vigor. Utilização continuada implica aceitação.
""";

const Map<String, String> termsOfServiceByLocale = <String, String>{
  'en': _termsEn,
  'fr': _termsFr,
  'es': _termsEs,
  'de': _termsDe,
  'it': _termsIt,
  'pt': _termsPt,
};

String termsOfServiceForLocale(String languageCode) {
  final code = languageCode.toLowerCase();
  return termsOfServiceByLocale[code] ?? termsOfServiceByLocale['en']!;
}
