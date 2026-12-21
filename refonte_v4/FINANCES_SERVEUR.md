# Finances V4 — routes du serveur (FLO, 21/12/2026)

Pour ADA (affichage). Toutes les routes : **admin seul** (401 sans session, 403 sans le rôle admin), **lecture seule**
sauf mention. Montants : `…Minor` = **entier en unités mineures** (centimes ; unités pour JPY/KRW) + la même valeur
lisible sans suffixe (unités majeures). **Devises jamais additionnées** : chaque total est un objet `{ EUR: …, USD: … }`.
`null` = **inconnu** (afficher « Inconnu » / « À vérifier », jamais 0). Comptes de test **exclus par défaut**
(`?test=include` pour les voir). `period` = `30d` | `6m` | `2y` | `all` (défaut `all`). `limit` ≤ 5000 (défaut 1000).

Préfixe : `/api/v1/admin/finance-v4` (routeur `backend/src/routes/adminFinanceV4.js`, monté dans `app.js`).

## Interrupteur `FINANCE_V4` (éteint par défaut)

Les routes de lecture ci-dessous marchent **interrupteur éteint ou allumé** : elles servent à rapprocher les chiffres
avant d'allumer. Ce que `FINANCE_V4=on` change (chemins d'argent) : voir la fin du fichier.

---

## GET `/payments` — Finances › Paiements (une ligne par paiement réel)

Paramètres : `period`, `provider` (id gardien/promeneur), `state` (état de la part prestataire, liste plus bas), `test`, `limit`.

```
{ generatedAt, scope:{period,test,provider,state}, feesKnown:bool, delayDays:10,
  totals: { EUR:{ count, collectedMinor, refundedMinor, providerShareMinor, commissionMinor, feesMinor|null, netHoPetSitMinor|null } },
  today: { date, note, totals:{ EUR:{ count, commissionMinor, netHoPetSitMinor|null } } },   // revenus dont le règlement estimé tombe aujourd'hui
  items: [ {
    id, ref:"P-xxxxxx", bookingId, paymentId (identifiant immuable : intention Airwallex / capture PayPal) | null,
    account:"airwallex"|"paypal", channel:"card"|"applepay"|"googlepay"|"paypal", currency, type, startDate, endDate,
    paidAt, settlementEstimatedAt,
    client:{id,name,role:"owner"}, provider:{id,name,role:"sitter"|"walker"}, pairKey, pairCount,   // plusieurs paiements du même couple
    collectedMinor, refundedMinor, providerShareMinor, commissionMinor, commissionRate,
    feesMinor|null, feesSource:"unknown"|"configured_rate", netHoPetSitMinor|null,                  // null = frais inconnus
    collected, providerShare, commission, fees|null, netHoPetSit|null,
    providerShareState, providerShareRefs:[{withdrawalId,type,amountMinor}],                         // statut INDÉPENDANT de la part prestataire
    commissionState:"pending_settlement"|"settled"|"reversed",
    whoMustAct:{ actor:"provider"|"owner"|"admin"|"airwallex"|"none", reason }, isTest } ] }
```

`providerShareState` : `blocked_before_start` · `blocked` (rendu à confirmer) · `blocked_held` · `disputed` (gel) ·
`payout_failed` · `available` (crédité, retirable) · `reserved` · `awaiting_settlement` · `sent` · `uncertain` ·
`settled` · `settled_manual` · `rejected` · `returned` · `sent_paypal` · `refunded` · `refund_pending` ·
`to_reconcile` (« À rapprocher » : aucune preuve d'affectation).

## GET `/payments/:id` — fiche d'un paiement

`{ generatedAt, payment:<même ligne>, timeline:[{ at, what, ref?, proof?, amountMinor? }] }` — `what` :
`booking_created`, `payment_collected`, `wallet_history_line`, `wallet_credit`, `withdrawal_<état>`, `refunded`.

## GET `/allocations` — affectations paiement ↔ portefeuille ↔ retrait (deux sens)

Un des paramètres : `providerId` (+ `role`), `bookingId`, `withdrawalId`.

```
{ generatedAt, basis,
  allocations:[{ wallet:"sitter:<id>", creditTxId, bookingId, debitTxId, debitType, debitStatus, amountMinor, amount, currency, basis:"wallet_ledger_order" }],
  toReconcile:[{ wallet, debitTxId, debitType, amountMinor, currency, state:"to_reconcile", label:"À rapprocher" }],
  creditsNotYetWithdrawn:[{ wallet, creditTxId, bookingId, amountMinor, currency }] }   // seulement avec providerId
```
Règle : ordre du journal du portefeuille (premier crédit arrivé, premier consommé), même devise. Jamais par nom ni par
montant. Un retrait non couvert par des crédits connus = « À rapprocher ».

## GET `/withdrawals` — Finances › Retraits des prestataires

Paramètres : `period`, `state`, `provider`, `test`, `limit`.

```
{ generatedAt, scope, states:{ <état>: "<libellé FR>" }, totals:{ EUR:{count, amountMinor} },
  items:[{ id, ref:"V-xxxxxx", provider:{id,role,name}, role, method:"iban"|"paypal", currency, amountMinor, amount,
           state, stateLabel, requestedAt, settledAt|null, expectedSettlementAt|null, reference|null, requestId|null,
           reason|null, accountMasked:"FR · IBAN · ••••0189 · EUR"|null, lastProof|null, lastProofAt|null,
           receiptIsNotArrival:bool,            // true pour « sent » : un accusé de réception ne prouve pas l'arrivée
           sources:[{bookingId, creditTxId, amountMinor}], toReconcileMinor, isTest }] }
```
`state` : `awaiting_settlement` · `reserved` · `sent` · `uncertain` · `settled` · `settled_manual` · `rejected` · `returned` · `cancelled`.

## GET `/wallets` — Finances › Portefeuilles et retraits

Paramètres : `period` (sur le dernier mouvement), `test`, `positive=1` (soldes > 0 seulement).

```
{ generatedAt, scope, totals:{ EUR:{count, availableMinor, inProgressMinor, alreadySentMinor} },
  items:[{ provider:{id,role,name}, currency, availableMinor, inProgressMinor, alreadySentMinor,
           creditedCumulativeMinor, creditedCumulativeNote:"cumul … ce n'est PAS le solde",
           available, inProgress, alreadySent, creditedCumulative, currenciesInLedger:[…], mixedCurrencies:bool,
           lastMoveAt, movesCount, isTest }] }
```

## GET `/shop` — Finances › Boutique

Paramètres : `period`, `category` (`paid`|`gift`|`trial`|`refunded`|`test`|`untraced`|`duplicate`), `channel`, `test`, `limit`.

```
{ generatedAt, scope, counts:{paid,gift,trial,refunded,duplicate,…}, paidTotals:{ EUR:{count, amountMinor, feeMinor|null} },
  feesByChannel:[{ channel, currency, count, grossMinor, feeMinor|null }], cardFeesKnown:bool, noDoubleCount,
  items:[{ id:"B-xxxxxxxx", paymentId, product, shopProduct, channel, platform, currency, category, duplicateOf|null,
           amountMinor, amount, giftedValue, estimated, feeMinor|null, purchasedAt, userId, role, userName, invoiceId, isTest }] }
```
Pas de double compte : deux lignes au même identifiant de paiement (abonnement relevé dans `payments` et `history`)
= une vente, la seconde est `duplicate` et ne compte nulle part.

## GET `/books` — Finances › Comptabilité (`?format=csv` : export)

Paramètres : `from`, `to` (YYYY-MM-DD, affichage seulement), `format=csv`.

```
{ generatedAt, scope, note,
  snapshot:[{ currency, account, settledBalanceMinor|null, owedToProvidersMinor, blockedServicesMinor, otherCommitmentsMinor,
              companyEngagedMinor, companyGainsLeftMinor|null, gapMinor|null, covered:bool|null,
              unattributed:[{kind, amountMinor, count}], uncertain:[{kind, ref, amountMinor}], state:"ok"|"a_verifier" }],
  days:[{ date, currency, collectedMinor, commissionMinor, providerShareMinor, refundsMinor, feesMinor|null,
          shopMinor, identityMinor, providerWithdrawalsMinor, companyWithdrawalsMinor }] }
```
`gapMinor` > 0 : argent du solde non attribué ; < 0 : le solde ne couvre pas ce qui est dû. CSV : séparateur `;`,
BOM UTF-8, colonnes de `days`. Ne libère jamais de fonds.

## GET `/company-cap` — plafond du retrait société (Revenus et commission)

```
{ active:bool (FINANCE_V4), note, openWithdrawals:[{id,status,currency,amountMinor,requestId,createdAt,sendingAt}],
  generatedAt, delayDays, scope:"all_history", availableKnown, availableReadAt, fees|null,
  currencies:[{ currency, account:"airwallex",
    inputsMinor:{ commissions, identites, boutique, corrections, retire, engage, banque, pros, bloque, reserves },
    flags:{ rapproche, fraisConnus, recent, bankCurrencyKnown },
    capMinor|null, cap|null, state:"ok"|"a_verifier", why:[…], gainsMinor, freeMinor, limitedBy:"gains"|"tresorerie",
    excessMinor, detailMinor:{ fees, negativeAdjustments, wallets, withdrawalsPending, withdrawalsUncertain,
      withdrawalsFailedNotRecredited, refundsToDo, ownerCredits, pendingCommissions, pendingIdentity, pendingShop,
      sweepsReserved, sweepsSending },
    unattributed:[…], uncertain:[…] }] }
```
`capMinor: null` → afficher « À vérifier » et **désactiver** le bouton Retirer de cette devise. Aucun filtre ne change ce plafond.
Le même bloc est aussi renvoyé dans `GET /admin/company-balance` sous `v4` (à côté des chiffres actuels).

## GET `/journal` — journal des décisions d'argent

Paramètres : `scope` (`company`|`provider`), `ref`, `limit` (défaut 200).
`{ items:[{ id, at, scope, actor, action, decision, currency, amountMinor, capMinor, ref, idempotencyKey, requestId, proof, accountMasked, detail }] }`

## POST `/reconcile-company-withdrawals` — rapprochement (n'envoie jamais d'argent)

Interroge Airwallex par `request_id` pour les retraits société « réservés » ou « en cours d'envoi » sans réponse :
`{ resolved:[…], stillUncertain:[…] }`.

---

## Routes existantes modifiées

- `GET /admin/payouts` : **devises séparées**. Les champs historiques (`summary.*`, `bookings.*`) ne comptent plus
  que l'**euro** (avant : euros + dollars additionnés). Nouveau : `byCurrency:{ EUR:{bookingGross, commission,
  bookingCount, boutique, boutiqueCount, swept}, USD:{…} }` et `currencyNote`. `boutiqueBreakdown.kyc.count` = euros
  (`countAllCurrencies` = toutes devises).
- `GET /admin/kyc-people` (page Identité) : `summary.revenue.*.count` = nombre de contrôles **en euros** (va avec
  `total`) ; s'il y a d'autres devises : `byCurrency`, `countByCurrency`, `countAll`.
- `GET /admin/company-balance` : + bloc `v4` (plafond V4, lecture seule).
- `POST /admin/sweep-platform-balance` (bouton « Retirer mes bénéfices ») : avec `FINANCE_V4=on`, envoyer
  `{ amount, currency }` (sans `amount` = tout le retirable de la devise) et **un en-tête `Idempotency-Key`**
  (8 à 100 caractères `[A-Za-z0-9_.:-]`, un par clic de confirmation ; le même en cas de nouvel essai réseau).
  Réponses : 200 `{ swept, sweep }` · 200 `{ replay:true, sweep }` · 202 `{ code:"UNCERTAIN" }` (ne pas relancer) ·
  400 `OVER_WITHDRAWABLE` / `INVALID_AMOUNT` / `INVALID_CURRENCY` / `DESTINATION_NOT_ALLOWED` / `NOTHING_TO_WITHDRAW` ·
  409 `TO_VERIFY` / `UNCERTAIN_WITHDRAWAL` / `BUSY` · 502 `PROVIDER_REFUSED`.
- `POST /admin/wallet/withdrawals/:id/mark-paid` : avec `FINANCE_V4=on`, `reference` (preuve) obligatoire et
  marquage atomique (409 `NOT_PENDING` si le retrait est déjà en cours d'envoi).
- `POST /wallet/withdraw` (app) : avec `FINANCE_V4=on`, en-tête `Idempotency-Key` accepté, montant exact
  (`INVALID_AMOUNT`), devise = celle du portefeuille (`CURRENCY_MISMATCH`), 409 `BUSY`.

## Ce que `FINANCE_V4=on` change dans l'argent

1. Retrait société : plafond 02-FINANCES.md (gains réglés admissibles − corrections − retiré − engagé ; trésorerie
   libre = solde réglé − dû aux pros − prestations bloquées − autres engagements − engagé ; max(0, min)) sous verrou,
   réservation atomique avant l'appel, `request_id` persisté, statut incertain interrogé avant toute nouvelle instruction,
   destination = compte société configuré seulement. **Sans taux de frais configuré, le plafond est « À vérifier »**
   (`FINANCE_V4_CARD_FEE_RATE`, `FINANCE_V4_CARD_FEE_FIXED_MINOR`).
2. Retraits prestataires : idempotence de la demande, montant exact, `request_id` Airwallex `hps-wd-<id>-<essai>`
   écrit avant l'appel ; sans réponse claire, le retrait reste « en cours » et Airwallex est interrogé ; refus certain →
   nouvel essai avec un nouveau `request_id`.
3. Webhook et synchronisation : transitions dans l'ordre, une fois ; un rejet recrédite le portefeuille une seule fois
   (aussi par la synchronisation, qui ne le faisait pas) ; « viré » après un rejet = anomalie journalisée, rien ne change.
4. PayPal (versement d'une réservation) : identifiant de lot fixe par réservation (`hps_pp_<id>`).
