package com.socialmediaseo.app

import android.app.Application
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInClient
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.firebase.auth.FirebaseAuth
import com.socialmediaseo.app.data.local.AppDatabase
import com.socialmediaseo.app.data.local.SettingsDataStore
import com.socialmediaseo.app.data.remote.ApiClient
import com.socialmediaseo.app.data.remote.ApiService
import com.socialmediaseo.app.data.remote.DataStoreDeviceIdProvider
import com.socialmediaseo.app.data.remote.DeviceIdProvider
import com.socialmediaseo.app.data.remote.FirebaseTokenProvider
import com.socialmediaseo.app.data.remote.TokenProvider
import com.socialmediaseo.app.data.repository.AdRepository
import com.socialmediaseo.app.data.repository.AuthRepository
import com.socialmediaseo.app.data.repository.GeneratorRepository
import com.socialmediaseo.app.data.repository.PurchaseRepository
import com.socialmediaseo.app.data.repository.SettingsRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Manual DI container. To swap in Hilt/Koin later, keep these interfaces, replace [init] with a
 * module that provides the same types, and change the factories in AppNavHost to use the new
 * graph. Unit tests can overwrite any field with a fake before creating a ViewModel.
 */
object ServiceLocator {
    val applicationScope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    lateinit var settingsDataStore: SettingsDataStore
    lateinit var database: AppDatabase
    lateinit var tokenProvider: TokenProvider
    lateinit var deviceIdProvider: DeviceIdProvider
    lateinit var api: ApiService
    lateinit var googleSignInClient: GoogleSignInClient
    lateinit var settingsRepository: SettingsRepository
    lateinit var generatorRepository: GeneratorRepository
    lateinit var authRepository: AuthRepository
    lateinit var purchaseRepository: PurchaseRepository
    lateinit var adRepository: AdRepository

    fun init(app: Application) {
        settingsDataStore = SettingsDataStore(app)
        database = AppDatabase.build(app)

        val auth = FirebaseAuth.getInstance()
        tokenProvider = FirebaseTokenProvider(auth)
        deviceIdProvider = DataStoreDeviceIdProvider(settingsDataStore)
        api = ApiClient.create(BuildConfig.API_BASE_URL, tokenProvider, deviceIdProvider)

        val googleOptions = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(app.getString(R.string.default_web_client_id))
            .requestEmail()
            .build()
        googleSignInClient = GoogleSignIn.getClient(app, googleOptions)

        settingsRepository = SettingsRepository(settingsDataStore, api)
        generatorRepository = GeneratorRepository(api, database.generationDao(), settingsDataStore)
        authRepository = AuthRepository(auth, googleSignInClient, api, settingsDataStore, tokenProvider, applicationScope)
        purchaseRepository = PurchaseRepository(app, api, authRepository, settingsDataStore, applicationScope)
        adRepository = AdRepository(settingsRepository, purchaseRepository, settingsDataStore, applicationScope)

        applicationScope.launch { settingsRepository.loadConfig() }
    }

    fun <VM : ViewModel> factory(create: () -> VM): ViewModelProvider.Factory =
        object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T = create() as T
        }
}
