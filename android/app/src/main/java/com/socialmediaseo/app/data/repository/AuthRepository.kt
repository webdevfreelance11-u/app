package com.socialmediaseo.app.data.repository

import com.google.android.gms.auth.api.signin.GoogleSignInClient
import com.google.firebase.auth.EmailAuthProvider
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.socialmediaseo.app.data.local.SettingsDataStore
import com.socialmediaseo.app.data.remote.ApiService
import com.socialmediaseo.app.data.remote.AppError
import com.socialmediaseo.app.data.remote.MeResponse
import com.socialmediaseo.app.data.remote.SessionRequest
import com.socialmediaseo.app.data.remote.TokenProvider
import com.socialmediaseo.app.data.remote.UserDto
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import timber.log.Timber

class AuthRepository(
    private val auth: FirebaseAuth,
    private val google: GoogleSignInClient,
    private val api: ApiService,
    private val store: SettingsDataStore,
    private val tokenProvider: TokenProvider,
    private val scope: CoroutineScope
) {
    private val _me = MutableStateFlow<MeResponse?>(null)
    val me: StateFlow<MeResponse?> = _me.asStateFlow()
    val currentUser: UserDto? get() = _me.value?.user
    val isLoggedIn: Boolean get() = auth.currentUser != null
    val isPremium: Boolean get() = _me.value?.entitlement?.active == true

    init {
        auth.addAuthStateListener { scope.launch { refresh() } }
    }

    fun googleSignInIntent() = google.signInIntent

    suspend fun signIn(email: String, password: String): MeResponse {
        auth.signInWithEmailAndPassword(email.trim(), password).await()
        return syncSession()
    }

    suspend fun signUp(name: String, email: String, password: String): MeResponse {
        val created = auth.createUserWithEmailAndPassword(email.trim(), password).await()
        val hint = name.trim().ifBlank { email.substringBefore('@') }
        created.user?.updateProfile(
            com.google.firebase.auth.UserProfileChangeRequest.Builder().setDisplayName(hint).build()
        )?.await()
        return syncSession()
    }

    suspend fun signInWithGoogle(idToken: String): MeResponse {
        val credential = GoogleAuthProvider.getCredential(idToken, null)
        auth.signInWithCredential(credential).await()
        return syncSession()
    }

    /** Upserts the Firebase user on the server and refreshes entitlement + limits. */
    suspend fun syncSession(): MeResponse {
        if (auth.currentUser == null) throw AppError("UNAUTHORIZED", "Please sign in to continue.")
        val user = auth.currentUser!!
        val response = api.session(
            SessionRequest(displayName = user.displayName, photoURL = user.photoUrl?.toString())
        )
        _me.value = response
        store.setPremium(response.entitlement.active)
        return response
    }

    suspend fun refresh() {
        if (auth.currentUser == null) {
            _me.value = null
            store.setPremium(false)
            return
        }
        try {
            val response = api.me()
            _me.value = response
            store.setPremium(response.entitlement.active)
        } catch (t: Throwable) {
            Timber.w(t, "Could not refresh /v1/me; using cached profile")
        }
    }

    suspend fun changePassword(currentPassword: String, newPassword: String) {
        val user = auth.currentUser ?: throw AppError("UNAUTHORIZED", "Please sign in first.")
        if (currentPassword.isNotBlank() && user.providerData.any { it.providerId == EmailAuthProvider.PROVIDER_ID }) {
            user.reauthenticate(EmailAuthProvider.getCredential(user.email.orEmpty(), currentPassword)).await()
        }
        user.updatePassword(newPassword).await()
    }

    suspend fun logout() {
        google.signOut().await()
        auth.signOut()
        _me.value = null
        store.setPremium(false)
    }

    suspend fun deleteAccount() {
        if (tokenProvider.userId() == null) throw AppError("UNAUTHORIZED", "Please sign in first.")
        api.deleteMe()
        auth.currentUser?.delete()?.await()
        google.signOut().await()
        _me.value = null
        store.setPremium(false)
    }
}
