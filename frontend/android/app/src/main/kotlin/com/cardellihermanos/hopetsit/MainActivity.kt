package com.cardellihermanos.hopetsit

import android.content.Intent
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

// v498 — package renommé com.hopetsit.app -> com.cardellihermanos.hopetsit
// (exigence Google Play). On conserve FlutterFragmentActivity (requis par
// image_picker / local_auth qui ont besoin d'une FragmentActivity).
class MainActivity : FlutterFragmentActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // 665 — paiement Google Pay terminé dans l'onglet Chrome posé sur l'app :
        // l'app repasse devant et Android referme l'onglet (même tâche).
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "hopetsit/front665")
            .setMethodCallHandler { call, result ->
                if (call.method == "front") {
                    try {
                        startActivity(
                            Intent(this, MainActivity::class.java).addFlags(
                                Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
                            )
                        )
                        result.success(null)
                    } catch (e: Exception) {
                        result.error("front", e.message, null)
                    }
                } else {
                    result.notImplemented()
                }
            }
    }
}
