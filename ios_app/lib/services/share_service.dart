import 'dart:io';

import 'package:package_info_plus/package_info_plus.dart';
import 'package:share_plus/share_plus.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:url_launcher/url_launcher.dart';

class ShareService {
  const ShareService();

  Future<void> shareTags(String text, {String subject = 'Social media tags'}) async {
    await Share.share(text, subject: subject);
  }

  Future<void> openUrl(String url) async {
    if (url.trim().isEmpty) return;
    final uri = Uri.parse(url);
    if (!await canLaunchUrl(uri)) {
      throw AppException(code: 'NOT_FOUND', message: 'Could not open $url');
    }
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> openPrivacy() => openUrl(AppConstants.privacyUrl);
  Future<void> openTerms() => openUrl(AppConstants.termsUrl);

  Future<void> openStoreListing() async {
    final info = await PackageInfo.fromPlatform();
    final fallback = AppConstants.appStoreUrl.replaceFirst('your-app-id', info.packageName);
    await openUrl(fallback);
  }

  Future<void> openSupportEmail() async {
    final subject = Uri.encodeComponent('${AppConstants.appName} support');
    await openUrl('mailto:${AppConstants.contactEmail}?subject=$subject');
  }

  String get platformName => Platform.isIOS ? 'iOS' : 'other';
}
