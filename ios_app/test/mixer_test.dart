import 'package:flutter_test/flutter_test.dart';
import 'package:social_media_seo_ios/services/tag_mixer_service.dart';

void main() {
  final mixer = TagMixer(
    bannedTags: <String>{
      'fyp',
      'viral',
      'subscribe',
      'best',
      '#FollowMe',
    },
  );

  test('banned tags are removed case-insensitively, with or without #', () {
    final candidates = mixer.candidates(
      '#FYP, learn python, #Best, Python Tips, #followme',
    );
    expect(candidates.map((e) => e.value), <String>['learn python', 'python tips']);
    expect(mixer.isBanned('#ViRaL'), isTrue);
    expect(mixer.isBanned('learn python'), isFalse);
  });

  test('duplicates are removed and buckets are assigned by specificity', () {
    final candidates = mixer.candidates(
      'python, python, learn python, learn python for beginners free',
    );
    expect(candidates.length, 3);
    expect(candidates[0].bucket, TagBucket.highReach);
    expect(candidates[1].bucket, TagBucket.medium);
    expect(candidates[2].bucket, TagBucket.niche);
  });

  test('mix respects count, enabled buckets and reports removals', () {
    final result = mixer.mix(
      'python, learn python, #viral, learn python for beginners free, #fyp, python',
      count: 2,
      enabledBuckets: <TagBucket>{TagBucket.highReach, TagBucket.niche},
    );

    expect(result.selected.length, 2);
    expect(result.selected.map((e) => e.bucket),
        <TagBucket>[TagBucket.highReach, TagBucket.niche]);
    expect(result.removedBanned, 2);
    expect(result.removedDuplicates, greaterThanOrEqualTo(1));
    expect(result.joined, 'python, learn python for beginners free');
  });

  test('focus keyword is appended as a niche candidate', () {
    final result = mixer.mix('python, learn python', count: 5, keyword: 'python course for kids');
    expect(result.values, contains('python course for kids'));
    expect(
      result.selected.firstWhere((e) => e.value == 'python course for kids').bucket,
      TagBucket.niche,
    );
  });
}
