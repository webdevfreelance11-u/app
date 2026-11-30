package com.socialmediaseo.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.socialmediaseo.app.data.repository.GeneratorRepository
import com.socialmediaseo.app.util.HashtagMixer
import com.socialmediaseo.app.util.MixedTags
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class MixerViewModel(private val generator: GeneratorRepository) : ViewModel() {

    data class UiState(
        val input: String = "",
        val includeSaved: Boolean = true,
        val count: Int = 12,
        val mixed: MixedTags = MixedTags(emptyList(), emptyList(), emptyList(), emptyList(), ""),
        val savedCount: Int = 0
    )

    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()

    private var savedTags: List<String> = emptyList()

    init {
        viewModelScope.launch {
            generator.recent.collect { results ->
                savedTags = results.flatMap { result ->
                    result.output.tags + result.output.hashtags + listOfNotNull(result.meta.tagString)
                }
                recompute()
            }
        }
    }

    fun setInput(value: String) {
        _uiState.update { it.copy(input = value) }
        recompute()
    }

    fun setIncludeSaved(value: Boolean) {
        _uiState.update { it.copy(includeSaved = value) }
        recompute()
    }

    fun setCount(value: Int) {
        _uiState.update { it.copy(count = value.coerceIn(1, 30)) }
        recompute()
    }

    private fun recompute() {
        val state = _uiState.value
        val source = (if (state.includeSaved) savedTags else emptyList()) + state.input
        val mixed = HashtagMixer.mix(source, state.count)
        _uiState.update { it.copy(mixed = mixed, savedCount = savedTags.size) }
    }
}
