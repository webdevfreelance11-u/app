package com.socialmediaseo.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.google.android.gms.ads.MobileAds
import com.google.firebase.FirebaseApp
import com.socialmediaseo.app.util.Constants
import timber.log.Timber

class SocialMediaSeoApp : Application() {
    override fun onCreate() {
        super.onCreate()
        if (BuildConfig.DEBUG) Timber.plant(Timber.DebugTree())
        FirebaseApp.initializeApp(this)
        ServiceLocator.init(this)
        MobileAds.initialize(this) { Timber.d("AdMob initialized") }
        createNotificationChannel()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val channel = NotificationChannel(
            Constants.NOTIFICATION_CHANNEL_ID,
            "Announcements",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply { description = "Product news and updates" }
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }
}
