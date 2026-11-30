package com.socialmediaseo.app.data.remote

import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import com.socialmediaseo.app.BuildConfig
import com.socialmediaseo.app.util.appJson
import kotlinx.coroutines.runBlocking
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Response
import okhttp3.logging.HttpLoggingInterceptor
import kotlinx.serialization.decodeFromString
import retrofit2.Response as RetrofitResponse
import retrofit2.Retrofit
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
import java.util.concurrent.TimeUnit

/** Parsed contract error envelope, safe to render in the UI. */
class AppError(
    val code: String,
    val apiMessage: String,
    val retryable: Boolean = true
) : Exception(apiMessage) {
    val friendlyMessage: String
        get() = when (code) {
            "VALIDATION_ERROR" -> "Please check your form and try again."
            "RATE_LIMITED" -> "You've reached today's generation limit. Come back tomorrow or remove ads for more."
            "UNAUTHORIZED" -> "Please sign in to continue."
            "FORBIDDEN" -> "You don't have access to this action."
            "NOT_FOUND" -> "We couldn't find that item."
            "PAYMENT_REQUIRED" -> apiMessage
            "NETWORK_ERROR" -> "No internet connection. Check your connection and try again."
            "SERVER_ERROR" -> "The server is having trouble. Please try again shortly."
            else -> apiMessage.ifBlank { "Something went wrong. Please try again." }
        }
}

class ApiException(val error: AppError) : Exception(error.apiMessage)

interface ApiService {
    @GET("healthz")
    suspend fun healthz(): HealthResponse

    @GET("config")
    suspend fun config(): ConfigResponse

    @GET("platforms")
    suspend fun platforms(): List<PlatformRule>

    @GET("announcements")
    suspend fun announcements(): AnnouncementsResponse

    @POST("generate")
    suspend fun generate(@Body body: GenerationRequest): GenerationResult

    @POST("auth/session")
    suspend fun session(@Body body: SessionRequest): MeResponse

    @GET("me")
    suspend fun me(): MeResponse

    @DELETE("me")
    suspend fun deleteMe(): RetrofitResponse<Unit>

    @GET("history")
    suspend fun history(@Query("cursor") cursor: String? = null, @Query("limit") limit: Int = 20): HistoryResponse

    @DELETE("history/{id}")
    suspend fun deleteHistory(@Path("id") id: String): RetrofitResponse<Unit>

    @POST("billing/verify")
    suspend fun verifyBilling(@Body body: BillingRequest): BillingResponse

    @POST("billing/restore")
    suspend fun restoreBilling(@Body body: BillingRequest): BillingResponse
}

private class AuthInterceptor(
    private val tokenProvider: TokenProvider,
    private val deviceIdProvider: DeviceIdProvider
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val builder = chain.request().newBuilder()
            .header("X-Device-Id", deviceIdProvider.get())
        val token = runBlocking { tokenProvider.getIdToken() }
        if (!token.isNullOrBlank()) builder.header("Authorization", "Bearer $token")
        return chain.proceed(builder.build())
    }
}

private class ErrorEnvelopeInterceptor : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val response = chain.proceed(chain.request())
        if (response.isSuccessful) return response

        val code = response.code
        val raw = runCatching { response.peekBody(1_048_576).string() }.getOrDefault("")
        val parsed = runCatching { appJson.decodeFromString<ErrorEnvelope>(raw).error }
            .getOrNull()
        val appError = AppError(
            code = parsed?.code?.ifBlank { statusFallback(code) } ?: statusFallback(code),
            apiMessage = parsed?.message?.ifBlank { statusMessage(code) } ?: statusMessage(code),
            retryable = code == 429 || code == 408 || code >= 500
        )
        response.close()
        throw ApiException(appError)
    }

    private fun statusFallback(code: Int) = when (code) {
        400 -> "VALIDATION_ERROR"
        401 -> "UNAUTHORIZED"
        403 -> "FORBIDDEN"
        404 -> "NOT_FOUND"
        429 -> "RATE_LIMITED"
        else -> if (code >= 500) "SERVER_ERROR" else "SERVER_ERROR"
    }

    private fun statusMessage(code: Int) = when (code) {
        429 -> "Daily limit reached. Please try again tomorrow."
        401 -> "Please sign in to continue."
        503 -> "The server is temporarily unavailable."
        else -> "Request failed (code $code). Please try again."
    }
}

object ApiClient {
    fun create(
        baseUrl: String,
        tokenProvider: TokenProvider,
        deviceIdProvider: DeviceIdProvider
    ): ApiService {
        val normalized = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"
        val okHttp = OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .addInterceptor(AuthInterceptor(tokenProvider, deviceIdProvider))
            .addInterceptor(ErrorEnvelopeInterceptor())
            .apply {
                if (BuildConfig.DEBUG) {
                    addInterceptor(HttpLoggingInterceptor().apply { level = HttpLoggingInterceptor.Level.BASIC })
                }
            }
            .build()

        return Retrofit.Builder()
            .baseUrl(normalized)
            .client(okHttp)
            .addConverterFactory(appJson.asConverterFactory("application/json".toMediaType()))
            .build()
            .create(ApiService::class.java)
    }
}
