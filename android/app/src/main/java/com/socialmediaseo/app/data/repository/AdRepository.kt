package com.socialmediaseo.app.data.repository

import android.app.Activity
import android.content.Context
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.socialmediaseo.app.data.local.SettingsDataStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.runBlocking
import timber.log.Timber

/**
 * Ads are fetched from /v1/config. Banner unit id is null for premium users; interstitials are
 * only ever requested from [onGenerationFinished], never while the user is filling the form.
 */
class AdRepository(
    private val settings: SettingsRepository,
    private val purchase: PurchaseRepository,
    private val store: SettingsDataStore,
    private val scope: CoroutineScope
) {
    private val _interstitial = MutableStateFlow<InterstitialAd?>(null)

    val bannerAdUnitId: StateFlow<String?> = combine(
        settings.config,
        purchase.isPremium
    ) { config, premium ->
        if (!premium && config.ads.enabled && config.ads.provider.equals("admob", ignoreCase = true)) {
            config.ads.bannerAndroid.takeIf { it.isNotBlank() }
        } else null
    }.stateIn(scope, SharingStarted.Eagerly, null)

    fun adsEnabled(): Boolean {
        val config = settings.config.value
        return config.ads.enabled && config.ads.provider.equals("admob", ignoreCase = true)
    }

    /** Call only after a successful generation. */
    fun onGenerationFinished(activity: Activity) {
        if (purchase.isPremium.value || !adsEnabled()) {
            _interstitial.value = null
            return
        }
        val unitId = settings.config.value.ads.interstitialAndroid
        if (unitId.isBlank()) return

        val every = settings.config.value.ads.interstitialEveryNGenerations.coerceAtLeast(1)
        val count = runBlocking { store.generationCountOnce() }
        if (count % every == 0) {
            val ad = _interstitial.value
            if (ad != null) {
                ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                    override fun onAdDismissedFullScreenContent() {
                        _interstitial.value = null
                        loadInterstitial(activity)
                    }

                    override fun onAdFailedToShowFullScreenContent(error: com.google.android.gms.ads.AdError) {
                        _interstitial.value = null
                        loadInterstitial(activity)
                    }
                }
                ad.show(activity)
                _interstitial.value = null
            } else {
                loadInterstitial(activity)
            }
        } else {
            loadInterstitial(activity)
        }
    }

    fun loadInterstitial(context: Context) {
        if (purchase.isPremium.value || !adsEnabled()) return
        val unitId = settings.config.value.ads.interstitialAndroid
        if (unitId.isBlank()) return
        InterstitialAd.load(
            context,
            unitId,
            AdRequest.Builder().build(),
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    _interstitial.value = ad
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    Timber.w("Interstitial failed to load: ${error.message}")
                    _interstitial.value = null
                }
            }
        )
    }

    val interstitialReady: StateFlow<Boolean> = _interstitial.asStateFlow().combine(purchase.isPremium) { ad, premium ->
        ad != null && !premium
    }.stateIn(scope, SharingStarted.Eagerly, false)
}
