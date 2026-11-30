package com.socialmediaseo.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.socialmediaseo.app.data.remote.Announcement
import com.socialmediaseo.app.data.remote.ConfigResponse
import com.socialmediaseo.app.data.remote.GenerationRequest
import com.socialmediaseo.app.data.repository.AdRepository
import com.socialmediaseo.app.data.repository.GeneratorRepository
import com.socialmediaseo.app.data.repository.SettingsRepository
import com.socialmediaseo.app.util.Constants
import com.socialmediaseo.app.util.GeneratorValidator
import com.socialmediaseo.app.util.friendlyMessage
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class GeneratorViewModel(
    private val settings: SettingsRepository,
    private val generator: GeneratorRepository,
    private val ads: AdRepository
) : ViewModel() {

    data class UiState(
        val config: ConfigResponse = Constants.DEFAULT_CONFIG,
        val request: GenerationRequest = GenerationRequest(),
        val isLoading: Boolean = false,
        val error: String? = null,
        val remainingToday: Int? = null,
        val bannerAdUnitId: String? = null,
        val announcement: Announcement? = null
    )

    sealed interface Event {
        data class Navigate(val resultId: String) : Event
        object ShowInterstitial : Event
        data class Message(val text: String) : Event
    }

    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()

    private val _events = MutableSharedFlow<Event>(extraBufferCapacity = 4)
    val events: SharedFlow<Event> = _events.asSharedFlow()

    init {
        viewModelScope.launch {
            settings.config.collect { config -> applyConfig(config) }
        }
        viewModelScope.launch {
            ads.bannerAdUnitId.collect { unitId -> _uiState.update { it.copy(bannerAdUnitId = unitId) } }
        }
        viewModelScope.launch {
            // Defaults are applied once, before the user edits the form.
            val platform = settings.defaultPlatform.first()
            val language = settings.defaultLanguage.first()
            val tone = settings.defaultTone.first()
            _uiState.update { state ->
                state.copy(
                    request = state.request.copy(
                        platform = platform.ifBlank { state.request.platform },
                        language = language.ifBlank { state.request.language },
                        tone = tone.ifBlank { state.request.tone }
                    )
                )
            }
        }
    }

    private fun applyConfig(config: ConfigResponse) {
        _uiState.update { state ->
            val platform = config.platforms.firstOrNull { it.id == state.request.platform }?.id
                ?: config.platforms.firstOrNull()?.id
                ?: state.request.platform
            val contentType = config.contentTypes.firstOrNull { it == state.request.contentType }
                ?: config.contentTypes.firstOrNull()
                ?: state.request.contentType
            val language = config.languages.firstOrNull { it == state.request.language }
                ?: config.languages.firstOrNull()
                ?: state.request.language
            val tone = config.tones.firstOrNull { it == state.request.tone }
                ?: config.tones.firstOrNull()
                ?: state.request.tone
            val length = config.lengths.firstOrNull { it == state.request.length }
                ?: config.lengths.firstOrNull()
                ?: state.request.length
            state.copy(
                config = config,
                announcement = config.announcement,
                request = state.request.copy(
                    platform = platform,
                    contentType = contentType,
                    language = language,
                    tone = tone,
                    length = length
                )
            )
        }
    }

    private fun updateRequest(block: (GenerationRequest) -> GenerationRequest) {
        _uiState.update { it.copy(request = block(it.request), error = null) }
    }

    fun setPlatform(value: String) = updateRequest { it.copy(platform = value) }
    fun setContentType(value: String) = updateRequest { it.copy(contentType = value) }
    fun setTopic(value: String) = updateRequest { it.copy(topic = value) }
    fun setDescription(value: String) = updateRequest { it.copy(description = value) }
    fun setAudience(value: String) = updateRequest { it.copy(audience = value) }
    fun setNiche(value: String) = updateRequest { it.copy(niche = value) }
    fun setLanguage(value: String) = updateRequest { it.copy(language = value) }
    fun setTone(value: String) = updateRequest { it.copy(tone = value) }
    fun setKeyword(value: String) = updateRequest { it.copy(keyword = value) }
    fun setLength(value: String) = updateRequest { it.copy(length = value) }

    fun refreshConfig() {
        viewModelScope.launch { settings.loadConfig() }
    }

    fun clearError() = _uiState.update { it.copy(error = null) }

    fun generate() {
        val snapshot = _uiState.value
        GeneratorValidator.validate(snapshot.request)?.let { message ->
            _uiState.update { it.copy(error = message) }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, error = null) }
            try {
                val request = snapshot.request.copy(
                    description = snapshot.request.description?.takeIf { it.isNotBlank() },
                    audience = snapshot.request.audience?.takeIf { it.isNotBlank() },
                    niche = snapshot.request.niche?.takeIf { it.isNotBlank() },
                    keyword = snapshot.request.keyword?.takeIf { it.isNotBlank() }
                )
                val result = generator.generate(request)
                _uiState.update { it.copy(isLoading = false, remainingToday = result.remainingToday) }
                // Interstitials are only triggered here, after a completed generation.
                _events.emit(Event.ShowInterstitial)
                _events.emit(Event.Navigate(result.id))
            } catch (t: Throwable) {
                _uiState.update { it.copy(isLoading = false, error = t.friendlyMessage()) }
            }
        }
    }
}
