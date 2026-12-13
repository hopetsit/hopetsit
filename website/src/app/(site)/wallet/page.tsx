"use client";

// v565 (point 29) — route « thème » `payout_*`, `withdrawal_*`,
// `wallet_credited`. 664 (13/12) — sur le web : « Paiements et factures » (/invoices),
// un seul accès : portefeuille en lecture + factures. Le retrait reste dans l'app.

import { AppRoutePage } from "@/components/AppRoutePage";

export default function WalletRoutePage() {
  return <AppRoutePage appPath="wallet" webHref="/invoices" />;
}
