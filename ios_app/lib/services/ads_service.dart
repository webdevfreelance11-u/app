import 'package:flutter/widgets.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';
import 'package:social_media_seo_ios/core/logger.dart';
import 'package:social_media_seo_ios/models/config_response.dart';

/// AdMob controller. Ads are never loaded while the user is filling the form.
class AdsService {
  AdsService();

  AdsConfig _config = AdsConfig.fallback();
  bool _initialised = false;
  bool _interstitialLoading = false;
  InterstitialAd? _interstitial;

  void updateConfig(AdsConfig config) => _config = config;

  Future<void> initialize(AdsConfig config) async {
    _config = config;
    if (!config.enabled || config.bannerIos.isEmpty && config.interstitialIos.isEmpty) {
      return;
    }
    if (_initialised) return;
    try {
      await MobileAds.instance.initialize();
      _initialised = true;
    } on Object catch (e) {
      AppLogger.warn('AdMob initialisation failed: $e');
    }
  }

  bool get adsEnabled => _initialised && _config.enabled;

  bool shouldShowBanner({required bool isPremium}) => !isPremium && adsEnabled && _config.bannerIos.isNotEmpty;

  /// Creates and loads a banner. Call dispose when the widget is removed.
  BannerAd? createBanner({AdSize size = AdSize.banner}) {
    if (!shouldShowBanner(isPremium: false)) return null;
    final ad = BannerAd(
      adUnitId: _config.bannerIos,
      size: size,
      request: const AdRequest(),
      listener: BannerAdListener(
        onAdFailedToLoad: (ad, error) {
          AppLogger.warn('Banner failed to load: ${error.message}');
          ad.dispose();
        },
      ),
    );
    ad.load();
    return ad;
  }

  /// Only called after a successful generation, and only for free users.
  void maybeShowInterstitial({required bool isPremium, required int generationCount}) {
    if (isPremium || !adsEnabled || _config.interstitialIos.isEmpty) return;
    final every = _config.interstitialEveryNGenerations;
    if (every <= 0 || generationCount <= 0 || generationCount % every != 0) return;
    if (_interstitialLoading || _interstitial != null) return;

    _interstitialLoading = true;
    InterstitialAd.load(
      adUnitId: _config.interstitialIos,
      adRequest: const AdRequest(),
      adLoadCallback: InterstitialAdLoadCallback(
        onAdLoaded: (ad) {
          _interstitialLoading = false;
          _interstitial = ad;
          ad.fullScreenContentCallback = FullScreenContentCallback(
            onAdDismissedFullScreenContent: (ad) {
              ad.dispose();
              _interstitial = null;
            },
            onAdFailedToShowFullScreenContent: (ad, error) {
              AppLogger.warn('Interstitial failed to show: ${error.message}');
              ad.dispose();
              _interstitial = null;
            },
          );
          ad.show();
        },
        onAdFailedToLoad: (error) {
          _interstitialLoading = false;
          AppLogger.warn('Interstitial failed to load: ${error.message}');
        },
      ),
    );
  }

  void dispose() {
    _interstitial?.dispose();
    _interstitial = null;
  }
}
