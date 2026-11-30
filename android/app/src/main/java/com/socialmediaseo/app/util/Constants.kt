package com.socialmediaseo.app.util

import com.socialmediaseo.app.data.remote.AdsConfig
import com.socialmediaseo.app.data.remote.ConfigResponse
import com.socialmediaseo.app.data.remote.GlobalLimits
import com.socialmediaseo.app.data.remote.MinAppVersion
import com.socialmediaseo.app.data.remote.PlatformLimits
import com.socialmediaseo.app.data.remote.PlatformRule

/**
 * App-wide constants. Limits and platform rules are normally read from GET /v1/config;
 * [DEFAULT_CONFIG] is only a cached offline seed that mirrors shared/platform-rules.json
 * so the UI still works before the first successful config fetch.
 */
object Constants {
    const val PACKAGE_NAME = "com.socialmediaseo.app"
    const val NOTIFICATION_CHANNEL_ID = "announcements"

    const val THEME_LIGHT = "light"
    const val THEME_DARK = "dark"
    const val THEME_SYSTEM = "system"

    const val PRODUCT_LIFETIME = "remove_ads_lifetime"
    const val PRODUCT_MONTHLY = "remove_ads_monthly"
    const val PRODUCT_YEARLY = "remove_ads_yearly"
    val PURCHASE_PRODUCT_IDS = listOf(PRODUCT_LIFETIME, PRODUCT_MONTHLY, PRODUCT_YEARLY)

    val PLATFORM_IDS = listOf(
        "youtube", "tiktok", "facebook", "instagram", "threads", "x", "linkedin", "other"
    )

    /** Mirrors shared/banned-hashtags.json (case-insensitive, leading '#' ignored). */
    val BANNED_HASHTAGS: Set<String> = setOf(
        "fyp", "foryou", "foryoupage", "viral", "trending", "explore", "explorepage",
        "likeforlike", "like4like", "lfl", "followforfollow", "follow4follow", "f4f",
        "followme", "followback", "followers", "likes", "likeandshare", "likeandcomment",
        "tagsforlikes", "tags", "hashtag", "hashtags", "instagood", "instafollow",
        "sharethis", "sharetowin", "giveaway", "freefollowers", "buylikes", "buyviews",
        "spam", "seo", "keywords", "subscribe", "subscribers", "comment", "comments",
        "hiringnow", "jobs", "job", "best", "top", "top10", "number1", "no1", "hot",
        "sexy", "xxx", "adult", "free", "money", "makemoney", "workfromhome"
    )

    private fun rule(
        id: String,
        name: String,
        tagStyle: String,
        defaultTagCount: Int,
        title: Int,
        description: Int,
        tagsCount: Int,
        tagsChars: Int,
        hashtagsMin: Int,
        hashtagsMax: Int
    ) = PlatformRule(
        id = id,
        name = name,
        icon = id,
        tagStyle = tagStyle,
        defaultTagCount = defaultTagCount,
        limits = PlatformLimits(title, description, tagsCount, tagsChars, hashtagsMin, hashtagsMax)
    )

    val DEFAULT_CONFIG = ConfigResponse(
        platforms = listOf(
            rule("youtube", "YouTube", "comma", 15, 100, 5000, 15, 500, 0, 5),
            rule("tiktok", "TikTok", "hash", 8, 150, 2200, 10, 300, 5, 10),
            rule("facebook", "Facebook", "inline", 3, 100, 500, 5, 120, 1, 3),
            rule("instagram", "Instagram", "hash", 12, 100, 2200, 30, 600, 8, 15),
            rule("threads", "Threads", "inline", 2, 100, 500, 2, 60, 0, 2),
            rule("x", "X (Twitter)", "inline", 2, 100, 280, 3, 60, 1, 3),
            rule("linkedin", "LinkedIn", "inline", 4, 150, 3000, 5, 160, 3, 5),
            rule("other", "Other platform", "hash", 6, 120, 1000, 10, 300, 2, 8)
        ),
        contentTypes = listOf("video", "reel", "short", "image post", "text post", "article", "story"),
        niches = listOf(
            "Education", "Tech", "Travel", "Food", "Fitness", "Business",
            "Entertainment", "Fashion", "Gaming", "Health", "Other"
        ),
        languages = listOf(
            "English", "Spanish", "French", "German", "Portuguese", "Hindi",
            "Arabic", "Urdu", "Japanese", "Korean", "Other"
        ),
        tones = listOf("professional", "casual", "funny", "inspiring", "persuasive"),
        lengths = listOf("short", "medium", "long"),
        limits = GlobalLimits(guestDaily = 8, freeDaily = 25, premiumDaily = 500),
        ads = AdsConfig(
            enabled = true,
            provider = "admob",
            bannerAndroid = "ca-app-pub-3940256099942544/6300978111",
            bannerIos = "ca-app-pub-3940256099942544/2934735716",
            interstitialAndroid = "ca-app-pub-3940256099942544/1033173712",
            interstitialIos = "ca-app-pub-3940256099942544/4411468910",
            interstitialEveryNGenerations = 3
        ),
        announcement = null,
        minAppVersion = MinAppVersion(android = 1, ios = 1)
    )

    /** ARGB colors for platform chips; the fallback 'other' tint is used for unknown ids. */
    fun platformColorArgb(id: String): Long = when (id) {
        "youtube" -> 0xFFE53935
        "tiktok" -> 0xFF111111
        "facebook" -> 0xFF1877F2
        "instagram" -> 0xFFC13584
        "threads" -> 0xFF333333
        "x" -> 0xFF000000
        "linkedin" -> 0xFF0A66C2
        else -> 0xFF6750A4
    }

    fun platformInitials(id: String): String = when (id) {
        "youtube" -> "YT"
        "tiktok" -> "TT"
        "facebook" -> "FB"
        "instagram" -> "IG"
        "threads" -> "TH"
        "x" -> "X"
        "linkedin" -> "IN"
        else -> "••"
    }
}
