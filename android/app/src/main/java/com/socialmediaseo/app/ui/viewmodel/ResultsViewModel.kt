package com.socialmediaseo.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.socialmediaseo.app.data.remote.CharCount
import com.socialmediaseo.app.data.remote.GenerationResult
import com.socialmediaseo.app.data.remote.OutputKeywords
import com.socialmediaseo.app.data.repository.GeneratorRepository
import com.socialmediaseo.app.util.friendlyMessage
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class ResultsViewModel(
    private val resultId: String,
    private val generator: GeneratorRepository
) : ViewModel() {

    data class KeywordEdits(
        val primary: List<String> = emptyList(),
        val secondary: List<String> = emptyList(),
        val longTail: List<String> = emptyList()
    )

    data class UiState(
        val result: GenerationResult? = null,
        val titles: List<String> = emptyList(),
        val tagString: String = "",
        val keywords: KeywordEdits = KeywordEdits(),
        val description: String = "",
        val hook: String = "",
        val cta: String = "",
        val isFavorite: Boolean = false,
        val notice: String? = null
    )

    sealed interface Event {
        data class Navigate(val resultId: String) : Event
        data class Message(val text: String) : Event
    }

    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()

    private val _events = MutableSharedFlow<Event>(extraBufferCapacity = 4)
    val events: SharedFlow<Event> = _events.asSharedFlow()

    init {
        viewModelScope.launch {
            val stored = generator.get(resultId)
            if (stored == null) {
                _uiState.update { it.copy(notice = "This result is no longer in your history.") }
            } else {
                applyResult(stored)
            }
        }
    }

    private fun applyResult(result: GenerationResult) {
        _uiState.update { state ->
            state.copy(
                result = result,
                titles = result.output.titles.toList(),
                tagString = result.meta.tagString,
                keywords = KeywordEdits(
                    primary = result.output.keywords.primary.toList(),
                    secondary = result.output.keywords.secondary.toList(),
                    longTail = result.output.keywords.longTail.toList()
                ),
                description = result.output.description,
                hook = result.output.hook,
                cta = result.output.cta,
                isFavorite = result.id == state.result?.id && state.isFavorite
            )
        }
    }

    fun updateTitle(index: Int, value: String) = _uiState.update { state ->
        state.copy(titles = state.titles.toMutableList().also { if (index in it.indices) it[index] = value })
    }

    fun updateTagString(value: String) = _uiState.update { it.copy(tagString = value) }
    fun updateDescription(value: String) = _uiState.update { it.copy(description = value) }
    fun updateHook(value: String) = _uiState.update { it.copy(hook = value) }
    fun updateCta(value: String) = _uiState.update { it.copy(cta = value) }

    fun updateKeyword(group: String, index: Int, value: String) = _uiState.update { state ->
        val keywords = state.keywords
        val updated = when (group) {
            "primary" -> keywords.copy(primary = keywords.primary.replaceAt(index, value))
            "secondary" -> keywords.copy(secondary = keywords.secondary.replaceAt(index, value))
            "longTail" -> keywords.copy(longTail = keywords.longTail.replaceAt(index, value))
            else -> keywords
        }
        state.copy(keywords = updated)
    }

    private fun List<String>.replaceAt(index: Int, value: String): List<String> =
        toMutableList().also { if (index in it.indices) it[index] = value }

    fun toggleFavorite() {
        viewModelScope.launch {
            val next = !_uiState.value.isFavorite
            generator.setFavorite(resultId, next)
            _uiState.update { it.copy(isFavorite = next) }
        }
    }

    /** Persists user edits back into the exact GenerationResult JSON in Room. */
    fun saveEdits() {
        viewModelScope.launch {
            val state = _uiState.value
            val original = state.result ?: return@launch
            val commaStyle = original.meta.tagStyle.equals("comma", ignoreCase = true)
            val tags = if (commaStyle) {
                state.tagString.split(',').map { it.trim() }.filter { it.isNotEmpty() }
            } else emptyList()
            val hashtags = if (commaStyle) emptyList() else {
                state.tagString.split(Regex("[\\s,]+"))
                    .map { it.trim().trimStart('#') }
                    .filter { it.isNotEmpty() }
            }
            val updated = original.copy(
                output = original.output.copy(
                    titles = state.titles,
                    tags = tags,
                    hashtags = hashtags,
                    keywords = OutputKeywords(
                        primary = state.keywords.primary,
                        secondary = state.keywords.secondary,
                        longTail = state.keywords.longTail
                    ),
                    description = state.description,
                    hook = state.hook,
                    cta = state.cta
                ),
                meta = original.meta.copy(
                    tagString = state.tagString,
                    charCount = CharCount(
                        title = state.titles.maxOfOrNull { it.length } ?: 0,
                        description = state.description.length,
                        tags = state.tagString.length
                    )
                )
            )
            generator.save(updated)
            _events.emit(Event.Message("Changes saved to history."))
        }
    }

    fun regenerate() {
        viewModelScope.launch {
            try {
                val input = _uiState.value.result?.input ?: return@launch
                val nextVariation = (input.variation + 1) % 6
                val result = generator.generate(input.copy(variation = nextVariation))
                _events.emit(Event.Navigate(result.id))
            } catch (t: Throwable) {
                _events.emit(Event.Message(t.friendlyMessage()))
            }
        }
    }

    fun copyAllText(): String {
        val state = _uiState.value
        return buildString {
            appendLine("TITLES")
            state.titles.forEachIndexed { index, title -> appendLine("${index + 1}. $title") }
            appendLine()
            appendLine("TAGS / HASHTAGS")
            appendLine(state.tagString)
            appendLine()
            appendLine("KEYWORDS")
            appendLine("Primary: ${state.keywords.primary.joinToString(", ")}")
            appendLine("Secondary: ${state.keywords.secondary.joinToString(", ")}")
            appendLine("Long-tail: ${state.keywords.longTail.joinToString(", ")}")
            appendLine()
            appendLine("DESCRIPTION")
            appendLine(state.description)
            if (state.hook.isNotBlank()) {
                appendLine()
                appendLine("HOOK")
                appendLine(state.hook)
            }
            if (state.cta.isNotBlank()) {
                appendLine()
                appendLine("CTA")
                appendLine(state.cta)
            }
        }
    }

    fun copyAllKeywords(): String {
        val keywords = _uiState.value.keywords
        return buildString {
            appendLine("Primary: ${keywords.primary.joinToString(", ")}")
            appendLine("Secondary: ${keywords.secondary.joinToString(", ")}")
            append("Long-tail: ${keywords.longTail.joinToString(", ")}")
        }
    }

    fun shareText(): String = copyAllText()
}
