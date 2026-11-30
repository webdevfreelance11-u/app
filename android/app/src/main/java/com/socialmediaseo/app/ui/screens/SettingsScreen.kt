package com.socialmediaseo.app.ui.screens

import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.activity.compose.rememberLauncherForActivityResult
import coil.compose.AsyncImage
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.socialmediaseo.app.ServiceLocator
import com.socialmediaseo.app.R
import com.socialmediaseo.app.ui.components.DropdownField
import com.socialmediaseo.app.ui.components.SectionCard
import com.socialmediaseo.app.ui.viewmodel.SettingsViewModel
import com.socialmediaseo.app.util.Constants
import com.socialmediaseo.app.util.findActivity
import com.socialmediaseo.app.util.openUrl
import com.socialmediaseo.app.util.rateApp

private enum class AuthDialogMode { LOGIN, SIGNUP, PASSWORD }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(viewModel: SettingsViewModel) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current

    var dialogMode by remember { mutableStateOf<AuthDialogMode?>(null) }
    var showDelete by remember { mutableStateOf(false) }
    var showSignInRequired by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var currentPassword by remember { mutableStateOf("") }

    val googleLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val data = result.data
        if (data == null) {
            Toast.makeText(context, "Google sign-in was cancelled", Toast.LENGTH_SHORT).show()
            return@rememberLauncherForActivityResult
        }
        try {
            val account = GoogleSignIn.getSignedInAccountFromIntent(data).result
            val token = account.idToken
            if (token.isNullOrBlank()) {
                Toast.makeText(context, "Google sign-in failed. Please try again.", Toast.LENGTH_SHORT).show()
            } else {
                viewModel.signInWithGoogle(token)
            }
        } catch (t: Exception) {
            Toast.makeText(context, "Google sign-in failed. Please try again.", Toast.LENGTH_SHORT).show()
        }
    }

    LaunchedEffect(Unit) {
        viewModel.events.collect { event ->
            when (event) {
                SettingsViewModel.Event.SignInRequired -> showSignInRequired = true
                is SettingsViewModel.Event.Message ->
                    Toast.makeText(context, event.text, Toast.LENGTH_SHORT).show()
                is SettingsViewModel.Event.LaunchBilling -> {
                    val activity = context.findActivity()
                    if (activity != null) {
                        try {
                            ServiceLocator.purchaseRepository.launchBillingFlow(activity, event.productId)
                        } catch (t: Throwable) {
                            Toast.makeText(context, t.message ?: "Purchase unavailable", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }
    }

    Scaffold(topBar = { TopAppBar(title = { Text("Settings") }) }) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
        ) {
            SectionCard(title = "Theme") {
                ThemeOption("Light", Constants.THEME_LIGHT, state.theme) { viewModel.setTheme(it) }
                ThemeOption("Dark", Constants.THEME_DARK, state.theme) { viewModel.setTheme(it) }
                ThemeOption("System default", Constants.THEME_SYSTEM, state.theme) { viewModel.setTheme(it) }
            }

            SectionCard(title = "Account") {
                val user = state.me?.user
                if (user == null) {
                    Text("You're a guest. All generator tools work without an account; sign in to sync purchases and history.")
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { dialogMode = AuthDialogMode.LOGIN }) { Text("Login") }
                    OutlinedButton(onClick = { dialogMode = AuthDialogMode.SIGNUP }) { Text("Sign Up") }
                    OutlinedButton(onClick = { googleLauncher.launch(ServiceLocator.authRepository.googleSignInIntent()) }) {
                        Text("Continue with Google")
                    }
                } else {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (user.photoURL.isNotBlank()) {
                            AsyncImage(
                                model = user.photoURL,
                                contentDescription = "Profile photo",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(44.dp).clip(CircleShape)
                            )
                        } else {
                            androidx.compose.foundation.layout.Box(
                                modifier = Modifier.size(44.dp).clip(CircleShape)
                                    .background(MaterialTheme.colorScheme.primary),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = (user.displayName.ifBlank { user.email }).take(1).uppercase(),
                                    color = Color.White,
                                    style = MaterialTheme.typography.titleMedium
                                )
                            }
                        }
                        Column(Modifier.padding(start = 8.dp)) {
                            Text(user.displayName.ifBlank { user.email }, style = MaterialTheme.typography.titleMedium)
                            Text(user.email, style = MaterialTheme.typography.bodySmall)
                            Text("Provider: ${user.provider}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { dialogMode = AuthDialogMode.PASSWORD }) { Text("Change password") }
                    OutlinedButton(onClick = { viewModel.logout() }) { Text("Logout") }
                    OutlinedButton(onClick = { showDelete = true }) { Text("Delete account") }
                }
            }

            SectionCard(title = "Remove ads") {
                if (state.isPremium) {
                    Text("Premium active — ads are hidden everywhere. Thank you for supporting the app!")
                } else {
                    Text("One payment, no ads. Purchases are tied to your account and can be restored.")
                    state.products.forEach { product ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(productLabel(product.id))
                                Text(product.price.ifBlank { "Price unavailable" }, style = MaterialTheme.typography.bodySmall)
                            }
                            Button(onClick = { viewModel.requestPurchase(product.id) }) { Text("Buy") }
                        }
                    }
                    if (state.products.isEmpty()) {
                        Text("Products will appear once Google Play responds. Check your connection and try again.")
                    }
                    TextButton(onClick = { viewModel.restore() }) { Text("Restore Purchase") }
                }
            }

            SectionCard(title = "Generator defaults") {
                val platformNames = Constants.DEFAULT_CONFIG.platforms.map { it.name }
                DropdownField(
                    label = "Default platform",
                    options = platformNames,
                    selected = Constants.DEFAULT_CONFIG.platforms
                        .firstOrNull { it.id == state.defaultPlatform }?.name ?: state.defaultPlatform,
                    onSelect = { name ->
                        Constants.DEFAULT_CONFIG.platforms.firstOrNull { it.name == name }?.id
                            ?.let { viewModel.setDefaultPlatform(it) }
                    }
                )
                DropdownField(
                    label = "Default language",
                    options = Constants.DEFAULT_CONFIG.languages,
                    selected = state.defaultLanguage,
                    onSelect = viewModel::setDefaultLanguage
                )
                DropdownField(
                    label = "Default tone",
                    options = Constants.DEFAULT_CONFIG.tones,
                    selected = state.defaultTone,
                    onSelect = viewModel::setDefaultTone
                )
                Text("Default tag count: ${state.defaultTagCount}")
                Slider(
                    value = state.defaultTagCount.toFloat(),
                    onValueChange = { viewModel.setDefaultTagCount(it.toInt()) },
                    valueRange = 1f..30f,
                    steps = 29
                )
            }

            SectionCard(title = "Other") {
                TextButton(onClick = { viewModel.clearHistory() }) { Text("Clear history") }
                TextButton(onClick = { viewModel.clearCache() }) { Text("Clear cache") }
                TextButton(onClick = { context.openUrl("https://example.com/about") }) { Text("About") }
                TextButton(onClick = { context.openUrl(context.getString(R.string.description_privacy)) }) { Text("Privacy policy") }
                TextButton(onClick = { context.openUrl(context.getString(R.string.description_terms)) }) { Text("Terms of use") }
                TextButton(onClick = { context.openUrl(context.getString(R.string.description_contact)) }) { Text("Contact support") }
                TextButton(onClick = { context.rateApp() }) { Text("Rate this app") }
            }

            Spacer(Modifier.height(24.dp))
        }
    }

    dialogMode?.let { mode ->
        AlertDialog(
            onDismissRequest = { dialogMode = null },
            title = {
                Text(
                    when (mode) {
                        AuthDialogMode.LOGIN -> "Login"
                        AuthDialogMode.SIGNUP -> "Create account"
                        AuthDialogMode.PASSWORD -> "Change password"
                    }
                )
            },
            text = {
                Column {
                    if (mode == AuthDialogMode.SIGNUP) {
                        androidx.compose.material3.OutlinedTextField(
                            value = name, onValueChange = { name = it }, label = { Text("Name") },
                            singleLine = true, modifier = Modifier.fillMaxWidth()
                        )
                    }
                    if (mode != AuthDialogMode.PASSWORD) {
                        androidx.compose.material3.OutlinedTextField(
                            value = email, onValueChange = { email = it }, label = { Text("Email") },
                            singleLine = true, modifier = Modifier.fillMaxWidth()
                        )
                    }
                    androidx.compose.material3.OutlinedTextField(
                        value = if (mode == AuthDialogMode.PASSWORD) currentPassword else password,
                        onValueChange = {
                            if (mode == AuthDialogMode.PASSWORD) currentPassword = it else password = it
                        },
                        label = {
                            Text(
                                if (mode == AuthDialogMode.PASSWORD) "Current password"
                                else "Password"
                            )
                        },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (mode == AuthDialogMode.PASSWORD) {
                        androidx.compose.material3.OutlinedTextField(
                            value = password, onValueChange = { password = it },
                            label = { Text("New password") }, singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    when (mode) {
                        AuthDialogMode.LOGIN -> viewModel.signIn(email, password)
                        AuthDialogMode.SIGNUP -> viewModel.signUp(name, email, password)
                        AuthDialogMode.PASSWORD -> viewModel.changePassword(currentPassword, password)
                    }
                    dialogMode = null
                }) { Text("Submit") }
            },
            dismissButton = { TextButton(onClick = { dialogMode = null }) { Text("Cancel") } }
        )
    }

    if (showDelete) {
        AlertDialog(
            onDismissRequest = { showDelete = false },
            title = { Text("Delete account?") },
            text = { Text("This permanently deletes your account, purchase entitlement and cloud history. Local history stays on this device until cleared.") },
            confirmButton = {
                TextButton(onClick = {
                    viewModel.deleteAccount()
                    showDelete = false
                }) { Text("Delete") }
            },
            dismissButton = { TextButton(onClick = { showDelete = false }) { Text("Cancel") } }
        )
    }

    if (showSignInRequired) {
        AlertDialog(
            onDismissRequest = { showSignInRequired = false },
            title = { Text("Sign in required") },
            text = { Text("Sign in or create an account before purchasing so your purchase is not lost.") },
            confirmButton = {
                TextButton(onClick = {
                    showSignInRequired = false
                    dialogMode = AuthDialogMode.LOGIN
                }) { Text("Login") }
            },
            dismissButton = { TextButton(onClick = { showSignInRequired = false }) { Text("Not now") } }
        )
    }
}

@Composable
private fun ThemeOption(label: String, value: String, selected: String, onSelect: (String) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        RadioButton(selected = selected == value, onClick = { onSelect(value) })
        Text(label)
    }
}

private fun productLabel(id: String) = when (id) {
    Constants.PRODUCT_LIFETIME -> "One-time purchase · lifetime"
    Constants.PRODUCT_MONTHLY -> "Monthly subscription"
    Constants.PRODUCT_YEARLY -> "Yearly subscription"
    else -> id
}
