package com.socialmediaseo.app.util

/** Pure formatting helpers shared by the generator, results screen and local mixer. */
object Formatter {

    fun normalizeTag(raw: String): String = raw.trim()
        .trimStart('#')
        .trim()
        .replace(Regex("\\s+"), " ")

    fun hashtag(raw: String): String {
        val normalized = normalizeTag(raw)
        return if (normalized.isEmpty()) "" else "#$normalized"
    }

    /**
     * Builds meta.tagString exactly as the server does:
     * comma -> "a, b"; hash -> "#a #b"; inline -> "#a #b" (hashtags woven into/after caption).
     */
    fun formatTagString(tagStyle: String, tags: List<String>, hashtags: List<String>): String {
        val all = (tags + hashtags)
            .map(::normalizeTag)
            .filter { it.isNotEmpty() && !Constants.BANNED_HASHTAGS.contains(it.lowercase()) }
            .distinctBy { it.lowercase() }
        return when (tagStyle.lowercase()) {
            "comma" -> all.joinToString(", ")
            else -> all.joinToString(" ") { "#$it" }
        }
    }

    /** Human-readable ISO-8601 UTC timestamp without java.time (keeps minSdk 24 simple). */
    fun formatTimestamp(iso: String): String {
        if (iso.length < 16) return iso
        return try {
            val date = iso.substring(0, 10)
            val time = iso.substring(11, 16)
            "$date $time"
        } catch (e: IndexOutOfBoundsException) {
            iso
        }
    }

    fun pluralLimit(count: Int, limit: Int): String = "$count / $limit"
}
