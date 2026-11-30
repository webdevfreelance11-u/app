package com.socialmediaseo.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.socialmediaseo.app.data.repository.GeneratorRepository
import com.socialmediaseo.app.data.repository.SavedGeneration
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class FavoritesViewModel(private val generator: GeneratorRepository) : ViewModel() {

    data class UiState(val items: List<SavedGeneration> = emptyList())

    sealed interface Event {
        data class Navigate(val resultId: String) : Event
    }

    val uiState: StateFlow<UiState> = generator.favoritesSaved
        .map { UiState(it) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), UiState())

    private val _events = MutableSharedFlow<Event>(extraBufferCapacity = 4)
    val events: SharedFlow<Event> = _events.asSharedFlow()

    fun open(id: String) = _events.tryEmit(Event.Navigate(id))

    fun unfavorite(id: String) {
        viewModelScope.launch { generator.setFavorite(id, false) }
    }
}
