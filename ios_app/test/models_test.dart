import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:social_media_seo_ios/models/announcements.dart';
import 'package:social_media_seo_ios/models/config_response.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/models/me_response.dart';

void main() {
  group('GenerationResult parsing', () {
    const payload = '''
    {
      "id": "11111111-1111-4111-8111-111111111111",
      "createdAt": "2026-01-01T12:00:00.000Z",
      "platform": "youtube",
      "input": {
        "platform": "youtube", "contentType": "video", "topic": "Beginner Python course",
        "description": "A free 10 minute lesson", "audience": "students", "niche": "Education",
        "language": "English", "tone": "professional", "keyword": "learn python",
        "length": "medium", "variation": 0
      },
      "output": {
        "titles": ["Learn Python in 10 Minutes"],
        "tags": ["learn python", "python for beginners"],
        "hashtags": ["#Python"],
        "keywords": {
          "primary": ["learn python"],
          "secondary": ["python basics"],
          "longTail": ["learn python for beginners free"]
        },
        "description": "In this video...",
        "hook": "",
        "cta": "Subscribe for more lessons"
      },
      "meta": {
        "tagStyle": "comma",
        "tagString": "learn python, python for beginners",
        "charCount": {"title": 30, "description": 820, "tags": 122},
        "limits": {"title": 100, "description": 5000, "tagsChars": 500},
        "source": "llm",
        "truncated": []
      },
      "remainingToday": 7
    }
    ''';

    test('matches the contract field names exactly', () {
      final decoded = jsonDecode(payload) as Map<String, dynamic>;
      final result = GenerationResult.fromJson(decoded);

      expect(result.id, '11111111-1111-4111-8111-111111111111');
      expect(result.createdAt.toIso8601String(), '2026-01-01T12:00:00.000Z');
      expect(result.platform, 'youtube');
      expect(result.input.topic, 'Beginner Python course');
      expect(result.input.variation, 0);
      expect(result.output.titles, <String>['Learn Python in 10 Minutes']);
      expect(result.output.keywords.longTail,
          <String>['learn python for beginners free']);
      expect(result.meta.tagStyle, 'comma');
      expect(result.meta.tagString, 'learn python, python for beginners');
      expect(result.meta.charCount.tags, 122);
      expect(result.meta.limits.description, 5000);
      expect(result.meta.source, 'llm');
      expect(result.remainingToday, 7);
    });

    test('toJson round-trips nested objects', () {
      final original = GenerationResult.fromJson(jsonDecode(payload) as Map<String, dynamic>);
      final roundTrip = GenerationResult.fromJson(original.toJson());
      expect(roundTrip, original);
      expect(original.toJson()['output']['keywords']['longTail'],
          isA<List<dynamic>>());
    });
  });

  group('Config and account parsing', () {
    test('ConfigResponse reads platforms, limits, ads and announcement', () {
      final config = ConfigResponse.fromJson(<String, dynamic>{
        'platforms': <dynamic>[
          <String, dynamic>{
            'id': 'youtube',
            'name': 'YouTube',
            'icon': 'youtube',
            'tagStyle': 'comma',
            'limits': <String, dynamic>{
              'title': 100,
              'description': 5000,
              'tagsCount': 15,
              'tagsChars': 500,
              'hashtagsMin': 0,
              'hashtagsMax': 5,
            },
          },
        ],
        'contentTypes': <dynamic>['video', 'short'],
        'niches': <dynamic>['Education'],
        'languages': <dynamic>['English'],
        'tones': <dynamic>['professional'],
        'lengths': <dynamic>['short', 'medium'],
        'limits': <String, dynamic>{'guestDaily': 8, 'freeDaily': 25, 'premiumDaily': 500},
        'ads': <String, dynamic>{
          'enabled': true,
          'provider': 'admob',
          'bannerIos': 'ca-app-pub-test/ios-banner',
          'interstitialIos': 'ca-app-pub-test/ios-interstitial',
          'interstitialEveryNGenerations': 3,
        },
        'announcement': null,
        'minAppVersion': <String, dynamic>{'android': 1, 'ios': 1},
      });

      expect(config.platforms.single.id, 'youtube');
      expect(config.platforms.single.limits.tagsChars, 500);
      expect(config.limits.guestDaily, 8);
      expect(config.ads.enabled, isTrue);
      expect(config.ads.bannerIos, 'ca-app-pub-test/ios-banner');
      expect(config.announcement, isNull);
      expect(config.minAppVersion.ios, 1);
      expect(config.platformById('youtube'), isNotNull);
    });

    test('MeResponse reads guest and authenticated shapes', () {
      final guest = MeResponse.fromJson(<String, dynamic>{
        'user': null,
        'entitlement': <String, dynamic>{
          'active': false,
          'plan': 'none',
          'expiresAt': null,
          'source': 'none',
          'productId': null,
        },
        'remainingToday': 25,
        'dailyLimit': 25,
        'isAdmin': false,
      });
      expect(guest.isGuest, isTrue);
      expect(guest.entitlement.isPremium, isFalse);

      final member = MeResponse.fromJson(<String, dynamic>{
        'user': <String, dynamic>{
          'id': '22222222-2222-4222-8222-222222222222',
          'email': 'a@b.com',
          'displayName': 'A',
          'photoURL': '',
          'provider': 'google.com',
        },
        'entitlement': <String, dynamic>{
          'active': true,
          'plan': 'yearly',
          'expiresAt': '2027-01-01T00:00:00.000Z',
          'source': 'app_store',
          'productId': 'remove_ads_yearly',
        },
        'remainingToday': 500,
        'dailyLimit': 500,
        'isAdmin': false,
      });
      expect(member.user!.provider, 'google.com');
      expect(member.isPremium, isTrue);
      expect(member.entitlement.productId, 'remove_ads_yearly');
      expect(member.entitlement.expiresAt?.year, 2027);
    });

    test('AnnouncementList parses items envelope', () {
      final list = AnnouncementList.fromJson(<String, dynamic>{
        'items': <dynamic>[
          <String, dynamic>{
            'id': 'a1',
            'title': 'Hello',
            'body': 'World',
            'url': 'https://example.com',
            'priority': 2,
            'createdAt': '2026-01-01T00:00:00.000Z',
          },
        ],
      });
      expect(list.items.single.title, 'Hello');
      expect(list.items.single.priority, 2);
    });
  });
}
