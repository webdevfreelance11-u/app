import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:social_media_seo_ios/core/logger.dart';
import 'package:social_media_seo_ios/models/entitlement.dart';
import 'package:social_media_seo_ios/services/api_service.dart';
import 'package:social_media_seo_ios/services/storage_service.dart';

/// StoreKit products -> server verification -> cached entitlement.
class PurchaseService {
  PurchaseService({
    required this.api,
    required this.storage,
    InAppPurchase? inAppPurchase,
  }) : _iap = inAppPurchase ?? InAppPurchase.instance;

  final ApiService api;
  final StorageService storage;
  final InAppPurchase _iap;

  final ValueNotifier<List<ProductDetails>> products = ValueNotifier<List<ProductDetails>>(
    <ProductDetails>[],
  );
  final ValueNotifier<Entitlement?> entitlement = ValueNotifier<Entitlement?>(null);
  final ValueNotifier<String?> lastMessage = ValueNotifier<String?>(null);

  /// Set by the provider graph so premium state is refreshed everywhere.
  Future<void> Function(Entitlement entitlement)? onVerified;

  StreamSubscription<List<PurchaseDetails>>? _subscription;
  bool _available = false;
  bool _restoring = false;
  String _packageName = '';

  bool get available => _available;

  Future<void> initialize() async {
    _available = await _iap.isAvailable();
    if (!_available) {
      AppLogger.warn('In-app purchases are not available on this device.');
      return;
    }
    final info = await PackageInfo.fromPlatform();
    _packageName = info.packageName;

    _subscription = _iap.purchaseStream.listen(
      _onPurchases,
      onError: (Object error) {
        AppLogger.error('purchaseStream error', error);
        lastMessage.value = 'A purchase error occurred. Please try again.';
      },
    );

    final response = await _iap.queryProductDetails(AppConstants.productIds.toSet());
    products.value = response.productDetails;
    if (response.notFoundIDs.isNotEmpty) {
      AppLogger.warn('Products not found: ${response.notFoundIDs.join(", ")}');
    }
  }

  ProductDetails? product(String id) {
    for (final item in products.value) {
      if (item.id == id) return item;
    }
    return null;
  }

  /// Guests are blocked before StoreKit so a purchase cannot be lost.
  Future<void> buy(String productId, {required bool isGuest}) async {
    if (isGuest) {
      throw const AppException(
        code: 'PAYMENT_REQUIRED',
        message: 'Sign in or create an account before purchasing so your purchase is not lost.',
      );
    }
    if (!_available) {
      throw const AppException(code: 'SERVER_ERROR', message: 'Purchases are unavailable on this device.');
    }
    final details = product(productId);
    if (details == null) {
      throw const AppException(code: 'NOT_FOUND', message: 'This plan is not available right now.');
    }
    _restoring = false;
    lastMessage.value = null;
    await _iap.buyNonConsumable(purchaseParam: PurchaseParam(productDetails: details));
  }

  Future<void> restore() async {
    if (!_available) {
      throw const AppException(code: 'SERVER_ERROR', message: 'Purchases are unavailable on this device.');
    }
    _restoring = true;
    lastMessage.value = null;
    await _iap.restorePurchases();
  }

  Future<void> _onPurchases(List<PurchaseDetails> purchases) async {
    for (final purchase in purchases) {
      if (purchase.status != PurchaseStatus.purchased &&
          purchase.status != PurchaseStatus.restored) {
        if (purchase.status == PurchaseStatus.error) {
          lastMessage.value = purchase.error?.message ?? 'Purchase failed. Please try again.';
        }
        continue;
      }

      final wasRestore = _restoring || purchase.status == PurchaseStatus.restored;
      final submission = _submissionFor(purchase);
      try {
        final result = wasRestore
            ? await api.restorePurchase(submission)
            : await api.verifyPurchase(submission);
        entitlement.value = result;
        await storage.setPremiumCached(result.active);
        if (onVerified != null) await onVerified!(result);
        lastMessage.value = result.active
            ? (wasRestore ? 'Purchase restored.' : 'Purchase confirmed. Ads removed.')
            : 'Purchase could not be verified. Please contact support.';
      } on AppException catch (e) {
        AppLogger.error('Billing verification failed', e);
        lastMessage.value = e.friendlyMessage;
      } finally {
        if (purchase.pendingCompletePurchase) {
          await _iap.completePurchase(purchase);
        }
      }
    }
    _restoring = false;
  }

  PurchaseSubmission _submissionFor(PurchaseDetails purchase) {
    final token = purchase.verificationData.serverVerificationData;
    return PurchaseSubmission(
      platform: AppConstants.platformIos,
      productId: purchase.productID,
      purchaseToken: token,
      packageName: _packageName,
      transactionId: purchase.purchaseID ?? token,
      receipt: token,
    );
  }

  void dispose() {
    _subscription?.cancel();
    products.dispose();
    entitlement.dispose();
    lastMessage.dispose();
  }
}
