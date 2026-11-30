import 'dart:convert';

import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/logger.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';
import 'package:sqflite/sqflite.dart';
import 'package:uuid/uuid.dart';

/// SQLite + SharedPreferences implementation of the local storage contract.
class StorageService {
  StorageService._(this._prefs, this._db, this.deviceId);

  static Future<StorageService> create() async {
    final prefs = await SharedPreferencesAsyncFriendly.load();
    var deviceId = prefs.getString(StorageKeys.deviceId);
    if (deviceId == null || deviceId.isEmpty) {
      deviceId = const Uuid().v4();
      await prefs.setString(StorageKeys.deviceId, deviceId);
    }

    final dbPath = p.join(await getDatabasesPath(), DatabaseKeys.databaseName);
    final db = await openDatabase(
      dbPath,
      version: DatabaseKeys.schemaVersion,
      onCreate: (database, version) async {
        await database.execute(
          'CREATE TABLE ${DatabaseKeys.table} ('
          'id TEXT PRIMARY KEY, '
          'payload TEXT NOT NULL, '
          'created_at INTEGER NOT NULL, '
          'favorite INTEGER NOT NULL DEFAULT 0'
          ')',
        );
        await database.execute(
          'CREATE INDEX idx_generations_created_at ON ${DatabaseKeys.table}(created_at DESC)',
        );
      },
    );

    AppLogger.debug('Storage ready at $dbPath');
    return StorageService._(prefs, db, deviceId);
  }

  final SharedPreferencesAsyncFriendly _prefs;
  final Database _db;

  /// Stable guest identity sent in the X-Device-Id header.
  final String deviceId;

  String get theme => _prefs.getString(StorageKeys.theme) ?? 'system';
  Future<void> setTheme(String value) => _prefs.setString(StorageKeys.theme, value);

  String get defaultPlatform =>
      _prefs.getString(StorageKeys.defaultPlatform) ?? AppConstants.defaultPlatform;
  Future<void> setDefaultPlatform(String value) =>
      _prefs.setString(StorageKeys.defaultPlatform, value);

  String get defaultLanguage =>
      _prefs.getString(StorageKeys.defaultLanguage) ?? AppConstants.defaultLanguage;
  Future<void> setDefaultLanguage(String value) =>
      _prefs.setString(StorageKeys.defaultLanguage, value);

  String get defaultTone => _prefs.getString(StorageKeys.defaultTone) ?? AppConstants.defaultTone;
  Future<void> setDefaultTone(String value) => _prefs.setString(StorageKeys.defaultTone, value);

  int get defaultTagCount =>
      jsonInt(_prefs.getInt(StorageKeys.defaultTagCount), AppConstants.defaultTagCount);
  Future<void> setDefaultTagCount(int value) =>
      _prefs.setInt(StorageKeys.defaultTagCount, value);

  int get generationCount => jsonInt(_prefs.getInt(StorageKeys.generationCount));
  Future<void> setGenerationCount(int value) =>
      _prefs.setInt(StorageKeys.generationCount, value);
  Future<int> incrementGenerationCount() async {
    final next = generationCount + 1;
    await setGenerationCount(next);
    return next;
  }

  bool get premiumCached => jsonBool(_prefs.getBool(StorageKeys.premiumCached));
  Future<void> setPremiumCached(bool value) =>
      _prefs.setBool(StorageKeys.premiumCached, value);

  Future<int> insertGeneration(GenerationResult result, {bool favorite = false}) {
    return _db.insert(
      DatabaseKeys.table,
      <String, dynamic>{
        'id': result.id,
        'payload': jsonEncode(result.toJson()),
        'created_at': result.createdAt.millisecondsSinceEpoch,
        'favorite': favorite ? 1 : 0,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<List<GenerationResult>> queryGenerations({int limit = 100, bool favoritesOnly = false}) async {
    final rows = await _db.query(
      DatabaseKeys.table,
      where: favoritesOnly ? 'favorite = 1' : null,
      orderBy: 'created_at DESC',
      limit: limit,
    );
    return rows.map(_decode).whereType<GenerationResult>().toList();
  }

  Future<String?> findFavoriteState(String id) async {
    final rows = await _db.query(
      DatabaseKeys.table,
      columns: const <String>['favorite'],
      where: 'id = ?',
      whereArgs: <dynamic>[id],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return jsonInt(rows.first['favorite']) == 1 ? 'true' : 'false';
  }

  Future<bool> isFavorite(String id) async {
    final state = await findFavoriteState(id);
    return state == 'true';
  }

  Future<void> setFavorite(String id, bool favorite) async {
    await _db.update(
      DatabaseKeys.table,
      <String, dynamic>{'favorite': favorite ? 1 : 0},
      where: 'id = ?',
      whereArgs: <dynamic>[id],
    );
  }

  Future<void> deleteGeneration(String id) async {
    await _db.delete(DatabaseKeys.table, where: 'id = ?', whereArgs: <dynamic>[id]);
  }

  Future<void> clearHistory() async {
    await _db.delete(DatabaseKeys.table);
  }

  Future<int> countGenerations() async {
    final result = await _db.rawQuery('SELECT COUNT(*) AS count FROM ${DatabaseKeys.table}');
    return jsonInt(result.first['count']);
  }

  Future<void> clearCache() async {
    await _prefs.remove(StorageKeys.premiumCached);
    await _prefs.remove(StorageKeys.generationCount);
  }

  Future<void> dispose() async => await _db.close();

  GenerationResult? _decode(Map<String, dynamic> row) {
    final payload = row['payload'];
    if (payload is! String) return null;
    try {
      final decoded = jsonDecode(payload);
      if (decoded is Map<String, dynamic>) return GenerationResult.fromJson(decoded);
    } on FormatException {
      AppLogger.warn('Skipping corrupt local generation ${row['id']}');
    }
    return null;
  }
}

/// Small adapter so the storage service only depends on the SharedPreferences API.
class SharedPreferencesAsyncFriendly {
  SharedPreferencesAsyncFriendly._(this._instance);

  static Future<SharedPreferencesAsyncFriendly> load() async {
    final instance = await SharedPreferences.getInstance();
    return SharedPreferencesAsyncFriendly._(instance);
  }

  final SharedPreferences _instance;

  String? getString(String key) => _instance.getString(key);
  int? getInt(String key) => _instance.getInt(key);
  bool? getBool(String key) => _instance.getBool(key);
  Future<bool> setString(String key, String value) => _instance.setString(key, value);
  Future<bool> setInt(String key, int value) => _instance.setInt(key, value);
  Future<bool> setBool(String key, bool value) => _instance.setBool(key, value);
  Future<bool> remove(String key) => _instance.remove(key);
}

/// Local history API used by controllers and screens.
class GenerationRepository {
  const GenerationRepository(this._storage);

  final StorageService _storage;

  Future<GenerationResult> save(GenerationResult result, {bool favorite = false}) async {
    await _storage.insertGeneration(result, favorite: favorite);
    return result;
  }

  Future<List<GenerationResult>> recent({int limit = 100}) =>
      _storage.queryGenerations(limit: limit);

  Future<List<GenerationResult>> favorites({int limit = 100}) =>
      _storage.queryGenerations(limit: limit, favoritesOnly: true);

  Future<bool> isFavorite(String id) => _storage.isFavorite(id);

  Future<void> setFavorite(String id, bool favorite) => _storage.setFavorite(id, favorite);

  Future<void> delete(String id) => _storage.deleteGeneration(id);

  Future<void> clear() => _storage.clearHistory();

  Future<int> count() => _storage.countGenerations();
}
