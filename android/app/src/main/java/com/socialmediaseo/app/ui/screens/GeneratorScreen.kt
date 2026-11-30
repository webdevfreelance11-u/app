package com.socialmediaseo.app.ui.screens

import android.widget.Toast
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.socialmediaseo.app.ServiceLocator
import com.socialmediaseo.app.data.remote.Announcement
import com.socialmediaseo.app.ui.components.BannerAd
import com.socialmediaseo.app.ui.components.DropdownField
import com.socialmediaseo.app.ui.components.LabeledTextField
import com.socialmediaseo.app.ui.components.PlatformChip
import com.socialmediaseo.app.ui.viewmodel.GeneratorViewModel
import com.socialmediaseo.app.util.findActivity
import com.socialmediaseo.app.util.openUrl

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GeneratorScreen(
    viewModel: GeneratorViewModel,
    onOpenResult: (String) -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current

    androidx.compose.runtime.LaunchedEffect(Unit) {
        viewModel.events.collect { event ->
            when (event) {
                is GeneratorViewModel.Event.Navigate -> onOpenResult(event.resultId)
                is GeneratorViewModel.Event.Message ->
                    Toast.makeText(context, event.text, Toast.LENGTH_SHORT).show()
                GeneratorViewModel.Event.ShowInterstitial ->
                    context.findActivity()?.let { ServiceLocator.adRepository.onGenerationFinished(it) }
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Social media SEO") },
                actions = {
                    IconButton(onClick = { viewModel.refreshConfig() }) {
                        Icon(Icons.Filled.Refresh, contentDescription = "Refresh configuration")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
        ) {
            state.announcement?.let { AnnouncementCard(it) }

            Text(
                "Platform",
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
            )
            LazyRow(
                modifier = Modifier.fillMaxWidth(),
                contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(state.config.platforms, key = { it.id }) { platform ->
                    PlatformChip(
                        id = platform.id,
                        label = platform.name,
                        selected = state.request.platform == platform.id,
                        onClick = { viewModel.setPlatform(platform.id) }
                    )
                }
            }

            Spacer(Modifier.height(8.dp))
            DropdownField(
                label = "Content type",
                options = state.config.contentTypes,
                selected = state.request.contentType,
                onSelect = viewModel::setContentType
            )
            LabeledTextField(
                label = "Topic or title *",
                value = state.request.topic,
                onValueChange = viewModel::setTopic,
                supportingText = if (state.error?.contains("Topic", ignoreCase = true) == true) state.error else null,
                isError = state.error?.contains("Topic", ignoreCase = true) == true
            )
            LabeledTextField(
                label = "Short description (optional)",
                value = state.request.description.orEmpty(),
                onValueChange = viewModel::setDescription,
                maxLines = 3
            )
            LabeledTextField(
                label = "Target audience (optional)",
                value = state.request.audience.orEmpty(),
                onValueChange = viewModel::setAudience
            )
            DropdownField(
                label = "Niche / category",
                options = state.config.niches,
                selected = state.request.niche.orEmpty(),
                onSelect = viewModel::setNiche
            )
            DropdownField(
                label = "Language",
                options = state.config.languages,
                selected = state.request.language,
                onSelect = viewModel::setLanguage
            )
            DropdownField(
                label = "Tone",
                options = state.config.tones,
                selected = state.request.tone,
                onSelect = viewModel::setTone
            )
            LabeledTextField(
                label = "Main keyword (optional)",
                value = state.request.keyword.orEmpty(),
                onValueChange = viewModel::setKeyword
            )
            DropdownField(
                label = "Description length",
                options = state.config.lengths,
                selected = state.request.length,
                onSelect = viewModel::setLength
            )

            state.error?.takeIf { !it.contains("Topic", ignoreCase = true) }?.let { error ->
                Text(
                    error,
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
                )
            }

            Button(
                onClick = { viewModel.generate() },
                enabled = !state.isLoading,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                if (state.isLoading) {
                    CircularProgressIndicator(
                        modifier = Modifier.height(20.dp),
                        strokeWidth = 2.dp
                    )
                } else {
                    Text("Generate tags & description")
                }
            }

            state.remainingToday?.let { remaining ->
                Text(
                    "Generations left today: $remaining",
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 8.dp)
                )
            }

            // Non-premium only: bannerAdUnitId is null for premium users.
            BannerAd(state.bannerAdUnitId, Modifier.fillMaxWidth())
            Spacer(Modifier.height(12.dp))
        }
    }
}

@Composable
private fun AnnouncementCard(announcement: Announcement) {
    val context = LocalContext.current
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(announcement.title, style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(4.dp))
            Text(announcement.body, style = MaterialTheme.typography.bodyMedium)
            if (announcement.url.isNotBlank()) {
                TextButton(onClick = { context.openUrl(announcement.url) }) {
                    Text("Read more")
                }
            }
        }
    }
}
