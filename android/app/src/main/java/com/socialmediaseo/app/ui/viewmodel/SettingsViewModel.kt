package com.socialmediaseo.app.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.socialmediaseo.app.data.remote.AppError
import com.socialmediaseo.app.data.remote.MeResponse
import com.socialmediaseo.app.data.repository.AuthRepository
import com.socialmediaseo.app.data.repository.GeneratorRepository
import com.socialmediaseo.app.data.repository.ProductInfo
import com.socialmediaseo.app.data.repository.PurchaseRepository
import com.socialmediaseo.app.data.repository.SettingsRepository
import com.socialmediaseo.app.util.Constants
import com.socialmediaseo.app.util.friendlyMessage
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import timber.log.Timber

class SettingsViewModel(
    private val settings: SettingsRepository,
    private val auth: AuthRepository,
    private val purchase: PurchaseRepository,
    private val generator: GeneratorRepository
) : ViewModel() {

    data class UiState(
        val theme: String = Constants.THEME_SYSTEM,
        val me: MeResponse? = null,
        val products: List<ProductInfo> = emptyList(),
        val isPremium: Boolean = false,
        val defaultPlatform: String = "youtube",
        val defaultLanguage: String = "English",
        val defaultTone: String = "professional",
        val defaultTagCount: Int = 12,
        val isBusy: Boolean = false
    )

    sealed interface Event {
        object SignInRequired : Event
        data class Message(val text: String) : Event
        data class LaunchBilling(val productId: String) : Event
    }

    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()

    private val _events = MutableSharedFlow<Event>(extraBufferCapacity = 8)
    val events: SharedFlow<Event> = _events.asSharedFlow()

    init {
        collect(settings.theme) { theme -> _uiState.update { it.copy(theme = theme) } }
        collect(settings.defaultPlatform) { value -> _uiState.update { it.copy(defaultPlatform = value) } }
        collect(settings.defaultLanguage) { value -> _uiState.update { it.copy(defaultLanguage = value) } }
        collect(settings.defaultTone) { value -> _uiState.update { it.copy(defaultTone = value) } }
        collect(settings.defaultTagCount) { value -> _uiState.update { it.copy(defaultTagCount = value) } }
        collect(auth.me) { me -> _uiState.update { it.copy(me = me) } }
        collect(purchase.products) { products -> _uiState.update { it.copy(products = products) } }
        collect(purchase.isPremium) { premium -> _uiState.update { it.copy(isPremium = premium) } }
        collect(purchase.messages) { message -> _events.tryEmit(Event.Message(message)) }
        loadProducts()
    }

    private fun <T> collect(flow: kotlinx.coroutines.flow.Flow<T>, block: suspend (T) -> Unit) {
        viewModelScope.launch { flow.collect { block(it) } }
    }

    fun setTheme(value: String) {
        viewModelScope.launch { settings.setTheme(value) }
    }

    fun setDefaultPlatform(value: String) {
        viewModelScope.launch { settings.setDefaultPlatform(value) }
    }

    fun setDefaultLanguage(value: String) {
        viewModelScope.launch { settings.setDefaultLanguage(value) }
    }

    fun setDefaultTone(value: String) {
        viewModelScope.launch { settings.setDefaultTone(value) }
    }

    fun setDefaultTagCount(value: Int) {
        viewModelScope.launch { settings.setDefaultTagCount(value) }
    }

    fun loadProducts() {
        viewModelScope.launch {
            try {
                purchase.loadProducts()
            } catch (t: Throwable) {
                Timber.w(t, "Unable to load Play products")
            }
        }
    }

    fun requestPurchase(productId: String) {
        if (!auth.isLoggedIn) {
            _events.tryEmit(Event.SignInRequired)
            return
        }
        _events.tryEmit(Event.LaunchBilling(productId))
    }

    fun restore() {
        if (!auth.isLoggedIn) {
            _events.tryEmit(Event.SignInRequired)
            return
        }
        runBusy {
            purchase.restore()
            _events.emit(Event.Message("Purchase restored. Ads are removed."))
        }
    }

    fun signIn(email: String, password: String) = runBusy {
        auth.signIn(email, password)
        _events.emit(Event.Message("Signed in successfully."))
    }

    fun signUp(name: String, email: String, password: String) = runBusy {
        auth.signUp(name, email, password)
        _events.emit(Event.Message("Account created. Your purchase and settings now sync."))
    }

    fun signInWithGoogle(idToken: String) = runBusy {
        auth.signInWithGoogle(idToken)
        _events.emit(Event.Message("Signed in with Google."))
    }

    fun changePassword(current: String, next: String) = runBusy {
        auth.changePassword(current, next)
        _events.emit(Event.Message("Password updated."))
    }

    fun logout() = runBusy {
        auth.logout()
        _events.emit(Event.Message("Signed out."))
    }

    fun deleteAccount() = runBusy {
        auth.deleteAccount()
        _events.emit(Event.Message("Your account and cloud data were deleted."))
    }

    fun clearHistory() = runBusy {
        generator.clearHistory()
        _events.emit(Event.Message("History cleared."))
    }

    fun clearCache() = runBusy {
        settings.clearCache()
        _events.emit(Event.Message("Local cache cleared."))
    }

    private fun runBusy(block: suspend () -> Unit) {
        viewModelScope.launch {
            _uiState.update { it.copy(isBusy = true) }
            try {
                block()
            } catch (t: Throwable) {
                if (t is AppError && t.code == "PAYMENT_REQUIRED") {
                    _events.emit(Event.SignInRequired)
                } else {
                    _events.emit(Event.Message(t.friendlyMessage()))
                }
            } finally {
                _uiState.update { it.copy(isBusy = false) }
            }
        }
    }
}
