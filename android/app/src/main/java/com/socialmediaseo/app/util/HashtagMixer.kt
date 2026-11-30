package com.socialmediaseo.app.util

import java.util.Locale

enum class TagBucket { HIGH_REACH, MEDIUM, NICHE }

data class MixedTags(
    val highReach: List<String>,
    val medium: List<String>,
    val niche: List<String>,
    val selected: List<String>,
    val tagString: String
)

/**
 * Local, deterministic hashtag mixer. No network call and no LLM: known broad tags go to
 * high-reach, common topic tags to medium, everything else is assigned by a stable hash so the
 * same input always produces the same buckets. Banned and duplicate tags are removed locally.
 */
object HashtagMixer {

    private val HIGH_REACH = setOf(
        "education", "tech", "travel", "food", "fitness", "business", "entertainment",
        "fashion", "gaming", "health", "learning", "tips", "motivation", "inspiration",
        "lifestyle", "community", "tutorial", "guide", "news"
    )

    private val MEDIUM = setOf(
        "python", "coding", "programming", "recipe", "workout", "marketing", "startup",
        "science", "history", "music", "art", "photography", "yoga", "career",
        "productivity", "design", "nature", "family", "parenting", "finance"
    )

    private val SPLIT = Regex("[#,\\s;]+")

    fun normalize(raw: String): List<String> = raw.split(SPLIT)
        .map { it.trim().lowercase(Locale.ROOT).trimStart('#') }
        .filter { it.isNotEmpty() && !Constants.BANNED_HASHTAGS.contains(it) }
        .distinct()

    fun normalizeAll(tags: Collection<String>): List<String> =
        tags.asSequence()
            .flatMap { normalize(it).asSequence() }
            .distinct()
            .toList()

    fun classify(tag: String): TagBucket {
        val normalized = tag.trim().lowercase(Locale.ROOT).trimStart('#')
        if (HIGH_REACH.contains(normalized)) return TagBucket.HIGH_REACH
        if (MEDIUM.contains(normalized)) return TagBucket.MEDIUM
        return when (Math.floorMod(stableHash(normalized), 3)) {
            0 -> TagBucket.HIGH_REACH
            1 -> TagBucket.MEDIUM
            else -> TagBucket.NICHE
        }
    }

    fun bucketize(tags: Collection<String>): Triple<List<String>, List<String>, List<String>> {
        val high = mutableListOf<String>()
        val medium = mutableListOf<String>()
        val niche = mutableListOf<String>()
        normalizeAll(tags).forEach { tag ->
            when (classify(tag)) {
                TagBucket.HIGH_REACH -> high.add(tag)
                TagBucket.MEDIUM -> medium.add(tag)
                TagBucket.NICHE -> niche.add(tag)
            }
        }
        return Triple(high, medium, niche)
    }

    /** Round-robin across buckets so each mixed set balances reach and specificity. */
    fun mix(tags: Collection<String>, count: Int): MixedTags {
        val (high, medium, niche) = bucketize(tags)
        val buckets = listOf(high.toMutableList(), medium.toMutableList(), niche.toMutableList())
        val selected = mutableListOf<String>()
        val wanted = count.coerceAtLeast(0)

        while (selected.size < wanted && buckets.any { it.isNotEmpty() }) {
            buckets.forEach { bucket ->
                if (bucket.isNotEmpty() && selected.size < wanted) {
                    val next = bucket.removeAt(0)
                    if (selected.none { it.equals(next, ignoreCase = true) }) selected.add(next)
                }
            }
        }

        return MixedTags(
            highReach = high.toList(),
            medium = medium.toList(),
            niche = niche.toList(),
            selected = selected.toList(),
            tagString = selected.joinToString(" ") { "#$it" }
        )
    }

    private fun stableHash(value: String): Int {
        var hash = 7
        value.forEach { hash = 31 * hash + it.code }
        return hash
    }
}
