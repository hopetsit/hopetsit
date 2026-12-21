# Frais carte Airwallex relevés (BOB, 21/12/2026)

Lus dans le tableau de bord Airwallex de Daniel (compte CARDELLI HERMANOS LIMITED, Paiements ›
Activité de paiement › détail › « Règlement des paiements »), sur 2 vrais paiements HoPetSit :

| Paiement | Frais de plateforme | Frais de mode de paiement | Règlement en devise étrangère | Total |
|---|---|---|---|---|
| 30,00 € Apple Pay Visa débit (21/12 00:43) | 0,28 € | 1,08 € (3,6 %) | 0,30 € (1 %) | 1,66 € |
| 3,00 € Apple Pay (20/12 19:55) | 0,28 € | 0,11 € (3,6 %) | 0,03 € (1 %) | 0,42 € |

Barème observé : **0,28 € fixe + 4,6 % du montant** (3,6 % mode de paiement + 1 % règlement en devise).
Airwallex a confirmé par écrit le 21/12 (support, Juliette) que le tarif n'est pas négociable.

Réglage à poser sur Render À LA MISE EN LIGNE (avec FINANCE_V4=on, accord de Daniel du 21/12) :
- `FINANCE_V4_CARD_FEE_RATE=0.046`
- `FINANCE_V4_CARD_FEE_FIXED_MINOR=28`

Limites : 2 paiements seulement, tous deux Apple Pay + carte européenne ; une carte d'un autre type
ou d'une autre région peut avoir un autre taux. Les frais réels par paiement restent la référence ;
ce taux sert uniquement au calcul prudent du plafond de retrait. À recontrôler sur un paiement
en USD et sur une carte américaine dès qu'il y en a.
