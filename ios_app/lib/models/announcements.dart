import 'package:equatable/equatable.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';

/// `{ id, title, body, url, priority }` from config and
/// `{ id, title, body, url, priority, createdAt }` from /announcements.
class Announcement extends Equatable {
  const Announcement({
    required this.id,
    required this.title,
    required this.body,
    required this.url,
    required this.priority,
    this.createdAt,
  });

  factory Announcement.fromJson(Map<String, dynamic> json) => Announcement(
        id: jsonString(json['id']),
        title: jsonString(json['title']),
        body: jsonString(json['body']),
        url: jsonString(json['url']),
        priority: jsonInt(json['priority']),
        createdAt: jsonDate(json['createdAt']),
      );

  final String id;
  final String title;
  final String body;
  final String url;
  final int priority;
  final DateTime? createdAt;

  bool get hasUrl => url.trim().isNotEmpty;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'title': title,
        'body': body,
        'url': url,
        'priority': priority,
        'createdAt': createdAt?.toUtc().toIso8601String(),
      };

  @override
  List<Object?> get props => <Object?>[id, title, body, url, priority, createdAt];
}

class AnnouncementList extends Equatable {
  const AnnouncementList({required this.items});

  factory AnnouncementList.fromJson(dynamic json) {
    final raw = json is List ? json : jsonMap(json)['items'];
    return AnnouncementList(items: _parseItems(raw));
  }

  final List<Announcement> items;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
      };

  @override
  List<Object?> get props => <Object?>[items];
}

List<Announcement> _parseItems(dynamic raw) {
  if (raw is! List) return <Announcement>[];
  return raw
      .whereType<dynamic>()
      .where((e) => e is Map<String, dynamic> || e is Map)
      .map((e) => Announcement.fromJson(jsonMap(e)))
      .toList();
}
