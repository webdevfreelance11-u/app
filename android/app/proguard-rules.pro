# Keep Kotlinx Serialization generated serializers and contract field names.
-keepattributes *Annotation*, InnerClasses, Signature, Exceptions
-keepclassmembers class kotlinx.serialization.json.** { *** Companion; }
-keepclasseswithmembers class kotlinx.serialization.json.** { kotlinx.serialization.KSerializer serializer(...); }
-keep,includedescriptorclasses class com.socialmediaseo.app.data.remote.**$$serializer { *; }
-keepclassmembers class com.socialmediaseo.app.data.remote.** { *** Companion; }

# Retrofit / OkHttp reflective use.
-keepattributes RuntimeVisibleAnnotations, AnnotationDefault
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn retrofit2.**
-keepclassmembers,allowobfuscation class * {
    @retrofit2.http.* <methods>;
}

# Room generated implementations.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep @androidx.room.Entity class ** { *; }

# Firebase, Google Play services, AdMob and Billing.
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.ads.** { *; }
-keep class com.android.billingclient.api.** { *; }
-dontwarn com.google.android.gms.ads.internal.**
