package com.cardellihermanos.hopetsit

import android.app.Activity
import android.content.Intent
import android.os.Bundle

// 665 — retour du paiement Google Pay. La page de fin (dans l'onglet Chrome posé
// sur l'app) ouvre hopetsit://checkout-done ; cette porte invisible remet l'app
// devant, là où elle en était, et Android referme l'onglet. Elle ne transmet
// RIEN : c'est l'app qui demande au serveur si le paiement est bien passé.
class PayReturnActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startActivity(
            Intent(this, MainActivity::class.java).addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
            )
        )
        finish()
    }
}
