package com.socialmediaseo.app.data.repository

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.socialmediaseo.app.data.local.SettingsDataStore
import com.socialmediaseo.app.data.remote.ApiService
import com.socialmediaseo.app.data.remote.AppError
import com.socialmediaseo.app.data.remote.BillingRequest
import com.socialmediaseo.app.data.remote.EntitlementDto
import com.socialmediaseo.app.util.Constants
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SharingStarted
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import timber.log.Timber

data class ProductInfo(
    val id: String,
    val title: String,
    val description: String,
    val price: String,
    val isSubscription: Boolean
)

/** Google Play Billing: query -> launch -> acknowledge -> server verify -> cached entitlement. */
class PurchaseRepository(
    context: Context,
    private val api: ApiService,
    private val auth: AuthRepository,
    private val store: SettingsDataStore,
    private val scope: CoroutineScope
) {
    private val billing: BillingClient = BillingClient.newBuilder(context.applicationContext)
        .setListener(PurchasesUpdatedListener { result, purchases -> onPurchasesUpdated(result, purchases) })
        .enablePendingPurchases()
        .build()

    @Volatile
    private var connected = false
    private val detailsById = mutableMapOf<String, ProductDetails>()

    private val _products = MutableStateFlow<List<ProductInfo>>(emptyList())
    val products: StateFlow<List<ProductInfo>> = _products.asStateFlow()

    private val _entitlement = MutableStateFlow(EntitlementDto())
    val entitlement: StateFlow<EntitlementDto> = _entitlement.asStateFlow()

    val isPremium: StateFlow<Boolean> = combine(
        store.premiumCached,
        entitlement.map { it.active }
    ) { cached, active -> cached || active }
        .stateIn(scope, SharingStarted.Eagerly, false)

    private val _messages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val messages: SharedFlow<String> = _messages.asSharedFlow()

    private suspend fun connect() {
        if (connected) return
        val ok = suspendCancellableCoroutine<Boolean> { cont ->
            billing.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    if (cont.isActive) {
                        cont.resume(result.responseCode == BillingClient.BillingResponseCode.OK) {}
                    }
                }

                override fun onBillingServiceDisconnected() {
                    connected = false
                }
            })
        }
        if (!ok) throw AppError("SERVER_ERROR", "Google Play billing is unavailable right now. Please try again.")
        connected = true
    }

    suspend fun loadProducts(): List<ProductInfo> {
        connect()
        val inApp = queryDetails(
            QueryProductDetailsParams.newBuilder()
                .setProductList(
                    listOf(
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(Constants.PRODUCT_LIFETIME)
                            .setProductType(BillingClient.ProductType.INAPP)
                            .build()
                    )
                ).build()
        )
        val subs = queryDetails(
            QueryProductDetailsParams.newBuilder()
                .setProductList(
                    listOf(
                        Constants.PRODUCT_MONTHLY,
                        Constants.PRODUCT_YEARLY
                    ).map { id ->
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(id)
                            .setProductType(BillingClient.ProductType.SUBS)
                            .build()
                    }
                ).build()
        )

        detailsById.clear()
        (inApp + subs).forEach { detailsById[it.productId] = it }
        val infos = (inApp + subs).map(::toProductInfo)
            .sortedBy { Constants.PURCHASE_PRODUCT_IDS.indexOf(it.id) }
        _products.value = infos
        return infos
    }

    private suspend fun queryDetails(params: QueryProductDetailsParams): List<ProductDetails> =
        suspendCancellableCoroutine { cont ->
            billing.queryProductDetails(params) { result, list ->
                if (cont.isActive) {
                    cont.resume(
                        if (result.responseCode == BillingClient.BillingResponseCode.OK) list.orEmpty() else emptyList()
                    ) {}
                }
            }
        }

    private fun toProductInfo(details: ProductDetails): ProductInfo {
        val subscription = details.subscriptionDetails != null
        val price = if (subscription) {
            details.subscriptionDetails?.offerDetails?.firstOrNull()
                ?.pricingPhases?.pricingPhaseList?.firstOrNull()?.formattedPrice.orEmpty()
        } else {
            details.oneTimePurchaseOfferDetails?.formattedPrice.orEmpty()
        }
        return ProductInfo(
            id = details.productId,
            title = details.title.ifBlank { details.productId },
            description = details.description,
            price = price,
            isSubscription = subscription
        )
    }

    fun launchBillingFlow(activity: Activity, productId: String) {
        requireAccount()
        val details = detailsById[productId]
            ?: throw AppError("NOT_FOUND", "This plan is temporarily unavailable. Refresh settings and try again.")
        val offerToken = details.subscriptionDetails?.offerDetails?.firstOrNull()?.offerToken
        val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
            .setProductDetails(details)
            .apply { if (!offerToken.isNullOrBlank()) setOfferToken(offerToken) }
            .build()
        val result = billing.launchBillingFlow(
            activity,
            BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(productParams)).build()
        )
        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
            _messages.tryEmit("Could not start the purchase (code ${result.responseCode}).")
        }
    }

    private fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
            _messages.tryEmit("The purchase was not completed.")
            return
        }
        purchases.orEmpty()
            .filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
            .forEach { purchase -> scope.launch { verify(purchase) } }
    }

    private suspend fun verify(purchase: Purchase) {
        try {
            val response = api.verifyBilling(
                BillingRequest(
                    productId = purchase.products.firstOrNull().orEmpty(),
                    purchaseToken = purchase.purchaseToken,
                    transactionId = purchase.orderId
                )
            )
            applyEntitlement(response.entitlement)
            acknowledge(purchase)
            _messages.tryEmit("Purchase activated. Ads are now removed.")
        } catch (t: Throwable) {
            Timber.e(t, "Billing verification failed")
            _messages.tryEmit("Purchase recorded, but verification is pending. Use Restore Purchase in Settings.")
        }
    }

    suspend fun restore(): EntitlementDto {
        requireAccount()
        connect()
        val all = queryPurchases(BillingClient.ProductType.INAPP) + queryPurchases(BillingClient.ProductType.SUBS)
        val owned = all.filter { purchase ->
            purchase.purchaseState == Purchase.PurchaseState.PURCHASED &&
                purchase.products.any { Constants.PURCHASE_PRODUCT_IDS.contains(it) }
        }
        if (owned.isEmpty()) {
            throw AppError("NOT_FOUND", "No previous purchase was found on this account.")
        }
        var restored: EntitlementDto? = null
        owned.forEach { purchase ->
            val response = api.restoreBilling(
                BillingRequest(
                    productId = purchase.products.firstOrNull().orEmpty(),
                    purchaseToken = purchase.purchaseToken,
                    transactionId = purchase.orderId
                )
            )
            restored = response.entitlement
            acknowledge(purchase)
        }
        val result = restored ?: throw AppError("NOT_FOUND", "No previous purchase was found on this account.")
        applyEntitlement(result)
        return result
    }

    private suspend fun queryPurchases(productType: String): List<Purchase> =
        suspendCancellableCoroutine { cont ->
            billing.queryPurchasesAsync(productType) { result, purchases ->
                if (cont.isActive) {
                    cont.resume(
                        if (result.responseCode == BillingClient.BillingResponseCode.OK) purchases else emptyList()
                    ) {}
                }
            }
        }

    private suspend fun acknowledge(purchase: Purchase) {
        if (purchase.isAcknowledged) return
        val params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.purchaseToken)
            .build()
        billing.acknowledgePurchase(params) { }
    }

    private suspend fun applyEntitlement(entitlement: EntitlementDto) {
        _entitlement.value = entitlement
        store.setPremium(entitlement.active)
    }

    private fun requireAccount() {
        if (!auth.isLoggedIn) {
            throw AppError(
                "PAYMENT_REQUIRED",
                "Sign in or create an account before purchasing so your purchase is not lost."
            )
        }
    }
}
