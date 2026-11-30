import 'package:flutter/services.dart';

class ClipboardService {
  const ClipboardService();

  Future<void> copy(String text) async {
    if (text.trim().isEmpty) return;
    await Clipboard.setData(ClipboardData(text: text));
  }

  Future<String?> read() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    return data?.text;
  }
}
