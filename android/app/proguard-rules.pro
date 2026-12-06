# Keep Firebase & Firestore Data Models
-keep class com.imono.bashacare.data.model.** { *; }
-keepclassmembers class com.imono.bashacare.data.model.** { *; }

# Keep Room Entities & DAOs
-keep class com.imono.bashacare.data.local.** { *; }
-keepclassmembers class com.imono.bashacare.data.local.** { *; }

# Keep Web/JSON Models
-keep class org.json.** { *; }

# Keep Google Play Services & Auth
-keep class com.google.android.gms.** { *; }
-keep class com.google.firebase.** { *; }
