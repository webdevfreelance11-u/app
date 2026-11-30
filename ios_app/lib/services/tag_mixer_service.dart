import 'dart:convert';

import 'package:equatable/equatable.dart';
import 'package:flutter/services.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/extensions.dart';

enum TagBucket { highReach, medium, niche }

extension TagBucketX on TagBucket {
  String get label => switch (this) {
        TagBucket.highReach => 'High reach',
        TagBucket.medium => 'Medium',
        TagBucket.niche => 'Niche',
      };

  String get description => switch (this) {
        TagBucket.highReach => 'Broad, single-word tags',
        TagBucket.medium => 'Two-word topic matches',
        TagBucket.niche => 'Specific phrases and keywords',
      };
}

class MixedTag extends Equatable {
  const MixedTag({required this.value, required this.bucket});

  final String value;
  final TagBucket bucket;

  @override
  List<Object?> get props => <Object?>[value, bucket];
}

class MixResult extends Equatable {
  const MixResult({
    required this.selected,
    required this.removedBanned,
    required this.removedDuplicates,
  });

  final List<MixedTag> selected;
  final int removedBanned;
  final int removedDuplicates;

  List<String> get values => selected.map((e) => e.value).toList();

  String get joined => values.join(', ');

  @override
  List<Object?> get props => <Object?>[selected, removedBanned, removedDuplicates];
}

/// Pure tag-cleaning/selection logic shared by the mixer screen and its tests.
class TagMixer {
  TagMixer({required Set<String> bannedTags})
      : _banned = _normaliseSet(bannedTags);

  static Set<String> _normaliseSet(Set<String> values) =>
      values.map((e) => e.normalisedTag).where((e) => e.isNotEmpty).toSet();

  final Set<String> _banned;

  /// Loads the bundled copy of shared/banned-hashtags.json.
  static Future<TagMixer> fromAssets() async {
    final raw = await rootBundle.loadString(AppConstants.bannedHashtagsAsset);
    final decoded = jsonDecode(raw) as Map<String, dynamic>;
    final tags = (decoded['tags'] as List<dynamic>? ?? <dynamic>[])
        .map((e) => e.toString())
        .toSet();
    return TagMixer(bannedTags: tags);
  }

  bool isBanned(String tag) => _banned.contains(tag.normalisedTag);

  String clean(String raw) {
    final withoutMarkers = raw.replaceAll(RegExp(r'[,#;\n\r|]+'), ' ');
    return withoutMarkers.trim().replaceAll(RegExp(r'\s+'), ' ').toLowerCase();
  }

  TagBucket bucketFor(String tag) {
    final words = tag.trim().split(RegExp(r'\s+')).where((e) => e.isNotEmpty).length;
    if (words >= 3 || tag.length > 20) return TagBucket.niche;
    if (words == 2) return TagBucket.medium;
    return TagBucket.highReach;
  }

  /// De-duplicated, ban-free candidates grouped by bucket.
  List<MixedTag> candidates(String rawTags, {String? keyword}) {
    final seen = <String>{};
    final result = <MixedTag>[];
    final source = <String>[
      ...rawTags.split(RegExp(r'[,#;\n\r|]+')),
      if (keyword != null && keyword.trim().isNotEmpty) keyword,
    ];

    for (final item in source) {
      final tag = clean(item);
      if (tag.isEmpty) continue;
      if (isBanned(tag)) continue;
      final key = tag.normalisedTag;
      if (key.isEmpty || !seen.add(key)) continue;
      result.add(MixedTag(value: tag, bucket: bucketFor(tag)));
    }
    return result;
  }

  /// Round-robin selection across the enabled buckets for a balanced mix.
  MixResult mix(
    String rawTags, {
    int count = 10,
    String? keyword,
    Set<TagBucket>? enabledBuckets,
  }) {
    final enabled = enabledBuckets ?? <TagBucket>{...TagBucket.values};
    final all = candidates(rawTags, keyword: keyword);
    final byBucket = <TagBucket, List<MixedTag>>{
      for (final bucket in TagBucket.values) bucket: <MixedTag>[],
    };
    for (final tag in all) {
      if (enabled.contains(tag.bucket)) byBucket[tag.bucket]!.add(tag);
    }

    final ordered = <TagBucket>[
      TagBucket.highReach,
      TagBucket.medium,
      TagBucket.niche,
    ].where(enabled.contains).toList();

    final selected = <MixedTag>[];
    var index = 0;
    while (selected.length < count && ordered.isNotEmpty) {
      var added = false;
      for (final bucket in ordered) {
        final list = byBucket[bucket]!;
        if (index < list.length) {
          selected.add(list[index]);
          added = true;
          if (selected.length >= count) break;
        }
      }
      if (!added) break;
      index++;
    }

    final keptKeys = selected.map((e) => e.value.normalisedTag).toSet();
    final bannedCount = sourceTokens(rawTags, keyword)
        .where((t) => clean(t).isNotEmpty && isBanned(t))
        .length;
    final duplicateCount = all.length - keptKeys.length;

    return MixResult(
      selected: selected,
      removedBanned: bannedCount,
      removedDuplicates: duplicateCount < 0 ? 0 : duplicateCount,
    );
  }

  List<String> sourceTokens(String rawTags, String? keyword) => <String>[
        ...rawTags.split(RegExp(r'[,#;\n\r|]+')),
        if (keyword != null && keyword.trim().isNotEmpty) keyword,
      ];
}
