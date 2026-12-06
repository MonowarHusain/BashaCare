# Keep Kotlin metadata and reflection annotations required by Firebase & Room
-keep class kotlin.Metadata { *; }
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep Firebase & Firestore Data Models + Annotation markers
-keep class com.imono.bashacare.data.model.** { *; }
-keepclassmembers class com.imono.bashacare.data.model.** { *; }
-keepclassmembers class * {
    @com.google.firebase.firestore.PropertyName <fields>;
    @com.google.firebase.firestore.PropertyName <methods>;
    @com.google.firebase.firestore.DocumentId <fields>;
}

# Keep Room Entities, DAOs, Databases & WorkManager Workers
-keep class com.imono.bashacare.data.local.** { *; }
-keepclassmembers class com.imono.bashacare.data.local.** { *; }
-keep class * extends androidx.room.RoomDatabase
-keep @androidx.room.Entity class *
-keep class * extends androidx.work.CoroutineWorker

# Keep Kotlin Coroutines debug/service loader classes
-keepnames class kotlinx.coroutines.internal.MainDispatcherFactory {}
-keepnames class kotlinx.coroutines.CoroutineExceptionHandler {}
-keepclassmembers class kotlinx.coroutines.** {
    volatile <fields>;
}
-dontwarn kotlinx.coroutines.flow.**

# Keep org.json & networking helpers used by InviteRepository & AccountingRepository
-keep class org.json.** { *; }
-keep class com.imono.bashacare.data.repository.** { *; }

# Keep Google Play Services, Credential Manager & Firebase Auth/Firestore
-keep class com.google.android.gms.** { *; }
-keep class com.google.firebase.** { *; }
-keep class androidx.credentials.** { *; }
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**
