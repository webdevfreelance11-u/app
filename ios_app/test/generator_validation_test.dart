import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:social_media_seo_ios/models/announcements.dart';
import 'package:social_media_seo_ios/models/config_response.dart';
import 'package:social_media_seo_ios/screens/generator_screen.dart';
import 'package:social_media_seo_ios/state/generation_controller.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/state/settings_controller.dart';

class _TestAuthController extends AuthController {
  _TestAuthController(super.ref);

  @override
  Future<void> bootstrap() async {}
}

class _TestSettingsController extends SettingsController {
  _TestSettingsController(super.ref);

  @override
  Future<void> load() async {}
}

void main() {
  final config = ConfigResponse.fallback();
  final overrides = <Override>[
    configProvider.overrideWith((ref) async => config),
    announcementsProvider.overrideWith(
      (ref) async => const AnnouncementList(items: <Announcement>[]),
    ),
    authControllerProvider.overrideWith((ref) => _TestAuthController(ref)),
    settingsControllerProvider.overrideWith((ref) => _TestSettingsController(ref)),
  ];

  Future<void> pumpGenerator(WidgetTester tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: overrides,
        child: const MaterialApp(home: GeneratorScreen()),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('Generate with an empty topic shows a friendly validation error',
      (tester) async {
    await pumpGenerator(tester);

    expect(find.byType(GeneratorScreen), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Generate tags & SEO copy'));
    await tester.pumpAndSettle();

    expect(find.text('Please enter a topic.'), findsOneWidget);
  });

  testWidgets('A too-short topic is rejected before any API call', (tester) async {
    await pumpGenerator(tester);

    await tester.enterText(find.byType(TextField).first, 'ab');
    await tester.tap(find.widgetWithText(FilledButton, 'Generate tags & SEO copy'));
    await tester.pumpAndSettle();

    expect(
      find.text('Topic is too short. Use at least 3 characters.'),
      findsOneWidget,
    );
  });
}
