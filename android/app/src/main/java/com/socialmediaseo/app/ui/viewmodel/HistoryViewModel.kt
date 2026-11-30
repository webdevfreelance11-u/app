package com.socialmediaseo.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.socialmediaseo.app.data.repository.GeneratorRepository
import com.socialmediaseo.app.data.repository.SavedGeneration
import com.socialmediaseo.app.util.friendlyMessage
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class HistoryViewModel(private val generator: GeneratorRepository) : ViewModel() {

    data class UiState(val items: List<SavedGeneration> = emptyList())

    sealed interface Event {
        data class Navigate(val resultId: String) : Event
        data class Message(val text: String) : Event
    }

    val uiState: StateFlow<UiState> = generator.recentSaved
        .map { UiState(it) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), UiState())

    private val _events = MutableSharedFlow<Event>(extraBufferCapacity = 4)
    val events: SharedFlow<Event> = _events.asSharedFlow()

    fun open(id: String) = _events.tryEmit(Event.Navigate(id))

    fun toggleFavorite(item: SavedGeneration) {
        viewModelScope.launch { generator.setFavorite(item.result.id, !item.favorite) }
    }

    fun delete(id: String) {
        viewModelScope.launch {
            try {
                generator.delete(id)
                _events.emit(Event.Message("Removed from history."))
            } catch (t: Throwable) {
                _events.emit(Event.Message(t.friendlyMessage()))
            }
        }
    }

    fun clearHistory() {
        viewModelScope.launch {
            try {
                generator.clearHistory()
                _events.emit(Event.Message("History cleared."))
            } catch (t: Throwable) {
                _events.emit(Event.Message(t.friendlyMessage()))
            }
        }
    }
}
