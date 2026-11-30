package com.socialmediaseo.app.data.repository

import com.socialmediaseo.app.data.local.SettingsDataStore
import com.socialmediaseo.app.data.remote.ApiService
import com.socialmediaseo.app.data.remote.ConfigResponse
import com.socialmediaseo.app.util.Constants
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import timber.log.Timber

class SettingsRepository(
    private val store: SettingsDataStore,
    private val api: ApiService
) {
    private val _config = MutableStateFlow(Constants.DEFAULT_CONFIG)
    val config: StateFlow<ConfigResponse> = _config.asStateFlow()

    val announcement = config.map { it.announcement }
    val theme: Flow<String> = store.theme
    val defaultPlatform: Flow<String> = store.defaultPlatform
    val defaultLanguage: Flow<String> = store.defaultLanguage
    val defaultTone: Flow<String> = store.defaultTone
    val defaultTagCount: Flow<Int> = store.defaultTagCount

    /** Startup config fetch; keeps the cached seed when offline. */
    suspend fun loadConfig() {
        try {
            _config.value = api.config()
        } catch (t: Throwable) {
            Timber.w(t, "Using cached config because /v1/config failed")
        }
    }

    suspend fun setTheme(value: String) = store.setTheme(value)
    suspend fun setDefaultPlatform(value: String) = store.setDefaultPlatform(value)
    suspend fun setDefaultLanguage(value: String) = store.setDefaultLanguage(value)
    suspend fun setDefaultTone(value: String) = store.setDefaultTone(value)
    suspend fun setDefaultTagCount(value: Int) = store.setDefaultTagCount(value)
    suspend fun clearCache() = store.clearAll()
}
