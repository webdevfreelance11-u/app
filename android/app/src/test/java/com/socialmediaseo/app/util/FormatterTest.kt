package com.socialmediaseo.app.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class FormatterTest {

    @Test
    fun commaStyleUsesServerTagStringShape() {
        val result = Formatter.formatTagString(
            "comma",
            listOf("learn python", "python basics"),
            listOf("#Education")
        )
        assertEquals("learn python, python basics, Education", result)
    }

    @Test
    fun hashAndInlineStylesUseHashtagString() {
        assertEquals(
            "#Python #LearnPython",
            Formatter.formatTagString("hash", listOf("Python", "LearnPython"), emptyList())
        )
        assertEquals(
            "#Python",
            Formatter.formatTagString("inline", emptyList(), listOf("#python", "python"))
        )
    }

    @Test
    fun formatterRemovesBannedTags() {
        val result = Formatter.formatTagString("hash", listOf("Python", "#fyp", "viral"), emptyList())
        assertEquals("#Python", result)
        assertFalse(result.contains("fyp", ignoreCase = true))
    }

    @Test
    fun timestampIsReadable() {
        assertEquals("2026-01-01 12:00", Formatter.formatTimestamp("2026-01-01T12:00:00.000Z"))
    }
}
