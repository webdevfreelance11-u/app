package com.socialmediaseo.app.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class HashtagMixerTest {

    @Test
    fun removesBannedTagsAndDuplicatesCaseInsensitively() {
        val mixed = HashtagMixer.mix(
            listOf("#FYP", "fyp", "#Python", "python", "education", "#viral"),
            count = 10
        )
        assertEquals(listOf("education", "python"), mixed.selected)
        assertFalse(mixed.tagString.contains("fyp", ignoreCase = true))
        assertFalse(mixed.tagString.contains("viral", ignoreCase = true))
    }

    @Test
    fun mixingIsDeterministicAndUsesHashtagString() {
        val input = listOf("travel", "photography", "japan", "street photography")
        val first = HashtagMixer.mix(input, 4)
        val second = HashtagMixer.mix(input, 4)
        assertEquals(first.selected, second.selected)
        assertEquals(first.tagString, second.tagString)
        assertTrue(first.tagString.startsWith("#"))
        assertEquals(4, first.selected.size)
    }

    @Test
    fun respectsRequestedCount() {
        val tags = (1..40).map { "niche-tag-$it" }
        val mixed = HashtagMixer.mix(tags, 7)
        assertEquals(7, mixed.selected.size)
        assertEquals(7, mixed.tagString.split(" ").size)
    }

    @Test
    fun knownTagsGoToExpectedBuckets() {
        assertEquals(TagBucket.HIGH_REACH, HashtagMixer.classify("Education"))
        assertEquals(TagBucket.MEDIUM, HashtagMixer.classify("#python"))
        assertEquals(listOf("education"), HashtagMixer.bucketize(listOf("education")).first)
    }
}
