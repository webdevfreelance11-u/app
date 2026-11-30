import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';
import 'package:social_media_seo_ios/state/providers.dart';

/// Bottom banner. Never created for premium users or while a form is active.
class BannerAdBanner extends ConsumerStatefulWidget {
  const BannerAdBanner({super.key, required this.isPremium});

  final bool isPremium;

  @override
  ConsumerState<BannerAdBanner> createState() => _BannerAdBannerState();
}

class _BannerAdBannerState extends ConsumerState<BannerAdBanner> {
  BannerAd? _ad;

  @override
  void initState() {
    super.initState();
    if (!widget.isPremium) _ad = ref.read(adsServiceProvider).createBanner();
  }

  @override
  void didUpdateWidget(covariant BannerAdBanner oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.isPremium != widget.isPremium && widget.isPremium) {
      _ad?.dispose();
      _ad = null;
    }
  }

  @override
  void dispose() {
    _ad?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ads = ref.watch(adsServiceProvider);
    if (widget.isPremium || !ads.shouldShowBanner(isPremium: widget.isPremium) || _ad == null) {
      return const SizedBox.shrink();
    }
    return SafeArea(
      top: false,
      child: Container(
        alignment: Alignment.center,
        height: _ad!.size.height.toDouble(),
        child: AdWidget(ad: _ad!),
      ),
    );
  }
}
