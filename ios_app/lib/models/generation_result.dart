import 'package:equatable/equatable.dart';
import 'package:social_media_seo_ios/models/generation_input.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';

/// POST /v1/generate response and the exact JSON stored in SQLite `payload`.
class GenerationResult extends Equatable {
  const GenerationResult({
    required this.id,
    required this.createdAt,
    required this.platform,
    required this.input,
    required this.output,
    required this.meta,
    required this.remainingToday,
  });

  factory GenerationResult.fromJson(Map<String, dynamic> json) => GenerationResult(
        id: jsonString(json['id']),
        createdAt: jsonDate(json['createdAt']) ?? DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
        platform: jsonString(json['platform']),
        input: GenerationInput.fromJson(jsonMap(json['input'])),
        output: GenerationOutput.fromJson(jsonMap(json['output'])),
        meta: GenerationMeta.fromJson(jsonMap(json['meta'])),
        remainingToday: jsonInt(json['remainingToday']),
      );

  final String id;
  final DateTime createdAt;
  final String platform;
  final GenerationInput input;
  final GenerationOutput output;
  final GenerationMeta meta;
  final int remainingToday;

  GenerationResult copyWith({
    GenerationOutput? output,
    int? remainingToday,
  }) {
    return GenerationResult(
      id: id,
      createdAt: createdAt,
      platform: platform,
      input: input,
      output: output ?? this.output,
      meta: meta,
      remainingToday: remainingToday ?? this.remainingToday,
    );
  }

  /// Returns a copy with edited text persisted into the payload.
  GenerationResult withEdits({
    List<String>? titles,
    List<String>? tags,
    List<String>? hashtags,
    String? description,
    String? hook,
    String? cta,
  }) {
    return copyWith(
      output: output.copyWith(
        titles: titles,
        tags: tags,
        hashtags: hashtags,
        description: description,
        hook: hook,
        cta: cta,
      ),
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'createdAt': createdAt.toUtc().toIso8601String(),
        'platform': platform,
        'input': input.toJson(),
        'output': output.toJson(),
        'meta': meta.toJson(),
        'remainingToday': remainingToday,
      };

  static GenerationResult empty() => GenerationResult(
        id: '',
        createdAt: DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
        platform: '',
        input: const GenerationInput(platform: '', contentType: '', topic: '', language: '', tone: '', length: ''),
        output: GenerationOutput.empty(),
        meta: GenerationMeta.empty(),
        remainingToday: 0,
      );

  @override
  List<Object?> get props => <Object?>[id, createdAt, platform, input, output, meta, remainingToday];
}

class GenerationOutput extends Equatable {
  const GenerationOutput({
    required this.titles,
    required this.tags,
    required this.hashtags,
    required this.keywords,
    required this.description,
    required this.hook,
    required this.cta,
  });

  factory GenerationOutput.fromJson(Map<String, dynamic> json) => GenerationOutput(
        titles: jsonStringList(json['titles']),
        tags: jsonStringList(json['tags']),
        hashtags: jsonStringList(json['hashtags']),
        keywords: KeywordGroups.fromJson(jsonMap(json['keywords'])),
        description: jsonString(json['description']),
        hook: jsonString(json['hook']),
        cta: jsonString(json['cta']),
      );

  final List<String> titles;
  final List<String> tags;
  final List<String> hashtags;
  final KeywordGroups keywords;
  final String description;
  final String hook;
  final String cta;

  GenerationOutput copyWith({
    List<String>? titles,
    List<String>? tags,
    List<String>? hashtags,
    KeywordGroups? keywords,
    String? description,
    String? hook,
    String? cta,
  }) {
    return GenerationOutput(
      titles: titles ?? this.titles,
      tags: tags ?? this.tags,
      hashtags: hashtags ?? this.hashtags,
      keywords: keywords ?? this.keywords,
      description: description ?? this.description,
      hook: hook ?? this.hook,
      cta: cta ?? this.cta,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'titles': titles,
        'tags': tags,
        'hashtags': hashtags,
        'keywords': keywords.toJson(),
        'description': description,
        'hook': hook,
        'cta': cta,
      };

  static GenerationOutput empty() => const GenerationOutput(
        titles: <String>[],
        tags: <String>[],
        hashtags: <String>[],
        keywords: KeywordGroups.empty(),
        description: '',
        hook: '',
        cta: '',
      );

  @override
  List<Object?> get props => <Object?>[titles, tags, hashtags, keywords, description, hook, cta];
}

class KeywordGroups extends Equatable {
  const KeywordGroups({
    required this.primary,
    required this.secondary,
    required this.longTail,
  });

  factory KeywordGroups.fromJson(Map<String, dynamic> json) => KeywordGroups(
        primary: jsonStringList(json['primary']),
        secondary: jsonStringList(json['secondary']),
        longTail: jsonStringList(json['longTail']),
      );

  final List<String> primary;
  final List<String> secondary;
  final List<String> longTail;

  List<String> get all => <String>[...primary, ...secondary, ...longTail];

  Map<String, dynamic> toJson() => <String, dynamic>{
        'primary': primary,
        'secondary': secondary,
        'longTail': longTail,
      };

  static const KeywordGroups empty = KeywordGroups(
    primary: <String>[],
    secondary: <String>[],
    longTail: <String>[],
  );

  @override
  List<Object?> get props => <Object?>[primary, secondary, longTail];
}

class GenerationMeta extends Equatable {
  const GenerationMeta({
    required this.tagStyle,
    required this.tagString,
    required this.charCount,
    required this.limits,
    required this.source,
    required this.truncated,
  });

  factory GenerationMeta.fromJson(Map<String, dynamic> json) => GenerationMeta(
        tagStyle: jsonString(json['tagStyle']),
        tagString: jsonString(json['tagString']),
        charCount: CharCounts.fromJson(jsonMap(json['charCount'])),
        limits: GenerationLimits.fromJson(jsonMap(json['limits'])),
        source: jsonString(json['source'], 'fallback'),
        truncated: jsonStringList(json['truncated']),
      );

  final String tagStyle;
  final String tagString;
  final CharCounts charCount;
  final GenerationLimits limits;
  final String source;
  final List<String> truncated;

  bool get isFallback => source == 'fallback';

  Map<String, dynamic> toJson() => <String, dynamic>{
        'tagStyle': tagStyle,
        'tagString': tagString,
        'charCount': charCount.toJson(),
        'limits': limits.toJson(),
        'source': source,
        'truncated': truncated,
      };

  static GenerationMeta empty() => const GenerationMeta(
        tagStyle: '',
        tagString: '',
        charCount: CharCounts.empty,
        limits: GenerationLimits.empty,
        source: 'fallback',
        truncated: <String>[],
      );

  @override
  List<Object?> get props => <Object?>[tagStyle, tagString, charCount, limits, source, truncated];
}

class CharCounts extends Equatable {
  const CharCounts({required this.title, required this.description, required this.tags});

  factory CharCounts.fromJson(Map<String, dynamic> json) => CharCounts(
        title: jsonInt(json['title']),
        description: jsonInt(json['description']),
        tags: jsonInt(json['tags']),
      );

  final int title;
  final int description;
  final int tags;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'title': title,
        'description': description,
        'tags': tags,
      };

  static const CharCounts empty = CharCounts(title: 0, description: 0, tags: 0);

  @override
  List<Object?> get props => <Object?>[title, description, tags];
}

class GenerationLimits extends Equatable {
  const GenerationLimits({required this.title, required this.description, required this.tagsChars});

  factory GenerationLimits.fromJson(Map<String, dynamic> json) => GenerationLimits(
        title: jsonInt(json['title']),
        description: jsonInt(json['description']),
        tagsChars: jsonInt(json['tagsChars']),
      );

  final int title;
  final int description;
  final int tagsChars;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'title': title,
        'description': description,
        'tagsChars': tagsChars,
      };

  static const GenerationLimits empty = GenerationLimits(title: 0, description: 0, tagsChars: 0);

  @override
  List<Object?> get props => <Object?>[title, description, tagsChars];
}
