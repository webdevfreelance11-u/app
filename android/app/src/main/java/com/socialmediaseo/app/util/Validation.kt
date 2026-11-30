package com.socialmediaseo.app.util

import com.socialmediaseo.app.data.remote.GenerationRequest

/** Form validation used by GeneratorViewModel; kept pure so it is unit-testable. */
object GeneratorValidator {
    private const val MAX_TOPIC = 200
    private const val MAX_OPTIONAL = 500

    /** Returns null when valid, otherwise a message safe to show directly in the UI. */
    fun validate(request: GenerationRequest): String? = when {
        request.topic.isBlank() -> "Topic is required. Add a short title or topic first."
        request.topic.length > MAX_TOPIC -> "Topic is too long (maximum $MAX_TOPIC characters)."
        request.platform.isBlank() -> "Choose a platform before generating."
        request.language.isBlank() -> "Choose the output language."
        request.tone.isBlank() -> "Choose a tone."
        request.length.isBlank() -> "Choose a description length."
        request.contentType.isBlank() -> "Choose a content type."
        (request.description?.length ?: 0) > MAX_OPTIONAL -> "Description is too long (maximum $MAX_OPTIONAL characters)."
        (request.audience?.length ?: 0) > MAX_OPTIONAL -> "Audience is too long (maximum $MAX_OPTIONAL characters)."
        (request.keyword?.length ?: 0) > MAX_OPTIONAL -> "Keyword is too long (maximum $MAX_OPTIONAL characters)."
        request.variation !in 0..5 -> "Invalid variation. Please try again."
        else -> null
    }
}
