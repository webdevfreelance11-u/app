package com.socialmediaseo.app.data.remote

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

/* ---------------------------------- Config ---------------------------------- */

@Serializable
data class PlatformLimits(
    val title: Int = 100,
    val description: Int = 5000,
    val tagsCount: Int = 15,
    val tagsChars: Int = 500,
    val hashtagsMin: Int = 0,
    val hashtagsMax: Int = 5
)

@Serializable
data class PlatformRule(
    val id: String,
    val name: String,
    val icon: String = "other",
    val tagStyle: String = "hash",
    val defaultTagCount: Int? = null,
    val limits: PlatformLimits = PlatformLimits(),
    val promptGuidance: String? = null,
    val bestPractices: List<String> = emptyList(),
    val bannedExamples: List<String> = emptyList()
)

@Serializable
data class AdsConfig(
    val enabled: Boolean = false,
    val provider: String = "admob",
    val bannerAndroid: String = "",
    val bannerIos: String = "",
    val interstitialAndroid: String = "",
    val interstitialIos: String = "",
    val interstitialEveryNGenerations: Int = 3
)

@Serializable
data class Announcement(
    val id: String = "",
    val title: String = "",
    val body: String = "",
    val url: String = "",
    val priority: Int = 0,
    val createdAt: String? = null
)

@Serializable
data class MinAppVersion(
    val android: Int = 1,
    val ios: Int = 1
)

@Serializable
data class GlobalLimits(
    val guestDaily: Int = 8,
    val freeDaily: Int = 25,
    val premiumDaily: Int = 500
)

@Serializable
data class ConfigResponse(
    val platforms: List<PlatformRule> = emptyList(),
    val contentTypes: List<String> = emptyList(),
    val niches: List<String> = emptyList(),
    val languages: List<String> = emptyList(),
    val tones: List<String> = emptyList(),
    val lengths: List<String> = emptyList(),
    val limits: GlobalLimits = GlobalLimits(),
    val ads: AdsConfig = AdsConfig(),
    val announcement: Announcement? = null,
    val minAppVersion: MinAppVersion = MinAppVersion()
)

@Serializable
data class HealthResponse(
    val status: String = "",
    val time: String = ""
)

@Serializable
data class AnnouncementsResponse(
    val items: List<Announcement> = emptyList()
)

/* -------------------------------- Generation -------------------------------- */

@Serializable
data class GenerationRequest(
    val platform: String = "youtube",
    val contentType: String = "video",
    val topic: String = "",
    val description: String? = null,
    val audience: String? = null,
    val niche: String? = null,
    val language: String = "English",
    val tone: String = "professional",
    val keyword: String? = null,
    val length: String = "medium",
    val variation: Int = 0
)

@Serializable
data class OutputKeywords(
    val primary: List<String> = emptyList(),
    val secondary: List<String> = emptyList(),
    val longTail: List<String> = emptyList()
)

@Serializable
data class GenerationOutput(
    val titles: List<String> = emptyList(),
    val tags: List<String> = emptyList(),
    val hashtags: List<String> = emptyList(),
    val keywords: OutputKeywords = OutputKeywords(),
    val description: String = "",
    val hook: String = "",
    val cta: String = ""
)

@Serializable
data class CharCount(
    val title: Int = 0,
    val description: Int = 0,
    val tags: Int = 0
)

@Serializable
data class ResultLimits(
    val title: Int = 100,
    val description: Int = 5000,
    val tagsChars: Int = 500
)

@Serializable
data class GenerationMeta(
    val tagStyle: String = "comma",
    val tagString: String = "",
    val charCount: CharCount = CharCount(),
    val limits: ResultLimits = ResultLimits(),
    val source: String = "fallback",
    val truncated: List<String> = emptyList()
)

@Serializable
data class GenerationResult(
    val id: String,
    val createdAt: String = "",
    val platform: String = "youtube",
    val input: GenerationRequest = GenerationRequest(),
    val output: GenerationOutput = GenerationOutput(),
    val meta: GenerationMeta = GenerationMeta(),
    val remainingToday: Int = 0
)

/* ---------------------------------- Account --------------------------------- */

@Serializable
data class SessionRequest(
    val displayName: String? = null,
    val photoURL: String? = null
)

@Serializable
data class UserDto(
    val id: String = "",
    val email: String = "",
    val displayName: String = "",
    val photoURL: String = "",
    val provider: String = "password"
)

@Serializable
data class EntitlementDto(
    val active: Boolean = false,
    val plan: String = "none",
    val expiresAt: String? = null,
    val source: String = "none",
    val productId: String? = null
)

@Serializable
data class MeResponse(
    val user: UserDto? = null,
    val entitlement: EntitlementDto = EntitlementDto(),
    val remainingToday: Int = 0,
    val dailyLimit: Int = 25,
    val isAdmin: Boolean = false
)

@Serializable
data class HistoryResponse(
    val items: List<GenerationResult> = emptyList(),
    val nextCursor: String? = null
)

/* ---------------------------------- Billing --------------------------------- */

@Serializable
data class BillingRequest(
    val platform: String = "android",
    val productId: String,
    val purchaseToken: String,
    val packageName: String = "com.socialmediaseo.app",
    val transactionId: String? = null,
    val receipt: String? = null
)

@Serializable
data class BillingResponse(
    val entitlement: EntitlementDto = EntitlementDto()
)

/* ---------------------------------- Errors ---------------------------------- */

@Serializable
data class ErrorInfo(
    val code: String = "SERVER_ERROR",
    val message: String = "Something went wrong. Please try again.",
    val details: JsonElement? = null
)

@Serializable
data class ErrorEnvelope(
    val error: ErrorInfo = ErrorInfo()
)
