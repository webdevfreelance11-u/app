package com.socialmediaseo.app.data.repository

import com.socialmediaseo.app.data.local.GenerationDao
import com.socialmediaseo.app.data.local.SettingsDataStore
import com.socialmediaseo.app.data.local.toEntity
import com.socialmediaseo.app.data.local.toResult
import com.socialmediaseo.app.data.remote.ApiService
import com.socialmediaseo.app.data.remote.GenerationRequest
import com.socialmediaseo.app.data.remote.GenerationResult
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

data class SavedGeneration(val result: GenerationResult, val favorite: Boolean)

class GeneratorRepository(
    private val api: ApiService,
    private val dao: GenerationDao,
    private val store: SettingsDataStore
) {
    val recent: Flow<List<GenerationResult>> = dao.observeAll().map { rows -> rows.map { it.toResult() } }
    val favorites: Flow<List<GenerationResult>> = dao.observeFavorites().map { rows -> rows.map { it.toResult() } }

    /** Same results plus the Room favorite flag (the contract JSON has no such field). */
    val recentSaved: Flow<List<SavedGeneration>> = dao.observeAll()
        .map { rows -> rows.map { SavedGeneration(it.toResult(), it.favorite) } }

    val favoritesSaved: Flow<List<SavedGeneration>> = dao.observeFavorites()
        .map { rows -> rows.map { SavedGeneration(it.toResult(), it.favorite) } }

    suspend fun generate(request: GenerationRequest): GenerationResult {
        val result = api.generate(request)
        save(result)
        store.incrementGenerationCount()
        return result
    }

    suspend fun get(id: String): GenerationResult? = dao.get(id)?.toResult()

    /** Persists the exact GenerationResult JSON; preserves an existing favorite flag. */
    suspend fun save(result: GenerationResult) {
        val favorite = dao.get(result.id)?.favorite ?: false
        dao.upsert(result.toEntity(favorite))
    }

    suspend fun setFavorite(id: String, favorite: Boolean) = dao.setFavorite(id, favorite)

    suspend fun delete(id: String) = dao.delete(id)

    suspend fun clearHistory() = dao.clear()
}
