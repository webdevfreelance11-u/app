package com.socialmediaseo.app.data.remote

import com.google.firebase.auth.FirebaseAuth
import com.socialmediaseo.app.data.local.SettingsDataStore
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.tasks.await

/** Abstraction so tests can inject a fake token without Firebase. */
interface TokenProvider {
    suspend fun getIdToken(): String?
    fun userId(): String?
}

class FirebaseTokenProvider(private val auth: FirebaseAuth) : TokenProvider {
    override suspend fun getIdToken(): String? = auth.currentUser?.getIdToken(false)?.await()?.token
    override fun userId(): String? = auth.currentUser?.uid
}

/** Stable guest identity required by the contract's X-Device-Id header. */
interface DeviceIdProvider {
    fun get(): String
}

class DataStoreDeviceIdProvider(private val dataStore: SettingsDataStore) : DeviceIdProvider {
    override fun get(): String = runBlocking { dataStore.getDeviceId() }
}
