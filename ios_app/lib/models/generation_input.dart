import 'package:equatable/equatable.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';

/// Exactly the request body accepted by POST /v1/generate.
class GenerationInput extends Equatable {
  const GenerationInput({
    required this.platform,
    required this.contentType,
    required this.topic,
    this.description = '',
    this.audience = '',
    this.niche = '',
    required this.language,
    required this.tone,
    this.keyword = '',
    required this.length,
    this.variation = 0,
  });

  factory GenerationInput.fromJson(Map<String, dynamic> json) => GenerationInput(
        platform: jsonString(json['platform']),
        contentType: jsonString(json['contentType']),
        topic: jsonString(json['topic']),
        description: jsonString(json['description']),
        audience: jsonString(json['audience']),
        niche: jsonString(json['niche']),
        language: jsonString(json['language']),
        tone: jsonString(json['tone']),
        keyword: jsonString(json['keyword']),
        length: jsonString(json['length']),
        variation: jsonInt(json['variation']),
      );

  final String platform;
  final String contentType;
  final String topic;
  final String description;
  final String audience;
  final String niche;
  final String language;
  final String tone;
  final String keyword;
  final String length;
  final int variation;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'platform': platform,
        'contentType': contentType,
        'topic': topic,
        'description': description,
        'audience': audience,
        'niche': niche,
        'language': language,
        'tone': tone,
        'keyword': keyword,
        'length': length,
        'variation': variation,
      };

  GenerationInput copyWith({
    String? platform,
    String? contentType,
    String? topic,
    String? description,
    String? audience,
    String? niche,
    String? language,
    String? tone,
    String? keyword,
    String? length,
    int? variation,
  }) {
    return GenerationInput(
      platform: platform ?? this.platform,
      contentType: contentType ?? this.contentType,
      topic: topic ?? this.topic,
      description: description ?? this.description,
      audience: audience ?? this.audience,
      niche: niche ?? this.niche,
      language: language ?? this.language,
      tone: tone ?? this.tone,
      keyword: keyword ?? this.keyword,
      length: length ?? this.length,
      variation: variation ?? this.variation,
    );
  }

  @override
  List<Object?> get props => <Object?>[
        platform,
        contentType,
        topic,
        description,
        audience,
        niche,
        language,
        tone,
        keyword,
        length,
        variation,
      ];
}
