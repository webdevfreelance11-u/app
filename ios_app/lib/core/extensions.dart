import 'package:intl/intl.dart';

extension StringX on String {
  bool get isBlank => trim().isEmpty;

  String get capitalized {
    if (isEmpty) return this;
    return '${this[0].toUpperCase()}${substring(1)}';
  }

  /// Normalises any tag to `#lowercaselettersnumbers` for comparison/mixer use.
  String get normalisedTag {
    final cleaned = replaceAll(RegExp(r'^#+'), '').trim().toLowerCase();
    return cleaned.replaceAll(RegExp(r'[^a-z0-9]+'), '');
  }

  String get asHashtag => '#${replaceAll(RegExp(r'^#+'), '').trim()}';
}

extension DateTimeX on DateTime {
  String get displayDate => DateFormat.yMMMd().add_Hm().format(toLocal());

  String get isoUtc => toUtc().toIso8601String();
}

extension IterableX<T> on Iterable<T> {
  List<T> distinctBy<K>(K Function(T element) key) {
    final seen = <K>{};
    return where((element) => seen.add(key(element))).toList();
  }
}
