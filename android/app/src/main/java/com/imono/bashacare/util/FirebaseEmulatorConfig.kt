package com.imono.bashacare.util

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.imono.bashacare.BuildConfig

object FirebaseEmulatorConfig {
    @Volatile
    private var isInitialized = false

    fun init() {
        if (isInitialized) return
        synchronized(this) {
            if (isInitialized) return
            if (BuildConfig.DEBUG && BuildConfig.USE_EMULATOR) {
                try {
                    val host = BuildConfig.FIREBASE_EMULATOR_HOST.ifBlank { "10.0.2.2" }
                    Log.i("FirebaseEmulator", "Configuring debug Firebase Auth/Firestore emulator at $host")

                    val auth = FirebaseAuth.getInstance()
                    auth.useEmulator(host, 9099)
                    try {
                        auth.firebaseAuthSettings.setAppVerificationDisabledForTesting(true)
                    } catch (_: Exception) {}

                    val firestore = FirebaseFirestore.getInstance()
                    firestore.firestoreSettings = FirebaseFirestoreSettings.Builder()
                        .setHost("$host:8080")
                        .setSslEnabled(false)
                        .build()

                    isInitialized = true
                } catch (e: Exception) {
                    Log.w("FirebaseEmulator", "Failed or already initialized Firebase emulator: ${e.message}")
                }
            }
        }
    }
}
