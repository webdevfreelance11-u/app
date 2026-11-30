package com.socialmediaseo.app.ui.viewmodel

import com.socialmediaseo.app.data.remote.GenerationRequest
import com.socialmediaseo.app.util.GeneratorValidator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class GeneratorValidationTest {

    private val valid = GenerationRequest(
        platform = "youtube",
        contentType = "video",
        topic = "Beginner Python course",
        language = "English",
        tone = "professional",
        length = "medium"
    )

    @Test
    fun emptyTopicIsRejectedWithFriendlyMessage() {
        val error = GeneratorValidator.validate(valid.copy(topic = "   "))
        assertTrue(error!!.contains("Topic", ignoreCase = true))
    }

    @Test
    fun missingRequiredDropdownValuesAreRejected() {
        assertTrue(GeneratorValidator.validate(valid.copy(platform = ""))!!.contains("platform"))
        assertTrue(GeneratorValidator.validate(valid.copy(language = ""))!!.contains("language"))
        assertTrue(GeneratorValidator.validate(valid.copy(tone = ""))!!.contains("tone"))
        assertTrue(GeneratorValidator.validate(valid.copy(length = ""))!!.contains("length"))
    }

    @Test
    fun tooLongTopicIsRejected() {
        val error = GeneratorValidator.validate(valid.copy(topic = "x".repeat(201)))
        assertEquals(true, error?.contains("too long", ignoreCase = true))
    }

    @Test
    fun validRequestPasses() {
        assertNull(GeneratorValidator.validate(valid))
    }
}
