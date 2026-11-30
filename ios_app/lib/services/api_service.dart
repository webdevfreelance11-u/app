import 'package:social_media_seo_ios/core/api_client.dart';
import 'package:social_media_seo_ios/core/api_endpoints.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/models/announcements.dart';
import 'package:social_media_seo_ios/models/config_response.dart';
import 'package:social_media_seo_ios/models/entitlement.dart';
import 'package:social_media_seo_ios/models/generation_input.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';
import 'package:social_media_seo_ios/models/me_response.dart';

/// Typed wrapper over the shared v1 HTTP contract.
class ApiService {
  ApiService(this._client) : endpoints = _client.endpoints;

  final ApiClient _client;
  final ApiEndpoints endpoints;

  Future<Map<String, dynamic>> healthz() async {
    final response = await _client.get(endpoints.healthz);
    return jsonMap(response);
  }

  Future<ConfigResponse> getConfig() async {
    final response = await _client.get(endpoints.config);
    return ConfigResponse.fromJson(jsonMap(response));
  }

  Future<List<PlatformRule>> getPlatforms() async {
    final response = await _client.get(endpoints.platforms);
    if (response is! List) return PlatformRule.fallbacks();
    final items = response
        .whereType<dynamic>()
        .where((e) => e is Map<String, dynamic> || e is Map)
        .map((e) => PlatformRule.fromJson(jsonMap(e)))
        .toList();
    return items.isEmpty ? PlatformRule.fallbacks() : items;
  }

  Future<AnnouncementList> getAnnouncements() async {
    final response = await _client.get(endpoints.announcements);
    return AnnouncementList.fromJson(response);
  }

  Future<GenerationResult> generate(GenerationInput input) async {
    final response = await _client.post(endpoints.generate, input.toJson());
    return GenerationResult.fromJson(jsonMap(response));
  }

  Future<MeResponse> createSession({String? displayName, String? photoURL}) async {
    final response = await _client.post(
      endpoints.authSession,
      <String, dynamic>{
        'displayName': displayName ?? '',
        'photoURL': photoURL ?? '',
      },
    );
    return MeResponse.fromJson(jsonMap(response));
  }

  Future<MeResponse> getMe() async {
    final response = await _client.get(endpoints.me);
    return response is Map<String, dynamic>
        ? MeResponse.fromJson(response)
        : MeResponse.guest;
  }

  Future<void> deleteMe() => _client.delete(endpoints.me);

  Future<HistoryPage> getHistory({String? cursor, int limit = 20}) async {
    final response = await _client.get(endpoints.history(cursor: cursor, limit: limit));
    final map = jsonMap(response);
    final rawItems = map['items'];
    final items = rawItems is List
        ? rawItems
            .whereType<dynamic>()
            .where((e) => e is Map<String, dynamic> || e is Map)
            .map((e) => GenerationResult.fromJson(jsonMap(e)))
            .toList()
        : <GenerationResult>[];
    return HistoryPage(
      items: items,
      nextCursor: map['nextCursor'] == null ? null : jsonString(map['nextCursor']),
    );
  }

  Future<void> deleteHistory(String id) => _client.delete(endpoints.historyItem(id));

  Future<Entitlement> verifyPurchase(PurchaseSubmission submission) async {
    final response = await _client.post(endpoints.billingVerify, submission.toJson());
    return Entitlement.fromJson(jsonMap(jsonMap(response)['entitlement']));
  }

  Future<Entitlement> restorePurchase(PurchaseSubmission submission) async {
    final response = await _client.post(endpoints.billingRestore, submission.toJson());
    return Entitlement.fromJson(jsonMap(jsonMap(response)['entitlement']));
  }
}

class HistoryPage {
  const HistoryPage({required this.items, required this.nextCursor});

  final List<GenerationResult> items;
  final String? nextCursor;
}

/// Mirrors the billing body in CONTRACT.md exactly.
class PurchaseSubmission {
  const PurchaseSubmission({
    required this.platform,
    required this.productId,
    required this.purchaseToken,
    required this.packageName,
    required this.transactionId,
    required this.receipt,
  });

  final String platform;
  final String productId;
  final String purchaseToken;
  final String packageName;
  final String transactionId;
  final String receipt;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'platform': platform,
        'productId': productId,
        'purchaseToken': purchaseToken,
        'packageName': packageName,
        'transactionId': transactionId,
        'receipt': receipt,
      };

  static const String iosPlatform = AppConstants.platformIos;
}
