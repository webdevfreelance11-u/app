package com.socialmediaseo.app.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.socialmediaseo.app.util.Constants
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import java.util.UUID

private val Context.settingsPreferences: DataStore<Preferences> by preferencesDataStore(name = "settings")

/** Keys match the local storage contract in docs/CONTRACT.md exactly. */
class SettingsDataStore(private val context: Context) {
    private val dataStore = context.settingsPreferences

    private val keyTheme = stringPreferencesKey("theme")
    private val keyDefaultPlatform = stringPreferencesKey("default_platform")
    private val keyDefaultLanguage = stringPreferencesKey("default_language")
    private val keyDefaultTone = stringPreferencesKey("default_tone")
    private val keyDefaultTagCount = intPreferencesKey("default_tag_count")
    private val keyDeviceId = stringPreferencesKey("device_id")
    private val keyGenerationCount = intPreferencesKey("generation_count")
    private val keyPremium = booleanPreferencesKey("premium_cached")

    val theme: Flow<String> = dataStore.data.map { it[keyTheme] ?: Constants.THEME_SYSTEM }
    val defaultPlatform: Flow<String> = dataStore.data.map { it[keyDefaultPlatform] ?: "youtube" }
    val defaultLanguage: Flow<String> = dataStore.data.map { it[keyDefaultLanguage] ?: "English" }
    val defaultTone: Flow<String> = dataStore.data.map { it[keyDefaultTone] ?: "professional" }
    val defaultTagCount: Flow<Int> = dataStore.data.map { it[keyDefaultTagCount] ?: 12 }
    val generationCount: Flow<Int> = dataStore.data.map { it[keyGenerationCount] ?: 0 }
    val premiumCached: Flow<Boolean> = dataStore.data.map { it[keyPremium] == true }

    suspend fun getDeviceId(): String {
        var resolved: String? = null
        dataStore.edit { prefs ->
            resolved = prefs[keyDeviceId] ?: UUID.randomUUID().toString().also { prefs[keyDeviceId] = it }
        }
        return resolved ?: error("Unable to read device id")
    }

    suspend fun generationCountOnce(): Int = generationCount.first()

    suspend fun incrementGenerationCount() {
        dataStore.edit { prefs -> prefs[keyGenerationCount] = (prefs[keyGenerationCount] ?: 0) + 1 }
    }

    suspend fun setTheme(value: String) {
        dataStore.edit { it[keyTheme] = value }
    }

    suspend fun setDefaultPlatform(value: String) {
        dataStore.edit { it[keyDefaultPlatform] = value }
    }

    suspend fun setDefaultLanguage(value: String) {
        dataStore.edit { it[keyDefaultLanguage] = value }
    }

    suspend fun setDefaultTone(value: String) {
        dataStore.edit { it[keyDefaultTone] = value }
    }

    suspend fun setDefaultTagCount(value: Int) {
        dataStore.edit { it[keyDefaultTagCount] = value.coerceIn(1, 30) }
    }

    suspend fun setPremium(value: Boolean) {
        dataStore.edit { it[keyPremium] = value }
    }

    /** Clears cached preferences but keeps a stable device id (rate-limit identity). */
    suspend fun clearAll() {
        dataStore.edit { prefs ->
            val id = prefs[keyDeviceId]
            prefs.clear()
            prefs[keyDeviceId] = id ?: UUID.randomUUID().toString()
        }
    }
}
